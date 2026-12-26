// Swarna Vana Express — Live Sarvam Flight Recorder (Judge Proof HUD)
// + 60-Second First-Minute Guided Tour Signpost.
// Zero network calls, zero timers. Pure event-driven state + crisp DOM.

export type SarvamProductTag =
  | 'sarvam-105b'
  | 'saaras:v4'
  | 'dictate:v1'
  | 'bulbul:v4-flash'
  | 'sarvam-prism'
  | 'mayura:v1'
  | 'embeddinggemma-2'
  | 'ivc'
  | 'api';

export interface FlightEvent {
  id: number;
  ts: number;
  kind: string;
  models: string[];
  speaker?: string;
  npc?: string;
  source: 'live' | 'cache' | 'mock' | 'error';
  latencyMs: number;
  creditsSpent: number;
  note?: string;
}

const MAX_EVENTS = 30;
let seq = 1;
const events: FlightEvent[] = [];
const listeners = new Set<() => void>();

export function recordSarvamCall(ev: Omit<FlightEvent, 'id' | 'ts'>): FlightEvent {
  const full: FlightEvent = {
    ...ev,
    id: seq++,
    ts: Date.now(),
  };
  events.unshift(full);
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
  listeners.forEach((fn) => fn());
  return full;
}

export function getFlightEvents(): readonly FlightEvent[] {
  return events;
}

export function getFlightSummary(): {
  totalCalls: number;
  liveCalls: number;
  cacheHits: number;
  totalCredits: number;
  uniqueModels: string[];
} {
  let liveCalls = 0;
  let cacheHits = 0;
  let totalCredits = 0;
  const models = new Set<string>();
  for (const e of events) {
    if (e.source === 'live') liveCalls++;
    if (e.source === 'cache') cacheHits++;
    totalCredits += e.creditsSpent || 0;
    for (const m of e.models) if (m) models.add(m);
  }
  return {
    totalCalls: events.length,
    liveCalls,
    cacheHits,
    totalCredits,
    uniqueModels: [...models],
  };
}

