import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://arkantsabit123.github.io',
  base: '/Ark-Coffee-Eatery/',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
    define: {
      __ARK_STAGING__: 'false',
      __ARK_PRODUCTION__: 'false',
      __ARK_NETLIFY_STAGE__: 'null',
      __ARK_NETLIFY_PRODUCTION__: 'null',
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8788',
          changeOrigin: false,
        },
      },
    },
  },
});
