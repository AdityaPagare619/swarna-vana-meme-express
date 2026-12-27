/**
 * COLD OPEN — Adhuri Baat, first 90 seconds (Lane A; round-2 fixes 27 Dec 2026
 * against docs/critiques/coldopen-critic-1.md P0+P1).
 *
 * Six stages (cut from seven, copy roughly halved):
 *   black: purpose + stakes (Nani's last voicemail, Rafi, 25 Jan village)
 *   → voicemail: partial subtitles; "Rafi ko bolna" seeds the verb —
 *     carrying sentences between people who won't speak directly
 *   → try: chai wallah cries his wares; Ajji gives YOU her sentence to
 *     carry to him (learn + use in one screen)
 *   → carry: his answer + her cup, carried back to Ajji, scaffold faded
 *   → stamp + diary page one (copy branches on what actually happened —
 *     produced / echoed / assisted / handed over; never "without English"
 *     for an English attempt, which gets a warm recast instead)
 *   → language choice (Marathi pre-selected, switch if you want) + optional
 *     key on your own credits, asked only after the aha, never a wall.
 *
 * Zero-key by construction: scripted text only. No fetch, no mic, no model,
 * no fake audio player. Day-2/7/Jan-25 appear ONLY as labelled previews.
 * Marathi pack is a hard requirement (one route deep): a supplied route
 * without a chai order phrase + reply throws loudly instead of narrating
 * chai over an unrelated phrase with an invented gloss.
 *
 * ── HOOK SPEC for coordinator (main.ts is coordinator-owned; verified
 *    line-by-line against main.ts at commit 74e5cef) ─────────────────────
 * Boot (RESTORED 27 Dec, Aditya's verdict): the original intro film +
 * homepage are the first screen again — showOpeningStory() → showDeparture().
 * This cold open is onboarding ON/through the homepage: launched from a
 * homepage button into an overlay, always skippable (Skip button + Esc via
 * onSkip → back to the homepage), never blocking route select. Completion
 * still boards directly. (Superseded boot note:) Do NOT route cold-open
 * completion through showDeparture(): that
 * re-asks route/language (the cold open already asked), shows 🔑/🎬 buttons,
 * and re-arms every gate below. Completion goes straight to a created
 * state + startGame().
 *
 * Key gates in current main.ts — disposition for EACH (all four):
 *  1. refreshServerHealth() main.ts:212-214 — on load, `if (!started &&
 *     requireKeyMode && !serverKeyAvailable && !getStoredApiKey())
 *     openByokGate(true)`. Cold open runs with started=false, so in the
 *     deployed require-key config this pops the key modal over frame one
 *     and undoes the lane. DELETE this block (keep the flag updates above
 *     it). The key is asked post-aha inside the cold open; explicit 🔑 taps
 *     (main.ts:1593 departure, :1952 in-game) and 401 recovery (:480)
 *     remain the other entry points.
 *  2. showDeparture route-select main.ts:1599-1609 — boarding gate. If
 *     departure survives as a later menu, DELETE this gate so scripted
 *     boarding never needs a key (live features prompt when used); keep
 *     the callback body, extracted as boardRoute() below. Cold-open
 *     completion must not call showDeparture either way.
 *  3. showDeparture voice-audition main.ts:1625-1628 — KEEP. Auditioning
 *     live Bulbul voices genuinely needs a key; it is an explicit tap.
 *  4. showDeparture tail main.ts:1644-1646 — auto-pop on arrival. DELETE:
 *     explicit taps only, never a wall on entry.
 * Also: openByokGate's onValidated else-branch (main.ts:453-459, key==null
 * → refreshServerHealth + showDeparture) is dead after the byok round-2
 * change — removing a key no longer calls onValidated(null) and no longer
 * ejects the player. Delete that branch; if main needs to react to removal,
 * pass the new onRemoved callback.
 *
 *   import { renderColdOpen } from './ui/coldOpen';
 *   let coldOpenCleanup: (() => void) | null = null;
 *
 *   // Extracted verbatim from showDeparture's route-select callback body
 *   // (main.ts:1610-1618) so state creation is shared, not duplicated:
 *   function boardRoute(routeId: string, nativeTongue: string): void {
 *     route = routeById(routeId) ?? ROUTES[0];
 *     const saved = loadState();
 *     state = saved && saved.routeId === routeId
 *       ? saved : createState(routeId, nativeTongue);
 *     state.nativeTongue = nativeTongue;
 *     initApnaStateForRoute(route.id);   // startGame() also calls this
 *     startGame();
 *   }
 *
 *   function showColdOpen(): void {
 *     started = false; dialogueOpen = false; skillsOpen = false;
 *     modalOpen = false; destroyGame();
 *     if (cutsceneCleanup) { cutsceneCleanup(); cutsceneCleanup = null; }
 *     coldOpenCleanup?.();
 *     coldOpenCleanup = renderColdOpen(app, {
 *       route: routeById('marathi-deccan-queen'), // hard requirement, above
 *       serverKeyAvailable: () => serverKeyAvailable, // GETTER: health
 *         // resolves async after boot; a captured boolean goes stale
 *       onOpenDiary: (entry) => { // optional; omit → inline page one
 *         // Lane D: renderDiary(host, diaryDataFrom(entry), { onClose })
 *         // — called ONCE per diary-button tap, cold open stays mounted
 *         // underneath; there is no openDiary() in main.ts today and
 *         // onDone never re-opens it (no double-open).
 *       },
 *       onDone: (r) => {
 *         coldOpenCleanup = null;
 *         // Persist r.diaryEntry into the diary/logbook store HERE —
 *         // the module persists nothing; until this line exists the
 *         // diary card is depicted, not kept. r.firstUse / r.carryUse
 *         // carry the honest provenance for that entry.
 *         // Language was already chosen in the cold open — do not
 *         // re-ask it. nativeTongue is not asked either: reuse the
 *         // saved one, else the departure board's own default 'en-IN'
 *         // (panels.ts tongue default), changeable later in-game.
 *         const tongue = loadState()?.nativeTongue ?? 'en-IN';
 *         boardRoute(r.language ?? 'marathi-deccan-queen', tongue);
 *       },
 *     });
 *   }
 *
 * QA harness: any page with <div id="app"></div> importing renderColdOpen
 * from '/src/ui/coldOpen.ts' under `npm run dev`; opts.startStage deep-links
 * a stage for screenshots (coordinator: screenshot every stage in a real
 * browser, in require-key mode too — round 1 had none).
 */

