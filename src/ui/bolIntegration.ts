// BOL integration: Vanu + word-power gates + Conductor + rings + Future Amit + Nani call.
// Geometry stays in the coach renderer; paintings only in story surfaces.
import { vanuSpriteUrl, type VanuEvent } from './vanu';
import './styles/wordpowers.css';
import { reactVanu } from '../game/vanuCanvas';
import { A1_GATES } from '../game/gates';
import { createSession, loadBelt, submitAttempt, type Session } from '../game/wordPowers';
import { mountWordBelt } from './wordBelt';
import { createWorld, requestConductorBeat, resolveGoat, applyBeat, type World } from '../game/conductor';
import { getStoredApiKey } from './byok';
import { mountRingBubble } from './ringBubbles';
import { mountNaniCall, type RideLogEntry } from './naniCall';
import { createFutureAmitOfferState, noteGateOpened, mountFutureAmitOffer, type FutureAmitOfferState } from './voiceLab';
import { COACH_ENTRY_IDS, preloadCoachEntryArt, renderCoachEntryCard, type CoachEntryId } from './coachEntryCard';
import { languageMeta } from '../game/rings';

/** Current-route context, passed in by the caller (main.ts owns the route).
 *  Every field optional: with none supplied the panel derives its labels
 *  from the authored gate data instead of assuming a route. */
export interface BolRouteContext {
  id?: string;
  /** Route target language name, e.g. RoutePack.language. */
  language?: string;
  /** Route target language code, e.g. RoutePack.lang ('kn-IN'). */
  lang?: string;
  nativeName?: string;
  trainName?: string;
  /** Route accent colour (RoutePack.accent), hex. Decorative only. */
  accent?: string;
  /** Current bogie/coach the player is standing in, e.g. 'A1'. */
  coach?: string;
  /** Player's home language code; defaults to English glosses. */
  homeLang?: string;
}
export interface BolHooks { speak?: (text: string, lang?: string) => void; toast?: (m: string) => void; openTwin?: () => void; openAkshara?: () => void; isLive?: () => boolean; route?: BolRouteContext; }

/** Language the A1 gate words are authored in (every gate carries
 *  kannadaDraft: true — see src/game/gates.ts). Speech/mic for gate words
 *  always uses this, whatever route the player boarded; UI labels name
 *  the route's target ring and say plainly when the two differ. */
export const GATE_AUTHORED_LANG = 'kn-IN';

export interface BolRouteView {
  targetLang: string; targetName: string; homeLang: string;
  coach: string | null; accent: string | null;
  /** True when the authored gates ARE the route's target ring. */
  gatesAreTargetRing: boolean;
  authoredName: string;
}
export function resolveBolRoute(route: BolRouteContext = {}): BolRouteView {
  const targetLang = route.lang ?? GATE_AUTHORED_LANG;
  const authoredName = languageMeta(GATE_AUTHORED_LANG)?.name ?? GATE_AUTHORED_LANG;
  return {
    targetLang,
    targetName: route.language ?? languageMeta(targetLang)?.name ?? targetLang,
    homeLang: route.homeLang ?? 'en-IN',
    coach: route.coach ?? null,
    accent: route.accent && /^#[0-9a-f]{3,8}$/i.test(route.accent) ? route.accent : null,
    gatesAreTargetRing: targetLang === GATE_AUTHORED_LANG,
    authoredName,
  };
}
/** Header line naming which language actually locks the gate doors.
 *  Gates are authored in one language; when the route's target ring is
 *  another, the header names the authored language instead of claiming
 *  the route target locks doors it does not. */
export function bolHeaderSub(view: BolRouteView): string {
  return view.gatesAreTargetRing
    ? `Only ${view.authoredName} (target ring) locks doors.`
    : `These gate doors answer to ${view.authoredName} words; your route's target ring is ${view.targetName}.`;
}
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let world: World = createWorld();
let session: Session | null = null;
let offer: FutureAmitOfferState = createFutureAmitOfferState();
const rideLog: RideLogEntry[] = [];
const seenCoaches = new Set<string>();

const COACH_TITLES: Record<string,string> = { A1:'A1 · First AC — Ajji is awake', B2:'B2 · Family coach', S2:'S2 · Sleeper — card squad', D1:'D1 · Day coach', PC:'PC · Pantry — chai steam' };
/** Coaches to warm after entering `coach`: every other coach, nearest
 *  next in train order first (platform excluded — its card is main.ts's). */
