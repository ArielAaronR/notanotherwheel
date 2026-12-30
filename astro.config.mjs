import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';
import hosting from './hosting.mjs';

const cfg = JSON.parse(readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));
// siteUrl wins; otherwise Netlify tells the build which address the site has
const site = String(cfg.siteUrl || process.env.URL || 'http://localhost:4321').replace(/\/+$/, '');
if (!/^(https:\/\/[a-z0-9.-]+|http:\/\/localhost:\d+)$/i.test(site)) throw new Error('site.config.json: siteUrl should look like https://example.com');

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  integrations: [sitemap({ filter: p => !/\/(privacy|terms|credits)\/$/.test(p) }), hosting({ client: cfg.ads?.googleClient || '', ads: !!(cfg.ads?.slotBelowGuide || cfg.ads?.slotBelowQuestions), site })],
});
