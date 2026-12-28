// Swarna Vana Express — Voice Style Playground (Bulbul v4 Flash 263-speaker catalog)
// + "Listen to Coach" Stereo Audio Drama Player.

import type { CoachId, RoutePack } from '../../shared/contracts';
import { blobToWavSample, QUIET_WARNING } from '../audio/wavSample';
import { NPC_SPEAKERS, resolveBulbulTransportLang, type VoiceLangCode } from '../content/voices';
import './styles/voice-onboarding.css';

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Studio brass/cream polish (Lane 10): deterministic waveform + the
 * voice-ladder labels, shown wherever a voice is offered or playing so
 * the player always knows whose voice it is (BOL §8). Pure markup. */
export function voiceWaveHtml(live = false, bars = 28, extraClass = ''): string {
  const spans = Array.from({ length: bars }, (_, i) => {
    const h = Math.round(26 + 66 * Math.abs(Math.sin(i * 1.35) * 0.65 + Math.sin(i * 0.47 + 1.1) * 0.35));
    return `<span style="height:${h}%;animation-delay:${(i * 0.05).toFixed(2)}s"></span>`;
  }).join('');
  return `<div class="sve-voice-wave${live ? ' is-live' : ''}${extraClass ? ` ${extraClass}` : ''}" aria-hidden="true">${spans}</div>`;
}

