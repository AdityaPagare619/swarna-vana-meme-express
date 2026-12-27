/**
 * proximityVoices.ts — Spatial Indian-express NPC voice engine (bulbul:v4-flash).
 *
 * Walking down the bogie literally sounds like moving through a crowded
 * Indian express: approaching Chai Wallah, Ajji, Card Squad, TTE, Tolly Buff,
 * Sardarji, Bengali Didi, Snack Aunty, or Head Cook plays their distinct
 * `bulbul:v4-flash` WAV voice directly through a WebAudio `StereoPannerNode`
 * (`pan = clamp((npcX - playerX) / 280, -1, 1)`) and smooth distance `GainNode`
 * (+ gentle far-field lowpass warmth).
 *
 * Guarantees:
 * - Zero duplicate server calls: in-memory `Map<string, AudioBuffer>` cache +
 *   in-flight request deduplication + raw-byte prewarm buffer before unlock.
 * - Anti-spam scheduler: per-NPC cooldown (18s), global voice gap (5.5s),
 *   max trigger radius (210px), immediate yield when paused/dialogue/recording.
 * - 0ms *Wah-Wah!* bogie chorus (`playChorus('cheer' | 'laugh' | 'gasp' | 'snap')`):
 *   instant procedural crowd reaction (hand-claps, brass chord, tabla tap,
 *   epiphany snap) layered with pre-warmed native-script Bulbul clips!
 * - Autoplay-safe: `AudioContext` is created strictly inside `unlock()`.
 */

import type { CoachId, LangCode } from '../../shared/contracts';
import type { CoachZoneId } from '../game/topdownLayout';
import { sarvamAuthHeaders } from '../ui/byok';
import { bgmGate } from './bgmGate';

export type ChorusKind = 'cheer' | 'laugh' | 'gasp' | 'snap';

export interface ProximityNpcInput {
  id: string;
  name: string;
  coach?: CoachZoneId | 'AISLE' | string;
  x: number;
  y?: number;
  line: string;
  /** Optional route-matched native-script voice text override. */
  ambientVoiceText?: string;
}

export interface ProximitySpeakEvent {
  npc: string;
  text: string;
  lang: LangCode;
  pan: number;
  direct: boolean;
  source?: string;
  speakerUsed?: string;
}

export interface ProximityVoiceOptions {
  /** Called whenever a voice starts/stops playing so Soundscape can duck chuk-chuk. */
  onDuck?: (active: boolean) => void;
  /** Optional hook when an NPC voice starts playing. */
  onSpeakStart?: (ev: ProximitySpeakEvent) => void;
  /** Optional hook when voice playback finishes or yields. */
  onSpeakEnd?: () => void;
  /** Session ID forwarded to POST /api/turn for cache & playtest correlation. */
  sessionId?: string;
  /** Speak endpoint URL (default: '/api/turn'). */
  endpoint?: string;
  /** Initial enabled state (default: true). */
  enabled?: boolean;
  /** Per-NPC cooldown in ms (default: 18_000). */
  perNpcCooldownMs?: number;
  /** Global ambient gap in ms (default: 5_500). */
  globalGapMs?: number;
  /** Maximum horizontal distance in px to trigger ambient lines (default: 210). */
  maxRadiusPx?: number;
  /** Horizontal pixel spread corresponding to full left/right stereo pan (default: 280). */
  panSpreadPx?: number;
  /** Master voice bus gain 0..1 (default: 0.92). */
  volume?: number;
}

interface SpeakApiResponse {
  audioUrl?: string;
  speakerUsed?: string;
  source?: string;
  cached?: boolean;
}

interface RawCachedClip {
  bytes: ArrayBuffer;
  source?: string;
  speakerUsed?: string;
}

interface CachedClip {
  buffer: AudioBuffer;
  source?: string;
  speakerUsed?: string;
}

interface ActivePlayback {
  id: string;
  npc: string;
  npcX: number;
  direct: boolean;
  sourceNode: AudioBufferSourceNode;
  gainNode: GainNode;
  panner: StereoPannerNode;
  filter: BiquadFilterNode;
  token: number;
}

interface ChorusLineDef {
  text: string;
  npc: string;
  pan: number;
}

const DEFAULT_ENDPOINT = '/api/turn';
const DEFAULT_PER_NPC_COOLDOWN_MS = 18_000;
const DEFAULT_GLOBAL_GAP_MS = 5_500;
const DEFAULT_MAX_RADIUS_PX = 210;
const DEFAULT_PAN_SPREAD_PX = 280;
const FAILURE_COOLDOWN_MS = 60_000;

/** Unicode blocks mirroring server/sarvam/bulbul.ts native-script guard. */
const SCRIPT_BLOCKS: Partial<Record<LangCode, [number, number]>> = {
  'hi-IN': [0x0900, 0x097f],
  'mr-IN': [0x0900, 0x097f],
  'bn-IN': [0x0980, 0x09ff],
  'pa-IN': [0x0a00, 0x0a7f],
  'gu-IN': [0x0a80, 0x0aff],
  'od-IN': [0x0b00, 0x0b7f],
  'ta-IN': [0x0b80, 0x0bff],
  'te-IN': [0x0c00, 0x0c7f],
  'kn-IN': [0x0c80, 0x0cff],
  'ml-IN': [0x0d00, 0x0d7f],
};

