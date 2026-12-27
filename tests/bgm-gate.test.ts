/**
 * Song/BGM mute + Khidki duck/suspend state machine.
 *
 * Regression context: radio and Khidki each played the same mp3 with no
 * shared state — muting the radio didn't silence Khidki, and opening
 * Khidki only ducked the radio to 22% (audible double-play echo). Duck
 * was one boolean shared by proximity voices and Khidki open/close.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BgmGate, DUCK_FACTOR, SONG_MUTED_KEY, type BgmStorage } from '../src/audio/bgmGate';
import { TrainRadio } from '../src/audio/radio';
import { Soundscape } from '../src/audio/soundscape';

function memStorage(seed: Record<string, string> = {}): BgmStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
  };
}

describe('BgmGate mute persistence', () => {
  it('persists mute and restores it in a fresh gate (reload)', () => {
    const storage = memStorage();
    const gate = new BgmGate(storage);
    expect(gate.isMuted).toBe(false);
    gate.setMuted(true);
    expect(storage.data.get(SONG_MUTED_KEY)).toBe('1');
    expect(new BgmGate(storage).isMuted).toBe(true);
    gate.toggleMuted();
    expect(new BgmGate(storage).isMuted).toBe(false);
  });

  it('migrates a pre-gate radio mute (enabled=false)', () => {
    const storage = memStorage({ sve_radio_prefs_v1: JSON.stringify({ enabled: false, volume: 0.5 }) });
    expect(new BgmGate(storage).isMuted).toBe(true);
    // An explicit gate value wins over the legacy pref.
    storage.setItem(SONG_MUTED_KEY, '0');
    expect(new BgmGate(storage).isMuted).toBe(false);
  });
});

describe('BgmGate duck ownership', () => {
  it('legacy boolean duck is refcounted across owners', () => {
    const gate = new BgmGate(memStorage());
    gate.duckLegacy(true); // proximity voice starts
    gate.duckLegacy(true); // Khidki opens (main.ts)
    gate.duckLegacy(false); // Khidki closes — voice still speaking
    expect(gate.state.ducked).toBe(true);
    expect(gate.state.gainFactor).toBe(DUCK_FACTOR);
    gate.duckLegacy(false); // voice ends
    expect(gate.state.ducked).toBe(false);
    expect(gate.state.gainFactor).toBe(1);
  });

  it('unbalanced duck release floors at zero', () => {
    const gate = new BgmGate(memStorage());
    gate.duckLegacy(false);
    gate.duckLegacy(true);
    expect(gate.state.ducked).toBe(true);
  });
});

describe('BgmGate suspend (Khidki open)', () => {
  it('fully stops BGM and restores prior duck state on release', () => {
    const gate = new BgmGate(memStorage());
    gate.holdDuck('speech');
    gate.holdSuspend('khidki:1');
    expect(gate.state.shouldPlay).toBe(false);
    expect(gate.state.gainFactor).toBe(0);
    gate.releaseSuspend('khidki:1');
    expect(gate.state.shouldPlay).toBe(true);
    expect(gate.state.gainFactor).toBe(DUCK_FACTOR); // back to ducked, not full
  });

  it('muted before suspend stays muted after release', () => {
    const gate = new BgmGate(memStorage());
    gate.setMuted(true);
    gate.holdSuspend('khidki:1');
    gate.releaseSuspend('khidki:1');
    expect(gate.state.shouldPlay).toBe(false);
    expect(gate.state.muted).toBe(true);
  });

  it('rapid open/close with unique reasons never releases a newer hold', () => {
    const gate = new BgmGate(memStorage());
    for (let i = 1; i <= 5; i++) {
      gate.holdSuspend(`khidki:${i}`);
      gate.releaseSuspend(`khidki:${i}`);
      expect(gate.state.suspended).toBe(false);
    }
    gate.holdSuspend('khidki:6');
    gate.holdSuspend('khidki:7'); // reopened before old destroy ran
    gate.releaseSuspend('khidki:6');
    expect(gate.state.suspended).toBe(true);
    gate.releaseSuspend('khidki:7');
    expect(gate.state.suspended).toBe(false);
  });
});

// --- TrainRadio against a fake <audio> ------------------------------------

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  volume = 1;
  loop = false;
  preload = '';
  paused = true;
  playCalls = 0;
  private listeners = new Map<string, Array<() => void>>();
  constructor() { FakeAudio.instances.push(this); }
  addEventListener(ev: string, fn: () => void): void {
    this.listeners.set(ev, [...(this.listeners.get(ev) ?? []), fn]);
  }
  private emit(ev: string): void { for (const fn of this.listeners.get(ev) ?? []) fn(); }
  play(): Promise<void> {
    this.playCalls++;
    this.paused = false;
    this.emit('playing');
    return Promise.resolve();
  }
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause');
  }
}

describe('TrainRadio mute/suspend wiring', () => {
  let storage: ReturnType<typeof memStorage>;
  let gate: BgmGate;
  let radio: TrainRadio;
  let audio: FakeAudio;

  beforeEach(() => {
    FakeAudio.instances = [];
    storage = memStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      headers: { get: () => 'audio/mpeg' },
    })));
    gate = new BgmGate(storage);
    radio = new TrainRadio({ gate });
    audio = FakeAudio.instances[0];
  });

  afterEach(() => {
    radio.destroy();
    vi.unstubAllGlobals();
  });

  it('mute toggle pauses, persists, shows in snapshot; unmute resumes', async () => {
    await radio.start();
    expect(audio.paused).toBe(false);
    radio.setEnabled(false);
    expect(audio.paused).toBe(true);
    expect(radio.getSnapshot().enabled).toBe(false);
    expect(storage.data.get(SONG_MUTED_KEY)).toBe('1');
    radio.setEnabled(true);
    await vi.waitFor(() => expect(audio.paused).toBe(false));
    expect(radio.getSnapshot().enabled).toBe(true);
  });

  it('Khidki suspend stops radio; close restores prior volume', async () => {
    await radio.start();
    radio.setVolume(0.5);
    expect(audio.volume).toBeCloseTo(0.5);
    gate.holdSuspend('khidki:1');
    expect(audio.paused).toBe(true);
    expect(radio.getSnapshot().suspended).toBe(true);
    gate.releaseSuspend('khidki:1');
    await vi.waitFor(() => expect(audio.paused).toBe(false));
    expect(audio.volume).toBeCloseTo(0.5);
  });

  it('muted before Khidki: close does not resurrect the song', async () => {
    await radio.start();
    radio.setEnabled(false);
    gate.holdSuspend('khidki:1');
    gate.releaseSuspend('khidki:1');
    await Promise.resolve();
    expect(audio.paused).toBe(true);
    // Unmuting while Khidki is open also waits for close.
    gate.holdSuspend('khidki:2');
    radio.setEnabled(true);
    await Promise.resolve();
    expect(audio.paused).toBe(true);
    gate.releaseSuspend('khidki:2');
    await vi.waitFor(() => expect(audio.paused).toBe(false));
  });

  it('speech duck survives Khidki open/close cycle', async () => {
    await radio.start();
    radio.setVolume(0.5);
    radio.duck(true); // proximity voice
    expect(audio.volume).toBeCloseTo(0.5 * DUCK_FACTOR);
    gate.holdSuspend('khidki:1');
    radio.duck(true); // main.ts on Khidki open
    gate.releaseSuspend('khidki:1');
    radio.duck(false); // main.ts on Khidki close
    await vi.waitFor(() => expect(audio.paused).toBe(false));
    expect(audio.volume).toBeCloseTo(0.5 * DUCK_FACTOR); // still ducked for voice
    radio.duck(false);
    expect(audio.volume).toBeCloseTo(0.5);
  });

  it('rapid suspend/release never leaves a second playing stream', async () => {
    await radio.start();
    for (let i = 1; i <= 5; i++) {
      gate.holdSuspend(`khidki:${i}`);
      expect(audio.paused).toBe(true);
      gate.releaseSuspend(`khidki:${i}`);
      await vi.waitFor(() => expect(audio.paused).toBe(false));
    }
    expect(FakeAudio.instances).toHaveLength(1); // one element, ever
  });

  it('mute during the station-file probe does not resurrect sound', async () => {
    let resolveFetch: ((v: unknown) => void) | null = null;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((res) => { resolveFetch = res; })));
    const fresh = new TrainRadio({ gate });
    const freshAudio = FakeAudio.instances[1];
    const started = fresh.start();
    radio.setEnabled(false); // mute while probe in flight
    resolveFetch!({ ok: true, headers: { get: () => 'audio/mpeg' } });
    await started;
    expect(freshAudio.playCalls).toBe(0);
    expect(freshAudio.paused).toBe(true);
    fresh.destroy();
  });
});

describe('Soundscape mute persistence', () => {
  it('restores persisted mute and writes changes', () => {
    const storage = memStorage({ sve_soundscape_muted_v1: '1' });
    vi.stubGlobal('localStorage', storage);
    const sound = new Soundscape();
    expect(sound.muted).toBe(true);
    sound.setMuted(false);
    expect(storage.data.get('sve_soundscape_muted_v1')).toBe('0');
    expect(new Soundscape().muted).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('Master mute (one gate, every layer)', () => {
  it('persists, blocks BGM, and restores prior state on unmute', () => {
    const storage = memStorage();
    const gate = new BgmGate(storage);
    gate.holdDuck('speech');
    gate.setMasterMuted(true);
    expect(gate.state.shouldPlay).toBe(false);
    expect(gate.state.gainFactor).toBe(0);
    expect(new BgmGate(storage).isMasterMuted).toBe(true); // reload
    gate.setMasterMuted(false);
    expect(gate.state.shouldPlay).toBe(true);
    expect(gate.state.gainFactor).toBe(DUCK_FACTOR); // duck intact
  });

  it('master mute pauses radio even when song mute is off', async () => {
    const storage = memStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, headers: { get: () => 'audio/mpeg' } })));
    FakeAudio.instances = [];
    const gate = new BgmGate(storage);
    const r = new TrainRadio({ gate });
    const a = FakeAudio.instances[0];
    await r.start();
    expect(a.paused).toBe(false);
    gate.setMasterMuted(true);
    expect(a.paused).toBe(true);
    gate.setMasterMuted(false);
    await vi.waitFor(() => expect(a.paused).toBe(false));
    r.destroy();
    vi.unstubAllGlobals();
  });
});
