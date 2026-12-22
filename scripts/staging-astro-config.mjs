import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export function stagingAstroConfig(adapter, outDir, netlifyStage = null) {
  return defineConfig({
    output: 'server',
    session: false,
    adapter,
    outDir,
    integrations: [{
      name: 'ark-staging-api',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          injectRoute({ pattern: '/api/[...route]', entrypoint: './src/server/staging-route.ts', prerender: false });
        },
      },
    }],
    vite: {
      plugins: [tailwindcss()],
      define: {
        __ARK_STAGING__: 'true',
        __ARK_PRODUCTION__: 'false',
        __ARK_NETLIFY_STAGE__: JSON.stringify(netlifyStage),
        __ARK_NETLIFY_PRODUCTION__: 'null',
      },
      server: { strictPort: true },
    },
  });
}
