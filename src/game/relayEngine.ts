/**
 * Adhuri Baat relay engine (Lane B) — pure, deterministic, zero LLM calls.
 *
 * Doctrine (CONCEPT_ROOM §3, §6): deterministic intent+register rules
 * decide pass; an LLM may only PERFORM the reaction around the verdict.
 * Nothing here calls a model, a network, or localStorage directly —
 * storage is injected, time is passed in, sessions are immutable values.
 *
 * Round-2 (critic relays-critic-1): the gate now protects the writing.
 * Forbidden apology in any form blocks relay 2; English-dominant speech
 * never carries (every intent group needs a Kannada variant AND English
 * tokens must not dominate); scoped negation routes inverted promises to
 * repair; pronouns are not verbs; native matching is token/suffix-aware
 * (ಕೊಡುತ್ತೇನೆ is not ಕೊಡು, ಹೇಳಿದ್ದೀನಿ is not ಹೇಳಿ); quoted/reported speech
 * is not cheekiness; peer register differs from elder; the return leg is
 * spoken and checked, so the stamp needs exhale + return bend, not
 * clicks; deliver/repair consume clock minutes; tick(NaN) refuses;
 * adhuri parse is strict, save never destroys prior records on
 * corruption (raw blob preserved under a backup key), and storage
 * failures are reported, never thrown.
 *
 * Coordinator integration surface:
 *   import { KANNADA_RELAYS, allRelayLegs, relayById } from '../content/relays';
 *   import {
 *     createRelaySession, transition, tick, checkDelivery, checkReturn,
 *     planSqueeze, adhuriRecordFor, ledgerEntryFor, sessionFromAdhuri,
 *     loadAdhuri, saveAdhuri, ADHURI_STORAGE_KEY,
 *   } from '../game/relayEngine';
 *   let s = createRelaySession(relay);
 *   s = transition(s, { type: 'heard' }).session;          // listen → learn
 *   s = transition(s, { type: 'learned' }).session;        // learn → carry
 *   const r = transition(s, { type: 'deliver', utterance }); // carry → return | repair
 *   s = transition(r.session, { type: 'returned', utterance: carryBackUtterance }).session;
 *   s = tick(s, minutes).session;                            // alight clock → adhuri
 *
 * Tone law: too formal = cold, too familiar = cheeky, right = the
 * compartment exhales, wrong = a repair conversation. Repair is never a
 * fail state; the only way a relay ends unfinished is the station
 * arriving, and then it waits as an adhuri baat — no punishment, no
 * streak, no disappointed ghost (wall rule).
 */

import type {
  Phrase,
  RegisterFeature,
  RegisterRequirement,
  Relay,
  ToneOutcome,
  ToneVerdict,
} from '../content/relays';

export type { Phrase, RegisterFeature, Relay, ToneOutcome, ToneVerdict };

export type RelayPhase = 'listen' | 'learn' | 'carry' | 'return' | 'done' | 'adhuri';

export interface DeliveryAttempt {
  utterance: string;
  verdict: ToneVerdict;
  /** 1-based attempt number within the carry phase. */
  attempt: number;
}

export interface RelaySession {
  relay: Relay;
  phase: RelayPhase;
  minutesToAlight: number;
  attempts: DeliveryAttempt[];
  returnAttempts: DeliveryAttempt[];
  repairCount: number;
  /** Verdict that opened the return leg, once delivered. */
  deliveredVerdict: ToneVerdict | null;
  /** Verdict on the checked carry-back utterance, once returned. */
  returnedVerdict: ToneVerdict | null;
  history: { phase: RelayPhase; event: string }[];
}

export type RelayEvent =
  | { type: 'heard' }
  | { type: 'learned' }
  | { type: 'deliver'; utterance: string }
  /** The return leg is spoken: utterance is checked against
   *  relay.returnRegister. A bare click earns no stamp. */
  | { type: 'returned'; utterance: string }
  | { type: 'alight' };

export interface TransitionResult {
  ok: boolean;
  session: RelaySession;
  /** Present on deliver/returned events: the deterministic verdict. */
  delivery?: DeliveryResult;
  /** Why a transition was refused (session returned unchanged). */
  reason?: string;
}

export interface DeliveryResult {
  verdict: ToneVerdict;
  /** True only on exhale. Cold/cheeky/repair all route to repair, never fail. */
  passed: boolean;
  intent: { matchedGroupIds: string[]; missingGroupIds: string[]; missingLabels: string[] };
  /** Kannada intent coverage: every group must match a Kannada variant. */
  kannadaCoverage: { matched: number; total: number; ratio: number };
  register: {
    featuresPresent: RegisterFeature[];
    featuresMissing: RegisterFeature[];
    kinship: boolean;
    /** A polite VERB was present (pronouns do not count). */
    polite: boolean;
    politePronoun: boolean;
    familiar: boolean;
    familiarVerb: boolean;
    formal: boolean;
    softener: boolean;
    warmth: boolean;
  };
  forbiddenHit: string | null;
  negationHit: string | null;
  /** English-dominant utterance (garnish included). Never carries. */
  englishOnly: boolean;
  englishDominant: boolean;
  /** Quoted/reported speech was present and excluded from tone checks. */
  quotedSpeech: boolean;
  outcome: ToneOutcome;
  /** Specific, diegetic next-step hint, generated from what matched. */
  hint: string;
  /** Gossip/kinship delta: exhale warms; cold/cheeky/repair earn nothing. */
  kinshipDelta: number;
}