export function nextCoachesToWarm(coach: string): CoachEntryId[] {
  const coaches = COACH_ENTRY_IDS.filter((c): c is Exclude<CoachEntryId, 'PLATFORM'> => c !== 'PLATFORM');
  const i = coaches.indexOf(coach as Exclude<CoachEntryId, 'PLATFORM'>);
  const ordered = i < 0 ? coaches : [...coaches.slice(i + 1), ...coaches.slice(0, i)];
  return ordered.filter((c) => c !== coach);
}
let warmedCoachArt = false;
export function bolCoachEntered(coach: string): void {
  if (coach === 'PLATFORM') return; // never block the timed halt
  preloadCoachEntryArt(coach as CoachEntryId);
  // First entry warms every other coach's art idle (deduped + low
  // priority inside preloadCoachEntryArt) so later cards open warm.
  // No door elements are owned here to bind approach-hover on; the
  // idle sweep is the in-file equivalent.
  if (!warmedCoachArt) {
    warmedCoachArt = true;
    for (const next of nextCoachesToWarm(coach)) preloadCoachEntryArt(next);
  }
  if (seenCoaches.has(coach)) return; seenCoaches.add(coach);
  const host = document.createElement('div'); document.body.appendChild(host);
  const cleanup = renderCoachEntryCard(host, { coachId: coach as CoachEntryId, title: COACH_TITLES[coach] ?? coach, onEnter: () => { cleanup(); host.remove(); } });
}
/** Brass-seal emoji per gate picture; unknown pictures keep their name.
 *  Normally the emoji sits behind the sliced seal medallion as a fallback
 *  if the WebP ever fails to load. For OVERLAY pictures the opaque art
 *  (lotus / blank burst) does not show the need itself, so the emoji
 *  rides ABOVE the art — the picture-need stays visible. */
const SEAL_ICONS: Record<string, string> = {
  lamp: '🪔', 'moving-air': '🪟', window: '🪟', 'raised-figure': '👴',
  uncle: '👴', goat: '🐐', rain: '🌧️', tiffin: '🍱',
};
const sealIcon = (picture: string): string => SEAL_ICONS[picture] ?? '✦';
/** Sliced seal medallions (public/images/ui/), keyed by gate picture. */
const SEAL_ART: Record<string, string> = {
  lamp: 'seal-lotus.webp', 'moving-air': 'seal-window-music.webp',
  window: 'seal-window-music.webp', 'raised-figure': 'seal-burst-blank.webp',
  uncle: 'seal-burst-blank.webp', goat: 'seal-burst-blank.webp',
  rain: 'seal-lotus.webp', tiffin: 'seal-tiffin.webp',
};
const SEAL_OVERLAY_PICTURES = new Set(['lamp', 'raised-figure', 'uncle', 'goat']);
export const sealHtml = (picture: string): string => {
  const overlay = SEAL_OVERLAY_PICTURES.has(picture);
  return `<span class="sve-seal bol-seal${overlay ? ' bol-seal--overlay' : ''}" aria-hidden="true"><span class="bol-seal-emoji">${sealIcon(picture)}</span><img class="bol-seal-art" src="/images/ui/${SEAL_ART[picture] ?? 'seal-lotus.webp'}" alt="" loading="lazy" decoding="async"></span>`;
};

export function bolVanuReact(e: VanuEvent, hint?: string): void { reactVanu(e, hint); }

async function conductorBeat(kind: 'gate_open' | 'manual', hooks: BolHooks, el: HTMLElement): Promise<void> {
  const trigger = kind === 'gate_open' ? { kind: 'gate_open' as const } : { kind: 'manual' as const };
  const r = await requestConductorBeat(world, trigger, { byokKey: getStoredApiKey() ?? undefined });
  world = r.world;
  const lines = r.applied.filter((c) => c.tool === 'say').map((c) => (c as { line: string }).line);
  const text = `Conductor: ${r.label}${r.capped ? ' (live limit — add your key)' : ''}${lines.length ? ' — ' + lines.join(' ') : ''}`;
  const slot = el.querySelector('.bol-conductor-text');
  if (slot) slot.textContent = text; else el.textContent = text;
  lines.forEach((l) => hooks.speak?.(l, GATE_AUTHORED_LANG));
}

