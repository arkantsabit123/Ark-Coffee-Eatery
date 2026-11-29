import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { cleanText, editableStatuses, initialOrderStatus, LocalOrderError, paymentMethods, validateOrderDetails } from '../src/server/order-rules.mjs';
export { LocalOrderError } from '../src/server/order-rules.mjs';


function hashReceiptToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function decodeOrder(row) {
  if (!row) return null;
  const order = { ...row };
  const itemsJson = order.items_json;
  const hasPaymentProof = Boolean(order.proof_file_id);
  delete order.id;
  delete order.items_json;
  delete order.receipt_token_hash;
  delete order.proof_file_id;
  delete order.proof_media_type;
  delete order.proof_extension;
  return {
    ...order,
    has_payment_proof: hasPaymentProof,
    items: JSON.parse(itemsJson),
  };
}

function createSchema(database) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS local_admin (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL UNIQUE,
      salt BLOB NOT NULL,
      password_hash BLOB NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      receipt_token_hash TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      fulfillment TEXT NOT NULL,
      reservation_name TEXT,
      reservation_date TEXT,
      reservation_time TEXT,
      party_size INTEGER,
      items_json TEXT NOT NULL,
      total INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      verified_at TEXT
    );
    CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status, created_at DESC);
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      event_type TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS order_events_order_id_idx ON order_events(order_id, id);
    CREATE TABLE IF NOT EXISTS payment_proofs (
      order_id INTEGER PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
      file_id TEXT NOT NULL UNIQUE,
      media_type TEXT NOT NULL,
      extension TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    );
  `);
}

export function createLocalOrderStore({
  database = new DatabaseSync(':memory:'),
  clock = () => Date.now(),
  makeCode,
} = {}) {
  createSchema(database);

  function getAdmin() {
    return database.prepare('SELECT username, salt, password_hash FROM local_admin WHERE id = 1').get();
  }

  function appendEvent(orderId, eventType, fromStatus, toStatus, actor, timestamp) {
    database.prepare(`
      INSERT INTO order_events (order_id, event_type, from_status, to_status, actor, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(orderId, eventType, fromStatus, toStatus, actor, new Date(timestamp).toISOString());
  }

  function getOrderRow(orderCode) {
    return database.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
  }

  function getOrderWithProof(orderCode) {
    return database.prepare(`
      SELECT orders.*, payment_proofs.file_id AS proof_file_id,
        payment_proofs.media_type AS proof_media_type,
        payment_proofs.extension AS proof_extension,
        payment_proofs.uploaded_at AS proof_uploaded_at
      FROM orders
      LEFT JOIN payment_proofs ON payment_proofs.order_id = orders.id
      WHERE orders.order_code = ?
    `).get(orderCode);
  }

  function orderRevision(orderId) {
    return database.prepare('SELECT COALESCE(MAX(id), 0) AS revision FROM order_events WHERE order_id = ?')
      .get(orderId).revision;
  }

  function listOrderRows(status = '') {
    const query = `
      SELECT orders.*, payment_proofs.file_id AS proof_file_id,
        payment_proofs.media_type AS proof_media_type,
        payment_proofs.extension AS proof_extension,
        payment_proofs.uploaded_at AS proof_uploaded_at
      FROM orders
      LEFT JOIN payment_proofs ON payment_proofs.order_id = orders.id
      ${status ? 'WHERE orders.status = ?' : ''}
      ORDER BY orders.id DESC
    `;
    return status
      ? database.prepare(query).all(status)
      : database.prepare(query).all();
  }

  function verifyReceiptAccess(orderCode, token) {
    const row = getOrderRow(orderCode);
    if (!row || typeof token !== 'string') {
      throw new LocalOrderError('Order not found.', 404);
    }
    const actualHash = Buffer.from(hashReceiptToken(token), 'hex');
    const expectedHash = Buffer.from(row.receipt_token_hash, 'hex');
    if (actualHash.length !== expectedHash.length || !timingSafeEqual(actualHash, expectedHash)) {
      throw new LocalOrderError('Order not found.', 404);
    }
    return row;
  }

  function buildOrderCode(timestamp) {
    if (makeCode) return makeCode(timestamp);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      year: '2-digit',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(timestamp));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `ARK-${values.year}${values.month}${values.day}-${randomBytes(8).toString('hex').toUpperCase()}`;
  }

  function setupAdmin(usernameValue, password) {
    const username = cleanText(usernameValue);
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      throw new LocalOrderError('Username must be 3–32 letters, numbers, dots, underscores, or hyphens.');
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      throw new LocalOrderError('Password must be between 12 and 128 characters.');
    }
    if (getAdmin()) {
      throw new LocalOrderError('The local admin account is already set up.', 409);
    }

    const salt = randomBytes(16);
    const passwordHash = scryptSync(password, salt, 64);
    database.prepare(`
      INSERT INTO local_admin (id, username, salt, password_hash, created_at)
      VALUES (1, ?, ?, ?, ?)
    `).run(username, salt, passwordHash, new Date(clock()).toISOString());
    return { username };
  }

  function verifyAdmin(usernameValue, password) {
    const admin = getAdmin();
    const username = cleanText(usernameValue);
    if (!admin || username !== admin.username || typeof password !== 'string') return false;
    const candidate = scryptSync(password, Buffer.from(admin.salt), 64);
    return timingSafeEqual(candidate, Buffer.from(admin.password_hash));
  }


  function createOrder(payload) {
    const { customerName, phone, fulfillment, paymentMethod, items, total, reservation } = validateOrderDetails(payload, clock());
    const now = clock();
    const receiptToken = randomBytes(32).toString('base64url');
    const status = initialOrderStatus(fulfillment, paymentMethod);
    let orderCode;
    let insertResult;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      orderCode = buildOrderCode(now);
      try {
        insertResult = database.prepare(`
          INSERT INTO orders (
            order_code, receipt_token_hash, customer_name, phone, fulfillment,
            reservation_name, reservation_date, reservation_time, party_size,
            items_json, total, payment_method, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          orderCode,
          hashReceiptToken(receiptToken),
          customerName,
          phone,
          fulfillment,
          reservation.reservationName,
          reservation.reservationDate,
          reservation.reservationTime,
          reservation.partySize,
          JSON.stringify(items),
          total,
          paymentMethod,
          status,
          new Date(now).toISOString(),
          new Date(now).toISOString(),
        );
        break;
      } catch (error) {
        if (!String(error.message).includes('orders.order_code')) throw error;
      }
    }
    if (!insertResult) throw new LocalOrderError('Could not generate a unique order code. Try again.', 503);

    appendEvent(Number(insertResult.lastInsertRowid), 'order_created', null, status, 'customer', now);
    return {
      orderCode,
      receiptToken,
      status,
      order: decodeOrder(getOrderRow(orderCode)),
    };
  }

  function changeUnpaidOrder(orderCode, payload, username, cancel = false) {
    database.exec('BEGIN IMMEDIATE');
    try {
      const row = getOrderWithProof(orderCode);
      if (!row) throw new LocalOrderError('Order not found.', 404);
      if (!editableStatuses.has(row.status) || row.verified_at) {
        throw new LocalOrderError('Orders with verified payments cannot be edited or cancelled.', 409);
      }
      if (orderRevision(row.id) !== payload?.expectedRevision) {
        throw new LocalOrderError('This order changed. Refresh the order and try again.', 409);
      }
      if (row.proof_file_id) {
        throw new LocalOrderError('Review and reject the attached proof before editing or cancelling this order.', 409);
      }
      if (cancel && row.status === 'cancelled') throw new LocalOrderError('This order is already cancelled.', 409);

      const now = Math.max(clock(), Date.parse(row.updated_at) + 1);
      const updatedAt = new Date(now).toISOString();
      let status = 'cancelled';
      if (cancel) {
        database.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, updatedAt, row.id);
      } else {
        const { customerName, phone, fulfillment, paymentMethod, items, total, reservation } =
          validateOrderDetails(payload, clock(), row.status === 'cancelled' ? row.reservation_date : null);
        if (row.status !== 'cancelled') status = initialOrderStatus(fulfillment, paymentMethod);
        database.prepare(`
          UPDATE orders SET customer_name = ?, phone = ?, fulfillment = ?, payment_method = ?,
            reservation_name = ?, reservation_date = ?, reservation_time = ?, party_size = ?,
            items_json = ?, total = ?, status = ?, updated_at = ? WHERE id = ?
        `).run(customerName, phone, fulfillment, paymentMethod, reservation.reservationName,
          reservation.reservationDate, reservation.reservationTime, reservation.partySize,
          JSON.stringify(items), total, status, updatedAt, row.id);
      }
      appendEvent(Number(row.id), cancel ? 'order_cancelled' : 'order_edited', row.status, status, username, now);
      const order = decodeOrder(getOrderWithProof(orderCode));
      database.exec('COMMIT');
      return order;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }

  function setPaymentMethod(orderCode, token, paymentMethod) {
    const row = verifyReceiptAccess(orderCode, token);
    if (!paymentMethods.has(paymentMethod)) throw new LocalOrderError('Choose a supported payment method.');
    if (!['awaiting_payment', 'awaiting_cash_payment'].includes(row.status)) {
      throw new LocalOrderError('Payment method can no longer be changed.', 409);
    }
    const status = paymentMethod === 'cash' ? 'awaiting_cash_payment' : 'awaiting_payment';
    const now = clock();
    database.prepare(`
      UPDATE orders SET payment_method = ?, status = ?, updated_at = ? WHERE order_code = ?
    `).run(paymentMethod, status, new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), 'payment_method_changed', row.status, status, 'customer', now);
    return { status, paymentMethod };
  }

  function recordPaymentProof(orderCode, token, { fileId, mediaType, extension }) {
    const row = verifyReceiptAccess(orderCode, token);
    if (row.payment_method === 'cash' || row.status !== 'awaiting_payment') {
      throw new LocalOrderError('This order cannot accept a payment proof right now.', 409);
    }
    if (typeof fileId !== 'string' || !/^[a-f0-9]{32}$/.test(fileId)
      || !['image/jpeg', 'image/png', 'application/pdf'].includes(mediaType)
      || !['jpg', 'png', 'pdf'].includes(extension)) {
      throw new LocalOrderError('The payment proof file is invalid.');
    }

    const now = clock();
    database.prepare(`
      INSERT INTO payment_proofs (order_id, file_id, media_type, extension, uploaded_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(Number(row.id), fileId, mediaType, extension, new Date(now).toISOString());
    database.prepare(`
      UPDATE orders SET status = 'awaiting_verification', updated_at = ? WHERE order_code = ?
    `).run(new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), 'payment_proof_uploaded', row.status, 'awaiting_verification', 'customer', now);
    return { status: 'awaiting_verification' };
  }

  function rejectPaymentProof(orderCode, username) {
    const row = getOrderWithProof(orderCode);
    if (!row) throw new LocalOrderError('Order not found.', 404);
    if (row.status !== 'awaiting_verification' || !row.proof_file_id) {
      throw new LocalOrderError('This order has no payment proof to review.', 409);
    }
    const now = clock();
    database.prepare('DELETE FROM payment_proofs WHERE order_id = ?').run(Number(row.id));
    database.prepare(`
      UPDATE orders SET status = 'awaiting_payment', updated_at = ? WHERE order_code = ?
    `).run(new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), 'payment_proof_rejected', row.status, 'awaiting_payment', username, now);
    return {
      status: 'awaiting_payment',
      fileId: row.proof_file_id,
      extension: row.proof_extension,
    };
  }

  function setReservationAvailability(orderCode, available, username) {
    const row = getOrderRow(orderCode);
    if (!row) throw new LocalOrderError('Order not found.', 404);
    if (row.fulfillment !== 'reservation' || row.status !== 'awaiting_availability') {
      throw new LocalOrderError('This reservation is not awaiting an availability decision.', 409);
    }
    if (typeof available !== 'boolean') throw new LocalOrderError('Choose whether the requested slot is available.');

    const status = available
      ? row.payment_method === 'cash' ? 'awaiting_cash_payment' : 'awaiting_payment'
      : 'reservation_unavailable';
    const now = clock();
    database.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE order_code = ?')
      .run(status, new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), 'reservation_availability_decided', row.status, status, username, now);
    return decodeOrder(getOrderWithProof(orderCode));
  }

  function getCustomerStatus(orderCode, token) {
    verifyReceiptAccess(orderCode, token);
    const row = getOrderWithProof(orderCode);
    return {
      status: row.status,
      order: decodeOrder(row),
    };
  }

  function listOrders(status = '') {
    return listOrderRows(status).map((row) => {
      const canEdit = editableStatuses.has(row.status) && !row.verified_at && !row.proof_file_id;
      return { ...decodeOrder(row), revision: orderRevision(row.id), can_edit: canEdit, can_cancel: canEdit && row.status !== 'cancelled' };
    });
  }

  function getPaymentProof(orderCode) {
    const row = getOrderWithProof(orderCode);
    if (!row) throw new LocalOrderError('Order not found.', 404);
    if (!row.proof_file_id) throw new LocalOrderError('No payment proof is attached to this order.', 404);
    return {
      fileId: row.proof_file_id,
      mediaType: row.proof_media_type,
      extension: row.proof_extension,
      uploadedAt: row.proof_uploaded_at,
    };
  }

  function verifyPayment(orderCode, username) {
    const row = getOrderRow(orderCode);
    if (!row) throw new LocalOrderError('Order not found.', 404);
    const allowed = row.payment_method === 'cash'
      ? row.status === 'awaiting_cash_payment'
      : row.status === 'awaiting_verification' && Boolean(getOrderWithProof(orderCode)?.proof_file_id);
    if (!allowed) throw new LocalOrderError('Order is not awaiting staff payment verification.', 409);

    const now = clock();
    database.prepare(`
      UPDATE orders SET status = 'paid', verified_at = ?, updated_at = ? WHERE order_code = ?
    `).run(new Date(now).toISOString(), new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), 'payment_verified', row.status, 'paid', username, now);
    return decodeOrder(getOrderWithProof(orderCode));
  }

  function advanceOrder(orderCode, nextStatus, username) {
    const row = getOrderRow(orderCode);
    if (!row) throw new LocalOrderError('Order not found.', 404);
    const allowedTransitions = {
      accepted: 'paid',
      preparing: 'accepted',
      ready: 'preparing',
      completed: 'ready',
    };
    if (row.status !== allowedTransitions[nextStatus]) {
      throw new LocalOrderError('This order cannot move to that status.', 409);
    }
    const now = clock();
    database.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE order_code = ?')
      .run(nextStatus, new Date(now).toISOString(), orderCode);
    appendEvent(Number(row.id), `order_${nextStatus}`, row.status, nextStatus, username, now);
    return decodeOrder(getOrderWithProof(orderCode));
  }

  function hasAdmin() {
    return Boolean(getAdmin());
  }

  function close() {
    database.close();
  }

  return {
    close,
    createOrder,
    changeUnpaidOrder,
    advanceOrder,
    getCustomerStatus,
    getPaymentProof,
    hasAdmin,
    listOrders,
    recordPaymentProof,
    rejectPaymentProof,
    setReservationAvailability,
    setPaymentMethod,
    setupAdmin,
    verifyAdmin,
    verifyPayment,
  };
}
