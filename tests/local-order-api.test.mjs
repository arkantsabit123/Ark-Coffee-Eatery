import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createLocalOrderApiServer } from '../scripts/local-order-api.mjs';
import { createLocalOrderStore, LocalOrderError } from '../scripts/local-order-store.mjs';

const fixedTime = Date.parse('2026-11-24T10:00:00+07:00');

function validPayload(overrides = {}) {
  return {
    name: 'Demo Customer',
    phone: '+6280000000000',
    fulfillment: 'dine-in',
    paymentMethod: 'bca',
    items: [{ itemId: 'espresso', quantity: 12, note: 'No sugar' }],
    ...overrides,
  };
}

function createStore() {
  let nextCode = 0;
  return createLocalOrderStore({
    database: new DatabaseSync(':memory:'),
    clock: () => fixedTime,
    makeCode: () => `ARK-261124-${String(++nextCode).padStart(16, '0')}`,
  });
}

async function startServer(context, store = createStore()) {
  const proofDirectory = mkdtempSync(join(tmpdir(), 'ark-payment-proofs-'));
  const server = createLocalOrderApiServer({ store, clock: () => fixedTime, proofDirectory });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      store.close();
      rmSync(proofDirectory, { recursive: true, force: true });
      if (error) reject(error);
      else resolve();
    });
  }));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return `http://127.0.0.1:${address.port}`;
}

test('creates a unique local order using canonical menu prices and stores it in SQLite', () => {
  const store = createStore();
  try {
    const first = store.createOrder(validPayload({ items: [{ itemId: 'espresso', quantity: 12, unitPrice: 1, note: 'No sugar' }] }));
    const second = store.createOrder(validPayload());

    assert.match(first.orderCode, /^ARK-261124-/);
    assert.notEqual(first.orderCode, second.orderCode);
    assert.equal(first.order.total, 264_000);
    assert.equal(first.order.phone, '6280000000000');
    assert.equal(first.order.items[0].unitPrice, 22_000);
    assert.equal(first.order.items[0].note, 'No sugar');
    assert.equal(first.order.status, 'awaiting_payment');
    assert.equal(store.listOrders().length, 2);
  } finally {
    store.close();
  }
});

test('persists orders and admin credentials after reopening the SQLite database', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ark-local-orders-'));
  const databasePath = join(directory, 'orders.sqlite');
  let store = createLocalOrderStore({
    database: new DatabaseSync(databasePath),
    clock: () => fixedTime,
    makeCode: () => 'ARK-261124-PERSISTENCE0001',
  });
  try {
    store.setupAdmin('local-admin', 'local-demo-password-123');
    const created = store.createOrder(validPayload());
    store.close();
    store = null;

    store = createLocalOrderStore({ database: new DatabaseSync(databasePath) });
    assert.equal(store.hasAdmin(), true);
    assert.equal(store.verifyAdmin('local-admin', 'local-demo-password-123'), true);
    assert.equal(store.listOrders()[0].order_code, created.orderCode);
    assert.equal(store.getCustomerStatus(created.orderCode, created.receiptToken).status, 'awaiting_payment');
  } finally {
    store?.close();
    rmSync(databasePath, { force: true });
    rmdirSync(directory);
  }
});

test('requires a valid reservation request and canonical reservation minimum', () => {
  const store = createStore();
  try {
    const reservation = store.createOrder(validPayload({
      fulfillment: 'reservation',
      reservationName: 'Demo Guest',
      reservationDate: '2026-11-25',
      reservationTime: '12:00',
      partySize: 4,
    }));
    assert.equal(reservation.order.reservation_name, 'Demo Guest');
    assert.equal(reservation.order.party_size, 4);

    assert.throws(
      () => store.createOrder(validPayload({
        fulfillment: 'reservation',
        reservationName: 'Demo Guest',
        reservationDate: '2026-11-24',
        reservationTime: '12:00',
        partySize: 2,
      })),
      (error) => error instanceof LocalOrderError && /at least 1 day ahead/.test(error.message),
    );
    assert.throws(
      () => store.createOrder(validPayload({
        fulfillment: 'reservation',
        reservationName: 'Demo Guest',
        reservationDate: '2026-11-25',
        reservationTime: '12:00',
        partySize: 2,
        items: [{ itemId: 'espresso', quantity: 1, note: '' }],
      })),
      (error) => error instanceof LocalOrderError && /at least Rp 250\.000/.test(error.message),
    );
  } finally {
    store.close();
  }
});

