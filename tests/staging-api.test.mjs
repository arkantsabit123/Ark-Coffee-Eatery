import assert from 'node:assert/strict';
import test from 'node:test';
import { createStagingApi } from '../src/server/staging-api.mjs';
import { createStagingAuth } from '../src/server/staging-auth.mjs';
import { stagingRuntime } from '../src/server/staging-runtime.mjs';
import { LocalOrderError } from '../src/server/order-rules.mjs';

const origin = 'http://127.0.0.1:4322';
const code = 'ARK-STAGING-12345';
const token = 'A'.repeat(43);
const userId = '1e1f5480-f75d-496d-8dde-a3ef74b40d6e';
const png = Buffer.from('89504e470d0a1a0a', 'hex');

function fixture() {
  let claims;
  let active = true;
  let role = 'manager';
  let enrolled = false;
  const written = new Map();
  const created = [];
  const client = { auth: {
    getClaims: async () => ({ data: claims ? { claims } : null, error: null }),
    signInWithPassword: async () => {
      claims = { sub: userId, email: 'staff@example.test', aal: 'aal1' };
      return { data: { user: { id: userId } }, error: null };
    },
    signOut: async () => { claims = undefined; return { error: null }; },
    mfa: {
      listFactors: async () => ({ data: { totp: enrolled ? [{ id: userId, status: 'verified' }] : [], all: [] }, error: null }),
      enroll: async () => ({ data: { id: userId, totp: { secret: 'SYNTHETIC' } }, error: null }),
      unenroll: async ({ factorId }) => {
        if (!enrolled || factorId !== userId) return { error: { status: 404 } };
        enrolled = false;
        return { error: null };
      },
      challengeAndVerify: async ({ code: otp }) => {
        if (otp !== '123456') return { error: { status: 400 } };
        enrolled = true;
        claims.aal = 'aal2';
        return { error: null };
      },
    },
  } };
  const store = {
    staffMember: async (id) => active && id === userId ? { id, role } : null,
    listOrders: async (requestedRole) => [{ order_code: code, phone: requestedRole === 'operator' ? null : '6280000000000' }],
    customerStatus: async (orderCode, receiptToken) => ({ orderCode, receiptToken }),
    attachProof: async (_code, _token, proof, upload) => { await upload(); return { key: proof.key }; },
    proof: async () => ({ key: [...written.keys()][0] }),
    staffAction: async (_code, action, _body, actor) => ({ status: action, actor }),
    createOrder: async (payload, key) => {
      created.push({ payload, key });
      return { created: true, orderCode: code, receiptToken: token, status: 'awaiting_availability', order: { order_code: code } };
    },
  };
  const storage = { upload: async (proof) => written.set(proof.key, proof.bytes), download: async (key) => written.get(key) };
  const api = createStagingApi({ origin, store, storage, authForRequest: () => createStagingAuth(client, store) });
  function request(route, { method = 'GET', body, headers } = {}) {
    return api({ params: { route }, request: new Request(`${origin}/api/${route}`, {
      method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }) });
  }
  return { request, created, removeStaff: () => { active = false; }, setRole: (value) => { role = value; } };
}

test('reservation endpoint forces the canonical reservation flow and preserves idempotency', async () => {
  const { request, created } = fixture();
  const key = 'R'.repeat(32);
  const body = { name: 'Synthetic Guest', phone: '6280000000000', paymentMethod: 'bca', items: [] };
  const response = await request('reservations', { method: 'POST', body, headers: { 'Idempotency-Key': key } });
  assert.equal(response.status, 201);
  assert.equal(created.length, 1);
  assert.equal(created[0].payload.fulfillment, 'reservation');
  assert.equal(created[0].key, key);

  const conflicting = await request('reservations', {
    method: 'POST', body: { ...body, fulfillment: 'takeaway' }, headers: { 'Idempotency-Key': key },
  });
  assert.equal(conflicting.status, 400);
  assert.equal(created.length, 1);
});

