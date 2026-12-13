// Page-local behaviour. The scroll-craft engine stays untouched; everything
// bespoke reads the act progress it publishes (--sc-p) or plain DOM state.
// Animated properties: transform, opacity, clip-path only.

type Rect = { x: number; y: number; w: number; h: number };

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // in-out cubic
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const progress = (el: Element) => parseFloat((el as HTMLElement).style.getPropertyValue('--sc-p')) || 0;

/* ------------------------------------------------------------ images -- */
// Images that finished before the capture listener existed (bfcache, cache).
document.querySelectorAll<HTMLImageElement>('.fx .fx__img').forEach((img) => {
  if (img.complete) img.closest('.fx')?.classList.add(img.naturalWidth > 0 ? 'is-loaded' : 'fx--error');
});

// Optional on-demand fill for images missing from the cache (FLUX_ON_DEMAND=true).
async function fillMissing() {
  const boxes = document.querySelectorAll<HTMLElement>('.fx--missing[data-fx-ondemand]');
  for (const box of boxes) {
    try {
      const res = await fetch('/api/flux/generate', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: box.dataset.fx }),
      });
      if (!res.ok) continue;
      const { image } = await res.json();
      const pic = document.createElement('picture');
      pic.innerHTML = `<source type="image/avif" srcset="${image.avif}"><source type="image/webp" srcset="${image.webp}">`;
      const img = document.createElement('img');
      img.className = 'fx__img'; img.src = image.src; img.alt = box.dataset.fxAlt ?? '';
      img.decoding = 'async';
      pic.appendChild(img);
      box.removeAttribute('role'); box.removeAttribute('aria-label');
      box.classList.remove('fx--missing');
      box.appendChild(pic);
    } catch { /* keep the gradient fallback */ }
  }
}
if (document.querySelector('main[data-ondemand]')) fillMissing();

/* ---------------------------------------------------- address plate -- */
const plateToggle = document.querySelector<HTMLButtonElement>('[data-plate-toggle]');
const plateIndex = document.getElementById('scene-index');
const sceneLabel = document.querySelector<HTMLElement>('[data-scene-label]');

function setIndex(open: boolean) {
  if (!plateToggle || !plateIndex) return;
  plateToggle.setAttribute('aria-expanded', String(open));
  plateIndex.hidden = !open;
}
plateToggle?.addEventListener('click', () => setIndex(plateToggle.getAttribute('aria-expanded') !== 'true'));
plateIndex?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setIndex(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && plateToggle?.getAttribute('aria-expanded') === 'true') { setIndex(false); plateToggle.focus(); }
});
document.addEventListener('click', (e) => {
  if (plateIndex && !plateIndex.hidden && !(e.target as Element).closest('.plate-nav')) setIndex(false);
});

const sceneNames: Record<string, string> = {};
document.querySelectorAll<HTMLAnchorElement>('[data-scene-link]').forEach((a) => { sceneNames[a.dataset.sceneLink!] = a.textContent ?? ''; });
const sceneObserver = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const id = (en.target as HTMLElement).dataset.scene!;
    if (sceneLabel && sceneNames[id]) sceneLabel.textContent = sceneNames[id];
    document.querySelectorAll('[data-scene-link]').forEach((a) => a.setAttribute('aria-current', String((a as HTMLElement).dataset.sceneLink === id)));
  }
}, { rootMargin: '-48% 0px -48% 0px' });
document.querySelectorAll('[data-scene]').forEach((s) => sceneObserver.observe(s));

