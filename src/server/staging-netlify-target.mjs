const siteNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const previewPattern = /^https:\/\/(?:deploy-preview-\d+|[a-f0-9]{24})--[a-z0-9]+(?:-[a-z0-9]+)*\.netlify\.app$/;

export function netlifyStagingTarget(env) {
  if (env.VERCEL === '1') throw new Error('Use the Vercel staging configuration on Vercel.');
  if (env.NETLIFY !== 'true') return 'local';
  if (env.CONTEXT !== 'deploy-preview') throw new Error('Ark staging only builds in Netlify draft or Deploy Preview contexts.');
  const origin = env.DEPLOY_PRIME_URL;
  if (!previewPattern.test(origin ?? '') || !siteNamePattern.test(env.SITE_NAME ?? '')
    || !new URL(origin).hostname.endsWith(`--${env.SITE_NAME}.netlify.app`)) {
    throw new Error('Ark staging requires the generated draft or Deploy Preview URL for the target Netlify site.');
  }
  return origin;
}

export function isNetlifyPreviewOrigin(origin) {
  return previewPattern.test(origin ?? '');
}

function requestHost(headers) {
  const forwarded = headers?.get?.('x-forwarded-host')?.split(',')[0]?.trim();
  return (forwarded || headers?.get?.('host') || '').toLowerCase();
}

export function netlifyStagingAllowsRequest(target, url, headers) {
  if (target === null) return true;
  if (target === 'local') return url.protocol === 'http:' && url.hostname === '127.0.0.1';
  if (!isNetlifyPreviewOrigin(target)) return false;
  const expected = new URL(target);
  return url.origin === target || requestHost(headers) === expected.host;
}