/** In-fiction clock cost of one spoken attempt (deliver or return). */
export const ATTEMPT_CLOCK_MINUTES = 1;

// ---------------------------------------------------------------------------
// Normalisation + token/suffix-aware marker matching
// ---------------------------------------------------------------------------

/** Lowercase, strip diacritics (ā→a, ṭ→t, ḷ→l…), drop punctuation/ZWNJ. */
export function normalizeUtterance(text: string): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‌‍]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()\-—–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NATIVE_SCRIPT = /[ಀ-೿]/;
const tokensOf = (normalized: string): string[] =>
  normalized ? normalized.split(' ').filter(Boolean) : [];

/** Romanisation folding: annaa≈anna, maadi≈madi, swalpa≈svalpa.
 *  Never applied to forbidden checks (saari must not fold into sari). */
function foldRoman(token: string): string {
  return token
    .replace(/w/g, 'v')
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'e')
    .replace(/oo+/g, 'o')
    .replace(/uu+/g, 'u');
}

/** Suffixes a native marker may carry (case/emphasis), so ಅಮ್ಮನಿಗೆ counts
 *  for ಅಮ್ಮ but ಕೊಡುತ್ತೇನೆ does not count for ಕೊಡು and ಹೇಳಿದ್ದೀನಿ not ಹೇಳಿ. */
const NATIVE_SUFFIXES = new Set([
  'ಗೆ', 'ನಿಗೆ', 'ಯಿಗೆ', 'ಕ್ಕೆ', 'ಅಲ್ಲಿ', 'ಯಲ್ಲಿ', 'ದಲ್ಲಿ', 'ಇಂದ', 'ಯಿಂದ',
  'ನಿಂದ', 'ಗಳನ್ನು', 'ಗಳಿಗೆ', 'ರಿಗೆ', 'ಅನ್ನು', 'ನ್ನು', 'ನು', 'ದು', 'ಯು',
  'ವು', 'ಗೂ', 'ನೂ', 'ಊ', 'ಏ', 'ಅಂತೆ', 'ಅಂತ', 'ಹತ್ರ', 'ಪಕ್ಕ',
]);
const ROMAN_SUFFIXES = new Set([
  'galu', 'ge', 'nige', 'yige', 'lli', 'alli', 'yalli', 'inda', 'nnu',
  'nu', 'du', 'yu', 'vu', 'gu', 'a', 'aa', 'e', 'i', 'u',
]);

function tokenMatch(token: string, markerToken: string, exactRoman: boolean): boolean {
  if (NATIVE_SCRIPT.test(markerToken)) {
    if (token === markerToken) return true;
    return (
      token.startsWith(markerToken) &&
      NATIVE_SUFFIXES.has(token.slice(markerToken.length))
    );
  }
  const t = exactRoman ? token : foldRoman(token);
  const m = exactRoman ? markerToken : foldRoman(markerToken);
  if (t === m) return true;
  // Long roman markers may carry a case suffix (dhanyavada→…galu,
  // kodtira→kodtiraa); short ones (ey, ba) must be whole words.
  return (
    m.length >= 4 &&
    t.startsWith(m) &&
    ROMAN_SUFFIXES.has(t.slice(m.length))
  );
}

/** Marker (possibly multiword) match over tokens — never raw substring. */
function markerHit(tokens: string[], marker: string, exactRoman = false): boolean {
  const mt = tokensOf(normalizeUtterance(marker));
  if (mt.length === 0 || mt.length > tokens.length) return false;
  for (let i = 0; i + mt.length <= tokens.length; i++) {
    if (mt.every((m, j) => tokenMatch(tokens[i + j], m, exactRoman))) return true;
  }
  return false;
}

function anyHit(
  tokens: string[],
  markers: string[] | undefined,
  exactRoman = false,
): string | null {
  for (const marker of markers ?? []) {
    if (markerHit(tokens, marker, exactRoman)) return marker;
  }
  return null;
}

/**
 * Strip quoted and reported speech for TONE checks: carrying someone
 * else's words is the game's core verb, so "magu kodu anta helida"
 * (the child said "give") is not cheekiness. Intent/forbidden/negation
 * still see the full utterance — an apology inside quotes still breaks
 * relay 2, because Ajji never said it.
 */
function stripQuotedForTone(raw: string): { tokens: string[]; quoted: boolean } {
  let quoted = false;
  const unquoted = (raw ?? '').replace(
    /"[^"]*"|“[^”]*”|'[^']*'|‘[^’]*’/g,
    () => {
      quoted = true;
      return ' ';
    },
  );
  let tokens = tokensOf(normalizeUtterance(unquoted));
  // Reported clause: … anta (avaru) helidru/anda/helida — drop through anta.
  const reportVerbs = new Set([
    'helida', 'helidru', 'helidare', 'heliddare', 'anda', 'andru',
    'ಹೇಳಿದ', 'ಹೇಳಿದ್ರು', 'ಹೇಳಿದ್ದಾರೆ', 'ಅಂದ', 'ಅಂದ್ರು',
  ]);
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== 'anta' && tokens[i] !== 'ಅಂತ') continue;
    const next = tokens.slice(i + 1, i + 3);
    if (next.some((t) => reportVerbs.has(t))) {
      tokens = tokens.slice(i + 1);
      quoted = true;
      break;
    }
  }
  return { tokens, quoted };
}

