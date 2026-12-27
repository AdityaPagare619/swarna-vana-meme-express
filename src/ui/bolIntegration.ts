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
import { renderCoachEntryCard, type CoachEntryId } from './coachEntryCard';

export interface BolHooks { speak?: (text: string, lang?: string) => void; toast?: (m: string) => void; openTwin?: () => void; openAkshara?: () => void; isLive?: () => boolean; }
let world: World = createWorld();
let session: Session | null = null;
let offer: FutureAmitOfferState = createFutureAmitOfferState();
const rideLog: RideLogEntry[] = [];
const seenCoaches = new Set<string>();

const COACH_TITLES: Record<string,string> = { A1:'A1 · First AC — Ajji is awake', B2:'B2 · Family coach', S2:'S2 · Sleeper — card squad', D1:'D1 · Day coach', PC:'PC · Pantry — chai steam' };
export function bolCoachEntered(coach: string): void {
  if (coach === 'PLATFORM') return; // never block the timed halt
  if (seenCoaches.has(coach)) return; seenCoaches.add(coach);
  const host = document.createElement('div'); document.body.appendChild(host);
  const cleanup = renderCoachEntryCard(host, { coachId: coach as CoachEntryId, title: COACH_TITLES[coach] ?? coach, onEnter: () => { cleanup(); host.remove(); } });
}
/** Brass-seal emoji per gate picture; unknown pictures keep their name. */
const SEAL_ICONS: Record<string, string> = {
  lamp: '🪔', 'moving-air': '🪟', window: '🪟', 'raised-figure': '👴',
  uncle: '👴', goat: '🐐', rain: '🌧️', tiffin: '🍱',
};
const sealIcon = (picture: string): string => SEAL_ICONS[picture] ?? '✦';

export function bolVanuReact(e: VanuEvent, hint?: string): void { reactVanu(e, hint); }

async function conductorBeat(kind: 'gate_open' | 'manual', hooks: BolHooks, el: HTMLElement): Promise<void> {
  const trigger = kind === 'gate_open' ? { kind: 'gate_open' as const } : { kind: 'manual' as const };
  const r = await requestConductorBeat(world, trigger, { byokKey: getStoredApiKey() ?? undefined });
  world = r.world;
  const lines = r.applied.filter((c) => c.tool === 'say').map((c) => (c as { line: string }).line);
  el.textContent = `Conductor: ${r.label}${r.capped ? ' (live limit — add your key)' : ''}${lines.length ? ' — ' + lines.join(' ') : ''}`;
  lines.forEach((l) => hooks.speak?.(l, 'kn-IN'));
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
  const panel = document.createElement('div'); panel.id = 'bol-panel';
  panel.className = 'sve-panel bol-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Word powers and gates');
  panel.innerHTML = `
  <header class="bol-head">
    <span class="bol-avatar"><img src="${vanuSpriteUrl('idle')}" alt="Vanu"></span>
    <div class="bol-head-text">
      <h2>Word Powers — Vanu &amp; the Conductor</h2>
      <p class="bol-head-sub">🚂 Speak, type, or tap a card. Only Kannada (target ring) locks doors.</p>
    </div>
    <button class="bol-x" aria-label="Close">✕</button>
  </header>
  <div class="bol-body">
    <p class="bol-intro">Kannada lines are draft pending native check. Words you master light up Nani's message below.</p>
    <div id="bol-belt"></div>
    <p id="bol-conductor" class="bol-conductor" aria-live="polite">🎩 Conductor: Sarvam-105B proposes, the engine decides. Scripted fallback is labelled.</p>
    <div id="bol-rings"></div>
    <h3 class="sve-rule bol-section-label">Gates — say the word, open the way</h3>
    <div id="bol-gates"></div>
    <div class="bol-gate" id="bol-goat-card">
      <div class="bol-stub"><span class="sve-seal bol-seal" aria-hidden="true">🐐</span><span class="bol-stub-word">hogu</span></div>
      <div class="bol-gate-main">
        <span class="sve-stamp bol-stamp" aria-hidden="true">✓ Shooed</span>
        <h3>The goat (Conductor event)</h3>
        <p class="bol-gate-need">A goat boards, eyeing Ajji's tiffin. Blunt is fine for a goat.</p>
        <div class="bol-say-row">
          <input id="bol-goat-in" placeholder="Say it: ಹೋಗು / hogu" aria-label="Shoo the goat">
          <button class="sve-btn sve-btn--gold bol-say" id="bol-goat">Shoo</button>
        </div>
        <div id="bol-goat-fb" class="bol-fb" aria-live="polite"></div>
      </div>
    </div>
    <div id="bol-future"></div>
    <div class="bol-actions">
      <button class="sve-btn sve-btn--navy bol-act" id="bol-nani">📞 Nani's call (finale)</button>
      <button class="sve-btn sve-btn--navy bol-act" id="bol-beat">🎩 Ask the Conductor</button>
      <button class="sve-btn sve-btn--navy bol-act" id="bol-akshara">✨ Vanu · Akshara-Mitra (क→A)</button>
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
  const beltHandle = mountWordBelt(beltHost, session!.belt, { onHear: (w) => hooks.speak?.(w.native, 'kn-IN') });
  // Passing-ring ambience (never required)
  const rings = panel.querySelector('#bol-rings') as HTMLElement;
  mountRingBubble(rings, { text: 'தார்ரா! சீட்டு போடு!', lang: 'ta', speakerName: 'Card player', authoredGloss: 'Trump! Play your card!' }, { targetLang: 'kn', homeLang: 'en' });
  mountRingBubble(rings, { text: 'ਓਏ, ਚਾਹ ਪੀ ਲੈ!', lang: 'pa', speakerName: 'Punjabi uncle', authoredGloss: 'Oi, have some tea!' }, { targetLang: 'kn', homeLang: 'en' });

  const gatesHost = panel.querySelector('#bol-gates') as HTMLElement;
  for (const gate of A1_GATES) {
    const card = document.createElement('div'); card.className = 'bol-gate';
    card.innerHTML = `
      <div class="bol-stub"><span class="sve-seal bol-seal" aria-hidden="true">${sealIcon(gate.need.picture.icon)}</span><span class="bol-stub-word">${gate.target.roman}</span></div>
      <div class="bol-gate-main">
        <span class="sve-stamp bol-stamp" aria-hidden="true">✓ Open</span>
        <h3>${gate.title}</h3>
        <p class="bol-gate-need"><strong>Needs:</strong> ${gate.need.meaning} · <em>${gate.whereHeard.who}: “${gate.whereHeard.lineNative}” (${gate.whereHeard.lineRoman}) — ${gate.whereHeard.lineGloss}</em></p>
        ${gate.id.includes('deepa') ? '<div class="bol-dark" id="bol-lamp">🌑 dark coach</div>' : ''}
        <div class="bol-say-row">
          <input placeholder="Type it — ${gate.target.roman} …" aria-label="${gate.title}">
          <button class="sve-btn sve-btn--gold bol-say" data-act="say">Say</button>
          <button class="sve-btn bol-alt" data-act="card">Use word card</button>
          <button class="sve-btn bol-alt" data-act="mic">🎙 Mic</button>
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
      const rec = new SR(); rec.lang = 'kn-IN';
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
      onSpeakQuestion: (q) => hooks.speak?.(q.native, 'kn-IN'), onClose: () => host.remove() });
  });
}