/** Authentic native-script short reactions per language (never Romanized on Indic routes!). */
const CHORUS_CLIPS: Record<LangCode, Record<ChorusKind, ChorusLineDef>> = {
  'kn-IN': {
    cheer: { text: 'ವಾಹ್ ವಾಹ್! ಶಹಬ್ಬಾಶ್!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'ಅಯ್ಯೋ, ಭಲೇ!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'ಅರೆ! ಏನಾಯ್ತು?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ಆಹಾ! ಸಿಕ್ಕಿತು!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'ta-IN': {
    cheer: { text: 'வாவ்! சபாஷ்!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'அடேய், செம!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'அட! என்ன ஆச்சு?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ஆஹா! புரிஞ்சிடுச்சு!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'te-IN': {
    cheer: { text: 'వాహ్ వాహ్! శభాష్!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'అరె, సూపర్!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'అరె! ఏమైంది?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ఆహా! దొరికింది!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'mr-IN': {
    cheer: { text: 'वाह वाह! शाबास!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'अरे वा, भन्नाट!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'अरे! काय झालं?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'आहा! कळलं!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'bn-IN': {
    cheer: { text: 'বাহ বাহ! শাবাশ!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'ওরে বাবাহ, দারুণ!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'আরে! কী হলো?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'আহা! বুঝলাম!', npc: 'Bengali Literary Didi', pan: 0.2 },
  },
  'ml-IN': {
    cheer: { text: 'വാഹ് വാഹ്! ശബാഷ്!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'അടേ, സൂപ്പർ!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'അയ്യോ! എന്താ?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ആഹാ! മനസ്സിലായി!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'gu-IN': {
    cheer: { text: 'વાહ વાહ! શાબાશ!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'અરે વાહ, મજા પડી!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'અરે! શું થયું?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'આહા! સમજાયું!', npc: 'Snack Aunty', pan: 0.2 },
  },
  'pa-IN': {
    cheer: { text: 'ਵਾਹ ਵਾਹ! ਸ਼ਾਬਾਸ਼!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'ਓਏ ਹੋਏ, ਕਮਾਲ!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'ਅਰੇ! ਕੀ ਹੋਇਆ?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ਆਹਾ! ਸਮਝ ਆਇਆ!', npc: 'Sardarji Lassi Uncle', pan: 0.2 },
  },
  'od-IN': {
    cheer: { text: 'ୱାଃ ୱାଃ! ଶାବାସ୍!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'ଆରେ ବାଃ, ବଢ଼ିଆ!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'ଆରେ! କଣ ହେଲା?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'ଆହା! ବୁଝିଗଲି!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'hi-IN': {
    cheer: { text: 'वाह वाह! शाबाश!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'अरे वाह, मज़ा आ गया!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'अरे! क्या बात!', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'आहा! समझ गया!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
  'en-IN': {
    cheer: { text: 'Wah-wah! Shabash!', npc: 'Card Squad', pan: -0.25 },
    laugh: { text: 'Arre, brilliant!', npc: 'Sardarji Lassi Uncle', pan: 0.3 },
    gasp:  { text: 'Arre! What happened?', npc: 'Grandmother Ajji', pan: -0.35 },
    snap:  { text: 'Aha! Got it!', npc: 'Tolly Cinema Buff', pan: 0.2 },
  },
};

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function normalizeNpcKey(npc: string): string {
  return npc.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() || 'passenger';
}

function normalizeCoachCode(coach: string | undefined): CoachId {
  const c = (coach ?? 'S2').toUpperCase().trim();
  if (c === 'A1' || c === 'B2' || c === 'S2' || c === 'PC' || c === 'PLATFORM') return c;
  return 'S2';
}

/** Avoid sending wrong-script bubbles (e.g. Telugu text on kn-IN) to Bulbul's strict guard. */
function isScriptCompatible(text: string, lang: LangCode): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (lang === 'en-IN') return true;
  const range = SCRIPT_BLOCKS[lang];
  if (!range) return true;
  const [lo, hi] = range;
  let nativeCount = 0;
  let letterCount = 0;
  for (const ch of clean) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= lo && code <= hi) {
      nativeCount++;
      letterCount++;
    } else if (/\p{L}/u.test(ch)) {
      letterCount++;
    }
  }
  return nativeCount > 0 && (letterCount === 0 || nativeCount / letterCount >= 0.3);
}

/** Decode `data:...;base64,...` fast without a network round-trip. */
function decodeDataUrlToBytes(url: string): ArrayBuffer | null {
  const comma = url.indexOf(',');
  if (comma < 0) return null;
  const header = url.slice(0, comma);
  const payload = url.slice(comma + 1);
  if (!/;\s*base64/i.test(header)) return null;
  try {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  } catch {
    return null;
  }
}

export class ProximityVoiceEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly endpoint: string;
  private readonly perNpcCooldownMs: number;
  private readonly globalGapMs: number;
  private readonly maxRadiusPx: number;
  private readonly panSpreadPx: number;
  private readonly volume: number;
  private readonly onDuck?: (active: boolean) => void;
  private readonly onSpeakStart?: (ev: ProximitySpeakEvent) => void;
  private readonly onSpeakEnd?: () => void;
  private sessionId: string;

  private _enabled: boolean;
  private _paused = false;
  private destroyed = false;
  private unlocked = false;
  private duckActive = false;

  /** Primary decoded AudioBuffer cache (required by architecture: key → AudioBuffer). */
  private readonly bufferCache = new Map<string, AudioBuffer>();
  /** Metadata side-table for decoded clips (source / speakerUsed). */
  private readonly metaCache = new Map<string, { source?: string; speakerUsed?: string }>();
  /** Raw fetched WAV bytes for clips pre-warmed prior to unlock(). */
  private readonly rawCache = new Map<string, RawCachedClip>();
  /** In-flight network request dedup (key → Promise). */
  private readonly inflightFetch = new Map<string, Promise<RawCachedClip | null>>();
  /** In-flight decode dedup (key → Promise). */
  private readonly inflightDecode = new Map<string, Promise<CachedClip | null>>();
  /** Negative cache timestamps so failing lines never hammer the server. */
  private readonly failedUntil = new Map<string, number>();

  private readonly lastSpokeByNpc = new Map<string, number>();
  private lastGlobalAmbientAt = -Infinity;
  private playbackToken = 0;
  private active: ActivePlayback | null = null;
  private activeChorusSources = new Set<AudioNode>();

  private prewarmedLang: LangCode = 'kn-IN';
  private prewarmedCoach: CoachId = 'S2';
  private prewarmedForKey: string | null = null;
  private readonly pendingDecodeKeys = new Set<string>();

  constructor(options: ProximityVoiceOptions = {}) {
    this.endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
    this.perNpcCooldownMs = options.perNpcCooldownMs ?? DEFAULT_PER_NPC_COOLDOWN_MS;
    this.globalGapMs = options.globalGapMs ?? DEFAULT_GLOBAL_GAP_MS;
    this.maxRadiusPx = options.maxRadiusPx ?? DEFAULT_MAX_RADIUS_PX;
    this.panSpreadPx = Math.max(40, options.panSpreadPx ?? DEFAULT_PAN_SPREAD_PX);
    this.volume = clamp(options.volume ?? 0.92, 0, 1.5);
    this.onDuck = options.onDuck;
    this.onSpeakStart = options.onSpeakStart;
    this.onSpeakEnd = options.onSpeakEnd;
    this.sessionId = options.sessionId ?? `sve-${Math.random().toString(36).slice(2, 10)}`;
    this._enabled = options.enabled ?? true;
  }

  // -------------------------------------------------------------- getters

  get isEnabled(): boolean {
    return this._enabled;
  }

  get isPaused(): boolean {
    return this._paused;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  get isSpeaking(): boolean {
    return this.active !== null;
  }

  get cacheSize(): number {
    return this.bufferCache.size;
  }

  setSessionId(sessionId: string): void {
    const clean = sessionId.trim();
    if (clean) this.sessionId = clean.slice(0, 64);
  }

  // ------------------------------------------------------------ lifecycle

  /**
   * Create/resume the WebAudio graph from a user gesture (e.g. Board click!).
   * Safe to call multiple times. Also decodes any pre-warmed chorus WAVs.
   */
  async unlock(): Promise<void> {
    if (this.destroyed) return;
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._enabled ? this.volume : 0;
      this.masterGain.connect(comp);

      this.noiseBuffer = this.makeNoiseBuffer(this.ctx);
    }

    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    } catch {
      // Browser may still block until next gesture; stay silent cleanly.
    }
    this.unlocked = this.ctx.state === 'running';

    // Decode any raw clips that were pre-warmed before unlock().
    if (this.pendingDecodeKeys.size > 0) {
      const keys = Array.from(this.pendingDecodeKeys);
      this.pendingDecodeKeys.clear();
      for (const k of keys) {
        void this.ensureDecoded(k);
      }
    }
  }

  /** Toggle proximity voices + Bulbul chorus clips cleanly. */
  setEnabled(enabled: boolean): void {
    this._enabled = enabled;
    if (this.ctx && this.masterGain) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, t, 0.03);
    }
    if (!enabled) {
      this.stopAll();
    }
  }

  /**
   * Yield immediately when dialogue, mini-game, or mic recording opens.
   * Stops any active *ambient* proximity line (direct calls like Logbook
   * replay still work via `speakDirect`).
   */
  setPaused(paused: boolean): void {
    if (this._paused === paused) return;
    this._paused = paused;
    if (paused && this.active && !this.active.direct) {
      this.stopActivePlayback(true);
    }
  }

  /** Convenience alias for `setPaused(true)`. */
  pause(): void {
    this.setPaused(true);
  }

  /** Convenience alias for `setPaused(false)`. */
  resume(): void {
    this.setPaused(false);
  }

  /** Immediately stop any active NPC voice (both ambient and direct) and chorus tails. */
  stopAll(): void {
    this.playbackToken++;
    this.stopActivePlayback(false);
    for (const node of this.activeChorusSources) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
      } catch {
        // already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeChorusSources.clear();
  }

  /** Dispose WebAudio graph, listeners, caches, and timers cleanly. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopAll();
    this.setDuck(false);
    this.bufferCache.clear();
    this.metaCache.clear();
    this.rawCache.clear();
    this.inflightFetch.clear();
    this.inflightDecode.clear();
    this.failedUntil.clear();
    this.lastSpokeByNpc.clear();
    this.pendingDecodeKeys.clear();
    this.masterGain?.disconnect();
    this.masterGain = null;
    this.noiseBuffer = null;
    if (this.ctx) {
      const c = this.ctx;
      this.ctx = null;
      this.unlocked = false;
      void c.close().catch(() => {});
    }
  }

  // --------------------------------------------------- spatial proximity

  /**
   * Call once per animation frame with Amit's X position and nearby NPCs.
   * - Continuously updates live stereo pan + distance gain/lowpass of any
   *   currently playing ambient voice so walking past pans ear-to-ear!
   * - Schedules a new ambient `bulbul:v4-flash` clip when inside `maxRadiusPx`
   *   while respecting per-NPC cooldown (18s) and global gap (5.5s).
   */
  update(playerX: number, npcs: readonly ProximityNpcInput[], routeLang: LangCode): void {
    if (this.destroyed || !Number.isFinite(playerX)) return;

    // 1. Live ear-to-ear panning + distance attenuation on active ambient voice.
    if (this.active && !this.active.direct && this.ctx) {
      const match = npcs.find((n) => n.id === this.active?.id);
      const npcX = match ? match.x : this.active.npcX;
      this.active.npcX = npcX;
      const dist = Math.abs(npcX - playerX);
      if (dist > this.maxRadiusPx * 1.65) {
        this.stopActivePlayback(true);
      } else {
        const t = this.ctx.currentTime;
        const { pan, gain, cutoff } = this.spatialParams(npcX, playerX);
        this.active.panner.pan.setTargetAtTime(pan, t, 0.08);
        this.active.gainNode.gain.setTargetAtTime(gain, t, 0.09);
        this.active.filter.frequency.setTargetAtTime(cutoff, t, 0.12);
      }
    }

    // 2. Yield immediately when muted/disabled, paused, locked, or already speaking.
    if (!this._enabled || this._paused || !this.ctx || !this.unlocked || this.active !== null) {
      return;
    }

    const now = performance.now();
    if (now - this.lastGlobalAmbientAt < this.globalGapMs) return;

    // 3. Pick the closest eligible NPC inside maxRadiusPx.
    let chosen: ProximityNpcInput | null = null;
    let chosenText = '';
    let chosenDist = Infinity;

    for (const npc of npcs) {
      if (!npc || !Number.isFinite(npc.x)) continue;
      const dist = Math.abs(npc.x - playerX);
      if (dist > this.maxRadiusPx || dist >= chosenDist) continue;

      const lastAt = this.lastSpokeByNpc.get(npc.id) ?? -Infinity;
      if (now - lastAt < this.perNpcCooldownMs) continue;

      const text = (npc.ambientVoiceText?.trim() || npc.line?.trim() || '').slice(0, 260);
      if (!text || !isScriptCompatible(text, routeLang)) continue;

      const key = this.makeCacheKey(routeLang, npc.name, text);
      const failAt = this.failedUntil.get(key) ?? 0;
      if (now < failAt) continue;

      chosen = npc;
      chosenText = text;
      chosenDist = dist;
    }

    if (!chosen) return;

    // Stamp cooldown immediately so a slow fetch never re-triggers the same NPC next frame.
    this.lastSpokeByNpc.set(chosen.id, now);
    this.lastGlobalAmbientAt = now;
    const coach = normalizeCoachCode(chosen.coach);
    void this.playAmbientLine(chosen, chosenText, routeLang, coach, playerX);
  }

  private async playAmbientLine(
    npc: ProximityNpcInput,
    text: string,
    lang: LangCode,
    coach: CoachId,
    playerXAtStart: number,
  ): Promise<void> {
    const token = ++this.playbackToken;
    const clip = await this.getOrFetchClip(lang, npc.name, text, coach);
    if (
      !clip ||
      this.destroyed ||
      bgmGate.isMasterMuted ||
      !this._enabled ||
      this._paused ||
      !this.ctx ||
      !this.masterGain ||
      this.active !== null ||
      token !== this.playbackToken
    ) {
      return;
    }

    // Re-check player proximity wasn't invalidated? Still keep pan from initial anchor;
    // the very next update() frame glides it to Amit's current position.
    this.startPlayback(npc.id, npc.name, npc.x, text, lang, clip, playerXAtStart, false, token);
  }

  // ------------------------------------------------------- direct speech

  /**
   * Immediate one-shot voice line (mini-games, Logbook replay, TTE stamps!).
   * Works even while the world is paused (e.g. inside Logbook / mini-game modal).
   * Respects `enabled` toggle and reuses the shared `AudioBuffer` cache.
   */
  async speakDirect(
    npc: string,
    text: string,
    lang: LangCode,
    coach: CoachId | string,
    panHint = 0,
  ): Promise<boolean> {
    const clean = (text ?? '').trim().slice(0, 320);
    if (this.destroyed || !this._enabled || bgmGate.isMasterMuted || !clean || !isScriptCompatible(clean, lang)) {
      return false;
    }
    if (!this.ctx) {
      await this.unlock();
    } else if (this.ctx.state === 'suspended') {
      try {
        const ctx = this.ctx;
        await ctx.resume();
        this.unlocked = (ctx.state as AudioContextState) === 'running';
      } catch {
        // continue gracefully — caller gets false if buffer can't start
      }
    }

    // Interrupt any currently playing voice cleanly so direct playback is crisp.
    this.stopActivePlayback(true);
    const token = ++this.playbackToken;
    const coachCode = normalizeCoachCode(coach);
    const clip = await this.getOrFetchClip(lang, npc, clean, coachCode);
    if (
      !clip ||
      this.destroyed ||
      bgmGate.isMasterMuted ||
      !this._enabled ||
      !this.ctx ||
      !this.masterGain ||
      token !== this.playbackToken
    ) {
      return false;
    }

    const fakePlayerX = 0;
    const fakeNpcX = clamp(panHint, -1, 1) * this.panSpreadPx;
    this.startPlayback(`direct:${normalizeNpcKey(npc)}`, npc, fakeNpcX, clean, lang, clip, fakePlayerX, true, token);
    return true;
  }

  private startPlayback(
    id: string,
    npc: string,
    npcX: number,
    text: string,
    lang: LangCode,
    clip: CachedClip,
    playerX: number,
    direct: boolean,
    token: number,
  ): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const src = ctx.createBufferSource();
    src.buffer = clip.buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const gainNode = ctx.createGain();
    const panner = ctx.createStereoPanner();

    const spatial = direct
      ? {
          pan: clamp((npcX - playerX) / this.panSpreadPx, -1, 1),
          gain: 1.0,
          cutoff: 12000,
        }
      : this.spatialParams(npcX, playerX);

    filter.frequency.value = spatial.cutoff;
    gainNode.gain.value = spatial.gain;
    panner.pan.value = spatial.pan;

    src.connect(filter).connect(gainNode).connect(panner).connect(master);

    const record: ActivePlayback = {
      id,
      npc,
      npcX,
      direct,
      sourceNode: src,
      gainNode,
      panner,
      filter,
      token,
    };
    this.active = record;
    this.setDuck(true);
    this.onSpeakStart?.({
      npc,
      text,
      lang,
      pan: spatial.pan,
      direct,
      source: clip.source,
      speakerUsed: clip.speakerUsed,
    });

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gainNode.disconnect();
        panner.disconnect();
      } catch {
        // already disconnected
      }
      if (this.active?.token === token) {
        this.active = null;
        this.setDuck(false);
        this.onSpeakEnd?.();
      }
    };

    try {
      src.start();
    } catch {
      this.active = null;
      this.setDuck(false);
      this.onSpeakEnd?.();
    }
  }

  private stopActivePlayback(emitEnd: boolean): void {
    const cur = this.active;
    if (!cur) return;
    this.active = null;
    cur.sourceNode.onended = null;

    if (this.ctx) {
      const t = this.ctx.currentTime;
      try {
        cur.gainNode.gain.cancelScheduledValues(t);
        cur.gainNode.gain.setValueAtTime(cur.gainNode.gain.value, t);
        cur.gainNode.gain.linearRampToValueAtTime(0.0001, t + 0.04);
        cur.sourceNode.stop(t + 0.045);
      } catch {
        try {
          cur.sourceNode.stop();
        } catch {
          // already stopped
        }
      }
      window.setTimeout(() => {
        try {
          cur.sourceNode.disconnect();
          cur.filter.disconnect();
          cur.gainNode.disconnect();
          cur.panner.disconnect();
        } catch {
          // ignore
        }
      }, 65);
    }

    this.setDuck(false);
    if (emitEnd) this.onSpeakEnd?.();
  }

  private spatialParams(npcX: number, playerX: number): { pan: number; gain: number; cutoff: number } {
    const pan = clamp((npcX - playerX) / this.panSpreadPx, -1, 1);
    const norm = clamp(Math.abs(npcX - playerX) / this.maxRadiusPx, 0, 1);
    const gain = clamp(1 - norm * norm * 0.72, 0.22, 1);
    const cutoff = lerp(10_500, 2_700, norm);
    return { pan, gain, cutoff };
  }

  private setDuck(active: boolean): void {
    if (this.duckActive === active) return;
    this.duckActive = active;
    this.onDuck?.(active);
  }

  // --------------------------------------------------- 0ms wah-wah chorus

  /**
   * Pre-warm native-script Bulbul reaction clips at Route Select so winning a
   * Rhyme Clash or landing an Epiphany Snap erupts in **0ms**!
   * Safe to invoke before `unlock()` — bytes are fetched once and decoded on unlock.
   */
  async prewarmChorus(lang: LangCode, coach: CoachId | string): Promise<void> {
    if (this.destroyed) return;
    const coachCode = normalizeCoachCode(coach);
    const key = `${lang}|${coachCode}`;
    this.prewarmedLang = lang;
    this.prewarmedCoach = coachCode;
    if (this.prewarmedForKey === key) return;
    this.prewarmedForKey = key;

    const defs = CHORUS_CLIPS[lang] ?? CHORUS_CLIPS['en-IN'];
    const kinds: ChorusKind[] = ['cheer', 'laugh', 'gasp', 'snap'];
    await Promise.allSettled(
      kinds.map(async (kind) => {
        const def = defs[kind];
        const cacheKey = this.makeCacheKey(lang, def.npc, def.text);
        if (this.ctx) {
          await this.getOrFetchClip(lang, def.npc, def.text, coachCode);
        } else {
          const raw = await this.fetchRawClip(lang, def.npc, def.text, coachCode, cacheKey);
          if (raw) this.pendingDecodeKeys.add(cacheKey);
        }
      }),
    );
  }

  /**
   * 0ms synchronous multi-layered *Wah-Wah!* bogie chorus eruption:
   * - Procedural crowd reaction (hand-claps, warm ascending brass chord,
   *   playful tabla tap, crisp finger snap + chime) fires IMMEDIATELY.
   * - Layers any pre-warmed native-script Bulbul reaction clip right on top!
   */
  playChorus(kind: ChorusKind): void {
    if (this.destroyed || !this._enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const ctx = this.ctx;
    const dest = this.masterGain;
    const t = ctx.currentTime;

    // Layer 1: 0ms procedural crowd reaction.
    switch (kind) {
      case 'cheer':
        this.synthCheer(ctx, dest, t);
        break;
      case 'laugh':
        this.synthLaugh(ctx, dest, t);
        break;
      case 'gasp':
        this.synthGasp(ctx, dest, t);
        break;
      case 'snap':
        this.synthSnap(ctx, dest, t);
        break;
    }

    // Layer 2: 0ms pre-warmed Bulbul native-script reaction clip (if cached & decoded).
    const defs = CHORUS_CLIPS[this.prewarmedLang] ?? CHORUS_CLIPS['en-IN'];
    const def = defs[kind];
    const cacheKey = this.makeCacheKey(this.prewarmedLang, def.npc, def.text);
    const buffer = this.bufferCache.get(cacheKey);
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const g = ctx.createGain();
      g.gain.value = kind === 'snap' ? 0.78 : 0.92;
      const panner = ctx.createStereoPanner();
      panner.pan.value = def.pan;
      src.connect(g).connect(panner).connect(dest);
      this.activeChorusSources.add(src);
      src.onended = () => {
        this.activeChorusSources.delete(src);
        try {
          src.disconnect();
          g.disconnect();
          panner.disconnect();
        } catch {
          // ignore
        }
      };
      try {
        src.start(t + 0.02);
      } catch {
        this.activeChorusSources.delete(src);
      }
    } else if (this.rawCache.has(cacheKey)) {
      // Kick off silent decode so the next trigger hits in 0ms.
      void this.ensureDecoded(cacheKey);
    } else {
      // Lazy background warm for future plays without stalling this burst.
      void this.getOrFetchClip(this.prewarmedLang, def.npc, def.text, this.prewarmedCoach);
    }
  }

  private synthCheer(ctx: AudioContext, dest: AudioNode, t: number): void {
    // 1) Stereo-spread staggered bogie hand-claps.
    const claps: Array<[number, number, number, number]> = [
      [0.0, -0.62, 1250, 0.2],
      [0.04, 0.55, 1490, 0.22],
      [0.085, -0.22, 1120, 0.18],
      [0.135, 0.72, 1710, 0.19],
      [0.19, -0.45, 1340, 0.2],
      [0.255, 0.22, 1180, 0.22],
      [0.33, -0.1, 1420, 0.16],
    ];
    for (const [offset, pan, freq, level] of claps) {
      this.spawnNoiseBurst(ctx, dest, t + offset, 0.09, freq, 1.35, level, pan);
    }

    // 2) Warm ascending brass / harmonium C-major chord swell.
    const notes: Array<[number, number, number]> = [
      [0.0, 261.63, 0.06],
      [0.05, 329.63, 0.06],
      [0.1, 392.0, 0.07],
      [0.16, 523.25, 0.075],
      [0.22, 659.25, 0.055],
    ];
    for (const [offset, freq, amp] of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t + offset);
      lp.frequency.exponentialRampToValueAtTime(2200, t + offset + 0.18);
      lp.frequency.exponentialRampToValueAtTime(1100, t + offset + 0.75);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.8);
      osc.connect(lp).connect(g).connect(dest);
      this.trackOsc(osc, t + offset, t + offset + 0.84, () => {
        lp.disconnect();
        g.disconnect();
      });
    }

    // 3) Playful tabla double-tap (dha-dhin!).
    this.spawnTablaTap(ctx, dest, t + 0.02, 165, 108, 0.24);
    this.spawnTablaTap(ctx, dest, t + 0.18, 196, 138, 0.2);
  }

  private synthLaugh(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Playful bouncing chuckle cadence (warm pitched pops + tabla bounce + claps).
    const pops: Array<[number, number, number]> = [
      [0.0, 340, -0.25],
      [0.11, 410, 0.22],
      [0.22, 365, -0.15],
      [0.34, 465, 0.3],
    ];
    for (const [offset, freq, pan] of pops) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.88, t + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + offset + 0.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + offset + 0.1);
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.linearRampToValueAtTime(0.11, t + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.12);
      osc.connect(g).connect(panner).connect(dest);
      this.trackOsc(osc, t + offset, t + offset + 0.14, () => {
        g.disconnect();
        panner.disconnect();
      });
    }
    this.spawnNoiseBurst(ctx, dest, t + 0.08, 0.08, 1380, 1.4, 0.14, -0.35);
    this.spawnNoiseBurst(ctx, dest, t + 0.2, 0.08, 1520, 1.4, 0.15, 0.38);
    this.spawnTablaTap(ctx, dest, t + 0.04, 180, 125, 0.18);
  }

  private synthGasp(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Dramatic comic inhale noise sweep.
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      bp.frequency.setValueAtTime(580, t);
      bp.frequency.exponentialRampToValueAtTime(1950, t + 0.19);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      src.connect(bp).connect(g).connect(dest);
      this.activeChorusSources.add(src);
      src.onended = () => {
        this.activeChorusSources.delete(src);
        try {
          src.disconnect();
          bp.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(t, Math.random() * 0.5);
      src.stop(t + 0.28);
    }

    // Eyebrow-raise pitch glide + comic low tabla "dhak!".
    const slide = ctx.createOscillator();
    slide.type = 'triangle';
    slide.frequency.setValueAtTime(210, t);
    slide.frequency.exponentialRampToValueAtTime(495, t + 0.17);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.12, t + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    slide.connect(sg).connect(dest);
    this.trackOsc(slide, t, t + 0.26, () => sg.disconnect());

    this.spawnTablaTap(ctx, dest, t + 0.05, 132, 62, 0.22);
  }

  private synthSnap(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Crisp finger-snap pop.
    this.spawnNoiseBurst(ctx, dest, t, 0.05, 2400, 3.2, 0.36, 0);

    // Warm golden Epiphany chime arpeggio (D5 · F#5 · A5 · D6).
    const chime: Array<[number, number, number, number]> = [
      [0.015, 587.33, 0.1, 0.5],
      [0.06, 739.99, 0.085, 0.54],
      [0.105, 880.0, 0.08, 0.58],
      [0.15, 1174.66, 0.06, 0.68],
    ];
    for (const [offset, freq, amp, dur] of chime) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);
      osc.connect(g).connect(dest);
      this.trackOsc(osc, t + offset, t + offset + dur + 0.03, () => g.disconnect());
    }
    // Tiny confirming tabla accent.
    this.spawnTablaTap(ctx, dest, t + 0.01, 210, 145, 0.13);
  }

  private spawnTablaTap(
    ctx: AudioContext,
    dest: AudioNode,
    at: number,
    fStart: number,
    fEnd: number,
    level: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), at + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    osc.connect(g).connect(dest);
    this.trackOsc(osc, at, at + 0.24, () => g.disconnect());
  }

  private spawnNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    at: number,
    dur: number,
    freq: number,
    q: number,
    level: number,
    pan: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);

    src.connect(bp).connect(g).connect(panner).connect(dest);
    this.activeChorusSources.add(src);
    src.onended = () => {
      this.activeChorusSources.delete(src);
      try {
        src.disconnect();
        bp.disconnect();
        g.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(at, Math.random() * 1.1);
    src.stop(at + dur + 0.02);
  }

  private trackOsc(
    osc: OscillatorNode,
    startAt: number,
    stopAt: number,
    cleanup: () => void,
  ): void {
    this.activeChorusSources.add(osc);
    osc.onended = () => {
      this.activeChorusSources.delete(osc);
      try {
        osc.disconnect();
        cleanup();
      } catch {
        // ignore
      }
    };
    osc.start(startAt);
    osc.stop(stopAt);
  }

  // ------------------------------------------------ caching & HTTP dedup

  private makeCacheKey(lang: LangCode, npc: string, text: string): string {
    return `${lang}|${normalizeNpcKey(npc)}|${text.trim()}`;
  }

  private async getOrFetchClip(
    lang: LangCode,
    npc: string,
    text: string,
    coach: CoachId,
  ): Promise<CachedClip | null> {
    const key = this.makeCacheKey(lang, npc, text);
    const cachedBuf = this.bufferCache.get(key);
    if (cachedBuf) {
      const meta = this.metaCache.get(key);
      return { buffer: cachedBuf, source: meta?.source, speakerUsed: meta?.speakerUsed };
    }

    if (this.rawCache.has(key)) {
      return this.ensureDecoded(key);
    }

    const raw = await this.fetchRawClip(lang, npc, text, coach, key);
    if (!raw || !this.ctx) return null;
    return this.ensureDecoded(key);
  }

  private fetchRawClip(
    lang: LangCode,
    npc: string,
    text: string,
    coach: CoachId,
    key: string,
  ): Promise<RawCachedClip | null> {
    const existingRaw = this.rawCache.get(key);
    if (existingRaw) return Promise.resolve(existingRaw);

    const existingFlight = this.inflightFetch.get(key);
    if (existingFlight) return existingFlight;

    const failAt = this.failedUntil.get(key) ?? 0;
    if (performance.now() < failAt) return Promise.resolve(null);

    const promise = (async (): Promise<RawCachedClip | null> => {
      try {
        const res = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
          body: JSON.stringify({
            kind: 'speak',
            text,
            lang,
            npc,
            coach,
            sessionId: this.sessionId,
          }),
        });
        if (!res.ok) {
          this.failedUntil.set(key, performance.now() + FAILURE_COOLDOWN_MS);
          return null;
        }
        const data = (await res.json()) as SpeakApiResponse;
        const url = data?.audioUrl;
        if (!url || typeof url !== 'string') {
          this.failedUntil.set(key, performance.now() + FAILURE_COOLDOWN_MS);
          return null;
        }

        let bytes: ArrayBuffer | null = null;
        if (url.startsWith('data:')) {
          bytes = decodeDataUrlToBytes(url);
        } else {
          const audioRes = await fetch(url);
          if (audioRes.ok) bytes = await audioRes.arrayBuffer();
        }
        if (!bytes || bytes.byteLength < 44) {
          this.failedUntil.set(key, performance.now() + FAILURE_COOLDOWN_MS);
          return null;
        }

        const clip: RawCachedClip = {
          bytes,
          source: data.source,
          speakerUsed: data.speakerUsed,
        };
        this.rawCache.set(key, clip);
        return clip;
      } catch {
        this.failedUntil.set(key, performance.now() + FAILURE_COOLDOWN_MS);
        return null;
      } finally {
        this.inflightFetch.delete(key);
      }
    })();

    this.inflightFetch.set(key, promise);
    return promise;
  }

  private ensureDecoded(key: string): Promise<CachedClip | null> {
    const cachedBuf = this.bufferCache.get(key);
    if (cachedBuf) {
      const meta = this.metaCache.get(key);
      return Promise.resolve({ buffer: cachedBuf, source: meta?.source, speakerUsed: meta?.speakerUsed });
    }

    const existingDecode = this.inflightDecode.get(key);
    if (existingDecode) return existingDecode;

    const raw = this.rawCache.get(key);
    const ctx = this.ctx;
    if (!raw || !ctx) return Promise.resolve(null);

    const promise = (async (): Promise<CachedClip | null> => {
      try {
        // Always slice() before decodeAudioData because WebAudio detaches the passed buffer.
        const decoded = await ctx.decodeAudioData(raw.bytes.slice(0));
        this.bufferCache.set(key, decoded);
        this.metaCache.set(key, { source: raw.source, speakerUsed: raw.speakerUsed });
        this.rawCache.delete(key);
        return { buffer: decoded, source: raw.source, speakerUsed: raw.speakerUsed };
      } catch {
        this.rawCache.delete(key);
        this.failedUntil.set(key, performance.now() + FAILURE_COOLDOWN_MS);
        return null;
      } finally {
        this.inflightDecode.delete(key);
      }
    })();

    this.inflightDecode.set(key, promise);
    return promise;
  }

  private makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.65 + white * 0.35;
      data[i] = last * 1.85;
    }
    return buffer;
  }
}

