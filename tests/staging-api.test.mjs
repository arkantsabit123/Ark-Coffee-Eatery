import assert from 'node:assert/strict';
import test from 'node:test';
import { createStagingApi } from '../src/server/staging-api.mjs';
import { createStagingAuth } from '../src/server/staging-auth.mjs';
import { stagingRuntime } from '../src/server/staging-runtime.mjs';

const origin = 'http://127.0.0.1:4322';
const code = 'ARK-STAGING-12345';
const token = 'A'.repeat(43);
const userId = '1e1f5480-f75d-496d-8dde-a3ef74b40d6e';
const png = Buffer.from('89504e470d0a1a0a', 'hex');

function fixture() {
  let claims;
  let active = true;
  let enrolled = false;
  const written = new Map();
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
    isStaff: async (id) => active && id === userId,
    listOrders: async () => [{ order_code: code }],
    customerStatus: async (orderCode, receiptToken) => ({ orderCode, receiptToken }),
    attachProof: async (_code, _token, proof, upload) => { await upload(); return { key: proof.key }; },
    proof: async () => ({ key: [...written.keys()][0] }),
  };
  const storage = { upload: async (proof) => written.set(proof.key, proof.bytes), download: async (key) => written.get(key) };
  const api = createStagingApi({ origin, store, storage, authForRequest: () => createStagingAuth(client, store) });
  function request(route, { method = 'GET', body, headers } = {}) {
    return api({ params: { route }, request: new Request(`${origin}/api/${route}`, {
      method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }) });
  }
  return { request, removeStaff: () => { active = false; } };
}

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

test('staging runtime rejects production config, missing secrets and hosted services in local development', () => {
  assert.throws(() => stagingRuntime({ VERCEL: '1', VERCEL_ENV: 'production' }), /Staging only/);
  assert.throws(() => stagingRuntime({}), /not configured/);
  assert.throws(() => stagingRuntime({
    ARK_STAGING_SUPABASE_URL: 'https://production.supabase.co',
    ARK_STAGING_SUPABASE_PUBLISHABLE_KEY: 'test', ARK_STAGING_SUPABASE_SECRET_KEY: 'test',
    ARK_STAGING_DATABASE_URL: 'postgres://test@127.0.0.1/test', ARK_STAGING_STATUS_SECRET: 'a'.repeat(32),
  }), /not allowed/);
});