import { getStoredApiKey, renderByokModal } from './byok';
import './styles/voice-onboarding.css';

export const COLD_OPEN_PURPOSE =
  'You are on a train. Talk to people. Learn their language.';
export const COLD_OPEN_STAKES =
  "Nani's last voicemail is in a language you never learned. " +
  'On 25 Jan you reach her village — and Rafi, a name in that message. ' +
  'Learn enough to answer her.';

/** Structural subset of RoutePack — accepts a full pack or a test stub. */
export interface ColdOpenRoute {
  id: string;
  language: string;
  /** BCP47 tag from the pack, e.g. 'mr-IN'. Falls back to a name map. */
  lang?: string;
  nativeName?: string;
  trainName?: string;
  from?: string;
  to?: string;
  hawkerCry?: { native: string; phonetic: string; gloss: string };
  phrases?: Array<{
    id: string;
    act: string;
    native: string;
    phonetic: string;
    gloss: string;
    replyNative?: string;
    replyPhonetic?: string;
    replyGloss?: string;
  }>;
}

/** How the first phrase actually got said. */
export type ColdOpenFirstUse = 'produced' | 'echoed' | 'assisted';
/** How the answer actually got back to Ajji. */
export type ColdOpenCarryUse = 'produced' | 'handed';

export interface ColdOpenDiaryEntry {
  phraseId: string;
  native: string;
  phonetic: string;
  gloss: string;
  language: string;
  /** Ladder state after the cold open — borrowed, never "mastered". */
  state: 'borrowed';
  firstUse: ColdOpenFirstUse;
  carryUse: ColdOpenCarryUse;
  /** Only claims what actually happened (see buildColdOpenDiary). */
  provenance: string;
  stamp: string;
}

export interface ColdOpenResult {
  /** Chosen language/route id (pre-selected to the cold-open route). */
  language: string | null;
  phraseId: string;
  /** True only when the player produced the phrase themselves. */
  usedPhrase: boolean;
  /** True only when they said the answer back to Ajji themselves. */
  carriedPhrase: boolean;
  firstUse: ColdOpenFirstUse;
  carryUse: ColdOpenCarryUse;
  diaryEntry: ColdOpenDiaryEntry;
  action: 'ride';
}

export type ColdOpenStage =
  | 'black' | 'voicemail' | 'try' | 'carry' | 'stamp' | 'choice';

export interface ColdOpenOptions {
  onDone: (result: ColdOpenResult) => void;
  /** Skip path (Skip button + Esc). Onboarding lives ON the homepage and
   *  must never block route select: when wired, a persistent Skip button
   *  shows on every stage and Esc exits to wherever the host returns the
   *  player (the homepage, route board untouched). Absent → no Skip UI. */
  onSkip?: () => void;
  route?: ColdOpenRoute;
  /** Language choices shown post-aha; defaults to the 10 route languages. */
  languages?: Array<{ id: string; label: string; native?: string; lang?: string }>;
  /** Lane D diary surface, called once per diary tap with the entry;
   *  the cold open stays mounted. Absent → inline page-one expands. */
  onOpenDiary?: (entry: ColdOpenDiaryEntry) => void;
  /** Override the key ask (e.g. coordinator's openByokGate). Called once;
   *  the cold open stays on the choice stage — it never finishes/race-
   *  starts the game behind the key flow. */
  onRequestKey?: () => void;
  /** Live getter preferred (health resolves async); boolean accepted. */
  serverKeyAvailable?: boolean | (() => boolean);
  /** QA/screenshot deep-link. Default 'black'. */
  startStage?: ColdOpenStage;
}

