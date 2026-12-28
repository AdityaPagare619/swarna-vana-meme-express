// BOL §3/§11/§12 — A1 gates: obstacles that show what they need.
//
// A gate is pure data. It carries a picture of the meaning it wants, where
// the word is heard nearby, the concepts a referee must find in an attempt,
// the blunt/polite forms, the wrong-meaning traps (real words that mean the
// opposite — the world does what was actually said), and the world effects
// as data for the scene layer to play. Nothing here renders or judges.
//
// HONEST LABEL: every Kannada string in this file is a DRAFT for a native
// speaker to check (BOL §3). `kannadaDraft: true` rides on every gate and
// word so no surface can present it as verified.

export const KANNADA_DRAFT_NOTE =
  'Kannada draft — needs a native-speaker check before it is presented as verified.';

/** One belt word a gate teaches (BOL §12 A1 syllabus). */
export interface GateWord {
  id: string;
  native: string;
  roman: string;
  gloss: string;
  kannadaDraft: true;
}

/**
 * One meaning the referee must find. `forms` are every accepted surface:
 * native script, romanised spellings, and synonyms that carry the same
 * meaning (BOL §9: "Right meaning in other words — accept it").
 */
export interface GateConcept {
  id: string;
  gloss: string;
  forms: string[];
  /** Optional concepts strengthen an attempt but are not required. */
  optional?: boolean;
}

/** A real word/phrase with the wrong (often opposite) meaning. */
export interface WrongMeaningTrap {
  forms: string[];
  /** What the player actually said, in plain words. */
  saidGloss: string;
  /** What the world does in response (BOL §9). */
  worldDoes: string;
}

/** A world effect as data; the scene layer decides how to play it. */
export interface GateEffect {
  kind: string;
  description: string;
  /** 0 = nothing changes, 0.5 = half-works, 1 = gate fully opens. */
  openness: 0 | 0.5 | 1;
}

export interface Gate {
  id: string;
  coach: 'A1';
  title: string;
  /** The meaning the gate wants, shown as a picture (BOL §3). */
  need: {
    meaning: string;
    picture: {
      /** Short glyph/emoji-free label for the picture-need marker. */
      icon: string;
      label: string;
      description: string;
    };
  };
  /** Someone nearby is already using the word (BOL §3). */
  whereHeard: {
    who: string;
    scene: string;
    lineNative: string;
    lineRoman: string;
    lineGloss: string;
  };
  /** The line the gate wants; revealed whole after three misses (§9). */
  target: {
    native: string;
    roman: string;
    gloss: string;
    words: GateWord[];
  };
  concepts: GateConcept[];
  /** Forms that carry the meaning but offend (BOL §3 respect, §9 half-works). */
  bluntForms: string[];
  /** Polite forms; shown back after a blunt attempt. */
  politeForms: string[];
  wrongMeaning: WrongMeaningTrap[];
  effects: {
    onPass: GateEffect;
    onHalf: GateEffect;
    onMiss: GateEffect;
    onWrongMeaning: GateEffect;
  };
  /** Feedback copy, in-world, never a score. */
  feedback: {
    pass: string;
    half: string;
    missClue: string;
    englishOnly: string;
  };
  kannadaDraft: true;
}

const word = (id: string, native: string, roman: string, gloss: string): GateWord => ({
  id,
  native,
  roman,
  gloss,
  kannadaDraft: true,
});

