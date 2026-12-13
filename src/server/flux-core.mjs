// FLUX (Black Forest Labs) client + on-disk image cache.
//
// SERVER ONLY. This module reads the API key from the environment. It is
// imported by Astro endpoints / server-rendered pages and by the CLI script,
// never by client-side code. Nothing it returns contains the key or the
// upstream signed URLs.
//
// Flow (docs.bfl.ai, checked 2026-12-13):
//   POST https://api.bfl.ai/v1/<model>  header x-key  -> { id, polling_url }
//   GET  polling_url (only that URL; the global host routes to a region)
//        status: Pending | Reasoning | Generating | ... | Ready | Error | Failed
//        Ready -> result.sample = signed URL, valid 10 minutes, no CORS
//   We download the sample immediately and re-serve our own optimised copies.

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Bump PROCESS_VERSION when post-processing (variants, keying) changes. It does
// NOT trigger a paid regeneration: `generate:images -- --reprocess` rebuilds
// variants offline from the kept originals.
const PROCESS_VERSION = 6;
const API_BASE = 'https://api.bfl.ai/v1';
const FATAL_STATUSES = new Set(['Error', 'Failed', 'Content Moderated', 'Request Moderated', 'Task not found']);

// ---------------------------------------------------------------- settings

export function settings() {
  const root = process.cwd();
  return {
    root,
    configPath: process.env.FLUX_CONFIG || path.join(root, 'config', 'images.json'),
    cacheDir: process.env.FLUX_CACHE_DIR || path.join(root, 'cache', 'flux'),
    model: process.env.FLUX_MODEL || null, // null = use config.model
    timeoutMs: num(process.env.FLUX_TIMEOUT_MS, 180_000),
    requestTimeoutMs: num(process.env.FLUX_REQUEST_TIMEOUT_MS, 20_000),
    onDemand: bool(process.env.FLUX_ON_DEMAND),
    allowCustomPrompts: bool(process.env.FLUX_ALLOW_CUSTOM_PROMPTS),
  };
}

export { PROCESS_VERSION };

/** The key never leaves this module except as an outgoing request header. */
function getKey() {
  const k = process.env.FLUX_API_KEY || process.env.BFL_API_KEY || '';
  return k.trim();
}
export function hasKey() { return getKey().length > 0; }

function num(v, d) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; }
function bool(v) { return /^(1|true|yes|on)$/i.test(String(v || '')); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class FluxError extends Error {
  constructor(message, { code = 'flux_error', status = 502, retryable = false } = {}) {
    super(message);
    this.code = code; this.status = status; this.retryable = retryable;
  }
}

// ---------------------------------------------------------------- config

let configCache = null;
export async function loadConfig() {
  const { configPath } = settings();
  const s = await stat(configPath);
  if (configCache && configCache.mtimeMs === s.mtimeMs) return configCache.value;
  const value = JSON.parse(await readFile(configPath, 'utf8'));
  const ids = new Set();
  for (const img of value.images) {
    if (!/^[a-z0-9-]+$/.test(img.id)) throw new Error(`Bad image id "${img.id}"`);
    if (ids.has(img.id)) throw new Error(`Duplicate image id "${img.id}"`);
    ids.add(img.id);
    if (img.width % 16 || img.height % 16) throw new Error(`${img.id}: width/height must be multiples of 16`);
  }
  configCache = { mtimeMs: s.mtimeMs, value };
  return value;
}

export function fullPrompt(config, entry) {
  return `${config.stylePreamble}\n\n${entry.prompt}`;
}

export function entryHash(config, entry) {
  const model = settings().model || config.model;
  const h = createHash('sha1');
  // Only what changes the generated pixels. Processing is versioned separately.
  h.update(JSON.stringify({
    model, prompt: fullPrompt(config, entry),
    w: entry.width, h: entry.height, seed: entry.seed ?? null,
    key: entry.key || null,
  }));
  return h.digest('hex').slice(0, 16);
}

// ---------------------------------------------------------------- manifest

let manifestCache = null;
export async function readManifest() {
  const file = path.join(settings().cacheDir, 'manifest.json');
  try {
    const s = await stat(file);
    if (manifestCache && manifestCache.file === file && manifestCache.mtimeMs === s.mtimeMs) return manifestCache.value;
    const value = JSON.parse(await readFile(file, 'utf8'));
    manifestCache = { file, mtimeMs: s.mtimeMs, value };
    return value;
  } catch {
    return { version: 1, images: {} };
  }
}

let manifestWrite = Promise.resolve();
async function updateManifest(id, record) {
  // Serialise writers so two finished generations cannot clobber each other.
  manifestWrite = manifestWrite.then(async () => {
    const dir = settings().cacheDir;
    await mkdir(dir, { recursive: true });
    manifestCache = null;
    const m = await readManifest();
    m.images[id] = record;
    m.updatedAt = new Date().toISOString();
    await atomicWrite(path.join(dir, 'manifest.json'), JSON.stringify(m, null, 2));
    manifestCache = null;
  });
  return manifestWrite;
}

async function atomicWrite(file, data) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

// ---------------------------------------------------------------- HTTP

async function fetchWithTimeout(url, init = {}, timeoutMs = settings().requestTimeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new FluxError(`Request timed out after ${timeoutMs} ms`, { code: 'timeout', status: 504, retryable: true });
    throw new FluxError(`Network error: ${e.message}`, { code: 'network', status: 502, retryable: true });
  } finally {
    clearTimeout(t);
  }
}

