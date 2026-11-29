import type { APIRoute } from 'astro';
import { stagingRuntime } from './staging-runtime.mjs';

let handle: ReturnType<typeof stagingRuntime> | undefined;

function unavailable() {
  return Response.json({ error: 'Staging runtime is unavailable.' }, {
    status: 503, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export const ALL: APIRoute = async (context) => {
  if (!handle) {
    try {
      handle = stagingRuntime(undefined, __ARK_NETLIFY_STAGE__);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown initialization failure.';
      console.error(`Staging runtime initialization failed: ${reason}`);
      return unavailable();
    }
  }
  try {
    return await handle(context);
  } catch {
    console.error('A staging request failed after runtime initialization.');
    return unavailable();
  }
};
