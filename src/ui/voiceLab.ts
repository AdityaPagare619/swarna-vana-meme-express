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

/** Visible + announced when Perform is submitted with an empty line. */
export const EMPTY_PERFORM_HINT =
  'Nothing to perform yet — type a line above first, then hit Perform Live.';

/* ---------------- Native Twin: upload a sample (no mic needed) ----------------
 * Mic-denied / no-mic users were stuck: the twin modal (dialogue.ts) only
 * accepted a MediaRecorder capture. This is the upload alternative, living
 * here per lane scope: a self-contained consent-gated control plus the pure
 * validation/conversion helpers, so the twin modal can drop it next to its
 * Record button and feed the result into the exact same state the recorder
 * feeds (sampleAudioBase64 / sampleMimeType / sampleDurationSec), and the
 * Voice Lab modal can surface it via opts.onTwinSample.
 *
 * Payload parity with recording (src/audio/mic.ts MicRecording):
 *   { audioBase64, mimeType, durationSec }
 * audioBase64 is raw base64 with NO data: prefix — exactly what
 * MicCapture.blobToBase64 produces and what ivc_clone expects. */

export const TWIN_SAMPLE_MIN_SEC = 3;
export const TWIN_SAMPLE_MAX_SEC = 15;
/** api/turn.ts caps ivc_clone audioBase64 at 4 Mi chars (~3 MiB binary). */
export const MAX_TWIN_UPLOAD_BYTES = 3 * 1024 * 1024;

/** Same shape as MicRecording — drop-in for the record flow's state. */
export interface TwinSamplePayload {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
}

export interface TwinUploadSample extends TwinSamplePayload {
  source: 'upload';
  fileName: string;
  /** Same consent object the record flow sends to ivc_clone. */
  consent: { explicit: true; consentedAt: string };
}

export type TwinUploadValidation = { ok: true } | { ok: false; error: string };

const TWIN_EXT_MIME: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', wav: 'audio/wav',
  ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm',
  flac: 'audio/flac', aac: 'audio/aac', caf: 'audio/x-caf', amr: 'audio/amr',
};

function twinExt(name?: string): string {
  return (name ?? '').split('.').pop()?.toLowerCase() ?? '';
}

/** Mime to report for an upload: the file's own audio/* type, else by extension. */
export function twinUploadMimeType(file: { type?: string; name?: string }): string {
  const type = (file.type ?? '').trim().toLowerCase();
  if (type.startsWith('audio/')) return type;
  return TWIN_EXT_MIME[twinExt(file.name)] ?? 'audio/webm';
}

