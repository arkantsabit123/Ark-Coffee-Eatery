import { createHash, createHmac, randomBytes } from 'node:crypto';
import {
  editableStatuses, initialOrderStatus, jakartaDate, LocalOrderError, paymentMethods, validateOrderDetails,
} from './order-rules.mjs';
import { hasStaffPermission } from './staff-roles.mjs';

const hash = (value) => createHash('sha256').update(value).digest();
const statusAfterPayment = { accept: ['paid', 'accepted'], prepare: ['accepted', 'preparing'], ready: ['preparing', 'ready'], complete: ['ready', 'completed'] };
const proofJoin = `select o.*, p.object_key, p.media_type, p.created_at as proof_uploaded_at
  from ark_private.orders o left join ark_private.payment_proofs p on p.order_id = o.id`;

function view(row, staffRole = null) {
  const canEdit = editableStatuses.has(row.status) && !row.verified_at && !row.object_key;
  const staff = Boolean(staffRole);
  return {
    order_code: row.order_code,
    customer_name: row.customer_name,
    phone: staffRole === 'operator' ? null : row.phone,
    fulfillment: row.fulfillment,
    reservation_name: row.reservation_name, reservation_date: row.reservation_date, reservation_time: row.reservation_time?.slice(0, 5) ?? null,
    party_size: row.party_size, items: row.items, total: row.total_idr, payment_method: row.payment_method,
    status: row.status, created_at: row.created_at, updated_at: row.updated_at, verified_at: row.verified_at,
    has_payment_proof: Boolean(row.object_key), proof_uploaded_at: row.proof_uploaded_at ?? null,
    ...(staff ? {
      revision: Number(row.revision),
      can_edit: canEdit && hasStaffPermission(staffRole, 'orders:edit'),
      can_cancel: canEdit && row.status !== 'cancelled' && hasStaffPermission(staffRole, 'orders:cancel'),
    } : {}),
  };
}

function requireState(allowed, message) {
  if (!allowed) throw new LocalOrderError(message, 409);
}

function orderFields(details) {
  const { customerName, phone, fulfillment, paymentMethod, items, total, reservation } = details;
  return [customerName, phone, fulfillment, paymentMethod, JSON.stringify(items), total,
    reservation.reservationName, reservation.reservationDate, reservation.reservationTime, reservation.partySize];
}

async function inTransaction(pool, work) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    try { await client.query('rollback'); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}

