// Lane E (BOL §2, §6.9, §8): three rings + ring bubbles, Future Amit
// offer/ladder in voiceLab, Nani's call finale.
// Pure helpers unit-tested; DOM wiring via source assertions (no DOM env).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  admitPassingConversation,
  bridgeFriendFor,
  classifyRing,
  findBridgeEcho,
  languageTag,
  LANGUAGE_META,
  passingVolume,
  resolveRingGloss,
  ringMayLockDoor,
  utteranceMayLockDoor,
} from '../src/game/rings';
import { ringBubbleHtml } from '../src/ui/ringBubbles';
import {
  createFutureAmitOfferState,
  declineFutureAmit,
  FUTURE_AMIT_CONSENT_COPY,
  noteGateOpened,
  resolveVoiceLadder,
  shouldOfferFutureAmit,
  VOICE_LADDER_LABEL,
} from '../src/ui/voiceLab';
import {
  answerNaniCall,
  askNaniHelp,
  buildNaniQuestions,
  createNaniCall,
  currentQuestion,
  NANI_BACKDROP_SRC,
  NANI_MODE_LABEL,
  NANI_OPENER,
  NANI_STATION_BOARD,
  naniBackdropHtml,
  submitNaniAnswer,
} from '../src/ui/naniCall';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const voiceLab = read('../src/ui/voiceLab.ts');
const naniCall = read('../src/ui/naniCall.ts');
const ringBubbles = read('../src/ui/ringBubbles.ts');

const CTX = { targetLang: 'kn-IN', homeLang: 'bn-IN' };

describe('rings: classification + only target locks doors (BOL §2)', () => {
  it('classifies target/home/passing relative to the player', () => {
    expect(classifyRing('kn-IN', CTX)).toBe('target');
    expect(classifyRing('bn-IN', CTX)).toBe('home');
    expect(classifyRing('ta-IN', CTX)).toBe('passing');
    expect(classifyRing('pa-IN', CTX)).toBe('passing');
  });

  it('home == target still counts as target (teaching language)', () => {
    expect(classifyRing('kn-IN', { targetLang: 'kn-IN', homeLang: 'kn-IN' })).toBe('target');
  });

  it('unknown language is passing, never a gate', () => {
    expect(classifyRing('fr-FR', CTX)).toBe('passing');
    expect(utteranceMayLockDoor('fr-FR', CTX)).toBe(false);
  });

  it('only the target ring may lock a door', () => {
    expect(ringMayLockDoor('target')).toBe(true);
    expect(ringMayLockDoor('home')).toBe(false);
    expect(ringMayLockDoor('passing')).toBe(false);
    expect(utteranceMayLockDoor('kn-IN', CTX)).toBe(true);
    expect(utteranceMayLockDoor('bn-IN', CTX)).toBe(false);
    expect(utteranceMayLockDoor('ta-IN', CTX)).toBe(false);
  });

  it('every supported language has a distinct colour and a native tag', () => {
    const colours = Object.values(LANGUAGE_META).map((m) => m.colour);
    expect(new Set(colours).size).toBe(colours.length);
    expect(languageTag('kn-IN')).toContain('ಕನ್ನಡ');
    expect(languageTag('bn-IN')).toContain('বাংলা');
    expect(languageTag('fr-FR')).toBe('fr-FR'); // stated plainly
  });

  it('passing ambience: one near the player, ducks under target speech', () => {
    expect(admitPassingConversation(0)).toBe(true);
    expect(admitPassingConversation(1)).toBe(false);
    expect(passingVolume({ targetSpeaking: true })).toBeLessThan(1);
    expect(passingVolume({ targetSpeaking: false })).toBe(1);
  });
});

