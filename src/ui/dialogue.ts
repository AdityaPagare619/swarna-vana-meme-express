// Swarna Vana Express — Teaching Dialogue Surfaces:
//   1. Compact Fogged Phrase Lens (bottom floating strip)
//   2. Rich Two-Way Teaching Dialogue Drawer (micro-lesson card, recast strip,
//      5-dimension progress pulse, slow/normal Bulbul audio, hold-to-talk mic,
//      live waveform bars, free-text input, and phrase dominoes)
//   3. Honest Live Native Twin Modal (wired to /api/turn ivc_clone/speak/delete)

import type { LangCode, Phrase } from '../../shared/contracts';
import { MicCapture, MicError } from '../audio/mic';
import { blobToWavSample, QUIET_WARNING } from '../audio/wavSample';
import { sarvamAuthHeaders } from './byok';
import { mountTwinUploadControl } from './voiceLab';
import { scenarioForGuest } from '../content/culturalScenarios';
import {
  authoredChunksFor,
  buildThreeLayerGloss,
  legacyStageBlurb,
  ladderLabelForWordStage,
  ladderStageForWordStage,
  verifyGlossAlignment,
} from '../game/phraseLadder';

const STYLE_ID = 'sve-dialogue-styles';
const solvedPuzzles = new Set<string>();
const chosenScenario = new Map<string, number>();

/** Phrases whose fog the player has already wiped — survives re-renders. */
const wipedIds = new Set<string>();
/** Hint reveals (L2 meanings, L3 hints, repair hint) — survive re-renders. */
const revealedHints = new Set<string>();
/** L4 Cold Recall lifeline peek state — keyed per NPC + phrase id. */
const lifelinePeeked = new Set<string>();

