/**
 * Swarna Vana: Meme Express — 12 Legendary Pan-India Meme NPCs.
 *
 * 100% original parody/homage comedy inspired by beloved everyday Indian
 * internet & railway culture — ZERO politics, ZERO verbatim copyrighted
 * movie scripts! Every legend teaches genuine regional phrasing, literal
 * word-by-word meaning, and connects seamlessly to Sarvi (Akshara-Mitra),
 * Bulbul v4 Flash voice personas, and Train Adda Arcade Showdowns.
 *
 * Sprite animation note:
 *   Sheet 1 (`animSupported: true`)  -> first 6 North/West/East legends
 *   Sheet 2 (`animSupported: false`) -> remaining 6 South/Deccan/NE legends
 *   (topdownEngine gracefully animates any sprite whose anim frames load.)
 */

import type { CoachId } from '../../shared/contracts';
import type { ScriptLangCode } from './aksharaData';

export type MemeCoachZone = CoachId | 'D1';

export interface MemeWordGlossed {
  native: string;
  roman: string;
  literal: string;
}

export interface MemeBattleChoice {
  native: string;
  phonetic: string;
  gloss: string;
  superMove: string;
}

export interface MemeBattleRound {
  setupEn: string;
  fighterTag: string;
  correct: MemeBattleChoice;
  wrong: MemeBattleChoice;
}

export interface MemeLegendDef {
  id: string;
  /** Exact sprite asset key under `public/sprites/<sprite>.png`. */
  sprite: string;
  /** True for Sheet 1 GIF-animated legends (engine auto-falls back if missing). */
  animSupported: boolean;
  /** Canonical NPC name (synced with `server/gossipGraph.ts`). */
  name: string;
  /** Archetype meme showcase title. */
  memeTitle: string;
  region: string;
  lang: ScriptLangCode;
  /** Route/script key recognized by `scriptPackForRoute()`. */
  scriptRouteKey: string;
  coach: MemeCoachZone;
  catchphraseNative: string;
  catchphrasePhonetic: string;
  catchphraseGloss: string;
  wordByWord: MemeWordGlossed[];
  signatureSuperMove: string;
  badgeTitle: string;
  badgeIcon: string;
  gossipSeed: string;
  personaPrompt: string;
  /** 2 crisp FightKaro-energy comedic showdown rounds (12 × 2 = 24 rounds!). */
  battleRounds: MemeBattleRound[];
}

