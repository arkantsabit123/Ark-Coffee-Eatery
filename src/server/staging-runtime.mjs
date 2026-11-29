import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { createStagingApi } from './staging-api.mjs';
import { stagingAuthForRequest } from './staging-auth.mjs';
import { createStagingOrderStore } from './staging-orders.mjs';
import { isNetlifyPreviewOrigin } from './staging-netlify-target.mjs';

const stagingProject = 'vdvipvwahlmjmdohnzre';

/** @param {NodeJS.ProcessEnv} env @param {string | null} netlifyStage */
export function stagingRuntime(env = process.env, netlifyStage = null) {
  const vercel = env.VERCEL === '1';
  const netlify = isNetlifyPreviewOrigin(netlifyStage);
  const hosted = vercel || netlify;
  if ((vercel && (env.VERCEL_ENV !== 'preview' || netlifyStage !== null))
    || (env.NETLIFY === 'true' && (!netlify || (env.CONTEXT && env.CONTEXT !== 'deploy-preview')))) {
    throw new Error('Staging only.');
  }
  if (netlifyStage !== null && netlifyStage !== 'local' && !netlify) throw new Error('Invalid staging origin.');
  const localOrigin = netlifyStage === 'local' ? 'http://127.0.0.1:4323' : 'http://127.0.0.1:4322';
  const origin = netlify ? netlifyStage : vercel ? `https://${env.VERCEL_URL}` : (env.ARK_STAGING_ORIGIN ?? localOrigin);
  if ((vercel && !/^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? ''))
    || (!hosted && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))) throw new Error('Invalid staging origin.');
  const config = { secure: hosted, supabaseUrl: env.ARK_STAGING_SUPABASE_URL, publishableKey: env.ARK_STAGING_SUPABASE_PUBLISHABLE_KEY };
  const { ARK_STAGING_DATABASE_URL: databaseUrl, ARK_STAGING_STATUS_SECRET: secret,
    ARK_STAGING_SUPABASE_SECRET_KEY: storageKey, ARK_STAGING_DATABASE_CA: ca } = env;
  if (!config.supabaseUrl || !config.publishableKey || !databaseUrl || !secret || secret.length < 32 || !storageKey) {
    throw new Error('Staging credentials are not configured.');
  }
  const provider = new URL(config.supabaseUrl);
  const database = new URL(databaseUrl);
  const stagingDbHost = database.hostname === `db.${stagingProject}.supabase.co`;
  const stagingPooler = database.hostname.endsWith('.pooler.supabase.com')
    && database.username.endsWith(`.${stagingProject}`);
  const isOwnerLogin = /^(postgres|supabase_admin|service_role|authenticator)(\.|$)/i.test(decodeURIComponent(database.username));
  if (hosted ? provider.origin !== `https://${stagingProject}.supabase.co` || !(stagingDbHost || stagingPooler) || isOwnerLogin
    : provider.protocol !== 'http:' || provider.hostname !== '127.0.0.1' || database.hostname !== '127.0.0.1') {
    throw new Error('Staging service origins are not allowed.');
  }
  if (database.protocol !== 'postgres:' && database.protocol !== 'postgresql:') throw new Error('Invalid database URL.');
  if (hosted && (!ca || [...database.searchParams.keys()].some((name) => name.startsWith('ssl')))) {
    throw new Error('Use a separate staging CA and do not put SSL overrides in the database URL.');
  }
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: hosted ? { ca, rejectUnauthorized: true } : false,
    max: 4, connectionTimeoutMillis: 4000, statement_timeout: 5000,
    types: { getTypeParser: (oid, format) => oid === 1082 ? (value) => value : pg.types.getTypeParser(oid, format) },
  });
  pool.on('error', () => console.error('A staging database connection was lost.'));
  const store = createStagingOrderStore(pool, secret);
  const bucket = createClient(config.supabaseUrl, storageKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from('ark-payment-proofs');
  const storage = {
    async upload(proof) {
      const { error } = await bucket.upload(proof.key, proof.bytes, { contentType: proof.mediaType, upsert: false });
      if (error) throw new Error('Storage upload failed.');
    },
    async download(key) {
      const { data, error } = await bucket.download(key);
      if (error) throw new Error('Storage download failed.');
      return data;
    },
    async remove(key) {
      const { error } = await bucket.remove([key]);
      if (error) throw new Error('Storage cleanup failed.');
    },
  };
  return createStagingApi({ store, storage, origin, authForRequest: (context) => stagingAuthForRequest(context, config, store) });
}
