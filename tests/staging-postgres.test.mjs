import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { createStagingApi } from '../src/server/staging-api.mjs';
import { createStagingAuth } from '../src/server/staging-auth.mjs';
import { createStagingOrderStore } from '../src/server/staging-orders.mjs';

const connectionString = process.env.ARK_TEST_POSTGRES_URL;

function testPool(t, options = {}) {
  const url = new URL(connectionString);
  assert.equal(url.hostname, '127.0.0.1');
  assert.match(url.pathname, /^\/ark_staging_test\w*$/);
  const pool = new pg.Pool({
    connectionString, options: '-c role=ark_staging_app', ...options,
    types: { getTypeParser: (oid) => oid === 1082 ? (value) => value : pg.types.getTypeParser(oid) },
  });
  t.after(() => pool.end());
  return pool;
}

test('staging PostgreSQL store persists idempotent checkout and staff transitions', { skip: !connectionString }, async (t) => {
  const pool = testPool(t);
  const store = createStagingOrderStore(pool, randomBytes(32));
  const key = randomBytes(32).toString('hex');
  const payload = {
    name: 'Synthetic Guest', phone: '6280000000000', fulfillment: 'takeaway', paymentMethod: 'gopay',
    items: [{ itemId: 'espresso', quantity: 1, note: '', unitPrice: 1 }],
  };
  const results = await Promise.all(Array.from({ length: 8 }, () => store.createOrder(payload, key)));
  const first = results[0];
  assert.equal(results.filter(({ created }) => created).length, 1);
  for (const replay of results) {
    assert.equal(first.orderCode, replay.orderCode);
    assert.equal(first.receiptToken, replay.receiptToken);
  }
  assert.equal(first.order.total, 22000);
  await assert.rejects(store.createOrder({ ...payload, name: 'Different Name' }, key), { statusCode: 409 });
  await assert.rejects(store.customerStatus(first.orderCode, 'b'.repeat(43)), { statusCode: 404 });
  const row = () => store.listOrders().then((orders) => orders.find((order) => order.order_code === first.orderCode));
  const initial = await row();
  const actor = null; // Auth authority is tested with the provider fixture; PostgreSQL allows system events.
  await store.staffAction(first.orderCode, 'edit', { ...payload, name: 'Edited Guest', expectedRevision: initial.revision }, actor);
  await assert.rejects(store.staffAction(first.orderCode, 'cancel', { expectedRevision: initial.revision }, actor), { statusCode: 409 });
  await store.attachProof(first.orderCode, first.receiptToken, {
    key: `${randomBytes(16).toString('hex')}.png`, mediaType: 'image/png',
  }, async () => {});
  await store.staffAction(first.orderCode, 'reject-proof', {}, actor);
  await store.paymentMethod(first.orderCode, first.receiptToken, 'cash');
  await store.staffAction(first.orderCode, 'verify', {}, actor);
  await assert.rejects(store.staffAction(first.orderCode, 'edit', { ...payload, expectedRevision: (await row()).revision }, actor), { statusCode: 409 });
  for (const action of ['accept', 'prepare', 'ready', 'complete']) await store.staffAction(first.orderCode, action, {}, actor);
  const { status, order } = await store.customerStatus(first.orderCode, first.receiptToken);
  assert.equal(status, 'completed');
  assert.equal(order.customer_name, 'Edited Guest');
});

test('staging reservation API enforces MFA, private proof, and cancelled order editing with real PostgreSQL', { skip: !connectionString }, async (t) => {
  const pool = testPool(t);
  const fixtureOwner = testPool(t, { options: '' });
  const id = randomUUID();
  await fixtureOwner.query('insert into auth.users (id) values ($1)', [id]);
  await fixtureOwner.query("insert into ark_private.staff_members (user_id, role) values ($1, 'manager')", [id]);
  const store = createStagingOrderStore(pool, randomBytes(32), () => Date.parse('2026-11-28T10:00:00+07:00'));
  const origin = 'http://127.0.0.1:4322';
  const files = new Map();
  const storage = {
    upload: async ({ key, bytes }) => files.set(key, bytes),
    remove: async (key) => files.delete(key),
    download: async (key) => files.get(key),
  };
  // Simulate a verified provider response only; authorization and staff lookup are real.
  const api = createStagingApi({
    store, storage, origin,
    authForRequest: ({ request }) => createStagingAuth({
      auth: { getClaims: async () => {
        const aal = request.headers.get('x-test-aal');
        return { data: aal ? { claims: { sub: id, aal, email: 'staff@example.test' } } : null, error: null };
      } },
    }, store),
  });
  const call = (route, { method = 'GET', body, token, aal, key } = {}) => api({
    params: { route },
    request: new Request(`${origin}/api/${route}`, {
      method, headers: {
        Origin: origin, 'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(aal ? { 'x-test-aal': aal } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  });
  const order = {
    name: 'Synthetic Reservation', phone: '6280000000000', fulfillment: 'reservation',
    reservationName: 'Synthetic Reservation', reservationDate: '2026-11-29', reservationTime: '18:00',
    partySize: 2, paymentMethod: 'bca', items: [{ itemId: 'espresso', quantity: 12, note: '' }],
  };
  const create = (body) => call('orders', { method: 'POST', body, key: randomBytes(32).toString('hex') });
  const tooSmall = await create({ ...order, items: [{ itemId: 'espresso', quantity: 1, note: '' }] });
  assert.equal(tooSmall.status, 400);
  const created = await create(order);
  assert.equal(created.status, 201);
  const { orderCode, receiptToken: token, status } = await created.json();
  assert.equal(status, 'awaiting_availability');
  const customer = `orders/${orderCode}`;
  const staff = `admin/orders/${orderCode}`;
  const staffAction = (action, body, aal = 'aal2') => call(`${staff}/${action}`, { method: 'POST', body, aal });
  const proof = Buffer.from('89504e470d0a1a0a', 'hex');
  const uploadBody = { fileBase64: proof.toString('base64') };
  const upload = () => call(`${customer}/payment-proof`, { method: 'POST', body: uploadBody, token });

  assert.equal((await call(`${customer}/status`)).status, 404);
  assert.equal((await upload()).status, 409);
  assert.equal((await staffAction('availability', { available: true }, 'aal1')).status, 403);
  assert.equal((await staffAction('availability', { available: true })).status, 200);
  assert.equal((await upload()).status, 201);
  assert.equal((await call(`${staff}/proof`)).status, 401);
  assert.equal((await call(`${staff}/proof`, { aal: 'aal1' })).status, 403);
  const download = await call(`${staff}/proof`, { aal: 'aal2' });
  assert.equal(download.status, 200);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), proof);
  assert.equal((await staffAction('reject-proof')).status, 200);
  assert.equal(files.size, 0);
  assert.equal((await call(`${staff}/proof`, { aal: 'aal2' })).status, 404);

  const revision = async () => (await store.listOrders()).find(({ order_code }) => order_code === orderCode).revision;
  assert.equal((await staffAction('cancel', { expectedRevision: await revision() })).status, 200);
  const edited = await staffAction('edit', { ...order, reservationTime: '19:00', expectedRevision: await revision() });
  assert.equal(edited.status, 200);
  const receipt = await call(`${customer}/status`, { token });
  const result = await receipt.json();
  assert.equal(result.status, 'cancelled');
  assert.equal(result.order.reservation_time, '19:00');
  assert.equal(result.order.verified_at, null);
  assert.equal((await upload()).status, 409);
});