// ===========================================================================
// BogieChatterBed — Zero-"Shanti" Multilingual Overlapping Train Ambience
// ===========================================================================

export interface ChatterLine {
  lang: LangCode;
  npc: string;
  text: string;
  /** Optional origin tag ('seed' | 'ai') for telemetry/debug. */
  origin?: 'seed' | 'ai';
}

export interface BogieChatterOptions {
  /** Speak endpoint URL (default: '/api/turn'). */
  endpoint?: string;
  /** Session ID forwarded to /api/turn. */
  sessionId?: string;
  /** Initial enabled state (default: true). */
  enabled?: boolean;
  /** Initial coach acoustic density profile (default: 'S2'). */
  coach?: CoachId | string;
  /** Initial route language weighted ~60% in the mix (default: 'kn-IN'). */
  routeLang?: LangCode;
  /** Crowd intensity multiplier 0..1.5 (default: 1.0 = authentic zero-shanti). */
  density?: number;
  /** Hard cap on unique Bulbul TTS fetches per session (default: 12 ≈ ₹0.15–₹0.30). */
  maxUniqueFetches?: number;
  /** Include pan-India fellow-passenger languages alongside route language (default: true). */
  multilingualMix?: boolean;
  /** Optional shared AudioContext; creates its own inside unlock() when omitted. */
  audioContext?: AudioContext;
  /** Optional callback when a distant chatter line or PA announcement starts. */
  onChatterPlay?: (info: { lang: LangCode; npc: string; text: string; pan: number; isPa: boolean }) => void;
}

