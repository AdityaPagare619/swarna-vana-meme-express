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
import './styles/dialogue.css';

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
  capped?: boolean,
): { live: boolean; label: string; title: string } {
  const lastNpc = [...history].reverse().find((h) => h.role === 'npc' && h.source);
  // One truth: a capped/scripted latest reply (or a known cap) beats any
  // stale liveMode prop. 'cache' was live once, not a live call now.
  if (capped || lastNpc?.source === 'capped') {
    return { live: false, label: 'Scripted · live limit reached — add your key', title: 'Host live limit reached — this reply is scripted. Add your Sarvam key for unlimited live replies.' };
  }
  const live = lastNpc ? lastNpc.source === 'live' : !!liveModeProp;
  return live
    ? { live, label: '● Live Sarvam', title: 'Live Sarvam AI conversation — the latest reply came from a live Sarvam call' }
    : { live, label: 'Mock Rehearsal (₹0)', title: 'Scripted rehearsal — add your Sarvam key (bottom-left pill) for live replies and voice' };
}

/** Per-reply badge: '● live' ONLY when that reply's live call succeeded. */
export function replySourceBadge(source: string | undefined): string {
  if (source === 'live') return '● live';
  if (source === 'cache') return 'cached reply';
  if (source === 'capped') return 'scripted · limit reached';
  if (source === 'error') return 'call failed';
  return 'scripted';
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

/** Language tag from the script actually on screen (bubble chips). */
const SCRIPT_TAGS: Array<[RegExp, string]> = [
  [/[\u0900-\u097F]/, 'Devanagari'],
  [/[\u0C80-\u0CFF]/, 'Kannada'],
  [/[\u0B80-\u0BFF]/, 'Tamil'],
  [/[\u0D00-\u0D7F]/, 'Malayalam'],
  [/[\u0980-\u09FF]/, 'Bengali'],
  [/[\u0C00-\u0C7F]/, 'Telugu'],
  [/[\u0A80-\u0AFF]/, 'Gujarati'],
  [/[\u0A00-\u0A7F]/, 'Gurmukhi'],
  [/[\u0B00-\u0B7F]/, 'Odia'],
];
export function scriptTagFor(text: string | undefined | null): string {
  const t = text ?? '';
  for (const [re, label] of SCRIPT_TAGS) if (re.test(t)) return label;
  return /[A-Za-z]/.test(t) ? 'Roman' : '';
}
function langChip(label: string): string {
  return label ? `<span class="sve-lang-chip">${esc(label)}</span>` : '';
}

const REACTION_LABELS: Record<string, string> = {
  nod: '🙂 nods warmly',
  laugh: '😄 laughs!',
  lean: '👂 leans in',
  surprise: '😲 pleasantly surprised',
  warm: '🫶 smiles broadly',
};

function injectStyles(): void {
  // Full dialogue sheet: src/ui/styles/dialogue.css (imported above).
  // Only the critical layering stays inline so the drawer/backdrop sit
  // above stage story bubbles even if stylesheet order shifts.
  if (typeof document === 'undefined') return;
  const css = '.sve-drawer-backdrop{position:fixed;inset:0;z-index:96;}.sve-drawer{bottom:14px;z-index:97;}';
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
  /** e.g. 'Hindi · respectful register' — shown as the header register line. */
  registerLabel?: string;
  /** Overrides script-detected bubble language chips, e.g. 'Hindi'. */
  languageLabel?: string;
  challengeLabel?: string;
  spriteUrl?: string;
  phrase: Phrase;
  choices: Phrase[];
  history?: DialogueHistoryEntry[];
  thinking?: boolean;
  liveMode?: boolean;
  /** Host live cap hit — header must say scripted/capped, never Live. */
  liveCapped?: boolean;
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

/* Global NPC chat template: per-NPC variation is ONLY accent/portrait/chips/rule. */
const NPC_ACCENTS = ['#c0391f', '#14655e', '#7a3f8c', '#b97a1a', '#2f6f9e', '#3e7a4e', '#c43e6b', '#8a5612'];
export function npcAccentFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NPC_ACCENTS[h % NPC_ACCENTS.length];
}
/**
 * Vibe Meter (chai cups 1..3), session-local and honest: no trust/rapport
 * state is passed into dialogue, so cups reflect THIS chat only — a warm
 * reaction, a strong evaluation, or the gold cultural choice fills a cup.
 */
export function vibeCupsFor(
  history: ReadonlyArray<DialogueHistoryEntry>,
  scenarioTone?: string,
): 1 | 2 | 3 {
  let cups = 1;
  const warm = history.some((h) => h.reaction === 'warm' || h.reaction === 'laugh' || h.reaction === 'nod');
  const strong = history.some((h) => {
    if (!h.evaluation) return false;
    const sc = h.evaluation.score;
    return (sc <= 1 ? sc : sc / 100) >= 0.6;
  });
  if (warm || strong) cups++;
  if (scenarioTone === 'gold' || (warm && strong)) cups++;
  return Math.min(3, cups) as 1 | 2 | 3;
}
const VANU_HINTS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Read it, hear it, then tap a domino — or type your own reply!',
  2: 'Roman first! Guess the meaning, then reveal to check yourself.',
  3: 'Ears first — hit Listen, repeat aloud, peek only if stuck.',
  4: 'Cold recall: say or type it from memory. Lifeline if you need it!',
};

