/**
 * access.ts — Accessibility, mic-free parity, and i18n gloss helpers.
 *
 * Lane: Accessibility + mic-free parity + i18n gloss helpers.
 * Contract: shared/contracts.ts (LangCode, Phrase, TurnRequest.mode).
 *
 * Parity promise (see docs/ACCESSIBILITY.md): voice is never the only way
 * to do anything. Every spoken turn can equally be played by tapping
 * phrase dominoes (keys 1–4) or by quick-typing a romanised / codemix
 * attempt, judged by quickTypeMatch() below. All three modes produce the
 * same TurnRequest (mode: 'voice' | 'domino' | 'type'), the same Prism
 * verdict, the same mastery, stamps, and wallet effects.
 *
 * Everything here is DOM-guarded: importing this module in Node (tests,
 * SSR, contract checks) is safe; helpers no-op or return defaults when
 * `document` / `window` are absent.
 */

import type { LangCode, Phrase } from '../../shared/contracts';

/* ------------------------------------------------------------------ */
/* 1. Screen-reader announcements (aria-live)                          */
/* ------------------------------------------------------------------ */

export type AnnouncePriority = 'polite' | 'assertive';

const LIVE_REGION_IDS: Record<AnnouncePriority, string> = {
  polite: 'sve-live-polite',
  assertive: 'sve-live-assertive',
};

/** Visually-hidden but available to assistive tech (never display:none). */
const SR_ONLY_STYLE =
  'position:absolute;width:1px;height:1px;padding:0;margin:-1px;' +
  'overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

function ensureLiveRegion(priority: AnnouncePriority): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const id = LIVE_REGION_IDS[priority];
  let region = document.getElementById(id);
  if (!region) {
    region = document.createElement('div');
    region.id = id;
    region.className = 'sve-sr-live';
    region.setAttribute('aria-live', priority);
    region.setAttribute('aria-atomic', 'true');
    region.setAttribute('role', priority === 'assertive' ? 'alert' : 'status');
    region.setAttribute('style', SR_ONLY_STYLE);
    document.body.appendChild(region);
  }
  return region;
}

/**
 * Announce a message to screen readers via a shared aria-live region.
 *
 * Use 'polite' (default) for game narration: entering a coach, overheard
 * gossip, a word clipped, a stamp earned. Use 'assertive' sparingly —
 * only for things that interrupt play (TTE arrival, platform doors
 * closing, an error the player must act on).
 *
 * The region is cleared first and the text set on the next frame, so
 * repeating the same message twice is still announced twice.
 */
export function announce(msg: string, priority: AnnouncePriority = 'polite'): void {
  const text = msg.trim();
  if (!text) return;
  const region = ensureLiveRegion(priority);
  if (!region) return;
  region.textContent = '';
  const set = (): void => {
    region.textContent = text;
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(set);
  } else {
    setTimeout(set, 30);
  }
}

/* ------------------------------------------------------------------ */
/* 2. Focus trap for modals (ticket, dialogue close-up, settings)      */
/* ------------------------------------------------------------------ */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export interface FocusTrapOptions {
  /** Called when Escape is pressed inside the trap (e.g. close the modal). */
  onEscape?: () => void;
  /** Element to focus first; defaults to the first focusable descendant. */
  initialFocus?: HTMLElement;
  /** Restore focus to the element focused before the trap. Default true. */
  restoreFocus?: boolean;
}

/**
 * Trap keyboard focus inside `el` (a modal/dialogue/ticket overlay).
 * Tab and Shift+Tab cycle within the container; Escape invokes
 * `options.onEscape` if given. Returns a release function: call it when
 * the modal closes — it removes the listener and restores focus to
 * wherever the player was, so keyboard players never lose their place
 * in the aisle.
 *
 * If the container has no focusable descendants, the container itself is
 * focused (a tabindex of -1 is added if it has none).
 */