test('requires a stored payment proof before bank transfer verification', () => {
  const store = createStore();
  try {
    store.setupAdmin('local-admin', 'local-demo-password-123');
    const created = store.createOrder(validPayload());
    assert.equal(store.verifyAdmin('local-admin', 'incorrect-password'), false);
    assert.equal(store.verifyAdmin('local-admin', 'local-demo-password-123'), true);

    assert.throws(
      () => store.verifyPayment(created.orderCode, 'local-admin'),
      (error) => error instanceof LocalOrderError && error.statusCode === 409,
    );
    assert.throws(
      () => store.getCustomerStatus(created.orderCode, 'wrong-token'),
      (error) => error instanceof LocalOrderError && error.statusCode === 404,
    );
    assert.equal(store.setPaymentMethod(created.orderCode, created.receiptToken, 'gopay').paymentMethod, 'gopay');
    assert.throws(
      () => store.verifyPayment(created.orderCode, 'local-admin'),
      (error) => error instanceof LocalOrderError && error.statusCode === 409,
    );
    assert.equal(store.recordPaymentProof(created.orderCode, created.receiptToken, {
      fileId: '0123456789abcdef0123456789abcdef',
      mediaType: 'image/png',
      extension: 'png',
    }).status, 'awaiting_verification');
    assert.equal(store.verifyPayment(created.orderCode, 'local-admin').status, 'paid');
    assert.equal(store.getCustomerStatus(created.orderCode, created.receiptToken).order.status, 'paid');
  } finally {
    store.close();
  }
});

test('requires staff availability review before a reservation can be paid', () => {
  const store = createStore();
  try {
    const unavailable = store.createOrder(validPayload({
      fulfillment: 'reservation',
      reservationName: 'Demo Guest',
      reservationDate: '2026-11-25',
      reservationTime: '12:00',
      partySize: 4,
    }));
    assert.equal(unavailable.order.status, 'awaiting_availability');
    assert.throws(
      () => store.setPaymentMethod(unavailable.orderCode, unavailable.receiptToken, 'gopay'),
      (error) => error instanceof LocalOrderError && error.statusCode === 409,
    );
    assert.equal(store.setReservationAvailability(unavailable.orderCode, false, 'local-admin').status, 'reservation_unavailable');

    const available = store.createOrder(validPayload({
      fulfillment: 'reservation',
      reservationName: 'Demo Guest',
      reservationDate: '2026-11-25',
      reservationTime: '12:00',
      partySize: 4,
    }));
    assert.equal(store.setReservationAvailability(available.orderCode, true, 'local-admin').status, 'awaiting_payment');
  } finally {
    store.close();
  }
});

test('enforces explicit staff acceptance and kitchen status transitions', () => {
  const store = createStore();
  try {
    const created = store.createOrder(validPayload({ paymentMethod: 'cash' }));
    store.setupAdmin('local-admin', 'local-demo-password-123');
    store.verifyPayment(created.orderCode, 'local-admin');
    assert.equal(store.advanceOrder(created.orderCode, 'accepted', 'local-admin').status, 'accepted');
    assert.equal(store.advanceOrder(created.orderCode, 'preparing', 'local-admin').status, 'preparing');
    assert.equal(store.advanceOrder(created.orderCode, 'ready', 'local-admin').status, 'ready');
    assert.equal(store.advanceOrder(created.orderCode, 'completed', 'local-admin').status, 'completed');
    assert.throws(
      () => store.advanceOrder(created.orderCode, 'ready', 'local-admin'),
      (error) => error instanceof LocalOrderError && error.statusCode === 409,
    );
  } finally {
    store.close();
  }
});

test('allows staff to confirm cash only from the waiting-for-cash state', () => {
  const store = createStore();
  try {
    const created = store.createOrder(validPayload({ paymentMethod: 'cash' }));
    assert.equal(created.order.status, 'awaiting_cash_payment');
    assert.equal(store.verifyPayment(created.orderCode, 'local-admin').status, 'paid');
  } finally {
    store.close();
  }
});