// ---------------------------------------------------------------------------
// English-dominance: garnish does not launder an English sentence
// ---------------------------------------------------------------------------

const ENGLISH_WORDS = new Set(
  (
    'the a an and or but please excuse me you your yours he she they we i ' +
    'give gave gives move seat window child kid boy girl thanks thank so ' +
    'much right now this that there here is are was were be been will ' +
    'would can could should want wants wanted let make made say said ' +
    'says tell told ask asked sorry forgive eat taste food rice extra ' +
    'spice spicy mother mom father dad call evening tonight morning ' +
    'job work got get rest stop driving drive home little bit some any ' +
    'for to of in on at with without from by my his her their our him ' +
    'them us who what when where why how not no yes very really just ' +
    'also too again still already about into over under near beside ' +
    'next sit sitting stand standing look looking count counting bridge'
  ).split(' '),
);

/** Romanised Kannada vocabulary beyond the marker lists, so valid typed
 *  Kannada is not misread as English. Loanwords (adjust/auto/photo)
 *  count as Kannada-side: Bangalore speech, not English dominance. */
const KNOWN_KANNADA = new Set(
  (
    'maguvige magu putta pakka setuve enisoke ase padtiddane avanu avanige ' +
    'avaru avalige avarige ajji amma appa anna akka ankal nimma nimage ' +
    'nanage nanna ninna ninage maneli manege hatra ide iddare idde gottu ' +
    'illa hakilla ishta khara hunase puliyogare madiddare madiddini ' +
    'helidru helidare bartide bartini bartarante madtale madtane madtini ' +
    'madtarante sanje kare uta ajji photo foto phone fonu adjust auto ' +
    'ato kelasa siktu sikkide bengalurinali bengaluru madduru maddur ' +
    'dodda chikka svalpa swalpa jaga kitaki kitki kshamisi dayavittu ' +
    'sari sarina maga chinnu arjun imran lakshmi prakash kamala rahim ' +
    'basavaraju sunitha meenakshi tindi dabba chai coffee snehita bega ' +
    'innu aytu aythu baralla alalla anda andru tindru vishranti arama'
  ).split(' '),
);

function englishDominance(
  tokens: string[],
  req: RegisterRequirement,
): { dominant: boolean; englishTokens: number; kannadaTokens: number } {
  const vocab = new Set<string>(KNOWN_KANNADA);
  const collect = (markers?: string[]) => {
    for (const marker of markers ?? []) {
      for (const t of tokensOf(normalizeUtterance(marker))) {
        if (!NATIVE_SCRIPT.test(t)) vocab.add(foldRoman(t));
      }
    }
  };
  collect(req.kinshipTerms);
  collect(req.politeMarkers);
  collect(req.politePronouns);
  collect(req.familiarMarkers);
  collect(req.softeners);
  collect(req.warmthMarkers);
  for (const g of req.intentGroups) collect(g.variants);

  let englishTokens = 0;
  let kannadaTokens = 0;
  for (const token of tokens) {
    if (NATIVE_SCRIPT.test(token)) {
      kannadaTokens++;
    } else if (vocab.has(foldRoman(token)) || vocab.has(token)) {
      kannadaTokens++;
    } else if (ENGLISH_WORDS.has(token)) {
      englishTokens++;
    }
    // Unknown roman tokens count for neither side: unlisted Kannada
    // must not be punished, and the lexicon catches gamer English.
  }
  const total = englishTokens + kannadaTokens;
  const dominant =
    englishTokens >= 3 && total > 0 && englishTokens / total > 0.4;
  return { dominant, englishTokens, kannadaTokens };
}

// ---------------------------------------------------------------------------
// Deterministic intent + register checker (rules decide; LLM only performs)
// ---------------------------------------------------------------------------

