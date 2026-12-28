/**
 * Single Source of Truth for the Swarna Vana Express 6-Zone Top-Down 3/4 Floorplan.
 *
 * Connected continuous horizontal floorplan (5760px):
 *   A1 · 2AC  ↔  B2 · 3AC  ↔  S2 · Sleeper (spawn)  ↔  D1 · MEME EXPRESS  ↔  PC · Pantry Car
 *                                               ↘ south exit doors (when halted) ↙
 *                                  PLATFORM · 60s Halt Bazaar (2320..5620 concrete strip)
 *
 * Every visual element (walls, windows, berths, tables, curtains, lamps,
 * sliding vestibule doors, washrooms, pantry counter, platform props, NPC
 * anchors) AND every collision AABB derives from these exact world coords.
 */

export type CoachZoneId = 'A1' | 'B2' | 'S2' | 'D1' | 'PC' | 'PLATFORM';

export interface WorldMetrics {
  width: number;
  height: number;
  northTrackBottom: number;
  northWallTop: number;
  northWallBottom: number;
  floorTop: number;
  aisleTop: number;
  aisleBottom: number;
  floorBottom: number;
  southWallTop: number;
  southWallRimBottom: number;
  southWallBottom: number;
  southTrackTop: number;
  platformTop: number;
  platformBottom: number;
  platformX0: number;
  platformX1: number;
}

export const WORLD: WorldMetrics = {
  width: 5760,
  height: 760,
  northTrackBottom: 116,
  northWallTop: 116,
  northWallBottom: 140,
  floorTop: 140,
  aisleTop: 326,
  aisleBottom: 432,
  floorBottom: 540,
  southWallTop: 540,
  southWallRimBottom: 550,
  southWallBottom: 578,
  southTrackTop: 578,
  platformTop: 578,
  platformBottom: 736,
  platformX0: 2320,
  platformX1: 5620,
};

export interface CoachCameraFrame {
  zoom: number;
  centerY: number;
  /** Screen-space exterior strip heights actually framed (px). */
  northBandPx: number;
  southBandPx: number;
}

/**
 * HUD-safe framing: BOTH exterior strips always on screen — north sky/track
 * between objective pill (~44px) and coach roofline, south grass/track
 * between coach bottom and dock/phrase overlays (~56px). Zoom is capped so
 * coach + both bands fit the stage height in BOTH fit and close modes
 * (close still zooms in on tall screens); centerY follows the player only
 * within the range that keeps both bands framed. Halt frames north band +
 * platform instead of the south grass band.
 */
export function frameCoachCamera(
  vpH: number,
  mode: 'fit' | 'close',
  haltActive: boolean,
  playerY?: number,
): CoachCameraFrame {
  const hudTop = 44;
  const dockBottom = 56;
  const band = Math.min(68, Math.max(42, vpH * 0.09));
  const coachH = WORLD.southWallBottom - WORLD.northWallTop; // 462
  const span = haltActive ? 780 : 680;
  const fitZoom = Math.max(0.72, Math.min(1.36, vpH / span));
  const maxZoom = haltActive
    ? (vpH - hudTop - band - 40) / (WORLD.platformBottom - WORLD.northWallTop)
    : (vpH - hudTop - dockBottom - band * 2) / coachH;
  const wanted = mode === 'close' ? fitZoom * 1.28 : fitZoom;
  const zoom = Math.max(0.34, Math.min(wanted, maxZoom));
  // Camera Y range keeping north band >= band and south/platform clear.
  const southEdge = haltActive ? WORLD.platformBottom : WORLD.southWallBottom;
  const southReserve = haltActive ? 40 : dockBottom + band;
  const minCamY = southEdge + (southReserve - vpH / 2) / zoom; // south edge high enough
  const maxCamY = WORLD.northWallTop + (vpH / 2 - hudTop - band) / zoom; // north low enough
  const ideal = haltActive ? 418 : (WORLD.northWallTop + WORLD.southWallBottom) / 2;
  const follow = mode === 'close' && playerY !== undefined
    ? Math.max(ideal - 64, Math.min(ideal + 64, playerY))
    : ideal;
  const centerY = minCamY <= maxCamY
    ? Math.max(minCamY, Math.min(maxCamY, follow))
    : (minCamY + maxCamY) / 2;
  const coachTop = vpH / 2 + (WORLD.northWallTop - centerY) * zoom;
  const coachBottom = vpH / 2 + (WORLD.southWallBottom - centerY) * zoom;
  return {
    zoom,
    centerY,
    northBandPx: coachTop - hudTop,
    southBandPx: vpH - dockBottom - coachBottom,
  };
}

export type FloorStyle = 'ac2' | 'ac3' | 'sleeper' | 'meme' | 'pantry';

export interface CoachDef {
  id: 'A1' | 'B2' | 'S2' | 'D1' | 'PC';
  label: string;
  name: string;
  shortTag: string;
  x0: number;
  x1: number;
  berthColor: string;
  berthShade: string;
  berthTrim: string;
  blanketColors: string[];
  floorStyle: FloorStyle;
  exteriorColor: string;
  stripeColor: string;
  curtainColor?: string;
  doorWidth: number;
}

export const COACHES: CoachDef[] = [
  {
    id: 'A1',
    label: 'A1',
    name: '2AC First Comfort',
    shortTag: 'A1 · 2AC',
    x0: 110,
    x1: 1090,
    berthColor: '#7a2f3e',
    berthShade: '#561f2b',
    berthTrim: '#b36b78',
    blanketColors: ['#f3ebd8', '#d9a441', '#c75b6d', '#e8d9bd'],
    floorStyle: 'ac2',
    exteriorColor: '#253954',
    stripeColor: '#e3b95c',
    curtainColor: '#8c2d3e',
    doorWidth: 90,
  },
  {
    id: 'B2',
    label: 'B2',
    name: '3AC Family Coach',
    shortTag: 'B2 · 3AC',
    x0: 1194,
    x1: 2194,
    berthColor: '#36657d',
    berthShade: '#274c60',
    berthTrim: '#6393aa',
    blanketColors: ['#d97b54', '#50896b', '#d9a441', '#c75b6d', '#497da3', '#c88c4b'],
    floorStyle: 'ac3',
    exteriorColor: '#25435b',
    stripeColor: '#e8a91c',
    curtainColor: '#4c7e8c',
    doorWidth: 90,
  },
  {
    id: 'S2',
    label: 'S2',
    name: 'Sleeper Coach',
    shortTag: 'S2 · SLEEPER',
    x0: 2298,
    x1: 3418,
    berthColor: '#2e4a63',
    berthShade: '#1f3447',
    berthTrim: '#527796',
    blanketColors: ['#d94f2b', '#e8a91c', '#3e7a4e', '#c86a3a', '#4a7091', '#b84b3e'],
    floorStyle: 'sleeper',
    exteriorColor: '#223e57',
    stripeColor: '#e8a91c',
    doorWidth: 90,
  },
  {
    id: 'D1',
    label: 'D1',
    name: 'Meme Express Festival Coach',
    shortTag: 'D1 · MEME EXPRESS',
    x0: 3522,
    x1: 4662,
    berthColor: '#c46824',
    berthShade: '#8c4212',
    berthTrim: '#f5c842',
    blanketColors: ['#f5c842', '#e04f2b', '#2c8f7d', '#c43e6b', '#ff9f1c', '#3e7a4e'],
    floorStyle: 'meme',
    exteriorColor: '#4b2338',
    stripeColor: '#ff9f1c',
    curtainColor: '#e06d24',
    doorWidth: 90,
  },
  {
    id: 'PC',
    label: 'PC',
    name: 'Pantry & Service Car',
    shortTag: 'PC · PANTRY',
    x0: 4766,
    x1: 5658,
    berthColor: '#5c6670',
    berthShade: '#3d454d',
    berthTrim: '#8b96a1',
    blanketColors: [],
    floorStyle: 'pantry',
    exteriorColor: '#25435b',
    stripeColor: '#d94f2b',
    doorWidth: 90,
  },
];

export interface GangwayDef {
  id: 'G1' | 'G2' | 'G3' | 'G4';
  from: 'A1' | 'B2' | 'S2' | 'D1';
  to: 'B2' | 'S2' | 'D1' | 'PC';
  x0: number;
  x1: number;
  yTop: number;
  yBottom: number;
}

export const GANGWAYS: GangwayDef[] = [
  { id: 'G1', from: 'A1', to: 'B2', x0: 1090, x1: 1194, yTop: 318, yBottom: 440 },
  { id: 'G2', from: 'B2', to: 'S2', x0: 2194, x1: 2298, yTop: 318, yBottom: 440 },
  { id: 'G3', from: 'S2', to: 'D1', x0: 3418, x1: 3522, yTop: 318, yBottom: 440 },
  { id: 'G4', from: 'D1', to: 'PC', x0: 4662, x1: 4766, yTop: 318, yBottom: 440 },
];

/** South exit openings connecting S2 / D1 / PC to the 60s Halt Platform when halted. */
export interface PlatformDoorDef {
  id: string;
  coachId: 'S2' | 'D1' | 'PC';
  x0: number;
  x1: number;
  yTop: number;
  yBottom: number;
  open: number; // 0 = closed (moving), 1 = open (halted)
}

export interface ColliderRect {
  x: number;
  y: number;
  w: number;
  h: number;
  tag: string;
  /** When true, only blocks player while train is moving (haltActive === false). */
  haltGate?: boolean;
}

export interface BerthDef {
  coach: 'A1' | 'B2' | 'S2' | 'D1';
  x: number;
  y: number;
  w: number;
  h: number;
  orientation: 'vert' | 'horiz';
  pillowSide: 'north' | 'west' | 'east';
  number: number;
  color: string;
  shade: string;
  trim: string;
  blanket: string;
  ac: boolean;
  plush?: boolean;
  occupied?: boolean;
}

export interface TableDef {
  x: number;
  y: number;
  w: number;
  h: number;
  coach: 'A1' | 'B2' | 'S2' | 'D1';
  prop: 'tiffin-flower' | 'newspaper' | 'bottle' | 'cards' | 'chai-glass' | 'book' | 'powerbank';
  lamp?: boolean;
}

export interface WindowDef {
  x: number;
  w: number;
  side: 'north' | 'south';
  coach: 'A1' | 'B2' | 'S2' | 'D1' | 'PC';
  bars: boolean;
  curtainColor?: string;
}

export interface PartitionDef {
  x: number;
  y: number;
  w: number;
  h: number;
  coach: 'A1' | 'B2' | 'S2' | 'D1';
  curtain?: boolean;
  curtainColor?: string;
}

export interface FanDef {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

export interface WashroomDef {
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'north' | 'south';
  label: 'WC' | 'WASH';
}

export interface CounterDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pantry-main' | 'crate-shelf' | 'prep-table';
}

export interface PropDef {
  kind:
    | 'mat'
    | 'door-mat'
    | 'luggage-stack'
    | 'tiffin-tower'
    | 'brake-wheel'
    | 'ladle-rack'
    | 'platform-bench'
    | 'platform-chai-stall'
    | 'platform-crate'
    | 'platform-trolley'
    | 'platform-clock'
    | 'platform-nameboard'
    | 'lamp-sconce';
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  color?: string;
}

