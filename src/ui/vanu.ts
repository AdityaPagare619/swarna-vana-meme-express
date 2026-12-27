/**
 * Vanu — the floating hint companion.
 *
 * BOL §7: the hint voice appears only when the player is stuck, gives one
 * hint at a time, never a lecture. BOL §10: the screen stays simple, so
 * Vanu is one small bobbing head with a soft shadow, a name tag, and a
 * single-line hint bubble. Everything else waits.
 *
 * Sprites are cropped/chroma-keyed from Aditya's character sheets into
 * public/images/vanu/. The 8 expressions wear the teal turban; route
 * turban colours exist for the idle pose only (that is what the sheet
 * provides), so a coloured turban shows while idle and the teal set
 * carries every other expression.
 *
 * Integration (coordinator, in main.ts — not wired here):
 *   const vanu = mountVanu(stageEl, { anchor: micBtn, turban: 'saffron',
 *                                     onTap: () => showNextHint() });
 *   vanu.react('mic-open');            // listening while the mic is open
 *   vanu.react('correct');             // celebrate, then back to idle
 *   vanu.react('stuck', { hint });     // thinking + one-line hint
 *   vanu.destroy();
 */

export type VanuExpression =
  | 'idle' | 'listening' | 'speaking' | 'thinking'
  | 'celebrate' | 'sad' | 'wink' | 'sleep';

export type VanuTurban = 'teal' | 'saffron' | 'maroon' | 'navy' | 'pink' | 'purple';

export type VanuEvent =
  | 'greet' | 'mic-open' | 'mic-close' | 'speaking' | 'judging'
  | 'correct' | 'gate-open' | 'miss' | 'stuck' | 'tease'
  | 'idle' | 'away' | 'wake';

export const VANU_NAME = 'Vanu';
export const VANU_EXPRESSIONS: readonly VanuExpression[] = [
  'idle', 'listening', 'speaking', 'thinking', 'celebrate', 'sad', 'wink', 'sleep',
];
export const VANU_TURBANS: readonly VanuTurban[] = [
  'teal', 'saffron', 'maroon', 'navy', 'pink', 'purple',
];

const DEFAULT_BASE = '/images/vanu';

/**
 * Display size contract (PERF lane D): sprites are 320px sources whose
 * painted head fills ~75% of the frame, so a 104-118px box shows a
 * 78-88px Vanu — unmissable in-train, still crisp (source >> display).
 * Requests outside the band are clamped, never honoured into invisibility.
 */
export const VANU_SIZE_MIN = 104;
export const VANU_SIZE_MAX = 118;
export const VANU_SIZE_DEFAULT = 110;
export function clampVanuSize(size: number | undefined): number {
  const n = typeof size === 'number' && Number.isFinite(size) ? size : VANU_SIZE_DEFAULT;
  return Math.min(VANU_SIZE_MAX, Math.max(VANU_SIZE_MIN, Math.round(n)));
}

export interface VanuPlacement {
  x: number; y: number;
  /** Speech bubble side: below her near the top edge, above otherwise. */
  bubble: 'above' | 'below';
  /** Bubble horizontal alignment so it never leaves the viewport. */
  bubbleAlign: 'start' | 'center' | 'end';
}

/**
 * Anchor placement: prefer floating ABOVE the anchor (above Amit, clear
 * offset); when the anchor hugs the top (objective pill), drop below it
 * instead of clamping over the HUD. Bubble flips with her so it never
 * covers the pill/HUD or runs off an edge.
 */
export function vanuPlacement(
  rect: { left: number; right: number; top: number; bottom: number },
  size: number,
  viewport: { width: number; height: number },
  offset: { x: number; y: number } = { x: 0, y: 0 },
): VanuPlacement {
  const GAP = 10, EDGE = 8;
  const maxX = Math.max(EDGE, viewport.width - size - EDGE);
  const maxY = Math.max(EDGE, viewport.height - size - EDGE);
  const x = Math.min(Math.max(rect.right - size + offset.x, EDGE), maxX);
  let y = rect.top - size - GAP + offset.y;
  if (y < EDGE) y = rect.bottom + GAP + offset.y;
  y = Math.min(Math.max(y, EDGE), maxY);
  const centre = x + size / 2;
  return {
    x, y,
    bubble: y < 150 ? 'below' : 'above',
    bubbleAlign: centre < 130 ? 'start' : centre > viewport.width - 130 ? 'end' : 'center',
  };
}