export function mountBol(host: HTMLElement, hooks: BolHooks = {}): void {
  if (!session) { const { belt } = loadBelt(); session = createSession(belt, `sitting-${Date.now()}`); }
  // ONE Vanu: canvas sprite above Amit (vanuCanvas). No DOM duplicate.
  reactVanu('greet', 'I am Vanu. Tap me — words are power here.');
  // Word Powers button is static HUD markup in main.ts (always reachable,
  // even before this lazy chunk lands) — never inject it from here.
}

export function openBolPanel(hooks: BolHooks = {}): void {
  document.getElementById('bol-panel')?.remove();
  const view = resolveBolRoute(hooks.route);
  const panel = document.createElement('div'); panel.id = 'bol-panel';
  panel.className = 'sve-panel bol-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Word powers and gates');
  panel.dataset.targetLang = view.targetLang;
  if (view.coach) panel.dataset.coach = view.coach;
  if (view.accent) panel.style.setProperty('--wp-accent-raw', view.accent); // CSS darkens it for text contrast
  // Honest ring label: gates are authored in one language; when the
  // route's target ring is another, say so instead of relabelling them.
  const headSub = bolHeaderSub(view);
  const intro = view.gatesAreTargetRing
    ? `${view.authoredName} lines are draft pending native check. Words you master light up Nani's message below.`
    : `Your route's target ring is ${view.targetName}; the gate words below are authored in ${view.authoredName} (A1 coach, draft pending native check) and light up Nani's message.`;
  panel.innerHTML = `
  <header class="bol-head">
    <img class="bol-filigree bol-filigree--l" src="/images/ui/corner-filigree-left.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <img class="bol-filigree bol-filigree--r" src="/images/ui/corner-filigree-right.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <span class="bol-avatar"><img src="${vanuSpriteUrl('idle')}" alt="Vanu" decoding="async"></span>
    <div class="bol-head-text">
      <h2>Word Powers — Vanu &amp; the Conductor</h2>
      <p class="bol-head-sub">🚂 Speak, type, or tap a card. ${esc(headSub)}${view.coach ? ` <span class="bol-coach-chip">Coach ${esc(view.coach)}</span>` : ''}</p>
    </div>
    <button class="bol-x" aria-label="Close">✕</button>
  </header>
  <div class="bol-body">
    <p class="bol-intro">${esc(intro)}</p>
    <section class="bol-nani-card" aria-label="Nani's message — words light up as you master them">
      <div id="bol-belt"></div>
    </section>
    <p id="bol-conductor" class="bol-conductor" aria-live="polite"><span class="bol-conductor-hat" aria-hidden="true">🎩</span><span class="bol-conductor-text">Conductor: Sarvam-105B proposes, the engine decides. Scripted fallback is labelled.</span><span class="bol-conductor-spark" aria-hidden="true">✦</span></p>
    <div id="bol-rings"></div>
    <h3 class="sve-rule bol-section-label"><span>Gates — say the word, open the way</span><span class="bol-track" aria-hidden="true"><img src="/images/ui/track-segment.webp" alt="" loading="lazy" decoding="async"></span></h3>
    <div id="bol-gates"></div>
    <div class="bol-gate" id="bol-goat-card">
      <div class="bol-stub">${sealHtml('goat')}<span class="bol-stub-word">hogu</span></div>
      <div class="bol-gate-main">
        <span class="sve-stamp bol-stamp" aria-hidden="true">✓ Shooed</span>
        <h3>The goat (Conductor event)</h3>
        <p class="bol-gate-need">A goat boards, eyeing Ajji's tiffin. Blunt is fine for a goat.</p>
        <div class="bol-say-row">
          <input id="bol-goat-in" placeholder="Say it: ಹೋಗು / hogu" aria-label="Shoo the goat">
          <button class="sve-btn bol-shoo" id="bol-goat">Shoo</button>
        </div>
        <div id="bol-goat-fb" class="bol-fb" aria-live="polite"></div>
      </div>
    </div>
    <div id="bol-future"></div>
    <div class="bol-actions">
      <button class="sve-btn sve-btn--navy bol-act" id="bol-nani">📞 Nani's call (finale)</button>
      <button class="sve-btn sve-btn--navy bol-act" id="bol-beat">🎩 Ask the Conductor</button>
      <button class="sve-btn sve-btn--navy bol-act" id="bol-akshara"><img class="bol-act-lotus" src="/images/ui/seal-lotus.webp" alt="" aria-hidden="true" loading="lazy" decoding="async"> Vanu · Akshara-Mitra (क → A)</button>
    </div>
  </div>`;
  document.body.appendChild(panel);
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') closePanel(); };
  // Voice Ladder / Future Amit offer queues until Word Powers closes —
  // never stack a second dialog over the gates panel.
  let pendingOffer = false;
  const closePanel = (): void => {
    document.removeEventListener('keydown', onKey); panel.remove();
    if (pendingOffer) {
      pendingOffer = false;
      const host = document.createElement('div');
      host.className = 'bol-future-host';
      document.body.appendChild(host);
      const done = (): void => host.remove();
      mountFutureAmitOffer(host, {
        hasVoice: false,
        onRecord: () => { done(); hooks.openTwin?.(); },
        onUploadFallback: () => { done(); hooks.openTwin?.(); },
        onNotNow: () => { offer = { ...offer, declinedThisRide: true }; done(); },
      });
    }
  };
  document.addEventListener('keydown', onKey);
  panel.querySelector('.bol-x')!.addEventListener('click', closePanel);
  // ONE Nani waveform: mountWordBelt renders it above the belt and its
  // refresh() repaints both — never render a second copy here.
  const beltHost = panel.querySelector('#bol-belt') as HTMLElement;
  const beltHandle = mountWordBelt(beltHost, session!.belt, { onHear: (w) => hooks.speak?.(w.native, GATE_AUTHORED_LANG) });
  // Passing-ring ambience (never required). Ring-aware: a line only
  // shows as a passing tag when its language is neither this route's
  // target ring nor the player's home ring. Each bubble gets its own
  // host — mountRingBubble replaces its host's contents.
  const rings = panel.querySelector('#bol-rings') as HTMLElement;
  const passing = [
    { text: 'ਓਏ, ਚਾਹ ਪੀ ਲੈ!', lang: 'pa-IN', speakerName: 'Punjabi uncle', authoredGloss: 'Oi, have some tea!' },
    { text: 'தார்ரா! சீட்டு போடு!', lang: 'ta-IN', speakerName: 'Card player', authoredGloss: 'Trump! Play your card!' },
  ].filter((u) => u.lang !== view.targetLang && u.lang !== view.homeLang);
  for (const u of passing) {
    const slot = document.createElement('div'); slot.className = 'bol-ring-slot';
    rings.appendChild(slot);
    mountRingBubble(slot, u, { targetLang: view.targetLang, homeLang: view.homeLang });
  }

  const gatesHost = panel.querySelector('#bol-gates') as HTMLElement;
  for (const gate of A1_GATES) {
    const card = document.createElement('div'); card.className = 'bol-gate';
    card.innerHTML = `
      <div class="bol-stub">${sealHtml(gate.need.picture.icon)}<span class="bol-stub-word">${esc(gate.target.roman)}</span></div>
      <div class="bol-gate-main">
        <span class="sve-stamp bol-stamp" aria-hidden="true">✓ Open</span>
        <h3>${esc(gate.title)}</h3>
        <p class="bol-gate-need"><strong>Needs:</strong> ${esc(gate.need.meaning)} · ${esc(gate.whereHeard.who)}: “${esc(gate.whereHeard.lineNative)}” (${esc(gate.whereHeard.lineRoman)}) — ${esc(gate.whereHeard.lineGloss)}</p>
        ${gate.id.includes('deepa') ? '<div class="bol-dark" id="bol-lamp">🌙 dark coach</div>' : ''}
        <div class="bol-say-row">
          <input placeholder="Type it — ${esc(gate.target.roman)} …" aria-label="${esc(gate.title)}">
          <button class="sve-btn sve-btn--gold bol-say" data-act="say">Say</button>
          <button class="sve-btn bol-alt" data-act="card">Use word card</button>
          <button class="sve-btn bol-mic" data-act="mic">🎙 Mic</button>
        </div>
        <div class="bol-fb" aria-live="polite"></div>
      </div>`;
    gatesHost.appendChild(card);
    const input = card.querySelector('input') as HTMLInputElement;
    const fb = card.querySelector('.bol-fb') as HTMLElement;
    const setFb = (state: 'pass' | 'half' | 'miss' | '', text: string) => {
      fb.className = `bol-fb${state ? ` is-${state}` : ''}`;
      fb.textContent = text;
      card.classList.toggle('is-open', state === 'pass');
      card.classList.toggle('is-miss', state === 'miss');
    };
    const submit = (text: string, mode: 'spoken' | 'typed' | 'card') => {
      const { verdict } = submitAttempt(session!, gate.id, text, mode, { storage: localStorage });
      const fbState = verdict.outcome === 'pass' ? 'pass'
        : verdict.outcome === 'miss' || verdict.outcome === 'wrong-meaning' ? 'miss'
        : verdict.outcome === 'empty' ? '' : 'half';
      const mark = fbState === 'pass' ? '✓ ' : fbState === 'half' ? '◐ ' : fbState === 'miss' ? '✗ ' : '';
      setFb(fbState,
        `${mark}${verdict.feedback} (${mode}${verdict.spoken ? ', spoken' : ', not spoken'})`);
      if (verdict.outcome === 'pass') {
        reactVanu('gate-open'); rideLog.push({ kind: 'word', label: gate.target.native, phonetic: gate.target.roman });
        const lamp = card.querySelector('#bol-lamp'); if (lamp) { lamp.classList.add('is-lit'); lamp.textContent = '💡 ದೀಪ! Light!'; }
        const n = noteGateOpened(offer); offer = n.state;
        if (n.offerNow) {
          pendingOffer = true;
          hooks.toast?.('🎙 A voice offer is waiting — it opens when you close Word Powers.');
        }
        void conductorBeat('gate_open', hooks, panel.querySelector('#bol-conductor') as HTMLElement);
      } else if (verdict.outcome === 'half') reactVanu('miss', verdict.showPoliteForm ? `Try the polite form: ${verdict.showPoliteForm}` : undefined);
      else if (verdict.countsAsMiss) reactVanu('miss');
      beltHandle.refresh(session!.belt);
    };
    card.querySelector('[data-act="say"]')!.addEventListener('click', () => submit(input.value, 'typed'));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(input.value, 'typed'); });
    card.querySelector('[data-act="card"]')!.addEventListener('click', () => submit(gate.target.native, 'card'));
    card.querySelector('[data-act="mic"]')!.addEventListener('click', () => {
      const SR = (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onerror: () => void; start: () => void } }).webkitSpeechRecognition;
      if (!SR) { setFb('half', 'Mic speech recognition unavailable here — type or tap the card (honest parity).'); return; }
      reactVanu('mic-open');
      const rec = new SR(); rec.lang = GATE_AUTHORED_LANG;
      rec.onresult = (e) => { reactVanu('mic-close'); submit(e.results[0][0].transcript, 'spoken'); };
      rec.onerror = () => { setFb('half', 'The train was loud — say again, or type it. Not counted as a miss.'); };
      rec.start();
    });
  }
  panel.querySelector('#bol-goat')!.addEventListener('click', () => {
    world = applyBeat(world, [{ tool: 'start_event', id: 'goat_boards' }]).world;
    const input = (panel.querySelector('#bol-goat-in') as HTMLInputElement).value;
    const r = resolveGoat(world, input); world = r.world;
    const fb = panel.querySelector('#bol-goat-fb') as HTMLElement;
    const card = panel.querySelector('#bol-goat-card') as HTMLElement;
    fb.className = `bol-fb ${r.resolved ? 'is-pass' : 'is-miss'}`;
    fb.textContent = r.resolved ? `✓ 🐐 ${r.note}` : '✗ Goat unimpressed. Try ಹೋಗು (hogu).';
    card.classList.toggle('is-open', r.resolved);
    card.classList.toggle('is-miss', !r.resolved);
    if (r.resolved) { reactVanu('correct'); rideLog.push({ kind: 'moment', label: 'the goat', phonetic: 'hogu' }); }
  });
  panel.querySelector('#bol-beat')!.addEventListener('click', () => void conductorBeat('manual', hooks, panel.querySelector('#bol-conductor') as HTMLElement));
  panel.querySelector('#bol-akshara')!.addEventListener('click', () => { closePanel(); hooks.openAkshara?.(); });
  panel.querySelector('#bol-nani')!.addEventListener('click', () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    mountNaniCall(host, { rideLog, mode: 'scripted', // questions authored from ride log; live voice only — never overclaim
      onSpeakQuestion: (q) => hooks.speak?.(q.native, GATE_AUTHORED_LANG), onClose: () => host.remove() });
  });
}
