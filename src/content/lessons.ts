// Multicultural bogie cast, original cinema/folk-rhyme hooks, and structured
// micro-lessons for all 10 routes of Swarna Vana Express.
//
// Strict authoring rules:
// - 100% original parody/homage cinema & Antakshari hooks — zero copyrighted
//   lyrics copied verbatim, zero real-person likenesses.
// - Every native-script token matches its phonetic transliteration and English
//   gloss accurately across all 10 Bulbul target languages.

import type { CoachId, Phrase, SpeechAct } from '../../shared/contracts';
import { routeById } from './index';

export type MiniChallengeType =
  | 'haggle'
  | 'berth-swap'
  | 'cinema-punchline'
  | 'antakshari'
  | 'tte-check'
  | 'tiffin-etiquette';

export interface CulturalGuest {
  id: string;
  name: string;
  homeCoach: CoachId | 'AISLE';
  regionFlavor: string;
  personaPromptCue: string;
  originalCinemaOrRhymeHook: string;
  teachingSpecialty: SpeechAct;
  miniChallenge: MiniChallengeType;
  challengeSetup: string;
}

export interface LessonBreakdownToken {
  token: string;
  phonetic: string;
  meaning: string;
}

export interface LessonCard {
  breakdown: LessonBreakdownToken[];
  grammarTip: string;
  culturalHook: string;
  registerNote: string;
  challengePrompt?: string;
  challengeAnswerHint?: string;
}

export type PhraseLike =
  | Phrase
  | {
      act: SpeechAct;
      coach?: CoachId;
      native?: string;
      phonetic?: string;
      gloss?: string;
      word?: { native: string; phonetic: string; gloss: string };
    };

export const CULTURAL_GUESTS: CulturalGuest[] = [
  {
    id: 'ajji',
    name: 'Ajji',
    homeCoach: 'B2',
    regionFlavor: 'Deccan & South Indian family bay — steel tiffin diplomat',
    personaPromptCue:
      'Warm grandmotherly host who insists everyone eats before the next halt; rewards polite refusal-then-acceptance and respectful elder forms.',
    originalCinemaOrRhymeHook:
      'Hums an original cradle-rhythm couplet: "Steel dabba clicks like temple bells, one warm idli chases travel spells."',
    teachingSpecialty: 'thank',
    miniChallenge: 'tiffin-etiquette',
    challengeSetup:
      'Ajji opens a three-tier steel tiffin and insists you take a second helping. Accept warmly and thank her in the polite elder register.',
  },
  {
    id: 'chai-wallah',
    name: 'Chai Wallah',
    homeCoach: 'AISLE',
    regionFlavor: 'Pan-Indian corridor — rhythmic kettle-pour virtuoso',
    personaPromptCue:
      'Fast-moving, musical aisle hawker who pours from shoulder height without spilling; loves crisp quantity + sugar orders.',
    originalCinemaOrRhymeHook:
      'Calls out an original two-beat platform jingle: "Chuk-chuk rhythm, steaming cup — one sip wakes the whole coach up!"',
    teachingSpecialty: 'order',
    miniChallenge: 'haggle',
    challengeSetup:
      'Catch the Chai Wallah mid-stride before he crosses the vestibule: order two cups, ask the price, and settle exact change.',
  },
  {
    id: 'tte',
    name: 'TTE',
    homeCoach: 'A1',
    regionFlavor: 'All-India Railways brass-badge official — crisp, fair, unhurried',
    personaPromptCue:
      'Measured ticket examiner with a clipboard and fountain pen; appreciates clear polite-register greetings, berth numbers, and destination names.',
    originalCinemaOrRhymeHook:
      'Taps his pen in 4/4 time like an old black-and-white station-master montage: "Name, berth, halt — three clean lines, and the chart shines."',
    teachingSpecialty: 'ask-where',
    miniChallenge: 'tte-check',
    challengeSetup:
      'The TTE stops at your bay with the reservation chart. Greet him respectfully, confirm your berth, and ask when the next halt arrives.',
  },
  {
    id: 'loudspeaker-reels-uncle',
    name: 'Selfie/Reels Uncle',
    homeCoach: 'S2',
    regionFlavor: 'Sleeper-coach tech enthusiast — booming phone speaker, big heart',
    personaPromptCue:
      'Cheerful uncle blasting short travel clips and angling for a group selfie; immediately obliges when asked politely in the local tongue.',
    originalCinemaOrRhymeHook:
      'Rehearses an original matinee-trailer voiceover: "One window, one breeze, one hero in 3AC — subscribe to the journey!"',
    teachingSpecialty: 'polite',
    miniChallenge: 'cinema-punchline',
    challengeSetup:
      'His phone speaker is competing with the diesel horn. Ask him sweetly — without offending him — to lower the volume or use earphones.',
  },
  {
    id: 'berth-negotiator-uncle',
    name: 'Berth-Negotiator Uncle',
    homeCoach: 'S2',
    regionFlavor: 'Interstate diplomat — armed with a folded newspaper seating map',
    personaPromptCue:
      'Persuasive but good-humored uncle trying to swap a middle berth for your lower berth; respects firm, polite counter-offers.',
    originalCinemaOrRhymeHook:
      'Delivers an original courtroom-drama cadence: "My lord, the window breeze is a fundamental right — let us settle out of court over samosas!"',
    teachingSpecialty: 'negotiate',
    miniChallenge: 'berth-swap',
    challengeSetup:
      'He wants your lower berth for his cousin’s aunt arriving at the next halt. Propose a fair swap or decline with warm diplomacy.',
  },
  {
    id: 'college-card-squad',
    name: 'College Card Squad',
    homeCoach: 'S2',
    regionFlavor: 'Youthful hostel crew — fast numbers, teasing slang, luggage-tag forfeits',
    personaPromptCue:
      'Energetic students playing cards on an upturned suitcase; speaks at Sleeper speed and dares you to count, bid, and sing along.',
    originalCinemaOrRhymeHook:
      'Chants an original hostel-bus Antakshari hook: "Last letter lands on Ma — sing a line about the train, or wear the luggage tag!"',
    teachingSpecialty: 'numbers',
    miniChallenge: 'antakshari',
    challengeSetup:
      'The squad deals you in and asks the score in rapid fire. Call out a number clearly and catch their Antakshari end-syllable!',
  },
  {
    id: 'sardarji-uncle',
    name: 'Sardarji Lassi Uncle',
    homeCoach: 'B2',
    regionFlavor: 'Punjab-to-Deccan hospitality — chilled steel thermos & bhangra warmth',
    personaPromptCue:
      'Jovial Sikh uncle traveling with a three-tier tiffin and cold sweet lassi; greets everyone like family and celebrates big-hearted welcomes.',
    originalCinemaOrRhymeHook:
      'Claps a dhol-beat couplet: "Balle balle, rails roll on — one cold lassi, and every stranger is a friend by dawn!"',
    teachingSpecialty: 'greet',
    miniChallenge: 'tiffin-etiquette',
    challengeSetup:
      'Sardarji Uncle pours you a frothy glass of lassi on a warm afternoon. Return his greeting warmly and compliment the drink.',
  },
  {
    id: 'tolly-buff',
    name: 'Telugu Cinema Buff',
    homeCoach: 'S2',
    regionFlavor: 'Coastal Andhra & Hyderabad matinee fan — dramatic interval energy',
    personaPromptCue:
      'Expressive movie buff who treats every station arrival like a hero-entry scene; loves crisp timing words and punchy one-liners.',
    originalCinemaOrRhymeHook:
      'Whistles an original Tollywood-style interval riff: "When the green signal drops, the clock bows — next station, full mass entry!"',
    teachingSpecialty: 'time',
    miniChallenge: 'cinema-punchline',
    challengeSetup:
      'He asks how many minutes remain until the big junction halt. Answer with the time expression and drop a playful cinema-style punchline.',
  },
  {
    id: 'bengali-didi',
    name: 'Bengali Literary Didi',
    homeCoach: 'A1',
    regionFlavor: 'Howrah-to-Hills reader — Darjeeling flask, cloth book-tote & adda wit',
    personaPromptCue:
      'Thoughtful elder sister figure who loves station names, river crossings, and poetic turns of phrase; coaches gentle, cultured questions.',
    originalCinemaOrRhymeHook:
      'Recites an original delta-rain couplet: "Through mist and mustard fields the whistle floats — every platform writes a line in our notebooks."',
    teachingSpecialty: 'ask-where',
    miniChallenge: 'antakshari',
    challengeSetup:
      'She points out a river bridge outside the window and invites you to ask where the train is headed in the respectful register.',
  },
  {
    id: 'snack-aunty',
    name: 'Gujarati/Marathi Snack Aunty',
    homeCoach: 'B2',
    regionFlavor: 'Western-line dabba queen — methi thepla, khaman & cheerful bargaining',
    personaPromptCue:
      'Savvy, affectionate aunty turning the bay table into a snack bazaar; teaches exact prices, portion counts, and friendly bargaining.',
    originalCinemaOrRhymeHook:
      'Sings an original garba-tempo tease: "Two theplas, one chutney jar — pay the fair rupee and travel like a star!"',
    teachingSpecialty: 'numbers',
    miniChallenge: 'haggle',
    challengeSetup:
      'She tests your market instincts over a plate of hot snacks: ask the price, count out two portions, and bargain down five rupees with a smile.',
  },
  {
    id: 'head-cook',
    name: 'Pantry Head Cook',
    homeCoach: 'PC',
    regionFlavor: 'Pantry Car kingdom — steam, spice-tins, and rhythmic ladle commands',
    personaPromptCue:
      'Proud culinary commander who respects diners who order by dish name, specify spice clearly, and appreciate fresh cooking.',
    originalCinemaOrRhymeHook:
      'Calls a kitchen cadence over the sizzling tawa: "Dal is simmering, rotis fly — speak the dish name clear and eat sky-high!"',
    teachingSpecialty: 'order',
    miniChallenge: 'tiffin-etiquette',
    challengeSetup:
      'Step into the busy Pantry Car: order today’s hot special, specify less spice if needed, and praise the chef.',
  },
  {
    id: 'charging-point-raja',
    name: 'Charging-Point Raja',
    homeCoach: 'S2',
    regionFlavor: 'Sleeper socket sovereign — five-way multi-plug & ticket-stub queue',
    personaPromptCue:
      'Self-appointed guardian of the coach’s sole working plug; strictly enforces ten-minute turns and polite time requests.',
    originalCinemaOrRhymeHook:
      'Announces an original royal-court decree: "Ten minutes on the wire, then pass the crown — battery at 100%, never let the squad down!"',
    teachingSpecialty: 'time',
    miniChallenge: 'berth-swap',
    challengeSetup:
      'Your phone is at 4%. Ask Charging-Point Raja whose turn is next, how many minutes remain, and politely reserve your slot.',
  },
];

// ---------------------------------------------------------------------------
// Structured Micro-Lessons for ALL 10 Routes x ALL 8 Speech Acts
// ---------------------------------------------------------------------------

