/**
 * COACH ENTRY CARD — painted threshold, geometry beyond it (Lane D).
 *
 * Law: paintings are for story/entry cards; the playable coach is always
 * drawn geometry, never a static image background. This helper shows a
 * brief painted card when the player first enters a coach (or steps onto
 * the platform), then gets out of the way: Enter button, Skip, Esc, or
 * auto-dismiss. It never blocks movement for more than a tap.
 *
 * Paintings that exist: A1 lit/dark, pantry, station arrival (Lane E's
 * finale asset, shared by filename). Coaches without a painting
 * (B2/S2/D1) get an honest gradient card — never another coach's
 * painting mislabelled as theirs.
 *
 * Hook (coordinator, on coach change / first entry):
 *   import { renderCoachEntryCard } from './ui/coachEntryCard';
 *   const cleanup = renderCoachEntryCard(host, {
 *     coachId: 'A1', title: 'A1 · 2AC', line: 'Ajji is awake. Tiffin open.',
 *     dark: false, onEnter: () => cleanup(),
 *   });
 */

export type CoachEntryId = 'A1' | 'B2' | 'S2' | 'D1' | 'PC' | 'PLATFORM';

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

/** Painting for a coach, or null when none exists (gradient card then). */
export function coachEntryPainting(coachId: CoachEntryId, dark = false): string | null {
  switch (coachId) {
    case 'A1': return dark ? '/images/painted/a1-dark.jpg' : '/images/painted/a1-lit.jpg';
    case 'PC': return '/images/painted/pantry.jpg';
    case 'PLATFORM': return '/images/painted/station-arrival.jpg';
    default: return null; // B2/S2/D1: no painting yet — do not fake one
  }
}

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const CSS = `
.cec{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:20px;
 background:rgba(6,11,19,.55);font-family:var(--sve-font-ui,Inter,system-ui,sans-serif);
 animation:cec-fade .35s ease both}
.cec-card{width:min(720px,94vw);border:2px solid #16283c;border-radius:18px;overflow:hidden;
 background:#fdf8ec;color:#22303f;box-shadow:0 28px 72px rgba(0,0,0,.45);
 animation:cec-rise .45s cubic-bezier(.16,1,.3,1) both}
.cec-art{position:relative;aspect-ratio:16/9;background:linear-gradient(135deg,#25435b,#7a2f3e)}
.cec-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.cec-art::after{content:"";position:absolute;inset:0;
 background:linear-gradient(180deg,transparent 55%,rgba(6,11,19,.55))}
/* Covers the painted board in station-arrival.jpg (artwork reads WINNER) */
.cec-board{position:absolute;z-index:2;left:49.6%;top:24.6%;width:18.4%;height:13.2%;
 display:grid;place-items:center;background:#e8b93e;border:3px solid #33241a;border-radius:8px;
 font-weight:900;letter-spacing:.06em;color:#33241a;font-size:clamp(.7rem,2.6vw,1.35rem);
 text-transform:uppercase;text-align:center;padding:2px}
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
@media (prefers-reduced-motion:reduce){.cec,.cec-card{animation:none}}
`;

function ensureStyle(): void {
  if (document.getElementById('sve-coach-entry-style')) return;
  const style = document.createElement('style');
  style.id = 'sve-coach-entry-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

export function renderCoachEntryCard(
  container: HTMLElement,
  opts: CoachEntryCardOptions,
): () => void {
  ensureStyle();
  const painting = coachEntryPainting(opts.coachId, opts.dark);
  let done = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  container.innerHTML = `
    <section class="cec" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
      <div class="cec-card">
        <div class="cec-art">
          ${painting ? `<img src="${painting}" alt="" onerror="this.remove()" />` : ''}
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