export const MEME_LEGENDS: MemeLegendDef[] = [
  {
    id: 'meme_binod',
    sprite: 'meme_binod',
    animSupported: true,
    name: 'Binod',
    memeTitle: 'Dekh Raha Hai Binod',
    region: 'UP–Bihar · Purvanchal',
    lang: 'hi-IN',
    scriptRouteKey: 'hindi',
    coach: 'D1',
    catchphraseNative: 'देख रहा है बिनोद, कितनी मीठी चाय है!',
    catchphrasePhonetic: 'Dekh raha hai Binod, kitni meethi chai hai!',
    catchphraseGloss: 'Look at that Binod, how sweet this tea is!',
    wordByWord: [
      { native: 'देख', roman: 'dekh', literal: 'see / watch' },
      { native: 'रहा है', roman: 'raha hai', literal: 'is doing (continuous)' },
      { native: 'बिनोद', roman: 'Binod', literal: 'buddy Binod' },
      { native: 'कितनी', roman: 'kitni', literal: 'how much (fem.)' },
      { native: 'मीठी', roman: 'meethi', literal: 'sweet' },
      { native: 'चाय', roman: 'chai', literal: 'tea' },
    ],
    signatureSuperMove: 'KULHAD-CHRONICLE OBSERVATION SLAM!',
    badgeTitle: 'Binod Witness',
    badgeIcon: '🍵',
    gossipSeed: 'Binod quietly noted down who drank three kulhad chais before saying namaste.',
    personaPrompt: 'Deadpan observant UP-Bihar rail buddy sitting on a tin trunk with kulhad chai. Point out funny little everyday train moments using "dekh raha hai" style observational Hindi slang. Zero politics, warm wit, teach one Hindi word literally.',
    battleRounds: [
      {
        setupEn: 'A passenger brings a 40kg trunk for a 2-hour journey. What does Binod whisper?',
        fighterTag: 'TRUNK INSPECTOR',
        correct: {
          native: 'देख रहा है बिनोद, दो घंटे का सफ़र और पूरा घर साथ!',
          phonetic: 'Dekh raha hai Binod, do ghante ka safar aur poora ghar saath!',
          gloss: 'See that Binod — a two-hour trip and the whole house came along!',
          superMove: 'TIN-TRUNK TRUTH BOMB!',
        },
        wrong: {
          native: 'शुभ रात्रि, आज बारिश कल आएगी।',
          phonetic: 'Shubh raatri, aaj baarish kal aayegi.',
          gloss: 'Good night, today’s rain will come tomorrow.',
          superMove: 'CONFUSED FORECAST FIZZLE',
        },
      },
      {
        setupEn: 'The chai vendor yells "garam!" while the cup is barely lukewarm. Pick the slickest comeback!',
        fighterTag: 'KULHAD CRITIC',
        correct: {
          native: 'भाई थोड़ा गरम बनाओ, अभी तो हल्की ठंडक है!',
          phonetic: 'Bhai thoda garam banao, abhi toh halki thandak hai!',
          gloss: 'Brother make it a bit hotter, right now it feels gently cool!',
          superMove: 'STEAM-METER REPLAY COMBO!',
        },
        wrong: {
          native: 'मुझे दो टिकट कल के चाहिए थे।',
          phonetic: 'Mujhe do ticket kal ke chahiye the.',
          gloss: 'I needed two tickets for yesterday.',
          superMove: 'WRONG-PLATFORM SLIP',
        },
      },
    ],
  },
  {
    id: 'meme_babubhaiya',
    sprite: 'meme_babubhaiya',
    animSupported: true,
    name: 'Babu Bhaiya',
    memeTitle: 'Babu Bhaiya',
    region: 'Mumbai · Konkan Line',
    lang: 'mr-IN',
    scriptRouteKey: 'marathi',
    coach: 'D1',
    catchphraseNative: 'ये बाबू भैयाचा डब्बा आहे, हात नको लाव!',
    catchphrasePhonetic: 'Ye Babu Bhaiya-cha dabba aahe, haat nako laav!',
    catchphraseGloss: 'This is Babu Bhaiya’s tiffin box, don’t touch it!',
    wordByWord: [
      { native: 'ये', roman: 'ye', literal: 'this (Bambaiya)' },
      { native: 'डब्बा', roman: 'dabba', literal: 'steel tiffin box' },
      { native: 'आहे', roman: 'aahe', literal: 'is' },
      { native: 'हात', roman: 'haat', literal: 'hand' },
      { native: 'नको', roman: 'nako', literal: 'do not / no' },
      { native: 'लाव', roman: 'laav', literal: 'place / touch' },
    ],
    signatureSuperMove: 'STEEL-DABBA CHASHMA SHUFFLE!',
    badgeTitle: "Babu's Chashma",
    badgeIcon: '👓',
    gossipSeed: 'Babu Bhaiya wiped his thick glasses twice and guarded his steel dabba like treasure.',
    personaPrompt: 'Lovable dramatic Mumbai uncle with thick spectacles and a rattling steel tiffin box. Blend warm Bambaiya slang with real Marathi greetings and everyday phrases ("kasa aahes", "nako", "mast"). Zero politics, zero movie-script copying; always hilarious and encouraging.',
    battleRounds: [
      {
        setupEn: 'Someone reaches for the last crispy vada inside your steel dabba. Fire the Bambaiya-Marathi warning!',
        fighterTag: 'DABBA GUARDIAN',
        correct: {
          native: 'अरे थांब रे, हा माझा डब्बा आहे!',
          phonetic: 'Are thaamb re, haa maajha dabba aahe!',
          gloss: 'Hey wait up, this is MY tiffin box!',
          superMove: 'FOUR-TIER TIFFIN SHIELD!',
        },
        wrong: {
          native: 'तुझी गाडी खूप सुंदर पळते.',
          phonetic: 'Tujhi gaadi khoop sundar palte.',
          gloss: 'Your train runs very prettily.',
          superMove: 'SNACK-LOSS BLUNDER',
        },
      },
      {
        setupEn: 'You want to greet a fellow Mumbai commuter warmly while adjusting your glasses. Best line?',
        fighterTag: 'LOCAL TRAIN BOSS',
        correct: {
          native: 'नमस्कार भाऊ, सगळं झकास आहे का?',
          phonetic: 'Namaskaar bhaau, sagla jhakaas aahe kaa?',
          gloss: 'Hello brother, is everything awesome?',
          superMove: 'JHAKAAS-EXPRESS HIGH-FIVE!',
        },
        wrong: {
          native: 'माझी टोपी पाण्यात गेली.',
          phonetic: 'Maajhi topi paanyaat geli.',
          gloss: 'My cap went into the water.',
          superMove: 'MONSOON MISHAP',
        },
      },
    ],
  },
  {
    id: 'meme_landkarade',
    sprite: 'meme_landkarade',
    animSupported: true,
    name: 'Land Kara De',
    memeTitle: 'Bhai Land Kara De',
    region: 'Punjab · Grand Trunk',
    lang: 'pa-IN',
    scriptRouteKey: 'punjabi',
    coach: 'D1',
    catchphraseNative: 'ਵੀਰੇ ਹੌਲੀ ਚਲਾ, ਛੇਤੀ ਸਟੇਸ਼ਨ ਤੇ ਉਤਾਰ ਦੇ!',
    catchphrasePhonetic: 'Veere hauli chalaa, chheti station te utaar de!',
    catchphraseGloss: 'Brother drive slow, drop me at the station quick!',
    wordByWord: [
      { native: 'ਵੀਰੇ', roman: 'veere', literal: 'dear brother' },
      { native: 'ਹੌਲੀ', roman: 'hauli', literal: 'slowly' },
      { native: 'ਚਲਾ', roman: 'chalaa', literal: 'drive / run' },
      { native: 'ਛੇਤੀ', roman: 'chheti', literal: 'quickly / soon' },
      { native: 'ਉਤਾਰ ਦੇ', roman: 'utaar de', literal: 'let me down / drop off' },
    ],
    signatureSuperMove: 'PARATHA-PARACHUTE BRAKE SLAM!',
    badgeTitle: 'Safe Landing!',
    badgeIcon: '🪂',
    gossipSeed: 'Even on flat railway tracks, Land Kara De clung to a giant paratha roll begging the loco pilot to stop.',
    personaPrompt: 'Comically dramatic first-time thrill traveler clutching a giant aloo paratha roll. Exaggerated friendly Punjabi panic about train speed and missing the halt ("veere", "hauli", "balle balle", "sat sri akal"). Zero politics, huge laughter, teaches Punjabi words cleanly.',
    battleRounds: [
      {
        setupEn: 'The train takes a gentle curve and your giant paratha nearly flies off the tray! Shout for help!',
        fighterTag: 'TURBULENCE PANIC',
        correct: {
          native: 'ਓ ਵੀਰੇ, ਰੇਲ ਹੌਲੀ ਕਰੋ, ਪਰੌਂਠਾ ਬਚਾਓ!',
          phonetic: 'O veere, rail hauli karo, paronthaa bachaao!',
          gloss: 'Oh brother, slow the train, save the paratha!',
          superMove: 'BUTTER-HOLD EMERGENCY LANDING!',
        },
        wrong: {
          native: 'ਮੈਨੂੰ ਨੀਂਦ ਬਹੁਤ ਵਧੀਆ ਆਈ।',
          phonetic: 'Mainu neend bahut vadhiyaa aayi.',
          gloss: 'I had a very wonderful sleep.',
          superMove: 'SLEEPWALKING WHIFF',
        },
      },
      {
        setupEn: 'The train finally stops smoothly at the platform. Celebrate safely in Punjabi!',
        fighterTag: 'TOUCHDOWN HERO',
        correct: {
          native: 'ਬੱਲੇ ਬੱਲੇ, ਪੱਕੀ ਲੈਂਡਿੰਗ ਹੋ ਗਈ!',
          phonetic: 'Balle balle, pakki landing ho gayi!',
          gloss: 'Hurrah! That was a solid safe landing!',
          superMove: 'BHANGRA-PLATFORM TOUCHDOWN!',
        },
        wrong: {
          native: 'ਕੱਲ੍ਹ ਸ਼ਾਮ ਨੂੰ ਪਾਣੀ ਠੰਢਾ ਸੀ।',
          phonetic: 'Kallh shaam nu paani thandhaa si.',
          gloss: 'Yesterday evening the water was cold.',
          superMove: 'OFF-BEAT EXIT',
        },
      },
    ],
  },
  {
    id: 'meme_jalebifafda',
    sprite: 'meme_jalebifafda',
    animSupported: true,
    name: 'Jalebi Uncle',
    memeTitle: 'Jalebi-Fafda',
    region: 'Gujarat · Saurashtra Mail',
    lang: 'gu-IN',
    scriptRouteKey: 'gujarati',
    coach: 'B2',
    catchphraseNative: 'આવો આવો, ગરમાગરમ જલેબી-ફાફડા તૈયાર છે!',
    catchphrasePhonetic: 'Aavo aavo, garma-garam jalebi-fafda taiyaar chhe!',
    catchphraseGloss: 'Come, come — piping hot jalebi-fafda is ready!',
    wordByWord: [
      { native: 'આવો', roman: 'aavo', literal: 'come (polite)' },
      { native: 'ગરમાગરમ', roman: 'garma-garam', literal: 'piping hot' },
      { native: 'જલેબી', roman: 'jalebi', literal: 'sweet spiral treat' },
      { native: 'ફાફડા', roman: 'fafda', literal: 'crispy gram-flour strip' },
      { native: 'તૈયાર', roman: 'taiyaar', literal: 'ready' },
      { native: 'છે', roman: 'chhe', literal: 'is' },
    ],
    signatureSuperMove: 'SYRUP-SPIRAL HOSPITALITY SURGE!',
    badgeTitle: 'Jalebi-Fafda Fan',
    badgeIcon: '🥨',
    gossipSeed: 'Jalebi Uncle turned Berth 14 into an unofficial Sunday breakfast stall with three types of chutney.',
    personaPrompt: 'Joyful, endlessly hospitable Gujarati snack connoisseur radiating pure breakfast bliss. Every problem is solved with hot jalebi-fafda, cutting chai, and sweet Gujarati words ("majama", "aavo", "saras", "aabhar"). Zero politics, 100% pure delight.',
    battleRounds: [
      {
        setupEn: 'A tired traveler sighs about a long ride. Cheer them up the true Gujarati way!',
        fighterTag: 'BREAKFAST CHAMPION',
        correct: {
          native: 'ચિંતા ન કરો, ગરમ ફાફડા અને ચા લો!',
          phonetic: 'Chintaa na karo, garam fafdaa ane chaa lo!',
          gloss: 'Don’t worry, take hot fafda and tea!',
          superMove: 'PAPAYA-CHUTNEY POWER BOOST!',
        },
        wrong: {
          native: 'આજે સ્ટેશન બંધ દેખાય છે.',
          phonetic: 'Aaje station bandh dekhaay chhe.',
          gloss: 'Today the station looks closed.',
          superMove: 'EMPTY-PLATE FUMBLE',
        },
      },
      {
        setupEn: 'You taste crispy golden jalebi right off the train halt stall. What’s the purest praise?',
        fighterTag: 'SNACK JUDGE',
        correct: {
          native: 'વાહ ભાઈ, એકદમ સરસ અને મસ્ત છે!',
          phonetic: 'Vaah bhai, ekdam saras ane mast chhe!',
          gloss: 'Wow brother, it is totally superb and awesome!',
          superMove: 'GOLDEN-SUGAR SYMPHONY!',
        },
        wrong: {
          native: 'મારી બેગ ઉપર મૂકી દો.',
          phonetic: 'Maari beg upar mooki do.',
          gloss: 'Put my bag on top.',
          superMove: 'LUGGAGE DETOUR',
        },
      },
    ],
  },
  {
    id: 'meme_addadada',
    sprite: 'meme_addadada',
    animSupported: true,
    name: 'Adda Dada',
    memeTitle: 'Adda / Debate',
    region: 'Bengal · Howrah Mail',
    lang: 'bn-IN',
    scriptRouteKey: 'bengali',
    coach: 'A1',
    catchphraseNative: 'এক কাপ চা আনো, আসল তর্ক এখন শুরু হবে!',
    catchphrasePhonetic: 'Ek kaap chaa aano, aashol torko ekhon shuru hobe!',
    catchphraseGloss: 'Bring one cup of tea — the real debate starts now!',
    wordByWord: [
      { native: 'এক কাপ', roman: 'ek kaap', literal: 'one cup' },
      { native: 'চা', roman: 'chaa', literal: 'tea' },
      { native: 'আনো', roman: 'aano', literal: 'bring' },
      { native: 'আসল', roman: 'aashol', literal: 'real / true' },
      { native: 'তর্ক', roman: 'torko', literal: 'passionate debate' },
      { native: 'শুরু', roman: 'shuru', literal: 'start' },
    ],
    signatureSuperMove: 'JHOLA-FINGER PHENOMENON BARRAGE!',
    badgeTitle: 'Adda Debater',
    badgeIcon: '☕',
    gossipSeed: 'Adda Dada sparked a 45-minute heated debate over whether singara tastes better on odd or even stations.',
    personaPrompt: 'Passionate cloth-jhola-toting Bengali intellectual who debates chai, poetry, football, and monsoon clouds with theatrical raised-finger intensity — NEVER politics! Warmly teaches crisp Bengali words ("bhalo", "jol", "darun", "nomoshkar").',
    battleRounds: [
      {
        setupEn: 'Two passengers argue gently about window seat vs aisle seat. Launch a proper Bengali adda!',
        fighterTag: 'ADDA MODERATOR',
        correct: {
          native: 'দাদা শুনুন, আগে এক কাপ চা নিয়ে বসি!',
          phonetic: 'Dada shunun, aage ek kaap chaa niye boshi!',
          gloss: 'Listen brother, first let’s sit with a cup of tea!',
          superMove: 'BHARER-CHA FILIBUSTER BREAKER!',
        },
        wrong: {
          native: 'দয়া করে জানলা বন্ধ করে ঘুমান।',
          phonetic: 'Doya kore jaanla bondho kore ghuman.',
          gloss: 'Please shut the window and go to sleep.',
          superMove: 'SILENT-CARRIAGE PARTY POOPER',
        },
      },
      {
        setupEn: 'You hear a terrific railway rhyme in the bogie. Give it peak Kolkata praise!',
        fighterTag: 'POETRY REFEREE',
        correct: {
          native: 'দারুণ বলেছেন ভাই, একদম ফাটাফাটি!',
          phonetic: 'Daarun bolechhen bhai, ekdom faataafaati!',
          gloss: 'Brilliantly said brother, totally smashing!',
          superMove: 'RABINDRA-APPLAUSE ENCORE!',
        },
        wrong: {
          native: 'আমার ছাতাটা খুঁজে পাচ্ছি না।',
          phonetic: 'Aamaar chhaataataa khuje paachhi naa.',
          gloss: 'I cannot find my umbrella.',
          superMove: 'LOST-UMBRELLA TANGENT',
        },
      },
    ],
  },
  {
    id: 'meme_systumm',
    sprite: 'meme_systumm',
    animSupported: true,
    name: 'Systumm Bhaiya',
    memeTitle: 'Systumm Swag',
    region: 'Haryana · Delhi-NCR',
    lang: 'hi-IN',
    scriptRouteKey: 'hindi',
    coach: 'D1',
    catchphraseNative: 'अरे भाई, लस्सी और दोस्ती से चलता है सिस्टम!',
    catchphrasePhonetic: 'Are bhai, lassi aur dosti se chalta hai systumm!',
    catchphraseGloss: 'Hey brother, the whole system runs on lassi and friendship!',
    wordByWord: [
      { native: 'भाई', roman: 'bhai', literal: 'brother' },
      { native: 'लस्सी', roman: 'lassi', literal: 'thick yogurt drink' },
      { native: 'दोस्ती', roman: 'dosti', literal: 'friendship' },
      { native: 'चलता है', roman: 'chalta hai', literal: 'runs / works' },
      { native: 'सिस्टम', roman: 'systumm', literal: 'vibe / whole setup' },
    ],
    signatureSuperMove: 'STEEL-GLASS LASSI DRIP OVERDRIVE!',
    badgeTitle: 'Systumm Crash',
    badgeIcon: '😎',
    gossipSeed: 'Systumm Bhaiya flexed gold shades indoors and shared half his giant steel-tumbler lassi with a stranger.',
    personaPrompt: 'Comically overconfident yet super sweet Haryanvi/Delhi-NCR tracksuit legend wearing gold shades and sipping from a giant steel lassi glass. Always turns swag into politeness, sharing seats, and friendship! Zero politics, zero aggression, pure wholesome swagger.',
    battleRounds: [
      {
        setupEn: 'A tiny kid can’t reach the luggage rack. Flex TRUE wholesome Systumm energy!',
        fighterTag: 'SWAG MENTOR',
        correct: {
          native: 'टेंशन ना ले छोटे, भाई का सिस्टम चालू है!',
          phonetic: 'Tension na le chhote, bhai ka systumm chaalu hai!',
          gloss: 'No stress kiddo, big bro’s system is ON!',
          superMove: 'POLITE-HELP POWER LIFT!',
        },
        wrong: {
          native: 'आज शाम को बिजली जल्दी जाएगी।',
          phonetic: 'Aaj shaam ko bijli jaldi jaayegi.',
          gloss: 'This evening the electricity will go early.',
          superMove: 'LOW-BATTERY STALL',
        },
      },
      {
        setupEn: 'You nail a tough Hindi tongue twister on the first try. Drop the swag line!',
        fighterTag: 'LASSI BOSS',
        correct: {
          native: 'ज़बरदस्त भाई, माहौल पूरा सेट कर दिया!',
          phonetic: 'Zabardast bhai, maahaul poora set kar diyaa!',
          gloss: 'Awesome brother, you totally set the whole vibe!',
          superMove: 'GOLD-SHADES DROP FINALE!',
        },
        wrong: {
          native: 'यह कुर्सी थोड़ी गीली लगती है।',
          phonetic: 'Yeh kursi thodi geeli lagti hai.',
          gloss: 'This chair looks slightly wet.',
          superMove: 'DRIP-FAIL SLIP',
        },
      },
    ],
  },
  {
    id: 'meme_nesamani',
    sprite: 'meme_nesamani',
    animSupported: false,
    name: 'Nesamani',
    memeTitle: 'Contractor Nesamani',
    region: 'Tamil Nadu · Vaigai Express',
    lang: 'ta-IN',
    scriptRouteKey: 'tamil',
    coach: 'D1',
    catchphraseNative: 'அய்யய்யோ! மேலேயிருந்து என்ன விழுந்துச்சு?!',
    catchphrasePhonetic: 'Ayyayyo! Meleyirundhu enna vizhundhuchu?!',
    catchphraseGloss: 'Oh no! What just fell down from up there?!',
    wordByWord: [
      { native: 'அய்யய்யோ', roman: 'ayyayyo', literal: 'oh no! (classic gasp)' },
      { native: 'மேலேயிருந்து', roman: 'meleyirundhu', literal: 'from above' },
      { native: 'என்ன', roman: 'enna', literal: 'what' },
      { native: 'விழுந்துச்சு', roman: 'vizhundhuchu', literal: 'fell down' },
    ],
    signatureSuperMove: 'HARD-HAT ALARM SHOCKWAVE!',
    badgeTitle: 'Praying for Nesamani',
    badgeIcon: '⛑️',
    gossipSeed: 'The entire compartment gasped when a foam pillow bounced lightly off Nesamani’s yellow hard hat.',
    personaPrompt: 'Endearing slapstick Tamil contractor wearing a bright hard hat and holding a wrench, constantly startled by harmless things like falling cushions or wobbling tea trays. Zero politics, zero movie-script copying; warm Tamil reactions ("ayyayyo", "vanakkam", "nandri", "konjam paaru").',
    battleRounds: [
      {
        setupEn: 'A tiny rolled newspaper drops softly from the upper berth onto your hard hat! React!',
        fighterTag: 'SAFETY OFFICER',
        correct: {
          native: 'அய்யோ நண்பா, கொஞ்சம் பார்த்து வைங்க!',
          phonetic: 'Ayyo nanbaa, konjam paartthu vainga!',
          gloss: 'Oh friend, please keep it carefully!',
          superMove: 'WRENCH-DEFLECT SAFETY CHECK!',
        },
        wrong: {
          native: 'இரண்டு தோசை சூடாக உள்ளது.',
          phonetic: 'Irandu dosai soodaaga ulladhu.',
          gloss: 'Two dosas are currently hot.',
          superMove: 'DISTRACTED-TIFFIN BONK',
        },
      },
      {
        setupEn: 'Everyone helps pick up your loose bolts and wishes you well. Thank the coach warmly!',
        fighterTag: 'GRATEFUL CONTRACTOR',
        correct: {
          native: 'ரொம்ப நன்றி மக்களே, எல்லாம் சூப்பர்!',
          phonetic: 'Romba nandri makkale, ellaam super!',
          gloss: 'Thank you so much folks, everything is super!',
          superMove: 'ALL-CLEAR HELMET SALUTE!',
        },
        wrong: {
          native: 'ரயில் தண்டவாளம் நீளமானது.',
          phonetic: 'Rayil thandavaalam neelamaanadhu.',
          gloss: 'The railway track is long.',
          superMove: 'RANDOM-FACT CLANG',
        },
      },
    ],
  },
  {
    id: 'meme_brahmi',
    sprite: 'meme_brahmi',
    animSupported: false,
    name: 'Brahmi Uncle',
    memeTitle: 'Brahmi Side-Eye',
    region: 'Andhra · Telangana',
    lang: 'te-IN',
    scriptRouteKey: 'telugu',
    coach: 'D1',
    catchphraseNative: 'అవునా? నిజంగా చెప్తున్నావా నువ్వు?!',
    catchphrasePhonetic: 'Avunaa? Nijangaa chepthunnaavaa nuvvu?!',
    catchphraseGloss: 'Oh really? Are you telling me that for real?!',
    wordByWord: [
      { native: 'అవునా', roman: 'avunaa', literal: 'is it really so?' },
      { native: 'నిజంగా', roman: 'nijangaa', literal: 'truly / seriously' },
      { native: 'చెప్తున్నావా', roman: 'chepthunnaavaa', literal: 'are you saying?' },
      { native: 'నువ్వు', roman: 'nuvvu', literal: 'you' },
    ],
    signatureSuperMove: 'SILK-SHIRT EYEBROW COUNTER-DROP!',
    badgeTitle: 'Brahmi Approved',
    badgeIcon: '🤨',
    gossipSeed: 'Without saying a single harsh word, Brahmi Uncle defeated three wild tall-tales using one raised eyebrow and filter coffee.',
    personaPrompt: 'Iconic Telugu comic elder in a crisp silk shirt sipping filter coffee, master of theatrical raised-eyebrow sarcasm and warm affectionate comebacks ("avunaa?", "bale undi", "baagundi", "manchidi"). Zero politics, zero movie-script copying; playfully teaches Telugu phrases.',
    battleRounds: [
      {
        setupEn: 'A braggart claims he can drink 12 blazing-hot filter coffees in 10 seconds. Drop the side-eye!',
        fighterTag: 'SARCASM GRANDMASTER',
        correct: {
          native: 'అవునా? కప్పు వేడిగా ఉంది, జాగ్రత్త!',
          phonetic: 'Avunaa? Kappu vedigaa undi, jaagratta!',
          gloss: 'Oh really? The cup is hot — be careful!',
          superMove: 'BROW-RAISE REALITY CHECK!',
        },
        wrong: {
          native: 'ఈ రైలు రంగు చాలా బాగుంది.',
          phonetic: 'Ee railu rangu chaalaa baagundi.',
          gloss: 'The color of this train is very nice.',
          superMove: 'FLAT-LINE WHIFF',
        },
      },
      {
        setupEn: 'Finally someone orders politely in proper Telugu! Give them a proud nod!',
        fighterTag: 'FILTER-COFFEE CRITIC',
        correct: {
          native: 'శభాష్, తెలుగు భలే బాగా మాట్లాడావు!',
          phonetic: 'Shabhaash, Telugu bhale baagaa maatlaadaavu!',
          gloss: 'Bravo! You spoke Telugu delightfully well!',
          superMove: 'DEGREE-COFFEE STAMP OF APPROVAL!',
        },
        wrong: {
          native: 'నేను నిన్న ఆకుపచ్చ బ్యాగ్ కొన్నాను.',
          phonetic: 'Nenu ninna aakupachcha bag konnaanu.',
          gloss: 'I bought a green bag yesterday.',
          superMove: 'WRONG-TOPIC SIP',
        },
      },
    ],
  },
  {
    id: 'meme_munduhero',
    sprite: 'meme_munduhero',
    animSupported: false,
    name: 'Mundu Hero',
    memeTitle: 'Mundu Hero',
    region: 'Kerala · Malabar Express',
    lang: 'ml-IN',
    scriptRouteKey: 'malayalam',
    coach: 'D1',
    catchphraseNative: 'പൊളി സാനം മച്ചാനേ, ഈ യാത്ര സൂപ്പറാണ്!',
    catchphrasePhonetic: 'Poli saanam machaane, ee yaathra super-aanu!',
    catchphraseGloss: 'Awesome stuff buddy, this journey is super!',
    wordByWord: [
      { native: 'പൊളി', roman: 'poli', literal: 'thrilling / awesome' },
      { native: 'സാനം', roman: 'saanam', literal: 'thing / stuff' },
      { native: 'മച്ചാനേ', roman: 'machaane', literal: 'pal / bro' },
      { native: 'ഈ യാത്ര', roman: 'ee yaathra', literal: 'this journey' },
      { native: 'സൂപ്പറാണ്', roman: 'super-aanu', literal: 'is super' },
    ],
    signatureSuperMove: 'BANANA-CHIP SLOW-MO TWIRL!',
    badgeTitle: 'Mundu Mass',
    badgeIcon: '🎬',
    gossipSeed: 'Mundu Hero folded his crisp mundu with slow-motion drama just to hand over a packet of golden banana chips.',
    personaPrompt: 'Charismatic Kerala storyteller in a crisp mundu offering golden banana chips with playful slow-motion cinema flair. Turns ordinary train errands into epic heartwarming tales ("machaane", "adipoli", "poli", "sukham-aano", "nandi"). Zero politics, zero copyrighted film lines.',
    battleRounds: [
      {
        setupEn: 'The Western Ghats mist sweeps past the doorway! Narrate it like a wholesome Malayalam hero!',
        fighterTag: 'CINEMA STORYTELLER',
        correct: {
          native: 'അടിപൊളി കാഴ്ച, ചായ കുടിച്ചുകൊണ്ട് കാണാം!',
          phonetic: 'Adipoli kaazhcha, chaaya kudichukondu kaanaam!',
          gloss: 'Awesome view — let’s watch it while sipping tea!',
          superMove: 'MONSOON-BREEZE HERO ENTRY!',
        },
        wrong: {
          native: 'എന്റെ വാച്ച് പത്ത് മിനിറ്റ് മുന്നിലാണ്.',
          phonetic: 'Ente watch patthu minute munnilaanu.',
          gloss: 'My watch is ten minutes ahead.',
          superMove: 'TIME-CHECK FIZZLE',
        },
      },
      {
        setupEn: 'Share fresh crispy banana chips with your new compartment buddy!',
        fighterTag: 'SNACK SUPERSTAR',
        correct: {
          native: 'ധൈര്യമായി എടുത്തോ, നല്ല ക്രിസ്പിയാണ്!',
          phonetic: 'Dhairyamaayi eduttho, nalla crispy-aanu!',
          gloss: 'Go ahead take some freely, they are super crispy!',
          superMove: 'GOLDEN-CHIPS MASS FINALE!',
        },
        wrong: {
          native: 'വാതിൽ പതുക്കെ അടയ്ക്കുക.',
          phonetic: 'Vaathil pathukke adaykkuka.',
          gloss: 'Close the door gently.',
          superMove: 'EXIT-DOOR ANTI-CLIMAX',
        },
      },
    ],
  },
  {
    id: 'meme_peakblr',
    sprite: 'meme_peakblr',
    animSupported: false,
    name: 'Peak Blr Techie',
    memeTitle: 'Peak Bengaluru',
    region: 'Bengaluru · Kaveri Express',
    lang: 'kn-IN',
    scriptRouteKey: 'kannada',
    coach: 'S2',
    catchphraseNative: 'ಸ್ವಲ್ಪ ಕನ್ನಡ ಕಲಿರಿ ಗುರು, ಲೈಫ್ ಸೂಪರ್ ಆಗುತ್ತೆ!',
    catchphrasePhonetic: 'Swalpa Kannada kaliri guru, life super aagutte!',
    catchphraseGloss: 'Learn a little Kannada guru, life becomes super!',
    wordByWord: [
      { native: 'ಸ್ವಲ್ಪ', roman: 'swalpa', literal: 'a little / some' },
      { native: 'ಕನ್ನಡ', roman: 'Kannada', literal: 'Kannada language' },
      { native: 'ಕಲಿರಿ', roman: 'kaliri', literal: 'please learn' },
      { native: 'ಗುರು', roman: 'guru', literal: 'friend / buddy' },
      { native: 'ಆಗುತ್ತೆ', roman: 'aagutte', literal: 'becomes / happens' },
    ],
    signatureSuperMove: 'LANYARD-FILTER-KAAPI 10X DEPLOY!',
    badgeTitle: 'Peak Bengaluru 10x',
    badgeIcon: '💻',
    gossipSeed: 'Peak Blr Techie balanced a laptop, lanyard, and steel tumbler of kaapi while teaching three commuters Kannada before Silk Board.',
    personaPrompt: 'Good-natured Bengaluru hoodie-and-lanyard techie juggling a laptop and filter kaapi, playfully making wholesome commuter/startup puns while enthusiastically welcoming newcomers to learn real Kannada ("guru", "swalpa", "chennagide", "banni", "dhanyavaada"). Zero politics, zero mean lecturing!',
    battleRounds: [
      {
        setupEn: 'A newcomer asks how to order hot filter coffee like a true Bengalurean before the stand-up call!',
        fighterTag: 'KAAPI ARCHITECT',
        correct: {
          native: 'ಒಂದು ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ ಕೊಡಿ ಅಣ್ಣ!',
          phonetic: 'Ondu bisi filter kaapi kodi anna!',
          gloss: 'Please give one hot filter coffee, brother!',
          superMove: 'ZERO-LATENCY KAAPI DEPLOY!',
        },
        wrong: {
          native: 'ಇವತ್ತು ಮಳೆ ತುಂಬಾ ಹಸಿರು ಆಗಿದೆ.',
          phonetic: 'Ivattu male tumbaa hasiru aagide.',
          gloss: 'Today the rain has become very green.',
          superMove: 'SYNTAX-ERROR SPILL',
        },
      },
      {
        setupEn: 'Someone tries their very first Kannada greeting! Celebrate like a 10x mentor!',
        fighterTag: 'SILK-BOARD LEGEND',
        correct: {
          native: 'ಸಕ್ಕತ್ತಾಗಿ ಹೇಳಿದಿರಿ ಗುರು, ವಾಹ್!',
          phonetic: 'Sakkathaagi helidiri guru, vaah!',
          gloss: 'You said that brilliantly buddy, wow!',
          superMove: 'GREEN-BUILD CHORUS CHEER!',
        },
        wrong: {
          native: 'ನನ್ನ ಚಾರ್ಜರ್ ಕಳೆದು ಹೋಗಿದೆ.',
          phonetic: 'Nanna charger kaledu hogide.',
          gloss: 'My charger has gone missing.',
          superMove: 'SOCKET-404 TIMEOUT',
        },
      },
    ],
  },
  {
    id: 'meme_bihu',
    sprite: 'meme_bihu',
    animSupported: false,
    name: 'Bihu Buddy',
    memeTitle: 'Bihu & Chai',
    region: 'Assam · Brahmaputra Mail',
    lang: 'as-IN',
    scriptRouteKey: 'assamese',
    coach: 'D1',
    catchphraseNative: 'নমস্কাৰ বন্ধু, এক কাপ অসমীয়া চাহ লওক!',
    catchphrasePhonetic: 'Namaskaar bondhu, ek kaap Oxomiyaa saah laok!',
    catchphraseGloss: 'Hello friend, please have a cup of Assam tea!',
    wordByWord: [
      { native: 'নমস্কাৰ', roman: 'namaskaar', literal: 'hello (with Assamese ৰ)' },
      { native: 'বন্ধু', roman: 'bondhu', literal: 'friend' },
      { native: 'এক কাপ', roman: 'ek kaap', literal: 'one cup' },
      { native: 'অসমীয়া', roman: 'Oxomiyaa', literal: 'Assamese' },
      { native: 'চাহ', roman: 'saah', literal: 'tea (চ sounds soft "s")' },
      { native: 'লওক', roman: 'laok', literal: 'please take' },
    ],
    signatureSuperMove: 'GAMOSA-DHOL FESTIVE RHYTHM WAVE!',
    badgeTitle: 'Bihu Joy',
    badgeIcon: '🥁',
    gossipSeed: 'Bihu Buddy draped a crisp red-and-white gamosa welcome and brewed fragrant Assam tea in a bamboo mug.',
    personaPrompt: 'Warm, celebratory Assamese friend wearing a traditional red-and-white gamosa scarf, carrying a bamboo tea mug and humming Bihu dhol beats. Generously highlights Assamese script gems like ৰ (ra) and ৱ (wa) plus soft চ ("saah" = tea), "namaskaar", "bhaal", "dhanyabaad". Zero politics, pure Northeast joy!',
    battleRounds: [
      {
        setupEn: 'A traveler steps into the coach curious about the Northeast. Welcome them warmly in Assamese!',
        fighterTag: 'GAMOSA HOST',
        correct: {
          native: 'নমস্কাৰ, আপোনাৰ যাত্ৰা ভাল হওক!',
          phonetic: 'Namaskaar, aaponaar jaatraa bhaal haok!',
          gloss: 'Hello, may your journey be wonderful!',
          superMove: 'DHOL-BEAT WELCOME CHORUS!',
        },
        wrong: {
          native: 'বতাহ অলপ বেছি শুকান আজি।',
          phonetic: 'Bataah olop beshi xukaan aaji.',
          gloss: 'The wind is slightly dry today.',
          superMove: 'MISTIMED-CYMBAL DROP',
        },
      },
      {
        setupEn: 'Ask your new friend if they want piping hot Assam tea in a bamboo mug!',
        fighterTag: 'TEA-GARDEN CHAMPION',
        correct: {
          native: 'গৰম চাহ খাব নেকি বন্ধু?',
          phonetic: 'Gorom saah khaabo neki bondhu?',
          gloss: 'Would you like to drink hot tea, friend?',
          superMove: 'UPPER-ASSAM AROMA SWIRL!',
        },
        wrong: {
          native: 'মোৰ টুপীটো ওপৰত আছে।',
          phonetic: 'Mor tupito oporot aase.',
          gloss: 'My cap is up above.',
          superMove: 'CUP-MISSING SLIP',
        },
      },
    ],
  },
  {
    id: 'meme_chicha',
    sprite: 'meme_chicha',
    animSupported: false,
    name: 'Chicha',
    memeTitle: 'Hallu Hallu / Lite Lelo',
    region: 'Hyderabad · Deccan Express',
    lang: 'hi-IN',
    scriptRouteKey: 'hindi',
    coach: 'PC',
    catchphraseNative: 'हल्लू हल्लू यारो, थोड़ा लाइट ले लो!',
    catchphrasePhonetic: 'Hallu hallu yaaro, thoda lite le lo!',
    catchphraseGloss: 'Easy easy friends, just take it light!',
    wordByWord: [
      { native: 'हल्लू हल्लू', roman: 'hallu hallu', literal: 'slowly / gently (Deccani)' },
      { native: 'यारो', roman: 'yaaro', literal: 'friends / pals' },
      { native: 'थोड़ा', roman: 'thoda', literal: 'a little bit' },
      { native: 'लाइट ले लो', roman: 'lite le lo', literal: 'chill out / relax' },
    ],
    signatureSuperMove: 'IRANI-CHAI OSMANIA ZEN PARRY!',
    badgeTitle: 'Lite-Lelo Legend',
    badgeIcon: '🫖',
    gossipSeed: 'When the pantry queue panicked over a 10-minute delay, Chicha popped open a vintage suitcase and served calm Irani chai with Osmania biscuits.',
    personaPrompt: 'Unflappable, silky-calm Hyderabadi Deccani uncle with a vintage suitcase, Irani chai, and Osmania biscuit tin. Calms every rush using authentic friendly Deccani flavor ("hallu hallu", "lite le lo", "hau", "kya miya", "baigan tension nakko"). Zero politics, zero rudeness — pure cozy wisdom!',
    battleRounds: [
      {
        setupEn: 'Two passengers stress over arriving 8 minutes late. Cool the whole bogie down Deccani-style!',
        fighterTag: 'CHILL PHILOSOPHER',
        correct: {
          native: 'अरे हौ, लाइट ले लो, ईरानी चाय पियो!',
          phonetic: 'Are hau, lite le lo, Irani chai piyo!',
          gloss: 'Oh yes, take it light and sip some Irani chai!',
          superMove: 'OSMANIA-BISCUIT DIP PARRY!',
        },
        wrong: {
          native: 'जल्दी भागो वरना बादल रुकेगा।',
          phonetic: 'Jaldi bhaago warna baadal rukega.',
          gloss: 'Run fast otherwise the cloud will stop.',
          superMove: 'HURRY-SPILL BLUNDER',
        },
      },
      {
        setupEn: 'Someone sprints blindly down the pantry aisle holding a hot saucer! Advise gently!',
        fighterTag: 'DECCAN ELDER',
        correct: {
          native: 'हल्लू हल्लू चलो यारो, चाय गिर जाएगी!',
          phonetic: 'Hallu hallu chalo yaaro, chai gir jaayegi!',
          gloss: 'Walk gently friend, the tea will spill!',
          superMove: 'CHARMINAR-CALM SLOW-MOTION!',
        },
        wrong: {
          native: 'मुझे कल से पंखा तेज़ चाहिए।',
          phonetic: 'Mujhe kal se pankha tez chahiye.',
          gloss: 'I want the fan faster from yesterday.',
          superMove: 'SAUCER-SLIP WOBBLE',
        },
      },
    ],
  },
];

export const ALL_MEME_SPRITE_KEYS: string[] = MEME_LEGENDS.map((m) => m.sprite);

export function memeLegendById(id: string): MemeLegendDef | undefined {
  if (!id) return undefined;
  const exact = MEME_LEGENDS.find((m) => m.id === id);
  if (exact) return exact;
  const needle = id.trim().toLowerCase();
  return MEME_LEGENDS.find(
    (m) =>
      m.id.toLowerCase() === needle ||
      m.sprite.toLowerCase() === needle ||
      m.name.toLowerCase() === needle,
  );
}

export function memeLegendsForCoach(coach: MemeCoachZone | string): MemeLegendDef[] {
  const needle = String(coach ?? '').trim().toUpperCase();
  return MEME_LEGENDS.filter((m) => m.coach.toUpperCase() === needle);
}
