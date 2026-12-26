/**
 * Train Adda Games Content Pack — FightKaro-inspired desi humor (ZERO politics!),
 * musical Train Antakshari chains, Everyday Indian Meme & Film Dub rounds,
 * Sanskari Meter (Elder vs Adda), and Tongue-Twister Chai Dares across ALL 10 languages!
 *
 * 100% original parody lines — zero copyrighted lyrics verbatim, zero real-person likenesses.
 */

import type { RoutePack } from '../../shared/contracts';

export interface AntakshariStep {
  round: number;
  npcName: string;
  lineNative: string;
  linePhonetic: string;
  lineGloss: string;
  /** Last syllable / cue sound that starts the next player chain! */
  chainCue: string;
  options: Array<{
    id: string;
    native: string;
    phonetic: string;
    gloss: string;
    superBanner: string;
    isMatch: boolean;
  }>;
}

export interface MemeDubRound {
  id: string;
  /** Punchy FightKaro-style "Aaj ka Mudda" scenario card — ZERO politics! */
  muddaTag: string;
  title: string;
  setupEn: string;
  emoji: string;
  fighterTag: string;
  options: Array<{
    id: string;
    native: string;
    phonetic: string;
    gloss: string;
    superMove: string;
    isWinner: boolean;
  }>;
}

export interface SanskariRound {
  id: string;
  npcName: string;
  npcEmoji: string;
  situationEn: string;
  options: Array<{
    id: string;
    native: string;
    phonetic: string;
    gloss: string;
    isRespectfulFit: boolean;
    verdictEn: string;
  }>;
}

export interface TongueTwisterCard {
  id: string;
  title: string;
  native: string;
  phonetic: string;
  meaning: string;
  slipWarning: string;
  superWin: string;
}

export interface TrainAddaPack {
  routeId: string;
  muddaTitle: string;
  antakshari: AntakshariStep[];
  memeDubs: MemeDubRound[];
  sanskari: SanskariRound[];
  twisters: TongueTwisterCard[];
}

type LangKey =
  | 'kannada' | 'tamil' | 'marathi' | 'bengali' | 'malayalam'
  | 'telugu' | 'gujarati' | 'punjabi' | 'odia' | 'hindi';

function resolveLangKey(route: RoutePack): LangKey {
  const s = `${route.id} ${route.lang} ${route.language}`.toLowerCase();
  if (s.includes('tamil') || s.includes('ta-in')) return 'tamil';
  if (s.includes('marathi') || s.includes('deccan') || s.includes('mr-in')) return 'marathi';
  if (s.includes('bengali') || s.includes('bn-in')) return 'bengali';
  if (s.includes('malayalam') || s.includes('ml-in')) return 'malayalam';
  if (s.includes('telugu') || s.includes('te-in')) return 'telugu';
  if (s.includes('gujarati') || s.includes('gu-in')) return 'gujarati';
  if (s.includes('punjabi') || s.includes('pa-in')) return 'punjabi';
  if (s.includes('odia') || s.includes('od-in') || s.includes('or-in')) return 'odia';
  if (s.includes('hindi') || s.includes('hi-in')) return 'hindi';
  return 'kannada';
}

