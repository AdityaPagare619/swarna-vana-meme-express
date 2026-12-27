/**
 * "Har Dibbe Mein" — 53s Trailer-Cut Living Sketchbook Opening
 *
 * Synced frame-for-frame to `/opening_seq/opening_remix.mp3` (53.09s studio trailer remix,
 * 90 BPM beat-matched, equal-power crossfaded, normalized to -14.5 LUFS) with:
 *  - Real 3D physical sketchbook page-turn transitions + synthesized paper-rustle foley
 *  - Live Web Audio SFX bed (soft dawn horn, Raag Yaman syllable chimes, tape-snap stamps, arrival bell)
 *  - Interactive `<canvas>` marigold petals & origami diamond particle physics (gusts on chorus drop!)
 *  - Kinetic whip-pans, 12fps Spider-Verse halftone burst stamps & live Indic syllable reveals on sarvi.jpg
 *  - 3 animated H.264 morph clips (souls_alive, morph_souls_chorus, morph_hero_outro)
 *  - Full 2:59 `Har_Dibbe_Mein.mp3` remains untouched in `/audio/radio/hi.mp3` for the in-train FM Radio!
 */

import { bgmGate } from '../audio/bgmGate';

export interface OpeningCutsceneOptions {
  onStartBoard: () => void;
  onOpenByok?: () => void;
}

interface LyricCue {
  t: number;
  line: string;
  gloss?: string;
}

interface BeatScene {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  image: string;
  video?: { src: string; duration: number };
  enterAnim: 'whip' | 'turn' | 'burst' | 'rise';
  kbClass: string;
  burst?: { text: string; color: string; delayMs: number };
  marginStamp?: { kicker: string; text: string };
  showIndicStamps?: boolean;
  showSarviTiles?: boolean;
  showMemeWhips?: boolean;
  showFinalCta?: boolean;
  gustMode: 'calm' | 'warm' | 'gust' | 'twinkle' | 'party' | 'finale';
}

const REMIX_URL = '/opening_seq/opening_remix.mp3';
const ENERGY_URL = '/opening_seq/remix_energy.json';
const DURATION_FALLBACK = 53.09;

// Exact timestamps matching `opening_remix.mp3` v2 splice timeline!
const SCENES: readonly BeatScene[] = [
  {
    id: 'dawn',
    label: 'Dawn',
    startSec: 0,
    endSec: 9.48,
    image: '/opening_seq/hero.jpg',
    enterAnim: 'whip',
    kbClass: 'kb-dawn',
    marginStamp: {
      kicker: '12904 · 06:15 AM',
      text: 'Amit · 0 local words.\n11 tongues ahead.',
    },
    gustMode: 'calm',
  },
  {
    id: 'souls',
    label: 'Warmth',
    startSec: 9.48,
    endSec: 19.93,
    image: '/opening_seq/souls.jpg',
    video: { src: '/opening_seq/souls_alive.mp4', duration: 3.0 },
    enterAnim: 'turn',
    kbClass: 'kb-souls',
    showIndicStamps: true,
    marginStamp: {
      kicker: 'EVERY COACH',
      text: 'Different tongues.\nOne warm heart.',
    },
    gustMode: 'warm',
  },
  {
    id: 'chorus',
    label: 'Chorus',
    startSec: 19.93,
    endSec: 28.78,
    image: '/opening_seq/chorus.jpg',
    video: { src: '/opening_seq/morph_souls_chorus.mp4', duration: 3.0 },
    enterAnim: 'burst',
    kbClass: 'kb-chorus',
    burst: { text: 'CLICK! CLACK!', color: '#c93e16', delayMs: 2200 },
    gustMode: 'gust',
  },
  {
    id: 'sarvi',
    label: 'Sarvi',
    startSec: 28.78,
    endSec: 37.70,
    image: '/opening_seq/sarvi.jpg',
    enterAnim: 'turn',
    kbClass: 'kb-sarvi',
    showSarviTiles: true,
    burst: { text: 'क → A!', color: '#6c3a8a', delayMs: 700 },
    marginStamp: {
      kicker: 'SARVI · AKSHARA',
      text: 'Crack every word\nletter by letter.',
    },
    gustMode: 'twinkle',
  },
  {
    id: 'memes',
    label: 'Coach D1',
    startSec: 37.70,
    endSec: 44.80,
    image: '/opening_seq/memes.jpg',
    enterAnim: 'whip',
    kbClass: 'kb-memes-wide',
    showMemeWhips: true,
    gustMode: 'party',
  },
  {
    id: 'outro',
    label: 'Arrival',
    startSec: 44.80,
    endSec: 54.0,
    image: '/opening_seq/outro.jpg',
    video: { src: '/opening_seq/morph_hero_outro.mp4', duration: 3.0 },
    enterAnim: 'turn',
    kbClass: 'kb-outro',
    showFinalCta: true,
    gustMode: 'finale',
  },
];