function checkAgainst(
  relay: Relay,
  req: RegisterRequirement,
  utterance: string,
): DeliveryResult {
  const text = normalizeUtterance(utterance ?? '');
  const tokens = tokensOf(text);
  const tone = stripQuotedForTone(utterance ?? '');

  const kinship = anyHit(tokens, req.kinshipTerms) !== null;
  const polite = anyHit(tokens, req.politeMarkers) !== null;
  const politePronoun = anyHit(tokens, req.politePronouns) !== null;
  const familiar = anyHit(tone.tokens, req.familiarMarkers) !== null;
  const familiarVerb =
    anyHit(tone.tokens, req.familiarVerbMarkers ?? req.familiarMarkers) !== null;
  const formal = anyHit(tone.tokens, req.formalMarkers) !== null;
  const softener = anyHit(tokens, req.softeners) !== null;
  const warmth = anyHit(tokens, req.warmthMarkers) !== null;
  // Forbidden/negation: exact roman tokens (saari ≠ sari), full utterance.
  const forbiddenHit = anyHit(tokens, req.forbiddenMarkers, true);
  const negationHit = anyHit(tokens, req.negationMarkers, true);

  const featurePresent: Record<RegisterFeature, boolean> = {
    kinship,
    'polite-verb': polite,
    softener,
    'familiar-verb': familiarVerb,
    warmth,
  };
  const featuresPresent = req.mustHave.filter((f) => featurePresent[f]);
  const featuresMissing = req.mustHave.filter((f) => !featurePresent[f]);

  // Every intent group needs a KANNADA variant. English variants are
  // understood-for-hint only; they never satisfy a group.
  const matchedGroupIds: string[] = [];
  const missingGroupIds: string[] = [];
  const missingLabels: string[] = [];
  const englishUnderstoodLabels: string[] = [];
  for (const group of req.intentGroups) {
    if (anyHit(tokens, group.variants) !== null) {
      matchedGroupIds.push(group.id);
    } else {
      missingGroupIds.push(group.id);
      missingLabels.push(group.label);
      if (anyHit(tokens, group.englishVariants) !== null) {
        englishUnderstoodLabels.push(group.label);
      }
    }
  }
  const total = req.intentGroups.length;
  const kannadaCoverage = {
    matched: matchedGroupIds.length,
    total,
    ratio: total === 0 ? 1 : matchedGroupIds.length / total,
  };
  const { dominant: englishDominant } = englishDominance(tokens, req);
  const englishOnly = englishDominant;

  const base = {
    intent: { matchedGroupIds, missingGroupIds, missingLabels },
    kannadaCoverage,
    register: {
      featuresPresent,
      featuresMissing,
      kinship,
      polite,
      politePronoun,
      familiar,
      familiarVerb,
      formal,
      softener,
      warmth,
    },
    forbiddenHit,
    negationHit,
    englishOnly,
    englishDominant,
    quotedSpeech: tone.quoted,
  };
  const decide = (verdict: ToneVerdict, hint: string): DeliveryResult => ({
    ...base,
    verdict,
    passed: verdict === 'exhale',
    outcome: relay.toneOutcomes[verdict],
    hint,
    // Cold/cheeky earn no kinship: insulting an elder warms nobody.
    kinshipDelta: verdict === 'exhale' ? 2 : 0,
  });

  if (!text) {
    return decide('repair', 'Silence is also a sentence, but not this one. Try the borrowed words, even broken.');
  }
  if (forbiddenHit) {
    return decide(req.forbiddenVerdict ?? 'repair', req.forbiddenHint ?? relay.toneOutcomes.repair.coachHint);
  }
  if (englishDominant) {
    return decide(
      'repair',
      'Understood — and that is the problem. A Kannada word or two as garnish does not carry an English sentence; trust only moves when you try the local form. Say it in Kannada, even broken: ' +
        relay.sentenceToCarry.phonetic,
    );
  }
  if (negationHit) {
    return decide(
      'repair',
      req.negationHint ??
        'That said the opposite of the sentence you were given. Carry the promise as it was handed to you.',
    );
  }
  // Tone before completeness: cold/cheeky is a reaction to learn from,
  // and it must be named even when intent is also missing.
  if (req.target === 'child') {
    // Polite verb/pronoun to a child is distance — even beside ನೀನು.
    if (formal || polite || politePronoun) {
      return decide('cold', relay.toneOutcomes.cold.coachHint);
    }
  } else if (req.target === 'peer') {
    // Peer ≠ elder: "sir" to Prakash cancels the kinship outright (cold),
    // while a familiar pronoun beside ಅಣ್ಣಾ is peer warmth. A familiar
    // imperative (ಕೊಡು/ತಿನ್ನು) is still cheeky — he is a grieving son,
    // not Amit's friend.
    if (formal) return decide('cold', relay.toneOutcomes.cold.coachHint);
    if (familiarVerb) return decide('cheeky', relay.toneOutcomes.cheeky.coachHint);
    if (familiar && !kinship) return decide('cheeky', relay.toneOutcomes.cheeky.coachHint);
  } else {
    if (familiar) {
      return decide(
        'cheeky',
        formal && kinship
          ? relay.toneOutcomes.cheeky.coachHint + ' And drop the "sir" too — family and distance cancel out.'
          : relay.toneOutcomes.cheeky.coachHint,
      );
    }
    if (formal && !kinship) return decide('cold', relay.toneOutcomes.cold.coachHint);
    if (formal && kinship) {
      return decide('repair', 'Family and "sir" in one breath cancel out. Keep the kinship, drop the distance.');
    }
  }
  if (missingGroupIds.length > 0 || featuresMissing.length > 0) {
    const names: Record<RegisterFeature, string> = {
      kinship: 'a kinship term (ಅಣ್ಣಾ / ಅಕ್ಕಾ / ಅಜ್ಜಿ / ಅಂಕಲ್)',
      'polite-verb': 'a polite verb (-īri form, e.g. ಕೊಡ್ತೀರಾ — a pronoun like ನಿಮ್ಮ is not a verb)',
      softener: 'a softener (ಸ್ವಲ್ಪ / ದಯವಿಟ್ಟು)',
      'familiar-verb': 'a familiar verb (ನೀನು form, e.g. ಮಾಡು — ನೀನು alone is not a verb)',
      warmth: 'warmth (his name, ಸರಿನಾ)',
    };
    const parts: string[] = [];
    if (missingGroupIds.length > 0) {
      parts.push(`still missing: ${missingLabels.join('; ')}`);
      if (englishUnderstoodLabels.length > 0) {
        parts.push(
          `(${englishUnderstoodLabels.join('; ')} was understood in English — it has to arrive in Kannada)`,
        );
      }
    }
    if (featuresMissing.length > 0) {
      parts.push(`the sentence still needs ${featuresMissing.map((f) => names[f]).join(' and ')}`);
    }
    return decide('repair', `The sentence has not arrived yet — ${parts.join('; ')}.`);
  }
  // Exhale hint generated from what actually matched — never praise a
  // move the player did not make (e.g. quoting the son in relay 3b).
  const quotedSon =
    tone.quoted || anyHit(tokens, ['ಅಪ್ಪಾ', 'appa']) !== null;
  const hint =
    relay.id === 'kn-relay-3b-imran-job' && !quotedSon
      ? 'Job, got it, auto, rest — with ಅಂಕಲ್ in front. It landed as family news, not an announcement.'
      : relay.toneOutcomes.exhale.coachHint;
  return decide('exhale', hint);
}