test('staging admin endpoints require staff membership and verified MFA', async () => {
  const { request, removeStaff } = fixture();
  assert.equal((await request('admin/orders')).status, 401);
  assert.equal((await request('admin/setup', { method: 'POST' })).status, 404);
  const login = await request('admin/login', { method: 'POST', body: { username: 'staff@example.test', password: 'synthetic' } });
  assert.equal((await login.json()).mfaRequired, true);
  assert.equal((await request('admin/orders')).status, 403);
  const enrollment = await request('admin/mfa/enroll', { method: 'POST' });
  assert.equal(enrollment.status, 201);
  const { factorId } = await enrollment.json();
  assert.equal((await request('admin/mfa/verify', { method: 'POST', body: { factorId, code: '000000' } })).status, 401);
  assert.equal((await request('admin/mfa/verify', { method: 'POST', body: { factorId, code: '123456' } })).status, 200);
  const list = await request('admin/orders');
  assert.equal(list.status, 200);
  assert.match(list.headers.get('cache-control'), /no-store/);
  assert.equal((await list.json()).orders[0].order_code, code);
  assert.equal((await request('admin/mfa/unenroll', { method: 'POST' })).status, 200);
  assert.equal((await request('admin/orders')).status, 401);
  const relogin = await request('admin/login', { method: 'POST', body: { username: 'staff@example.test', password: 'synthetic' } });
  assert.equal((await relogin.json()).mfaRequired, true);
  assert.equal((await request('admin/mfa/factor').then((response) => response.json())).factorId, null);
  removeStaff();
  assert.equal((await request('admin/orders')).status, 403);
});

test('staging API enforces least-privilege staff roles for every order action', async () => {
  const { request, setRole } = fixture();
  await request('admin/login', { method: 'POST', body: { username: 'staff@example.test', password: 'synthetic' } });
  await request('admin/mfa/verify', { method: 'POST', body: { factorId: userId, code: '123456' } });

  setRole('cashier');
  assert.equal((await request(`admin/orders/${code}/verify`, { method: 'POST' })).status, 200);
  assert.equal((await request(`admin/orders/${code}/availability`, { method: 'POST', body: { available: true } })).status, 403);
  assert.equal((await request(`admin/orders/${code}/prepare`, { method: 'POST' })).status, 403);

  setRole('operator');
  const operatorList = await request('admin/orders');
  assert.equal(operatorList.status, 200);
  assert.equal((await operatorList.json()).orders[0].phone, null);
  assert.equal((await request(`admin/orders/${code}/prepare`, { method: 'POST' })).status, 200);
  assert.equal((await request(`admin/orders/${code}/verify`, { method: 'POST' })).status, 403);
  assert.equal((await request(`admin/orders/${code}/proof`)).status, 403);

  setRole('manager');
  assert.equal((await request(`admin/orders/${code}/availability`, { method: 'POST', body: { available: true } })).status, 200);
  assert.equal((await request(`admin/orders/${code}/cancel`, { method: 'POST', body: { expectedRevision: 1 } })).status, 200);
});

test('staging API protects the status link and proof routes and blocks wrong origins', async () => {
  const { request } = fixture();
  assert.equal((await request('admin/login', { method: 'POST', headers: { Origin: 'https://example.test' } })).status, 403);
  assert.equal((await request(`orders/${code}/status`)).status, 404);
  const headers = { Authorization: `Bearer ${token}` };
  const route = `orders/${code}/payment-proof`;
  assert.equal((await request(route, { method: 'POST', headers, body: { fileBase64: 'invalid' } })).status, 400);
  assert.equal((await request(route, { method: 'POST', headers, body: { fileBase64: png.toString('base64') } })).status, 201);
  assert.equal((await request(`admin/orders/${code}/proof`)).status, 401);
  await request('admin/login', { method: 'POST', body: { username: 'staff@example.test', password: 'synthetic' } });
  await request('admin/mfa/verify', { method: 'POST', body: { factorId: userId, code: '123456' } });
  const download = await request(`admin/orders/${code}/proof`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /^attachment/);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), png);
});

