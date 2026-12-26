// Word mastery, progressive hints, recall matching, funny zero-guilt repairs,
// and Sarvi's one-line compass for Swarna Vana Express.

import type { CoachId, PlayerState, RoutePack, SpeechAct } from '../../shared/contracts';
import { QUEST_FLAGS } from './quests';
import { addWordToSrs, setSrsMasterySync, type SrsWord } from './spacedRepetition';

export type WordStage = 'seen' | 'tried' | 'spoken' | 'owned';
export type HintLevel = 1 | 2 | 3 | 4;
export type JourneyScene = 'hawker' | 'ajji' | 'tte' | 'halt';

export interface AnchorWord {
  id: string;
  phraseId: string;
  native: string;
  phonetic: string;
  gloss: string;
  scene: JourneyScene;
  acceptedForms: string[];
}

export interface WordRecord {
  routeId: string;
  native: string;
  phonetic: string;
  gloss: string;
  stage: WordStage;
  uses: number;
  spokenUses: number;
  updatedAt: number;
}

export interface RecallCheck {
  matched: boolean;
  englishOnly: boolean;
  matchedWord: AnchorWord | null;
  confidence: number;
}

export interface FunnyRepair {
  scene: JourneyScene;
  npcLine: string;
  npcPhonetic: string;
  npcGloss: string;
  retryPrompt: string;
  targetWord: AnchorWord;
}

const MASTERY_KEY = 'sve_mastery_v1';

const STAGE_ORDER: Record<WordStage, number> = {
  seen: 0,
  tried: 1,
  spoken: 2,
  owned: 3,
};

const KANNADA_ANCHORS: AnchorWord[] = [
  {
    id: 'kn-hegiddiri',
    phraseId: 'kn-greet-ajji',
    native: 'ಹೇಗಿದ್ದೀರಿ',
    phonetic: 'hēgiddīri',
    gloss: 'how are you (polite)',
    scene: 'ajji',
    acceptedForms: ['hegiddiri', 'hegiddira', 'hegidira', 'hegidiri', 'namaskara'],
  },
  {
    id: 'kn-beka',
    phraseId: 'kn-greet-chai-wallah',
    native: 'ಬೇಕಾ',
    phonetic: 'bēkā',
    gloss: 'do you want?',
    scene: 'hawker',
    acceptedForms: ['beka', 'bekanna', 'beku'],
  },
  {
    id: 'kn-bisi',
    phraseId: 'kn-order-coffee',
    native: 'ಬಿಸಿ',
    phonetic: 'bisi',
    gloss: 'hot',
    scene: 'hawker',
    acceptedForms: ['bisi', 'bisi bisi', 'ondu kapi', 'ondu kaapi', 'ondu coffee', 'filter kapi', 'kapi'],
  },
  {
    id: 'kn-eshtu',
    phraseId: 'kn-numbers-how-much',
    native: 'ಎಷ್ಟು',
    phonetic: 'eṣṭu',
    gloss: 'how much / how many',
    scene: 'hawker',
    acceptedForms: ['eshtu', 'estu', 'yestu', 'yeshtu'],
  },
  {
    id: 'kn-svalpa',
    phraseId: 'kn-order-churmuri',
    native: 'ಸ್ವಲ್ಪ',
    phonetic: 'svalpa',
    gloss: 'a little',
    scene: 'ajji',
    acceptedForms: ['svalpa', 'swalpa', 'swalp'],
  },
  {
    id: 'kn-jasti',
    phraseId: 'kn-negotiate-too-much',
    native: 'ಜಾಸ್ತಿ',
    phonetic: 'jāsti',
    gloss: 'too much / extra',
    scene: 'hawker',
    acceptedForms: ['jasti', 'jaasti', 'kammi', 'kadime'],
  },
  {
    id: 'kn-dhanyavadagalu',
    phraseId: 'kn-thank-ajji',
    native: 'ಧನ್ಯವಾದಗಳು',
    phonetic: 'dhanyavādagaḷu',
    gloss: 'thank you (polite)',
    scene: 'tte',
    acceptedForms: ['dhanyavadagalu', 'dhanyavada', 'dhanyawad', 'dhanyavad'],
  },
  {
    id: 'kn-jopanavagi',
    phraseId: 'kn-thank-farewell',
    native: 'ಜೋಪಾನವಾಗಿ',
    phonetic: 'jōpānavāgi',
    gloss: 'safely / take care',
    scene: 'halt',
    acceptedForms: ['jopanavagi', 'jopana', 'hogona', 'matte sigona'],
  },
];