export interface LuggageDef {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface GangwayDoorState {
  id: 'G1' | 'G2' | 'G3' | 'G4';
  cx: number;
  cy: number;
  leftWallX: number;
  rightWallX: number;
  yTop: number;
  yBottom: number;
  open: number;
}

export interface SeatDef {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  shade: string;
  trim: string;
}

export interface NpcPlacement {
  id: string;
  /** Matches content/archetypes slugs & backend NPC ids where applicable. */
  archetypeId: string;
  name: string;
  role: string;
  coach: CoachZoneId;
  sprite: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sortY?: number;
  flip: boolean;
  radius: number;
  /** Side of the coach ('north' = bubble above, 'south' = bubble below/side so Amit torso stays clear). */
  side: 'north' | 'south' | 'center';
  seat?: SeatDef;
  seatBox?: { x: number; y: number; w: number; h: number };
  standCol?: { x: number; y: number; w: number; h: number };
  line: string;
  gloss: string;
  /** Clean native-script line matching the active route for proximity Bulbul TTS. */
  ambientVoiceText: string;
  /** Fallback palette colors when new sprite PNG is not yet generated. */
  fallbackColor: string;
  fallbackAccent: string;
  /** Ambient chatter flag for subtle stereo sound-wave gossip ripples. */
  chatter?: boolean;
  /** Optional Meme Battle ID so clicking opens the champion showdown directly. */
  memeId?: string;
}

export interface WorldGeometry {
  berths: BerthDef[];
  tables: TableDef[];
  windows: WindowDef[];
  partitions: PartitionDef[];
  fans: FanDef[];
  props: PropDef[];
  washrooms: WashroomDef[];
  counters: CounterDef[];
  colliders: ColliderRect[];
  gangwayDoors: GangwayDoorState[];
  platformDoors: PlatformDoorDef[];
  luggage: LuggageDef[];
}

export interface CoachZoneInfo {
  id: CoachZoneId | 'G1' | 'G2' | 'G3' | 'G4';
  label: string;
  name: string;
}

export interface AmbientLineEntry {
  line: string;
  gloss: string;
  /** Clean native-script text (no English/ellipsis clutter) for Bulbul v4 Flash TTS. */
  voiceText: string;
}

type CanonicalRouteKey =
  | 'kannada'
  | 'tamil'
  | 'marathi'
  | 'bengali'
  | 'malayalam'
  | 'telugu'
  | 'gujarati'
  | 'punjabi'
  | 'odia'
  | 'hindi';

function normalizeRouteKey(routeId?: string): CanonicalRouteKey {
  const s = (routeId || 'kannada').trim().toLowerCase();
  if (s.includes('tamil') || s === 'ta-in' || s === 'ta') return 'tamil';
  if (s.includes('marathi') || s.includes('deccan') || s === 'mr-in' || s === 'mr') return 'marathi';
  if (s.includes('bengali') || s === 'bn-in' || s === 'bn') return 'bengali';
  if (s.includes('malayalam') || s === 'ml-in' || s === 'ml') return 'malayalam';
  if (s.includes('telugu') || s === 'te-in' || s === 'te') return 'telugu';
  if (s.includes('gujarati') || s === 'gu-in' || s === 'gu') return 'gujarati';
  if (s.includes('punjabi') || s === 'pa-in' || s === 'pa') return 'punjabi';
  if (s.includes('odia') || s === 'od-in' || s === 'od' || s === 'or-in') return 'odia';
  if (s.includes('hindi') || s === 'hi-in' || s === 'hi') return 'hindi';
  return 'kannada';
}

function makeAmbient(line: string, gloss: string, voiceText?: string): AmbientLineEntry {
  return {
    line,
    gloss,
    voiceText: (voiceText ?? line).replace(/\s*\.{2,}\s*/g, ' ').trim(),
  };
}

/** Route-matched ambient bubbles & TTS lines for every placed NPC + roaming Chai Wallah. */
const AMBIENT_BY_ROUTE: Record<CanonicalRouteKey, Record<string, AmbientLineEntry>> = {
  kannada: {
    'bengali-didi': makeAmbient('ಒಂದು ಕಪ್ ಚಹಾ ಕುಡಿಯೋಣವಾ?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('ಬನ್ನಿ ಗುರು, ತಣ್ಣನೆ ಲಸ್ಸಿ ಕುಡಿಯಿರಿ!', 'Come boss, have a chilled lassi!'),
    'uncle-selfie': makeAmbient('ಒಂದು ಸೆಲ್ಫಿ ತಗೊಳ್ಳೋಣ!', "Let's take a selfie!"),
    ajji: makeAmbient('ಬಿಸಿ ತಿಂಡಿ ತಿನ್ನು, ಮಗೂ!', 'Have some hot tiffin, dear!'),
    'snack-aunty': makeAmbient('ಸ್ವಲ್ಪ ಮನೆ ತಿಂಡಿ ತಗೊಳ್ಳಿ!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('ಸೂಪರ್ ಡೂಪರ್ ಎಂಟ್ರಿ ಗುರು!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('ನಿಮ್ಮ ಕಾರ್ಡ್ ಯಾವುದು? ಆಡಿ!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('ಕೆಳಗಿನ ಬರ್ತ್ ಕೊಡ್ತೀರಾ?', 'Would you swap for the lower berth?'),
    'charging-raja': makeAmbient('ಬ್ಯಾಟರಿ ಕೇವಲ ಎರಡು ಪರ್ಸೆಂಟ್ ಗುರು!', 'Battery is only two percent, boss!'),
    tte: makeAmbient('ನಮಸ್ಕಾರ, ನಿಮ್ಮ ಟಿಕೆಟ್ ತೋರಿಸಿ.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('ಬಿಸಿ ಬಿಸಿ ಸಮೋಸಾ ರೆಡಿ ಇದೆ!', 'Piping hot samosas are ready!'),
    hawker: makeAmbient('ಬಿಸಿ ಚಹಾ! ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ!', 'Hot tea! Hot filter coffee!'),
    'newlywed-couple': makeAmbient('ಮದುವೆ ಸಿಹಿ ತಗೊಳ್ಳಿ, ನಮಸ್ಕಾರ!', 'Have wedding sweets, hello!'),
    'sleepy-techie': makeAmbient('ನನ್ನ ಸ್ಟೇಷನ್ ಬಂದ್ರೆ ಎಬ್ಬಿಸಿ ಗುರು…', 'Wake me up at my station, boss…'),
    'classical-musician': makeAmbient('ಸಂಗೀತಕ್ಕೆ ಭಾಷೆ ಬೇಕಿಲ್ಲ, ಸ್ನೇಹ ಸಾಕು!', 'Music needs no language, just friendship!'),
    'kashmiri-shawl-uncle': makeAmbient('ಬಿಸಿ ಕಹ್ವಾ ಕುಡಿಯೋಣ ಬನ್ನಿ!', 'Come have warm kahwa together!'),
    'family-parents-kid': makeAmbient('ಅಮ್ಮಾ, ಹೊರಗೆ ನೋಡು ಹಕ್ಕಿಗಳು!', 'Mom, look outside — the birds!'),
    'kids-window-duo': makeAmbient('ಕಿಟಕಿ ಸೀಟ್ ನಂದು, ಫೋಟೋ ತೆಗಿ!', 'Window seat is mine, snap a photo!'),
    'baby-grandpa': makeAmbient('ಪುಟ್ಟ ಮಗು ರೈಲಿಗೆ ನಗ್ತಿದೆ!', 'Look, the toddler is laughing at the train!'),
    'school-boys-duo': makeAmbient('ಕಾಮಿಕ್ ಬುಕ್ ಓದೋಣ್ವಾ ಗುರು?', 'Shall we read the comic together?'),
    'guitar-backpacker': makeAmbient('ಒಂದು ಅಂತಾಕ್ಷರಿ ಹಾಡೋಣ ಬನ್ನಿ!', 'Come join an Antakshari jam!'),
    'rajasthani-dadi': makeAmbient('ಲಡ್ಡು ತಗೋ ಮಗೂ, ಹಸಿವು ಆಗ್ತಿದೆ!', 'Take a laddu dear, you must be hungry!'),
    'cricketer-kid': makeAmbient('ಕೊನೆ ಬಾಲ್ ಸಿಕ್ಸರ್ ಗುರು! ಹುರ್ರೇ!', 'Last-ball sixer, boss! Hurray!'),
    'tea-apprentice': makeAmbient('ಬಿಸಿ ಚಹಾ ತರ್ತಾ ಇದ್ದೀನಿ!', 'Bringing piping hot tea right away!'),
    'jhalmuri-seller': makeAmbient('ಖಾರ ಜಾಲ್ಮುರಿ! ಬಿಸಿ ಬಿಸಿ ತಿಂಡಿ!', 'Spicy jhalmuri! Fresh crisp snack!'),
    'balloon-kid-mom': makeAmbient('ಅಮ್ಮಾ, ಕೆಂಪು ಬಲೂನ್ ಕೊಡಿಸು!', 'Mom, please get me the red balloon!'),
    'station-coolie': makeAmbient('ಲಗೇಜ್ ತಗೊಳ್ಳಿ, ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ರೆಡಿ!', 'Bags coming through, platform ready!'),
    'book-vendor': makeAmbient('ಕಥೆ ಪುಸ್ತಕ, ಕಾಮಿಕ್ಸ್, ಪತ್ರಿಕೆ!', 'Storybooks, comics, morning papers!'),
    'meme-peakblr': makeAmbient('ಮಗಾ, ಫಿಲ್ಟರ್ ಕಾಫಿ ಕುಡಿಯೋಣ, ಪಿಚ್ ರೆಡಿ!', 'Bro, let us drink filter coffee, pitch deck ready!'),
  },
  tamil: {
    'bengali-didi': makeAmbient('ஒரு கப் டீ குடிக்கலாமா?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('வாங்க அண்ணா, குளிர்ந்த லஸ்ஸி குடிங்க!', 'Come brother, have a cold lassi!'),
    'uncle-selfie': makeAmbient('ஒரு செல்ஃபி எடுக்கலாமா?', "Let's take a selfie!"),
    ajji: makeAmbient('சூடான டிபன் சாப்பிடு, கண்ணா!', 'Have some hot tiffin, dear!'),
    'snack-aunty': makeAmbient('கொஞ்சம் வீட்டுப் பலகாரம் எடுங்க!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('சூப்பர் டூப்பர் என்ட்ரி பாஸ்!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('உங்க கார்டு எது? போடுங்க!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('கீழ் பெர்த் மாத்திக்கலாமா?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('பேட்டரி வெறும் ரெண்டு சதவீதம் பாஸ்!', 'Battery is just two percent, boss!'),
    tte: makeAmbient('வணக்கம், உங்க டிக்கெட் காட்டுங்க.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('சூடான சமோசா ரெடியா இருக்கு!', 'Piping hot samosas are ready!'),
    hawker: makeAmbient('சூடான பில்டர் காபி! காபி!', 'Hot filter coffee! Coffee!'),
    'meme-nesamani': makeAmbient('ஆணி புடுங்க வேண்டாம், தம்பி!', 'No need to pull out the nail, brother!'),
  },
  marathi: {
    'bengali-didi': makeAmbient('एक कप चहा घेऊया का?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('या भाऊ, थंडगार लस्सी प्या!', 'Come brother, drink chilled lassi!'),
    'uncle-selfie': makeAmbient('एक सेल्फी घेऊया!', "Let's take a selfie!"),
    ajji: makeAmbient('गरम डबा खा रे, बाळा!', 'Eat some warm tiffin, child!'),
    'snack-aunty': makeAmbient('थोडा घरगुती खाऊ घ्या ना!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('एकदम भारी एन्ट्री बॉस!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('तुमचं पान कोणतं? टाका!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('खालची सीट बदलूया का?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('बॅटरी फक्त दोन टक्के आहे भाऊ!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('नमस्कार, तुमचं तिकीट दाखवा.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('गरमागरम समोसे तयार आहेत!', 'Piping hot samosas are ready!'),
    hawker: makeAmbient('गरमागरम वडापाव! कटिंग चहा!', 'Piping hot vada pav! Cutting chai!'),
  },
  bengali: {
    'bengali-didi': makeAmbient('এক কাপ চা হবে নাকি?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('আসুন দাদা, ঠান্ডা লস্যি খান!', 'Come brother, have chilled lassi!'),
    'uncle-selfie': makeAmbient('একটা সেলফি তুলি চলুন!', "Let's take a selfie!"),
    ajji: makeAmbient('গরম টিফিন খাও, সোনা!', 'Have some hot tiffin, dear!'),
    'snack-aunty': makeAmbient('একটু বাড়ির খাবার নিন না!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('ফাটাফাটি এন্ট্রি বস!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('তোমার তাসটা কী? ফেলো!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('নিচের বার্থটা বদলাবেন?', 'Would you swap for the lower berth?'),
    'charging-raja': makeAmbient('ব্যাটারি মাত্র দুই শতাংশ দাদা!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('নমস্কার, আপনার টিকিট দেখান।', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('গরম গরম সিঙাড়া তৈরি!', 'Piping hot singaras are ready!'),
    hawker: makeAmbient('ঝালমুড়ি! গরম ভাঁড়ের চা!', 'Jhalmuri! Hot clay-cup tea!'),
    'meme-addadada': makeAmbient('ওরে দাদা, ভাঁড়ের চা আর জমজমাট আড্ডা!', 'Hey brother, clay-cup tea and lively adda!'),
  },
  malayalam: {
    'bengali-didi': makeAmbient('ഒരു കപ്പ് ചായ കുടിച്ചാലോ?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('വരൂ ചേട്ടാ, തണുത്ത ലസ്സി കുടിക്കൂ!', 'Come brother, have chilled lassi!'),
    'uncle-selfie': makeAmbient('ഒരു സെൽഫി എടുക്കാമോ?', "Let's take a selfie!"),
    ajji: makeAmbient('ചൂട് ടിഫിൻ കഴിക്കൂ, മോനേ!', 'Have some hot tiffin, dear!'),
    'snack-aunty': makeAmbient('വീട്ടിലെ പലഹാരം കുറച്ച് എടുക്കൂ!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('സൂപ്പർ മാസ് എൻട്രി ബോസ്!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('നിങ്ങളുടെ കാർഡ് ഏതാണ്? കളിക്കൂ!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('താഴത്തെ ബെർത്ത് മാറാമോ?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('ബാറ്ററി വെറും രണ്ട് ശതമാനമാണ് ചേട്ടാ!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('നമസ്കാരം, നിങ്ങളുടെ ടിക്കറ്റ് കാണിക്കൂ.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('ചൂട് പഴം പൊരി റെഡി!', 'Piping hot pazham pori ready!'),
    hawker: makeAmbient('പഴം പൊരി! ചൂട് സുലൈമാനി ചായ!', 'Banana fritters! Hot sulaimani tea!'),
    'meme-munduhero': makeAmbient('സവാരി ഗിരിഗിരി! പൊളിച്ചു മോനേ!', 'Savaari girigiri! Awesome job, kid!'),
  },
  telugu: {
    'bengali-didi': makeAmbient('ఒక కప్పు చాయ్ తాగుదామా?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('రండి అన్నా, చల్లటి లస్సీ తాగండి!', 'Come brother, drink chilled lassi!'),
    'uncle-selfie': makeAmbient('ఒక సెల్ఫీ తీసుకుందాం!', "Let's take a selfie!"),
    ajji: makeAmbient('వేడి టిఫిన్ తిను, నాన్నా!', 'Have some hot tiffin, dear!'),
    'snack-aunty': makeAmbient('కొంచెం ఇంటి చిరుతిండి తీసుకోండి!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('సూపర్ డూపర్ ఎంట్రీ బాస్!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('మీ కార్డ్ ఏది? ఆడండి!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('కింది బెర్త్ మార్చుకుందామా?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('బ్యాటరీ కేవలం రెండు శాతమే బాస్!', 'Battery is only two percent, boss!'),
    tte: makeAmbient('నమస్కారం, మీ టికెట్ చూపించండి.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('వేడి వేడి పునుగులు రెడీ!', 'Piping hot punugulu are ready!'),
    hawker: makeAmbient('పునుగులు! వేడి వేడి కాఫీ!', 'Punugulu! Hot, hot coffee!'),
    'meme-brahmi': makeAmbient('ఏంట్రా ఇది, నాకే అర్థం కావట్లేదు!', 'What is this, even I cannot figure it out!'),
  },
  gujarati: {
    'bengali-didi': makeAmbient('એક કપ ચા પીશું?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('આવો ભાઈ, ઠંડી લસ્સી પીઓ!', 'Come brother, drink chilled lassi!'),
    'uncle-selfie': makeAmbient('એક સેલ્ફી લઈએ!', "Let's take a selfie!"),
    ajji: makeAmbient('ગરમ ટિફિન ખાઓ, દીકરા!', 'Have some warm tiffin, dear!'),
    'snack-aunty': makeAmbient('થોડો ઘરનો નાસ્તો લઈ લો!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('સુપર ડુપર એન્ટ્રી બોસ!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('તમારું પત્તું કયું? રમો!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('નીચેની બર્થ બદલીશું?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('બેટરી ખાલી બે ટકા છે ભાઈ!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('નમસ્તે, તમારી ટિકિટ બતાવો.', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('ગરમાગરમ ખમણ તૈયાર છે!', 'Piping hot khaman is ready!'),
    hawker: makeAmbient('ગરમ ખમણ! કટિંગ ચા!', 'Hot khaman! Cutting chai!'),
    'meme-jalebifafda': makeAmbient('એ હાલો, ગરમાગરમ જલેબી-ફાફડા!', 'Come on, piping hot jalebi and fafda!'),
  },
  punjabi: {
    'bengali-didi': makeAmbient('ਇੱਕ ਕੱਪ ਚਾਹ ਪੀਈਏ ਜੀ?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('ਓਏ, ਠੰਢੀ ਲੱਸੀ ਪੀਓ ਜੀ!', 'Come, have chilled lassi!'),
    'uncle-selfie': makeAmbient('ਇੱਕ ਸੈਲਫੀ ਖਿੱਚੀਏ!', "Let's take a selfie!"),
    ajji: makeAmbient('ਗਰਮ ਟਿਫ਼ਨ ਖਾਓ, ਪੁੱਤਰ!', 'Have some hot tiffin, child!'),
    'snack-aunty': makeAmbient('ਥੋੜ੍ਹਾ ਘਰ ਦਾ ਨਾਸ਼ਤਾ ਲਓ ਜੀ!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('ਬੱਲੇ ਬੱਲੇ, ਸੁਪਰ ਐਂਟਰੀ ਬੌਸ!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('ਤੁਹਾਡਾ ਪੱਤਾ ਕਿਹੜਾ? ਖੇਡੋ!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('ਹੇਠਲੀ ਬਰਥ ਬਦਲੀਏ ਜੀ?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('ਬੈਟਰੀ ਸਿਰਫ਼ ਦੋ ਪ੍ਰਤੀਸ਼ਤ ਏ ਵੀਰੇ!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਟਿਕਟ ਦਿਖਾਓ ਜੀ।', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('ਗਰਮਾ ਗਰਮ ਕੁਲਚੇ ਤਿਆਰ ਨੇ!', 'Piping hot kulchas are ready!'),
    hawker: makeAmbient('ਗਰਮ ਕੁਲਚੇ! ਠੰਢੀ ਲੱਸੀ!', 'Hot kulchas! Cold lassi!'),
  },
  odia: {
    'bengali-didi': makeAmbient('ଗୋଟେ କପ୍ ଚା ପିଇବା କି?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('ଆସନ୍ତୁ ଭାଇ, ଥଣ୍ଡା ଲସି ପିଅନ୍ତୁ!', 'Come brother, drink chilled lassi!'),
    'uncle-selfie': makeAmbient('ଗୋଟେ ସେଲଫି ନେବା!', "Let's take a selfie!"),
    ajji: makeAmbient('ଗରମ ଟିଫିନ୍ ଖାଅ, ଧନ!', 'Have some warm tiffin, dear!'),
    'snack-aunty': makeAmbient('ଟିକେ ଘର ତିଆରି ଜଳଖିଆ ନିଅନ୍ତୁ!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('ସୁପର ଡୁପର ଏଣ୍ଟ୍ରି ବସ୍!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('ଆପଣଙ୍କ କାର୍ଡ କେଉଁଟା? ଖେଳନ୍ତୁ!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('ତଳ ବର୍ଥ ବଦଳାଇବା କି?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('ବ୍ୟାଟେରୀ ମାତ୍ର ଦୁଇ ପ୍ରତିଶତ ଭାଇ!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('ନମସ୍କାର, ଆପଣଙ୍କ ଟିକେଟ ଦେଖାନ୍ତୁ।', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('ଗରମ ଦହି ବରା ପ୍ରସ୍ତୁତ ଅଛି!', 'Piping hot dahi bara is ready!'),
    hawker: makeAmbient('ଗରମ ଦହି ବରା! ଛେନା ପୋଡ଼!', 'Warm dahi bara! Chhena poda!'),
  },
  hindi: {
    'bengali-didi': makeAmbient('एक कप चाय हो जाए?', 'Shall we have a cup of tea?'),
    'sardarji-uncle': makeAmbient('आइए भाई, ठंडी लस्सी पीजिए!', 'Come brother, drink chilled lassi!'),
    'uncle-selfie': makeAmbient('एक सेल्फी ले लें!', "Let's take a selfie!"),
    ajji: makeAmbient('गरम टिफ़िन खा लो, बेटा!', 'Have some warm tiffin, child!'),
    'snack-aunty': makeAmbient('थोड़ा घर का नाश्ता लीजिए!', 'Please take some homemade snacks!'),
    'tolly-buff': makeAmbient('सुपर डुपर एंट्री बॉस!', 'Super duper mass entry, boss!'),
    'card-squad': makeAmbient('आपका पत्ता कौन-सा है? चलिए!', 'Which card is yours? Play!'),
    'uncle-negotiator': makeAmbient('नीचे की बर्थ बदलेंगे क्या?', 'Shall we swap for the lower berth?'),
    'charging-raja': makeAmbient('बैटरी बस दो प्रतिशत है भाई!', 'Battery is only two percent, bro!'),
    tte: makeAmbient('नमस्ते, कृपया अपना टिकट दिखाइए।', 'Hello, please show your ticket.'),
    'head-cook': makeAmbient('गरमा-गरम समोसा तैयार है!', 'Piping hot samosas are ready!'),
    hawker: makeAmbient('गरम कुल्हड़ चाय! चाय!', 'Hot kulhad chai! Chai!'),
    'meme-babubhaiya': makeAmbient('ये बाबूराव का स्टाइल है!', 'This is Baburao’s signature style!'),
    'meme-binod': makeAmbient('देख रहा है बिनोद?', 'Are you seeing this, Binod?'),
    'meme-landkarade': makeAmbient('भाई लैंड करा दे, बहुत ऊँचा है!', 'Bro please land me, it is way too high!'),
    'meme-chicha': makeAmbient('अरे चचा, लाइट लेलो, ईरानी चाय पियो!', 'Take it easy, uncle — drink some Irani chai!'),
    'meme-systumm': makeAmbient('अरे भाई, पूरा सिस्टम सेट है!', 'Hey brother, the whole system is set!'),
  },
};

/**
 * Returns route-appropriate speech-bubble line, English gloss, and clean
 * native-script TTS text for any NPC (or the roaming Chai Wallah).
 * Prevents script mismatches (e.g. Telugu lines appearing on the Kannada route).
 */
export function ambientLineForRoute(
  npc: Pick<NpcPlacement, 'id' | 'line' | 'gloss'> | string,
  routeId?: string,
): AmbientLineEntry {
  const key = normalizeRouteKey(routeId);
  const npcId = typeof npc === 'string' ? npc.trim().toLowerCase() : npc.id;
  const resolvedId =
    npcId === 'chai-wallah' || npcId.includes('hawker') ? 'hawker' : npcId;
  const table = AMBIENT_BY_ROUTE[key];
  const hit = table[resolvedId];
  if (hit) return hit;
  // Route purity (bug 4): NEVER fall back to another route's table or to a
  // placement's hard-coded home-language line — that is how a Tamil bubble
  // (Nesamani) and Kannada crowd lines leaked onto other routes. NPCs with
  // no authored line in this route's language deterministically borrow one
  // of this route's own ambient lines (line+gloss+voice stay a matched set).
  const pool = Object.values(table);
  let hash = 0;
  for (const ch of resolvedId) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return pool[hash % pool.length];
}

/**
 * Coach gate for proximity speech bubbles / nearest-NPC lens (bug 4):
 * a bubble belongs to the coach the player is standing in. Crossing a
 * vestibule (gangway) clears it — NPCs in the previous coach, however
 * near through the doorway, no longer speak. Platform NPCs only speak
 * on the platform.
 */
export function bubbleCoachMatches(
  playerCoachId: string,
  npcCoachId: string,
): boolean {
  return playerCoachId === npcCoachId;
}

/** Static multicultural NPC cast (11 core + 16 crowd + 12 Pan-India Meme Legends + patrolling Chai Wallah = 40 travelers!). */
export function buildNpcs(routeId: string = 'kannada'): NpcPlacement[] {
  const s2Offset = 2298 - 1214; // +1084 relative to 3-coach demo
  const b2Offset = 1194 - 110;  // +1084 relative to 3-coach demo
  const pcOffset = 4766 - 2438; // +2328 relative to 3-coach demo (shifted past D1!)
  const amb = (id: string) => ambientLineForRoute(id, routeId);

  const placements: NpcPlacement[] = [
    // ---------------- A1 · 2AC (Royal calm, polite register) ----------------
    {
      id: 'bengali-didi',
      archetypeId: 'bengali-didi',
      name: 'Bengali Literary Didi',
      role: 'Coach A1 · Bay 1',
      coach: 'A1',
      sprite: 'bengali_didi',
      x: 416,
      y: 294,
      w: 102,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 378, y: 244, w: 76, h: 38, color: '#7a2f3e', shade: '#561f2b', trim: '#b36b78' },
      seatBox: { x: 382, y: 246, w: 68, h: 44 },
      line: amb('bengali-didi').line,
      gloss: amb('bengali-didi').gloss,
      ambientVoiceText: amb('bengali-didi').voiceText,
      fallbackColor: '#f6efe2',
      fallbackAccent: '#c43e33',
      chatter: true,
    },
    {
      id: 'sardarji-uncle',
      archetypeId: 'sardarji-uncle',
      name: 'Sardarji Lassi Uncle',
      role: 'Coach A1 · Bay 2',
      coach: 'A1',
      sprite: 'sardarji_seated',
      x: 726,
      y: 294,
      w: 104,
      h: 114,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 688, y: 244, w: 76, h: 38, color: '#7a2f3e', shade: '#561f2b', trim: '#b36b78' },
      seatBox: { x: 692, y: 246, w: 68, h: 44 },
      line: amb('sardarji-uncle').line,
      gloss: amb('sardarji-uncle').gloss,
      ambientVoiceText: amb('sardarji-uncle').voiceText,
      fallbackColor: '#e8a025',
      fallbackAccent: '#f7efd9',
      chatter: true,
    },

    // ---------------- B2 · 3AC (Warm family coach) ----------------
    {
      id: 'uncle-selfie',
      archetypeId: 'loudspeaker-reels-uncle',
      name: 'Selfie & Reels Uncle',
      role: 'Coach B2 · Bay 1',
      coach: 'B2',
      sprite: 'uncle_selfie',
      x: 418 + b2Offset,
      y: 294,
      w: 98,
      h: 110,
      flip: false,
      radius: 165,
      side: 'north',
      seat: { x: 382 + b2Offset, y: 246, w: 72, h: 36, color: '#36657d', shade: '#274c60', trim: '#6393aa' },
      seatBox: { x: 386 + b2Offset, y: 248, w: 64, h: 42 },
      line: amb('uncle-selfie').line,
      gloss: amb('uncle-selfie').gloss,
      ambientVoiceText: amb('uncle-selfie').voiceText,
      fallbackColor: '#4c7e8c',
      fallbackAccent: '#e8a91c',
      chatter: true,
    },
    {
      id: 'ajji',
      archetypeId: 'ajji',
      name: 'Grandmother Ajji',
      role: 'Coach B2 · Bay 2',
      coach: 'B2',
      sprite: 'ajji_seated',
      x: 676 + b2Offset,
      y: 292,
      w: 102,
      h: 114,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 640 + b2Offset, y: 244, w: 72, h: 36, color: '#36657d', shade: '#274c60', trim: '#6393aa' },
      seatBox: { x: 644 + b2Offset, y: 246, w: 64, h: 42 },
      line: amb('ajji').line,
      gloss: amb('ajji').gloss,
      ambientVoiceText: amb('ajji').voiceText,
      fallbackColor: '#d97b54',
      fallbackAccent: '#fdf3dc',
      chatter: true,
    },
    {
      id: 'snack-aunty',
      archetypeId: 'snack-aunty',
      name: 'Snack Aunty',
      role: 'Coach B2 · Bay 3',
      coach: 'B2',
      sprite: 'snack_aunty',
      x: 934 + b2Offset,
      y: 294,
      w: 100,
      h: 112,
      flip: false,
      radius: 168,
      side: 'north',
      seat: { x: 898 + b2Offset, y: 246, w: 72, h: 36, color: '#36657d', shade: '#274c60', trim: '#6393aa' },
      seatBox: { x: 902 + b2Offset, y: 248, w: 64, h: 42 },
      line: amb('snack-aunty').line,
      gloss: amb('snack-aunty').gloss,
      ambientVoiceText: amb('snack-aunty').voiceText,
      fallbackColor: '#e0a52c',
      fallbackAccent: '#3d704a',
      chatter: true,
    },

    // ---------------- S2 · Sleeper (Bustling starting coach!) ----------------
    {
      id: 'tolly-buff',
      archetypeId: 'tolly-buff',
      name: 'Tolly Cinema Buff',
      role: 'Coach S2 · Bay 1',
      coach: 'S2',
      sprite: 'tolly_buff',
      x: 1424 + s2Offset,
      y: 290,
      w: 104,
      h: 118,
      flip: false,
      radius: 170,
      side: 'north',
      standCol: { x: 1404 + s2Offset, y: 268, w: 40, h: 24 },
      line: amb('tolly-buff').line,
      gloss: amb('tolly-buff').gloss,
      ambientVoiceText: amb('tolly-buff').voiceText,
      fallbackColor: '#e86842',
      fallbackAccent: '#f2c94c',
      chatter: true,
    },
    {
      id: 'card-squad',
      archetypeId: 'college-card-squad',
      name: 'College Card Squad',
      role: 'Coach S2 · Side Berth 15',
      coach: 'S2',
      sprite: 'card_squad',
      // Seated cleanly shoulder-to-shoulder across S2 Side-Lower Berth 15!
      x: 1662 + s2Offset,
      y: 534,
      w: 194,
      h: 118,
      sortY: 539,
      flip: false,
      radius: 195,
      side: 'south',
      line: amb('card-squad').line,
      gloss: amb('card-squad').gloss,
      ambientVoiceText: amb('card-squad').voiceText,
      fallbackColor: '#3e7a4e',
      fallbackAccent: '#f2c94c',
      chatter: true,
    },
    {
      id: 'uncle-negotiator',
      archetypeId: 'berth-negotiator-uncle',
      name: 'Berth-Negotiator Uncle',
      role: 'Coach S2 · Bay 3',
      coach: 'S2',
      sprite: 'uncle_negotiator',
      x: 1900 + s2Offset,
      y: 294,
      w: 98,
      h: 110,
      flip: false,
      radius: 170,
      side: 'north',
      seat: { x: 1864 + s2Offset, y: 246, w: 72, h: 36, color: '#2e4a63', shade: '#1f3447', trim: '#527796' },
      seatBox: { x: 1868 + s2Offset, y: 248, w: 64, h: 42 },
      line: amb('uncle-negotiator').line,
      gloss: amb('uncle-negotiator').gloss,
      ambientVoiceText: amb('uncle-negotiator').voiceText,
      fallbackColor: '#4a7091',
      fallbackAccent: '#e8c488',
      chatter: true,
    },
    {
      id: 'charging-raja',
      archetypeId: 'charging-point-raja',
      name: 'Charging-Point Raja',
      role: 'Coach S2 · Bay 4',
      coach: 'S2',
      sprite: 'charging_raja',
      x: 2138 + s2Offset,
      y: 294,
      w: 98,
      h: 110,
      flip: false,
      radius: 165,
      side: 'north',
      seat: { x: 2102 + s2Offset, y: 246, w: 72, h: 36, color: '#2e4a63', shade: '#1f3447', trim: '#527796' },
      seatBox: { x: 2106 + s2Offset, y: 248, w: 64, h: 42 },
      line: amb('charging-raja').line,
      gloss: amb('charging-raja').gloss,
      ambientVoiceText: amb('charging-raja').voiceText,
      fallbackColor: '#2d828a',
      fallbackAccent: '#f2f2f2',
      chatter: false,
    },

    // ---------------- PC · Pantry Car ----------------
    {
      id: 'tte',
      archetypeId: 'tte',
      name: 'TTE · Ticket Checker',
      role: 'Coach PC · Vestibule',
      coach: 'PC',
      sprite: 'tte_stand',
      x: 2545 + pcOffset,
      y: 288,
      w: 114,
      h: 128,
      flip: false,
      radius: 175,
      side: 'north',
      standCol: { x: 2525 + pcOffset, y: 266, w: 40, h: 24 },
      line: amb('tte').line,
      gloss: amb('tte').gloss,
      ambientVoiceText: amb('tte').voiceText,
      fallbackColor: '#1f2937',
      fallbackAccent: '#e3b95c',
      chatter: false,
    },
    {
      id: 'head-cook',
      archetypeId: 'pantry-head-cook',
      name: 'Pantry Head Cook',
      role: 'Coach PC · Galley Counter',
      coach: 'PC',
      sprite: 'head_cook',
      // Positioned cleanly BEHIND the stainless-steel pantry counter!
      x: 2948 + pcOffset,
      y: 218,
      w: 106,
      h: 116,
      sortY: 205, // behind counter front (y + h = 240)
      flip: false,
      radius: 195,
      side: 'north',
      line: amb('head-cook').line,
      gloss: amb('head-cook').gloss,
      ambientVoiceText: amb('head-cook').voiceText,
      fallbackColor: '#c94a2d',
      fallbackAccent: '#ffffff',
      chatter: true,
    },

    // ---------------- MASS CROWD CAST: Families, Kids, Couples, Musicians & Platform Folks ----------------
    {
      id: 'newlywed-couple',
      archetypeId: 'bengali-didi',
      name: 'Newlywed Couple',
      role: 'Coach A1 · Bay 3',
      coach: 'A1',
      sprite: 'newlywed_couple',
      x: 1023,
      y: 294,
      w: 118,
      h: 104,
      flip: false,
      radius: 165,
      side: 'north',
      seat: { x: 980, y: 244, w: 86, h: 38, color: '#7a2f3e', shade: '#561f2b', trim: '#b36b78' },
      seatBox: { x: 984, y: 246, w: 78, h: 44 },
      line: amb('newlywed-couple').line,
      gloss: amb('newlywed-couple').gloss,
      ambientVoiceText: amb('newlywed-couple').voiceText,
      fallbackColor: '#d4453d',
      fallbackAccent: '#f5c842',
      chatter: true,
    },
    {
      id: 'sleepy-techie',
      archetypeId: 'charging-point-raja',
      name: 'Sleepy IT Commuter',
      role: 'Coach A1 · Bay 1 South',
      coach: 'A1',
      sprite: 'sleepy_techie',
      x: 403,
      y: 528,
      w: 96,
      h: 104,
      sortY: 534,
      flip: false,
      radius: 155,
      side: 'south',
      line: amb('sleepy-techie').line,
      gloss: amb('sleepy-techie').gloss,
      ambientVoiceText: amb('sleepy-techie').voiceText,
      fallbackColor: '#44586e',
      fallbackAccent: '#9ab0c4',
    },
    {
      id: 'classical-musician',
      archetypeId: 'tolly-buff',
      name: 'Carnatic Mridangam Uncle',
      role: 'Coach A1 · Bay 2 South',
      coach: 'A1',
      sprite: 'classical_musician',
      x: 713,
      y: 528,
      w: 102,
      h: 108,
      sortY: 534,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('classical-musician').line,
      gloss: amb('classical-musician').gloss,
      ambientVoiceText: amb('classical-musician').voiceText,
      fallbackColor: '#f6efe2',
      fallbackAccent: '#8c2d3e',
      chatter: true,
    },
    {
      id: 'kashmiri-shawl-uncle',
      archetypeId: 'sardarji-uncle',
      name: 'Kashmiri Kahwa Uncle',
      role: 'Coach A1 · Bay 3 South',
      coach: 'A1',
      sprite: 'kashmiri_shawl_uncle',
      x: 1010,
      y: 528,
      w: 100,
      h: 106,
      sortY: 534,
      flip: false,
      radius: 160,
      side: 'south',
      line: amb('kashmiri-shawl-uncle').line,
      gloss: amb('kashmiri-shawl-uncle').gloss,
      ambientVoiceText: amb('kashmiri-shawl-uncle').voiceText,
      fallbackColor: '#eadbc0',
      fallbackAccent: '#9e3c32',
    },
    {
      id: 'family-parents-kid',
      archetypeId: 'snack-aunty',
      name: 'Holiday Family & Boy',
      role: 'Coach B2 · Bay 1 South',
      coach: 'B2',
      sprite: 'family_parents_kid',
      x: 1502,
      y: 528,
      w: 136,
      h: 106,
      sortY: 536,
      flip: false,
      radius: 170,
      side: 'south',
      line: amb('family-parents-kid').line,
      gloss: amb('family-parents-kid').gloss,
      ambientVoiceText: amb('family-parents-kid').voiceText,
      fallbackColor: '#2c7d7b',
      fallbackAccent: '#e3b95c',
      chatter: true,
    },
    {
      id: 'kids-window-duo',
      archetypeId: 'college-card-squad',
      name: 'Pinwheel & Cricket Kids',
      role: 'Coach B2 · Bay 2 South',
      coach: 'B2',
      sprite: 'kids_window_duo',
      x: 1760,
      y: 528,
      w: 118,
      h: 100,
      sortY: 536,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('kids-window-duo').line,
      gloss: amb('kids-window-duo').gloss,
      ambientVoiceText: amb('kids-window-duo').voiceText,
      fallbackColor: '#f2c14e',
      fallbackAccent: '#1f64b0',
      chatter: true,
    },
    {
      id: 'baby-grandpa',
      archetypeId: 'ajji',
      name: 'Dada & Laughing Toddler',
      role: 'Coach B2 · Bay 3 South',
      coach: 'B2',
      sprite: 'baby_grandpa',
      x: 2018,
      y: 528,
      w: 110,
      h: 106,
      sortY: 536,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('baby-grandpa').line,
      gloss: amb('baby-grandpa').gloss,
      ambientVoiceText: amb('baby-grandpa').voiceText,
      fallbackColor: '#f4eee0',
      fallbackAccent: '#d94f2b',
      chatter: true,
    },
    {
      id: 'school-boys-duo',
      archetypeId: 'college-card-squad',
      name: 'Comic-Book Schoolboys',
      role: 'Coach S2 · Bay 1 South',
      coach: 'S2',
      sprite: 'school_boys_duo',
      x: 2508,
      y: 528,
      w: 114,
      h: 98,
      sortY: 536,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('school-boys-duo').line,
      gloss: amb('school-boys-duo').gloss,
      ambientVoiceText: amb('school-boys-duo').voiceText,
      fallbackColor: '#f7f8fa',
      fallbackAccent: '#25435b',
      chatter: true,
    },
    {
      id: 'guitar-backpacker',
      archetypeId: 'bengali-didi',
      name: 'Guitar Backpacker (Antakshari!)',
      role: 'Coach S2 · Bay 3 South',
      coach: 'S2',
      sprite: 'guitar_backpacker',
      x: 2984,
      y: 528,
      w: 104,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 175,
      side: 'south',
      line: amb('guitar-backpacker').line,
      gloss: amb('guitar-backpacker').gloss,
      ambientVoiceText: amb('guitar-backpacker').voiceText,
      fallbackColor: '#e09a2b',
      fallbackAccent: '#36657d',
      chatter: true,
    },
    {
      id: 'rajasthani-dadi',
      archetypeId: 'snack-aunty',
      name: 'Rajasthani Laddu Dadi',
      role: 'Coach S2 · Bay 4 South',
      coach: 'S2',
      sprite: 'rajasthani_dadi',
      x: 3222,
      y: 528,
      w: 102,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('rajasthani-dadi').line,
      gloss: amb('rajasthani-dadi').gloss,
      ambientVoiceText: amb('rajasthani-dadi').voiceText,
      fallbackColor: '#c43e6b',
      fallbackAccent: '#f0a61a',
      chatter: true,
    },
    {
      id: 'tea-apprentice',
      archetypeId: 'pantry-head-cook',
      name: 'Chai Kettle Helper',
      role: 'Coach PC · Galley',
      coach: 'PC',
      sprite: 'tea_apprentice',
      x: 5084,
      y: 218,
      w: 94,
      h: 102,
      sortY: 205,
      flip: false,
      radius: 155,
      side: 'north',
      line: amb('tea-apprentice').line,
      gloss: amb('tea-apprentice').gloss,
      ambientVoiceText: amb('tea-apprentice').voiceText,
      fallbackColor: '#e6a04e',
      fallbackAccent: '#f6ecd9',
    },
    {
      id: 'cricketer-kid',
      archetypeId: 'tolly-buff',
      name: 'Junior Cricket Fan',
      role: 'Coach PC · South Counter',
      coach: 'PC',
      sprite: 'cricketer_kid',
      x: 5384,
      y: 524,
      w: 94,
      h: 98,
      sortY: 536,
      flip: false,
      radius: 155,
      side: 'south',
      line: amb('cricketer-kid').line,
      gloss: amb('cricketer-kid').gloss,
      ambientVoiceText: amb('cricketer-kid').voiceText,
      fallbackColor: '#1c63c7',
      fallbackAccent: '#f5a623',
      chatter: true,
    },
    {
      id: 'balloon-kid-mom',
      archetypeId: 'snack-aunty',
      name: 'Balloon Kid & Mom',
      role: 'Platform 1 · West Bench',
      coach: 'PLATFORM',
      sprite: 'balloon_kid_mom',
      x: 2650,
      y: 676,
      w: 112,
      h: 108,
      flip: false,
      radius: 150,
      side: 'south',
      line: amb('balloon-kid-mom').line,
      gloss: amb('balloon-kid-mom').gloss,
      ambientVoiceText: amb('balloon-kid-mom').voiceText,
      fallbackColor: '#5a8f5e',
      fallbackAccent: '#f07167',
    },
    {
      id: 'station-coolie',
      archetypeId: 'berth-negotiator-uncle',
      name: 'Red-Kurta Station Coolie',
      role: 'Platform 1 · Trolley',
      coach: 'PLATFORM',
      sprite: 'station_coolie',
      x: 2890,
      y: 682,
      w: 98,
      h: 108,
      flip: false,
      radius: 150,
      side: 'south',
      line: amb('station-coolie').line,
      gloss: amb('station-coolie').gloss,
      ambientVoiceText: amb('station-coolie').voiceText,
      fallbackColor: '#c9382a',
      fallbackAccent: '#f2c14e',
    },
    {
      id: 'book-vendor',
      archetypeId: 'bengali-didi',
      name: 'Platform Book & Comic Vendor',
      role: 'Platform 1 · East Bench',
      coach: 'PLATFORM',
      sprite: 'book_vendor',
      x: 3120,
      y: 676,
      w: 102,
      h: 106,
      flip: false,
      radius: 155,
      side: 'south',
      line: amb('book-vendor').line,
      gloss: amb('book-vendor').gloss,
      ambientVoiceText: amb('book-vendor').voiceText,
      fallbackColor: '#4c7e8c',
      fallbackAccent: '#e8c488',
    },
    {
      id: 'jhalmuri-seller',
      archetypeId: 'pantry-head-cook',
      name: 'Jhalmuri Hawker',
      role: 'Platform 1 · Stall',
      coach: 'PLATFORM',
      sprite: 'jhalmuri_seller',
      x: 3690,
      y: 680,
      w: 102,
      h: 108,
      flip: false,
      radius: 165,
      side: 'south',
      line: amb('jhalmuri-seller').line,
      gloss: amb('jhalmuri-seller').gloss,
      ambientVoiceText: amb('jhalmuri-seller').voiceText,
      fallbackColor: '#f6f2e8',
      fallbackAccent: '#c93e16',
      chatter: true,
    },

    // ---------------- 12 PAN-INDIA MEME LEGENDS (D1 · MEME EXPRESS + Marquee Spots!) ----------------
    // D1 Bay 0 North (3718, 294) — Babu Bhaiya
    {
      id: 'meme-babubhaiya',
      archetypeId: 'meme_babubhaiya',
      memeId: 'meme_babubhaiya',
      name: 'Babu Bhaiya',
      role: 'D1 Meme Express · Bay 1',
      coach: 'D1',
      sprite: 'meme_babubhaiya',
      x: 3718,
      y: 294,
      w: 104,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 3682, y: 246, w: 72, h: 36, color: '#c46824', shade: '#8c4212', trim: '#f5c842' },
      seatBox: { x: 3686, y: 248, w: 64, h: 42 },
      line: 'ये बाबूराव का स्टाइल है!',
      gloss: 'This is Baburao’s signature style!',
      ambientVoiceText: 'ये बाबूराव का स्टाइल है!',
      fallbackColor: '#f5e6c8',
      fallbackAccent: '#8c4212',
      chatter: true,
    },
    // D1 Bay 0 South (3718, 528) — Binod
    {
      id: 'meme-binod',
      archetypeId: 'meme_binod',
      memeId: 'meme_binod',
      name: 'Binod',
      role: 'D1 Meme Express · Bay 1 South',
      coach: 'D1',
      sprite: 'meme_binod',
      x: 3718,
      y: 528,
      w: 102,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 175,
      side: 'south',
      line: 'देख रहा है बिनोद?',
      gloss: 'Are you seeing this, Binod?',
      ambientVoiceText: 'देख रहा है बिनोद? सिर्फ़ बिनोद बोलो!',
      fallbackColor: '#2c6f8e',
      fallbackAccent: '#f5c842',
      chatter: true,
    },
    // D1 Bay 1 North (3950, 294) — Jalebi Uncle
    {
      id: 'meme-jalebifafda',
      archetypeId: 'meme_jalebifafda',
      memeId: 'meme_jalebifafda',
      name: 'Jalebi Uncle',
      role: 'D1 Meme Express · Bay 2',
      coach: 'D1',
      sprite: 'meme_jalebifafda',
      x: 3950,
      y: 294,
      w: 104,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 3914, y: 246, w: 72, h: 36, color: '#c46824', shade: '#8c4212', trim: '#f5c842' },
      seatBox: { x: 3918, y: 248, w: 64, h: 42 },
      line: 'એ હાલો, ગરમાગરમ જલેબી-ફાફડા!',
      gloss: 'Come on, piping hot jalebi and fafda!',
      ambientVoiceText: 'એ હાલો, ગરમાગરમ જલેબી અને ફાફડા ખાઓ!',
      fallbackColor: '#f0a61a',
      fallbackAccent: '#fff2cc',
      chatter: true,
    },
    // D1 Bay 1 South (3950, 528) — Land Kara De
    {
      id: 'meme-landkarade',
      archetypeId: 'meme_landkarade',
      memeId: 'meme_landkarade',
      name: 'Land Kara De',
      role: 'D1 Meme Express · Bay 2 South',
      coach: 'D1',
      sprite: 'meme_landkarade',
      x: 3950,
      y: 528,
      w: 104,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 175,
      side: 'south',
      line: 'भाई लैंड करा दे, बहुत ऊँचा है!',
      gloss: 'Bro please land me, it is way too high!',
      ambientVoiceText: 'भाई लैंड करा दे, बहुत ऊँचा है!',
      fallbackColor: '#e04f2b',
      fallbackAccent: '#f7d774',
      chatter: true,
    },
    // D1 Bay 2 North (4182, 294) — Nesamani
    {
      id: 'meme-nesamani',
      archetypeId: 'meme_nesamani',
      memeId: 'meme_nesamani',
      name: 'Nesamani',
      role: 'D1 Meme Express · Bay 3',
      coach: 'D1',
      sprite: 'meme_nesamani',
      x: 4182,
      y: 294,
      w: 104,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 4146, y: 246, w: 72, h: 36, color: '#c46824', shade: '#8c4212', trim: '#f5c842' },
      seatBox: { x: 4150, y: 248, w: 64, h: 42 },
      line: 'ஆணி புடுங்க வேண்டாம், தம்பி!',
      gloss: 'No need to pull out the nail, brother!',
      ambientVoiceText: 'ஆணி புடுங்க வேண்டாம், தம்பி!',
      fallbackColor: '#2c8f7d',
      fallbackAccent: '#f5e6c8',
      chatter: true,
    },
    // D1 Bay 2 South (4182, 528) — Brahmi Uncle
    {
      id: 'meme-brahmi',
      archetypeId: 'meme_brahmi',
      memeId: 'meme_brahmi',
      name: 'Brahmi Uncle',
      role: 'D1 Meme Express · Bay 3 South',
      coach: 'D1',
      sprite: 'meme_brahmi',
      x: 4182,
      y: 528,
      w: 104,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 175,
      side: 'south',
      line: 'ఏంట్రా ఇది, నాకే అర్థం కావట్లేదు!',
      gloss: 'What is this, even I cannot figure it out!',
      ambientVoiceText: 'ఏంట్రా ఇది, నాకే అర్థం కావట్లేదు!',
      fallbackColor: '#c43e6b',
      fallbackAccent: '#f5d061',
      chatter: true,
    },
    // D1 Bay 3 North (4414, 294) — Mundu Hero
    {
      id: 'meme-munduhero',
      archetypeId: 'meme_munduhero',
      memeId: 'meme_munduhero',
      name: 'Mundu Hero',
      role: 'D1 Meme Express · Bay 4',
      coach: 'D1',
      sprite: 'meme_munduhero',
      x: 4414,
      y: 294,
      w: 104,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      seat: { x: 4378, y: 246, w: 72, h: 36, color: '#c46824', shade: '#8c4212', trim: '#f5c842' },
      seatBox: { x: 4382, y: 248, w: 64, h: 42 },
      line: 'സവാരി ഗിരിഗിരി! പൊളിച്ചു മോനേ!',
      gloss: 'Savaari girigiri! Awesome job, kid!',
      ambientVoiceText: 'സവാരി ഗിരിഗിരി! പൊളിച്ചു മോനേ!',
      fallbackColor: '#f6efe2',
      fallbackAccent: '#d9a441',
      chatter: true,
    },
    // D1 Bay 3 South (4414, 528) — Bihu Buddy (Assamese!)
    {
      id: 'meme-bihu',
      archetypeId: 'meme_bihu',
      memeId: 'meme_bihu',
      name: 'Bihu Buddy',
      role: 'D1 Meme Express · Bay 4 South',
      coach: 'D1',
      sprite: 'meme_bihu',
      x: 4414,
      y: 528,
      w: 104,
      h: 108,
      sortY: 536,
      flip: false,
      radius: 175,
      side: 'south',
      line: 'কি খবৰ বন্ধু? বিহু নাচোঁ আহা!',
      gloss: 'What is the news friend? Come dance Bihu!',
      ambientVoiceText: 'কি খবৰ বন্ধু? বিহু নাচোঁ আহা!',
      fallbackColor: '#f5f0e6',
      fallbackAccent: '#c9382a',
      chatter: true,
    },
    // D1 East Festival Corner (4590, 290) — Adda Dada
    {
      id: 'meme-addadada',
      archetypeId: 'meme_addadada',
      memeId: 'meme_addadada',
      name: 'Adda Dada',
      role: 'D1 Meme Express · East Corner',
      coach: 'D1',
      sprite: 'meme_addadada',
      x: 4590,
      y: 290,
      w: 102,
      h: 112,
      flip: false,
      radius: 175,
      side: 'north',
      standCol: { x: 4570, y: 268, w: 40, h: 24 },
      line: 'ওরে দাদা, ভাঁড়ের চা আর জমজমাট আড্ডা!',
      gloss: 'Hey brother, clay-cup tea and lively adda!',
      ambientVoiceText: 'ওরে দাদা, ভাঁড়ের চা আর জমজমাট আড্ডা!',
      fallbackColor: '#e8d9bd',
      fallbackAccent: '#9e322a',
      chatter: true,
    },
    // Marquee Spot 1: S2 Bay 1 North (2746, 294) — Peak Blr Techie
    {
      id: 'meme-peakblr',
      archetypeId: 'meme_peakblr',
      memeId: 'meme_peakblr',
      name: 'Peak Blr Techie',
      role: 'Coach S2 · Bay 2 (Startup Seat)',
      coach: 'S2',
      sprite: 'meme_peakblr',
      x: 2746,
      y: 294,
      w: 100,
      h: 112,
      flip: false,
      radius: 170,
      side: 'north',
      seat: { x: 2710, y: 246, w: 72, h: 36, color: '#2e4a63', shade: '#1f3447', trim: '#527796' },
      seatBox: { x: 2714, y: 248, w: 64, h: 42 },
      line: 'ಮಗಾ, ಫಿಲ್ಟರ್ ಕಾಫಿ ಕುಡಿಯೋಣ, ಪಿಚ್ ರೆಡಿ!',
      gloss: 'Bro, let us drink filter coffee, pitch deck ready!',
      ambientVoiceText: 'ಮಗಾ, ಫಿಲ್ಟರ್ ಕಾಫಿ ಕುಡಿಯೋಣ, ಪಿಚ್ ರೆಡಿ!',
      fallbackColor: '#1f64b0',
      fallbackAccent: '#f5c842',
      chatter: true,
    },
    // Marquee Spot 2: PC East South Open Pocket (5560, 524) — Chicha
    {
      id: 'meme-chicha',
      archetypeId: 'meme_chicha',
      memeId: 'meme_chicha',
      name: 'Chicha',
      role: 'Coach PC · Chai Corner',
      coach: 'PC',
      sprite: 'meme_chicha',
      x: 5560,
      y: 524,
      w: 102,
      h: 110,
      sortY: 536,
      flip: true,
      radius: 170,
      side: 'south',
      line: 'अरे चचा, लाइट लेलो, ईरानी चाय पियो!',
      gloss: 'Take it easy, uncle — drink some Irani chai!',
      ambientVoiceText: 'अरे चचा, लाइट लेलो, ईरानी चाय पियो!',
      fallbackColor: '#4d8252',
      fallbackAccent: '#f6ecd9',
      chatter: true,
    },
    // Marquee Spot 3: PLATFORM East Bazaar outside D1 (4340, 680) — Systumm Bhaiya
    {
      id: 'meme-systumm',
      archetypeId: 'meme_systumm',
      memeId: 'meme_systumm',
      name: 'Systumm Bhaiya',
      role: 'Platform 1 · Meme Bazaar',
      coach: 'PLATFORM',
      sprite: 'meme_systumm',
      x: 4340,
      y: 680,
      w: 104,
      h: 112,
      flip: false,
      radius: 175,
      side: 'south',
      line: 'अरे भाई, पूरा सिस्टम सेट है!',
      gloss: 'Hey brother, the whole system is set!',
      ambientVoiceText: 'अरे भाई, पूरा सिस्टम सेट है!',
      fallbackColor: '#16283c',
      fallbackAccent: '#ff9f1c',
      chatter: true,
    },
  ];
  return placements.map((npc) => {
    // Meme Legends are placed with hard-coded home-language catchphrases;
    // the proximity bubble + TTS must speak the ACTIVE route's language.
    // ambientLineForRoute returns the catchphrase on its home route and a
    // route-pure ambient line everywhere else.
    if (!npc.id.startsWith('meme-')) return npc;
    const amb = ambientLineForRoute(npc.id, routeId);
    return { ...npc, line: amb.line, gloss: amb.gloss, ambientVoiceText: amb.voiceText };
  });
}

export function buildWorldGeometry(npcs: NpcPlacement[] = buildNpcs()): WorldGeometry {
  const berths: BerthDef[] = [];
  const tables: TableDef[] = [];
  const windows: WindowDef[] = [];
  const partitions: PartitionDef[] = [];
  const fans: FanDef[] = [];
  const props: PropDef[] = [];
  const washrooms: WashroomDef[] = [];
  const counters: CounterDef[] = [];
  const colliders: ColliderRect[] = [];
  const gangwayDoors: GangwayDoorState[] = [];
  const platformDoors: PlatformDoorDef[] = [];
  const luggage: LuggageDef[] = [];

  const pushCol = (x: number, y: number, w: number, h: number, tag: string, haltGate = false) => {
    colliders.push({ x, y, w, h, tag, haltGate });
  };

  // South exit doorways connecting S2, D1 & PC onto the 60s Halt Platform
  const s2DoorX0 = COACHES[2].x1 - 118;
  const s2DoorX1 = COACHES[2].x1 - 32;
  const d1DoorX0 = COACHES[3].x1 - 118;
  const d1DoorX1 = COACHES[3].x1 - 32;
  const pcDoorX0 = COACHES[4].x0 + 38;
  const pcDoorX1 = COACHES[4].x0 + 124;

  platformDoors.push(
    { id: 'PD-S2', coachId: 'S2', x0: s2DoorX0, x1: s2DoorX1, yTop: WORLD.southWallTop, yBottom: WORLD.southWallBottom, open: 0 },
    { id: 'PD-D1', coachId: 'D1', x0: d1DoorX0, x1: d1DoorX1, yTop: WORLD.southWallTop, yBottom: WORLD.southWallBottom, open: 0 },
    { id: 'PD-PC', coachId: 'PC', x0: pcDoorX0, x1: pcDoorX1, yTop: WORLD.southWallTop, yBottom: WORLD.southWallBottom, open: 0 },
  );

  // Outer north & south coach walls (carve out platform exit doorways on S2, D1 & PC!)
  for (const c of COACHES) {
    pushCol(c.x0, WORLD.northWallTop, c.x1 - c.x0, WORLD.northWallBottom - WORLD.northWallTop, `${c.id}-north-wall`);
    const doors = platformDoors.filter((d) => d.coachId === c.id).sort((a, b) => a.x0 - b.x0);
    if (doors.length === 0) {
      pushCol(c.x0, WORLD.southWallTop, c.x1 - c.x0, WORLD.southWallBottom - WORLD.southWallTop, `${c.id}-south-wall`);
    } else {
      let cursor = c.x0;
      for (const d of doors) {
        if (d.x0 > cursor) {
          pushCol(cursor, WORLD.southWallTop, d.x0 - cursor, WORLD.southWallBottom - WORLD.southWallTop, `${c.id}-south-wall`);
        }
        // Dynamic halt-gate collider: seals doorway when train is moving, opens when halted!
        pushCol(d.x0, WORLD.southWallTop, d.x1 - d.x0, WORLD.southWallBottom - WORLD.southWallTop, `${d.id}-gate`, true);
        cursor = d.x1;
      }
      if (cursor < c.x1) {
        pushCol(cursor, WORLD.southWallTop, c.x1 - cursor, WORLD.southWallBottom - WORLD.southWallTop, `${c.id}-south-wall-tail`);
      }
    }
  }

  // Far-left (A1) & far-right (PC) sealed bulkhead end walls
  pushCol(COACHES[0].x0 - 16, WORLD.floorTop, 28, WORLD.floorBottom - WORLD.floorTop, 'A1-left-bulkhead');
  pushCol(COACHES[COACHES.length - 1].x1 - 12, WORLD.floorTop, 28, WORLD.floorBottom - WORLD.floorTop, 'PC-right-bulkhead');

  // Gangway side railings + end walls + animated vestibule door state
  for (const g of GANGWAYS) {
    pushCol(g.x0, WORLD.floorTop, g.x1 - g.x0, g.yTop - WORLD.floorTop, `${g.id}-north-bellows`);
    pushCol(g.x0, g.yBottom, g.x1 - g.x0, WORLD.floorBottom - g.yBottom, `${g.id}-south-bellows`);

    pushCol(g.x0 - 14, WORLD.floorTop, 16, g.yTop - WORLD.floorTop, `${g.id}-left-wall-top`);
    pushCol(g.x0 - 14, g.yBottom, 16, WORLD.floorBottom - g.yBottom, `${g.id}-left-wall-bot`);
    pushCol(g.x1 - 2, WORLD.floorTop, 16, g.yTop - WORLD.floorTop, `${g.id}-right-wall-top`);
    pushCol(g.x1 - 2, g.yBottom, 16, WORLD.floorBottom - g.yBottom, `${g.id}-right-wall-bot`);

    gangwayDoors.push({
      id: g.id,
      cx: (g.x0 + g.x1) / 2,
      cy: (g.yTop + g.yBottom) / 2,
      leftWallX: g.x0,
      rightWallX: g.x1,
      yTop: g.yTop + 8,
      yBottom: g.yBottom - 8,
      open: 0,
    });
  }

  // Platform perimeter bounds (only reachable when halted)
  pushCol(WORLD.platformX0, WORLD.platformBottom - 10, WORLD.platformX1 - WORLD.platformX0, 18, 'PLAT-south-edge');
  pushCol(WORLD.platformX0 - 14, WORLD.platformTop, 14, WORLD.platformBottom - WORLD.platformTop, 'PLAT-west-edge');
  pushCol(WORLD.platformX1, WORLD.platformTop, 14, WORLD.platformBottom - WORLD.platformTop, 'PLAT-east-edge');
  // Seal the small gaps along platform north edge beneath gangways G3 & G4
  pushCol(GANGWAYS[2].x0, WORLD.southWallTop, GANGWAYS[2].x1 - GANGWAYS[2].x0, WORLD.southWallBottom - WORLD.southWallTop, 'PLAT-gangway-G3-gap');
  pushCol(GANGWAYS[3].x0, WORLD.southWallTop, GANGWAYS[3].x1 - GANGWAYS[3].x0, WORLD.southWallBottom - WORLD.southWallTop, 'PLAT-gangway-G4-gap');

  // ---------------- COACH A1 (2AC — Royal calm wide 2-berth bays) ----------------
  {
    const c = COACHES[0];
    props.push({ kind: 'mat', x: c.x1 - 74, y: 344, w: 56, h: 72 });
    props.push({ kind: 'luggage-stack', x: c.x0 + 18, y: WORLD.floorTop + 16, w: 68, h: 112 });
    pushCol(c.x0 + 18, WORLD.floorTop + 16, 68, 112, 'A1-luggage-rack');

    const bayStartX = c.x0 + 150;
    const bayW = 286;
    const pitch = 310;
    for (let i = 0; i < 3; i++) {
      const bx = bayStartX + i * pitch;
      const numBase = 1 + i * 4;
      partitions.push({
        x: bx - 7, y: WORLD.floorTop, w: 14, h: 176, coach: 'A1',
        curtain: true, curtainColor: c.curtainColor,
      });
      pushCol(bx - 7, WORLD.floorTop, 14, 176, `A1-part-${i}`);
      if (i === 2) {
        partitions.push({
          x: bx + bayW - 7, y: WORLD.floorTop, w: 14, h: 176, coach: 'A1',
          curtain: true, curtainColor: c.curtainColor,
        });
        pushCol(bx + bayW - 7, WORLD.floorTop, 14, 176, 'A1-part-end');
      }

      windows.push({
        x: bx + 48, w: bayW - 96, side: 'north', coach: 'A1', bars: false,
        curtainColor: c.curtainColor,
      });

      const lb: BerthDef = {
        coach: 'A1', x: bx + 10, y: WORLD.floorTop + 8, w: 78, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[i % c.blanketColors.length],
        ac: true, plush: true,
      };
      berths.push(lb);
      pushCol(lb.x, lb.y, lb.w, lb.h - 24, `A1-lb-${i}`);

      const rb: BerthDef = {
        coach: 'A1', x: bx + bayW - 88, y: WORLD.floorTop + 8, w: 78, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase + 2,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i + 1) % c.blanketColors.length],
        ac: true, plush: true,
      };
      berths.push(rb);
      pushCol(rb.x, rb.y, rb.w, rb.h - 24, `A1-rb-${i}`);

      const tb: TableDef = {
        x: bx + bayW / 2 - 42, y: WORLD.floorTop + 14, w: 84, h: 52,
        coach: 'A1', prop: i === 0 ? 'book' : (i === 1 ? 'chai-glass' : 'tiffin-flower'),
        lamp: true,
      };
      tables.push(tb);
      pushCol(tb.x, tb.y, tb.w, tb.h, `A1-table-${i}`);

      // Warm brass bedside lamp sconces mounted on outer partitions
      props.push({ kind: 'lamp-sconce', x: bx + 10, y: WORLD.floorTop + 4, w: 12, h: 12 });
      props.push({ kind: 'lamp-sconce', x: bx + bayW - 22, y: WORLD.floorTop + 4, w: 12, h: 12 });

      fans.push({ x: bx + bayW / 2, y: WORLD.aisleTop + 12, phase: i * 1.3, speed: 5.2 });

      const sb: BerthDef = {
        coach: 'A1', x: bx + 24, y: WORLD.aisleBottom + 18, w: 236, h: 82,
        orientation: 'horiz', pillowSide: i % 2 === 0 ? 'west' : 'east', number: numBase + 3,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i + 2) % c.blanketColors.length],
        ac: true, plush: true,
      };
      berths.push(sb);
      pushCol(sb.x, sb.y - 6, sb.w, sb.h + 6, `A1-sb-${i}`);
      windows.push({
        x: bx + 52, w: bayW - 104, side: 'south', coach: 'A1', bars: false,
        curtainColor: c.curtainColor,
      });

      luggage.push({
        x: bx + 42 + (i % 2) * 70,
        y: WORLD.aisleBottom + 8,
        w: 48, h: 18,
        color: i === 1 ? '#6e3a2d' : '#4a3a30',
      });
    }
  }

  // ---------------- COACH B2 (3AC Family) ----------------
  {
    const c = COACHES[1];
    washrooms.push({
      x: c.x0 + 12, y: WORLD.floorTop, w: 138, h: 162, side: 'north', label: 'WC',
    });
    pushCol(c.x0 + 12, WORLD.floorTop, 138, 162, 'B2-wc-north');

    washrooms.push({
      x: c.x0 + 12, y: WORLD.aisleBottom + 6, w: 138, h: WORLD.floorBottom - (WORLD.aisleBottom + 6), side: 'south', label: 'WASH',
    });
    pushCol(c.x0 + 12, WORLD.aisleBottom + 6, 138, WORLD.floorBottom - (WORLD.aisleBottom + 6), 'B2-wc-south');

    const bayStartX = c.x0 + 186;
    const bayW = 244;
    const pitch = 258;
    for (let i = 0; i < 3; i++) {
      const bx = bayStartX + i * pitch;
      const numBase = 1 + i * 8;
      partitions.push({
        x: bx - 7, y: WORLD.floorTop, w: 14, h: 174, coach: 'B2',
        curtain: true, curtainColor: c.curtainColor,
      });
      if (i === 2) {
        partitions.push({
          x: bx + bayW - 7, y: WORLD.floorTop, w: 14, h: 174, coach: 'B2',
          curtain: true, curtainColor: c.curtainColor,
        });
        pushCol(bx + bayW - 7, WORLD.floorTop, 14, 174, 'B2-part-end');
      }
      pushCol(bx - 7, WORLD.floorTop, 14, 174, `B2-part-${i}`);

      windows.push({
        x: bx + 44, w: bayW - 88, side: 'north', coach: 'B2', bars: false,
        curtainColor: c.curtainColor,
      });

      const lb: BerthDef = {
        coach: 'B2', x: bx + 8, y: WORLD.floorTop + 8, w: 68, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2) % c.blanketColors.length],
        ac: true,
      };
      berths.push(lb);
      pushCol(lb.x, lb.y, lb.w, lb.h - 24, `B2-lb-${i}`);

      const rb: BerthDef = {
        coach: 'B2', x: bx + bayW - 76, y: WORLD.floorTop + 8, w: 68, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase + 3,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2 + 1) % c.blanketColors.length],
        ac: true,
      };
      berths.push(rb);
      pushCol(rb.x, rb.y, rb.w, rb.h - 24, `B2-rb-${i}`);

      const tb: TableDef = {
        x: bx + bayW / 2 - 36, y: WORLD.floorTop + 14, w: 72, h: 48,
        coach: 'B2', prop: i === 1 ? 'tiffin-flower' : (i === 0 ? 'newspaper' : 'bottle'),
      };
      tables.push(tb);
      pushCol(tb.x, tb.y, tb.w, tb.h, `B2-table-${i}`);

      fans.push({ x: bx + bayW / 2, y: WORLD.aisleTop + 10, phase: i * 1.1, speed: 5.8 });

      const sb: BerthDef = {
        coach: 'B2', x: bx + 18, y: WORLD.aisleBottom + 18, w: 204, h: 82,
        orientation: 'horiz', pillowSide: i % 2 === 0 ? 'west' : 'east', number: numBase + 6,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i + 3) % c.blanketColors.length],
        ac: true,
      };
      berths.push(sb);
      pushCol(sb.x, sb.y - 6, sb.w, sb.h + 6, `B2-sb-${i}`);
      windows.push({
        x: bx + 46, w: bayW - 92, side: 'south', coach: 'B2', bars: false,
        curtainColor: c.curtainColor,
      });

      luggage.push({
        x: bx + 32 + (i % 2) * 58,
        y: WORLD.aisleBottom + 8,
        w: 44, h: 18,
        color: i === 0 ? '#7c4c2b' : (i === 1 ? '#8a3d33' : '#3a5743'),
      });
    }
  }

  // ---------------- COACH S2 (Sleeper — Starting Coach!) ----------------
  {
    const c = COACHES[2];
    props.push({ kind: 'mat', x: c.x0 + 18, y: 344, w: 56, h: 72 });
    props.push({ kind: 'luggage-stack', x: c.x0 + 16, y: WORLD.floorTop + 16, w: 68, h: 112 });
    pushCol(c.x0 + 16, WORLD.floorTop + 16, 68, 112, 'S2-luggage-rack');

    const bayStartX = c.x0 + 96;
    const bayW = 228;
    const pitch = 238;
    for (let i = 0; i < 4; i++) {
      const bx = bayStartX + i * pitch;
      const numBase = 1 + i * 8;
      partitions.push({ x: bx - 6, y: WORLD.floorTop, w: 12, h: 174, coach: 'S2' });
      pushCol(bx - 6, WORLD.floorTop, 12, 174, `S2-part-${i}`);
      if (i === 3) {
        partitions.push({ x: bx + bayW - 6, y: WORLD.floorTop, w: 12, h: 174, coach: 'S2' });
        pushCol(bx + bayW - 6, WORLD.floorTop, 12, 174, 'S2-part-end');
      }

      windows.push({ x: bx + 34, w: bayW - 68, side: 'north', coach: 'S2', bars: true });

      const lb: BerthDef = {
        coach: 'S2', x: bx + 7, y: WORLD.floorTop + 8, w: 64, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2) % c.blanketColors.length],
        ac: false,
      };
      berths.push(lb);
      pushCol(lb.x, lb.y, lb.w, lb.h - 24, `S2-lb-${i}`);

      const rb: BerthDef = {
        coach: 'S2', x: bx + bayW - 71, y: WORLD.floorTop + 8, w: 64, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase + 3,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2 + 1) % c.blanketColors.length],
        ac: false,
      };
      berths.push(rb);
      pushCol(rb.x, rb.y, rb.w, rb.h - 24, `S2-rb-${i}`);

      const tb: TableDef = {
        x: bx + bayW / 2 - 34, y: WORLD.floorTop + 14, w: 68, h: 48,
        coach: 'S2',
        prop: i === 1 ? 'cards' : (i === 2 ? 'chai-glass' : (i === 3 ? 'powerbank' : 'bottle')),
      };
      tables.push(tb);
      pushCol(tb.x, tb.y, tb.w, tb.h, `S2-table-${i}`);

      fans.push({ x: bx + bayW / 2, y: WORLD.aisleTop + 26, phase: i * 1.45, speed: 6.4 });

      const occupiedBySquad = i === 1;
      const sb: BerthDef = {
        coach: 'S2', x: bx + 16, y: WORLD.aisleBottom + 18, w: 196, h: 82,
        orientation: 'horiz', pillowSide: i % 2 === 0 ? 'west' : 'east', number: numBase + 6,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i + 2) % c.blanketColors.length],
        ac: false,
        occupied: occupiedBySquad,
      };
      berths.push(sb);
      pushCol(sb.x, sb.y - 6, sb.w, sb.h + 6, `S2-sb-${i}`);
      windows.push({ x: bx + 38, w: bayW - 76, side: 'south', coach: 'S2', bars: true });

      if (!occupiedBySquad) {
        luggage.push({
          x: bx + 26 + ((i + 1) % 2) * 74,
          y: WORLD.aisleBottom + 9,
          w: 46, h: 17,
          color: i % 2 === 0 ? '#93442a' : '#6f4e2e',
        });
      }
    }

    // Boarding mat at south platform doorway
    props.push({ kind: 'door-mat', x: s2DoorX0 + 16, y: WORLD.floorBottom - 18, w: 54, h: 16 });
  }

  // ---------------- COACH D1 (MEME EXPRESS — Festive Saffron Adda Coach!) ----------------
  {
    const c = COACHES[3];
    props.push({ kind: 'mat', x: c.x0 + 18, y: 344, w: 56, h: 72 });
    props.push({ kind: 'luggage-stack', x: c.x0 + 16, y: WORLD.floorTop + 16, w: 54, h: 108 });
    pushCol(c.x0 + 16, WORLD.floorTop + 16, 54, 108, 'D1-luggage-rack');

    const bayStartX = c.x0 + 84; // 3606
    const bayW = 224;
    const pitch = 232;
    for (let i = 0; i < 4; i++) {
      const bx = bayStartX + i * pitch;
      const numBase = 1 + i * 6;
      partitions.push({
        x: bx - 6, y: WORLD.floorTop, w: 12, h: 174, coach: 'D1',
        curtain: true, curtainColor: c.curtainColor,
      });
      pushCol(bx - 6, WORLD.floorTop, 12, 174, `D1-part-${i}`);
      if (i === 3) {
        partitions.push({
          x: bx + bayW - 6, y: WORLD.floorTop, w: 12, h: 174, coach: 'D1',
          curtain: true, curtainColor: c.curtainColor,
        });
        pushCol(bx + bayW - 6, WORLD.floorTop, 12, 174, 'D1-part-end');
      }

      windows.push({
        x: bx + 36, w: bayW - 72, side: 'north', coach: 'D1', bars: false,
        curtainColor: c.curtainColor,
      });

      const lb: BerthDef = {
        coach: 'D1', x: bx + 8, y: WORLD.floorTop + 8, w: 62, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2) % c.blanketColors.length],
        ac: false, plush: true,
      };
      berths.push(lb);
      pushCol(lb.x, lb.y, lb.w, lb.h - 24, `D1-lb-${i}`);

      const rb: BerthDef = {
        coach: 'D1', x: bx + bayW - 70, y: WORLD.floorTop + 8, w: 62, h: 162,
        orientation: 'vert', pillowSide: 'north', number: numBase + 2,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i * 2 + 1) % c.blanketColors.length],
        ac: false, plush: true,
      };
      berths.push(rb);
      pushCol(rb.x, rb.y, rb.w, rb.h - 24, `D1-rb-${i}`);

      const tb: TableDef = {
        x: bx + bayW / 2 - 34, y: WORLD.floorTop + 14, w: 68, h: 48,
        coach: 'D1',
        prop: i === 0 ? 'chai-glass' : (i === 1 ? 'tiffin-flower' : (i === 2 ? 'cards' : 'book')),
        lamp: true,
      };
      tables.push(tb);
      pushCol(tb.x, tb.y, tb.w, tb.h, `D1-table-${i}`);

      // Festive warm marigold sconces in every adda bay
      props.push({ kind: 'lamp-sconce', x: bx + 8, y: WORLD.floorTop + 4, w: 12, h: 12 });
      props.push({ kind: 'lamp-sconce', x: bx + bayW - 20, y: WORLD.floorTop + 4, w: 12, h: 12 });

      fans.push({ x: bx + bayW / 2, y: WORLD.aisleTop + 18, phase: i * 1.15, speed: 6.0 });

      const sb: BerthDef = {
        coach: 'D1', x: bx + 14, y: WORLD.aisleBottom + 18, w: 196, h: 82,
        orientation: 'horiz', pillowSide: i % 2 === 0 ? 'west' : 'east', number: numBase + 5,
        color: c.berthColor, shade: c.berthShade, trim: c.berthTrim,
        blanket: c.blanketColors[(i + 3) % c.blanketColors.length],
        ac: false, plush: true,
      };
      berths.push(sb);
      pushCol(sb.x, sb.y - 6, sb.w, sb.h + 6, `D1-sb-${i}`);
      windows.push({
        x: bx + 38, w: bayW - 76, side: 'south', coach: 'D1', bars: false,
        curtainColor: c.curtainColor,
      });

      luggage.push({
        x: bx + 28 + (i % 2) * 70,
        y: WORLD.aisleBottom + 9,
        w: 44, h: 17,
        color: i % 2 === 0 ? '#a84423' : '#6f4222',
      });
    }

    // Boarding mat at D1 south platform doorway (4544..4630)
    props.push({ kind: 'door-mat', x: d1DoorX0 + 16, y: WORLD.floorBottom - 18, w: 54, h: 16 });
  }

  // ---------------- COACH PC (Pantry & Service Car) ----------------
  {
    const c = COACHES[4];
    counters.push({
      x: c.x0 + 180, y: WORLD.floorTop + 56, w: 560, h: 72,
      kind: 'pantry-main',
    });
    // Head cook stands cleanly behind counter (y: 150..210), counter collider blocks walking into him
    pushCol(c.x0 + 180, WORLD.floorTop + 56, 560, 72, 'PC-main-counter');

    // Back service windows + hanging ladle rack silhouette
    windows.push({ x: c.x0 + 190, w: 150, side: 'north', coach: 'PC', bars: true });
    windows.push({ x: c.x0 + 390, w: 150, side: 'north', coach: 'PC', bars: true });
    windows.push({ x: c.x0 + 590, w: 150, side: 'north', coach: 'PC', bars: true });
    props.push({ kind: 'ladle-rack', x: c.x0 + 470, y: WORLD.floorTop + 10, w: 120, h: 16 });

    counters.push({
      x: c.x0 + 180, y: WORLD.aisleBottom + 24, w: 280, h: 74,
      kind: 'crate-shelf',
    });
    pushCol(c.x0 + 180, WORLD.aisleBottom + 24, 280, 74, 'PC-south-crates');

    counters.push({
      x: c.x0 + 506, y: WORLD.aisleBottom + 24, w: 224, h: 74,
      kind: 'prep-table',
    });
    pushCol(c.x0 + 506, WORLD.aisleBottom + 24, 224, 74, 'PC-prep-table');

    windows.push({ x: c.x0 + 210, w: 190, side: 'south', coach: 'PC', bars: true });
    windows.push({ x: c.x0 + 510, w: 190, side: 'south', coach: 'PC', bars: true });

    fans.push({ x: c.x0 + 290, y: WORLD.aisleTop + 14, phase: 0.4, speed: 6.2 });
    fans.push({ x: c.x0 + 560, y: WORLD.aisleTop + 14, phase: 2.1, speed: 6.2 });

    props.push({ kind: 'brake-wheel', x: c.x1 - 44, y: 270, w: 30, h: 30 });
    props.push({ kind: 'tiffin-tower', x: c.x0 + 790, y: WORLD.floorTop + 26, w: 46, h: 46 });
    pushCol(c.x0 + 784, WORLD.floorTop + 20, 62, 56, 'PC-tiffin-tower');

    props.push({ kind: 'door-mat', x: pcDoorX0 + 16, y: WORLD.floorBottom - 18, w: 54, h: 16 });
  }

  // ---------------- PLATFORM · 60s Halt Bazaar (Widened Concrete Station Strip 2320..5620) ----------------
  {
    const py = WORLD.platformTop;
    // Glowing Chai Stall canopy
    props.push({ kind: 'platform-chai-stall', x: 3780, y: py + 44, w: 170, h: 68, label: 'CHAI · GARAM' });
    pushCol(3786, py + 52, 158, 56, 'PLAT-chai-stall');

    // Classic yellow wooden benches
    props.push({ kind: 'platform-bench', x: 2560, y: py + 72, w: 120, h: 34 });
    pushCol(2560, py + 72, 120, 34, 'PLAT-bench-1');
    props.push({ kind: 'platform-bench', x: 2940, y: py + 72, w: 120, h: 34 });
    pushCol(2940, py + 72, 120, 34, 'PLAT-bench-2');

    // Hanging station nameboard & round railway clock
    props.push({ kind: 'platform-nameboard', x: 3280, y: py + 12, w: 220, h: 38 });
    props.push({ kind: 'platform-clock', x: 3550, y: py + 18, w: 38, h: 38 });

    // Wooden crates & iconic red luggage trolley
    props.push({ kind: 'platform-trolley', x: 2780, y: py + 70, w: 86, h: 42 });
    pushCol(2780, py + 70, 86, 42, 'PLAT-trolley');
    props.push({ kind: 'platform-crate', x: 4020, y: py + 68, w: 68, h: 44, color: '#9c6838' });
    pushCol(4020, py + 68, 68, 44, 'PLAT-crate-1');
    props.push({ kind: 'platform-crate', x: 4100, y: py + 74, w: 54, h: 38, color: '#7d4d27' });
    pushCol(4100, py + 74, 54, 38, 'PLAT-crate-2');

    // Widened East Bazaar Strip outside D1 · MEME EXPRESS & PC · Pantry Car!
    props.push({ kind: 'platform-bench', x: 4600, y: py + 72, w: 120, h: 34 });
    pushCol(4600, py + 72, 120, 34, 'PLAT-bench-3');
    props.push({ kind: 'platform-nameboard', x: 4860, y: py + 12, w: 240, h: 38, label: 'D1 · MEME BAZAAR' });
    props.push({ kind: 'platform-chai-stall', x: 5160, y: py + 44, w: 170, h: 68, label: 'JALEBI · FAFDA', color: '#e07b18' });
    pushCol(5166, py + 52, 158, 56, 'PLAT-jalebi-stall');
    props.push({ kind: 'platform-bench', x: 5420, y: py + 72, w: 120, h: 34 });
    pushCol(5420, py + 72, 120, 34, 'PLAT-bench-4');
  }

  // NPC seat/stand colliders
  for (const n of npcs) {
    if (n.seatBox) {
      pushCol(n.seatBox.x, n.seatBox.y, n.seatBox.w, n.seatBox.h, `npc-seat-${n.id}`);
    } else if (n.standCol) {
      pushCol(n.standCol.x, n.standCol.y, n.standCol.w, n.standCol.h, `npc-stand-${n.id}`);
    }
  }

  return {
    berths,
    tables,
    windows,
    partitions,
    fans,
    props,
    washrooms,
    counters,
    colliders,
    gangwayDoors,
    platformDoors,
    luggage,
  };
}

export function coachAtPos(x: number, y: number): CoachZoneInfo {
  if (y > WORLD.southWallBottom - 4) {
    return { id: 'PLATFORM', label: 'HALT', name: 'Station Platform · 60s Halt' };
  }
  for (const c of COACHES) {
    if (x >= c.x0 && x <= c.x1) return { id: c.id, label: c.label, name: c.name };
  }
  for (const g of GANGWAYS) {
    if (x > g.x0 && x < g.x1) {
      return { id: g.id, label: `${g.from}↔${g.to}`, name: 'Vestibule Gangway' };
    }
  }
  const fallback = x < COACHES[0].x0 ? COACHES[0] : COACHES[COACHES.length - 1];
  return { id: fallback.id, label: fallback.label, name: fallback.name };
}

/** Backwards-compatible X-only helper. */
export function coachAtX(x: number): CoachZoneInfo {
  return coachAtPos(x, 380);
}