const ANTAKSHARI_OPENERS: Record<LangKey, {
  line1: [string, string, string, string];
  match1: [string, string, string];
  miss1: [string, string, string];
  line2: [string, string, string, string];
  match2: [string, string, string];
  miss2: [string, string, string];
}> = {
  kannada: {
    line1: ['ಬಿಸಿ ಬಿಸಿ ರೈಲಿನಲ್ಲಿ ಹಾಡೋಣ ಗುರು… ಮಾ-ಮಾ…', 'Bisi bisi railinalli haadona guru… maa!', 'Let’s sing on this speedy train, boss… maa!', 'ಮಾ (ma)'],
    match1: ['ಮಳೆಯಲಿ ನೆಂದಿದೆ ಕಾಫಿ ಕಪ್ಪು!', 'Maleyali nendide kaapi kappu!', 'Coffee cup got soaked in the rain!'],
    miss1: ['ಟಿಕೆಟ್ ಎಲ್ಲಿದೆ? ಚೆಕ್ ಮಾಡಿ!', 'Ticket ellide? Check maadi!', 'Where is the ticket? Check it!'],
    line2: ['ಕಿಟಕಿ ಪಕ್ಕ ಕುಳಿತು ಕನಸು ಕಾಣು… ನಾ-ನಾ…', 'Kitaki pakka kulitu kanasu kaanu… naa!', 'Dreaming right by the window seat… naa!', 'ನಾ (na)'],
    match2: ['ನಮ್ಮೂರಿನ ದಾರಿ ಸಿಕ್ಕಿತು ನೋಡು!', 'Nammoorina daari sikkithu nodu!', 'Look, we found the road back home!'],
    miss2: ['ಚಹಾ ಬೇಕಾ? ಬಿಸಿ ಬಿಸಿ ಚಹಾ!', 'Chaha bekaa? Bisi bisi chaha!', 'Want hot tea?'],
  },
  marathi: {
    line1: ['डब्यामधला गप्पांचा सूर लागला… म-म…', 'Dabyaamadhlaa gappaanchaa soor laaglaa… ma!', 'The bogie gossip tune just kicked off… ma!', 'म (ma)'],
    match1: ['मस्त पावसाची हवा आणि कटिंग चहा!', 'Mast paavsaachi havaa aani cutting chahaa!', 'Awesome monsoon breeze and cutting chai!'],
    miss1: ['तिकीट काढा, पुढचं स्टेशन आलं!', 'Tikeet kaadhaa, pudhcha station aala!', 'Show ticket, next stop here!'],
    line2: ['खिडकीत बसून गाणं गाऊया… ग-ग…', 'Khidkeet basoon gaana gaauyaa… ga!', 'Sit by the window and hum a tune… ga!', 'ग (ga)'],
    match2: ['गरमागरम वडापावचा आला रे सुगंध!', 'Garmaagaram vadaapaavchaa aalaa re sugandh!', 'That piping hot vada pav aroma hit!'],
    miss2: ['पाणी प्या रे, उकाडा भारी!', 'Paani pyaa re, ukaadaa bhaari!', 'Drink water, it is hot!'],
  },
  hindi: {
    line1: ['चलती ट्रेन में महफ़िल जमी है यारों… म-म…', 'Chalti train mein mehfil jami hai yaaron… ma!', 'The moving-train jam session is on… ma!', 'म (ma)'],
    match1: ['मसाला चाय से नींद भाग गई!', 'Masaalaa chaai se neend bhaag gayi!', 'Masala chai chased the sleep away!'],
    miss1: ['टिकट दिखाओ, टीटीई आया!', 'Ticket dikhaao, TTE aayaa!', 'Show ticket, TTE is here!'],
    line2: ['खिड़की वाली सीट पे हवा चली… च-च…', 'Khidki vaali seat pe havaa chali… cha!', 'Cool breeze by the window seat… cha!', 'च (cha)'],
    match2: ['चटपटी भेल पूरी का डिब्बा खुला!', 'Chatpati bhel puri kaa dibbaa khulaa!', 'The spicy bhel puri box popped open!'],
    miss2: ['दोस्त सो रहा है ऊपर वाली बर्थ पे!', 'Dost so rahaa hai upar waali berth pe!', 'Friend is sleeping up top!'],
  },
  tamil: {
    line1: ['ரயிலில் பாட்டு கச்சேரி ஆரம்பம்… ப-ப…', 'Rayilil paattu kacheri aarambam… pa!', 'The train song concert begins… pa!', 'ப (pa)'],
    match1: ['பக்கத்து சீட்டில் பில்டர் காபி வாசம்!', 'Pakkathu seettil filter kaapi vaasam!', 'Filter coffee scent from next seat!'],
    miss1: ['டிக்கெட் எங்கே? காட்டுங்கள்!', 'Ticket enge? Kaattungal!', 'Where is the ticket? Show!'],
    line2: ['ஜன்னல் ஓரம் குளிர் காற்று… க-க…', 'Jannal oram kulir kaatru… ka!', 'Cool breeze beside the window… ka!', 'க (ka)'],
    match2: ['கலக்கலான பாடல் வரி வந்தது பாரு!', 'Kalakkalaana paadal vari vandhadhu paaru!', 'A rocking lyric line just dropped!'],
    miss2: ['தண்ணீர் கொடுங்க அண்ணா!', 'Thanneer kodunga annaa!', 'Give water brother!'],
  },
  telugu: {
    line1: ['రైలు పెట్టెలో సందడి మొదలైంది… స-స…', 'Railu pettelo sandadi modalaindi… sa!', 'The coach party just kicked off… sa!', 'స (sa)'],
    match1: ['సాయంత్రం వేళలో వేడి వేడి చాయ్!', 'Saayantram velalo vedi vedi chaai!', 'Piping hot tea at sunset time!'],
    miss1: ['టికెట్ చూపించండి సార్!', 'Ticket choopinchandi saar!', 'Show your ticket sir!'],
    line2: ['కిటికీ పక్కన పాటల జోరు… జ-జ…', 'Kitikee pakkana paatala joru… ja!', 'Songs blasting beside the window… ja!', 'జ (ja)'],
    match2: ['జబర్దస్త్ పంచ్ లైన్ పడింది బాస్!', 'Jabardasth punch line padindi boss!', 'A killer punchline just landed boss!'],
    miss2: ['మంచినీళ్ళు తీసుకురండి!', 'Manchineellu teesukurandi!', 'Bring drinking water!'],
  },
  malayalam: {
    line1: ['തീവണ്ടിയിൽ പാട്ടിന്റെ താളം… ത-ത…', 'Theevandiyil paattinte thaalam… tha!', 'The rhythm of song on the train… tha!', 'ത (tha)'],
    match1: ['തണുത്ത കാറ്റും ചൂട് ചായയും!', 'Thanutha kaattum choodu chaayayum!', 'Cool breeze and hot tea together!'],
    miss1: ['ടിക്കറ്റ് കാണിക്കൂ ചേട്ടാ!', 'Ticket kaanikkoo chettaa!', 'Show your ticket brother!'],
    line2: ['ജനലരികിൽ മഴയുടെ സംഗീതം… സ-സ…', 'Janalarikil mazhayude sangeetham… sa!', 'Rain music right beside the window… sa!', 'സ (sa)'],
    match2: ['സന്തോഷം നിറയുന്ന യാത്രയാണിത്!', 'Santhosham nirayunna yaathrayaanithu!', 'This journey is overflowing with joy!'],
    miss2: ['പഴം പൊരി എത്ര രൂപ?', 'Pazham pori ethra roopa?', 'How much is pazham pori?'],
  },
  bengali: {
    line1: ['ট্রেনের কামরায় গানের আড্ডা… গ-গ…', 'Trener kaamraay gaaner addaa… ga!', 'Song adda inside the train coach… ga!', 'গ (ga)'],
    match1: ['গরম সিঙাড়া আর ভাঁড়ের চা!', 'Garom singaaraa aar bhaarer chaa!', 'Hot singara and clay-cup tea!'],
    miss1: ['টিকিটটা দেখান দাদা!', 'Tickett-aa dekhaan daadaa!', 'Show the ticket dada!'],
    line2: ['জানলার ধারে বাতাস বয়… ব-ব…', 'Jaanlaar dhaare baataas bay… ba!', 'Breeze blowing beside the window… ba!', 'ব (ba)'],
    match2: ['বৃষ্টি ভেজা শালবনের গান!', 'Brishti bhejaa shaalbaner gaan!', 'Song of the rain-soaked forest!'],
    miss2: ['জল আনো একটু!', 'Jol aano ektu!', 'Bring a little water!'],
  },
  gujarati: {
    line1: ['ટ્રેનના ડબ્બામાં ગીતોની રમઝટ… ર-ર…', 'Trennaa dabbaamaan geetoni ramjhat… ra!', 'Song fiesta inside the coach… ra!', 'ર (ra)'],
    match1: ['રંગીલા ઢોલક અને કટિંગ ચા!', 'Rangeela dholak ane cutting chaa!', 'Colorful dholak and cutting chai!'],
    miss1: ['ટિકિટ બતાવો સાહેબ!', 'Ticket bataavo saaheb!', 'Show ticket sir!'],
    line2: ['બારી પાસેથી પવન આવ્યો… પ-પ…', 'Baari paasethi pavan aavyo… pa!', 'Cool wind blew past the window… pa!', 'પ (pa)'],
    match2: ['પકોડા અને ગરમાગરમ ખમણ!', 'Pakodaa ane garmaagaram khaman!', 'Pakoras and piping hot khaman!'],
    miss2: ['પાણીની બોટલ આપો!', 'Paani-ni bottle aapo!', 'Give the water bottle!'],
  },
  punjabi: {
    line1: ['ਰੇਲ ਦੇ ਡੱਬੇ ਵਿੱਚ ਢੋਲ ਵੱਜੇ… ਢ-ਢ…', 'Rel de dabbe vich dhol vajje… dha!', 'The dhol beats inside the coach… dha!', 'ਢ (dha)'],
    match1: ['ਢਲਦੀ ਸ਼ਾਮ ਤੇ ਗਰਮ ਕੁੱਲੜ ਚਾਹ!', 'Dhaldi shaam te garam kullar chaa!', 'Evening dusk and hot kulhad chai!'],
    miss1: ['ਟਿਕਟ ਦਿਖਾਓ ਜੀ!', 'Ticket dikhaao ji!', 'Please show the ticket!'],
    line2: ['ਖਿੜਕੀ ਕੋਲ ਠੰਢੀ ਹਵਾ… ਹ-ਹ…', 'Khidki kol thandi havaa… ha!', 'Cool breeze by the window… ha!', 'ਹ (ha)'],
    match2: ['ਹੱਸਦੇ ਵੱਸਦੇ ਯਾਰਾਂ ਦਾ ਕਾਫ਼ਲਾ!', 'Hassde vassde yaaraan daa kaaflaa!', 'A caravan of laughing buddies!'],
    miss2: ['ਲੱਸੀ ਕਿੰਨੇ ਦੀ ਏ?', 'Lassi kinne di ae?', 'How much is lassi?'],
  },
  odia: {
    line1: ['ଟ୍ରେନ୍ ଡବାରେ ଗୀତର ଆସର… ଗ-ଗ…', 'Tren dabaare geetara aasara… ga!', 'Musical adda inside the coach… ga!', 'ଗ (ga)'],
    match1: ['ଗରମ ଚା ଆଉ ଦହି ବରା ମଜା!', 'Garama chaa aau dahi baraa majaa!', 'Hot tea and dahi bara vibes!'],
    miss1: ['ଟିକେଟ ଦେଖାନ୍ତୁ ଭାଇ!', 'Ticket dekhaantu bhaai!', 'Show ticket brother!'],
    line2: ['ଝରକା ପାଖେ ଥଣ୍ଡା ପବନ… ପ-ପ…', 'Jharakaa paakhe thandaa pabana… pa!', 'Cool breeze beside the window… pa!', 'ପ (pa)'],
    match2: ['ପ୍ରୀତି ଭରା ଆମ ସଫର ଗୀତ!', 'Preeti bharaa aama saphara geeta!', 'Our joyful journey melody!'],
    miss2: ['ପାଣି ଟିକେ ଦିଅନ୍ତୁ!', 'Paani tike diantu!', 'Give some water!'],
  },
};