export const MICRO_LESSONS: Record<string, Record<SpeechAct, LessonCard>> = {
  // ========================== 1. KANNADA (Flagship) ==========================
  kannada: {
    greet: {
      breakdown: [
        { token: 'ನಮಸ್ಕಾರ', phonetic: 'Namaskāra', meaning: 'hello / respectful greeting' },
        { token: 'ಹೇಗೆ', phonetic: 'hēge', meaning: 'how' },
        { token: 'ಇದ್ದೀರಿ', phonetic: 'iddīri', meaning: 'are you (polite -īri)' },
      ],
      grammarTip:
        'The suffix -ಇದ್ದೀರಿ (-iddīri) marks polite plural/elder "you" (ನೀವು nīvu). With close friends in S2, it shortens to ಹೇಗಿದ್ದೀಯಾ (hēgiddīyā).',
      culturalHook:
        'Old-school Bengaluru matinee heroes always pair ನಮಸ್ಕಾರ with a slight chin-nod; on Kaveri Express, Ajji melts the moment you add -ರಿ (-ri) at the end.',
      registerNote: 'A1 Slow: clear "hē-gid-dī-ri" | S2 Fast: "Ēn guru, hēgiddīyā?"',
      challengePrompt: 'Greet Ajji in A1 polite Kannada before she opens her idli box.',
      challengeAnswerHint: 'ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಿ? (Namaskāra, hēgiddīri?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'ಕ್ಷಮಿಸಿ', phonetic: 'Kṣamisi', meaning: 'excuse me / pardon' },
        { token: 'ನನ್ನ', phonetic: 'nanna', meaning: 'my' },
        { token: 'ಸೀಟು', phonetic: 'sīṭu', meaning: 'seat' },
        { token: 'ಎಲ್ಲಿದೆ', phonetic: 'ellide', meaning: 'where is it? (elli + ide)' },
      ],
      grammarTip:
        'ಎಲ್ಲಿ (elli = where) + ಇದೆ (ide = is) fuses smoothly into ಎಲ್ಲಿದೆ (ellide). Swap ಸೀಟು (seat) for ಬಾತ್‌ರೂಮ್ (bathroom) or ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ (platform) anytime.',
      culturalHook:
        'On the Davangere halt, porters answer in rapid-fire directional pairs: ಆ ಕಡೆ (ā kaḍe, that side) vs ಈ ಕಡೆ (ī kaḍe, this side).',
      registerNote: 'A1 Slow: open with ಕ್ಷಮಿಸಿ | S2 Fast: "ಅಣ್ಣಾ, ಚಾರ್ಜಿಂಗ್ ಎಲ್ಲಿದೆ?"',
      challengePrompt: 'Ask the TTE politely where your seat is.',
      challengeAnswerHint: 'ಕ್ಷಮಿಸಿ, ನನ್ನ ಸೀಟು ಎಲ್ಲಿದೆ? (Kṣamisi, nanna sīṭu ellide?)',
    },
    numbers: {
      breakdown: [
        { token: 'ಒಂದು', phonetic: 'Ondu', meaning: 'one' },
        { token: 'ಎರಡು', phonetic: 'eraḍu', meaning: 'two' },
        { token: 'ಎಷ್ಟು', phonetic: 'eṣṭu', meaning: 'how much / how many' },
        { token: 'ರೂಪಾಯಿ', phonetic: 'rūpāyi', meaning: 'rupees' },
      ],
      grammarTip:
        'Place the number BEFORE the noun (ಎರಡು ವಡೆ = two vadas), and ಎಷ್ಟು (eṣṭu) at the end of the price question.',
      culturalHook:
        'Maddur vada hawkers chant prices in pairs—ಇಪ್ಪತ್ತು (20), ಮೂವತ್ತು (30)—like a percussion solo through the Sleeper aisle.',
      registerNote: 'A1 Slow: "ಒಂದು ಕಾಫಿ ಎಷ್ಟು ರೂಪಾಯಿ?" | S2 Fast: "ಎರಡು ವಡೆ, ಎಷ್ಟು?"',
      challengePrompt: 'Ask the Maddur vada hawker how much two vadas cost.',
      challengeAnswerHint: 'ಎರಡು ವಡೆ ಎಷ್ಟು ರೂಪಾಯಿ? (Eraḍu vaḍe eṣṭu rūpāyi?)',
    },
    order: {
      breakdown: [
        { token: 'ಒಂದು', phonetic: 'Ondu', meaning: 'one' },
        { token: 'ಬಿಸಿ', phonetic: 'bisi', meaning: 'hot / warm' },
        { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'coffee' },
        { token: 'ಕೊಡಿ', phonetic: 'koḍi', meaning: 'please give (polite)' },
      ],
      grammarTip:
        'ಕೊಡಿ (koḍi) is the polite imperative "give"; ಬೇಕು (bēku) means "I want/need". Never use ಕೊಡು (koḍu) with strangers or elders.',
      culturalHook:
        'Original Chai-Wallah couplet: "ಬಿಸಿ ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ, ನೊರೆ ನೊರೆ ಕಪ್ಪು!" — foam on top means it was poured from true height.',
      registerNote: 'A1 Slow: "...ಕೊಡಿ, ದಯವಿಟ್ಟು" | S2 Fast: "ಅಣ್ಣಾ, ಒಂದು ಬಿಸಿ ಕಾಫಿ ಕೊಡಿ!"',
      challengePrompt: 'Order one hot filter coffee politely from the Chai Wallah.',
      challengeAnswerHint: 'ಒಂದು ಬಿಸಿ ಕಾಫಿ ಕೊಡಿ (Ondu bisi kāphi koḍi)',
    },
    polite: {
      breakdown: [
        { token: 'ದಯವಿಟ್ಟು', phonetic: 'Dayaviṭṭu', meaning: 'please' },
        { token: 'ಸ್ವಲ್ಪ', phonetic: 'svalpa', meaning: 'a little' },
        { token: 'ನಿಧಾನವಾಗಿ', phonetic: 'nidhānavāgi', meaning: 'slowly' },
        { token: 'ಮಾತಾಡಿ', phonetic: 'mātāḍi', meaning: 'speak (polite)' },
      ],
      grammarTip:
        'Adding ಸ್ವಲ್ಪ (svalpa, "a little") softens any request in Kannada—even telling Reels Uncle to lower his volume!',
      culturalHook:
        'Saying "ಸ್ವಲ್ಪ ನಿಧಾನವಾಗಿ ಮಾತಾಡಿ" earns an instant warm smile in Karnataka; locals love when travelers try Kannada.',
      registerNote: 'A1 Slow: full phrase | S2 Fast: "ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ, ಅಣ್ಣಾ!" (lower it a little!)',
      challengePrompt: 'Ask Loudspeaker-Reels Uncle politely to speak/play a little softer.',
      challengeAnswerHint: 'ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ನಿಧಾನವಾಗಿ ಮಾತಾಡಿ (Dayaviṭṭu svalpa nidhānavāgi mātāḍi)',
    },
    time: {
      breakdown: [
        { token: 'ಮುಂದಿನ', phonetic: 'Mundina', meaning: 'next' },
        { token: 'ಸ್ಟೇಷನ್', phonetic: 'sṭēṣan', meaning: 'station' },
        { token: 'ಯಾವಾಗ', phonetic: 'yāvāga', meaning: 'when' },
        { token: 'ಬರುತ್ತೆ', phonetic: 'barutte', meaning: 'arrives / comes' },
      ],
      grammarTip:
        'ಯಾವಾಗ (yāvāga = when) sits right before the verb ಬರುತ್ತೆ (barutte = comes). For minutes, add ನಿಮಿಷ (nimiṣa): ಹತ್ತು ನಿಮಿಷ (10 minutes).',
      culturalHook:
        'Charging-Point Raja runs his socket queue on "ಹತ್ತು ನಿಮಿಷ" (hattu nimiṣa) — ten minutes sharp per passenger!',
      registerNote: 'A1 Slow: "ಮುಂದಿನ ಸ್ಟೇಷನ್ ಯಾವಾಗ ಬರುತ್ತೆ?" | S2 Fast: "ಇನ್ನೆಷ್ಟು ನಿಮಿಷ ಗುರು?"',
      challengePrompt: 'Ask when the next station arrives.',
      challengeAnswerHint: 'ಮುಂದಿನ ಸ್ಟೇಷನ್ ಯಾವಾಗ ಬರುತ್ತೆ? (Mundina sṭēṣan yāvāga barutte?)',
    },
    negotiate: {
      breakdown: [
        { token: 'ಸ್ವಲ್ಪ', phonetic: 'Svalpa', meaning: 'a little' },
        { token: 'ಅಡ್ಜಸ್ಟ್', phonetic: 'aḍjasṭ', meaning: 'adjust' },
        { token: 'ಮಾಡ್ಕೊಳ್ಳಿ', phonetic: 'māḍkoḷḷi', meaning: 'please do for yourself (polite)' },
        { token: 'ಸರಿನಾ', phonetic: 'sarinā', meaning: 'is that okay?' },
      ],
      grammarTip:
        'Ending with ಸರಿನಾ? (sarinā? = okay?) turns a firm boundary into friendly consensus—essential for Indian train berth diplomacy.',
      culturalHook:
        'Berth-Negotiator Uncle’s favorite word is ಸ್ವಲ್ಪ (svalpa); counter him with "ಇಲ್ಲ ಅಣ್ಣಾ, ನನಗೆ ಲೋಯರ್ ಬೇಕು" (No brother, I need lower).',
      registerNote: 'A1 Slow: "ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ" | S2 Fast: "ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡ್ಕೊಳ್ಳಿ!"',
      challengePrompt: 'Politely negotiate a berth swap or price adjustment.',
      challengeAnswerHint: 'ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡ್ಕೊಳ್ಳಿ, ಸರಿನಾ? (Svalpa aḍjasṭ māḍkoḷḷi, sarinā?)',
    },
    thank: {
      breakdown: [
        { token: 'ತುಂಬಾ', phonetic: 'Tumbā', meaning: 'very / much' },
        { token: 'ಧನ್ಯವಾದಗಳು', phonetic: 'dhanyavādagaḷu', meaning: 'thanks (formal plural)' },
        { token: 'ರುಚಿಯಾಗಿದೆ', phonetic: 'ruchiyāgide', meaning: 'it is delicious' },
      ],
      grammarTip:
        'Use ಧನ್ಯವಾದಗಳು (dhanyavādagaḷu) for formal gratitude, or ರುಚಿಯಾಗಿದೆ (ruchiyāgide = it’s tasty) to make Ajji or Head Cook beam.',
      culturalHook:
        'Complimenting the food as ರುಚಿಯಾಗಿದೆ is worth ten formal thank-yous in any Karnataka family bay.',
      registerNote: 'A1 Slow: "ತುಂಬಾ ಧನ್ಯವಾದಗಳು" | B2 Warm: "ತುಂಬಾ ರುಚಿಯಾಗಿದೆ ಅಜ್ಜಿ!"',
      challengePrompt: 'Thank Ajji warmly and tell her the food is delicious.',
      challengeAnswerHint: 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು, ತುಂಬಾ ರುಚಿಯಾಗಿದೆ! (Tumbā dhanyavādagaḷu, tumbā ruchiyāgide!)',
    },
  },

  // =========================== 2. TAMIL (Flagship) ===========================
  tamil: {
    greet: {
      breakdown: [
        { token: 'வணக்கம்', phonetic: 'Vaṇakkam', meaning: 'hello / respectful greeting' },
        { token: 'நீங்க', phonetic: 'nīṅga', meaning: 'you (polite)' },
        { token: 'எப்படி', phonetic: 'eppaḍi', meaning: 'how' },
        { token: 'இருக்கீங்க', phonetic: 'irukkīṅga', meaning: 'are you (polite -īṅga)' },
      ],
      grammarTip:
        'Tamil splits "you" sharply: நீங்க (nīṅga) with -ஈங்க (-īṅga) verb ending for elders/strangers, vs நீ (nee) for close friends.',
      culturalHook:
        'On the Cholan Express, calling an elder நீ (nee) makes the whole bay gasp—stick to நீங்க and watch Paatti smile!',
      registerNote: 'A1 Slow: "வணக்கம், நீங்க எப்படி இருக்கீங்க?" | S2 Fast: "ஏய், நீ எங்க போற?"',
      challengePrompt: 'Greet Paatti politely in A1 Tamil.',
      challengeAnswerHint: 'வணக்கம், நீங்க எப்படி இருக்கீங்க? (Vaṇakkam, nīṅga eppaḍi irukkīṅga?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'மன்னிக்கவும்', phonetic: 'Mannikkavum', meaning: 'excuse me' },
        { token: 'என்', phonetic: 'en', meaning: 'my' },
        { token: 'இடம்', phonetic: 'iḍam', meaning: 'seat / place' },
        { token: 'எங்க இருக்கு', phonetic: 'eṅga irukku', meaning: 'where is it?' },
      ],
      grammarTip:
        'எங்க (eṅga = where) + இருக்கு (irukku = is) works for any place or object: டிக்கெட் கவுண்டர் எங்க இருக்கு?',
      culturalHook:
        'Villupuram platform porters point with a brisk chin-tilt while saying "அந்த பக்கம்" (andha pakkam, that side).',
      registerNote: 'A1 Slow: "மன்னிக்கவும்..." | S2 Fast: "அண்ணா, பாத்ரூம் எங்க இருக்கு?"',
      challengePrompt: 'Ask where the ticket counter or your seat is.',
      challengeAnswerHint: 'என் இடம் எங்க இருக்கு? (En iḍam eṅga irukku?)',
    },
    numbers: {
      breakdown: [
        { token: 'ரெண்டு', phonetic: 'Reṇḍu', meaning: 'two (spoken Tamil)' },
        { token: 'வடை', phonetic: 'vaḍai', meaning: 'vada' },
        { token: 'எவ்வளவு', phonetic: 'evvaḷavu', meaning: 'how much' },
        { token: 'ரூபாய்', phonetic: 'rūbāy', meaning: 'rupees' },
      ],
      grammarTip:
        'Written இரண்டு (iraṇḍu) becomes ரெண்டு (reṇḍu) in spoken train Tamil. Use எவ்வளவு (evvaḷavu) for price/quantity.',
      culturalHook:
        'Original Kaveri-delta hawker rhyme: "சூடான சுண்டல் இருபது ரூபாய், சுவையான காபி முப்பது ரூபாய்!"',
      registerNote: 'A1 Slow: "இது எவ்வளவு ரூபாய்?" | S2 Fast: "ரெண்டு வடை எவ்வளவு?"',
      challengePrompt: 'Ask how much two medu vadais cost.',
      challengeAnswerHint: 'ரெண்டு வடை எவ்வளவு? (Reṇḍu vaḍai evvaḷavu?)',
    },
    order: {
      breakdown: [
        { token: 'ஒரு', phonetic: 'Oru', meaning: 'one' },
        { token: 'சூடான', phonetic: 'sūḍāna', meaning: 'hot' },
        { token: 'காபி', phonetic: 'kāpi', meaning: 'coffee' },
        { token: 'கொடுங்க', phonetic: 'koḍuṅga', meaning: 'please give (polite -ṅga)' },
      ],
      grammarTip:
        'Add -ங்க (-ṅga) to any verb root to make it polite: கொடு → கொடுங்க (please give), வாங்க → வாங்க (please come).',
      culturalHook:
        'Filter kaapi in Thanjavur is judged by its brass dabarah-tumbler froth—ask for சூடான காபி (hot coffee)!',
      registerNote: 'A1 Slow: "ஒரு காபி கொடுங்க" | S2 Fast: "அண்ணா, ஒரு சூடான காபி!"',
      challengePrompt: 'Order one hot filter coffee politely.',
      challengeAnswerHint: 'ஒரு சூடான காபி கொடுங்க (Oru sūḍāna kāpi koḍuṅga)',
    },
    polite: {
      breakdown: [
        { token: 'தயவுசெய்து', phonetic: 'Dayavuseydhu', meaning: 'please' },
        { token: 'கொஞ்சம்', phonetic: 'konjam', meaning: 'a little' },
        { token: 'மெதுவா', phonetic: 'medhuvā', meaning: 'slowly / softly' },
        { token: 'பேசுங்க', phonetic: 'pēsuṅga', meaning: 'please speak' },
      ],
      grammarTip:
        'கொஞ்சம் (konjam = a little) + -ங்க (-ṅga) is the golden key to polite requests in Tamil, from asking for space to lowering Reels volume.',
      culturalHook:
        'Even Reels Uncle pauses his viral clip when you smile and say "கொஞ்சம் மெதுவா!"',
      registerNote: 'A1 Slow: "தயவுசெய்து கொஞ்சம் மெதுவா பேசுங்க" | S2 Fast: "கொஞ்சம் சத்தம் குறைங்க!"',
      challengePrompt: 'Ask someone to speak a little more slowly.',
      challengeAnswerHint: 'கொஞ்சம் மெதுவா பேசுங்க (Konjam medhuvā pēsuṅga)',
    },
    time: {
      breakdown: [
        { token: 'அடுத்த', phonetic: 'Aḍuttha', meaning: 'next' },
        { token: 'ஸ்டேஷன்', phonetic: 'sṭēṣan', meaning: 'station' },
        { token: 'எப்போ', phonetic: 'eppō', meaning: 'when' },
        { token: 'வரும்', phonetic: 'varum', meaning: 'will come' },
      ],
      grammarTip:
        'எப்போ (eppō = when) + வரும் (varum = will come) works for trains, tea, and charging turns alike.',
      culturalHook:
        'In S2 Sleeper, "பத்து நிமிஷம்" (patthu nimiṣam = 10 minutes) is the universal unit of waiting for the charging plug.',
      registerNote: 'A1 Slow: "அடுத்த ஸ்டேஷன் எப்போ வரும்?" | S2 Fast: "இன்னும் எவ்வளவு நேரம்?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'அடுத்த ஸ்டேஷன் எப்போ வரும்? (Aḍuttha sṭēṣan eppō varum?)',
    },
    negotiate: {
      breakdown: [
        { token: 'கொஞ்சம்', phonetic: 'Konjam', meaning: 'a little' },
        { token: 'குறைக்க', phonetic: 'kuṟaikka', meaning: 'to reduce' },
        { token: 'முடியுமா', phonetic: 'muḍiyumā', meaning: 'is it possible?' },
      ],
      grammarTip:
        'Adding -ஆ (-ā) to the end of a verb turns any statement into a polite yes/no question: முடியும் (possible) → முடியுமா? (is it possible?).',
      culturalHook:
        'Bargaining on a Tamil platform is an art of smiles—never harsh, always "கொஞ்சம் குறைங்க அண்ணா" (reduce a little, brother).',
      registerNote: 'A1 Slow: "கொஞ்சம் குறைக்க முடியுமா?" | S2 Fast: "சரி, பத்து ரூபாய் குறைங்க!"',
      challengePrompt: 'Ask politely if the price or berth plan can be adjusted a little.',
      challengeAnswerHint: 'கொஞ்சம் குறைக்க முடியுமா? (Konjam kuṟaikka muḍiyumā?)',
    },
    thank: {
      breakdown: [
        { token: 'ரொம்ப', phonetic: 'Romba', meaning: 'very / a lot' },
        { token: 'நன்றி', phonetic: 'naṉṟi', meaning: 'thank you' },
        { token: 'ரொம்ப நல்லா', phonetic: 'romba nallā', meaning: 'very good' },
        { token: 'இருக்கு', phonetic: 'irukku', meaning: 'it is' },
      ],
      grammarTip:
        'நன்றி (naṉṟi) means thank you; pairing it with ரொம்ப (romba = very) makes it warm and heartfelt.',
      culturalHook:
        'Tell Paatti "சாப்பாடு ரொம்ப நல்லா இருக்கு!" (the food is very good!) and she will pack extra sundal for your journey.',
      registerNote: 'A1 Slow: "ரொம்ப நன்றி" | B2 Warm: "ரொம்ப நன்றி, நல்லா இருக்கு!"',
      challengePrompt: 'Thank Paatti warmly for the tiffin.',
      challengeAnswerHint: 'ரொம்ப நன்றி, சாப்பாடு நல்லா இருக்கு! (Romba naṉṟi, sāppāḍu nallā irukku!)',
    },
  },

  // ========================== 3. MARATHI (Flagship) ==========================
  'marathi-deccan-queen': {
    greet: {
      breakdown: [
        { token: 'नमस्कार', phonetic: 'Namaskār', meaning: 'hello / respectful greeting' },
        { token: 'तुम्ही', phonetic: 'tumhī', meaning: 'you (respectful)' },
        { token: 'कसे', phonetic: 'kase', meaning: 'how (masculine/plural)' },
        { token: 'आहात', phonetic: 'āhāt', meaning: 'are (with तुम्ही)' },
      ],
      grammarTip:
        'Marathi distinguishes तुम्ही (tumhī, respectful/plural) with आहात (āhāt) from तू (tū, close friends) with आहेस (āhes). Gender also shifts कसे/कशा!',
      culturalHook:
        'On the Pune–Mumbai Deccan Queen, regulars greet each other like old club members the moment the train clears Lonavala.',
      registerNote: 'A1 Slow: "नमस्कार, तुम्ही कसे आहात?" | S2 Fast: "अरे, कसा आहेस?"',
      challengePrompt: 'Greet Ajji respectfully in A1 Marathi.',
      challengeAnswerHint: 'नमस्कार, तुम्ही कसे आहात? (Namaskār, tumhī kase āhāt?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'माफ करा', phonetic: 'Māph karā', meaning: 'excuse me' },
        { token: 'माझी', phonetic: 'mājhī', meaning: 'my (feminine, for सीट)' },
        { token: 'सीट', phonetic: 'sīṭ', meaning: 'seat' },
        { token: 'कुठे आहे', phonetic: 'kuṭhe āhe', meaning: 'where is it?' },
      ],
      grammarTip:
        'कुठे (kuṭhe = where) + आहे (āhe = is). Notice माझी (mājhī) agrees with feminine सीट (sīṭ), whereas डबा (dabā, coach) takes माझा (mājhā).',
      culturalHook:
        'In the misty Bhor Ghat tunnels, passengers point out waterfalls with "तिकडे बघा!" (look over there!).',
      registerNote: 'A1 Slow: "माफ करा, माझी सीट कुठे आहे?" | S2 Fast: "दादा, बाथरूम कुठे आहे?"',
      challengePrompt: 'Ask the TTE where your seat is.',
      challengeAnswerHint: 'माफ करा, माझी सीट कुठे आहे? (Māph karā, mājhī sīṭ kuṭhe āhe?)',
    },
    numbers: {
      breakdown: [
        { token: 'दोन', phonetic: 'Don', meaning: 'two' },
        { token: 'वडापाव', phonetic: 'vaḍāpāv', meaning: 'vada pav' },
        { token: 'किती', phonetic: 'kitī', meaning: 'how much / how many' },
        { token: 'रुपये', phonetic: 'rupaye', meaning: 'rupees' },
      ],
      grammarTip:
        'किती (kitī) handles both "how many" and "how much". Reply prices often use वीस (20), तीस (30), चाळीस (40).',
      culturalHook:
        'Original Lonavala-ghat hawker rhyme: "गरमागरम वडापाव वीस रुपये, कटिंग चहा घेऊन प्रवास सुखी!"',
      registerNote: 'A1 Slow: "हे किती रुपये झाले?" | S2 Fast: "दोन वडापाव किती?"',
      challengePrompt: 'Ask Snack Aunty how much two vada pavs cost.',
      challengeAnswerHint: 'दोन वडापाव किती रुपये? (Don vaḍāpāv kitī rupaye?)',
    },
    order: {
      breakdown: [
        { token: 'एक', phonetic: 'Ek', meaning: 'one' },
        { token: 'गरम', phonetic: 'garam', meaning: 'hot' },
        { token: 'चहा', phonetic: 'chahā', meaning: 'tea' },
        { token: 'द्या', phonetic: 'dyā', meaning: 'please give (respectful)' },
      ],
      grammarTip:
        'द्या (dyā = please give) is the polite plural/respectful imperative; दे (de) is only for very close friends or younger kids.',
      culturalHook:
        'On the Deccan Queen, "कटिंग चहा" (half-glass strong tea) is practically an official railway institution.',
      registerNote: 'A1 Slow: "कृपया एक गरम चहा द्या" | S2 Fast: "दादा, एक कटिंग चहा द्या!"',
      challengePrompt: 'Order one hot tea politely from the Chai Wallah.',
      challengeAnswerHint: 'एक गरम चहा द्या (Ek garam chahā dyā)',
    },
    polite: {
      breakdown: [
        { token: 'कृपया', phonetic: 'Kṛpayā', meaning: 'please' },
        { token: 'जरा', phonetic: 'jarā', meaning: 'a little / just' },
        { token: 'हळू', phonetic: 'haḷū', meaning: 'slowly / softly' },
        { token: 'बोला', phonetic: 'bolā', meaning: 'please speak' },
      ],
      grammarTip:
        'जरा (jarā = just a little) softens commands across Maharashtra—use it before बोला (speak), सरका (move over), or थांबा (wait).',
      culturalHook:
        'Saying "जरा हळू बोला" with a smile turns even Loudspeaker-Reels Uncle into your biggest fan.',
      registerNote: 'A1 Slow: "कृपया जरा हळू बोला" | S2 Fast: "दादा, आवाज जरा कमी करा!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'कृपया जरा हळू बोला (Kṛpayā jarā haḷū bolā)',
    },
    time: {
      breakdown: [
        { token: 'पुढचं', phonetic: 'Puḍhchaṁ', meaning: 'next' },
        { token: 'स्टेशन', phonetic: 'sṭēśan', meaning: 'station' },
        { token: 'केव्हा', phonetic: 'kevhā', meaning: 'when' },
        { token: 'येईल', phonetic: 'yeīl', meaning: 'will arrive' },
      ],
      grammarTip:
        'केव्हा (kevhā) or कधी (kadhī) both mean "when"; येईल (yeīl) is the future tense "will come/arrive".',
      culturalHook:
        'Everyone asks "लोणावळा केव्हा येईल?" (When will Lonavala arrive?) so they don’t miss the chikki and vada pav rush!',
      registerNote: 'A1 Slow: "पुढचं स्टेशन केव्हा येईल?" | S2 Fast: "लोणावळा किती मिनिटांत?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'पुढचं स्टेशन केव्हा येईल? (Puḍhchaṁ sṭēśan kevhā yeīl?)',
    },
    negotiate: {
      breakdown: [
        { token: 'जरा', phonetic: 'Jarā', meaning: 'a little' },
        { token: 'कमी', phonetic: 'kamī', meaning: 'less' },
        { token: 'करा ना', phonetic: 'karā nā', meaning: 'please do, won’t you?' },
      ],
      grammarTip:
        'Adding ना (nā) at the end of a polite request ("करा ना" / "द्या ना") adds warm, persuasive charm without sounding harsh.',
      culturalHook:
        'Snack Aunty loves a spirited "जरा कमी करा ना!"—it shows you know the rhythm of Pune’s markets.',
      registerNote: 'A1 Slow: "जरा कमी करता येईल का?" | S2 Fast: "जरा कमी करा ना!"',
      challengePrompt: 'Politely ask for a small discount or berth adjustment.',
      challengeAnswerHint: 'जरा कमी करा ना! (Jarā kamī karā nā!)',
    },
    thank: {
      breakdown: [
        { token: 'खूप', phonetic: 'Khūp', meaning: 'very / a lot' },
        { token: 'धन्यवाद', phonetic: 'dhanyavād', meaning: 'thank you' },
        { token: 'खूप छान', phonetic: 'khūp chhān', meaning: 'very nice / delicious' },
        { token: 'आहे', phonetic: 'āhe', meaning: 'is' },
      ],
      grammarTip:
        'खूप धन्यवाद (khūp dhanyavād) is polite thanks; खूप छान (khūp chhān) praises food, scenery, or kindness.',
      culturalHook:
        'Tell Head Cook or Ajji "खूप छान आहे!" and watch them beam like the Deccan Queen just pulled into CSMT on time.',
      registerNote: 'A1 Slow: "खूप धन्यवाद" | B2 Warm: "खूप छान आहे, धन्यवाद!"',
      challengePrompt: 'Thank your host and compliment the snack.',
      challengeAnswerHint: 'खूप धन्यवाद, खूप छान आहे! (Khūp dhanyavād, khūp chhān āhe!)',
    },
  },

  // ========================== 4. BENGALI (Flagship) ==========================
  bengali: {
    greet: {
      breakdown: [
        { token: 'নমস্কার', phonetic: 'Nomoskar', meaning: 'hello / respectful greeting' },
        { token: 'আপনি', phonetic: 'apni', meaning: 'you (respectful)' },
        { token: 'কেমন', phonetic: 'kemon', meaning: 'how' },
        { token: 'আছেন', phonetic: 'achhen', meaning: 'are (with আপনি)' },
      ],
      grammarTip:
        'Bengali has three "you" tiers: আপনি (apni, elders/strangers, verb -এন), তুমি (tumi, friends/family, verb -ও), তুই (tui, super-close pals).',
      culturalHook:
        'Bengali Literary Didi greets strangers with আপনি and a gentle smile—switching to তুমি happens only after you share a clay cup of cha!',
      registerNote: 'A1 Slow: "নমস্কার, আপনি কেমন আছেন?" | S2 Fast: "তুমি কেমন আছো?"',
      challengePrompt: 'Greet Bengali Literary Didi in respectful A1 Bengali.',
      challengeAnswerHint: 'নমস্কার, আপনি কেমন আছেন? (Nomoskar, apni kemon achhen?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'আমার', phonetic: 'Amar', meaning: 'my' },
        { token: 'আসনটা', phonetic: 'asonta', meaning: 'the seat (-টা = the)' },
        { token: 'কোথায়', phonetic: 'kothay', meaning: 'where' },
      ],
      grammarTip:
        'The suffix -টা (-ta) acts like "the" (আসনটা = the seat, বাথরুমটা = the bathroom). Notice Bengali often omits "is" in present questions!',
      culturalHook:
        'On the Howrah Mail, every question about a seat turns into a warm conversation about which station you boarded at.',
      registerNote: 'A1 Slow: "আমার আসনটা কোথায়, বলতে পারবেন?" | S2 Fast: "দাদা, বাথরুমটা কোথায়?"',
      challengePrompt: 'Ask the TTE where your seat is.',
      challengeAnswerHint: 'আমার আসনটা কোথায়? (Amar asonta kothay?)',
    },
    numbers: {
      breakdown: [
        { token: 'দুটো', phonetic: 'Duto', meaning: 'two (items)' },
        { token: 'ঝালমুড়ি', phonetic: 'jhalmuri', meaning: 'spiced puffed rice' },
        { token: 'কত', phonetic: 'koto', meaning: 'how much' },
        { token: 'টাকা', phonetic: 'taka', meaning: 'rupees' },
      ],
      grammarTip:
        'Add -টো (-to) to numbers when counting items: একটা (ekta = one), দুটো (duto = two), তিনটে (tinte = three).',
      culturalHook:
        'Original Howrah-delta hawker verse: "ঝালমুড়ি দুটো নিলে মন ভরে যায়, ভাঁড়ের চায়ে সন্ধ্যা নামে!"',
      registerNote: 'A1 Slow: "এটা কত টাকা?" | S2 Fast: "দুটো ঝালমুড়ি কত?"',
      challengePrompt: 'Ask how much two paper cones of jhalmuri cost.',
      challengeAnswerHint: 'দুটো ঝালমুড়ি কত টাকা? (Duto jhalmuri koto taka?)',
    },
    order: {
      breakdown: [
        { token: 'এক', phonetic: 'Ek', meaning: 'one' },
        { token: 'ভাঁড়', phonetic: 'bhar', meaning: 'clay cup' },
        { token: 'গরম চা', phonetic: 'gorom cha', meaning: 'hot tea' },
        { token: 'দিন', phonetic: 'din', meaning: 'please give (আপনি form)' },
      ],
      grammarTip:
        'দিন (din = please give) matches আপনি (respectful), whereas দাও (dao) matches তুমি (familiar).',
      culturalHook:
        'Clay-cup tea (ভাঁড়ের চা) tastes earthy and brisk—the moment the clay cup hits the floor bin, adda officially begins.',
      registerNote: 'A1 Slow: "এক ভাঁড় গরম চা দিন" | S2 Fast: "দাদা, এক কাপ চা দাও!"',
      challengePrompt: 'Order one clay cup of hot tea politely.',
      challengeAnswerHint: 'এক ভাঁড় গরম চা দিন (Ek bhar gorom cha din)',
    },
    polite: {
      breakdown: [
        { token: 'দয়া করে', phonetic: 'Doya kore', meaning: 'please (lit. doing kindness)' },
        { token: 'একটু', phonetic: 'ektu', meaning: 'a little' },
        { token: 'আস্তে', phonetic: 'aste', meaning: 'slowly / softly' },
        { token: 'বলুন', phonetic: 'bolun', meaning: 'please speak (আপনি form)' },
      ],
      grammarTip:
        'একটু (ektu = a little) + -উন (-un) verb ending is peak Bengali politeness: বসুন (please sit), বলুন (please speak), শুনুন (please listen).',
      culturalHook:
        'Even in a lively Bardhaman adda, "একটু আস্তে বলুন" gently slows everyone down for you.',
      registerNote: 'A1 Slow: "দয়া করে একটু আস্তে বলুন" | S2 Fast: "দাদা, একটু আস্তে!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'দয়া করে একটু আস্তে বলুন (Doya kore ektu aste bolun)',
    },
    time: {
      breakdown: [
        { token: 'পরের', phonetic: 'Porer', meaning: 'next' },
        { token: 'স্টেশন', phonetic: 'steshon', meaning: 'station' },
        { token: 'কখন', phonetic: 'kokhon', meaning: 'when' },
        { token: 'আসবে', phonetic: 'ashbe', meaning: 'will arrive' },
      ],
      grammarTip:
        'কখন (kokhon = when) pairs with future করবে/আসবে (-be ending). For "how many minutes?", say কত মিনিট (koto minit)?',
      culturalHook:
        'Literary Didi tracks every river bridge by the clock—knowing কখন আসবে lets you catch the delta sunset on time.',
      registerNote: 'A1 Slow: "পরের স্টেশন কখন আসবে?" | S2 Fast: "আর কত মিনিট?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'পরের স্টেশন কখন আসবে? (Porer steshon kokhon ashbe?)',
    },
    negotiate: {
      breakdown: [
        { token: 'একটু', phonetic: 'Ektu', meaning: 'a little' },
        { token: 'কম', phonetic: 'kom', meaning: 'less' },
        { token: 'করা যাবে', phonetic: 'kora jabe', meaning: 'can it be done?' },
      ],
      grammarTip:
        'করা যাবে? (kora jabe? = can it be done?) is a diplomatic, non-confrontational way to bargain or propose a seat swap.',
      culturalHook:
        'Add "দাদা" (elder brother) or "দিদি" (elder sister) before একটু কম করা যাবে, and the vendor smiles back.',
      registerNote: 'A1 Slow: "একটু কম করা যাবে?" | S2 Fast: "দাদা, একটু কম রাখুন!"',
      challengePrompt: 'Politely ask if the price can be lowered a little.',
      challengeAnswerHint: 'একটু কম করা যাবে? (Ektu kom kora jabe?)',
    },
    thank: {
      breakdown: [
        { token: 'অনেক', phonetic: 'Onek', meaning: 'many / a lot' },
        { token: 'ধন্যবাদ', phonetic: 'dhonnobad', meaning: 'thank you' },
        { token: 'খুব', phonetic: 'khub', meaning: 'very' },
        { token: 'সুন্দর', phonetic: 'shundor', meaning: 'wonderful / lovely' },
      ],
      grammarTip:
        'অনেক ধন্যবাদ (onek dhonnobad) means "many thanks". For food, say দারুণ হয়েছে (darun hoyechhe = it turned out amazing)!',
      culturalHook:
        'Complimenting mishti doi or luchi-alur dom as দারুণ হয়েছে makes any Bengali host adopt you for the rest of the trip.',
      registerNote: 'A1 Slow: "অনেক ধন্যবাদ" | B2 Warm: "দারুণ হয়েছে, অনেক ধন্যবাদ!"',
      challengePrompt: 'Thank Bengali Didi warmly.',
      challengeAnswerHint: 'অনেক ধন্যবাদ! (Onek dhonnobad!)',
    },
  },

  // ========================== 5. MALAYALAM (Flagship) ==========================
  malayalam: {
    greet: {
      breakdown: [
        { token: 'നമസ്കാരം', phonetic: 'Namaskaaram', meaning: 'hello / greetings' },
        { token: 'സുഖമാണോ', phonetic: 'sukhamaano', meaning: 'are you well? (sukham + aano)' },
      ],
      grammarTip:
        'Malayalam turns nouns into questions by attaching -ആണോ (-aano): സുഖം (well-being) → സുഖമാണോ? (is it well?). Use നിങ്ങൾ (ningal) for elders, നീ (nee) only for pals.',
      culturalHook:
        'Along the Malabar coast, a warm "സുഖമാണോ? ചായ കുടിച്ചോ?" (Are you well? Had tea?) opens every bay conversation.',
      registerNote: 'A1 Slow: "നമസ്കാരം, സുഖമാണോ?" | S2 Fast: "എടാ, സുഖമല്ലേ?"',
      challengePrompt: 'Greet a fellow passenger warmly in Malayalam.',
      challengeAnswerHint: 'നമസ്കാരം, സുഖമാണോ? (Namaskaaram, sukhamaano?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'ക്ഷമിക്കണം', phonetic: 'Kshamikkanam', meaning: 'excuse me' },
        { token: 'എന്റെ', phonetic: 'ente', meaning: 'my' },
        { token: 'സീറ്റ്', phonetic: 'seettu', meaning: 'seat' },
        { token: 'എവിടെയാണ്', phonetic: 'evideyaanu', meaning: 'where is it?' },
      ],
      grammarTip:
        'എവിടെ (evide = where) + ആണ് (aanu = is) joins into എവിടെയാണ് (evideyaanu). Swap സീറ്റ് for സ്റ്റേഷൻ (station) or ബാത്ത്റൂം (bathroom).',
      culturalHook:
        'At Alappuzha halt, passengers lean out to spot coconut-lined canals and ask "കായൽ എവിടെയാണ്?" (where is the backwater?).',
      registerNote: 'A1 Slow: "ക്ഷമിക്കണം, എന്റെ സീറ്റ് എവിടെയാണ്?" | S2 Fast: "ചേട്ടാ, ബാത്ത്റൂം എവിടെ?"',
      challengePrompt: 'Ask politely where your seat or Alappuzha station is.',
      challengeAnswerHint: 'ക്ഷമിക്കണം, എന്റെ സീറ്റ് എവിടെയാണ്? (Kshamikkanam, ente seettu evideyaanu?)',
    },
    numbers: {
      breakdown: [
        { token: 'രണ്ട്', phonetic: 'Randu', meaning: 'two' },
        { token: 'പഴം പൊരി', phonetic: 'pazham pori', meaning: 'banana fritters' },
        { token: 'എത്ര', phonetic: 'ethra', meaning: 'how much / how many' },
        { token: 'രൂപ', phonetic: 'roopa', meaning: 'rupees' },
      ],
      grammarTip:
        'ഒന്ന് (onnu = 1), രണ്ട് (randu = 2), മൂന്ന് (moonnu = 3). Always put എത്ര (ethra = how much) right before രൂപ (roopa).',
      culturalHook:
        'Original Kerala-coast hawker chant: "ചൂട് പഴം പൊരി രണ്ട് ഇരുപത്, സുലൈമാനി ചായ പതിനഞ്ച്!"',
      registerNote: 'A1 Slow: "ഇതിന് എത്ര രൂപയാണ്?" | S2 Fast: "രണ്ട് പഴം പൊരി എത്ര?"',
      challengePrompt: 'Ask how much two pazham poris cost.',
      challengeAnswerHint: 'രണ്ട് പഴം പൊരി എത്ര രൂപ? (Randu pazham pori ethra roopa?)',
    },
    order: {
      breakdown: [
        { token: 'ഒരു', phonetic: 'Oru', meaning: 'one' },
        { token: 'ചൂട്', phonetic: 'choodu', meaning: 'hot / warm' },
        { token: 'ചായ', phonetic: 'chaaya', meaning: 'tea' },
        { token: 'തരാമോ', phonetic: 'tharaamo', meaning: 'could you give?' },
      ],
      grammarTip:
        'തരാമോ (tharaamo = could you give?) is softer and more polite than തരൂ (tharoo = please give). Both work great with ചേട്ടാ (chetaa, elder brother)!',
      culturalHook:
        'Malabar Sulaimani (spiced black tea with lime) is the ultimate monsoon train drink—order "ഒരു സുലൈമാനി ചായ തരാമോ?"',
      registerNote: 'A1 Slow: "ഒരു ചൂട് ചായ തരാമോ?" | S2 Fast: "ചേട്ടാ, ഒരു ചായ!"',
      challengePrompt: 'Order one hot tea politely.',
      challengeAnswerHint: 'ഒരു ചൂട് ചായ തരാമോ? (Oru choodu chaaya tharaamo?)',
    },
    polite: {
      breakdown: [
        { token: 'ദയവായി', phonetic: 'Dayavaayi', meaning: 'please' },
        { token: 'കുറച്ച്', phonetic: 'kurachu', meaning: 'a little' },
        { token: 'പതുക്കെ', phonetic: 'pathukke', meaning: 'slowly / softly' },
        { token: 'പറയൂ', phonetic: 'parayoo', meaning: 'please speak' },
      ],
      grammarTip:
        'Ending a verb with -ഊ (-oo) like പറയൂ (please say) or ഇരിക്കൂ (please sit) makes it warm and courteous.',
      culturalHook:
        'When rain drums on the Malabar Express roof, "കുറച്ച് പതുക്കെ പറയൂ" helps everyone hear clearly.',
      registerNote: 'A1 Slow: "ദയവായി കുറച്ച് പതുക്കെ പറയൂ" | S2 Fast: "ഒന്ന് പതുക്കെ ചേട്ടാ!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'ദയവായി കുറച്ച് പതുക്കെ പറയൂ (Dayavaayi kurachu pathukke parayoo)',
    },
    time: {
      breakdown: [
        { token: 'അടുത്ത', phonetic: 'Aduttha', meaning: 'next' },
        { token: 'സ്റ്റേഷൻ', phonetic: 'station', meaning: 'station' },
        { token: 'എപ്പോൾ', phonetic: 'eppol', meaning: 'when' },
        { token: 'എത്തും', phonetic: 'etthum', meaning: 'will reach' },
      ],
      grammarTip:
        'എപ്പോൾ (eppol = when) + എത്തും (etthum = will reach). For "ten minutes", say പത്ത് മിനിറ്റ് (patthu minittu).',
      culturalHook:
        'Passengers watch for Chinese fishing nets at the backwater inlets right before Alappuzha!',
      registerNote: 'A1 Slow: "അടുത്ത സ്റ്റേഷൻ എപ്പോൾ എത്തും?" | S2 Fast: "ഇനി എത്ര മിനിറ്റ്?"',
      challengePrompt: 'Ask when the next station will be reached.',
      challengeAnswerHint: 'അടുത്ത സ്റ്റേഷൻ എപ്പോൾ എത്തും? (Aduttha station eppol etthum?)',
    },
    negotiate: {
      breakdown: [
        { token: 'കുറച്ച്', phonetic: 'Kurachu', meaning: 'a little' },
        { token: 'കുറയ്ക്കാൻ', phonetic: 'kuraykkaan', meaning: 'to reduce' },
        { token: 'പറ്റുമോ', phonetic: 'pattumo', meaning: 'can it be done?' },
      ],
      grammarTip:
        'പറ്റുമോ? (pattumo? = is it possible?) is the polite Malayalam Swiss-army knife for bargaining and berth swaps.',
      culturalHook:
        'Even Berth-Negotiator Uncle respects a calm "മാറാൻ പറ്റുമോ?" (can we swap?) with a smile.',
      registerNote: 'A1 Slow: "കുറച്ച് കുറയ്ക്കാൻ പറ്റുമോ?" | S2 Fast: "ചേട്ടാ, ഒന്ന് കുറയ്ക്കൂ!"',
      challengePrompt: 'Ask politely if the price can be reduced a little.',
      challengeAnswerHint: 'കുറച്ച് കുറയ്ക്കാൻ പറ്റുമോ? (Kurachu kuraykkaan pattumo?)',
    },
    thank: {
      breakdown: [
        { token: 'വളരെ', phonetic: 'Valare', meaning: 'very / much' },
        { token: 'നന്ദി', phonetic: 'nandi', meaning: 'thank you' },
        { token: 'വളരെ രുചി', phonetic: 'valare ruchi', meaning: 'very tasty' },
        { token: 'ഉണ്ട്', phonetic: 'undu', meaning: 'has / is' },
      ],
      grammarTip:
        'നന്ദി (nandi) = thanks; വളരെ (valare) = very. Say "നല്ല രുചി ഉണ്ട്" (it is very tasty) to praise home-cooked food.',
      culturalHook:
        'A sincere "വളരെ നന്ദി" after Malabar biryani or pazham pori earns an instant blessing from Ajji.',
      registerNote: 'A1 Slow: "വളരെ നന്ദി" | B2 Warm: "വളരെ നന്ദി, നല്ല രുചി ഉണ്ട്!"',
      challengePrompt: 'Thank your host warmly.',
      challengeAnswerHint: 'വളരെ നന്ദി! (Valare nandi!)',
    },
  },

  // ========================== 6. TELUGU (New) ==========================
  telugu: {
    greet: {
      breakdown: [
        { token: 'నమస్కారం', phonetic: 'Namaskāram', meaning: 'hello / greetings' },
        { token: 'బాగున్నారా', phonetic: 'bāgunnārā', meaning: 'are you well? (polite)' },
      ],
      grammarTip:
        'బాగున్నారా (bāgunnārā) ends in -ఆరా (-ārā) for respectful "you" (మీరు mīru). Reply: బాగున్నాను (bāgunnānu = I am well).',
      culturalHook:
        'Telugu Cinema Buff greets the bay like an opening credits scene—add గారు (gāru) after any name for instant warmth and respect.',
      registerNote: 'A1 Slow: "నమస్కారం, బాగున్నారా?" | S2 Fast: "ఏంటి బాస్, బాగున్నావా?"',
      challengePrompt: 'Greet Lakshmamma or the Telugu Cinema Buff politely.',
      challengeAnswerHint: 'నమస్కారం, బాగున్నారా? (Namaskāram, bāgunnārā?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'నా', phonetic: 'Nā', meaning: 'my' },
        { token: 'బెర్త్', phonetic: 'berth', meaning: 'berth' },
        { token: 'ఎక్కడ ఉంది', phonetic: 'ekkaḍa undi', meaning: 'where is it?' },
      ],
      grammarTip:
        'ఎక్కడ (ekkaḍa = where) + ఉంది (undi = is). Put any noun before ఎక్కడ ఉంది to ask its location.',
      culturalHook:
        'On the Godavari Express, the TTE answers with "పక్కనే ఉంది" (pakkanē undi = it’s right next door!).',
      registerNote: 'A1 Slow: "క్షమించండి, నా బెర్త్ ఎక్కడ ఉంది?" | S2 Fast: "బెర్త్ ఎక్కడ?"',
      challengePrompt: 'Ask where your berth is.',
      challengeAnswerHint: 'నా బెర్త్ ఎక్కడ ఉంది? (Nā berth ekkaḍa undi?)',
    },
    numbers: {
      breakdown: [
        { token: 'ఇది', phonetic: 'Idi', meaning: 'this' },
        { token: 'ఎంత', phonetic: 'enta', meaning: 'how much' },
        { token: 'నలభై', phonetic: 'nalabhai', meaning: 'forty' },
      ],
      grammarTip:
        'ఇది ఎంత? (idi enta? = how much is this?) is crisp and universal across Vijayawada and Hyderabad platforms.',
      culturalHook:
        'Crispy punugulu hawkers call prices fast—listen for ఇరవై (20), ముప్పై (30), నలభై (40).',
      registerNote: 'A1 Slow: "ఇది ఎంత అండి?" | S2 Fast: "ఎంత?"',
      challengePrompt: 'Ask how much a plate of punugulu costs.',
      challengeAnswerHint: 'ఇది ఎంత? (Idi enta?)',
    },
    order: {
      breakdown: [
        { token: 'ఒక ప్లేటు', phonetic: 'Oka plēṭu', meaning: 'one plate' },
        { token: 'పునుగులు', phonetic: 'punugulu', meaning: 'punugulu fritters' },
        { token: 'కావాలి', phonetic: 'kāvāli', meaning: 'I want / is needed' },
      ],
      grammarTip:
        'నాకు ... కావాలి (nāku ... kāvāli = to me ... is needed) is the cleanest way to order food or water.',
      culturalHook:
        'Hot punugulu with coconut chutney at Khammam halt is a coastal-Andhra train rite of passage.',
      registerNote: 'A1 Slow: "నాకు ఒక ప్లేటు పునుగులు కావాలి" | S2 Fast: "అన్నా, ఒక ప్లేటు పునుగులు!"',
      challengePrompt: 'Order one plate of punugulu.',
      challengeAnswerHint: 'నాకు ఒక ప్లేటు పునుగులు కావాలి (Nāku oka plēṭu punugulu kāvāli)',
    },
    polite: {
      breakdown: [
        { token: 'దయచేసి', phonetic: 'Dayachēsi', meaning: 'please' },
        { token: 'కొంచెం', phonetic: 'konchem', meaning: 'a little' },
        { token: 'నెమ్మదిగా', phonetic: 'nemmadigā', meaning: 'slowly' },
        { token: 'చెప్పండి', phonetic: 'cheppaṇḍi', meaning: 'please tell/speak' },
      ],
      grammarTip:
        'Adding -అండి (-aṇḍi) to verbs makes them polite: చెప్పండి (please say), జరగండి (please move), తీసుకోండి (please take).',
      culturalHook:
        'Even Telugu Cinema Buff slows down his rapid-fire dialogue when you ask "కొంచెం నెమ్మదిగా చెప్పండి!"',
      registerNote: 'A1 Slow: "దయచేసి కొంచెం నెమ్మదిగా చెప్పండి" | S2 Fast: "కొంచెం స్లోగా అన్నా!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'దయచేసి కొంచెం నెమ్మదిగా చెప్పండి (Dayachēsi konchem nemmadigā cheppaṇḍi)',
    },
    time: {
      breakdown: [
        { token: 'తరువాతి', phonetic: 'Taruvāti', meaning: 'next' },
        { token: 'స్టేషన్', phonetic: 'sṭēṣan', meaning: 'station' },
        { token: 'ఎప్పుడు', phonetic: 'eppuḍu', meaning: 'when' },
        { token: 'వస్తుంది', phonetic: 'vastundi', meaning: 'will arrive' },
      ],
      grammarTip:
        'ఎప్పుడు (eppuḍu = when) pairs with వస్తుంది (vastundi = comes). For minutes, use నిమిషాలు (nimiṣālu).',
      culturalHook:
        'Original Tollywood-style train riff: "గడియారం చూడు బాస్—పది నిమిషాల్లో ఖమ్మం ఎంట్రీ!"',
      registerNote: 'A1 Slow: "తరువాతి స్టేషన్ ఎప్పుడు వస్తుంది?" | S2 Fast: "ఇంకెన్ని నిమిషాలు?"',
      challengePrompt: 'Ask when the next station arrives.',
      challengeAnswerHint: 'తరువాతి స్టేషన్ ఎప్పుడు వస్తుంది? (Taruvāti sṭēṣan eppuḍu vastundi?)',
    },
    negotiate: {
      breakdown: [
        { token: 'కొంచెం', phonetic: 'Konchem', meaning: 'a little' },
        { token: 'తగ్గించండి', phonetic: 'tagginchaṇḍi', meaning: 'please reduce' },
      ],
      grammarTip:
        'తగ్గించండి (tagginchaṇḍi = please lower/reduce) works for prices and volume alike!',
      culturalHook:
        'Add అన్నా (annā, elder brother) at the start and nobody can refuse a small discount.',
      registerNote: 'A1 Slow: "కొంచెం తగ్గించండి" | S2 Fast: "అన్నా, కొంచెం తగ్గించు!"',
      challengePrompt: 'Politely ask to lower the price a little.',
      challengeAnswerHint: 'కొంచెం తగ్గించండి (Konchem tagginchaṇḍi)',
    },
    thank: {
      breakdown: [
        { token: 'చాలా', phonetic: 'Chālā', meaning: 'very / many' },
        { token: 'ధన్యవాదాలు', phonetic: 'dhanyavādālu', meaning: 'thanks' },
      ],
      grammarTip:
        'చాలా ధన్యవాదాలు (chālā dhanyavādālu = many thanks) is warm and formal; చాలా బాగుంది (chālā bāgundi = it’s very good) praises food!',
      culturalHook:
        'Tell Lakshmamma "చాలా బాగుంది" and she will offer gongura pachadi for your whole family.',
      registerNote: 'A1 Slow: "చాలా ధన్యవాదాలు" | B2 Warm: "చాలా బాగుంది, ధన్యవాదాలు!"',
      challengePrompt: 'Thank your host warmly.',
      challengeAnswerHint: 'చాలా ధన్యవాదాలు (Chālā dhanyavādālu)',
    },
  },

  // ========================== 7. GUJARATI (New) ==========================
  gujarati: {
    greet: {
      breakdown: [
        { token: 'નમસ્તે', phonetic: 'Namaste', meaning: 'hello' },
        { token: 'કેમ છો', phonetic: 'kem chho', meaning: 'how are you?' },
      ],
      grammarTip:
        'કેમ છો? (kem chho?) works for everyone politely; reply મજામાં છું (majāmāṁ chhuṁ = I am doing great!).',
      culturalHook:
        'On the Karnavati Express, "કેમ છો?" is followed within ten seconds by an open box of methi thepla.',
      registerNote: 'A1 Slow: "નમસ્તે, કેમ છો?" | B2 Warm: "મજામાં?"',
      challengePrompt: 'Greet Hansaben or Snack Aunty in Gujarati.',
      challengeAnswerHint: 'નમસ્તે, કેમ છો? (Namaste, kem chho?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'મારી', phonetic: 'Mārī', meaning: 'my' },
        { token: 'બર્થ', phonetic: 'barth', meaning: 'berth' },
        { token: 'ક્યાં છે', phonetic: 'kyāṁ chhe', meaning: 'where is?' },
      ],
      grammarTip:
        'ક્યાં (kyāṁ = where) + છે (chhe = is) sits at the end of the question.',
      culturalHook:
        'At Vadodara junction, everyone checks "વડોદરા ક્યાં આવ્યું?" as the khaman trays arrive.',
      registerNote: 'A1 Slow: "માફ કરજો, મારી બર્થ ક્યાં છે?" | S2 Fast: "બર્થ ક્યાં છે?"',
      challengePrompt: 'Ask where your berth is.',
      challengeAnswerHint: 'મારી બર્થ ક્યાં છે? (Mārī barth kyāṁ chhe?)',
    },
    numbers: {
      breakdown: [
        { token: 'આ', phonetic: 'Ā', meaning: 'this' },
        { token: 'કેટલાનું', phonetic: 'keṭalānuṁ', meaning: 'how much (for)' },
        { token: 'છે', phonetic: 'chhe', meaning: 'is' },
      ],
      grammarTip:
        'કેટલાનું છે? (keṭalānuṁ chhe? = how much is this?) is the essential market phrase; બે (be = 2), દસ (das = 10), વીસ (vīs = 20).',
      culturalHook:
        'Snack Aunty counts portions like a garba beat—એક, બે, ત્રણ, and a bonus thepla!',
      registerNote: 'A1 Slow: "આ કેટલાનું છે?" | S2 Fast: "કેટલા રૂપિયા?"',
      challengePrompt: 'Ask how much a snack costs.',
      challengeAnswerHint: 'આ કેટલાનું છે? (Ā keṭalānuṁ chhe?)',
    },
    order: {
      breakdown: [
        { token: 'એક', phonetic: 'Ek', meaning: 'one' },
        { token: 'ગરમ', phonetic: 'garam', meaning: 'hot' },
        { token: 'ખમણ', phonetic: 'khamaṇ', meaning: 'khaman' },
        { token: 'આપો', phonetic: 'āpo', meaning: 'please give' },
      ],
      grammarTip:
        'આપો (āpo = please give) is polite and friendly for elders, hawkers, and pantry cooks alike.',
      culturalHook:
        'Warm yellow khaman topped with mustard seeds and coriander is the star of every Ahmedabad morning train.',
      registerNote: 'A1 Slow: "એક ગરમ ખમણ આપો" | S2 Fast: "ભાઈ, બે કટિંગ ચા આપો!"',
      challengePrompt: 'Order one hot khaman or chai politely.',
      challengeAnswerHint: 'એક ગરમ ખમણ આપો (Ek garam khamaṇ āpo)',
    },
    polite: {
      breakdown: [
        { token: 'મહેરબાની કરીને', phonetic: 'Maherbānī karīne', meaning: 'please' },
        { token: 'જરા', phonetic: 'jarā', meaning: 'a little' },
        { token: 'ધીમે', phonetic: 'dhīme', meaning: 'slowly' },
        { token: 'બોલો', phonetic: 'bolo', meaning: 'please speak' },
      ],
      grammarTip:
        'જરા (jarā = a little) softens any request—pair it with ધીમે બોલો (speak slowly) or ખસો (move over).',
      culturalHook:
        'Saying "જરા ધીમે બોલો" with a smile keeps the bay atmosphere cheerful and relaxed.',
      registerNote: 'A1 Slow: "જરા ધીમે બોલો ને" | S2 Fast: "ભાઈ, જરા ધીમે!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'જરા ધીમે બોલો (Jarā dhīme bolo)',
    },
    time: {
      breakdown: [
        { token: 'આગળનું', phonetic: 'Āgaḷanuṁ', meaning: 'next' },
        { token: 'સ્ટેશન', phonetic: 'sṭeśan', meaning: 'station' },
        { token: 'ક્યારે', phonetic: 'kyāre', meaning: 'when' },
        { token: 'આવશે', phonetic: 'āvaśe', meaning: 'will arrive' },
      ],
      grammarTip:
        'ક્યારે (kyāre = when) + આવશે (āvaśe = will come). For minutes, say દસ મિનિટ (das miniṭ).',
      culturalHook:
        'Families start packing tiffins twenty minutes before Vadodara so nobody misses the halt.',
      registerNote: 'A1 Slow: "આગળનું સ્ટેશન ક્યારે આવશે?" | S2 Fast: "કેટલી વાર છે?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'આગળનું સ્ટેશન ક્યારે આવશે? (Āgaḷanuṁ sṭeśan kyāre āvaśe?)',
    },
    negotiate: {
      breakdown: [
        { token: 'થોડું', phonetic: 'Thoḍuṁ', meaning: 'a little' },
        { token: 'ઓછું', phonetic: 'ochhuṁ', meaning: 'less' },
        { token: 'કરો ને', phonetic: 'karo ne', meaning: 'please do, won’t you?' },
      ],
      grammarTip:
        'Adding ને (ne) at the end ("કરો ને") makes bargaining sound friendly and playful.',
      culturalHook:
        'Snack Aunty swears by "થોડું ઓછું કરો ને!"—half negotiation, half neighborhood banter.',
      registerNote: 'A1 Slow: "થોડું ઓછું કરો ને" | S2 Fast: "ભાઈ, થોડું ઓછું!"',
      challengePrompt: 'Politely ask for a slightly lower price.',
      challengeAnswerHint: 'થોડું ઓછું કરો ને (Thoḍuṁ ochhuṁ karo ne)',
    },
    thank: {
      breakdown: [
        { token: 'ખૂબ', phonetic: 'Khūb', meaning: 'very / many' },
        { token: 'આભાર', phonetic: 'ābhār', meaning: 'thanks / gratitude' },
      ],
      grammarTip:
        'ખૂબ આભાર (khūb ābhār) is warm Gujarati thanks; બહુ સરસ છે (bahu saras chhe) means "it’s very nice/tasty!"',
      culturalHook:
        'Tell Snack Aunty "થેપલા બહુ સરસ છે!" and she will pack two more for your next leg.',
      registerNote: 'A1 Slow: "ખૂબ આભાર" | B2 Warm: "બહુ સરસ છે, ખૂબ આભાર!"',
      challengePrompt: 'Thank your host warmly.',
      challengeAnswerHint: 'ખૂબ આભાર (Khūb ābhār)',
    },
  },

  // ========================== 8. PUNJABI (New) ==========================
  punjabi: {
    greet: {
      breakdown: [
        { token: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', phonetic: 'Sat sree akaal', meaning: 'respectful Sikh/Punjabi greeting' },
        { token: 'ਜੀ', phonetic: 'jee', meaning: 'respectful honorific' },
        { token: 'ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ', phonetic: 'tuseen kivein ho', meaning: 'how are you? (polite)' },
      ],
      grammarTip:
        'ਤੁਸੀਂ (tuseen) is respectful "you"; adding ਜੀ (jee) warms up any greeting or reply.',
      culturalHook:
        'Sardarji Lassi Uncle greets the whole bay with "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ!" loud enough to cheer up the Monday-morning commuters.',
      registerNote: 'A1 Slow: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ, ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?" | S2 Fast: "ਓਏ ਭਾਅ ਜੀ, ਕੀ ਹਾਲ ਏ?"',
      challengePrompt: 'Greet Sardarji Lassi Uncle respectfully.',
      challengeAnswerHint: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ, ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ? (Sat sree akaal jee, tuseen kivein ho?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'ਮੇਰੀ', phonetic: 'Meree', meaning: 'my' },
        { token: 'ਸੀਟ', phonetic: 'seet', meaning: 'seat' },
        { token: 'ਕਿੱਥੇ ਹੈ', phonetic: 'kitthe hai', meaning: 'where is?' },
      ],
      grammarTip:
        'ਕਿੱਥੇ (kitthe = where) + ਹੈ (hai = is) goes at the end of the sentence.',
      culturalHook:
        'On Shan-e-Punjab Express, everyone helps you find your seat before the kulcha hawker even reaches the door.',
      registerNote: 'A1 Slow: "ਮਾਫ਼ ਕਰਨਾ, ਮੇਰੀ ਸੀਟ ਕਿੱਥੇ ਹੈ?" | S2 Fast: "ਭਾਅ ਜੀ, ਸੀਟ ਕਿੱਥੇ ਏ?"',
      challengePrompt: 'Ask where your seat is.',
      challengeAnswerHint: 'ਮੇਰੀ ਸੀਟ ਕਿੱਥੇ ਹੈ? (Meree seet kitthe hai?)',
    },
    numbers: {
      breakdown: [
        { token: 'ਇਹ', phonetic: 'Ih', meaning: 'this' },
        { token: 'ਕਿੰਨੇ ਦਾ', phonetic: 'kinne daa', meaning: 'how much' },
        { token: 'ਹੈ', phonetic: 'hai', meaning: 'is' },
      ],
      grammarTip:
        'ਕਿੰਨੇ ਦਾ (kinne daa = how much) asks the price of one item; ਦੋ (do = 2), ਪੰਜਾਹ (panjaah = 50).',
      culturalHook:
        'Original Punjab-plains hawker chant: "ਗਰਮ ਕੁਲਚੇ ਸੱਠ ਰੁਪਏ, ਠੰਢੀ ਲੱਸੀ ਪੰਜਾਹ!"',
      registerNote: 'A1 Slow: "ਇਹ ਕਿੰਨੇ ਦਾ ਹੈ ਜੀ?" | S2 Fast: "ਕਿੰਨੇ ਪੈਸੇ?"',
      challengePrompt: 'Ask how much a kulcha or lassi costs.',
      challengeAnswerHint: 'ਇਹ ਕਿੰਨੇ ਦਾ ਹੈ? (Ih kinne daa hai?)',
    },
    order: {
      breakdown: [
        { token: 'ਇੱਕ', phonetic: 'Ikk', meaning: 'one' },
        { token: 'ਠੰਢੀ ਲੱਸੀ', phonetic: 'thandee lassee', meaning: 'cold lassi' },
        { token: 'ਦਿਓ ਜੀ', phonetic: 'diyo jee', meaning: 'please give' },
      ],
      grammarTip:
        'ਦਿਓ ਜੀ (diyo jee = please give) is polite and hearty—works for lassi, kulcha, or chai.',
      culturalHook:
        'Amritsari kulcha with butter and cold sweet lassi turns any train table into a dhaba.',
      registerNote: 'A1 Slow: "ਇੱਕ ਠੰਢੀ ਲੱਸੀ ਦਿਓ ਜੀ" | S2 Fast: "ਭਾਅ ਜੀ, ਇੱਕ ਲੱਸੀ ਦਿਓ!"',
      challengePrompt: 'Order one cold lassi politely.',
      challengeAnswerHint: 'ਇੱਕ ਠੰਢੀ ਲੱਸੀ ਦਿਓ ਜੀ (Ikk thandee lassee diyo jee)',
    },
    polite: {
      breakdown: [
        { token: 'ਕਿਰਪਾ ਕਰਕੇ', phonetic: 'Kirpaa karke', meaning: 'please' },
        { token: 'ਥੋੜ੍ਹਾ', phonetic: 'thodaa', meaning: 'a little' },
        { token: 'ਹੌਲੀ', phonetic: 'haulee', meaning: 'slowly / softly' },
        { token: 'ਬੋਲੋ', phonetic: 'bolo', meaning: 'speak' },
      ],
      grammarTip:
        'ਥੋੜ੍ਹਾ ਹੌਲੀ ਬੋਲੋ (thodaa haulee bolo = speak a little slowly) is gentle and clear.',
      culturalHook:
        'Add ਜੀ (jee) at the end and even the loudest card game lowers its volume for you.',
      registerNote: 'A1 Slow: "ਕਿਰਪਾ ਕਰਕੇ ਥੋੜ੍ਹਾ ਹੌਲੀ ਬੋਲੋ" | S2 Fast: "ਭਾਅ ਜੀ, ਥੋੜ੍ਹਾ ਹੌਲੀ!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'ਥੋੜ੍ਹਾ ਹੌਲੀ ਬੋਲੋ ਜੀ (Thodaa haulee bolo jee)',
    },
    time: {
      breakdown: [
        { token: 'ਅਗਲਾ', phonetic: 'Aglaa', meaning: 'next' },
        { token: 'ਸਟੇਸ਼ਨ', phonetic: 'station', meaning: 'station' },
        { token: 'ਕਦੋਂ', phonetic: 'kadoin', meaning: 'when' },
        { token: 'ਆਵੇਗਾ', phonetic: 'aavegaa', meaning: 'will arrive' },
      ],
      grammarTip:
        'ਕਦੋਂ (kadoin = when) + ਆਵੇਗਾ (aavegaa = will come). For minutes, say ਦਸ ਮਿੰਟ (das mint).',
      culturalHook:
        'At Ludhiana halt, passengers hop off for hot chole-kulche and hop back on before the whistle!',
      registerNote: 'A1 Slow: "ਅਗਲਾ ਸਟੇਸ਼ਨ ਕਦੋਂ ਆਵੇਗਾ?" | S2 Fast: "ਕਿੰਨੇ ਮਿੰਟ ਰਹਿੰਦੇ ਨੇ?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'ਅਗਲਾ ਸਟੇਸ਼ਨ ਕਦੋਂ ਆਵੇਗਾ? (Aglaa station kadoin aavegaa?)',
    },
    negotiate: {
      breakdown: [
        { token: 'ਥੋੜ੍ਹਾ', phonetic: 'Thodaa', meaning: 'a little' },
        { token: 'ਘੱਟ', phonetic: 'ghatt', meaning: 'less' },
        { token: 'ਕਰੋ ਜੀ', phonetic: 'karo jee', meaning: 'please do' },
      ],
      grammarTip:
        'ਘੱਟ (ghatt = less) + ਕਰੋ ਜੀ (karo jee = please make it) is polite, direct, and cheerful.',
      culturalHook:
        'A warm smile with "ਭਾਅ ਜੀ, ਥੋੜ੍ਹਾ ਘੱਟ ਕਰੋ" almost always shaves ten rupees off the fare.',
      registerNote: 'A1 Slow: "ਥੋੜ੍ਹਾ ਘੱਟ ਕਰੋ ਜੀ" | S2 Fast: "ਭਾਅ ਜੀ, ਥੋੜ੍ਹਾ ਘੱਟ!"',
      challengePrompt: 'Ask politely to reduce the price a little.',
      challengeAnswerHint: 'ਥੋੜ੍ਹਾ ਘੱਟ ਕਰੋ ਜੀ (Thodaa ghatt karo jee)',
    },
    thank: {
      breakdown: [
        { token: 'ਬਹੁਤ', phonetic: 'Bahut', meaning: 'very / many' },
        { token: 'ਧੰਨਵਾਦ', phonetic: 'dhannvaad', meaning: 'thank you' },
        { token: 'ਜੀ', phonetic: 'jee', meaning: 'respectful honorific' },
      ],
      grammarTip:
        'ਬਹੁਤ ਧੰਨਵਾਦ ਜੀ (bahut dhannvaad jee) is warm gratitude; ਬਹੁਤ ਸੁਆਦ ਹੈ (bahut suaad hai) means "it’s delicious!"',
      culturalHook:
        'Praise Sardarji Uncle’s lassi as "ਬਹੁਤ ਸੁਆਦ ਹੈ" and he will insist on refilling your glass.',
      registerNote: 'A1 Slow: "ਬਹੁਤ ਧੰਨਵਾਦ ਜੀ" | B2 Warm: "ਬਹੁਤ ਸੁਆਦ ਹੈ, ਧੰਨਵਾਦ!"',
      challengePrompt: 'Thank Sardarji Uncle warmly.',
      challengeAnswerHint: 'ਬਹੁਤ ਧੰਨਵਾਦ ਜੀ (Bahut dhannvaad jee)',
    },
  },

  // ========================== 9. ODIA (New) ==========================
  odia: {
    greet: {
      breakdown: [
        { token: 'ନମସ୍କାର', phonetic: 'Namaskaar', meaning: 'hello / greetings' },
        { token: 'ଆପଣ', phonetic: 'aapana', meaning: 'you (respectful)' },
        { token: 'କେମିତି ଅଛନ୍ତି', phonetic: 'kemiti achhanti', meaning: 'how are you?' },
      ],
      grammarTip:
        'ଆପଣ (aapana) is respectful "you" with verb -ଅନ୍ତି (-anti); with friends use ତୁମେ (tume) + ଅଛ (achha).',
      culturalHook:
        'On the Dhauli Express to Puri, gentle politeness sets the tone from the very first bay.',
      registerNote: 'A1 Slow: "ନମସ୍କାର, ଆପଣ କେମିତି ଅଛନ୍ତି?" | S2 Fast: "ଭାଇ, କେମିତି ଅଛ?"',
      challengePrompt: 'Greet an elder politely in Odia.',
      challengeAnswerHint: 'ନମସ୍କାର, ଆପଣ କେମିତି ଅଛନ୍ତି? (Namaskaar, aapana kemiti achhanti?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'ମୋ', phonetic: 'Mo', meaning: 'my' },
        { token: 'ସିଟ୍', phonetic: 'seet', meaning: 'seat' },
        { token: 'କେଉଁଠି ଅଛି', phonetic: 'keunthi achhi', meaning: 'where is it?' },
      ],
      grammarTip:
        'କେଉଁଠି (keunthi = where) + ଅଛି (achhi = is) works for seats, stations, and platforms.',
      culturalHook:
        'At Khurda Road, travelers watch for coastal coconut palms as the sea breeze rolls in.',
      registerNote: 'A1 Slow: "କ୍ଷମା କରିବେ, ମୋ ସିଟ୍ କେଉଁଠି ଅଛି?" | S2 Fast: "ସିଟ୍ କେଉଁଠି?"',
      challengePrompt: 'Ask where your seat is.',
      challengeAnswerHint: 'ମୋ ସିଟ୍ କେଉଁଠି ଅଛି? (Mo seet keunthi achhi?)',
    },
    numbers: {
      breakdown: [
        { token: 'ଏହା', phonetic: 'Ehaa', meaning: 'this' },
        { token: 'କେତେ', phonetic: 'kete', meaning: 'how much' },
        { token: 'ଟଙ୍କା', phonetic: 'tankaa', meaning: 'rupees' },
      ],
      grammarTip:
        'କେତେ ଟଙ୍କା? (kete tankaa? = how many rupees?) is clear and crisp; ଦୁଇ (dui = 2), ଚାଳିଶ (chaalisha = 40).',
      culturalHook:
        'Dahi bara aloo dum and chhena poda hawkers call out prices as the train glides past Bhubaneswar.',
      registerNote: 'A1 Slow: "ଏହା କେତେ ଟଙ୍କା?" | S2 Fast: "କେତେ?"',
      challengePrompt: 'Ask how much a plate of dahi bara costs.',
      challengeAnswerHint: 'ଏହା କେତେ ଟଙ୍କା? (Ehaa kete tankaa?)',
    },
    order: {
      breakdown: [
        { token: 'ଗୋଟିଏ', phonetic: 'Gotie', meaning: 'one' },
        { token: 'ଛେନା ପୋଡ଼', phonetic: 'chhena poda', meaning: 'roasted cheese sweet' },
        { token: 'ଦିଅନ୍ତୁ', phonetic: 'diantu', meaning: 'please give (respectful)' },
      ],
      grammarTip:
        'ଦିଅନ୍ତୁ (diantu = please give) uses the polite -ଅନ୍ତୁ (-antu) ending for strangers and vendors.',
      culturalHook:
        'Caramelized chhena poda is Odisha’s signature train treat—ask for one piece with coconut water!',
      registerNote: 'A1 Slow: "ଗୋଟିଏ ଛେନା ପୋଡ଼ ଦିଅନ୍ତୁ" | S2 Fast: "ଭାଇ, ଗୋଟିଏ ଚା ଦିଅ!"',
      challengePrompt: 'Order one chhena poda politely.',
      challengeAnswerHint: 'ଗୋଟିଏ ଛେନା ପୋଡ଼ ଦିଅନ୍ତୁ (Gotie chhena poda diantu)',
    },
    polite: {
      breakdown: [
        { token: 'ଦୟାକରି', phonetic: 'Dayaakari', meaning: 'please' },
        { token: 'ଟିକେ', phonetic: 'tike', meaning: 'a little' },
        { token: 'ଧୀରେ', phonetic: 'dheere', meaning: 'slowly' },
        { token: 'କୁହନ୍ତୁ', phonetic: 'kuhantu', meaning: 'please speak' },
      ],
      grammarTip:
        'ଟିକେ (tike = a little) + -ଅନ୍ତୁ (-antu) verb makes any request warm and courteous.',
      culturalHook:
        'Even busy platform porters pause and repeat clearly when you say "ଟିକେ ଧୀରେ କୁହନ୍ତୁ".',
      registerNote: 'A1 Slow: "ଦୟାକରି ଟିକେ ଧୀରେ କୁହନ୍ତୁ" | S2 Fast: "ଭାଇ, ଟିକେ ଧୀରେ!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'ଦୟାକରି ଟିକେ ଧୀରେ କୁହନ୍ତୁ (Dayaakari tike dheere kuhantu)',
    },
    time: {
      breakdown: [
        { token: 'ପର', phonetic: 'Para', meaning: 'next' },
        { token: 'ଷ୍ଟେସନ', phonetic: 'steshan', meaning: 'station' },
        { token: 'କେତେବେଳେ', phonetic: 'ketebele', meaning: 'when' },
        { token: 'ଆସିବ', phonetic: 'aasiba', meaning: 'will arrive' },
      ],
      grammarTip:
        'କେତେବେଳେ (ketebele = when) + ଆସିବ (aasiba = will come) asks arrival time cleanly.',
      culturalHook:
        'Pilgrims on the Puri line count down the minutes until the temple spire appears on the horizon.',
      registerNote: 'A1 Slow: "ପର ଷ୍ଟେସନ କେତେବେଳେ ଆସିବ?" | S2 Fast: "ଆଉ କେତେ ମିନିଟ୍?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'ପର ଷ୍ଟେସନ କେତେବେଳେ ଆସିବ? (Para steshan ketebele aasiba?)',
    },
    negotiate: {
      breakdown: [
        { token: 'ଟିକେ', phonetic: 'Tike', meaning: 'a little' },
        { token: 'କମ୍', phonetic: 'kam', meaning: 'less' },
        { token: 'କରନ୍ତୁ', phonetic: 'karantu', meaning: 'please do' },
      ],
      grammarTip:
        'ଟିକେ କମ୍ କରନ୍ତୁ (tike kam karantu = please make it a little less) is polite and effective.',
      culturalHook:
        'Always smile when bargaining at Puri or Khurda—warmth wins more than firmness.',
      registerNote: 'A1 Slow: "ଟିକେ କମ୍ କରନ୍ତୁ" | S2 Fast: "ଭାଇ, ଟିକେ କମ୍!"',
      challengePrompt: 'Politely ask for a small price reduction.',
      challengeAnswerHint: 'ଟିକେ କମ୍ କରନ୍ତୁ (Tike kam karantu)',
    },
    thank: {
      breakdown: [
        { token: 'ବହୁତ', phonetic: 'Bahut', meaning: 'very / many' },
        { token: 'ଧନ୍ୟବାଦ', phonetic: 'dhanyabaad', meaning: 'thank you' },
      ],
      grammarTip:
        'ବହୁତ ଧନ୍ୟବାଦ (bahut dhanyabaad) = many thanks; ବହୁତ ଭଲ ଲାଗିଲା (bahut bhala laagilaa) = liked it very much!',
      culturalHook:
        'Thanking the Bhubaneswar Ajji in Odia earns an instant blessing for a safe Puri darshan.',
      registerNote: 'A1 Slow: "ବହୁତ ଧନ୍ୟବାଦ" | B2 Warm: "ବହୁତ ଭଲ, ଧନ୍ୟବାଦ!"',
      challengePrompt: 'Thank your host warmly.',
      challengeAnswerHint: 'ବହୁତ ଧନ୍ୟବାଦ (Bahut dhanyabaad)',
    },
  },

  // ========================== 10. HINDI (New) ==========================
  hindi: {
    greet: {
      breakdown: [
        { token: 'नमस्ते जी', phonetic: 'Namaste jee', meaning: 'hello (respectful)' },
        { token: 'आप', phonetic: 'aap', meaning: 'you (respectful)' },
        { token: 'कैसे हैं', phonetic: 'kaise hain', meaning: 'how are you?' },
      ],
      grammarTip:
        'Hindi has three "you" forms: आप (aap, respectful, with हैं), तुम (tum, friendly, with हो), तू (too, intimate). Stick to आप on trains!',
      culturalHook:
        'On the Gomti Express out of Lucknow, adding जी (jee) at the end makes even a brief greeting feel like old-world hospitality.',
      registerNote: 'A1 Slow: "नमस्ते जी, आप कैसे हैं?" | S2 Fast: "अरे भाई, क्या हाल है?"',
      challengePrompt: 'Greet Lucknowi Aunty respectfully in Hindi.',
      challengeAnswerHint: 'नमस्ते जी, आप कैसे हैं? (Namaste jee, aap kaise hain?)',
    },
    'ask-where': {
      breakdown: [
        { token: 'माफ़ कीजिए', phonetic: 'Maaf keejiye', meaning: 'excuse me' },
        { token: 'मेरी सीट', phonetic: 'meree seat', meaning: 'my seat' },
        { token: 'कहाँ है', phonetic: 'kahaan hai', meaning: 'where is?' },
      ],
      grammarTip:
        'कहाँ (kahaan = where) + है (hai = is) goes right at the end. Swap सीट for बाथरूम (bathroom) or प्लेटफॉर्म (platform).',
      culturalHook:
        'The TTE’s classic reply across the Gangetic plains: "आगे खिड़की के पास है" (ahead, by the window).',
      registerNote: 'A1 Slow: "माफ़ कीजिए, मेरी सीट कहाँ है?" | S2 Fast: "भाई, बाथरूम कहाँ है?"',
      challengePrompt: 'Ask politely where your seat is.',
      challengeAnswerHint: 'माफ़ कीजिए, मेरी सीट कहाँ है? (Maaf keejiye, meree seat kahaan hai?)',
    },
    numbers: {
      breakdown: [
        { token: 'यह', phonetic: 'Yah', meaning: 'this' },
        { token: 'कितने का', phonetic: 'kitne kaa', meaning: 'how much' },
        { token: 'है', phonetic: 'hai', meaning: 'is' },
      ],
      grammarTip:
        'कितने का है? (kitne kaa hai? = how much is this?) is used everywhere; बीस (20), तीस (30), चालीस (40).',
      culturalHook:
        'Original Kanpur-halt hawker jingle: "गरम कुल्हड़ चाय बीस की, बेड़मी पूरी चालीस की!"',
      registerNote: 'A1 Slow: "यह कितने का है?" | S2 Fast: "कितने पैसे हुए?"',
      challengePrompt: 'Ask how much a kulhad chai or bedmi puri costs.',
      challengeAnswerHint: 'यह कितने का है? (Yah kitne kaa hai?)',
    },
    order: {
      breakdown: [
        { token: 'एक', phonetic: 'Ek', meaning: 'one' },
        { token: 'कुल्हड़ चाय', phonetic: 'kulhad chai', meaning: 'clay-cup tea' },
        { token: 'दीजिए', phonetic: 'deejiye', meaning: 'please give (respectful)' },
      ],
      grammarTip:
        'दीजिए (deejiye = please give) is the polite aap-form imperative—much warmer than दो (do).',
      culturalHook:
        'Earthen kulhad chai at Kanpur Central tastes like toasted clay and cardamom—best sipped by the doorway breeze.',
      registerNote: 'A1 Slow: "एक कुल्हड़ चाय दीजिए" | S2 Fast: "भैया, एक चाय देना!"',
      challengePrompt: 'Order one kulhad chai politely.',
      challengeAnswerHint: 'एक कुल्हड़ चाय दीजिए (Ek kulhad chai deejiye)',
    },
    polite: {
      breakdown: [
        { token: 'कृपया', phonetic: 'Kripayaa', meaning: 'please' },
        { token: 'थोड़ा', phonetic: 'thodaa', meaning: 'a little' },
        { token: 'धीरे', phonetic: 'dheere', meaning: 'slowly / softly' },
        { token: 'बोलिए', phonetic: 'boliye', meaning: 'please speak' },
      ],
      grammarTip:
        'Verb roots + -इए (-iye) form the polite aap-request: बोलिए (please speak), बैठिए (please sit), सुनिए (please listen).',
      culturalHook:
        'Even Reels Uncle turns down his phone when you ask "भैया, थोड़ा धीरे सुनिए ना!"',
      registerNote: 'A1 Slow: "कृपया थोड़ा धीरे बोलिए" | S2 Fast: "भैया, थोड़ा धीरे!"',
      challengePrompt: 'Ask someone politely to speak a little more slowly.',
      challengeAnswerHint: 'कृपया थोड़ा धीरे बोलिए (Kripayaa thodaa dheere boliye)',
    },
    time: {
      breakdown: [
        { token: 'अगला', phonetic: 'Aglaa', meaning: 'next' },
        { token: 'स्टेशन', phonetic: 'station', meaning: 'station' },
        { token: 'कब', phonetic: 'kab', meaning: 'when' },
        { token: 'आएगा', phonetic: 'aayegaa', meaning: 'will arrive' },
      ],
      grammarTip:
        'कब (kab = when) + आएगा (aayegaa = will come). For minutes, say दस मिनट (das minat).',
      culturalHook:
        'Passengers lean out before Kanpur bridge to catch the first glimpse of the Ganga.',
      registerNote: 'A1 Slow: "अगला स्टेशन कब आएगा?" | S2 Fast: "कितनी देर है?"',
      challengePrompt: 'Ask when the next station will arrive.',
      challengeAnswerHint: 'अगला स्टेशन कब आएगा? (Aglaa station kab aayegaa?)',
    },
    negotiate: {
      breakdown: [
        { token: 'थोड़ा', phonetic: 'Thodaa', meaning: 'a little' },
        { token: 'कम', phonetic: 'kam', meaning: 'less' },
        { token: 'कीजिए', phonetic: 'keejiye', meaning: 'please make/do' },
      ],
      grammarTip:
        'थोड़ा कम कीजिए (thodaa kam keejiye) is polite bargaining; adding ना (naa) at the end makes it extra friendly.',
      culturalHook:
        'Berth-Negotiator Uncle’s favorite closer: "थोड़ा एडजस्ट कीजिए ना, सब अपने ही हैं!"',
      registerNote: 'A1 Slow: "थोड़ा कम कीजिए" | S2 Fast: "भैया, थोड़ा कम करो ना!"',
      challengePrompt: 'Politely ask for a small price adjustment.',
      challengeAnswerHint: 'थोड़ा कम कीजिए (Thodaa kam keejiye)',
    },
    thank: {
      breakdown: [
        { token: 'बहुत', phonetic: 'Bahut', meaning: 'very / many' },
        { token: 'धन्यवाद', phonetic: 'dhanyavaad', meaning: 'thank you' },
        { token: 'बहुत स्वादिष्ट', phonetic: 'bahut swaadisht', meaning: 'very delicious' },
        { token: 'है', phonetic: 'hai', meaning: 'is' },
      ],
      grammarTip:
        'बहुत धन्यवाद (bahut dhanyavaad) or शुक्रिया (shukriyaa) both express warm thanks; बहुत बढ़िया (bahut badhiyaa) = very great!',
      culturalHook:
        'Tell Lucknowi Aunty "खाना बहुत स्वादिष्ट है!" and she will adopt you as family before Delhi.',
      registerNote: 'A1 Slow: "बहुत धन्यवाद" | B2 Warm: "बहुत स्वादिष्ट है, धन्यवाद!"',
      challengePrompt: 'Thank your host warmly.',
      challengeAnswerHint: 'बहुत धन्यवाद (Bahut dhanyavaad)',
    },
  },
};

