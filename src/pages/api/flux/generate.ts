// POST /api/flux/generate  optional on-demand generation (spends FLUX credits).
//
// Off unless FLUX_ON_DEMAND=true. Body:
//   { "id": "hero-city" }                         a configured image (regenerates only if missing/changed)
//   { "id": "hero-city", "force": true }          regenerate anyway
//   { "prompt": "...", "width": 1024, "height": 768, "seed": 1 }
//                                                 custom prompt, only with FLUX_ALLOW_CUSTOM_PROMPTS=true
// Returns the cached image record (URLs to our own copies). Never the key, never
// the upstream signed URL.
import type { APIRoute } from 'astro';
import { ensureImage, ensureCustom, settings, FluxError } from '../../../server/flux-core.mjs';

export const prerender = false;

const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 12; // generations per IP per hour
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= LIMIT) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  return false;
}

function sameOrigin(request: Request, url: URL) {
  const origin = request.headers.get('origin');
  if (origin) return origin === url.origin;
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function publicRecord(id: string, rec: any) {
  const url = (f: string) => `/api/images/${id}/${f}?v=${rec.hash}`;
  return {
    id,
    width: rec.width, height: rec.height, alpha: rec.alpha, lqip: rec.lqip,
    avif: rec.variants.avif.map((v: any) => `${url(v.file)} ${v.w}w`).join(', '),
    webp: rec.variants.webp.map((v: any) => `${url(v.file)} ${v.w}w`).join(', '),
    src: url(rec.variants.webp[rec.variants.webp.length - 1].file),
    generatedAt: rec.generatedAt,
  };
}

export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  const s = settings();
  if (!s.onDemand) return json({ error: 'On-demand generation is disabled (set FLUX_ON_DEMAND=true).' }, 403);
  if (!sameOrigin(request, url)) return json({ error: 'Cross-origin requests are not allowed.' }, 403);
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return json({ error: 'Expected application/json.' }, 415);

  const raw = await request.text();
  if (raw.length > 4000) return json({ error: 'Request too large.' }, 413);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Invalid JSON.' }, 400); }

  let ip = 'unknown';
  try { ip = clientAddress; } catch {}
  if (rateLimited(ip)) return json({ error: 'Too many generations, try again later.' }, 429);

  try {
    if (typeof body.id === 'string') {
      const { record, cached } = await ensureImage(body.id, { force: body.force === true });
      return json({ cached, image: publicRecord(body.id, record) });
    }
    if (typeof body.prompt === 'string') {
      if (!s.allowCustomPrompts) return json({ error: 'Custom prompts are disabled (set FLUX_ALLOW_CUSTOM_PROMPTS=true).' }, 403);
      const prompt = body.prompt.trim();
      const width = Number(body.width ?? 1024), height = Number(body.height ?? 768);
      if (prompt.length < 10 || prompt.length > 1500) return json({ error: 'Prompt must be 10 to 1500 characters.' }, 400);
      const okDim = (n: number) => Number.isInteger(n) && n >= 256 && n <= 2048 && n % 16 === 0;
      if (!okDim(width) || !okDim(height)) return json({ error: 'width/height must be multiples of 16 between 256 and 2048.' }, 400);
      const seed = Number.isInteger(body.seed) ? body.seed : undefined;
      const { id, record, cached } = await ensureCustom({ prompt, width, height, seed });
      return json({ cached, image: publicRecord(id, record) });
    }
    return json({ error: 'Provide "id" or "prompt".' }, 400);
  } catch (e) {
    if (e instanceof FluxError) return json({ error: e.message, code: e.code }, e.status);
    console.error('[flux] on-demand failure', e);
    return json({ error: 'Generation failed.' }, 500);
  }
};