test('production status reveals configured transfer instructions only through the private order token', async () => {
  const { request: stagingRequest } = fixture();
  assert.equal((await stagingRequest(`orders/${code}/status`)).status, 404);

  const store = {
    customerStatus: async () => ({ status: 'awaiting_payment', order: { order_code: code, payment_method: 'bca' } }),
  };
  const api = createStagingApi({
    store,
    storage: {},
    authForRequest: () => ({}),
    origin,
    mode: 'production',
    allowedPaymentMethods: new Set(['bca']),
    paymentInstructions: 'Bank transfer: configured privately.',
  });
  const response = await api({
    params: { route: `orders/${code}/status` },
    request: new Request(`${origin}/api/orders/${code}/status`, { headers: { Authorization: `Bearer ${token}` } }),
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).paymentInstructions, 'Bank transfer: configured privately.');
  const unsupported = await api({
    params: { route: `orders/${code}/payment-method` },
    request: new Request(`${origin}/api/orders/${code}/payment-method`, {
      method: 'PATCH',
      headers: { Origin: origin, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentMethod: 'cash' }),
    }),
  });
  assert.equal(unsupported.status, 400);

  const waitingApi = createStagingApi({
    store: { customerStatus: async () => ({ status: 'awaiting_availability', order: { order_code: code, payment_method: 'bca' } }) },
    storage: {}, authForRequest: () => ({}), origin, mode: 'production',
    paymentInstructions: 'Must remain hidden.', allowedPaymentMethods: new Set(['bca']),
  });
  const waiting = await waitingApi({
    params: { route: `orders/${code}/status` },
    request: new Request(`${origin}/api/orders/${code}/status`, { headers: { Authorization: `Bearer ${token}` } }),
  });
  assert.equal((await waiting.json()).paymentInstructions, null);
});

test('production public routes fail closed when the durable rate limit is exceeded', async () => {
  let hits = 0;
  const api = createStagingApi({
    store: { customerStatus: async () => ({ status: 'awaiting_payment', order: { order_code: code } }) },
    storage: {},
    authForRequest: () => ({}),
    origin,
    mode: 'production',
    rateLimit: async (scope, key, maximum, seconds) => {
      assert.equal(scope, 'status');
      assert.equal(key, '203.0.113.10');
      assert.equal(maximum, 120);
      assert.equal(seconds, 600);
      hits += 1;
      if (hits > 1) throw new LocalOrderError('Too many requests. Wait and try again.', 429);
    },
  });
  const call = () => api({
    clientAddress: '203.0.113.10',
    params: { route: `orders/${code}/status` },
    request: new Request(`${origin}/api/orders/${code}/status`, { headers: { Authorization: `Bearer ${token}` } }),
  });
  assert.equal((await call()).status, 200);
  const blocked = await call();
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error, /Too many requests/);
});

test('staging runtime rejects production config, missing secrets and hosted services in local development', () => {
  assert.throws(() => stagingRuntime({ VERCEL: '1', VERCEL_ENV: 'production' }), /Staging only/);
  assert.throws(() => stagingRuntime({}), /not configured/);
  assert.throws(() => stagingRuntime({
    ARK_STAGING_SUPABASE_URL: 'https://production.supabase.co',
    ARK_STAGING_SUPABASE_PUBLISHABLE_KEY: 'test', ARK_STAGING_SUPABASE_SECRET_KEY: 'test',
    ARK_STAGING_DATABASE_URL: 'postgres://test@127.0.0.1/test', ARK_STAGING_STATUS_SECRET: 'a'.repeat(32),
  }), /not allowed/);
});