interface CoachChatterProfile {
  gain: number;
  minGapMs: number;
  maxGapMs: number;
  maxConcurrent: number;
  lowpassHz: number;
  paChance: number;
}

const COACH_CHATTER_PROFILES: Record<CoachId, CoachChatterProfile> = {
  A1:       { gain: 0.085, minGapMs: 7500, maxGapMs: 14000, maxConcurrent: 1, lowpassHz: 1850, paChance: 0.12 },
  B2:       { gain: 0.145, minGapMs: 4200, maxGapMs: 8800,  maxConcurrent: 2, lowpassHz: 2150, paChance: 0.18 },
  S2:       { gain: 0.225, minGapMs: 1800, maxGapMs: 4800,  maxConcurrent: 2, lowpassHz: 2450, paChance: 0.24 },
  PC:       { gain: 0.245, minGapMs: 1500, maxGapMs: 4200,  maxConcurrent: 2, lowpassHz: 2600, paChance: 0.22 },
  PLATFORM: { gain: 0.28,  minGapMs: 1200, maxGapMs: 3200,  maxConcurrent: 3, lowpassHz: 2900, paChance: 0.35 },
};

/** Authentic native-script everyday Indian train chatter across all 10 regional languages. */
export const MULTILINGUAL_TRAIN_CHATTER: Readonly<Record<Exclude<LangCode, 'en-IN'>, readonly Omit<ChatterLine, 'lang' | 'origin'>[]>> = {
  'kn-IN': [
    { npc: 'Uncle', text: 'ಮುಂದಿನ ಸ್ಟೇಷನ್ ಯಾವುದು, ಗೊತ್ತಾ?' },
    { npc: 'Grandmother Ajji', text: 'ಕಿಟಕಿ ಸ್ವಲ್ಪ ಮುಚ್ಚಿ, ಗಾಳಿ ಜೋರಾಗಿದೆ.' },
    { npc: 'Card Squad', text: 'ಇನ್ನೊಂದು ರೌಂಡ್ ಆಡೋಣ ಬಾ!' },
    { npc: 'Chai Wallah', text: 'ಬಿಸಿ ಚಹಾ! ಕಾಫಿ! ಸಮೋಸ!' },
    { npc: 'Tolly Cinema Buff', text: 'ಟಿಕೆಟ್ ಚೆಕರ್ ಬರ್ತಿದ್ದಾರೆ, ಹುಷಾರು!' },
    { npc: 'Snack Aunty', text: 'ಚಳಿ ಜೋರಾಗಿದೆ, ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ ಕುಡಿಯೋಣ.' },
  ],
  'hi-IN': [
    { npc: 'Sardarji Uncle', text: 'अरे भाई, थोड़ा आगे खिसको ना!' },
    { npc: 'Head Cook', text: 'गरम समोसा, कटलेट, वेज बिरयानी!' },
    { npc: 'Charging Raja', text: 'भैया, चार्जर बस पाँच मिनट देना!' },
    { npc: 'Snack Aunty', text: 'ट्रेन आज दस मिनट लेट चल रही है।' },
    { npc: 'Card Squad', text: 'अरे! टीटी आ रहा है, टिकट निकालो!' },
    { npc: 'Uncle', text: 'सामान ऊपर रख दो भाई, पैर नहीं लगेंगे।' },
  ],
  'ta-IN': [
    { npc: 'Card Squad', text: 'அண்ணா, அடுத்த ஸ்டேஷன் எப்போ வரும்?' },
    { npc: 'Grandmother Ajji', text: 'சூடான ஃபில்டர் காபி கிடைக்குமா?' },
    { npc: 'Uncle', text: 'ஜன்னல் ஓரம் செம காத்து வருது!' },
    { npc: 'Tolly Cinema Buff', text: 'மேட்ச் ஸ்கோர் என்ன ஆச்சுப்பா?' },
    { npc: 'Snack Aunty', text: 'சூடான மெது வடை வாங்கலாமா?' },
  ],
  'te-IN': [
    { npc: 'Tolly Cinema Buff', text: 'బాస్, క్లైమాక్స్ సీన్ అదిరిపోయింది!' },
    { npc: 'Snack Aunty', text: 'వేడి వేడి మిర్చి బజ్జీ ఉందా?' },
    { npc: 'Uncle', text: 'మన సీటు కిటికీ దగ్గరే ఉంది.' },
    { npc: 'Card Squad', text: 'టికెట్లు రెడీగా ఉంచుకోండి, టీటీ వస్తున్నారు!' },
    { npc: 'Grandmother Ajji', text: 'కాస్త తలుపు వేయండి, దుమ్ము వస్తోంది.' },
  ],
  'mr-IN': [
    { npc: 'Snack Aunty', text: 'अहो, गरमागरम वडापाव घ्या!' },
    { npc: 'Uncle', text: 'पुढचं स्टेशन आलं का हो?' },
    { npc: 'Card Squad', text: 'अरे, थोडं पाणी देशील का?' },
    { npc: 'Charging Raja', text: 'घाटातला पाऊस किती मस्त दिसतोय!' },
    { npc: 'Grandmother Ajji', text: 'डब्यात थोडं चिवडा खा, छान आहे.' },
  ],
  'bn-IN': [
    { npc: 'Bengali Literary Didi', text: 'একটু চা হবে? ঝালমুড়িটা দারুণ!' },
    { npc: 'Uncle', text: 'দাদা, জানলাটা একটু খুলবেন?' },
    { npc: 'Card Squad', text: 'এই গল্পটা আগে শোনো!' },
    { npc: 'Snack Aunty', text: 'সিনেমার গানটা খুব ভালো ছিল!' },
    { npc: 'Grandmother Ajji', text: 'টিফিনটা খুলে নাও, ঠান্ডা হয়ে যাবে।' },
  ],
  'ml-IN': [
    { npc: 'Uncle', text: 'ചേട്ടാ, ഒരു ചൂട് ചായ തരാമോ?' },
    { npc: 'Snack Aunty', text: 'പുറത്ത് നല്ല മഴ പെയ്യുന്നുണ്ട്!' },
    { npc: 'Card Squad', text: 'ചേട്ടാ, ചൂട് പഴംപൊരി കിട്ടുമോ?' },
    { npc: 'Grandmother Ajji', text: 'അടുത്ത സ്റ്റോപ്പ് എത്ര ദൂരമുണ്ട്?' },
  ],
  'gu-IN': [
    { npc: 'Snack Aunty', text: 'અરે લો, થોડાં થેપલાં ને ખાખરા લો!' },
    { npc: 'Uncle', text: 'આગળનું સ્ટેશન કેટલું દૂર છે?' },
    { npc: 'Card Squad', text: 'ભાઈ, બારી પાસે બહુ સરસ પવન આવે છે!' },
    { npc: 'Grandmother Ajji', text: 'ચાલો, ગરમ ચા પીને વાત કરીએ.' },
  ],
  'pa-IN': [
    { npc: 'Sardarji Uncle', text: 'ਓਏ ਭਾਜੀ, ਕੁੱਲ੍ਹੜ ਚਾਹ ਮੰਗਵਾਓ!' },
    { npc: 'Card Squad', text: 'ਆਜੋ ਜੀ, ਗਰਮ ਪਰੌਂਠੇ ਖਾਓ!' },
    { npc: 'Snack Aunty', text: 'ਕਿਆ ਬਾਤ ਐ ਜੀ, ਬਾਹਰ ਮੌਸਮ ਬੜਾ ਵਧੀਆ!' },
    { npc: 'Uncle', text: 'ਅਗਲਾ ਸਟੇਸ਼ਨ ਕਿੰਨੀ ਦੇਰ ਬਾਅਦ ਆਊਗਾ?' },
  ],
  'od-IN': [
    { npc: 'Uncle', text: 'ଭାଇ, ଆଗ ଷ୍ଟେସନ୍ କେବେ ଆସିବ?' },
    { npc: 'Snack Aunty', text: 'ଟିକେ ଚାହା ଆଉ ବିସ୍କୁଟ ଦିଅନ୍ତୁ।' },
    { npc: 'Card Squad', text: 'ଆଜି ଝରକା ପାଖରେ ଭାରି ଭଲ ପବନ!' },
    { npc: 'Grandmother Ajji', text: 'ସମସ୍ତେ ମିଶି ଜଳଖିଆ ଖାଇବା!' },
  ],
};