/** Sprite URL for an expression. Turban colour applies to idle only. */
export function vanuSpriteUrl(
  expression: VanuExpression,
  turban: VanuTurban = 'teal',
  basePath: string = DEFAULT_BASE,
): string {
  const base = basePath.replace(/\/$/, '');
  if (expression === 'idle' && turban !== 'teal') return `${base}/vanu-idle-${turban}.png`;
  return `${base}/vanu-${expression}.png`;
}

/** Expressions that stay until something else happens (no auto-return). */
const STICKY: ReadonlySet<VanuExpression> = new Set(['listening', 'speaking', 'thinking', 'sleep']);
export function isStickyExpression(expression: VanuExpression): boolean {
  return STICKY.has(expression);
}

export interface VanuReaction {
  expression: VanuExpression;
  /** ms before returning to idle; 0 = stay (sticky or explicit idle). */
  holdMs: number;
}

const REACTIONS: Record<VanuEvent, VanuReaction> = {
  greet: { expression: 'speaking', holdMs: 2400 },
  'mic-open': { expression: 'listening', holdMs: 0 },
  'mic-close': { expression: 'thinking', holdMs: 0 },
  speaking: { expression: 'speaking', holdMs: 0 },
  judging: { expression: 'thinking', holdMs: 0 },
  correct: { expression: 'celebrate', holdMs: 2600 },
  'gate-open': { expression: 'celebrate', holdMs: 3200 },
  // A miss is a shrug, never a punishment (BOL §9): brief, then idle.
  miss: { expression: 'sad', holdMs: 1800 },
  stuck: { expression: 'thinking', holdMs: 0 },
  tease: { expression: 'wink', holdMs: 2000 },
  idle: { expression: 'idle', holdMs: 0 },
  away: { expression: 'sleep', holdMs: 0 },
  wake: { expression: 'idle', holdMs: 0 },
};

export function reactionForEvent(event: VanuEvent): VanuReaction {
  return { ...REACTIONS[event] };
}

export const VANU_HINT_MAX = 90;

/**
 * One hint, one line (BOL §7). Collapses whitespace/newlines and caps
 * length so the bubble can never become a lecture.
 */
