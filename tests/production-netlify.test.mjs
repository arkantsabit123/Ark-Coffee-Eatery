import assert from 'node:assert/strict';
import test from 'node:test';

const enabled = process.env.ARK_TEST_PRODUCTION_ARTIFACT === 'local';
const artifact = new URL('../.netlify/v1/functions/ssr/ssr.mjs', import.meta.url);

test('the local production artifact renders production copy and fails closed without credentials', { skip: !enabled }, async () => {
  const { default: handler } = await import(`${artifact.href}?production-artifact=${Date.now()}`);
  const origin = 'http://127.0.0.1:4324';
  const run = (path, init) => handler(new Request(origin + path, init), { ip: '127.0.0.1' });

  const admin = await run('/admin/');
  assert.equal(admin.status, 200);
  const adminHtml = await admin.text();
  assert.match(adminHtml, /Private staff portal/);
  assert.doesNotMatch(adminHtml, /Local demo orders only/);
  assert.equal(admin.headers.get('x-robots-tag'), 'noindex, nofollow');

  const status = await run('/order-status/');
  assert.equal(status.status, 200);
  const statusHtml = await status.text();
  assert.match(statusHtml, /Uploading a file does not mean payment has been accepted/);
  assert.doesNotMatch(statusHtml, /6250649621|081295709620/);

  const unavailable = await run('/api/health');
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get('retry-after'), '60');
  assert.match((await unavailable.json()).error, /WhatsApp/);
});
