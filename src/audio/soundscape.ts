/**
 * soundscape.ts — Swarna Vana Express procedural audio (MASTER_PLAN §11).
 *
 * Audio is half the game: chuk-chuk rhythm tied to speed, fan hum, brake hiss,
 * guard whistle, vestibule clank + wind, stamp thud, coin clink, fog wipe,
 * spatial hawker cries and bay gossip (StereoPanner + distance gain), PA
 * megaphone bandpass (400 Hz–2.8 kHz), ducking under dialogue.
 *
 * Everything is synthesized with WebAudio — zero assets, zero dependencies.
 *
 * Browser autoplay policy: the AudioContext is created ONLY inside start(),
 * which the caller must invoke from a user gesture (tap / keypress). The
 * constructor and every setter are safe to call before start(); one-shots
 * called before start() are silent no-ops rather than errors.
 *
 * Speed convention: setSpeed(v) accepts either a normalized 0..1 value or a
 * speed in km/h (> 1 is read as km/h, 120 km/h = full speed).
 *
 * Coach convention: setCoach accepts the plan's coach codes — "A1" (2AC,
 * polite/quiet), "B2" (3AC family), "S2" (Sleeper, loud fans + rattle),
 * "PC" (Pantry chaos), "PLATFORM" (halt) — plus tolerant aliases
 * ("2AC", "3AC", "SLEEPER", "PANTRY", …). Unknown coaches fall back to B2.
 */

import { bgmGate } from './bgmGate';

// ---------------------------------------------------------------------------
// Coach profiles: register/difficulty is audible. A1 is hushed and sealed,
// Sleeper is all fan and rattle, Pantry adds steam, Platform is open air.
// ---------------------------------------------------------------------------

interface CoachProfile {
  /** Fan hum level (linear gain). */
  fanGain: number;
  /** Fan motor fundamental, Hz. */
  fanFreq: number;
  /** Chuk-chuk level multiplier. */
  chukGain: number;
  /** Loose-luggage rattle probability per chuk pair, 0..1. */
  rattle: number;
  /** Wind / open-window noise level at full speed. */
  windGain: number;
  /** Pantry steam hiss level (0 outside the pantry). */
  steamGain: number;
}

const COACH_PROFILES: Record<string, CoachProfile> = {
  A1: { fanGain: 0.018, fanFreq: 100, chukGain: 0.45, rattle: 0.05, windGain: 0.012, steamGain: 0 },
  B2: { fanGain: 0.034, fanFreq: 100, chukGain: 0.7, rattle: 0.18, windGain: 0.03, steamGain: 0 },
  S2: { fanGain: 0.055, fanFreq: 92, chukGain: 1.0, rattle: 0.42, windGain: 0.06, steamGain: 0 },
  PC: { fanGain: 0.04, fanFreq: 108, chukGain: 0.8, rattle: 0.3, windGain: 0.045, steamGain: 0.02 },
  PLATFORM: { fanGain: 0.0, fanFreq: 100, chukGain: 0.9, rattle: 0.0, windGain: 0.02, steamGain: 0 },
};

const COACH_ALIASES: Record<string, string> = {
  "2AC": "A1",
  AC2: "A1",
  "3AC": "B2",
  AC3: "B2",
  SLEEPER: "S2",
  SL: "S2",
  PANTRY: "PC",
  HALT: "PLATFORM",
  STATION: "PLATFORM",
};

const SOUNDSCAPE_MUTED_KEY = 'sve_soundscape_muted_v1';

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Distance → gain. dist is in "bays" (0 = right here, 3 ≈ far end of coach). */
const distGain = (dist: number): number => 1 / (1 + Math.max(0, dist) * 0.85);

/** Distance → muffling cutoff: far voices lose their top end. */
const distCutoff = (dist: number): number =>
  clamp(6500 / (1 + Math.max(0, dist) * 0.9), 700, 6500);

// ---------------------------------------------------------------------------
// Soundscape
// ---------------------------------------------------------------------------