async function submit(model, body) {
  const key = getKey();
  if (!key) throw new FluxError('FLUX_API_KEY is not set', { code: 'no_key', status: 503 });
  let attempt = 0;
  for (;;) {
    attempt++;
    let res;
    try {
      res = await fetchWithTimeout(`${API_BASE}/${encodeURIComponent(model)}`, {
        method: 'POST',
        headers: { 'accept': 'application/json', 'content-type': 'application/json', 'x-key': key },
        body: JSON.stringify(body),
      });
    } catch (e) {
      if (e.retryable && attempt < 4) { await sleep(1000 * 2 ** attempt); continue; }
      throw e;
    }
    if (res.ok) {
      const json = await res.json();
      if (!json.polling_url) throw new FluxError('FLUX response had no polling_url', { code: 'bad_response' });
      return json;
    }
    const text = await safeText(res);
    if (res.status === 402) throw new FluxError('FLUX account has no credits left (402)', { code: 'no_credits', status: 402 });
    if (res.status === 401 || res.status === 403) throw new FluxError(`FLUX rejected the API key (${res.status})`, { code: 'auth', status: 502 });
    if (res.status === 429 && attempt < 8) { await sleep(Math.min(4000 * attempt, 20000)); continue; }
    if (res.status >= 500 && attempt < 4) { await sleep(1500 * 2 ** attempt); continue; }
    throw new FluxError(`FLUX submit failed (${res.status}): ${text.slice(0, 200)}`, { code: 'submit_failed', status: 502 });
  }
}

async function poll(pollingUrl, deadline) {
  const key = getKey();
  // Only ever poll the URL the API handed back (regional host).
  const u = new URL(pollingUrl);
  if (u.protocol !== 'https:' || !/(^|\.)bfl\.ai$/.test(u.hostname)) {
    throw new FluxError('Unexpected polling host', { code: 'bad_response' });
  }
  let delay = 800;
  for (;;) {
    if (Date.now() > deadline) throw new FluxError('FLUX generation timed out', { code: 'timeout', status: 504 });
    await sleep(delay);
    delay = Math.min(delay * 1.25, 4000);
    let res;
    try {
      res = await fetchWithTimeout(pollingUrl, { headers: { 'accept': 'application/json', 'x-key': key } });
    } catch (e) {
      if (e.retryable) continue;
      throw e;
    }
    if (res.status === 429 || res.status >= 500) continue;
    if (!res.ok) throw new FluxError(`FLUX poll failed (${res.status})`, { code: 'poll_failed' });
    const json = await res.json();
    const status = String(json.status || '');
    if (status === 'Ready') {
      const sample = json.result && json.result.sample;
      if (!sample) throw new FluxError('FLUX result had no sample', { code: 'bad_response' });
      return sample;
    }
    if (FATAL_STATUSES.has(status)) {
      throw new FluxError(`FLUX generation ended with status "${status}"`, { code: status === 'Content Moderated' || status === 'Request Moderated' ? 'moderated' : 'generation_failed', status: 422 });
    }
    // Pending, Reasoning, Generating, Queued, anything new: still in progress.
  }
}

async function download(sampleUrl) {
  const u = new URL(sampleUrl);
  if (u.protocol !== 'https:' || !/(^|\.)bfl\.ai$/.test(u.hostname)) {
    throw new FluxError('Unexpected delivery host', { code: 'bad_response' });
  }
  const res = await fetchWithTimeout(sampleUrl, {}, 60_000);
  if (!res.ok) throw new FluxError(`Download failed (${res.status})`, { code: 'download_failed' });
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1024) throw new FluxError('Downloaded image is empty', { code: 'download_failed' });
  return buf;
}

async function safeText(res) { try { return await res.text(); } catch { return ''; } }

