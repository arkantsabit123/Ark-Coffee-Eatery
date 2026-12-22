import type { APIRoute } from 'astro';
import { productionRuntime } from './production-runtime.mjs';

let handle: ReturnType<typeof productionRuntime> | undefined;

const unavailable = () => Response.json({ error: 'Ordering is temporarily unavailable. Please use WhatsApp.' }, {
  status: 503,
  headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Retry-After': '60' },
});

export const ALL: APIRoute = async (context) => {
  if (!handle) {
    try {
      handle = productionRuntime(undefined, __ARK_NETLIFY_PRODUCTION__);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown initialization failure.';
      console.error(`Production runtime initialization failed: ${reason}`);
      return unavailable();
    }
  }
  try {
    return await handle(context);
  } catch {
    console.error('A production request failed after runtime initialization.');
    return unavailable();
  }
};
