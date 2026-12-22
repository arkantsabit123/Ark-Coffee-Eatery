import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { createStagingApi } from './staging-api.mjs';
import { stagingAuthForRequest } from './staging-auth.mjs';
import { createStagingOrderStore } from './staging-orders.mjs';
import { isNetlifyProductionOrigin } from './production-netlify-target.mjs';

const stagingProject = 'vdvipvwahlmjmdohnzre';

/** @param {NodeJS.ProcessEnv} env @param {string} netlifyOrigin */
export function productionRuntime(env = process.env, netlifyOrigin = 'local') {
  const hosted = isNetlifyProductionOrigin(netlifyOrigin);
  if (env.NETLIFY === 'true' && (env.CONTEXT !== 'production' || !hosted)) throw new Error('Production context only.');
  if (netlifyOrigin !== 'local' && !hosted) throw new Error('Invalid production origin.');
  const origin = hosted ? netlifyOrigin : 'http://127.0.0.1:4324';
  const config = {
    secure: hosted,
    supabaseUrl: env.ARK_PRODUCTION_SUPABASE_URL,
    publishableKey: env.ARK_PRODUCTION_SUPABASE_PUBLISHABLE_KEY,
  };
  const {
    ARK_PRODUCTION_DATABASE_URL: databaseUrl,
    ARK_PRODUCTION_STATUS_SECRET: secret,
    ARK_PRODUCTION_SUPABASE_SECRET_KEY: storageKey,
    ARK_PRODUCTION_DATABASE_CA: ca,
    ARK_PRODUCTION_TRANSFER_LABEL: transferLabel,
    ARK_PRODUCTION_TRANSFER_DESTINATION: transferDestination,
    ARK_PRODUCTION_TRANSFER_RECIPIENT: transferRecipient,
  } = env;
  if (!config.supabaseUrl || !config.publishableKey || !databaseUrl || !secret || secret.length < 32 || !storageKey
    || !transferLabel || !transferDestination || !transferRecipient) {
    throw new Error('Production credentials and manual-transfer instructions are not configured.');
  }
  const provider = new URL(config.supabaseUrl);
  const database = new URL(databaseUrl);
  const projectRef = provider.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
  const directDatabase = projectRef && database.hostname === `db.${projectRef}.supabase.co`;
  const pooledDatabase = projectRef && database.hostname.endsWith('.pooler.supabase.com')
    && database.username.endsWith(`.${projectRef}`);
  const isOwnerLogin = /^(postgres|supabase_admin|service_role|authenticator)(\.|$)/i.test(decodeURIComponent(database.username));
  if (hosted ? provider.protocol !== 'https:' || !projectRef || projectRef === stagingProject
      || (!directDatabase && !pooledDatabase) || isOwnerLogin
    : provider.protocol !== 'http:' || provider.hostname !== '127.0.0.1' || database.hostname !== '127.0.0.1') {
    throw new Error('Production service origins are not allowed.');
  }
  if (!['postgres:', 'postgresql:'].includes(database.protocol)) throw new Error('Invalid database URL.');
  if (hosted && (!ca || [...database.searchParams.keys()].some((name) => name.startsWith('ssl')))) {
    throw new Error('Use a separate production CA and do not put SSL overrides in the database URL.');
  }
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: hosted ? { ca, rejectUnauthorized: true } : false,
    max: 4,
    connectionTimeoutMillis: 4000,
    statement_timeout: 5000,
    types: { getTypeParser: (oid, format) => oid === 1082 ? (value) => value : pg.types.getTypeParser(oid, format) },
  });
  pool.on('error', () => console.error('A production database connection was lost.'));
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
  let roleCheck;
  const verifyRole = async () => {
    roleCheck ??= pool.query("select pg_has_role(current_user, 'ark_production_app', 'member') as allowed")
      .then(({ rows }) => rows[0]?.allowed === true);
    if (!await roleCheck) throw new Error('Production database login is not least-privilege.');
  };
  const api = createStagingApi({
    store,
    storage,
    origin,
    mode: 'production',
    allowedPaymentMethods: new Set(['bca']),
    rateLimit: (scope, key, limit, windowSeconds) => store.consumeRateLimit(scope, key, limit, windowSeconds),
    paymentInstructions: `${transferLabel}: ${transferDestination}. Recipient: ${transferRecipient}. Use the order code as the transfer reference.`,
    authForRequest: (context) => stagingAuthForRequest(context, config, store),
  });
  return async (context) => {
    await verifyRole();
    return api(context);
  };
}