const ROUTE_ALIASES: Record<string, string> = {
  marathi: 'marathi-deccan-queen',
  'kn-in': 'kannada',
  'ta-in': 'tamil',
  'mr-in': 'marathi-deccan-queen',
  'bn-in': 'bengali',
  'ml-in': 'malayalam',
  'te-in': 'telugu',
  'gu-in': 'gujarati',
  'pa-in': 'punjabi',
  'od-in': 'odia',
  'hi-in': 'hindi',
};

function normalizeRouteKey(routeId: string): string {
  const raw = (routeId || '').trim();
  if (MICRO_LESSONS[raw]) return raw;
  const lower = raw.toLowerCase();
  if (MICRO_LESSONS[lower]) return lower;
  if (ROUTE_ALIASES[lower]) return ROUTE_ALIASES[lower];
  const resolved = routeById(raw);
  if (resolved && MICRO_LESSONS[resolved.id]) return resolved.id;
  return 'kannada';
}

function coachRegisterAddendum(coach?: CoachId): string {
  switch (coach) {
    case 'A1':
      return ' [A1 2AC: slow, respectful elder/stranger register]';
    case 'B2':
      return ' [B2 3AC: warm family-bay register]';
    case 'S2':
      return ' [S2 Sleeper: brisk, colloquial aisle speed]';
    case 'PC':
      return ' [PC Pantry: crisp order-counter shorthand]';
    case 'PLATFORM':
      return ' [Platform Halt: 60-second rush speed]';
    default:
      return '';
  }
}

