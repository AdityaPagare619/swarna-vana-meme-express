// Jugaad Rhyme Clash Stage (Antakshari × "Apply My Power!")
// Archival Indian Railways spotlight playbill over the coach:
//   - Original 2-line couplet (setupNative + Hear Couplet)
//   - Missing blank slot + fading-scaffold Romanized hint (Attempt 1 only -> stripped on Attempt 2+)
//   - Equal-parity Hold-to-Speak Mic (live waveform) + Instant Typed Recall + Cheeky Jugaad Bluff
//   - Prism Judge readout (Register + Hook + Acoustic Slips)
//   - Golden WAH-WAH! burst + Epiphany Snap OR Hades Gossip Badge reveal + Play Reply
//   - Always-present Back to Bogie + Free Chat buttons + Escape key & mic cleanup

import type {
  ApnaSnapshot as ContractApnaSnapshot,
  GossipBadge as ContractBadge,
  LangCode,
  RhymeClashResult as ContractRhymeClashResult,
  RoutePack,
} from '../../shared/contracts';
import { MicCapture, MicError } from '../audio/mic';
import {
  addBadge,
  addRumor,
  clampKinship,
  mergeServerApna,
  recordWordUse,
  saveApnaState,
  type ApnaState,
  type ServerBadgeLike,
} from '../state/apnaState';

export type RhymeClashMode = 'voice' | 'type' | 'bluff';

export interface RhymeClashAudioMeta {
  audioBase64?: string;
  mimeType?: string;
  durationSec?: number;
}

export interface JugaadBluffLike {
  native?: string;
  phonetic?: string;
  gloss?: string;
  reaction?: string;
}

export interface RhymeClashPrompt {
  id: string;
  title?: string;
  npcKey?: string;
  npcName: string;
  coach?: string;
  /** Original 2-line regional couplet in native script (use \n between lines). */
  setupNative: string;
  /** Optional Romanized rendering of the setup couplet. */
  setupPhonetic?: string;
  /** Optional meaning (kept un-spoiled on the active stage). */
  setupGloss?: string;
  /** Optional staging cue / mood (never spoil the exact answer word in English!). */
  setupContext?: string;
  /** Optional second/blank template line (matches `RhymeClash.blankLineNative`). */
  blankLineNative?: string;
  blankLinePhonetic?: string;
  /** Optional blank slot label (defaults to "Your finishing line"). */
  blankLabel?: string;
  /** Target word id used to track fading scaffolds & Epiphany Snap in ApnaState. */
  targetWordId?: string;
  /** Target word native script (for Epiphany Snap feedback). */
  targetNative?: string;
  /** Romanized hint shown ONLY on Attempt 1 (stripped on Attempt 2+). */
  hintPhonetic?: string;
  /** Content schema alias from `src/content/rhymeClashes.ts`. */
  blankSlotHint?: string;
  /** Alternative hint property alias for content interoperability. */
  hint?: string;
  /** Cheeky zero-dead-end fallback line submitted by the Jugaad Bluff button. */
  bluffLine?: string;
  /** Content schema alias (`RhymeClash.jugaadBluff`). */
  jugaadBluff?: string | JugaadBluffLike;
  /** Optional label shown on the bluff button. */
  bluffLabel?: string;
  /** Optional pre-warmed chorus audio URL fired at 0ms on WAH-WAH! victory. */
  chorusAudioUrl?: string;
}

export interface RhymeClashVerdict {
  /** Exact `shared/contracts.ts` RhymeClashResult fields */
  passed?: boolean;
  register?: 'respect' | 'adda' | 'jugaad' | 'blunt';
  hookMatch?: number;
  slipDetected?: boolean;
  slipTerm?: string;
  chorusEvent?: 'cheer' | 'laugh' | 'gasp' | 'snap' | 'none';
  npcNative?: string;
  npcPhonetic?: string;
  npcGloss?: string;
  speakerUsed?: string;
  apna?: ContractApnaSnapshot;
  newBadge?: ContractBadge | null;
  newRumor?: string | null;
  creditsSpent?: number;
  /** Permissive aliases so alternate/mock adapters remain seamless */
  outcome?: 'win' | 'wah-wah' | 'bungle' | 'bluff' | 'partial';
  wahWah?: boolean;
  registerScore?: number;
  hookScore?: number;
  slip?: string;
  slipScore?: number;
  verdictLabel?: string;
  npcReplyNative?: string;
  npcReplyPhonetic?: string;
  npcReplyGloss?: string;
  npcReply?: string;
  audioUrl?: string;
  badge?: string | ContractBadge | ServerBadgeLike | null;
  rumor?: string | null;
  sealedWord?: string | null;
  kinshipDelta?: number;
  modelUsed?: string;
  source?: 'live' | 'mock' | 'seed-fallback' | string;
}

