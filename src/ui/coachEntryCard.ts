/**
 * COACH ENTRY CARD — painted threshold, geometry beyond it (Lane D).
 *
 * Law: paintings are for story/entry cards; the playable coach is always
 * drawn geometry, never a static image background. This helper shows a
 * brief painted card when the player first enters a coach (or steps onto
 * the platform), then gets out of the way: Enter button, Skip, Esc, or
 * auto-dismiss. It never blocks movement for more than a tap.
 *
 * Art per coach (audited against public/, 28 Dec 2026):
 *   A1       painting a1-lit/a1-dark.jpg  → coach-maroon.webp
 *   B2       coach-teal.webp              (no painting exists)
 *   S2       coach-red.webp               (no painting exists)
 *   D1       coach-orange.webp            (no painting exists)
 *   PC       painting pantry.jpg          → coach-blue-pantry.webp
 *   PLATFORM painting station-arrival.jpg → platform-shelter.webp
 * Sliced-asset mapping matches the canonical one in
 * src/ui/styles/notebook-extras.css. Every chain ends at the neutral
 * locomotive-brass.webp, and behind the <img> there is always a patterned
 * coach plate (colour + motif + coach code) — the card can NEVER render
 * as a blank gradient, even if every image 404s.
 *
 * Preload (no flood): call preloadCoachEntryArt(coachId) when the player
 * approaches a coach door, or bindCoachEntryPreload(el, coachId) on a
 * hover/focus target. One primary image per coach, deduped, idle-gated
 * unless hover intent is explicit. Rendering a card also idle-preloads
 * only its first fallback (a ~25 KB WebP) so an error swap is instant.
 *
 * Hook (coordinator, on coach change / first entry):
 *   import { renderCoachEntryCard } from './ui/coachEntryCard';
 *   const cleanup = renderCoachEntryCard(host, {
 *     coachId: 'A1', title: 'A1 · 2AC', line: 'Ajji is awake. Tiffin open.',
 *     dark: false, onEnter: () => cleanup(),
 *   });
 */

export type CoachEntryId = 'A1' | 'B2' | 'S2' | 'D1' | 'PC' | 'PLATFORM';

export const COACH_ENTRY_IDS: readonly CoachEntryId[] = [
  'A1', 'B2', 'S2', 'D1', 'PC', 'PLATFORM',
];

export interface CoachEntryCardOptions {
  coachId: CoachEntryId;
  title: string;
  /** One short line. Minimal text is the point. */
  line?: string;
  /** A1 only: dark painting (before understanding / night). */
  dark?: boolean;
  /** Platform only: station name painted over the board in the artwork. */
  stationName?: string;
  enterLabel?: string;
  /** Auto-dismiss after this many ms; 0 = wait for the player. Default 6000. */
  autoDismissMs?: number;
  onEnter?: () => void;
  onSkip?: () => void;
}

/** Painting for a coach, or null when none exists (sliced asset then). */
export function coachEntryPainting(coachId: CoachEntryId, dark = false): string | null {
  switch (coachId) {
    case 'A1': return dark ? '/images/painted/a1-dark.jpg' : '/images/painted/a1-lit.jpg';
    case 'PC': return '/images/painted/pantry.jpg';
    case 'PLATFORM': return '/images/painted/station-arrival.jpg';
    default: return null; // B2/S2/D1: no painting yet — do not fake one
  }
}

/** Sliced coach asset per coach — canonical mapping (notebook-extras.css). */
export function coachEntrySlicedAsset(coachId: CoachEntryId): string {
  switch (coachId) {
    case 'A1': return '/images/ui/coach-maroon.webp';
    case 'B2': return '/images/ui/coach-teal.webp';
    case 'S2': return '/images/ui/coach-red.webp';
    case 'D1': return '/images/ui/coach-orange.webp';
    case 'PC': return '/images/ui/coach-blue-pantry.webp';
    case 'PLATFORM': return '/images/ui/platform-shelter.webp';
  }
}

