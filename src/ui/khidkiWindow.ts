/**
 * Khidki Mode — The Interactive Musical Train Window
 *
 * Features:
 *  - Draggable / scrollable brass window shutter (rolling down opens the view & blooms song 0% -> 72%!)
 *  - 5 bespoke Ghibli-meets-paper-cut painted regional panoramas (`public/khidki/{mr,pa,bn,ta,kn}.jpg`)
 *    + `opening_seq/hero.jpg` for Hindi, gliding smoothly in parallax!
 *  - 60fps `<canvas>` live weather atmosphere (monsoon raindrops, mustard pollen, golden twilight motes,
 *    sea-breeze palm sparkles, dawn silver mist)
 *  - 3 interactive Sarvam-powered learning modes inside the window bezel:
 *      1. Lyrics      — Tap any dew-tinted word mid-song: ducks audio, Bulbul speaks it,
 *                       Sarvi (क→A) opens it syllable-by-syllable, sarvam-105b explains its cultural soul!
 *      2. Sing-Along  — Complete the Verse cloze quiz (click pill OR hold/tap mic for Saaras STT!)
 *      3. Ask & Verse — Chat with the regional companion & compose a custom 2-line couplet with your words!
 *  - 3-Tier Vinyl Mastery (Fogged -> Mist -> Crystal Glass -> permanent FM Radio stamp & gossip!)
 */

import type { LangCode } from '../../shared/contracts';
import type { RadioStationId } from '../audio/radio';
import { bgmGate } from '../audio/bgmGate';
import {
  computeKhidkiTier, getSongProgress, KHIDKI_ORDER, KHIDKI_SONGS,
  loadKhidkiProgress, saveKhidkiProgress,
  type KhidkiClozePrompt, type KhidkiProgressMap, type KhidkiSongPack, type KhidkiWordToken,
} from '../content/khidkiSongs';
import { sarvamAuthHeaders } from './byok';
import { drawCrow } from '../game/topdownAtmosphere';
import './styles/khidki-adda.css';

export interface KhidkiWindowOptions {
  initialSongId: RadioStationId;
  sessionId?: string;
  onSpeak: (text: string, npcName: string, lang: LangCode) => void;
  onOpenAkshara: (word: string, lang: LangCode) => void;
  onAwardXp: (xp: number, message: string) => void;
  onSongUnlocked?: (songId: RadioStationId, title: string) => void;
  onClose: () => void;
}

export interface KhidkiWindowHandle {
  destroy: () => void;
}

type KhidkiTab = 'lyrics' | 'cloze' | 'companion';

export interface KhidkiCrow { x: number; y: number; scale: number; flap: number; dir: 1 | -1 }

/**
 * Crows pacing the train outside the Khidki glass: two parallax rows in
 * the upper landscape, always crossing the frame (wrap-around), wings
 * flapping. Pure in (t, frame size) so tests can pin coverage.
 */
export function khidkiCrowFlock(tSec: number, rw: number, rh: number): KhidkiCrow[] {
  const crows: KhidkiCrow[] = [];
  // Fast enough to read as pacing the train within 2s; rows sit below the
  // shutter slats/station sign so the flock is never hidden at rest.
  const rows = [
    { yFrac: 0.2, speed: 96, spacing: 210, scale: 1.45, dir: 1 as const },
    { yFrac: 0.34, speed: 62, spacing: 280, scale: 1.0, dir: 1 as const },
  ];
  for (const [ri, row] of rows.entries()) {
    const span = rw + row.spacing * 2;
    const count = Math.ceil(span / row.spacing);
    for (let i = 0; i < count; i++) {
      const raw = i * row.spacing + tSec * row.speed + ri * 90;
      const x = ((raw % span) + span) % span - row.spacing;
      crows.push({
        x,
        y: rh * row.yFrac + Math.sin(tSec * 1.9 + i * 2.2 + ri * 3) * rh * 0.02,
        scale: row.scale * Math.max(0.7, Math.min(1.25, rw / 640)),
        flap: Math.sin(tSec * 11 + i * 1.4 + ri * 2),
        dir: row.dir,
      });
    }
  }
  return crows;
}

const KHIDKI_UI_KEY = 'sve_khidki_ui_v1';
interface KhidkiUiState {
  songId?: RadioStationId; tab?: KhidkiTab; shutter?: number; clozeIdx?: number;
  wipe?: Record<string, number[]>;
}
function loadKhidkiUi(): KhidkiUiState {
  try {
    const raw = JSON.parse(localStorage.getItem(KHIDKI_UI_KEY) || '{}') as KhidkiUiState;
    const out: KhidkiUiState = {};
    if (raw.songId && KHIDKI_SONGS[raw.songId]) out.songId = raw.songId;
    if (raw.tab === 'lyrics' || raw.tab === 'cloze' || raw.tab === 'companion') out.tab = raw.tab;
    if (Number.isFinite(raw.shutter)) out.shutter = Math.max(0.08, Math.min(1, raw.shutter!));
    if (Number.isInteger(raw.clozeIdx) && raw.clozeIdx! >= 0) out.clozeIdx = raw.clozeIdx;
    if (raw.wipe && typeof raw.wipe === 'object') {
      out.wipe = {};
      for (const [k, v] of Object.entries(raw.wipe)) {
        if (Array.isArray(v)) out.wipe[k] = v.filter((n) => Number.isInteger(n) && n >= 0);
      }
    }
    return out;
  } catch { return {}; }
}