/* ---------------------------------------------------- hero: pointer lean -- */
const hero = document.querySelector<HTMLElement>('[data-hero]');
const heroSection = document.getElementById('bay');
let heroVisible = true;
if (heroSection) {
  new IntersectionObserver(([en]) => {
    heroVisible = en.isIntersecting;
    heroSection.classList.toggle('is-off', !heroVisible); // pauses aurora + mist
  }).observe(heroSection);
}
if (hero) {
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const tick = () => {
    x += (tx - x) * 0.06; y += (ty - y) * 0.06;
    hero.style.setProperty('--mx', x.toFixed(4));
    hero.style.setProperty('--my', y.toFixed(4));
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.0005 ? requestAnimationFrame(tick) : 0;
  };
  window.addEventListener('pointermove', (e) => {
    if (!finePointer.matches || reduce.matches || !heroVisible || e.pointerType !== 'mouse') return;
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
}

/* ------------------------------------------- the window iris (signature) -- */
// Where a fractional window rect of an object-fit:cover image lands on screen.
function coverRect(win: Rect, aspect: number, box: DOMRect, posX = 0.5, posY = 0.5): Rect {
  const scale = Math.max(box.width / aspect, box.height); // rendered height
  const rw = scale * aspect, rh = scale;
  const ox = (box.width - rw) * posX, oy = (box.height - rh) * posY;
  return { x: ox + win.x * rw, y: oy + win.y * rh, w: win.w * rw, h: win.h * rh };
}
const insetFrom = (r: Rect, W: number, H: number) =>
  `inset(${Math.max(0, r.y).toFixed(1)}px ${Math.max(0, W - r.x - r.w).toFixed(1)}px ${Math.max(0, H - r.y - r.h).toFixed(1)}px ${Math.max(0, r.x).toFixed(1)}px round 2px)`;

const peak = document.getElementById('inside');
const stage = peak?.querySelector<HTMLElement>('[data-iris]');
if (peak && stage) {
  const ext = stage.querySelector<HTMLElement>('[data-iris-ext]')!;
  const int = stage.querySelector<HTMLElement>('[data-iris-int]')!;
  const inner = stage.querySelector<HTMLElement>('[data-iris-int-inner]')!;
  const win: Rect = JSON.parse(stage.dataset.window!);
  const aspect = parseFloat(stage.dataset.aspect!) || 1.5;
  const extImg = ext.querySelector<HTMLImageElement>('.fx__img');
  // keep the window in frame on portrait screens: centre the crop on it
  const posX = clamp(win.x + win.w / 2);
  if (extImg) extImg.style.objectPosition = `${(posX * 100).toFixed(1)}% 50%`;

  let last = -1;
  let visible = false;
  const render = () => {
    const p = reduce.matches ? 1 : progress(peak);
    if (p === last) return;
    last = p;
    const box = stage.getBoundingClientRect();
    const W = box.width, H = box.height;
    const t = clamp((p - 0.04) / 0.6);           // the push-in
    const S = 1 + 1.7 * ease(t);                  // exterior scale
    const k = easeOut(clamp((t - 0.22) / 0.78));  // aperture opening
    const r0 = coverRect(win, aspect, box, posX, 0.5);
    const cx = r0.x + r0.w / 2, cy = r0.y + r0.h / 2;
    // window rect after scaling the exterior about its own centre
    const rs: Rect = { x: cx + (r0.x - cx) * S, y: cy + (r0.y - cy) * S, w: r0.w * S, h: r0.h * S };
    const r: Rect = { x: rs.x * (1 - k), y: rs.y * (1 - k), w: rs.w + (W - rs.w) * k, h: rs.h + (H - rs.h) * k };
    ext.style.transformOrigin = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;
    ext.style.transform = `scale(${S.toFixed(4)})`;
    int.style.clipPath = k >= 0.999 ? 'inset(0px)' : insetFrom(r, W, H);
    inner.style.transform = `scale(${(1.22 - 0.22 * k).toFixed(4)})`;
    stage.style.setProperty('--scrim', clamp((p - 0.56) / 0.12).toFixed(3));
  };
  const loop = () => { if (visible) { render(); requestAnimationFrame(loop); } };
  new IntersectionObserver(([en]) => {
    const was = visible; visible = en.isIntersecting;
    if (visible && !was) { last = -1; requestAnimationFrame(loop); }
  }).observe(peak);
  addEventListener('resize', () => { last = -1; render(); }, { passive: true });
  reduce.addEventListener('change', () => { last = -1; render(); });
  render();
}

/* ------------------------------------------------ residence dialogs -- */
let opener: HTMLElement | null = null;

// warm the dialog's lazy images before it opens, so the iris reveals a photo, not its blur
function primeResidence(id: string) {
  document.querySelectorAll<HTMLImageElement>(`#dlg-${id} img[loading="lazy"]`)
    .forEach((img) => { img.loading = 'eager'; });
}
const primeFrom = (e: Event) => {
  const id = (e.target as Element).closest?.('[data-residence]')?.querySelector<HTMLElement>('[data-open-residence]')?.dataset.openResidence;
  if (id) primeResidence(id);
};
document.addEventListener('pointerover', primeFrom, { passive: true });
document.addEventListener('focusin', primeFrom);
document.addEventListener('touchstart', primeFrom, { passive: true });
if ('IntersectionObserver' in window) {
  const near = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = (en.target as HTMLElement).querySelector<HTMLElement>('[data-open-residence]')?.dataset.openResidence;
      if (id) primeResidence(id);
      near.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -30% 0px' });
  document.querySelectorAll('[data-residence]').forEach((el) => near.observe(el));
}

function openResidence(id: string, from: HTMLElement) {
  const dlg = document.getElementById(`dlg-${id}`) as HTMLDialogElement | null;
  if (!dlg) return;
  primeResidence(id);
  opener = from;
  // the aperture starts at the window of the photo that was clicked, if we know it
  const media = from.closest('[data-residence]')?.querySelector<HTMLElement>('.res__media') ?? null;
  let start = 'inset(45% 45% 45% 45% round 2px)';
  if (media) {
    const b = media.getBoundingClientRect();
    const winAttr = media.dataset.window;
    const win: Rect | null = winAttr && winAttr !== 'null' ? JSON.parse(winAttr) : null;
    const r = win ? coverRect(win, 1.5, b) : { x: 0, y: 0, w: b.width, h: b.height };
    start = insetFrom({ x: b.left + r.x, y: b.top + r.y, w: r.w, h: r.h }, innerWidth, innerHeight);
  }
  document.documentElement.style.overflow = 'hidden';
  dlg.classList.remove('is-closing');
  dlg.showModal();
  dlg.scrollTop = 0;
  if (!reduce.matches) {
    dlg.animate(
      [{ clipPath: start }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: 620, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }
  dlg.querySelector<HTMLElement>('[data-dlg-close]')?.focus();
}

function closeResidence(dlg: HTMLDialogElement, then?: () => void) {
  const done = () => {
    dlg.classList.remove('is-closing');
    dlg.close();
    document.documentElement.style.overflow = '';
    if (then) then(); else opener?.focus();
  };
  if (reduce.matches) return done();
  dlg.classList.add('is-closing');
  setTimeout(done, 200);
}

document.addEventListener('click', (e) => {
  const target = e.target as Element;
  const btn = target.closest<HTMLElement>('[data-open-residence]');
  if (btn) { openResidence(btn.dataset.openResidence!, btn); return; }
  // the photo itself is a mouse convenience; the View button is the real control
  const media = target.closest<HTMLElement>('.res__media');
  if (media) {
    const b = media.closest('[data-residence]')?.querySelector<HTMLElement>('[data-open-residence]');
    if (b) openResidence(b.dataset.openResidence!, b);
    return;
  }
  const close = target.closest('[data-dlg-close]');
  if (close) { closeResidence(close.closest('dialog') as HTMLDialogElement); return; }
  // click on the backdrop area outside the content closes
  if (target instanceof HTMLDialogElement && target.open) closeResidence(target);
});
document.querySelectorAll<HTMLDialogElement>('dialog.dlg').forEach((dlg) => {
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeResidence(dlg); });
});

/* --------------------------------- "Book a viewing" carries the residence -- */
const select = document.querySelector<HTMLSelectElement>('[data-residence-select]');
const nameInput = document.getElementById('v-name') as HTMLInputElement | null;
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-book]');
  if (!a) return;
  const id = a.dataset.book!;
  if (select && id !== 'any') select.value = id;
  const go = () => {
    document.getElementById('viewing')?.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => nameInput?.focus({ preventScroll: true }), reduce.matches ? 0 : 700);
  };
  const dlg = a.closest('dialog') as HTMLDialogElement | null;
  e.preventDefault();
  if (dlg) closeResidence(dlg, go); else go();
});