export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Fan, chuk, wind, gossip — ducked under dialogue. */
  private ambientBus: GainNode | null = null;
  /** One-shots that must cut through (stamp, coin, whistle, PA, hawker). */
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private _muted = false;
  private ducked = false;
  private running = false;

  private targetSpeed = 0; // normalized 0..1
  private speed = 0; // smoothed
  private coachKey = "B2";
  private profile: CoachProfile = COACH_PROFILES.B2;

  // Fan hum graph (built on start, torn down on stop).
  private fanNodes: { stop: () => void } | null = null;
  private fanGainNode: GainNode | null = null;
  private fanOsc: OscillatorNode | null = null;

  // Wind noise graph.
  private windNodes: { stop: () => void } | null = null;
  private windGainNode: GainNode | null = null;

  // Pantry steam graph.
  private steamNodes: { stop: () => void } | null = null;
  private steamGainNode: GainNode | null = null;
  private steamLfoDepth: GainNode | null = null;

  // Chuk scheduler.
  private chukTimer: ReturnType<typeof setInterval> | null = null;
  private nextChukTime = 0;

  // Gossip murmur graph (persistent, faded in/out).
  private gossip: {
    stop: () => void;
    envelope: GainNode;
    babble: GainNode;
    filter: BiquadFilterNode;
    panner: StereoPannerNode;
    /** AM LFO depth nodes + their fraction of the babble level. */
    lfoDepths: Array<{ node: GainNode; fraction: number }>;
    level: number;
    timer: ReturnType<typeof setInterval> | null;
  } | null = null;

  private paDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private paDucking = false;

  constructor() {
    // No AudioContext until start() (user gesture) — but restore the
    // persisted mute now so start() can never blast a muted soundscape.
    try {
      this._muted = localStorage.getItem(SOUNDSCAPE_MUTED_KEY) === '1';
    } catch { /* storage unavailable: default unmuted */ }
    // ONE master gate: master mute silences this layer too, and a Khidki
    // suspend hold stops the ambient bed (fan/chuk/wind/gossip) while the
    // window is open; releasing restores the exact prior duck/mute state
    // because those flags are never overwritten here.
    bgmGate.subscribe(() => this.applyGains(0.12));
  }

  /** Effective gains from own mute + master mute + suspend + duck. */
  private applyGains(tc = 0.03): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const gate = bgmGate.state;
    if (this.master) {
      const target = this._muted || gate.masterMuted ? 0 : 0.9;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(target, t, tc);
    }
    if (this.ambientBus) {
      const target = gate.suspended ? 0 : this.paDucking ? 0.18 : this.ducked ? 0.35 : 1;
      this.ambientBus.gain.cancelScheduledValues(t);
      this.ambientBus.gain.setTargetAtTime(target, t, tc);
    }
  }

  // ------------------------------------------------------------- lifecycle

  /**
   * Create/resume the AudioContext and start the ambient bed (fan, wind,
   * chuk scheduler). MUST be called from a user-gesture handler the first
   * time. Safe to call repeatedly.
   */
  start(): void {
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return; // No WebAudio: stay silent, never crash the game.
      this.ctx = new AC();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 24;
      comp.ratio.value = 8;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = this._muted || bgmGate.isMasterMuted ? 0 : 0.9;
      this.master.connect(comp);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = bgmGate.state.suspended ? 0 : this.ducked ? 0.35 : 1;
      this.ambientBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1;
      this.sfxBus.connect(this.master);

      this.noiseBuffer = this.makeNoiseBuffer(this.ctx);
    }

    void this.ctx.resume();
    if (this.running) return;
    this.running = true;

    this.buildFan();
    this.buildWind();
    this.buildSteam();
    this.applyCoach(0.6);
    this.nextChukTime = this.ctx.currentTime + 0.1;
    this.chukTimer = setInterval(() => this.scheduleChuk(), 50);
  }

  /**
   * Stop the ambient bed and suspend the context. The context is kept so a
   * later start() (still gesture-gated by the caller) resumes instantly.
   */
  stop(): void {
    if (!this.ctx || !this.running) return;
    this.running = false;

    if (this.chukTimer !== null) {
      clearInterval(this.chukTimer);
      this.chukTimer = null;
    }
    if (this.paDuckTimer !== null) {
      clearTimeout(this.paDuckTimer);
      this.paDuckTimer = null;
    }
    this.fanNodes?.stop();
    this.windNodes?.stop();
    this.steamNodes?.stop();
    this.fanNodes = this.windNodes = this.steamNodes = null;
    this.fanGainNode = this.windGainNode = this.steamGainNode = null;
    this.steamLfoDepth = null;
    this.fanOsc = null;
    if (this.gossip) {
      if (this.gossip.timer !== null) clearInterval(this.gossip.timer);
      this.gossip.stop();
      this.gossip = null;
    }
    void this.ctx.suspend();
  }

  get isRunning(): boolean {
    return this.running;
  }

  // ----------------------------------------------------------------- state

  /**
   * Train speed: 0..1 normalized, or km/h when > 1 (120 km/h = 1).
   * Drives chuk tempo/level, wind, and a slight fan pitch lift.
   */
  setSpeed(v: number): void {
    this.targetSpeed = clamp(v > 1 ? v / 120 : v, 0, 1);
  }

  /** Current coach ("A1" | "B2" | "S2" | "PC" | "PLATFORM", aliases OK). */
  setCoach(coach: string): void {
    const raw = coach.trim().toUpperCase();
    const key = COACH_PROFILES[raw] ? raw : (COACH_ALIASES[raw] ?? "B2");
    this.coachKey = key;
    this.profile = COACH_PROFILES[key];
    if (this.running) this.applyCoach(0.8);
  }

  get coach(): string {
    return this.coachKey;
  }

  /** Duck the ambient bed under dialogue or NPC voices (fan/chuk/gossip → 35%). */
  duck(active: boolean): void {
    this.ducked = active;
    this.applyDuck(0.22);
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(m: boolean) {
    this.setMuted(m);
  }

  setMuted(m: boolean): void {
    this._muted = m;
    try {
      localStorage.setItem(SOUNDSCAPE_MUTED_KEY, m ? '1' : '0');
    } catch { /* persistence best-effort */ }
    this.applyGains(0.03);
  }

  /** Flip mute; returns the new muted state. */
  toggleMuted(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  // ------------------------------------------------------------- one-shots

  /** Air-brake hiss with a faint wheel squeal, ~1.8 s. */
  brakeHiss(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    const src = this.noise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2200;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(6200, t);
    bp.frequency.exponentialRampToValueAtTime(2800, t + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.09);
    g.gain.setValueAtTime(0.16, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    src.connect(hp).connect(bp).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 1.9);
    src.onended = () => g.disconnect();

    // Wheel squeal riding under the hiss.
    const squeal = ctx.createOscillator();
    squeal.type = "sine";
    squeal.frequency.setValueAtTime(3350, t);
    squeal.frequency.exponentialRampToValueAtTime(2580, t + 1.5);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.012, t + 0.3);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    squeal.connect(sg).connect(this.sfxBus);
    squeal.start(t);
    squeal.stop(t + 1.7);
    squeal.onended = () => sg.disconnect();
  }

  /** Guard's whistle: two shrill, trilling peeps. */
  whistle(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.whistleBlast(ctx, t, 0.32);
    this.whistleBlast(ctx, t + 0.46, 0.55);
  }

  private whistleBlast(ctx: AudioContext, t: number, dur: number): void {
    if (!this.sfxBus) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.03);
    g.gain.setValueAtTime(0.09, t + dur - 0.05);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(this.sfxBus);

    // Two close partials beat against each other; AM trill = pea whistle.
    for (const f of [2340, 2375]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f * 0.94, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    const trill = ctx.createOscillator();
    trill.frequency.value = 27;
    const trillDepth = ctx.createGain();
    trillDepth.gain.value = 0.035;
    trill.connect(trillDepth).connect(g.gain);
    trill.start(t);
    trill.stop(t + dur + 0.02);

    // Breath noise around the tone.
    const breath = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    bp.Q.value = 2.5;
    const bg = ctx.createGain();
    bg.gain.value = 0.25;
    breath.connect(bp).connect(bg).connect(g);
    breath.start(t);
    breath.stop(t + dur + 0.02);
    breath.onended = () => g.disconnect();
  }

  /** Vestibule door: metallic clank + wind swell (masks coach prefetch). */
  vestibuleClank(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.clank(ctx, t, 0.22);
    this.clank(ctx, t + 0.19, 0.09); // door settling against the frame

    const wind = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.6;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(950, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(380, t + 0.85);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    wind.connect(bp).connect(g).connect(this.sfxBus);
    wind.start(t);
    wind.stop(t + 0.95);
    wind.onended = () => g.disconnect();
  }

  private clank(ctx: AudioContext, t: number, level: number): void {
    if (!this.sfxBus) return;
    const out = ctx.createGain();
    out.gain.value = level;
    out.connect(this.sfxBus);
    // Inharmonic partials = sheet metal, not a bell.
    const partials: Array<[number, number, number]> = [
      [418, 1.0, 0.32],
      [887, 0.7, 0.22],
      [1364, 0.5, 0.15],
      [2217, 0.32, 0.09],
      [3180, 0.18, 0.05],
    ];
    for (const [freq, amp, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq * (0.98 + Math.random() * 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    }
    const hit = this.noise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.6, t);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    hit.connect(hp).connect(hg).connect(out);
    hit.start(t);
    hit.stop(t + 0.08);
    hit.onended = () => out.disconnect();
  }

  /** Ticket stamp: deep thud + paper puff. The brass-gold moment. */
  stampThud(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.3);
    osc.onended = () => g.disconnect();

    const puff = this.noise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 750;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.2, t);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    puff.connect(lp).connect(pg).connect(this.sfxBus);
    puff.start(t);
    puff.stop(t + 0.11);
    puff.onended = () => pg.disconnect();
  }

  /** Coins in the palm: two bright metallic clinks. */
  coinClink(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.clink(ctx, t, 0.1);
    this.clink(ctx, t + 0.085, 0.07);
    this.clink(ctx, t + 0.19, 0.045);
  }

  private clink(ctx: AudioContext, t: number, level: number): void {
    if (!this.sfxBus) return;
    const out = ctx.createGain();
    out.gain.value = level;
    out.connect(this.sfxBus);
    const base = 0.96 + Math.random() * 0.08;
    const partials: Array<[number, number]> = [
      [2637, 0.5],
      [4978, 1.0],
      [6645, 0.65],
      [8910, 0.35],
    ];
    for (const [freq, amp] of partials) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq * base;
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
    }
    setTimeout(() => out.disconnect(), 400);
  }

  /** Wiping fog off the window: squeaky friction arc. */
  fogWipe(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const dur = 0.48;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.14);
    g.gain.linearRampToValueAtTime(0.032, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(this.sfxBus);

    // Glass squeak: pitch rises then falls with hand pressure, slight wobble.
    const squeak = ctx.createOscillator();
    squeak.type = "sine";
    squeak.frequency.setValueAtTime(1050, t);
    squeak.frequency.exponentialRampToValueAtTime(1680, t + dur * 0.55);
    squeak.frequency.exponentialRampToValueAtTime(1240, t + dur);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 23;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = 28;
    wobble.connect(wobbleDepth).connect(squeak.frequency);
    squeak.connect(g);
    squeak.start(t);
    squeak.stop(t + dur + 0.02);
    wobble.start(t);
    wobble.stop(t + dur + 0.02);

    // Friction noise sweeping with the hand.
    const rub = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 5;
    bp.frequency.setValueAtTime(1300, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.55);
    bp.frequency.exponentialRampToValueAtTime(1500, t + dur);
    const rg = ctx.createGain();
    rg.gain.value = 0.5;
    rub.connect(bp).connect(rg).connect(g);
    rub.start(t);
    rub.stop(t + dur + 0.02);
    rub.onended = () => g.disconnect();
  }

  /**
   * Hawker cry: a shout-like formant blip (three syllable pulses, sawtooth
   * through vowel formants) — evokes "chai-garam-chai!" without fake speech.
   * pan -1..1, dist in bays (0 = beside you).
   */
  hawkerCry(pan: number, dist: number): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const level = 0.24 * distGain(dist);

    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    const muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = distCutoff(dist);
    muffle.connect(panner).connect(this.sfxBus);

    // Syllable rhythm: short-short-long, pitch arching like a call.
    const syllables: Array<[number, number, number, number]> = [
      // [offset, dur, f0Start, f0End]
      [0, 0.16, 196, 262],
      [0.21, 0.14, 220, 294],
      [0.42, 0.34, 262, 174],
    ];
    for (const [offset, dur, f0a, f0b] of syllables) {
      this.formantBlip(ctx, t + offset, dur, f0a, f0b, level, muffle);
    }
    setTimeout(() => panner.disconnect(), 1100);
  }

  /**
   * Bay gossip: stereo-panned, distance-gained filtered-noise babble.
   * Call with active=true as the player approaches a bay (updates pan/dist
   * live), active=false when leaving — it fades rather than cutting.
   */
  gossipMurmur(pan: number, dist: number, active: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.ambientBus) return;
    const t = ctx.currentTime;

    if (!active) {
      if (this.gossip) {
        this.gossip.envelope.gain.cancelScheduledValues(t);
        this.gossip.envelope.gain.setTargetAtTime(0, t, 0.18);
        if (this.gossip.timer !== null) {
          clearInterval(this.gossip.timer);
          this.gossip.timer = null;
        }
      }
      return;
    }

    if (!this.gossip) this.buildGossip(ctx);
    const g = this.gossip;
    if (!g) return;

    g.level = 0.13 * distGain(dist);
    for (const { node, fraction } of g.lfoDepths) {
      node.gain.setTargetAtTime(g.level * fraction, t, 0.15);
    }
    g.panner.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.12);
    g.filter.frequency.setTargetAtTime(
      clamp(950 / (1 + Math.max(0, dist) * 0.5), 380, 950),
      t,
      0.2,
    );
    g.envelope.gain.cancelScheduledValues(t);
    g.envelope.gain.setTargetAtTime(1, t, 0.25);

    if (g.timer === null) {
      // Random-walk the babble: swells, dips, occasional lull — several
      // people talking over each other, none of them intelligible.
      g.timer = setInterval(() => {
        if (!this.ctx || !this.gossip) return;
        const now = this.ctx.currentTime;
        const lull = Math.random() < 0.14;
        const target = this.gossip.level * (lull ? 0.12 : 0.45 + Math.random() * 0.75);
        this.gossip.babble.gain.setTargetAtTime(target, now, 0.09);
      }, 260);
    }
  }

  /**
   * PA announcement: two-tone chime + muffled formant phrase through a
   * 400 Hz–2.8 kHz megaphone bandpass with a touch of platform echo.
   * Ambient bed auto-ducks for the announcement, then restores.
   */
  paAnnouncement(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    // Megaphone chain: hard bandpass per MASTER_PLAN §11 + soft saturation.
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 400;
    hp.Q.value = 0.8;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2800;
    lp.Q.value = 0.8;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 2 - 1;
      curve[i] = Math.tanh(2.2 * x);
    }
    shaper.curve = curve;
    const out = ctx.createGain();
    out.gain.value = 0.5;
    hp.connect(lp).connect(shaper).connect(out).connect(this.sfxBus);

    // Short feedback echo: station roof, not a cathedral.
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.17;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    out.connect(delay).connect(feedback).connect(delay);
    delay.connect(wet).connect(this.sfxBus);

    // Chime: ding-dong.
    for (const [offset, freq] of [
      [0, 880],
      [0.34, 659],
    ] as Array<[number, number]>) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, t + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.42);
      osc.connect(g).connect(hp);
      osc.start(t + offset);
      osc.stop(t + offset + 0.45);
    }

    // Announcement phrase: low formant blips, cadence of speech, no words.
    const phrase: Array<[number, number, number]> = [
      [0.85, 0.22, 118],
      [1.12, 0.16, 132],
      [1.33, 0.3, 108],
      [1.72, 0.18, 124],
      [1.95, 0.42, 96],
    ];
    for (const [offset, dur, f0] of phrase) {
      this.formantBlip(ctx, t + offset, dur, f0, f0 * 0.88, 0.3, hp);
    }

    // Auto-duck, respecting a manual duck already in force.
    if (this.ambientBus) {
      this.paDucking = true;
      this.applyGains(0.1);
      if (this.paDuckTimer !== null) clearTimeout(this.paDuckTimer);
      this.paDuckTimer = setTimeout(() => {
        this.paDuckTimer = null;
        this.paDucking = false;
        this.applyDuck(0.3);
      }, 2700);
    }
    setTimeout(() => {
      out.disconnect();
      wet.disconnect();
    }, 3400);
  }

  /** Playing-card slap on a steel/wood sleeper-coach table. */
  cardSlap(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    // Crisp flick transient (card face snapping flat onto the table).
    const snap = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(1650, t);
    bp.frequency.exponentialRampToValueAtTime(760, t + 0.048);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.32, t + 0.004);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    snap.connect(bp).connect(sg).connect(this.sfxBus);
    snap.start(t, Math.random() * 0.8);
    snap.stop(t + 0.08);
    snap.onended = () => sg.disconnect();

    // Subtle edge whistle / air puff.
    const brush = this.noise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3200;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.11, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    brush.connect(hp).connect(bg).connect(this.sfxBus);
    brush.start(t, Math.random() * 0.8);
    brush.stop(t + 0.045);
    brush.onended = () => bg.disconnect();

    // Warm hollow wood/table thump underneath.
    const wood = ctx.createOscillator();
    wood.type = "triangle";
    wood.frequency.setValueAtTime(192, t);
    wood.frequency.exponentialRampToValueAtTime(92, t + 0.055);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.22, t);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    wood.connect(wg).connect(this.sfxBus);
    wood.start(t);
    wood.stop(t + 0.085);
    wood.onended = () => wg.disconnect();
  }

  /** Epiphany Snap: crisp finger snap + brass-gold harmonic aha! shimmer. */
  epiphanySnap(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    // Crisp finger-snap click.
    const snap = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2450, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.035);
    bp.Q.value = 3.1;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.42, t + 0.003);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    snap.connect(bp).connect(sg).connect(this.sfxBus);
    snap.start(t, Math.random() * 0.6);
    snap.stop(t + 0.07);
    snap.onended = () => sg.disconnect();

    // Shimmering D-major bell bloom (D5 · A5 · D6 · F#6).
    const chimeNotes: Array<[number, number, number, number]> = [
      [0.015, 587.33, 0.11, 0.52],
      [0.06, 880.0, 0.095, 0.58],
      [0.105, 1174.66, 0.075, 0.62],
      [0.15, 1479.98, 0.05, 0.68],
    ];
    for (const [offset, freq, amp, dur] of chimeNotes) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);
      osc.connect(g).connect(this.sfxBus);
      osc.start(t + offset);
      osc.stop(t + offset + dur + 0.03);
      osc.onended = () => g.disconnect();
    }
  }

  /** Bogie chorus clap: joyful staggered stereo-spread group hand-claps. */
  chorusClap(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const claps: Array<[number, number, number, number]> = [
      // [offset, pan, centerFreq, level]
      [0.0, -0.58, 1280, 0.22],
      [0.035, 0.45, 1520, 0.24],
      [0.078, -0.18, 1080, 0.2],
      [0.125, 0.68, 1740, 0.18],
      [0.175, -0.35, 1360, 0.21],
      [0.24, 0.12, 1190, 0.19],
    ];
    for (const [offset, pan, freq, level] of claps) {
      const at = t + offset + Math.random() * 0.018;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      panner.connect(this.sfxBus);

      const src = this.noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freq * (0.94 + Math.random() * 0.12);
      bp.Q.value = 1.35;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(level, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.095);
      src.connect(bp).connect(g).connect(panner);
      src.start(at, Math.random() * 1.1);
      src.stop(at + 0.11);
      src.onended = () => panner.disconnect();
    }
  }

  /** Vintage Indian Post-and-Telegraph relay clicks + warm brass desk-bell chime. */
  telegramChime(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    // Quick telegraph Morse tap-tap-tap.
    for (const offset of [0, 0.07, 0.145]) {
      const click = this.noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2100;
      bp.Q.value = 4.2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.16, t + offset);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.025);
      click.connect(bp).connect(cg).connect(this.sfxBus);
      click.start(t + offset, Math.random() * 0.5);
      click.stop(t + offset + 0.035);
      click.onended = () => cg.disconnect();
    }

    // Warm brass telegraph desk-bell ding (E5 + harmonic B5/E6).
    const bellAt = t + 0.22;
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(this.sfxBus);
    const partials: Array<[number, number, number]> = [
      [659.25, 1.0, 0.95],
      [1318.5, 0.42, 0.62],
      [1975.5, 0.22, 0.4],
      [2637.0, 0.12, 0.26],
    ];
    for (const [freq, amp, dur] of partials) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, bellAt);
      g.gain.linearRampToValueAtTime(amp, bellAt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, bellAt + dur);
      osc.connect(g).connect(out);
      osc.start(bellAt);
      osc.stop(bellAt + dur + 0.03);
    }
    setTimeout(() => out.disconnect(), 1300);
  }

  /** Iconic Indian Railways dual-chime locomotive horn (distant echoing swell). */
  locomotiveHorn(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(0.14, t + 0.18);
    bus.gain.setValueAtTime(0.14, t + 1.05);
    bus.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.exponentialRampToValueAtTime(1480, t + 0.25);
    lp.frequency.exponentialRampToValueAtTime(760, t + 1.8);
    lp.Q.value = 1.2;

    // Gentle open-plains slapback echo
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.26;

    bus.connect(lp).connect(this.sfxBus);
    lp.connect(delay).connect(wet).connect(this.sfxBus);

    // Classic warm major-sixth/triad Indian diesel/electric chime (F3 · A3 · C4 + subtle detune)
    const freqs = [174.61, 220.0, 261.63, 175.4];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = f > 200 ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(f * 0.985, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.12);
      osc.connect(bus);
      osc.start(t);
      osc.stop(t + 1.9);
    }

    // Subtle compressed-air breath layer
    const air = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 920;
    bp.Q.value = 0.9;
    const ag = ctx.createGain();
    ag.gain.value = 0.14;
    air.connect(bp).connect(ag).connect(bus);
    air.start(t, Math.random() * 0.5);
    air.stop(t + 1.88);

    setTimeout(() => {
      lp.disconnect();
      wet.disconnect();
      bus.disconnect();
    }, 2400);
  }

  /** Old brass manual platform bell (three warm clangs on halt arrival/departure). */
  stationBell(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const strikes = [0, 0.42, 0.86];
    for (const offset of strikes) {
      const at = t + offset + Math.random() * 0.025;
      const out = ctx.createGain();
      out.gain.value = 0.11;
      out.connect(this.sfxBus);
      const partials: Array<[number, number, number]> = [
        [523.25, 1.0, 0.72],
        [1046.5, 0.55, 0.5],
        [1418.0, 0.38, 0.36],
        [2110.0, 0.22, 0.24],
      ];
      for (const [freq, amp, dur] of partials) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(amp, at + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        osc.connect(g).connect(out);
        osc.start(at);
        osc.stop(at + dur + 0.03);
      }
      setTimeout(() => out.disconnect(), Math.round((offset + 1.0) * 1000));
    }
  }

  /** Delicate steel chai/kaapi tumbler rattle on a passing hawker tray. */
  cupClink(): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const taps = [0, 0.095, 0.23];
    for (let i = 0; i < taps.length; i++) {
      const at = t + taps[i] + Math.random() * 0.015;
      const out = ctx.createGain();
      out.gain.value = i === 1 ? 0.065 : 0.05;
      out.connect(this.sfxBus);
      const base = 1 + (Math.random() - 0.5) * 0.08;
      for (const [freq, amp] of [[2480, 0.55], [4120, 1.0], [6310, 0.4]] as Array<[number, number]>) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq * base;
        const g = ctx.createGain();
        g.gain.setValueAtTime(amp, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
        osc.connect(g).connect(out);
        osc.start(at);
        osc.stop(at + 0.16);
      }
      setTimeout(() => out.disconnect(), 500);
    }
  }

  // ------------------------------------------------------------ formant vox

  /**
   * One shout/voice syllable: sawtooth glottal source through three parallel
   * vowel formants (roughly /a/ → /e/ as it sounds), pitch gliding f0a→f0b.
   */
  private formantBlip(
    ctx: AudioContext,
    t: number,
    dur: number,
    f0a: number,
    f0b: number,
    level: number,
    dest: AudioNode,
  ): void {
    const src = ctx.createOscillator();
    src.type = "sawtooth";
    src.frequency.setValueAtTime(f0a, t);
    src.frequency.exponentialRampToValueAtTime(Math.max(40, f0b), t + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + Math.min(0.04, dur * 0.3));
    env.gain.setValueAtTime(level, t + dur * 0.65);
    env.gain.linearRampToValueAtTime(0, t + dur);

    // Formants glide slightly, like a mouth changing shape mid-call.
    const formants: Array<[number, number, number, number]> = [
      // [fStart, fEnd, Q, gain]
      [730, 530, 6, 1.0],
      [1090, 1840, 9, 0.55],
      [2440, 2480, 12, 0.22],
    ];
    for (const [fa, fb, q, amp] of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = q;
      bp.frequency.setValueAtTime(fa, t);
      bp.frequency.exponentialRampToValueAtTime(fb, t + dur);
      const fg = ctx.createGain();
      fg.gain.value = amp;
      src.connect(bp).connect(fg).connect(env);
    }
    // A little direct body so it doesn't sound like a pure filter whistle.
    const body = ctx.createBiquadFilter();
    body.type = "lowpass";
    body.frequency.value = 520;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.35;
    src.connect(body).connect(bodyGain).connect(env);

    env.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
    src.onended = () => env.disconnect();
  }

  // --------------------------------------------------------- ambient graph

  private buildFan(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientBus) return;

    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.ambientBus);
    this.fanGainNode = out;

    // Motor hum: fundamental + octave, mains-flavoured.
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = this.profile.fanFreq;
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.55;
    osc.connect(oscGain).connect(out);
    this.fanOsc = osc;

    const harm = ctx.createOscillator();
    harm.type = "sine";
    harm.frequency.value = this.profile.fanFreq * 2;
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.18;
    harm.connect(harmGain).connect(out);

    // Blade whoosh: bandpassed noise, amplitude-pulsed at blade-pass rate.
    const whoosh = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 480;
    bp.Q.value = 0.5;
    const whooshGain = ctx.createGain();
    whooshGain.gain.value = 0.5;
    whoosh.connect(bp).connect(whooshGain).connect(out);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7.3;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.16;
    lfo.connect(lfoDepth).connect(whooshGain.gain);

    osc.start();
    harm.start();
    whoosh.start();
    lfo.start();
    this.fanNodes = {
      stop: () => {
        for (const n of [osc, harm, whoosh, lfo]) {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        }
        out.disconnect();
      },
    };
  }

  private buildWind(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientBus) return;
    const src = this.noise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 620;
    lp.Q.value = 0.4;
    const out = ctx.createGain();
    out.gain.value = 0;
    src.connect(lp).connect(out).connect(this.ambientBus);
    this.windGainNode = out;
    src.start();
    this.windNodes = {
      stop: () => {
        try {
          src.stop();
        } catch {
          /* already stopped */
        }
        out.disconnect();
      },
    };
  }

  private buildSteam(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientBus) return;
    const src = this.noise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3800;
    const out = ctx.createGain();
    out.gain.value = 0;
    src.connect(hp).connect(out).connect(this.ambientBus);
    // Slow breathing LFO so the pantry hiss comes and goes like real steam.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0; // set to ±50% of steam level in applyCoach
    lfo.connect(lfoDepth).connect(out.gain);
    this.steamLfoDepth = lfoDepth;
    this.steamGainNode = out;
    src.start();
    lfo.start();
    this.steamNodes = {
      stop: () => {
        for (const n of [src, lfo]) {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        }
        out.disconnect();
      },
    };
  }

  private buildGossip(ctx: AudioContext): void {
    if (!this.ambientBus) return;
    const src = this.noise(ctx);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1500;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 640;
    filter.Q.value = 0.7;

    const babble = ctx.createGain();
    babble.gain.value = 0;
    const envelope = ctx.createGain();
    envelope.gain.value = 0;
    const panner = ctx.createStereoPanner();

    src.connect(lp).connect(filter).connect(babble).connect(envelope);
    envelope.connect(panner).connect(this.ambientBus);

    // Syllable-rate AM from three incommensurate LFOs = overlapping talkers.
    const lfos: OscillatorNode[] = [];
    const lfoDepths: Array<{ node: GainNode; fraction: number }> = [];
    for (const [rate, fraction] of [
      [3.7, 0.35],
      [5.3, 0.25],
      [1.9, 0.3],
    ] as Array<[number, number]>) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const d = ctx.createGain();
      d.gain.value = 0; // scaled to babble level in gossipMurmur()
      lfo.connect(d).connect(babble.gain);
      lfo.start();
      lfos.push(lfo);
      lfoDepths.push({ node: d, fraction });
    }
    // Slow formant wander.
    const wander = ctx.createOscillator();
    wander.frequency.value = 0.43;
    const wanderDepth = ctx.createGain();
    wanderDepth.gain.value = 160;
    wander.connect(wanderDepth).connect(filter.frequency);
    wander.start();
    lfos.push(wander);

    src.start();
    this.gossip = {
      envelope,
      babble,
      filter,
      panner,
      lfoDepths,
      level: 0,
      timer: null,
      stop: () => {
        for (const n of [src, ...lfos]) {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        }
        panner.disconnect();
      },
    };
  }

  // -------------------------------------------------------------- chuk-chuk

  /**
   * Lookahead scheduler (50 ms tick, 150 ms horizon). Each "pair" is the two
   * bogies crossing a rail joint — chuk-chuk — then a gap. Pair interval and
   * level follow smoothed speed; silent when stationary.
   */
  private scheduleChuk(): void {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;

    // Smooth speed toward target so tempo bends instead of jumping.
    this.speed += (this.targetSpeed - this.speed) * 0.12;
    if (Math.abs(this.targetSpeed - this.speed) < 0.001) {
      this.speed = this.targetSpeed;
    }

    // Wind + fan pitch ride the smoothed speed.
    const t = ctx.currentTime;
    if (this.windGainNode) {
      const wind = this.profile.windGain * this.speed * this.speed;
      this.windGainNode.gain.setTargetAtTime(wind, t, 0.3);
    }
    if (this.fanOsc) {
      this.fanOsc.frequency.setTargetAtTime(
        this.profile.fanFreq * (1 + this.speed * 0.04),
        t,
        0.5,
      );
    }

    if (this.speed < 0.02) {
      this.nextChukTime = Math.max(this.nextChukTime, t + 0.1);
      return;
    }

    const pairInterval = lerp(1.15, 0.36, this.speed);
    const intraPair = lerp(0.16, 0.085, this.speed);
    while (this.nextChukTime < t + 0.15) {
      const at = Math.max(this.nextChukTime, t);
      this.chukHit(ctx, at, 1);
      this.chukHit(ctx, at + intraPair, 0.78);
      if (Math.random() < this.profile.rattle * this.speed) {
        this.rattleTick(ctx, at + intraPair + 0.05 + Math.random() * 0.12);
      }
      this.nextChukTime = at + pairInterval;
    }
  }

  private chukHit(ctx: AudioContext, t: number, accent: number): void {
    if (!this.ambientBus) return;
    const level =
      0.34 * accent * this.profile.chukGain * lerp(0.35, 1, this.speed);

    // Rail-joint clack: short lowpassed noise burst…
    const src = this.noise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = lerp(500, 1100, this.speed);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(lp).connect(g).connect(this.ambientBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.11);
    src.onended = () => g.disconnect();

    // …over a body thump through the coach floor.
    const thump = ctx.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(84, t);
    thump.frequency.exponentialRampToValueAtTime(52, t + 0.1);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(level * 0.8, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    thump.connect(tg).connect(this.ambientBus);
    thump.start(t);
    thump.stop(t + 0.15);
    thump.onended = () => tg.disconnect();
  }

  /** Loose luggage / berth-chain tick, Sleeper flavour. */
  private rattleTick(ctx: AudioContext, t: number): void {
    if (!this.ambientBus) return;
    const src = this.noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400 + Math.random() * 1600;
    bp.Q.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.028 * this.profile.chukGain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(bp).connect(g).connect(this.ambientBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.07);
    src.onended = () => g.disconnect();
  }

  // ---------------------------------------------------------------- helpers

  /** Context if started and running; null → caller no-ops silently. */
  private ready(): AudioContext | null {
    return this.running && this.ctx ? this.ctx : null;
  }

  private applyDuck(timeConstant: number): void {
    this.applyGains(timeConstant);
  }

  private applyCoach(fadeSeconds: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const tc = Math.max(0.05, fadeSeconds / 3);
    this.fanGainNode?.gain.setTargetAtTime(this.profile.fanGain, t, tc);
    // Steam LFO breathes ±50% around the coach's steam level.
    this.steamGainNode?.gain.setTargetAtTime(this.profile.steamGain, t, tc);
    this.steamLfoDepth?.gain.setTargetAtTime(this.profile.steamGain * 0.5, t, tc);
  }

  private makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pinkened white noise: one-pole lowpass in the generation so
    // every consumer starts from a less harsh source.
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.9;
    }
    return buffer;
  }

  private noise(ctx: AudioContext): AudioBufferSourceNode {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    return src;
  }
}
