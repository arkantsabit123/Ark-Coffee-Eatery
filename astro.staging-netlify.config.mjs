import netlify from '@astrojs/netlify';
import { stagingAstroConfig } from './scripts/staging-astro-config.mjs';
import { netlifyStagingTarget } from './src/server/staging-netlify-target.mjs';

export default stagingAstroConfig(
  netlify({ excludeFiles: ['.env*'], cacheOnDemandPages: false, imageCDN: false, devFeatures: false }),
  './.local/netlify-staging-dist',
  netlifyStagingTarget(process.env),
);