test('sets up an admin session, lists orders, and rejects non-local origins', async (context) => {
  const store = createStore();
  const baseUrl = await startServer(context, store);
  const setupResponse = await fetch(`${baseUrl}/api/admin/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'local-admin', password: 'local-demo-password-123' }),
  });
  assert.equal(setupResponse.status, 201);
  const cookie = setupResponse.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);

  const logoutResponse = await fetch(`${baseUrl}/api/admin/logout`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(logoutResponse.status, 200);
  const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'local-admin', password: 'local-demo-password-123' }),
  });
  assert.equal(loginResponse.status, 200);
  const loginCookie = loginResponse.headers.get('set-cookie')?.split(';')[0];
  assert.ok(loginCookie);
  const sessionResponse = await fetch(`${baseUrl}/api/admin/session`, {
    headers: { Cookie: loginCookie },
  });
  assert.equal(sessionResponse.status, 200);

  const created = store.createOrder(validPayload());
  const ordersResponse = await fetch(`${baseUrl}/api/admin/orders`, {
    headers: { Cookie: loginCookie },
  });
  assert.equal(ordersResponse.status, 200);
  assert.equal((await ordersResponse.json()).orders[0].order_code, created.orderCode);

  const blockedResponse = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://example.com' },
  });
  assert.equal(blockedResponse.status, 403);
});

test('uploads a private proof and exposes it only to an authenticated admin', async (context) => {
  const store = createStore();
  const baseUrl = await startServer(context, store);
  const createdResponse = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validPayload()),
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.order.order_code, created.orderCode);
  assert.equal(created.order.status, 'awaiting_payment');

  const proofBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const proofResponse = await fetch(`${baseUrl}/api/orders/${created.orderCode}/payment-proof`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${created.receiptToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fileBase64: proofBytes.toString('base64') }),
  });
  assert.equal(proofResponse.status, 201);
  assert.equal((await proofResponse.json()).status, 'awaiting_verification');

  const setupResponse = await fetch(`${baseUrl}/api/admin/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'local-admin', password: 'local-demo-password-123' }),
  });
  assert.equal(setupResponse.status, 201);
  const cookie = setupResponse.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);

  const unauthorizedProofResponse = await fetch(`${baseUrl}/api/admin/orders/${created.orderCode}/proof`);
  assert.equal(unauthorizedProofResponse.status, 401);
  const proofDownload = await fetch(`${baseUrl}/api/admin/orders/${created.orderCode}/proof`, {
    headers: { Cookie: cookie },
  });
  assert.equal(proofDownload.status, 200);
  assert.equal(proofDownload.headers.get('content-type'), 'application/octet-stream');
  assert.deepEqual(Buffer.from(await proofDownload.arrayBuffer()), proofBytes);

  const verifyResponse = await fetch(`${baseUrl}/api/admin/orders/${created.orderCode}/verify`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(verifyResponse.status, 200);
  assert.equal((await verifyResponse.json()).order.status, 'paid');

  const statusResponse = await fetch(`${baseUrl}/api/orders/${created.orderCode}/status`, {
    headers: { Authorization: `Bearer ${created.receiptToken}` },
  });
  assert.equal(statusResponse.status, 200);
  const status = await statusResponse.json();
  assert.equal(status.status, 'paid');
  assert.equal(status.order.customer_name, 'Demo Customer');
  assert.equal(status.order.items[0].note, 'No sugar');
  assert.equal(status.order.has_payment_proof, true);
});

