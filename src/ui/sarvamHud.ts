// Swarna Vana Express — Live Sarvam Flight Recorder (Judge Proof HUD)
// + persistent bottom live-status bar + 60-Second Guided Tour Signpost.
// Flight recorder: zero network, zero timers, event-driven. Status bar:
// one health check on mount / key change / recorded call — it must tell
// the truth (live / scripted-mock / offline), never claim live by default
// (27 Dec 2026: test deploy ran mock while the pill said "Sarvam Live").

import { BYOK_CHANGED_EVENT, getStoredApiKey, renderByokModal, sarvamAuthHeaders } from './byok';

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

/** Honest recorder pill text: no calls yet ≠ live; mock calls say MOCK. */
export function flightBadgeLabel(
  last: Pick<FlightEvent, 'source' | 'latencyMs'> | undefined,
  totalCalls: number,
  totalCredits: number,
): string {
  if (!last) return '📡 Sarvam · no calls yet';
  const src = last.source === 'live' ? 'LIVE' : last.source === 'cache' ? 'CACHED'
    : last.source === 'error' ? 'ERROR' : 'MOCK';
  return `📡 ${src} · ${totalCalls} calls · ${last.latencyMs}ms · ₹${totalCredits.toFixed(3)}`;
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
    const badgeLabel = flightBadgeLabel(last, sum.totalCalls, sum.totalCredits);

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

/* ---------------- Persistent bottom live-status bar ----------------
 * Visible from the homepage and in-game (like the original bottom flight
 * pill at 163335b, which later became lazy-mounted behind a rail button).
 * States are derived from the server health check (with the BYOK header)
 * and the last recorded call — never assumed:
 *   live        server confirms live (BYOK or server key)
 *   live-error  server live but the last call failed
 *   key-mock    key saved here, server still mock (operator mode) — say so
 *   scripted    no key, mock/seed journey; key prompt offered, not forced
 *   offline     health check unreachable
 *   checking    first check in flight
 */
export type LiveStatusKind = 'checking' | 'live' | 'live-host' | 'live-byok' | 'capped' | 'live-error' | 'key-mock' | 'scripted' | 'offline';

export interface LiveStatus {
  kind: LiveStatusKind;
  label: string;
  /** Offer the (non-forceful) key prompt button. */
  offerKey: boolean;
}

/** Pill check budget: never linger on "Checking…" past this. */
export const STATUS_CHECK_TIMEOUT_MS = 2_500;
/** A settled status is reused this long instead of re-checking. */
export const STATUS_CACHE_MS = 60_000;
export function isStatusCacheFresh(cachedAt: number, now: number): boolean {
  return now - cachedAt >= 0 && now - cachedAt < STATUS_CACHE_MS;
}

export function deriveLiveStatus(input: {
  health: { live: boolean; liveVia?: string | null; capped?: boolean } | null | undefined;
  hasKey: boolean;
  lastSource?: FlightEvent['source'];
  /** Check hit STATUS_CHECK_TIMEOUT_MS — say so, don't claim offline. */
  timedOut?: boolean;
}): LiveStatus {
  if (input.health === undefined) return { kind: 'checking', label: 'Checking Sarvam…', offerKey: false };
  if (input.health === null) {
    return input.timedOut
      ? { kind: 'offline', label: 'Sarvam check timed out — scripted journey only', offerKey: !input.hasKey }
      : { kind: 'offline', label: 'Offline — scripted journey only', offerKey: !input.hasKey };
  }
  if (input.health.capped && !input.hasKey) {
    return { kind: 'capped', label: 'Live limit reached — add your key for unlimited', offerKey: true };
  }
  if (input.health.live) {
    if (input.lastSource === 'error') {
      return { kind: 'live-error', label: 'Live key · last call failed — retry', offerKey: false };
    }
    return input.health.liveVia === 'byok' || input.hasKey
      ? { kind: 'live-byok', label: '● Live (your key)', offerKey: false }
      : { kind: 'live-host', label: '● Live (host)', offerKey: false };
  }
  if (input.hasKey) {
    return { kind: 'key-mock', label: 'Key saved · server still mock', offerKey: false };
  }
  return { kind: 'scripted', label: 'Scripted (mock) · add key for live voices', offerKey: true };
}

const STATUS_DOT: Record<LiveStatusKind, string> = {
  checking: '#c2b290', live: '#38e08a', 'live-host': '#38e08a', 'live-byok': '#38e08a',
  capped: '#f5a623', 'live-error': '#f5a623',
  'key-mock': '#f5a623', scripted: '#c2b290', offline: '#f87171',
};

let statusBarMounted = false;

/** Idempotent. Auto-mounted on module load in the browser (see bottom). */
export function mountLiveStatusBar(host?: HTMLElement): void {
  if (statusBarMounted || typeof document === 'undefined') return;
  const parent = host ?? document.body;
  if (!parent) return;
  statusBarMounted = true;

  const bar = document.createElement('div');
  bar.id = 'sve-live-status';
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  bar.style.cssText = [
    'position:fixed', 'left:12px', 'bottom:calc(12px + env(safe-area-inset-bottom, 0px))',
    'z-index:90', 'display:flex', 'align-items:center', 'gap:8px',
    'padding:6px 8px 6px 12px', 'border-radius:999px',
    'background:rgba(16,28,48,0.92)', 'color:#fce8a8',
    'border:1.5px solid rgba(242,184,75,0.85)',
    'font:700 0.72rem/1.2 system-ui,sans-serif',
    'box-shadow:0 6px 20px rgba(0,0,0,0.4)', 'max-width:min(94vw,520px)',
  ].join(';');
  parent.appendChild(bar);

  let health: { live: boolean; liveVia?: string | null; capped?: boolean } | null | undefined;
  let timedOut = false;
  let refreshSeq = 0;
  // 60s cache, keyed by key-presence only (never the key itself).
  let cache: { at: number; hasKey: boolean; health: typeof health; timedOut: boolean } | null = null;

  const render = () => {
    const st = deriveLiveStatus({
      health,
      hasKey: !!getStoredApiKey(),
      lastSource: events[0]?.source,
      timedOut,
    });
    bar.innerHTML = `
      <span aria-hidden="true" style="width:8px;height:8px;flex:0 0 8px;border-radius:50%;background:${STATUS_DOT[st.kind]};${st.kind === 'live' ? 'box-shadow:0 0 0 3px rgba(56,224,138,0.25);' : ''}"></span>
      <span>${esc(st.label)}</span>
      ${st.offerKey
        ? '<button type="button" data-sve-status-key style="appearance:none;border:1.5px solid #f2b84b;background:#c93e16;color:#fff;font-weight:800;font-size:0.72rem;padding:4px 10px;border-radius:999px;cursor:pointer;">🔑 Add Sarvam key</button>'
        : '<button type="button" data-sve-status-key aria-label="Manage Sarvam API key" title="Manage Sarvam API key" style="appearance:none;border:1px solid rgba(242,184,75,0.6);background:transparent;color:#fce8a8;font-size:0.72rem;padding:3px 8px;border-radius:999px;cursor:pointer;">🔑</button>'}
    `;
    bar.querySelector('[data-sve-status-key]')?.addEventListener('click', openKeyPrompt);
  };

  const openKeyPrompt = () => {
    let hostEl = document.getElementById('sve-status-byok-host');
    if (!hostEl) {
      hostEl = document.createElement('div');
      hostEl.id = 'sve-status-byok-host';
      document.body.appendChild(hostEl);
    }
    // Reachable, never forceful: always dismissible, scripted play continues.
    renderByokModal(hostEl, {
      required: false,
      serverKeyAvailable: false,
      onValidated: () => { void refresh(true); },
      onRemoved: () => { void refresh(true); },
      onClose: () => { void refresh(true); },
    });
  };

  const refresh = async (force = false) => {
    const hasKey = !!getStoredApiKey();
    if (!force && cache && cache.hasKey === hasKey && isStatusCacheFresh(cache.at, Date.now())) {
      health = cache.health; timedOut = cache.timedOut; render(); return;
    }
    // Seq-guard, mirroring main.ts refreshServerHealth: a key save fires
    // BYOK_CHANGED twice (clear, then set) plus onValidated/onClose
    // refreshes. Only the latest refresh may write health/render.
    const seq = ++refreshSeq;
    // Hard 2.5s budget: a slow cold start must not leave "Checking
    // Sarvam…" up for 5s+ — abort and show the honest fallback.
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), STATUS_CHECK_TIMEOUT_MS) : undefined;
    try {
      const r = await fetch('/api/turn', {
        headers: { ...sarvamAuthHeaders() },
        ...(ctl ? { signal: ctl.signal } : {}),
      });
      const j = (await r.json().catch(() => null)) as
        { live?: unknown; liveVia?: unknown; capped?: unknown } | null;
      if (seq !== refreshSeq) return;
      timedOut = false;
      health = r.ok && j ? {
        live: j.live === true,
        liveVia: typeof j.liveVia === 'string' ? j.liveVia : null,
        capped: j.capped === true,
      } : null;
    } catch (err) {
      if (seq !== refreshSeq) return;
      timedOut = !!ctl?.signal.aborted
        || (err instanceof Error && err.name === 'AbortError');
      health = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (seq !== refreshSeq) return;
    cache = { at: Date.now(), hasKey, health, timedOut };
    render();
  };

  listeners.add(render);
  window.addEventListener(BYOK_CHANGED_EVENT, () => { void refresh(true); });
  render();
  void refresh();
}

// Homepage + in-game visibility without depending on main.ts wiring:
// main.ts imports this module at startup, so the bar appears immediately.
if (typeof document !== 'undefined') {
  if (document.body) mountLiveStatusBar();
  else document.addEventListener('DOMContentLoaded', () => mountLiveStatusBar(), { once: true });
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