function esc(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ------------------------------------------------------------------ */
/* Shared optional pedagogy types (structurally compatible with server)*/
/* ------------------------------------------------------------------ */

export interface LessonBreakdownItem {
  token: string;
  phonetic: string;
  meaning: string;
}

export interface TeachingLesson {
  breakdown: LessonBreakdownItem[];
  grammarTip: string;
  culturalHook: string;
  registerNote?: string;
  challengePrompt?: string;
  challengeAnswerHint?: string;
}

export interface TeachingRecast {
  gently: string;
  betterNative: string;
  betterPhonetic: string;
  betterGloss: string;
  tryEcho: string;
}

export interface TeachingEvaluation {
  verdict: string;
  score: number; // 0..1 or 0..100
  nextHint: string;
  speechAct?: string;
}

export interface DialogueHistoryEntry {
  role: 'player' | 'npc';
  text: string;
  native?: string;
  phonetic?: string;
  gloss?: string;
  reaction?: 'nod' | 'laugh' | 'lean' | 'surprise' | 'warm';
  audioUrl?: string;
  slowAudioUrl?: string;
  lesson?: TeachingLesson;
  recast?: TeachingRecast;
  evaluation?: TeachingEvaluation;
  detectedMix?: string[];
  modelUsed?: string;
  source?: string;
  viaVoice?: boolean;
  speakerUsed?: string;
  reviewWords?: string[];
  transcribeProduct?: 'dictate' | 'saaras';
  /**
   * Scaffold stamped at entry creation from the phrase's ladder record
   * (phraseLadder hook spec). Rendered as-is forever — old cards never
   * retroactively fade when the focus word advances (critic S3).
   */
  scaffold?: 0 | 1 | 2 | 3;
}

export interface TwinModalOptions {
  liveMode: boolean;
  lang: LangCode;
  routeId: string;
  sampleText: string;
  onAudioPlay?: (url: string, rate?: number) => void;
  onClose: () => void;
}

export type WordMasteryStage = 'seen' | 'tried' | 'spoken' | 'owned';

/**
 * Honest dialogue live badge (27 Dec 2026): the `liveMode` prop can be
 * stale or blindly set true after key entry while the server still runs
 * mock. The latest NPC reply's actual `source` wins: a mock/seed reply
 * shows Mock even if the prop claims live, and a live reply shows Live
 * even if the prop lagged. No sourced reply yet → trust the prop.
 */
export function dialogueLiveBadge(
  liveModeProp: boolean | undefined,
  history: ReadonlyArray<Pick<DialogueHistoryEntry, 'role' | 'source'>>,
): { live: boolean; label: string; title: string } {
  const lastNpc = [...history].reverse().find((h) => h.role === 'npc' && h.source);
  const live = lastNpc
    ? lastNpc.source === 'live' || lastNpc.source === 'cache'
    : !!liveModeProp;
  return live
    ? { live, label: '● Live Sarvam', title: 'Live Sarvam AI conversation — replies and voice run on your key' }
    : { live, label: 'Mock Rehearsal (₹0)', title: 'Scripted rehearsal — add your Sarvam key (bottom-left pill) for live replies and voice' };
}

export interface RepairNotice {
  npcLine: string;
  npcPhonetic?: string;
  npcGloss?: string;
  retryPrompt?: string;
  targetNative?: string;
}

const HINT_TIERS: Record<1 | 2 | 3 | 4, { label: string; title: string }> = {
  1: { label: 'L1 Full Hint', title: 'Native script, romanized reading, and English meaning visible' },
  2: { label: 'L2 Roman Only', title: 'Native script and romanization visible — tap to reveal English meaning' },
  3: { label: 'L3 Audio First', title: 'Native script and audio cue first — tap Need hint? for reading and meaning' },
  4: { label: 'L4 Cold Recall', title: 'Dominoes tucked behind a lifeline — try saying or typing it yourself' },
};

const STAGE_BADGE_CLS: Record<WordMasteryStage, string> = {
  seen: 'sve-stage--seen',
  tried: 'sve-stage--tried',
  spoken: 'sve-stage--spoken',
  owned: 'sve-stage--owned',
};

/**
 * Phrase-ladder badge (Heard → … → Carried → Kept). Legacy stage data maps
 * conservatively: 'owned' reads Carried, never Kept — Kept is only earned by
 * later-day cold recall, which the old stages never recorded. No "mastered".
 */
function renderStageBadge(stage: WordMasteryStage | undefined): string {
  if (!stage || !STAGE_BADGE_CLS[stage]) return '';
  const ladder = ladderStageForWordStage(stage);
  const label = `${stage === 'owned' ? '★ ' : ''}${ladderLabelForWordStage(stage)}`;
  return `<span class="sve-stage-chip ${STAGE_BADGE_CLS[stage]}" data-sve-stage="${stage}" data-sve-ladder="${ladder}" title="${esc(legacyStageBlurb(stage))}">${label}</span>`;
}

const REACTION_LABELS: Record<string, string> = {
  nod: '🙂 nods warmly',
  laugh: '😄 laughs!',
  lean: '👂 leans in',
  surprise: '😲 pleasantly surprised',
  warm: '🫶 smiles broadly',
};

function injectStyles(): void {
  if (typeof document === 'undefined') return;
  const css = `
.sve-lens,.sve-drawer,.sve-twin-backdrop{--sve-cream:#fdf6e3;--sve-paper:#fffaf0;--sve-brass:#a87b24;--sve-brass-bright:#d9a441;--sve-vermilion:#c0391f;--sve-slate:#33414f;--sve-navy:#16283c;--sve-ink:#2b2118;--sve-line:#e3d3ae;--sve-leaf:#2e6b34;font-family:"Inter","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",system-ui,sans-serif;color:var(--sve-ink);box-sizing:border-box}
.sve-lens *,.sve-drawer *,.sve-twin-backdrop *{box-sizing:border-box}
.sve-lens button,.sve-drawer button,.sve-twin-backdrop button{font:inherit;cursor:pointer}
.sve-lens button:focus-visible,.sve-drawer button:focus-visible,.sve-drawer input:focus-visible,.sve-twin-backdrop button:focus-visible,.sve-twin-backdrop input:focus-visible{outline:3px solid var(--sve-vermilion);outline-offset:2px}

/* ---- Compact Fogged Lens (sits in bottom floating strip) ---- */
.sve-lens.sve-lens--compact{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,0.85fr) auto;align-items:center;gap:6px 12px;background:linear-gradient(160deg,rgba(253,246,227,.97),rgba(247,236,210,.95));border:1.5px solid #c9973f;border-radius:12px;padding:7px 12px;box-shadow:0 8px 24px rgba(15,28,42,.28);width:100%;max-height:88px;min-height:58px;overflow:hidden}
.sve-lens-main{min-width:0;overflow:hidden}
.sve-lens .sve-lens-speaker{font-size:.6rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#8a621c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:none}
.sve-lens .sve-lens-native{font-family:"Fraunces","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",serif;font-size:clamp(.98rem,1.8vw,1.24rem);font-weight:700;line-height:1.2;margin:1px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#16283c}
.sve-lens .sve-lens-phonetic{color:#4c5a68;font-size:.76rem;font-style:italic;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sve-lens-idle{color:#4c5a68;font-size:.82rem;line-height:1.35;margin:2px 0 0}
.sve-lens.sve-lens--idle{grid-template-columns:minmax(0,1fr);min-height:50px;justify-items:start}

.sve-fog{position:relative;min-width:0;border-radius:8px;overflow:hidden;background:linear-gradient(120deg,#dce5e9,#f3efe3 55%,#d5e0e5);border:1px solid #c4d0d5;min-height:44px;max-height:66px;touch-action:none;cursor:grab;display:flex;align-items:center}
.sve-fog:active{cursor:grabbing}
.sve-fog-gloss{padding:5px 10px;font-size:.8rem;line-height:1.25;filter:blur(7px);opacity:.55;transition:filter .38s ease,opacity .38s ease;user-select:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#16283c}
.sve-fog-veil{position:absolute;inset:0;background:radial-gradient(ellipse at 30% 40%,rgba(255,255,255,.86),rgba(226,234,237,.58) 60%,rgba(255,255,255,.8));pointer-events:none;transition:opacity .38s ease}
.sve-fog-hint{position:absolute;inset:auto 0 2px;text-align:center;font-size:.64rem;font-weight:600;color:#33414f;pointer-events:none;transition:opacity .25s ease}
.sve-fog[data-wiped="true"]{cursor:default;background:#fffaf0;border-color:#e3d3ae}
.sve-fog[data-wiped="true"] .sve-fog-gloss{filter:none;opacity:1;user-select:text}
.sve-fog[data-wiped="true"] .sve-fog-veil,.sve-fog[data-wiped="true"] .sve-fog-hint{opacity:0}

.sve-lens-actions{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex-shrink:0}
.sve-btn{border:1px solid #a87b24;background:#fffaf0;color:#16283c;border-radius:999px;padding:6px 12px;min-height:32px;font-weight:700;font-size:.78rem;white-space:nowrap;transition:background .14s ease,transform .12s ease}
.sve-btn:hover:not([disabled]){background:#fbf0cd}
.sve-btn:active:not([disabled]){transform:translateY(1px)}
.sve-btn-primary{background:#c0391f;border-color:#9e2c16;color:#fff}
.sve-btn-primary:hover:not([disabled]){background:#a9321a}
.sve-btn-talk-cta{background:#16283c;border-color:#c9973f;color:#fdf6e3}
.sve-btn-talk-cta:hover:not([disabled]){background:#1f3a56}
.sve-btn[disabled]{opacity:.58;cursor:default;transform:none}
.sve-btn-clipped{background:#efe3bd;border-color:#c9a227;color:#6d5510}
.sve-btn-sm{padding:3px 9px;min-height:26px;font-size:.72rem}

@media (max-width:860px){
  .sve-lens.sve-lens--compact{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"main actions" "fog fog";max-height:none;padding:6px 10px}
  .sve-lens-main{grid-area:main}.sve-fog{grid-area:fog;min-height:34px}.sve-lens-actions{grid-area:actions}
}

/* ---- Teaching Dialogue Drawer (viewport-fixed modal sheet) ---- */
.sve-drawer-backdrop{position:fixed;inset:0;z-index:96;background:rgba(15,28,42,.48);backdrop-filter:blur(2px);pointer-events:auto}
.sve-drawer{position:fixed;left:0;right:0;bottom:14px;z-index:97;visibility:visible;width:min(920px,calc(100vw - 24px));max-height:min(80dvh,calc(100dvh - 76px));display:flex;flex-direction:column;overflow:hidden;overscroll-behavior:contain;margin:0 auto;background:linear-gradient(175deg,#fffaf0,#f6ecd9);border:1.5px solid #c9973f;border-top:5px solid #c0391f;border-radius:16px;box-shadow:0 24px 64px rgba(10,20,32,.46);pointer-events:auto;animation:sve-rise .24s cubic-bezier(.16,1,.3,1)}
#drawer>section.sve-drawer{margin:0 auto;max-width:min(920px,calc(100vw - 24px))}
@keyframes sve-rise{from{transform:translateY(20px);opacity:.3}to{transform:none;opacity:1}}

.sve-drawer-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:linear-gradient(180deg,#1f3a56,#16283c);color:#f3e7cf;border-bottom:2px solid #c9973f}
.sve-npc-id{display:flex;align-items:center;gap:11px;min-width:0}
.sve-npc-avatar{width:46px;height:46px;border-radius:12px;background:linear-gradient(145deg,#2c4d70,#1a3047);border:2px solid #c9973f;overflow:hidden;display:grid;place-items:center;flex:none;color:#f3e7cf;font-family:"Fraunces",Georgia,serif;font-weight:900;font-size:1.15rem}
.sve-npc-avatar img{width:100%;height:100%;object-fit:contain;display:block}
.sve-npc-meta{min-width:0}
.sve-drawer-name{font-family:"Fraunces",Georgia,serif;font-size:1.18rem;margin:0;line-height:1.15;color:#fdf6e3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sve-npc-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;align-items:center}
.sve-pill{display:inline-flex;align-items:center;gap:4px;font-size:.66rem;font-weight:700;letter-spacing:.03em;padding:2px 8px;border-radius:999px;white-space:nowrap}
.sve-pill--culture{background:rgba(243,231,207,.14);border:1px solid rgba(243,231,207,.28);color:#f3e7cf}
.sve-pill--challenge{background:#c9973f;color:#16283c;border:1px solid #e3b45c}
.sve-pill--hint{border:1px solid rgba(255,255,255,.28)}
.sve-pill--hint-l1{background:rgba(46,107,52,.42);border-color:#7cc488;color:#e7f9ea}
.sve-pill--hint-l2{background:rgba(217,164,65,.28);border-color:#e3b45c;color:#fff0c7}
.sve-pill--hint-l3{background:rgba(44,138,130,.38);border-color:#7fd1c9;color:#e2fbf8}
.sve-pill--hint-l4{background:rgba(192,108,31,.42);border-color:#f0b26a;color:#fff2de}
.sve-head-side{display:flex;align-items:center;gap:7px;flex:none;flex-wrap:nowrap}
.sve-play-game-btn{appearance:none;display:inline-flex;align-items:center;gap:5px;border:1.5px solid #e3b45c;background:linear-gradient(180deg,#f5c451,#d79c28);color:#16283c;border-radius:999px;padding:4px 11px;min-height:30px;font-size:.72rem;font-weight:800;white-space:nowrap;box-shadow:0 2px 0 rgba(0,0,0,.22);transition:transform .12s ease,filter .12s ease}
.sve-play-game-btn:hover{filter:brightness(1.06);transform:translateY(-1px)}
.sve-dialogue-tabs{display:inline-flex;align-items:center;gap:3px;background:rgba(255,255,255,.08);border:1px solid rgba(243,231,207,.35);border-radius:999px;padding:3px}
.sve-dialogue-tab{appearance:none;border:0;background:transparent;color:#f3e7cf;border-radius:999px;padding:4px 11px;min-height:26px;font-size:.72rem;font-weight:800;white-space:nowrap}
.sve-dialogue-tab.is-active{background:#fdf6e3;color:#16283c;box-shadow:0 1px 4px rgba(0,0,0,.25)}
.sve-dialogue-tabs .sve-play-game-btn{box-shadow:none}
.sve-play-game-btn:active{transform:translateY(1px)}
.sve-live-badge{display:inline-flex;align-items:center;gap:5px;border:1px solid rgba(243,231,207,.35);border-radius:999px;padding:3px 9px;font-size:.68rem;font-weight:700;white-space:nowrap;color:#f3e7cf;background:rgba(255,255,255,.08)}
.sve-live-badge--live{color:#d8f8de;border-color:#78c98a;background:rgba(46,107,52,.45)}
.sve-close{border:1px solid rgba(243,231,207,.35);background:rgba(255,255,255,.08);border-radius:50%;width:34px;height:34px;font-size:.95rem;line-height:1;color:#fdf6e3;flex:none;display:grid;place-items:center}
.sve-close:hover{background:rgba(255,255,255,.2)}

/* Scrollable chat stream */
.sve-chat-scroll{flex:1 1 auto;min-height:120px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:12px 16px;display:flex;flex-direction:column;gap:10px;background:radial-gradient(ellipse at top,#fffdf7,#f6ecd9 85%)}
.sve-history{display:flex;flex-direction:column;gap:10px;width:100%}
.sve-bubble-wrap{display:flex;flex-direction:column;gap:5px;max-width:min(86%,680px)}
.sve-bubble-wrap--npc{align-self:flex-start}
.sve-bubble-wrap--player{align-self:flex-end;align-items:flex-end}
.sve-drawer .sve-bubble{position:static;padding:9px 13px;border-radius:14px;box-shadow:0 2px 8px rgba(22,40,60,.08);animation:none;line-height:1.4;font-size:.94rem;overflow-wrap:anywhere}
.sve-drawer .sve-bubble::after{content:none}
.sve-drawer .sve-bubble--npc{background:#fff;border:1px solid #e3d3ae;border-bottom-left-radius:4px}
.sve-drawer .sve-bubble--player{background:#f7e8c8;border:1.5px solid #c9973f;border-bottom-right-radius:4px}
.sve-bubble-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:3px}
.sve-bubble-head b{font-size:.64rem;letter-spacing:.1em;text-transform:uppercase;color:#8a621c}
.sve-reaction-tag{font-size:.68rem;font-weight:700;color:#2e6b34;background:#e7f4e9;border:1px solid #b5d9bc;border-radius:999px;padding:1px 7px}
.sve-msg-native{font-family:"Fraunces","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",serif;font-size:1.15rem;font-weight:700;color:#16283c;line-height:1.3}
.sve-msg-phonetic{font-size:.82rem;font-style:italic;color:#4c5a68;margin-top:2px}
.sve-msg-gloss{font-size:.86rem;color:#22303f;margin-top:2px}
.sve-msg-gloss::before{content:"→ ";color:#c0391f;font-weight:800}
.sve-audio-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;align-items:center}
.sve-mix-badge{font-size:.64rem;color:#4c5a68;background:#efe0c4;border-radius:999px;padding:1px 7px;font-weight:600}

/* 10-Second Micro-Lesson Card */
.sve-lesson-card{background:linear-gradient(160deg,#fffdf6,#f6ebd0);border:1.5px solid #c9973f;border-radius:12px;padding:0;overflow:hidden;box-shadow:0 3px 10px rgba(125,85,20,.1)}
.sve-lesson-card summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7d5514;background:rgba(201,151,63,.12);user-select:none}
.sve-lesson-card summary::-webkit-details-marker{display:none}
.sve-lesson-body{padding:9px 12px 11px;display:flex;flex-direction:column;gap:8px;border-top:1px dashed #d8c49a;font-size:.82rem;line-height:1.4}
.sve-morphemes{display:flex;flex-wrap:wrap;gap:6px}
.sve-morpheme{display:inline-flex;flex-direction:column;background:#fff;border:1px solid #d8c49a;border-radius:8px;padding:4px 9px;min-width:66px}
.sve-morpheme b{font-family:"Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",sans-serif;font-size:.9rem;color:#16283c}
.sve-morpheme i{font-size:.7rem;color:#5d6b78;font-style:italic}
.sve-morpheme span{font-size:.72rem;color:#2e4050;font-weight:600}
.sve-lesson-row{display:flex;gap:7px;align-items:flex-start}
.sve-lesson-label{font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#8a621c;white-space:nowrap;margin-top:2px}
.sve-lesson-hook{background:rgba(201,62,22,.07);border-left:3px solid #c0391f;border-radius:0 8px 8px 0;padding:5px 9px;color:#3d2417}
.sve-gloss-gist{font-size:.88rem;font-weight:600;color:#16283c}
.sve-gloss-cut{font-size:.76rem;font-style:italic;color:#5d6b78;border:1px dashed #c4b28a;border-radius:8px;padding:5px 9px;background:rgba(255,250,240,.7)}

/* Gentle Recast Strip ("Better way to say it") */
.sve-recast{background:linear-gradient(90deg,#edf6ee,#f5fbf6);border:1.5px solid #6ea878;border-radius:11px;padding:8px 12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.sve-recast-copy{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 240px}
.sve-recast-eyebrow{font-size:.64rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#2e6b34}
.sve-recast-nat{font-weight:700;font-size:.95rem;color:#16283c}
.sve-recast-sub{font-size:.76rem;color:#3b5240}
.sve-echo-btn{background:#2e6b34;border-color:#235428;color:#fff;font-size:.76rem;padding:5px 12px;min-height:30px}
.sve-echo-btn:hover:not([disabled]){background:#235428}

/* 5-Dimension Progress Pulse */
.sve-eval-pulse{background:#fff;border:1px solid #d8c49a;border-radius:10px;padding:7px 11px;display:flex;flex-direction:column;gap:5px}
.sve-eval-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.74rem;font-weight:700;color:#16283c}
.sve-eval-bar{height:6px;background:#efe0c4;border-radius:999px;overflow:hidden}
.sve-eval-bar>i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#c9973f,#2e6b34);transition:width .4s ease}
.sve-eval-hint{font-size:.75rem;color:#4c5a68}

.sve-thinking{align-self:flex-start;display:flex;align-items:center;gap:8px;background:#fff;border:1px dashed #c9973f;border-radius:14px;border-bottom-left-radius:4px;padding:8px 13px;color:#4c5a68;font-size:.86rem;font-style:italic}
.sve-thinking-dots{display:inline-flex;gap:4px}
.sve-thinking-dots i{width:7px;height:7px;border-radius:50%;background:#c9973f;animation:sve-chuk 1.05s ease-in-out infinite}
.sve-thinking-dots i:nth-child(2){animation-delay:.16s}
.sve-thinking-dots i:nth-child(3){animation-delay:.32s}
@keyframes sve-chuk{0%,100%{transform:translateY(0);opacity:.45}35%{transform:translateY(-4px);opacity:1}}

/* Pinned Footer: input + mic + waveform + dominoes */
.sve-drawer-foot{flex:0 0 auto;background:#f6ecd9;border-top:1.5px solid #d8c49a;padding:10px 16px 12px;display:flex;flex-direction:column;gap:7px}
.sve-type-row{display:flex;gap:8px;align-items:center;flex-wrap:nowrap}
.sve-type-input{flex:1 1 auto;min-width:0;font:inherit;font-size:.9rem;padding:9px 14px;border:1.5px solid #c9973f;border-radius:999px;background:#fff;color:#16283c}
.sve-type-input::placeholder{color:#8a7d68}
.sve-type-input[disabled]{opacity:.6;background:#efe0c4}

/* Hold-to-talk Mic button with animated live waveform bars */
.sve-mic-btn{display:inline-flex;align-items:center;gap:6px;background:#16283c;border:1.5px solid #c9973f;color:#fdf6e3;border-radius:999px;padding:7px 13px;min-height:38px;font-weight:700;font-size:.8rem;white-space:nowrap;user-select:none;touch-action:none}
.sve-mic-btn:hover:not([disabled]){background:#1f3a56}
.sve-mic-btn.is-recording{background:#c0391f;border-color:#ffaa88;color:#fff;box-shadow:0 0 0 4px rgba(192,57,31,.25)}
.sve-wave{display:inline-flex;align-items:center;gap:2px;height:14px}
.sve-wave i{display:block;width:2.5px;height:4px;border-radius:2px;background:currentColor;transition:height 60ms linear}
.sve-mic-status{font-size:.76rem;color:#4c5a68;min-height:1em}
.sve-mic-status.is-error{color:#a52f0e;font-weight:600}

.sve-domino-label{font-size:.66rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8a621c;display:flex;justify-content:space-between;align-items:center}
.sve-dominoes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-height:172px;overflow-y:auto;overflow-x:hidden;padding-right:2px}
.sve-dominoes[hidden]{display:none}
.sve-domino-card{display:flex;flex-direction:column;gap:4px;background:#fff;border:1.5px solid #33414f;border-radius:10px;padding:7px 11px;box-shadow:0 2px 0 rgba(51,65,79,.22);min-width:0;max-width:100%}
.sve-domino-card:focus-within,.sve-domino-card:hover{border-color:#c0391f}
.sve-domino{display:flex;flex-direction:column;gap:2px;text-align:left;background:#fff;border:1.5px solid #33414f;border-radius:10px;padding:7px 11px;box-shadow:0 2px 0 rgba(51,65,79,.22);transition:transform .12s ease,border-color .12s ease;min-width:0;max-width:100%}
.sve-domino.sve-domino--in-card{background:transparent;border:0;border-radius:0;padding:0;box-shadow:none;width:100%}
.sve-domino.sve-domino--in-card:hover:not([disabled]){transform:none}
.sve-domino:hover:not([disabled]){transform:translateY(-1px);border-color:#c0391f}
.sve-domino[disabled]{opacity:.55;cursor:default}
.sve-domino-top{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;width:100%;min-width:0}
.sve-domino-native{font-size:.9rem;font-weight:700;color:#16283c;line-height:1.25;white-space:normal;overflow-wrap:anywhere;min-width:0}
.sve-domino-side{color:#4c5a68;font-size:.73rem;line-height:1.3;white-space:normal;overflow-wrap:anywhere}
.sve-domino-side i{color:#16283c}
.sve-domino-tools{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding-top:3px;border-top:1px dashed #e3d3ae}
.sve-domino-gloss{font-size:.72rem;color:#33414f;line-height:1.25;min-width:0;flex:1 1 auto;overflow-wrap:anywhere}

/* Fading hint ladder controls */
.sve-gloss-veil{filter:blur(5.5px);opacity:.62;user-select:none;transition:filter .24s ease,opacity .24s ease}
.sve-gloss-veil.is-revealed{filter:none;opacity:1;user-select:text}
.sve-hint-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px}
.sve-hint-toggle{border:1px solid #c9973f;background:#fff8e6;color:#7d5514;border-radius:999px;padding:2px 9px;min-height:24px;font-size:.69rem;font-weight:700;white-space:nowrap;transition:background .12s ease}
.sve-hint-toggle:hover{background:#f7e8c4}
.sve-play-inline{min-height:24px;padding:2px 8px;font-size:.72rem}
.sve-cold-prompt{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:linear-gradient(155deg,#fff9ea,#f5ead0);border:1px dashed #c9973f;border-radius:10px;padding:7px 11px;font-size:.79rem;color:#3a2b1c;font-weight:600}
.sve-lifeline-btn{background:#fffdf6;border-color:#a87b24;color:#16283c}

/* 4-state mastery badges */
.sve-stage-chip{display:inline-flex;align-items:center;gap:2px;flex:none;border-radius:999px;padding:1px 7px;font-size:.62rem;font-weight:700;letter-spacing:.03em;line-height:1.35;white-space:nowrap}
.sve-stage--seen{background:#e8edf2;border:1px solid #9aa8b6;color:#33414f}
.sve-stage--tried{background:#fef1d0;border:1px solid #d4942a;color:#7a4a06}
.sve-stage--spoken{background:#e0f2f1;border:1px solid #2c8a82;color:#114f4a}
.sve-stage--owned{background:linear-gradient(180deg,#f6d365,#d9a441);border:1px solid #8a621c;color:#16283c;font-weight:800}

/* Playful misunderstanding / repair card (above input box, never harsh red) */
.sve-repair-card{background:linear-gradient(155deg,#fff6dd,#f8e4b5);border:1.5px solid #d4942a;border-left:4px solid #c9881b;border-radius:11px;padding:8px 12px;display:flex;flex-direction:column;gap:3px;box-shadow:0 2px 8px rgba(138,98,28,.12)}
.sve-repair-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sve-repair-eyebrow{font-size:.66rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8a5612}
.sve-repair-line{font-family:"Fraunces","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",serif;font-size:.96rem;font-weight:700;color:#16283c;line-height:1.3}
.sve-repair-sub{font-size:.76rem;color:#4f3e27}
.sve-repair-prompt{font-size:.79rem;color:#2b2118;font-weight:600;margin-top:1px}
.sve-repair-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px}
.sve-repair-try{background:#fffdf6;border-color:#c9973f;color:#16283c;font-weight:700}
.sve-repair-try:hover:not([disabled]){background:#fbf0cd}

@media (max-width:720px){
  .sve-drawer{bottom:0;width:100vw;max-width:100vw!important;border-radius:16px 16px 0 0;max-height:86dvh}
  .sve-dominoes{grid-template-columns:repeat(2,minmax(0,1fr));max-height:156px}
}
@media (max-width:520px){
  .sve-dominoes{grid-template-columns:1fr;max-height:160px}
}

/* ---- Native Twin Modal ---- */
.sve-twin-backdrop{position:fixed;inset:0;background:rgba(15,28,42,.62);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;z-index:98}
.sve-twin{background:#fffaf0;border:2px solid #c9973f;border-radius:16px;max-width:500px;width:100%;padding:20px 22px;box-shadow:0 24px 64px rgba(0,0,0,.4);max-height:90dvh;overflow:auto}
.sve-twin-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:10px;border-bottom:1px solid #e3d3ae;margin-bottom:12px}
.sve-twin h2{font-family:"Fraunces",Georgia,serif;margin:0;font-size:1.35rem;color:#16283c}
.sve-twin p{line-height:1.5;margin:8px 0;font-size:.9rem}
.sve-mock-label{display:inline-block;background:#f3ecd7;border:1px dashed #a87b24;border-radius:8px;padding:7px 11px;font-size:.84rem;line-height:1.4}
.sve-mock-label--live{background:#e7f4e9;border:1px solid #6ea878;color:#1d4e23}
.sve-watermark{display:inline-flex;gap:6px;align-items:center;background:#16283c;color:#fdf6e3;border-radius:999px;padding:4px 12px;font-size:.78rem;font-weight:700}
.sve-consent{display:flex;gap:11px;align-items:flex-start;margin:14px 0;padding:11px 13px;border:1.5px solid #d8c49a;border-radius:11px;background:#fff;cursor:pointer}
.sve-consent input{width:20px;height:20px;accent-color:#c0391f;flex:none;margin-top:2px;cursor:pointer}
.sve-consent small{display:block;color:#4c5a68;margin-top:2px;line-height:1.4;font-size:.78rem}
.sve-twin-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px}
.sve-btn-danger{border-color:#c0391f;color:#c0391f;background:#fff}
.sve-btn-danger:hover:not([disabled]){background:#fbe9e4}
.sve-twin-status{color:#2b2118;font-size:.84rem;line-height:1.45;min-height:1.4em;margin-top:10px;padding:8px 10px;border-radius:8px;background:#f6ecd9;border:1px solid #e3d3ae}
.sve-twin-status--err{background:#fdecea;border-color:#e09a90;color:#8c2414}
.sve-twin-status--ok{background:#e7f4e9;border-color:#8cc796;color:#1d4e23}
.sve-twin .sve-close{color:#16283c;background:#f6ecd9;border-color:#d8c49a}
.sve-twin .sve-close:hover{background:#efe0c4}

/* ---- Interactive Cultural Scenario & SOV Word-Order Puzzle ---- */
.sve-culture-box{margin:8px 0 4px;padding:9px 11px;border-radius:10px;background:linear-gradient(155deg,#fff8e8,#f5e7c6);border:1.5px solid #c9973f;font-size:.82rem;line-height:1.4}
.sve-culture-eyebrow{font-size:.66rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#8a5612;margin-bottom:3px}
.sve-culture-rule{color:#4e3a22;font-style:italic;margin-bottom:6px}
.sve-culture-prompt{font-weight:700;color:#2b2118;margin-bottom:6px}
.sve-culture-choices{display:flex;flex-direction:column;gap:5px}
.sve-culture-btn{text-align:left;padding:6px 9px;border-radius:8px;border:1px solid #d4bc88;background:#fffdf6;color:#2b2118;font-size:.8rem;transition:background .12s ease,border-color .12s ease}
.sve-culture-btn:hover{background:#fbf0d0;border-color:#c9973f}
.sve-culture-btn[data-tone="gold"]{background:#e7f4e9;border-color:#3e7a4e;color:#1d4e23}
.sve-culture-btn[data-tone="warm"]{background:#fdf4dc;border-color:#c9973f;color:#5c3d0e}
.sve-culture-btn[data-tone="oof"]{background:#fdecea;border-color:#d94f2b;color:#7a2414}
.sve-culture-fb{margin-top:6px;padding:6px 8px;border-radius:7px;background:rgba(255,253,245,.9);border-left:3px solid #c9973f;color:#2b2118;font-size:.79rem;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.sve-puzzle-box{margin-top:8px;padding-top:7px;border-top:1px dashed #d6be89}
.sve-puzzle-head{font-size:.69rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#7d5514;margin-bottom:5px}
.sve-puzzle-bank{display:flex;flex-wrap:wrap;gap:5px}
.sve-puzzle-chip{border:1.5px solid #c9973f;background:#fffdf6;color:#2b2118;border-radius:999px;padding:3px 9px;font-size:.78rem;cursor:pointer}
.sve-puzzle-chip.used{background:#e8a91c;border-color:#33241a;color:#33241a;font-weight:700}
.sve-puzzle-status{margin-top:5px;font-size:.76rem;color:#4c5a68;font-weight:600}
.sve-puzzle-status.ok{color:#1e6b34}

@media (prefers-reduced-motion:reduce){.sve-drawer,.sve-thinking-dots i{animation:none}}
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

/* ------------------------------------------------------------------ */
/* Live waveform helper (called from main.ts RMS meter)                */
/* ------------------------------------------------------------------ */

export function updateMicWaveform(rms: number): void {
  const bars = document.querySelectorAll<HTMLElement>('[data-sve-wave] i');
  if (!bars.length) return;
  const clamped = Math.max(0, Math.min(1, rms));
  const weights = [0.55, 1.0, 0.8, 0.6];
  bars.forEach((bar, i) => {
    const h = 3 + Math.round(clamped * 12 * (weights[i % weights.length] ?? 0.7));
    bar.style.height = `${h}px`;
  });
}

/* ------------------------------------------------------------------ */
/* Compact Fogged-Window Phrase Lens                                   */
/* ------------------------------------------------------------------ */

export function renderLens(
  el: HTMLElement,
  phrase: Phrase | null,
  opts: {
    onClip: (p: Phrase) => void;
    onTalk?: () => void;
    clipped: boolean;
    npcLabel?: string;
    challengeLabel?: string;
  },
): void {
  injectStyles();

  if (!phrase) {
    el.innerHTML = `
      <div class="sve-lens sve-lens--compact sve-lens--idle" aria-live="polite">
        <div class="sve-lens-main">
          <div class="sve-lens-speaker">Overheard on the train</div>
          <p class="sve-lens-idle">Walk near any passenger to eavesdrop, wipe the fog, and clip their phrase.</p>
        </div>
      </div>`;
    return;
  }

  const wiped = wipedIds.has(phrase.id);
  const speakerText = opts.npcLabel ? `${opts.npcLabel} · ${phrase.speaker}` : phrase.speaker;

  el.innerHTML = `
    <div class="sve-lens sve-lens--compact" aria-live="polite">
      <div class="sve-lens-main">
        <div class="sve-lens-speaker">${esc(speakerText)}${opts.challengeLabel ? ` · ${esc(opts.challengeLabel)}` : ''}</div>
        <div class="sve-lens-native" lang="auto">${esc(phrase.native)}</div>
        <div class="sve-lens-phonetic">${esc(phrase.phonetic)}</div>
      </div>
      <div class="sve-fog" data-wiped="${wiped}" data-sve-fog role="button" tabindex="0"
           aria-label="${wiped ? 'Meaning revealed' : 'Meaning hidden under fog. Click or drag to wipe.'}">
        <div class="sve-fog-gloss" aria-hidden="${!wiped}">${esc(phrase.gloss)}</div>
        <div class="sve-fog-veil"></div>
        <div class="sve-fog-hint">click or wipe fog</div>
      </div>
      <div class="sve-lens-actions">
        <button type="button" class="sve-btn ${opts.clipped ? 'sve-btn-clipped' : 'sve-btn-primary'}"
                data-sve-clip ${opts.clipped ? 'disabled aria-pressed="true"' : ''}>
          ${opts.clipped ? '✓ Clipped' : '✂ Clip'}
        </button>
        ${
          opts.onTalk
            ? `<button type="button" class="sve-btn sve-btn-talk-cta" data-sve-talk>[E] Talk &amp; Learn</button>`
            : ''
        }
      </div>
    </div>`;

  const fog = el.querySelector<HTMLElement>('[data-sve-fog]');
  const wipe = (): void => {
    if (wipedIds.has(phrase.id)) return;
    wipedIds.add(phrase.id);
    renderLens(el, phrase, opts);
  };

  if (fog && !wiped) {
    let dragging = false;
    let travelled = 0;
    let lastX = 0;
    let lastY = 0;
    fog.addEventListener('pointerdown', (e) => {
      dragging = true;
      travelled = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    fog.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      travelled += Math.hypot(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
      const t = Math.min(1, travelled / 160);
      const gloss = fog.querySelector<HTMLElement>('.sve-fog-gloss');
      const veil = fog.querySelector<HTMLElement>('.sve-fog-veil');
      if (gloss) {
        gloss.style.filter = `blur(${7 * (1 - t)}px)`;
        gloss.style.opacity = String(0.55 + 0.45 * t);
      }
      if (veil) veil.style.opacity = String(1 - t);
      if (t >= 1) wipe();
    });
    fog.addEventListener('pointerup', () => {
      if (dragging && travelled < 24) wipe();
      dragging = false;
    });
    fog.addEventListener('pointercancel', () => {
      dragging = false;
    });
    fog.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        wipe();
      }
    });
  }

  el.querySelector('[data-sve-clip]')?.addEventListener('click', () => {
    if (!wipedIds.has(phrase.id)) wipedIds.add(phrase.id);
    opts.onClip(phrase);
  });
  el.querySelector('[data-sve-talk]')?.addEventListener('click', () => opts.onTalk?.());
}

/* ------------------------------------------------------------------ */
/* Rich Teaching Dialogue Drawer                                       */
/* ------------------------------------------------------------------ */

export interface DialogueRenderOptions {
  npcName: string;
  cultureLabel?: string;
  challengeLabel?: string;
  spriteUrl?: string;
  phrase: Phrase;
  choices: Phrase[];
  history?: DialogueHistoryEntry[];
  thinking?: boolean;
  liveMode?: boolean;
  recording?: boolean;
  micMessage?: string;
  micIsError?: boolean;
  onChoose: (p: Phrase) => void;
  onFreeText?: (text: string) => void;
  onEchoRecast?: (nativeText: string) => void;
  onPlayAudio?: (url: string, rate: number) => void;
  onMicDown?: () => void;
  onMicUp?: () => void;
  onSwitchToGame?: () => void;
  onOpenVoiceLab?: () => void;
  pronunciation?: { heard: string; target: string; ratio: number; slowText?: string; product?: 'dictate' | 'saaras' };
  onPlaySlowTarget?: (text: string) => void;
  hintLevel?: 1 | 2 | 3 | 4;
  wordStages?: Record<string, WordMasteryStage>;
  repairNotice?: RepairNotice;
  onClose: () => void;
}

/**
 * Micro-lesson card with the three-layer gloss (gist / chunk meaning /
 * use-note). Chunk chips render ONLY when structurally aligned with the
 * native sentence they explain (phraseLadder.verifyGlossAlignment —
 * alignment, not semantic verification, critic S5); unaligned word-by-word
 * gloss — shifted zip, canonical-lesson mismatch, partial coverage — is
 * cut, never guessed. Authored judge-path chunks fill in when the supplied
 * breakdown is cut/absent. At scaffold 0 the card is truly cold: no gist,
 * chunks, use-note, grammar, challenge, hook, or cut note (S3).
 */
export function renderLessonHtml(
  lesson: TeachingLesson,
  audioUrl: string | undefined,
  slowAudioUrl: string | undefined,
  idx: number,
  isLatest: boolean,
  line?: { native?: string; gloss?: string; phonetic?: string },
  scaffold: 0 | 1 | 2 | 3 = 3,
  opts?: { showCutNote?: boolean },
): string {
  const gloss = buildThreeLayerGloss({
    native: line?.native ?? '',
    gist: line?.gloss,
    phonetic: line?.phonetic,
    chunks: lesson.breakdown ?? [],
    useNote: lesson.registerNote,
    scaffold,
  });
  const cold = scaffold === 0;
  const chips = (gloss.chunks ?? [])
    .map(
      (b) => `
      <span class="sve-morpheme">
        <b lang="auto">${esc(b.token)}</b>
        <i>${esc(b.phonetic)}</i>
        <span>${esc(b.meaning)}</span>
      </span>`,
    )
    .join('');

  return `
    <details class="sve-lesson-card"${isLatest ? ' open' : ''}>
      <summary>
        <span>📖 10-Second Micro-Lesson · Tap to toggle</span>
        <span>${isLatest ? '▴' : '▾'}</span>
      </summary>
      <div class="sve-lesson-body">
        ${gloss.gist ? `<div class="sve-lesson-row"><span class="sve-lesson-label">Gist</span><span class="sve-gloss-gist">${esc(gloss.gist)}</span></div>` : ''}
        ${chips ? `<div class="sve-morphemes">${chips}</div>` : ''}
        ${!gloss.chunkAligned && scaffold === 3 && opts?.showCutNote !== false && (lesson.breakdown?.length ?? 0) > 0 ? `<div class="sve-gloss-cut">Word-by-word for this line isn't checked yet, so we won't guess it — gist and use-note only.</div>` : ''}
        ${
          !cold && lesson.grammarTip
            ? `<div class="sve-lesson-row"><span class="sve-lesson-label">Grammar</span><span>${esc(lesson.grammarTip)}</span></div>`
            : ''
        }
        ${
          gloss.useNote
            ? `<div class="sve-lesson-row"><span class="sve-lesson-label">Use it</span><span>${esc(gloss.useNote)}</span></div>`
            : ''
        }
        ${
          !cold && lesson.culturalHook
            ? `<div class="sve-lesson-hook">🎬 ${esc(lesson.culturalHook)}</div>`
            : ''
        }
        ${
          !cold && lesson.challengePrompt
            ? `<div class="sve-lesson-row"><span class="sve-lesson-label">Try it</span><span>${esc(lesson.challengePrompt)}${lesson.challengeAnswerHint ? ` <em>(${esc(lesson.challengeAnswerHint)})</em>` : ''}</span></div>`
            : ''
        }
        ${
          audioUrl || slowAudioUrl
            ? `<div class="sve-audio-row">
                ${audioUrl ? `<button type="button" class="sve-btn sve-btn-sm" data-sve-audio="${idx}" data-rate="1">▶ Natural 1.0×</button>` : ''}
                <button type="button" class="sve-btn sve-btn-sm" data-sve-audio="${idx}" data-rate="0.78" data-slow="${slowAudioUrl ? '1' : '0'}">🐢 Slow 0.78×</button>
               </div>`
            : ''
        }
        ${
          gloss.chunks && gloss.chunks.length >= 2
            ? (() => {
                const ordered = gloss.chunks;
                const pkey = `${idx}:${ordered.map((x) => x.token).join('|')}`;
                const shuffled = ordered
                  .map((item, oi) => ({ item, oi, key: (oi * 7 + idx * 3 + 5) % 13 }))
                  .sort((a, b) => a.key - b.key);
                const solved = solvedPuzzles.has(pkey);
                return `<div class="sve-puzzle-box" data-sve-puzzle="${esc(pkey)}" data-expected="${ordered.length}">
                  <div class="sve-puzzle-head">🧩 Build the sentence order (Indian SOV — verb usually lands last!)</div>
                  <div class="sve-puzzle-bank">
                    ${shuffled.map(({ item, oi }) => `<button type="button" class="sve-puzzle-chip${solved ? ' used' : ''}" data-sve-ptok="${oi}" ${solved ? 'disabled' : ''}>${esc(item.token)} <small>(${esc(item.meaning)})</small></button>`).join('')}
                  </div>
                  <div class="sve-puzzle-status${solved ? ' ok' : ''}" data-sve-pstatus>${solved ? '✓ Exact order nailed! Notice where the verb/polite ending sits.' : 'Tap tiles in order from first word to last.'}</div>
                </div>`;
              })()
            : ''
        }
      </div>
    </details>`;
}

function renderEvalPulse(ev: TeachingEvaluation): string {
  const raw = Number.isFinite(ev.score) ? ev.score : 0;
  const pct = raw <= 1 ? Math.round(Math.max(0, Math.min(1, raw)) * 100) : Math.round(Math.max(0, Math.min(100, raw)));
  return `
    <div class="sve-eval-pulse" aria-label="Turn progress">
      <div class="sve-eval-top">
        <span>${ev.speechAct ? `Speech Act: ${esc(ev.speechAct)}` : 'Conversation Pulse'} · ${esc(ev.verdict)}</span>
        <span>${pct}%</span>
      </div>
      <div class="sve-eval-bar"><i style="width:${pct}%"></i></div>
      ${ev.nextHint ? `<div class="sve-eval-hint">💡 ${esc(ev.nextHint)}</div>` : ''}
    </div>`;
}

export function renderDialogue(el: HTMLElement, opts: DialogueRenderOptions): void {
  injectStyles();
  const {
    npcName,
    cultureLabel,
    challengeLabel,
    spriteUrl,
    phrase,
    choices,
    history = [],
    thinking,
    liveMode,
    recording,
    micMessage,
    micIsError,
    onChoose,
    onFreeText,
    onEchoRecast,
    onPlayAudio,
    onMicDown,
    onMicUp,
    onSwitchToGame,
    onOpenVoiceLab,
    pronunciation,
    onPlaySlowTarget,
    hintLevel: rawHintLevel,
    wordStages,
    repairNotice,
    onClose,
  } = opts;

  const hintLevel: 1 | 2 | 3 | 4 =
    rawHintLevel === 2 || rawHintLevel === 3 || rawHintLevel === 4 ? rawHintLevel : 1;
  const tierMeta = HINT_TIERS[hintLevel];

  const canPlayPhrase = (text: string): boolean =>
    !!onPlaySlowTarget || (!!onPlayAudio && history.some((h) => h.role === 'npc' && h.native === text && !!h.audioUrl));
  const playPhraseText = (text: string): void => {
    if (onPlaySlowTarget) {
      onPlaySlowTarget(text);
      return;
    }
    const match = history.find((h) => h.role === 'npc' && h.native === text && h.audioUrl);
    if (match?.audioUrl && onPlayAudio) onPlayAudio(match.audioUrl, 1);
  };

  const openerStage = phrase.word?.native ? wordStages?.[phrase.word.native] : undefined;
  const openerL2Key = `l2:opener:${phrase.id}`;
  const openerL3Key = `l3:opener:${phrase.id}`;
  const openerL2Open = revealedHints.has(openerL2Key);
  const openerL3Open = revealedHints.has(openerL3Key);
  const lifelineKey = `lifeline:${npcName}:${phrase.id}`;
  const lifelineOpen = lifelinePeeked.has(lifelineKey);

  // Preserve draft text & focus across re-renders
  const prevInput = el.querySelector<HTMLInputElement>('[data-sve-type-input]');
  const draft = prevInput?.value ?? '';
  const draftFocused = !!prevInput && document.activeElement === prevInput;
  const draftCaret = draftFocused ? prevInput.selectionStart : null;

  // Neutralise off-canvas #drawer transform from legacy theme.css
  el.classList.add('sve-open');
  el.dataset.open = 'true';
  Object.assign(el.style, {
    transform: 'none',
    visibility: 'visible',
    background: 'transparent',
    border: '0',
    boxShadow: 'none',
    padding: '0',
    overflow: 'visible',
    width: '0',
    height: '0',
    pointerEvents: 'none',
  });

  const initials = npcName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const lastNpcIdx = (() => {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === 'npc') return i;
    }
    return -1;
  })();

  // First card whose supplied breakdown is cut (and no authored chunks save
  // it) carries the cut note; later cards stay silent (critic S6).
  const firstCutNoteIdx = history.findIndex((h) => {
    if (h.role !== 'npc' || !h.lesson || (h.lesson.breakdown?.length ?? 0) === 0) return false;
    const check = (chunks: typeof h.lesson.breakdown) =>
      verifyGlossAlignment({ native: h.native ?? '', gist: h.gloss, phonetic: h.phonetic, chunks }).aligned;
    return !check(h.lesson.breakdown) && !(authoredChunksFor(h.native) && check(authoredChunksFor(h.native)!));
  });

  const openerInHistory = history.some(
    (h) => h.role === 'npc' && ((h.native && h.native === phrase.native) || h.text.includes(phrase.native)),
  );

  el.innerHTML = `
    <div class="sve-drawer-backdrop" data-sve-drawer-backdrop></div>
    <section class="sve-drawer" role="dialog" aria-modal="true" tabindex="-1"
             aria-label="Talking with ${esc(npcName)}">
      <div class="sve-drawer-head">
        <div class="sve-npc-id">
          <div class="sve-npc-avatar">
            ${
              spriteUrl
                ? `<img src="${esc(spriteUrl)}" alt="${esc(npcName)}" onerror="this.remove()" />`
                : esc(initials)
            }
          </div>
          <div class="sve-npc-meta">
            <h2 class="sve-drawer-name">${esc(npcName)}</h2>
            <div class="sve-npc-badges">
              ${cultureLabel ? `<span class="sve-pill sve-pill--culture">${esc(cultureLabel)}</span>` : ''}
              ${challengeLabel ? `<span class="sve-pill sve-pill--challenge">🎯 ${esc(challengeLabel)}</span>` : ''}
              <span class="sve-pill sve-pill--hint sve-pill--hint-l${hintLevel}" data-sve-hint-badge title="${esc(tierMeta.title)}">${esc(tierMeta.label)}</span>
            </div>
          </div>
        </div>
        <div class="sve-head-side">
          ${onOpenVoiceLab ? `<button type="button" class="sve-btn sve-btn-sm sve-vlab-head-btn" data-sve-voice-lab title="Swap Bulbul v4 Flash voice styles live">🎛 Voice</button>` : ''}
          <span class="sve-dialogue-tabs" role="tablist" aria-label="Conversation or game">
            <button type="button" class="sve-dialogue-tab is-active" role="tab" aria-selected="true" data-sve-tab-chat>💬 Chat</button>
            ${onSwitchToGame ? `<button type="button" class="sve-dialogue-tab sve-play-game-btn" role="tab" aria-selected="false" data-sve-switch-game>🎮 Play Game</button>` : ''}
          </span>
          ${(() => { const b = dialogueLiveBadge(liveMode, history); return `<span class="sve-live-badge${b.live ? ' sve-live-badge--live' : ''}" title="${esc(b.title)}">${esc(b.label)}</span>`; })()}
          <button type="button" class="sve-close" data-sve-close aria-label="Close conversation">✕</button>
        </div>
      </div>

      <div class="sve-chat-scroll" data-sve-chat-scroll>
        ${
          !openerInHistory
            ? `
          <div class="sve-bubble-wrap sve-bubble-wrap--npc">
            <div class="sve-bubble sve-bubble--npc">
              <div class="sve-bubble-head">
                <b>${esc(npcName)}</b>
                ${renderStageBadge(openerStage)}
              </div>
              <div class="sve-msg-native" lang="auto">${esc(phrase.native)}</div>
              ${
                hintLevel === 1
                  ? `<div class="sve-msg-phonetic">${esc(phrase.phonetic)}</div>
                     <div class="sve-msg-gloss">${esc(phrase.gloss)}</div>`
                  : hintLevel === 2
                    ? `<div class="sve-msg-phonetic">${esc(phrase.phonetic)}</div>
                       <div class="sve-msg-gloss sve-gloss-veil${openerL2Open ? ' is-revealed' : ''}"${openerL2Open ? '' : ' aria-hidden="true"'}>${esc(phrase.gloss)}</div>
                       <div class="sve-hint-row">
                         <button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(openerL2Key)}">${openerL2Open ? 'Hide meaning' : 'Reveal meaning'}</button>
                       </div>`
                    : `${
                        openerL3Open
                          ? `<div class="sve-msg-phonetic">${esc(phrase.phonetic)}</div>
                             <div class="sve-msg-gloss">${esc(phrase.gloss)}</div>`
                          : ''
                      }
                       <div class="sve-hint-row">
                         <button type="button" class="sve-btn sve-btn-sm sve-play-inline" data-sve-opener-play ${canPlayPhrase(phrase.native) ? '' : 'disabled title="Audio preview unavailable"'} aria-label="Listen to ${esc(phrase.native)}">🔊 Listen</button>
                         <button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(openerL3Key)}">${openerL3Open ? 'Hide hint' : 'Need hint?'}</button>
                       </div>`
              }
            </div>
          </div>`
            : ''
        }
        <div class="sve-history" role="log" aria-label="Conversation">
          ${history
            .map((h, idx) => {
              if (h.role === 'player') {
                return `
                <div class="sve-bubble-wrap sve-bubble-wrap--player">
                  <div class="sve-bubble sve-bubble--player">
                    <div class="sve-bubble-head"><b>${h.viaVoice ? '🎙 You spoke' : 'You'}</b></div>
                    <div lang="auto">${esc(h.text)}</div>
                  </div>
                </div>`;
              }
              const isLatest = idx === lastNpcIdx;
              const reactionText = h.reaction ? REACTION_LABELS[h.reaction] ?? '' : '';
              return `
              <div class="sve-bubble-wrap sve-bubble-wrap--npc">
                <div class="sve-bubble sve-bubble--npc">
                  <div class="sve-bubble-head">
                    <b>${esc(npcName)}</b>
                    ${reactionText ? `<span class="sve-reaction-tag">${esc(reactionText)}</span>` : ''}
                  </div>
                  ${
                    h.native
                      ? `<div class="sve-msg-native" lang="auto">${esc(h.native)}</div>
                         ${h.phonetic ? `<div class="sve-msg-phonetic">${esc(h.phonetic)}</div>` : ''}
                         ${h.gloss ? `<div class="sve-msg-gloss">${esc(h.gloss)}</div>` : ''}`
                      : `<div lang="auto">${esc(h.text)}</div>`
                  }
                  ${
                    (h.audioUrl || h.slowAudioUrl || (h.detectedMix && h.detectedMix.length) || h.speakerUsed || h.source || (h.reviewWords && h.reviewWords.length) || h.transcribeProduct)
                      ? `<div class="sve-audio-row">
                          ${h.audioUrl ? `<button type="button" class="sve-btn sve-btn-sm" data-sve-audio="${idx}" data-rate="1">▶ Listen</button>` : ''}
                          ${h.audioUrl || h.slowAudioUrl ? `<button type="button" class="sve-btn sve-btn-sm" data-sve-audio="${idx}" data-rate="0.72" data-slow="${h.slowAudioUrl ? '1' : '0'}">🐢 Slow 0.7×</button>` : ''}
                          ${h.speakerUsed ? `<span class="sve-mix-badge sve-sarvam-chip">🔊 ${esc(h.speakerUsed)}</span>` : ''}
                          ${h.source ? `<span class="sve-mix-badge" title="Reply source">${h.source === 'live' || h.source === 'cache' ? '● live' : 'mock'}</span>` : ''}
                          ${h.reviewWords?.length ? `<span class="sve-mix-badge sve-embed-chip" title="Recalled via Sarvam EmbeddingGemma-2">🧠 EmbedGemma: ${esc(h.reviewWords.slice(0, 2).join(', '))}</span>` : ''}
                          ${h.detectedMix?.length ? `<span class="sve-mix-badge">Mix: ${esc(h.detectedMix.join(' + '))}</span>` : ''}
                        </div>`
                      : ''
                  }
                </div>
                ${h.recast ? `
                  <div class="sve-recast">
                    <div class="sve-recast-copy">
                      <span class="sve-recast-eyebrow">🌱 Better way to say it</span>
                      <span class="sve-recast-nat" lang="auto">${esc(h.recast.betterNative)}</span>
                      <span class="sve-recast-sub"><i>${esc(h.recast.betterPhonetic)}</i> · ${esc(h.recast.betterGloss)} — ${esc(h.recast.gently)}</span>
                    </div>
                    <button type="button" class="sve-btn sve-echo-btn" data-sve-echo="${esc(h.recast.tryEcho || h.recast.betterNative)}" ${thinking ? 'disabled' : ''}>Echo It!</button>
                  </div>` : ''}
                ${h.evaluation ? renderEvalPulse(h.evaluation) : ''}
                ${h.lesson ? renderLessonHtml(
                  h.lesson, h.audioUrl, h.slowAudioUrl, idx, isLatest,
                  { native: h.native, gloss: h.gloss, phonetic: h.phonetic },
                  // Per-record scaffold stamped at creation; unstamped legacy
                  // entries never fade retroactively (old cards stay full)
                  // and hint-derived scaffold caps at 1 — legacy 'owned' /
                  // halt-scene L4 is not cold recall proof (critic S3).
                  h.scaffold ?? (isLatest ? (Math.max(1, 4 - hintLevel) as 1 | 2 | 3) : 3),
                  { showCutNote: idx === firstCutNoteIdx },
                ) : ''}
              </div>`;
            })
            .join('')}
        </div>
        ${
          thinking
            ? `
          <div class="sve-thinking" role="status" aria-live="polite">
            <span class="sve-thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span>${esc(npcName)} is listening over the chuk-chuk…</span>
          </div>`
            : ''
        }
        ${(() => {
          const sc = scenarioForGuest(npcName);
          if (!sc) return '';
          const picked = chosenScenario.get(sc.guestId);
          const sel = picked !== undefined ? sc.choices[picked] : null;
          return `<div class="sve-culture-box" data-sve-culture="${esc(sc.guestId)}">
            <div class="sve-culture-eyebrow">🪔 Unspoken Cultural Rule</div>
            <div class="sve-culture-rule">${esc(sc.unspokenRule)}</div>
            <div class="sve-culture-prompt">${esc(sc.prompt)}</div>
            <div class="sve-culture-choices">
              ${sc.choices.map((ch, ci) => `<button type="button" class="sve-culture-btn" data-sve-cchoice="${ci}" data-cid="${esc(sc.guestId)}"${picked === ci ? ` data-tone="${ch.tone}"` : ''}>${picked === ci ? (ch.tone === 'gold' ? '★ ' : ch.tone === 'warm' ? '☺ ' : '💡 ') : ''}${esc(ch.label)}</button>`).join('')}
            </div>
            ${sel ? `<div class="sve-culture-fb"><span>${esc(sel.feedback)}</span>${sel.nativeSuggestion ? `<button type="button" class="sve-btn sve-echo-btn" data-sve-echo="${esc(sel.nativeSuggestion)}" ${thinking ? 'disabled' : ''}>Try saying it</button>` : ''}</div>` : ''}
          </div>`;
        })()}
      </div>

      <div class="sve-drawer-foot">
        ${(() => {
          if (!repairNotice) return '';
          const rKey = `repair:${npcName}:${repairNotice.npcLine}:${repairNotice.targetNative ?? ''}`;
          const showTargetDirectly = hintLevel <= 2;
          const targetRevealed = showTargetDirectly || revealedHints.has(rKey);
          return `<div class="sve-repair-card" role="status" aria-live="polite" data-sve-repair>
            <div class="sve-repair-head">
              <span class="sve-repair-eyebrow">😄 Oops, playful mix-up!</span>
            </div>
            <div class="sve-repair-line" lang="auto">${esc(repairNotice.npcLine)}</div>
            ${
              repairNotice.npcPhonetic
                ? `<div class="sve-repair-sub"><i>${esc(repairNotice.npcPhonetic)}</i>${repairNotice.npcGloss ? ` · ${esc(repairNotice.npcGloss)}` : ''}</div>`
                : repairNotice.npcGloss
                  ? `<div class="sve-repair-sub">${esc(repairNotice.npcGloss)}</div>`
                  : ''
            }
            ${repairNotice.retryPrompt ? `<div class="sve-repair-prompt">${esc(repairNotice.retryPrompt)}</div>` : ''}
            ${
              repairNotice.targetNative
                ? targetRevealed
                  ? `<div class="sve-repair-actions">
                       <button type="button" class="sve-btn sve-btn-sm sve-repair-try" data-sve-echo="${esc(repairNotice.targetNative)}" ${thinking ? 'disabled' : ''}>Try saying: <span lang="auto">${esc(repairNotice.targetNative)}</span></button>
                       ${!showTargetDirectly ? `<button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(rKey)}">Hide hint</button>` : ''}
                     </div>`
                  : `<div class="sve-repair-actions">
                       <button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(rKey)}">Need a hint</button>
                     </div>`
                : ''
            }
          </div>`;
        })()}
        <form class="sve-type-row" data-sve-type-form>
          <input class="sve-type-input" data-sve-type-input type="text" autocomplete="off"
                 enterkeyhint="send" ${thinking ? 'aria-busy="true"' : ''}
                 placeholder="Type in English, Hindi, native script, or code-mix…"
                 aria-label="Type your reply" />
          ${
            onMicDown
              ? `<button type="button" class="sve-mic-btn${recording ? ' is-recording' : ''}"
                         data-sve-mic aria-pressed="${!!recording}"
                         title="Hold to speak (or hold Space outside text box)">
                   <span>${recording ? '● Recording' : '🎙 Hold'}</span>
                   <span class="sve-wave" data-sve-wave aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                 </button>`
              : ''
          }
          <button type="submit" class="sve-btn sve-btn-primary" ${thinking ? 'disabled' : ''}>Send</button>
        </form>
        ${micMessage ? `<div class="sve-mic-status${micIsError ? ' is-error' : ''}" role="status">${esc(micMessage)}</div>` : ''}
        ${pronunciation ? (() => {
          const pct = Math.round(Math.max(0, Math.min(1, pronunciation.ratio)) * 100);
          const tTokens = pronunciation.target.split(/\s+/).filter(Boolean);
          const hLow = pronunciation.heard.toLowerCase();
          const chips = tTokens.map((w) => {
            const norm = w.toLowerCase().replace(/[.,!?।]/g, '');
            const hit = norm.length > 0 && hLow.includes(norm);
            return `<span class="sve-pron-tok${hit ? ' is-hit' : ' is-miss'}">${esc(w)}</span>`;
          }).join('');
          return `<div class="sve-pron-card">
            <div class="sve-pron-head">
              <strong>${pronunciation.product === 'dictate' ? '🎙 Dictate' : '🎙 Saaras'} Match · ${pct}%</strong>
              <div class="sve-pron-btns">
                ${onPlaySlowTarget ? `<button type="button" class="sve-btn sve-btn-sm" data-sve-pron-slow>🐢 0.7× Slow</button>` : ''}
                ${onMicDown ? `<button type="button" class="sve-btn sve-btn-sm" data-sve-pron-retry>🎤 Try Again</button>` : ''}
              </div>
            </div>
            <div class="sve-pron-bar"><i style="width:${pct}%"></i></div>
            <div class="sve-pron-tokens">${chips}</div>
          </div>`;
        })() : ''}

        <div class="sve-domino-label" data-sve-domino-label>
          <span>${
            hintLevel === 4
              ? 'Phrase Dominoes — tucked away for cold recall, peek with the lifeline'
              : hintLevel === 3
                ? 'Phrase Dominoes — listen first, peek hint if needed'
                : hintLevel === 2
                  ? 'Phrase Dominoes — meaning blurred until you tap'
                  : 'Phrase Dominoes — tap any to say it'
          }</span>
          <span>Esc to close</span>
        </div>
        ${
          hintLevel === 4
            ? `<div class="sve-cold-prompt" data-sve-cold-prompt>
                 <span>Try saying it yourself — mic or type, zero pressure!</span>
                 <button type="button" class="sve-btn sve-btn-sm sve-lifeline-btn" data-sve-lifeline="${esc(lifelineKey)}" aria-expanded="${lifelineOpen}">
                   ${lifelineOpen ? 'Hide phrases' : 'Lifeline (peek phrases)'}
                 </button>
               </div>`
            : ''
        }
        <div class="sve-dominoes"${hintLevel === 4 && !lifelineOpen ? ' hidden' : ''}>
          ${choices
            .map((c, i) => {
              const stageBadge = renderStageBadge(c.word?.native ? wordStages?.[c.word.native] : undefined);
              if (hintLevel === 2) {
                const dKey = `l2:domino:${c.id || i}`;
                const revealed = revealedHints.has(dKey);
                return `
            <div class="sve-domino-card">
              <button type="button" class="sve-domino sve-domino--in-card" data-sve-domino="${i}" ${thinking ? 'disabled' : ''}>
                <span class="sve-domino-top">
                  <span class="sve-domino-native" lang="auto">${esc(c.native)}</span>
                  ${stageBadge}
                </span>
                <span class="sve-domino-side"><i>${esc(c.phonetic)}</i></span>
              </button>
              <div class="sve-domino-tools">
                <span class="sve-domino-gloss sve-gloss-veil${revealed ? ' is-revealed' : ''}"${revealed ? '' : ' aria-hidden="true"'}>${esc(c.gloss)}</span>
                <button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(dKey)}">${revealed ? 'Hide' : 'Reveal meaning'}</button>
              </div>
            </div>`;
              }
              if (hintLevel === 3) {
                const dKey = `l3:domino:${c.id || i}`;
                const revealed = revealedHints.has(dKey);
                return `
            <div class="sve-domino-card">
              <button type="button" class="sve-domino sve-domino--in-card" data-sve-domino="${i}" ${thinking ? 'disabled' : ''}>
                <span class="sve-domino-top">
                  <span class="sve-domino-native" lang="auto">${esc(c.native)}</span>
                  ${stageBadge}
                </span>
                ${revealed ? `<span class="sve-domino-side"><i>${esc(c.phonetic)}</i> · ${esc(c.gloss)}</span>` : ''}
              </button>
              <div class="sve-domino-tools">
                <button type="button" class="sve-btn sve-btn-sm sve-play-inline" data-sve-domino-play="${i}" ${canPlayPhrase(c.native) ? '' : 'disabled title="Audio preview unavailable"'} aria-label="Listen to ${esc(c.native)}">🔊</button>
                <button type="button" class="sve-hint-toggle" data-sve-hint-toggle="${esc(dKey)}">${revealed ? 'Hide hint' : 'Need hint?'}</button>
              </div>
            </div>`;
              }
              return `
            <button type="button" class="sve-domino" data-sve-domino="${i}" ${thinking ? 'disabled' : ''}>
              <span class="sve-domino-top">
                <span class="sve-domino-native" lang="auto">${esc(c.native)}</span>
                ${stageBadge}
              </span>
              <span class="sve-domino-side"><i>${esc(c.phonetic)}</i> · ${esc(c.gloss)}</span>
            </button>`;
            })
            .join('')}
        </div>
      </div>
    </section>`;

  el.querySelector('[data-sve-switch-game]')?.addEventListener('click', () => onSwitchToGame?.());
  el.querySelector('[data-sve-close]')?.addEventListener('click', onClose);
  el.querySelector('[data-sve-drawer-backdrop]')?.addEventListener('click', onClose);

  // Scroll to newest turn
  const chatScroll = el.querySelector<HTMLElement>('[data-sve-chat-scroll]');
  if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight;

  // Restore draft focus cleanly
  const input = el.querySelector<HTMLInputElement>('[data-sve-type-input]');
  if (input && draft) input.value = draft;
  if (draftFocused && input) {
    input.focus({ preventScroll: true });
    if (draftCaret !== null) input.setSelectionRange(draftCaret, draftCaret);
  } else {
    el.querySelector<HTMLElement>('.sve-drawer')?.focus({ preventScroll: true });
  }

  // Audio playback buttons (Natural 1.0x & Slow 0.78x)
  el.querySelectorAll<HTMLButtonElement>('[data-sve-audio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.sveAudio);
      const rate = Number(btn.dataset.rate ?? '1');
      const useSlow = btn.dataset.slow === '1';
      const entry = history[idx];
      if (!entry) return;
      const url = useSlow && entry.slowAudioUrl ? entry.slowAudioUrl : entry.audioUrl;
      if (url && onPlayAudio) onPlayAudio(url, useSlow ? 1 : rate);
    });
  });

  // 1-click "Echo It!" recast practice / cultural try-saying button
  el.querySelector('[data-sve-voice-lab]')?.addEventListener('click', () => onOpenVoiceLab?.());
  el.querySelector('[data-sve-pron-slow]')?.addEventListener('click', () => {
    if (pronunciation) onPlaySlowTarget?.(pronunciation.slowText || pronunciation.target);
  });
  el.querySelector('[data-sve-pron-retry]')?.addEventListener('click', () => {
    el.querySelector<HTMLButtonElement>('[data-sve-mic]')?.focus();
  });
  el.querySelectorAll<HTMLButtonElement>('[data-sve-echo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = btn.dataset.sveEcho ?? '';
      if (!text) return;
      if (onEchoRecast) onEchoRecast(text);
      else if (onFreeText) onFreeText(text);
    });
  });

  // 3-choice Unspoken Cultural Rule scenario cards
  el.querySelectorAll<HTMLButtonElement>('[data-sve-cchoice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.cid;
      const ci = Number(btn.dataset.sveCchoice);
      if (cid && Number.isFinite(ci)) {
        chosenScenario.set(cid, ci);
        renderDialogue(el, opts);
      }
    });
  });

  // Interactive SOV word-order puzzle inside LessonCard
  el.querySelectorAll<HTMLElement>('[data-sve-puzzle]').forEach((box) => {
    const pkey = box.dataset.svePuzzle ?? '';
    const expected = Number(box.dataset.expected);
    const status = box.querySelector<HTMLElement>('[data-sve-pstatus]');
    let progress = 0;
    box.querySelectorAll<HTMLButtonElement>('[data-sve-ptok]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (solvedPuzzles.has(pkey) || chip.disabled) return;
        const oi = Number(chip.dataset.svePtok);
        if (oi === progress) {
          chip.classList.add('used');
          chip.disabled = true;
          progress++;
          if (progress >= expected) {
            solvedPuzzles.add(pkey);
            if (status) {
              status.textContent = '✓ Exact order nailed! Notice where the verb/polite ending sits.';
              status.classList.add('ok');
            }
          } else if (status) {
            status.textContent = `Nice! ${expected - progress} more word${expected - progress === 1 ? '' : 's'} to go…`;
          }
        } else {
          if (status) status.textContent = 'Close — try starting from the subject/greeting word first!';
          progress = 0;
          box.querySelectorAll<HTMLButtonElement>('[data-sve-ptok]').forEach((b) => {
            b.classList.remove('used');
            b.disabled = false;
          });
        }
      });
    });
  });

  // Phrase dominoes
  el.querySelectorAll<HTMLButtonElement>('[data-sve-domino]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = choices[Number(btn.dataset.sveDomino)];
      if (choice) onChoose(choice);
    });
  });

  // Hint-ladder reveals, L4 lifeline peek, and inline audio playback
  const rerenderKeepScroll = () => {
    const scrollTop = chatScroll ? chatScroll.scrollTop : 0;
    renderDialogue(el, opts);
    const nextScroll = el.querySelector<HTMLElement>('[data-sve-chat-scroll]');
    if (nextScroll) nextScroll.scrollTop = scrollTop;
  };
  el.querySelector<HTMLButtonElement>('[data-sve-opener-play]')?.addEventListener('click', () => {
    playPhraseText(phrase.native);
  });
  el.querySelectorAll<HTMLButtonElement>('[data-sve-domino-play]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = choices[Number(btn.dataset.sveDominoPlay)];
      if (choice) playPhraseText(choice.native);
    });
  });
  el.querySelectorAll<HTMLButtonElement>('[data-sve-hint-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sveHintToggle;
      if (!key) return;
      if (revealedHints.has(key)) revealedHints.delete(key);
      else revealedHints.add(key);
      rerenderKeepScroll();
    });
  });
  el.querySelectorAll<HTMLButtonElement>('[data-sve-lifeline]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sveLifeline;
      if (!key) return;
      if (lifelinePeeked.has(key)) lifelinePeeked.delete(key);
      else lifelinePeeked.add(key);
      rerenderKeepScroll();
    });
  });

  // Hold-to-talk Mic button (pointer + touch safe)
  const micBtn = el.querySelector<HTMLButtonElement>('[data-sve-mic]');
  if (micBtn && onMicDown && onMicUp) {
    let held = false;
    micBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (held || thinking) return;
      held = true;
      micBtn.setPointerCapture?.(e.pointerId);
      onMicDown();
    });
    const release = () => {
      if (!held) return;
      held = false;
      onMicUp();
    };
    micBtn.addEventListener('pointerup', release);
    micBtn.addEventListener('pointercancel', release);
  }

  // Typing guard inside the text box
  let composing = false;
  input?.addEventListener('compositionstart', () => { composing = true; });
  input?.addEventListener('compositionend', () => { composing = false; });
  input?.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  input?.addEventListener('keyup', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });

  el.querySelector<HTMLFormElement>('[data-sve-type-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (thinking || composing) return;
    const text = (input?.value ?? '').trim();
    if (!text) {
      input?.focus();
      return;
    }
    if (onFreeText) {
      if (input) input.value = '';
      onFreeText(text);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Honest Live Native Twin Modal (wired to /api/turn ivc_*)            */
/* ------------------------------------------------------------------ */

export function renderTwinModal(el: HTMLElement, opts: TwinModalOptions | (() => void)): void {
  injectStyles();
  const cfg: TwinModalOptions =
    typeof opts === 'function'
      ? { liveMode: false, lang: 'hi-IN', routeId: 'hindi', sampleText: 'नमस्ते!', onClose: opts }
      : opts;

  let activeVoiceHandle: string | null = (() => { try { return localStorage.getItem('sve-twin-handle'); } catch { return null; } })();
  let sampleAudioBase64: string | null = null;
  let sampleMimeType = 'audio/webm';
  let sampleDurationSec = 0;
  let recordingSample = false;
  let consented = false;
  let busy = false;
  const twinMic = new MicCapture();
  // Sarvam IVC rejects webm (MediaRecorder default) and clips <5s:
  // decode the recording and re-encode 24kHz mono WAV before upload.
  const acceptRecording = async (rec: { audioBase64: string; mimeType: string; durationSec: number }) => {
    const bin = atob(rec.audioBase64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const wav = await blobToWavSample(new Blob([bytes as BlobPart], { type: rec.mimeType }));
    sampleAudioBase64 = wav.audioBase64;
    sampleMimeType = wav.mimeType;
    sampleDurationSec = wav.durationSec;
    paint(`Voice sample captured (${wav.durationSec.toFixed(1)}s WAV). ${wav.tooQuiet ? QUIET_WARNING + ' ' : ''}${consented ? 'Click "Create Twin" when ready.' : 'Now check consent to enable "Create Twin".'}`, wav.tooQuiet ? 'err' : 'ok');
  };

  const paint = (statusMsg = '', statusKind: 'neutral' | 'ok' | 'err' = 'neutral') => {
    const canCreate = consented && !!sampleAudioBase64 && !busy && !recordingSample;
    el.innerHTML = `
      <div class="sve-twin-backdrop" data-sve-backdrop>
        <div class="sve-twin" role="dialog" aria-modal="true" aria-labelledby="sve-twin-title">
          <div class="sve-twin-head">
            <h2 id="sve-twin-title">Your Native Twin</h2>
            <button type="button" class="sve-close" data-sve-close aria-label="Close Native Twin">✕</button>
          </div>
          <p>With your explicit permission, your Native Twin clones a short sample of your voice and speaks back the train phrases you have carried with you in <strong>${esc(cfg.lang)}</strong>.</p>
          <p>
            <span class="sve-mock-label${cfg.liveMode ? ' sve-mock-label--live' : ''}">
              ${
                cfg.liveMode
                  ? '<b>Live Sarvam mode:</b> cloning and deletion hit the real server endpoint and report confirmed status.'
                  : '<b>Mock Rehearsal mode (₹0):</b> nothing is sent to a remote voice clone; calls hit the safe mock endpoint honestly.'
              }
            </span>
          </p>
          <p><span class="sve-watermark">◈ Watermarked twin voice</span></p>

          <div class="sve-twin-row" style="margin-top:10px">
            <button type="button" class="sve-btn${recordingSample ? ' sve-btn-primary' : ''}" data-sve-sample ${busy ? 'disabled' : ''}>
              ${recordingSample ? '■ Stop Sample' : sampleAudioBase64 ? `✓ Sample ready (${sampleDurationSec.toFixed(1)}s) — Re-record` : '🎙 Record Voice Sample (5–15s)'}
            </button>
          </div>
          <div data-sve-twin-upload></div>

          <label class="sve-consent">
            <input type="checkbox" data-sve-consent ${consented ? 'checked' : ''} ${busy ? 'disabled' : ''} />
            <span>
              <b>Yes, I explicitly consent to create my Native Twin</b>
              <small>Unchecked by default. You can delete your voice handle in one click at any time.</small>
            </span>
          </label>

          <div class="sve-twin-row">
            <button type="button" class="sve-btn sve-btn-primary" data-sve-create ${!canCreate ? 'disabled' : ''}>
              ${activeVoiceHandle ? 'Twin Ready — Re-create' : 'Create Twin'}
            </button>
            <button type="button" class="sve-btn" data-sve-speak ${!activeVoiceHandle || busy ? 'disabled' : ''}>
              ▶ Test Twin Speech
            </button>
            <button type="button" class="sve-btn sve-btn-danger" data-sve-delete ${busy ? 'disabled' : ''}>
              Delete my voice
            </button>
          </div>
          ${
            statusMsg
              ? `<p class="sve-twin-status${statusKind === 'err' ? ' sve-twin-status--err' : statusKind === 'ok' ? ' sve-twin-status--ok' : ''}" role="status">${esc(statusMsg)}</p>`
              : `<p class="sve-twin-status" role="status">${
                  activeVoiceHandle
                    ? `Active twin handle created (${cfg.liveMode ? 'live' : 'mock'}).`
                    : !sampleAudioBase64
                      ? 'Record a short 5–15s voice sample first, then check consent.'
                      : !consented
                        ? 'Sample ready. Check the consent box to enable "Create Twin".'
                        : 'Ready! Click "Create Twin" to proceed.'
                }</p>`
          }
        </div>
      </div>`;

    const close = () => {
      if (twinMic.recording) twinMic.cancel();
      recordingSample = false;
      el.innerHTML = '';
      cfg.onClose();
    };
    el.querySelector('[data-sve-close]')?.addEventListener('click', close);
    el.querySelector('[data-sve-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close();
    });

    el.querySelector('[data-sve-sample]')?.addEventListener('click', async () => {
      if (recordingSample) {
        try {
          const rec = await twinMic.stop();
          recordingSample = false;
          await acceptRecording(rec);
        } catch (err) {
          recordingSample = false;
          paint(
            err instanceof Error
              ? err.message
              : 'Could not capture voice sample — please try again.',
            'err',
          );
        }
        return;
      }
      try {
        recordingSample = true;
        paint('Recording your voice sample (speak a sentence, then click "Stop Sample", max 15s)…', 'neutral');
        await twinMic.start({
          maxDurationSec: 15,
          onAutoStop: (rec) => {
            recordingSample = false;
            void acceptRecording(rec).catch((err) =>
              paint(err instanceof Error ? err.message : 'Could not prepare that sample.', 'err'));
          },
          onError: (err) => {
            recordingSample = false;
            paint(err.message, 'err');
          },
        });
      } catch (err) {
        recordingSample = false;
        paint(
          err instanceof MicError
            ? err.message
            : 'Microphone unavailable — Native Twin cloning requires a short recorded sample.',
          'err',
        );
      }
    });

    const uploadHost = el.querySelector<HTMLElement>('[data-sve-twin-upload]');
    if (uploadHost) {
      mountTwinUploadControl(uploadHost, {
        heading: 'No mic? Upload a voice sample instead (5–15s)',
        onSample: (s) => {
          sampleAudioBase64 = s.audioBase64;
          sampleMimeType = s.mimeType;
          sampleDurationSec = s.durationSec;
          consented = true;
          paint(`Uploaded sample ready (${s.durationSec.toFixed(1)}s WAV). ${s.tooQuiet ? QUIET_WARNING + ' ' : ''}Click "Create Twin" when ready.`, s.tooQuiet ? 'err' : 'ok');
        },
      });
    }
    const consentBox = el.querySelector<HTMLInputElement>('[data-sve-consent]');
    consentBox?.addEventListener('change', () => {
      consented = consentBox.checked;
      paint(
        consented
          ? sampleAudioBase64
            ? 'Consent checked. Click "Create Twin" when you are ready.'
            : 'Consent checked. Record a short 5–15s voice sample first.'
          : 'Consent off — your voice will not be cloned.',
        'neutral',
      );
    });

    el.querySelector('[data-sve-create]')?.addEventListener('click', async () => {
      if (!consented) {
        paint('Please check the explicit consent box first.', 'err');
        return;
      }
      if (!sampleAudioBase64) {
        paint('Record a short 5–15s voice sample first.', 'err');
        return;
      }
      busy = true;
      paint('Creating Native Twin…', 'neutral');
      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
          body: JSON.stringify({
            kind: 'ivc_clone',
            routeId: cfg.routeId,
            lang: cfg.lang,
            name: 'Player Twin',
            audioBase64: sampleAudioBase64,
            mimeType: sampleMimeType,
            durationSec: sampleDurationSec,
            consent: {
              explicit: true,
              consentedAt: new Date().toISOString(),
            },
          }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) {
          busy = false;
          paint(j?.error || `Could not create twin (HTTP ${res.status}). Nothing was saved.`, 'err');
          return;
        }
        const handle = typeof j?.voiceHandle === 'string' && j.voiceHandle.trim() ? j.voiceHandle.trim() : null;
        if (!handle) {
          busy = false;
          paint('Server did not return a voiceHandle — please retry.', 'err');
          return;
        }
        activeVoiceHandle = handle;
        try { localStorage.setItem('sve-twin-handle', handle); } catch { /* private */ }
        const src = j?.meta?.source ?? j?.source ?? 'mock';
        busy = false;
        paint(
          src === 'live'
            ? 'Native Twin created on Sarvam (watermarked). Use "Test Twin Speech" or delete anytime.'
            : 'Mock Twin created locally (₹0 spent, no real audio cloned).',
          'ok',
        );
      } catch {
        busy = false;
        paint('Network error while creating twin. Please retry.', 'err');
      }
    });

    el.querySelector('[data-sve-speak]')?.addEventListener('click', async () => {
      if (!activeVoiceHandle) return;
      busy = true;
      paint('Synthesizing watermarked twin preview…', 'neutral');
      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
          body: JSON.stringify({
            kind: 'ivc_speak',
            routeId: cfg.routeId,
            lang: cfg.lang,
            voiceHandle: activeVoiceHandle,
            refAudioBase64: activeVoiceHandle ? undefined : (sampleAudioBase64 ?? undefined),
            refMimeType: sampleMimeType,
            consent: { explicit: true, consentedAt: new Date().toISOString() },
            text: cfg.sampleText,
          }),
        });
        const j = await res.json().catch(() => ({}));
        busy = false;
        if (!res.ok) {
          paint(j?.error || `Twin speech unavailable (HTTP ${res.status}).`, 'err');
          return;
        }
        const src = j?.meta?.source ?? j?.source ?? 'mock';
        if (j.audioUrl && cfg.onAudioPlay) cfg.onAudioPlay(j.audioUrl, 1);
        paint(
          j.audioUrl
            ? 'Playing watermarked Native Twin clip.'
            : `Preview confirmed (${src} mode — ₹0 spent, no audio generated).`,
          'ok',
        );
      } catch {
        busy = false;
        paint('Network error during twin speech preview.', 'err');
      }
    });

    el.querySelector('[data-sve-delete]')?.addEventListener('click', async () => {
      if (!activeVoiceHandle) {
        consented = false;
        sampleAudioBase64 = null;
        paint('No stored twin handle exists right now, and consent is turned off.', 'neutral');
        return;
      }
      busy = true;
      paint('Deleting voice handle on server…', 'neutral');
      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
          body: JSON.stringify({
            kind: 'ivc_delete',
            routeId: cfg.routeId,
            lang: cfg.lang,
            voiceHandle: activeVoiceHandle,
          }),
        });
        const j = await res.json().catch(() => ({}));
        busy = false;
        if (!res.ok || j.deleted === false) {
          // NEVER lie about deletion! Keep activeVoiceHandle so user can retry.
          paint(
            j?.error || 'Upstream deletion did NOT confirm yet — handle kept so you can safely retry.',
            'err',
          );
          return;
        }
        const src = j?.meta?.source ?? j?.source ?? 'mock';
        activeVoiceHandle = null;
        try { localStorage.removeItem('sve-twin-handle'); } catch { /* private */ }
        sampleAudioBase64 = null;
        consented = false;
        paint(
          `Confirmed deleted (${src === 'live' ? 'removed from Sarvam' : 'mock handle cleared'}). Consent is off.`,
          'ok',
        );
      } catch {
        busy = false;
        paint('Could not reach server to confirm deletion — handle kept for retry.', 'err');
      }
    });
  };

  paint();
}