/** Build a station-aware Indian Railways PA announcement in native script (safe for Bulbul). */
export function buildPaAnnouncement(
  lang: LangCode,
  stationName?: string,
  trainName?: string,
): string {
  const st = (stationName ?? '').trim().slice(0, 40);
  if (!st) return PA_ANNOUNCEMENTS[lang] ?? PA_ANNOUNCEMENTS['hi-IN'];
  const tr = (trainName ?? '').trim().slice(0, 40);
  const trNote = tr ? ` ${tr}` : '';
  switch (lang) {
    case 'kn-IN':
      return `ಪ್ರಯಾಣಿಕರ ಗಮನಕ್ಕೆ.${trNote || ' ಸ್ವರ್ಣ ವನ ಎಕ್ಸ್‌ಪ್ರೆಸ್'} ಮುಂದಿನ ನಿಲ್ದಾಣ ${st} ತಲುಪುತ್ತಿದೆ.`;
    case 'hi-IN':
      return `यात्रीगण कृपया ध्यान दें।${trNote || ' स्वर्ण वन एक्सप्रेस'} अगला स्टेशन ${st} पहुँच रही है।`;
    case 'ta-IN':
      return `பயணிகளின் கவனத்திற்கு.${trNote || ' ஸ்வர்ண வன எக்ஸ்பிரஸ்'} அடுத்த நிறுத்தம் ${st} வந்து சேரும்.`;
    case 'te-IN':
      return `ప్రయాణికుల గమనికకు.${trNote || ' స్వర్ణ వన ఎక్స్‌ప్రెస్'} తదుపరి స్టేషన్ ${st} కు చేరుకుంటోంది.`;
    case 'mr-IN':
      return `प्रवाशांनी कृपया लक्ष द्यावे.${trNote || ' स्वर्ण वन एक्सप्रेस'} पुढचे स्टेशन ${st} येथे येत आहे.`;
    case 'bn-IN':
      return `যাত্রীসাধারণের দৃষ্টি আকর্ষণ করছি।${trNote || ' স্বর্ণ বন এক্সপ্রেস'} পরবর্তী স্টেশন ${st} পৌঁছাবে।`;
    case 'ml-IN':
      return `യാത്രക്കാരുടെ ശ്രദ്ധയ്ക്ക്.${trNote || ' സ്വർണ്ണ വന എക്സ്പ്രസ്'} അടുത്ത സ്റ്റേഷൻ ${st} എത്തുന്നതാണ്.`;
    case 'gu-IN':
      return `યાત્રિકોએ ધ્યાન આપવું.${trNote || ' સ્વર્ણ વન એક્સપ્રેસ'} આગળનું સ્ટેશન ${st} આવી રહ્યું છે.`;
    case 'pa-IN':
      return `ਯਾਤਰੀਆਂ ਦਾ ਧ્યાਨ ਦਿਓ ਜੀ।${trNote || ' ਸਵਰਣ ਵਨ ਐਕਸਪ੍ਰੈਸ'} ਅਗਲਾ ਸਟੇਸ਼ਨ ${st} ਪਹੁੰਚ ਰਹੀ ਹੈ।`;
    case 'od-IN':
      return `ଯାତ୍ରୀମାନେ ଦୟାକରି ଧ୍ୟାନ ଦିଅନ୍ତୁ।${trNote || ' ସ୍ଵର୍ଣ୍ଣ ବନ ଏକ୍ସପ୍ରେସ୍'} ପରବର୍ତ୍ତୀ ଷ୍ଟେସନ୍ ${st} ପହଞ୍ଚୁଛି।`;
    default:
      return `May I have your attention please.${trNote || ' Swarna Vana Express'} is now approaching ${st}.`;
  }
}

