// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  server: { host: '127.0.0.1', port: 4321 },
  // English now; add a locale here and a dictionary in src/i18n/ to translate.
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
    routing: { prefixDefaultLocale: false },
  },
  // The FLUX key is read with process.env on the server only. Nothing here is
  // exposed with a PUBLIC_ prefix, so Vite never inlines it into client code.
  security: { checkOrigin: true },
});
