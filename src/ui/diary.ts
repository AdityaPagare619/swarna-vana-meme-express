// Nana's Diary — relay ledger, triangulated stamps, can-do proof, phrase
// provenance, "what they remember about you", unfinished baatein, and the
// Jan-25 promise page (CONCEPT_ROOM §5–§6, Lane D).
//
// WALL RULE (non-negotiable): the dead never express disappointment; only the
// living express need. This module contains NO streak, NO countdown, NO
// overdue counter, NO decay, NO "you missed…" copy anywhere. Unfinished
// baatein wait; stamps, once earned, are never removed (refresh() merges
// stamp evidence monotonically — see mergeDiaryData); absence changes a
// story, it never deletes one. If a future edit needs urgency, it must come
// from a living person asking — never from this book reproaching.
//
// Lane 7/12 restyle (28 Dec): notebook paper (ruled, margin line,
// binding holes), index tabs incl. a dedicated Can-Dos page, phrase
// ladder Heard → Kept per phrase, gold hear-it pills (only when a real
// voice is wired). Styling in src/ui/styles/relay-diary.css.
//
// JUDGE REALITY (Aditya, 27 Dec): the diary is visible EARLY — the first
// page a judge opens already shows the one proof they really earned (the
// cold-open chai ask, DiaryData.firstProof) and the unfinished-baat
// cliffhanger, inside a 5-minute session. Zero counts are never displayed:
// the proof strip shows only what is true. Day-2 / Day-7 / Jan-25 are
// reachable in one tap ONLY as clearly-labelled honest previews, gated
// behind at least one real carried sentence; preview beats are either
// built from today's real diary data or generic conditional beats — never
// static text asserting people/phrases the player may not have met.
//
// ── COORDINATOR HOOK SPEC (main.ts — only coordinator edits that file) ────
//   import { renderDiary, emptyDiaryData, type DiaryData } from './ui/diary';
//
//   const handle = renderDiary(modalHost, diaryData, {
//     onClose: () => { /* hide modalHost */ },
//     onSpeak: (text, lang) => speak(text, lang),   // lang: LangCode, e.g. 'kn-IN'
//     onOpenScene: (sceneId) => replayScene(sceneId), // ids from YOUR scene
//        // registry; diary only passes them through, unknown id = your no-op
//     onOpenBaat: (baatId) => carryBaat(baatId),    // optional; button hidden if absent
//     onEditMemory: (id, text) => persistMemory(id, text), // optional; edit
//     onDeleteMemory: (id) => forgetMemory(id),     // UI hidden if absent —
//        // the diary never promises forgetting it cannot perform
//     onPreview: (which) => logPreview(which),      // 'day2'|'day7'|'jan25'
//   });
//   handle.refresh(nextData); handle.setPage('baatein'); handle.close();
//
//   Adapter mapping (build DiaryData from live state — start from
//   emptyDiaryData(journeyLabel) so every field has an honest empty):
//   - firstProof ← coldOpen diaryEntry (native/phonetic/gloss/language +
//     route lang). This is entry #1; do NOT also duplicate it in ledger
//     (diary de-dupes by id/sentence if you do).
//   - ledger ← relayEngine.ledgerEntryFor(session) outcomes, mapped to
//     DiaryLedgerEntry (from/to names+langs, amitSentence = the utterance
//     that landed, landedAs = receiver behaviour, never a score).
//   - stamps ← relay stamp defs (content/relays Relay.stamp) + evidence
//     rows you record per register; evidence.lang must equal stamp.lang
//     and unaided must be true only for unprompted production.
//   - phrases ← phraseLadder PhraseRecord via diaryPhraseFromRecord().
//   - remembered ← NPC memory store, explicit facts only.
//   - baatein ← relayEngine AdhuriBaatRecord list.
//   - promise.fragments ← voicemail unlock state; dim fragments' text is
//     never rendered (redacted blocks), but still send only what you have.
//   - previews ← GENERIC_PREVIEW_BEATS unless you author function beats
//     over DiaryData; static string beats MUST be generic/conditional.
//
//   seedDiaryData() is a DEV-ONLY demo fixture (screenshots/harness). It
//   renders under a large SAMPLE PAGES banner with proof counts suppressed,
//   and must NEVER be wired into a real or judge session as the player's
//   diary. Removal condition: delete it once the coordinator builds
//   DiaryData from live state (above) — it has no production caller.
//   Persistence stays with the coordinator: no localStorage, no network.
// ──────────────────────────────────────────────────────────────────────────

import type { LangCode } from '../../shared/contracts';
import type { RegisterTarget } from '../content/relays';
import { LADDER_STAGES, type LadderStage, type PhraseRecord } from '../game/phraseLadder';
import './styles/relay-diary.css';

export type DiaryPage =
  | 'ledger'
  | 'stamps'
  | 'candos'
  | 'phrases'
  | 'remembered'
  | 'baatein'
  | 'promise';

/** Same union as Lane B's RegisterTarget — imported, never re-declared. */
export type DiaryRegister = RegisterTarget;

export interface DiaryLedgerEntry {
  id: string;
  fromName: string;
  toName: string;
  /** Display labels ("Kannada"); lang fields are the machine contract. */
  fromLanguage: string;
  fromLang: LangCode;
  toLanguage: string;
  toLang: LangCode;
  intent: string;
  /** The actual sentence the player produced — verbatim, wobbles and all. */
  amitSentence: string;
  amitSentenceRoman?: string;
  gist: string;
  station: string;
  whenLabel: string;
  /** How it landed, in the receiver's behaviour — not a score. */
  landedAs: string;
  direction?: 'carried' | 'reply-carried';
}

/**
 * The one proof every first-session player really earns: the cold-open
 * chai ask (CONCEPT_ROOM §4). Celebrated as ledger entry #1 and as first
 * stamp evidence — never rendered as "0 carried".
 */
export interface FirstProof {
  id: string;
  sentence: string;
  roman?: string;
  gist: string;
  language: string;
  lang: LangCode;
  /** Who it was said to, e.g. "the chai seller". */
  withWhom: string;
  /** e.g. "You just asked for chai without English." */
  headline: string;
  whenLabel?: string;
}

export interface StampEvidence {
  register: DiaryRegister;
  withWhom: string;
  sentence: string;
  sceneLabel: string;
  /** Must match the stamp's lang to count. */
  lang: LangCode;
  /** True only for unprompted production; a scaffolded echo is not a skill. */
  unaided: boolean;
}

export interface TriangulatedStamp {
  id: string;
  skill: string;
  language: string;
  lang: LangCode;
  /**
   * Evidence per register. Earned iff elder+peer+child each have a
   * non-empty, unaided, language-matching row with three DISTINCT people
   * (isStampEarned). Once earned, permanent: refresh() unions evidence,
   * so no rebuild can un-stamp a page.
   */
  evidence: StampEvidence[];
  /** Nana's line — shown always; she wrote it before anything was earned. */
  nanaLine: string;
}

export interface CanDo {
  id: string;
  statement: string;
  language: string;
  lang: LangCode;
  sceneId: string;
  sceneLabel: string;
  phraseUsed: string;
  whenLabel: string;
}

/** Diary display shape for a phrase — Lane C's PhraseProvenance is the
 *  ladder record's provenance; this is deliberately a different name. */
export interface DiaryPhrase {
  id: string;
  phrase: string;
  roman?: string;
  meaning: string;
  language: string;
  lang: LangCode;
  state: LadderStage;
  learnedFrom: string;
  learnedScene: string;
  lastUsedWith?: string;
  registerNote?: string;
}

export interface RememberedFact {
  id: string;
  npcName: string;
  fact: string;
  sourceLabel: string;
}

