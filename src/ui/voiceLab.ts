// Swarna Vana Express — Voice Style Playground (Bulbul v4 Flash 263-speaker catalog)
// + "Listen to Coach" Stereo Audio Drama Player.

import type { CoachId, RoutePack } from '../../shared/contracts';
import { NPC_SPEAKERS, resolveBulbulTransportLang, type VoiceLangCode } from '../content/voices';

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface VoiceLabOptions {
  route: RoutePack;
  initialNpc?: string;
  initialText?: string;
  onAudition: (input: {
    text: string;
    speakerId: string;
    npcLabel: string;
    pace: number;
    pitch: number;
  }) => Promise<{ speakerUsed?: string; latencyMs: number; source: string } | null>;
  onClose: () => void;
}

export function openVoiceLabModal(host: HTMLElement, opts: VoiceLabOptions): () => void {
  const transportLang = resolveBulbulTransportLang(opts.route.lang as VoiceLangCode);
  const langMap = NPC_SPEAKERS[opts.route.lang as VoiceLangCode] ?? NPC_SPEAKERS[transportLang] ?? NPC_SPEAKERS['hi-IN'];

  // Deduplicate verified speakers in this language so players audition distinct tones
  const bySpeaker = new Map<string, string>();
  for (const [arch, spk] of Object.entries(langMap)) {
    if (!bySpeaker.has(spk)) bySpeaker.set(spk, arch);
  }
  const speakers = [...bySpeaker.entries()].map(([id, arch]) => {
    const style = id.split('_').slice(2).join(' ') || arch;
    return { id, arch, style };
  });

  let selectedSpeaker = speakers[0]?.id ?? 'sunny_hi_reels';
  let text = opts.initialText?.trim() || opts.route.hawkerCry.native;
  let pace = 1.0;
  let pitch = 0.0;
  let status = 'Pick any verified Bulbul v4 Flash speaker and hear this line transform live.';
  let busy = false;

  const wrap = document.createElement('div');
  wrap.className = 'sve-vlab-backdrop';

  const destroy = () => {
    window.removeEventListener('keydown', onKey);
    wrap.remove();
  };

  const render = () => {
    wrap.innerHTML = `
      <section class="sve-vlab-shell" role="dialog" aria-modal="true" aria-label="Bulbul v4 Voice Style Playground">
        <header class="sve-vlab-head">
          <div>
            <span class="sve-vlab-eyebrow">BULBUL V4 FLASH · 263 VERIFIED SPEAKERS</span>
            <h2>🎛 Voice Style Playground — ${esc(opts.route.language)}</h2>
          </div>
          <button type="button" class="sve-nb-close" data-vl-close aria-label="Close voice lab">✕</button>
        </header>
        <div class="sve-vlab-body">
          <label class="sve-vlab-label">
            <span>Line to perform aloud (${esc(opts.route.language)})</span>
            <input type="text" class="sve-vlab-input" data-vl-text value="${esc(text)}" maxlength="180" />
          </label>
          <div class="sve-vlab-grid">
            ${speakers.map((s) => `
              <button type="button" class="sve-vlab-spk${s.id === selectedSpeaker ? ' is-on' : ''}" data-vl-spk="${esc(s.id)}">
                <strong>${esc(s.style)}</strong>
                <code>${esc(s.id)}</code>
                <small>${esc(s.arch)}</small>
              </button>
            `).join('')}
          </div>
          <div class="sve-vlab-sliders">
            <label>Pace: <b>${pace.toFixed(2)}×</b>
              <input type="range" min="0.6" max="1.6" step="0.05" value="${pace}" data-vl-pace />
            </label>
            <label>Pitch: <b>${pitch >= 0 ? '+' : ''}${pitch.toFixed(2)}</b>
              <input type="range" min="-0.4" max="0.4" step="0.05" value="${pitch}" data-vl-pitch />
            </label>
          </div>
          <div class="sve-vlab-foot">
            <span class="sve-vlab-status">${esc(status)}</span>
            <button type="button" class="sve-btn sve-btn--vermilion" data-vl-play ${busy ? 'disabled' : ''}>
              ${busy ? 'Synthesizing…' : '🔊 Perform Live'}
            </button>
          </div>
        </div>
      </section>
    `;

    wrap.querySelector('[data-vl-close]')?.addEventListener('click', () => { destroy(); opts.onClose(); });
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { destroy(); opts.onClose(); } });
    wrap.querySelector<HTMLInputElement>('[data-vl-text]')?.addEventListener('input', (e) => {
      text = (e.target as HTMLInputElement).value;
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-vl-spk]').forEach((b) => {
      b.onclick = () => { selectedSpeaker = b.dataset.vlSpk!; render(); };
    });
    wrap.querySelector<HTMLInputElement>('[data-vl-pace]')?.addEventListener('input', (e) => {
      pace = Number((e.target as HTMLInputElement).value);
      const b = e.target as HTMLInputElement;
      const lbl = b.parentElement?.querySelector('b');
      if (lbl) lbl.textContent = `${pace.toFixed(2)}×`;
    });
    wrap.querySelector<HTMLInputElement>('[data-vl-pitch]')?.addEventListener('input', (e) => {
      pitch = Number((e.target as HTMLInputElement).value);
      const b = e.target as HTMLInputElement;
      const lbl = b.parentElement?.querySelector('b');
      if (lbl) lbl.textContent = `${pitch >= 0 ? '+' : ''}${pitch.toFixed(2)}`;
    });
    wrap.querySelector('[data-vl-play]')?.addEventListener('click', async () => {
      if (busy || !text.trim()) return;
      busy = true;
      status = `Calling bulbul:v4-flash (${selectedSpeaker})…`;
      render();
      const arch = speakers.find((s) => s.id === selectedSpeaker)?.arch ?? 'chai-wallah';
      const res = await opts.onAudition({
        text: text.trim(),
        speakerId: selectedSpeaker,
        npcLabel: arch,
        pace,
        pitch,
      });
      busy = false;
      status = res
        ? `Played ${res.speakerUsed ?? selectedSpeaker} · ${res.source.toUpperCase()} · ${res.latencyMs}ms`
        : 'Could not synthesize — check your Sarvam API key.';
      render();
    });
  };

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { destroy(); opts.onClose(); } };
  window.addEventListener('keydown', onKey);
  host.appendChild(wrap);
  render();
  return destroy;
}

