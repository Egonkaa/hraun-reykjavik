// GET /api/flux/status  which configured images are cached. No secrets.
import type { APIRoute } from 'astro';
import { loadConfig, readManifest, entryHash, hasKey, settings } from '../../../server/flux-core.mjs';

export const prerender = false;

export const GET: APIRoute = async () => {
  const [config, manifest] = await Promise.all([loadConfig(), readManifest()]);
  const images = config.images.map((e: { id: string }) => {
    const rec = manifest.images[e.id];
    return {
      id: e.id,
      cached: Boolean(rec),
      upToDate: Boolean(rec && rec.hash === entryHash(config, e)),
      generatedAt: rec?.generatedAt ?? null,
    };
  });
  const s = settings();
  return Response.json({
    model: s.model || config.model,
    keyConfigured: hasKey(),
    onDemand: s.onDemand,
    customPrompts: s.onDemand && s.allowCustomPrompts,
    cached: images.filter((i: { cached: boolean }) => i.cached).length,
    total: images.length,
    images,
  }, { headers: { 'cache-control': 'no-store' } });
};