/* --------------------------------------------------------- the form -- */
const form = document.querySelector<HTMLFormElement>('[data-viewing-form]');
if (form) {
  const status = form.querySelector<HTMLElement>('[data-form-status]')!;
  const submit = form.querySelector<HTMLButtonElement>('.form__submit')!;
  const showErrors = (errors: Record<string, string>) => {
    form.querySelectorAll('.field__err').forEach((p) => { (p as HTMLElement).hidden = true; p.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    let first: HTMLElement | null = null;
    for (const [key, msg] of Object.entries(errors)) {
      const input = form.querySelector<HTMLElement>(`[name="${key}"]`);
      const err = document.getElementById(`v-${key}-err`);
      if (input) { input.setAttribute('aria-invalid', 'true'); if (err) input.setAttribute('aria-describedby', err.id); first ??= input; }
      if (err) { err.textContent = msg; err.hidden = false; }
    }
    first?.focus();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    if (!form.querySelector<HTMLInputElement>('#v-consent')!.checked) delete data.consent;
    submit.disabled = true; submit.textContent = submit.dataset.sending!;
    status.className = 'form__status'; status.textContent = '';
    try {
      const res = await fetch(form.action, {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        showErrors({});
        form.reset();
        status.classList.add('is-ok');
        status.textContent = form.dataset.msgOk ?? '';
      } else if (res.status === 422 && json.errors) {
        showErrors(json.errors);
        status.classList.add('is-bad');
        status.textContent = form.dataset.msgInvalid ?? '';
      } else {
        throw new Error('failed');
      }
    } catch {
      status.classList.add('is-bad');
      status.textContent = form.dataset.msgError ?? '';
    } finally {
      submit.disabled = false; submit.textContent = submit.dataset.label!;
    }
  });
}