/** Native-script Indian Railways station PA announcements (routed through megaphone bandpass). */
export const PA_ANNOUNCEMENTS: Readonly<Record<LangCode, string>> = {
  'kn-IN': 'ಪ್ರಯಾಣಿಕರ ಗಮನಕ್ಕೆ. ಸ್ವರ್ಣ ವನ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಮುಂದಿನ ನಿಲ್ದಾಣಕ್ಕೆ ಬರುತ್ತಿದೆ.',
  'hi-IN': 'यात्रीगण कृपया ध्यान दें। स्वर्ण वन एक्सप्रेस प्लेटफॉर्म संख्या दो पर आ रही है।',
  'ta-IN': 'பயணிகளின் கவனத்திற்கு. ஸ்வர்ண வன எக்ஸ்பிரஸ் விரைவில் வந்து சேரும்.',
  'te-IN': 'ప్రయాణికుల గమనికకు. స్వర్ణ వన ఎక్స్‌ప్రెస్ ప్లాట్‌ఫారమ్ రెండుపైకి వస్తోంది.',
  'mr-IN': 'प्रवाशांनी कृपया लक्ष द्यावे. स्वर्ण वन एक्सप्रेस प्लॅटफॉर्म क्रमांक दोनवर येत आहे.',
  'bn-IN': 'যাত্রীসাধারণের দৃষ্টি আকর্ষণ করছি। স্বর্ণ বন এক্সপ্রেস শীঘ্রই পৌঁছাবে।',
  'ml-IN': 'യാത്രക്കാരുടെ ശ്രദ്ധയ്ക്ക്. സ്വർണ്ണ വന എക്സ്പ്രസ് ഉടൻ എത്തുന്നതാണ്.',
  'gu-IN': 'યાત્રિકોએ ધ્યાન આપવું. સ્વર્ણ વન એક્સપ્રેસ પ્લેટફોર્મ બે પર આવી રહી છે.',
  'pa-IN': 'ਯਾਤਰੀਆਂ ਦਾ ਧਿਆਨ ਦਿਓ ਜੀ। ਸਵਰਣ ਵਨ ਐਕਸਪ੍ਰੈਸ ਜਲਦੀ ਪਹੁੰਚ ਰਹੀ ਹੈ।',
  'od-IN': 'ଯାତ୍ରୀମାନେ ଦୟାକରି ଧ୍ୟାନ ଦିଅନ୍ତୁ। ସ୍ଵର୍ଣ୍ଣ ବନ ଏକ୍ସପ୍ରେସ୍ ପହଞ୍ଚୁଛି।',
  'en-IN': 'May I have your attention please. Swarna Vana Express is arriving on Platform two.',
};

const ALL_INDIC_LANGS = Object.keys(MULTILINGUAL_TRAIN_CHATTER) as Array<Exclude<LangCode, 'en-IN'>>;
const AMBIENT_RETRY_COOLDOWN_MS = 5 * 60 * 1000;
const PA_MIN_GAP_MS = 38_000;

interface ActiveChatterVoice {
  source: AudioBufferSourceNode;
  cleanup: () => void;
  isPa: boolean;
}

/** Extract clean native-script snippets from mixed narration lines returned by /api/turn ambient. */
function extractNativeSnippet(raw: string, lang: LangCode): string | null {
  const clean = raw.trim();
  if (!clean) return null;
  if (isScriptCompatible(clean, lang)) return clean.slice(0, 140);
  // Check quoted phrases first (e.g. `A bay over someone laughs: "ಬಿಸಿ ಚಹಾ!"`)
  const quoted = clean.match(/[“"']([^“”"']{4,120})[”"']/g) ?? [];
  for (const q of quoted) {
    const inner = q.slice(1, -1).trim();
    if (isScriptCompatible(inner, lang)) return inner;
  }
  return null;
}

/**
 * Background zero-"shanti" overlapping Indian express chatter bed:
 * - Mixes ~60% route language + ~40% fellow-passenger languages from across India.
 * - Accepts live AI-generated native lines (`feedAiLine` / `warmAiChatter`).
 * - Hard credit cap (`maxUniqueFetches = 12`): once cached, loops forever at ₹0
 *   with randomized stereo ear panning, gentle pitch/speed variation, and
 *   coach-aware crowd density (A1 quiet ↔ S2 bustling ↔ PLATFORM bazaar).
 * - Megaphone PA mode (`playPaAnnouncement`): two-tone Indian Railways chime +
 *   400 Hz–2.8 kHz bandpass + soft saturation + 170ms station-roof echo!
 */
export class BogieChatterBed {
  private ctx: AudioContext | null = null;
  private ownsCtx = false;
  private bedBus: GainNode | null = null;
  private paBus: GainNode | null = null;

  private readonly endpoint: string;
  private sessionId: string;
  private _enabled: boolean;
  private _paused = false;
  private foregroundSpeaking = false;
  private running = false;
  private destroyed = false;

  private coachKey: CoachId;
  private profile: CoachChatterProfile;
  private routeLang: LangCode;
  private stationName = '';
  private trainName = '';
  private density: number;
  private readonly maxUniqueFetches: number;
  private readonly multilingualMix: boolean;
  private readonly onChatterPlay?: BogieChatterOptions['onChatterPlay'];

  private readonly pool: ChatterLine[] = [];
  private readonly poolKeys = new Set<string>();
  private readonly warmedAiRoutes = new Set<string>();

  private readonly bufferCache = new Map<string, AudioBuffer>();
  private readonly inflight = new Map<string, Promise<AudioBuffer | null>>();
  private readonly skipUntil = new Map<string, number>();
  private fetchedKeys = new Set<string>();

  private readonly activeVoices = new Set<ActiveChatterVoice>();
  private nextTickTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPan = 0.4;
  private lastLineKey = '';
  private lastPaAt = -Infinity;

  constructor(options: BogieChatterOptions = {}) {
    this.endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
    this.sessionId = options.sessionId ?? `sve-bg-${Math.random().toString(36).slice(2, 10)}`;
    this._enabled = options.enabled ?? true;
    this.coachKey = normalizeCoachCode(options.coach);
    this.profile = COACH_CHATTER_PROFILES[this.coachKey];
    this.routeLang = options.routeLang ?? 'kn-IN';
    this.density = clamp(options.density ?? 1, 0, 1.5);
    this.maxUniqueFetches = Math.max(0, Math.floor(options.maxUniqueFetches ?? 12));
    this.multilingualMix = options.multilingualMix ?? true;
    this.onChatterPlay = options.onChatterPlay;

    if (options.audioContext) {
      this.ctx = options.audioContext;
      this.ownsCtx = false;
      this.buildBuses();
    }

    this.seedPoolForRoute(this.routeLang);
  }

