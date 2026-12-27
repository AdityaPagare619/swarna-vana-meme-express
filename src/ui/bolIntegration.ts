// BOL integration: Vanu + word-power gates + Conductor + rings + Future Amit + Nani call.
// Geometry stays in the coach renderer; paintings only in story surfaces.
import { mountVanu, type VanuController } from './vanu';
import { A1_GATES } from '../game/gates';
import { createSession, loadBelt, submitAttempt, type Session } from '../game/wordPowers';
import { mountWordBelt, naniWaveformHtml } from './wordBelt';
import { createWorld, requestConductorBeat, resolveGoat, applyBeat, type World } from '../game/conductor';
import { getStoredApiKey } from './byok';
import { mountRingBubble } from './ringBubbles';
import { mountNaniCall, type RideLogEntry } from './naniCall';
import { createFutureAmitOfferState, noteGateOpened, mountFutureAmitOffer, type FutureAmitOfferState } from './voiceLab';
import { renderCoachEntryCard, type CoachEntryId } from './coachEntryCard';

export interface BolHooks { speak?: (text: string, lang?: string) => void; toast?: (m: string) => void; openTwin?: () => void; openAkshara?: () => void; isLive?: () => boolean; }
let vanu: VanuController | null = null;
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
export function bolVanuReact(e: Parameters<VanuController['react']>[0], hint?: string): void { vanu?.react(e, hint ? { hint } : undefined); }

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
  vanu?.destroy();
  vanu = mountVanu(document.body, { size: 108, idleSleepMs: 60000, anchor: () => document.getElementById('objective-pill'), onTap: () => openBolPanel(hooks) });
  vanu.react('greet', { hint: 'I am Vanu. Tap me — words are power here.' });
  // Word Powers button is static HUD markup in main.ts (always reachable,
  // even before this lazy chunk lands) — never inject it from here.
}

