/**
 * Spider-Verse Paper-Cut Sketchbook Opening Cutscene
 * Synced beat-by-beat to `/audio/radio/hi.mp3` ("Har Dibbe Mein", 00:00 → 02:58).
 *
 * Craft highlights:
 * - Physical cream kraft sketchbook spread with brass spiral spine & 3D page-turn flips
 * - Torn-paper comic cutouts, masking-tape strips, Ben-Day halftone dots, riso ink grain
 * - 12fps "animated on twos" stepped wobble on character cutouts (`sve-sp-boil`)
 * - Auto-probes optional `/images/opening-hero.png` & `/video/opening.mp4` seamlessly
 * - Reuses `/audio/radio/hi.mp3` directly (zero duplicate 4.3 MB audio bloat)
 * - Full lyric-synced caption ribbon + interactive scrubber + click-to-jump page ticks
 * - Graceful autoplay handling: tactile "▶ OPEN & PLAY SONG" cover stamp unlocks audio cleanly
 */

export interface OpeningCutsceneOptions {
  onStartBoard: () => void;
  onOpenByok?: () => void;
}

interface LyricCue {
  t: number; // seconds
  line: string;
  gloss?: string;
}

interface StickerItem {
  src: string;
  alt: string;
  stamp?: string;
  rot: number;
  h: number;
  delay: number;
  accent?: string;
}

type PageKind =
  | 'cover'
  | 'door'
  | 'souls'
  | 'chorus'
  | 'coaches'
  | 'sarvi'
  | 'memes'
  | 'celebrate'
  | 'goals'
  | 'outro';

interface StoryPage {
  id: PageKind;
  startSec: number;
  endSec: number;
  folio: string;
  chapter: string;
  kicker: string;
  title: string;
  subtitle: string;
  accent: string;
  paperTint: string;
  stamp: string;
  marginNote: string;
  stickers: StickerItem[];
  burstText?: string;
}

const SONG_URL = '/audio/radio/hi.mp3';
const SONG_DURATION_FALLBACK = 178; // 02:58

const LYRIC_CUES: readonly LyricCue[] = [
  { t: 0, line: '♪ Acoustic guitar, bansuri flute & distant rail chug…', gloss: 'Har Dibbe Mein · Original Soundtrack' },
  { t: 18, line: 'Amit slides the door as the stations fly by' },
  { t: 25, line: 'Bogie after bogie under the wide blue sky' },
  { t: 29, line: 'Har dibbe mein ek nayi hi bahaar hai', gloss: 'In every coach, there is a brand-new spring' },
  { t: 34, line: 'Zabaanein alag par dil wahi dildaar hai', gloss: 'Different tongues, yet the same warm-hearted soul' },
  { t: 41, line: 'He picks up a word and he lets it just ring' },
  { t: 45, line: 'To the tune that the iron and the steel tracks sing' },
  { t: 49, line: 'Suno ye kahaani, to the click and the clack!', gloss: 'Listen to this story…' },
  { t: 54, line: 'We are learning the worlds on this endless track' },
  { t: 58, line: 'Aisi hi haseen har ek mulaqaat hai', gloss: 'Every single meeting is just this lovely' },
  { t: 62, line: 'Zindagi ek train hai aur yehi uski baat hai', gloss: 'Life is a train, and that is its magic' },
  { t: 68, line: 'Yeah this is the way that we learn and we flow' },
  { t: 74, line: 'In the heart of the journey we continue to grow' },
  { t: 82, line: 'Passing the fields of gold in the sun' },
  { t: 86, line: 'A new dialect and the game has begun' },
  { t: 91, line: 'Bengali ki mithaas ya Punjabi ka josh!', gloss: 'Sweetness of Bengali or energy of Punjabi!' },
  { t: 98, line: 'Har ek lafz mein Amit kho gaya behosh', gloss: 'Lost in wonder in every single word' },
  { t: 106, line: 'He makes a connection, a nod and a smile' },
  { t: 110, line: 'Walking down the corridor for many a mile' },
  { t: 113, line: 'Suno ye kahaani, to the click and the clack!' },
  { t: 119, line: 'We are learning the worlds on this endless track' },
  { t: 123, line: 'Aisi hi haseen har ek mulaqaat hai' },
  { t: 128, line: 'Zindagi ek train hai aur yehi uski baat hai' },
  { t: 133, line: 'This is the way that we learn and we flow — whoa-oh-oh!' },
  { t: 144, line: '♪ Bansuri flute & guitar bridge · Explore every coach ♪', gloss: 'Crack scripts · Battle Legends · Become Apna' },
  { t: 162, line: 'Amit gets ready to step off the train' },
  { t: 166, line: 'With a whole new world inside his brain' },
  { t: 169, line: 'Suno ye kahaani, let it echo and ring…' },
  { t: 173, line: 'To the tune that the iron tracks always sing. ♪' },
];