describe('bridge friend by home language (BOL §2)', () => {
  it('BOL names: Sudipta-da / Murugan / Harpreet', () => {
    expect(bridgeFriendFor('bn-IN', 'kn-IN')?.name).toBe('Sudipta-da');
    expect(bridgeFriendFor('ta-IN', 'kn-IN')?.name).toBe('Murugan');
    expect(bridgeFriendFor('pa-IN', 'kn-IN')?.name).toBe('Harpreet');
    expect(bridgeFriendFor('bn-IN', 'kn-IN')?.bolNamed).toBe(true);
  });

  it('other home languages get the same design, plainly unnamed', () => {
    const f = bridgeFriendFor('mr-IN', 'kn-IN');
    expect(f?.bolNamed).toBe(false);
    expect(f?.roles).toEqual(['bridge', 'fellow-learner', 'friend']);
    expect(f?.learningLang).toBe('kn-IN');
  });

  it('no bridge when home == target or home unsupported', () => {
    expect(bridgeFriendFor('kn-IN', 'kn-IN')).toBeNull();
    expect(bridgeFriendFor('fr-FR', 'kn-IN')).toBeNull();
  });

  it('dhanyavaada echo bridges kn/hi/bn (BOL §2 example)', () => {
    const echo = findBridgeEcho('ಧನ್ಯವಾದ');
    expect(echo?.meaning).toBe('thank you');
    expect(echo?.forms.map((f) => f.lang)).toEqual(['kn-IN', 'hi-IN', 'bn-IN']);
    expect(findBridgeEcho('nope')).toBeUndefined();
  });
});

describe('tap-to-gloss: Mayura live if wired, else authored, always labelled', () => {
  it('uses live Mayura when injected and labels it live', async () => {
    const g = await resolveRingGloss({
      text: 'ಧನ್ಯವಾದ', fromLang: 'kn-IN', toLang: 'bn-IN',
      authoredGloss: 'ধন্যবাদ',
      mayuraGloss: async () => 'অনেক ধন্যবাদ',
    });
    expect(g).toEqual({ text: 'অনেক ধন্যবাদ', source: 'mayura-live', label: 'Translated live by Mayura' });
  });

  it('no Mayura route → authored gloss, labelled as written (never fake live)', async () => {
    const g = await resolveRingGloss({
      text: 'ಧನ್ಯವಾದ', fromLang: 'kn-IN', toLang: 'bn-IN', authoredGloss: 'ধন্যবাদ',
    });
    expect(g.source).toBe('authored');
    expect(g.label).toMatch(/not live translation/);
  });

  it('Mayura failure/empty falls back to authored; nothing → honest none', async () => {
    const fail = await resolveRingGloss({
      text: 'x', fromLang: 'ta-IN', toLang: 'bn-IN', authoredGloss: 'written',
      mayuraGloss: async () => { throw new Error('down'); },
    });
    expect(fail.source).toBe('authored');
    const none = await resolveRingGloss({ text: 'x', fromLang: 'ta-IN', toLang: 'bn-IN' });
    expect(none).toEqual({ text: null, source: 'none', label: 'No gloss for this line yet' });
  });
});

describe('ring bubbles: tag + colour, lock hint only on target', () => {
  const bubble = (lang: string) =>
    ringBubbleHtml({ speakerName: 'Aunty', lang, text: 'ಹೇಗಿದ್ದೀರಾ?' }, CTX);

  it('target bubble carries language tag, colour, gate hint', () => {
    const html = bubble('kn-IN');
    expect(html).toContain('data-ring="target"');
    expect(html).toContain('ಕನ್ನಡ');
    expect(html).toContain(LANGUAGE_META['kn-IN'].colour);
    expect(html).toContain('data-ring-lock');
    expect(html).toContain('data-ring-tap');
    expect(html).toContain('aria-live="polite"');
  });

  it('home/passing bubbles say never required and show no lock', () => {
    for (const lang of ['bn-IN', 'ta-IN']) {
      const html = bubble(lang);
      expect(html).not.toContain('data-ring-lock');
      expect(html).toContain('never required');
    }
    expect(bubble('bn-IN')).toContain('your language');
    expect(bubble('ta-IN')).toContain('passing');
  });

  it('escapes speaker text (no HTML injection from content)', () => {
    const html = ringBubbleHtml(
      { speakerName: '<b>x</b>', lang: 'kn-IN', text: '<script>1</script>' }, CTX);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>x</b>');
  });

  it('tap wires to gloss resolution + callback', () => {
    expect(ringBubbles).toContain('resolveRingGloss');
    expect(ringBubbles).toContain('opts.onGloss?.(gloss, utterance, ring)');
  });
});