// Beat-exact lyrics for the 53.09s remixed cut
const LYRIC_CUES: readonly LyricCue[] = [
  { t: 0, line: '' },
  { t: 0.4, line: '♪ Dawn flute, guitar & distant rails…', gloss: 'Har Dibbe Mein · Trailer Cut' },
  { t: 3.6, line: 'Amit slides the door as the stations fly by' },
  { t: 9.6, line: 'Har dibbe mein ek nayi hi bahaar hai', gloss: 'In every coach, a brand-new spring' },
  { t: 14.5, line: 'Zabaanein alag par dil wahi dildaar hai', gloss: 'Different tongues, the same warm heart' },
  { t: 20.1, line: 'Suno ye kahaani, to the click and the clack!', gloss: 'Listen to this story…' },
  { t: 24.4, line: 'We are learning the worlds on this endless track' },
  { t: 28.9, line: 'Yeah this is the way that we learn and we flow' },
  { t: 33.4, line: 'In the heart of the journey we continue to grow' },
  { t: 37.8, line: 'Bengali ki mithaas ya Punjabi ka josh!', gloss: 'Sweetness of Bengali or energy of Punjabi!' },
  { t: 44.9, line: 'Suno ye kahaani, let it echo and ring…' },
  { t: 48.2, line: 'To the tune that the iron tracks always sing. ♪' },
];

// Exact positions of the painted pastel squares floating out of Sarvi in `sarvi.jpg`
const SARVI_TILES = [
  { char: 'क', rom: 'ka', x: 46.8, y: 31.8, d: 0.25 },
  { char: 'ा', rom: 'ā', x: 50.6, y: 34.0, d: 0.55 },
  { char: 'न', rom: 'na', x: 56.2, y: 29.8, d: 0.85 },
  { char: 'వ', rom: 'va', x: 61.8, y: 34.2, d: 1.15 },
  { char: 'ন', rom: 'no', x: 68.0, y: 32.8, d: 1.45 },
  { char: 'ਨ', rom: 'na', x: 73.7, y: 28.0, d: 1.75 },
  { char: 'മ', rom: 'ma', x: 80.2, y: 27.2, d: 2.05 },
  { char: 'ગ', rom: 'ga', x: 53.3, y: 45.2, d: 1.05 },
  { char: 'ଅ', rom: 'a', x: 57.5, y: 55.6, d: 1.35 },
  { char: 'ৰ', rom: 'ra', x: 64.5, y: 52.8, d: 1.65 },
  { char: 'ಕ', rom: 'ka', x: 71.0, y: 50.8, d: 1.95 },
  { char: 'ல', rom: 'la', x: 77.2, y: 47.0, d: 2.25 },
];

const INDIC_STAMPS = [
  { text: 'नमस्कार', sub: 'HI / MR', x: 5.5, y: 18, rot: -7, col: '#b83b14', d: 0.4 },
  { text: 'ನಮಸ್ಕಾರ', sub: 'KN', x: 82.5, y: 19, rot: 7, col: '#1b6e68', d: 1.2 },
  { text: 'வணக்கம்', sub: 'TA', x: 4.5, y: 76, rot: 6, col: '#6c3a8a', d: 2.0 },
  { text: 'নমস্কার', sub: 'BN', x: 83.5, y: 74, rot: -6, col: '#9e5d0c', d: 2.8 },
];

// Gentle synthesized Indian-inspired foley engine (zero external files!)
class SketchbookFoley {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  enabled = true;

  init(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  /** Crisp physical sketchbook page-turn rustle */
  pageTurn(): void {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(2400, now);
    filt.frequency.exponentialRampToValueAtTime(620, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
    src.connect(filt).connect(g).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.32);
  }

  /** Soft sticker / masking-tape snap */
  tapeSnap(): void {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    src.connect(filt).connect(g).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.08);
  }

  /** Delicate Raag Yaman sparkle chime as Sarvi reveals Indic syllables */
  chime(step: number): void {
    if (!this.enabled || !this.ctx) return;
    const scale = [523.25, 587.33, 659.25, 739.99, 783.99, 880.0, 987.77, 1046.5];
    const freq = scale[step % scale.length];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Warm muted railway brass departure chord at dawn or arrival bell at outro */
  trainBell(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, now + i * 0.05);
      g.gain.linearRampToValueAtTime(0.036 / (i + 1), now + i * 0.05 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      osc.connect(g).connect(this.ctx!.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + 1.2);
    });
  }
}