export function openBolPanel(hooks: BolHooks = {}): void {
  document.getElementById('bol-panel')?.remove();
  const panel = document.createElement('div'); panel.id = 'bol-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Word powers and gates');
  panel.innerHTML = `<style>
    #bol-panel{position:fixed;inset:4% 6%;z-index:90;overflow:auto;background:linear-gradient(160deg,#fff8ea,#f3e7cf);color:#263238;border:3px solid #8a6d3b;border-radius:18px;padding:18px;box-shadow:0 24px 60px #0008;font-family:inherit}
    #bol-panel h2{margin:0 40px 4px 0} .bol-x{position:absolute;top:10px;right:12px;font-size:20px}
    .bol-gate{background:#fffdf6;border:2px solid #c9b083;border-radius:14px;padding:12px;margin:10px 0}
    .bol-gate input{width:min(420px,90%);padding:9px;border-radius:9px;border:1.5px solid #999}
    .bol-gate button,#bol-panel .bol-act{margin:4px;padding:8px 12px;border-radius:999px;border:1.5px solid #8a6d3b;background:#ffe9b8;cursor:pointer}
    .bol-wave-bar{display:inline-block;width:7px;margin-right:2px;background:#bbb;border-radius:3px;vertical-align:bottom}
    .bol-wave-bar.is-lit{background:#e8a317} .bol-belt-card{display:inline-block;margin:3px;padding:7px 10px;border:1.5px solid #8a6d3b;border-radius:10px;background:#fff}
    .bol-belt-card.is-power,.bol-belt-card.is-stretched{background:#ffe9b8} .bol-dark{height:54px;border-radius:10px;background:#101a2e;color:#cfe0ff;display:flex;align-items:center;justify-content:center;transition:all .8s}
    .bol-dark.is-lit{background:#ffe9a8;color:#5b4300} .bol-fb{min-height:22px;font-weight:600}
  </style>
  <button class="bol-x" aria-label="Close">✕</button>
  <h2>🚂 Word Powers — Vanu &amp; the Conductor</h2>
  <p>Speak, type, or tap a card. Only Kannada (target ring) locks doors. Kannada lines are draft pending native check.</p>
  <div id="bol-wave"></div><div id="bol-belt"></div>
  <p id="bol-conductor" aria-live="polite">Conductor: Sarvam-105B proposes, the engine decides. Scripted fallback is labelled.</p>
  <div id="bol-rings"></div><div id="bol-gates"></div>
  <div class="bol-gate"><h3>🐐 The goat (Conductor event)</h3><p>A goat boards, eyeing Ajji's tiffin. Blunt is fine for a goat.</p>
  <input id="bol-goat-in" placeholder="Say it: ಹೋಗು / hogu" aria-label="Shoo the goat"> <button id="bol-goat">Shoo</button> <span id="bol-goat-fb" class="bol-fb"></span></div>
  <div id="bol-future"></div>
  <button class="bol-act" id="bol-nani">📞 Nani's call (finale)</button>
  <button class="bol-act" id="bol-beat">🎩 Ask the Conductor</button><button class="bol-act" id="bol-akshara">✨ Vanu · Akshara-Mitra (क→A)</button>`;
  document.body.appendChild(panel);
  panel.querySelector('.bol-x')!.addEventListener('click', () => panel.remove());
  const wave = panel.querySelector('#bol-wave') as HTMLElement;
  const beltHost = panel.querySelector('#bol-belt') as HTMLElement;
  const refresh = () => { wave.innerHTML = naniWaveformHtml(session!.belt); };
  const beltHandle = mountWordBelt(beltHost, session!.belt, { onHear: (w) => hooks.speak?.(w.native, 'kn-IN') });
  refresh();
  // Passing-ring ambience (never required)
  const rings = panel.querySelector('#bol-rings') as HTMLElement;
  mountRingBubble(rings, { text: 'தார்ரா! சீட்டு போடு!', lang: 'ta', speakerName: 'Card player', authoredGloss: 'Trump! Play your card!' }, { targetLang: 'kn', homeLang: 'en' });
  mountRingBubble(rings, { text: 'ਓਏ, ਚਾਹ ਪੀ ਲੈ!', lang: 'pa', speakerName: 'Punjabi uncle', authoredGloss: 'Oi, have some tea!' }, { targetLang: 'kn', homeLang: 'en' });

  const gatesHost = panel.querySelector('#bol-gates') as HTMLElement;
  for (const gate of A1_GATES) {
    const card = document.createElement('div'); card.className = 'bol-gate';
    card.innerHTML = `<h3>${gate.need.picture.icon} ${gate.title}</h3>
      <p><strong>Needs:</strong> ${gate.need.meaning} · <em>${gate.whereHeard.who}: “${gate.whereHeard.lineNative}” (${gate.whereHeard.lineRoman}) — ${gate.whereHeard.lineGloss}</em></p>
      ${gate.id.includes('deepa') ? '<div class="bol-dark" id="bol-lamp">🌑 dark coach</div>' : ''}
      <input placeholder="Type it — ${gate.target.roman} …" aria-label="${gate.title}">
      <button data-act="say">Say / submit</button><button data-act="card">Use word card</button><button data-act="mic">🎙 Mic</button>
      <div class="bol-fb" aria-live="polite"></div>`;
    gatesHost.appendChild(card);
    const input = card.querySelector('input') as HTMLInputElement;
    const fb = card.querySelector('.bol-fb') as HTMLElement;
    const submit = (text: string, mode: 'spoken' | 'typed' | 'card') => {
      const { verdict } = submitAttempt(session!, gate.id, text, mode, { storage: localStorage });
      fb.textContent = `${verdict.feedback} (${mode}${verdict.spoken ? ', spoken' : ', not spoken'})`;
      if (verdict.outcome === 'pass') {
        vanu?.react('gate-open'); rideLog.push({ kind: 'word', label: gate.target.native, phonetic: gate.target.roman });
        const lamp = card.querySelector('#bol-lamp'); if (lamp) { lamp.classList.add('is-lit'); lamp.textContent = '💡 ದೀಪ! Light!'; }
        const n = noteGateOpened(offer); offer = n.state;
        if (n.offerNow) mountFutureAmitOffer(panel.querySelector('#bol-future') as HTMLElement, {
          hasVoice: false, onRecord: () => hooks.openTwin?.(), onUploadFallback: () => hooks.openTwin?.(),
          onNotNow: () => { offer = { ...offer, declinedThisRide: true }; },
        });
        void conductorBeat('gate_open', hooks, panel.querySelector('#bol-conductor') as HTMLElement);
      } else if (verdict.outcome === 'half') vanu?.react('miss', { hint: verdict.showPoliteForm ? `Try the polite form: ${verdict.showPoliteForm}` : undefined });
      else if (verdict.countsAsMiss) vanu?.react('miss');
      refresh(); beltHandle.refresh(session!.belt);
    };
    card.querySelector('[data-act="say"]')!.addEventListener('click', () => submit(input.value, 'typed'));
    card.querySelector('[data-act="card"]')!.addEventListener('click', () => submit(gate.target.native, 'card'));
    card.querySelector('[data-act="mic"]')!.addEventListener('click', () => {
      const SR = (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onerror: () => void; start: () => void } }).webkitSpeechRecognition;
      if (!SR) { fb.textContent = 'Mic speech recognition unavailable here — type or tap the card (honest parity).'; return; }
      vanu?.react('mic-open');
      const rec = new SR(); rec.lang = 'kn-IN';
      rec.onresult = (e) => { vanu?.react('mic-close'); submit(e.results[0][0].transcript, 'spoken'); };
      rec.onerror = () => { fb.textContent = 'The train was loud — say again, or type it. Not counted as a miss.'; };
      rec.start();
    });
  }
  panel.querySelector('#bol-goat')!.addEventListener('click', () => {
    world = applyBeat(world, [{ tool: 'start_event', id: 'goat_boards' }]).world;
    const input = (panel.querySelector('#bol-goat-in') as HTMLInputElement).value;
    const r = resolveGoat(world, input); world = r.world;
    (panel.querySelector('#bol-goat-fb') as HTMLElement).textContent = r.resolved ? `🐐 ${r.note}` : 'Goat unimpressed. Try ಹೋಗು (hogu).';
    if (r.resolved) { vanu?.react('correct'); rideLog.push({ kind: 'moment', label: 'the goat', phonetic: 'hogu' }); }
  });
  panel.querySelector('#bol-beat')!.addEventListener('click', () => void conductorBeat('manual', hooks, panel.querySelector('#bol-conductor') as HTMLElement));
  panel.querySelector('#bol-akshara')!.addEventListener('click', () => { panel.remove(); hooks.openAkshara?.(); });
  panel.querySelector('#bol-nani')!.addEventListener('click', () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    mountNaniCall(host, { rideLog, mode: 'scripted', // questions authored from ride log; live voice only — never overclaim
      onSpeakQuestion: (q) => hooks.speak?.(q.native, 'kn-IN'), onClose: () => host.remove() });
  });
}
