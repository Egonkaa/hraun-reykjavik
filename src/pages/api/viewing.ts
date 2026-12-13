// POST /api/viewing  stores a viewing request in data/inquiries.jsonl.
// Works with fetch (JSON response) and as a plain HTML form POST without JS
// (303 redirect back to the form). No email is sent: see README.
import type { APIRoute } from 'astro';
import { appendFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { listings } from '../../data/listings';
import { viewingDemo } from '../../lib/demo';

export const prerender = false;

const LISTING_IDS = new Set<string>([...listings.map((l) => l.id), 'any']);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

type Errors = Partial<Record<'name' | 'email' | 'phone' | 'residence' | 'date' | 'mode' | 'message' | 'consent', string>>;

function validate(f: Record<string, string>) {
  const errors: Errors = {};
  const name = (f.name ?? '').trim();
  const email = (f.email ?? '').trim();
  const phone = (f.phone ?? '').trim();
  const residence = (f.residence ?? 'any').trim();
  const date = (f.date ?? '').trim();
  const mode = (f.mode ?? 'in-person').trim();
  const message = (f.message ?? '').trim();
  if (name.length < 2 || name.length > 120) errors.name = 'Please enter your name.';
  if (!EMAIL.test(email)) errors.email = 'Please enter a valid email address.';
  if (phone && !/^[+()\d\s.-]{6,24}$/.test(phone)) errors.phone = 'Please enter a valid phone number.';
  if (!LISTING_IDS.has(residence)) errors.residence = 'Please choose a residence.';
  if (date) {
    const d = new Date(`${date}T12:00:00Z`);
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    if (Number.isNaN(d.getTime()) || d < today) errors.date = 'Please choose a date from today onwards.';
  }
  if (!['in-person', 'video'].includes(mode)) errors.mode = 'Please choose how to view.';
  if (message.length > 2000) errors.message = 'Please keep the message under 2000 characters.';
  if (!['on', 'true', 'yes'].includes(String(f.consent ?? '').toLowerCase())) errors.consent = 'Please confirm we may store your details.';
  return { errors, data: { name, email, phone, residence, date, mode, message } };
}

export const POST: APIRoute = async ({ request, redirect }) => {
  const type = request.headers.get('content-type') ?? '';
  const wantsJson = type.includes('application/json');
  let fields: Record<string, string> = {};
  try {
    if (wantsJson) {
      const raw = await request.text();
      if (raw.length > 10_000) return Response.json({ ok: false, error: 'too_large' }, { status: 413 });
      fields = JSON.parse(raw);
    } else {
      const fd = await request.formData();
      fd.forEach((v, k) => { if (typeof v === 'string') fields[k] = v; });
    }
  } catch {
    return wantsJson ? Response.json({ ok: false, error: 'bad_request' }, { status: 400 }) : redirect('/?viewing=error#viewing', 303);
  }

  // Honeypot: real people never see or fill this field. Pretend success.
  if ((fields.website ?? '').trim() !== '') {
    return wantsJson ? Response.json({ ok: true }) : redirect('/?viewing=sent#viewing', 303);
  }

  const { errors, data } = validate(fields);
  if (Object.keys(errors).length) {
    return wantsJson ? Response.json({ ok: false, errors }, { status: 422 }) : redirect('/?viewing=invalid#viewing', 303);
  }

  // Demo mode (default on Vercel): validated, thanked, nothing stored.
  if (viewingDemo()) {
    return wantsJson ? Response.json({ ok: true, demo: true }) : redirect('/?viewing=sent#viewing', 303);
  }

  try {
    const dir = path.join(process.cwd(), 'data');
    await mkdir(dir, { recursive: true });
    const record = { id: randomUUID(), receivedAt: new Date().toISOString(), ...data };
    await appendFile(path.join(dir, 'inquiries.jsonl'), JSON.stringify(record) + '\n', 'utf8');
  } catch (e) {
    console.error('[viewing] could not store request', e);
    return wantsJson ? Response.json({ ok: false, error: 'storage' }, { status: 500 }) : redirect('/?viewing=error#viewing', 303);
  }
  return wantsJson ? Response.json({ ok: true }) : redirect('/?viewing=sent#viewing', 303);
};