  // -------------------------------------------------------------- getters

  get isRunning(): boolean { return this.running; }
  get isEnabled(): boolean { return this._enabled; }
  get isPaused(): boolean { return this._paused; }
  get coach(): CoachId { return this.coachKey; }
  get uniqueFetchesUsed(): number { return this.fetchedKeys.size; }
  get cachedClipCount(): number { return this.bufferCache.size; }
  get poolSize(): number { return this.pool.length; }

  // ------------------------------------------------------------ lifecycle

  /** Create/resume AudioContext from a user gesture and begin background chatter. */
  async unlock(): Promise<void> {
    if (this.destroyed) return;
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ownsCtx = true;
      this.buildBuses();
    }
    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    } catch {
      // stays quiet until next gesture
    }
    this.start();
  }

  /** Start the randomized overlapping chatter scheduler (no-op if no AudioContext yet). */
  start(): void {
    if (this.destroyed || this.running || !this.ctx) return;
    this.running = true;
    this.applyBusGains(0.25);
    this.scheduleNext(900 + Math.random() * 1400);
  }

  /** Pause scheduler and silence active chatter voices (keeps cached buffers warm!). */
  stop(): void {
    this.running = false;
    if (this.nextTickTimer !== null) {
      clearTimeout(this.nextTickTimer);
      this.nextTickTimer = null;
    }
    this.stopActiveVoices();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this.bedBus?.disconnect();
    this.paBus?.disconnect();
    this.bedBus = null;
    this.paBus = null;
    this.bufferCache.clear();
    this.inflight.clear();
    this.skipUntil.clear();
    this.fetchedKeys.clear();
    if (this.ctx && this.ownsCtx) {
      const c = this.ctx;
      this.ctx = null;
      void c.close().catch(() => {});
    }
  }

  // ------------------------------------------------------------- controls

  setSessionId(sessionId: string): void {
    const clean = sessionId.trim();
    if (clean) this.sessionId = clean.slice(0, 64);
  }

  setRoute(_routeId: string, lang: LangCode): void {
    this.routeLang = lang;
    this.seedPoolForRoute(lang);
  }

  /** Set the active halt/station & train name for authentic station-wise PA announcements. */
  setStation(stationName: string, trainName?: string): void {
    this.stationName = stationName.trim().slice(0, 40);
    if (trainName !== undefined) this.trainName = trainName.trim().slice(0, 40);
  }

  setCoach(coach: CoachId | string): void {
    this.coachKey = normalizeCoachCode(coach);
    this.profile = COACH_CHATTER_PROFILES[this.coachKey];
    this.applyBusGains(0.35);
  }

  setDensity(scale: number): void {
    this.density = clamp(scale, 0, 1.5);
    this.applyBusGains(0.25);
  }

  setEnabled(enabled: boolean): void {
    this._enabled = enabled;
    this.applyBusGains(0.08);
    if (!enabled) this.stopActiveVoices();
  }

  setPaused(paused: boolean): void {
    this._paused = paused;
    this.applyBusGains(0.12);
    if (paused) this.stopActiveVoices();
  }

  /** Duck background crowd down to 20% whenever a foreground NPC speaks. */
  setForegroundSpeaking(active: boolean): void {
    if (this.foregroundSpeaking === active) return;
    this.foregroundSpeaking = active;
    this.applyBusGains(active ? 0.14 : 0.35);
  }

  /** Inject an AI-generated native-script line directly into the looping pool. */
  feedAiLine(line: ChatterLine): boolean {
    const clean = (line.text ?? '').trim().slice(0, 160);
    if (!clean || !isScriptCompatible(clean, line.lang)) return false;
    const key = this.makeKey(line.lang, line.npc, clean);
    if (this.poolKeys.has(key)) return false;
    this.poolKeys.add(key);
    this.pool.unshift({ lang: line.lang, npc: line.npc, text: clean, origin: line.origin ?? 'ai' });
    return true;
  }

  /** Batch-inject AI-generated multilingual native lines (e.g. from `ambient_voices`). */
  feedAiLines(lines: readonly ChatterLine[]): number {
    let added = 0;
    for (const line of lines) {
      if (this.feedAiLine(line)) added++;
    }
    return added;
  }

  /**
   * Fetch cached AI ambient chatter from the existing `/api/turn` `{ kind: 'ambient' }`
   * endpoint once per `routeId|coach` and fold any valid native-script lines into the pool.
   */
  async warmAiChatter(routeId: string, lang: LangCode, coach: CoachId | string): Promise<number> {
    if (this.destroyed) return 0;
    const coachCode = normalizeCoachCode(coach);
    const key = `${routeId}|${lang}|${coachCode}`;
    if (this.warmedAiRoutes.has(key)) return 0;
    this.warmedAiRoutes.add(key);

    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
        body: JSON.stringify({
          kind: 'ambient',
          routeId,
          lang,
          coach: coachCode,
          sessionId: this.sessionId,
        }),
      });
      if (!res.ok) return 0;
      const data = (await res.json()) as { lines?: unknown[] };
      if (!Array.isArray(data?.lines)) return 0;
      let added = 0;
      const casters = ['Uncle', 'Snack Aunty', 'Card Squad'];
      for (let i = 0; i < data.lines.length; i++) {
        const raw = data.lines[i];
        if (typeof raw !== 'string') continue;
        const snippet = extractNativeSnippet(raw, lang);
        if (snippet && this.feedAiLine({ lang, npc: casters[i % casters.length], text: snippet, origin: 'ai' })) {
          added++;
        }
      }
      return added;
    } catch {
      return 0;
    }
  }

  /**
   * Classic Indian Railways PA announcement: two-tone chime + real `bulbul:v4-flash`
   * speech filtered through a 400 Hz–2.8 kHz megaphone bandpass + soft saturation +
   * 170ms station-roof echo!
   */
  async playPaAnnouncement(text?: string, lang: LangCode = this.routeLang): Promise<boolean> {
    if (this.destroyed || !this._enabled || this._paused || !this.ctx || !this.paBus) return false;
    const defaultLine = buildPaAnnouncement(lang, this.stationName || undefined, this.trainName || undefined);
    const line = (text?.trim() || defaultLine).slice(0, 180);
    if (!isScriptCompatible(line, lang)) return false;

    const now = performance.now();
    this.lastPaAt = now;

    const buffer = await this.getClip(lang, 'TTE', line);
    if (!buffer || this.destroyed || !this._enabled || this._paused || !this.ctx || !this.paBus) {
      return false;
    }

    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Classic Indian station ding-dong chime (A4/E5 -> crisp warm bell)
    this.playPaChime(ctx, this.paBus, t);

    // Megaphone chain: 400 Hz–2.8 kHz bandpass + soft saturation + 170ms platform echo
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 400;
    hp.Q.value = 0.85;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2800;
    lp.Q.value = 0.8;

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 2 - 1;
      curve[i] = Math.tanh(2.1 * x);
    }
    shaper.curve = curve;

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.17;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.22;
    const wet = ctx.createGain();
    wet.gain.value = 0.18;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const out = ctx.createGain();
    out.gain.value = this.foregroundSpeaking ? 0.35 : 0.78;

    src.connect(hp).connect(lp).connect(shaper).connect(out).connect(this.paBus);
    out.connect(delay).connect(feedback).connect(delay);
    delay.connect(wet).connect(this.paBus);

    const cleanup = () => {
      try {
        src.disconnect();
        hp.disconnect();
        lp.disconnect();
        shaper.disconnect();
        out.disconnect();
        delay.disconnect();
        feedback.disconnect();
        wet.disconnect();
      } catch {
        // ignore
      }
    };
    const handle: ActiveChatterVoice = { source: src, cleanup, isPa: true };
    this.activeVoices.add(handle);
    src.onended = () => {
      this.activeVoices.delete(handle);
      window.setTimeout(cleanup, 650); // allow echo tail to decay naturally
    };

    try {
      src.start(t + 0.52);
      this.onChatterPlay?.({ lang, npc: 'Station PA', text: line, pan: 0, isPa: true });
      return true;
    } catch {
      this.activeVoices.delete(handle);
      cleanup();
      return false;
    }
  }

  // ------------------------------------------------------------- internals

  private buildBuses(): void {
    if (!this.ctx) return;
    this.bedBus = this.ctx.createGain();
    this.bedBus.gain.value = this.computeBedGain();
    this.bedBus.connect(this.ctx.destination);

    this.paBus = this.ctx.createGain();
    this.paBus.gain.value = this._enabled && !this._paused ? 0.42 : 0;
    this.paBus.connect(this.ctx.destination);
  }

  private computeBedGain(): number {
    if (!this._enabled || this._paused || this.density <= 0) return 0;
    const fgMul = this.foregroundSpeaking ? 0.2 : 1.0;
    return clamp(this.profile.gain * this.density * fgMul, 0, 0.5);
  }

  private applyBusGains(timeConstant: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const setGainSafe = (node: GainNode | null, target: number) => {
      if (!node?.gain) return;
      if (typeof node.gain.cancelScheduledValues === 'function') {
        node.gain.cancelScheduledValues(t);
      }
      if (typeof node.gain.setTargetAtTime === 'function') {
        node.gain.setTargetAtTime(target, t, timeConstant);
      } else {
        node.gain.value = target;
      }
    };
    setGainSafe(this.bedBus, this.computeBedGain());
    const targetPa = this._enabled && !this._paused
      ? (this.foregroundSpeaking ? 0.14 : 0.42) * clamp(this.density, 0.2, 1.3)
      : 0;
    setGainSafe(this.paBus, targetPa);
  }

  private seedPoolForRoute(lang: LangCode): void {
    this.pool.length = 0;
    this.poolKeys.clear();

    const add = (l: LangCode, entry: Omit<ChatterLine, 'lang' | 'origin'>) => {
      const key = this.makeKey(l, entry.npc, entry.text);
      if (this.poolKeys.has(key)) return;
      this.poolKeys.add(key);
      this.pool.push({ lang: l, npc: entry.npc, text: entry.text, origin: 'seed' });
    };

    const primaryLang = (lang === 'en-IN' ? 'hi-IN' : lang) as Exclude<LangCode, 'en-IN'>;
    const primary = MULTILINGUAL_TRAIN_CHATTER[primaryLang] ?? MULTILINGUAL_TRAIN_CHATTER['hi-IN'];
    for (const item of primary) add(primaryLang, item);

    if (this.multilingualMix) {
      for (const otherLang of ALL_INDIC_LANGS) {
        if (otherLang === primaryLang) continue;
        const lines = MULTILINGUAL_TRAIN_CHATTER[otherLang];
        if (lines.length > 0) add(otherLang, lines[0]);
        if (otherLang === 'hi-IN' && lines.length > 1) add(otherLang, lines[1]);
      }
    }
  }

  private scheduleNext(delayMs?: number): void {
    if (this.destroyed || !this.running) return;
    if (this.nextTickTimer !== null) clearTimeout(this.nextTickTimer);
    const speedFactor = lerp(1.5, 0.72, clamp(this.density / 1.5, 0, 1));
    const wait = delayMs ?? (
      lerp(this.profile.minGapMs, this.profile.maxGapMs, Math.random()) * speedFactor
    );
    this.nextTickTimer = setTimeout(() => {
      this.nextTickTimer = null;
      void this.tickOnce();
    }, Math.max(600, Math.round(wait)));
  }

  private async tickOnce(): Promise<void> {
    if (this.destroyed || !this.running) return;
    if (!this._enabled || this._paused || this.density <= 0 || !this.ctx || !this.bedBus) {
      this.scheduleNext(1500);
      return;
    }

    const activeCount = this.activeVoices.size;
    if (activeCount >= this.profile.maxConcurrent) {
      this.scheduleNext(1400);
      return;
    }

    const now = performance.now();
    // Occasional Indian Railways megaphone PA announcement!
    if (
      activeCount === 0 &&
      !this.foregroundSpeaking &&
      now - this.lastPaAt >= PA_MIN_GAP_MS &&
      Math.random() < this.profile.paChance
    ) {
      const ok = await this.playPaAnnouncement(undefined, this.routeLang);
      this.scheduleNext(ok ? 5200 + Math.random() * 2600 : 2800);
      return;
    }

    const line = this.pickNextLine(now);
    if (!line) {
      this.scheduleNext(4500);
      return;
    }

    const buffer = await this.getClip(line.lang, line.npc, line.text);
    if (buffer && this.running && this._enabled && !this._paused && this.ctx && this.bedBus) {
      this.playDistantLine(line, buffer);
      // Allow crisp subtle overlap inside busy coaches (S2/PC/PLATFORM)
      const overlap = this.activeVoices.size < this.profile.maxConcurrent && Math.random() < 0.35;
      this.scheduleNext(overlap ? 1100 + Math.random() * 1400 : undefined);
      return;
    }

    this.scheduleNext(3200);
  }

  private pickNextLine(now: number): ChatterLine | null {
    const canFetchMore = this.fetchedKeys.size < this.maxUniqueFetches;
    const cachedCandidates: ChatterLine[] = [];
    const freshCandidates: ChatterLine[] = [];

    for (const item of this.pool) {
      const key = this.makeKey(item.lang, item.npc, item.text);
      if ((this.skipUntil.get(key) ?? 0) > now) continue;
      if (this.bufferCache.has(key)) {
        cachedCandidates.push(item);
      } else if (canFetchMore && !this.fetchedKeys.has(key)) {
        freshCandidates.push(item);
      }
    }

    // Prefer mixing fresh languages until the budget cap fills, then loop cached pool endlessly at ₹0!
    const wantFresh = freshCandidates.length > 0 && (cachedCandidates.length < 3 || Math.random() < 0.45);
    const bucket = wantFresh ? freshCandidates : (cachedCandidates.length > 0 ? cachedCandidates : freshCandidates);
    if (bucket.length === 0) return null;

    // 60% route language preference, 40% pan-India fellow travelers!
    const primaryLang = this.routeLang === 'en-IN' ? 'hi-IN' : this.routeLang;
    const routeOnly = bucket.filter((l) => l.lang === primaryLang);
    const otherOnly = bucket.filter((l) => l.lang !== primaryLang);
    const preferRoute = routeOnly.length > 0 && (otherOnly.length === 0 || Math.random() < 0.6);
    const finalBucket = preferRoute ? routeOnly : (otherOnly.length > 0 ? otherOnly : bucket);

    // Avoid playing the exact same line back-to-back.
    const filtered = finalBucket.length > 1
      ? finalBucket.filter((l) => this.makeKey(l.lang, l.npc, l.text) !== this.lastLineKey)
      : finalBucket;
    const pick = filtered[Math.floor(Math.random() * filtered.length)] ?? finalBucket[0];
    this.lastLineKey = this.makeKey(pick.lang, pick.npc, pick.text);
    return pick;
  }

  private playDistantLine(line: ChatterLine, buffer: AudioBuffer): void {
    const ctx = this.ctx;
    const bus = this.bedBus;
    if (!ctx || !bus) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // Slight natural pitch/tempo drift keeps looped clips fresh and human.
    src.playbackRate.value = 0.95 + Math.random() * 0.1;

    // Place opposite ear from the previous background voice for wide train immersion!
    const sign = this.lastPan >= 0 ? -1 : 1;
    const pan = clamp(sign * (0.28 + Math.random() * 0.62), -0.92, 0.92);
    this.lastPan = pan;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = this.profile.lowpassHz * (0.78 + Math.random() * 0.28);
    lp.Q.value = 0.6;

    const g = ctx.createGain();
    g.gain.value = 0.58 + Math.random() * 0.42;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;

    src.connect(lp).connect(g).connect(panner).connect(bus);

    const cleanup = () => {
      try {
        src.disconnect();
        lp.disconnect();
        g.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    };
    const handle: ActiveChatterVoice = { source: src, cleanup, isPa: false };
    this.activeVoices.add(handle);
    src.onended = () => {
      this.activeVoices.delete(handle);
      cleanup();
    };

    try {
      src.start();
      this.onChatterPlay?.({ lang: line.lang, npc: line.npc, text: line.text, pan, isPa: false });
    } catch {
      this.activeVoices.delete(handle);
      cleanup();
    }
  }

  private playPaChime(ctx: AudioContext, dest: AudioNode, at: number): void {
    const notes: Array<[number, number]> = [[0, 880], [0.24, 659.25]];
    for (const [offset, freq] of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at + offset);
      g.gain.linearRampToValueAtTime(0.18, at + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + offset + 0.42);
      osc.connect(g).connect(dest);
      osc.onended = () => g.disconnect();
      osc.start(at + offset);
      osc.stop(at + offset + 0.45);
    }
  }

  private stopActiveVoices(): void {
    for (const v of this.activeVoices) {
      try {
        v.source.onended = null;
        v.source.stop();
      } catch {
        // already stopped
      }
      v.cleanup();
    }
    this.activeVoices.clear();
  }

  private makeKey(lang: LangCode, npc: string, text: string): string {
    return `${lang}|${normalizeNpcKey(npc)}|${text.trim()}`;
  }

  private async getClip(lang: LangCode, npc: string, text: string): Promise<AudioBuffer | null> {
    const key = this.makeKey(lang, npc, text);
    const hit = this.bufferCache.get(key);
    if (hit) return hit;

    const existing = this.inflight.get(key);
    if (existing) return existing;

    if ((this.skipUntil.get(key) ?? 0) > performance.now()) return null;
    if (!this.fetchedKeys.has(key) && this.fetchedKeys.size >= this.maxUniqueFetches) {
      return null;
    }

    this.fetchedKeys.add(key);
    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
          body: JSON.stringify({
            kind: 'speak',
            text,
            lang,
            npc,
            coach: this.coachKey,
            sessionId: this.sessionId,
          }),
        });
        if (!res.ok) {
          this.skipUntil.set(key, performance.now() + AMBIENT_RETRY_COOLDOWN_MS);
          return null;
        }
        const data = (await res.json()) as SpeakApiResponse;
        const url = data?.audioUrl;
        if (!url || typeof url !== 'string') {
          // Honest mock mode returns audioUrl: undefined — back off quietly.
          this.skipUntil.set(key, performance.now() + AMBIENT_RETRY_COOLDOWN_MS);
          return null;
        }
        let bytes: ArrayBuffer | null = null;
        if (url.startsWith('data:')) {
          bytes = decodeDataUrlToBytes(url);
        } else {
          const audioRes = await fetch(url);
          if (audioRes.ok) bytes = await audioRes.arrayBuffer();
        }
        if (!bytes || bytes.byteLength < 44 || !this.ctx) {
          this.skipUntil.set(key, performance.now() + AMBIENT_RETRY_COOLDOWN_MS);
          return null;
        }
        const decoded = await this.ctx.decodeAudioData(bytes.slice(0));
        this.bufferCache.set(key, decoded);
        return decoded;
      } catch {
        this.skipUntil.set(key, performance.now() + AMBIENT_RETRY_COOLDOWN_MS);
        return null;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, promise);
    return promise;
  }
}