/** Raw generation: returns the image bytes. */
export async function generateRaw({ model, prompt, width, height, seed, outputFormat = 'png' }) {
  const s = settings();
  const deadline = Date.now() + s.timeoutMs;
  const body = { prompt, width, height, output_format: outputFormat, safety_tolerance: 2 };
  if (Number.isInteger(seed)) body.seed = seed;
  const job = await submit(model, body);
  const sample = await poll(job.polling_url, deadline);
  return download(sample);
}

export async function credits() {
  const key = getKey();
  if (!key) throw new FluxError('FLUX_API_KEY is not set', { code: 'no_key', status: 503 });
  const res = await fetchWithTimeout(`${API_BASE}/credits`, { headers: { 'x-key': key, accept: 'application/json' } });
  if (!res.ok) throw new FluxError(`Credits check failed (${res.status})`);
  return (await res.json()).credits;
}

// ---------------------------------------------------------------- processing

/**
 * Key a flat green backdrop into real alpha. The generated "chroma green" is
 * never exactly #00FF00 (hero-near came back as ~rgb(14,143,61)), so the key
 * colour is sampled from the top rows of the frame (always backdrop in our
 * prompts) and alpha follows the colour distance from it. Edge pixels get
 * their green spill clamped.
 */
async function chromaKey(buf) {
  const { data: px, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // sample key colour: median of the top 6 rows
  const rs = [], gs = [], bs = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < W; x += 3) {
    const i = (y * W + x) * 4; rs.push(px[i]); gs.push(px[i + 1]); bs.push(px[i + 2]);
  }
  const med = (a) => a.sort((m, n) => m - n)[a.length >> 1];
  const kr = med(rs), kg = med(gs), kb = med(bs);
  const T0 = 46, T1 = 118; // distance band: fully keyed -> fully opaque
  const keyExcess = Math.max(24, kg - Math.max(kr, kb));
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const dist = Math.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2);
    const aDist = dist <= T0 ? 0 : dist >= T1 ? 255 : 255 * ((dist - T0) / (T1 - T0));
    // Greenness relative to the backdrop's own: dark lava rock and grey moss
    // sit close to the key in RGB distance but carry almost no green excess.
    const ratio = (g - Math.max(r, b)) / keyExcess;
    const aGreen = ratio <= 0.3 ? 255 : ratio >= 0.72 ? 0 : 255 * (1 - (ratio - 0.3) / 0.42);
    let a = Math.round(Math.max(aDist, aGreen));
    a = Math.max(0, Math.min(255, a));
    if (a > 0 && a < 255 && g > Math.max(r, b)) px[i + 1] = Math.min(g, Math.max(r, b) + 6); // despill
    px[i + 3] = Math.min(px[i + 3], a);
  }
  const keyed = sharp(px, { raw: info });
  const alpha = await keyed.clone().extractChannel(3).blur(0.6).toBuffer();
  const rgb = await keyed.clone().removeAlpha().toBuffer();
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
    .joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } })
    .png()
    .toBuffer();
}

async function processImage(id, entry, original, hash, model) {
  const dir = path.join(settings().cacheDir, id);
  const tmpDir = `${dir}.tmp-${process.pid}-${Date.now()}`;
  await mkdir(tmpDir, { recursive: true });

  const ext = entry.key === 'chroma' ? 'png' : 'jpg';
  await writeFile(path.join(tmpDir, `original.${ext}`), original);

  let master = original;
  if (entry.key === 'chroma') {
    master = await chromaKey(original);
    await writeFile(path.join(tmpDir, 'keyed.png'), master);
  }
  const meta = await sharp(master).metadata();
  const alpha = entry.key === 'chroma';
  const widths = [...new Set((entry.widths || [640, 1024, 1536])
    .map((w) => Math.min(w, meta.width)))].sort((a, b) => a - b);

  const variants = { avif: [], webp: [] };
  for (const w of widths) {
    const base = sharp(master).resize({ width: w, withoutEnlargement: true });
    const avifName = `${w}.avif`;
    const webpName = `${w}.webp`;
    await base.clone().avif({ quality: alpha ? 62 : 52, effort: 4 }).toFile(path.join(tmpDir, avifName));
    await base.clone().webp({ quality: alpha ? 82 : 78, alphaQuality: 90, effort: 5 }).toFile(path.join(tmpDir, webpName));
    variants.avif.push({ w, file: avifName });
    variants.webp.push({ w, file: webpName });
  }
  const lqipBuf = await sharp(master).resize({ width: 24 }).blur(0.8).webp({ quality: 45 }).toBuffer();
  const lqip = `data:image/webp;base64,${lqipBuf.toString('base64')}`;

  // swap the folder in atomically
  await rm(dir, { recursive: true, force: true });
  await rename(tmpDir, dir);

  const record = {
    hash, processVersion: PROCESS_VERSION, model, width: meta.width, height: meta.height, alpha,
    lqip, variants, generatedAt: new Date().toISOString(),
  };
  await updateManifest(id, record);
  return record;
}