export function renderDialogue(el: HTMLElement, opts: DialogueRenderOptions): void {
  injectStyles();
  const {
    npcName,
    cultureLabel,
    registerLabel,
    languageLabel,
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

  const scenario = scenarioForGuest(npcName);
  const pickedTone = scenario ? scenario.choices[chosenScenario.get(scenario.guestId) ?? -1]?.tone : undefined;
  const cups = vibeCupsFor(history, pickedTone);
  const tagline = registerLabel || cultureLabel || 'Fellow traveller on the Swarna Vana Express';

  el.innerHTML = `
    <div class="sve-drawer-backdrop" data-sve-drawer-backdrop></div>
    <section class="sve-drawer${challengeLabel && /haggle|duel/i.test(challengeLabel) ? ' sve-drawer--duel' : ''}" role="dialog" aria-modal="true" tabindex="-1"
             style="--sve-accent:${npcAccentFor(npcName)}"
             aria-label="Talking with ${esc(npcName)}">
      <div class="sve-drawer-head">
        <div class="sve-npc-id">
          <div class="sve-npc-avatar" aria-hidden="true">
            ${spriteUrl ? `<img src="${esc(spriteUrl)}" alt="" loading="lazy" onerror="this.remove()" />` : esc(initials)}
          </div>
          <div class="sve-npc-meta">
            <h2 class="sve-drawer-name">${esc(npcName)}</h2>
            <div class="sve-npc-tagline">${esc(tagline)}</div>
            <div class="sve-npc-badges">
              ${challengeLabel ? `<span class="sve-pill sve-pill--challenge">🎯 ${esc(challengeLabel)}</span>` : ''}
              ${cultureLabel && cultureLabel !== tagline ? `<span class="sve-pill sve-pill--culture">${esc(cultureLabel)}</span>` : ''}
              ${languageLabel ? langChip(languageLabel) : ''}
              <span class="sve-pill sve-pill--hint sve-pill--hint-l${hintLevel}" data-sve-hint-badge title="${esc(tierMeta.title)}">${esc(tierMeta.label)}</span>
            </div>
          </div>
        </div>
        <div class="sve-head-side">
          <span class="sve-dialogue-tabs" role="tablist" aria-label="Voice, chat, or game">
            ${onOpenVoiceLab
              ? `<button type="button" class="sve-dialogue-tab" role="tab" aria-selected="false" data-sve-voice-lab title="Voice Lab — swap Bulbul voice styles live">🎙 Voice</button>`
              : `<button type="button" class="sve-dialogue-tab" role="tab" aria-selected="false" disabled title="Voice Lab isn't available for this traveller">🎙 Voice</button>`}
            <button type="button" class="sve-dialogue-tab is-active" role="tab" aria-selected="true" data-sve-tab-chat>💬 Chat</button>
            ${onSwitchToGame
              ? `<button type="button" class="sve-dialogue-tab sve-play-game-btn" role="tab" aria-selected="false" data-sve-switch-game>🎮 Play Game</button>`
              : `<button type="button" class="sve-dialogue-tab" role="tab" aria-selected="false" disabled title="No mini-game for this traveller yet">🎮 Play Game</button>`}
          </span>
          ${(() => { const b = dialogueLiveBadge(liveMode, history, opts.liveCapped); return `<span class="sve-live-badge ${b.live ? 'sve-live-badge--live' : 'sve-live-badge--scripted'}" title="${esc(b.title)}">${esc(b.label)}</span>`; })()}
          <button type="button" class="sve-close" data-sve-close aria-label="Close conversation">✕</button>
        </div>
      </div>

      <div class="sve-chat-body">
      <aside class="sve-portrait-rail" aria-label="${esc(npcName)} portrait and vibe">
        <div class="sve-portrait-arch">
          <span class="sve-portrait-medallion" aria-hidden="true">${esc(initials)}</span>
          ${spriteUrl ? `<img class="sve-portrait-img" src="${esc(spriteUrl)}" alt="${esc(npcName)}" loading="lazy" onerror="this.remove()" />` : ''}
          <span class="sve-portrait-plate">${esc(npcName)}</span>
        </div>
        <div class="sve-vibe" role="img" aria-label="Vibe meter: ${cups} of 3 chai cups warm in this chat"
             title="Vibe this chat — fills as ${esc(npcName)} warms to your replies (session only)">
          <span class="sve-vibe-label">Vibe Meter</span>
          <span class="sve-vibe-cups" aria-hidden="true">${[1, 2, 3].map((i) => `<span class="sve-cup${i <= cups ? ' is-full' : ''}"><i></i></span>`).join('')}</span>
          <span class="sve-vibe-note">${cups === 3 ? 'Full chai warmth!' : cups === 2 ? 'Warming up…' : 'First sip — say hello!'}</span>
        </div>
        <div class="sve-vanu-corner">
          <img src="/images/vanu/vanu-idle.png" alt="" aria-hidden="true" loading="lazy" onerror="this.remove()" />
          <p><b>Vanu's hint</b><span>${esc(VANU_HINTS[hintLevel])}</span></p>
        </div>
      </aside>
      <div class="sve-chat-main">
      <div class="sve-chat-scroll" data-sve-chat-scroll>
        ${
          !openerInHistory
            ? `
          <div class="sve-bubble-wrap sve-bubble-wrap--npc">
            <div class="sve-bubble sve-bubble--npc">
              <div class="sve-bubble-head">
                <b>${esc(npcName)}</b>
                <span class="sve-bubble-head-right">${langChip(languageLabel || scriptTagFor(phrase.native))}${renderStageBadge(openerStage)}<button type="button" class="sve-speak-btn" data-sve-opener-play ${canPlayPhrase(phrase.native) ? '' : 'disabled title="Audio preview unavailable"'} aria-label="Listen to this line">🔊</button></span>
              </div>
              <div class="sve-msg-native" lang="auto">${esc(phrase.native)}</div>
              ${
                hintLevel === 1
                  ? `<div class="sve-msg-phonetic">${esc(phrase.phonetic)}</div>
                     <div class="sve-msg-gloss">→ ${esc(phrase.gloss)}</div>`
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
                    <div class="sve-bubble-head"><b>${h.viaVoice ? '🎙 You spoke' : 'You'}</b><span class="sve-bubble-head-right">${langChip(h.viaVoice ? 'Voice' : scriptTagFor(h.text))}</span></div>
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
                    <span class="sve-bubble-head-right">${langChip(h.detectedMix?.length ? h.detectedMix.join(' + ') : languageLabel || scriptTagFor(h.native || h.text))}${reactionText ? `<span class="sve-reaction-tag">${esc(reactionText)}</span>` : ''}</span>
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
                          ${h.source ? `<span class="sve-mix-badge" title="Reply source">${replySourceBadge(h.source)}</span>` : ''}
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
            <img class="sve-thinking-vanu" src="/images/vanu/vanu-thinking.png" alt="" aria-hidden="true" onerror="this.remove()" />
            <span class="sve-thinking-copy">
              <b>Vanu · thinking</b>
              <span>${esc(npcName)} is listening over the chuk-chuk…</span>
            </span>
            <span class="sve-thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          </div>`
            : ''
        }
        ${(() => {
          const sc = scenario;
          if (!sc) return `<div class="sve-culture-box sve-culture-box--generic">
            <div class="sve-culture-eyebrow">♪ Unspoken Cultural Rule</div>
            <div class="sve-culture-rule">Warmth first, words second — a smile, a kinship word (ji / anna / akka / dada), and one brave local phrase open every coach conversation.</div>
          </div>`;
          const picked = chosenScenario.get(sc.guestId);
          const sel = picked !== undefined ? sc.choices[picked] : null;
          return `<div class="sve-culture-box" data-sve-culture="${esc(sc.guestId)}">
            <div class="sve-culture-eyebrow">♪ Unspoken Cultural Rule</div>
            <div class="sve-culture-rule">${esc(sc.unspokenRule)}</div>
            <div class="sve-culture-prompt">${esc(sc.prompt)}</div>
            <div class="sve-culture-choices">
              ${sc.choices.map((ch, ci) => `<button type="button" class="sve-culture-btn" data-sve-cchoice="${ci}" data-cid="${esc(sc.guestId)}"${picked === ci ? ` data-tone="${ch.tone}"` : ''}><span>${picked === ci ? (ch.tone === 'gold' ? '★ ' : ch.tone === 'warm' ? '☺ ' : '💡 ') : '◆ '}${esc(ch.label)}</span><span class="sve-choice-arrow" aria-hidden="true">→</span></button>`).join('')}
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
                   <span>${recording ? '● Recording' : 'Hold 🎙'}</span>
                   <span class="sve-wave" data-sve-wave aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                 </button>`
              : ''
          }
          <button type="submit" class="sve-send-seal" ${thinking ? 'disabled' : ''} aria-label="Send reply"><span>Send</span></button>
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
              <span class="sve-domino-speak" aria-hidden="true">🔊</span>
            </button>`;
            })
            .join('')}
        </div>
      </div>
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
