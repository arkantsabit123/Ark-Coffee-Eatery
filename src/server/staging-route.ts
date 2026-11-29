import type { APIRoute } from 'astro';
import { stagingRuntime } from './staging-runtime.mjs';

let handle: ReturnType<typeof stagingRuntime> | undefined;

export const ALL: APIRoute = async (context) => {
  try {
    handle ??= stagingRuntime(undefined, __ARK_NETLIFY_STAGE__);
    return await handle(context);
  } catch {
    return Response.json({ error: 'Staging runtime is unavailable.' }, {
      status: 503, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }
};