function esc(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface FlightRecorderHandle {
  toggle(open?: boolean): void;
  isOpen(): boolean;
  destroy(): void;
}

export function mountFlightRecorder(host: HTMLElement): FlightRecorderHandle {
  let open = false;
  const wrap = document.createElement('aside');
  wrap.className = 'sve-flight';
  wrap.setAttribute('aria-label', 'Live Sarvam Flight Recorder');

  const render = () => {
    const sum = getFlightSummary();
    const last = events[0];
    const badgeLabel = last
      ? `📡 ${sum.totalCalls} calls · ${last.latencyMs}ms · ₹${sum.totalCredits.toFixed(3)}`
      : '📡 Sarvam Live';

    wrap.classList.toggle('is-open', open);
    wrap.innerHTML = `
      <button type="button" class="sve-flight-pill" data-flight-toggle aria-expanded="${open}">
        <i class="sve-flight-dot${last?.source === 'live' ? ' is-live' : ''}"></i>
        <span>${esc(badgeLabel)}</span>
      </button>
      ${open ? `
        <div class="sve-flight-panel" role="region" aria-label="Sarvam API call receipts">
          <div class="sve-flight-head">
            <div>
              <strong>Sarvam Flight Recorder</strong>
              <small>${sum.liveCalls} live · ${sum.cacheHits} cached · ${sum.uniqueModels.length} models active · ₹${sum.totalCredits.toFixed(4)}</small>
            </div>
            <button type="button" class="sve-flight-close" data-flight-toggle aria-label="Close flight recorder">✕</button>
          </div>
          <div class="sve-flight-list">
            ${events.length === 0
              ? `<p class="sve-flight-empty">Walk near a passenger, speak, or open Khidki to watch live Sarvam API calls land here in real time.</p>`
              : events.map((e) => `
                <div class="sve-flight-row is-${e.source}">
                  <div class="sve-flight-row-top">
                    <b>${esc(e.kind)}</b>
                    <span class="sve-flight-src">${esc(e.source.toUpperCase())}</span>
                    <em>${e.latencyMs}ms</em>
                  </div>
                  <div class="sve-flight-models">
                    ${e.models.map((m) => `<code>${esc(m)}</code>`).join('')}
                    ${e.speaker ? `<code class="is-spk">🔊 ${esc(e.speaker)}</code>` : ''}
                  </div>
                  ${e.npc || e.note ? `<small>${esc([e.npc, e.note].filter(Boolean).join(' · '))}</small>` : ''}
                </div>
              `).join('')}
          </div>
        </div>
      ` : ''}
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-flight-toggle]').forEach((b) => {
      b.onclick = () => {
        open = !open;
        render();
      };
    });
  };

  listeners.add(render);
  host.appendChild(wrap);
  render();

  return {
    toggle(next) {
      open = typeof next === 'boolean' ? next : !open;
      render();
    },
    isOpen: () => open,
    destroy() {
      listeners.delete(render);
      wrap.remove();
    },
  };
}

/* ---------------- 60-Second First-Minute Guided Tour ---------------- */

const TOUR_KEY = 'sve_guided_tour_v1';

export type TourStepId = 'talk' | 'khidki' | 'speak';

interface TourState {
  dismissed: boolean;
  done: Record<TourStepId, boolean>;
}

const TOUR_STEPS: Array<{ id: TourStepId; icon: string; title: string; hint: string }> = [
  { id: 'talk', icon: '💬', title: '1. Talk to a Passenger', hint: 'Walk near Ajji or anyone & press [E]' },
  { id: 'khidki', icon: '🪟', title: '2. Open a Musical Window', hint: 'Click 🪟 Khidki to learn through song' },
  { id: 'speak', icon: '🎙️', title: '3. Speak a Word Aloud', hint: 'Hold [Space] in chat to talk via Saaras' },
];

function loadTour(): TourState {
  try {
    const raw = localStorage.getItem(TOUR_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<TourState>;
      return {
        dismissed: !!p.dismissed,
        done: {
          talk: !!p.done?.talk,
          khidki: !!p.done?.khidki,
          speak: !!p.done?.speak,
        },
      };
    }
  } catch { /* ignore */ }
  return { dismissed: false, done: { talk: false, khidki: false, speak: false } };
}

function saveTour(st: TourState): void {
  try { localStorage.setItem(TOUR_KEY, JSON.stringify(st)); } catch { /* ignore */ }
}

export interface GuidedTourHandle {
  markDone(step: TourStepId): void;
  reset(): void;
  destroy(): void;
}

export function mountGuidedTour(
  host: HTMLElement,
  callbacks: { onTalk: () => void; onKhidki: () => void; onSpeak: () => void },
): GuidedTourHandle {
  let state = loadTour();
  const el = document.createElement('div');
  el.className = 'sve-tour';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'First-minute quick tour');

  const render = () => {
    const allDone = TOUR_STEPS.every((s) => state.done[s.id]);
    if (state.dismissed || allDone) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const active = TOUR_STEPS.find((s) => !state.done[s.id]) ?? TOUR_STEPS[0];
    el.innerHTML = `
      <div class="sve-tour-steps">
        ${TOUR_STEPS.map((s) => `
          <button type="button" class="sve-tour-step${state.done[s.id] ? ' is-done' : ''}${active.id === s.id ? ' is-active' : ''}" data-tour-go="${s.id}">
            <b>${state.done[s.id] ? '✓' : s.icon}</b>
            <span>${esc(s.title)}</span>
          </button>
        `).join('')}
      </div>
      <div class="sve-tour-hint">${esc(active.hint)}</div>
      <button type="button" class="sve-tour-skip" data-tour-skip title="Dismiss quick tour" aria-label="Dismiss quick tour">✕</button>
    `;
    el.querySelector('[data-tour-skip]')?.addEventListener('click', () => {
      state.dismissed = true;
      saveTour(state);
      render();
    });
    el.querySelectorAll<HTMLButtonElement>('[data-tour-go]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.tourGo as TourStepId;
        if (id === 'talk') callbacks.onTalk();
        else if (id === 'khidki') callbacks.onKhidki();
        else callbacks.onSpeak();
      };
    });
  };

  host.appendChild(el);
  render();

  return {
    markDone(step) {
      if (state.done[step]) return;
      state.done[step] = true;
      saveTour(state);
      render();
    },
    reset() {
      state = { dismissed: false, done: { talk: false, khidki: false, speak: false } };
      saveTour(state);
      render();
    },
    destroy() {
      el.remove();
    },
  };
}
