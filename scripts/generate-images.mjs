#!/usr/bin/env node
// Generate every image in config/images.json with FLUX and store optimised
// variants in cache/flux/. Images whose prompt/params have not changed are
// skipped, so re-running costs nothing.
//
//   npm run generate:images                      # all missing / changed
//   npm run generate:images -- --only hero-city  # one (comma-separate for more)
//   npm run generate:images -- --force --only hero-city
//   npm run generate:images -- --dry-run         # show what would be generated
//   npm run generate:images -- --credits         # show remaining FLUX credits
//   npm run generate:images -- --reprocess       # rebuild variants from kept originals (free)

import { loadConfig, readManifest, entryHash, ensureImage, hasKey, credits, reprocess, PROCESS_VERSION } from '../src/server/flux-core.mjs';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };

const force = flag('--force');
const dry = flag('--dry-run');
const only = opt('--only') ? new Set(opt('--only').split(',').map((s) => s.trim())) : null;

const log = (m) => console.log(`[flux] ${m}`);

if (flag('--reprocess')) {
  const config = await loadConfig();
  const ids = config.images.map((e) => e.id).filter((id) => !only || only.has(id));
  for (const id of ids) {
    try { await reprocess(id); log(`reprocessed ${id}`); }
    catch (e) { console.error(`[flux] ${id}: ${e.message}`); }
  }
  process.exit(0);
}

// Offline step first: cached images whose generation inputs are unchanged but
// whose processing is out of date get rebuilt from their originals for free.
{
  const config = await loadConfig();
  const manifest = await readManifest();
  for (const e of config.images) {
    const rec = manifest.images[e.id];
    if (rec && rec.hash === entryHash(config, e) && (rec.processVersion || 0) < PROCESS_VERSION && !force) {
      try { await reprocess(e.id); log(`reprocessed ${e.id} (processing v${PROCESS_VERSION})`); } catch (err) { log(`reprocess ${e.id} failed: ${err.message}`); }
    }
  }
}

if (!hasKey()) {
  console.error('[flux] FLUX_API_KEY is not set. Copy .env.example to .env and add your key from https://dashboard.bfl.ai/');
  process.exit(1);
}

if (flag('--credits')) {
  log(`credits: ${await credits()}`);
  process.exit(0);
}

const config = await loadConfig();
const manifest = await readManifest();
const todo = config.images.filter((e) => {
  if (only && !only.has(e.id)) return false;
  if (force) return true;
  const rec = manifest.images[e.id];
  return !rec || rec.hash !== entryHash(config, e);
});

if (only) for (const id of only) if (!config.images.some((e) => e.id === id)) log(`warning: unknown id "${id}"`);

log(`${config.images.length} images configured, ${todo.length} to generate${force ? ' (forced)' : ''}`);
if (!todo.length) { log('nothing to do, cache is up to date'); process.exit(0); }
if (dry) { todo.forEach((e) => log(`would generate ${e.id} ${e.width}x${e.height}`)); process.exit(0); }

try { log(`credits before: ${await credits()}`); } catch (e) { log(`credits check skipped: ${e.message}`); }

const results = await Promise.allSettled(todo.map((e) => ensureImage(e.id, { force: true, log })));
let failed = 0;
results.forEach((r, i) => {
  if (r.status === 'rejected') { failed++; console.error(`[flux] FAILED ${todo[i].id}: ${r.reason && r.reason.message}`); }
});

try { log(`credits after: ${await credits()}`); } catch {}
log(`${todo.length - failed} generated, ${failed} failed`);
process.exit(failed ? 1 : 0);
