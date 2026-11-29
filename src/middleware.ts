import { defineMiddleware } from 'astro:middleware';
import { netlifyStagingAllowsRequest } from './server/staging-netlify-target.mjs';

export const onRequest = defineMiddleware(async (context, next) => {
  if (!__ARK_STAGING__) return next();
  const response = netlifyStagingAllowsRequest(
    __ARK_NETLIFY_STAGE__, context.url, context.request.headers,
  )
    ? await next() : new Response('Not found', { status: 404 });
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
