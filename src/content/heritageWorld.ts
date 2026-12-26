/**
 * Sprint A & C data:
 *  1. Real heritage station chains for ALL 10 routes (supports endless looping!).
 *  2. "One Root, Ten Languages" Heritage Bridge across all 10 Bulbul languages.
 */

import type { LangCode } from '../../shared/contracts';

export interface HeritageStation {
  id: string;
  name: string;
  nativeName: string;
  artifact: string;
  artifactEmoji: string;
  specialty: string;
  price: number;
  heritageFact: string;
  haltMinutes: number;
  platformNo: number;
  paLine: string;
  paPhonetic: string;
  paGloss: string;
}

export const ROUTE_STATIONS: Record<string, HeritageStation[]> = {
  kannada: [
    { id: 'blr', name: 'Bengaluru City', nativeName: 'ಬೆಂಗಳೂರು', artifact: 'Brass Filter-Coffee Davara', artifactEmoji: '☕', specialty: 'Filter Kaapi', price: 20, heritageFact: 'Garden City mornings start with frothy brass-tumbler chicory coffee tossed yard-high.', haltMinutes: 4, platformNo: 3, paLine: 'ರೈಲು ಮೂರನೇ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ಗೆ ಬರುತ್ತಿದೆ, ನಾಲ್ಕು ನಿಮಿಷ ನಿಲುಗಡೆ.', paPhonetic: 'Railu mūranē plāṭfārmge baruttide, nālku nimiṣa nilugaḍe.', paGloss: 'Train arrives on platform 3, halting for 4 minutes.' },
    { id: 'mnd', name: 'Mandya', nativeName: 'ಮಂಡ್ಯ', artifact: 'Maddur Vada Tin', artifactEmoji: '🫓', specialty: 'Maddur Vada', price: 30, heritageFact: 'Famous across Karnataka since the 1917 rail halt — crisp onion-semolina patties born right on the platform!', haltMinutes: 3, platformNo: 2, paLine: 'ಮಂಡ್ಯ ನಿಲ್ದಾಣ! ಎರಡನೇ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌, ಮೂರು ನಿಮಿಷ.', paPhonetic: 'Maṇḍya nildāṇa! Eraḍanē plāṭfārm, mūru nimiṣa.', paGloss: 'Mandya station! Platform 2, 3 minutes halt.' },
    { id: 'cpt', name: 'Channapatna', nativeName: 'ಚನ್ನಪಟ್ಟಣ', artifact: 'Lacquer Wooden Train Toy', artifactEmoji: '🪀', specialty: 'Warm Jaggery Tea', price: 15, heritageFact: 'Known as Gombegala Ooru (Toy Town) — vegetable-dyed lacquered ivory-wood craft cherished for centuries.', haltMinutes: 2, platformNo: 1, paLine: 'ಚನ್ನಪಟ್ಟಣ! ಒಂದನೇ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌, ಎರಡು ನಿಮಿಷ.', paPhonetic: 'Cannapaṭṭaṇa! Ondanē plāṭfārm, eraḍu nimiṣa.', paGloss: 'Channapatna! Platform 1, 2 minutes halt.' },
    { id: 'mys', name: 'Mysuru Junction', nativeName: 'ಮೈಸೂರು', artifact: 'Mysore Silk Bookmark', artifactEmoji: '🎀', specialty: 'Mysore Pak', price: 40, heritageFact: 'Royal heritage of Wodeyar architecture, glowing Dasara lamps, and melt-in-mouth ghee sweet Mysore Pak.', haltMinutes: 6, platformNo: 4, paLine: 'ಮೈಸೂರು ಜಂಕ್ಷನ್! ನಾಲ್ಕನೇ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌, ಆರು ನಿಮಿಷ.', paPhonetic: 'Maisūru jaṅkṣan! Nālkanē plāṭfārm, āru nimiṣa.', paGloss: 'Mysuru Junction! Platform 4, 6 minutes halt.' },
  ],
  tamil: [
    { id: 'mas', name: 'Chennai Egmore', nativeName: 'சென்னை', artifact: 'Brass Degree Coffee Cup', artifactEmoji: '☕', specialty: 'Degree Kaapi', price: 25, heritageFact: 'Gateway to southern meter-gauge heritage, Carnatic December seasons, and breezy Marina evenings.', haltMinutes: 4, platformNo: 2, paLine: 'ரயில் இரண்டாம் நடைமேடையில், நான்கு நிமிடம் நிற்கும்.', paPhonetic: 'Rayil iraṇḍām naḍaimēḍaiyil, nāṉku nimiḍam niṟkum.', paGloss: 'Train halts on platform 2 for 4 minutes.' },
    { id: 'kmb', name: 'Kumbakonam', nativeName: 'கும்பகோணம்', artifact: 'Panchaloha Mini Bell', artifactEmoji: '🔔', specialty: 'Kumbakonam Kaapi', price: 20, heritageFact: 'Temple town famed for Chola bronze casting and ultra-rich brass-frothed milk coffee.', haltMinutes: 3, platformNo: 1, paLine: 'கும்பகோணம்! ஒன்றாம் நடைமேடை, மூன்று நிமிடம்.', paPhonetic: 'Kumpakōṇam! Oṉṟām naḍaimēḍai, mūṉṟu nimiḍam.', paGloss: 'Kumbakonam! Platform 1, 3 minutes halt.' },
    { id: 'tnj', name: 'Thanjavur', nativeName: 'தஞ்சாவூர்', artifact: 'Tanjore Bobble Doll', artifactEmoji: '🪆', specialty: 'Spiced Sundal', price: 20, heritageFact: 'Heart of the Kaveri delta, granite Brihadeeswarar brilliance, and classical Bharatanatyam heritage.', haltMinutes: 3, platformNo: 3, paLine: 'தஞ்சாவூர்! மூன்றாம் நடைமேடை, மூன்று நிமிடம்.', paPhonetic: 'Tañjāvūr! Mūṉṟām naḍaimēḍai, mūṉṟu nimiḍam.', paGloss: 'Thanjavur! Platform 3, 3 minutes halt.' },
    { id: 'mdu', name: 'Madurai', nativeName: 'மதுரை', artifact: 'Jasmine Gajra Ribbon', artifactEmoji: '🌼', specialty: 'Jigarthanda', price: 45, heritageFact: 'The "Sleepless City" of Sangam Tamil poetry, glowing Meenakshi towers, and chilled almond-gum Jigarthanda.', haltMinutes: 5, platformNo: 4, paLine: 'மதுரை ஜங்ஷன்! நான்காம் நடைமேடை, ஐந்து நிமிடம்.', paPhonetic: 'Madurai jaṅkṣaṉ! Nāṉkām naḍaimēḍai, aintu nimiḍam.', paGloss: 'Madurai Junction! Platform 4, 5 minutes halt.' },
  ],
  'marathi-deccan-queen': [
    { id: 'csmt', name: 'Mumbai CSMT', nativeName: 'मुंबई', artifact: 'Vintage Brass Token', artifactEmoji: '🎫', specialty: 'Cutting Chai', price: 15, heritageFact: 'UNESCO Gothic station echoing daily commutes, monsoon spray, and unstoppable Mumbai warmth.', haltMinutes: 4, platformNo: 5, paLine: 'गाडी पाचव्या फलाटावर चार मिनिटे थांबेल.', paPhonetic: 'Gāḍī pāchvyā phalāṭāvar chār miniṭe thāmbel.', paGloss: 'Train halts on platform 5 for 4 minutes.' },
    { id: 'kjt', name: 'Karjat', nativeName: 'कर्जत', artifact: 'Tunnel-Whistle Pin', artifactEmoji: '🚂', specialty: 'Karjat Vada Pav', price: 20, heritageFact: 'Base of the mighty Bhor Ghat climb — extra banker locomotives push the express up emerald misty peaks!', haltMinutes: 3, platformNo: 2, paLine: 'कर्जत स्थानक! फलाट दोन, तीन मिनिटे.', paPhonetic: 'Karjat sthānak! Phalāṭ don, tīn miniṭe.', paGloss: 'Karjat station! Platform 2, 3 minutes halt.' },
    { id: 'lnl', name: 'Lonavala', nativeName: 'लोणावळा', artifact: 'Crushed Peanut Chikki Box', artifactEmoji: '🍯', specialty: 'Jaggery Chikki', price: 35, heritageFact: 'Misty Sahyadri hill stop famous for roaring waterfalls and crunchy sesame-jaggery chikki.', haltMinutes: 2, platformNo: 1, paLine: 'लोणावळा! फलाट एक, दोन मिनिटे.', paPhonetic: 'Loṇāvaḷā! Phalāṭ ek, don miniṭe.', paGloss: 'Lonavala! Platform 1, 2 minutes halt.' },
    { id: 'pnq', name: 'Pune Junction', nativeName: 'पुणे', artifact: 'Puneri Pagadi Charm', artifactEmoji: '👑', specialty: 'Misal Pav', price: 40, heritageFact: 'Cultural capital of Maharashtra — Marathi theatre, crisp Misal, and timeless Wada courtyards.', haltMinutes: 5, platformNo: 3, paLine: 'पुणे जंक्शन! फलाट तीन, पाच मिनिटे.', paPhonetic: 'Puṇe jaṅkṣan! Phalāṭ tīn, pāch miniṭe.', paGloss: 'Pune Junction! Platform 3, 5 minutes halt.' },
  ],
  bengali: [
    { id: 'hwh', name: 'Howrah Junction', nativeName: 'হাওড়া', artifact: 'Terracotta Kulhad Cup', artifactEmoji: '🏺', specialty: 'Kulhad Cha', price: 15, heritageFact: 'Beside the iconic Howrah Bridge — India’s grandest gateway of books, adda, and steaming earthen tea.', haltMinutes: 4, platformNo: 6, paLine: 'ট্রেন ছয় নম্বর প্ল্যাটফর্মে চার মিনিট দাঁড়াবে।', paPhonetic: 'Ṭren chhoy nômbor plæṭphôrme chār miniṭ dãṛābe.', paGloss: 'Train stops on platform 6 for 4 minutes.' },
    { id: 'bwn', name: 'Bardhaman', nativeName: 'বর্ধমান', artifact: 'Sitabhog Sweet Box', artifactEmoji: '🍬', specialty: 'Mihidana', price: 30, heritageFact: 'Royal rice-flour delicacies invented for a visiting governor and perfected by generations of sweet-makers.', haltMinutes: 3, platformNo: 2, paLine: 'বর্ধমান! দুই নম্বর প্ল্যাটফর্ম, তিন মিনিট।', paPhonetic: 'Bôrdhômān! Dui nômbor plæṭphôrm, tin miniṭ.', paGloss: 'Bardhaman! Platform 2, 3 minutes halt.' },
    { id: 'bhp', name: 'Bolpur Santiniketan', nativeName: 'বোলপুর', artifact: 'Baul Ektara Keychain', artifactEmoji: '🎶', specialty: 'Jhalmuri', price: 20, heritageFact: 'Tagore’s open-air heritage town where red laterite dust meets folk songs and hand-printed batik.', haltMinutes: 3, platformNo: 1, paLine: 'বোলপুর! এক নম্বর প্ল্যাটফর্ম, তিন মিনিট।', paPhonetic: 'Bolpur! Æk nômbor plæṭphôrm, tin miniṭ.', paGloss: 'Bolpur! Platform 1, 3 minutes halt.' },
  ],
  malayalam: [
    { id: 'ers', name: 'Ernakulam', nativeName: 'എറണാകുളം', artifact: 'Miniature Boat Charm', artifactEmoji: '🛶', specialty: 'Pazham Pori', price: 25, heritageFact: 'Harbor twin-city of spice-route history, Chinese fishing nets, and golden banana fritters.', haltMinutes: 4, platformNo: 2, paLine: 'ട്രെയിൻ രണ്ടാം പ്ലാറ്റ്‌ഫോമിൽ നാല് മിനിറ്റ് നിൽക്കും.', paPhonetic: 'Ṭreyin raṇḍām plāṟṟfōmil nāl miniṟṟ nilkkum.', paGloss: 'Train stops on platform 2 for 4 minutes.' },
    { id: 'allp', name: 'Alappuzha', nativeName: 'ആലപ്പുഴ', artifact: 'Coir Palm Tassel', artifactEmoji: '🌴', specialty: 'Sulaimani Tea', price: 20, heritageFact: 'Backwater lagoons framed by leaning coconut palms and spiced amber Malabar tea.', haltMinutes: 3, platformNo: 1, paLine: 'ആലപ്പുഴ! ഒന്നാം പ്ലാറ്റ്‌ഫോം, മൂന്ന് മിനിറ്റ്.', paPhonetic: 'Ālappuḻa! Onnām plāṟṟfōm, mūnnu miniṟṟ.', paGloss: 'Alappuzha! Platform 1, 3 minutes halt.' },
  ],
  telugu: [
    { id: 'sc', name: 'Secunderabad', nativeName: 'సికింద్రాబాద్', artifact: 'Irani Chai Saucer', artifactEmoji: '🍵', specialty: 'Osmania Biscuit', price: 25, heritageFact: 'Twin-city rail hub famous for buttery Irani chai, Charminar tales, and booming cinema passion.', haltMinutes: 4, platformNo: 1, paLine: 'రైలు ఒకటవ ప్లాట్‌ఫారమ్‌లో నాలుగు నిమిషాలు ఆగుతుంది.', paPhonetic: 'Railu okaṭava plāṭphāramlō nālugu nimiṣālu āgutundi.', paGloss: 'Train stops on platform 1 for 4 minutes.' },
    { id: 'bza', name: 'Vijayawada', nativeName: 'విజయవాడ', artifact: 'Kondapalli Toy Bird', artifactEmoji: '🦜', specialty: 'Punugulu', price: 30, heritageFact: 'Vibrant Krishna river junction loved for spicy street punugulu and painted Kondapalli woodcraft.', haltMinutes: 5, platformNo: 3, paLine: 'విజయవాడ! మూడవ ప్లాట్‌ఫారమ్, ఐదు నిమిషాలు.', paPhonetic: 'Vijayavāḍa! Mūḍava plāṭphāram, aidu nimiṣālu.', paGloss: 'Vijayawada! Platform 3, 5 minutes halt.' },
  ],
  gujarati: [
    { id: 'adi', name: 'Ahmedabad', nativeName: 'અમદાવાદ', artifact: 'Kutch Mirror Patch', artifactEmoji: '🪞', specialty: 'Khaman Dhokla', price: 30, heritageFact: 'UNESCO walled-city pols, swinging kite skies, and steamed mustard-tempered dhokla shared with everyone.', haltMinutes: 4, platformNo: 2, paLine: 'ટ્રેન બે નંબરના પ્લેટફોર્મ પર ચાર મિનિટ ઊભી રહેશે.', paPhonetic: 'Ṭren be nambarnā pleṭphorm par chār miniṭ ūbhī raheśe.', paGloss: 'Train stops on platform 2 for 4 minutes.' },
    { id: 'brc', name: 'Vadodara', nativeName: 'વડોદરા', artifact: 'Garba Dandiya Pair', artifactEmoji: '🥢', specialty: 'Fafda Jalebi', price: 35, heritageFact: 'Palace city bursting with Navratri rhythms, art colleges, and sweet-savory morning snacks.', haltMinutes: 3, platformNo: 1, paLine: 'વડોદરા! એક નંબર પ્લેટફોર્મ, ત્રણ મિનિટ.', paPhonetic: 'Vaḍodarā! Ek nambar pleṭphorm, traṇ miniṭ.', paGloss: 'Vadodara! Platform 1, 3 minutes halt.' },
  ],
  punjabi: [
    { id: 'asr', name: 'Amritsar', nativeName: 'ਅੰਮ੍ਰਿਤਸਰ', artifact: 'Phulkari Thread Swatch', artifactEmoji: '🧵', specialty: 'Sweet Brass Lassi', price: 35, heritageFact: 'City of golden warmth, free langar hospitality, and frothy cream-topped lassi served with huge grins.', haltMinutes: 5, platformNo: 1, paLine: 'ਗੱਡੀ ਇੱਕ ਨੰਬਰ ਪਲੇਟਫਾਰਮ ’ਤੇ ਪੰਜ ਮਿੰਟ ਰੁਕੇਗੀ।', paPhonetic: 'Gaḍḍī ikk nambar pleṭphārm te pañj miṇṭ rukegī.', paGloss: 'Train stops on platform 1 for 5 minutes.' },
    { id: 'ldh', name: 'Ludhiana', nativeName: 'ਲੁਧਿਆਣਾ', artifact: 'Miniature Tractor Pin', artifactEmoji: '🌾', specialty: 'Hot Kulcha', price: 40, heritageFact: 'Heartland of golden mustard fields, booming bhangra beats, and flaky tandoori kulchas.', haltMinutes: 3, platformNo: 2, paLine: 'ਲੁਧਿਆਣਾ! ਦੋ ਨੰਬਰ ਪਲੇਟਫਾਰਮ, ਤਿੰਨ ਮਿੰਟ।', paPhonetic: 'Ludhiāṇā! Do nambar pleṭphārm, tinn miṇṭ.', paGloss: 'Ludhiana! Platform 2, 3 minutes halt.' },
  ],
  odia: [
    { id: 'bbs', name: 'Bhubaneswar', nativeName: 'ଭୁବନେଶ୍ୱର', artifact: 'Pattachitra Scroll Bookmark', artifactEmoji: '🎨', specialty: 'Dahibara Aloodum', price: 30, heritageFact: 'Temple city uniting sandstone Kalinga carvings with tangy earthen-pot Dahibara.', haltMinutes: 4, platformNo: 1, paLine: 'ଟ୍ରେନ ଏକ ନମ୍ବର ପ୍ଲାଟଫର୍ମରେ ଚାରି ମିନିଟ୍ ରହିବ।', paPhonetic: 'Ṭren eka nambara plāṭapharmare chāri miniṭ rahiba.', paGloss: 'Train halts on platform 1 for 4 minutes.' },
    { id: 'puri', name: 'Puri', nativeName: 'ପୁରୀ', artifact: 'Seashell Toran Bead', artifactEmoji: '🐚', specialty: 'Khaja Sweet', price: 25, heritageFact: 'Coastal breeze, Jagannath chariot artistry, and layered crispy khaja shared after ocean walks.', haltMinutes: 5, platformNo: 2, paLine: 'ପୁରୀ! ଦୁଇ ନମ୍ବର ପ୍ଲାଟଫର୍ମ, ପାଞ୍ଚ ମିନିଟ୍।', paPhonetic: 'Purī! Dui nambara plāṭapharma, pāñcha miniṭ.', paGloss: 'Puri! Platform 2, 5 minutes halt.' },
  ],
  hindi: [
    { id: 'lko', name: 'Lucknow Charbagh', nativeName: 'लखनऊ', artifact: 'Chikankari Swatch', artifactEmoji: '🌸', specialty: 'Kulhad Chai', price: 20, heritageFact: 'City of gentle "Pehle Aap" tehzeeb, glowing dome architecture, and poetic evening chai.', haltMinutes: 4, platformNo: 3, paLine: 'गाड़ी संख्या तीन पर चार मिनट रुकेगी।', paPhonetic: 'Gāḍī saṅkhyā tīn par chār minaṭ rukegī.', paGloss: 'Train halts on platform 3 for 4 minutes.' },
    { id: 'cnB', name: 'Kanpur Central', nativeName: 'कानपुर', artifact: 'Leather Luggage Tag', artifactEmoji: '🏷️', specialty: 'Samosa & Chutney', price: 20, heritageFact: 'Bustling Ganga rail crossroads where lively chai chatter never sleeps past midnight.', haltMinutes: 3, platformNo: 2, paLine: 'कानपुर सेंट्रल! दो नंबर प्लेटफॉर्म, तीन मिनट।', paPhonetic: 'Kānpur seṇṭral! Do nambar pleṭfārm, tīn minaṭ.', paGloss: 'Kanpur Central! Platform 2, 3 minutes halt.' },
  ],
};

