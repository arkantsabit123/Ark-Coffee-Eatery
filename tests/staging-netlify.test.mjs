import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { netlifyStagingAllowsRequest, netlifyStagingTarget } from '../src/server/staging-netlify-target.mjs';
import { stagingRuntime } from '../src/server/staging-runtime.mjs';

const preview = process.env.ARK_TEST_NETLIFY_PREVIEW_ORIGIN
  ?? 'https://deploy-preview-7--ark-coffee-eatery-staging.netlify.app';
const draft = 'https://0123456789abcdef01234567--ark-coffee-eatery-staging.netlify.app';
const deploy = { NETLIFY: 'true', CONTEXT: 'deploy-preview', SITE_NAME: 'ark-coffee-eatery-staging', DEPLOY_PRIME_URL: preview };

test('Netlify staging build accepts only generated draft or preview URLs and keeps local builds loopback-only', () => {
  assert.equal(netlifyStagingTarget({}), 'local');
  assert.equal(netlifyStagingTarget(deploy), preview);
  assert.equal(netlifyStagingTarget({ ...deploy, DEPLOY_PRIME_URL: draft }), draft);
  for (const context of ['production', 'branch-deploy', 'dev', undefined]) {
    assert.throws(() => netlifyStagingTarget({ ...deploy, CONTEXT: context }), /only builds/);
  }
  for (const url of ['https://ark-coffee-eatery-staging.netlify.app', 'https://deploy-preview-7--another.netlify.app',
    preview + '/admin', preview + '.example.test']) {
    assert.throws(() => netlifyStagingTarget({ ...deploy, DEPLOY_PRIME_URL: url }), /generated draft or Deploy Preview/);
  }
  assert.throws(() => netlifyStagingTarget({ VERCEL: '1' }), /Vercel staging/);
  assert.equal(netlifyStagingAllowsRequest(preview, new URL(preview + '/admin/')), true);
  assert.equal(netlifyStagingAllowsRequest(draft, new URL(draft + '/admin/')), true);
  assert.equal(netlifyStagingAllowsRequest(preview, new URL('http://localhost/admin/'), new Headers({ Host: new URL(preview).host })), true);
  assert.equal(netlifyStagingAllowsRequest(preview, new URL('http://localhost/admin/'), new Headers({ 'X-Forwarded-Host': new URL(preview).host })), true);
  assert.equal(netlifyStagingAllowsRequest(preview, new URL('http://localhost/admin/'), new Headers({ Host: 'another.netlify.app' })), false);
  assert.equal(netlifyStagingAllowsRequest(preview, new URL('https://ark-coffee-eatery-staging.netlify.app/admin/')), false);
  assert.equal(netlifyStagingAllowsRequest('local', new URL('http://127.0.0.1:4323')), true);
  assert.equal(netlifyStagingAllowsRequest('local', new URL(preview)), false);
  assert.throws(() => stagingRuntime({ NETLIFY: 'true', CONTEXT: 'production' }, preview), /Staging only/);
  assert.throws(() => stagingRuntime({ NETLIFY: 'true' }, 'local'), /Staging only/);
});

test('Netlify staging build preserves hosted Supabase and TLS checks', () => {
  const env = {
    NETLIFY: 'true', CONTEXT: 'deploy-preview',
    ARK_STAGING_SUPABASE_URL: 'https://vdvipvwahlmjmdohnzre.supabase.co',
    ARK_STAGING_SUPABASE_PUBLISHABLE_KEY: 'unused-test-key',
    ARK_STAGING_SUPABASE_SECRET_KEY: 'unused-test-key',
    ARK_STAGING_DATABASE_URL: 'postgres://ark_staging_login@db.vdvipvwahlmjmdohnzre.supabase.co/postgres',
    ARK_STAGING_STATUS_SECRET: 'local-fixture-not-a-hosted-secret',
  };
  assert.throws(() => stagingRuntime(env, preview), /separate staging CA/);
  assert.throws(() => stagingRuntime({ ...env, ARK_STAGING_SUPABASE_URL: 'https://another.supabase.co' }, preview), /not allowed/);
  assert.throws(() => stagingRuntime({ ...env, ARK_STAGING_DATABASE_URL: env.ARK_STAGING_DATABASE_URL.replace('ark_staging_login', 'postgres') }, preview), /not allowed/);
});