export interface UnfinishedBaat {
  id: string;
  ownerName: string;
  meantFor: string;
  language: string;
  lang: LangCode;
  waitingToSay: string;
  keptSinceStation: string;
  returnsAs: string;
}

export interface VoicemailFragment {
  id: string;
  text: string;
  roman?: string;
  language: string;
  lang: LangCode;
  understood: boolean;
  meaning?: string;
  unlockedBy?: string;
}

/**
 * A preview beat is either a generic conditional string ("On a real
 * tomorrow, …" — no named people, no asserted memories) or a function
 * over today's real DiaryData returning null when its data is absent.
 * Static text claiming specific personalisation is banned by contract.
 */
export type DiaryPreviewBeat =
  | string
  | ((data: Readonly<DiaryData>) => string | null);

export interface DiaryPreview {
  beats: DiaryPreviewBeat[];
}

export type PreviewWhich = 'day2' | 'day7' | 'jan25';

export interface DiaryData {
  journeyLabel: string;
  firstProof?: FirstProof;
  ledger: DiaryLedgerEntry[];
  stamps: TriangulatedStamp[];
  canDos: CanDo[];
  phrases: DiaryPhrase[];
  remembered: RememberedFact[];
  baatein: UnfinishedBaat[];
  promise: {
    dateLabel: string;
    destinationLabel: string;
    fragments: VoicemailFragment[];
  };
  previews: Record<PreviewWhich, DiaryPreview>;
  /** Demo fixture only: big banner, proof counts suppressed. Never real. */
  isSeed?: boolean;
}

export interface DiaryOptions {
  onClose?: () => void;
  onSpeak?: (text: string, lang: LangCode) => void;
  onOpenScene?: (sceneId: string) => void;
  onOpenBaat?: (baatId: string) => void;
  onEditMemory?: (id: string, text: string) => void;
  onDeleteMemory?: (id: string) => void;
  onPreview?: (which: PreviewWhich) => void;
  initialPage?: DiaryPage;
}

export interface DiaryHandle {
  close: () => void;
  setPage: (page: DiaryPage) => void;
  refresh: (next: DiaryData) => void;
}

/* ------------------------------------------------------------------ */
/* Pure logic (tested in tests/diary.test.ts)                          */
/* ------------------------------------------------------------------ */

const REGISTERS: DiaryRegister[] = ['elder', 'peer', 'child'];

function isValidEvidence(e: StampEvidence, stampLang: LangCode): boolean {
  return (
    e.unaided === true &&
    e.lang === stampLang &&
    e.sentence.trim().length > 0 &&
    e.withWhom.trim().length > 0
  );
}

/**
 * A stamp exists iff the same skill was genuinely used, unaided and in
 * the stamp's language, with three distinct people — one elder, one
 * peer, one child. Empty strings, one person in three hats, scaffolded
 * echoes, and wrong-language rows never stamp.
 */
export function isStampEarned(stamp: TriangulatedStamp): boolean {
  const byRegister = REGISTERS.map((reg) =>
    stamp.evidence.filter((e) => e.register === reg && isValidEvidence(e, stamp.lang)),
  );
  if (byRegister.some((rows) => rows.length === 0)) return false;
  for (const elder of byRegister[0])
    for (const peer of byRegister[1])
      for (const child of byRegister[2]) {
        const people = new Set(
          [elder, peer, child].map((e) => e.withWhom.trim().toLowerCase()),
        );
        if (people.size === 3) return true;
      }
  return false;
}

function evidenceKey(e: StampEvidence): string {
  return [e.register, e.withWhom.trim().toLowerCase(), e.sentence.trim(), e.lang].join('|');
}

/**
 * Monotonic merge for refresh(): stamp evidence only ever grows (a stamp
 * present before survives a rebuild that omits it), understood voicemail
 * fragments never un-light, and the first proof is never lost. Everything
 * else (ledger, remembered incl. deletions, baatein…) follows `next`.
 */
export function mergeDiaryData(prev: DiaryData, next: DiaryData): DiaryData {
  const stampsById = new Map<string, TriangulatedStamp>();
  for (const s of prev.stamps) {
    stampsById.set(s.id, { ...s, evidence: s.evidence.map((e) => ({ ...e })) });
  }
  for (const s of next.stamps) {
    const existing = stampsById.get(s.id);
    if (!existing) {
      stampsById.set(s.id, { ...s, evidence: s.evidence.map((e) => ({ ...e })) });
      continue;
    }
    const seen = new Set(existing.evidence.map(evidenceKey));
    for (const e of s.evidence) {
      if (!seen.has(evidenceKey(e))) {
        existing.evidence.push({ ...e });
        seen.add(evidenceKey(e));
      } else {
        // Same row re-reported as unaided upgrades the stored copy.
        const stored = existing.evidence.find((x) => evidenceKey(x) === evidenceKey(e));
        if (stored && e.unaided) stored.unaided = true;
      }
    }
    existing.skill = s.skill;
    existing.language = s.language;
    existing.lang = s.lang;
    existing.nanaLine = s.nanaLine;
  }
  // Next's stamp order first, then any permanent stamps next omitted.
  const ordered = [
    ...next.stamps.map((s) => stampsById.get(s.id)!),
    ...prev.stamps.filter((s) => !next.stamps.some((n) => n.id === s.id)).map((s) => stampsById.get(s.id)!),
  ];

  const prevFrags = new Map(prev.promise.fragments.map((f) => [f.id, f]));
  const fragments = next.promise.fragments.map((f) => {
    const before = prevFrags.get(f.id);
    return before?.understood && !f.understood
      ? { ...f, understood: true, meaning: f.meaning ?? before.meaning, unlockedBy: f.unlockedBy ?? before.unlockedBy }
      : { ...f };
  });

  return {
    ...next,
    firstProof: next.firstProof ?? prev.firstProof,
    stamps: ordered,
    promise: { ...next.promise, fragments },
    remembered: next.remembered.map((m) => ({ ...m })),
  };
}

/** Length-matched blocks for a not-yet-understood fragment: script
 *  texture, zero readable text (also nothing for screen readers to leak). */
export function redactFragmentText(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => '▮'.repeat(Math.min(Math.max(word.length, 2), 12)))
    .join(' ');
}

/** Carried count including the cold-open first proof (de-duped). */
export function carriedCount(data: DiaryData): number {
  const fp = data.firstProof;
  const dup =
    fp &&
    data.ledger.some((e) => e.id === fp.id || e.amitSentence.trim() === fp.sentence.trim());
  return data.ledger.length + (fp && !dup ? 1 : 0);
}

/**
 * Proof-strip lines: only what is true, never a zero. Seed/demo data
 * yields no lines at all — demo pages are never presented as proof.
 */
export function proofSummary(data: DiaryData): string[] {
  if (data.isSeed) return [];
  const lines: string[] = [];
  const carried = carriedCount(data);
  if (carried > 0) {
    lines.push(
      carried === 1
        ? '1 sentence carried — your first'
        : `${carried} sentences carried`,
    );
  }
  const earned = data.stamps.filter(isStampEarned).length;
  if (earned > 0) lines.push(`${earned} stamp${earned === 1 ? '' : 's'} in Nana's hand`);
  if (data.canDos.length > 0) {
    lines.push(
      `${data.canDos.length} thing${data.canDos.length === 1 ? '' : 's'} you can do now`,
    );
  }
  if (lines.length === 0) {
    lines.push('Your first page is waiting for its first sentence');
  }
  return lines;
}

/** Previews preview a return; before a first journey there is nothing
 *  honest to preview. */
export function isPreviewUnlocked(data: DiaryData): boolean {
  return carriedCount(data) > 0;
}