/** Unique suspend-hold reason per Khidki instance (rapid open/close safe). */
let khidkiInstanceSeq = 0;

interface WeatherParticle {
  x: number; y: number; vx: number; vy: number; len: number; r: number; a: number;
}

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function tierBadge(tier: ReturnType<typeof computeKhidkiTier>): { label: string; cls: string } {
  if (tier === 'crystal') return { label: '★ Crystal Glass', cls: 'is-crystal' };
  if (tier === 'mist') return { label: '◐ Mist Cleared', cls: 'is-mist' };
  return { label: '○ Fogged Glass', cls: 'is-fogged' };
}

export function renderKhidkiWindow(
  host: HTMLElement,
  opts: KhidkiWindowOptions,
): KhidkiWindowHandle {
  let destroyed = false;
  const savedUi = loadKhidkiUi();
  // Reopen restores language/tab/shutter/wipe — never resets to defaults.
  let songId: RadioStationId =
    savedUi.songId && KHIDKI_SONGS[savedUi.songId] ? savedUi.songId : opts.initialSongId;
  let tab: KhidkiTab = savedUi.tab ?? 'lyrics';
  let shutterOpen = 0.0; // 0 = fogged shutter closed, 1 = wide open scenic view!
  let targetShutter = 0.88; // gently open on arrival only after user drags or clicks (starts at 0.18 peek!)
  let duckedForSpeech = false;
  let speechDuckToken = 0;
  let isPlaying = false;
  /** User intent to hear the Khidki song; mute gates it, never erases it. */
  let wantPlay = false;
  /** Bumped on every play/pause/destroy so stale play() promises can't resurrect audio. */
  let playGen = 0;
  const suspendReason = `khidki:${++khidkiInstanceSeq}`;
  let clozeIdx = savedUi.clozeIdx ?? 0;
  let clozeFeedback: { ok: boolean; text: string } | null = null;
  let explainState: { word: KhidkiWordToken; note: string; exNative: string; exRom: string; exGloss: string; loading: boolean; source?: string } | null = null;
  let verseState: { reply: string; native: string; rom: string; gloss: string; loading: boolean; source?: string } | null = null;
  let micRecording = false;
  let mediaRec: MediaRecorder | null = null;
  let mediaStream: MediaStream | null = null;
  let rafId = 0;
  let lastFrame = performance.now();

  const progress: KhidkiProgressMap = loadKhidkiProgress();
  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'metadata';
  audio.volume = 0;

  shutterOpen = Math.max(0.08, Math.min(1, savedUi.shutter ?? 0.16));
  targetShutter = shutterOpen;
  const wipeBySong: Record<string, Set<number>> = {};
  for (const [k, v] of Object.entries(savedUi.wipe ?? {})) wipeBySong[k] = new Set(v);
  function saveUi(): void {
    try {
      const wipe: Record<string, number[]> = {};
      for (const [k, v] of Object.entries(wipeBySong)) wipe[k] = [...v];
      localStorage.setItem(KHIDKI_UI_KEY, JSON.stringify(
        { songId, tab, shutter: targetShutter, clozeIdx, wipe } satisfies KhidkiUiState));
    } catch { /* best-effort */ }
  }

  host.innerHTML = `
    <div class="sve-khidki-backdrop" id="khd-backdrop">
      <section class="sve-khidki-shell" role="dialog" aria-modal="true" aria-label="Khidki Mode — Musical Train Window">
        <header class="sve-khidki-top">
          <div class="sve-khidki-title">
            <span class="sve-khidki-eyebrow">🪟 KHIDKI MODE · MUSICAL WINDOW</span>
            <h2 id="khd-heading"></h2>
          </div>
          <div class="sve-khidki-songs" id="khd-songs">
            ${KHIDKI_ORDER.map((id) => {
              const s = KHIDKI_SONGS[id];
              return `<button type="button" class="sve-khd-chip" data-khd-song="${id}" style="--kc:${s.accent};">${id.toUpperCase()} · ${s.nativeLanguage}</button>`;
            }).join('')}
          </div>
          <button type="button" class="sve-khd-close" id="khd-close" aria-label="Close window">✕</button>
        </header>

        <div class="sve-khidki-body">
          <!-- Left: Interactive Train Window Frame with draggable brass shutter & painted panorama! -->
          <div class="sve-khd-window-col">
            <div class="sve-khd-frame" id="khd-frame" title="Scroll wheel or drag brass shutter down to open the view & music!">
              <div class="sve-khd-scenery" id="khd-scenery"></div>
              <canvas class="sve-khd-weather" id="khd-weather" aria-hidden="true"></canvas>
              <div class="sve-khd-fog" id="khd-fog"></div>
              <canvas class="sve-khd-fogwipe" id="khd-fogwipe" aria-label="Fogged glass — drag to wipe it clear"></canvas>
              <div class="sve-khd-lens" aria-hidden="true"></div>
              <div class="sve-khd-station-sign" id="khd-station-sign" aria-hidden="true"></div>
              <div class="sve-khd-rivets" aria-hidden="true"></div>
              <div class="sve-khd-shutter" id="khd-shutter">
                <div class="sve-khd-slats" aria-hidden="true"></div>
                <div class="sve-khd-handle" id="khd-handle">
                  <span></span>
                  <small id="khd-handle-hint">⬇ Drag or scroll to open window</small>
                  <span></span>
                </div>
              </div>
              <div class="sve-khd-caption-pill" id="khd-caption-pill"></div>
              <div class="sve-khd-tier-badge" id="khd-tier-badge"></div>
            </div>

            <div class="sve-khd-controls">
              <button type="button" class="sve-btn sve-btn--sm" id="khd-open-toggle">Open Window &amp; Play</button>
              <button type="button" class="sve-btn sve-btn--sm" id="khd-pause-btn">⏸</button>
              <button type="button" class="sve-btn sve-btn--sm" id="khd-mute-btn" aria-pressed="false">🔊 Song</button>
              <span class="sve-khd-song-meta" id="khd-song-meta"></span>
            </div>
          </div>

          <!-- Right: Sarvam-powered Learning Panel (Lyrics / Cloze / Companion & Shayari) -->
          <aside class="sve-khd-panel">
            <nav class="sve-khd-tabs" role="tablist">
              <button type="button" class="sve-khd-tab is-active" data-khd-tab="lyrics">🎵 Lyrics</button>
              <button type="button" class="sve-khd-tab" data-khd-tab="cloze">🧩 Sing-Along</button>
              <button type="button" class="sve-khd-tab" data-khd-tab="companion">✨ Ask &amp; Verse</button>
            </nav>
            <div class="sve-khd-tab-body" id="khd-tab-body"></div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const frame = host.querySelector<HTMLElement>('#khd-frame')!;
  const scenery = host.querySelector<HTMLElement>('#khd-scenery')!;
  const weatherCanvas = host.querySelector<HTMLCanvasElement>('#khd-weather')!;
  const weatherCtx = weatherCanvas.getContext('2d');
  const fogEl = host.querySelector<HTMLElement>('#khd-fog')!;
  const wipeCanvas = host.querySelector<HTMLCanvasElement>('#khd-fogwipe')!;
  const wipeCtx = wipeCanvas.getContext('2d');
  const shutterEl = host.querySelector<HTMLElement>('#khd-shutter')!;
  const handleHint = host.querySelector<HTMLElement>('#khd-handle-hint')!;
  const captionPill = host.querySelector<HTMLElement>('#khd-caption-pill')!;
  const tierBadgeEl = host.querySelector<HTMLElement>('#khd-tier-badge')!;
  const stationSign = host.querySelector<HTMLElement>('#khd-station-sign')!;
  const heading = host.querySelector<HTMLElement>('#khd-heading')!;
  const openToggle = host.querySelector<HTMLButtonElement>('#khd-open-toggle')!;
  const pauseBtn = host.querySelector<HTMLButtonElement>('#khd-pause-btn')!;
  const muteBtn = host.querySelector<HTMLButtonElement>('#khd-mute-btn')!;
  const songMeta = host.querySelector<HTMLElement>('#khd-song-meta')!;
  const tabBody = host.querySelector<HTMLElement>('#khd-tab-body')!;

  const particles: WeatherParticle[] = [];
  function resizeWeather(): void {
    const rect = frame.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    weatherCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    weatherCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    if (weatherCtx) weatherCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function seedWeather(kind: KhidkiSongPack['sceneryKind']): void {
    particles.length = 0;
    const count = kind === 'rain' ? 68 : kind === 'mist' ? 22 : 30;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * 800,
        y: Math.random() * 480,
        vx: kind === 'rain' ? -130 - Math.random() * 60 : kind === 'mustard' ? 40 + Math.random() * 35 : 22 + Math.random() * 25,
        vy: kind === 'rain' ? 390 + Math.random() * 140 : kind === 'mist' ? -6 + Math.random() * 12 : -14 + Math.random() * 32,
        len: 12 + Math.random() * 14,
        r: kind === 'mist' ? 28 + Math.random() * 44 : 2 + Math.random() * 4,
        a: kind === 'mist' ? 0.08 + Math.random() * 0.08 : 0.25 + Math.random() * 0.45,
      });
    }
  }

  function pack(): KhidkiSongPack {
    return KHIDKI_SONGS[songId];
  }

  const WIPE_COLS = 24; const WIPE_ROWS = 14;
  function wipeSet(): Set<number> {
    return (wipeBySong[songId] ??= new Set());
  }
  function paintFog(): void {
    if (!wipeCtx) return;
    const rect = frame.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    wipeCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    wipeCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    wipeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width; const h = rect.height;
    wipeCtx.clearRect(0, 0, w, h);
    wipeCtx.fillStyle = 'rgba(238,244,242,0.82)';
    wipeCtx.fillRect(0, 0, w, h);
    // Erase wiped cells with soft overlapping circles.
    wipeCtx.globalCompositeOperation = 'destination-out';
    const cw = w / WIPE_COLS; const ch = h / WIPE_ROWS;
    for (const idx of wipeSet()) {
      const cx = (idx % WIPE_COLS + 0.5) * cw;
      const cy = (Math.floor(idx / WIPE_COLS) + 0.5) * ch;
      const r = Math.max(cw, ch) * 0.95;
      const grad = wipeCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      wipeCtx.fillStyle = grad;
      wipeCtx.beginPath(); wipeCtx.arc(cx, cy, r, 0, Math.PI * 2); wipeCtx.fill();
    }
    wipeCtx.globalCompositeOperation = 'source-over';
  }
  function wipeAt(clientX: number, clientY: number): void {
    const rect = frame.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * WIPE_COLS);
    const row = Math.floor(((clientY - rect.top) / rect.height) * WIPE_ROWS);
    let changed = false;
    // Brush covers the touched cell + neighbours so a drag visibly clears.
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc; const r = row + dr;
      if (c < 0 || r < 0 || c >= WIPE_COLS || r >= WIPE_ROWS) continue;
      const idx = r * WIPE_COLS + c;
      if (!wipeSet().has(idx)) { wipeSet().add(idx); changed = true; }
    }
    if (changed) { paintFog(); saveUi(); }
  }

  function applyShutterVisual(): void {
    // shutterHeight shrinks as shutterOpen rises 0 -> 1 (glass clears & song blooms!)
    const closedPct = Math.round((1 - shutterOpen) * 76);
    shutterEl.style.height = `${Math.max(9, closedPct)}%`;
    const wipeFrac = wipeSet().size / (WIPE_COLS * WIPE_ROWS);
    fogEl.style.opacity = String(Math.max(0, (0.45 - shutterOpen * 0.5) * (1 - wipeFrac)).toFixed(2));
    wipeCanvas.style.opacity = String(Math.max(0, 1 - shutterOpen * 0.55).toFixed(2));
    handleHint.textContent = shutterOpen > 0.65 ? '⬆ Drag up to close shutter' : '⬇ Drag or scroll to open view & song';
    openToggle.textContent = shutterOpen > 0.55 ? 'Close Shutter' : 'Open Window & Play';

    const desiredVol = bgmGate.isMuted || bgmGate.isMasterMuted ? 0
      : duckedForSpeech ? 0.16 : Math.max(0, Math.min(0.72, (shutterOpen - 0.18) * 0.92));
    audio.volume = desiredVol;
  }

  function syncMuteBtn(): void {
    const muted = bgmGate.isMasterMuted || bgmGate.isMuted;
    muteBtn.textContent = muted ? '🔇 Muted' : '🔊 All sound';
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.classList.toggle('is-on', !muted);
  }

  /**
   * The only way Khidki audio starts. Muted (shared persisted gate) means
   * silence here too — previously this player ignored the radio mute and
   * blasted the song the user had just muted. Generation guard: a play()
   * resolving after pause/close/destroy must not flip state back on.
   */
  function playSong(): void {
    wantPlay = true;
    if (destroyed || bgmGate.isMuted || bgmGate.isMasterMuted) { syncPlayBtn(); return; }
    const gen = ++playGen;
    void audio.play().then(() => {
      if (destroyed || gen !== playGen) return;
      isPlaying = true;
      syncPlayBtn();
    }).catch(() => { /* autoplay policy: wait for a gesture */ });
  }

  function pauseSong(clearIntent = true): void {
    playGen++;
    if (clearIntent) wantPlay = false;
    audio.pause();
    isPlaying = false;
    syncPlayBtn();
  }

  /** Speech duck with a token so overlapping taps don't un-duck early. */
  function duckForSpeech(ms: number): void {
    const token = ++speechDuckToken;
    duckedForSpeech = true;
    applyShutterVisual();
    window.setTimeout(() => {
      if (destroyed || token !== speechDuckToken) return;
      duckedForSpeech = false;
      applyShutterVisual();
    }, ms);
  }

  function loadSong(nextId: RadioStationId, autoOpenIfPlaying = false, initial = false): void {
    const switching = nextId !== songId;
    songId = nextId;
    explainState = null;
    verseState = null;
    if (switching) clozeIdx = 0;
    clozeFeedback = null;
    const s = pack();

    heading.innerHTML = `${esc(s.titleNative)} <small>${esc(s.languageName)} · ${esc(s.titleEnglish)}</small>`;
    songMeta.textContent = `${s.titleRom}`;
    stationSign.innerHTML =
      `<small>NOW PASSING · COACH ${esc(s.coachAffinity)}</small>` +
      `<strong>${esc(s.titleEnglish)}</strong>` +
      `<em>${esc(s.nativeLanguage)} · ${esc(s.titleNative)}</em>`;
    scenery.style.backgroundImage = `url("${s.sceneryImage}")`;
    scenery.style.setProperty('--fog-tint', s.glassTint);
    seedWeather(s.sceneryKind);

    if (audio.src.indexOf(s.audioUrl) === -1) {
      audio.src = s.audioUrl;
      audio.load();
    }
    if (!initial && (autoOpenIfPlaying || shutterOpen > 0.38)) {
      if (shutterOpen < 0.85) targetShutter = 0.92;
      playSong();
    }

    host.querySelectorAll<HTMLButtonElement>('[data-khd-song]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.khdSong === songId);
    });
    refreshTierBadge();
    paintFog();
    saveUi();
    renderTab();
  }

  function refreshTierBadge(): void {
    const prog = getSongProgress(progress, songId);
    const tier = computeKhidkiTier(prog);
    const meta = tierBadge(tier);
    tierBadgeEl.className = `sve-khd-tier-badge ${meta.cls}`;
    tierBadgeEl.textContent = `${meta.label} · ${prog.tappedWords.length}w · ${prog.solvedClozeIds.length}/3`;
  }

  function syncPlayBtn(): void {
    pauseBtn.textContent = isPlaying ? '⏸' : '▶';
  }

  async function tapWord(tok: KhidkiWordToken): Promise<void> {
    const s = pack();
    // Record word in persistent 3-tier Vinyl Mastery
    const prog = getSongProgress(progress, songId);
    if (!prog.tappedWords.includes(tok.word)) {
      prog.tappedWords.push(tok.word);
      progress.songs[songId] = prog;
      saveKhidkiProgress(progress);
      opts.onAwardXp(8, `🪟 Caught "${tok.rom}" (${tok.gloss})`);
      if (prog.tappedWords.length === 2 && prog.solvedClozeIds.length >= 1) {
        opts.onSongUnlocked?.(songId, s.titleRom);
      }
      refreshTierBadge();
    }

    // Duck song gently & speak word slowly via Bulbul!
    duckForSpeech(2200);
    opts.onSpeak(tok.word, s.companionName, s.lang);

    explainState = {
      word: tok,
      note: tok.cultureHint,
      exNative: tok.word,
      exRom: tok.rom,
      exGloss: tok.gloss,
      loading: true,
    };
    renderTab();

    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sarvamAuthHeaders() },
        body: JSON.stringify({
          kind: 'khidki_explain',
          lang: s.lang,
          word: tok.word,
          rom: tok.rom,
          gloss: tok.gloss,
          songTitle: s.titleEnglish,
          sessionId: opts.sessionId,
        }),
      });
      if (res.ok && !destroyed && explainState?.word.word === tok.word) {
        const data = await res.json() as {
          culturalNote?: string; exampleNative?: string; exampleRom?: string; exampleGloss?: string; source?: string;
        };
        explainState = {
          word: tok,
          note: data.culturalNote || tok.cultureHint,
          exNative: data.exampleNative || tok.word,
          exRom: data.exampleRom || tok.rom,
          exGloss: data.exampleGloss || tok.gloss,
          loading: false,
          source: data.source,
        };
        renderTab();
        return;
      }
    } catch { /* keep built-in cultural insight */ }

    if (!destroyed && explainState?.word.word === tok.word) {
      explainState = { ...explainState, loading: false };
      renderTab();
    }
  }

  function handleClozeAnswer(prompt: KhidkiClozePrompt, candidate: string, isSpeech = false): void {
    const norm = candidate.toLowerCase().trim();
    const ok = isSpeech
      ? prompt.acceptedSpeech.some((a) => norm.includes(a.toLowerCase())) || norm.includes(prompt.answerNative.toLowerCase()) || norm.includes(prompt.answerRom.toLowerCase())
      : candidate === prompt.answerNative;

    const s = pack();
    if (ok) {
      const prog = getSongProgress(progress, songId);
      if (!prog.solvedClozeIds.includes(prompt.id)) {
        prog.solvedClozeIds.push(prompt.id);
        progress.songs[songId] = prog;
        saveKhidkiProgress(progress);
        opts.onAwardXp(isSpeech ? 25 : 18, `🎶 Nailed "${prompt.answerRom}"!`);
        if (computeKhidkiTier(prog) === 'mist') {
          opts.onSongUnlocked?.(songId, s.titleRom);
        }
      }
      clozeFeedback = { ok: true, text: `✓ Wah! "${prompt.answerNative}" (${prompt.answerRom}) — ${prompt.answerGloss}!` };
      opts.onSpeak(prompt.answerNative, s.companionName, s.lang);
      refreshTierBadge();
    } else {
      clozeFeedback = { ok: false, text: `${s.companionName}: ${prompt.teaseIfWrong}` };
    }
    renderTab();
  }

  async function toggleMicForCloze(prompt: KhidkiClozePrompt): Promise<void> {
    if (micRecording && mediaRec) {
      mediaRec.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      clozeFeedback = { ok: false, text: 'Microphone unavailable in this browser — tap one of the 3 word pills!' };
      renderTab();
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      mediaRec = new MediaRecorder(mediaStream);
      micRecording = true;
      renderTab();

      mediaRec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mediaRec.onstop = async () => {
        micRecording = false;
        mediaStream?.getTracks().forEach((tr) => tr.stop());
        mediaStream = null;
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const b64 = await new Promise<string>((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || '').split(',')[1] || '');
          fr.readAsDataURL(blob);
        });
        const s = pack();
        try {
          const res = await fetch('/api/turn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...sarvamAuthHeaders() },
            body: JSON.stringify({
              kind: 'transcribe',
              audioBase64: b64,
              mimeType: 'audio/webm',
              lang: s.lang,
              vocabulary: prompt.acceptedSpeech,
              sessionId: opts.sessionId,
            }),
          });
          if (res.ok) {
            const data = await res.json() as { text?: string; transcript?: string };
            const heard = data.text || data.transcript || '';
            if (heard.trim()) {
              handleClozeAnswer(prompt, heard, true);
              return;
            }
          }
        } catch { /* graceful hint */ }
        clozeFeedback = { ok: false, text: 'Didn’t catch that over train wind — try speaking closer or tap a pill!' };
        renderTab();
      };

      mediaRec.start();
      window.setTimeout(() => { if (micRecording && mediaRec?.state === 'recording') mediaRec.stop(); }, 4200);
    } catch {
      micRecording = false;
      clozeFeedback = { ok: false, text: 'Mic permission denied — tap any word pill to sing along!' };
      renderTab();
    }
  }

  async function askOrCompose(question?: string): Promise<void> {
    const s = pack();
    const prog = getSongProgress(progress, songId);
    verseState = { reply: '', native: '', rom: '', gloss: '', loading: true };
    renderTab();
    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sarvamAuthHeaders() },
        body: JSON.stringify({
          kind: 'khidki_verse',
          lang: s.lang,
          songTitle: s.titleEnglish,
          learnedWords: prog.tappedWords.length ? prog.tappedWords : s.applyKeywords.slice(0, 2),
          companionName: s.companionName,
          question,
          sessionId: opts.sessionId,
        }),
      });
      if (res.ok && !destroyed) {
        const data = await res.json() as {
          replyText?: string; verseNative?: string; verseRom?: string; verseGloss?: string; source?: string;
        };
        verseState = {
          reply: data.replyText || `${s.companionName} smiles by the window.`,
          native: data.verseNative || '',
          rom: data.verseRom || '',
          gloss: data.verseGloss || '',
          loading: false,
          source: data.source,
        };
        if (data.verseNative) {
          duckForSpeech(3200);
          opts.onSpeak(data.verseNative, s.companionName, s.lang);
          opts.onAwardXp(15, `✨ Custom ${s.languageName} window verse!`);
        }
        renderTab();
        return;
      }
    } catch { /* fallback message */ }
    if (!destroyed) {
      verseState = {
        reply: `${s.companionName} smiles warmly — connect your Sarvam API key for live 105B cultural answers & original verses!`,
        native: '', rom: '', gloss: '', loading: false,
      };
      renderTab();
    }
  }

  function renderTab(): void {
    const s = pack();
    const prog = getSongProgress(progress, songId);

    host.querySelectorAll<HTMLButtonElement>('[data-khd-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.khdTab === tab);
    });

    if (tab === 'lyrics') {
      tabBody.innerHTML = `
        <p class="sve-khd-hint">${esc(s.moodLine)}</p>
        <div class="sve-khd-lyric-list">
          ${s.lyrics.map((line) => `
            <article class="sve-khd-lyric-card">
              <div class="sve-khd-native">${esc(line.native)}</div>
              <div class="sve-khd-rom">${esc(line.rom)}</div>
              <div class="sve-khd-gloss">${esc(line.gloss)}</div>
              ${line.tokens?.length ? `
                <div class="sve-khd-tokens">
                  ${line.tokens.map((tok, ti) => {
                    const caught = prog.tappedWords.includes(tok.word);
                    return `<button type="button" class="sve-khd-tok${caught ? ' is-caught' : ''}" data-tok-t="${line.t}" data-tok-i="${ti}" title="${esc(tok.rom)} — ${esc(tok.gloss)}">${esc(tok.word)} <small>${esc(tok.rom)}</small><small class="sve-khd-tok-gloss">· ${esc(tok.gloss)}</small>${caught ? ' ✓' : ''}</button>`;
                  }).join('')}
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>
        ${explainState ? `
          <div class="sve-khd-explain">
            <div class="sve-khd-explain-head">
              <strong>${esc(explainState.word.word)} · <em>${esc(explainState.word.rom)}</em></strong>
              <button type="button" class="sve-btn sve-btn--sm" id="khd-crack-sarvi">✨ Crack with Vanu</button>
            </div>
            <p>${explainState.loading ? 'Vanu is listening to the cultural soul of this word…' : esc(explainState.note)}</p>
            ${!explainState.loading ? `<small class="sve-khd-ex">${esc(explainState.exNative)} — ${esc(explainState.exGloss)} ${explainState.source === 'live' ? '· Live 105B' : ''}</small>` : ''}
          </div>
        ` : ''}
      `;
      tabBody.querySelectorAll<HTMLButtonElement>('[data-tok-t]').forEach((b) => {
        b.onclick = () => {
          const line = s.lyrics.find((l) => l.t === Number(b.dataset.tokT));
          const tok = line?.tokens?.[Number(b.dataset.tokI)];
          if (tok) void tapWord(tok);
        };
      });
      tabBody.querySelector('#khd-crack-sarvi')?.addEventListener('click', () => {
        if (!explainState) return;
        const word = explainState.word.word;
        const lang = s.lang;
        // Destroy first: releases the bgmGate suspend hold (radio BGM
        // resumes), stops this player + rAF + mic. Handing off without
        // destroy leaked the suspend hold forever — radio stayed silent
        // after Akshara opened (fix round 2).
        destroy();
        opts.onOpenAkshara(word, lang);
      });
      return;
    }

    if (tab === 'cloze') {
      const p = s.cloze[clozeIdx % s.cloze.length];
      const solved = prog.solvedClozeIds.includes(p.id);
      tabBody.innerHTML = `
        <div class="sve-khd-cloze-head">
          <span>Verse ${clozeIdx + 1} / ${s.cloze.length}</span>
          <small>${prog.solvedClozeIds.length} / ${s.cloze.length} mastered</small>
        </div>
        <div class="sve-khd-cloze-box">
          <div class="sve-khd-cloze-line">${esc(p.before)}<mark>${solved ? esc(p.answerNative) : '________'}</mark>${esc(p.after)}</div>
          <div class="sve-khd-cloze-opts">
            ${p.options.map((o) => `
              <button type="button" class="sve-khd-opt" data-ans="${esc(o.native)}">
                <strong>${esc(o.native)}</strong>
                <small>${esc(o.rom)} · ${esc(o.gloss)}</small>
              </button>
            `).join('')}
          </div>
          <div class="sve-khd-cloze-actions">
            <button type="button" class="sve-btn sve-btn--sm${micRecording ? ' sve-btn--vermilion' : ''}" id="khd-mic-btn">${micRecording ? '● Listening… (Tap to stop)' : '🎤 Speak Answer (Saaras)'}</button>
            <button type="button" class="sve-btn sve-btn--sm" id="khd-cloze-next">Next Verse →</button>
          </div>
          ${clozeFeedback ? `<p class="sve-khd-fb ${clozeFeedback.ok ? 'is-ok' : 'is-no'}">${esc(clozeFeedback.text)}</p>` : ''}
        </div>
        <p class="sve-khd-goal"><strong>Tier 3 (Crystal Glass ★):</strong> Use any song word (<em>${s.applyKeywords.slice(0, 3).join(', ')}</em>) in a live chat with a traveler to permanently crown this track!</p>
      `;
      tabBody.querySelectorAll<HTMLButtonElement>('[data-ans]').forEach((b) => {
        b.onclick = () => handleClozeAnswer(p, b.dataset.ans || '', false);
      });
      tabBody.querySelector('#khd-mic-btn')?.addEventListener('click', () => void toggleMicForCloze(p));
      tabBody.querySelector('#khd-cloze-next')?.addEventListener('click', () => {
        clozeIdx = (clozeIdx + 1) % s.cloze.length; saveUi();
        clozeFeedback = null;
        renderTab();
      });
      return;
    }

    // Companion & Custom Shayari Verse tab
    tabBody.innerHTML = `
      <div class="sve-khd-comp">
        <img src="${esc(s.companionSprite)}" alt="${esc(s.companionName)}" />
        <div>
          <strong>${esc(s.companionName)}</strong>
          <small>${esc(s.companionRole)}</small>
        </div>
      </div>
      <div class="sve-khd-ask-row">
        <input type="text" id="khd-q" placeholder="${esc(s.sampleQuestion)}" />
        <button type="button" class="sve-btn sve-btn--sm" id="khd-ask-btn">Ask 105B</button>
      </div>
      <div class="sve-khd-quick-row">
        <button type="button" class="sve-btn sve-btn--sm sve-btn--brass" id="khd-verse-btn">✍️ Compose My ${esc(s.languageName)} Verse</button>
      </div>
      ${verseState ? `
        <div class="sve-khd-verse">
          ${verseState.loading ? '<p>Composing right beside the rolling track…</p>' : `
            <p class="sve-khd-reply">${esc(verseState.reply)}</p>
            ${verseState.native ? `<blockquote><strong>${esc(verseState.native)}</strong><span>${esc(verseState.rom)}</span><small>${esc(verseState.gloss)}</small></blockquote>` : ''}
            ${verseState.native ? `<button type="button" class="sve-btn sve-btn--sm" id="khd-hear-verse">🔊 Hear Bulbul Recite</button>` : ''}
          `}
        </div>
      ` : `<p class="sve-khd-hint">Ask about the culture, rain snacks, slang, or tap <strong>Compose My Verse</strong> to turn your tapped words into a live 2-line couplet!</p>`}
    `;
    tabBody.querySelector('#khd-ask-btn')?.addEventListener('click', () => {
      const inp = tabBody.querySelector<HTMLInputElement>('#khd-q');
      const q = (inp?.value || s.sampleQuestion).trim();
      void askOrCompose(q);
    });
    tabBody.querySelector('#khd-verse-btn')?.addEventListener('click', () => void askOrCompose());
    tabBody.querySelector('#khd-hear-verse')?.addEventListener('click', () => {
      if (verseState?.native) opts.onSpeak(verseState.native, s.companionName, s.lang);
    });
  }

  // Interactive Shutter Drag + Scroll Wheel + Click!
  let dragging = false;
  let wiping = false;
  let dragStartY = 0;
  let dragStartOpen = 0;
  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement)?.closest('button')) return;
    const rect = frame.getBoundingClientRect();
    const shutterBottom = rect.top + rect.height * Math.max(0.09, (1 - shutterOpen) * 0.76);
    frame.setPointerCapture?.(e.pointerId);
    if (e.clientY <= shutterBottom + 14) {
      dragging = true; // grabbed the brass shutter/handle
      dragStartY = e.clientY;
      dragStartOpen = targetShutter;
    } else {
      wiping = true; // exposed fogged glass: drag wipes it clear
      wipeAt(e.clientX, e.clientY);
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (wiping) { wipeAt(e.clientX, e.clientY); return; }
    if (!dragging) return;
    const h = Math.max(160, frame.getBoundingClientRect().height);
    const delta = (e.clientY - dragStartY) / (h * 0.72);
    targetShutter = Math.max(0.08, Math.min(1, dragStartOpen + delta));
    if (targetShutter > 0.35 && !isPlaying) playSong();
  };
  const onPointerUp = () => { dragging = false; wiping = false; saveUi(); };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    targetShutter = Math.max(0.08, Math.min(1, targetShutter + (e.deltaY > 0 ? 0.14 : -0.14)));
    saveUi();
    if (targetShutter > 0.32 && !isPlaying) playSong();
  };
  frame.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  frame.addEventListener('wheel', onWheel, { passive: false });

  openToggle.onclick = () => {
    if (targetShutter > 0.55) {
      targetShutter = 0.12;
      pauseSong();
    } else {
      targetShutter = 0.96;
      playSong();
    }
    syncPlayBtn();
  };
  pauseBtn.onclick = () => {
    if (isPlaying) {
      pauseSong();
    } else {
      if (targetShutter < 0.45) targetShutter = 0.92;
      playSong();
    }
    syncPlayBtn();
  };
  // Song mute: same persisted gate as the Train FM toggle, so muting here
  // mutes the radio after close (and vice versa). Visible state syncs via
  // the gate subscription below, whichever surface flips it.
  muteBtn.onclick = () => {
    if (bgmGate.isMasterMuted || bgmGate.isMuted) {
      bgmGate.setMasterMuted(false);
      bgmGate.setMuted(false);
    } else {
      bgmGate.setMasterMuted(true);
    }
  };
  const unsubscribeGate = bgmGate.subscribe((gate) => {
    syncMuteBtn();
    applyShutterVisual();
    if (gate.muted || gate.masterMuted) {
      pauseSong(false); // keep intent: unmute resumes an open shutter
    } else if (wantPlay && !isPlaying && targetShutter > 0.35 && !destroyed) {
      playSong();
    }
  });
  // Element events are the truth for the play/pause glyph.
  audio.addEventListener('playing', () => { if (!destroyed) { isPlaying = true; syncPlayBtn(); } });
  audio.addEventListener('pause', () => { if (!destroyed) { isPlaying = false; syncPlayBtn(); } });

  host.querySelectorAll<HTMLButtonElement>('[data-khd-song]').forEach((b) => {
    b.onclick = () => loadSong(b.dataset.khdSong as RadioStationId, isPlaying || shutterOpen > 0.45);
  });
  host.querySelectorAll<HTMLButtonElement>('[data-khd-tab]').forEach((b) => {
    b.onclick = () => { tab = b.dataset.khdTab as KhidkiTab; saveUi(); renderTab(); };
  });
  host.querySelector('#khd-close')?.addEventListener('click', () => { destroy(); opts.onClose(); });
  host.querySelector('#khd-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) { destroy(); opts.onClose(); }
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { destroy(); opts.onClose(); }
  };
  window.addEventListener('keydown', onKey);
  const onResize = () => { resizeWeather(); paintFog(); };
  window.addEventListener('resize', onResize);

  function tick(now: number): void {
    if (destroyed) return;
    const dt = Math.min(0.08, (now - lastFrame) / 1000);
    lastFrame = now;

    // Silky damped shutter slide
    shutterOpen += (targetShutter - shutterOpen) * Math.min(1, dt * 8.5);
    applyShutterVisual();

    // Update live window lyric caption
    const s = pack();
    const t = audio.currentTime || 0;
    let curLine = s.lyrics[0];
    for (let i = s.lyrics.length - 1; i >= 0; i--) {
      if (t >= s.lyrics[i].t) { curLine = s.lyrics[i]; break; }
    }
    if (shutterOpen > 0.48 && curLine) {
      captionPill.style.opacity = '1';
      captionPill.innerHTML = `<strong>${esc(curLine.native)}</strong><small>${esc(curLine.gloss)}</small>`;
    } else {
      captionPill.style.opacity = '0';
    }

    // 60fps regional weather particles
    if (weatherCtx) {
      const rw = frame.clientWidth || 640;
      const rh = frame.clientHeight || 380;
      weatherCtx.clearRect(0, 0, rw, rh);
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > rh + 40) { p.y = -20; p.x = Math.random() * rw; }
        if (p.x < -50) p.x = rw + 30;
        if (p.x > rw + 50) p.x = -30;
        if (s.sceneryKind === 'rain') {
          weatherCtx.strokeStyle = `rgba(224,242,248,${(p.a * shutterOpen).toFixed(2)})`;
          weatherCtx.lineWidth = 1.4;
          weatherCtx.beginPath();
          weatherCtx.moveTo(p.x, p.y);
          weatherCtx.lineTo(p.x - 5, p.y + p.len);
          weatherCtx.stroke();
        } else if (s.sceneryKind === 'mist') {
          weatherCtx.fillStyle = `rgba(246,248,244,${(p.a * shutterOpen).toFixed(2)})`;
          weatherCtx.beginPath();
          weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          weatherCtx.fill();
        } else {
          const col = s.sceneryKind === 'mustard' ? '255,222,86' : s.sceneryKind === 'golden' ? '255,204,148' : '255,244,198';
          weatherCtx.fillStyle = `rgba(${col},${(p.a * shutterOpen).toFixed(2)})`;
          weatherCtx.beginPath();
          weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          weatherCtx.fill();
        }
      }
      // Crows pacing the moving train across the painted landscape —
      // silhouettes over the scenery, fading in as the shutter opens.
      if (shutterOpen > 0.04) {
        for (const crow of khidkiCrowFlock(now / 1000, rw, rh)) {
          drawCrow(weatherCtx, crow.x, crow.y, crow.scale, crow.flap, crow.dir, 0.88 * shutterOpen);
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    saveUi();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    frame.removeEventListener('pointerdown', onPointerDown);
    frame.removeEventListener('wheel', onWheel);
    mediaStream?.getTracks().forEach((tr) => tr.stop());
    playGen++;
    unsubscribeGate();
    audio.pause();
    audio.src = '';
    host.innerHTML = '';
    // Release last: background song resumes (prior mute/volume/duck
    // intact) only once this player is silent — no overlap window.
    bgmGate.releaseSuspend(suspendReason);
  }

  // Fully stop the background song while Khidki is open (it plays the same
  // track itself; the old 22% duck left an audible double-play echo).
  // destroy() releases the hold and the gate restores prior state.
  bgmGate.holdSuspend(suspendReason);
  syncMuteBtn();
  resizeWeather();
  loadSong(songId, false, true);
  rafId = requestAnimationFrame(tick);
  return { destroy };
}