/**
 * Return a guaranteed rich `LessonCard` for ANY phrase on ANY route.
 * Never returns undefined; enriches the canonical route+act lesson with the
 * phrase's exact focus word if it differs from the canonical breakdown.
 */
export function lessonForPhrase(routeId: string, phrase: PhraseLike): LessonCard {
  const routeKey = normalizeRouteKey(routeId);
  const routeLessons = MICRO_LESSONS[routeKey] ?? MICRO_LESSONS.kannada;
  const act: SpeechAct = phrase?.act && routeLessons[phrase.act] ? phrase.act : 'greet';
  const base = routeLessons[act] ?? MICRO_LESSONS.kannada.greet;

  const focusWord = phrase?.word;
  const hasFocusAlready =
    !focusWord?.native ||
    base.breakdown.some(
      (b) =>
        b.token === focusWord.native ||
        b.phonetic.toLowerCase() === (focusWord.phonetic || '').toLowerCase(),
    );

  const breakdown: LessonBreakdownToken[] = hasFocusAlready
    ? base.breakdown
    : [
        {
          token: focusWord.native,
          phonetic: focusWord.phonetic,
          meaning: focusWord.gloss,
        },
        ...base.breakdown,
      ];

  return {
    breakdown,
    grammarTip: base.grammarTip,
    culturalHook: base.culturalHook,
    registerNote: `${base.registerNote}${coachRegisterAddendum(phrase?.coach)}`,
    challengePrompt: base.challengePrompt,
    challengeAnswerHint: base.challengeAnswerHint,
  };
}