export function stationsForRoute(routeId: string): HeritageStation[] {
  if (ROUTE_STATIONS[routeId]) return ROUTE_STATIONS[routeId];
  const low = routeId.toLowerCase();
  if (low.includes('marathi')) return ROUTE_STATIONS['marathi-deccan-queen'];
  if (low.includes('tamil')) return ROUTE_STATIONS.tamil;
  if (low.includes('bengal')) return ROUTE_STATIONS.bengali;
  if (low.includes('malay')) return ROUTE_STATIONS.malayalam;
  if (low.includes('telug')) return ROUTE_STATIONS.telugu;
  if (low.includes('gujar')) return ROUTE_STATIONS.gujarati;
  if (low.includes('punj')) return ROUTE_STATIONS.punjabi;
  if (low.includes('odia')) return ROUTE_STATIONS.odia;
  if (low.includes('hindi')) return ROUTE_STATIONS.hindi;
  return ROUTE_STATIONS.kannada;
}

/* ---------------- "One Root, Ten Languages" Heritage Bridge ---------------- */

export interface BridgeEntry {
  lang: LangCode;
  language: string;
  native: string;
  phonetic: string;
  family: 'Dravidian' | 'Indo-Aryan';
}

export interface HeritageBridgeConcept {
  id: string;
  concept: string;
  rootNote: string;
  culturalInsight: string;
  entries: BridgeEntry[];
}