const PAGES: readonly StoryPage[] = [
  {
    id: 'cover',
    startSec: 0,
    endSec: 18,
    folio: 'COVER',
    chapter: '12904 · SWARNA VANA EXPRESS',
    kicker: 'SARVAM HACKATHON · TRACK 04 · #NEWLEARNER',
    title: 'Har Dibbe Mein',
    subtitle: 'A living paper-cut comic journey where Amit learns eleven Indian languages — one coach, one meme, one cup of chai at a time.',
    accent: '#c93e16',
    paperTint: '#f5ebd3',
    stamp: 'PLATFORM 1 · 06:15 AM',
    marginNote: 'Volume I · Turn up your speakers!',
    stickers: [
      { src: '/sprites/amit_right_a.png', alt: 'Amit', rot: -3, h: 205, delay: 0.05 },
      { src: '/sprites/chai_right_a.png', alt: 'Chai Wallah', rot: 4, h: 175, delay: 0.18 },
    ],
  },
  {
    id: 'door',
    startSec: 18,
    endSec: 34,
    folio: '01 / 09',
    chapter: 'VERSE 1 · THE OPEN DOOR',
    kicker: '00:18 · AMIT SLIDES THE DOOR',
    title: 'Every Coach Is a Brand-New Spring',
    subtitle: 'No flashcard drills. No silent streak guilt. Slide open the steel bogie door and step straight into India’s loudest, warmest classroom.',
    accent: '#1a6b65',
    paperTint: '#f4e9cf',
    stamp: 'HAR DIBBE MEIN',
    marginNote: '“Har dibbe mein ek nayi hi bahaar hai!”',
    burstText: 'WHOOSH!',
    stickers: [
      { src: '/sprites/amit_right_b.png', alt: 'Amit stepping in', stamp: 'TICKETLESS', rot: -4, h: 215, delay: 0.05, accent: '#e05a2b' },
      { src: '/sprites/kids_window_duo.png', alt: 'Kids by the window', stamp: 'WINDOW SEAT', rot: 3, h: 170, delay: 0.22, accent: '#1a6b65' },
    ],
  },
  {
    id: 'souls',
    startSec: 34,
    endSec: 49,
    folio: '02 / 09',
    chapter: 'VERSE 1 · ONE WARM HEART',
    kicker: '00:34 · ZABAANEIN ALAG',
    title: 'Different Tongues. Same Dildaar Soul.',
    subtitle: 'Grandmother Ajji waves her tiffin. Families share lunch. Chai Wallah sings across the aisle. Overheard words float behind foggy glass waiting to be decoded.',
    accent: '#c87d1a',
    paperTint: '#f7edd5',
    stamp: '11 SCRIPTS ALIVE',
    marginNote: 'Tap any word to hear real Bulbul voices!',
    stickers: [
      { src: '/sprites/ajji_seated.png', alt: 'Grandmother Ajji', stamp: 'TIFFIN PRO', rot: -5, h: 180, delay: 0.05, accent: '#2b7a3d' },
      { src: '/sprites/family_parents_kid.png', alt: 'Family traveling', stamp: 'BAY 24', rot: 2, h: 172, delay: 0.16, accent: '#c93e16' },
      { src: '/sprites/chai_right_b.png', alt: 'Chai Wallah', stamp: '₹15 CHAI', rot: 5, h: 178, delay: 0.28, accent: '#b86e0c' },
    ],
  },
  {
    id: 'chorus',
    startSec: 49,
    endSec: 58,
    folio: '03 / 09',
    chapter: 'CHORUS DROP · CLICK & CLACK',
    kicker: '00:49 · SUNO YE KAHAANI',
    title: 'Learn to the Click & the Clack!',
    subtitle: 'Card squads challenge your rhythm. Backpackers strum chords. Vendors tease your pronunciation. Every single conversation is live AI — zero scripts repeating.',
    accent: '#d63317',
    paperTint: '#fae8c8',
    stamp: 'CHORUS DROP!',
    marginNote: '♫ Animated on twos — feel the beat!',
    burstText: 'CLICK! CLACK!',
    stickers: [
      { src: '/sprites/card_squad.png', alt: 'Card squad', stamp: 'ADDA', rot: -3, h: 165, delay: 0.04, accent: '#d63317' },
      { src: '/sprites/guitar_backpacker.png', alt: 'Guitar backpacker', stamp: 'ANTAKSHARI', rot: 4, h: 180, delay: 0.15, accent: '#1a6b65' },
      { src: '/sprites/jhalmuri_seller.png', alt: 'Jhalmuri seller', stamp: 'TEEKHA!', rot: -5, h: 175, delay: 0.26, accent: '#c87d1a' },
    ],
  },
  {
    id: 'coaches',
    startSec: 58,
    endSec: 68,
    folio: '04 / 09',
    chapter: 'CHORUS · ZINDAGI EK TRAIN HAI',
    kicker: '00:58 · 5760 PX · 5 COACHES',
    title: 'One Rolling Express Across India',
    subtitle: 'Walk freely from AC First Class to the roaring Pantry Car. Every compartment has its own regional vibe, ambient chatter, and gossipy regulars.',
    accent: '#183a59',
    paperTint: '#efe6cf',
    stamp: '40 TRAVELERS',
    marginNote: 'Hold Space anywhere to talk in voice!',
    stickers: [
      { src: '/sprites/sardarji_seated.png', alt: 'Sardarji', rot: -2, h: 138, delay: 0.05 },
      { src: '/sprites/tolly_buff.png', alt: 'Tollywood buff', rot: 2, h: 138, delay: 0.12 },
      { src: '/sprites/bengali_didi.png', alt: 'Bengali Didi', rot: -3, h: 138, delay: 0.19 },
      { src: '/sprites/head_cook.png', alt: 'Head Cook', rot: 3, h: 138, delay: 0.26 },
    ],
  },
  {
    id: 'sarvi',
    startSec: 68,
    endSec: 82,
    folio: '05 / 09',
    chapter: 'CHORUS · LEARN & FLOW',
    kicker: '01:08 · MEET SARVI (क → A)',
    title: 'Crack Every Word Letter-by-Letter',
    subtitle: 'Hovering above Amit sits Sarvi — your pocket script spirit. Explode syllables like school क-ख-ग, rebuild words in Shabd Forge, and bridge all 11 Indic scripts.',
    accent: '#7a33a3',
    paperTint: '#f4ecdb',
    stamp: 'AKSHARA-MITRA',
    marginNote: 'क + ा + फ + ी = काफी (kāphī)',
    burstText: 'AHA! क→A',
    stickers: [
      { src: '/sprites/school_boys_duo.png', alt: 'School boys', stamp: 'SHABD FORGE', rot: -3, h: 165, delay: 0.05, accent: '#7a33a3' },
      { src: '/sprites/sleepy_techie.png', alt: 'Techie', stamp: '11-LANG BRIDGE', rot: 4, h: 170, delay: 0.18, accent: '#1a6b65' },
    ],
  },
  {
    id: 'memes',
    startSec: 82,
    endSec: 113,
    folio: '06 / 09',
    chapter: 'VERSE 2 · D1 MEME EXPRESS',
    kicker: '01:22 · BENGALI KI MITHAAS · PUNJABI KA JOSH!',
    title: 'Out-Banter 12 Regional Meme Legends',
    subtitle: 'Step into Coach D1 where culture meets comedy — zero politics, 100% iconic train banter! Slip up on a line and the whole bogie gossips about it.',
    accent: '#b8251a',
    paperTint: '#f8e6c6',
    stamp: 'ZERO POLITICS',
    marginNote: 'Sticker wall of Coach D1 · Collect all 12 badges!',
    burstText: 'DEKH RAHA HAI?',
    stickers: [
      { src: '/sprites/meme_addadada.png', alt: 'Adda Dada', stamp: 'MITHAAS!', rot: -6, h: 148, delay: 0.03, accent: '#1a6b65' },
      { src: '/sprites/meme_landkarade.png', alt: 'Land Kara De', stamp: 'JOSH!', rot: 5, h: 150, delay: 0.09, accent: '#d63317' },
      { src: '/sprites/meme_binod.png', alt: 'Binod', stamp: 'BINOD!', rot: -4, h: 132, delay: 0.15, accent: '#c87d1a' },
      { src: '/sprites/meme_babubhaiya.png', alt: 'Babu Bhaiya', stamp: 'JHAKAAS!', rot: 4, h: 132, delay: 0.21, accent: '#183a59' },
      { src: '/sprites/meme_jalebifafda.png', alt: 'Jalebi Fafda', stamp: 'GARMA GARAM', rot: -3, h: 126, delay: 0.27, accent: '#b86e0c' },
      { src: '/sprites/meme_systumm.png', alt: 'Systumm', stamp: 'SYSTUMM!', rot: 6, h: 126, delay: 0.33, accent: '#242424' },
      { src: '/sprites/meme_nesamani.png', alt: 'Nesamani', stamp: 'AYYO!', rot: -5, h: 128, delay: 0.39, accent: '#b8251a' },
      { src: '/sprites/meme_brahmi.png', alt: 'Brahmi', stamp: 'SIDE-EYE', rot: 3, h: 126, delay: 0.45, accent: '#7a33a3' },
      { src: '/sprites/meme_munduhero.png', alt: 'Mundu Hero', stamp: 'MASS!', rot: -4, h: 126, delay: 0.51, accent: '#1a6b65' },
      { src: '/sprites/meme_peakblr.png', alt: 'Peak Bengaluru', stamp: 'KALIRI', rot: 5, h: 128, delay: 0.57, accent: '#183a59' },
      { src: '/sprites/meme_bihu.png', alt: 'Bihu Buddy', stamp: 'BIHU', rot: -3, h: 126, delay: 0.63, accent: '#c93e16' },
      { src: '/sprites/meme_chicha.png', alt: 'Chicha', stamp: 'LITE LELO', rot: 4, h: 126, delay: 0.69, accent: '#2b7a3d' },
    ],
  },
  {
    id: 'celebrate',
    startSec: 113,
    endSec: 144,
    folio: '07 / 09',
    chapter: 'CHORUS 2 · STRANGER → APNA',
    kicker: '01:53 · CONTINUE TO GROW',
    title: 'From Tourist to One of the Coach',
    subtitle: 'Every chuckle, rhyme clash, and nailed greeting moves your ticket stamp forward. Tune the 6-language FM Radio and ride India in full color.',
    accent: '#c95c0f',
    paperTint: '#f9ebd0',
    stamp: 'WAH-WAH CHORUS!',
    marginNote: 'FM Radio: HI · MR · PA · KN · TA · BN',
    stickers: [
      { src: '/sprites/newlywed_couple.png', alt: 'Newlywed couple', rot: -4, h: 162, delay: 0.05 },
      { src: '/sprites/classical_musician.png', alt: 'Classical musician', rot: 3, h: 166, delay: 0.14 },
      { src: '/sprites/rajasthani_dadi.png', alt: 'Rajasthani Dadi', rot: -3, h: 164, delay: 0.23 },
      { src: '/sprites/kashmiri_shawl_uncle.png', alt: 'Kashmiri uncle', rot: 4, h: 164, delay: 0.32 },
      { src: '/sprites/cricketer_kid.png', alt: 'Cricketer kid', rot: -5, h: 152, delay: 0.41 },
    ],
  },
  {
    id: 'goals',
    startSec: 144,
    endSec: 162,
    folio: '08 / 09',
    chapter: 'BANSURI BRIDGE · FIELD GUIDE',
    kicker: '02:24 · HOW TO PLAY',
    title: 'Three Stamps Before the Final Halt',
    subtitle: 'A quick pocket-guide pasted on the last spread so you can dive straight in with confidence.',
    accent: '#183a59',
    paperTint: '#f3ebd8',
    stamp: 'LIVE SARVAM AI',
    marginNote: 'Bring Your Own Sarvam Key · Zero server secrets',
    stickers: [
      { src: '/sprites/uncle_negotiator.png', alt: 'Negotiator uncle', rot: -3, h: 138, delay: 0.06 },
      { src: '/sprites/snack_aunty.png', alt: 'Snack aunty', rot: 3, h: 138, delay: 0.18 },
    ],
  },
  {
    id: 'outro',
    startSec: 162,
    endSec: 178,
    folio: '09 / 09',
    chapter: 'OUTRO · STEP ONTO THE PLATFORM',
    kicker: '02:42 · A WHOLE NEW WORLD',
    title: 'Your Seat Is Waiting, Amit.',
    subtitle: 'The whistle just blew. Enter your Sarvam API key, slide open the door, and let 40 unforgettable travelers teach you their mother tongue live.',
    accent: '#c93e16',
    paperTint: '#f8e9ca',
    stamp: 'VERIFIED · APNA',
    marginNote: 'Next stop: everywhere.',
    stickers: [
      { src: '/sprites/amit_right_pass.png', alt: 'Amit holding stamped ticket', stamp: 'APNA!', rot: -3, h: 205, delay: 0.05, accent: '#2b7a3d' },
      { src: '/sprites/tte_stand.png', alt: 'TTE', stamp: 'ALL ABOARD', rot: 4, h: 196, delay: 0.18, accent: '#183a59' },
    ],
  },
];