const PRIORITY_ACTS: SpeechAct[] = ['greet', 'order', 'numbers', 'negotiate', 'polite', 'thank'];

const COMMON_ENGLISH_MARKERS = [
  'please',
  'coffee',
  'ticket',
  'thank you',
  'thanks',
  'how much',
  'water',
  'sir',
  'reduce',
  'hot',
];

const ENGLISH_STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'be', 'do', 'to', 'of', 'in', 'on', 'at', 'or', 'it', 'me', 'my', 'you', 'for', 'and',
]);

type MasteryStore = Record<string, WordRecord>;

let memoryStore: MasteryStore = {};

function hasLocalStorage(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage !== null &&
      typeof localStorage.getItem === 'function' &&
      typeof localStorage.setItem === 'function'
    );
  } catch {
    return false;
  }
}

function loadStore(): MasteryStore {
  if (hasLocalStorage()) {
    try {
      const raw = localStorage.getItem(MASTERY_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as MasteryStore;
      if (parsed && typeof parsed === 'object') {
        memoryStore = { ...parsed };
        return parsed;
      }
      return {};
    } catch {
      return { ...memoryStore };
    }
  }
  return { ...memoryStore };
}

function saveStore(store: MasteryStore): void {
  memoryStore = { ...store };
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(MASTERY_KEY, JSON.stringify(store));
    } catch {
      /* ignore quota / restricted storage */
    }
  }
}

function recordKey(routeId: string, native: string): string {
  return `${routeId}::${native.trim()}`;
}

/**
 * Normalize text for Latin-diacritic-insensitive matching while preserving
 * Indic script combining vowel signs / virama (outside U+0300..U+036F).
 */