const TWISTERS_BY_LANG: Record<LangKey, TongueTwisterCard> = {
  kannada: {
    id: 'tw-kn', title: 'Bēku vs Bekku Danger Zone',
    native: 'ನನಗೆ ಬಿಸಿ ಕಾಫಿ ಬೇಕು, ಬೆಕ್ಕು ಬೇಡ!',
    phonetic: 'Nanage bisi kaapi bēku, bekku bēda!',
    meaning: 'I want hot coffee, NOT a cat!',
    slipWarning: 'Slip "beku" → "bekku" and Pantry Car hunts for a stowaway kitten!',
    superWin: 'PURE KANNADA FLEX! +40',
  },
  marathi: {
    id: 'tw-mr', title: 'Kacha-Paka Vada-Pav Blitz',
    native: 'खूप गरम काकडी, कडक चहा, खमंग वडा!',
    phonetic: 'Khoop garam kaakdi, kadak chahaa, khamang vadaa!',
    meaning: 'Super hot cucumber, strong tea, crispy vada!',
    slipWarning: 'Mix "paani" & "paan" and Snack Aunty calls a wedding band!',
    superWin: 'JHAKAAS COMBO! +40',
  },
  hindi: {
    id: 'tw-hi', title: 'Chai vs Chabi Speed-Breaker',
    native: 'कड़क चाय चाहिए, चाबी नहीं चाचा!',
    phonetic: 'Kadak chai chahiye, chaabi nahin chachaa!',
    meaning: 'I need strong tea, not a key, Uncle!',
    slipWarning: 'Accidentally ask for "chabi" and TTE locks the pantry!',
    superWin: 'SHAANDAR PUNCH! +40',
  },
  tamil: {
    id: 'tw-ta', title: 'Paal vs Paapam Tongue Flip',
    native: 'பழம் பழுக்க பால் காபி போதும்!',
    phonetic: 'Pazham pazhukka paal kaapi podhum!',
    meaning: 'While fruit ripens, milk coffee is enough!',
    slipWarning: 'Slip "naan" (I) → "naai" (dog) for instant coach laughter!',
    superWin: 'MASS TAMIL COMBO! +40',
  },
  telugu: {
    id: 'tw-te', title: 'Paalu vs Paamu Panic Test',
    native: 'వేడి పాలు కావాలి, పాము కాదు బాస్!',
    phonetic: 'Vedi paalu kaavaali, paamu kaadu boss!',
    meaning: 'I want hot milk, NOT a snake, boss!',
    slipWarning: 'Ask for "paamu" and berth 14 jumps to the luggage rack!',
    superWin: 'THAGGEDE LE! +40',
  },
  malayalam: {
    id: 'tw-ml', title: 'Puli-Pazham Malabar Turbo',
    native: 'ചൂടു പഴംപൊരിയും ചായയും, പുലി വേണ്ട!',
    phonetic: 'Choodu pazhamporiyum chaayayum, puli venda!',
    meaning: 'Hot banana fritters and tea, no tiger needed!',
    slipWarning: 'Confuse "puli" & "paal" and the cook locks the milk can!',
    superWin: 'ADIPOLI COMBO! +40',
  },
  bengali: {
    id: 'tw-bn', title: 'Cha vs Chata Monsoon Spin',
    native: 'বৃষ্টিতে ছাতা চাই, আর ট্রেনে গরম চা!',
    phonetic: 'Brishtite chhaataa chaai, aar trene garom chaa!',
    meaning: 'In the rain an umbrella, on the train hot tea!',
    slipWarning: 'Ask for "chhata" inside dry AC coach → instant adda meme!',
    superWin: 'FATAFATI! +40',
  },
  gujarati: {
    id: 'tw-gu', title: 'Khaman-Chai Turbo Spin',
    native: 'ગરમાગરમ ખમણ અને કડક ચા લાવો!',
    phonetic: 'Garmaagaram khaman ane kadak chaa laavo!',
    meaning: 'Bring piping hot khaman and strong tea!',
    slipWarning: 'Say "vaagh" (tiger) by mistake and Snack Aunty laughs nonstop!',
    superWin: 'JORDAR! +40',
  },
  punjabi: {
    id: 'tw-pa', title: 'Lassi vs Rassi Dhaba Dare',
    native: 'ਠੰਢੀ ਲੱਸੀ ਪੀਣੀ ਏ, ਰੱਸੀ ਨਹੀਂ ਵੀਰੇ!',
    phonetic: 'Thandi lassi peeni ae, rassi nahin veere!',
    meaning: 'Want chilled lassi, not a rope, bro!',
    slipWarning: 'Order "rassi" and Sardarji hands you luggage twine!',
    superWin: 'CHAK DE PHATTE! +40',
  },
  odia: {
    id: 'tw-od', title: 'Bhala vs Bilai Coastal Dare',
    native: 'ଭଲ ଚା ଦିଅନ୍ତୁ, ବିଲେଇ ନୁହେଁ ଭାଇ!',
    phonetic: 'Bhala chaa diantu, bilai nuhen bhaai!',
    meaning: 'Please give good tea, not a cat, brother!',
    slipWarning: 'Call out "bilai" and everyone checks under Seat 12!',
    superWin: 'CHAMAATKAAR! +40',
  },
};

