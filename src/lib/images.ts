// Server-side view model for FLUX images. Runs in page frontmatter only.
import { loadConfig, readManifest, settings } from '../server/flux-core.mjs';

export type WindowRect = { x: number; y: number; w: number; h: number };

export type ImageView = {
  id: string;
  alt: string;
  width: number;
  height: number;
  ready: boolean;          // a generated file exists in the cache
  lqip: string | null;     // tiny blurred placeholder (data URI)
  fallback: [string, string];
  avif: string;            // srcset
  webp: string;            // srcset
  src: string;             // largest webp, for <img src>
  alpha: boolean;
  blend: string | null;
  window: WindowRect | null;
};

type ConfigEntry = {
  id: string; alt?: string; width: number; height: number;
  fallback?: [string, string]; blend?: string; key?: string; window?: WindowRect;
};

export async function getImages(): Promise<Record<string, ImageView>> {
  const [config, manifest] = await Promise.all([loadConfig(), readManifest()]);
  const out: Record<string, ImageView> = {};
  for (const e of config.images as ConfigEntry[]) {
    const rec = manifest.images[e.id];
    const url = (file: string) => `/api/images/${e.id}/${file}${rec ? `?v=${rec.hash}` : ''}`;
    const set = (list: { w: number; file: string }[] = []) => list.map((v) => `${url(v.file)} ${v.w}w`).join(', ');
    const webps = rec?.variants?.webp ?? [];
    out[e.id] = {
      id: e.id,
      alt: e.alt ?? '',
      width: rec?.width ?? e.width,
      height: rec?.height ?? e.height,
      ready: Boolean(rec),
      lqip: rec?.lqip ?? null,
      fallback: e.fallback ?? ['#0e1622', '#1d2b40'],
      avif: set(rec?.variants?.avif),
      webp: set(webps),
      src: webps.length ? url(webps[webps.length - 1].file) : '',
      alpha: Boolean(rec?.alpha) || e.key === 'chroma',  // a cutout plane never paints an opaque fallback
      blend: e.blend ?? null,
      window: e.window ?? null,
    };
  }
  return out;
}

export function onDemandEnabled() {
  return settings().onDemand;
}
