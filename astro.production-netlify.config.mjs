import netlify from '@astrojs/netlify';
import { productionAstroConfig } from './scripts/production-astro-config.mjs';
import { netlifyProductionTarget } from './src/server/production-netlify-target.mjs';

export default productionAstroConfig(
  netlify({ excludeFiles: ['.env*'], cacheOnDemandPages: false, imageCDN: false, devFeatures: false }),
  './.local/netlify-production-dist',
  netlifyProductionTarget(process.env),
);
