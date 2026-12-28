// BOL §2 — Three rings of language.
//
// Every voice aboard belongs to one ring, relative to the player:
//   target  — the language being learned. Teaching and gates.
//   home    — the language the player already speaks. Comfort, bridge.
//   passing — every other language aboard. Wonder, side discoveries.
//
// The load-bearing rule: ONLY target-ring speech can lock a door.
// Home and passing speech is never required to progress.
//
// Pure data + decisions only; rendering lives in src/ui/ringBubbles.ts.

import type { LangCode } from '../../shared/contracts';

export type Ring = 'target' | 'home' | 'passing';

export interface LanguageMeta {
  code: LangCode;
  /** English name, e.g. "Kannada". */
  name: string;
  /** Autonym in native script, e.g. "ಕನ್ನಡ". */
  nativeName: string;
  /** Bubble/tag colour for this language (distinct per language). */
  colour: string;
}

/** The 11 supported languages, each with its own bubble colour (BOL §2). */
export const LANGUAGE_META: Readonly<Record<LangCode, LanguageMeta>> = {
  'kn-IN': { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', colour: '#c0391f' },
  'ta-IN': { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', colour: '#1d6f8e' },
  'mr-IN': { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', colour: '#7a3b8f' },
  'bn-IN': { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', colour: '#1e7a4c' },
  'ml-IN': { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം', colour: '#0f7a6d' },
  'te-IN': { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', colour: '#b35c00' },
  'gu-IN': { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', colour: '#a03d63' },
  'pa-IN': { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', colour: '#8a6d00' },
  'od-IN': { code: 'od-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', colour: '#3d5aa0' },
  'hi-IN': { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', colour: '#5b4a8a' },
  'en-IN': { code: 'en-IN', name: 'English', nativeName: 'English', colour: '#4c5a68' },
};

export function languageMeta(code: string): LanguageMeta | undefined {
  return (LANGUAGE_META as Record<string, LanguageMeta>)[code];
}

export interface RingContext {
  /** Language being learned on this route, e.g. 'kn-IN'. */
  targetLang: string;
  /** Language the player already speaks, e.g. 'bn-IN'. */
  homeLang: string;
}

/**
 * Which ring a speaker of `speakerLang` sits in for this player.
 * Target wins ties: if home == target (BOL §2 "offer another route, or a
 * reading mode"), that speech is still the teaching language.
 * An unsupported/unknown language is passing — wonder, never a gate.
 */
export function classifyRing(speakerLang: string, ctx: RingContext): Ring {
  if (speakerLang === ctx.targetLang) return 'target';
  if (speakerLang === ctx.homeLang) return 'home';
  return 'passing';
}

/** The one hard rule of the rings: only target speech may lock a door. */
export function ringMayLockDoor(ring: Ring): boolean {
  return ring === 'target';
}

export function utteranceMayLockDoor(speakerLang: string, ctx: RingContext): boolean {
  return ringMayLockDoor(classifyRing(speakerLang, ctx));
}

/** Short honest tag shown on a bubble, e.g. "ಕನ್ನಡ · Kannada". */
export function languageTag(code: string): string {
  const meta = languageMeta(code);
  if (!meta) return code; // unsupported language: stated plainly, never disguised
  return meta.nativeName === meta.name ? meta.name : `${meta.nativeName} · ${meta.name}`;
}

/** What each ring is for, in player-facing words (never overpromises). */
export const RING_JOB: Readonly<Record<Ring, string>> = {
  target: 'the language you are learning — this one can hold a gate',
  home: 'your language — a bridge, never required',
  passing: 'a passing language — just wonder, never required',
};

/* ------------------------------------------------------------------ */
/* Passing-language ambience (BOL §2)                                  */
/* ------------------------------------------------------------------ */

/** At most one passing conversation plays near the player at a time. */
export const MAX_PASSING_NEAR = 1;

export function admitPassingConversation(activeNearPlayer: number): boolean {
  return activeNearPlayer < MAX_PASSING_NEAR;
}

/** Passing speech ducks while a target-language speaker talks. */
export function passingVolume(opts: { targetSpeaking: boolean }): number {
  return opts.targetSpeaking ? 0.25 : 1;
}

/* ------------------------------------------------------------------ */
/* The bridge friend (BOL §2 "The home voice moment")                  */
/* ------------------------------------------------------------------ */

export interface BridgeFriend {
  /** BOL names three; other home languages get the same character design
   *  with a plain descriptor until a name is authored for them. */
  name: string;
  /** True when the name is one of the three BOL §2 names. */
  bolNamed: boolean;
  homeLang: LangCode;
  /** Also travelling to learn this language, same as the player. */
  learningLang: string;
  roles: readonly ['bridge', 'fellow-learner', 'friend'];
  /** One-line introduction, in English narration (his own lines are authored per language pack). */
  intro: string;
}

const BOL_BRIDGE_NAMES: Partial<Record<LangCode, string>> = {
  'bn-IN': 'Sudipta-da',
  'ta-IN': 'Murugan',
  'pa-IN': 'Harpreet',
};

/**
 * The fellow learner who speaks the player's home language.
 * Returns null when home == target: there is no bridge to build, BOL §2
 * offers another route or a script reading mode instead.
 */
export function bridgeFriendFor(homeLang: string, targetLang: string): BridgeFriend | null {
  if (homeLang === targetLang) return null;
  const meta = languageMeta(homeLang);
  if (!meta) return null; // unsupported home language: English glosses, stated plainly
  const bolName = BOL_BRIDGE_NAMES[meta.code];
  const targetName = languageMeta(targetLang)?.name ?? targetLang;
  return {
    name: bolName ?? `Your ${meta.name}-speaking fellow learner`,
    bolNamed: bolName !== undefined,
    homeLang: meta.code,
    learningLang: targetLang,
    roles: ['bridge', 'fellow-learner', 'friend'],
    intro:
      `${bolName ?? 'A fellow passenger'} speaks ${meta.name} like you, and is also ` +
      `learning ${targetName} on this train. He explains words by comparing them ` +
      `with ${meta.name}, makes his own mistakes for you to catch, and turns up at the end.`,
  };
}

/* ------------------------------------------------------------------ */
/* Tap-to-gloss (BOL §2: "through Mayura")                             */
/* ------------------------------------------------------------------ */

/**
 * Where a gloss actually came from. Honest labels, always:
 *  - 'mayura-live': translated live by Mayura just now.
 *  - 'authored':    a written gloss shipped with the content.
 *  - 'none':        no gloss available; we say so instead of inventing one.
 *
 * There is no Mayura route in api/turn.ts today, so callers pass
 * `mayuraGloss` only once a real route exists; until then authored
 * glosses are used and labelled as written, never as live translation.
 */
export type GlossSource = 'mayura-live' | 'authored' | 'none';

export interface RingGloss {
  text: string | null;
  source: GlossSource;
  /** Player-facing provenance label, shown next to the gloss. */
  label: string;
}

export const GLOSS_LABEL: Readonly<Record<GlossSource, string>> = {
  'mayura-live': 'Translated live by Mayura',
  authored: 'Written gloss (not live translation)',
  none: 'No gloss for this line yet',
};

export interface GlossRequest {
  text: string;
  fromLang: string;
  /** Glosses land in the player's home language (BOL §2). */
  toLang: string;
  authoredGloss?: string;
  /** Live Mayura call, injected by the caller when a route exists. */
  mayuraGloss?: (req: { text: string; fromLang: string; toLang: string }) => Promise<string | null>;
}

/**
 * Resolve a bubble tap to a gloss. Live Mayura first when wired; any
 * failure/empty result falls back to the authored gloss, labelled.
 * Never fabricates a translation.
 */
export async function resolveRingGloss(req: GlossRequest): Promise<RingGloss> {
  if (req.mayuraGloss && req.fromLang !== req.toLang) {
    try {
      const live = (await req.mayuraGloss({
        text: req.text,
        fromLang: req.fromLang,
        toLang: req.toLang,
      }))?.trim();
      if (live) return { text: live, source: 'mayura-live', label: GLOSS_LABEL['mayura-live'] };
    } catch {
      // fall through to authored — a failed live call is not a gloss
    }
  }
  const authored = req.authoredGloss?.trim();
  if (authored) return { text: authored, source: 'authored', label: GLOSS_LABEL.authored };
  return { text: null, source: 'none', label: GLOSS_LABEL.none };
}

/* ------------------------------------------------------------------ */
/* Bridge echoes (BOL §2: words that echo across languages)            */
/* ------------------------------------------------------------------ */

export interface BridgeEcho {
  meaning: string;
  forms: readonly { lang: LangCode; native: string; phonetic: string }[];
}

/** Authored echo table — the BOL §2 example. Unlocks a diary bridge card. */
export const BRIDGE_ECHOES: readonly BridgeEcho[] = [
  {
    meaning: 'thank you',
    forms: [
      { lang: 'kn-IN', native: 'ಧನ್ಯವಾದ', phonetic: 'dhanyavāda' },
      { lang: 'hi-IN', native: 'धन्यवाद', phonetic: 'dhanyavād' },
      { lang: 'bn-IN', native: 'ধন্যবাদ', phonetic: 'dhonnobad' },
    ],
  },
];

/** If a heard word echoes in another language aboard, return the echo. */
export function findBridgeEcho(nativeWord: string): BridgeEcho | undefined {
  const w = nativeWord.trim();
  return BRIDGE_ECHOES.find((e) => e.forms.some((f) => f.native === w));
}