export interface RhymeClashOptions {
  clash: RhymeClashPrompt;
  route?: Pick<RoutePack, 'id' | 'language' | 'nativeName' | 'lang' | 'trainName'>;
  lang?: LangCode;
  /** Optional ApnaState to auto-strip hints and seal words / pin badges locally. */
  apnaState?: ApnaState;
  /** Starting attempt number (defaults to 1, or 2 if apnaState shows hintStripped). */
  initialAttempt?: number;
  /** Play NPC couplet or reply via Bulbul / TTS fallback. */
  onSpeak?: (text: string, npcName?: string) => void | Promise<void>;
  /**
   * Live voices-mute check (main.ts voicesOn). Reply/chorus audio URLs
   * play through a local <audio> here, bypassing main's playAudio gate —
   * when this returns false, nothing sounds (fix round 2).
   */
  voicesEnabled?: () => boolean;
  /** Submit player line to backend `rhyme_clash` (scored by sarvam-prism). */
  onSubmit: (
    text: string,
    mode: RhymeClashMode,
    meta?: RhymeClashAudioMeta,
  ) => Promise<ContractRhymeClashResult | RhymeClashVerdict>;
  /** Optional callback to switch directly into Free Chat with this NPC. */
  onSwitchToChat?: () => void;
  /** Optional callback invoked when victory/WAH-WAH erupts (e.g., pre-warmed chorus SFX). */
  onWahWah?: (clash: RhymeClashPrompt, verdict: RhymeClashVerdict) => void;
  /** Return to the coach bogie cleanly. */
  onClose: () => void;
}

export interface RhymeClashHandle {
  close: () => void;
}

const STYLE_ID = 'sve-rhyme-clash-styles';

function esc(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePct(v: number | undefined): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (v <= 1 && v >= 0) return Math.round(v * 100);
  return Math.max(0, Math.min(100, Math.round(v)));
}