const localDatabase = process.env.ARK_TEST_POSTGRES_URL;
const localArtifact = process.env.ARK_TEST_NETLIFY_ARTIFACT === 'local';
const previewArtifact = process.env.ARK_TEST_NETLIFY_ARTIFACT === 'preview';
const artifact = new URL('../.netlify/v1/functions/ssr/ssr.mjs', import.meta.url);

test('the emitted local Netlify function handles checkout and rejects unauthenticated access', { skip: !localArtifact || !localDatabase }, async (t) => {
  const db = new URL(localDatabase);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/ark_staging_test\w*$/);
  db.searchParams.set('options', '-c role=ark_staging_app');
  const testEnv = {
    ARK_STAGING_DATABASE_URL: db.href,
    ARK_STAGING_SUPABASE_URL: 'http://127.0.0.1:9',
    ARK_STAGING_SUPABASE_PUBLISHABLE_KEY: 'synthetic-test-key',
    ARK_STAGING_SUPABASE_SECRET_KEY: 'synthetic-test-key',
    ARK_STAGING_STATUS_SECRET: randomBytes(32).toString('base64url'),
  };
  for (const [name, value] of Object.entries(testEnv)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => { if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
  }
  const { default: handler } = await import(artifact.href);
  const local = 'http://127.0.0.1:4323';
  const run = (path, init) => handler(new Request(local + path, init), { ip: '127.0.0.1' });
  const admin = await run('/admin/');
  assert.equal(admin.status, 200);
  assert.match(admin.headers.get('cache-control'), /no-store/);
  assert.equal(admin.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(await admin.text(), /data-admin-mfa/);
  assert.equal((await run('/api/admin/orders')).status, 401);
  assert.equal((await handler(new Request(preview + '/admin/'), { ip: '127.0.0.1' })).status, 404);
  const checkout = {
    method: 'POST',
    headers: { Origin: local, 'Content-Type': 'application/json', 'Idempotency-Key': randomBytes(24).toString('hex') },
    body: JSON.stringify({
      name: 'Synthetic Netlify Guest', phone: '6280000000000', fulfillment: 'takeaway', paymentMethod: 'cash',
      items: [{ itemId: 'espresso', quantity: 2, note: '', unitPrice: 1 }],
    }),
  };
  const first = await run('/api/orders', checkout);
  assert.equal(first.status, 201);
  const order = await first.json();
  assert.equal(order.order.total, 44000);
  const replay = await run('/api/orders', checkout);
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).orderCode, order.orderCode);
  assert.equal((await run(`/api/orders/${order.orderCode}/status`)).status, 404);
  const privateStatus = await run(`/api/orders/${order.orderCode}/status`, {
    headers: { Authorization: `Bearer ${order.receiptToken}` },
  });
  assert.equal(privateStatus.status, 200);
});

test('the emitted preview function only answers its pinned hostname', { skip: !previewArtifact }, async () => {
  const { default: handler } = await import(artifact.href);
  const run = (url) => handler(new Request(url, { headers: { 'X-Forwarded-Host': new URL(url).host } }), { ip: '127.0.0.1' });
  const admin = await run(preview + '/admin/');
  assert.equal(admin.status, 200);
  assert.match(admin.headers.get('cache-control'), /no-store/);
  assert.equal((await run('https://ark-coffee-eatery-staging.netlify.app/admin/')).status, 404);
  assert.equal((await run('http://127.0.0.1:4323/admin/')).status, 404);
});
