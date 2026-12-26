/**
 * Swarna Vana Express — Khidki Mode (The Musical Window) Song & Pedagogy Pack
 *
 * Every lyric line, timestamp, hook word, cultural note, and cloze blank comes
 * directly from the user's 6 original regional train tracks in `/audio/radio/{lang}.mp3`:
 *   - mr: सह्याद्रीचा देखणा घाट (Sahyadricha Dekhna Ghat)
 *   - pa: Garam Parathe Te Yaar
 *   - bn: জানলার পাশে আড্ডা (Janlar Pashe Adda)
 *   - ta: ரயில் ஜன்னல் கதைகள் (Rail Jannal Kathaigal)
 *   - kn: ಮೈಸೂರಿನ ಹಾದಿ (Mysurina Haadi)
 *   - hi: Har Dibbe Mein
 *
 * Zero copyrighted lyrics. Every word bridges straight into:
 *   1. Tap-to-Crack (`Sarvi क→A` + slow `Bulbul` voice + `sarvam-105b` cultural soul)
 *   2. Complete-the-Verse (cloze active recall via pill OR live `Saaras STT` speech)
 *   3. 3-Tier Vinyl Mastery (Fogged -> Mist -> Crystal Glass -> permanent FM Radio unlock!)
 */

import type { LangCode } from '../../shared/contracts';
import type { RadioStationId } from '../audio/radio';

export interface KhidkiWordToken {
  word: string;
  rom: string;
  gloss: string;
  cultureHint: string;
}

export interface KhidkiLyricLine {
  t: number;
  native: string;
  rom: string;
  gloss: string;
  /** Words highlighted with dew tint on the window glass — tappable to crack & hear! */
  tokens?: KhidkiWordToken[];
}

export interface KhidkiClozePrompt {
  id: string;
  before: string;
  answerNative: string;
  answerRom: string;
  answerGloss: string;
  after: string;
  options: Array<{ native: string; rom: string; gloss: string }>;
  acceptedSpeech: string[];
  teaseIfWrong: string;
}

export interface KhidkiSongPack {
  id: RadioStationId;
  lang: LangCode;
  languageName: string;
  nativeLanguage: string;
  titleNative: string;
  titleRom: string;
  titleEnglish: string;
  audioUrl: string;
  sceneryImage: string;
  sceneryKind: 'rain' | 'mustard' | 'golden' | 'palm' | 'mist' | 'dawn';
  accent: string;
  glassTint: string;
  coachAffinity: 'A1' | 'B2' | 'S2' | 'D1' | 'PC';
  companionName: string;
  companionSprite: string;
  companionRole: string;
  sampleQuestion: string;
  /** Words the player can use in real coach conversation to earn Tier 3 (Crystal Glass)! */
  applyKeywords: string[];
  /** Authentic cultural intro shown right when the shutter rolls down */
  moodLine: string;
  lyrics: KhidkiLyricLine[];
  cloze: KhidkiClozePrompt[];
}