describe('Future Amit voice ladder (BOL §8)', () => {
  it('labels are exactly Future you / Vanu / Recorded / No audio', () => {
    expect(VOICE_LADDER_LABEL).toEqual({
      'future-you': 'Future you', vanu: 'Vanu', recorded: 'Recorded', 'no-audio': 'No audio',
    });
  });

  it('first available rung wins', () => {
    const base = { hasClone: false, vanuAvailable: false, hasRecording: false };
    expect(resolveVoiceLadder({ ...base, hasClone: true, vanuAvailable: true }).rung).toBe('future-you');
    expect(resolveVoiceLadder({ ...base, vanuAvailable: true, hasRecording: true }).rung).toBe('vanu');
    expect(resolveVoiceLadder({ ...base, hasRecording: true }).rung).toBe('recorded');
    expect(resolveVoiceLadder(base)).toEqual({ rung: 'no-audio', label: 'No audio' });
  });

  it('muted clone falls to Vanu (one switch turns himself off)', () => {
    expect(resolveVoiceLadder({
      hasClone: true, cloneMuted: true, vanuAvailable: true, hasRecording: false,
    }).rung).toBe('vanu');
  });
});

describe('Future Amit offer: after first gate, Not now = never again this ride', () => {
  it('not offered at the start (trust is zero)', () => {
    const s = createFutureAmitOfferState();
    expect(shouldOfferFutureAmit(s)).toBe(false);
  });

  it('offered once, right after the first gate opens', () => {
    const first = noteGateOpened(createFutureAmitOfferState());
    expect(first.offerNow).toBe(true);
    const second = noteGateOpened(first.state);
    expect(second.offerNow).toBe(false);
    expect(second.state.gatesOpened).toBe(2);
  });

  it('Not now silences the whole ride, across later gates', () => {
    let s = noteGateOpened(createFutureAmitOfferState()).state;
    s = declineFutureAmit(s);
    for (let i = 0; i < 5; i++) {
      const r = noteGateOpened(s);
      expect(r.offerNow).toBe(false);
      s = r.state;
    }
    expect(s.declinedThisRide).toBe(true);
  });

  it('never offered with a voice already, or when cloning is hidden (under 18)', () => {
    expect(noteGateOpened(createFutureAmitOfferState({ hasVoice: true })).offerNow).toBe(false);
    expect(noteGateOpened(createFutureAmitOfferState({ cloningHidden: true })).offerNow).toBe(false);
  });

  it('consent copy says what, why, and how to delete in one sentence', () => {
    expect(FUTURE_AMIT_CONSENT_COPY).toMatch(/your own voice/);
    expect(FUTURE_AMIT_CONSENT_COPY).toMatch(/Delete my voice/);
  });

  it('offer card: Record / Upload / Not now, delete visible with a voice', () => {
    expect(voiceLab).toContain('Want to hear yourself say the next one?');
    expect(voiceLab).toContain('data-fa-record>Record<');
    expect(voiceLab).toContain('data-fa-upload>Upload<');
    expect(voiceLab).toContain('data-fa-notnow>Not now<');
    expect(voiceLab).toContain('data-fa-delete>Delete my voice<');
    // Upload reuses the consent-gated twin control; card never clones itself.
    expect(voiceLab).toContain('mountTwinUploadControl(uploadHost');
  });
});

