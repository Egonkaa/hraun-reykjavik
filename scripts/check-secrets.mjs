#!/usr/bin/env node
// Verifies the FLUX key never reaches the browser: scans the built client
// bundle (dist/client) and, if a server is running, the served HTML and JS.
//   node --env-file=.env scripts/check-secrets.mjs [http://127.0.0.1:4321]
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const key = (process.env.FLUX_API_KEY || process.env.BFL_API_KEY || '').trim();
if (!key) { console.error('No FLUX_API_KEY in env: nothing to check against.'); process.exit(2); }

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

let leaks = 0, files = 0;
const needles = [key, key.slice(0, 12)];
for await (const f of walk(path.join(process.cwd(), 'dist', 'client'))) {
  if (/\.(avif|webp|png|jpe?g|woff2?)$/.test(f)) continue;
  files++;
  const text = await readFile(f, 'utf8');
  if (needles.some((n) => text.includes(n))) { leaks++; console.error(`LEAK in ${f}`); }
}
console.log(`dist/client: ${files} text files scanned, ${leaks} leaks`);

const base = process.argv[2];
if (base) {
  const html = await (await fetch(base)).text();
  const scripts = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => new URL(m[1], base).href);
  const bodies = [html, ...(await Promise.all(scripts.map(async (u) => (await fetch(u)).text())))];
  const served = bodies.filter((b) => needles.some((n) => b.includes(n))).length;
  console.log(`served: HTML + ${scripts.length} scripts scanned, ${served} leaks`);
  leaks += served;
}
process.exit(leaks ? 1 : 0);
