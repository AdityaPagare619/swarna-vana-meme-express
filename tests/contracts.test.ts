// Frozen-contract sanity (Wave 0). Static import on purpose: if
// shared/contracts.ts is missing or COACHES/ACTS drift, this suite must
// fail loudly — never skip. Other suites may await parallel lanes; this
// one pins the contract every lane builds against.
import { describe, expect, it } from 'vitest';
import { ACTS, COACHES } from '../shared/contracts';
import type {
  CoachId,
  FoodItem,
  LangCode,
  Phrase,
  PlayerState,
  RoutePack,
  SarvamProduct,
  SpeechAct,
  TurnRequest,
  TurnResponse,
  WordClip,
} from '../shared/contracts';

const EXPECTED_COACHES: CoachId[] = ['A1', 'B2', 'S2', 'PC', 'PLATFORM'];
const EXPECTED_ACTS: SpeechAct[] = [
  'greet', 'ask-where', 'numbers', 'order',
  'polite', 'time', 'negotiate', 'thank',
];
const TARGET_LANGS: LangCode[] = [
  'kn-IN', 'ta-IN', 'mr-IN', 'bn-IN', 'ml-IN',
  'te-IN', 'gu-IN', 'pa-IN', 'od-IN', 'hi-IN',
];

describe('COACHES contract', () => {
  it('has exactly the 5 spaces: 4 coaches + platform halt', () => {
    expect(COACHES).toHaveLength(5);
    expect(COACHES.map((c) => c.id)).toEqual(EXPECTED_COACHES);
  });

  it('coach ids are unique', () => {
    expect(new Set(COACHES.map((c) => c.id)).size).toBe(COACHES.length);
  });

  it('every coach has a non-empty label, register and sane pace', () => {
    for (const coach of COACHES) {
      expect(coach.label.trim(), `${coach.id} label`).not.toBe('');
      expect(coach.register.trim(), `${coach.id} register`).not.toBe('');
      expect(Number.isFinite(coach.pace), `${coach.id} pace`).toBe(true);
      // Pace is a speech-rate multiplier: slow-polite to platform rush,
      // never chipmunk, never glacial.
      expect(coach.pace).toBeGreaterThanOrEqual(0.5);
      expect(coach.pace).toBeLessThanOrEqual(1.5);
    }
  });

  it('pace encodes register: A1 slowest, sleeper/platform faster than 3AC', () => {
    const pace = Object.fromEntries(COACHES.map((c) => [c.id, c.pace]));
    expect(pace.A1).toBeLessThan(pace.B2);
    expect(pace.B2).toBeLessThan(pace.S2);
    expect(pace.PLATFORM).toBeGreaterThan(pace.B2);
    expect(Math.min(...COACHES.map((c) => c.pace))).toBe(pace.A1);
  });
});

describe('ACTS contract', () => {
  it('has exactly the 8 curriculum speech acts', () => {
    expect(ACTS).toHaveLength(8);
    expect([...ACTS].sort()).toEqual([...EXPECTED_ACTS].sort());
  });

  it('acts are unique, lowercase slugs', () => {
    expect(new Set(ACTS).size).toBe(ACTS.length);
    for (const act of ACTS) expect(act).toMatch(/^[a-z]+(-[a-z]+)?$/);
  });
});

describe('contract shapes (compile-time pins, runtime smoke)', () => {
  it('a minimal RoutePack/Phrase/FoodItem satisfies the frozen shape', () => {
    const word: WordClip = { native: 'ಧನ್ಯವಾದಗಳು', phonetic: 'dhanyavaadagalu', gloss: 'thank you' };
    const phrase: Phrase = {
      id: 'kn-thank-1', act: 'thank', coach: 'A1',
      native: 'ಧನ್ಯವಾದಗಳು', phonetic: 'dhanyavaadagalu', gloss: 'Thank you',
      word, speaker: 'Ajji',
    };
    const food: FoodItem = { name: 'Filter coffee', native: 'ಫಿಲ್ಟರ್ ಕಾಫಿ', price: 30 };
    const pack: RoutePack = {
      id: 'kannada', language: 'Kannada', lang: 'kn-IN', nativeName: 'ಕನ್ನಡ',
      trainName: 'Kaveri Express', trainNo: '12904', from: 'Bengaluru', to: 'Mysuru',
      halt: 'Mandya', tier: 'flagship', biome: 'Deccan boulders', biomeKind: 'deccan',
      accent: '#b33', sky: ['#f7d9a0', '#87b5d6'], foods: [food],
      hawkerCry: { native: 'ಕಾಫಿ ಕಾಫಿ!', phonetic: 'kaafi kaafi!', gloss: 'Coffee, coffee!' },
      phrases: [phrase],
      dilemma: { title: 't', setup: 's', clue: 'c', resolution: 'r' },
      haltSpecialty: { name: 'Maddur vada', native: 'ಮದ್ದೂರು ವಡೆ', price: 40, line: 'Hot!' },
      gossip: ['Someone lost a brass tiffin.'],
    };
    expect(pack.lang).toBe('kn-IN');
    expect(TARGET_LANGS).toContain(pack.lang);
    expect(pack.phrases[0].act).toBe('thank');
    expect(pack.foods[0].price).toBeGreaterThan(0);
    expect(pack.sky).toHaveLength(2);
  });

  it('PlayerState starts as a ₹200, 3-stamp journey shape', () => {
    const state: PlayerState = {
      routeId: 'kannada', nativeTongue: 'en-IN', wallet: 200,
      stamps: [false, false, false], clipped: {}, inventory: [],
      coach: 'A1', x: 0, questStage: 0, startedAt: 0,
    };
    expect(state.stamps).toHaveLength(3);
    expect(state.wallet).toBe(200);
    expect(EXPECTED_COACHES).toContain(state.coach);
  });

  it('TurnRequest/TurnResponse and SarvamProduct cover the 8 products', () => {
    const req: TurnRequest = {
      routeId: 'kannada', lang: 'kn-IN', coach: 'S2', npc: 'Chai Wallah',
      playerText: 'ಒಂದು ಕಾಫಿ', mode: 'domino', clippedWords: [],
    };
    const res: TurnResponse = {
      npcNative: 'ಸರಿ!', npcPhonetic: 'sari!', npcGloss: 'Okay!',
      prism: { intent: 'order', politeness: 0.8 },
      source: 'mock', creditsSpent: 0,
    };
    const products: SarvamProduct[] = [
      'saaras', 'dictate', 'prism', 'llm105b',
      'bulbul', 'mayura', 'ivc', 'embedding',
    ];
    expect(products).toHaveLength(8);
    expect(new Set(products).size).toBe(8);
    expect(req.mode).toBe('domino');
    expect(res.source).toBe('mock');
    expect(res.creditsSpent).toBe(0);
    expect(res.prism.politeness).toBeGreaterThanOrEqual(0);
    expect(res.prism.politeness).toBeLessThanOrEqual(1);
  });

  it('target languages are the 10 Bulbul langs; en-IN is not a target', () => {
    expect(TARGET_LANGS).toHaveLength(10);
    expect(new Set(TARGET_LANGS).size).toBe(10);
    expect(TARGET_LANGS).not.toContain('en-IN' as LangCode);
    for (const lang of TARGET_LANGS) expect(lang).toMatch(/^[a-z]{2}-IN$/);
  });
});