export const KHIDKI_SONGS: Record<RadioStationId, KhidkiSongPack> = {
  mr: {
    id: 'mr',
    lang: 'mr-IN',
    languageName: 'Marathi',
    nativeLanguage: 'मराठी',
    titleNative: 'सह्याद्रीचा देखणा घाट',
    titleRom: 'Sahyadricha Dekhna Ghat',
    titleEnglish: 'Scenic Sahyadri Ghats',
    audioUrl: '/audio/radio/mr.mp3',
    sceneryImage: '/khidki/mr.jpg',
    sceneryKind: 'rain',
    accent: '#d99e26',
    glassTint: 'rgba(195, 224, 218, 0.24)',
    coachAffinity: 'B2',
    companionName: 'Babu Bhaiya',
    companionSprite: '/sprites/meme_babubhaiya.png',
    companionRole: 'Marathi / Mumbai Comedy Uncle',
    sampleQuestion: 'Why is vada pav and chai such an emotion on rainy Maharashtra trains?',
    applyKeywords: ['वडापाव', 'vada pav', 'चहा', 'chaha', 'खिडकी', 'khidki', 'पाऊस', 'ghat', 'घाट'],
    moodLine: 'Monsoon mist clings to the Sahyadri hills — wipe the glass to roll down the shutter.',
    lyrics: [
      {
        t: 18,
        native: 'खिडकीत बसून मी पाहतो आहे बाहेर',
        rom: 'Khidkit basun mi pahto ahe baher',
        gloss: 'Sitting by the window, I look outside',
        tokens: [
          { word: 'खिडकीत', rom: 'khidkit', gloss: 'by the window', cultureHint: 'Window seat is sacred territory on Mumbai–Pune trains — claimed 20 minutes before departure!' },
          { word: 'बाहेर', rom: 'baher', gloss: 'outside', cultureHint: 'Used everywhere in daily Marathi: "Baher paaus ahe" (it is raining outside).' },
        ],
      },
      {
        t: 23,
        native: 'हिरवेगार डोंगर आणि हा गारवा सुंदर',
        rom: 'Hirvegar dongar ani ha garva sundar',
        gloss: 'Lush emerald hills and this lovely cool breeze',
        tokens: [
          { word: 'हिरवेगार', rom: 'hirvegar', gloss: 'deep lush green', cultureHint: 'The "-gar" suffix supercharges colors in Marathi — not just green, Monsoon-soaked emerald green!' },
          { word: 'डोंगर', rom: 'dongar', gloss: 'hills / mountains', cultureHint: 'The Western Ghats around Lonavala & Khandala turn into waterfall walls every July.' },
          { word: 'गारवा', rom: 'garva', gloss: 'cool breeze', cultureHint: 'A poetic Marathi word for that sweet chill right after rain hits warm earth.' },
        ],
      },
      {
        t: 28,
        native: 'धुक्यात हरवली आहे सह्याद्रीची ही वाट',
        rom: 'Dhukyat harvali ahe Sahyadrichi hi vaat',
        gloss: 'Lost in the fog is this Sahyadri mountain trail',
        tokens: [
          { word: 'धुक्यात', rom: 'dhukyat', gloss: 'in the fog', cultureHint: 'Locomotives slow to a crawl as fog hides the viaduct arches.' },
          { word: 'वाट', rom: 'vaat', gloss: 'path / road', cultureHint: 'Also used in "vaat baghne" — warmly waiting for someone.' },
        ],
      },
      {
        t: 39,
        native: 'गरम चहाचा कप आणि हातात वडापाव',
        rom: 'Garam chahacha cup ani hatat vada pav',
        gloss: 'A cup of hot chai and vada pav in hand',
        tokens: [
          { word: 'चहा', rom: 'chaha', gloss: 'tea / chai', cultureHint: 'Marathi calls it "chaha" — order "Ek cutting chaha" for a half-glass burst of ginger joy.' },
          { word: 'वडापाव', rom: 'vada pav', gloss: 'spiced potato fritter bun', cultureHint: 'Karjat station vada pav is legendary — travelers lean out doors before the train even stops!' },
        ],
      },
      {
        t: 49,
        native: 'पावसाच्या थेंबांनी काच आहे भिजली',
        rom: 'Pavsachya thembani kaach ahe bhijli',
        gloss: 'Raindrops have drenched the windowpane',
        tokens: [
          { word: 'पाऊस', rom: 'paaus', gloss: 'rain', cultureHint: 'Maharashtra celebrates monsoon with songs, bhajis, and long train trips through tunnels.' },
          { word: 'थेंब', rom: 'themb', gloss: 'raindrop', cultureHint: 'One of Marathi’s softest poetic words — "themb-themb" describes steady gentle rain.' },
        ],
      },
      {
        t: 58,
        native: 'झुळझुळ वाहते ही सुंदर गाणी',
        rom: 'Jhul-jhul vahte hi sundar gaani',
        gloss: 'These lovely melodies flow like a gentle brook',
        tokens: [
          { word: 'झुळझुळ', rom: 'jhul-jhul', gloss: 'gentle rippling flow', cultureHint: 'Classic Marathi sound-word (onomatopoeia) for mountain streams and breezy songs.' },
          { word: 'गाणी', rom: 'gaani', gloss: 'songs', cultureHint: 'From Old Marathi poetry to modern film tunes — trains always turn into sing-alongs.' },
        ],
      },
    ],
    cloze: [
      {
        id: 'mr-1',
        before: 'गरम चहाचा कप आणि हातात ',
        answerNative: 'वडापाव',
        answerRom: 'vada pav',
        answerGloss: 'spiced potato bun',
        after: '!',
        options: [
          { native: 'वडापाव', rom: 'vada pav', gloss: 'spiced potato bun' },
          { native: 'डोंगर', rom: 'dongar', gloss: 'mountain' },
          { native: 'धुक्यात', rom: 'dhukyat', gloss: 'in the fog' },
        ],
        acceptedSpeech: ['vada pav', 'wadapav', 'वडापाव', 'vadapav', 'wada'],
        teaseIfWrong: 'Arre baba! Mountain in your hand? Train stops at Karjat for Vada Pav, not boulders!',
      },
      {
        id: 'mr-2',
        before: 'हिरवेगार ',
        answerNative: 'डोंगर',
        answerRom: 'dongar',
        answerGloss: 'hills',
        after: ' आणि हा गारवा सुंदर',
        options: [
          { native: 'डोंगर', rom: 'dongar', gloss: 'hills' },
          { native: 'चहा', rom: 'chaha', gloss: 'tea' },
          { native: 'काच', rom: 'kaach', gloss: 'window glass' },
        ],
        acceptedSpeech: ['dongar', 'डोंगर', 'hills'],
        teaseIfWrong: 'Aiyo, green tea can’t surround a railway viaduct — "dongar" means emerald hills!',
      },
      {
        id: 'mr-3',
        before: '',
        answerNative: 'खिडकीत',
        answerRom: 'khidkit',
        answerGloss: 'by the window',
        after: ' बसून मी पाहतो आहे बाहेर',
        options: [
          { native: 'खिडकीत', rom: 'khidkit', gloss: 'by the window' },
          { native: 'पाऊस', rom: 'paaus', gloss: 'rain' },
          { native: 'गाणी', rom: 'gaani', gloss: 'songs' },
        ],
        acceptedSpeech: ['khidkit', 'khidki', 'खिडकीत', 'खिडकी'],
        teaseIfWrong: 'You can’t sit inside a song, re! "Khidkit" is the sacred window seat!',
      },
    ],
  },

  pa: {
    id: 'pa',
    lang: 'pa-IN',
    languageName: 'Punjabi',
    nativeLanguage: 'ਪੰਜਾਬੀ',
    titleNative: 'ਗਰਮ ਪਰਾਂਠੇ ਤੇ ਯਾਰ',
    titleRom: 'Garam Parathe Te Yaar',
    titleEnglish: 'Hot Parathas & Friends',
    audioUrl: '/audio/radio/pa.mp3',
    sceneryImage: '/khidki/pa.jpg',
    sceneryKind: 'mustard',
    accent: '#e05a2b',
    glassTint: 'rgba(255, 224, 150, 0.22)',
    coachAffinity: 'D1',
    companionName: 'Land Kara De',
    companionSprite: '/sprites/meme_landkarade.png',
    companionRole: 'Dramatic Punjabi Traveler',
    sampleQuestion: 'What does "Mitran di mehfil" feel like on a Punjab morning train?',
    applyKeywords: ['ਪਰਾਂਠੇ', 'parathe', 'paratha', 'ਲੱਸੀ', 'lassi', 'ਯਾਰ', 'yaar', 'ਮਿੱਤਰ', 'chah', 'ਚਾਹ'],
    moodLine: 'Endless golden mustard blooms — drag the shutter down to let the bhangra dhol in!',
    lyrics: [
      {
        t: 5,
        native: 'ਆਜੋ ਬਈ ਯਾਰ ਮੇਰੇ ਸਾਰੇ ਨੇੜੇ ਲਾਲੀ ਓਏ',
        rom: 'Aajo bai yaar mere saare nede laali oye',
        gloss: 'Come close all my friends, gather right here!',
        tokens: [
          { word: 'ਯਾਰ', rom: 'yaar', gloss: 'dear friend / buddy', cultureHint: 'In Punjab, "yaar" is brotherhood — you meet strangers at Amritsar and become family by Ambala.' },
          { word: 'ਆਜੋ', rom: 'aajo', gloss: 'come on over', cultureHint: 'Warm, unstoppably inviting Punjabi shorthand for "aa jaao".' },
        ],
      },
      {
        t: 18,
        native: 'ਗੱਡੀ ਸਾਡੀ ਤੇਜ਼ ਚੱਲੇ ਪਿੱਛੇ ਛੱਡੇ ਸਾਰੇ ਰਾਹ ਓਏ',
        rom: 'Gaddi saadi tez challe piche chhadde saare raah oye',
        gloss: 'Our train races fast, leaving every road behind',
        tokens: [
          { word: 'ਗੱਡੀ', rom: 'gaddi', gloss: 'train / vehicle', cultureHint: 'Used joyfully for both Royal Express trains and village tractors!' },
          { word: 'ਰਾਹ', rom: 'raah', gloss: 'roads / paths', cultureHint: 'Shows up constantly in Punjabi folk songs about journeys home.' },
        ],
      },
      {
        t: 29,
        native: 'ਸਰਸੋਂ ਦੇ ਫੁੱਲ ਖਿਲੇ ਜਿਵੇਂ ਸੋਨਾ ਵਰਸਿਆ ਹੋਏ',
        rom: 'Sarson de phull khille jivein sona varsya hoye',
        gloss: 'Mustard flowers bloom as if gold rained from the sky',
        tokens: [
          { word: 'ਸਰਸੋਂ', rom: 'sarson', gloss: 'mustard', cultureHint: 'Winter train rides across Punjab glow pure neon yellow with blooming sarson fields.' },
          { word: 'ਸੋਨਾ', rom: 'sona', gloss: 'gold', cultureHint: 'Also used affectionately — "sohna" means lovely/handsome!' },
        ],
      },
      {
        t: 35,
        native: 'ਮਿੱਤਰਾਂ ਦੀ ਮਹਿਫਿਲ ਵਿੱਚ ਰੰਗ ਨਵਾਂ ਆਇਆ ਓਏ',
        rom: 'Mitran di mehfil vich rang nava aaya oye',
        gloss: 'A fresh splash of joy fills the friends’ gathering',
        tokens: [
          { word: 'ਮਹਿਫਿਲ', rom: 'mehfil', gloss: 'lively gathering', cultureHint: 'Two minutes after tiffin opens in Punjab, a sleeper bay officially becomes a mehfil.' },
          { word: 'ਰੰਗ', rom: 'rang', gloss: 'color / vibe', cultureHint: '"Rang laana" means bringing the whole room alive!' },
        ],
      },
      {
        t: 49,
        native: 'ਗਰਮ ਪਰਾਂਠੇ ਠੰਡੀ ਲੱਸੀ ਸਾਡੀ ਟੋਲੀ ਨੇ',
        rom: 'Garam parathe thandi lassi saadi toli ne',
        gloss: 'Hot parathas & chilled lassi for our whole gang!',
        tokens: [
          { word: 'ਪਰਾਂਠੇ', rom: 'parathe', gloss: 'stuffed flatbreads', cultureHint: 'Layered with white butter and packed in steel dabbas — enough to feed the whole coach!' },
          { word: 'ਲੱਸੀ', rom: 'lassi', gloss: 'churned yogurt drink', cultureHint: 'Tall brass glasses topped with thick malai — the ultimate antidote to long afternoons.' },
        ],
      },
      {
        t: 54,
        native: 'ਖੁਸ਼ੀਆਂ ਦੇ ਗੀਤ ਸਿਖਾਏ ਸਾਡੀ ਭੋਲੀ ਬੋਲੀ ਨੇ',
        rom: 'Khushiyan de geet sikhaaye saadi bholi boli ne',
        gloss: 'Our sweet honest tongue taught us songs of joy',
        tokens: [
          { word: 'ਖੁਸ਼ੀਆਂ', rom: 'khushiyan', gloss: 'joys / happiness', cultureHint: 'Plural happiness — Punjabi never celebrates in small portions!' },
          { word: 'ਬੋਲੀ', rom: 'boli', gloss: 'language / folk couplet', cultureHint: 'Short rhyming folk "boliyan" are shouted out between dhol beats at weddings & trains.' },
        ],
      },
    ],
    cloze: [
      {
        id: 'pa-1',
        before: 'ਗਰਮ ਪਰਾਂਠੇ, ਠੰਡੀ ',
        answerNative: 'ਲੱਸੀ',
        answerRom: 'lassi',
        answerGloss: 'chilled yogurt drink',
        after: ' ਸਾਡੀ ਟੋਲੀ ਨੇ',
        options: [
          { native: 'ਲੱਸੀ', rom: 'lassi', gloss: 'chilled yogurt drink' },
          { native: 'ਗੱਡੀ', rom: 'gaddi', gloss: 'train' },
          { native: 'ਸੋਨਾ', rom: 'sona', gloss: 'gold' },
        ],
        acceptedSpeech: ['lassi', 'ਲੱਸੀ', 'thandi lassi'],
        teaseIfWrong: 'Bhai land kara de! Eating hot parathas without chilled "lassi" is practically illegal!',
      },
      {
        id: 'pa-2',
        before: '',
        answerNative: 'ਸਰਸੋਂ',
        answerRom: 'sarson',
        answerGloss: 'mustard',
        after: ' ਦੇ ਫੁੱਲ ਖਿਲੇ ਜਿਵੇਂ ਸੋਨਾ ਵਰਸਿਆ ਹੋਏ',
        options: [
          { native: 'ਸਰਸੋਂ', rom: 'sarson', gloss: 'mustard' },
          { native: 'ਮਹਿਫਿਲ', rom: 'mehfil', gloss: 'gathering' },
          { native: 'ਖੁਸ਼ੀਆਂ', rom: 'khushiyan', gloss: 'joys' },
        ],
        acceptedSpeech: ['sarson', 'sarso', 'ਸਰਸੋਂ'],
        teaseIfWrong: 'Oye yaar, look outside the window — that golden yellow ocean is "sarson"!',
      },
      {
        id: 'pa-3',
        before: '',
        answerNative: 'ਮਿੱਤਰਾਂ',
        answerRom: 'mitran',
        answerGloss: 'friends',
        after: ' ਦੀ ਮਹਿਫਿਲ ਵਿੱਚ ਰੰਗ ਨਵਾਂ ਆਇਆ ਓਏ',
        options: [
          { native: 'ਮਿੱਤਰਾਂ', rom: 'mitran', gloss: 'friends' },
          { native: 'ਰਾਹ', rom: 'raah', gloss: 'road' },
          { native: 'ਬੋਲੀ', rom: 'boli', gloss: 'couplet' },
        ],
        acceptedSpeech: ['mitran', 'mitra', 'ਮਿੱਤਰਾਂ', 'yaar'],
        teaseIfWrong: 'No friends, no mehfil! "Mitran" means your buddies who bring the dabba!',
      },
    ],
  },

  bn: {
    id: 'bn',
    lang: 'bn-IN',
    languageName: 'Bengali',
    nativeLanguage: 'বাংলা',
    titleNative: 'জানলার পাশে আড্ডা',
    titleRom: 'Janlar Pashe Adda',
    titleEnglish: 'Adda by the Window',
    audioUrl: '/audio/radio/bn.mp3',
    sceneryImage: '/khidki/bn.jpg',
    sceneryKind: 'golden',
    accent: '#7a3f8c',
    glassTint: 'rgba(248, 212, 178, 0.24)',
    coachAffinity: 'A1',
    companionName: 'Adda Dada',
    companionSprite: '/sprites/meme_addadada.png',
    companionRole: 'Bengali Intellectual & Debate Champion',
    sampleQuestion: 'What makes Bengali "adda" different from ordinary small talk?',
    applyKeywords: ['আড্ডা', 'adda', 'গল্প', 'golpo', 'চা', 'cha', 'জানলা', 'janla', 'নমস্কার'],
    moodLine: 'Golden afternoon sunlight rests on the paddy — roll down the glass for warm adda.',
    lyrics: [
      {
        t: 15,
        native: 'বিকেল বেলার সোনা রোদটি জানালা ঘেঁষে পৌঁছোয়',
        rom: 'Bikel belar shona rodti janala gheshe pochhe',
        gloss: 'The golden afternoon sun brushes past the window',
        tokens: [
          { word: 'সোনা রোদ', rom: 'shona rod', gloss: 'golden sunlight', cultureHint: 'Classic Bengali poetic imagery — afternoon light is treated like a quiet companion.' },
          { word: 'জানালা', rom: 'janala', gloss: 'window', cultureHint: 'Every Tagore song & train poem seems to begin beside a "janala".' },
        ],
      },
      {
        t: 26,
        native: 'একলা বসার জানলা ধারটি গল্প সাজায় মনে',
        rom: 'Ekla boshar janla dharti golpo sajaye mone',
        gloss: 'Sitting alone by the window weaves stories in the mind',
        tokens: [
          { word: 'গল্প', rom: 'golpo', gloss: 'story', cultureHint: 'Bengalis trade "golpo" like treasure — every station has a book waiting to be told.' },
          { word: 'মন', rom: 'mon', gloss: 'heart / mind', cultureHint: 'Central word in Bengali: "mon bhalo nei" (my heart feels low) or "mon khush".' },
        ],
      },
      {
        t: 36,
        native: 'ভাজের চায়ে চুমুক দিয়ে আর গল্প জমে ওঠে',
        rom: 'Bhajer chaye chumuk diye ar golpo jome othe',
        gloss: 'Sipping steaming clay-cup tea, stories come alive',
        tokens: [
          { word: 'চুমুক', rom: 'chumuk', gloss: 'a warm sip', cultureHint: 'In Bengal, tea is served in earthen "bhaar" cups — sip slowly and debate cinema!' },
          { word: 'জমে', rom: 'jome', gloss: 'warms up / clicks', cultureHint: '"Adda jome gelo!" means the conversation just hit magical flow.' },
        ],
      },
      {
        t: 41,
        native: 'আড্ডা হাসির ঝালমুড়িতে আনন্দ সব লুটে',
        rom: 'Adda hashir jhalmurite anondo shob lute',
        gloss: 'In adda, laughter & spicy puffed rice, pure joy overflows',
        tokens: [
          { word: 'আড্ডা', rom: 'adda', gloss: 'soulful banter / debate', cultureHint: 'Un-translatable Bengali art of talking passionately about poetry, cricket, food & life!' },
          { word: 'ঝালমুড়ি', rom: 'jhalmuri', gloss: 'spicy mustard-oil puffed rice', cultureHint: 'Shaken loudly in steel tins up & down every Howrah-bound train.' },
        ],
      },
    ],
    cloze: [
      {
        id: 'bn-1',
        before: '',
        answerNative: 'আড্ডা',
        answerRom: 'adda',
        answerGloss: 'soulful banter',
        after: ' হাসির ঝালমুড়িতে আনন্দ সব লুটে',
        options: [
          { native: 'আড্ডা', rom: 'adda', gloss: 'soulful banter' },
          { native: 'জানালা', rom: 'janala', gloss: 'window' },
          { native: 'সোনা', rom: 'shona', gloss: 'gold' },
        ],
        acceptedSpeech: ['adda', 'আড্ডা'],
        teaseIfWrong: 'Dada raises a finger! A Bengali train without "adda" is just metal rolling on tracks!',
      },
      {
        id: 'bn-2',
        before: 'ভাজের চায়ে চুমুক দিয়ে আর ',
        answerNative: 'গল্প',
        answerRom: 'golpo',
        answerGloss: 'story',
        after: ' জমে ওঠে',
        options: [
          { native: 'গল্প', rom: 'golpo', gloss: 'story' },
          { native: 'মন', rom: 'mon', gloss: 'mind' },
          { native: 'ঝালমুড়ি', rom: 'jhalmuri', gloss: 'spicy puffed rice' },
        ],
        acceptedSpeech: ['golpo', 'গল্প', 'story'],
        teaseIfWrong: 'You sip chai so the "golpo" (story) comes alive, bondhu!',
      },
      {
        id: 'bn-3',
        before: 'আড্ডা হাসির ',
        answerNative: 'ঝালমুড়ি',
        answerRom: 'jhalmuri',
        answerGloss: 'spicy puffed rice',
        after: 'তে আনন্দ সব লুটে',
        options: [
          { native: 'ঝালমুড়ি', rom: 'jhalmuri', gloss: 'spicy puffed rice' },
          { native: 'চুমুক', rom: 'chumuk', gloss: 'sip' },
          { native: 'রোদ', rom: 'rod', gloss: 'sunlight' },
        ],
        acceptedSpeech: ['jhalmuri', 'ঝালমুড়ি', 'muri'],
        teaseIfWrong: 'Hear that tin shaker? That crunchy mustard-oil magic is "jhalmuri"!',
      },
    ],
  },

  ta: {
    id: 'ta',
    lang: 'ta-IN',
    languageName: 'Tamil',
    nativeLanguage: 'தமிழ்',
    titleNative: 'ரயில் ஜன்னல் கதைகள்',
    titleRom: 'Rail Jannal Kathaigal',
    titleEnglish: 'Train Window Stories',
    audioUrl: '/audio/radio/ta.mp3',
    sceneryImage: '/khidki/ta.jpg',
    sceneryKind: 'palm',
    accent: '#2f6f9e',
    glassTint: 'rgba(178, 224, 232, 0.22)',
    coachAffinity: 'S2',
    companionName: 'Contractor Nesamani',
    companionSprite: '/sprites/meme_nesamani.png',
    companionRole: 'Iconic Tamil Comedy Uncle',
    sampleQuestion: 'What is Tamil Nadu’s legendary "Degree Kaapi" and why do trains love it?',
    applyKeywords: ['காபி', 'kaapi', 'ஜன்னல்', 'jannal', 'வணக்கம்', 'vanakkam', 'கதை', 'ஊர்'],
    moodLine: 'Emerald coconut groves race beside temple spires — wipe the sea breeze glass.',
    lyrics: [
      {
        t: 14,
        native: 'பச்சை தென்னை மரங்கள் வரிசையாய் ஓடுதே',
        rom: 'Pachai thennai marangal varisaiyai odudhe',
        gloss: 'Green coconut palm trees race past in neat rows',
        tokens: [
          { word: 'பச்சை', rom: 'pachai', gloss: 'vibrant green', cultureHint: 'South Indian mornings glow emerald with paddy fields and coconut palms.' },
          { word: 'தென்னை', rom: 'thennai', gloss: 'coconut palm', cultureHint: 'Every mile past Madurai & Thanjavur is framed by swaying thennai silhouettes.' },
        ],
      },
      {
        t: 23,
        native: 'கோவில் கோபுரங்கள் மெல்ல மெல்ல மறையுதே',
        rom: 'Kovil gopurangal mella mella maraiyudhe',
        gloss: 'Temple towers slowly fade away in the distance',
        tokens: [
          { word: 'கோவில்', rom: 'kovil', gloss: 'temple', cultureHint: 'Multi-hued Dravidian "gopuram" spires rise above palm lines to greet dawn trains.' },
          { word: 'மெல்ல', rom: 'mella', gloss: 'gently / slowly', cultureHint: 'A famously musical Tamil word — lovely for calming down a rushed moment.' },
        ],
      },
      {
        t: 37,
        native: 'மணக்கும் டிகிரி காபி கையில் இருக்குதே',
        rom: 'Manakkum degree kaapi kaiyil irukkudhe',
        gloss: 'Fragrant degree coffee rests right in my hand',
        tokens: [
          { word: 'டிகிரி காபி', rom: 'degree kaapi', gloss: 'pure frothy filter coffee', cultureHint: 'Called "degree" because pure cow milk passed the lactometer density test! Served in brass davara-tumbler.' },
          { word: 'மணக்கும்', rom: 'manakkum', gloss: 'fragrant / aromatic', cultureHint: 'That unforgettable chicory-roast aroma that wakes up an entire sleeper compartment.' },
        ],
      },
      {
        t: 60,
        native: 'சின்னஞ்சிறு ஊர்கள் மெல்ல கடந்து செல்லுதே',
        rom: 'Sinnanchiru oorgal mella kadandhu selludhe',
        gloss: 'Tiny little villages gently drift behind us',
        tokens: [
          { word: 'சின்னஞ்சிறு', rom: 'sinnanchiru', gloss: 'tiny & precious', cultureHint: 'Reduplicated Tamil affection — sweeter and warmer than plain "chinna" (small).' },
          { word: 'ஊர்கள்', rom: 'oorgal', gloss: 'villages / hometowns', cultureHint: '"Unga oor enna?" (Where is your hometown?) is the warmest Tamil ice-breaker!' },
        ],
      },
    ],
    cloze: [
      {
        id: 'ta-1',
        before: 'மணக்கும் ',
        answerNative: 'டிகிரி காபி',
        answerRom: 'degree kaapi',
        answerGloss: 'pure filter coffee',
        after: ' கையில் இருக்குதே',
        options: [
          { native: 'டிகிரி காபி', rom: 'degree kaapi', gloss: 'pure filter coffee' },
          { native: 'கோவில்', rom: 'kovil', gloss: 'temple' },
          { native: 'ஊர்கள்', rom: 'oorgal', gloss: 'villages' },
        ],
        acceptedSpeech: ['degree kaapi', 'kaapi', 'coffee', 'காபி'],
        teaseIfWrong: 'Ayyo! Nesamani drops his wrench — nobody holds a temple tower in their hand! It’s "degree kaapi"!',
      },
      {
        id: 'ta-2',
        before: '',
        answerNative: 'பச்சை',
        answerRom: 'pachai',
        answerGloss: 'green',
        after: ' தென்னை மரங்கள் வரிசையாய் ஓடுதே',
        options: [
          { native: 'பச்சை', rom: 'pachai', gloss: 'green' },
          { native: 'மெல்ல', rom: 'mella', gloss: 'slowly' },
          { native: 'கதை', rom: 'kathai', gloss: 'story' },
        ],
        acceptedSpeech: ['pachai', 'பச்சை', 'green'],
        teaseIfWrong: 'Look right outside the window! Those coconut palms glow "pachai" green!',
      },
      {
        id: 'ta-3',
        before: '',
        answerNative: 'கோவில்',
        answerRom: 'kovil',
        answerGloss: 'temple',
        after: ' கோபுரங்கள் மெல்ல மெல்ல மறையுதே',
        options: [
          { native: 'கோவில்', rom: 'kovil', gloss: 'temple' },
          { native: 'ஜன்னல்', rom: 'jannal', gloss: 'window' },
          { native: 'காபி', rom: 'kaapi', gloss: 'coffee' },
        ],
        acceptedSpeech: ['kovil', 'கோவில்', 'temple'],
        teaseIfWrong: 'Gopurams crown the "kovil" (temple), not the window!',
      },
    ],
  },

  kn: {
    id: 'kn',
    lang: 'kn-IN',
    languageName: 'Kannada',
    nativeLanguage: 'ಕನ್ನಡ',
    titleNative: 'ಮೈಸೂರಿನ ಹಾದಿ',
    titleRom: 'Mysurina Haadi',
    titleEnglish: 'The Road to Mysuru',
    audioUrl: '/audio/radio/kn.mp3',
    sceneryImage: '/khidki/kn.jpg',
    sceneryKind: 'mist',
    accent: '#3e7a4e',
    glassTint: 'rgba(216, 228, 212, 0.24)',
    coachAffinity: 'S2',
    companionName: 'Peak Bengaluru',
    companionSprite: '/sprites/meme_peakblr.png',
    companionRole: 'Filter Kaapi & Kannada Kaliri Guide',
    sampleQuestion: 'How do locals greet friends softly on the morning Bengaluru–Mysuru express?',
    applyKeywords: ['ಕಾಫಿ', 'kaapi', 'ಕಿಟಕಿ', 'kitaki', 'ನಮಸ್ಕಾರ', 'namaskara', 'ಮೈಸೂರು', 'ಹಾದಿ'],
    moodLine: 'Silver dawn mist drifts past gulmohar trees — roll down the glass for Mysuru morning.',
    lyrics: [
      {
        t: 15,
        native: 'ನಸುಕಿನ ಬೆಳಕು ಚೆಲ್ಲಿತು ಬೆಂಗಳೂರು ನಗರದಲಿ',
        rom: 'Nasukina belaku chellitu Bengaluru nagaradali',
        gloss: 'Early dawn light spills over Bengaluru city',
        tokens: [
          { word: 'ನಸುಕಿನ', rom: 'nasukina', gloss: 'early twilight dawn', cultureHint: 'The beloved 6:00 AM blue-gold moment when the Shatabdi & Kaveri Express roll out.' },
          { word: 'ಬೆಳಕು', rom: 'belaku', gloss: 'soft light', cultureHint: 'Found everywhere in Kannada poetry — warm, hopeful morning light.' },
        ],
      },
      {
        t: 31,
        native: 'ಕಿಟಕಿಯ ಪಕ್ಕದಲ್ಲಿ ಕುಳಿತು ನಾನು ಕಾಯಿದೆ',
        rom: 'Kitakiya pakkadalli kulitu naanu kaayide',
        gloss: 'Sitting beside the window, I waited peacefully',
        tokens: [
          { word: 'ಕಿಟಕಿ', rom: 'kitaki', gloss: 'window', cultureHint: 'Notice how close all Indian languages are! Khidki (HI/MR) ↔ Kitaki (KN)!' },
          { word: 'ಪಕ್ಕದಲ್ಲಿ', rom: 'pakkadalli', gloss: 'right beside', cultureHint: 'Super practical daily Kannada word for directions & autos!' },
        ],
      },
      {
        t: 37,
        native: 'ಮೈಸೂರಿನ ಹಾದಿಯಲ್ಲಿ ಮೌನವಾಗಿ ಸಾಗುವೆ',
        rom: 'Mysurina haadiyalli maunavaagi saaguve',
        gloss: 'On the road to Mysuru, I glide silently onward',
        tokens: [
          { word: 'ಹಾದಿ', rom: 'haadi', gloss: 'road / path', cultureHint: 'The iconic 3-hour ride through Maddur (don’t miss crispy Maddur Vade!) to heritage Mysuru.' },
          { word: 'ಮೌನ', rom: 'mauna', gloss: 'peaceful silence', cultureHint: 'Even on lively Indian trains, dawn window moments feel meditative.' },
        ],
      },
      {
        t: 46,
        native: 'ಕೈಯಲ್ಲಿ ಕಾಫಿಯ ಕಪ್ ಆ ಘಮ ಘಮ ವಾಸನೆ',
        rom: 'Kaiyalli kaapiya cup aa ghama ghama vaasane',
        gloss: 'A cup of coffee in hand, that rich fragrant aroma',
        tokens: [
          { word: 'ಕಾಫಿ', rom: 'kaapi', gloss: 'filter coffee', cultureHint: 'Say "Ondu strong filter kaapi kodi!" to win instant respect anywhere in Karnataka!' },
          { word: 'ಘಮ ಘಮ', rom: 'ghama ghama', gloss: 'rich inviting aroma', cultureHint: 'Joyful Kannada double-word for smells so heavenly they stop you mid-sentence.' },
        ],
      },
    ],
    cloze: [
      {
        id: 'kn-1',
        before: '',
        answerNative: 'ಕಿಟಕಿಯ',
        answerRom: 'kitakiya',
        answerGloss: 'window',
        after: ' ಪಕ್ಕದಲ್ಲಿ ಕುಳಿತು ನಾನು ಕಾಯಿದೆ',
        options: [
          { native: 'ಕಿಟಕಿಯ', rom: 'kitakiya', gloss: 'window' },
          { native: 'ಬೆಳಕು', rom: 'belaku', gloss: 'light' },
          { native: 'ಹಾದಿ', rom: 'haadi', gloss: 'path' },
        ],
        acceptedSpeech: ['kitaki', 'kitakiya', 'ಕಿಟಕಿ', 'window'],
        teaseIfWrong: 'Bro, Peak Bengaluru hint: "khidki" in Hindi becomes "kitaki" in Kannada!',
      },
      {
        id: 'kn-2',
        before: 'ಕೈಯಲ್ಲಿ ',
        answerNative: 'ಕಾಫಿಯ',
        answerRom: 'kaapiya',
        answerGloss: 'coffee',
        after: ' ಕಪ್ ಆ ಘಮ ಘಮ ವಾಸನೆ',
        options: [
          { native: 'ಕಾಫಿಯ', rom: 'kaapiya', gloss: 'coffee' },
          { native: 'ಮೌನ', rom: 'mauna', gloss: 'silence' },
          { native: 'ಬೆಂಗಳೂರು', rom: 'Bengaluru', gloss: 'Bengaluru' },
        ],
        acceptedSpeech: ['kaapi', 'kaapiya', 'coffee', 'ಕಾಫಿ'],
        teaseIfWrong: 'You definitely need one filter "kaapi" before the next standup call, macha!',
      },
      {
        id: 'kn-3',
        before: 'ಆ ',
        answerNative: 'ಘಮ ಘಮ',
        answerRom: 'ghama ghama',
        answerGloss: 'rich aroma',
        after: ' ವಾಸನೆ',
        options: [
          { native: 'ಘಮ ಘಮ', rom: 'ghama ghama', gloss: 'rich aroma' },
          { native: 'ನಸುಕಿನ', rom: 'nasukina', gloss: 'dawn' },
          { native: 'ಪಕ್ಕದಲ್ಲಿ', rom: 'pakkadalli', gloss: 'beside' },
        ],
        acceptedSpeech: ['ghama ghama', 'ghama', 'ಘಮ'],
        teaseIfWrong: 'Close your eyes and sniff that filter roast — "ghama ghama" means pure heaven!',
      },
    ],
  },

  hi: {
    id: 'hi',
    lang: 'hi-IN',
    languageName: 'Hindi',
    nativeLanguage: 'हिन्दी',
    titleNative: 'हर डिब्बे में',
    titleRom: 'Har Dibbe Mein',
    titleEnglish: 'In Every Coach',
    audioUrl: '/audio/radio/hi.mp3',
    sceneryImage: '/opening_seq/hero.jpg',
    sceneryKind: 'dawn',
    accent: '#c93e16',
    glassTint: 'rgba(252, 224, 152, 0.20)',
    coachAffinity: 'PC',
    companionName: 'Binod',
    companionSprite: '/sprites/meme_binod.png',
    companionRole: 'Sharp-Eyed Coach Observer',
    sampleQuestion: 'Why does the song say "Zindagi ek train hai"?',
    applyKeywords: ['डिब्बा', 'dibba', 'ज़बान', 'dildaar', 'मुलाक़ात', 'नमस्ते', 'चाय', 'chai'],
    moodLine: 'The anthem of 12904 Swarna Vana Express — roll down the glass & meet India.',
    lyrics: [
      {
        t: 29,
        native: 'हर डिब्बे में एक नई ही बहार है',
        rom: 'Har dibbe mein ek nayi hi bahaar hai',
        gloss: 'In every coach, there is a brand-new spring',
        tokens: [
          { word: 'डिब्बे', rom: 'dibbe', gloss: 'train coaches', cultureHint: 'Every coach in India holds its own mini-universe — snacks, debates, playlists, and warmth.' },
          { word: 'बहार', rom: 'bahaar', gloss: 'spring / vibrant bloom', cultureHint: 'A poetic Urdu-Hindi word used whenever life bursts into color.' },
        ],
      },
      {
        t: 34,
        native: 'ज़बानें अलग पर दिल वही दिलदार है',
        rom: 'Zabaanein alag par dil wahi dildaar hai',
        gloss: 'Different tongues, yet the same generous heart',
        tokens: [
          { word: 'ज़बानें', rom: 'zabaanein', gloss: 'languages / tongues', cultureHint: 'One journey crosses 5+ languages in a single overnight sleeper ticket.' },
          { word: 'दिलदार', rom: 'dildaar', gloss: 'warm & generous-hearted', cultureHint: 'The timeless compliment for someone who shares their tiffin with a stranger.' },
        ],
      },
      {
        t: 58,
        native: 'ऐसी ही हसीन हर एक मुलाक़ात है',
        rom: 'Aisi hi haseen har ek mulaqaat hai',
        gloss: 'Every single meeting is just this lovely',
        tokens: [
          { word: 'मुलाक़ात', rom: 'mulaqaat', gloss: 'meeting / encounter', cultureHint: 'Train friendships last forever — or spark a story you tell for twenty years.' },
          { word: 'हसीन', rom: 'haseen', gloss: 'beautiful / enchanting', cultureHint: 'Classic cinema & ghazal word adding instant warmth to a compliment.' },
        ],
      },
      {
        t: 91,
        native: 'बंगाली की मिठास या पंजाबी का जोश',
        rom: 'Bengali ki mithaas ya Punjabi ka josh',
        gloss: 'Sweetness of Bengali or energy of Punjabi',
        tokens: [
          { word: 'मिठास', rom: 'mithaas', gloss: 'sweetness', cultureHint: 'Works for sweets (rosogolla!) AND how gently someone speaks.' },
          { word: 'जोश', rom: 'josh', gloss: 'energy / zest', cultureHint: '"Josh kaisa hai?" — how’s the spirit today?' },
        ],
      },
    ],
    cloze: [
      {
        id: 'hi-1',
        before: 'हर ',
        answerNative: 'डिब्बे',
        answerRom: 'dibbe',
        answerGloss: 'coach',
        after: ' में एक नई ही बहार है',
        options: [
          { native: 'डिब्बे', rom: 'dibbe', gloss: 'coach' },
          { native: 'मुलाक़ात', rom: 'mulaqaat', gloss: 'meeting' },
          { native: 'जोश', rom: 'josh', gloss: 'energy' },
        ],
        acceptedSpeech: ['dibbe', 'dibba', 'डिब्बे', 'डिब्बा'],
        teaseIfWrong: 'Dekh raha hai Binod? The word for train coach is "dibba" / "dibbe"!',
      },
      {
        id: 'hi-2',
        before: 'ज़बानें अलग पर दिल वही ',
        answerNative: 'दिलदार',
        answerRom: 'dildaar',
        answerGloss: 'warm-hearted',
        after: ' है',
        options: [
          { native: 'दिलदार', rom: 'dildaar', gloss: 'warm-hearted' },
          { native: 'मिठास', rom: 'mithaas', gloss: 'sweetness' },
          { native: 'बहार', rom: 'bahaar', gloss: 'spring' },
        ],
        acceptedSpeech: ['dildaar', 'दिलदार', 'dil'],
        teaseIfWrong: 'Big heart, warm tiffin — that’s "dildaar"!',
      },
      {
        id: 'hi-3',
        before: 'बंगाली की मिठास या पंजाबी का ',
        answerNative: 'जोश',
        answerRom: 'josh',
        answerGloss: 'energy / zest',
        after: '!',
        options: [
          { native: 'जोश', rom: 'josh', gloss: 'energy / zest' },
          { native: 'हसीन', rom: 'haseen', gloss: 'lovely' },
          { native: 'ज़बानें', rom: 'zabaanein', gloss: 'languages' },
        ],
        acceptedSpeech: ['josh', 'जोश'],
        teaseIfWrong: 'Bhangra dhol hits high "josh" — full spirit!',
      },
    ],
  },
};