// ---------------------------------------------------------------- public API

const inflight = new Map();
let active = 0;
const queue = [];
const MAX_CONCURRENT = num(process.env.FLUX_CONCURRENCY, 4);
async function withSlot(fn) {
  if (active >= MAX_CONCURRENT) await new Promise((r) => queue.push(r));
  active++;
  try { return await fn(); } finally {
    active--;
    const next = queue.shift();
    if (next) next();
  }
}

/** Cached record for a configured image id, or null if not generated yet / stale. */
export async function cachedRecord(id, { allowStale = true } = {}) {
  const [config, manifest] = await Promise.all([loadConfig(), readManifest()]);
  const entry = config.images.find((i) => i.id === id);
  const rec = manifest.images[id];
  if (!entry || !rec) return null;
  if (!allowStale && rec.hash !== entryHash(config, entry)) return null;
  return rec;
}

/**
 * Make sure a configured image exists in the cache. Generates it when missing
 * (or when its prompt changed and force/stale regeneration is requested).
 * Concurrent calls for the same id share one generation.
 */
export async function ensureImage(id, { force = false, log = () => {} } = {}) {
  const config = await loadConfig();
  const entry = config.images.find((i) => i.id === id);
  if (!entry) throw new FluxError(`Unknown image id "${id}"`, { code: 'unknown_id', status: 404 });
  const hash = entryHash(config, entry);
  if (!force) {
    const rec = (await readManifest()).images[id];
    if (rec && rec.hash === hash) return { record: rec, cached: true };
  }
  if (inflight.has(id)) return inflight.get(id);
  const model = settings().model || config.model;
  const job = withSlot(async () => {
    log(`generating ${id} (${entry.width}x${entry.height}, ${model})`);
    const t0 = Date.now();
    const original = await generateRaw({
      model, prompt: fullPrompt(config, entry), width: entry.width, height: entry.height,
      seed: entry.seed, outputFormat: entry.key === 'chroma' ? 'png' : 'jpeg',
    });
    const record = await processImage(id, entry, original, hash, model);
    log(`done ${id} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    return { record, cached: false };
  }).finally(() => inflight.delete(id));
  inflight.set(id, job);
  return job;
}

/** Rebuild variants for a cached image from its kept original. No API call. */
export async function reprocess(id) {
  const config = await loadConfig();
  const entry = config.images.find((i) => i.id === id);
  if (!entry) throw new FluxError(`Unknown image id "${id}"`, { code: 'unknown_id', status: 404 });
  const dir = path.join(settings().cacheDir, id);
  let original;
  for (const name of ['original.png', 'original.jpg']) {
    try { original = await readFile(path.join(dir, name)); break; } catch {}
  }
  if (!original) throw new FluxError(`No original kept for "${id}", regenerate it instead`, { code: 'no_original', status: 404 });
  const prev = (await readManifest()).images[id];
  return processImage(id, entry, original, entryHash(config, entry), (prev && prev.model) || settings().model || config.model);
}

/** One-off generation from a custom prompt (on-demand API, opt-in). Cached by prompt hash. */
export async function ensureCustom({ prompt, width, height, seed }) {
  const config = await loadConfig();
  const model = settings().model || config.model;
  const entry = { prompt, width, height, seed };
  const hash = entryHash(config, entry);
  const id = `custom-${hash}`;
  const rec = (await readManifest()).images[id];
  if (rec && rec.hash === hash) return { id, record: rec, cached: true };
  if (inflight.has(id)) return inflight.get(id);
  const job = withSlot(async () => {
    const original = await generateRaw({ model, prompt: fullPrompt(config, entry), width, height, seed, outputFormat: 'jpeg' });
    const record = await processImage(id, entry, original, hash, model);
    return { id, record, cached: false };
  }).finally(() => inflight.delete(id));
  inflight.set(id, job);
  return job;
}

/** Absolute path of a cached file, validated against traversal. */
export function cachedFilePath(id, file) {
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return null;
  if (!/^[a-z0-9-]{1,40}\.(avif|webp|png|jpg)$/.test(file)) return null;
  const base = path.resolve(settings().cacheDir);
  const p = path.resolve(base, id, file);
  if (!p.startsWith(base + path.sep)) return null;
  return p;
}
