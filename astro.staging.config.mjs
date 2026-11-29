import vercel from '@astrojs/vercel';
import { stagingAstroConfig } from './scripts/staging-astro-config.mjs';

if (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'preview') {
  throw new Error('The Ark staging configuration can only build a Vercel Preview.');
}

export default stagingAstroConfig(vercel(), './.local/staging-dist');