export function oneLineHint(text: string, max: number = VANU_HINT_MAX): string {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export interface VanuOptions {
  /** Head box px; clamped to 104-118 so she reads 78-88px. Default 110. */
  size?: number;
  turban?: VanuTurban;
  basePath?: string;
  /**
   * Element Vanu floats beside (e.g. the mic button). While set, Vanu is
   * position:fixed and follows the anchor's top-right corner each frame.
   * A function is re-read every frame, so re-rendered anchors still work.
   */
  anchor?: HTMLElement | (() => HTMLElement | null) | null;
  /** Extra offset from the computed above/below-anchor spot. Default 0,0. */
  anchorOffset?: { x: number; y: number };
  /** Tap/click (and Enter/Space) handler — e.g. ask for the next hint. */
  onTap?: () => void;
  /** ms of no reactions before Vanu falls asleep. 0/undefined = never. */
  idleSleepMs?: number;
  /** ms a hint bubble stays up. Default 6000; 0 = until hidden. */
  hintMs?: number;
}

export interface VanuController {
  readonly el: HTMLElement;
  readonly expression: VanuExpression;
  setExpression(expression: VanuExpression, opts?: { holdMs?: number }): void;
  react(event: VanuEvent, opts?: { hint?: string; holdMs?: number }): void;
  showHint(text: string): void;
  hideHint(): void;
  setTurban(turban: VanuTurban): void;
  setAnchor(anchor: VanuOptions['anchor']): void;
  destroy(): void;
}

const STYLE_ID = 'sve-vanu-style';
const CSS = `
.sve-vanu{position:relative;width:var(--vanu-size,96px);pointer-events:none;
  font-family:inherit;user-select:none;-webkit-user-select:none}
.sve-vanu--anchored{position:fixed;z-index:95;left:0;top:0}
.sve-vanu--tappable{pointer-events:auto;cursor:pointer}
.sve-vanu__bob{animation:sve-vanu-bob 2.6s ease-in-out infinite;will-change:transform}
.sve-vanu__img{display:block;width:100%;height:auto;pointer-events:none;
  filter:drop-shadow(0 2px 3px rgba(22,40,60,.25))}
.sve-vanu__img--pop{animation:sve-vanu-pop .38s ease-out}
.sve-vanu__shadow{margin:-6% auto 0;width:58%;height:10px;border-radius:50%;
  background:radial-gradient(ellipse at center,rgba(22,40,60,.38),rgba(22,40,60,0) 70%);
  animation:sve-vanu-shadow 2.6s ease-in-out infinite}
.sve-vanu__name{position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);
  padding:0 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em;z-index:2;
  color:var(--sve-on-navy,#f3e7cf);background:var(--sve-navy,#16283c);
  border:1px solid var(--sve-brass,#c9973f);white-space:nowrap}
.sve-vanu__hint{position:absolute;left:50%;bottom:calc(100% + 10px);transform:translateX(-50%) translateY(4px);
  width:max-content;max-width:min(230px,calc(100vw - 24px));padding:7px 11px;border-radius:12px;
  pointer-events:none;overflow-wrap:break-word;z-index:3;
  font-size:13px;line-height:1.35;text-align:center;opacity:0;visibility:hidden;
  color:var(--sve-ink,#22303f);background:var(--sve-paper,#fdf8ec);
  border:1.5px solid var(--sve-brass,#c9973f);box-shadow:0 4px 14px rgba(22,40,60,.22);
  transition:opacity .22s ease,transform .22s ease,visibility .22s}
.sve-vanu__hint::after{content:"";position:absolute;left:50%;top:100%;transform:translateX(-50%);
  border:6px solid transparent;border-top-color:var(--sve-brass,#c9973f);border-bottom:0}
.sve-vanu__hint--on{opacity:1;visibility:visible;transform:translateX(-50%) translateY(0)}
.sve-vanu__hint--below{bottom:auto;top:calc(100% + 26px);transform:translateX(-50%) translateY(-4px)}
.sve-vanu__hint--below.sve-vanu__hint--on{transform:translateX(-50%) translateY(0)}
.sve-vanu__hint--below::after{top:auto;bottom:100%;border-top-color:transparent;
  border-bottom:6px solid var(--sve-brass,#c9973f);border-top:0}
.sve-vanu__hint--start{left:0;transform:translateY(4px)}
.sve-vanu__hint--start.sve-vanu__hint--on{transform:translateY(0)}
.sve-vanu__hint--start::after{left:24px;transform:none}
.sve-vanu__hint--end{left:auto;right:0;transform:translateY(4px)}
.sve-vanu__hint--end.sve-vanu__hint--on{transform:translateY(0)}
.sve-vanu__hint--end::after{left:auto;right:18px;transform:none}
.sve-vanu--paused .sve-vanu__bob,.sve-vanu--paused .sve-vanu__shadow,
.sve-vanu--paused .sve-vanu__img--pop{animation-play-state:paused}
@keyframes sve-vanu-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes sve-vanu-shadow{0%,100%{transform:scaleX(1);opacity:.9}50%{transform:scaleX(.82);opacity:.6}}
@keyframes sve-vanu-pop{0%{transform:scale(.92)}55%{transform:scale(1.06)}100%{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){
  .sve-vanu__bob,.sve-vanu__shadow,.sve-vanu__img--pop{animation:none}
  .sve-vanu__hint{transition:none}}
`;

function ensureStyle(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (doc.head ?? doc.body)?.appendChild(style);
}

export function mountVanu(container: HTMLElement, options: VanuOptions = {}): VanuController {
  const doc = container.ownerDocument ?? document;
  ensureStyle(doc);

  const size = clampVanuSize(options.size);
  const basePath = options.basePath ?? DEFAULT_BASE;
  const hintMs = options.hintMs ?? 6000;
  let turban: VanuTurban = options.turban ?? 'teal';
  let expression: VanuExpression = 'idle';
  let anchor = options.anchor ?? null;
  const offset = options.anchorOffset ?? { x: 0, y: 0 };
  let destroyed = false;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;
  let sleepTimer: ReturnType<typeof setTimeout> | undefined;
  let raf = 0;

  const el = doc.createElement('div');
  el.className = 'sve-vanu' + (options.onTap ? ' sve-vanu--tappable' : '');
  el.dataset.vanu = 'root';
  el.style.setProperty('--vanu-size', `${size}px`);
  el.setAttribute('role', options.onTap ? 'button' : 'img');
  el.setAttribute('aria-label', `${VANU_NAME}, your hint companion`);
  if (options.onTap) el.setAttribute('tabindex', '0');

  const hintEl = doc.createElement('div');
  hintEl.className = 'sve-vanu__hint';
  hintEl.dataset.vanu = 'hint';
  hintEl.setAttribute('aria-live', 'polite');

  const bobEl = doc.createElement('div');
  bobEl.className = 'sve-vanu__bob';
  const img = doc.createElement('img');
  img.className = 'sve-vanu__img';
  img.dataset.vanu = 'img';
  img.alt = VANU_NAME;
  img.draggable = false;
  bobEl.appendChild(img);

  const shadowEl = doc.createElement('div');
  shadowEl.className = 'sve-vanu__shadow';

  const nameEl = doc.createElement('div');
  nameEl.className = 'sve-vanu__name';
  nameEl.textContent = VANU_NAME;

  el.appendChild(hintEl);
  el.appendChild(bobEl);
  el.appendChild(shadowEl);
  el.appendChild(nameEl);
  container.appendChild(el);

  // Preload every sprite once so expression swaps never flicker.
  if (typeof Image !== 'undefined') {
    for (const expr of VANU_EXPRESSIONS) new Image().src = vanuSpriteUrl(expr, turban, basePath);
    for (const t of VANU_TURBANS) new Image().src = vanuSpriteUrl('idle', t, basePath);
  }

  function paint(pop: boolean): void {
    img.src = vanuSpriteUrl(expression, turban, basePath);
    el.dataset.expression = expression;
    if (pop) {
      img.className = 'sve-vanu__img';
      // Restart the pop animation on the next frame.
      if (typeof requestAnimationFrame !== 'undefined') {
        requestAnimationFrame(() => { if (!destroyed) img.className = 'sve-vanu__img sve-vanu__img--pop'; });
      } else {
        img.className = 'sve-vanu__img sve-vanu__img--pop';
      }
    }
  }

  function armSleep(): void {
    if (sleepTimer) clearTimeout(sleepTimer);
    if (options.idleSleepMs && options.idleSleepMs > 0) {
      sleepTimer = setTimeout(() => { if (!destroyed) setExpression('sleep'); }, options.idleSleepMs);
    }
  }

  function setExpression(next: VanuExpression, opts: { holdMs?: number } = {}): void {
    if (destroyed) return;
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = undefined; }
    const changed = next !== expression;
    expression = next;
    paint(changed);
    const hold = opts.holdMs ?? 0;
    if (hold > 0 && next !== 'idle') {
      holdTimer = setTimeout(() => { if (!destroyed) setExpression('idle'); }, hold);
    }
    if (next !== 'sleep') armSleep();
  }

  let hintPlace = '';
  function paintHint(on: boolean): void {
    hintEl.className = 'sve-vanu__hint' + hintPlace + (on ? ' sve-vanu__hint--on' : '');
  }
  function showHint(text: string): void {
    if (destroyed) return;
    const line = oneLineHint(text);
    if (!line) { hideHint(); return; }
    hintEl.textContent = line;
    paintHint(true);
    if (hintTimer) clearTimeout(hintTimer);
    if (hintMs > 0) hintTimer = setTimeout(hideHint, hintMs);
  }

  function hideHint(): void {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = undefined; }
    paintHint(false);
  }

  function react(event: VanuEvent, opts: { hint?: string; holdMs?: number } = {}): void {
    if (destroyed) return;
    const reaction = reactionForEvent(event);
    setExpression(reaction.expression, { holdMs: opts.holdMs ?? reaction.holdMs });
    if (event === 'stuck') {
      // The one moment Vanu speaks up unasked: one line, then quiet.
      showHint(opts.hint ?? 'Stuck? Say it slowly — I am listening.');
    } else if (opts.hint) {
      showHint(opts.hint);
    }
  }

  let paused = false;
  function paintRoot(): void {
    el.className = 'sve-vanu'
      + (anchor ? ' sve-vanu--anchored' : '')
      + (options.onTap ? ' sve-vanu--tappable' : '')
      + (paused ? ' sve-vanu--paused' : '');
  }
  let lastX = -1, lastY = -1, lastPlace = '';
  function followAnchor(): void {
    if (destroyed || !anchor || paused) return;
    const target = typeof anchor === 'function' ? anchor() : anchor;
    if (target) {
      const rect = target.getBoundingClientRect();
      const view = doc.defaultView;
      const place = vanuPlacement(rect, size, {
        width: view?.innerWidth ?? rect.right + size,
        height: view?.innerHeight ?? rect.bottom + size,
      }, offset);
      // Write styles only on real movement — no per-frame layout churn.
      if (place.x !== lastX || place.y !== lastY) {
        lastX = place.x; lastY = place.y;
        el.style.left = `${place.x}px`;
        el.style.top = `${place.y}px`;
      }
      const suffix = (place.bubble === 'below' ? ' sve-vanu__hint--below' : '')
        + (place.bubbleAlign !== 'center' ? ` sve-vanu__hint--${place.bubbleAlign}` : '');
      if (suffix !== lastPlace) {
        lastPlace = suffix; hintPlace = suffix;
        paintHint(hintEl.className.includes('--on'));
      }
    }
    if (typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(followAnchor);
  }

  // Ambient bob/shadow + follow loop pause while the tab is hidden.
  const onVisibility = (): void => {
    paused = doc.hidden === true;
    paintRoot();
    if (!paused && anchor && !destroyed) followAnchor();
  };
  doc.addEventListener?.('visibilitychange', onVisibility);

  function setAnchor(next: VanuOptions['anchor']): void {
    anchor = next ?? null;
    if (raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(raf);
    raf = 0;
    lastX = -1; lastY = -1;
    paintRoot();
    if (anchor) followAnchor();
    else { el.style.left = ''; el.style.top = ''; }
  }

  const onClick = (): void => options.onTap?.();
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); options.onTap?.(); }
  };
  if (options.onTap) {
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
  }

  paint(false);
  armSleep();
  if (anchor) setAnchor(anchor);

  return {
    el,
    get expression() { return expression; },
    setExpression,
    react,
    showHint,
    hideHint,
    setTurban(next: VanuTurban) {
      turban = next;
      paint(false);
    },
    setAnchor,
    destroy() {
      destroyed = true;
      if (holdTimer) clearTimeout(holdTimer);
      if (hintTimer) clearTimeout(hintTimer);
      if (sleepTimer) clearTimeout(sleepTimer);
      if (raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(raf);
      doc.removeEventListener?.('visibilitychange', onVisibility);
      if (options.onTap) {
        el.removeEventListener('click', onClick);
        el.removeEventListener('keydown', onKey);
      }
      el.remove();
    },
  };
}
