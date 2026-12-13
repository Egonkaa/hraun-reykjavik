// @ts-check
import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

// Vercel sets VERCEL=1 during its builds; everywhere else the standalone Node
// server is used (npm start). The image cache and its config are bundled into
// the Vercel function so pages and /api/images can read them from disk.
const onVercel = Boolean(process.env.VERCEL);

// Delivery variants only: originals and keyed masters stay out of the bundle.
function cacheVariants() {
  const base = './cache/flux';
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((d) => fs.readdirSync(`${base}/${d.name}`)
      .filter((f) => !/^(original|keyed)\./.test(f))
      .map((f) => `${base}/${d.name}/${f}`));
}

export default defineConfig({
  output: 'server',
  adapter: onVercel
    ? vercel({ includeFiles: ['./config/images.json', './cache/flux/manifest.json', ...cacheVariants()] })
    : node({ mode: 'standalone' }),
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