interface Petal {
  x: number; y: number; vx: number; vy: number;
  size: number; rot: number; vrot: number; kind: 'petal' | 'star' | 'spark';
  alpha: number; color: string;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function sceneIndexAt(sec: number): number {
  for (let i = SCENES.length - 1; i >= 0; i--) {
    if (sec >= SCENES[i].startSec) return i;
  }
  return 0;
}

function lyricAt(sec: number): LyricCue {
  for (let i = LYRIC_CUES.length - 1; i >= 0; i--) {
    if (sec >= LYRIC_CUES[i].t) return LYRIC_CUES[i];
  }
  return LYRIC_CUES[0];
}

export function renderOpeningCutscene(
  container: HTMLElement,
  opts: OpeningCutsceneOptions,
): () => void {
  let destroyed = false;
  let started = false;
  let isPlaying = false;
  let showLyrics = true;
  let activeSceneIdx = 0;
  let duration = DURATION_FALLBACK;
  let virtualTime = 0;
  let lastFrame = performance.now();
  let lastLyric = '';
  let lastMemeBeat = '';
  let rafId = 0;
  let energyStep = 0.1;
  let energyVals: number[] = [];
  let firedTileChimes = new Set<number>();
  let burstTimers: number[] = [];

  const foley = new SketchbookFoley();
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let freqBuf: Uint8Array<ArrayBuffer> | null = null;

  const audio = new Audio(REMIX_URL);
  audio.preload = 'auto';
  audio.volume = 0.84;
  // Intro film is a song: it obeys the shared persisted song mute
  // (bgmGate), including changes while the film is up. Foley follows
  // the same gate, ANDed with the viewer's own FX toggle.
  let fxOn = true;
  const applySongMute = (muted: boolean): void => {
    const silenced = muted || bgmGate.isMasterMuted;
    audio.muted = silenced;
    foley.enabled = fxOn && !silenced;
    const btn = container.querySelector<HTMLButtonElement>('#film-master-mute');
    if (btn) {
      btn.textContent = bgmGate.isMasterMuted ? '🔇' : '🔊';
      btn.setAttribute('aria-pressed', String(bgmGate.isMasterMuted));
      btn.classList.toggle('is-active', !bgmGate.isMasterMuted);
    }
  };
  applySongMute(bgmGate.isMuted);
  const unsubscribeBgm = bgmGate.subscribe((st) => applySongMute(st.muted));

  SCENES.forEach((s) => { const im = new Image(); im.src = s.image; });
  void fetch(ENERGY_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { step?: number; duration?: number; values?: number[] } | null) => {
      if (!destroyed && data && Array.isArray(data.values)) {
        energyStep = data.step || 0.1;
        energyVals = data.values;
        if (data.duration && data.duration > 10) duration = data.duration;
      }
    })
    .catch(() => { /* graceful fallback */ });