export const A1_GATES: Gate[] = [
  {
    id: 'a1-deepa-dark-coach',
    coach: 'A1',
    title: 'The dark coach',
    need: {
      meaning: 'light — a lamp switched on',
      picture: {
        icon: 'lamp',
        label: 'a lamp, unlit',
        description: 'A small lamp picture hangs over the dark coach, waiting to glow.',
      },
    },
    whereHeard: {
      who: 'Ajji',
      scene: 'Ajji points at the dead bulb above her seat.',
      lineNative: 'ದೀಪ',
      lineRoman: 'dīpa',
      lineGloss: 'lamp',
    },
    target: {
      native: 'ದೀಪ',
      roman: 'dīpa',
      gloss: 'lamp',
      words: [word('kn-deepa', 'ದೀಪ', 'dīpa', 'lamp')],
    },
    concepts: [
      {
        id: 'lamp',
        gloss: 'lamp / light',
        // ಬೆಳಕು (belaku, light) is a synonym: right meaning, other words.
        forms: ['ದೀಪ', 'deepa', 'dipa', 'ಬೆಳಕು', 'belaku', 'belku'],
      },
      {
        id: 'want',
        gloss: 'want (ಬೇಕೆ / ಬೇಕು)',
        optional: true,
        forms: ['ಬೇಕು', 'beku', 'beeku', 'ಬೇಕೆ', 'beke'],
      },
    ],
    bluntForms: [],
    politeForms: [],
    wrongMeaning: [
      {
        // ಬೇಡ (bēḍa, don't want) must NEVER pass for ಬೇಕು (bēku, want).
        forms: ['ಬೇಡ', 'beda', 'beeda', 'ಬೇಡಿ', 'bedi'],
        saidGloss: "you said you don't want it",
        worldDoes: 'The lamp stays dark — you refused it.',
      },
      {
        forms: ['ಕತ್ತಲೆ', 'kattale', 'kattalu'],
        saidGloss: 'you said "darkness"',
        worldDoes: 'The coach stays dark. That is the problem, not the fix.',
      },
    ],
    effects: {
      onPass: { kind: 'lights-on', description: 'Light floods the coach.', openness: 1 },
      onHalf: { kind: 'lights-flicker', description: 'The bulb flickers, unconvinced.', openness: 0.5 },
      onMiss: { kind: 'stays-dark', description: 'The coach stays dark; Ajji points again.', openness: 0 },
      onWrongMeaning: { kind: 'stays-dark-refused', description: 'The lamp stays dark, as asked.', openness: 0 },
    },
    feedback: {
      pass: 'The coach lights up. One word did that.',
      half: 'The bulb flickers.',
      missClue: 'Ajji taps the bulb and says it again, slowly.',
      englishOnly: 'Ajji smiles, puzzled, and points at the bulb: "ದೀಪ."',
    },
    kannadaDraft: true,
  },
  {
    id: 'a1-kitaki-window',
    coach: 'A1',
    title: 'The stuck window',
    need: {
      meaning: 'open the window — moving air',
      picture: {
        icon: 'moving-air',
        label: 'moving air over a window',
        description: 'Wavy air lines drift above the stuck window.',
      },
    },
    whereHeard: {
      who: 'A child in the next seat',
      scene: 'The child fans herself with a ticket, complaining of the heat.',
      lineNative: 'ಕಿಟಕಿ ತೆಗಿ',
      lineRoman: 'kiṭaki tegi',
      lineGloss: 'open the window',
    },
    target: {
      native: 'ಕಿಟಕಿ ತೆಗಿ',
      roman: 'kiṭaki tegi',
      gloss: 'open the window',
      words: [
        word('kn-kitaki', 'ಕಿಟಕಿ', 'kiṭaki', 'window'),
        word('kn-tegi', 'ತೆಗಿ', 'tegi', 'open / take off'),
      ],
    },
    concepts: [
      {
        id: 'window',
        gloss: 'window',
        forms: ['ಕಿಟಕಿ', 'kitaki', 'kitki', 'khitaki'],
      },
      {
        id: 'open',
        gloss: 'open',
        // ತೆರೆ / ತೆರೆಯಿರಿ (tere / tereyiri) — synonym for opening.
        forms: ['ತೆಗಿ', 'tegi', 'thegi', 'ತೆಗೆಯಿರಿ', 'tegeyiri', 'ತೆರೆ', 'tere', 'ತೆರೆಯಿರಿ', 'tereyiri', 'theri'],
      },
    ],
    bluntForms: [],
    politeForms: ['ತೆಗೆಯಿರಿ', 'tegeyiri', 'ತೆರೆಯಿರಿ', 'tereyiri'],
    wrongMeaning: [
      {
        forms: ['ಮುಚ್ಚಿ', 'mucchi', 'muchchi', 'ಮುಚ್ಚು', 'mucchu'],
        saidGloss: 'you said "close it"',
        worldDoes: 'The window shuts tighter. The heat wins a round.',
      },
      {
        forms: ['ಬೇಡ', 'beda', 'beeda'],
        saidGloss: "you said you don't want it",
        worldDoes: 'The window stays shut, as refused.',
      },
    ],
    effects: {
      onPass: { kind: 'window-opens', description: 'The window slides open; air rushes in.', openness: 1 },
      onHalf: { kind: 'window-cracks', description: 'The window cracks an inch, then sticks.', openness: 0.5 },
      onMiss: { kind: 'window-stuck', description: 'The window stays stuck; the child fans harder.', openness: 0 },
      onWrongMeaning: { kind: 'window-closes', description: 'The window closes tighter.', openness: 0 },
    },
    feedback: {
      pass: 'Air! The whole seat breathes again.',
      half: 'It moves a little.',
      missClue: 'The child points: window first, then the opening word.',
      englishOnly: 'The child shrugs and mimes the window sliding: "ಕಿಟಕಿ ತೆಗಿ."',
    },
    kannadaDraft: true,
  },
  {
    id: 'a1-eli-respect',
    coach: 'A1',
    title: 'The uncle on the door',
    need: {
      meaning: 'please get up — asked with respect',
      picture: {
        icon: 'raised-figure',
        label: 'a figure rising, with a respectful bow',
        description: 'A raised figure above the sleeping uncle, palms together.',
      },
    },
    whereHeard: {
      who: 'Ajji',
      scene: 'Ajji wakes her husband for his station, gently.',
      lineNative: 'ಏಳಿ',
      lineRoman: 'ēḷi',
      lineGloss: 'please get up',
    },
    target: {
      native: 'ಏಳಿ',
      roman: 'ēḷi',
      gloss: 'please get up',
      words: [word('kn-eli', 'ಏಳಿ', 'ēḷi', 'please get up (respectful)')],
    },
    concepts: [
      {
        id: 'get-up',
        gloss: 'get up',
        forms: [
          'ಏಳಿ', 'eli', 'eeli', 'yeli',
          'ಏಳು', 'elu', 'eelu',
          'ಎದ್ದೇಳಿ', 'eddeli', 'eddeeli',
          'ಎದ್ದೇಳು', 'eddelu',
        ],
      },
    ],
    // ಏಳು (ēḷu) is the blunt form: right meaning, wrong manner (§3, §11).
    bluntForms: ['ಏಳು', 'elu', 'eelu', 'ಎದ್ದೇಳು', 'eddelu'],
    politeForms: ['ಏಳಿ', 'eli', 'eeli', 'yeli', 'ಎದ್ದೇಳಿ', 'eddeli', 'eddeeli', 'ದಯವಿಟ್ಟು', 'dayavittu'],
    wrongMeaning: [
      {
        forms: ['ಕೂತ್ಕೊಳ್ಳಿ', 'kootkolli', 'kutkolli', 'ಕೂರಿ', 'koori'],
        saidGloss: 'you said "please sit"',
        worldDoes: 'The uncle settles in deeper, quite comfortable.',
      },
      {
        forms: ['ಮಲಗಿ', 'malagi', 'ಮಲಗು', 'malagu'],
        saidGloss: 'you said "lie down / sleep"',
        worldDoes: 'The uncle nods off harder against the door.',
      },
    ],
    effects: {
      onPass: { kind: 'uncle-rises-pleased', description: 'The uncle rises, pleased, and clears the door.', openness: 1 },
      onHalf: { kind: 'uncle-rises-offended', description: 'The uncle half-rises, frowning at the tone.', openness: 0.5 },
      onMiss: { kind: 'uncle-sleeps-on', description: 'The uncle sleeps on; Ajji mouths the word.', openness: 0 },
      onWrongMeaning: { kind: 'uncle-settles', description: 'The uncle settles in, as invited.', openness: 0 },
    },
    feedback: {
      pass: 'He gets up with a grin. The -i did that.',
      half: 'He stirs, offended. Ajji winces and shows the polite form: ಏಳಿ.',
      missClue: 'Ajji folds her palms: the respectful form ends in -i.',
      englishOnly: 'The uncle snores on. Ajji demonstrates: "ಏಳಿ."',
    },
    kannadaDraft: true,
  },
  {
    id: 'a1-oota-greeting',
    coach: 'A1',
    title: "Ajji's tiffin",
    need: {
      meaning: 'the greeting that is also care: have you eaten?',
      picture: {
        icon: 'tiffin',
        label: 'an open tiffin, offered',
        description: 'A tiffin carrier glows above Ajji, lid open.',
      },
    },
    whereHeard: {
      who: 'Ajji',
      scene: 'Ajji opens her tiffin and checks on everyone within reach.',
      lineNative: 'ಊಟ ಆಯ್ತಾ?',
      lineRoman: 'ūṭa āytā?',
      lineGloss: 'have you eaten?',
    },
    target: {
      native: 'ಊಟ ಆಯ್ತಾ',
      roman: 'ūṭa āytā',
      gloss: 'have you eaten?',
      words: [
        word('kn-oota', 'ಊಟ', 'ūṭa', 'meal / food'),
        word('kn-aaytu', 'ಆಯ್ತು', 'āytu', 'done / yes, eaten'),
      ],
    },
    concepts: [
      {
        id: 'meal',
        gloss: 'meal',
        forms: ['ಊಟ', 'oota', 'uta', 'ootta'],
      },
      {
        id: 'done-question',
        gloss: 'done? / is it done',
        // The greeting (ಆಯ್ತಾ) and its answer (ಆಯ್ತು) both carry the beat:
        // §11 has Amit hear the question and answer ಆಯ್ತು.
        forms: ['ಆಯ್ತಾ', 'aayta', 'ayta', 'ಆಯಿತಾ', 'aayita', 'ಆಯ್ತು', 'aaytu', 'aytu', 'ಆಯಿತು', 'aayitu'],
      },
    ],
    bluntForms: [],
    politeForms: [],
    wrongMeaning: [
      {
        forms: ['ಬೇಡ', 'beda', 'beeda'],
        saidGloss: "you said you don't want food",
        worldDoes: 'Ajji closes the tiffin, a little hurt. That was a refusal, not a greeting.',
      },
      {
        forms: ['ಹಸಿವು', 'hasivu', 'hasiv'],
        saidGloss: 'you said "hunger" — a complaint, not the greeting',
        worldDoes: 'Ajji pushes food at you, but the greeting beat is still waiting.',
      },
    ],
    effects: {
      onPass: { kind: 'tiffin-shared', description: 'Ajji beams and shares the tiffin. Care, exchanged.', openness: 1 },
      onHalf: { kind: 'tiffin-half-open', description: 'Ajji half-opens the tiffin, waiting for the rest.', openness: 0.5 },
      onMiss: { kind: 'tiffin-waits', description: 'Ajji waits, tiffin ready, and asks again.', openness: 0 },
      onWrongMeaning: { kind: 'tiffin-closes', description: 'The tiffin closes. Wrong words, real effect.', openness: 0 },
    },
    feedback: {
      pass: 'Ajji beams. That question is how care sounds here.',
      half: 'She waits for the rest of it.',
      missClue: 'Meal first, then "done?" — ಊಟ, then ಆಯ್ತಾ.',
      englishOnly: 'Ajji tilts her head and repeats, slower: "ಊಟ ಆಯ್ತಾ?"',
    },
    kannadaDraft: true,
  },
];

export const GATES_BY_ID: ReadonlyMap<string, Gate> = new Map(A1_GATES.map((g) => [g.id, g]));

export function getGate(gateId: string): Gate {
  const gate = GATES_BY_ID.get(gateId);
  if (!gate) throw new RangeError(`unknown gate: ${gateId}`);
  return gate;
}

/** Every A1 syllabus word, in teaching order (BOL §12). */
export const A1_WORDS: GateWord[] = A1_GATES.flatMap((g) => g.target.words);