/** Neutral last-resort art: a locomotive, never another coach mislabelled. */
const LAST_RESORT_ART = '/images/ui/locomotive-brass.webp';

/**
 * Ordered image fallback chain for a card: painting (where one honestly
 * exists) → that coach's sliced asset → neutral locomotive. A1 also falls
 * back to its other painting first. Deduped; never empty.
 */
export function coachEntryImageChain(coachId: CoachEntryId, dark = false): string[] {
  const chain: string[] = [];
  const painting = coachEntryPainting(coachId, dark);
  if (painting) chain.push(painting);
  if (coachId === 'A1') chain.push(coachEntryPainting('A1', !dark)!);
  chain.push(coachEntrySlicedAsset(coachId), LAST_RESORT_ART);
  return [...new Set(chain)];
}

/** Per-coach plate colours (match questNotebook MAP_ZONES liveries). */
const COACH_PLATE: Record<CoachEntryId, { bg: string; accent: string; label: string }> = {
  A1: { bg: '#7a2f3e', accent: '#e3b45c', label: '2AC' },
  B2: { bg: '#36657d', accent: '#f2d492', label: '3AC' },
  S2: { bg: '#2e4a63', accent: '#e8b93e', label: 'Sleeper' },
  D1: { bg: '#c46824', accent: '#ffe9b8', label: 'Day coach' },
  PC: { bg: '#5c6670', accent: '#f2d492', label: 'Pantry' },
  PLATFORM: { bg: '#b83b14', accent: '#ffe9b8', label: 'Platform' },
};

/* ---------------- preload: approach / hover / idle, never a flood ------- */

const preloaded = new Set<string>();

function preloadUrl(url: string): void {
  if (preloaded.has(url) || typeof Image === 'undefined') return;
  preloaded.add(url);
  const img = new Image();
  img.decoding = 'async';
  // Low priority: warming a cache, never competing with gameplay assets.
  (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low';
  img.src = url;
}

function scheduleIdle(cb: () => void): void {
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: object) => void })
    .requestIdleCallback;
  if (ric) ric(cb, { timeout: 2000 });
  else setTimeout(cb, 350);
}

/**
 * Warm ONE coach's primary art (approach/idle path). Deduped across calls;
 * pass `immediate` only on explicit hover/focus intent.
 */
export function preloadCoachEntryArt(
  coachId: CoachEntryId,
  opts: { dark?: boolean; immediate?: boolean } = {},
): void {
  const primary = coachEntryImageChain(coachId, opts.dark)[0];
  if (opts.immediate) preloadUrl(primary);
  else scheduleIdle(() => preloadUrl(primary));
}

/** Hover/focus intent on a door, pill or map node warms that coach's art. */
export function bindCoachEntryPreload(
  el: HTMLElement,
  coachId: CoachEntryId,
  dark = false,
): () => void {
  const warm = (): void => preloadCoachEntryArt(coachId, { dark, immediate: true });
  el.addEventListener('pointerenter', warm, { once: true });
  el.addEventListener('focusin', warm, { once: true });
  return () => {
    el.removeEventListener('pointerenter', warm);
    el.removeEventListener('focusin', warm);
  };
}

