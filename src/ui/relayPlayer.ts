/**
 * RELAY PLAYER — the playable Adhuri Baat surface (Lane E, 27 Dec 2026).
 *
 * One relay leg, played end to end on the deterministic engine
 * (src/game/relayEngine.ts — rules decide, this file only performs):
 *   Listen (indirect confession; reading it is the first move)
 *   → Learn (teacher line, register note, borrowed sentence in chunks)
 *   → Carry (type romanised/native Kannada, or tap chunk chips; verdict
 *     reaction cold / cheeky / exhale / repair, coach nudge, alight clock)
 *   → Return (the reply, carried back in words and checked — never a click)
 *   → Payoff (payoff line, stamp, diary ledger callback, cliffhanger and
 *     Adda / Khidki / regular signposts spoken in-story, never menu buttons)
 *
 * Judge flow first: relay 1 (KANNADA_RELAYS[0]) is a complete ~3-minute
 * arc (its judgeFlow budget); relays 2–3 play through the same surface,
 * and relay 3's squeeze is staged as the real choice Lane B authored —
 * order / delegate / rush via planSqueeze, both legs under one shared
 * station clock. A delegated leg is recorded as delegated: its outcome
 * belongs to the delegate, so this surface invents no reaction for it
 * and awards no stamp for it.
 *
 * Honesty rules baked in:
 * - No real-time timer. The alight clock is in train-minutes and moves
 *   only when Amit speaks (engine ATTEMPT_CLOCK_MINUTES); reading,
 *   thinking and typing cost nothing, and the copy says so.
 * - Repair is never a fail: cold / cheeky / repair all stay in the
 *   conversation with a coach nudge. The only unfinished ending is the
 *   station arriving (or stepping away), which becomes an adhuri baat
 *   that waits — no guilt, no streak, no disappointed ghost (wall rule).
 * - Typed/tapped input is labelled as such. No mic is claimed; an
 *   optional onSpeak lets the coordinator voice phrases (Bulbul) when a
 *   key exists, and the button simply does not exist without it.
 * - Provenance is recorded per leg (typed / chips / mixed, repair
 *   count, verbatim utterances) and handed to onLedger/onDone, so the
 *   diary stamp ("once, with help") never claims unaided production.
 * - English alone does not carry (engine law); the carry screen says so
 *   before the player learns it the hard way.
 *
 * ── HOOK SPEC for coordinator (main.ts is coordinator-owned) ───────────
 *   import { renderRelayPlayer } from './ui/relayPlayer';
 *   import { KANNADA_RELAYS } from './content/relays';
 *   import { saveAdhuri } from './game/relayEngine';
 *
 *   let relayCleanup: (() => void) | null = null;
 *   function showRelay(index: number): void {
 *     relayCleanup?.();
 *     relayCleanup = renderRelayPlayer(app, {
 *       relay: KANNADA_RELAYS[index],
 *       // Fired exactly once per completed leg, as its payoff renders.
 *       // Persist HERE (diary adapter below); do not also call
 *       // ledgerEntryFor(session) — the entry is already built.
 *       onLedger: (entry, detail) => persistRelayLedger(entry, detail),
 *       // Fired once per leg that goes adhuri (station or step-away).
 *       onAdhuri: (record) => { saveAdhuri(localStorage, record); },
 *       // Optional: voice phrases when a key/server voice exists.
 *       // Omit → no hear-it buttons, scripted text only, zero-key safe.
 *       onSpeak: (text, lang) => speak(text, lang),
 *       // Optional: Adda/Khidki/regular signposts become buttons that
 *       // call this WITHOUT finishing the relay (open an overlay; the
 *       // player stays on the payoff). Omit → spoken dialogue cards.
 *       onSignpost: (kind) => openDepthSurface(kind),
 *       // Fired exactly once. Container is already cleared.
 *       onDone: (result) => {
 *         relayCleanup = null;
 *         if (result.action === 'next-relay') showRelay(index + 1);
 *         else boardRouteOrStartGame(); // 'ride-on' | 'adhuri-waiting'
 *       },
 *     });
 *   }
 *
 *   Diary adapter (Lane D DiaryLedgerEntry): id ← entry.stampId (or
 *   entry.relayId), fromName/toName ← detail.fromName/toName,
 *   fromLang/toLang ← detail.lang, intent ← detail.intent,
 *   amitSentence ← detail.carryUtterance (verbatim — never substitute
 *   entry.sentenceNative, which is the borrowed sentence, not Amit's),
 *   gist ← entry.diaryLine, station ← detail.station,
 *   landedAs ← detail.landedAs (receiver behaviour, not a score),
 *   canDo/stamp evidence ← entry.canDo with unaided=false unless
 *   detail.carryMode==='typed' AND detail.repairCount===0 — and even
 *   then the sentence was borrowed in Learn, so unaided stays false
 *   for triangulated-stamp purposes.
 *
 *   Language gate: relays are authored Kannada only (relay.routeId).
 *   Mount relay 1 only on the Kannada route / judge path that boards
 *   Kannada explicitly; for other chosen languages there is no authored
 *   relay yet — do not silently switch the player's language or fake
 *   one. Judge sequence: cold open → showRelay(0) → 'next-relay'
 *   offers relay 2 (Ajji) from the cliffhanger; pass
 *   hasNextRelay: index < 2 so relay 2's payoff offers relay 3 too.
 *   Cleanup: call the returned function before remounting anything
 *   into the same container. opts.startAt ('learn'|'carry') is a QA
 *   screenshot deep-link only — never wire it into a judge session;
 *   no stamp is reachable from it without speaking both legs.
 *
 * Lane 7/12 restyle (28 Dec): envelope/letter card, sender→receiver
 * seat strip, sentence chunks as postage stamps, tone meter (aim +
 * landed, guidance never a score), gold carry button. All styling in
 * src/ui/styles/relay-diary.css; markup additions only, rules untouched.
 *
 * Self-critique (builder, pre-critic): chip assembly can still exhale
 * by tapping every chunk in any order — that is scaffolded production,
 * mitigated by provenance + "with help" stamp copy, not cured; a
 * stricter build would fade chunks on a second carry. Rush is a
 * posture, not a mechanic: the checker rightly refuses to waive
 * softeners for speed, so rush changes copy and forecast, not rules —
 * named honestly on the choice card rather than faked. The return
 * screen is the densest (reply + counter-confession + carry-back +
 * chips); if judge timing slips, the counter-confession is the cut.
 * Trap chips (sir / kodu / sorry / neevu) have no gloss, so a careful
 * player can spot them by shape; they teach most when tapped, least
 * when avoided — acceptable, the typed path still reaches every
 * verdict.
 */

