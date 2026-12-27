/**
 * bgmGate.ts — single source of truth for song/BGM audibility.
 *
 * Why this exists (the mute/overlap bug): the Train FM radio and the Khidki
 * window each owned a private <audio> element playing the SAME
 * /audio/radio/*.mp3 files, with no shared state. Muting the radio did
 * nothing to Khidki's player, and opening Khidki only ducked the radio to
 * 22% — so the same song played twice, offset, as an echo. Ducking was also
 * one shared boolean written by two owners (proximity voices + Khidki
 * open/close), so either owner could un-duck the other.
 *
 * The gate fixes ownership:
 *  - `muted` is one persisted flag every song player must obey.
 *  - Duck holds are counted per owner (legacy boolean callers are
 *    refcounted); the BGM un-ducks only when every hold is released.
 *  - Suspend holds (Khidki open) fully stop the background song — not a
 *    22% duck — and releasing the last hold restores exactly the prior
 *    mute/volume/duck state, because those were never overwritten.
 *
 * Pure state machine: storage is injectable so it is unit-testable in Node.
 */

export interface BgmStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface BgmGateState {
  muted: boolean;
  /** Master mute: silences EVERY layer (song, soundscape, film, ambient). */
  masterMuted: boolean;
  /** True while at least one duck hold is active (speech over BGM). */
  ducked: boolean;
  /** True while at least one suspend hold is active (Khidki open). */
  suspended: boolean;
  /** Background song may audibly play right now. */
  shouldPlay: boolean;
  /** Multiplier for the user's chosen volume: 0 muted/suspended, 0.22 ducked, else 1. */
  gainFactor: number;
}

export const SONG_MUTED_KEY = 'sve_song_muted_v1';
export const MASTER_MUTED_KEY = 'sve_master_muted_v1';
/** Pre-gate radio prefs; read once to migrate a saved mute. */
export const LEGACY_RADIO_PREFS_KEY = 'sve_radio_prefs_v1';
export const DUCK_FACTOR = 0.22;

function defaultStorage(): BgmStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // privacy mode etc. — gate still works in-memory
  }
}

export class BgmGate {
  private muted: boolean;
  private masterMuted: boolean;
  private duckHolds = new Set<string>();
  /** Refcount for legacy boolean duck(active) callers (edge-triggered). */
  private legacyDuckCount = 0;
  private suspendHolds = new Set<string>();
  private listeners = new Set<(s: BgmGateState) => void>();
  private readonly storage: BgmStorage | null;

  constructor(storage: BgmStorage | null = defaultStorage()) {
    this.storage = storage;
    this.muted = this.loadMuted();
    try { this.masterMuted = this.storage?.getItem(MASTER_MUTED_KEY) === '1'; } catch { this.masterMuted = false; }
  }

  private loadMuted(): boolean {
    try {
      const raw = this.storage?.getItem(SONG_MUTED_KEY);
      if (raw === '1') return true;
      if (raw === '0') return false;
      // Migrate: radio prefs stored enabled=false for a muted song.
      const legacy = this.storage?.getItem(LEGACY_RADIO_PREFS_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy) as { enabled?: boolean };
        if (parsed.enabled === false) return true;
      }
    } catch { /* corrupted prefs -> default unmuted */ }
    return false;
  }

  get state(): BgmGateState {
    const ducked = this.duckHolds.size > 0 || this.legacyDuckCount > 0;
    const suspended = this.suspendHolds.size > 0;
    const shouldPlay = !this.muted && !this.masterMuted && !suspended;
    return {
      muted: this.muted,
      masterMuted: this.masterMuted,
      ducked,
      suspended,
      shouldPlay,
      gainFactor: !shouldPlay ? 0 : ducked ? DUCK_FACTOR : 1,
    };
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    try {
      this.storage?.setItem(SONG_MUTED_KEY, muted ? '1' : '0');
    } catch { /* persistence best-effort */ }
    this.emit();
  }

  get isMasterMuted(): boolean { return this.masterMuted; }

  setMasterMuted(muted: boolean): void {
    if (this.masterMuted === muted) return;
    this.masterMuted = muted;
    try { this.storage?.setItem(MASTER_MUTED_KEY, muted ? '1' : '0'); } catch { /* best-effort */ }
    this.emit();
  }

  toggleMasterMuted(): boolean {
    this.setMasterMuted(!this.masterMuted);
    return this.masterMuted;
  }

  /** Flip mute; returns the new muted state. */
  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Named duck hold (speech). Idempotent per reason. */
  holdDuck(reason: string): void {
    if (this.duckHolds.has(reason)) return;
    this.duckHolds.add(reason);
    this.emit();
  }

  releaseDuck(reason: string): void {
    if (!this.duckHolds.delete(reason)) return;
    this.emit();
  }

  /**
   * Legacy boolean duck for edge-triggered callers that cannot name
   * themselves (proximity voices, main.ts Khidki open/close). Refcounted so
   * one owner's duck(false) cannot cancel another owner's duck(true).
   * Unbalanced releases floor at zero instead of going negative.
   */
  duckLegacy(active: boolean): void {
    const next = Math.max(0, this.legacyDuckCount + (active ? 1 : -1));
    if (next === this.legacyDuckCount) return;
    this.legacyDuckCount = next;
    this.emit();
  }

  /**
   * Suspend hold: background song fully stops while held (Khidki plays the
   * same track itself). Use a unique reason per instance so rapid
   * open/close/open can never release a newer instance's hold.
   */
  holdSuspend(reason: string): void {
    if (this.suspendHolds.has(reason)) return;
    this.suspendHolds.add(reason);
    this.emit();
  }

  releaseSuspend(reason: string): void {
    if (!this.suspendHolds.delete(reason)) return;
    this.emit();
  }

  subscribe(fn: (s: BgmGateState) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private emit(): void {
    const s = this.state;
    for (const fn of [...this.listeners]) fn(s);
  }
}

/** App-wide gate shared by TrainRadio and the Khidki window. */
export const bgmGate = new BgmGate();
