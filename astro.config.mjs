// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://trumpstoadies.com',
  base: process.env.BASE_URL ?? '/toadies',
  integrations: [sitemap()],
});