import type { Phrase, RegisterFeature, RegisterRequirement, Relay, ToneVerdict } from '../content/relays';
import {
  adhuriRecordFor,
  createRelaySession,
  ledgerEntryFor,
  planSqueeze,
  transition,
  type AdhuriBaatRecord,
  type DeliveryResult,
  type RelayLedgerEntry,
  type RelaySession,
  type SqueezeChoice,
} from '../game/relayEngine';
import './styles/relay-diary.css';

export type { AdhuriBaatRecord, RelayLedgerEntry, SqueezeChoice };

/** Visible + announced when Carry/Return is submitted empty (never silent). */
export const EMPTY_UTTERANCE_HINT =
  'Nothing to carry yet — type the sentence, or tap the borrowed chunks above, then say it.';

export type RelayLegPhase = 'carry' | 'return';
export type InputMode = 'typed' | 'chips' | 'mixed' | 'empty';
export type SignpostKind = Relay['signposts'][number]['kind'];

/** Verbatim provenance for one completed leg — the diary adapter's input. */
export interface RelayLedgerDetail {
  relayId: string;
  fromName: string;
  toName: string;
  lang: Relay['lang'];
  intent: string;
  station: string;
  /** How it landed, in the receiver's behaviour — never a score. */
  landedAs: string;
  carryUtterance: string;
  returnUtterance: string;
  carryMode: InputMode;
  returnMode: InputMode;
  repairCount: number;
}

export interface RelayLegResult {
  relayId: string;
  title: string;
  outcome: 'done' | 'adhuri' | 'delegated';
  ledger?: RelayLedgerEntry;
  adhuri?: AdhuriBaatRecord;
  carryUtterance?: string;
  returnUtterance?: string;
  carryMode?: InputMode;
  returnMode?: InputMode;
  repairCount: number;
  deliveredVerdict: ToneVerdict | null;
  returnedVerdict: ToneVerdict | null;
}

export interface RelayPlayerResult {
  /** 'next-relay' only from a cliffhanger payoff; coordinator mounts it. */
  action: 'ride-on' | 'next-relay' | 'adhuri-waiting';
  relayId: string;
  legs: RelayLegResult[];
  squeezeChoice?: SqueezeChoice;
}

export interface RelayPlayerOptions {
  relay: Relay;
  onDone: (result: RelayPlayerResult) => void;
  /** Once per completed leg, as its payoff renders. Persist here. */
  onLedger?: (entry: RelayLedgerEntry, detail: RelayLedgerDetail) => void;
  /** Once per leg that goes adhuri. Persist (saveAdhuri) here. */
  onAdhuri?: (record: AdhuriBaatRecord) => void;
  /** Voice a phrase (coordinator's Bulbul path). Omit → no buttons. */
  onSpeak?: (text: string, lang: Relay['lang']) => void;
  /** Signposts become buttons; relay stays mounted. Omit → dialogue. */
  onSignpost?: (kind: SignpostKind, line: string) => void;
  /** Another relay follows this one: payoff offers 'next-relay' even
   *  without a cliffhanger (relay 2 → 3). Coordinator owns sequencing. */
  hasNextRelay?: boolean;
  /** Injectable clock for ledger/adhuri timestamps. */
  now?: () => string;
  /** QA screenshot deep-link only. Never in a judge session. */
  startAt?: 'listen' | 'learn' | 'carry';
}

// ---------------------------------------------------------------------------
// Pure helpers (tested in tests/relay-player.test.ts — no DOM touched here)
// ---------------------------------------------------------------------------

export interface Chip {
  id: string;
  /** What tapping inserts into the utterance (romanised Kannada). */
  insert: string;
  /** Small gloss under the insert; trap chips deliberately have none. */
  gloss?: string;
  kind: 'chunk' | 'register';
}

const phraseFor = (relay: Relay, leg: RelayLegPhase): Phrase =>
  leg === 'carry' ? relay.sentenceToCarry : relay.reply.carryBack;

const requirementFor = (relay: Relay, leg: RelayLegPhase): RegisterRequirement =>
  leg === 'carry' ? relay.register : relay.returnRegister;

/**
 * Register traps a player can genuinely choose, derived from the leg's
 * own requirement: "sir" (distance), a familiar imperative to an elder
 * (cheeky), polite forms to a child (cold), and — where the giver never
 * gave the word — "sorry". The learn beat warns about each in-story.
 */
export function trapInsertionsFor(relay: Relay, leg: RelayLegPhase): string[] {
  const req = requirementFor(relay, leg);
  const traps: string[] = [];
  if ((req.forbiddenMarkers ?? []).includes('sorry')) traps.push('sorry');
  if (req.target === 'child') {
    traps.push('neevu', 'heli');
    if ((req.forbiddenMarkers ?? []).includes('baralla')) traps.push('baralla');
  } else {
    traps.push('sir', 'kodu');
  }
  return traps;
}