export const KHIDKI_ORDER: readonly RadioStationId[] = ['mr', 'pa', 'bn', 'ta', 'kn', 'hi'];

/** Map any coach + route into its default iconic Window Seat song */
export function khidkiSongForRouteOrCoach(routeId?: string, coach?: string): RadioStationId {
  const r = (routeId || '').toLowerCase();
  if (coach === 'A1') return 'bn';
  if (coach === 'B2') return 'mr';
  if (coach === 'D1') return 'pa';
  if (coach === 'PC') return 'hi';
  if (r.includes('tamil') || r.includes('madras') || r.includes('ta')) return 'ta';
  if (r.includes('deccan') || r.includes('marathi') || r.includes('mr')) return 'mr';
  if (r.includes('bengal') || r.includes('howrah') || r.includes('bn')) return 'bn';
  if (r.includes('punjab') || r.includes('pa')) return 'pa';
  if (r.includes('kaveri') || r.includes('kannada') || r.includes('kn')) return 'kn';
  return 'kn';
}

// ---------------------------------------------------------------------------
// Persistent 3-Tier Vinyl Mastery (Fogged -> Mist -> Crystal Glass!)
// ---------------------------------------------------------------------------

export type KhidkiTier = 'fogged' | 'mist' | 'crystal';

export interface KhidkiSongProgress {
  tappedWords: string[];
  solvedClozeIds: string[];
  appliedInDialogue: boolean;
  verseEarned?: string;
}