export function buildTrainAddaPack(route: RoutePack): TrainAddaPack {
  const key = resolveLangKey(route);
  const ant = ANTAKSHARI_OPENERS[key];
  const pGreet = route.phrases.find((p) => p.act === 'greet') ?? route.phrases[0];
  const pPolite = route.phrases.find((p) => p.act === 'polite') ?? route.phrases[1] ?? pGreet;
  const pThank = route.phrases.find((p) => p.act === 'thank') ?? pPolite;
  const pOrder = route.phrases.find((p) => p.act === 'order') ?? route.phrases[0];
  const pNeg = route.phrases.find((p) => p.act === 'negotiate') ?? pOrder;

  const antakshari: AntakshariStep[] = [
    {
      round: 1,
      npcName: 'College Card Squad',
      lineNative: ant.line1[0],
      linePhonetic: ant.line1[1],
      lineGloss: ant.line1[2],
      chainCue: ant.line1[3],
      options: [
        { id: 'a1-ok', native: ant.match1[0], phonetic: ant.match1[1], gloss: ant.match1[2], superBanner: 'WAH-WAH! EXACT BEAT MATCH!', isMatch: true },
        { id: 'a1-no', native: ant.miss1[0], phonetic: ant.miss1[1], gloss: ant.miss1[2], superBanner: 'OFF-BEAT! WRONG LETTER!', isMatch: false },
      ],
    },
    {
      round: 2,
      npcName: 'Bengali Literary Didi',
      lineNative: ant.line2[0],
      linePhonetic: ant.line2[1],
      lineGloss: ant.line2[2],
      chainCue: ant.line2[3],
      options: [
        { id: 'a2-no', native: ant.miss2[0], phonetic: ant.miss2[1], gloss: ant.miss2[2], superBanner: 'CHAI DISTRACTION!', isMatch: false },
        { id: 'a2-ok', native: ant.match2[0], phonetic: ant.match2[1], gloss: ant.match2[2], superBanner: 'ENCORE! BOGIE CHORUS!', isMatch: true },
      ],
    },
  ];

  // FightKaro-inspired desi everyday meme & film comedy — ZERO politics!
  const memeDubs: MemeDubRound[] = [
    {
      id: 'meme-window',
      muddaTag: 'AAJ KA TRAIN MUDDA #1',
      title: 'Window-Seat Boss Battle',
      emoji: '🪟',
      fighterTag: 'BERTH UNCLE vs AMIT',
      setupEn: 'Berth Uncle claims your lower window seat "just for 5 minutes." It has been 2 hours. Drop the smoothest polite power-move!',
      options: [
        { id: 'm1-win', native: pNeg.native, phonetic: pNeg.phonetic, gloss: pNeg.gloss, superMove: 'ULTIMATE DIPLOMACY SLAM!', isWinner: true },
        { id: 'm1-lose', native: pOrder.native, phonetic: pOrder.phonetic, gloss: pOrder.gloss, superMove: 'CONFUSED SNACK ORDER?', isWinner: false },
      ],
    },
    {
      id: 'meme-viva',
      muddaTag: 'AAJ KA TRAIN MUDDA #2',
      title: 'Engineering Viva at 2% Battery',
      emoji: '🔋',
      fighterTag: 'CHARGING RAJA vs SOCKET',
      setupEn: 'Your phone is at 2%, train enters a tunnel, and the ONLY wall socket is behind a sleepy uncle’s pillow. Open with pure charm!',
      options: [
        { id: 'm2-lose', native: pNeg.native, phonetic: pNeg.phonetic, gloss: pNeg.gloss, superMove: 'BARGAIN FAIL — SOCKET LOCKED!', isWinner: false },
        { id: 'm2-win', native: pPolite.native, phonetic: pPolite.phonetic, gloss: pPolite.gloss, superMove: 'SANSKARI CHARGER UNLOCK!', isWinner: true },
      ],
    },
    {
      id: 'meme-cricket',
      muddaTag: 'AAJ KA TRAIN MUDDA #3',
      title: 'Last-Ball Sixer Celebration',
      emoji: '🏏',
      fighterTag: 'TOLLY BUFF vs SILENCE ZONE',
      setupEn: 'Coach A1 is hushed — then India hits a last-ball six! Greet the whole bay cheerfully without waking the baby!',
      options: [
        { id: 'm3-win', native: pGreet.native, phonetic: pGreet.phonetic, gloss: pGreet.gloss, superMove: 'STADIUM STANDING OVATION!', isWinner: true },
        { id: 'm3-lose', native: pOrder.native, phonetic: pOrder.phonetic, gloss: pOrder.gloss, superMove: 'WRONG COACH ORDER!', isWinner: false },
      ],
    },
  ];

  const sanskari: SanskariRound[] = [
    {
      id: 'sk-ajji',
      npcName: 'Grandmother Ajji',
      npcEmoji: '👵',
      situationEn: 'Ajji just handed you warm homemade tiffin from her brass dabba. Which line melts her heart?',
      options: [
        { id: 's1-ok', native: pThank.native, phonetic: pThank.phonetic, gloss: pThank.gloss, isRespectfulFit: true, verdictEn: '100% Sanskari! Extra pickle unlocked!' },
        { id: 's1-no', native: pNeg.native, phonetic: pNeg.phonetic, gloss: pNeg.gloss, isRespectfulFit: false, verdictEn: 'Ajji raises eyebrow — never haggle homemade love!' },
      ],
    },
    {
      id: 'sk-tte',
      npcName: 'TTE · Coach PC',
      npcEmoji: '👮',
      situationEn: 'TTE taps his clipboard beside your berth. Start with proper respectful form!',
      options: [
        { id: 's2-no', native: pOrder.native, phonetic: pOrder.phonetic, gloss: pOrder.gloss, isRespectfulFit: false, verdictEn: 'TTE does NOT sell snacks — busted!' },
        { id: 's2-ok', native: pPolite.native, phonetic: pPolite.phonetic, gloss: pPolite.gloss, isRespectfulFit: true, verdictEn: 'Crisp respect! Clipboard stamp approved!' },
      ],
    },
  ];

  return {
    routeId: route.id,
    muddaTitle: `Aaj ka Train Mudda · ${route.trainName}`,
    antakshari,
    memeDubs,
    sanskari,
    twisters: [TWISTERS_BY_LANG[key]],
  };
}