export const GENERIC_PREVIEW_BEATS: Record<PreviewWhich, string[]> = {
  day2: [
    'On a real tomorrow, a chai seller might remember an order like yours — and yesterday\'s mistake, fondly.',
    'On a real tomorrow, a new passenger might need a phrase like the one you carried today — same words, new person, no hints.',
    'On a real tomorrow, an unfinished baat could return a little changed, the way real unsaid things do.',
  ],
  day7: [
    'On a real day 7, nobody would need to translate for you quite so often — because you would have stopped needing it.',
    'On a real day 7, a passenger from an earlier journey might trust you with the harder version of their sentence.',
    'On a real day 7, you might record a greeting from phrases you recall cold, no script on screen.',
  ],
  jan25: [
    'On the real 25 January, the voicemail would play whole — ordinary words, which was always the point.',
    'On the real 25 January, you would answer her yourself, in the tongues the train taught you.',
    'On the real 25 January, the diary\'s last page would not be an ending. A new route would be chalked on the board.',
  ],
};

/**
 * Resolve preview beats honestly: data-driven beats built from today's
 * real entries first (only when that data exists), then the authored
 * beats (functions resolved against data, strings kept only as generic
 * conditional copy). Nothing here invents a person or a memory.
 */
export function previewBeatsFor(data: DiaryData, which: PreviewWhich): string[] {
  const beats: string[] = [];
  const last = data.ledger[data.ledger.length - 1];
  if (which === 'day2' && data.firstProof) {
    beats.push(
      `On a real tomorrow, ${data.firstProof.withWhom} could hear “${data.firstProof.sentence}” from you again — no hints this time.`,
    );
  }
  if (which === 'day2' && last) {
    beats.push(
      `On a real tomorrow, someone new might need what you carried to ${last.toName} — “${last.amitSentence}”, in your own words again.`,
    );
  }
  if (which === 'day7') {
    const kept = data.phrases.find((p) => p.state === 'carried' || p.state === 'kept');
    if (kept) {
      beats.push(
        `On a real day 7, “${kept.phrase}” — learned from ${kept.learnedFrom} — could come back to you unprompted, for someone new.`,
      );
    }
    const remembered = data.remembered[0];
    if (remembered) {
      beats.push(
        `On a real day 7, ${remembered.npcName} might still remember: ${remembered.fact}`,
      );
    }
  }
  if (which === 'jan25') {
    const lit = data.promise.fragments.filter((f) => f.understood).length;
    if (lit > 0) {
      beats.push(
        'On the real 25 January, the fragments already clear to you would be joined by the rest — each one taught by someone on this train.',
      );
    }
  }
  const baat = data.baatein[0];
  if (which !== 'jan25' && baat) {
    beats.push(
      `On a real return, the baat ${baat.ownerName} is still carrying for ${baat.meantFor} could find its moment.`,
    );
  }
  for (const beat of data.previews[which]?.beats ?? GENERIC_PREVIEW_BEATS[which]) {
    const text = typeof beat === 'function' ? beat(data) : beat;
    if (text && !beats.includes(text)) beats.push(text);
  }
  return beats.slice(0, 5);
}

/** Lane C PhraseRecord → diary display phrase. Provenance is never
 *  invented: unknown giver/scene say so plainly. */
export function diaryPhraseFromRecord(
  record: PhraseRecord,
  language: string,
  lang: LangCode,
): DiaryPhrase {
  return {
    id: record.id,
    phrase: record.native,
    roman: record.phonetic || undefined,
    meaning: record.gist,
    language,
    lang,
    state: record.stage,
    learnedFrom: record.provenance.learnedFrom ?? 'not recorded',
    learnedScene: record.provenance.scene ?? 'heard on the train',
  };
}

/** Honest empty diary — the coordinator's starting point for live data. */
export function emptyDiaryData(journeyLabel: string): DiaryData {
  return {
    journeyLabel,
    ledger: [],
    stamps: [],
    canDos: [],
    phrases: [],
    remembered: [],
    baatein: [],
    promise: {
      dateLabel: '25 January',
      destinationLabel: 'Nani\'s village, the last station on Nana\'s route',
      fragments: [],
    },
    previews: {
      day2: { beats: [...GENERIC_PREVIEW_BEATS.day2] },
      day7: { beats: [...GENERIC_PREVIEW_BEATS.day7] },
      jan25: { beats: [...GENERIC_PREVIEW_BEATS.jan25] },
    },
  };
}

const STATE_LABEL: Record<LadderStage, string> = {
  heard: 'Heard',
  recognised: 'Recognised',
  borrowed: 'Borrowed',
  bent: 'Bent to fit',
  used: 'Used for real',
  carried: 'Carried to someone new',
  kept: 'Kept — still there another day',
};

const REGISTER_LABEL: Record<DiaryRegister, string> = {
  elder: 'With an elder',
  peer: 'With a peer',
  child: 'With a child',
};

