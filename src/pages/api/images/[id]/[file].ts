// GET /api/images/:id/:file  serves optimised FLUX images from the disk cache.
import type { APIRoute } from 'astro';
import { readFile, stat } from 'node:fs/promises';
import { cachedFilePath } from '../../../../server/flux-core.mjs';

export const prerender = false;

const TYPES: Record<string, string> = {
  avif: 'image/avif', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg',
};

export const GET: APIRoute = async ({ params, request }) => {
  const id = String(params.id ?? '');
  const file = String(params.file ?? '');
  // originals and keyed masters stay private: only delivery variants are served
  if (/^(original|keyed)\./.test(file)) return new Response('Not found', { status: 404 });
  const p = cachedFilePath(id, file);
  if (!p) return new Response('Bad request', { status: 400 });
  try {
    const s = await stat(p);
    const etag = `"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`;
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { etag } });
    const body = await readFile(p);
    const ext = file.split('.').pop()!;
    // URLs carry ?v=<hash>, so a changed image gets a new URL: safe to cache hard.
    return new Response(body, {
      headers: {
        'content-type': TYPES[ext] ?? 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
        etag,
      },
    });
  } catch {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
};