/* ---------------- "Listen to Coach" Stereo Audio Drama ---------------- */

export interface DramaLine {
  npc: string;
  native: string;
  gloss: string;
  pan: number; // -0.65 left .. 0 center .. +0.65 right
}

export function buildCoachDramaScript(route: RoutePack, coach: CoachId): DramaLine[] {
  const p = route.phrases;
  const pick = (i: number) => p[i % Math.max(1, p.length)];
  const a = pick(0);
  const b = pick(1);
  const c = pick(2);
  if (coach === 'A1') {
    return [
      { npc: 'Uncle Negotiator', native: a?.word.native ?? route.hawkerCry.native, gloss: a?.word.gloss ?? route.hawkerCry.gloss, pan: -0.65 },
      { npc: 'Bengali Didi', native: b?.word.native ?? route.hawkerCry.native, gloss: b?.word.gloss ?? route.hawkerCry.gloss, pan: 0.05 },
      { npc: 'TTE', native: c?.word.native ?? route.hawkerCry.native, gloss: c?.word.gloss ?? route.hawkerCry.gloss, pan: 0.65 },
    ];
  }
  if (coach === 'B2') {
    return [
      { npc: 'Ajji', native: a?.word.native ?? route.hawkerCry.native, gloss: a?.word.gloss ?? route.hawkerCry.gloss, pan: -0.6 },
      { npc: 'Snack Aunty', native: b?.word.native ?? route.hawkerCry.native, gloss: b?.word.gloss ?? route.hawkerCry.gloss, pan: 0.1 },
      { npc: 'Sardarji Uncle', native: c?.word.native ?? route.hawkerCry.native, gloss: c?.word.gloss ?? route.hawkerCry.gloss, pan: 0.65 },
    ];
  }
  return [
    { npc: 'Chai Wallah', native: route.hawkerCry.native, gloss: route.hawkerCry.gloss, pan: -0.65 },
    { npc: 'College Card Squad', native: b?.word.native ?? route.hawkerCry.native, gloss: b?.word.gloss ?? route.hawkerCry.gloss, pan: 0.0 },
    { npc: 'Babu Bhaiya', native: c?.word.native ?? route.hawkerCry.native, gloss: c?.word.gloss ?? route.hawkerCry.gloss, pan: 0.65 },
  ];
}