export function checkDelivery(relay: Relay, utterance: string): DeliveryResult {
  return checkAgainst(relay, relay.register, utterance);
}

/** The carry-back leg, checked against its own register requirement. */
export function checkReturn(relay: Relay, utterance: string): DeliveryResult {
  return checkAgainst(relay, relay.returnRegister, utterance);
}

// ---------------------------------------------------------------------------
// State machine: Listen → Learn → Carry → Return → Done | Adhuri
// ---------------------------------------------------------------------------

export function createRelaySession(
  relay: Relay,
  opts: { minutesToAlight?: number } = {},
): RelaySession {
  const requested = opts.minutesToAlight;
  const minutesToAlight =
    requested !== undefined && Number.isFinite(requested)
      ? Math.max(0, requested)
      : relay.alightStation.minutesFromBoarding;
  return {
    relay,
    phase: 'listen',
    minutesToAlight,
    attempts: [],
    returnAttempts: [],
    repairCount: 0,
    deliveredVerdict: null,
    returnedVerdict: null,
    history: [{ phase: 'listen', event: 'created' }],
  };
}

function advance(session: RelaySession, phase: RelayPhase, event: string, patch: Partial<RelaySession> = {}): RelaySession {
  return {
    ...session,
    ...patch,
    phase,
    history: [...session.history, { phase, event }],
  };
}

export function transition(session: RelaySession, event: RelayEvent): TransitionResult {
  const refuse = (reason: string): TransitionResult => ({ ok: false, session, reason });

  switch (event.type) {
    case 'heard':
      if (session.phase !== 'listen') return refuse(`heard is only valid while listening (now: ${session.phase})`);
      return { ok: true, session: advance(session, 'learn', 'heard') };

    case 'learned':
      if (session.phase !== 'learn') return refuse(`learned is only valid while learning (now: ${session.phase})`);
      return { ok: true, session: advance(session, 'carry', 'learned') };

    case 'deliver': {
      if (session.phase !== 'carry') return refuse(`deliver is only valid while carrying (now: ${session.phase})`);
      const delivery = checkDelivery(session.relay, event.utterance);
      const attempt: DeliveryAttempt = {
        utterance: event.utterance,
        verdict: delivery.verdict,
        attempt: session.attempts.length + 1,
      };
      const attempts = [...session.attempts, attempt];
      // Speaking takes time: every attempt consumes clock minutes, so
      // repair loops are not free and urgency actually arrives.
      const minutesToAlight = session.minutesToAlight - ATTEMPT_CLOCK_MINUTES;
      const patch: Partial<RelaySession> = {
        attempts,
        minutesToAlight: Math.max(0, minutesToAlight),
        ...(delivery.passed
          ? { deliveredVerdict: delivery.verdict }
          : { repairCount: session.repairCount + 1 }),
      };
      if (minutesToAlight <= 0) {
        // The station arrived mid-sentence. Even an exhale here leaves
        // the return leg unfinished — adhuri, with the delivery kept.
        return {
          ok: true,
          delivery,
          session: advance(session, 'adhuri', `alighted:${session.relay.alightStation.name}`, patch),
        };
      }
      if (delivery.passed) {
        return { ok: true, delivery, session: advance(session, 'return', 'delivered:exhale', patch) };
      }
      // Cold / cheeky / repair: stay in carry. The repair conversation is
      // the lesson; there is no fail state to fall into.
      return {
        ok: true,
        delivery,
        session: advance(session, 'carry', `delivered:${delivery.verdict}`, patch),
      };
    }

    case 'returned': {
      if (session.phase !== 'return') return refuse(`returned is only valid on the return leg (now: ${session.phase})`);
      if (!event.utterance || !normalizeUtterance(event.utterance)) {
        return refuse('the return leg is spoken, not clicked — carry the reply back in words');
      }
      const delivery = checkReturn(session.relay, event.utterance);
      const attempt: DeliveryAttempt = {
        utterance: event.utterance,
        verdict: delivery.verdict,
        attempt: session.returnAttempts.length + 1,
      };
      const returnAttempts = [...session.returnAttempts, attempt];
      const minutesToAlight = Math.max(
        0,
        session.minutesToAlight - ATTEMPT_CLOCK_MINUTES,
      );
      if (delivery.passed) {
        return {
          ok: true,
          delivery,
          session: advance(session, 'done', 'returned:exhale', {
            returnAttempts,
            returnedVerdict: delivery.verdict,
            minutesToAlight,
          }),
        };
      }
      return {
        ok: true,
        delivery,
        session: advance(session, 'return', `returned:${delivery.verdict}`, {
          returnAttempts,
          repairCount: session.repairCount + 1,
          minutesToAlight,
        }),
      };
    }

    case 'alight':
      if (session.phase === 'done' || session.phase === 'adhuri') {
        // The station arriving after completion changes nothing; the baat
        // was finished, and finished baatein stay finished.
        return { ok: true, session };
      }
      return {
        ok: true,
        session: advance(session, 'adhuri', `alighted:${session.relay.alightStation.name}`, {
          minutesToAlight: 0,
        }),
      };
  }
}