export interface KhidkiProgressMap {
  version: 1;
  songs: Partial<Record<RadioStationId, KhidkiSongProgress>>;
}

const KHIDKI_STORAGE_KEY = 'sve_khidki_progress_v1';

export function loadKhidkiProgress(): KhidkiProgressMap {
  try {
    const raw = localStorage.getItem(KHIDKI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KhidkiProgressMap;
      if (parsed && parsed.version === 1 && parsed.songs) return parsed;
    }
  } catch { /* ignore */ }
  return { version: 1, songs: {} };
}

export function saveKhidkiProgress(map: KhidkiProgressMap): void {
  try {
    localStorage.setItem(KHIDKI_STORAGE_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

export function getSongProgress(map: KhidkiProgressMap, id: RadioStationId): KhidkiSongProgress {
  const cur = map.songs[id];
  return {
    tappedWords: cur?.tappedWords ? [...cur.tappedWords] : [],
    solvedClozeIds: cur?.solvedClozeIds ? [...cur.solvedClozeIds] : [],
    appliedInDialogue: !!cur?.appliedInDialogue,
    verseEarned: cur?.verseEarned,
  };
}

export function computeKhidkiTier(p: KhidkiSongProgress): KhidkiTier {
  if (p.appliedInDialogue && p.solvedClozeIds.length >= 1) return 'crystal';
  if (p.tappedWords.length >= 2 && p.solvedClozeIds.length >= 1) return 'mist';
  return 'fogged';
}

export function checkDialogueAppliesKhidkiWord(
  map: KhidkiProgressMap,
  playerText: string,
): RadioStationId | null {
  const lower = (playerText || '').toLowerCase().trim();
  if (!lower) return null;
  for (const id of KHIDKI_ORDER) {
    const prog = getSongProgress(map, id);
    if (prog.appliedInDialogue) continue;
    if (prog.tappedWords.length === 0 && prog.solvedClozeIds.length === 0) continue;
    const pack = KHIDKI_SONGS[id];
    const hit = pack.applyKeywords.some((kw) => lower.includes(kw.toLowerCase()));
    if (hit) {
      map.songs[id] = { ...prog, appliedInDialogue: true };
      saveKhidkiProgress(map);
      return id;
    }
  }
  return null;
}