export async function playCoachDrama(opts: {
  host: HTMLElement;
  route: RoutePack;
  coach: CoachId;
  fetchAudioUrl: (line: DramaLine) => Promise<{ audioUrl?: string; speakerUsed?: string }>;
  onSpeakerChange: (npc: string | null) => void;
  onStop?: () => void;
  /**
   * Live voices-mute check (main.ts voicesOn), re-read per line so a
   * mid-drama mute silences the next line. Drama audio plays through a
   * local panned <audio> here, bypassing main's playAudio gate — when
   * this returns false, lines show silently (fix round 2).
   */
  voicesEnabled?: () => boolean;
}): Promise<() => void> {
  const lines = buildCoachDramaScript(opts.route, opts.coach);
  let stopped = false;
  let currentAudio: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;

  const bar = document.createElement('div');
  bar.className = 'sve-drama-bar';
  opts.host.appendChild(bar);

  const stop = () => {
    stopped = true;
    try { currentAudio?.pause(); } catch { /* ignore */ }
    try { void audioCtx?.close(); } catch { /* ignore */ }
    opts.onSpeakerChange(null);
    bar.remove();
    opts.onStop?.();
  };

  const renderLine = (line: DramaLine, idx: number, spk?: string, revealed = false) => {
    bar.innerHTML = `
      <div class="sve-drama-meta">
        <span>🎭 COACH ${opts.coach} DRAMA · ${idx + 1}/${lines.length}</span>
        <strong>${esc(line.npc)}${spk ? ` <code>${esc(spk)}</code>` : ''}</strong>
        <button type="button" class="sve-drama-stop" data-drama-stop>✕ Stop</button>
      </div>
      <div class="sve-drama-text">${esc(line.native)}</div>
      <button type="button" class="sve-drama-gloss${revealed ? ' is-clear' : ''}" data-drama-wipe>
        ${revealed ? esc(line.gloss) : '👆 Tap to wipe fog & see meaning'}
      </button>
    `;
    bar.querySelector('[data-drama-stop]')?.addEventListener('click', stop);
    bar.querySelector('[data-drama-wipe]')?.addEventListener('click', () => {
      renderLine(line, idx, spk, true);
    });
  };

  const playUrlPanned = (url: string, pan: number): Promise<void> =>
    new Promise((resolve) => {
      const a = new Audio(url);
      a.crossOrigin = 'anonymous';
      currentAudio = a;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          audioCtx = audioCtx ?? new Ctx();
          const src = audioCtx.createMediaElementSource(a);
          const panner = audioCtx.createStereoPanner();
          panner.pan.value = Math.max(-1, Math.min(1, pan));
          src.connect(panner).connect(audioCtx.destination);
        }
      } catch { /* fallback mono */ }
      a.onended = () => resolve();
      a.onerror = () => resolve();
      void a.play().catch(() => resolve());
    });

  void (async () => {
    for (let i = 0; i < lines.length; i++) {
      if (stopped) return;
      const line = lines[i];
      opts.onSpeakerChange(line.npc);
      renderLine(line, i);
      const res = await opts.fetchAudioUrl(line);
      if (stopped) return;
      renderLine(line, i, res.speakerUsed);
      if (res.audioUrl && (!opts.voicesEnabled || opts.voicesEnabled())) {
        await playUrlPanned(res.audioUrl, line.pan);
      } else {
        await new Promise((r) => window.setTimeout(r, 2200));
      }
    }
    if (!stopped) stop();
  })();

  return stop;
}