/** Type/size gate, checked before any duration probe or encoding. */
export function validateTwinUploadMeta(file: {
  type?: string; size: number; name?: string;
}): TwinUploadValidation {
  const type = (file.type ?? '').trim().toLowerCase();
  const knownExt = twinExt(file.name) in TWIN_EXT_MIME;
  if (type && !type.startsWith('audio/')) {
    return { ok: false, error: 'That is not an audio file — pick a voice clip (mp3, m4a, wav, ogg, webm…).' };
  }
  if (!type && !knownExt) {
    return { ok: false, error: 'Could not tell that file is audio — pick an mp3, m4a, wav, ogg or webm clip.' };
  }
  if (!file.size) {
    return { ok: false, error: 'That file is empty — pick a clip with your voice in it.' };
  }
  if (file.size > MAX_TWIN_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB — twin samples must be under 3 MB. A 3–15s mp3/m4a is plenty.`,
    };
  }
  return { ok: true };
}

/**
 * 3–15s gate (same window the record button advertises). Compared at 0.1s
 * granularity so a clip authored as exactly 15s whose container metadata
 * reads 15.04s is not rejected on a rounding artefact.
 */
export function validateTwinSampleDuration(durationSec: number): TwinUploadValidation {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return {
      ok: false,
      error: 'Could not read that clip’s length — try an mp3, m4a or wav export of 3–15 seconds.',
    };
  }
  const rounded = Math.round(durationSec * 10) / 10;
  if (rounded < TWIN_SAMPLE_MIN_SEC) {
    return {
      ok: false,
      error: `That clip is ${rounded.toFixed(1)}s — your twin needs at least ${TWIN_SAMPLE_MIN_SEC}s of voice. A full sentence or two is perfect.`,
    };
  }
  if (rounded > TWIN_SAMPLE_MAX_SEC) {
    return {
      ok: false,
      error: `That clip is ${rounded.toFixed(1)}s — twin samples cap at ${TWIN_SAMPLE_MAX_SEC}s. Trim it and upload again; no microphone needed.`,
    };
  }
  return { ok: true };
}

async function blobToBase64Raw(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/**
 * Duration via <audio> metadata first (cheap, no decode); some webm/opus
 * files report Infinity there, so fall back to WebAudio decodeAudioData.
 */
export async function probeAudioDurationSec(blob: Blob): Promise<number> {
  const viaMetadata = await new Promise<number | null>((resolve) => {
    if (typeof Audio === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const done = (v: number | null) => { URL.revokeObjectURL(url); resolve(v); };
    const timer = setTimeout(() => done(null), 10_000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      done(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null);
    };
    audio.onerror = () => { clearTimeout(timer); done(null); };
    audio.src = url;
  });
  if (viaMetadata !== null) return viaMetadata;

  const Ctx = typeof window !== 'undefined'
    ? window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    : undefined;
  if (!Ctx) return Number.NaN;
  const ctx = new Ctx();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    return decoded.duration;
  } catch {
    return Number.NaN;
  } finally {
    try { void ctx.close(); } catch { /* ignore */ }
  }
}

/**
 * Validate + convert an uploaded file into the recording-identical payload.
 * Throws Error with a user-facing message on any rejection.
 * deps.probeDurationSec is injectable for tests (no DOM audio in vitest).
 */
export async function twinSampleFromUpload(
  file: Blob & { name?: string },
  deps: { probeDurationSec?: (blob: Blob) => Promise<number> } = {},
): Promise<TwinSamplePayload> {
  const meta = validateTwinUploadMeta({ type: file.type, size: file.size, name: file.name });
  if (!meta.ok) throw new Error(meta.error);
  const durationSec = await (deps.probeDurationSec ?? probeAudioDurationSec)(file);
  const dur = validateTwinSampleDuration(durationSec);
  if (!dur.ok) throw new Error(dur.error);
  return {
    audioBase64: await blobToBase64Raw(file),
    mimeType: twinUploadMimeType({ type: file.type, name: file.name }),
    // MicCapture rounds durationSec to 2dp; match it.
    durationSec: Math.round(durationSec * 100) / 100,
  };
}

let twinUploadSeq = 0;

export interface TwinUploadControlOptions {
  /** Fired only with a validated sample AND consent checked. */
  onSample: (sample: TwinUploadSample) => void;
  onError?: (message: string) => void;
  /** Heading above the control; pass false when the host already titles it. */
  heading?: string | false;
  submitLabel?: string;
}

/**
 * Self-contained, consent-gated upload control. Drop into any host element
 * (e.g. the twin modal beside Record, or the Voice Lab section below):
 *   const ctl = mountTwinUploadControl(hostEl, {
 *     heading: false,
 *     onSample: (s) => { sampleAudioBase64 = s.audioBase64;
 *       sampleMimeType = s.mimeType; sampleDurationSec = s.durationSec; paint(...); },
 *   });
 * The submit button stays disabled until a 3–15s audio file validates AND
 * the explicit-consent checkbox (same copy/gate as the record flow) is on.
 */
export function mountTwinUploadControl(
  host: HTMLElement,
  opts: TwinUploadControlOptions,
): { destroy: () => void; setDisabled: (disabled: boolean) => void } {
  const uid = `sve-twin-up-${++twinUploadSeq}`;
  let payload: TwinSamplePayload | null = null;
  let fileName = '';
  let consented = false;
  let checking = false;
  let externallyDisabled = false;
  let destroyed = false;

  host.innerHTML = `
    <div class="sve-twin-upload" style="border:1.5px dashed #bfa474;border-radius:12px;padding:14px;margin-top:14px;background:#fffaf0">
      ${opts.heading === false ? '' : `<h3 style="margin:0 0 6px;color:#16283c">${esc(opts.heading ?? '🎙 Native Twin — no microphone? Upload a sample')}</h3>`}
      <p style="margin:0 0 10px;line-height:1.5;color:#4c5a68">
        Mic off or unavailable? Upload a <strong>3–15 second</strong> clip of your own voice
        (mp3, m4a, wav, ogg, webm) instead of recording — it feeds the same Native Twin
        clone flow as a recording.
      </p>
      <label for="${uid}-file" style="display:block;font-weight:700;color:#16283c;margin-bottom:6px">
        Voice sample file (3–15s)
      </label>
      <input id="${uid}-file" type="file" accept="audio/*" data-twin-file
             aria-describedby="${uid}-status" style="display:block;max-width:100%" />
      <label style="display:flex;gap:11px;align-items:flex-start;margin:14px 0;padding:11px 13px;border:1.5px solid #d8c49a;border-radius:11px;background:#fff;cursor:pointer">
        <input type="checkbox" data-twin-consent
               style="width:20px;height:20px;accent-color:#c0391f;flex:none;margin-top:2px;cursor:pointer" />
        <span>
          <b>Yes, I explicitly consent to create my Native Twin</b>
          <small style="display:block;color:#4c5a68;margin-top:2px;line-height:1.4;font-size:.78rem">
            Unchecked by default. You can delete your voice handle in one click at any time.
          </small>
        </span>
      </label>
      <button type="button" class="sve-btn sve-btn--vermilion" data-twin-submit disabled>
        ${esc(opts.submitLabel ?? 'Use this uploaded sample')}
      </button>
      <p id="${uid}-status" data-twin-status role="status" aria-live="polite"
         style="margin:10px 0 0;line-height:1.5;color:#4c5a68"></p>
    </div>`;

  const fileInput = host.querySelector<HTMLInputElement>('[data-twin-file]')!;
  const consentBox = host.querySelector<HTMLInputElement>('[data-twin-consent]')!;
  const submitBtn = host.querySelector<HTMLButtonElement>('[data-twin-submit]')!;
  const statusEl = host.querySelector<HTMLElement>('[data-twin-status]')!;

  const paint = (msg: string, isError = false) => {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#a52f0e' : '#4c5a68';
    statusEl.style.fontWeight = isError ? '700' : '400';
    submitBtn.disabled = !(payload && consented && !checking && !externallyDisabled);
    fileInput.disabled = checking || externallyDisabled;
    consentBox.disabled = externallyDisabled;
  };
  paint('Choose a 3–15s audio file, then check consent to enable the button.');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    payload = null;
    fileName = '';
    if (!file) {
      paint('Choose a 3–15s audio file, then check consent to enable the button.');
      return;
    }
    checking = true;
    paint(`Checking “${file.name}”…`);
    try {
      payload = await twinSampleFromUpload(file);
      if (destroyed) return;
      fileName = file.name;
      checking = false;
      paint(
        `Sample ready (${payload.durationSec.toFixed(1)}s, ${fileName}). ` +
        (consented ? 'Hit the button when ready.' : 'Now check consent to enable the button.'),
      );
    } catch (err) {
      if (destroyed) return;
      checking = false;
      payload = null;
      fileInput.value = ''; // let the same file be re-picked after a fix
      const msg = err instanceof Error ? err.message : 'That file could not be used as a voice sample.';
      paint(msg, true);
      opts.onError?.(msg);
    }
  });

  consentBox.addEventListener('change', () => {
    consented = consentBox.checked;
    paint(
      consented
        ? payload
          ? 'Consent checked. Hit the button when you are ready.'
          : 'Consent checked. Choose a 3–15s audio file first.'
        : 'Consent off — your voice will not be cloned.',
    );
  });

  submitBtn.addEventListener('click', () => {
    if (!payload || !consented || checking || externallyDisabled) return;
    opts.onSample({
      ...payload,
      source: 'upload',
      fileName,
      consent: { explicit: true, consentedAt: new Date().toISOString() },
    });
    paint(`Uploaded sample sent to the Native Twin flow (${payload.durationSec.toFixed(1)}s).`);
  });

  return {
    destroy: () => { destroyed = true; host.innerHTML = ''; },
    setDisabled: (disabled: boolean) => {
      externallyDisabled = disabled;
      paint(statusEl.textContent ?? '');
    },
  };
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
  /**
   * Optional Native Twin upload alternative to mic recording. When provided,
   * a consent-gated upload section renders in the lab and a validated 3–15s
   * sample is handed here in the recording-identical payload shape, ready
   * for the same ivc_clone call the record flow makes. Omit → no section
   * (existing flow untouched).
   */
  onTwinSample?: (sample: TwinUploadSample) => void;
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
  let emptyHint = false;

  const wrap = document.createElement('div');
  wrap.className = 'sve-vlab-backdrop';

  // Persistent node so upload state (chosen file, consent) survives the
  // modal's innerHTML re-renders on speaker/pace changes.
  let twinHost: HTMLElement | null = null;
  let twinCtl: { destroy: () => void } | null = null;
  if (opts.onTwinSample) {
    twinHost = document.createElement('div');
    twinCtl = mountTwinUploadControl(twinHost, { onSample: opts.onTwinSample });
  }

  const destroy = () => {
    window.removeEventListener('keydown', onKey);
    twinCtl?.destroy();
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
            <input type="text" class="sve-vlab-input" data-vl-text value="${esc(text)}" maxlength="180"
                   aria-describedby="sve-vlab-empty-hint" aria-invalid="${emptyHint}" />
          </label>
          <p id="sve-vlab-empty-hint" data-vl-empty-hint role="status" aria-live="polite"
             ${emptyHint ? '' : 'hidden'}
             style="margin:-4px 0 12px;padding:9px 12px;border-radius:10px;background:#f7ddcd;border:1.5px solid #c93e16;color:#a52f0e;font-weight:700;line-height:1.45">
            ${emptyHint ? esc(EMPTY_PERFORM_HINT) : ''}
          </p>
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
            <span class="sve-vlab-status" role="status" aria-live="polite">${esc(status)}</span>
            <button type="button" class="sve-btn sve-btn--vermilion" data-vl-play ${busy ? 'disabled' : ''}>
              ${busy ? 'Synthesizing…' : '🔊 Perform Live'}
            </button>
          </div>
          ${twinHost ? '<div data-vl-twin></div>' : ''}
        </div>
      </section>
    `;

    if (twinHost) wrap.querySelector('[data-vl-twin]')?.replaceWith(twinHost);
    wrap.querySelector('[data-vl-close]')?.addEventListener('click', () => { destroy(); opts.onClose(); });
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { destroy(); opts.onClose(); } });
    const textInput = wrap.querySelector<HTMLInputElement>('[data-vl-text]');
    textInput?.addEventListener('input', (e) => {
      text = (e.target as HTMLInputElement).value;
      if (emptyHint && text.trim()) {
        // Clear in place — a full render() would steal focus/caret mid-typing.
        emptyHint = false;
        const hint = wrap.querySelector<HTMLElement>('[data-vl-empty-hint]');
        if (hint) { hint.textContent = ''; hint.hidden = true; }
        textInput.setAttribute('aria-invalid', 'false');
      }
    });
    textInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void perform();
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
    const perform = async () => {
      if (busy) return;
      if (!text.trim()) {
        // Never a silent no-op: visible inline hint + aria-live + refocus.
        emptyHint = true;
        status = EMPTY_PERFORM_HINT;
        render();
        wrap.querySelector<HTMLInputElement>('[data-vl-text]')?.focus();
        return;
      }
      emptyHint = false;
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
    };
    wrap.querySelector('[data-vl-play]')?.addEventListener('click', () => { void perform(); });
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