/** Deterministic shuffle (seeded by relay+leg) so trays are stable. */
function seededShuffle<T>(items: T[], seedText: string): T[] {
  let seed = 2166136261;
  for (const ch of seedText) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
    seed ^= seed >>> 13;
    return (seed >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The chip tray for one leg: the borrowed sentence's chunks (phonetic,
 * glossed — assembling them is scaffolded production, recorded as such)
 * plus register traps, shuffled deterministically.
 */
export function chipTrayFor(relay: Relay, leg: RelayLegPhase): Chip[] {
  const phrase = phraseFor(relay, leg);
  const chunks: Chip[] = (phrase.chunks ?? []).map((c, i) => ({
    id: `${leg}-chunk-${i}`,
    insert: c.phonetic,
    gloss: c.gloss,
    kind: 'chunk',
  }));
  if (chunks.length === 0) {
    chunks.push({ id: `${leg}-chunk-0`, insert: phrase.phonetic, gloss: phrase.gloss, kind: 'chunk' });
  }
  const traps: Chip[] = trapInsertionsFor(relay, leg).map((t) => ({
    id: `${leg}-trap-${t}`,
    insert: t,
    kind: 'register',
  }));
  return seededShuffle([...chunks, ...traps], `${relay.id}:${leg}`);
}

export interface VerdictPresentation {
  label: string;
  subline: string;
  /** CSS modifier suffix: rp-verdict--<tone>. */
  tone: ToneVerdict;
}

/** Reaction framing. Repair/cold/cheeky are conversations, never fails. */
export function verdictPresentation(verdict: ToneVerdict): VerdictPresentation {
  switch (verdict) {
    case 'exhale':
      return { label: 'The compartment exhales', subline: 'It landed — language and tone together.', tone: verdict };
    case 'cold':
      return { label: 'It landed cold', subline: 'Understood, but distance travelled with it. Say it warmer.', tone: verdict };
    case 'cheeky':
      return { label: 'Too familiar', subline: 'The words arrived; the relationship objected. Say it with more respect.', tone: verdict };
    case 'repair':
      return { label: 'A repair conversation', subline: 'Not landed yet — and not a failure. The train gives you another try.', tone: verdict };
  }
}

/**
 * Coach nudge for a verdict on either leg. Carry hints come from the
 * engine (authored per relay). Return-leg cold/cheeky/English hints must
 * NOT reuse the carry outcome text — that quotes the receiver reacting
 * to the first sentence, in the wrong register direction — so they are
 * rebuilt from the return requirement and the giver. Forbidden /
 * negation / missing-piece hints are already leg-specific; kept.
 */
export function coachHintFor(
  relay: Relay,
  leg: RelayLegPhase,
  delivery: Pick<DeliveryResult, 'verdict' | 'hint' | 'forbiddenHit' | 'negationHit' | 'englishDominant'>,
): string {
  if (leg === 'carry') return delivery.hint;
  const giver = relay.giver.name;
  if (delivery.forbiddenHit || delivery.negationHit) return delivery.hint;
  if (delivery.englishDominant) {
    return 'Understood — and that is the problem. The reply has to arrive in Kannada, even broken: ' +
      relay.reply.carryBack.phonetic;
  }
  switch (delivery.verdict) {
    case 'exhale':
      return `Register bent back for ${giver}. Both directions carried.`;
    case 'cold':
      return relay.returnRegister.target === 'child'
        ? `Polite forms put distance between you and ${giver}. Come down to their height: their name, a familiar verb, warmth.`
        : `That landed distant for ${giver}. Kinship first, then the news — family before information.`;
    case 'cheeky':
      return `Too familiar for ${giver} on the way back. Respectful forms keep the road open; the news itself was fine.`;
    case 'repair':
      return delivery.hint;
  }
}

/** Who alights, in plain words, for the visible clock. */
export function alightWhoLabel(relay: Relay): string {
  const { who } = relay.alightStation;
  if (who === 'both') return `${relay.giver.name} and ${relay.receiver.name} alight there`;
  return who === 'giver'
    ? `${relay.giver.name} alights there`
    : `${relay.receiver.name} alights there`;
}

/**
 * The alight clock as the player reads it. Train-minutes, moved only by
 * speaking — never a real-time countdown, never overdue, never guilt.
 */
export function clockLabel(relay: Relay, minutesToAlight: number): string {
  const station = `${relay.alightStation.name} (${relay.alightStation.native})`;
  if (minutesToAlight <= 0) return `${station} — the station is here`;
  const mins = minutesToAlight === 1 ? '1 train-minute' : `${minutesToAlight} train-minutes`;
  return `${station} · ${mins} away · ${alightWhoLabel(relay)}`;
}

/**
 * Honest play-time framing. Relay 1 carries its measured judge budget;
 * other relays get no invented minute count (their estimatedMinutes is
 * in-fiction journey time, not a promise about the player's evening).
 */
export function honestTimingLabel(relay: Relay): string {
  if (relay.judgeFlow) {
    return `About ${relay.judgeFlow.targetMinutes} minutes of play if you keep moving. No timer runs while you read — the train clock moves only when you speak.`;
  }
  if (relay.squeeze) {
    return `Two sentences, one station ${relay.squeeze.windowMinutes} train-minutes away. Reading and thinking cost nothing; each spoken attempt costs a train-minute.`;
  }
  return 'One sitting, a few minutes of play. No timer runs while you read — the train clock moves only when you speak.';
}

export function inputModeFor(flags: { typed: boolean; chips: boolean }): InputMode {
  if (flags.typed && flags.chips) return 'mixed';
  if (flags.typed) return 'typed';
  if (flags.chips) return 'chips';
  return 'empty';
}

const MODE_PHRASE: Record<InputMode, string> = {
  typed: 'typed it yourself',
  chips: 'tapped the borrowed chunks together',
  mixed: 'typed and tapped',
  empty: 'said nothing',
};

/** Diary provenance line that claims only what actually happened. */
export function provenanceLine(leg: {
  carryMode?: InputMode;
  returnMode?: InputMode;
  repairCount: number;
}): string {
  const carry = MODE_PHRASE[leg.carryMode ?? 'empty'];
  const back = MODE_PHRASE[leg.returnMode ?? 'empty'];
  const repairs =
    leg.repairCount === 0
      ? 'no repair conversations'
      : leg.repairCount === 1
        ? 'one repair conversation on the way'
        : `${leg.repairCount} repair conversations on the way`;
  return `Carried across: you ${carry}. Brought back: you ${back}. ${repairs[0].toUpperCase()}${repairs.slice(1)}.`;
}

export function registerLabel(target: RegisterRequirement['target']): string {
  switch (target) {
    case 'elder': return 'elder register — kinship and respect';
    case 'peer': return 'peer-elder register — warmth without ceremony';
    case 'child': return 'child register — closeness, not politeness';
  }
}

export function featureLabel(feature: RegisterFeature): string {
  switch (feature) {
    case 'kinship': return 'a kinship term';
    case 'polite-verb': return 'a polite verb (-īri)';
    case 'softener': return 'a softener';
    case 'familiar-verb': return 'a familiar verb (ನೀನು form)';
    case 'warmth': return 'warmth (a name, ಸರಿನಾ)';
  }
}

export function signpostLabel(kind: SignpostKind): string {
  switch (kind) {
    case 'adda': return 'The Adda';
    case 'khidki': return 'The Khidki';
    case 'regular': return 'A regular';
  }
}

export interface SqueezeOption {
  choice: SqueezeChoice;
  label: string;
  detail: string;
  minutesNeeded: number;
  windowMinutes: number;
  fitsWindow: boolean;
}

/** The squeeze as a staged choice, forecast honestly by planSqueeze. */
export function squeezeOptionsFor(relay: Relay): SqueezeOption[] {
  if (!relay.parallel || !relay.squeeze) return [];
  const a = relay;
  const b = relay.parallel;
  const defs: { choice: SqueezeChoice; label: string }[] = [
    { choice: 'a-first', label: `Carry ${a.giver.name}'s sentence first, then ${b.giver.name}'s` },
    { choice: 'b-first', label: `Carry ${b.giver.name}'s sentence first, then ${a.giver.name}'s` },
    { choice: 'delegate-a', label: `Ask ${relay.squeeze.delegateOption.who.split(' (')[0]} to carry ${a.giver.name}'s` },
    { choice: 'delegate-b', label: `Ask ${relay.squeeze.delegateOption.who.split(' (')[0]} to carry ${b.giver.name}'s` },
    { choice: 'rush', label: 'Rush both yourself' },
  ];
  return defs.map(({ choice, label }) => {
    const plan = planSqueeze(relay, choice);
    return {
      choice,
      label,
      detail:
        choice === 'rush'
          ? `${plan.consequence} ${plan.toneRisk ?? ''}`.trim()
          : plan.toneRisk
            ? `${plan.consequence} Tone risk: ${plan.toneRisk}`
            : plan.consequence,
      minutesNeeded: plan.minutesNeeded,
      windowMinutes: plan.windowMinutes,
      fitsWindow: plan.fitsWindow,
    };
  });
}

/** Legs Amit personally plays, in order, plus any delegated leg. */
export function squeezeQueueFor(
  relay: Relay,
  choice: SqueezeChoice,
): { legs: Relay[]; delegated: Relay | null; windowMinutes: number } {
  if (!relay.parallel || !relay.squeeze) {
    return { legs: [relay], delegated: null, windowMinutes: relay.alightStation.minutesFromBoarding };
  }
  const plan = planSqueeze(relay, choice);
  const byId = new Map([relay, relay.parallel].map((r) => [r.id, r]));
  return {
    legs: plan.order.map((id) => byId.get(id)!).filter(Boolean),
    delegated: plan.delegatedLegId ? (byId.get(plan.delegatedLegId) ?? null) : null,
    windowMinutes: plan.windowMinutes,
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

type Screen =
  | 'squeeze'
  | 'listen'
  | 'learn'
  | 'carry'
  | 'carry-reaction'
  | 'return'
  | 'payoff'
  | 'adhuri';

const PHASE_STEPS = ['Listen', 'Learn', 'Carry', 'Return', 'Payoff'] as const;

function ensureStyle(): void {
  // Full styling: src/ui/styles/relay-diary.css (imported above). Only the
  // empty-submit hint stays inline — that nudge must be visible even if a
  // host page loads styles late; a silent dead button is the failure mode.
  if (document.getElementById('sve-relay-player-style')) return;
  const style = document.createElement('style');
  style.id = 'sve-relay-player-style';
  style.textContent =
    '.rp-empty-hint{background:var(--sve-vermilion-wash,#f7ddcd);' +
    'border:1.5px solid var(--sve-vermilion,#c93e16);border-radius:10px;' +
    'padding:9px 12px;font-weight:700}' +
    '.rp-empty-hint[hidden]{display:none}';
  document.head.appendChild(style);
}

export function renderRelayPlayer(container: HTMLElement, opts: RelayPlayerOptions): () => void {
  ensureStyle();
  const now = opts.now ?? (() => new Date().toISOString());
  const root = opts.relay;
  const isSqueeze = Boolean(root.parallel && root.squeeze);

  let screen: Screen = isSqueeze ? 'squeeze' : 'listen';
  let squeezeChoice: SqueezeChoice | undefined;
  let legs: Relay[] = [root];
  let delegated: Relay | null = null;
  let sharedWindow: number | null = null;
  let legIndex = 0;
  let session: RelaySession = createRelaySession(root);
  let results: RelayLegResult[] = [];
  let lastDelivery: DeliveryResult | null = null;
  let lastUtterance = '';
  let carryUtterance = '';
  let carryMode: InputMode = 'empty';
  let returnMode: InputMode = 'empty';
  let hintRevealed = false;
  let adhuriLeg: RelayLegResult | null = null;
  let preservedMode: InputMode = 'empty';
  let lastLeg: RelayLegPhase = 'carry';
  let finished = false;
  const ledgerFired = new Set<string>();
  const adhuriFired = new Set<string>();

  const relay = (): Relay => legs[legIndex];

  function startLeg(index: number, minutesToAlight?: number): void {
    legIndex = index;
    session = createRelaySession(relay(), { minutesToAlight });
    lastDelivery = null;
    lastUtterance = '';
    carryUtterance = '';
    carryMode = 'empty';
    returnMode = 'empty';
    hintRevealed = false;
    preservedMode = 'empty';
    screen = 'listen';
  }

  if (!isSqueeze && opts.startAt && opts.startAt !== 'listen') {
    // QA deep-link only; both spoken legs are still required for a stamp.
    session = transition(session, { type: 'heard' }).session;
    if (opts.startAt === 'carry') {
      session = transition(session, { type: 'learned' }).session;
    }
    screen = opts.startAt;
  }

  function recordAdhuri(s: RelaySession): AdhuriBaatRecord | undefined {
    const record = adhuriRecordFor(s, now()) ?? undefined;
    if (record && !adhuriFired.has(record.relayId)) {
      adhuriFired.add(record.relayId);
      opts.onAdhuri?.(record);
    }
    return record;
  }

  /** Current + remaining legs wait as adhuri baatein (station / step-away). */
  function settleUnfinished(current: RelaySession): void {
    const first: RelayLegResult = {
      relayId: current.relay.id,
      title: current.relay.title,
      outcome: 'adhuri',
      adhuri: recordAdhuri(current),
      carryUtterance: carryUtterance || undefined,
      carryMode: carryUtterance ? carryMode : undefined,
      repairCount: current.repairCount,
      deliveredVerdict: current.deliveredVerdict,
      returnedVerdict: current.returnedVerdict,
    };
    adhuriLeg = first;
    results.push(first);
    for (let i = legIndex + 1; i < legs.length; i++) {
      const waiting = transition(createRelaySession(legs[i]), { type: 'alight' }).session;
      results.push({
        relayId: legs[i].id,
        title: legs[i].title,
        outcome: 'adhuri',
        adhuri: recordAdhuri(waiting),
        repairCount: 0,
        deliveredVerdict: null,
        returnedVerdict: null,
      });
    }
  }

  function finish(action: RelayPlayerResult['action']): void {
    if (finished) return;
    finished = true;
    container.innerHTML = '';
    opts.onDone({ action, relayId: root.id, legs: results, squeezeChoice });
  }

  // -- shared fragments -----------------------------------------------------

  const stepIndex = (): number =>
    screen === 'listen' || screen === 'squeeze' ? 0
      : screen === 'learn' ? 1
        : screen === 'carry' || screen === 'carry-reaction' ? 2
          : screen === 'return' ? 3
            : 4;

  function shell(inner: string): string {
    const r = relay();
    const clockMinutes = screen === 'squeeze' && root.squeeze
      ? root.squeeze.windowMinutes
      : session.minutesToAlight;
    return `
    <section class="rp" aria-label="Adhuri Baat relay — ${esc(r.title)}">
      <div class="rp-card">
        <span class="rp-postmark" aria-hidden="true">Adhuri<br/>Baat<br/>· carried ·</span>
        <header class="rp-head">
          <p class="rp-kicker">${screen === 'squeeze' && root.parallel
            ? `${esc(root.title)} · ${esc(root.giver.name)} and ${esc(root.parallel.giver.name)}, one station`
            : `${esc(r.title)} · ${esc(r.giver.name)} (coach ${esc(r.giver.coach)}) → ${esc(r.receiver.name)} (coach ${esc(r.receiver.coach)})`}</p>
          <p class="rp-clock" aria-label="Alight clock">◷ ${esc(clockLabel(r, clockMinutes))}</p>
          <ol class="rp-steps" aria-label="Relay progress">
            ${PHASE_STEPS.map((s, i) => `<li class="${i === stepIndex() ? 'on' : i < stepIndex() ? 'past' : ''}" ${i === stepIndex() ? 'aria-current="step"' : ''}>${s}</li>`).join('')}
          </ol>
          <p class="rp-live" aria-live="polite"></p>
          ${seatStrip()}
        </header>
        ${inner}
      </div>
    </section>`;
  }

  /** Sender → receiver seats; direction flips for the reply leg. */
  function seatStrip(): string {
    const r = relay();
    const back = screen === 'return';
    const from = back ? r.receiver : r.giver;
    const to = back ? r.giver : r.receiver;
    const fromLabel = screen === 'squeeze' && root.parallel
      ? `${root.giver.name} & ${root.parallel.giver.name}`
      : from.name;
    const fromMeta = screen === 'squeeze' && root.parallel
      ? `coaches ${root.giver.coach} & ${root.parallel.giver.coach}`
      : `coach ${from.coach}`;
    return `
      <div class="rp-seats" aria-label="Who this sentence travels between">
        <div class="rp-seat">
          <span class="rp-seat-role">${back ? 'Reply from' : 'Sender'}</span>
          <span class="rp-seat-name">${esc(fromLabel)}</span>
          <span class="rp-seat-meta">${esc(fromMeta)}</span>
        </div>
        <div class="rp-route" aria-hidden="true">
          <span class="rp-route-line"></span>
          <span class="rp-route-who">Amit carries it<br/>typed / tapped</span>
        </div>
        <div class="rp-seat rp-seat--to">
          <span class="rp-seat-role">${back ? 'Back to' : 'Receiver'}</span>
          <span class="rp-seat-name">${esc(screen === 'squeeze' && root.parallel ? `${root.receiver.name} & ${root.parallel.receiver.name}` : to.name)}</span>
          <span class="rp-seat-meta">${esc(screen === 'squeeze' && root.parallel ? 'one station, two letters' : `coach ${to.coach}`)}</span>
        </div>
      </div>`;
  }

  /** Tone meter: words vs tone, how it landed — guidance, never a score. */
  function toneMeter(verdict: ToneVerdict): string {
    const rows: Record<ToneVerdict, { words: [number, string]; tone: [number, string]; note: string }> = {
      exhale: { words: [100, 'yes'], tone: [100, 'yes'], note: 'Words and tone arrived together.' },
      cold: { words: [100, 'yes'], tone: [45, 'near'], note: 'Words arrived; tone travelled distant. Warmer will land better.' },
      cheeky: { words: [100, 'yes'], tone: [45, 'near'], note: 'Words arrived; tone was too familiar. More respect will land better.' },
      repair: { words: [30, 'no'], tone: [30, 'near'], note: 'Words have not landed yet, so tone cannot be read. Another try is the repair.' },
    };
    const m = rows[verdict];
    const row = (label: string, [pct, cls]: [number, string]) => `
        <div class="rp-meter-row">
          <span class="rp-meter-label">${label}</span>
          <span class="rp-meter-track" role="img" aria-label="${label}: ${pct === 100 ? 'arrived' : pct === 45 ? 'partly there' : 'not yet'}">
            <span class="rp-meter-fill rp-meter-fill--${cls}" style="display:block;width:${pct}%"></span>
          </span>
        </div>`;
    return `
      <div class="rp-meter">
        <p class="rp-meter-title">Tone meter — how it landed, not a score</p>
        ${row('Words', m.words)}
        ${row('Tone', m.tone)}
        <p class="rp-meter-note">${esc(m.note)}</p>
      </div>`;
  }

  /** Tone-aim scale for the leg being spoken (register target). */
  function toneAim(leg: RelayLegPhase): string {
    const target = requirementFor(relay(), leg).target;
    const pos = target === 'child' ? 14 : target === 'peer' ? 50 : 86;
    return `
      <div class="rp-meter" aria-label="Tone to aim for: ${esc(registerLabel(target))}. Guidance only — the person decides how it lands.">
        <p class="rp-meter-title">Tone to aim for — ${esc(registerLabel(target))}</p>
        <div class="rp-aim" aria-hidden="true"><span class="rp-aim-marker" style="left:${pos}%"></span></div>
        <div class="rp-aim-ends" aria-hidden="true"><span>close, like family</span><span>respectful distance</span></div>
        <p class="rp-meter-note">Guidance only, not a score — ${esc(leg === 'carry' ? relay().receiver.name : relay().giver.name)} decides how it lands.</p>
      </div>`;
  }

  function phraseBlock(phrase: Phrase, opts2: { chunks?: boolean } = {}): string {
    const r = relay();
    return `
      <div class="rp-phrase">
        <p class="rp-native" lang="${r.lang}">${esc(phrase.native)}</p>
        <p class="rp-phon" lang="kn-Latn">${esc(phrase.phonetic)}</p>
        <p class="rp-gloss">“${esc(phrase.gloss)}”</p>
        ${opts.onSpeak ? `<button type="button" class="rp-peek" data-speak="${esc(phrase.native)}">♪ Hear it</button>` : ''}
        ${opts2.chunks && phrase.chunks ? `
          <ul class="rp-chunks">
            ${phrase.chunks.map((c) => `<li><span lang="${r.lang}">${esc(c.native)}</span><span class="rp-phon" lang="kn-Latn">${esc(c.phonetic)}</span><small>${esc(c.gloss)}</small></li>`).join('')}
          </ul>` : ''}
      </div>`;
  }

  function reactionPanel(delivery: DeliveryResult, leg: RelayLegPhase): string {
    const v = verdictPresentation(delivery.verdict);
    const r = relay();
    return `
      <div class="rp-verdict rp-verdict--${v.tone}" role="status">
        <h3 class="rp-verdict-label" tabindex="-1">${esc(v.label)}</h3>
        <p class="rp-thought">${esc(v.subline)}</p>
        ${leg === 'carry' ? `
        <p class="rp-speech" lang="${r.lang}">${esc(delivery.outcome.reaction.native)}</p>
        <p class="rp-phon" lang="kn-Latn">${esc(delivery.outcome.reaction.phonetic)} — “${esc(delivery.outcome.reaction.gloss)}”</p>
        <p class="rp-thought"><strong>The bay:</strong> ${esc(delivery.outcome.compartmentLine)}</p>` : `
        <p class="rp-thought">${esc(r.giver.name)} is still listening. The reply has not arrived yet — say it again, bent the right way.</p>`}
        ${toneMeter(delivery.verdict)}
        <p class="rp-coach"><strong>Coach's nudge:</strong> ${esc(coachHintFor(r, leg, delivery))}</p>
      </div>`;
  }

  function utteranceForm(leg: RelayLegPhase, toName: string): string {
    const tray = chipTrayFor(relay(), leg);
    return `
      <p class="rp-thought">Type it in Kannada or romanised Kannada, or tap the borrowed
        chunks together. Broken Kannada carries; English alone does not.
        This is typed/tapped speech — no microphone, no key.</p>
      ${toneAim(leg)}
      <p class="rp-label" aria-hidden="true">Borrowed chunks — stamps for your letter</p>
      <div class="rp-chips" role="group" aria-label="Borrowed chunks and word choices">
        ${tray.map((c) => `
          <button type="button" class="rp-chip" data-chip="${esc(c.id)}" data-insert="${esc(c.insert)}" aria-pressed="false">
            <span lang="kn-Latn">${esc(c.insert)}</span>${c.gloss ? `<small>${esc(c.gloss)}</small>` : ''}
          </button>`).join('')}
      </div>
      <label class="rp-label" for="rp-input">Say it to ${esc(toName)}</label>
      <input id="rp-input" class="rp-input" type="text" autocomplete="off" spellcheck="false"
             placeholder="as you'd say it…" value="${esc(lastUtterance)}"
             aria-describedby="rp-empty-hint" aria-invalid="false" />
      <p id="rp-empty-hint" class="rp-empty-hint" role="status" aria-live="polite" hidden></p>
      <div class="rp-row">
        <button type="button" class="rp-btn rp-btn-gold" data-act="speak">${leg === 'carry' ? `Say it to ${esc(toName)}` : `Carry it back to ${esc(toName)}`} →</button>
        <button type="button" class="rp-btn rp-btn-ghost" data-act="clear">Clear</button>
      </div>`;
  }

  // -- screens --------------------------------------------------------------

  function draw(): void {
    const r = relay();
    if (screen === 'squeeze') {
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">Two owners, one station</h2>
        <p class="rp-thought">${esc(root.squeeze!.choicePrompt)}</p>
        <p class="rp-honest">${esc(honestTimingLabel(root))}</p>
        <div class="rp-options">
          ${squeezeOptionsFor(root).map((o) => `
            <button type="button" class="rp-option" data-choice="${o.choice}">
              <strong>${esc(o.label)}</strong>
              <span>${esc(o.detail)}</span>
              <small>${o.fitsWindow ? 'Fits the window on paper' : 'Does not fit on paper'} · about ${o.minutesNeeded} of ${o.windowMinutes} train-minutes</small>
            </button>`).join('')}
        </div>
        ${stepAwayButton()}`);
      container.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((b) => {
        b.addEventListener('click', () => {
          squeezeChoice = b.dataset.choice as SqueezeChoice;
          const queue = squeezeQueueFor(root, squeezeChoice);
          legs = queue.legs;
          delegated = queue.delegated;
          sharedWindow = queue.windowMinutes;
          if (delegated) {
            results.push({
              relayId: delegated.id,
              title: delegated.title,
              outcome: 'delegated',
              repairCount: 0,
              deliveredVerdict: null,
              returnedVerdict: null,
            });
          }
          startLeg(0, sharedWindow);
          draw();
        });
      });
    } else if (screen === 'listen') {
      const c = r.indirectConfession;
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">Listen — ${esc(r.giver.name)} is not asking directly</h2>
        <p class="rp-thought">${esc(c.scene)}</p>
        ${phraseBlock(c.line, { chunks: true })}
        <p class="rp-honest">${esc(honestTimingLabel(r))}</p>
        <div class="rp-row">
          <button type="button" class="rp-btn rp-btn-ghost" data-act="hint" aria-expanded="${hintRevealed}">
            ${hintRevealed ? 'Hide what they really mean' : 'What are they really asking?'}</button>
          <button type="button" class="rp-btn rp-btn-gold" data-act="heard">I hear it — what do I say? →</button>
        </div>
        ${hintRevealed ? `<p class="rp-coach"><strong>Reading it:</strong> ${esc(c.readingHint)}</p>` : ''}
        ${stepAwayButton()}`);
    } else if (screen === 'learn') {
      const req = r.register;
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">Learn — borrow the sentence, and the tone</h2>
        <p class="rp-thought"><strong>${esc(r.learnBeat.teacher)}:</strong></p>
        ${phraseBlock(r.learnBeat.line)}
        <p class="rp-coach"><strong>${esc(registerLabel(req.target))}.</strong> ${esc(r.learnBeat.registerNote)}</p>
        <p class="rp-thought">Your sentence to ${esc(r.receiver.name)} needs:
          ${req.mustHave.map((f) => `<span class="rp-need">${esc(featureLabel(f))}</span>`).join(' ')}</p>
        ${phraseBlock(r.sentenceToCarry, { chunks: true })}
        <div class="rp-row">
          <button type="button" class="rp-btn rp-btn-gold" data-act="learned">Carry it to ${esc(r.receiver.name)} →</button>
        </div>
        ${stepAwayButton()}`);
    } else if (screen === 'carry') {
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">Carry — ${esc(r.receiver.name)}, coach ${esc(r.receiver.coach)}</h2>
        <p class="rp-thought">${esc(r.receiver.role)}. ${esc(r.giver.name)}'s sentence, in your mouth,
          in ${esc(registerLabel(r.register.target))}.</p>
        ${lastDelivery ? reactionPanel(lastDelivery, 'carry') : ''}
        <details class="rp-borrowed">
          <summary>Peek at the borrowed sentence</summary>
          ${phraseBlock(r.sentenceToCarry, { chunks: true })}
        </details>
        ${utteranceForm('carry', r.receiver.name)}
        ${stepAwayButton()}`);
      bindUtteranceForm('carry');
    } else if (screen === 'carry-reaction') {
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">It landed</h2>
        ${lastDelivery ? reactionPanel(lastDelivery, 'carry') : ''}
        <p class="rp-thought">And ${esc(r.receiver.name)} answers — with something of their own underneath it.</p>
        <div class="rp-row">
          <button type="button" class="rp-btn rp-btn-gold" data-act="to-return">Hear the reply →</button>
        </div>`);
    } else if (screen === 'return') {
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">Return — carry the reply back to ${esc(r.giver.name)}</h2>
        ${phraseBlock(r.reply.line, { chunks: true })}
        <p class="rp-coach"><strong>What was underneath it:</strong> ${esc(r.reply.counterConfession)}</p>
        <p class="rp-thought">Now bend the register back for ${esc(r.giver.name)}
          (${esc(registerLabel(r.returnRegister.target))}). Borrowed words for the way back:</p>
        ${phraseBlock(r.reply.carryBack)}
        ${lastDelivery ? reactionPanel(lastDelivery, 'return') : ''}
        ${utteranceForm('return', r.giver.name)}
        ${stepAwayButton()}`);
      bindUtteranceForm('return');
    } else if (screen === 'payoff') {
      const leg = results[results.length - 1];
      const entry = leg?.ledger;
      const moreLegs = legIndex + 1 < legs.length;
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">The baat arrived</h2>
        <p class="rp-thought">${esc(r.reply.payoffLine)}</p>
        ${entry ? `
          <div class="rp-ticket">
            <div class="rp-stamp">${esc(r.title)} — carried</div>
            <p class="rp-ticket-line"><strong>Diary:</strong> ${esc(entry.diaryLine)}</p>
            <p class="rp-ticket-line"><strong>Can-do:</strong> ${esc(entry.canDo)}</p>
            <p class="rp-ticket-sub">${esc(provenanceLine(leg))} This page is in your diary now.</p>
          </div>` : `
          <p class="rp-coach">The sentence arrived, but no diary entry could be built for it — nothing has been stamped or recorded.</p>`}
        ${delegated && !moreLegs ? `
          <p class="rp-thought">And ${esc(delegated.giver.name)}'s sentence travelled with
            ${esc(root.squeeze!.delegateOption.who)} — in their tone, to their outcome.
            Your diary records it as delegated, not as your stamp.</p>` : ''}
        ${r.cliffhanger ? `
          <div class="rp-cliff">
            <p class="rp-kicker">One baat is still unfinished</p>
            ${phraseBlock(r.cliffhanger.line, { chunks: true })}
            <p class="rp-thought">${esc(r.cliffhanger.tease)}</p>
          </div>` : ''}
        ${r.signposts.length ? `
          <div class="rp-signposts">
            <p class="rp-kicker">Overheard on the way back</p>
            ${r.signposts.map((s, i) => opts.onSignpost
              ? `<button type="button" class="rp-signpost" data-signpost="${i}"><strong>${esc(signpostLabel(s.kind))}:</strong> ${esc(s.line)}</button>`
              : `<p class="rp-signpost"><strong>${esc(signpostLabel(s.kind))}:</strong> ${esc(s.line)}</p>`).join('')}
          </div>` : ''}
        <div class="rp-row">
          ${moreLegs
            ? `<button type="button" class="rp-btn rp-btn-gold" data-act="next-leg">Second sentence — ${esc(legs[legIndex + 1].giver.name)} is waiting →</button>`
            : `
              ${r.cliffhanger || opts.hasNextRelay ? `<button type="button" class="rp-btn rp-btn-gold" data-act="next-relay">${r.cliffhanger ? 'Follow that unfinished baat' : 'Next baat on this train'} →</button>` : ''}
              <button type="button" class="rp-btn ${r.cliffhanger || opts.hasNextRelay ? 'rp-btn-ghost' : 'rp-btn-gold'}" data-act="ride-on">Back to the train →</button>`}
        </div>`);
      container.querySelectorAll<HTMLButtonElement>('[data-signpost]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = r.signposts[Number(b.dataset.signpost)];
          if (s) opts.onSignpost?.(s.kind, s.line);
        });
      });
    } else {
      // adhuri — the station arrived, or Amit stepped away. It waits.
      const leg = adhuriLeg;
      container.innerHTML = shell(`
        <h2 class="rp-h2" tabindex="-1">This baat is unfinished — and it waits</h2>
        ${lastDelivery ? reactionPanel(lastDelivery, lastLeg) : ''}
        <p class="rp-thought">${esc(leg?.adhuri?.diaryLine ?? `Unfinished at ${r.alightStation.name}. It waits.`)}</p>
        <p class="rp-thought">${esc(r.adhuriReturnHint)}</p>
        <p class="rp-honest">Nothing is lost and nobody is disappointed. Unfinished baatein
          ride again, changed. No stamp was claimed for a sentence that did not arrive.</p>
        <div class="rp-row">
          <button type="button" class="rp-btn rp-btn-gold" data-act="adhuri-done">Back to the train →</button>
        </div>`);
    }

    container.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
      b.addEventListener('click', () => onAction(b.dataset.act!));
    });
    container.querySelectorAll<HTMLButtonElement>('[data-speak]').forEach((b) => {
      b.addEventListener('click', () => opts.onSpeak?.(b.dataset.speak!, relay().lang));
    });
    const heading = container.querySelector<HTMLElement>('h2');
    const live = container.querySelector('.rp-live');
    if (live && heading) live.textContent = heading.textContent;
    // After a verdict, land on the reaction so it is read first.
    const verdict = container.querySelector<HTMLElement>('.rp-verdict-label');
    (verdict ?? heading)?.focus({ preventScroll: true });
  }

  function stepAwayButton(): string {
    return `<p class="rp-stepaway"><button type="button" class="rp-peek" data-act="step-away">
      Step away — this baat will wait, unfinished</button></p>`;
  }

  // Input provenance for the form currently on screen.
  let formTyped = false;
  let formChips = false;

  function bindUtteranceForm(leg: RelayLegPhase): void {
    // A preserved utterance keeps its provenance across a repair redraw.
    formTyped = preservedMode === 'typed' || preservedMode === 'mixed';
    formChips = preservedMode === 'chips' || preservedMode === 'mixed';
    const input = container.querySelector<HTMLInputElement>('#rp-input');
    if (!input) return;
    input.addEventListener('input', () => {
      if (input.value.trim()) clearEmptyHint();
      if (!input.value.trim()) {
        formTyped = false;
        formChips = false;
        preservedMode = 'empty';
        container.querySelectorAll<HTMLButtonElement>('[data-chip]').forEach((c) => {
          c.disabled = false;
          c.classList.remove('used');
          c.setAttribute('aria-pressed', 'false');
        });
      } else {
        formTyped = true;
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitUtterance(leg, input.value);
    });
    const chips = [...container.querySelectorAll<HTMLButtonElement>('[data-chip]')];
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        input.value = `${input.value} ${chip.dataset.insert ?? ''}`.trim();
        if (input.value) clearEmptyHint();
        formChips = true;
        chip.classList.add('used');
        chip.setAttribute('aria-pressed', 'true');
        chip.disabled = true;
        const nextChip = chips.find((c) => !c.disabled);
        (nextChip ?? container.querySelector<HTMLButtonElement>('[data-act="speak"]'))?.focus();
      });
    });
  }

  /** Empty submit: visible inline hint + aria-live, never a silent no-op. */
  function showEmptyHint(): void {
    const hint = container.querySelector<HTMLElement>('#rp-empty-hint');
    if (hint) {
      hint.textContent = EMPTY_UTTERANCE_HINT;
      hint.hidden = false;
    }
    const input = container.querySelector<HTMLInputElement>('#rp-input');
    input?.setAttribute('aria-invalid', 'true');
    const live = container.querySelector('.rp-live');
    if (live) live.textContent = EMPTY_UTTERANCE_HINT;
    input?.focus();
  }

  function clearEmptyHint(): void {
    const hint = container.querySelector<HTMLElement>('#rp-empty-hint');
    if (hint) {
      hint.textContent = '';
      hint.hidden = true;
    }
    container.querySelector<HTMLInputElement>('#rp-input')?.setAttribute('aria-invalid', 'false');
  }

  function submitUtterance(leg: RelayLegPhase, value: string): void {
    const utterance = value.trim();
    if (!utterance) {
      // Silence costs no train-minute and earns no verdict: nudge only,
      // but visibly — the sr-only live region alone read as a dead button.
      showEmptyHint();
      return;
    }
    clearEmptyHint();
    const mode = inputModeFor({ typed: formTyped, chips: formChips });
    preservedMode = mode;
    lastUtterance = utterance;
    const result = transition(
      session,
      leg === 'carry' ? { type: 'deliver', utterance } : { type: 'returned', utterance },
    );
    if (!result.ok || !result.delivery) {
      // Engine refusal (e.g. empty return): stay, nudge, never punish.
      lastDelivery = null;
      draw();
      const live = container.querySelector('.rp-live');
      if (live) live.textContent = result.reason ?? 'Say it in words first.';
      return;
    }
    session = result.session;
    lastDelivery = result.delivery;
    lastLeg = leg;
    if (leg === 'carry') {
      carryUtterance = utterance;
      carryMode = mode;
    } else {
      returnMode = mode;
    }

    if (session.phase === 'adhuri') {
      settleUnfinished(session);
      screen = 'adhuri';
      draw();
      return;
    }
    if (leg === 'carry') {
      screen = result.delivery.passed ? 'carry-reaction' : 'carry';
      if (result.delivery.passed) { lastUtterance = ''; preservedMode = 'empty'; }
      draw();
      return;
    }
    // Return leg.
    if (result.delivery.passed && session.phase === 'done') {
      const entry = ledgerEntryFor(session, now()) ?? undefined;
      results.push({
        relayId: relay().id,
        title: relay().title,
        outcome: 'done',
        ledger: entry,
        carryUtterance,
        returnUtterance: utterance,
        carryMode,
        returnMode,
        repairCount: session.repairCount,
        deliveredVerdict: session.deliveredVerdict,
        returnedVerdict: session.returnedVerdict,
      });
      if (entry && !ledgerFired.has(entry.relayId)) {
        ledgerFired.add(entry.relayId);
        opts.onLedger?.(entry, {
          relayId: relay().id,
          fromName: relay().giver.name,
          toName: relay().receiver.name,
          lang: relay().lang,
          intent: relay().sentenceToCarry.gloss,
          station: relay().alightStation.name,
          landedAs: relay().toneOutcomes.exhale.compartmentLine,
          carryUtterance,
          returnUtterance: utterance,
          carryMode,
          returnMode,
          repairCount: session.repairCount,
        });
      }
      lastDelivery = null;
      lastUtterance = '';
      preservedMode = 'empty';
      screen = 'payoff';
      draw();
      return;
    }
    if (session.minutesToAlight <= 0) {
      // Clock spent on the return leg without landing: station arrives.
      session = transition(session, { type: 'alight' }).session;
      settleUnfinished(session);
      screen = 'adhuri';
      draw();
      return;
    }
    screen = 'return';
    draw();
  }

  function onAction(act: string): void {
    if (act === 'hint') {
      hintRevealed = !hintRevealed;
      draw();
    } else if (act === 'heard') {
      session = transition(session, { type: 'heard' }).session;
      screen = 'learn';
      draw();
    } else if (act === 'learned') {
      session = transition(session, { type: 'learned' }).session;
      lastDelivery = null;
      lastUtterance = '';
      screen = 'carry';
      draw();
    } else if (act === 'speak') {
      const leg: RelayLegPhase = screen === 'return' ? 'return' : 'carry';
      submitUtterance(leg, container.querySelector<HTMLInputElement>('#rp-input')?.value ?? '');
    } else if (act === 'clear') {
      const input = container.querySelector<HTMLInputElement>('#rp-input');
      if (input) input.value = '';
      clearEmptyHint();
      lastUtterance = '';
      formTyped = false;
      formChips = false;
      preservedMode = 'empty';
      container.querySelectorAll<HTMLButtonElement>('[data-chip]').forEach((c) => {
        c.disabled = false;
        c.classList.remove('used');
        c.setAttribute('aria-pressed', 'false');
      });
      input?.focus();
    } else if (act === 'to-return') {
      lastDelivery = null;
      lastUtterance = '';
      preservedMode = 'empty';
      screen = 'return';
      draw();
    } else if (act === 'next-leg') {
      const remaining = sharedWindow !== null ? session.minutesToAlight : undefined;
      startLeg(legIndex + 1, remaining);
      if (remaining !== undefined && remaining <= 0) {
        session = transition(session, { type: 'alight' }).session;
        settleUnfinished(session);
        screen = 'adhuri';
      }
      draw();
    } else if (act === 'next-relay') {
      finish('next-relay');
    } else if (act === 'ride-on') {
      finish('ride-on');
    } else if (act === 'adhuri-done') {
      finish('adhuri-waiting');
    } else if (act === 'step-away') {
      // Two-step confirm: first tap arms, second leaves. No ending trap.
      const btn = container.querySelector<HTMLButtonElement>('[data-act="step-away"]');
      if (btn && btn.dataset.armed !== '1') {
        btn.dataset.armed = '1';
        btn.textContent = 'Sure? This baat stays unfinished — tap again to step away, or keep carrying it.';
        return;
      }
      if (screen === 'squeeze' && root.parallel) {
        legs = [root, root.parallel];
        legIndex = 0;
        session = createRelaySession(root);
      }
      session = transition(session, { type: 'alight' }).session;
      lastDelivery = null;
      settleUnfinished(session);
      screen = 'adhuri';
      draw();
    }
  }

  draw();
  return () => {
    finished = true;
    container.innerHTML = '';
  };
}