describe("Nani's call (BOL §6.9): ಊಟ ಆಯ್ತಾ + questions from the actual ride log", () => {
  it('opener is always ಊಟ ಆಯ್ತಾ', () => {
    expect(NANI_OPENER.native).toBe('ಊಟ ಆಯ್ತಾ?');
    expect(buildNaniQuestions([])[0]).toBe(NANI_OPENER);
  });

  it('empty log invents no memories — opener only', () => {
    expect(buildNaniQuestions([])).toHaveLength(1);
  });

  it('log questions reference the actual entries, deduped and capped', () => {
    const qs = buildNaniQuestions([
      { kind: 'word', label: 'ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡಿ', phonetic: 'swalpa adjust maadi' },
      { kind: 'food', label: 'ಮಸಾಲೆ ದೋಸೆ' },
      { kind: 'word', label: 'ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡಿ' },
      { kind: 'person', label: 'Ajji' },
      { kind: 'place', label: 'Mysuru' },
    ]);
    expect(qs).toHaveLength(4); // opener + 3 (cap), dupe dropped
    expect(qs[1].gloss).toContain('ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡಿ');
    expect(qs[2].gloss).toContain('ಮಸಾಲೆ ದೋಸೆ');
    expect(qs[1].fromLog?.kind).toBe('word');
  });

  it('honest live/scripted labels; cast voice, never a real relative', () => {
    expect(NANI_MODE_LABEL.live).toMatch(/Live call/);
    expect(NANI_MODE_LABEL.scripted).toMatch(/Scripted call \(no live key\)/);
    for (const label of Object.values(NANI_MODE_LABEL)) {
      expect(label).toMatch(/cast voice, not a real relative/);
    }
  });

  it('state machine: ringing → talking → ended; typed/voice parity', () => {
    let s = createNaniCall(buildNaniQuestions([{ kind: 'food', label: 'ದೋಸೆ' }]));
    expect(s.phase).toBe('ringing');
    expect(currentQuestion(s)).toBeNull();
    s = answerNaniCall(s);
    expect(currentQuestion(s)?.native).toBe('ಊಟ ಆಯ್ತಾ?');
    s = submitNaniAnswer(s, 'ಹೌದು ನಾನಿ', 'typed');
    expect(s.answers[0]).toEqual({ questionId: 'oota-aayta', text: 'ಹೌದು ನಾನಿ', via: 'typed' });
    s = submitNaniAnswer(s, '  ', 'voice'); // empty never advances
    expect(s.phase).toBe('talking');
    s = askNaniHelp(s);
    expect(s.helpUsed).toBe(1);
    s = submitNaniAnswer(s, 'ತಿಂದೆ', 'voice');
    expect(s.phase).toBe('ended');
    expect(s.answers).toHaveLength(2);
  });

  it('mount: dim overlay, typed fallback always present, empty submit visible', () => {
    expect(naniCall).toContain('data-nani-typed');
    expect(naniCall).toContain('same as speaking');
    expect(naniCall).toContain('Nani is calling…');
    expect(naniCall).toContain('Slow down, Nani');
    expect(naniCall).toContain('aria-live="polite"');
  });

  it('finale backdrop: painted station, coded board covers the WINNER sign', () => {
    expect(NANI_BACKDROP_SRC).toBe('/images/painted/station-arrival.jpg');
    const html = naniBackdropHtml();
    expect(html).toContain(NANI_BACKDROP_SRC);
    expect(html).toContain("NANI'S VILLAGE");
    expect(html).toContain('ಮೈಸೂರು · MYSURU');
    expect(html).not.toContain('WINNER');
    // Cover must span the measured board bbox (x 49.7–70.6, y 28.5–39.2).
    const b = NANI_STATION_BOARD;
    expect(b.leftPct).toBeLessThanOrEqual(49.7);
    expect(b.leftPct + b.widthPct).toBeGreaterThanOrEqual(70.6);
    expect(b.topPct).toBeLessThanOrEqual(28.5);
    expect(b.topPct + b.heightPct).toBeGreaterThanOrEqual(39.2);
    // Aspect-locked stage keeps percentage cover true at any size.
    expect(html).toContain('aspect-ratio:1641/923');
  });
});