const DEFAULT_LANGUAGES = [
  { id: 'marathi-deccan-queen', label: 'Marathi', native: 'मराठी', lang: 'mr-IN' },
  { id: 'kannada', label: 'Kannada', native: 'ಕನ್ನಡ', lang: 'kn-IN' },
  { id: 'tamil', label: 'Tamil', native: 'தமிழ்', lang: 'ta-IN' },
  { id: 'bengali', label: 'Bengali', native: 'বাংলা', lang: 'bn-IN' },
  { id: 'malayalam', label: 'Malayalam', native: 'മലയാളം', lang: 'ml-IN' },
  { id: 'telugu', label: 'Telugu', native: 'తెలుగు', lang: 'te-IN' },
  { id: 'gujarati', label: 'Gujarati', native: 'ગુજરાતી', lang: 'gu-IN' },
  { id: 'punjabi', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', lang: 'pa-IN' },
  { id: 'odia', label: 'Odia', native: 'ଓଡ଼ିଆ', lang: 'od-IN' },
  { id: 'hindi', label: 'Hindi', native: 'हिन्दी', lang: 'hi-IN' },
];

const LANG_BY_NAME: Record<string, string> = {
  marathi: 'mr-IN', kannada: 'kn-IN', tamil: 'ta-IN', bengali: 'bn-IN',
  malayalam: 'ml-IN', telugu: 'te-IN', gujarati: 'gu-IN', punjabi: 'pa-IN',
  odia: 'od-IN', hindi: 'hi-IN', english: 'en-IN',
};

/** Valid BCP47 tag for lang= attributes — never a bare language name. */
export function langCodeForRoute(route?: ColdOpenRoute): string {
  if (route?.lang && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(route.lang)) return route.lang;
  return LANG_BY_NAME[(route?.language ?? '').toLowerCase()] ?? 'mr-IN';
}

/** Scripted fallback (Marathi flagship, verbatim from routes/marathi.ts). */
const FALLBACK_ROUTE: ColdOpenRoute = {
  id: 'marathi-deccan-queen',
  language: 'Marathi',
  lang: 'mr-IN',
  nativeName: 'मराठी',
  trainName: 'Deccan Queen',
  from: 'Pune',
  to: 'Mumbai CSMT',
  hawkerCry: {
    native: 'गरमागरम वडापाव! चहा गरम, चहा!',
    phonetic: 'garamāgaram vaḍāpāv! chahā garam, chahā!',
    gloss: 'Piping-hot vada pav! Hot tea, tea!',
  },
  phrases: [{
    id: 'mr-order-2',
    act: 'order',
    native: 'एक कटिंग चहा द्या, साखर कमी.',
    phonetic: 'ek kaṭiṅg chahā dyā, sākhar kamī.',
    gloss: 'Give me one cutting chai, less sugar.',
    replyNative: 'चहा तयार आहे, कप धरा.',
    replyPhonetic: 'chahā tayār āhe, kap dharā.',
    replyGloss: 'The tea is ready — hold the cup.',
  }],
};

type Phrase = NonNullable<ColdOpenRoute['phrases']>[number];

/** True when the phrase really is asking for chai/tea. */
export const isChaiPhrase = (p: Phrase): boolean => /chai|tea/i.test(p.gloss);

/**
 * The chai phrase, hard requirement: an 'order' phrase asking for chai/tea
 * WITH a reply (the answer carried back to Ajji). No route → scripted
 * Marathi fallback. A supplied route without one throws — the scene must
 * never narrate chai over an unrelated phrase or invent a reply gloss.
 * Pure + testable.
 */
export function pickChaiPhrase(route?: ColdOpenRoute): Phrase {
  if (!route) return FALLBACK_ROUTE.phrases![0];
  const found = (route.phrases ?? []).find(
    (p) => p.act === 'order' && isChaiPhrase(p) && p.replyNative && p.replyGloss,
  );
  if (!found) {
    throw new Error(
      `coldOpen: route "${route.id}" has no chai order phrase with a reply; ` +
      'the cold open requires the Marathi pack (one route deep).',
    );
  }
  return found;
}

const norm = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

export type ColdOpenAttemptKind = 'produced' | 'english' | 'partial' | 'empty';

/**
 * Classify an attempt — deterministic, no model, never a hard fail.
 * 'produced': ≥2 words of the phrase, native script or phonetic
 * (diacritic-free). English keyword attempts ("tea please", "chai please")
 * are 'english' — a warm recast, never a pass, so the stamp can never
 * claim "without English" for them. Pure + testable.
 */
export function classifyColdOpenAttempt(input: string, phrase: Phrase): ColdOpenAttemptKind {
  const attempt = norm(input);
  if (!attempt) return 'empty';
  const attemptTokens = new Set(attempt.split(' '));
  const target = norm(phrase.phonetic).split(' ').filter((w) => w.length > 1);
  const phonHits = target.filter((w) => attemptTokens.has(w)).length;
  if (phonHits >= 2) return 'produced';
  const nativeWords = phrase.native.split(/[\s,।.!?]+/).filter((w) => w.length > 1);
  const nativeHits = nativeWords.filter((w) => input.includes(w)).length;
  if (nativeHits >= 2) return 'produced';
  if (/\b(tea|chai)\b/.test(attempt) &&
      /\b(please|give|me|one|less|sugar|want|can|get)\b/.test(attempt)) return 'english';
  return 'partial';
}

export function checkColdOpenAttempt(input: string, phrase: Phrase): boolean {
  return classifyColdOpenAttempt(input, phrase) === 'produced';
}

/**
 * Stamp + provenance that only claim what actually happened. Pure + testable.
 * Ajji may know the order ("less sugar") — she does not know Nani, and the
 * dead are never used as leverage.
 */
export function buildColdOpenDiary(
  route: ColdOpenRoute,
  phrase: Phrase,
  firstUse: ColdOpenFirstUse,
  carryUse: ColdOpenCarryUse,
): ColdOpenDiaryEntry {
  const train = route.trainName ?? 'the express';
  const stamp =
    firstUse === 'produced' && carryUse === 'produced'
      ? `You carried a sentence in ${route.language} — both ways.`
      : firstUse === 'produced'
        ? `You carried Ajji's sentence to the chai wallah.`
        : carryUse === 'produced'
          ? `You carried his answer back to Ajji.`
          : firstUse === 'echoed'
            ? 'You said it with Ajji — first words, borrowed.'
            : 'Ajji said it with you. The chai still came.';
  const first =
    firstUse === 'produced' ? "carried Ajji's sentence to the chai wallah"
      : firstUse === 'echoed' ? 'said it along with Ajji to the chai wallah'
        : 'tried; Ajji said it with you';
  const carry =
    carryUse === 'produced' ? 'carried his answer back to her'
      : 'handed her the cup, smiling';
  return {
    phraseId: phrase.id,
    native: phrase.native,
    phonetic: phrase.phonetic,
    gloss: phrase.gloss,
    language: route.language,
    state: 'borrowed',
    firstUse,
    carryUse,
    provenance: `First morning, ${train}: ${first}, then ${carry}.`,
    stamp,
  };
}

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const STAGES: ColdOpenStage[] = ['black', 'voicemail', 'try', 'carry', 'stamp', 'choice'];
export const COLD_OPEN_STAGES = STAGES;

/** Painted story scenes (Lane D): paintings are for story/entry moments
 *  only — the playable coach stays geometry. Dark A1 = before understanding,
 *  lit A1 = morning/Ajji, pantry = the chai wallah's world. */
export const COLD_OPEN_PAINTED: Record<ColdOpenStage, string> = {
  black: '/images/painted/a1-dark.jpg',
  voicemail: '/images/painted/a1-dark.jpg',
  try: '/images/painted/a1-lit.jpg',
  carry: '/images/painted/pantry.jpg',
  stamp: '/images/painted/a1-lit.jpg',
  choice: '/images/painted/a1-lit.jpg',
};

/** Vanu sprite slots (Lane A assets). Missing file → graceful fallback:
 *  the img hides itself and a small painted-star medallion remains. */
export const COLD_OPEN_VANU: Record<ColdOpenStage, string> = {
  black: '/images/vanu/vanu-sleep.png',
  voicemail: '/images/vanu/vanu-listening.png',
  try: '/images/vanu/vanu-thinking.png',
  carry: '/images/vanu/vanu-speaking.png',
  stamp: '/images/vanu/vanu-celebrate.png',
  choice: '/images/vanu/vanu-wink.png',
};

/**
 * Nani's waveform — the only progress bar (BOL §10): grey where her words
 * are still noise, gold where they have become yours. Deterministic bar
 * heights (no Math.random: same message every visit). Pure + testable.
 */
export function naniWaveform(total = 36, understood = 9): Array<{ h: number; lit: boolean }> {
  return Array.from({ length: total }, (_, i) => ({
    h: Math.round(22 + 58 * Math.abs(Math.sin(i * 1.7) * 0.6 + Math.sin(i * 0.53 + 1.3) * 0.4)),
    lit: i < understood,
  }));
}

const waveformHtml = (understood: number, label: string): string => `
  <div class="co-wave" role="img" aria-label="${esc(label)}">
    ${naniWaveform(36, understood).map((b, i) =>
      `<span class="${b.lit ? 'lit' : ''}" style="height:${b.h}%;animation-delay:${(i * 0.045).toFixed(2)}s"></span>`).join('')}
  </div>
  <p class="co-wave-label">${esc(label)}</p>`;

const vanuHtml = (stage: ColdOpenStage): string => `
  <figure class="co-vanu" aria-hidden="true"><span class="co-vanu-fallback">✦</span>
    <img src="${COLD_OPEN_VANU[stage]}" alt="" loading="eager"
      onerror="this.remove();this.parentElement.classList.add('co-vanu-missing')" />
  </figure>`;

const tiffinHtml = `
  <div class="co-tiffin" aria-hidden="true"><span class="co-tiffin-handle"></span>
    <span></span><span></span><span></span></div>`;

const cupHtml = `
  <div class="co-cup" aria-hidden="true"><span class="co-steam s1"></span>
    <span class="co-steam s2"></span><span class="co-cup-body"></span>
    <span class="co-cup-saucer"></span></div>`;

function ensureStyle(): void {
  if (document.getElementById('sve-coldopen-style')) return;
  const style = document.createElement('style');
  style.id = 'sve-coldopen-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

export function renderColdOpen(container: HTMLElement, opts: ColdOpenOptions): () => void {
  ensureStyle();
  const route = opts.route ?? FALLBACK_ROUTE;
  const phrase = pickChaiPhrase(opts.route);
  const replyPhrase: Phrase = {
    id: `${phrase.id}-reply`, act: 'reply',
    native: phrase.replyNative!, phonetic: phrase.replyPhonetic ?? '',
    gloss: phrase.replyGloss!,
  };
  const lang = langCodeForRoute(route);
  const latin = `${lang.split('-')[0]}-Latn`;
  const languages = opts.languages ?? DEFAULT_LANGUAGES;
  let stage: ColdOpenStage = opts.startStage ?? 'black';
  let firstUse: ColdOpenFirstUse = 'assisted';
  let carryUse: ColdOpenCarryUse = 'handed';
  let attempts = 0;
  let chosenLanguage: string | null =
    languages.some((l) => l.id === route.id) ? route.id : (languages[0]?.id ?? null);
  let done = false;
  let keyHost: HTMLElement | null = null;
  let keyCleanup: (() => void) | null = null;

  const serverKey = (): boolean =>
    typeof opts.serverKeyAvailable === 'function'
      ? opts.serverKeyAvailable() : !!opts.serverKeyAvailable;
  const diaryEntry = (): ColdOpenDiaryEntry =>
    buildColdOpenDiary(route, phrase, firstUse, carryUse);

  const closeKeyModal = () => {
    keyCleanup?.(); keyCleanup = null;
    keyHost?.remove(); keyHost = null;
  };

  const finish = () => {
    if (done) return;
    done = true;
    closeKeyModal();
    container.innerHTML = '';
    opts.onDone({
      language: chosenLanguage, phraseId: phrase.id,
      usedPhrase: firstUse === 'produced',
      carriedPhrase: carryUse === 'produced',
      firstUse, carryUse, diaryEntry: diaryEntry(), action: 'ride',
    });
  };

  const dots = () =>
    `<div class="co-dots" aria-hidden="true">${STAGES.map(
      (s) => `<span class="${s === stage ? 'on' : STAGES.indexOf(s) < STAGES.indexOf(stage) ? 'past' : ''}"></span>`,
    ).join('')}</div>`;

  const shellWave = (): string =>
    stage === 'voicemail' || stage === 'stamp'
      ? ''
      : `<div class="co-shell-wave">${waveformHtml(
          stage === 'choice' ? 10 : 9,
          stage === 'choice'
            ? 'Nani\u2019s message \u2014 one word gold, the rest still waiting'
            : 'Nani\u2019s message \u2014 grey is noise, gold is yours',
        )}</div>`;

  const shell = (inner: string, dark = false) => `
    <section class="co ${dark ? 'co-dark' : ''}" data-stage="${stage}"
      style="background-image:linear-gradient(${dark ? 'rgba(6,11,19,.72),rgba(6,11,19,.86)' : 'rgba(246,236,217,.55),rgba(246,236,217,.78)'}),url('${COLD_OPEN_PAINTED[stage]}')"
      aria-label="Swarna Vana Express — the first ninety seconds">
      ${dots()}<p class="co-live" aria-live="polite"></p>${vanuHtml(stage)}
      ${opts.onSkip ? '<button type="button" class="co-skip" data-act="skip" aria-label="Skip intro and go back to choosing your train" title="Skip the intro and go back to choosing your train (Esc)">Skip intro ›</button>' : ''}
      ${inner}
      ${shellWave()}
    </section>`;

  function draw(): void {
    if (stage === 'black') {
      container.innerHTML = shell(`
        <div class="co-black">
          <p class="co-whistle" aria-hidden="true">♪&nbsp;♪</p>
          <h1 class="co-purpose" tabindex="-1">${esc(COLD_OPEN_PURPOSE)}</h1>
          <p class="co-stakes">${esc(COLD_OPEN_STAKES)}</p>
          <p class="co-sub">Ninety seconds. One sentence to carry.</p>
          <button type="button" class="co-btn co-btn-gold" data-act="next">Board →</button>
        </div>`, true);
      // No forced auto-advance: the player boards when ready (WCAG timing).
    } else if (stage === 'voicemail') {
      const frags = [
        { t: '“Beta… khana khaya?”', note: 'that much, you understand', dim: false },
        { t: '“Rafi ko bolna — chai thandi ho gayi.”', note: '“Tell Rafi…” — a sentence left for someone else', dim: false },
        { t: '“[ — — ] salaam… kahani…” <em>(she laughs)</em>', note: 'then the message ends', dim: true },
      ];
      container.innerHTML = shell(`
        <div class="co-card co-vm">
          <h2 class="co-kicker" tabindex="-1">Nani · voicemail · never played, until now</h2>
          ${waveformHtml(9, 'Nani\u2019s message — 9 words understood, the rest still grey')}
          <div class="co-frags">
            ${frags.map((f, i) => `
              <p class="co-frag ${f.dim ? 'dim' : ''}" style="animation-delay:${i * 0.55}s">
                <span lang="hi-Latn">${f.t}</span><small>${f.note}</small>
              </p>`).join('')}
          </div>
          <p class="co-honest">Grey is noise. Gold is yours. Carry people's sentences until hers turns gold.
            <span>Scripted subtitles for now — no key needed.</span></p>
          <button type="button" class="co-btn co-btn-gold" data-act="next">Look up from the phone →</button>
        </div>`, true);
    } else if (stage === 'try') {
      const cry = route.hawkerCry ?? FALLBACK_ROUTE.hawkerCry!;
      const chips = norm(phrase.phonetic).split(' ').filter(Boolean);
      container.innerHTML = shell(`
        <div class="co-card">
          <h2 class="co-kicker" tabindex="-1">${esc(route.trainName ?? 'The express')} · ${esc(route.from ?? '')} → ${esc(route.to ?? '')} · morning</h2>
          <div class="co-ajji">${tiffinHtml}<p class="co-thought">Ajji opens her tiffin. She won't shout down the bogie —
            she gives you <em>her sentence to carry</em>:</p></div>
          <div class="co-chaiwala">
            <p class="co-speech" lang="${lang}">${esc(cry.native)}</p>
            <p class="co-phon" lang="${latin}">${esc(cry.phonetic)}</p>
            <p class="co-thought">The chai wallah, calling down the bogie.</p>
          </div>
          <p class="co-phrase" lang="${lang}">${esc(phrase.native)}</p>
          <p class="co-phon big" lang="${latin}">${esc(phrase.phonetic)}</p>
          <p class="co-gloss">“${esc(phrase.gloss)}”</p>
          <p class="co-thought">Tap the words in order — or type it your way.</p>
          <div class="co-chips" role="group" aria-label="Phrase words, in order">
            ${chips.map((w, i) => `<button type="button" class="co-chip" data-chip="${esc(w)}" data-i="${i}" aria-pressed="false" ${i > 0 ? 'disabled' : ''}>${esc(w)}</button>`).join('')}
          </div>
          <label class="co-label" for="co-input">Carry it to the chai wallah</label>
          <input id="co-input" class="co-input" type="text" autocomplete="off" spellcheck="false"
                 placeholder="${esc(chips.slice(0, 3).join(' '))}…" />
          <p class="co-feedback" role="status"></p>
          <div class="co-row">
            <button type="button" class="co-btn co-btn-gold" data-act="say">Say it to him →</button>
            <button type="button" class="co-btn co-btn-ghost" data-act="echo">Say it with Ajji</button>
            <button type="button" class="co-btn co-btn-gold" data-act="assisted" hidden>Go on — chai's coming →</button>
          </div>
        </div>`);
      const input = container.querySelector<HTMLInputElement>('#co-input')!;
      const chipBtns = [...container.querySelectorAll<HTMLButtonElement>('[data-chip]')];
      let nextChip = 0;
      chipBtns.forEach((b) => {
        b.addEventListener('click', () => {
          if (Number(b.dataset.i) !== nextChip) return;
          input.value = `${input.value} ${b.dataset.chip}`.trim();
          b.classList.add('used');
          b.setAttribute('aria-pressed', 'true');
          b.disabled = true;
          nextChip += 1;
          if (chipBtns[nextChip]) chipBtns[nextChip].disabled = false;
        });
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') attempt(input.value); });
      // No input.focus(): it pops the mobile keyboard over the phrase.
    } else if (stage === 'carry') {
      const kicker = firstUse === 'produced' ? 'He understood you'
        : firstUse === 'echoed' ? 'He heard you both' : 'He understood Ajji — and you, trying';
      container.innerHTML = shell(`
        <div class="co-card">
          <h2 class="co-kicker" tabindex="-1">${kicker}</h2>${cupHtml}
          <p class="co-speech" lang="${lang}">${esc(phrase.replyNative!)}</p>
          <p class="co-phon" lang="${latin}">${esc(phrase.replyPhonetic ?? '')} — “${esc(phrase.replyGloss!)}”</p>
          <p class="co-thought">Cup in hand. <em>“Carry my answer back.”</em>
            Say it to Ajji.
            <button type="button" class="co-peek" data-act="peek" aria-expanded="false">peek at the words</button>
            <span class="co-peeked" hidden><span lang="${lang}">${esc(phrase.replyNative!)}</span> ·
              <span lang="${latin}">${esc(phrase.replyPhonetic ?? '')}</span></span></p>
          <label class="co-label" for="co-input2">Say it to Ajji</label>
          <input id="co-input2" class="co-input" type="text" autocomplete="off" spellcheck="false" placeholder="from memory…" />
          <p class="co-feedback" role="status"></p>
          <div class="co-row">
            <button type="button" class="co-btn co-btn-gold" data-act="carry">Carry cup + answer to Ajji →</button>
            <button type="button" class="co-btn co-btn-ghost" data-act="carry-hand">Just hand it over, smiling</button>
          </div>
        </div>`);
      const input = container.querySelector<HTMLInputElement>('#co-input2')!;
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') carry(input.value); });
    } else if (stage === 'stamp') {
      const entry = diaryEntry();
      const ajji = carryUse === 'produced'
        ? '“Less sugar. You remembered.”'
        : '“Less sugar — just as I asked. Thank you.”';
      container.innerHTML = shell(`
        <div class="co-card co-stampwrap">
          <h2 class="co-kicker" tabindex="-1">Ajji takes the cup with both hands</h2>${cupHtml}
          ${waveformHtml(10, 'One more word of Nani\u2019s message turned gold: chai')}
          <p class="co-thought"><em>${ajji}</em></p>
          <p class="co-frag lit"><span lang="hi-Latn">“chai thandi ho gayi”</span> —
            <strong>you caught one word of it: chai.</strong>
            <small>The rest of her message still waits.</small></p>
          <div class="co-ticket">
            <div class="co-stamp">${esc(entry.stamp)}</div>
            <p class="co-ticket-route">${esc(route.from ?? '')} → … → <strong>Nani's village · 25 Jan</strong></p>
            <p class="co-ticket-sub">Understand her whole message. Then answer her yourself.</p>
          </div>
          <div class="co-diary" aria-label="Your diary, page one">
            <p class="co-kicker">Diary · page one</p>
            <p class="co-phrase small"><span lang="${lang}">${esc(phrase.native)}</span>
              <span class="co-phon" lang="${latin}">${esc(phrase.phonetic)}</span></p>
            <p class="co-gloss">“${esc(phrase.gloss)}” · <strong>Borrowed, not kept yet.</strong></p>
            <div class="co-diary-more" hidden>
              <p class="co-thought">${esc(entry.provenance)}</p>
              <p class="co-thought">It becomes yours when you use it again, another day, with someone new.
                This page travels with you into the journey.</p>
            </div>
            <p class="co-feedback" role="status"></p>
            <div class="co-row">
              <button type="button" class="co-btn co-btn-ghost" data-act="diary" aria-expanded="false">Read page one</button>
              <button type="button" class="co-btn" data-act="next">Where does the train go next? →</button>
            </div>
          </div>
          <details class="co-previews">
            <summary>Preview only — returning, later (you haven't returned yet)</summary>
            <ul>
              <li><strong>Day 2:</strong> the chai wallah remembers your order.</li>
              <li><strong>Day 7:</strong> Ajji stops translating herself. That silence is progress.</li>
              <li><strong>25 Jan:</strong> replay the voicemail; understood fragments light up, then you reply.</li>
            </ul>
          </details>
        </div>`);
    } else {
      const hasKey = !!getStoredApiKey() || serverKey();
      container.innerHTML = shell(`
        <div class="co-card">
          <p class="co-kicker">First morning done</p>
          <h2 class="co-h2" tabindex="-1">Which language carries you to Nani's village?</h2>
          <div class="co-route-strip" aria-hidden="true">
            <img src="/images/painted/a1-lit.jpg" alt="" onerror="this.remove()" />
            <img src="/images/painted/pantry.jpg" alt="" onerror="this.remove()" />
            <img src="/images/painted/a1-dark.jpg" alt="" onerror="this.remove()" />
          </div>
          <div class="co-langs" role="group" aria-label="Choose a language">
            ${languages.map((l) => `
              <button type="button" class="co-lang ${chosenLanguage === l.id ? 'on' : ''}" data-lang="${esc(l.id)}" aria-pressed="${chosenLanguage === l.id}">
                ${esc(l.label)}${l.native ? `<small ${l.lang ? `lang="${esc(l.lang)}"` : ''}>${esc(l.native)}</small>` : ''}
              </button>`).join('')}
          </div>
          ${hasKey ? `
            <p class="co-thought">A Sarvam key is already available — live conversations can use it, on that key's credits.</p>
            <button type="button" class="co-btn co-btn-gold" data-act="ride">Keep riding →</button>
          ` : `
            <div class="co-keyask">
              <p><strong>Want passengers to answer live?</strong> Add your own Sarvam key —
                live conversations draw on your key's credits, and the key stays in your browser.
                Skip it and the scripted journey still runs.</p>
              <div class="co-row">
                <button type="button" class="co-btn co-btn-gold" data-act="key">Add my Sarvam key</button>
                <button type="button" class="co-btn co-btn-ghost" data-act="ride">Not now — keep riding</button>
              </div>
            </div>`}
          <p class="co-feedback" role="status"></p>
        </div>`);
      container.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          // In-place update: no re-render, focus stays on the chip.
          chosenLanguage = b.dataset.lang ?? null;
          container.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((x) => {
            const on = x === b;
            x.classList.toggle('on', on);
            x.setAttribute('aria-pressed', String(on));
          });
        });
      });
    }

    container.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
      b.addEventListener('click', () => onAction(b.dataset.act!));
    });
    // Focus management: land on the stage heading, announce it live.
    const heading = container.querySelector<HTMLElement>('h1, h2');
    const live = container.querySelector('.co-live');
    if (live && heading) live.textContent = heading.textContent;
    heading?.focus({ preventScroll: true });
  }

  function go(next: ColdOpenStage): void { stage = next; draw(); }

  function feedback(msg: string): void {
    const el = container.querySelector('.co-feedback');
    if (el) el.textContent = msg;
  }

  function attempt(value: string): void {
    const kind = classifyColdOpenAttempt(value, phrase);
    if (kind === 'produced') {
      firstUse = 'produced';
      go('carry');
      return;
    }
    attempts += 1;
    if (attempts >= 3) {
      firstUse = 'assisted';
      feedback(`Ajji says it with you — “${phrase.phonetic}” — and he grins. Chai's coming.`);
      const btn = container.querySelector<HTMLButtonElement>('[data-act="assisted"]');
      if (btn) { btn.hidden = false; btn.focus(); }
      return;
    }
    feedback(kind === 'english'
      ? `He smiles — “chai” is close. Here it's chahā. Try: “${phrase.phonetic}”`
      : kind === 'empty'
        ? 'Ajji mouths the first word again. Any piece of it will do.'
        : `He tilts his head, smiling. Listen: “${phrase.phonetic}”`);
  }

  function carry(value: string): void {
    const kind = classifyColdOpenAttempt(value, replyPhrase);
    if (kind === 'produced') {
      carryUse = 'produced';
      go('stamp');
    } else if (kind === 'empty') {
      carryUse = 'handed';
      go('stamp');
    } else {
      feedback(kind === 'english'
        ? `Ajji smiles — try his words instead: “${phrase.replyPhonetic ?? ''}”`
        : 'Ajji cups her ear, delighted, and waits. Peek if you need the words.');
    }
  }

  function skip(): void {
    if (done || !opts.onSkip) return;
    done = true;
    closeKeyModal();
    container.innerHTML = '';
    opts.onSkip();
  }

  function onAction(act: string): void {
    if (act === 'skip') {
      skip();
    } else if (act === 'next') {
      const i = STAGES.indexOf(stage);
      if (i < STAGES.length - 1) go(STAGES[i + 1]);
    } else if (act === 'say') {
      attempt(container.querySelector<HTMLInputElement>('#co-input')?.value ?? '');
    } else if (act === 'echo') {
      firstUse = 'echoed';
      go('carry');
    } else if (act === 'assisted') {
      go('carry');
    } else if (act === 'peek') {
      const el = container.querySelector<HTMLElement>('.co-peeked');
      const btn = container.querySelector<HTMLButtonElement>('[data-act="peek"]');
      if (el) {
        el.hidden = !el.hidden;
        btn?.setAttribute('aria-expanded', String(!el.hidden));
      }
    } else if (act === 'carry') {
      carry(container.querySelector<HTMLInputElement>('#co-input2')?.value ?? '');
    } else if (act === 'carry-hand') {
      carryUse = 'handed';
      go('stamp');
    } else if (act === 'diary') {
      // Never a dead button: host diary if wired, else inline page one.
      if (opts.onOpenDiary) {
        opts.onOpenDiary(diaryEntry());
        feedback('Diary opened — page one is yours to read.');
      } else {
        const more = container.querySelector<HTMLElement>('.co-diary-more');
        const btn = container.querySelector<HTMLButtonElement>('[data-act="diary"]');
        if (more) {
          more.hidden = !more.hidden;
          btn?.setAttribute('aria-expanded', String(!more.hidden));
          if (btn) btn.textContent = more.hidden ? 'Read page one' : 'Close page one';
        }
      }
    } else if (act === 'key') {
      if (opts.onRequestKey) {
        opts.onRequestKey(); // stay here; no race with game start
        feedback('Key window opened — finish there, then keep riding.');
      } else {
        closeKeyModal();
        keyHost = document.createElement('div');
        document.body.appendChild(keyHost);
        keyCleanup = renderByokModal(keyHost, {
          required: false,
          framing: 'post-aha',
          serverKeyAvailable: serverKey(),
          onValidated: () => { closeKeyModal(); finish(); },
          onRemoved: () => feedback('Key removed — the scripted journey still runs.'),
          onClose: (reason) => {
            closeKeyModal();
            if (reason === 'not-now') finish();
            else feedback('No key added — keep riding whenever you are ready.');
          },
        });
      }
    } else if (act === 'ride') {
      finish();
    }
  }

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') skip(); };
  if (opts.onSkip) window.addEventListener('keydown', onKey);
  draw();
  return () => {
    window.removeEventListener('keydown', onKey);
    closeKeyModal(); container.innerHTML = '';
  };
}