/** Ready-to-paste Gemini AI Studio / Lyria instrumental background music prompts (zero copyright!). */
export const GEMINI_MUSIC_PROMPTS: ReadonlyArray<{ label: string; mood: string; prompt: string }> = [
  {
    label: 'S2 Sleeper Morning (Main Loop)',
    mood: 'Warm, sunlit, cheerful',
    prompt: 'Loopable instrumental background music for a cozy 2D top-down Indian train journey game. Warm acoustic guitar, gentle bansuri flute melody, soft hand-played tabla groove, subtle ambient wooden train rhythm, sunlit morning mood, nostalgic Studio Ghibli meets Indian countryside, 96 BPM, NO vocals, NO lyrics, clean studio mix, seamless loop.',
  },
  {
    label: 'B2 Family & Ajji Coach',
    mood: 'Heartwarming, gentle, homely',
    prompt: 'Gentle instrumental acoustic melody for a cozy Indian family train compartment. Soft santoor arpeggios, warm upright bass, light shaker percussion, mellow flute harmonies, affectionate nostalgic afternoon mood, 84 BPM, NO vocals, NO lyrics, royalty-free game BGM, loopable.',
  },
  {
    label: 'A1 2AC Golden-Hour Lounge',
    mood: 'Lo-fi, calm, classy',
    prompt: 'Chill Indian lo-fi instrumental background track for a peaceful luxury evening train cabin. Mellow muted sitar phrases, soft Rhodes electric piano chords, warm tanpura drone pad, gentle brushed percussion, golden sunset vibe, 78 BPM, NO vocals, NO lyrics, seamless loop.',
  },
  {
    label: 'Train Adda & Antakshari Arcade',
    mood: 'Playful, upbeat, comedic',
    prompt: 'Upbeat playful instrumental folk-fusion music for a humorous Indian train mini-game arcade. Bouncy dholak rhythm, bright plucked mandolin and ukulele hook, cheeky claps, brass stabs, energetic joyful street-festival vibe inspired by Bollywood comedy soundtracks without referencing any existing song, 118 BPM, NO vocals, NO lyrics, loopable.',
  },
  {
    label: 'Akshara Lab (Learning Focus)',
    mood: 'Clear, curious, meditative',
    prompt: 'Calm minimalist instrumental study music for learning Indic scripts in a cozy game notebook. Soft tanpura hum, gentle kalimba and celesta notes, subtle warm flute echo, relaxed curious discovery mood, zero distraction, 72 BPM, NO vocals, NO lyrics, seamless loop.',
  },
  {
    label: 'Station Halt & Chai Rush',
    mood: 'Bustling, brisk, festive',
    prompt: 'Lively rhythmic instrumental track for a bustling Indian railway station platform tea stall mini-game. Crisp tabla and ghungroo percussion, bright folk flute riffs, subtle brass flourishes, cheerful morning rush energy, 112 BPM, NO vocals, NO lyrics, seamless loop.',
  },
];