/* ------------------------------- rendering ------------------------------ */

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const CSS = `
.cec{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:20px;
 background:rgba(6,11,19,.55);font-family:var(--sve-font-ui,Inter,system-ui,sans-serif);
 animation:cec-fade .35s ease both}
.cec-card{width:min(720px,94vw);border:2px solid #16283c;border-radius:18px;overflow:hidden;
 background:#fdf8ec;color:#22303f;box-shadow:0 28px 72px rgba(0,0,0,.45);
 animation:cec-rise .45s cubic-bezier(.16,1,.3,1) both}
/* Never a blank gradient: solid livery colour + woven motif + plate below,
   visible while art loads and forever if every image fails. */
.cec-art{position:relative;aspect-ratio:16/9;background-color:var(--cec-bg,#25435b);
 background-image:
  radial-gradient(circle at 18% 22%,rgba(255,233,184,.20) 0 3px,transparent 4px),
  radial-gradient(circle at 82% 70%,rgba(255,233,184,.16) 0 3px,transparent 4px),
  repeating-linear-gradient(45deg,rgba(255,255,255,.055) 0 10px,transparent 10px 20px),
  linear-gradient(160deg,rgba(255,255,255,.14),transparent 45%,rgba(0,0,0,.28));
 background-size:56px 56px,72px 72px,auto,auto}
.cec-plate{position:absolute;inset:0;display:grid;place-items:center;text-align:center;
 color:#fdf8ec;pointer-events:none}
.cec-plate-code{font-family:var(--sve-font-display,Georgia,serif);font-weight:900;
 font-size:clamp(3.2rem,11vw,6rem);letter-spacing:.04em;line-height:1;
 color:transparent;-webkit-text-stroke:2px var(--cec-accent,#e3b45c);opacity:.85}
.cec-plate-label{margin-top:6px;font-weight:800;letter-spacing:.34em;text-transform:uppercase;
 font-size:.78rem;color:var(--cec-accent,#e3b45c)}
.cec-plate-track{margin:14px auto 0;width:72%;height:10px;
 background:repeating-linear-gradient(90deg,var(--cec-accent,#e3b45c) 0 4px,transparent 4px 26px);
 border-top:2px solid var(--cec-accent,#e3b45c);opacity:.7}
.cec-art img{position:absolute;inset:0;width:100%;height:100%;display:block;
 opacity:0;transition:opacity .35s ease}
.cec-art img.cec-loaded{opacity:1}
.cec-art img.cec-cover{object-fit:cover}
.cec-art img.cec-contain{object-fit:contain;padding:4.5% 6%;box-sizing:border-box;
 filter:drop-shadow(0 14px 18px rgba(0,0,0,.4))}
.cec-art::after{content:"";position:absolute;inset:0;pointer-events:none;
 background:linear-gradient(180deg,transparent 55%,rgba(6,11,19,.55))}
/* Covers the painted board in station-arrival.jpg (artwork reads WINNER);
   only once that painting itself is on screen — never over a fallback. */
.cec-board{position:absolute;z-index:2;left:49.6%;top:24.6%;width:18.4%;height:13.2%;
 display:none;place-items:center;background:#e8b93e;border:3px solid #33241a;border-radius:8px;
 font-weight:900;letter-spacing:.06em;color:#33241a;font-size:clamp(.7rem,2.6vw,1.35rem);
 text-transform:uppercase;text-align:center;padding:2px}
.cec-art[data-art="station"] .cec-board{display:grid}
.cec-body{padding:18px 22px 20px}
.cec-title{font-family:var(--sve-font-display,Georgia,serif);font-size:1.55rem;margin:0 0 4px}
.cec-line{margin:0 0 16px;color:#4c5a68;line-height:1.5}
.cec-row{display:flex;gap:10px;flex-wrap:wrap}
.cec-btn{padding:11px 20px;border-radius:999px;border:2px solid #16283c;background:#c93e16;
 border-color:#a52f0e;color:#fff;font-weight:800;cursor:pointer}
.cec-skip{background:transparent;color:#16283c;border-color:#16283c}
.cec-btn:focus-visible{outline:3px solid #e3b45c;outline-offset:2px}
@keyframes cec-fade{from{opacity:0}to{opacity:1}}
@keyframes cec-rise{from{opacity:0;transform:translateY(16px) scale(.985)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.cec,.cec-card{animation:none}.cec-art img{transition:none}}
`;

function ensureStyle(): void {
  let style = document.getElementById('sve-coach-entry-style') as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = 'sve-coach-entry-style';
    document.head.appendChild(style);
  }
  if (style.textContent !== CSS) style.textContent = CSS; // never stale CSS
}