const CSS = `
.co{position:relative;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;
 padding:28px 18px 40px;background-color:#efe0c4;background-size:cover;background-position:center;color:#22303f;
 font-family:var(--sve-font-ui,Inter,system-ui,sans-serif)}
.co-dark{background:radial-gradient(120% 90% at 50% 0%,#1f3a56 0%,#0b1522 62%,#060b13 100%);color:#f3e7cf}
.co-skip{position:absolute;top:14px;right:16px;z-index:5;padding:8px 16px;border-radius:999px;
 border:1.5px solid #c89a3d;background:rgba(252,245,227,.92);color:#142038;font-weight:800;
 font-size:.82rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.28)}
.co-skip:hover{background:#fce19a}
.co-skip:focus-visible{outline:3px solid #e3b45c;outline-offset:2px}
.co-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.co-dots{position:absolute;top:16px;left:50%;transform:translateX(-50%);display:flex;gap:7px}
.co-dots span{width:8px;height:8px;border-radius:50%;background:#c9b384;opacity:.45}
.co-dots span.past{opacity:.9}.co-dots span.on{background:#c93e16;opacity:1;transform:scale(1.35)}
.co-black{text-align:center;max-width:640px;animation:co-fade .8s ease both}
.co-whistle{font-size:2rem;color:#e3b45c;margin:0 0 26px;letter-spacing:.4em;animation:co-fade 1.6s ease both}
.co-purpose{font-family:var(--sve-font-display,Georgia,serif);font-size:clamp(1.7rem,5vw,2.7rem);line-height:1.25;margin:0 0 14px}
.co-stakes{font-size:1.05rem;line-height:1.55;color:#e8dcc0;margin:0 auto 10px;max-width:520px}
.co-sub{color:#c3cfdb;margin:0 0 30px}
.co-card{width:min(640px,94vw);background:rgba(253,248,236,.94);backdrop-filter:blur(3px);border:2px solid #16283c;border-radius:16px;
 padding:26px 28px;box-shadow:0 24px 64px rgba(10,18,28,.35);animation:co-rise .45s cubic-bezier(.16,1,.3,1) both}
.co-dark .co-card{background:rgba(18,34,56,.92);backdrop-filter:blur(3px);border-color:#35506e;color:#f3e7cf}
.co-kicker{font-size:.74rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#a52f0e;margin:0 0 14px}
.co-dark .co-kicker{color:#e3b45c}
.co-frag{font-family:var(--sve-font-display,Georgia,serif);font-size:1.25rem;margin:0 0 14px;animation:co-fade .7s ease both}
.co-frag small{display:block;font-family:var(--sve-font-ui,Inter,sans-serif);font-size:.78rem;color:#c3cfdb;margin-top:2px}
.co-frag.dim{opacity:.55}
.co-frag.lit{background:#e2e8cf;border:1.5px solid #3e6b34;border-radius:10px;padding:12px 14px;color:#22303f}
.co-frag.lit small{color:#3e6b34}
.co-honest{font-size:.9rem;line-height:1.55}.co-honest span{display:block;font-size:.76rem;color:#c3cfdb;margin-top:6px}
.co-chaiwala{background:#f7ddcd;border:1.5px solid #c93e16;border-radius:12px;padding:16px;margin-bottom:18px}
.co-speech{font-family:var(--sve-font-indic,inherit);font-size:1.45rem;font-weight:700;margin:0;color:#16283c}
.co-dark .co-speech{color:#f3e7cf}
.co-phon{color:#6b4a0e;font-style:italic;font-weight:600;margin:4px 0}
.co-phon.big{font-size:1.15rem}
.co-thought{line-height:1.55;color:#4c5a68}
.co-chaiwala .co-thought{margin-bottom:0}
.co-phrase{font-family:var(--sve-font-indic,inherit);font-size:1.9rem;font-weight:700;margin:0;color:#16283c}
.co-phrase.small{font-size:1.25rem}
.co-gloss{font-size:1.02rem}
.co-chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.co-chip{padding:8px 13px;border-radius:999px;border:1.5px solid #16283c;background:#f6ecd9;font-weight:700;cursor:pointer}
.co-chip.used{opacity:.45;text-decoration:line-through}
.co-chip:disabled{cursor:default}
.co-chip:not(.used):disabled{opacity:.55}
.co-label{display:block;font-size:.76rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;margin:10px 0 6px}
.co-input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:2px solid #16283c;background:#fffdf7;font-size:1.05rem}
.co-feedback{min-height:1.4em;color:#a52f0e;font-weight:600}
.co-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.co-btn{padding:12px 20px;border-radius:999px;border:2px solid #16283c;background:#16283c;color:#f3e7cf;
 font-weight:800;font-size:.95rem;cursor:pointer}
.co-btn-gold{background:#c93e16;border-color:#a52f0e;color:#fff}
.co-btn-ghost{background:transparent;color:#16283c}
.co-dark .co-btn-ghost{color:#f3e7cf;border-color:#f3e7cf}
.co-btn:focus-visible,.co-chip:focus-visible,.co-lang:focus-visible,.co-input:focus-visible,
.co h1:focus-visible,.co h2:focus-visible{outline:3px solid #e3b45c;outline-offset:2px}
.co-peek{background:none;border:none;color:#a52f0e;font-weight:800;cursor:pointer;text-decoration:underline;padding:0}
.co-peeked{display:block;margin-top:6px;font-weight:700;color:#16283c}
.co-ticket{border:2px dashed #7d5514;border-radius:12px;padding:20px;text-align:center;background:#fcf5e3;margin:16px 0;position:relative}
.co-stamp{display:inline-block;border:3px solid #c93e16;color:#a52f0e;font-weight:900;text-transform:uppercase;
 letter-spacing:.04em;padding:8px 14px;border-radius:8px;transform:rotate(-3deg);animation:co-stamp .5s cubic-bezier(.2,2.4,.36,1) both}
.co-ticket-route{font-size:1.1rem;margin:16px 0 4px}.co-ticket-sub{color:#4c5a68;margin:0}
.co-diary{border:1.5px solid #d8c49a;border-radius:12px;padding:16px;background:#fffdf7}
.co-previews{margin-top:16px;font-size:.88rem;color:#4c5a68}
.co-previews summary{cursor:pointer;font-weight:700}
.co-h2{font-family:var(--sve-font-display,Georgia,serif);margin:0 0 16px;color:#16283c}
.co-langs{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:9px;margin-bottom:18px}
.co-lang{padding:11px;border-radius:12px;border:1.5px solid #d8c49a;background:#f6ecd9;font-weight:800;cursor:pointer;color:#16283c}
.co-lang small{display:block;font-weight:600;color:#6b4a0e}
.co-lang.on{border-color:#c93e16;background:#f7ddcd}
.co-keyask{border:1.5px solid #c89a3d;background:#fcefc5;border-radius:12px;padding:16px;line-height:1.55}
@keyframes co-fade{from{opacity:0}to{opacity:1}}
@keyframes co-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes co-stamp{from{opacity:0;transform:rotate(-9deg) scale(1.7)}to{opacity:1;transform:rotate(-3deg) scale(1)}}

/* Lane D painted onboarding: scene, Vanu slot, waveform, tiffin, cup */
.co-vanu{position:absolute;right:18px;bottom:14px;width:104px;height:104px;margin:0;z-index:4;
 display:grid;place-items:center;pointer-events:none;animation:co-rise .6s ease both}
.co-vanu img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35))}
.co-vanu-fallback{position:absolute;font-size:2rem;color:#e3b45c;opacity:0}
.co-vanu-missing .co-vanu-fallback{opacity:.9}
.co-vanu-missing{border:2px dashed rgba(227,180,92,.7);border-radius:50%;background:rgba(11,21,34,.35)}
@media (max-width:640px){.co-vanu{width:72px;height:72px;right:10px;bottom:8px}}
.co-wave{display:flex;align-items:center;gap:3px;height:56px;margin:6px 0 2px}
.co-wave span{flex:1;border-radius:3px;background:#5b6a78;opacity:.55;transform-origin:center;
 animation:co-wave-in .5s ease both}
.co-wave span.lit{background:linear-gradient(180deg,#f2c96b,#c89a3d);opacity:1;
 box-shadow:0 0 8px rgba(227,180,92,.55)}
.co-wave-label{font-size:.74rem;letter-spacing:.04em;color:#c3cfdb;margin:0 0 14px}
.co-stampwrap .co-wave-label{color:#6b4a0e}
@keyframes co-wave-in{from{transform:scaleY(.15)}to{transform:scaleY(1)}}
.co-ajji{display:flex;align-items:center;gap:16px;margin-bottom:14px}
.co-ajji .co-thought{margin:0}
.co-tiffin{position:relative;width:54px;flex:none;display:flex;flex-direction:column;gap:3px;padding-top:14px}
.co-tiffin span{display:block;height:15px;border:2px solid #7d5514;border-radius:7px;
 background:linear-gradient(180deg,#e8c877,#b98a35)}
.co-tiffin .co-tiffin-handle{position:absolute;top:0;left:50%;transform:translateX(-50%);
 width:26px;height:14px;border:3px solid #7d5514;border-bottom:none;border-radius:14px 14px 0 0;background:none}
.co-cup{position:relative;width:64px;height:58px;margin:2px auto 8px}
.co-cup-body{position:absolute;left:8px;bottom:10px;width:48px;height:30px;
 background:linear-gradient(180deg,#f7ddcd,#e0a878);border:2px solid #7d3b14;
 border-radius:4px 4px 16px 16px}
.co-cup-saucer{position:absolute;left:2px;bottom:4px;width:60px;height:8px;border-radius:50%;
 background:#c89a3d;border:1.5px solid #7d5514}
.co-steam{position:absolute;bottom:44px;width:8px;height:16px;border:2.5px solid rgba(165,47,14,.55);
 border-color:transparent transparent rgba(165,47,14,.55) transparent;border-radius:50%;
 animation:co-steam 1.8s ease-in-out infinite}
.co-steam.s1{left:22px}.co-steam.s2{left:38px;animation-delay:.7s}
@keyframes co-steam{0%,100%{transform:translateY(0) rotate(-4deg);opacity:.5}
 50%{transform:translateY(-5px) rotate(5deg);opacity:1}}
.co-route-strip{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 16px}
.co-route-strip img{width:100%;height:74px;object-fit:cover;border-radius:10px;border:2px solid #16283c}
@media (prefers-reduced-motion:reduce){.co *{animation:none!important;transition:none!important}}
`;