test('rejects unsupported proof content and permits resubmission after staff rejection', async (context) => {
  const store = createStore();
  const baseUrl = await startServer(context, store);
  const created = store.createOrder(validPayload());
  const invalidResponse = await fetch(`${baseUrl}/api/orders/${created.orderCode}/payment-proof`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${created.receiptToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fileBase64: Buffer.from('<script>bad</script>').toString('base64') }),
  });
  assert.equal(invalidResponse.status, 400);

  const setupResponse = await fetch(`${baseUrl}/api/admin/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'local-admin', password: 'local-demo-password-123' }),
  });
  const cookie = setupResponse.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const proofBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const uploadResponse = await fetch(`${baseUrl}/api/orders/${created.orderCode}/payment-proof`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${created.receiptToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fileBase64: proofBytes.toString('base64') }),
  });
  assert.equal(uploadResponse.status, 201);
  const rejectResponse = await fetch(`${baseUrl}/api/admin/orders/${created.orderCode}/reject-proof`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(rejectResponse.status, 200);
  assert.equal((await rejectResponse.json()).status, 'awaiting_payment');
  const removedProofResponse = await fetch(`${baseUrl}/api/admin/orders/${created.orderCode}/proof`, {
    headers: { Cookie: cookie },
  });
  assert.equal(removedProofResponse.status, 404);

  const reuploadResponse = await fetch(`${baseUrl}/api/orders/${created.orderCode}/payment-proof`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${created.receiptToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fileBase64: proofBytes.toString('base64') }),
  });
  assert.equal(reuploadResponse.status, 201);
});

test('admin can cancel and edit an unpaid order without reopening it or changing its private link', async (context) => {
  const store = createStore();
  const baseUrl = await startServer(context, store);
  const { orderCode, receiptToken } = store.createOrder(validPayload());
  const path = `${baseUrl}/api/admin/orders/${orderCode}`;
  const post = (action, body, cookie) => fetch(`${path}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  const first = store.listOrders()[0];
  assert.equal((await post('cancel', { expectedRevision: first.revision })).status, 401);
  const setup = await fetch(`${baseUrl}/api/admin/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'local-admin', password: 'local-demo-password-123' }),
  });
  const cookie = setup.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  assert.equal((await post('cancel', { expectedRevision: first.revision }, cookie)).status, 200);
  assert.equal(store.listOrders('cancelled')[0].can_cancel, false);
  const changes = validPayload({
    name: 'Updated Demo', fulfillment: 'takeaway', paymentMethod: 'gopay',
    items: [{ itemId: 'latte', quantity: 2, note: 'Less ice', unitPrice: 1 }],
  });
  assert.equal((await post('edit', { ...changes, expectedRevision: first.revision }, cookie)).status, 409);
  const { revision } = store.listOrders('cancelled')[0];
  const edited = await post('edit', { ...changes, expectedRevision: revision }, cookie);
  assert.equal(edited.status, 200);
  const { order } = await edited.json();
  assert.equal(order.status, 'cancelled');
  assert.equal(order.total, 64_000);
  assert.notEqual(store.listOrders('cancelled')[0].revision, revision);
  const customer = store.getCustomerStatus(orderCode, receiptToken);
  assert.equal(customer.order.customer_name, 'Updated Demo');
  assert.equal(customer.order.fulfillment, 'takeaway');
  assert.equal(customer.order.payment_method, 'gopay');
  assert.equal(customer.order.items[0].note, 'Less ice');
  assert.throws(() => store.setPaymentMethod(orderCode, receiptToken, 'cash'), { statusCode: 409 });
});

test('editing rechecks reservation availability and protects submitted proof and verified payments', () => {
  const store = createStore();
  try {
    const { orderCode, receiptToken } = store.createOrder(validPayload());
    const reservation = validPayload({
      fulfillment: 'reservation', reservationName: 'Demo Guest',
      reservationDate: '2026-11-25', reservationTime: '18:00', partySize: 3,
    });
    const revision = () => store.listOrders()[0].revision;
    const edit = (details) => store.changeUnpaidOrder(orderCode, { ...details, expectedRevision: revision() }, 'admin');
    assert.throws(() => edit({ ...reservation, items: [{ itemId: 'espresso', quantity: 1, note: '' }] }), { statusCode: 400 });
    assert.equal(edit(reservation).status, 'awaiting_availability');
    store.setReservationAvailability(orderCode, true, 'admin');
    assert.equal(edit({ ...reservation, reservationTime: '19:00' }).status, 'awaiting_availability');
    store.setReservationAvailability(orderCode, true, 'admin');
    store.recordPaymentProof(orderCode, receiptToken, {
      fileId: 'a'.repeat(32), mediaType: 'image/png', extension: 'png',
    });
    assert.equal(store.listOrders()[0].can_edit, false);
    assert.throws(() => edit(reservation), { statusCode: 409 });
    assert.throws(() => store.changeUnpaidOrder(orderCode, { expectedRevision: revision() }, 'admin', true), { statusCode: 409 });
    store.verifyPayment(orderCode, 'admin');
    assert.throws(() => edit(reservation), { statusCode: 409 });
    assert.throws(() => store.changeUnpaidOrder(orderCode, { expectedRevision: revision() }, 'admin', true), { statusCode: 409 });
    assert.equal(store.getCustomerStatus(orderCode, receiptToken).status, 'paid');
  } finally {
    store.close();
  }
});
