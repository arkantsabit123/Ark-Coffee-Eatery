import assert from 'node:assert/strict';
import test from 'node:test';
import { netlifyProductionAllowsRequest, netlifyProductionTarget } from '../src/server/production-netlify-target.mjs';
import { productionRuntime } from '../src/server/production-runtime.mjs';

const origin = 'https://ark-coffee-ordering.netlify.app';
const baseEnv = {
  NETLIFY: 'true',
  CONTEXT: 'production',
  SITE_NAME: 'ark-coffee-ordering',
  URL: origin,
  ARK_PRODUCTION_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  ARK_PRODUCTION_SUPABASE_PUBLISHABLE_KEY: 'unused-test-key',
  ARK_PRODUCTION_SUPABASE_SECRET_KEY: 'unused-test-key',
  ARK_PRODUCTION_DATABASE_URL: 'postgres://ark_production_login@db.abcdefghijklmnopqrst.supabase.co/postgres',
  ARK_PRODUCTION_DATABASE_CA: 'synthetic-ca',
  ARK_PRODUCTION_STATUS_SECRET: 'a'.repeat(32),
  ARK_PRODUCTION_TRANSFER_LABEL: 'Bank transfer',
  ARK_PRODUCTION_TRANSFER_DESTINATION: 'configured-privately',
  ARK_PRODUCTION_TRANSFER_RECIPIENT: 'Configured recipient',
};

test('Netlify production target accepts only the canonical production site', () => {
  assert.equal(netlifyProductionTarget({}), 'local');
  assert.equal(netlifyProductionTarget(baseEnv), origin);
  for (const context of ['deploy-preview', 'branch-deploy', 'dev', undefined]) {
    assert.throws(() => netlifyProductionTarget({ ...baseEnv, CONTEXT: context }), /Production context/);
  }
  assert.throws(() => netlifyProductionTarget({ ...baseEnv, URL: 'https://deploy-preview-1--ark-coffee-ordering.netlify.app' }), /canonical/);
  assert.throws(() => netlifyProductionTarget({ ...baseEnv, URL: 'https://another.netlify.app' }), /canonical/);
  assert.equal(netlifyProductionAllowsRequest(origin, new URL(`${origin}/admin/`)), true);
  assert.equal(netlifyProductionAllowsRequest(origin, new URL('http://localhost/admin/'), new Headers({ 'X-Forwarded-Host': new URL(origin).host })), true);
  assert.equal(netlifyProductionAllowsRequest(origin, new URL('https://another.netlify.app/admin/')), false);
  assert.equal(netlifyProductionAllowsRequest('local', new URL('http://127.0.0.1:4324/admin/')), true);
});

test('production runtime rejects staging, owner credentials, missing CA and incomplete transfer configuration', () => {
  assert.throws(() => productionRuntime({ ...baseEnv, CONTEXT: 'deploy-preview' }, origin), /Production context/);
  assert.throws(() => productionRuntime({ ...baseEnv, ARK_PRODUCTION_DATABASE_CA: '' }, origin), /separate production CA/);
  assert.throws(() => productionRuntime({ ...baseEnv, ARK_PRODUCTION_TRANSFER_RECIPIENT: '' }, origin), /not configured/);
  assert.throws(() => productionRuntime({
    ...baseEnv,
    ARK_PRODUCTION_SUPABASE_URL: 'https://vdvipvwahlmjmdohnzre.supabase.co',
    ARK_PRODUCTION_DATABASE_URL: 'postgres://ark_production_login@db.vdvipvwahlmjmdohnzre.supabase.co/postgres',
  }, origin), /not allowed/);
  assert.throws(() => productionRuntime({
    ...baseEnv,
    ARK_PRODUCTION_DATABASE_URL: baseEnv.ARK_PRODUCTION_DATABASE_URL.replace('ark_production_login', 'postgres'),
  }, origin), /not allowed/);
});

test('production runtime initializes only with a separate Supabase project and complete manual-transfer config', () => {
  assert.equal(typeof productionRuntime(baseEnv, origin), 'function');
});