export const HERITAGE_BRIDGE: HeritageBridgeConcept[] = [
  {
    id: 'greet',
    concept: 'Warm Greeting',
    rootNote: 'Shared Sanskrit namas ("bow") across 6+ languages, paired with proud regional blessings in Tamil, Malayalam & Punjabi.',
    culturalInsight: 'Joining both palms turns a hello into respect for the person inside every stranger.',
    entries: [
      { lang: 'kn-IN', language: 'Kannada', native: 'ನಮಸ್ಕಾರ', phonetic: 'Namaskāra', family: 'Dravidian' },
      { lang: 'ta-IN', language: 'Tamil', native: 'வணக்கம்', phonetic: 'Vaṇakkam', family: 'Dravidian' },
      { lang: 'ml-IN', language: 'Malayalam', native: 'നമസ്കാരം', phonetic: 'Namaskāram', family: 'Dravidian' },
      { lang: 'te-IN', language: 'Telugu', native: 'నమస్కారం', phonetic: 'Namaskāram', family: 'Dravidian' },
      { lang: 'mr-IN', language: 'Marathi', native: 'नमस्कार', phonetic: 'Namaskār', family: 'Indo-Aryan' },
      { lang: 'hi-IN', language: 'Hindi', native: 'नमस्ते', phonetic: 'Namaste', family: 'Indo-Aryan' },
      { lang: 'bn-IN', language: 'Bengali', native: 'নমস্কার', phonetic: 'Nômôshkār', family: 'Indo-Aryan' },
      { lang: 'gu-IN', language: 'Gujarati', native: 'નમસ્તે', phonetic: 'Namaste', family: 'Indo-Aryan' },
      { lang: 'pa-IN', language: 'Punjabi', native: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', phonetic: 'Sat Srī Akāl', family: 'Indo-Aryan' },
      { lang: 'od-IN', language: 'Odia', native: 'ନମସ୍କାର', phonetic: 'Namaskāra', family: 'Indo-Aryan' },
    ],
  },
  {
    id: 'kinship',
    concept: 'Older Brother (Magic Word!)',
    rootNote: 'Saying "older brother/sister" instead of "sir/hey" unlocks instant warmth and ₹5 local discounts everywhere.',
    culturalInsight: 'Zero strangers in an Indian sleeper coach — everyone is family within 90 seconds!',
    entries: [
      { lang: 'kn-IN', language: 'Kannada', native: 'ಅಣ್ಣ', phonetic: 'Aṇṇa', family: 'Dravidian' },
      { lang: 'ta-IN', language: 'Tamil', native: 'அண்ணா', phonetic: 'Aṇṇā', family: 'Dravidian' },
      { lang: 'ml-IN', language: 'Malayalam', native: 'ചേട്ടാ', phonetic: 'Chēṭṭā', family: 'Dravidian' },
      { lang: 'te-IN', language: 'Telugu', native: 'అన్నా', phonetic: 'Annā', family: 'Dravidian' },
      { lang: 'mr-IN', language: 'Marathi', native: 'दादा / भाऊ', phonetic: 'Dādā / Bhāū', family: 'Indo-Aryan' },
      { lang: 'hi-IN', language: 'Hindi', native: 'भैया', phonetic: 'Bhaiyā', family: 'Indo-Aryan' },
      { lang: 'bn-IN', language: 'Bengali', native: 'দাদা', phonetic: 'Dādā', family: 'Indo-Aryan' },
      { lang: 'gu-IN', language: 'Gujarati', native: 'ભાઈ', phonetic: 'Bhāī', family: 'Indo-Aryan' },
      { lang: 'pa-IN', language: 'Punjabi', native: 'ਵੀਰ ਜੀ', phonetic: 'Vīr jī', family: 'Indo-Aryan' },
      { lang: 'od-IN', language: 'Odia', native: 'ଭାଇ', phonetic: 'Bhāi', family: 'Indo-Aryan' },
    ],
  },
  {
    id: 'water',
    concept: 'Water',
    rootNote: 'Notice the clean twin roots: Dravidian "nīr/tanni" in the South, Indo-Aryan "pānī/jal" across the North & East!',
    culturalInsight: 'Knowing one root instantly unlocks 4–5 sibling states on the exact same train.',
    entries: [
      { lang: 'kn-IN', language: 'Kannada', native: 'ನೀರು', phonetic: 'Nīru', family: 'Dravidian' },
      { lang: 'ta-IN', language: 'Tamil', native: 'தண்ணீர்', phonetic: 'Taṇṇīr', family: 'Dravidian' },
      { lang: 'ml-IN', language: 'Malayalam', native: 'വെള്ളം', phonetic: 'Veḷḷam', family: 'Dravidian' },
      { lang: 'te-IN', language: 'Telugu', native: 'నీళ్ళు', phonetic: 'Nīḷḷu', family: 'Dravidian' },
      { lang: 'mr-IN', language: 'Marathi', native: 'पाणी', phonetic: 'Pāṇī', family: 'Indo-Aryan' },
      { lang: 'hi-IN', language: 'Hindi', native: 'पानी', phonetic: 'Pānī', family: 'Indo-Aryan' },
      { lang: 'bn-IN', language: 'Bengali', native: 'জল', phonetic: 'Jôl', family: 'Indo-Aryan' },
      { lang: 'gu-IN', language: 'Gujarati', native: 'પાણી', phonetic: 'Pāṇī', family: 'Indo-Aryan' },
      { lang: 'pa-IN', language: 'Punjabi', native: 'ਪਾਣੀ', phonetic: 'Pāṇī', family: 'Indo-Aryan' },
      { lang: 'od-IN', language: 'Odia', native: 'ପାଣି', phonetic: 'Pāṇi', family: 'Indo-Aryan' },
    ],
  },
  {
    id: 'thank',
    concept: 'Thank You',
    rootNote: 'Watch the Indo-Aryan Sanskrit "dhanyavād" vs Persian "shukriyā" vs crisp native Tamil "naṉṟi" & Marathi "ābhār".',
    culturalInsight: 'Often a warm smile + repeating the kinship word carries as much gratitude as the formal noun.',
    entries: [
      { lang: 'kn-IN', language: 'Kannada', native: 'ಧನ್ಯವಾದ', phonetic: 'Dhanyavāda', family: 'Dravidian' },
      { lang: 'ta-IN', language: 'Tamil', native: 'நன்றி', phonetic: 'Naṉṟi', family: 'Dravidian' },
      { lang: 'ml-IN', language: 'Malayalam', native: 'നന്ദി', phonetic: 'Nandi', family: 'Dravidian' },
      { lang: 'te-IN', language: 'Telugu', native: 'ధన్యవాదాలు', phonetic: 'Dhanyavādālu', family: 'Dravidian' },
      { lang: 'mr-IN', language: 'Marathi', native: 'धन्यवाद', phonetic: 'Dhanyavād', family: 'Indo-Aryan' },
      { lang: 'hi-IN', language: 'Hindi', native: 'शुक्रिया', phonetic: 'Shukriyā', family: 'Indo-Aryan' },
      { lang: 'bn-IN', language: 'Bengali', native: 'ধন্যবাদ', phonetic: 'Dhônyôbād', family: 'Indo-Aryan' },
      { lang: 'gu-IN', language: 'Gujarati', native: 'આભાર', phonetic: 'Ābhār', family: 'Indo-Aryan' },
      { lang: 'pa-IN', language: 'Punjabi', native: 'ਧੰਨਵਾਦ', phonetic: 'Dhannvād', family: 'Indo-Aryan' },
      { lang: 'od-IN', language: 'Odia', native: 'ଧନ୍ୟବାଦ', phonetic: 'Dhanyabāda', family: 'Indo-Aryan' },
    ],
  },
  {
    id: 'howmuch',
    concept: 'How Much? (Bazaar Essential)',
    rootNote: 'Master this single word + numbers 1–5 and you can navigate every railway platform from Kashmir to Kanyakumari!',
    culturalInsight: 'Always ask with a friendly tilt of the head — never adversarial, always playful.',
    entries: [
      { lang: 'kn-IN', language: 'Kannada', native: 'ಎಷ್ಟು?', phonetic: 'Eṣṭu?', family: 'Dravidian' },
      { lang: 'ta-IN', language: 'Tamil', native: 'எவ்வளவு?', phonetic: 'Evvaḷavu?', family: 'Dravidian' },
      { lang: 'ml-IN', language: 'Malayalam', native: 'എത്ര?', phonetic: 'Etra?', family: 'Dravidian' },
      { lang: 'te-IN', language: 'Telugu', native: 'ఎంత?', phonetic: 'Enta?', family: 'Dravidian' },
      { lang: 'mr-IN', language: 'Marathi', native: 'किती?', phonetic: 'Kitī?', family: 'Indo-Aryan' },
      { lang: 'hi-IN', language: 'Hindi', native: 'कितना?', phonetic: 'Kitnā?', family: 'Indo-Aryan' },
      { lang: 'bn-IN', language: 'Bengali', native: 'কত?', phonetic: 'Kôtô?', family: 'Indo-Aryan' },
      { lang: 'gu-IN', language: 'Gujarati', native: 'કેટલું?', phonetic: 'Keṭluṁ?', family: 'Indo-Aryan' },
      { lang: 'pa-IN', language: 'Punjabi', native: 'ਕਿੰਨਾ?', phonetic: 'Kinnā?', family: 'Indo-Aryan' },
      { lang: 'od-IN', language: 'Odia', native: 'କେତେ?', phonetic: 'Kete?', family: 'Indo-Aryan' },
    ],
  },
];
