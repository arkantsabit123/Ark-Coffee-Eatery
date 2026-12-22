import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export function productionAstroConfig(adapter, outDir, netlifyOrigin = 'local') {
  return defineConfig({
    output: 'server',
    session: false,
    adapter,
    outDir,
    integrations: [{
      name: 'ark-production-api',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          injectRoute({ pattern: '/api/[...route]', entrypoint: './src/server/production-route.ts', prerender: false });
        },
      },
    }],
    vite: {
      plugins: [tailwindcss()],
      define: {
        __ARK_STAGING__: 'true',
        __ARK_PRODUCTION__: 'true',
        __ARK_NETLIFY_STAGE__: 'null',
        __ARK_NETLIFY_PRODUCTION__: JSON.stringify(netlifyOrigin),
      },
      server: { strictPort: true },
    },
  });
}