export function voiceLadderHtml(note?: string): string {
  const rungs: Array<[VoiceLadderRung, string]> = [
    ['future-you', VOICE_LADDER_LABEL['future-you']],
    ['vanu', VOICE_LADDER_LABEL.vanu],
    ['recorded', VOICE_LADDER_LABEL.recorded],
    ['no-audio', VOICE_LADDER_LABEL['no-audio']],
  ];
  return `<div class="sve-ladder" aria-label="Whose voice you will hear, in order">
    <span class="sve-ladder-title">Voice ladder</span>
    ${rungs.map(([r, label], i) =>
      `${i ? '<span class="sve-ladder-arrow" aria-hidden="true">›</span>' : ''}<span class="sve-ladder-rung" data-rung="${r}">${label}</span>`).join('')}
    ${note ? `<span class="sve-ladder-note">${esc(note)}</span>` : ''}
  </div>`;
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

export const TWIN_SAMPLE_MIN_SEC = 5;
export const TWIN_SAMPLE_MAX_SEC = 15;
/** api/turn.ts caps ivc_clone audioBase64 at 4 Mi chars (~3 MiB binary). */
export const MAX_TWIN_UPLOAD_BYTES = 3 * 1024 * 1024;

/** Same shape as MicRecording — drop-in for the record flow's state. */
export interface TwinSamplePayload {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  tooQuiet?: boolean;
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
      error: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB — twin samples must be under 3 MB. A 5–15s clip (10–15s best) is plenty.`,
    };
  }
  return { ok: true };
}

/**
 * 5–15s gate (same window the record button advertises). Compared at 0.1s
 * granularity so a clip authored as exactly 15s whose container metadata
 * reads 15.04s is not rejected on a rounding artefact.
 */
export function validateTwinSampleDuration(durationSec: number): TwinUploadValidation {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return {
      ok: false,
      error: 'Could not read that clip’s length — try an mp3, m4a or wav export of 5–15 seconds.',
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
  if (deps.probeDurationSec) { // test seam: no AudioContext in vitest
    const durationSec = await deps.probeDurationSec(file);
    const dur = validateTwinSampleDuration(durationSec);
    if (!dur.ok) throw new Error(dur.error);
    return { audioBase64: await blobToBase64Raw(file), mimeType: 'audio/wav',
             durationSec: Math.round(durationSec * 100) / 100 };
  }
  // Sarvam IVC rejects webm: decode any audio/* and re-encode WAV,
  // which also enforces the real 5–15s duration from decoded samples.
  const wav = await blobToWavSample(file);
  return { audioBase64: wav.audioBase64, mimeType: wav.mimeType,
           durationSec: wav.durationSec, tooQuiet: wav.tooQuiet };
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
 * The submit button stays disabled until a 5–15s audio file validates AND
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
    <div class="sve-twin-upload">
      ${opts.heading === false ? '' : `<h3>${esc(opts.heading ?? '🎙 Native Twin — no microphone? Upload a sample')}</h3>`}
      ${voiceWaveHtml()}
      <p class="sve-twin-lede">
        Mic off or unavailable? Upload a <strong>5–15 second</strong> clip of your own voice
        (mp3, m4a, wav, ogg, webm) instead of recording — it feeds the same Native Twin
        clone flow as a recording.
      </p>
      <ol class="sve-twin-steps" aria-label="Three steps">
        <li><b>1</b> Choose a 5–15s clip</li>
        <li><b>2</b> Check consent</li>
        <li><b>3</b> Use the sample</li>
      </ol>
      <label class="sve-twin-file-label" for="${uid}-file">
        Voice sample file (5–15s)
      </label>
      <input id="${uid}-file" type="file" accept="audio/*" data-twin-file
             aria-describedby="${uid}-status" />
      <label class="sve-twin-consent">
        <input type="checkbox" data-twin-consent />
        <span>
          <b>Yes, I explicitly consent to create my Native Twin</b>
          <small>
            Unchecked by default — nothing is cloned until you check this.
            <span class="sve-twin-delete-note">“Delete my voice” removes it in one click, any time.</span>
          </small>
        </span>
      </label>
      <button type="button" class="sve-btn sve-btn--vermilion" data-twin-submit disabled>
        ${esc(opts.submitLabel ?? 'Use this uploaded sample')}
      </button>
      <p id="${uid}-status" class="sve-twin-status" data-twin-status role="status" aria-live="polite"></p>
    </div>`;

  const fileInput = host.querySelector<HTMLInputElement>('[data-twin-file]')!;
  const consentBox = host.querySelector<HTMLInputElement>('[data-twin-consent]')!;
  const submitBtn = host.querySelector<HTMLButtonElement>('[data-twin-submit]')!;
  const statusEl = host.querySelector<HTMLElement>('[data-twin-status]')!;

  const paint = (msg: string, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', isError);
    submitBtn.disabled = !(payload && consented && !checking && !externallyDisabled);
    fileInput.disabled = checking || externallyDisabled;
    consentBox.disabled = externallyDisabled;
  };
  paint('Choose a 5–15s audio file, then check consent to enable the button.');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    payload = null;
    fileName = '';
    if (!file) {
      paint('Choose a 5–15s audio file, then check consent to enable the button.');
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
        `Sample ready (${payload.durationSec.toFixed(1)}s WAV, ${fileName}). ${payload.tooQuiet ? QUIET_WARNING + ' ' : ''}` +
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
          : 'Consent checked. Choose a 5–15s audio file first.'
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
   * a consent-gated upload section renders in the lab and a validated 5–15s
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
          <div class="sve-vlab-studio">${voiceWaveHtml(busy)}${voiceLadderHtml(FUTURE_AMIT_PURPOSE)}</div>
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
              <button type="button" class="sve-vlab-spk${s.id === selectedSpeaker ? ' is-on' : ''}" data-vl-spk="${esc(s.id)}" data-medallion="${esc((s.style.trim()[0] ?? '♪'))}" aria-pressed="${s.id === selectedSpeaker}">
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
        <span class="sve-drama-pan">${line.pan < -0.2 ? '◀ LEFT EAR' : line.pan > 0.2 ? 'RIGHT EAR ▶' : '● CENTRE'}</span>
        <button type="button" class="sve-drama-stop" data-drama-stop>✕ Stop</button>
      </div>
      ${voiceWaveHtml(true, 22, 'sve-drama-wave')}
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

/* ---------------- Future Amit (BOL §8) ----------------
 * Future Amit is the player's own voice saying the line he is reaching
 * for. It is for courage, never for correctness — the model of correct
 * speech is always a native Bulbul voice. The game takes the first
 * available rung of the voice ladder and shows which one is playing.
 * It never borrows another character's voice to stand in for the player.
 */

export type VoiceLadderRung = 'future-you' | 'vanu' | 'recorded' | 'no-audio';

/** Exact on-screen labels for the ladder (BOL §8, guide voice = Vanu). */
export const VOICE_LADDER_LABEL: Readonly<Record<VoiceLadderRung, string>> = {
  'future-you': 'Future you',
  vanu: 'Vanu',
  recorded: 'Recorded',
  'no-audio': 'No audio',
};

export interface VoiceLadderInput {
  /** A consented clone of the player's own voice exists and is ready. */
  hasClone: boolean;
  /** Player switched hearing himself off (BOL §8) — clone exists but unused. */
  cloneMuted?: boolean;
  /** Vanu, the one fixed warm guide voice, can speak this line. */
  vanuAvailable: boolean;
  /** Pre-recorded audio exists for this line. */
  hasRecording: boolean;
}

export interface VoiceLadderChoice {
  rung: VoiceLadderRung;
  label: string;
}

/** First available rung wins; the label is always shown (honest voice). */
export function resolveVoiceLadder(input: VoiceLadderInput): VoiceLadderChoice {
  const rung: VoiceLadderRung =
    input.hasClone && !input.cloneMuted
      ? 'future-you'
      : input.vanuAvailable
        ? 'vanu'
        : input.hasRecording
          ? 'recorded'
          : 'no-audio';
  return { rung, label: VOICE_LADDER_LABEL[rung] };
}

/** Said wherever Future Amit is offered or plays. Courage, not correctness. */
export const FUTURE_AMIT_PURPOSE =
  'Future you is for courage, never for correctness — the native voice stays the model to copy.';

/**
 * One sentence: what is recorded, why, and how to delete it (BOL §8).
 * Shown before any Record/Upload choice; consent itself stays the
 * explicit unchecked-by-default checkbox in the record/upload flows.
 */
export const FUTURE_AMIT_CONSENT_COPY =
  'We record 5–15 seconds of your own voice, only to clone it so Future you can say ' +
  'the lines you are reaching for — and “Delete my voice” removes it in one click, any time.';

/* ---- Offer timing: after the first gate, never at the start ---- */

export interface FutureAmitOfferState {
  gatesOpened: number;
  offeredThisRide: boolean;
  /** "Not now" was chosen: do not ask again this ride (BOL §8). */
  declinedThisRide: boolean;
  hasVoice: boolean;
  /** Player said he is under 18: cloning is hidden, Vanu helps (BOL §8). */
  cloningHidden: boolean;
}

export function createFutureAmitOfferState(
  init: Partial<FutureAmitOfferState> = {},
): FutureAmitOfferState {
  return {
    gatesOpened: 0,
    offeredThisRide: false,
    declinedThisRide: false,
    hasVoice: false,
    cloningHidden: false,
    ...init,
  };
}

/** Pure decision: may the offer be shown right now? */
export function shouldOfferFutureAmit(state: FutureAmitOfferState): boolean {
  return (
    state.gatesOpened >= 1 && // after the first gate opens, trust exists
    !state.offeredThisRide &&
    !state.declinedThisRide &&
    !state.hasVoice &&
    !state.cloningHidden
  );
}

/**
 * Call when a gate opens. Returns the next state and whether to show the
 * offer now. Showing it marks offeredThisRide, so it appears once.
 * State is in-memory per ride by design: "Not now" silences this ride
 * only; a new ride may offer again after its first gate.
 */
export function noteGateOpened(state: FutureAmitOfferState): {
  state: FutureAmitOfferState;
  offerNow: boolean;
} {
  const next = { ...state, gatesOpened: state.gatesOpened + 1 };
  const offerNow = shouldOfferFutureAmit(next);
  return { state: offerNow ? { ...next, offeredThisRide: true } : next, offerNow };
}

/** "Not now": never ask again this ride. The menu entry remains. */
export function declineFutureAmit(state: FutureAmitOfferState): FutureAmitOfferState {
  return { ...state, declinedThisRide: true, offeredThisRide: true };
}

export interface FutureAmitOfferOptions {
  /** A cloned voice already exists → "Delete my voice" is visible. */
  hasVoice?: boolean;
  /** Record path (existing twin modal owns capture + consent + clone). */
  onRecord: () => void;
  /**
   * Upload path. When provided, Upload swaps in the consent-gated
   * twin-upload control above and hands the validated sample here;
   * otherwise onUploadFallback fires for the host to route.
   */
  onUploadSample?: (sample: TwinUploadSample) => void;
  onUploadFallback?: () => void;
  /** Fired on "Not now" — host persists declineFutureAmit for this ride. */
  onNotNow: () => void;
  /** Delete the cloned voice (ivc_delete). Button visible iff hasVoice. */
  onDeleteVoice?: () => void;
}

/**
 * The after-first-gate offer card: "Want to hear yourself say the next
 * one?" with Record / Upload / Not now, the one-sentence consent copy,
 * and a visible Delete my voice whenever a voice exists.
 * This card never records or clones by itself.
 */
export function mountFutureAmitOffer(
  host: HTMLElement,
  opts: FutureAmitOfferOptions,
): { destroy: () => void } {
  let destroyed = false;
  let uploadCtl: { destroy: () => void } | null = null;

  const render = () => {
    host.innerHTML = `
    <section class="sve-fa-offer" data-future-amit-offer role="dialog" aria-label="Hear yourself say the next one">
      <h3>🎙 Want to hear yourself say the next one?</h3>
      ${voiceWaveHtml()}
      ${voiceLadderHtml()}
      <p class="sve-fa-copy">${esc(FUTURE_AMIT_PURPOSE)}</p>
      <p class="sve-fa-copy">${esc(FUTURE_AMIT_CONSENT_COPY)}</p>
      <ol class="sve-twin-steps" aria-label="Your choices">
        <li><b>●</b> Record 5–15s</li>
        <li><b>▲</b> Or upload a clip</li>
        <li><b>✓</b> Consent first, always</li>
      </ol>
      <div class="sve-fa-actions">
        <button type="button" class="sve-btn sve-btn--vermilion" data-fa-record>Record</button>
        <button type="button" class="sve-btn" data-fa-upload>Upload</button>
        <button type="button" class="sve-btn" data-fa-notnow>Not now</button>
        ${opts.hasVoice && opts.onDeleteVoice
          ? '<button type="button" class="sve-btn sve-btn-danger" data-fa-delete>Delete my voice</button>'
          : ''}
      </div>
      <div data-fa-upload-host></div>
      <p class="sve-fa-status" data-fa-status role="status" aria-live="polite"></p>
    </section>`;

    const status = host.querySelector<HTMLElement>('[data-fa-status]');
    host.querySelector('[data-fa-record]')?.addEventListener('click', () => {
      if (!destroyed) opts.onRecord();
    });
    host.querySelector('[data-fa-upload]')?.addEventListener('click', () => {
      if (destroyed) return;
      if (!opts.onUploadSample) {
        opts.onUploadFallback?.();
        return;
      }
      const uploadHost = host.querySelector<HTMLElement>('[data-fa-upload-host]');
      if (!uploadHost || uploadCtl) return;
      uploadCtl = mountTwinUploadControl(uploadHost, {
        heading: false,
        onSample: (sample) => {
          if (status) status.textContent = 'Sample ready — Future you is being prepared.';
          opts.onUploadSample?.(sample);
        },
        onError: (msg) => {
          if (status) status.textContent = msg;
        },
      });
    });
    host.querySelector('[data-fa-notnow]')?.addEventListener('click', () => {
      if (destroyed) return;
      opts.onNotNow();
      destroy();
      // Nothing shown after "Not now" (BOL §8) — the menu entry remains
      // for later, same consent step.
    });
    host.querySelector('[data-fa-delete]')?.addEventListener('click', () => {
      if (destroyed) return;
      opts.onDeleteVoice?.();
      if (status) status.textContent = 'Deleting your voice…';
    });
  };

  const destroy = () => {
    destroyed = true;
    uploadCtl?.destroy();
    host.innerHTML = '';
  };

  render();
  return { destroy };
}