const INDIC_CUTOUTS = [
  { txt: 'नमस्कार', lang: 'HI / MR', col: '#c93e16', top: '12%', left: '6%', rot: -9 },
  { txt: 'ನಮಸ್ಕಾರ', lang: 'KN', col: '#1a6b65', top: '14%', left: '78%', rot: 8 },
  { txt: 'வணக்கம்', lang: 'TA', col: '#7a33a3', top: '72%', left: '7%', rot: 6 },
  { txt: 'নমস্কার', lang: 'BN', col: '#b86e0c', top: '70%', left: '80%', rot: -7 },
  { txt: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ', lang: 'PA', col: '#183a59', top: '42%', left: '3%', rot: -5 },
  { txt: 'നമസ്കാരം', lang: 'ML', col: '#2b7a3d', top: '40%', left: '82%', rot: 5 },
];

const COACH_STRIP = [
  { code: 'A1', name: 'AC First', note: 'Diplomacy' },
  { code: 'B2', name: '3-Tier AC', note: 'Families' },
  { code: 'S2', name: 'Sleeper', note: 'Chai & Cards' },
  { code: 'D1', name: 'Meme Express', note: '12 Legends' },
  { code: 'PC', name: 'Pantry Car', note: 'Songs & Banter' },
];

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function pageIndexAt(sec: number): number {
  for (let i = PAGES.length - 1; i >= 0; i--) {
    if (sec >= PAGES[i].startSec) return i;
  }
  return 0;
}

function lyricAt(sec: number): LyricCue {
  for (let i = LYRIC_CUES.length - 1; i >= 0; i--) {
    if (sec >= LYRIC_CUES[i].t) return LYRIC_CUES[i];
  }
  return LYRIC_CUES[0];
}

function escapeAttr(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function renderSticker(st: StickerItem, extraClass = ''): string {
  return `
    <figure class="sve-sp-sticker ${extraClass}" style="--st-rot:${st.rot}deg;--st-h:${st.h}px;--st-delay:${st.delay}s;--st-acc:${st.accent ?? '#c93e16'};">
      <span class="sve-sp-tape" aria-hidden="true"></span>
      <img src="${st.src}" alt="${escapeAttr(st.alt)}" decoding="async" />
      ${st.stamp ? `<figcaption class="sve-sp-tag">${st.stamp}</figcaption>` : ''}
    </figure>
  `;
}

function renderPageBody(page: StoryPage, heroImageUrl: string | null): string {
  const isMemes = page.id === 'memes';
  const isCover = page.id === 'cover';
  const isDoor = page.id === 'door';
  const isCoaches = page.id === 'coaches';
  const isSarvi = page.id === 'sarvi';
  const isGoals = page.id === 'goals';
  const isOutro = page.id === 'outro';
  const isSouls = page.id === 'souls';
  const isCelebrate = page.id === 'celebrate';

  let stageHtml = '';

  if (isCover) {
    stageHtml = `
      <div class="sve-sp-cover-art">
        ${heroImageUrl
          ? `<div class="sve-sp-hero-cut"><span class="sve-sp-tape sve-sp-tape--lg" aria-hidden="true"></span><img src="${heroImageUrl}" alt="Swarna Vana Express paper-cut sketchbook art" /></div>`
          : `<div class="sve-sp-ticket-stub" aria-hidden="true">
               <span>IR · 12904</span>
               <strong>PNQ → BLR → HWH</strong>
               <small>COACH S2 · SEAT 24 · APNA PASS</small>
             </div>
             <div class="sve-sp-cast">${page.stickers.map((s) => renderSticker(s, 'is-cover')).join('')}</div>`}
      </div>
      <div class="sve-sp-cover-cta-row">
        <button type="button" class="sve-sp-stamp-btn" id="cs-play-open">
          <span class="sve-sp-stamp-ring" id="cs-cover-ring">▶</span>
          <span id="cs-cover-label">OPEN SKETCHBOOK &amp; PLAY SONG</span>
          <small>Har Dibbe Mein · 02:58</small>
        </button>
        <button type="button" class="sve-sp-ghost-btn" id="cs-skip-cover">Board Immediately ›</button>
      </div>
    `;
  } else if (isDoor) {
    stageHtml = `
      <div class="sve-sp-door-panel">
        <div class="sve-sp-speedlines" aria-hidden="true"></div>
        <div class="sve-sp-cast is-row">${page.stickers.map((s) => renderSticker(s)).join('')}</div>
      </div>
    `;
  } else if (isSouls) {
    stageHtml = `
      <div class="sve-sp-souls-stage">
        <div class="sve-sp-indic-float" aria-hidden="true">
          ${INDIC_CUTOUTS.map((ic) => `<span style="top:${ic.top};left:${ic.left};color:${ic.col};transform:rotate(${ic.rot}deg);"><b>${ic.txt}</b><small>${ic.lang}</small></span>`).join('')}
        </div>
        <div class="sve-sp-cast is-row">${page.stickers.map((s) => renderSticker(s)).join('')}</div>
      </div>
    `;
  } else if (isCoaches) {
    stageHtml = `
      <div class="sve-sp-coach-blueprint">
        <div class="sve-sp-coach-rail">
          ${COACH_STRIP.map((c, i) => `
            <div class="sve-sp-coach-card${c.code === 'D1' ? ' is-meme' : ''}" style="animation-delay:${(i * 0.1).toFixed(2)}s;">
              <strong>${c.code}</strong>
              <span>${c.name}</span>
              <small>${c.note}</small>
            </div>
          `).join('')}
        </div>
        <div class="sve-sp-cast is-tight">${page.stickers.map((s) => renderSticker(s, 'is-mini')).join('')}</div>
      </div>
    `;
  } else if (isSarvi) {
    stageHtml = `
      <div class="sve-sp-sarvi-spread">
        <div class="sve-sp-akshara-demo">
          <span class="sve-sp-tile">क</span>
          <span class="sve-sp-op">+</span>
          <span class="sve-sp-tile is-matra">ा</span>
          <span class="sve-sp-op">+</span>
          <span class="sve-sp-tile">फ</span>
          <span class="sve-sp-op">+</span>
          <span class="sve-sp-tile is-matra">ी</span>
          <span class="sve-sp-op">＝</span>
          <span class="sve-sp-tile is-result">काफी<small>kāphī · coffee</small></span>
        </div>
        <div class="sve-sp-cast is-row">${page.stickers.map((s) => renderSticker(s, 'is-compact')).join('')}</div>
      </div>
    `;
  } else if (isMemes) {
    stageHtml = `
      <div class="sve-sp-meme-wall">
        ${page.stickers.map((s, i) => renderSticker(s, i < 2 ? 'is-meme-hero' : 'is-meme-chip')).join('')}
      </div>
    `;
  } else if (isGoals) {
    stageHtml = `
      <div class="sve-sp-goals-grid">
        <article class="sve-sp-goal-card">
          <span class="sve-sp-tape" aria-hidden="true"></span>
          <b>01</b>
          <h3>Crack Scripts with Sarvi</h3>
          <p>Wipe fogged train chatter &amp; rebuild syllables inside <strong>Akshara-Shala (क→A)</strong>.</p>
        </article>
        <article class="sve-sp-goal-card">
          <span class="sve-sp-tape" aria-hidden="true"></span>
          <b>02</b>
          <h3>Out-Banter 12 Legends</h3>
          <p>Walk into <strong>D1 · Meme Express</strong> for banter battles, Antakshari &amp; zero-politics comedy.</p>
        </article>
        <article class="sve-sp-goal-card">
          <span class="sve-sp-tape" aria-hidden="true"></span>
          <b>03</b>
          <h3>Speak Live · Become Apna</h3>
          <p>Hold <strong>Space</strong> to speak via Saaras AI, hear real Bulbul voices &amp; earn all <strong>3 Stamps</strong>.</p>
        </article>
      </div>
      <div class="sve-sp-cast is-tight is-goals-cast">${page.stickers.map((s) => renderSticker(s, 'is-mini')).join('')}</div>
    `;
  } else if (isOutro) {
    stageHtml = `
      <div class="sve-sp-outro-stage">
        <div class="sve-sp-cast is-row">${page.stickers.map((s) => renderSticker(s)).join('')}</div>
        <div class="sve-sp-outro-cta">
          <button type="button" class="sve-sp-stamp-btn is-final" id="cs-go">
            <span>🚂 BOARD THE EXPRESS →</span>
            <small>Enter your Sarvam key &amp; ride live</small>
          </button>
          <button type="button" class="sve-sp-ghost-btn" id="cs-replay">↺ Replay Story</button>
        </div>
      </div>
    `;
  } else if (isCelebrate) {
    stageHtml = `
      <div class="sve-sp-journey-bar" aria-label="Journey progression">
        <span>STRANGER</span><i>➜</i><span>FRIEND</span><i>➜</i><span class="is-apna">APNA ★</span>
      </div>
      <div class="sve-sp-cast is-tight">${page.stickers.map((s) => renderSticker(s, 'is-compact')).join('')}</div>
    `;
  } else {
    stageHtml = `<div class="sve-sp-cast is-row">${page.stickers.map((s) => renderSticker(s)).join('')}</div>`;
  }

  return `
    <div class="sve-sp-page-inner is-${page.id}" style="--pg-acc:${page.accent};--pg-tint:${page.paperTint};">
      <div class="sve-sp-halftone" aria-hidden="true"></div>
      <div class="sve-sp-page-head">
        <span class="sve-sp-folio">${page.folio} · ${page.chapter}</span>
        <span class="sve-sp-rubber-stamp">${page.stamp}</span>
      </div>

      ${page.burstText ? `<div class="sve-sp-burst" aria-hidden="true"><span>${page.burstText}</span></div>` : ''}

      <div class="sve-sp-copy">
        <div class="sve-sp-kicker">${page.kicker}</div>
        <h1 class="sve-sp-title">${page.title}</h1>
        <p class="sve-sp-sub">${page.subtitle}</p>
      </div>

      ${stageHtml}

      <div class="sve-sp-margin-note" aria-hidden="true">✎ ${page.marginNote}</div>
    </div>
  `;
}

export function renderOpeningCutscene(
  container: HTMLElement,
  opts: OpeningCutsceneOptions,
): () => void {
  let idx = 0;
  let destroyed = false;
  let hasVideo = false;
  let heroImageUrl: string | null = '/images/opening_hero.jpg';
  let started = false;
  let isPlaying = false;
  let showLyrics = true;
  let flipDir: 'next' | 'prev' | 'none' = 'none';
  let virtualTime = 0;
  let lastFrameTs = performance.now();
  let duration = SONG_DURATION_FALLBACK;
  let audioFailed = false;
  let lastLyricText = '';
  let rafId = 0;

  // Shared single audio stream (never duplicated on disk!)
  const audio = new Audio(SONG_URL);
  audio.preload = 'metadata';
  audio.volume = 0.72;

  const onMeta = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 10) {
      duration = audio.duration;
      updateChrome();
    }
  };
  const onEnded = () => {
    isPlaying = false;
    virtualTime = duration;
    goToPage(PAGES.length - 1, 'next', false);
    updateChrome();
  };
  const onAudioErr = () => {
    audioFailed = true;
    updateChrome();
  };
  audio.addEventListener('loadedmetadata', onMeta);
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', onAudioErr);

  // Build persistent shell once so audio element & CSS transitions stay silky-smooth
  container.innerHTML = `
    <section class="sve-cutscene sve-sp-desk" aria-label="Har Dibbe Mein — Paper-cut opening sketchbook">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs>
          <filter id="sve-paper-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer><feFuncA type="linear" slope="0.065" /></feComponentTransfer>
          </filter>
        </defs>
      </svg>

      <div class="sve-sp-bg-layer" id="cs-video-slot"></div>
      <div class="sve-sp-grain" aria-hidden="true"></div>
      <div class="sve-cs-petals" aria-hidden="true">
        ${Array.from({ length: 14 }, (_, i) => `<span style="left:${(i * 7.3 + 2) % 97}%;animation-delay:${(i * 0.55).toFixed(2)}s;animation-duration:${(6 + (i % 4) * 1.4).toFixed(1)}s;">${i % 3 === 0 ? '✿' : i % 3 === 1 ? '✦' : '▸'}</span>`).join('')}
      </div>

      <header class="sve-sp-topbar">
        <div class="sve-sp-brand-pill">
          <span class="sve-sp-live-dot" id="cs-live-dot"></span>
          <strong>12904 · SWARNA VANA</strong>
          <small>Har Dibbe Mein</small>
        </div>
        <div class="sve-sp-top-actions">
          <button type="button" class="sve-sp-pill-btn" id="cs-audio-btn" title="Play or pause Har Dibbe Mein">🔇 Sound On</button>
          <button type="button" class="sve-sp-pill-btn" id="cs-cc-btn" title="Toggle synced lyrics ribbon">CC</button>
          ${opts.onOpenByok ? `<button type="button" class="sve-sp-pill-btn" id="cs-key">🔑 API Key</button>` : ''}
          <button type="button" class="sve-sp-pill-btn is-skip" id="cs-skip">Skip ›</button>
        </div>
      </header>

      <div class="sve-sp-book-wrap">
        <div class="sve-sp-book" role="region" aria-live="polite">
          <div class="sve-sp-spine" aria-hidden="true">
            ${Array.from({ length: 9 }, () => `<i></i>`).join('')}
          </div>
          <div class="sve-sp-page-stack" aria-hidden="true"></div>
          <div class="sve-sp-page-host" id="cs-page-host"></div>
          <div class="sve-sp-turn-sheet" id="cs-turn-sheet" aria-hidden="true"></div>
        </div>
      </div>

      <div class="sve-sp-lyric-ribbon" id="cs-lyric-ribbon">
        <span class="sve-sp-lyric-icon">♫</span>
        <span class="sve-sp-lyric-text" id="cs-lyric-text"></span>
        <small class="sve-sp-lyric-gloss" id="cs-lyric-gloss"></small>
      </div>

      <footer class="sve-sp-foot">
        <div class="sve-sp-timeline">
          <span class="sve-sp-time" id="cs-time-cur">0:00</span>
          <div class="sve-sp-scrub-wrap">
            <input type="range" id="cs-scrub" min="0" max="${duration}" step="0.2" value="0" aria-label="Story song timeline" />
            <div class="sve-sp-ticks" id="cs-ticks">
              ${PAGES.map((p, i) => `<button type="button" class="sve-sp-tick${i === 0 ? ' is-active' : ''}" data-cs-idx="${i}" style="left:${((p.startSec / SONG_DURATION_FALLBACK) * 100).toFixed(2)}%;" title="${escapeAttr(p.chapter)}"></button>`).join('')}
            </div>
          </div>
          <span class="sve-sp-time" id="cs-time-tot">${fmtTime(duration)}</span>
        </div>

        <div class="sve-sp-nav">
          <button type="button" class="sve-sp-nav-btn" id="cs-prev" disabled>←</button>
          <span class="sve-sp-page-counter" id="cs-counter">COVER</span>
          <button type="button" class="sve-sp-nav-btn is-primary" id="cs-next">Next →</button>
        </div>
      </footer>
    </section>
  `;

  const pageHost = container.querySelector<HTMLElement>('#cs-page-host')!;
  const turnSheet = container.querySelector<HTMLElement>('#cs-turn-sheet')!;
  const videoSlot = container.querySelector<HTMLElement>('#cs-video-slot')!;
  const lyricRibbon = container.querySelector<HTMLElement>('#cs-lyric-ribbon')!;
  const lyricText = container.querySelector<HTMLElement>('#cs-lyric-text')!;
  const lyricGloss = container.querySelector<HTMLElement>('#cs-lyric-gloss')!;
  const scrub = container.querySelector<HTMLInputElement>('#cs-scrub')!;
  const timeCur = container.querySelector<HTMLElement>('#cs-time-cur')!;
  const timeTot = container.querySelector<HTMLElement>('#cs-time-tot')!;
  const audioBtn = container.querySelector<HTMLButtonElement>('#cs-audio-btn')!;
  const ccBtn = container.querySelector<HTMLButtonElement>('#cs-cc-btn')!;
  const liveDot = container.querySelector<HTMLElement>('#cs-live-dot')!;
  const prevBtn = container.querySelector<HTMLButtonElement>('#cs-prev')!;
  const nextBtn = container.querySelector<HTMLButtonElement>('#cs-next')!;
  const counter = container.querySelector<HTMLElement>('#cs-counter')!;
  const tickWrap = container.querySelector<HTMLElement>('#cs-ticks')!;

  function currentTime(): number {
    if (!audioFailed && started && audio.currentTime > 0) return audio.currentTime;
    return virtualTime;
  }

  function startPlayback(seekSec?: number): void {
    started = true;
    if (typeof seekSec === 'number') {
      virtualTime = seekSec;
      try { audio.currentTime = seekSec; } catch { /* wait until ready */ }
    }
    if (audioFailed) {
      isPlaying = true;
      updateChrome();
      return;
    }
    audio.play()
      .then(() => {
        if (destroyed) { audio.pause(); return; }
        isPlaying = true;
        updateChrome();
      })
      .catch(() => {
        // Autoplay gated — visual story keeps advancing gently & button pulses clearly
        isPlaying = false;
        updateChrome();
      });
  }

  function toggleAudio(): void {
    if (!started) {
      const target = idx === 0 ? 18 : PAGES[idx].startSec;
      startPlayback(target);
      if (idx === 0) goToPage(1, 'next', false);
      return;
    }
    if (isPlaying) {
      audio.pause();
      isPlaying = false;
      updateChrome();
    } else {
      startPlayback(currentTime());
    }
  }

  function bindPageButtons(): void {
    pageHost.querySelector('#cs-play-open')?.addEventListener('click', () => {
      if (!started || !isPlaying) {
        virtualTime = 0;
        startPlayback(0);
        if (audioFailed) isPlaying = true;
        updateChrome();
      } else {
        goToPage(1, 'next', true);
      }
    });
    pageHost.querySelector('#cs-skip-cover')?.addEventListener('click', () => {
      cleanup();
      opts.onStartBoard();
    });
    pageHost.querySelector('#cs-go')?.addEventListener('click', () => {
      cleanup();
      opts.onStartBoard();
    });
    pageHost.querySelector('#cs-replay')?.addEventListener('click', () => {
      virtualTime = 0;
      try { audio.currentTime = 0; } catch { /* noop */ }
      goToPage(0, 'prev', false);
      startPlayback(0);
    });
  }

  function paintPage(direction: 'next' | 'prev' | 'none'): void {
    if (destroyed) return;
    const page = PAGES[idx];
    flipDir = direction;

    if (flipDir !== 'none') {
      turnSheet.classList.remove('is-flip-next', 'is-flip-prev');
      // Force reflow so rapid page flips always trigger the 3D turn sheet cleanly
      void turnSheet.offsetWidth;
      turnSheet.classList.add(flipDir === 'next' ? 'is-flip-next' : 'is-flip-prev');
    }

    pageHost.classList.remove('is-entering-next', 'is-entering-prev');
    void pageHost.offsetWidth;
    pageHost.innerHTML = renderPageBody(page, heroImageUrl);
    if (flipDir !== 'none') {
      pageHost.classList.add(flipDir === 'next' ? 'is-entering-next' : 'is-entering-prev');
    }
    bindPageButtons();
    updateChrome();
  }

  function goToPage(nextIdx: number, dir?: 'next' | 'prev', seekAudio = true): void {
    const clamped = Math.max(0, Math.min(PAGES.length - 1, nextIdx));
    if (clamped === idx && pageHost.innerHTML.length > 0) return;
    const direction = dir ?? (clamped >= idx ? 'next' : 'prev');
    idx = clamped;
    if (seekAudio) {
      const target = PAGES[idx].startSec;
      virtualTime = target;
      if (!audioFailed) {
        try { audio.currentTime = target; } catch { /* metadata pending */ }
      }
    }
    paintPage(direction);
  }

  function updateChrome(): void {
    if (destroyed) return;
    const t = Math.min(duration, currentTime());
    scrub.max = String(Math.ceil(duration));
    scrub.value = String(t);
    timeCur.textContent = fmtTime(t);
    timeTot.textContent = fmtTime(duration);
    counter.textContent = idx === 0 ? 'COVER' : `${idx} / ${PAGES.length - 1}`;
    prevBtn.disabled = idx === 0;
    nextBtn.textContent = idx === PAGES.length - 1 ? 'Board 🚂' : 'Next →';

    const cue = lyricAt(t);
    if (cue.line !== lastLyricText) {
      lastLyricText = cue.line;
      lyricText.textContent = cue.line;
      lyricGloss.textContent = cue.gloss ?? '';
      lyricRibbon.classList.remove('is-pop');
      void lyricRibbon.offsetWidth;
      lyricRibbon.classList.add('is-pop');
    }
    lyricRibbon.classList.toggle('is-hidden', !showLyrics);
    ccBtn.classList.toggle('is-active', showLyrics);

    audioBtn.textContent = isPlaying ? '🔊 Playing' : (audioFailed ? '🔇 Story Mode' : '🔈 Play Song');
    audioBtn.classList.toggle('is-playing', isPlaying);
    audioBtn.classList.toggle('is-pulse', !started && !audioFailed);
    liveDot.classList.toggle('is-live', isPlaying);

    const coverRing = pageHost.querySelector<HTMLElement>('#cs-cover-ring');
    const coverLabel = pageHost.querySelector<HTMLElement>('#cs-cover-label');
    if (coverRing && coverLabel) {
      if (isPlaying) {
        coverRing.textContent = '♪';
        coverLabel.textContent = `INTRO PLAYING · PAGE 01 AT 0:18 (SKIP →)`;
      } else {
        coverRing.textContent = '▶';
        coverLabel.textContent = 'OPEN SKETCHBOOK & PLAY SONG';
      }
    }

    tickWrap.querySelectorAll<HTMLButtonElement>('.sve-sp-tick').forEach((b, i) => {
      b.classList.toggle('is-active', i === idx);
      b.style.left = `${((PAGES[i].startSec / Math.max(1, duration)) * 100).toFixed(2)}%`;
    });
  }

  function tick(now: number): void {
    if (destroyed) return;
    const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;

    if (started && isPlaying) {
      if (!audioFailed && !audio.paused) {
        virtualTime = audio.currentTime;
      } else if (audioFailed) {
        virtualTime = Math.min(duration, virtualTime + dt);
      }
      // Auto-turn sketchbook pages strictly on Har Dibbe Mein lyric beats!
      const beatIdx = pageIndexAt(currentTime());
      if (beatIdx !== idx) {
        goToPage(beatIdx, beatIdx > idx ? 'next' : 'prev', false);
      }
      updateChrome();
    }
    rafId = window.requestAnimationFrame(tick);
  }

  // Controls
  container.querySelector('#cs-skip')?.addEventListener('click', () => { cleanup(); opts.onStartBoard(); });
  container.querySelector('#cs-key')?.addEventListener('click', () => opts.onOpenByok?.());
  audioBtn.addEventListener('click', toggleAudio);
  ccBtn.addEventListener('click', () => { showLyrics = !showLyrics; updateChrome(); });
  prevBtn.addEventListener('click', () => goToPage(idx - 1, 'prev', true));
  nextBtn.addEventListener('click', () => {
    if (idx === PAGES.length - 1) {
      cleanup();
      opts.onStartBoard();
    } else {
      if (!started) startPlayback(PAGES[idx + 1].startSec);
      goToPage(idx + 1, 'next', true);
    }
  });
  scrub.addEventListener('input', () => {
    const val = Number(scrub.value);
    virtualTime = val;
    if (!audioFailed) {
      try { audio.currentTime = val; } catch { /* noop */ }
    }
    const targetPage = pageIndexAt(val);
    if (targetPage !== idx) goToPage(targetPage, targetPage > idx ? 'next' : 'prev', false);
    if (!started) startPlayback(val);
    updateChrome();
  });
  tickWrap.querySelectorAll<HTMLButtonElement>('[data-cs-idx]').forEach((b) => {
    b.addEventListener('click', () => {
      const target = Number(b.dataset.csIdx);
      if (!started) startPlayback(PAGES[target].startSec);
      goToPage(target, target >= idx ? 'next' : 'prev', true);
    });
  });

  const onKey = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (e.key === 'Escape') {
      cleanup();
      opts.onStartBoard();
    } else if (e.key === 'ArrowRight') {
      if (idx < PAGES.length - 1) goToPage(idx + 1, 'next', true);
    } else if (e.key === 'ArrowLeft') {
      if (idx > 0) goToPage(idx - 1, 'prev', true);
    } else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
      e.preventDefault();
      toggleAudio();
    }
  };
  window.addEventListener('keydown', onKey);

  // Softly probe optional Veo/Gemini 8s opening video
  void fetch('/video/opening.mp4', { method: 'HEAD' })
    .then((res) => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!destroyed && res.ok && !ct.includes('text/html') && !hasVideo) {
        hasVideo = true;
        videoSlot.innerHTML = `<video class="sve-cs-video" src="/video/opening.mp4" autoplay muted loop playsinline></video>`;
      }
    })
    .catch(() => { /* animated paper-cut sketchbook runs standalone */ });

  function cleanup(): void {
    if (destroyed) return;
    destroyed = true;
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKey);
    audio.removeEventListener('loadedmetadata', onMeta);
    audio.removeEventListener('ended', onEnded);
    audio.removeEventListener('error', onAudioErr);
    audio.pause();
    audio.src = '';
  }

  paintPage('none');
  rafId = window.requestAnimationFrame(tick);
  return cleanup;
}