  container.innerHTML = `
    <section class="sve-film" id="sve-film" aria-label="Har Dibbe Mein — Trailer Opening Film">
      <div class="sve-film-stage" id="film-stage">
        <div class="sve-film-canvas" id="film-canvas">
          <div class="sve-film-layer is-shown" id="film-layer-a"></div>
          <div class="sve-film-layer" id="film-layer-b"></div>
          <div class="sve-film-turn-sheet" id="film-turn-sheet" aria-hidden="true"></div>
          <div class="sve-film-sunbeams" id="film-sunbeams" aria-hidden="true"></div>
          <div class="sve-film-overlays" id="film-overlays"></div>
        </div>
        <canvas class="sve-film-fx-canvas" id="film-fx" aria-hidden="true"></canvas>
        <div class="sve-film-paper-vignette" aria-hidden="true"></div>
      </div>

      <div class="sve-film-cover" id="film-cover">
        <span class="sve-film-eyebrow">12904 · SWARNA VANA EXPRESS</span>
        <h1 class="sve-film-title">Har Dibbe<br />Mein</h1>
        <p class="sve-film-tagline">A 53-second sketchbook film<br />of India’s eleven tongues.</p>
        <button type="button" class="sve-film-play-stamp" id="film-start-btn">
          <span class="sve-film-play-icon">▶</span>
          <span>Play Opening Film</span>
        </button>
        <small class="sve-film-sound-hint">♪ 0:53 remixed cut · sound + foley on</small>
      </div>

      <header class="sve-film-corner-bar">
        ${opts.onOpenByok ? `<button type="button" class="sve-film-whisper" id="film-key">🔑 API Key</button>` : ''}
        <button type="button" class="sve-film-whisper is-skip" id="film-skip">Skip ›</button>
      </header>

      <div class="sve-film-subtitle" id="film-sub">
        <span id="film-sub-main"></span>
        <small id="film-sub-gloss"></small>
      </div>

      <footer class="sve-film-hud" id="film-hud">
        <div class="sve-film-hud-inner">
          <button type="button" class="sve-film-hud-btn" id="film-toggle" title="Play / Pause (Space)">⏸</button>
          <span class="sve-film-hud-time" id="film-time">0:00</span>
          <div class="sve-film-scrub">
            <div class="sve-film-scrub-fill" id="film-scrub-fill"></div>
            <input type="range" id="film-scrub-input" min="0" max="${DURATION_FALLBACK}" step="0.1" value="0" aria-label="Film timeline" />
            <div class="sve-film-markers">
              ${SCENES.map((s) => `<button type="button" class="sve-film-dot" data-jump="${s.startSec}" style="left:${((s.startSec / DURATION_FALLBACK) * 100).toFixed(2)}%;" title="${s.label} (${fmtTime(s.startSec)})"></button>`).join('')}
            </div>
          </div>
          <span class="sve-film-hud-time" id="film-dur">${fmtTime(DURATION_FALLBACK)}</span>
          <button type="button" class="sve-film-hud-btn is-active" id="film-master-mute" title="Master mute — silence everything" aria-pressed="false">🔊</button>
          <button type="button" class="sve-film-hud-btn is-active" id="film-fx-btn" title="Toggle paper-turn & chime foley">FX</button>
          <button type="button" class="sve-film-hud-btn is-active" id="film-cc" title="Toggle lyric captions">CC</button>
          <button type="button" class="sve-film-hud-btn" id="film-restart" title="Replay">↺</button>
        </div>
      </footer>

      <div class="sve-film-exit-veil" id="film-exit-veil" aria-hidden="true"></div>
    </section>
  `;

  const root = container.querySelector<HTMLElement>('#sve-film')!;
  const canvasEl = container.querySelector<HTMLElement>('#film-canvas')!;
  const layerA = container.querySelector<HTMLElement>('#film-layer-a')!;
  const layerB = container.querySelector<HTMLElement>('#film-layer-b')!;
  const turnSheet = container.querySelector<HTMLElement>('#film-turn-sheet')!;
  const overlays = container.querySelector<HTMLElement>('#film-overlays')!;
  const cover = container.querySelector<HTMLElement>('#film-cover')!;
  const sub = container.querySelector<HTMLElement>('#film-sub')!;
  const subMain = container.querySelector<HTMLElement>('#film-sub-main')!;
  const subGloss = container.querySelector<HTMLElement>('#film-sub-gloss')!;
  const toggleBtn = container.querySelector<HTMLButtonElement>('#film-toggle')!;
  const fxBtn = container.querySelector<HTMLButtonElement>('#film-fx-btn')!;
  applySongMute(bgmGate.isMuted); // sync master-mute glyph with persisted state
  const ccBtn = container.querySelector<HTMLButtonElement>('#film-cc')!;
  const timeEl = container.querySelector<HTMLElement>('#film-time')!;
  const durEl = container.querySelector<HTMLElement>('#film-dur')!;
  const scrubFill = container.querySelector<HTMLElement>('#film-scrub-fill')!;
  const scrubInput = container.querySelector<HTMLInputElement>('#film-scrub-input')!;
  const exitVeil = container.querySelector<HTMLElement>('#film-exit-veil')!;
  const fxCanvas = container.querySelector<HTMLCanvasElement>('#film-fx')!;
  const fxCtx = fxCanvas.getContext('2d');