function injectStyles(): void {
  if (typeof document === 'undefined') return;
  const css = `
.sve-rc-backdrop{
  position:fixed;inset:0;z-index:114;
  background:radial-gradient(circle at 50% 34%,rgba(200,154,61,.22),rgba(13,22,34,.84) 68%);
  display:flex;align-items:center;justify-content:center;
  padding:16px;
}
.sve-rc-stage{
  position:relative;
  width:min(760px,96vw);
  max-height:92dvh;
  display:flex;flex-direction:column;
  background:#F6ECD9;
  color:#33241A;
  border:3px solid #33241A;
  border-top:7px solid #C89A3D;
  border-radius:16px;
  box-shadow:0 0 0 3px rgba(200,154,61,.45),0 30px 72px rgba(0,0,0,.6);
  overflow:hidden;
  font-family:"Inter","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",system-ui,sans-serif;
  animation:sve-rc-enter .24s cubic-bezier(.16,1,.3,1);
}
.sve-rc-stage *{box-sizing:border-box}
@keyframes sve-rc-enter{from{transform:translateY(16px) scale(.97);opacity:.4}to{transform:none;opacity:1}}

.sve-rc-stage button:focus-visible,.sve-rc-stage input:focus-visible{
  outline:3px solid #C93E16;outline-offset:2px;
}

/* Header playbill bar */
.sve-rc-head{
  flex:0 0 auto;
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  padding:11px 16px;
  background:#16283C;color:#F6ECD9;
  border-bottom:2px solid #C89A3D;
}
.sve-rc-brand{display:flex;align-items:center;gap:10px;min-width:0}
.sve-rc-lamp{
  width:34px;height:34px;border-radius:50%;flex:none;
  border:2px solid #C89A3D;background:#243E5A;color:#F2CF78;
  display:grid;place-items:center;font-size:1rem;
}
.sve-rc-title{
  margin:0;
  font-family:"Fraunces",Georgia,serif;font-size:1.14rem;line-height:1.1;color:#F6ECD9;
}
.sve-rc-sub{
  display:block;font-size:.71rem;color:#C8D3DF;margin-top:2px;
}
.sve-rc-nav{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.sve-rc-nav-btn{
  border:1.5px solid rgba(200,154,61,.65);
  background:#203850;color:#F6ECD9;
  font:inherit;font-size:.74rem;font-weight:800;
  padding:6px 11px;border-radius:8px;cursor:pointer;white-space:nowrap;
}
.sve-rc-nav-btn:hover{background:#2c4d70}
.sve-rc-nav-btn--chat{background:#C89A3D;color:#16283C;border-color:#F0D388}
.sve-rc-nav-btn--chat:hover{background:#DAB056}

/* Body */
.sve-rc-body{
  flex:1 1 auto;overflow-y:auto;
  padding:16px 18px 18px;
  display:flex;flex-direction:column;gap:13px;
  position:relative;
}

/* Spotlight Couplet Card */
.sve-rc-couplet{
  position:relative;
  background:#16283C;color:#F6ECD9;
  border:2px solid #C89A3D;
  border-radius:12px;
  padding:15px 16px;
  box-shadow:inset 0 0 0 1px rgba(246,236,217,.14);
}
.sve-rc-couplet-top{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  margin-bottom:9px;
}
.sve-rc-eyebrow{
  font-size:.66rem;font-weight:900;letter-spacing:.13em;text-transform:uppercase;color:#E8C36B;
}
.sve-rc-hear{
  border:1.5px solid #E8C36B;background:#243E5A;color:#F6ECD9;
  font:inherit;font-size:.74rem;font-weight:800;
  padding:5px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;
}
.sve-rc-hear:hover{background:#315072}
.sve-rc-lines{
  font-family:"Fraunces","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",serif;
  font-size:clamp(1.16rem,2.4vw,1.45rem);
  font-weight:700;line-height:1.42;color:#FFF5DE;
  white-space:pre-line;
  margin:0;
}
.sve-rc-context{
  margin:7px 0 0;font-size:.77rem;color:#CBD6E1;font-style:italic;
}
.sve-rc-slot{
  margin-top:11px;
  display:flex;align-items:center;gap:10px;flex-wrap:wrap;
  background:rgba(246,236,217,.1);
  border:2px dashed #E8C36B;
  border-radius:9px;padding:9px 12px;
}
.sve-rc-slot-tag{
  font-size:.65rem;font-weight:900;letter-spacing:.1em;text-transform:uppercase;
  color:#16283C;background:#E8C36B;border-radius:5px;padding:2px 7px;flex:none;
}
.sve-rc-slot-val{
  font-size:.98rem;font-weight:800;color:#FFF5DE;min-height:1.3em;letter-spacing:.02em;
  overflow-wrap:anywhere;
}
.sve-rc-slot-val.empty{color:#9FB0C1;font-weight:600;letter-spacing:.18em}

/* Fading scaffold strip */
.sve-rc-scaffold{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding:8px 12px;border-radius:9px;
  background:#FDF8EC;border:1.5px solid #C89A3D;
  font-size:.8rem;
}
.sve-rc-scaffold--stripped{
  background:#FCE6DC;border:2px solid #C93E16;
}
.sve-rc-sc-pill{
  font-size:.69rem;font-weight:900;letter-spacing:.05em;text-transform:uppercase;
  padding:2px 8px;border-radius:999px;
  background:#F2E3BE;color:#6E4B10;border:1px solid #C89A3D;
}
.sve-rc-scaffold--stripped .sve-rc-sc-pill{
  background:#C93E16;color:#FDF8EC;border-color:#8A270B;
}
.sve-rc-sc-hint{font-weight:700;color:#16283C;font-style:italic}

/* Input Deck: Equal-Parity Mic + Typed Recall + Jugaad Bluff */
.sve-rc-controls{
  display:flex;flex-direction:column;gap:10px;
  background:#FDF8EC;border:2px solid #33241A;border-radius:12px;padding:12px 13px;
}
.sve-rc-input-row{
  display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;
}
.sve-rc-text-input{
  width:100%;min-width:0;
  border:2px solid #33241A;background:#FFFDF6;color:#33241A;
  font:inherit;font-size:.9rem;font-weight:700;
  padding:9px 11px;border-radius:9px;
}
.sve-rc-text-input::placeholder{color:#8E7762;font-weight:500}
.sve-rc-send-btn{
  border:2px solid #33241A;background:#16283C;color:#F6ECD9;
  font:inherit;font-size:.84rem;font-weight:900;
  padding:9px 15px;border-radius:9px;cursor:pointer;white-space:nowrap;
}
.sve-rc-send-btn:hover:not([disabled]){background:#243E5A}
.sve-rc-send-btn[disabled]{opacity:.55;cursor:not-allowed}

.sve-rc-action-row{
  display:flex;align-items:center;gap:9px;flex-wrap:wrap;
}
.sve-rc-mic-btn{
  display:inline-flex;align-items:center;gap:8px;
  border:2px solid #33241A;background:#C93E16;color:#FDF8EC;
  font:inherit;font-size:.82rem;font-weight:900;
  padding:8px 14px;border-radius:999px;cursor:pointer;
  user-select:none;touch-action:none;
  box-shadow:0 2px 0 #33241A;
}
.sve-rc-mic-btn.recording{
  background:#8E2308;
  box-shadow:0 0 0 4px rgba(201,62,22,.32);
}
.sve-rc-mic-btn[disabled]{opacity:.55;cursor:not-allowed}
.sve-rc-wave{
  display:inline-flex;align-items:center;gap:2.5px;height:16px;
}
.sve-rc-wave i{
  display:block;width:3px;height:4px;border-radius:999px;background:#F6ECD9;
  transition:height 60ms linear;
}
.sve-rc-bluff-btn{
  border:2px solid #7A5416;background:#F2E3BE;color:#33241A;
  font:inherit;font-size:.8rem;font-weight:900;
  padding:8px 13px;border-radius:999px;cursor:pointer;
}
.sve-rc-bluff-btn:hover:not([disabled]){background:#E8C36B}
.sve-rc-bluff-btn[disabled]{opacity:.55;cursor:not-allowed}
.sve-rc-mic-note{
  font-size:.73rem;color:#5A4331;margin:0;line-height:1.35;
}
.sve-rc-mic-note.err{color:#A52F0E;font-weight:700}

/* Result & Payoff Stage */
.sve-rc-result{
  position:relative;overflow:hidden;
  border-radius:12px;padding:14px 15px;
  border:2.5px solid #33241A;
  background:#FDF8EC;
  display:flex;flex-direction:column;gap:10px;
}
.sve-rc-result--win{
  background:#FFF5D6;border-color:#C89A3D;
  box-shadow:0 0 0 3px rgba(200,154,61,.38);
}
.sve-rc-result--bungle{
  background:#FFF0EA;border-color:#C93E16;
}
.sve-rc-burst-banner{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  background:#C89A3D;color:#16283C;
  border:2px solid #7A5416;border-radius:9px;
  padding:8px 12px;
  animation:sve-rc-pop .36s cubic-bezier(.2,1.9,.35,1);
}
@keyframes sve-rc-pop{0%{transform:scale(.86);opacity:.3}100%{transform:scale(1);opacity:1}}
.sve-rc-wah{
  font-family:"Fraunces",Georgia,serif;font-weight:900;font-size:1.35rem;letter-spacing:.03em;
}
.sve-rc-epiphany{
  display:inline-flex;align-items:center;gap:5px;
  background:#16283C;color:#F2CF78;
  font-size:.7rem;font-weight:900;letter-spacing:.05em;text-transform:uppercase;
  padding:3px 9px;border-radius:999px;
}
.sve-rc-badge-reveal{
  background:#FDE4DA;border:2px solid #C93E16;border-radius:9px;padding:9px 12px;
  animation:sve-rc-pop .34s cubic-bezier(.2,1.7,.35,1);
}
.sve-rc-badge-kicker{
  font-size:.64rem;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#A52F0E;
}
.sve-rc-badge-name{
  font-family:"Fraunces",Georgia,serif;font-size:1.08rem;font-weight:900;color:#7F2107;margin:2px 0;
}
.sve-rc-badge-desc{font-size:.78rem;color:#463223;margin:0}

.sve-rc-metrics{
  display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;
}
.sve-rc-metric{
  background:#F6ECD9;border:1.5px solid #C89A3D;border-radius:8px;padding:7px 9px;text-align:center;
}
.sve-rc-metric-lbl{
  font-size:.62rem;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#6A533E;
}
.sve-rc-metric-val{
  font-family:"Fraunces",Georgia,serif;font-size:1rem;font-weight:800;color:#16283C;margin-top:2px;
}
.sve-rc-reply{
  background:#16283C;color:#F6ECD9;border-radius:9px;padding:10px 12px;
  display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;
}
.sve-rc-reply-nat{
  font-family:"Fraunces","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",serif;
  font-size:1.05rem;font-weight:700;color:#FFF5DE;margin:0;
}
.sve-rc-reply-ph{font-size:.77rem;font-style:italic;color:#E8C36B;margin:2px 0 0}
.sve-rc-reply-gl{font-size:.78rem;color:#C8D3DF;margin:2px 0 0}

.sve-rc-result-foot{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
}
.sve-rc-retry-btn{
  border:2px solid #33241A;background:#F6ECD9;color:#33241A;
  font:inherit;font-size:.78rem;font-weight:800;
  padding:6px 12px;border-radius:8px;cursor:pointer;
}
.sve-rc-retry-btn:hover{background:#E8C36B}

/* Paper-ticket confetti burst */
.sve-rc-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.sve-rc-confetti span{
  position:absolute;top:50%;left:50%;
  width:9px;height:14px;border-radius:2px;
  background:#C89A3D;
  animation:sve-rc-fly .85s cubic-bezier(.16,.84,.44,1) forwards;
}
.sve-rc-confetti span:nth-child(3n){background:#C93E16}
.sve-rc-confetti span:nth-child(3n+1){background:#16283C}
@keyframes sve-rc-fly{
  0%{transform:translate(-50%,-50%) rotate(0deg) scale(1);opacity:1}
  100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--rot)) scale(.7);opacity:0}
}

@media (prefers-reduced-motion:reduce){
  .sve-rc-stage,.sve-rc-burst-banner,.sve-rc-badge-reveal{animation:none}
  .sve-rc-confetti{display:none}
}
@media (max-width:600px){
  .sve-rc-metrics{grid-template-columns:1fr}
  .sve-rc-input-row{grid-template-columns:1fr}
}
`;
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== css) existing.textContent = css;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