export function createStagingOrderStore(pool, tokenSecret, clock = () => Date.now()) {
  async function find(client, code, token, lock = false) {
    if (token !== undefined && !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new LocalOrderError('Order not found.', 404);
    const { rows: [row] } = await client.query(
      `${proofJoin} where o.order_code = $1${token === undefined ? '' : ' and o.status_token_hash = $2'}
        ${lock ? 'for update of o' : ''}`, token === undefined ? [code] : [code, hash(token)],
    );
    if (!row) throw new LocalOrderError('Order not found.', 404);
    // Once the order is locked, read proof again in a new statement to see the latest committed attachment.
    if (lock) {
      const { rows: [proof] } = await client.query(
        'select object_key, media_type, created_at as proof_uploaded_at from ark_private.payment_proofs where order_id = $1', [row.id],
      );
      return { ...row, object_key: null, media_type: null, proof_uploaded_at: null, ...proof };
    }
    return row;
  }

  async function event(client, row, previous, type, actor = null) {
    await client.query(`insert into ark_private.order_events
      (order_id, order_revision, event_type, from_status, to_status, staff_user_id, staff_role)
      values ($1,$2,$3,$4,$5,$6,$7)`,
    [row.id, row.revision, type, previous, row.status, actor?.id ?? null, actor?.role ?? null]);
  }

  async function transition(client, row, status, type, actor = null, method = row.payment_method) {
    const { rows: [updated] } = await client.query(`update ark_private.orders set status = $2, payment_method = $3,
      revision = revision + 1, updated_at = now(), verified_at = case when $4 then now() else verified_at end
      where id = $1 returning *`, [row.id, status, method, type === 'payment_verified']);
    await event(client, updated, row.status, type, actor);
    return updated;
  }

  return {
    async consumeRateLimit(scope, key, limit, windowSeconds) {
      if (!['checkout', 'status', 'proof', 'login'].includes(scope)
        || typeof key !== 'string' || !key || !Number.isInteger(limit) || limit < 1
        || !Number.isInteger(windowSeconds) || windowSeconds < 1) {
        throw new LocalOrderError('Rate-limit configuration is invalid.', 503);
      }
      const keyHash = createHmac('sha256', tokenSecret).update(`ark-rate-v1:${scope}:${key}`).digest();
      const nowSeconds = Math.floor(clock() / 1000);
      const windowStart = new Date(Math.floor(nowSeconds / windowSeconds) * windowSeconds * 1000);
      const { rows: [result] } = await pool.query(`insert into ark_private.request_rate_limits
        (scope, key_hash, window_start, hits) values ($1,$2,$3,1)
        on conflict (scope, key_hash, window_start) do update
        set hits = ark_private.request_rate_limits.hits + 1, updated_at = now()
        returning hits`, [scope, keyHash, windowStart]);
      if (result.hits === 1) {
        void pool.query("delete from ark_private.request_rate_limits where window_start < now() - interval '2 days'")
          .catch(() => console.error('Old production rate-limit rows could not be cleaned up.'));
      }
      if (result.hits > limit) throw new LocalOrderError('Too many requests. Wait and try again.', 429);
      return { remaining: Math.max(0, limit - result.hits) };
    },

    async staffMember(userId) {
      const { rows: [member] } = await pool.query(
        'select user_id, role from ark_private.staff_members where user_id = $1 and active', [userId],
      );
      return member ? { id: member.user_id, role: member.role } : null;
    },

    async createOrder(payload, key) {
      if (!/^[A-Za-z0-9_-]{32,100}$/.test(key ?? '')) throw new LocalOrderError('Checkout is missing a valid request key.');
      const details = validateOrderDetails(payload, clock());
      const requestHash = hash(JSON.stringify(details));
      const keyHash = hash(key);
      const token = createHmac('sha256', tokenSecret).update(`ark-order-v1:${key}`).digest('base64url');
      const status = initialOrderStatus(details.fulfillment, details.paymentMethod);
      const dateCode = jakartaDate(clock()).slice(2).replaceAll('-', '');
      return inTransaction(pool, async (client) => {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const code = `ARK-${dateCode}-${randomBytes(8).toString('hex').toUpperCase()}`;
          // A concurrent replay shares both the checkout-key and token hashes.
          // Let either unique constraint stop the insert, then look up the canonical checkout key.
          const { rows: [inserted] } = await client.query(`insert into ark_private.orders (order_code, status_token_hash,
            checkout_key_hash, checkout_request_hash, status, customer_name, phone, fulfillment, payment_method,
            items, total_idr, reservation_name, reservation_date, reservation_time, party_size)
            values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
            on conflict do nothing returning *`,
          [code, hash(token), keyHash, requestHash, status, ...orderFields(details)]);
          if (inserted) {
            await event(client, inserted, null, 'order_created');
            return { created: true, orderCode: inserted.order_code, receiptToken: token, status: inserted.status, order: view(inserted) };
          }
          const { rows: [replay] } = await client.query('select * from ark_private.orders where checkout_key_hash = $1', [keyHash]);
          if (!replay) continue; // Retry a generated order-code collision with a fresh code.
          requireState(replay.checkout_request_hash.equals(requestHash) && replay.status_token_hash.equals(hash(token)),
            'This checkout key belongs to another request or an expired checkout.');
          return { created: false, orderCode: replay.order_code, receiptToken: token, status: replay.status, order: view(replay) };
        }
        throw new LocalOrderError('Could not save a unique order. Try again.', 503);
      });
    },

    async customerStatus(code, token) {
      const row = await find(pool, code, token);
      return { status: row.status, order: view(row) };
    },

    async paymentMethod(code, token, method) {
      if (!paymentMethods.has(method)) throw new LocalOrderError('Choose a supported payment method.');
      return inTransaction(pool, async (client) => {
        const row = await find(client, code, token, true);
        requireState(['awaiting_payment', 'awaiting_cash_payment'].includes(row.status), 'Payment method can no longer be changed.');
        const status = method === 'cash' ? 'awaiting_cash_payment' : 'awaiting_payment';
        await transition(client, row, status, 'payment_method_changed', null, method);
        return { status, paymentMethod: method };
      });
    },

    async attachProof(code, token, proof, upload) {
      return inTransaction(pool, async (client) => {
        const row = await find(client, code, token, true);
        requireState(row.status === 'awaiting_payment' && row.payment_method !== 'cash' && !row.object_key,
          'This order cannot accept a payment proof right now.');
        await upload();
        await client.query('insert into ark_private.payment_proofs (order_id, object_key, media_type) values ($1,$2,$3)',
          [row.id, proof.key, proof.mediaType]);
        const updated = await transition(client, row, 'awaiting_verification', 'payment_proof_uploaded');
        return { status: updated.status };
      });
    },

    async listOrders(role = 'manager') {
      const { rows } = await pool.query(`${proofJoin} order by o.id desc limit 200`);
      return rows.map((row) => view(row, role));
    },

    async proof(code) {
      const row = await find(pool, code);
      if (!row.object_key) throw new LocalOrderError('No payment proof is attached.', 404);
      return { key: row.object_key };
    },

    async staffAction(code, action, body, actor) {
      return inTransaction(pool, async (client) => {
        const row = await find(client, code, undefined, true);
        let updated;
        let detachedKey;
        if (action === 'edit' || action === 'cancel') {
          requireState(editableStatuses.has(row.status) && !row.verified_at && !row.object_key,
            'This order cannot be edited or cancelled while proof is attached or after payment is verified.');
          requireState(body?.expectedRevision === Number(row.revision), 'This order changed. Refresh and try again.');
          if (action === 'cancel') {
            requireState(row.status !== 'cancelled', 'This order is already cancelled.');
            updated = await transition(client, row, 'cancelled', 'order_cancelled', actor);
          } else {
            const details = validateOrderDetails(body, clock(), row.status === 'cancelled' ? row.reservation_date : null);
            const status = row.status === 'cancelled' ? 'cancelled' : initialOrderStatus(details.fulfillment, details.paymentMethod);
            ({ rows: [updated] } = await client.query(`update ark_private.orders set status = $2, customer_name = $3,
              phone = $4, fulfillment = $5, payment_method = $6, items = $7, total_idr = $8, reservation_name = $9,
              reservation_date = $10, reservation_time = $11, party_size = $12,
              revision = revision + 1, updated_at = now() where id = $1 returning *`,
            [row.id, status, ...orderFields(details)]));
            await event(client, updated, row.status, 'order_edited', actor);
          }
        } else if (action === 'availability') {
          if (typeof body?.available !== 'boolean') throw new LocalOrderError('Choose whether the slot is available.');
          requireState(row.fulfillment === 'reservation' && row.status === 'awaiting_availability', 'This order is not awaiting availability review.');
          updated = await transition(client, row, body.available ? initialOrderStatus('dine-in', row.payment_method) : 'reservation_unavailable',
            'reservation_availability_decided', actor);
        } else if (action === 'verify') {
          requireState(row.payment_method === 'cash' ? row.status === 'awaiting_cash_payment'
            : row.status === 'awaiting_verification' && Boolean(row.object_key), 'This order is not awaiting payment verification.');
          updated = await transition(client, row, 'paid', 'payment_verified', actor);
        } else if (action === 'reject-proof') {
          requireState(row.status === 'awaiting_verification' && Boolean(row.object_key), 'This order has no proof to review.');
          await client.query('delete from ark_private.payment_proofs where order_id = $1', [row.id]);
          detachedKey = row.object_key;
          updated = await transition(client, row, 'awaiting_payment', 'payment_proof_rejected', actor);
        } else {
          const change = Object.hasOwn(statusAfterPayment, action) ? statusAfterPayment[action] : null;
          if (!change) throw new LocalOrderError('Action not found.', 404);
          requireState(row.status === change[0], 'This order cannot move to that status.');
          updated = await transition(client, row, change[1], `order_${change[1]}`, actor);
        }
        return { status: updated.status, order: view(detachedKey ? updated : { ...row, ...updated }, actor?.role ?? 'manager'), detachedKey };
      });
    },
  };
}