function normalizeText(input: string): string {
  return String(input ?? '')
    .normalize('NFC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sceneForPhrase(act: SpeechAct, coach: CoachId): JourneyScene {
  if (coach === 'PLATFORM') return 'halt';
  if (act === 'order' || act === 'numbers' || act === 'negotiate') return 'hawker';
  if (act === 'thank') return 'tte';
  return 'ajji';
}

function buildAcceptedForms(phonetic: string): string[] {
  const norm = normalizeText(phonetic);
  if (!norm) return [];
  const forms = new Set<string>([norm]);
  for (const tok of norm.split(' ')) {
    if (tok.length >= 2) forms.add(tok);
  }
  return [...forms];
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function containsWholePhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function fitLine(text: string, maxLen = 68): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const cut = slice.lastIndexOf(' ');
  return `${(cut > 24 ? slice.slice(0, cut) : slice).trimEnd()}…`;
}

export function anchorWordsForRoute(route: RoutePack): AnchorWord[] {
  if (route.id === 'kannada') {
    return KANNADA_ANCHORS.map((a) => ({ ...a, acceptedForms: [...a.acceptedForms] }));
  }

  const chosen: AnchorWord[] = [];
  const usedNatives = new Set<string>();
  const usedPhraseIds = new Set<string>();

  const pushPhrase = (p: RoutePack['phrases'][number]) => {
    const native = p.word.native.trim();
    if (!native || usedNatives.has(native) || usedPhraseIds.has(p.id)) return false;
    usedNatives.add(native);
    usedPhraseIds.add(p.id);
    const stem = normalizeText(p.word.phonetic).replace(/\s+/g, '-') || String(chosen.length + 1);
    chosen.push({
      id: `${route.id}-${stem}-${chosen.length + 1}`,
      phraseId: p.id,
      native,
      phonetic: p.word.phonetic,
      gloss: p.word.gloss,
      scene: sceneForPhrase(p.act, p.coach),
      acceptedForms: buildAcceptedForms(p.word.phonetic),
    });
    return true;
  };

  for (const act of PRIORITY_ACTS) {
    if (chosen.length >= 8) break;
    const match = route.phrases.find((p) => p.act === act && !usedNatives.has(p.word.native.trim()));
    if (match) pushPhrase(match);
  }

  // Prefer a platform phrase next so halt cold-recall gets a dedicated word.
  if (chosen.length < 8) {
    const plat = route.phrases.find((p) => p.coach === 'PLATFORM' && !usedNatives.has(p.word.native.trim()));
    if (plat) pushPhrase(plat);
  }

  for (const p of route.phrases) {
    if (chosen.length >= 8) break;
    pushPhrase(p);
  }

  return chosen;
}

export function getWordStage(routeId: string, native: string): WordStage | null {
  const store = loadStore();
  return store[recordKey(routeId, native)]?.stage ?? null;
}

export function getRouteMasteryMap(routeId: string): Record<string, WordStage> {
  const store = loadStore();
  const map: Record<string, WordStage> = {};
  for (const rec of Object.values(store)) {
    if (rec.routeId === routeId) map[rec.native] = rec.stage;
  }
  return map;
}

export function getRouteWordRecords(routeId: string): WordRecord[] {
  const store = loadStore();
  return Object.values(store)
    .filter((rec) => rec.routeId === routeId)
    .map((rec) => ({ ...rec }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function recordWordProgress(input: {
  route: RoutePack;
  native: string;
  phonetic: string;
  gloss: string;
  stage: WordStage;
  viaVoice?: boolean;
}): WordRecord {
  const native = input.native.trim();
  const phonetic = input.phonetic.trim();
  const gloss = input.gloss.trim();
  const now = Date.now();

  if (!native) {
    return {
      routeId: input.route.id,
      native,
      phonetic,
      gloss,
      stage: input.stage,
      uses: 0,
      spokenUses: 0,
      updatedAt: now,
    };
  }

  const store = loadStore();
  const key = recordKey(input.route.id, native);
  const existing = store[key];

  const uses = (existing?.uses ?? 0) + 1;
  const spokenUses = (existing?.spokenUses ?? 0) + (input.viaVoice || input.stage === 'spoken' ? 1 : 0);

  let nextStage: WordStage =
    existing && STAGE_ORDER[existing.stage] > STAGE_ORDER[input.stage]
      ? existing.stage
      : input.stage;

  if (input.stage === 'owned' || (uses >= 2 && spokenUses >= 1)) {
    nextStage = 'owned';
  }

  const record: WordRecord = {
    routeId: input.route.id,
    native,
    phonetic: phonetic || existing?.phonetic || '',
    gloss: gloss || existing?.gloss || '',
    stage: nextStage,
    uses,
    spokenUses,
    updatedAt: now,
  };

  store[key] = record;
  saveStore(store);

  addWordToSrs({
    routeId: input.route.id,
    lang: input.route.lang,
    native,
    phonetic: record.phonetic,
    gloss: record.gloss,
  });

  return { ...record };
}

function advanceMasteryFromSrs(word: SrsWord, correct: boolean): void {
  if (!correct) return;
  const native = word.native.trim();
  if (!native) return;

  const store = loadStore();
  const key = recordKey(word.routeId, native);
  const existing = store[key];
  const current: WordStage | null = existing?.stage ?? null;

  let promoted: WordStage;
  if (word.box >= 2 || current === 'spoken' || current === 'owned') {
    promoted = 'owned';
  } else if (current === 'tried') {
    promoted = 'spoken';
  } else {
    promoted = 'tried';
  }

  store[key] = {
    routeId: word.routeId,
    native,
    phonetic: word.phonetic || existing?.phonetic || '',
    gloss: word.gloss || existing?.gloss || '',
    stage: existing && STAGE_ORDER[existing.stage] > STAGE_ORDER[promoted] ? existing.stage : promoted,
    uses: (existing?.uses ?? 0) + 1,
    spokenUses: existing?.spokenUses ?? 0,
    updatedAt: Date.now(),
  };
  saveStore(store);
}

// Wire Chai Quiz reviews back into mastery without introducing a circular import.
setSrsMasterySync(advanceMasteryFromSrs);

export function hintLevelForStage(stage: WordStage | null | undefined, scene?: JourneyScene): HintLevel {
  if (scene === 'halt') return 4;
  if (stage === 'owned') return 4;
  if (stage === 'spoken') return 3;
  if (stage === 'tried') return 2;
  return 1;
}

export function checkRecallMatch(input: string, targets: AnchorWord[]): RecallCheck {
  const rawLower = String(input ?? '').normalize('NFC').toLowerCase().trim();
  const cleaned = normalizeText(input);
  if (!cleaned) {
    return { matched: false, englishOnly: false, matchedWord: null, confidence: 0 };
  }
  const tokens = cleaned.split(' ').filter(Boolean);

  let bestWord: AnchorWord | null = null;
  let bestConfidence = 0;

  for (const target of targets) {
    const targetNative = target.native.normalize('NFC').toLowerCase().trim();
    if (targetNative && rawLower.includes(targetNative)) {
      return { matched: true, englishOnly: false, matchedWord: target, confidence: 1 };
    }

    for (const rawForm of target.acceptedForms) {
      const form = normalizeText(rawForm);
      if (!form) continue;

      if (cleaned === form) {
        return { matched: true, englishOnly: false, matchedWord: target, confidence: 1 };
      }

      if (form.includes(' ')) {
        if (containsWholePhrase(cleaned, form)) {
          if (0.95 > bestConfidence) {
            bestConfidence = 0.95;
            bestWord = target;
          }
        }
        continue;
      }

      if (tokens.includes(form)) {
        const conf = tokens.length === 1 ? 1 : 0.95;
        if (conf > bestConfidence) {
          bestConfidence = conf;
          bestWord = target;
        }
        continue;
      }

      if (form.length >= 5) {
        for (const tok of tokens) {
          if (tok.length >= 5 && Math.abs(tok.length - form.length) <= 1 && levenshtein(tok, form) <= 1) {
            if (0.85 > bestConfidence) {
              bestConfidence = 0.85;
              bestWord = target;
            }
          }
        }
      }
    }
  }

  if (bestWord) {
    return { matched: true, englishOnly: false, matchedWord: bestWord, confidence: bestConfidence };
  }

  const englishMarkers = new Set<string>(COMMON_ENGLISH_MARKERS);
  for (const target of targets) {
    const normGloss = normalizeText(target.gloss);
    for (const tok of normGloss.split(' ')) {
      if (tok.length >= 3 && !ENGLISH_STOPWORDS.has(tok)) englishMarkers.add(tok);
    }
  }

  let englishOnly = false;
  for (const marker of englishMarkers) {
    if (marker.includes(' ')) {
      if (containsWholePhrase(cleaned, marker)) {
        englishOnly = true;
        break;
      }
    } else if (tokens.includes(marker)) {
      englishOnly = true;
      break;
    }
  }

  return { matched: false, englishOnly, matchedWord: null, confidence: 0 };
}

function pickRepairTarget(route: RoutePack, scene: JourneyScene, playerText: string): AnchorWord {
  const anchors = anchorWordsForRoute(route);
  const lower = playerText.toLowerCase();

  if (route.id === 'kannada' && scene === 'hawker') {
    const byId = (id: string) => anchors.find((a) => a.id === id);
    if (/much|price|cost|rate|rupee|how much|₹|\brs\b/.test(lower)) return byId('kn-eshtu') ?? anchors[0];
    if (/less|reduce|discount|extra|expensive|high/.test(lower)) return byId('kn-jasti') ?? anchors[0];
    if (/want/.test(lower)) return byId('kn-beka') ?? anchors[0];
    return byId('kn-bisi') ?? anchors[0];
  }

  const sceneMatch = anchors.find((a) => a.scene === scene);
  if (sceneMatch) return sceneMatch;
  if (anchors[0]) return anchors[0];

  const fallback = route.phrases[0];
  return {
    id: `${route.id}-fallback`,
    phraseId: fallback?.id ?? 'fallback',
    native: fallback?.word.native ?? route.hawkerCry.native,
    phonetic: fallback?.word.phonetic ?? route.hawkerCry.phonetic,
    gloss: fallback?.word.gloss ?? route.hawkerCry.gloss,
    scene,
    acceptedForms: buildAcceptedForms(fallback?.word.phonetic ?? route.hawkerCry.phonetic),
  };
}

export function funnyMisunderstanding(route: RoutePack, scene: JourneyScene, playerText: string): FunnyRepair {
  const targetWord = pickRepairTarget(route, scene, playerText);
  const retryPrompt = `Try slipping in "${targetWord.phonetic}" (${targetWord.native} — ${targetWord.gloss}).`;

  if (route.id === 'kannada') {
    switch (scene) {
      case 'hawker':
        return {
          scene,
          npcLine: 'ಅಯ್ಯೋ! ಬರೀ ಬಿಸಿ ನೀರು ಅರ್ಧ ಕಪ್ ಹಾಕಿಬಿಟ್ಟೆ — ಕಾವೇರಿ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಕಾಫಿ ಬೇಕಾ?',
          npcPhonetic: 'Ayyō! Barī bisi nīru ardha kap hākibiṭṭe — Kāvēri Ekspres kāphi bēkā?',
          npcGloss: 'Haha, I nearly poured you half a cup of plain hot water! Kaveri Express coffee needs a Kannada word first.',
          retryPrompt,
          targetWord,
        };
      case 'ajji':
        return {
          scene,
          npcLine: 'ಅರೆ ಮಗಾ, ತಪ್ಪು ಬರ್ತ್‌ಗೆ ಬಂದ್ಯಾ? ಇಲ್ಲಿ ಕೂತ್ಕೋ, ನಿಧಾನಕ್ಕೆ ಹೇಳು!',
          npcPhonetic: 'Are magā, tappu barth-ge bandyā? Illi kūtkō, nidhānakke hēḷu!',
          npcGloss: 'Wrong berth, beta! Sit here and chuckle with me — tell Ajji softly in Kannada.',
          retryPrompt,
          targetWord,
        };
      case 'tte':
        return {
          scene,
          npcLine: 'ಹ್ಞೂಂ… ನಿನ್ನ ಕಾಲ್ಪನಿಕ ಟಿಕೆಟ್ ಎರಡು ಸಲ ಚೆಕ್ ಮಾಡ್ತೀನಿ!',
          npcPhonetic: 'Hñūṁ… ninna kālpanika ṭikeṭ eraḍu sala chek māḍtīni!',
          npcGloss: 'Dry chuckle — let me check this imaginary ticket twice! One polite Kannada word stamps it clean.',
          retryPrompt,
          targetWord,
        };
      case 'halt':
        return {
          scene,
          npcLine: 'ಛುಯ್‌ಯ್! ದೋಸೆ ತವಾ ಮೇಲೆ ಬೆಣ್ಣೆ ಜಾಸ್ತಿ ಸಿಡಿಯಿತು — ಬೇಗ ಹೇಳಿ ಸಾರ್!',
          npcPhonetic: 'Chuyy! Dōse tavā mēle beṇṇe jāsti siḍiyitu — bēga hēḷi sār!',
          npcGloss: 'The dosa pan sizzled extra butter in surprise! Quick, toss one Kannada word before the whistle.',
          retryPrompt,
          targetWord,
        };
    }
  }

  switch (scene) {
    case 'hawker':
      return {
        scene,
        npcLine: route.hawkerCry.native,
        npcPhonetic: route.hawkerCry.phonetic,
        npcGloss: `The hawker grins and almost hands you plain hot water! On ${route.trainName}, try a word in ${route.language}.`,
        retryPrompt,
        targetWord,
      };
    case 'ajji':
      return {
        scene,
        npcLine: `${targetWord.native}?`,
        npcPhonetic: `${targetWord.phonetic}?`,
        npcGloss: `Wrong berth, beta! Grandmother laughs warmly and cups an ear for a word in ${route.language}.`,
        retryPrompt,
        targetWord,
      };
    case 'tte':
      return {
        scene,
        npcLine: `${targetWord.native}!`,
        npcPhonetic: `${targetWord.phonetic}!`,
        npcGloss: `The TTE gives a dry chuckle and checks your imaginary ticket twice — drop one ${route.language} word!`,
        retryPrompt,
        targetWord,
      };
    case 'halt':
      return {
        scene,
        npcLine: route.haltSpecialty.native,
        npcPhonetic: targetWord.phonetic,
        npcGloss: `The ${route.halt} pan sizzles extra hot while the stall keeper waits for one ${route.language} word!`,
        retryPrompt,
        targetWord,
      };
  }
}

export function sarviNextStepText(state: PlayerState, route: RoutePack, coach: CoachId): string {
  const [stamp1, stamp2, stamp3] = state.stamps;
  const f = state.questStage;

  if (stamp1 && stamp2 && stamp3) {
    return fitLine(`All 3 stamps! Step into the ${route.to} cold test!`);
  }

  if (route.id === 'kannada') {
    if (!stamp1) {
      if (!(f & QUEST_FLAGS.ordered)) {
        return coach === 'S2' || coach === 'PC'
          ? 'Ask Chai Wallah for "bisi" coffee — press E!'
          : 'Walk to S2: ask Chai Wallah for "bisi" coffee';
      }
      return coach === 'S2' || coach === 'PC'
        ? 'Ask "eṣṭu?" or say "jāsti" to bargain here'
        : 'Back to S2: bargain with "eṣṭu" or "jāsti"';
    }
    if (!stamp2) {
      return coach === 'B2'
        ? 'Greet Ajji with "hēgiddīri" or "svalpa"'
        : 'Visit Ajji in B2 — try "svalpa" or "hēgiddīri"';
    }
    return coach === 'PLATFORM'
      ? `Grab dose at ${route.halt} — say "jōpānavāgi"!`
      : 'Find TTE ("dhanyavādagaḷu") or halt ("jōpānavāgi")';
  }

  const anchors = anchorWordsForRoute(route);
  const hawkerWord = anchors.find((a) => a.scene === 'hawker')?.phonetic ?? anchors[0]?.phonetic ?? 'hello';
  const bargainWord =
    anchors.filter((a) => a.scene === 'hawker')[1]?.phonetic ?? hawkerWord;
  const ajjiWord = anchors.find((a) => a.scene === 'ajji')?.phonetic ?? anchors[0]?.phonetic ?? hawkerWord;
  const tteWord = anchors.find((a) => a.scene === 'tte')?.phonetic ?? ajjiWord;
  const haltWord = anchors.find((a) => a.scene === 'halt')?.phonetic ?? tteWord;

  if (!stamp1) {
    if (!(f & QUEST_FLAGS.ordered)) {
      return fitLine(`Go to S2: ask Chai Wallah with "${hawkerWord}"`);
    }
    return fitLine(`Bargain in S2 with "${bargainWord}"`);
  }
  if (!stamp2) {
    return fitLine(`Visit Ajji in B2 — try "${ajjiWord}"`);
  }
  return fitLine(`Find TTE ("${tteWord}") or ${route.halt} ("${haltWord}")`);
}

export function clearMasteryForTests(): void {
  memoryStore = {};
  if (hasLocalStorage()) {
    try {
      localStorage.removeItem(MASTERY_KEY);
    } catch {
      /* ignore */
    }
  }
}