/**
 * Mount the Jugaad Rhyme Clash spotlight stage into `container`.
 */
export function renderRhymeClash(container: HTMLElement, opts: RhymeClashOptions): RhymeClashHandle {
  injectStyles();

  const { clash, apnaState } = opts;
  const routeId = opts.route?.id ?? apnaState?.routeId ?? 'default';
  const lang = opts.lang ?? opts.route?.lang ?? 'en-IN';
  const targetWordId = clash.targetWordId ?? '';
  const initialStripped =
    targetWordId && apnaState?.logbook?.[targetWordId]?.hintStripped === true;

  let attempt = Math.max(1, opts.initialAttempt ?? (initialStripped ? 2 : 1));
  let draft = '';
  let submitting = false;
  let recording = false;
  let micNote = 'Hold the mic to recite, OR type Romanized/native recall — both score equally!';
  let micErr = false;
  let lastVerdict: RhymeClashVerdict | null = null;
  let showBurst = false;
  let closed = false;
  let activeAudio: HTMLAudioElement | null = null;

  const mic = new MicCapture();
  const backdrop = document.createElement('div');
  backdrop.className = 'sve-rc-backdrop';
  backdrop.setAttribute('data-rc-backdrop', 'true');

  const stopAudio = () => {
    if (activeAudio) {
      try {
        activeAudio.pause();
      } catch {
        // ignore
      }
      activeAudio = null;
    }
  };

  const playUrlOrSpeak = (url: string | undefined, fallbackText: string | undefined) => {
    stopAudio();
    // Voices-off silences Play Reply + chorus too — the direct <audio>
    // below must not bypass the mute that speakForNpc/playAudio obey.
    if (opts.voicesEnabled && !opts.voicesEnabled()) return;
    if (url) {
      try {
        const audio = new Audio(url);
        activeAudio = audio;
        void audio.play().catch(() => {
          if (fallbackText && opts.onSpeak) void opts.onSpeak(fallbackText, clash.npcName);
        });
        return;
      } catch {
        // fallback below
      }
    }
    if (fallbackText && opts.onSpeak) {
      void opts.onSpeak(fallbackText, clash.npcName);
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    mic.cancel();
    stopAudio();
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    opts.onClose();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cleanup();
    }
  };

  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) cleanup();
  });
  document.addEventListener('keydown', onKeyDown);

  const hintText = (clash.blankSlotHint || clash.hintPhonetic || clash.hint || '').trim();
  const hintStrippedNow = () => attempt >= 2;
  const bluffObj =
    typeof clash.jugaadBluff === 'object' && clash.jugaadBluff ? clash.jugaadBluff : null;
  const bluffLine = (
    clash.bluffLine ||
    (typeof clash.jugaadBluff === 'string' ? clash.jugaadBluff : '') ||
    bluffObj?.native ||
    bluffObj?.phonetic ||
    'Arrey! Train jolted — count that as a poetic pause!'
  ).trim();

  const handleSubmit = async (text: string, mode: RhymeClashMode, meta?: RhymeClashAudioMeta) => {
    const clean = text.trim();
    if (!clean && mode === 'type') {
      micErr = true;
      micNote = 'Type your finishing word/line — or tap 🃏 Jugaad Bluff to keep the room laughing!';
      render();
      return;
    }
    if (submitting || closed) return;

    submitting = true;
    micErr = false;
    micNote = 'Judging Register, Hook & Slips via sarvam-prism…';
    if (mode !== 'bluff') draft = clean;
    render();

    try {
      const verdict = (await opts.onSubmit(clean || bluffLine, mode, meta)) as RhymeClashVerdict;
      if (closed) return;
      lastVerdict = verdict;
      const isWin =
        verdict.passed === true ||
        verdict.wahWah === true ||
        verdict.outcome === 'win' ||
        verdict.outcome === 'wah-wah' ||
        verdict.chorusEvent === 'cheer' ||
        verdict.chorusEvent === 'snap';
      showBurst = isWin;

      // Sync local ApnaState (server snapshot first, then fading scaffold & deltas)
      if (apnaState) {
        if (verdict.apna) {
          mergeServerApna(apnaState, verdict.apna);
        }
        if (targetWordId) {
          recordWordUse(apnaState, targetWordId, Boolean(verdict.sealedWord || isWin));
        }
        if (verdict.sealedWord && verdict.sealedWord !== targetWordId) {
          recordWordUse(apnaState, verdict.sealedWord, true);
        }
        const earnedBadge = verdict.newBadge ?? verdict.badge;
        if (earnedBadge) addBadge(apnaState, earnedBadge);
        const rumorText = verdict.newRumor ?? verdict.rumor;
        if (rumorText) addRumor(apnaState, rumorText);
        if (
          !verdict.apna &&
          typeof verdict.kinshipDelta === 'number' &&
          Number.isFinite(verdict.kinshipDelta)
        ) {
          const prev = apnaState.kinship[clash.npcName] ?? 0;
          apnaState.kinship[clash.npcName] = clampKinship(prev + verdict.kinshipDelta);
        }
        saveApnaState(routeId, apnaState);
      }

      if (isWin) {
        opts.onWahWah?.(clash, verdict);
        if (clash.chorusAudioUrl) playUrlOrSpeak(clash.chorusAudioUrl, undefined);
      }
      micNote = isWin
        ? 'The whole bogie erupted — WAH-WAH!'
        : 'Every slip writes a better story. Replay the reply or try Attempt ' + (attempt + 1) + '!';
    } catch (err) {
      micErr = true;
      micNote = err instanceof Error ? err.message : 'Prism referee paused — try again or use Free Chat.';
    } finally {
      submitting = false;
      if (!closed) render();
    }
  };

  const confettiHtml = () => {
    const pieces = Array.from({ length: 16 }, (_, i) => {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 70 + (i % 4) * 34;
      const dx = `${Math.round(Math.cos(angle) * dist)}px`;
      const dy = `${Math.round(Math.sin(angle) * dist - 14)}px`;
      const rot = `${(i % 2 ? 1 : -1) * (120 + i * 24)}deg`;
      return `<span style="--dx:${dx};--dy:${dy};--rot:${rot}"></span>`;
    }).join('');
    return `<div class="sve-rc-confetti" aria-hidden="true">${pieces}</div>`;
  };

  const renderVerdict = (v: RhymeClashVerdict): string => {
    const isWin =
      v.passed === true ||
      v.wahWah === true ||
      v.outcome === 'win' ||
      v.outcome === 'wah-wah' ||
      v.chorusEvent === 'cheer' ||
      v.chorusEvent === 'snap';
    const regPct = normalizePct(v.registerScore);
    const regLabel =
      v.register
        ? v.register.charAt(0).toUpperCase() + v.register.slice(1)
        : regPct !== null
          ? `${regPct}%`
          : isWin
            ? 'Warm ✓'
            : 'Spicy';
    const hookPct = normalizePct(v.hookMatch ?? v.hookScore);
    const slipLabel = v.slipTerm || v.slip || (v.slipDetected ? 'Slip heard!' : 'Clean!');
    const rawBadge = v.newBadge ?? v.badge;
    const badgeObj =
      typeof rawBadge === 'object' && rawBadge ? (rawBadge as ServerBadgeLike) : null;
    const badgeTitle =
      typeof rawBadge === 'string'
        ? rawBadge
        : badgeObj?.title || badgeObj?.label || '';
    const badgeIcon = badgeObj?.icon || '🏷️';
    const badgeReason = badgeObj
      ? badgeObj.story || badgeObj.reason || badgeObj.note || slipLabel
      : v.slipDetected || v.slip
        ? slipLabel
        : 'The coach will tease you about this slip all the way to the junction!';
    const replyNative = v.npcNative || v.npcReplyNative || v.npcReply || '';
    const replyPhonetic = v.npcPhonetic || v.npcReplyPhonetic || '';
    const replyGloss = v.npcGloss || v.npcReplyGloss || '';
    const kinshipLabel =
      typeof v.kinshipDelta === 'number' && v.kinshipDelta !== 0
        ? `${v.kinshipDelta > 0 ? '+' : ''}${v.kinshipDelta} Kinship`
        : '';

    return `
      <section class="sve-rc-result ${isWin ? 'sve-rc-result--win' : 'sve-rc-result--bungle'}" aria-live="polite">
        ${showBurst ? confettiHtml() : ''}
        ${
          isWin
            ? `<div class="sve-rc-burst-banner">
                 <span class="sve-rc-wah">✨ WAH-WAH! ${esc(v.verdictLabel || (v.chorusEvent === 'snap' ? 'Epiphany Snap!' : 'Bogie Erupts!'))}</span>
                 <span class="sve-rc-epiphany">${
                   v.sealedWord
                     ? `✓ Epiphany Snap: ${esc(v.sealedWord)} Sealed!`
                     : kinshipLabel || 'Apna Moment!'
                 }</span>
               </div>`
            : ''
        }

        ${
          badgeTitle
            ? `<div class="sve-rc-badge-reveal">
                 <div class="sve-rc-badge-kicker">Hades Gossip Badge Pinned</div>
                 <div class="sve-rc-badge-name">${esc(badgeIcon)} ${esc(badgeTitle)}</div>
                 <p class="sve-rc-badge-desc">${esc(badgeReason)}</p>
               </div>`
            : ''
        }

        <div class="sve-rc-metrics" aria-label="sarvam-prism scoring breakdown">
          <div class="sve-rc-metric">
            <div class="sve-rc-metric-lbl">Register</div>
            <div class="sve-rc-metric-val">${esc(regLabel)}</div>
          </div>
          <div class="sve-rc-metric">
            <div class="sve-rc-metric-lbl">Rhyme Hook</div>
            <div class="sve-rc-metric-val">${hookPct !== null ? `${hookPct}%` : isWin ? 'Nailed ✓' : 'Wild'}</div>
          </div>
          <div class="sve-rc-metric">
            <div class="sve-rc-metric-lbl">Acoustic Slip</div>
            <div class="sve-rc-metric-val" style="font-size:.82rem">${esc(slipLabel)}</div>
          </div>
        </div>

        ${
          replyNative || v.audioUrl
            ? `<div class="sve-rc-reply">
                 <div style="min-width:0;flex:1">
                   ${replyNative ? `<p class="sve-rc-reply-nat" lang="${esc(lang)}">${esc(replyNative)}</p>` : ''}
                   ${replyPhonetic ? `<p class="sve-rc-reply-ph">${esc(replyPhonetic)}</p>` : ''}
                   ${replyGloss ? `<p class="sve-rc-reply-gl">${esc(replyGloss)}</p>` : ''}
                 </div>
                 <button type="button" class="sve-rc-hear" data-rc-play-reply>🔊 Play Reply</button>
               </div>`
            : ''
        }

        <div class="sve-rc-result-foot">
          <span style="font-size:.7rem;font-weight:800;color:#6A533E;text-transform:uppercase;letter-spacing:.05em">
            ${esc(v.modelUsed || 'sarvam-prism')} · ${esc(v.source || 'scripted')}${kinshipLabel ? ` · ${esc(kinshipLabel)}` : ''}
          </span>
          <button type="button" class="sve-rc-retry-btn" data-rc-retry>
            ↻ ${attempt === 1 ? 'Attempt 2 (Un-Hinted!)' : 'Recite Again'}
          </button>
        </div>
      </section>
    `;
  };

  const render = () => {
    const stripped = hintStrippedNow();
    const waveBars = Array.from({ length: 7 }, () => '<i></i>').join('');
    const subtitleParts = [
      clash.npcName,
      clash.coach,
      opts.route ? `${opts.route.language} (${opts.route.nativeName})` : '',
    ].filter(Boolean);

    backdrop.innerHTML = `
      <div class="sve-rc-stage" role="dialog" aria-modal="true" aria-label="Jugaad Rhyme Clash with ${esc(clash.npcName)}">
        <header class="sve-rc-head">
          <div class="sve-rc-brand">
            <div class="sve-rc-lamp" aria-hidden="true">🎤</div>
            <div style="min-width:0">
              <h2 class="sve-rc-title">${esc(clash.title || 'Jugaad Rhyme Clash')}</h2>
              <span class="sve-rc-sub">${esc(subtitleParts.join(' · '))}</span>
            </div>
          </div>
          <nav class="sve-rc-nav" aria-label="Rhyme Clash navigation">
            <button type="button" class="sve-rc-nav-btn" data-rc-close>← Back to Bogie</button>
            ${
              opts.onSwitchToChat
                ? `<button type="button" class="sve-rc-nav-btn sve-rc-nav-btn--chat" data-rc-chat>💬 Free Chat</button>`
                : ''
            }
          </nav>
        </header>

        <div class="sve-rc-body">
          <section class="sve-rc-couplet" aria-label="Original two-line couplet">
            <div class="sve-rc-couplet-top">
              <span class="sve-rc-eyebrow">Antakshari Spotlight · Attempt ${attempt}</span>
              <button type="button" class="sve-rc-hear" data-rc-hear-couplet>🔊 Hear Couplet</button>
            </div>
            <p class="sve-rc-lines" lang="${esc(lang)}">${esc(clash.setupNative)}</p>
            ${clash.blankLineNative ? `<p class="sve-rc-lines" lang="${esc(lang)}" style="margin-top:6px;opacity:.9">${esc(clash.blankLineNative)}</p>` : ''}
            ${clash.setupContext ? `<p class="sve-rc-context">${esc(clash.setupContext)}</p>` : ''}
            <div class="sve-rc-slot">
              <span class="sve-rc-slot-tag">${esc(clash.blankLabel || 'Missing Beat')}</span>
              <span class="sve-rc-slot-val${draft ? '' : ' empty'}" data-rc-slot-preview>${esc(draft || '__________')}</span>
            </div>
          </section>

          <div class="sve-rc-scaffold${stripped ? ' sve-rc-scaffold--stripped' : ''}">
            ${
              stripped
                ? `<span class="sve-rc-sc-pill">🔒 UN-HINTED RECALL</span>
                   <span style="font-weight:700;color:#8A270B">Attempt ${attempt}: Romanized hint stripped — trust your ear!</span>`
                : `<span class="sve-rc-sc-pill">💡 Attempt 1 Hint</span>
                   <span class="sve-rc-sc-hint">${esc(hintText || 'Match the warm ending sound & coach register!')}</span>`
            }
          </div>

          <section class="sve-rc-controls" aria-label="Respond with voice, text, or bluff">
            <div class="sve-rc-input-row">
              <input
                type="text"
                class="sve-rc-text-input"
                data-rc-input
                value="${esc(draft)}"
                placeholder="Type your finishing line (Romanized or native)…"
                autocomplete="off"
                aria-label="Typed recall finishing line"
                ${submitting ? 'disabled' : ''}
              />
              <button type="button" class="sve-rc-send-btn" data-rc-send ${submitting ? 'disabled' : ''}>
                ${submitting ? 'Judging…' : 'Send Line ↵'}
              </button>
            </div>

            <div class="sve-rc-action-row">
              <button
                type="button"
                class="sve-rc-mic-btn${recording ? ' recording' : ''}"
                data-rc-mic
                aria-pressed="${recording}"
                ${submitting ? 'disabled' : ''}
              >
                <span>${recording ? '● Release to Send' : '🎙 Hold to Speak'}</span>
                <span class="sve-rc-wave" data-rc-wave aria-hidden="true">${waveBars}</span>
              </button>
              <button type="button" class="sve-rc-bluff-btn" data-rc-bluff ${submitting ? 'disabled' : ''}>
                ${esc(clash.bluffLabel || '🃏 Jugaad Bluff')}
              </button>
            </div>

            <p class="sve-rc-mic-note${micErr ? ' err' : ''}" data-rc-note>${esc(micNote)}</p>
          </section>

          ${lastVerdict ? renderVerdict(lastVerdict) : ''}
        </div>
      </div>
    `;

    // Navigation buttons
    backdrop.querySelector('[data-rc-close]')?.addEventListener('click', cleanup);
    backdrop.querySelector('[data-rc-chat]')?.addEventListener('click', () => {
      const switchFn = opts.onSwitchToChat;
      cleanup();
      switchFn?.();
    });

    // Hear couplet
    backdrop.querySelector('[data-rc-hear-couplet]')?.addEventListener('click', () => {
      if (opts.onSpeak) void opts.onSpeak(clash.setupNative, clash.npcName);
    });

    // Play reply
    backdrop.querySelector('[data-rc-play-reply]')?.addEventListener('click', () => {
      if (!lastVerdict) return;
      playUrlOrSpeak(
        lastVerdict.audioUrl,
        lastVerdict.npcNative || lastVerdict.npcReplyNative || lastVerdict.npcReply || undefined,
      );
    });

    // Retry advances to Attempt 2+ (stripping Romanized scaffold!)
    backdrop.querySelector('[data-rc-retry]')?.addEventListener('click', () => {
      attempt += 1;
      showBurst = false;
      draft = '';
      lastVerdict = null;
      micErr = false;
      micNote = 'Hint stripped — trust your ear and deliver it cold!';
      render();
      backdrop.querySelector<HTMLInputElement>('[data-rc-input]')?.focus();
    });

    // Instant Typed Recall input
    const input = backdrop.querySelector<HTMLInputElement>('[data-rc-input]');
    const slotPreview = backdrop.querySelector<HTMLElement>('[data-rc-slot-preview]');
    input?.addEventListener('input', () => {
      draft = input.value;
      if (slotPreview) {
        slotPreview.textContent = draft || '__________';
        slotPreview.classList.toggle('empty', !draft);
      }
    });
    input?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        void handleSubmit(input.value, 'type');
      }
    });
    backdrop.querySelector('[data-rc-send]')?.addEventListener('click', () => {
      void handleSubmit(input?.value ?? draft, 'type');
    });

    // Cheeky Jugaad Bluff button (zero dead-end!)
    backdrop.querySelector('[data-rc-bluff]')?.addEventListener('click', () => {
      void handleSubmit(bluffLine, 'bluff');
    });

    // Hold-to-Speak Mic button with live RMS waveform bars
    const micBtn = backdrop.querySelector<HTMLButtonElement>('[data-rc-mic]');
    const waveEls = Array.from(backdrop.querySelectorAll<HTMLElement>('[data-rc-wave] i'));
    const updateWave = (rms: number) => {
      const weights = [0.55, 0.85, 1.0, 0.9, 1.0, 0.78, 0.5];
      waveEls.forEach((bar, i) => {
        const px = Math.max(4, Math.min(16, Math.round(4 + rms * 14 * weights[i])));
        bar.style.height = `${px}px`;
      });
    };

    const startHold = async () => {
      if (recording || submitting || closed) return;
      if (!MicCapture.isSupported()) {
        micErr = true;
        micNote = 'Microphone unavailable here — type your recall above or pull a 🃏 Jugaad Bluff!';
        render();
        return;
      }
      recording = true;
      micErr = false;
      micNote = 'Listening… release when you finish your line!';
      micBtn?.classList.add('recording');
      micBtn?.setAttribute('aria-pressed', 'true');
      const noteEl = backdrop.querySelector<HTMLElement>('[data-rc-note]');
      if (noteEl) {
        noteEl.classList.remove('err');
        noteEl.textContent = micNote;
      }
      try {
        await mic.start({
          maxDurationSec: 12,
          onLevel: updateWave,
          onAutoStop: (rec) => {
            if (!recording) return;
            recording = false;
            updateWave(0);
            void handleSubmit(draft || '[voice-recital]', 'voice', {
              audioBase64: rec.audioBase64,
              mimeType: rec.mimeType,
              durationSec: rec.durationSec,
            });
          },
          onError: (err) => {
            recording = false;
            updateWave(0);
            micErr = true;
            micNote = err.message;
            if (!closed) render();
          },
        });
      } catch (err) {
        recording = false;
        updateWave(0);
        micErr = true;
        micNote = err instanceof MicError ? err.message : 'Mic could not start — type freely instead!';
        if (!closed) render();
      }
    };

    const finishHold = async () => {
      if (!recording) return;
      recording = false;
      updateWave(0);
      micBtn?.classList.remove('recording');
      micBtn?.setAttribute('aria-pressed', 'false');
      try {
        const rec = await mic.stop();
        void handleSubmit(draft || '[voice-recital]', 'voice', {
          audioBase64: rec.audioBase64,
          mimeType: rec.mimeType,
          durationSec: rec.durationSec,
        });
      } catch (err) {
        if (err instanceof MicError && err.code === 'aborted') return;
        micErr = true;
        micNote = err instanceof MicError ? err.message : 'Recording stopped early — try typing or holding longer!';
        if (!closed) render();
      }
    };

    micBtn?.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      try {
        micBtn.setPointerCapture(ev.pointerId);
      } catch {
        // ignore if unsupported
      }
      void startHold();
    });
    micBtn?.addEventListener('pointerup', () => void finishHold());
    micBtn?.addEventListener('pointercancel', () => void finishHold());
    micBtn?.addEventListener('keydown', (ev) => {
      if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
        ev.preventDefault();
        void startHold();
      }
    });
    micBtn?.addEventListener('keyup', (ev) => {
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        void finishHold();
      }
    });
  };

  container.appendChild(backdrop);
  render();

  return {
    close: cleanup,
  };
}