/** Alight clock: the station arrives whether Amit is ready or not.
 *  A clock glitch (NaN/Infinity/negative) must not kill a baat. */
export function tick(session: RelaySession, minutes: number): TransitionResult {
  if (!Number.isFinite(minutes) || minutes < 0) {
    return {
      ok: false,
      session,
      reason: `tick minutes must be a finite, non-negative number (got ${minutes})`,
    };
  }
  if (session.phase === 'done' || session.phase === 'adhuri') return { ok: true, session };
  const remaining = session.minutesToAlight - minutes;
  if (remaining > 0) {
    return { ok: true, session: { ...session, minutesToAlight: remaining } };
  }
  return transition({ ...session, minutesToAlight: 0 }, { type: 'alight' });
}

export const isComplete = (s: RelaySession): boolean => s.phase === 'done';
export const isAdhuri = (s: RelaySession): boolean => s.phase === 'adhuri';

// ---------------------------------------------------------------------------
// Squeeze triage: two owners, one station — choose, delegate, or rush
// ---------------------------------------------------------------------------

export type SqueezeChoice = 'a-first' | 'b-first' | 'delegate-a' | 'delegate-b' | 'rush';

export interface SqueezePlan {
  choice: SqueezeChoice;
  /** Leg ids in the order Amit personally carries them. */
  order: string[];
  delegatedLegId: string | null;
  delegateWho: string | null;
  toneRisk: string | null;
  /** Minutes Amit personally needs, against the squeeze window. */
  minutesNeeded: number;
  windowMinutes: number;
  /** Honest forecast: can both legs finish before the station, on paper? */
  fitsWindow: boolean;
  consequence: string;
}

