const siteNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const productionPattern = /^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.netlify\.app$/;

export function netlifyProductionTarget(env) {
  if (env.NETLIFY !== 'true') return 'local';
  if (env.CONTEXT !== 'production') throw new Error('Ark production only builds in the Netlify Production context.');
  const origin = env.URL;
  if (!productionPattern.test(origin ?? '') || !siteNamePattern.test(env.SITE_NAME ?? '')
    || new URL(origin).hostname !== `${env.SITE_NAME}.netlify.app`) {
    throw new Error('Ark production requires the canonical Netlify site URL.');
  }
  return origin;
}

export function isNetlifyProductionOrigin(origin) {
  return productionPattern.test(origin ?? '') && !new URL(origin).hostname.includes('--');
}

function requestHost(headers) {
  const forwarded = headers?.get?.('x-forwarded-host')?.split(',')[0]?.trim();
  return (forwarded || headers?.get?.('host') || '').toLowerCase();
}

export function netlifyProductionAllowsRequest(target, url, headers) {
  if (target === 'local') return url.protocol === 'http:' && url.hostname === '127.0.0.1';
  if (!isNetlifyProductionOrigin(target)) return false;
  const expected = new URL(target);
  return url.origin === target || requestHost(headers) === expected.host;
}