  // Dynamic marigold petal & origami sparkle particle physics
  const petals: Petal[] = [];
  const palette = ['#ff9e24', '#e85d1a', '#ffd45e', '#d64526', '#f2be42'];
  function resizeFx(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    fxCanvas.width = Math.floor(window.innerWidth * dpr);
    fxCanvas.height = Math.floor(window.innerHeight * dpr);
    if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFx();
  window.addEventListener('resize', resizeFx);

  function seedPetals(n: number): void {
    petals.length = 0;
    for (let i = 0; i < n; i++) {
      petals.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: 14 + Math.random() * 24,
        vy: 18 + Math.random() * 28,
        size: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        kind: i % 5 === 0 ? 'star' : i % 3 === 0 ? 'spark' : 'petal',
        alpha: 0.25 + Math.random() * 0.45,
        color: palette[i % palette.length],
      });
    }
  }
  seedPetals(26);

  function stepFx(dt: number, energy: number, mode: BeatScene['gustMode']): void {
    if (!fxCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    fxCtx.clearRect(0, 0, w, h);

    const wind = mode === 'gust' ? 210 + energy * 180 : mode === 'party' ? 110 + energy * 90 : mode === 'finale' ? 85 : mode === 'warm' ? 40 : 28;
    const lift = mode === 'twinkle' ? -22 : mode === 'finale' ? -14 : 26;

    for (const p of petals) {
      p.x += (p.vx + wind * 0.45) * dt;
      p.y += (p.vy + lift * 0.5) * dt;
      p.rot += p.vrot * (mode === 'gust' ? 2.4 : 1) * dt;
      if (p.x > w + 24) p.x = -20;
      if (p.y > h + 24) { p.y = -20; p.x = Math.random() * w; }
      if (p.y < -28) { p.y = h + 16; p.x = Math.random() * w; }

      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.globalAlpha = Math.min(0.85, p.alpha * (mode === 'gust' || mode === 'finale' ? 1.45 : 0.95));
      fxCtx.fillStyle = p.color;
      if (p.kind === 'petal') {
        fxCtx.beginPath();
        fxCtx.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
        fxCtx.fill();
      } else if (p.kind === 'star') {
        fxCtx.beginPath();
        fxCtx.moveTo(0, -p.size);
        fxCtx.lineTo(p.size * 0.45, 0);
        fxCtx.lineTo(0, p.size);
        fxCtx.lineTo(-p.size * 0.45, 0);
        fxCtx.closePath();
        fxCtx.fill();
      } else {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size * 0.34 * (1 + energy * 0.45), 0, Math.PI * 2);
        fxCtx.fill();
      }
      fxCtx.restore();
    }
  }

  let frontLayer = layerA;
  let backLayer = layerB;
  let activeVideo: HTMLVideoElement | null = null;

  function setupAnalyserOnce(): void {
    if (audioCtx) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqBuf = new Uint8Array(analyser.frequencyBinCount);
      foley.init(audioCtx);
    } catch {
      analyser = null;
    }
  }

  function currentEnergy(t: number): number {
    if (analyser && freqBuf && isPlaying) {
      analyser.getByteFrequencyData(freqBuf);
      const sum = freqBuf[1] + freqBuf[2] + freqBuf[3] + freqBuf[4];
      return Math.min(1, sum / (255 * 2.9));
    }
    if (energyVals.length) {
      const i = Math.min(energyVals.length - 1, Math.max(0, Math.floor(t / energyStep)));
      return energyVals[i];
    }
    return 0.25;
  }

  function clearBurstTimers(): void {
    burstTimers.forEach((id) => clearTimeout(id));
    burstTimers = [];
  }

  function renderSceneInto(layer: HTMLElement, scene: BeatScene, offsetSec: number): void {
    layer.innerHTML = `<img class="sve-film-img ${scene.kbClass}" src="${scene.image}" alt="${scene.label}" decoding="async" />`;
    activeVideo = null;
    if (scene.video && offsetSec < scene.video.duration - 0.12) {
      const vid = document.createElement('video');
      vid.className = 'sve-film-vid';
      vid.src = scene.video.src;
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.currentTime = Math.max(0, offsetSec);
      vid.addEventListener('ended', () => vid.classList.add('is-fading-out'), { once: true });
      layer.appendChild(vid);
      activeVideo = vid;
      if (isPlaying) vid.play().catch(() => { /* static crisp JPG beneath */ });
    }
  }

  function buildOverlays(scene: BeatScene): string {
    const parts: string[] = [];

    if (scene.marginStamp) {
      parts.push(`
        <aside class="sve-film-stamp-card">
          <span class="sve-film-tape" aria-hidden="true"></span>
          <small>${scene.marginStamp.kicker}</small>
          <p>${scene.marginStamp.text.replace(/\n/g, '<br />')}</p>
        </aside>
      `);
    }

    if (scene.burst) {
      parts.push(`
        <div class="sve-film-burst" id="film-burst" style="--burst-col:${scene.burst.color};">
          <span>${scene.burst.text}</span>
        </div>
      `);
    }

    if (scene.showIndicStamps) {
      parts.push(`
        <div class="sve-film-indic-wrap" aria-hidden="true">
          ${INDIC_STAMPS.map((w) => `
            <span class="sve-film-indic-slip" style="left:${w.x}%;top:${w.y}%;color:${w.col};--r:${w.rot}deg;animation-delay:${w.d}s;">
              <b>${w.text}</b><small>${w.sub}</small>
            </span>
          `).join('')}
        </div>
      `);
    }

    if (scene.showSarviTiles) {
      parts.push(`
        <div class="sve-film-tiles" aria-hidden="true">
          ${SARVI_TILES.map((t, i) => `
            <span class="sve-film-tile" id="ft-${i}" style="left:${t.x}%;top:${t.y}%;animation-delay:${t.d.toFixed(2)}s;">
              <b>${t.char}</b>
              <small>${t.rom}</small>
            </span>
          `).join('')}
        </div>
      `);
    }

    if (scene.showMemeWhips) {
      parts.push(`<div class="sve-film-meme-callout" id="film-meme-callout" aria-hidden="true"></div>`);
    }

    if (scene.showFinalCta) {
      parts.push(`
        <div class="sve-film-finale" id="film-finale">
          <span class="sve-film-eyebrow">FINAL HALT · TICKET VERIFIED</span>
          <h2>Your seat is<br />waiting, Amit.</h2>
          <button type="button" class="sve-film-play-stamp is-final" id="film-board-btn">
            <span>🚂 Step Aboard the Express</span>
          </button>
          <button type="button" class="sve-film-replay-link" id="film-replay-btn">↺ Replay 0:53 Cut</button>
        </div>
      `);
    }

    return parts.join('');
  }

  function showScene(nextIdx: number, offsetSec = 0, immediate = false): void {
    clearBurstTimers();
    activeSceneIdx = nextIdx;
    firedTileChimes.clear();
    const scene = SCENES[nextIdx];

    if (!immediate && started) {
      if (scene.enterAnim === 'turn') {
        turnSheet.classList.remove('is-turning');
        void turnSheet.offsetWidth;
        turnSheet.classList.add('is-turning');
        foley.pageTurn();
      } else if (scene.enterAnim === 'whip' || scene.enterAnim === 'burst') {
        canvasEl.classList.remove('is-whip', 'is-punch');
        void canvasEl.offsetWidth;
        canvasEl.classList.add(scene.enterAnim === 'burst' ? 'is-punch' : 'is-whip');
        foley.tapeSnap();
      }
      if (scene.id === 'outro') {
        burstTimers.push(window.setTimeout(() => foley.trainBell(), 2900));
      }
    }

    if (immediate) {
      renderSceneInto(frontLayer, scene, offsetSec);
      frontLayer.classList.add('is-shown');
      backLayer.classList.remove('is-shown');
    } else {
      const incoming = backLayer;
      const outgoing = frontLayer;
      renderSceneInto(incoming, scene, offsetSec);
      void incoming.offsetWidth;
      incoming.classList.add('is-shown');
      outgoing.classList.remove('is-shown');
      frontLayer = incoming;
      backLayer = outgoing;
    }

    overlays.innerHTML = buildOverlays(scene);
    lastMemeBeat = '';

    // Schedule punchy Spider-Verse burst stamp reveal
    if (scene.burst) {
      const delay = Math.max(0, scene.burst.delayMs - offsetSec * 1000);
      burstTimers.push(window.setTimeout(() => {
        const b = overlays.querySelector('#film-burst');
        if (b) {
          b.classList.add('is-slammed');
          foley.tapeSnap();
        }
      }, delay));
    }

    // Gentle woodblock pops for Indic stamps on `souls`
    if (scene.showIndicStamps && started) {
      INDIC_STAMPS.forEach((s) => {
        const d = Math.max(0, (s.d - offsetSec) * 1000);
        burstTimers.push(window.setTimeout(() => foley.tapeSnap(), d));
      });
    }

    overlays.querySelector('#film-board-btn')?.addEventListener('click', exitGracefully);
    overlays.querySelector('#film-replay-btn')?.addEventListener('click', restartFilm);
    updateDynamicBeats(virtualTime);
  }

  function updateDynamicBeats(t: number): void {
    const scene = SCENES[activeSceneIdx];

    // Ripple gentle Raag Yaman chimes as each Sarvi syllable pops!
    if (scene.id === 'sarvi' && isPlaying) {
      const local = t - scene.startSec;
      SARVI_TILES.forEach((tile, i) => {
        if (local >= tile.d && !firedTileChimes.has(i)) {
          firedTileChimes.add(i);
          if (i % 2 === 0) foley.chime(i / 2);
        }
      });
    }

    // Coach D1 energetic whip-pans hitting Bengali Dada -> Punjabi Legend -> All 6!
    if (scene.id === 'memes') {
      const box = overlays.querySelector<HTMLElement>('#film-meme-callout');
      let phase = 'bn';
      let label = 'নমস্কার · Bengali ki mithaas!';
      let cls = 'is-bn';
      let pan = 'pan-bn';

      if (t >= 40.55 && t < 43.1) {
        phase = 'pa';
        label = 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ · Punjabi ka josh!';
        cls = 'is-pa';
        pan = 'pan-pa';
      } else if (t >= 43.1) {
        phase = 'all';
        label = '6 legends here · 12 waiting in Coach D1!';
        cls = 'is-all';
        pan = 'pan-all-snap';
      }

      if (phase !== lastMemeBeat) {
        lastMemeBeat = phase;
        const img = frontLayer.querySelector<HTMLImageElement>('.sve-film-img');
        if (img) {
          img.classList.remove('kb-memes-wide', 'pan-bn', 'pan-pa', 'pan-all-snap');
          img.classList.add(pan);
        }
        if (box) {
          box.className = `sve-film-meme-callout ${cls}`;
          void box.offsetWidth;
          box.classList.add('is-slammed');
          box.textContent = label;
          if (started) foley.tapeSnap();
        }
      }
    }

    if (scene.id === 'outro') {
      overlays.querySelector('#film-finale')?.classList.toggle('is-lit', t >= 47.4 || !isPlaying);
    }
  }

  function updateHudAndLyrics(t: number): void {
    const pct = Math.min(100, (t / Math.max(1, duration)) * 100);
    scrubFill.style.width = `${pct.toFixed(2)}%`;
    scrubInput.max = String(Math.ceil(duration));
    scrubInput.value = String(t);
    timeEl.textContent = fmtTime(t);
    durEl.textContent = fmtTime(duration);
    toggleBtn.textContent = isPlaying ? '⏸' : '▶';
    ccBtn.classList.toggle('is-active', showLyrics);
    fxBtn.classList.toggle('is-active', fxOn);

    container.querySelectorAll<HTMLButtonElement>('.sve-film-dot').forEach((d) => {
      d.classList.toggle('is-active', sceneIndexAt(Number(d.dataset.jump || 0)) === activeSceneIdx);
    });

    const cue = lyricAt(t);
    if (cue.line !== lastLyric) {
      lastLyric = cue.line;
      subMain.textContent = cue.line;
      subGloss.textContent = cue.gloss ?? '';
      sub.classList.remove('is-pop');
      void sub.offsetWidth;
      if (cue.line) sub.classList.add('is-pop');
    }
    sub.classList.toggle('is-hidden', !showLyrics || !started || !cue.line);
  }

  function startFilm(): void {
    started = true;
    root.classList.add('is-started');
    cover.classList.add('is-gone');
    setupAnalyserOnce();
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => { /* noop */ });
    }
    isPlaying = true;
    foley.trainBell();
    audio.play().catch(() => { /* visual-only fallback */ });
    if (activeVideo) activeVideo.play().catch(() => { /* noop */ });
    updateHudAndLyrics(virtualTime);
  }

  function togglePlay(): void {
    if (!started) { startFilm(); return; }
    if (isPlaying) {
      isPlaying = false;
      audio.pause();
      activeVideo?.pause();
    } else {
      isPlaying = true;
      if (audioCtx && audioCtx.state === 'suspended') void audioCtx.resume().catch(() => { /* noop */ });
      audio.play().catch(() => { /* noop */ });
      if (activeVideo && !activeVideo.ended) activeVideo.play().catch(() => { /* noop */ });
    }
    updateHudAndLyrics(virtualTime);
  }

  function seekTo(sec: number): void {
    const target = Math.max(0, Math.min(duration, sec));
    virtualTime = target;
    try { audio.currentTime = target; } catch { /* noop */ }
    const nextIdx = sceneIndexAt(target);
    showScene(nextIdx, Math.max(0, target - SCENES[nextIdx].startSec), false);
    if (!started) startFilm();
    updateHudAndLyrics(target);
  }

  function restartFilm(): void {
    virtualTime = 0;
    try { audio.currentTime = 0; } catch { /* noop */ }
    isPlaying = true;
    started = true;
    root.classList.add('is-started');
    cover.classList.add('is-gone');
    showScene(0, 0, false);
    audio.play().catch(() => { /* noop */ });
    updateHudAndLyrics(0);
  }

  let exiting = false;
  function exitGracefully(): void {
    if (exiting || destroyed) return;
    exiting = true;
    clearBurstTimers();
    foley.pageTurn();
    exitVeil.classList.add('is-closing');
    const startVol = audio.volume;
    const t0 = performance.now();
    const fade = (now: number) => {
      const p = Math.min(1, (now - t0) / 380);
      audio.volume = Math.max(0, startVol * (1 - p));
      if (p < 1 && !destroyed) requestAnimationFrame(fade);
      else { cleanup(); opts.onStartBoard(); }
    };
    requestAnimationFrame(fade);
  }

  function tick(now: number): void {
    if (destroyed) return;
    const dt = Math.min(0.08, (now - lastFrame) / 1000);
    lastFrame = now;

    const e = started && isPlaying ? currentEnergy(virtualTime) : 0.2;
    stepFx(dt, e, SCENES[activeSceneIdx].gustMode);

    if (started && isPlaying) {
      if (!audio.paused && audio.readyState >= 2) virtualTime = audio.currentTime;
      else virtualTime = Math.min(duration, virtualTime + dt);

      const beatPulse = 1 + Math.max(0, e - 0.36) * 0.028;
      canvasEl.style.setProperty('--beat-scale', beatPulse.toFixed(4));
      canvasEl.style.setProperty('--beat-glow', (0.04 + e * 0.16).toFixed(3));

      const beatIdx = sceneIndexAt(virtualTime);
      if (beatIdx !== activeSceneIdx) {
        showScene(beatIdx, Math.max(0, virtualTime - SCENES[beatIdx].startSec), false);
      } else {
        updateDynamicBeats(virtualTime);
      }
      updateHudAndLyrics(virtualTime);

      // Remix audio failed/blocked: virtualTime advanced on dt alone and
      // 'ended' will never fire — reaching the end must still
      // auto-advance to the homepage, not freeze on the last frame.
      // (exitGracefully is idempotent, so racing a real 'ended' is safe.)
      if (virtualTime >= duration) {
        isPlaying = false;
        exitGracefully();
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  const onMeta = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 10) {
      duration = audio.duration;
      updateHudAndLyrics(virtualTime);
    }
  };
  const onEnded = () => {
    isPlaying = false;
    virtualTime = duration;
    updateDynamicBeats(duration);
    updateHudAndLyrics(duration);
    // Film finished → homepage, same graceful exit as Skip/Esc.
    exitGracefully();
  };
  audio.addEventListener('loadedmetadata', onMeta);
  audio.addEventListener('ended', onEnded);

  container.querySelector('#film-start-btn')?.addEventListener('click', startFilm);
  container.querySelector('#film-skip')?.addEventListener('click', exitGracefully);
  container.querySelector('#film-key')?.addEventListener('click', () => opts.onOpenByok?.());
  toggleBtn.addEventListener('click', togglePlay);
  container.querySelector('#film-master-mute')?.addEventListener('click', () => bgmGate.toggleMasterMuted());
  fxBtn.addEventListener('click', () => { fxOn = !fxOn; applySongMute(bgmGate.isMuted); updateHudAndLyrics(virtualTime); });
  ccBtn.addEventListener('click', () => { showLyrics = !showLyrics; updateHudAndLyrics(virtualTime); });
  container.querySelector('#film-restart')?.addEventListener('click', restartFilm);
  scrubInput.addEventListener('input', () => seekTo(Number(scrubInput.value)));
  container.querySelectorAll<HTMLButtonElement>('.sve-film-dot').forEach((d) => {
    d.addEventListener('click', () => seekTo(Number(d.dataset.jump || 0)));
  });

  const onKey = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (e.key === 'Escape') exitGracefully();
    else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowRight') seekTo(SCENES[Math.min(SCENES.length - 1, activeSceneIdx + 1)].startSec);
    else if (e.key === 'ArrowLeft') seekTo(SCENES[Math.max(0, activeSceneIdx - 1)].startSec);
  };
  window.addEventListener('keydown', onKey);

  function cleanup(): void {
    if (destroyed) return;
    destroyed = true;
    clearBurstTimers();
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resizeFx);
    window.removeEventListener('keydown', onKey);
    unsubscribeBgm();
    audio.removeEventListener('loadedmetadata', onMeta);
    audio.removeEventListener('ended', onEnded);
    audio.pause();
    audio.src = '';
    if (activeVideo) { activeVideo.pause(); activeVideo.src = ''; }
    if (audioCtx) { void audioCtx.close().catch(() => { /* noop */ }); audioCtx = null; }
  }

  showScene(0, 0, true);
  updateHudAndLyrics(0);
  rafId = requestAnimationFrame(tick);
  return cleanup;
}