export function planSqueeze(relay: Relay, choice: SqueezeChoice): SqueezePlan {
  if (!relay.parallel || !relay.squeeze) {
    throw new Error(`planSqueeze: relay ${relay.id} has no parallel owner`);
  }
  const a = relay;
  const b = relay.parallel;
  const windowMinutes = relay.squeeze.windowMinutes;
  const base = { choice, windowMinutes };
  switch (choice) {
    case 'a-first':
    case 'b-first': {
      const order = choice === 'a-first' ? [a.id, b.id] : [b.id, a.id];
      const minutesNeeded = a.estimatedMinutes + b.estimatedMinutes;
      return {
        ...base, order, delegatedLegId: null, delegateWho: null, toneRisk: null,
        minutesNeeded, fitsWindow: minutesNeeded <= windowMinutes,
        consequence:
          minutesNeeded <= windowMinutes
            ? 'Both legs fit if neither needs a repair conversation. One cold or cheeky delivery eats the margin.'
            : 'On paper this does not fit. The second owner will likely go adhuri unless a delivery exhales first try.',
      };
    }
    case 'delegate-a':
    case 'delegate-b': {
      const delegated = choice === 'delegate-a' ? a : b;
      const mine = choice === 'delegate-a' ? b : a;
      return {
        ...base, order: [mine.id], delegatedLegId: delegated.id,
        delegateWho: relay.squeeze.delegateOption.who,
        toneRisk: relay.squeeze.delegateOption.toneRisk,
        minutesNeeded: mine.estimatedMinutes,
        fitsWindow: mine.estimatedMinutes <= windowMinutes,
        consequence: `Amit carries one sentence well; ${relay.squeeze.delegateOption.who} carries the other in their own tone. The outcome is theirs, not Amit's — and the diary records it that way.`,
      };
    }
    case 'rush': {
      const minutesNeeded = Math.ceil((a.estimatedMinutes + b.estimatedMinutes) * 0.75);
      return {
        ...base, order: [a.id, b.id], delegatedLegId: null, delegateWho: null,
        toneRisk: 'Rushing strips softeners first. Expect at least one repair conversation — which costs the time rushing saved. The checker does not waive softeners for speed.',
        minutesNeeded, fitsWindow: minutesNeeded <= windowMinutes,
        consequence: 'Both owners get a hurried Amit. Speed is a register too, and everybody on the train can hear it.',
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Adhuri-baat persistence (localStorage-ready, storage injected)
// Strict parse, corruption-preserving save, quota-safe: never throws.
// ---------------------------------------------------------------------------

export const ADHURI_STORAGE_KEY = 'adhuri-baat:v1';
export const ADHURI_BACKUP_KEY = 'adhuri-baat:v1:corrupt-backup';

export interface AdhuriBaatRecord {
  version: 1;
  relayId: string;
  title: string;
  giverName: string;
  receiverName: string;
  /** The sentence, or a placeholder if Amit never heard it (no spoiler). */
  sentence: Phrase;
  sentenceHeard: boolean;
  /** How far the baat got before the station arrived. */
  phaseReached: Exclude<RelayPhase, 'done' | 'adhuri'>;
  alightStation: string;
  toneHistory: ToneVerdict[];
  repairCount: number;
  /** Delivery verdict if the carry leg already exhaled (return pending). */
  deliveredVerdict: ToneVerdict | null;
  returnedVerdict: ToneVerdict | null;
  /** ISO timestamp, supplied by caller (engine stays pure). */
  savedAt: string;
  /** How it returns, changed, on a future journey. Waits; never reproaches. */
  returnHint: string;
  diaryLine: string;
}

export interface RelayLedgerEntry {
  relayId: string;
  title: string;
  stampId: string;
  canDo: string;
  diaryLine: string;
  sentenceNative: string;
  sentencePhonetic: string;
  deliveredVerdict: ToneVerdict;
  returnedVerdict: ToneVerdict;
  repairCount: number;
  completedAt: string;
}

/** Build the persistence record for an adhuri session; null if not adhuri. */
export function adhuriRecordFor(session: RelaySession, savedAt: string): AdhuriBaatRecord | null {
  if (session.phase !== 'adhuri') return null;
  const phaseReached = [...session.history]
    .reverse()
    .find((h) => h.phase !== 'adhuri')?.phase;
  const relay = session.relay;
  const reached = (phaseReached ?? 'listen') as AdhuriBaatRecord['phaseReached'];
  // Alighting before the sentence was heard must not persist it:
  // diary spoiler by storage is still a spoiler.
  const sentenceHeard = reached === 'carry' || reached === 'return';
  return {
    version: 1,
    relayId: relay.id,
    title: relay.title,
    giverName: relay.giver.name,
    receiverName: relay.receiver.name,
    sentence: sentenceHeard
      ? relay.sentenceToCarry
      : {
          native: '…',
          phonetic: '',
          gloss: 'Not heard yet — the sentence still waits with its giver.',
        },
    sentenceHeard,
    phaseReached: reached,
    alightStation: relay.alightStation.name,
    toneHistory: session.attempts.map((a) => a.verdict),
    repairCount: session.repairCount,
    deliveredVerdict: session.deliveredVerdict,
    returnedVerdict: session.returnedVerdict,
    savedAt,
    returnHint: relay.adhuriReturnHint,
    diaryLine: `Unfinished at ${relay.alightStation.name}: ${relay.giver.name} → ${relay.receiver.name}. It waits.`,
  };
}

/** Diary ledger entry: stamp requires exhale delivery AND checked
 *  return bend. Clicks alone earn nothing. Null otherwise. */
export function ledgerEntryFor(session: RelaySession, completedAt: string): RelayLedgerEntry | null {
  if (
    session.phase !== 'done' ||
    session.deliveredVerdict !== 'exhale' ||
    session.returnedVerdict !== 'exhale'
  ) {
    return null;
  }
  const relay = session.relay;
  return {
    relayId: relay.id,
    title: relay.title,
    stampId: relay.stamp.id,
    canDo: relay.stamp.canDo,
    diaryLine: relay.stamp.diaryLine,
    sentenceNative: relay.sentenceToCarry.native,
    sentencePhonetic: relay.sentenceToCarry.phonetic,
    deliveredVerdict: session.deliveredVerdict,
    returnedVerdict: session.returnedVerdict,
    repairCount: session.repairCount,
    completedAt,
  };
}

/** Rehydrate a resumable session from an adhuri record (write-only no more). */
export function sessionFromAdhuri(
  record: AdhuriBaatRecord,
  relay: Relay,
): RelaySession | null {
  if (record.relayId !== relay.id) return null;
  const base = createRelaySession(relay);
  return {
    ...base,
    phase: record.phaseReached,
    attempts: record.toneHistory.map((verdict, i) => ({
      utterance: '',
      verdict,
      attempt: i + 1,
    })),
    repairCount: record.repairCount,
    deliveredVerdict:
      record.deliveredVerdict ??
      (record.phaseReached === 'return' ? 'exhale' : null),
    returnedVerdict: record.returnedVerdict ?? null,
    history: [{ phase: record.phaseReached, event: 'resumed-from-adhuri' }],
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function serializeAdhuri(records: AdhuriBaatRecord[]): string {
  return JSON.stringify({ version: 1, records });
}

const VERDICTS: ToneVerdict[] = ['exhale', 'cold', 'cheeky', 'repair'];
const PHASES_REACHED = ['listen', 'learn', 'carry', 'return'];
const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0;

function validRecord(raw: unknown): AdhuriBaatRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const sentence = r.sentence as Record<string, unknown> | undefined;
  if (
    r.version !== 1 ||
    !isNonEmptyString(r.relayId) ||
    !isNonEmptyString(r.title) ||
    !isNonEmptyString(r.giverName) ||
    !isNonEmptyString(r.receiverName) ||
    !isNonEmptyString(r.alightStation) ||
    !isNonEmptyString(r.returnHint) ||
    !isNonEmptyString(r.diaryLine) ||
    typeof sentence !== 'object' ||
    sentence === null ||
    !isNonEmptyString(sentence.native) ||
    typeof sentence.phonetic !== 'string' ||
    typeof sentence.gloss !== 'string' ||
    !PHASES_REACHED.includes(r.phaseReached as string) ||
    !Array.isArray(r.toneHistory) ||
    !r.toneHistory.every((v) => VERDICTS.includes(v as ToneVerdict)) ||
    typeof r.repairCount !== 'number' ||
    !Number.isInteger(r.repairCount) ||
    r.repairCount < 0 ||
    !isNonEmptyString(r.savedAt) ||
    !Number.isFinite(Date.parse(r.savedAt))
  ) {
    return null;
  }
  if (sentence.chunks !== undefined) {
    if (
      !Array.isArray(sentence.chunks) ||
      !sentence.chunks.every(
        (c) =>
          typeof c === 'object' &&
          c !== null &&
          isNonEmptyString((c as Record<string, unknown>).native) &&
          typeof (c as Record<string, unknown>).phonetic === 'string' &&
          typeof (c as Record<string, unknown>).gloss === 'string',
      )
    ) {
      return null;
    }
  }
  const verdictOrNull = (v: unknown): ToneVerdict | null | undefined =>
    v === undefined || v === null
      ? null
      : VERDICTS.includes(v as ToneVerdict)
        ? (v as ToneVerdict)
        : undefined;
  const deliveredVerdict = verdictOrNull(r.deliveredVerdict);
  const returnedVerdict = verdictOrNull(r.returnedVerdict);
  if (deliveredVerdict === undefined || returnedVerdict === undefined) return null;
  return {
    ...(raw as AdhuriBaatRecord),
    sentenceHeard:
      typeof r.sentenceHeard === 'boolean'
        ? r.sentenceHeard
        : r.phaseReached === 'carry' || r.phaseReached === 'return',
    deliveredVerdict,
    returnedVerdict,
  };
}

interface InspectedAdhuri {
  status: 'empty' | 'ok' | 'corrupt';
  records: AdhuriBaatRecord[];
}

/** Strict inspection: skeleton records, foreign envelope versions, bad
 *  phases/counts/timestamps are corruption, not data. Duplicate
 *  relayIds dedupe (last wins — one baat, one record). */
function inspectAdhuri(json: string | null | undefined): InspectedAdhuri {
  if (!json) return { status: 'empty', records: [] };
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { status: 'corrupt', records: [] };
  }
  if (typeof data !== 'object' || data === null) {
    return { status: 'corrupt', records: [] };
  }
  const envelope = data as { version?: unknown; records?: unknown };
  if (envelope.version !== 1 || !Array.isArray(envelope.records)) {
    return { status: 'corrupt', records: [] };
  }
  const byRelay = new Map<string, AdhuriBaatRecord>();
  let corrupt = false;
  for (const raw of envelope.records) {
    const record = validRecord(raw);
    if (record) byRelay.set(record.relayId, record);
    else corrupt = true;
  }
  return {
    status: corrupt ? 'corrupt' : 'ok',
    records: [...byRelay.values()],
  };
}

/** Strict parse: corrupt or foreign data yields only valid records. */
export function parseAdhuri(json: string | null | undefined): AdhuriBaatRecord[] {
  return inspectAdhuri(json).records;
}

/** Load never throws: private-mode getItem failures read as empty. */
export function loadAdhuri(storage: StorageLike): AdhuriBaatRecord[] {
  try {
    return parseAdhuri(storage.getItem(ADHURI_STORAGE_KEY));
  } catch {
    return [];
  }
}

export interface AdhuriSaveResult {
  /** Records actually stored after the operation (prior records on failure). */
  records: AdhuriBaatRecord[];
  saved: boolean;
  /** A corrupt prior blob was preserved under ADHURI_BACKUP_KEY. */
  preservedCorruptBackup: boolean;
  error?: string;
}

function writeAdhuri(
  storage: StorageLike,
  mutate: (records: AdhuriBaatRecord[]) => AdhuriBaatRecord[],
): AdhuriSaveResult {
  let raw: string | null;
  try {
    raw = storage.getItem(ADHURI_STORAGE_KEY);
  } catch (err) {
    return {
      records: [],
      saved: false,
      preservedCorruptBackup: false,
      error: `storage read failed: ${String(err)}`,
    };
  }
  const inspected = inspectAdhuri(raw);
  let preservedCorruptBackup = false;
  if (inspected.status === 'corrupt' && raw) {
    // Never destroy prior baatein: preserve the raw blob before writing.
    // If even the backup cannot be written, abort rather than overwrite.
    try {
      storage.setItem(ADHURI_BACKUP_KEY, raw);
      preservedCorruptBackup = true;
    } catch (err) {
      return {
        records: inspected.records,
        saved: false,
        preservedCorruptBackup: false,
        error: `corrupt prior data could not be preserved, save aborted: ${String(err)}`,
      };
    }
  }
  const next = mutate(inspected.records);
  try {
    storage.setItem(ADHURI_STORAGE_KEY, serializeAdhuri(next));
  } catch (err) {
    // Quota/private-mode: prior stored records remain untouched.
    return {
      records: inspected.records,
      saved: false,
      preservedCorruptBackup,
      error: `storage write failed: ${String(err)}`,
    };
  }
  return { records: next, saved: true, preservedCorruptBackup };
}

/** Upsert by relayId: a baat that goes adhuri twice is still one baat.
 *  Quota-safe and corruption-preserving; check result.saved. */
export function saveAdhuri(storage: StorageLike, record: AdhuriBaatRecord): AdhuriSaveResult {
  return writeAdhuri(storage, (records) => [
    ...records.filter((r) => r.relayId !== record.relayId),
    record,
  ]);
}

export function clearAdhuri(storage: StorageLike, relayId: string): AdhuriSaveResult {
  return writeAdhuri(storage, (records) =>
    records.filter((r) => r.relayId !== relayId),
  );
}