function esc(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Singleton: diary sits above logbook (z 113 vs 112); a second mount
// closes the first instead of stacking two backdrops / two Escapes.
let activeClose: (() => void) | null = null;

/**
 * Mount Nana's diary into `container`. Returns a handle; the coordinator
 * owns persistence and scene replay via DiaryOptions callbacks.
 */
export function renderDiary(
  container: HTMLElement,
  data: DiaryData,
  opts: DiaryOptions = {},
): DiaryHandle {
  activeClose?.();
  let current: DiaryData = mergeDiaryData(data, data);
  let page: DiaryPage = opts.initialPage ?? 'ledger';
  let preview: PreviewWhich | null = null;
  let editingId: string | null = null;
  let editNote: string | null = null;
  let confirmingDeleteId: string | null = null;
  let pendingRefresh: DiaryData | null = null;
  let closed = false;
  const animatedStamps = new Set<string>();
  const previouslyFocused =
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

  const backdrop = document.createElement('div');
  backdrop.className = 'sve-di-backdrop';
  backdrop.dataset.sveDiary = 'true';

  const cleanup = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    if (activeClose === cleanup) activeClose = null;
    opts.onClose?.();
    previouslyFocused?.focus?.();
  };
  activeClose = cleanup;

  const focusables = (): HTMLElement[] =>
    Array.from(
      backdrop.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea, [tabindex="-1"]',
      ),
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (preview) {
        const which = preview;
        preview = null;
        render(`[data-di-preview="${which}"]`);
      } else {
        cleanup();
      }
      return;
    }
    if (ev.key === 'Tab') {
      // Focus trap: aria-modal must mean it.
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    }
  };
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) cleanup();
  });
  document.addEventListener('keydown', onKeyDown);

  const speakBtn = (text: string, lang: LangCode): string =>
    opts.onSpeak
      ? `<button type="button" class="sve-di-speak" data-di-speak="${esc(text)}" data-di-speak-lang="${esc(lang)}" aria-label="Hear it said: ${esc(text)}">▶ Hear it</button>`
      : '';

  const firstProofCard = (): string => {
    const fp = current.firstProof;
    if (!fp) return '';
    return `
      <article class="sve-di-card sve-di-first">
        <span class="sve-di-lang">Entry № 1 · ${esc(fp.language)}</span>
        <p class="sve-di-cando">${esc(fp.headline)}</p>
        <div class="sve-di-said">
          <span class="sve-di-said-label">You actually said — to ${esc(fp.withWhom)}</span>
          <p class="sve-di-said-text">${esc(fp.sentence)}</p>
          ${fp.roman ? `<span class="sve-di-roman">${esc(fp.roman)}</span>` : ''}
          <p class="sve-di-gist">“${esc(fp.gist)}”</p>
        </div>
        <p class="sve-di-landed">Borrowed, not kept yet — and already yours to carry again.</p>
        ${fp.whenLabel ? `<div class="sve-di-meta"><span>${esc(fp.whenLabel)}</span></div>` : ''}
        ${speakBtn(fp.sentence, fp.lang)}
      </article>`;
  };

  const renderLedger = (): string => {
    const fpDup =
      current.firstProof &&
      current.ledger.some(
        (e) => e.id === current.firstProof!.id || e.amitSentence.trim() === current.firstProof!.sentence.trim(),
      );
    if (!current.ledger.length && !current.firstProof) {
      return `<p class="sve-di-lede">No sentences carried yet. The first one is already
        waiting somewhere in this compartment — someone is hoping you'll ask.</p>
        <div class="sve-di-empty">This page fills with the actual sentences you produce,
        in your own words, wobbles and all.</div>`;
    }
    return `
      <p class="sve-di-lede">Every sentence you carried across the compartment —
        <strong>in the words you actually produced</strong>, not the words you meant to.
        Nana kept a ledger like this for forty years of platforms.</p>
      ${fpDup ? '' : firstProofCard()}
      ${current.ledger
        .map(
          (e) => `
        <article class="sve-di-card">
          <div class="sve-di-route">
            <span>${esc(e.fromName)}</span><span class="sve-di-lang">${esc(e.fromLanguage)}</span>
            <span class="sve-di-arrow" aria-hidden="true">⟶</span>
            <span>${esc(e.toName)}</span><span class="sve-di-lang">${esc(e.toLanguage)}</span>
            ${e.direction === 'reply-carried' ? '<span class="sve-di-lang">the reply, carried back</span>' : ''}
          </div>
          <p class="sve-di-intent">What it had to do: ${esc(e.intent)}</p>
          <div class="sve-di-said">
            <span class="sve-di-said-label">You actually said</span>
            <p class="sve-di-said-text">${esc(e.amitSentence)}</p>
            ${e.amitSentenceRoman ? `<span class="sve-di-roman">${esc(e.amitSentenceRoman)}</span>` : ''}
            <p class="sve-di-gist">“${esc(e.gist)}”</p>
          </div>
          <p class="sve-di-landed">${esc(e.landedAs)}</p>
          <div class="sve-di-meta"><span>${esc(e.station)}</span><span>${esc(e.whenLabel)}</span></div>
          ${speakBtn(e.amitSentence, e.toLang)}
        </article>`,
        )
        .join('')}`;
  };

  const renderStamps = (): string => {
    const anyEarned = current.stamps.some(isStampEarned);
    const stampCards = current.stamps
      .map((s) => {
        const earned = isStampEarned(s);
        const isNew = earned && !animatedStamps.has(s.id);
        if (earned) animatedStamps.add(s.id);
        // Most recent evidence per register; missing registers are one
        // quiet invitation line, never per-row checklist debt.
        const rows = REGISTERS.map((reg) => {
          const evs = s.evidence.filter((x) => x.register === reg);
          const ev = evs[evs.length - 1];
          return ev
            ? `<li><span class="sve-di-reg">${REGISTER_LABEL[reg]} · ${esc(ev.withWhom)}</span>
                 “${esc(ev.sentence)}” <span class="sve-di-roman">— ${esc(ev.sceneLabel)}${ev.unaided ? '' : ' · with help, fondly'}</span>
                 ${speakBtn(ev.sentence, s.lang)}</li>`
            : '';
        }).join('');
        const missing = REGISTERS.filter(
          (reg) =>
            !s.evidence.some((x) => x.register === reg && isValidEvidence(x, s.lang)),
        );
        const missingLine =
          !earned && missing.length
            ? `<p class="sve-di-quiet">Still to meet: ${missing
                .map((r) => (r === 'elder' ? 'an elder' : r === 'peer' ? 'a peer' : 'a child'))
                .join(', ')} — the train keeps providing all three. No hurry.</p>`
            : '';
        return `
        <article class="sve-di-card sve-di-stamp">
          <h3 class="sve-di-skill">${esc(s.skill)}</h3>
          <span class="sve-di-lang">${esc(s.language)}</span>
          ${rows ? `<ul class="sve-di-ev">${rows}</ul>` : ''}
          ${missingLine}
          <p class="sve-di-nana">Nana wrote on this page: “${esc(s.nanaLine)}”</p>
          ${
            earned
              ? `<div class="sve-di-stamp-mark${isNew ? ' sve-di-stamp-mark--new' : ''}" aria-label="Stamped in Nana's hand">Stamped<br/>in Nana's<br/>hand</div>
                 <p class="sve-di-meta"><span>Three ages heard it. This stamp stays — stamps are never taken back.</span></p>`
              : ''
          }
        </article>`;
      })
      .join('');
    const firstEvidence =
      !anyEarned && current.firstProof
        ? `<article class="sve-di-card sve-di-first">
             <span class="sve-di-lang">First evidence · ${esc(current.firstProof.language)}</span>
             <p class="sve-di-cando">${esc(current.firstProof.headline)}</p>
             <p class="sve-di-prov">“${esc(current.firstProof.sentence)}” — said to
               ${esc(current.firstProof.withWhom)}, without English. One register,
               honestly earned. Elders and children will find you; they always do on this train.</p>
           </article>`
        : '';
    return `
      <p class="sve-di-lede">One register can be luck. <strong>Three ages — elder, peer,
        child — is a skill.</strong> That is the only way a page in this diary gets stamped.</p>
      ${firstEvidence}
      <div class="sve-di-grid">${stampCards || '<div class="sve-di-empty">No stamp pages started yet — the first evidence above is how every page begins.</div>'}</div>
      ${current.canDos.length ? '<p class="sve-di-quiet">What you can do now lives on the Can-Dos tab — each one tied to a scene you can still picture.</p>' : ''}`;
  };


  const renderCanDos = (): string => {
    if (!current.canDos.length) {
      return `<p class="sve-di-lede"><strong>What you can do now</strong> — nothing claimed before it is proved.</p>
        <div class="sve-di-empty">Can-dos appear here only after you have actually done the thing, with a real person, in their language. No levels, no percentages.</div>`;
    }
    return `<p class="sve-di-lede"><strong>What you can do now</strong> — each one tied to a
           scene you can still picture, not a level number.</p>
         <div class="sve-di-grid">${current.canDos
           .map(
             (c) => `
           <article class="sve-di-card">
             <p class="sve-di-cando">${esc(c.statement)}</p>
             <span class="sve-di-lang">${esc(c.language)}</span>
             <p class="sve-di-prov">Proved when you said: <b>“${esc(c.phraseUsed)}”</b></p>
             <div class="sve-di-meta"><span>${esc(c.whenLabel)}</span></div>
             ${speakBtn(c.phraseUsed, c.lang)}
             ${
               opts.onOpenScene
                 ? `<button type="button" class="sve-di-scene" data-di-scene="${esc(c.sceneId)}">↩ Remember: ${esc(c.sceneLabel)}</button>`
                 : `<p class="sve-di-prov">Remember: <b>${esc(c.sceneLabel)}</b></p>`
             }
           </article>`,
           )
           .join('')}</div>`
;
  };

  /** Heard → Kept ladder: where this phrase honestly stands today. */
  const phraseLadder = (state: LadderStage): string => {
    const at = LADDER_STAGES.indexOf(state);
    const short: Record<LadderStage, string> = {
      heard: 'Heard', recognised: 'Known', borrowed: 'Borrowed', bent: 'Bent',
      used: 'Used', carried: 'Carried', kept: 'Kept',
    };
    return `<div class="sve-di-ladder" role="img"
        aria-label="Phrase ladder: ${STATE_LABEL[state]} — step ${at + 1} of ${LADDER_STAGES.length}, from Heard to Kept">
        <ol class="sve-di-ladder-track" aria-hidden="true">
          ${LADDER_STAGES.map((stage, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}">
            <span class="sve-di-ladder-dot"></span>
            <span class="sve-di-ladder-name">${short[stage]}</span></li>`).join('')}
        </ol>
      </div>`;
  };

  const renderPhrases = (): string => {
    if (!current.phrases.length) {
      return `<div class="sve-di-empty">Phrases you pick up will be kept here with the
        name of the person who gave each one to you.</div>`;
    }
    return `
      <p class="sve-di-lede">Phrases are keepsakes here, each with <strong>who gave it and
        where</strong>. Nothing is ever marked finished — a phrase is kept by being
        needed again, on another day, by another person. The ladder under each
        phrase — <strong>Heard → Kept</strong> — shows only where it stands today.</p>
      <div class="sve-di-grid">${current.phrases
        .map(
          (p) => `
        <article class="sve-di-card">
          <p class="sve-di-phrase">${esc(p.phrase)}</p>
          ${p.roman ? `<span class="sve-di-roman">${esc(p.roman)}</span>` : ''}
          <p class="sve-di-gist">“${esc(p.meaning)}” · ${esc(p.language)}</p>
          <span class="sve-di-state">${STATE_LABEL[p.state]}</span>
          ${phraseLadder(p.state)}
          <p class="sve-di-prov">Learned from <b>${esc(p.learnedFrom)}</b> — ${esc(p.learnedScene)}.</p>
          ${p.lastUsedWith ? `<p class="sve-di-prov">Last needed by <b>${esc(p.lastUsedWith)}</b>.</p>` : ''}
          ${p.registerNote ? `<p class="sve-di-prov"><i>${esc(p.registerNote)}</i></p>` : ''}
          ${speakBtn(p.phrase, p.lang)}
        </article>`,
        )
        .join('')}</div>`;
  };

  const renderRemembered = (): string => {
    const canEdit = Boolean(opts.onEditMemory);
    const canDelete = Boolean(opts.onDeleteMemory);
    const rows = current.remembered.length
      ? current.remembered
          .map((m) => {
            if (editingId === m.id && canEdit) {
              return `
              <article class="sve-di-card">
                <p class="sve-di-prov"><b>${esc(m.npcName)}</b> remembers:</p>
                <textarea class="sve-di-mem-input" data-di-mem-input="${esc(m.id)}"
                  aria-label="Edit what ${esc(m.npcName)} remembers">${esc(m.fact)}</textarea>
                ${editNote ? `<p class="sve-di-quiet" role="status">${esc(editNote)}</p>` : ''}
                <div class="sve-di-mem-actions">
                  <button type="button" class="sve-di-small" data-di-mem-save="${esc(m.id)}">Keep it this way</button>
                  <button type="button" class="sve-di-small" data-di-mem-cancel>Leave as it was</button>
                </div>
              </article>`;
            }
            const actions =
              canEdit || canDelete
                ? `<div class="sve-di-mem-actions">
                  ${canEdit ? `<button type="button" class="sve-di-small" data-di-mem-edit="${esc(m.id)}">Edit</button>` : ''}
                  ${
                    canDelete
                      ? confirmingDeleteId === m.id
                        ? `<button type="button" class="sve-di-small sve-di-small--danger" data-di-mem-delete="${esc(m.id)}">Yes, let them forget</button>
                           <button type="button" class="sve-di-small" data-di-mem-cancel>Keep it</button>`
                        : `<button type="button" class="sve-di-small" data-di-mem-ask-delete="${esc(m.id)}">Forget this</button>`
                      : ''
                  }
                </div>`
                : '';
            return `
            <article class="sve-di-card">
              <div class="sve-di-mem-row">
                <div>
                  <p class="sve-di-mem-fact"><b>${esc(m.npcName)}</b> remembers: ${esc(m.fact)}</p>
                  <p class="sve-di-mem-src">${esc(m.sourceLabel)}</p>
                </div>
                ${actions}
              </div>
            </article>`;
          })
          .join('')
      : `<div class="sve-di-empty">Nobody is holding anything about you yet.
           When they do, it will be written here first — nothing is remembered
           about you that you cannot read${canEdit ? ', change' : ''}${canDelete ? ', or ask them to forget' : ''}.</div>`;
    return `
      <p class="sve-di-lede"><strong>What they remember about you.</strong> Only things
        said out loud on this train, written here where you can see them.${
          canEdit ? ' Edit anything that isn\'t right.' : ''
        }${canDelete ? ' Ask them to forget anything at all.' : ''}</p>
      ${rows}`;
  };

  const renderBaatein = (): string => {
    if (!current.baatein.length) {
      return `<p class="sve-di-lede">Every sentence found its person today.
        The train is quiet, in the good way.</p>
        <div class="sve-di-empty">When a station arrives before a sentence does,
        it will wait on this page — patiently, and changed a little by the wait.</div>`;
    }
    return `
      <p class="sve-di-lede">Some stations arrive before the sentence does.
        <strong>Nothing here is lost, and nobody is keeping score.</strong>
        These baatein are simply still travelling — they return on a future
        journey, a little changed, the way real unsaid things do.</p>
      ${current.baatein
        .map(
          (b) => `
        <article class="sve-di-card sve-di-baat">
          <p class="sve-di-baat-wait">${esc(b.ownerName)} is still hoping to tell
            ${esc(b.meantFor)}:</p>
          <p class="sve-di-intent">“${esc(b.waitingToSay)}”</p>
          <div class="sve-di-route"><span class="sve-di-lang">${esc(b.language)}</span>
            <span class="sve-di-meta">Kept safe since ${esc(b.keptSinceStation)} — the train ran out of track, not you out of heart.</span></div>
          <p class="sve-di-prov">${esc(b.returnsAs)}</p>
          ${
            opts.onOpenBaat
              ? `<button type="button" class="sve-di-scene" data-di-baat="${esc(b.id)}">Carry this baat when it returns</button>`
              : ''
          }
        </article>`,
        )
        .join('')}`;
  };

  const renderPromise = (): string => {
    const frags = current.promise.fragments;
    const anyLit = frags.some((f) => f.understood);
    return `
      <div class="sve-di-promise-head">
        <span class="sve-di-eyebrow sve-di-promise-eyebrow">The appointment you chose</span>
        <p class="sve-di-promise-date">${esc(current.promise.dateLabel)}</p>
        <p class="sve-di-lede sve-di-promise-lede">${esc(current.promise.destinationLabel)}.
          Nani's voicemail, heard whole at last — then answered in your own voice.
          ${
            anyLit
              ? 'Some fragments are clear already. The rest are not hiding from you; you just haven\'t met the people who\'ll teach you those words yet.'
              : 'The fragments are still just music — until the people on this train teach you their words, one by one.'
          }</p>
      </div>
      <div class="sve-di-frags">
        ${frags
          .map((f) =>
            f.understood
              ? `<div class="sve-di-frag sve-di-frag--lit">
                   <p class="sve-di-frag-text">${esc(f.text)}</p>
                   ${f.roman ? `<span class="sve-di-roman">${esc(f.roman)} · ${esc(f.language)}</span>` : ''}
                   ${f.meaning ? `<p class="sve-di-frag-meaning">“${esc(f.meaning)}”</p>` : ''}
                   ${f.unlockedBy ? `<p class="sve-di-frag-note">Became clear ${esc(f.unlockedBy)}.</p>` : ''}
                   ${speakBtn(f.text, f.lang)}
                 </div>`
              : `<div class="sve-di-frag sve-di-frag--dim" aria-label="A fragment in ${esc(f.language)}, not yet understood">
                   <p class="sve-di-frag-blocks" aria-hidden="true">${esc(redactFragmentText(f.text))}</p>
                   <p class="sve-di-frag-note">${esc(f.language)} — still just music, for now. Someone on this train speaks it.</p>
                 </div>`,
          )
          .join('')}
      </div>`;
  };

  const PREVIEW_COPY: Record<PreviewWhich, { title: string; banner: string }> = {
    day2: {
      title: 'Preview: tomorrow on this train',
      banner:
        'Simulated return — phrases like yours, remembered by people like these. Beats naming your people come from today\'s real diary; the rest are generic. This does not claim you came back.',
    },
    day7: {
      title: 'Preview: a week of journeys later',
      banner:
        'Simulated return — phrases like yours, remembered by people like these. Beats naming your people come from today\'s real diary; the rest are generic. The real week is earned one real journey at a time.',
    },
    jan25: {
      title: 'Preview: 25 January, Nani\'s village',
      banner:
        'Simulated arrival — phrases like yours, remembered by people like these. This preview borrows the ending so you can see where the train is going; the real one waits for the real day.',
    },
  };

  const renderPreview = (which: PreviewWhich): string => {
    const copy = PREVIEW_COPY[which];
    const beats = previewBeatsFor(current, which);
    return `
      <div class="sve-di-preview-banner" role="note">
        <h3>${esc(copy.title)}</h3>
        <p>${esc(copy.banner)}</p>
      </div>
      <ul class="sve-di-beats">${beats.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      <button type="button" class="sve-di-scene" data-di-preview-back>↩ Back to today's diary</button>`;
  };

  // Count badges only where the number is an achievement, only when
  // non-zero, and never on demo pages. Baatein, promise, and remembered
  // carry NO badge: waiting/surveillance counts read as queues to clear.
  const PAGES: Array<{ id: DiaryPage; label: string; count?: () => number }> = [
    { id: 'ledger', label: 'Ledger', count: () => carriedCount(current) },
    { id: 'stamps', label: 'Stamps', count: () => current.stamps.filter(isStampEarned).length },
    { id: 'candos', label: 'Can-Dos', count: () => current.canDos.length },
    { id: 'phrases', label: 'Phrases & People', count: () => current.phrases.length },
    { id: 'remembered', label: 'They Remember' },
    { id: 'baatein', label: 'Adhuri Baatein' },
    { id: 'promise', label: '25 January' },
  ];

  const FOCUS_ATTRS = [
    'data-di-page',
    'data-di-preview',
    'data-di-close',
    'data-di-preview-back',
    'data-di-mem-edit',
    'data-di-mem-save',
    'data-di-mem-ask-delete',
    'data-di-mem-delete',
    'data-di-mem-cancel',
    'data-di-scene',
    'data-di-baat',
    'data-di-speak',
  ];

  function captureFocusSelector(): string | null {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !backdrop.contains(el)) return null;
    for (const attr of FOCUS_ATTRS) {
      const value = el.getAttribute(attr);
      if (value !== null) {
        return `[${attr}="${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
      }
    }
    return null;
  }

  function render(focusSelector?: string | null): void {
    const preserve = focusSelector === undefined ? captureFocusSelector() : focusSelector;
    const proof = proofSummary(current);
    const previewUnlocked = isPreviewUnlocked(current);
    const body = preview
      ? renderPreview(preview)
      : page === 'ledger'
        ? renderLedger()
        : page === 'stamps'
          ? renderStamps()
          : page === 'candos'
            ? renderCanDos()
          : page === 'phrases'
            ? renderPhrases()
            : page === 'remembered'
              ? renderRemembered()
              : page === 'baatein'
                ? renderBaatein()
                : renderPromise();

    backdrop.innerHTML = `
      <div class="sve-di-book" role="dialog" aria-modal="true" aria-label="Nana's diary">
        <header class="sve-di-head">
          <div>
            <span class="sve-di-eyebrow">Nana's diary · kept by you now</span>
            <h2 class="sve-di-title" tabindex="-1" data-di-heading>Sentences carried, people kept</h2>
            <span class="sve-di-sub">${esc(current.journeyLabel)}</span>
          </div>
          ${
            opts.onClose
              ? '<button type="button" class="sve-di-close" data-di-close aria-label="Close diary">✕</button>'
              : ''
          }
        </header>
        ${
          current.isSeed
            ? `<div class="sve-di-demo" role="note">
                 <b>Sample pages — demo only</b>
                 <span>These are sample pages from another route, not your journey.
                 Nothing here is proof you earned; your real diary starts with your first carried sentence.</span>
               </div>`
            : `<div class="sve-di-proof" aria-label="Journey so far">
                 ${proof.map((line) => `<span>${esc(line)}</span>`).join('<span aria-hidden="true">·</span>')}
               </div>`
        }
        <nav class="sve-di-tabs" role="tablist" aria-label="Diary pages">
          ${PAGES.map((p) => {
            const n = !current.isSeed && p.count ? p.count() : 0;
            return `<button type="button" role="tab" id="sve-di-tab-${p.id}" class="sve-di-tab" data-di-page="${p.id}"
              aria-controls="sve-di-panel" aria-selected="${!preview && page === p.id}">${p.label}${
                n > 0 ? ` <span class="sve-di-tab-count">${n}</span>` : ''
              }</button>`;
          }).join('')}
        </nav>
        <div class="sve-di-body" role="tabpanel" id="sve-di-panel"
          aria-labelledby="sve-di-tab-${preview ? page : page}">${body}</div>
        <div class="sve-di-preview-bar">
          ${
            previewUnlocked
              ? `<span>See where this train goes — honest previews, one tap:</span>
                 <button type="button" class="sve-di-preview-btn" data-di-preview="day2">Preview: tomorrow</button>
                 <button type="button" class="sve-di-preview-btn" data-di-preview="day7">Preview: day 7</button>
                 <button type="button" class="sve-di-preview-btn" data-di-preview="jan25">Preview: 25 Jan</button>`
              : `<span>Previews of tomorrow open after your first carried sentence — a return is only honest once there's a journey to return from.</span>`
          }
        </div>
        <div class="sve-di-foot">The train will be here tomorrow. So will they.${
          current.isSeed ? ' · Demo pages — your real journeys will write over these.' : ''
        }</div>
      </div>`;

    backdrop.querySelector('[data-di-close]')?.addEventListener('click', cleanup);
    const tabBtns = Array.from(backdrop.querySelectorAll<HTMLButtonElement>('[data-di-page]'));
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        page = btn.dataset.diPage as DiaryPage;
        preview = null;
        editingId = null;
        editNote = null;
        confirmingDeleteId = null;
        render(`[data-di-page="${page}"]`);
      });
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          const dir = ev.key === 'ArrowRight' ? 1 : -1;
          const target = tabBtns[(idx + dir + tabBtns.length) % tabBtns.length];
          target?.click();
        }
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-preview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        preview = btn.dataset.diPreview as PreviewWhich;
        opts.onPreview?.(preview);
        render(`[data-di-preview="${preview}"]`);
        backdrop.querySelector<HTMLElement>('.sve-di-body')?.scrollTo({ top: 0 });
      });
    });
    backdrop.querySelector('[data-di-preview-back]')?.addEventListener('click', () => {
      const which = preview;
      preview = null;
      render(which ? `[data-di-preview="${which}"]` : null);
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-speak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.diSpeak) {
          opts.onSpeak?.(btn.dataset.diSpeak, (btn.dataset.diSpeakLang ?? 'en-IN') as LangCode);
        }
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.diScene) opts.onOpenScene?.(btn.dataset.diScene);
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-baat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.diBaat) opts.onOpenBaat?.(btn.dataset.diBaat);
      });
    });

    const endEdit = () => {
      editingId = null;
      editNote = null;
      if (pendingRefresh) {
        current = mergeDiaryData(current, pendingRefresh);
        pendingRefresh = null;
      }
    };
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-mem-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingId = btn.dataset.diMemEdit ?? null;
        editNote = null;
        confirmingDeleteId = null;
        render('[data-di-mem-input]');
        const input = backdrop.querySelector<HTMLTextAreaElement>('[data-di-mem-input]');
        input?.setSelectionRange(input.value.length, input.value.length);
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-mem-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.diMemSave;
        const input = backdrop.querySelector<HTMLTextAreaElement>('[data-di-mem-input]');
        if (!id || !input) return;
        const text = input.value.trim();
        if (!text) {
          editNote = 'Left unchanged — an empty memory would be a lie either way. Write something, or leave it as it was.';
          render('[data-di-mem-input]');
          return;
        }
        const fact = current.remembered.find((m) => m.id === id);
        if (fact) fact.fact = text;
        opts.onEditMemory?.(id, text);
        endEdit();
        render(`[data-di-mem-edit="${id}"]`);
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-mem-ask-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        confirmingDeleteId = btn.dataset.diMemAskDelete ?? null;
        render(confirmingDeleteId ? `[data-di-mem-delete="${confirmingDeleteId}"]` : null);
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-mem-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.diMemDelete;
        if (!id) return;
        current = { ...current, remembered: current.remembered.filter((m) => m.id !== id) };
        confirmingDeleteId = null;
        opts.onDeleteMemory?.(id);
        render('[data-di-page="remembered"]');
      });
    });
    backdrop.querySelectorAll<HTMLButtonElement>('[data-di-mem-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wasEditing = editingId;
        confirmingDeleteId = null;
        endEdit();
        render(wasEditing ? `[data-di-mem-edit="${wasEditing}"]` : '[data-di-page="remembered"]');
      });
    });

    if (preserve) {
      backdrop.querySelector<HTMLElement>(preserve)?.focus();
    }
  }

  container.appendChild(backdrop);
  render(null);
  // Initial focus inside the modal (close button, else heading).
  (backdrop.querySelector<HTMLElement>('[data-di-close]') ??
    backdrop.querySelector<HTMLElement>('[data-di-heading]'))?.focus();

  return {
    close: cleanup,
    setPage: (next: DiaryPage) => {
      page = next;
      preview = null;
      if (!closed) render(`[data-di-page="${next}"]`);
    },
    refresh: (next: DiaryData) => {
      if (closed) return;
      if (editingId) {
        // Never silently discard an in-progress memory edit.
        pendingRefresh = next;
        return;
      }
      current = mergeDiaryData(current, next);
      if (confirmingDeleteId && !current.remembered.some((m) => m.id === confirmingDeleteId)) {
        confirmingDeleteId = null;
      }
      render();
    },
  };
}

/**
 * DEV-ONLY demo fixture — same shape the coordinator builds from live
 * relay/ladder/memory state. Renders under a large SAMPLE PAGES banner
 * with proof counts suppressed; never wire into a real/judge session.
 * Delete once the coordinator builds DiaryData from live state.
 * (Sample Marathi-leg pages; the shipped route content is Kannada —
 * another reason this fixture must never pose as a player's diary.)
 */
export function seedDiaryData(): DiaryData {
  return {
    isSeed: true,
    journeyLabel: 'DEMO · Sample Marathi-leg pages · not your journey',
    ledger: [
      {
        id: 'relay-window-seat',
        fromName: 'Chintu (7), aisle seat',
        toName: 'Kaka at the window',
        fromLanguage: 'Marathi',
        fromLang: 'mr-IN',
        toLanguage: 'Marathi',
        toLang: 'mr-IN',
        intent: 'Ask for the window seat — properly, the way elders are asked.',
        amitSentence: 'काका, खिडकीजवळची जागा मिळेल का? लहान मुलाला बाहेर बघायचंय.',
        amitSentenceRoman: 'Kākā, khiḍkījavḷchī jāgā miḷel kā? Lahān mulālā bāher baghāychay.',
        gist: 'Uncle, could we have the window seat? The little one wants to watch outside.',
        station: 'Between Pune and Daund',
        whenLabel: 'First evening',
        landedAs: 'Kaka moved before the sentence even finished — then taught Chintu the names of every signal post.',
      },
      {
        id: 'relay-tiffin-apology',
        fromName: 'Meena Aunty, S2 berth 14',
        toName: 'Her son, two coaches away',
        fromLanguage: 'Marathi',
        fromLang: 'mr-IN',
        toLanguage: 'Hindi',
        toLang: 'hi-IN',
        intent: 'An apology that must not sound like one — a mother\'s, carried in a tiffin.',
        amitSentence: 'माँ ने डबा भेजा है। बोलीं, गुस्सा बाद में, पहले खाना।',
        amitSentenceRoman: 'Mā̃ ne ḍabbā bhejā hai. Bolī̃, gussā bād mẽ, pahle khānā.',
        gist: 'Mother sent the tiffin. She said: anger later, food first.',
        station: 'Before Nagpur',
        whenLabel: 'First evening',
        landedAs: 'He ate two puris standing up, then asked you to carry something back.',
      },
      {
        id: 'relay-tiffin-reply',
        fromName: 'Her son',
        toName: 'Meena Aunty',
        fromLanguage: 'Hindi',
        fromLang: 'hi-IN',
        toLanguage: 'Marathi',
        toLang: 'mr-IN',
        intent: 'The reply, carried back — pride, softening.',
        amitSentence: 'आई, डबा मिळाला. उद्या मी फोन करतो.',
        amitSentenceRoman: 'Āī, ḍabbā miḷālā. Udyā mī phon karto.',
        gist: 'Mother, the tiffin reached me. Tomorrow I will call.',
        station: 'Before Nagpur',
        whenLabel: 'First evening',
        landedAs: 'Aunty nodded once, very hard, and fed you the last ladoo like it was nothing.',
        direction: 'reply-carried',
      },
    ],
    stamps: [
      {
        id: 'stamp-ask-kindly',
        skill: 'Ask for something kindly — at any age',
        language: 'Marathi',
        lang: 'mr-IN',
        nanaLine: 'Beta, tone is half the language. You are learning the half that matters.',
        evidence: [
          {
            register: 'elder',
            withWhom: 'Kaka at the window',
            sentence: 'काका, खिडकीजवळची जागा मिळेल का?',
            sceneLabel: 'the window-seat relay',
            lang: 'mr-IN',
            unaided: true,
          },
          {
            register: 'peer',
            withWhom: 'Arif, the chai seller',
            sentence: 'भाऊ, एक चहा देशील का? साखर कमी.',
            sceneLabel: 'chai, second round, no English',
            lang: 'mr-IN',
            unaided: true,
          },
          {
            register: 'child',
            withWhom: 'Chintu (7)',
            sentence: 'चिंटू, तुझं पुस्तक बघू का?',
            sceneLabel: 'the picture book with the train on the cover',
            lang: 'mr-IN',
            unaided: true,
          },
        ],
      },
      {
        id: 'stamp-food-price',
        skill: 'Buy food and handle the price, warmly',
        language: 'Marathi',
        lang: 'mr-IN',
        nanaLine: 'Haggle like family, pay like a guest.',
        evidence: [
          {
            register: 'peer',
            withWhom: 'Arif, the chai seller',
            sentence: 'चहा कितीला आहे? दहा रुपयांत होईल का?',
            sceneLabel: 'the cold chai test, passed warm',
            lang: 'mr-IN',
            unaided: true,
          },
          {
            register: 'elder',
            withWhom: 'Meena Aunty',
            // मावशी = aunty (respectful); refusing tiffin money, as the
            // scene note says — not आजी (grandmother), not chai money.
            sentence: 'मावशी, पैसे नकोत. डबा प्रेमाने दिला, प्रेमाने घेतला.',
            sceneLabel: 'refusing payment for the tiffin, third refusal choreography',
            lang: 'mr-IN',
            unaided: true,
          },
        ],
      },
    ],
    canDos: [
      {
        id: 'cando-chai',
        statement: 'I can buy chai and handle the price — with someone new.',
        language: 'Marathi',
        lang: 'mr-IN',
        sceneId: 'scene-cold-chai-test',
        sceneLabel: 'Arif, the second chai, no English anywhere',
        phraseUsed: 'एक कटिंग चहा द्या ना, साखर कमी ठेवा.',
        whenLabel: 'First evening',
      },
      {
        id: 'cando-apology',
        statement: 'I can carry an apology so it lands as love, not surrender.',
        language: 'Hindi · carried from Marathi',
        lang: 'hi-IN',
        sceneId: 'scene-tiffin-apology',
        sceneLabel: 'Meena Aunty\'s tiffin, two coaches of pride',
        phraseUsed: 'माँ ने डबा भेजा है। गुस्सा बाद में, पहले खाना।',
        whenLabel: 'First evening',
      },
      {
        id: 'cando-window',
        statement: 'I can ask an elder for a favour without sounding like a form.',
        language: 'Marathi',
        lang: 'mr-IN',
        sceneId: 'scene-window-seat',
        sceneLabel: 'Kaka, Chintu, and the signal posts',
        phraseUsed: 'काका, खिडकीजवळची जागा मिळेल का?',
        whenLabel: 'First evening',
      },
    ],
    phrases: [
      {
        id: 'phrase-window',
        phrase: 'खिडकीजवळची जागा मिळेल का?',
        roman: 'Khiḍkījavḷchī jāgā miḷel kā?',
        meaning: 'Could I have the window seat?',
        language: 'Marathi',
        lang: 'mr-IN',
        state: 'carried',
        learnedFrom: 'Chintu\'s mother',
        learnedScene: 'she whispered the polite version so Kaka would say yes',
        lastUsedWith: 'Kaka at the window',
        registerNote: 'The मिळेल का ending is what makes it a request, not a demand. Keep it for elders.',
      },
      {
        id: 'phrase-chai',
        phrase: 'एक चहा देशील का? साखर कमी.',
        roman: 'Ek chahā deshīl kā? Sākhar kamī.',
        meaning: 'One chai, please — less sugar.',
        language: 'Marathi',
        lang: 'mr-IN',
        state: 'used',
        learnedFrom: 'Arif, the chai seller',
        learnedScene: 'he corrected you twice, fondly, like an uncle with a kettle',
        lastUsedWith: 'Arif, second round, unaided',
        registerNote: 'देशील is for peers. For an elder, द्याल का — same chai, more respect.',
      },
      {
        id: 'phrase-listening',
        phrase: 'मी ऐकतोय. सांगा.',
        roman: 'Mī aiktoy. Sāṅgā.',
        meaning: 'I am listening. Tell me.',
        language: 'Marathi',
        lang: 'mr-IN',
        state: 'borrowed',
        learnedFrom: 'Rafiuddin the TT',
        learnedScene: 'he said it is the only sentence Nana ever really needed',
        registerNote: 'Say it, then actually stop talking. The pause is part of the phrase.',
      },
    ],
    remembered: [
      {
        id: 'mem-arif-sugar',
        npcName: 'Arif, the chai seller',
        fact: 'Your chai takes less sugar, and you ask in Marathi now.',
        sourceLabel: 'From the second chai, first evening.',
      },
      {
        id: 'mem-meera-english-babu',
        npcName: 'Meera',
        fact: 'You used to answer your Nani in English. You are trying to fix that, one coach at a time.',
        sourceLabel: 'Told to her yourself, between Daund and Manmad.',
      },
      {
        id: 'mem-rafi-nana',
        npcName: 'Rafiuddin the TT',
        fact: 'You are Nana\'s grandson, travelling the route Nana announced for forty years.',
        sourceLabel: 'Recognised the surname on the chart, first evening.',
      },
    ],
    baatein: [
      {
        id: 'baat-two-owners',
        ownerName: 'The stationmaster\'s widow, S2 berth 22',
        meantFor: 'Her brother-in-law, who boards at Itarsi',
        language: 'Marathi',
        lang: 'mr-IN',
        waitingToSay:
          'The house keys are hers to give, not his to take — and she has already decided to give them, if he asks like family.',
        keptSinceStation: 'Nagpur, where the train left before she found the words',
        returnsAs:
          'She boards again on the return leg, keys wrapped in a handkerchief. The sentence will be shorter by then, and kinder.',
      },
    ],
    promise: {
      dateLabel: '25 January',
      destinationLabel: 'Nani\'s village, the last station on Nana\'s route',
      fragments: [
        {
          id: 'frag-khana',
          text: 'बेटा… खाना खाया?',
          roman: 'Beṭā… khānā khāyā?',
          language: 'Hindi',
          lang: 'hi-IN',
          understood: true,
          meaning: 'Beta… have you eaten?',
          unlockedBy: 'after Meena Aunty\'s tiffin — of course that was the first thing she asked',
        },
        {
          id: 'frag-chai',
          text: 'रफीला सांग, चहा थंड झाला.',
          roman: 'Rafīlā sāṅg, chahā thaṇḍa jhālā.',
          language: 'Marathi',
          lang: 'mr-IN',
          understood: true,
          meaning: 'Tell Rafi, the chai has gone cold.',
          unlockedBy: 'after Arif taught you how to ask for a fresh one',
        },
        {
          id: 'frag-salaam',
          text: 'अण्णाला माझा सलाम.',
          roman: 'Aṇṇālā mājhā salām.',
          language: 'Marathi',
          lang: 'mr-IN',
          understood: true,
          meaning: 'Give Anna my salaam.',
          unlockedBy: 'the evening you carried a greeting two coaches and it arrived warm',
        },
        {
          id: 'frag-ghar',
          text: 'घर म्हणजे जागा नाही, बेटा…',
          roman: 'Ghar mhaṇje jāgā nāhī, beṭā…',
          language: 'Marathi',
          lang: 'mr-IN',
          understood: false,
        },
        {
          id: 'frag-last',
          text: 'आता फोन ठेव. कुणाशी तरी बोल.',
          roman: 'Ātā phon ṭhev. Kuṇāshī tarī bol.',
          language: 'Marathi',
          lang: 'mr-IN',
          understood: false,
        },
      ],
    },
    // Generic conditional beats only — no named people, no asserted
    // memories. Data-driven beats are added by previewBeatsFor.
    previews: {
      day2: {
        beats: [
          ...GENERIC_PREVIEW_BEATS.day2,
          'On a real tomorrow, a dated postcard stamp could join the ledger. The seat, as always, would be kept.',
        ],
      },
      day7: {
        beats: [
          ...GENERIC_PREVIEW_BEATS.day7,
          'On a real day 7, an English-only teenager might board, earbuds in — and the compartment might look at you.',
        ],
      },
      jan25: {
        beats: [
          ...GENERIC_PREVIEW_BEATS.jan25,
          'On the real 25 January, someone might say “होईल रे. मी बसलोय ना.” to a teenager in your old seat.',
        ],
      },
    },
  };
}
