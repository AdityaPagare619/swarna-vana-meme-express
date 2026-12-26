/**
 * Swarna Vana Express — 6-Station In-Train FM Radio (NO English!)
 *
 * Plays real Gemini-generated regional songs dropped into:
 *   public/audio/radio/{hi,mr,pa,kn,ta,bn}.mp3 (also checks .m4a / .wav / .ogg)
 *
 * - Default ON (unlocks safely on the Board Express user gesture).
 * - Smoothly auto-ducks to 22% whenever an NPC, Sarvi, or PA announcement speaks.
 * - Synthesizes a nostalgic tiny analog FM static chirp when switching stations.
 * - Gracefully silent (zero console errors) for stations whose file isn't added yet.
 */

export type RadioStationId = 'hi' | 'mr' | 'pa' | 'kn' | 'ta' | 'bn';

export interface RadioStation {
  id: RadioStationId;
  freq: string;
  label: string;
  nativeLabel: string;
  vibe: string;
  color: string;
}

export const RADIO_STATIONS: readonly RadioStation[] = [
  { id: 'hi', freq: '101.4', label: 'Hindi', nativeLabel: 'हिन्दी', vibe: 'Kulhad & Chalti Gaadi Folk', color: '#e05a2b' },
  { id: 'mr', freq: '102.6', label: 'Marathi', nativeLabel: 'मराठी', vibe: 'Deccan Monsoon & Vada-Pav Groove', color: '#d99e26' },
  { id: 'pa', freq: '103.8', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', vibe: 'Dholak Fields & Bhangra Express', color: '#c43e6b' },
  { id: 'kn', freq: '104.2', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', vibe: 'Filter Kaapi & Mysore Morning', color: '#3e7a4e' },
  { id: 'ta', freq: '105.6', label: 'Tamil', nativeLabel: 'தமிழ்', vibe: 'Coastal Melody & Degree Kaapi', color: '#2f6f9e' },
  { id: 'bn', freq: '107.0', label: 'Bengali', nativeLabel: 'বাংলা', vibe: 'Baul Dotara & Howrah Breeze', color: '#7a3f8c' },
] as const;

export function stationIdForRoute(routeIdOrLang?: string): RadioStationId {
  const s = (routeIdOrLang || 'hi').toLowerCase();
  if (s.includes('marathi') || s.includes('deccan') || s.includes('mr')) return 'mr';
  if (s.includes('punjabi') || s.includes('pa')) return 'pa';
  if (s.includes('kannada') || s.includes('kn')) return 'kn';
  if (s.includes('tamil') || s.includes('ta')) return 'ta';
  if (s.includes('bengali') || s.includes('bn')) return 'bn';
  return 'hi';
}

export interface RadioStateSnapshot {
  enabled: boolean;
  playing: boolean;
  station: RadioStation;
  volume: number;
  ducked: boolean;
  fileMissing: boolean;
}

const STORAGE_KEY = 'sve_radio_prefs_v1';
const EXT_CANDIDATES = ['mp3', 'm4a', 'wav', 'ogg'] as const;

export class TrainRadio {
  private audio: HTMLAudioElement;
  private enabled = true;
  private volume = 0.34;
  private ducked = false;
  private station: RadioStation = RADIO_STATIONS[0];
  private fileMissing = false;
  private playing = false;
  private destroyed = false;
  private resolveSeq = 0;
  private onChange?: (snap: RadioStateSnapshot) => void;
  private probeCache = new Map<string, string | null>();
  private chirpCtx: AudioContext | null = null;

  constructor(opts?: { initialStation?: RadioStationId; onChange?: (snap: RadioStateSnapshot) => void }) {
    this.onChange = opts?.onChange;
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'none';
    this.audio.volume = this.targetGain();

    // Load saved preferences (default stays ON!)
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { enabled?: boolean; volume?: number; station?: string };
        if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
        if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
          this.volume = Math.max(0, Math.min(1, parsed.volume));
        }
        const hit = RADIO_STATIONS.find((st) => st.id === parsed.station);
        if (hit) this.station = hit;
      }
    } catch { /* ignore */ }

    if (opts?.initialStation) {
      const hit = RADIO_STATIONS.find((st) => st.id === opts.initialStation);
      if (hit) this.station = hit;
    }

    this.audio.addEventListener('playing', () => {
      this.playing = true;
      this.fileMissing = false;
      this.emit();
    });
    this.audio.addEventListener('pause', () => {
      this.playing = false;
      this.emit();
    });
    this.audio.addEventListener('error', () => {
      this.playing = false;
      this.emit();
    });
  }

  private targetGain(): number {
    if (!this.enabled) return 0;
    return this.ducked ? this.volume * 0.22 : this.volume;
  }

  private savePrefs(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        enabled: this.enabled,
        volume: this.volume,
        station: this.station.id,
      }));
    } catch { /* ignore */ }
  }

  private emit(): void {
    this.onChange?.(this.getSnapshot());
  }

  getSnapshot(): RadioStateSnapshot {
    return {
      enabled: this.enabled,
      playing: this.playing,
      station: this.station,
      volume: this.volume,
      ducked: this.ducked,
      fileMissing: this.fileMissing,
    };
  }

  private playTuningChirp(): void {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!this.chirpCtx) this.chirpCtx = new AC();
      const ctx = this.chirpCtx;
      if (ctx.state === 'suspended') void ctx.resume();
      const dur = 0.085;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.14;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 2.5;
      src.connect(filter).connect(ctx.destination);
      src.start();
    } catch { /* ignore audio chirp errors */ }
  }

  private async resolveStationUrl(id: RadioStationId): Promise<string | null> {
    if (this.probeCache.has(id)) return this.probeCache.get(id) ?? null;
    for (const ext of EXT_CANDIDATES) {
      const url = `/audio/radio/${id}.${ext}`;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        // Skip SPA index.html fallbacks!
        if (res.ok && !ct.includes('text/html')) {
          this.probeCache.set(id, url);
          return url;
        }
      } catch { /* try next ext */ }
    }
    this.probeCache.set(id, null);
    return null;
  }

  async start(): Promise<void> {
    if (this.destroyed || !this.enabled) return;
    await this.loadAndPlay(this.station.id, false);
  }

  async setStation(id: RadioStationId, withChirp = true): Promise<void> {
    const next = RADIO_STATIONS.find((s) => s.id === id);
    if (!next) return;
    this.station = next;
    this.savePrefs();
    if (withChirp && this.enabled) this.playTuningChirp();
    this.emit();
    if (this.enabled) {
      await this.loadAndPlay(next.id, true);
    }
  }

  private async loadAndPlay(id: RadioStationId, forceReload: boolean): Promise<void> {
    const seq = ++this.resolveSeq;
    const url = await this.resolveStationUrl(id);
    if (this.destroyed || seq !== this.resolveSeq) return;
    if (!url) {
      this.fileMissing = true;
      this.audio.pause();
      this.playing = false;
      this.emit();
      return;
    }
    this.fileMissing = false;
    if (forceReload || !this.audio.src.endsWith(url)) {
      this.audio.src = url;
    }
    this.audio.volume = this.targetGain();
    try {
      await this.audio.play();
    } catch {
      // Autoplay blocked until next user gesture — fail silently.
      this.playing = false;
    }
    this.emit();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.savePrefs();
    if (enabled) {
      void this.loadAndPlay(this.station.id, false);
    } else {
      this.audio.pause();
      this.playing = false;
    }
    this.audio.volume = this.targetGain();
    this.emit();
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.audio.volume = this.targetGain();
    this.savePrefs();
    this.emit();
  }

  duck(active: boolean): void {
    if (this.ducked === active) return;
    this.ducked = active;
    this.audio.volume = this.targetGain();
    this.emit();
  }

  destroy(): void {
    this.destroyed = true;
    this.resolveSeq++;
    this.audio.pause();
    this.audio.src = '';
    if (this.chirpCtx) {
      void this.chirpCtx.close().catch(() => {});
      this.chirpCtx = null;
    }
  }
}