export function renderCoachEntryCard(
  container: HTMLElement,
  opts: CoachEntryCardOptions,
): () => void {
  ensureStyle();
  const chain = coachEntryImageChain(opts.coachId, opts.dark);
  const plate = COACH_PLATE[opts.coachId];
  let done = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  container.innerHTML = `
    <section class="cec" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
      <div class="cec-card">
        <div class="cec-art" data-coach="${opts.coachId}"
             style="--cec-bg:${plate.bg};--cec-accent:${plate.accent}">
          <div class="cec-plate" aria-hidden="true">
            <div>
              <div class="cec-plate-code">${opts.coachId === 'PLATFORM' ? 'HALT' : opts.coachId}</div>
              <div class="cec-plate-label">${esc(plate.label)}</div>
              <div class="cec-plate-track"></div>
            </div>
          </div>
          <img alt="${esc(opts.title)}" decoding="async" fetchpriority="high" />
          ${opts.coachId === 'PLATFORM'
            ? `<div class="cec-board">${esc(opts.stationName ?? 'Swarna Vana')}</div>` : ''}
        </div>
        <div class="cec-body">
          <h2 class="cec-title" tabindex="-1">${esc(opts.title)}</h2>
          ${opts.line ? `<p class="cec-line">${esc(opts.line)}</p>` : ''}
          <div class="cec-row">
            <button type="button" class="cec-btn" data-act="enter">${esc(opts.enterLabel ?? 'Step in →')}</button>
            <button type="button" class="cec-btn cec-skip" data-act="skip">Skip ›</button>
          </div>
        </div>
      </div>
    </section>`;

  // Walk the fallback chain on error; exhausting it leaves the patterned
  // plate — visible, labelled, never a blank gradient.
  const art = container.querySelector<HTMLElement>('.cec-art');
  const img = container.querySelector<HTMLImageElement>('.cec-art img');
  let step = 0;
  const showStep = (): void => {
    if (!img || !art) return;
    const url = chain[step];
    img.classList.remove('cec-loaded');
    img.classList.toggle('cec-cover', url.endsWith('.jpg'));
    img.classList.toggle('cec-contain', !url.endsWith('.jpg'));
    art.dataset.art = url.endsWith('station-arrival.jpg') ? 'station' : 'coach';
    img.src = url;
    // Cached failure can complete before listeners matter — recheck.
    if (img.complete && img.naturalWidth === 0) advance();
  };
  const advance = (): void => {
    step += 1;
    if (step < chain.length) showStep();
    else if (img && art) { img.remove(); art.dataset.art = 'plate'; }
  };
  // Guard: a late error for an already-replaced src must not skip a step.
  img?.addEventListener('error', () => {
    if (img.getAttribute('src') === chain[step]) advance();
  });
  img?.addEventListener('load', () => img.classList.add('cec-loaded'));
  showStep();
  // Idle-warm only the first fallback so an error swap paints instantly.
  if (chain[1]) scheduleIdle(() => preloadUrl(chain[1]));

  const cleanup = (): void => {
    if (timer) clearTimeout(timer);
    window.removeEventListener('keydown', onKey);
    container.innerHTML = '';
  };
  const finish = (skipped: boolean): void => {
    if (done) return;
    done = true;
    cleanup();
    if (skipped) opts.onSkip?.(); else opts.onEnter?.();
  };
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') finish(true); };
  window.addEventListener('keydown', onKey);
  container.querySelector('[data-act="enter"]')?.addEventListener('click', () => finish(false));
  container.querySelector('[data-act="skip"]')?.addEventListener('click', () => finish(true));
  container.querySelector<HTMLElement>('.cec-title')?.focus({ preventScroll: true });

  const auto = opts.autoDismissMs ?? 6000;
  if (auto > 0) timer = setTimeout(() => finish(false), auto);
  return cleanup;
}