export function focusTrap(el: HTMLElement, options: FocusTrapOptions = {}): () => void {
  const { onEscape, initialFocus, restoreFocus = true } = options;
  const previouslyFocused =
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const focusables = (): HTMLElement[] =>
    Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (node) => !node.hasAttribute('disabled') && node.offsetParent !== null,
    );

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && onEscape) {
      event.preventDefault();
      onEscape();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusables();
    if (items.length === 0) {
      event.preventDefault();
      el.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === el)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    } else if (!el.contains(active)) {
      // Focus somehow escaped (e.g. programmatic move) — pull it back in.
      event.preventDefault();
      first.focus();
    }
  };

  el.addEventListener('keydown', onKeyDown);

  const first = initialFocus ?? focusables()[0];
  if (first) {
    first.focus();
  } else {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus();
  }

  let released = false;
  return (): void => {
    if (released) return;
    released = true;
    el.removeEventListener('keydown', onKeyDown);
    if (restoreFocus && previouslyFocused && document.contains(previouslyFocused)) {
      previouslyFocused.focus();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 3. Reduced motion                                                   */
/* ------------------------------------------------------------------ */

/**
 * True when the player prefers reduced motion. World/UI code must check
 * this before train sway, parallax streaking, split-flap flips, stamp
 * spring physics, and screen shake — replace them with fades/cuts, never
 * with nothing (state changes must still be perceivable + announced).
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Subscribe to reduced-motion changes; returns an unsubscribe function. */
export function onPrefersReducedMotionChange(
  callback: (reduced: boolean) => void,
): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listener = (event: MediaQueryListEvent): void => callback(event.matches);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/* ------------------------------------------------------------------ */
/* 4. Keyboard map                                                     */
/* ------------------------------------------------------------------ */

export type GameAction =
  | 'walk-left'
  | 'walk-right'
  | 'sit'
  | 'hawker'
  | 'push-to-talk'
  | 'close'
  | 'domino-1'
  | 'domino-2'
  | 'domino-3'
  | 'domino-4';

export interface KeyboardBinding {
  /** KeyboardEvent.key values (case-insensitive for letters). */
  keys: readonly string[];
  label: string;
  description: string;
}

/**
 * The full keyboard map. Every pointer/voice action has a key; no action
 * is pointer-only or mic-only. Space is push-to-talk ONLY (hold to talk,
 * release to send — no VAD, per master plan §11); the same turn is always
 * available mic-free via dominoes (1–4) or quick-type.
 */
export const KEYBOARD_MAP: Readonly<Record<GameAction, KeyboardBinding>> = {
  'walk-left': {
    keys: ['a', 'ArrowLeft'],
    label: 'A / ←',
    description: 'Walk towards the rear of the train',
  },
  'walk-right': {
    keys: ['d', 'ArrowRight'],
    label: 'D / →',
    description: 'Walk towards the front of the train',
  },
  sit: {
    keys: ['e'],
    label: 'E',
    description: 'Sit / stand — settle into a bay to lurk and overhear',
  },
  hawker: {
    keys: ['f'],
    label: 'F',
    description: 'Call the hawker / interact with the nearest person',
  },
  'push-to-talk': {
    keys: [' '],
    label: 'Space (hold)',
    description: 'Hold to talk, release to send. Optional — dominoes and typing do the same turn.',
  },
  close: {
    keys: ['Escape'],
    label: 'Esc',
    description: 'Close dialogue, ticket, or menu',
  },
  'domino-1': { keys: ['1'], label: '1', description: 'Play phrase domino 1' },
  'domino-2': { keys: ['2'], label: '2', description: 'Play phrase domino 2' },
  'domino-3': { keys: ['3'], label: '3', description: 'Play phrase domino 3' },
  'domino-4': { keys: ['4'], label: '4', description: 'Play phrase domino 4' },
} as const;

/** True when the event target is a text field — game keys must not fire. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Resolve a keyboard event to a game action, or null. Returns null while
 * the player is typing in a field (quick-type box) — except Escape, which
 * always closes/blurs. Space is reported as 'push-to-talk'; callers use
 * keydown/keyup (and ignore `event.repeat`) for hold-to-talk.
 */
export function actionForKey(event: KeyboardEvent): GameAction | null {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (isTypingTarget(event.target) && key !== 'Escape') return null;
  for (const [action, binding] of Object.entries(KEYBOARD_MAP) as [
    GameAction,
    KeyboardBinding,
  ][]) {
    if (binding.keys.includes(key)) return action;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 5. Native-tongue options (the 11 Bulbul/Mayura languages)           */
/* ------------------------------------------------------------------ */

export interface NativeTongueOption {
  /** BCP-47 code from shared/contracts.ts LangCode. */
  code: LangCode;
  /** English name, for the departure-board picker. */
  englishName: string;
  /** Autonym in native script — what the player recognises as "mine". */
  nativeName: string;
  /** Romanised autonym, for search/type-ahead in the picker. */
  romanisedName: string;
  /**
   * Whether this tongue is also a playable target route. English is a
   * native-tongue choice only, never a target (master plan §4).
   */
  isTargetRoute: boolean;
}

/**
 * The 11 native-tongue choices for the fog-gloss language (Mayura
 * modern-colloquial glosses are rendered in the player's own tongue).
 * Order: the 10 target languages first (flagship routes leading), then
 * English. Glosses must carry `lang={code}` so screen readers switch
 * pronunciation — see langAttrs() below.
 */
export const nativeTongueOptions: readonly NativeTongueOption[] = [
  { code: 'kn-IN', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', romanisedName: 'Kannada', isTargetRoute: true },
  { code: 'ta-IN', englishName: 'Tamil', nativeName: 'தமிழ்', romanisedName: 'Tamil', isTargetRoute: true },
  { code: 'mr-IN', englishName: 'Marathi', nativeName: 'मराठी', romanisedName: 'Marathi', isTargetRoute: true },
  { code: 'bn-IN', englishName: 'Bengali', nativeName: 'বাংলা', romanisedName: 'Bangla', isTargetRoute: true },
  { code: 'ml-IN', englishName: 'Malayalam', nativeName: 'മലയാളം', romanisedName: 'Malayalam', isTargetRoute: true },
  { code: 'te-IN', englishName: 'Telugu', nativeName: 'తెలుగు', romanisedName: 'Telugu', isTargetRoute: true },
  { code: 'gu-IN', englishName: 'Gujarati', nativeName: 'ગુજરાતી', romanisedName: 'Gujarati', isTargetRoute: true },
  { code: 'pa-IN', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', romanisedName: 'Punjabi', isTargetRoute: true },
  { code: 'od-IN', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', romanisedName: 'Odia', isTargetRoute: true },
  { code: 'hi-IN', englishName: 'Hindi', nativeName: 'हिन्दी', romanisedName: 'Hindi', isTargetRoute: true },
  { code: 'en-IN', englishName: 'English', nativeName: 'English', romanisedName: 'English', isTargetRoute: false },
] as const;

/** Look up a native-tongue option by code; undefined for unknown codes. */
export function nativeTongueByCode(code: string): NativeTongueOption | undefined {
  return nativeTongueOptions.find((option) => option.code === code);
}

/* ------------------------------------------------------------------ */
/* 6. i18n gloss helpers                                               */
/* ------------------------------------------------------------------ */

/**
 * Attributes to spread onto an element rendering text in `lang`, so
 * assistive tech pronounces it correctly (WCAG 3.1.2 Language of Parts).
 * All 11 supported languages are left-to-right.
 */
export function langAttrs(lang: LangCode): { lang: LangCode; dir: 'ltr' } {
  return { lang, dir: 'ltr' };
}

/**
 * One-line, screen-reader-friendly rendering of a phrase for the ticket /
 * fog lens: "phonetic — gloss". The native-script form is rendered
 * separately in the DOM with langAttrs(routeLang); this string is for
 * aria-labels and announcements, where mixed-script runs read poorly.
 * No translation happens here — glosses come from Mayura (live) or the
 * seed pack (mock); this only formats what the contract already carries.
 */
export function glossLine(phrase: Pick<Phrase, 'phonetic' | 'gloss'>): string {
  return `${phrase.phonetic} — ${phrase.gloss}`;
}

/**
 * aria-label for a phrase domino: what it says, what it means, and the
 * key that plays it, e.g. "Domino 2: swalpa adjust maadi — please adjust
 * a little. Press 2 to say it."
 */
export function dominoAriaLabel(
  phrase: Pick<Phrase, 'phonetic' | 'gloss'>,
  index: 0 | 1 | 2 | 3,
): string {
  return `Domino ${index + 1}: ${glossLine(phrase)}. Press ${index + 1} to say it.`;
}

/* ------------------------------------------------------------------ */
/* 7. Quick-type matching — mic-free parity                            */
/* ------------------------------------------------------------------ */

/**
 * Normalise romanised Indic text for forgiving comparison.
 *
 * Folds the spelling variation real players produce when typing a heard
 * phrase in Latin letters:
 *  - case, punctuation, diacritics (ā→a, ṭ→t), extra whitespace
 *  - long vowels: aa→a, ee/ii→i, oo/uu→u, ai→e-ish kept distinct via 'ai'
 *  - aspirates: kh gh ch jh th dh ph bh → unaspirated (ph→f first)
 *  - sibilants: sh, zh → s;  v↔w;  z→j;  q→k;  x→ks
 *  - doubled consonants collapsed (adjustt→adjust, maadi→madi via aa→a)
 *  - trailing silent 'h' dropped (yeh→ye)
 *
 * Native-script input is left intact (only case/space/punctuation are
 * normalised) so an exact native-script attempt still matches exactly.
 */
export function normalizePhonetic(text: string): string {
  let s = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip combining diacritics
    .toLowerCase()
    .replace(/[’'`"]/g, '')
    .replace(/[^a-z0-9\s\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Romanisation folds — applied per whole string, order matters.
  s = s
    .replace(/ph/g, 'f')
    .replace(/sh/g, 's')
    .replace(/zh/g, 's')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/ch/g, 'c')
    .replace(/jh/g, 'j')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/ii/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/uu/g, 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    // collapse doubled consonants: tt→t, ll→l, nn→n …
    .replace(/([bcdfgjklmnpqrstv])\1+/g, '$1')
    // trailing silent h per word: yeh→ye, nah→na (but keep lone "h")
    .replace(/([a-z])h(?=\s|$)/g, '$1');

  return s.replace(/\s+/g, ' ').trim();
}

/** Classic Levenshtein edit distance (two-row DP, O(min) memory). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/** Similarity in [0, 1]: 1 = identical after normalisation. */
function similarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const distance = levenshtein(a, b);
  return 1 - distance / Math.max(a.length, b.length);
}

/**
 * Codemix filler that must never sink an otherwise-correct attempt:
 * English politeness/framing words and common Hinglish discourse markers
 * players naturally sprinkle in ("please chai beku", "anna, swalpa…").
 */
const CODEMIX_FILLER = new Set(
  [
    'please', 'pls', 'sir', 'madam', 'anna', 'akka', 'bhai', 'bhaiya', 'didi',
    'hello', 'hi', 'hey', 'ok', 'okay', 'yes', 'yeah', 'um', 'uh', 'er',
    'the', 'a', 'an', 'i', 'want', 'need', 'give', 'me', 'can', 'you',
    'ji', 'na', 're', 'arre', 'yaar', 'toh', 'matlab',
  ].map((word) => normalizePhonetic(word)),
);

function contentTokens(normalized: string): string[] {
  return normalized.split(' ').filter((token) => token && !CODEMIX_FILLER.has(token));
}

/**
 * Token-level F1 with fuzzy per-token credit: each target token earns
 * its best similarity against any input token (and vice versa), so word
 * order slips and codemix insertions are forgiven while missing the
 * load-bearing word still costs.
 */
function tokenScore(inputTokens: string[], targetTokens: string[]): number {
  if (inputTokens.length === 0 || targetTokens.length === 0) return 0;
  const bestFor = (token: string, pool: string[]): number =>
    Math.max(...pool.map((candidate) => similarity(token, candidate)));
  const recall =
    targetTokens.reduce((sum, token) => sum + bestFor(token, inputTokens), 0) /
    targetTokens.length;
  const precision =
    inputTokens.reduce((sum, token) => sum + bestFor(token, targetTokens), 0) /
    inputTokens.length;
  if (recall + precision === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

export interface QuickTypeResult {
  /** True when the attempt counts as saying the phrase (same credit as voice). */
  matched: boolean;
  /** Best score in [0, 1] across the phrase's acceptable forms. */
  score: number;
  /** Which form scored best: 'phonetic' | 'native' | 'gloss'. */
  matchedForm: 'phonetic' | 'native' | 'gloss';
  normalizedInput: string;
  normalizedTarget: string;
  /** Edit distance between the normalised input and the best target form. */
  distance: number;
  /** Threshold the best form had to clear (see QUICK_TYPE_THRESHOLD). */
  threshold: number;
}

/** Score at/above which a typed attempt counts. Generous by design:
 *  mistakes earn warmth + the correct phrase clipped (master plan §7),
 *  so the gate forgives spelling and punishes only a different phrase.
 *  Short targets (≤2 content words) use QUICK_TYPE_THRESHOLD_SHORT:
 *  a shared suffix must not carry a wrong load-bearing word through —
 *  "coffee beku" must not pass for "chai beku". */
export const QUICK_TYPE_THRESHOLD = 0.72;
export const QUICK_TYPE_THRESHOLD_SHORT = 0.85;

function thresholdFor(normalizedTarget: string): number {
  return contentTokens(normalizedTarget).length <= 2
    ? QUICK_TYPE_THRESHOLD_SHORT
    : QUICK_TYPE_THRESHOLD;
}

/**
 * Judge a quick-typed attempt against a target phrase — the mic-free
 * twin of the voice path. Accepts:
 *  - a plain string (treated as the phonetic form; '/' separates
 *    acceptable alternatives, e.g. "beku / beku anna"), or
 *  - a Phrase (or Phrase-like) — matched against its phonetic, native
 *    script, and gloss forms, so typing the meaning in your own words
 *    ("please adjust a little") also counts when it clearly matches.
 *
 * Scoring blends whole-string similarity (catches run-together typing:
 * "swalpaadjustmadi") with fuzzy token F1 (catches codemix insertions
 * and word-order slips), after normalizePhonetic() folds romanisation
 * variation. Deterministic, offline, zero credits — the same verdict in
 * mock and live mode; Prism still referees intent/politeness server-side
 * for the TurnRequest this unlocks.
 */
export function quickTypeMatch(
  input: string,
  phrase: string | Pick<Phrase, 'phonetic' | 'native' | 'gloss'>,
): QuickTypeResult {
  const normalizedInput = normalizePhonetic(input);
  const forms: { form: QuickTypeResult['matchedForm']; text: string }[] =
    typeof phrase === 'string'
      ? phrase
          .split('/')
          .map((text) => ({ form: 'phonetic' as const, text: text.trim() }))
          .filter((entry) => entry.text.length > 0)
      : [
          ...phrase.phonetic
            .split('/')
            .map((text) => ({ form: 'phonetic' as const, text: text.trim() })),
          { form: 'native' as const, text: phrase.native },
          { form: 'gloss' as const, text: phrase.gloss },
        ].filter((entry) => entry.text.length > 0);

  let best: QuickTypeResult = {
    matched: false,
    score: 0,
    matchedForm: 'phonetic',
    normalizedInput,
    normalizedTarget: '',
    distance: normalizedInput.length,
    threshold: QUICK_TYPE_THRESHOLD,
  };
  let bestMargin = Number.NEGATIVE_INFINITY;

  for (const { form, text } of forms) {
    const normalizedTarget = normalizePhonetic(text);
    if (!normalizedTarget) continue;

    const whole = similarity(normalizedInput, normalizedTarget);
    const tokens = tokenScore(
      contentTokens(normalizedInput),
      contentTokens(normalizedTarget),
    );
    // Run-together typing: compare with spaces removed too.
    const squashed = similarity(
      normalizedInput.replace(/ /g, ''),
      normalizedTarget.replace(/ /g, ''),
    );
    const score = Math.max(whole, tokens, squashed);
    const threshold = thresholdFor(normalizedTarget);
    // Rank forms by margin over their own threshold, so a short phonetic
    // form's stricter gate cannot mask a clear gloss/native match.
    const margin = score - threshold;

    if (margin > bestMargin) {
      bestMargin = margin;
      best = {
        matched: score >= threshold,
        score,
        matchedForm: form,
        normalizedInput,
        normalizedTarget,
        distance: levenshtein(normalizedInput, normalizedTarget),
        threshold,
      };
    }
  }

  // An empty attempt never matches, however short the target.
  if (!normalizedInput) best.matched = false;
  return best;
}
