// Persistent per-route client state for Swarna Vana: Apna Express.
// Zero server dependencies (type-only imports from shared/contracts).
// Tracks per-route:
//   - Zero-Spoiler Logbook of Hypotheses (editable guesses, fading hints, sealed state)
//   - NPC Apna Kinship (0..100, synced cleanly with server ApnaSnapshot)
//   - Hades Gossip Badges ("Sleeper Cat-Smuggler", "City-Rascal", etc.)
//   - Cliffhanger Telegrams (static junction dispatches + live Sarvam-105B rumors)
//   - Active Bogie Rumors

import type {
  ApnaSnapshot as ContractApnaSnapshot,
  CliffhangerTelegram as ContractTelegram,
  CoachId,
  GossipBadge as ContractBadge,
  GossipRumor as ContractRumor,
  KinshipTier as ContractKinshipTier,
} from '../../shared/contracts';

export const APNA_STORAGE_PREFIX = 'swarna-vana-apna:v4:';
export const APNA_STATE_VERSION = 1;

export interface LogbookEntry {
  wordId: string;
  native: string;
  phonetic: string;
  guess: string;
  uses: number;
  sealed: boolean;
  hintStripped: boolean;
  heardClues: string[];
  /** Optional English meaning — ONLY revealed in UI once `sealed === true`. */
  gloss?: string;
  /** Optional coach/speaker metadata where the word was overheard. */
  coach?: string;
  speaker?: string;
  updatedAt?: number;
}

export interface GossipBadge {
  id: string;
  title: string;
  icon: string;
  /** Narrative bungle story (matches shared/contracts GossipBadge.story). */
  story: string;
  /** Alias for story so UI callers using `.reason` also work seamlessly. */
  reason: string;
  triggeredBy: string;
  npc?: string;
  earnedAt: number;
}

export interface CliffhangerTelegram {
  id: string;
  headline: string;
  /** Alias for headline so callers using `.title` work seamlessly. */
  title: string;
  body: string;
  targetCoach?: CoachId | 'AISLE' | string;
  station: string;
  from?: string;
  sender?: string;
  priority?: 'URGENT' | 'RUMOR' | 'HEIST';
  corridor?: string;
  urgent?: boolean;
  source: 'static' | 'live' | 'mock';
  createdAt: number;
}

export interface ApnaState {
  version: number;
  routeId: string;
  logbook: Record<string, LogbookEntry>;
  kinship: Record<string, number>;
  badges: GossipBadge[];
  telegrams: CliffhangerTelegram[];
  rumors: string[];
  updatedAt: number;
}

export interface ServerBadgeLike {
  id?: string;
  title?: string;
  label?: string;
  icon?: string;
  story?: string;
  reason?: string;
  note?: string;
  triggeredBy?: string;
  npc?: string;
  earnedAt?: number;
}

export interface ServerTelegramLike {
  id?: string;
  headline?: string;
  title?: string;
  body?: string;
  text?: string;
  message?: string;
  targetCoach?: CoachId | 'AISLE' | string;
  station?: string;
  halt?: string;
  from?: string;
  sender?: string;
  priority?: 'URGENT' | 'RUMOR' | 'HEIST';
  corridor?: string;
  urgent?: boolean;
  source?: 'static' | 'live' | 'mock';
  createdAt?: number;
}

/** Structural shape matching `LogbookSeedWord` from `src/content/rhymeClashes.ts`. */
export interface SeedWordLike {
  id: string;
  native: string;
  phonetic: string;
  trueMeaning?: string;
  registerTag?: string;
  coachClues?: Array<{ coach: CoachId | 'AISLE' | string; npc: string; physicalClue: string }>;
}

/**
 * Accepts the exact `ApnaSnapshot` from `shared/contracts.ts` as well as
 * partial/legacy snapshots from mock or cached responses.
 */
export interface ApnaSnapshot {
  sessionId?: string;
  kinship?: Record<string, number>;
  tiers?: Record<string, ContractKinshipTier>;
  badges?: Array<string | ContractBadge | ServerBadgeLike>;
  gossipBadges?: Array<string | ContractBadge | ServerBadgeLike>;
  rumors?: Array<string | ContractRumor>;
  activeRumors?: Array<string | ContractRumor>;
  telegrams?: Array<string | ContractTelegram | ServerTelegramLike>;
  sealedWords?: string[];
  sealedWordIds?: string[];
  logbook?: Record<string, Partial<LogbookEntry>>;
  eventHistory?: string[];
}

export type KinshipTierId = 'stranger' | 'acquaintance' | 'friend' | 'apna';

export interface KinshipTierMeta {
  id: KinshipTierId;
  label: string;
  tier: ContractKinshipTier;
  min: number;
  max: number;
  color: string;
}

// Thresholds match server ApnaSnapshot exactly: <25, 25..54, 55..79, >=80.
export const KINSHIP_TIERS: readonly KinshipTierMeta[] = [
  { id: 'stranger', label: 'Stranger', tier: 'Stranger', min: 0, max: 24, color: '#6b7280' },
  { id: 'acquaintance', label: 'Acquaintance', tier: 'Acquaintance', min: 25, max: 54, color: '#2c4d70' },
  { id: 'friend', label: 'Friend', tier: 'Friend', min: 55, max: 79, color: '#c89a3d' },
  { id: 'apna', label: 'Apna!', tier: 'Apna', min: 80, max: 100, color: '#c93e16' },
] as const;

export function getKinshipTier(score: number): KinshipTierMeta {
  const s = clampKinship(score);
  if (s >= 80) return KINSHIP_TIERS[3];
  if (s >= 55) return KINSHIP_TIERS[2];
  if (s >= 25) return KINSHIP_TIERS[1];
  return KINSHIP_TIERS[0];
}

export function clampKinship(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

// ---------------------------------------------------------------------------
// Storage adapter with in-memory fallback (safe in Node/Vitest/privacy mode)
// ---------------------------------------------------------------------------

const memory = new Map<string, string>();

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function apnaStorageKey(routeId: string): string {
  const safe = String(routeId || 'default').trim().toLowerCase() || 'default';
  return `${APNA_STORAGE_PREFIX}${safe}`;
}

export function createEmptyApnaState(routeId: string): ApnaState {
  return {
    version: APNA_STATE_VERSION,
    routeId: String(routeId || 'default'),
    logbook: {},
    kinship: {},
    badges: [],
    telegrams: [],
    rumors: [],
    updatedAt: Date.now(),
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function slugId(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u0dff]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'item'
  );
}

function normalizeBadge(input: string | ContractBadge | ServerBadgeLike): GossipBadge | null {
  if (typeof input === 'string') {
    const title = input.trim();
    if (!title) return null;
    const story = 'Overheard across the bogies — passengers will remember this!';
    return {
      id: `badge-${slugId(title)}`,
      title,
      icon: '🏷️',
      story,
      reason: story,
      triggeredBy: title,
      earnedAt: Date.now(),
    };
  }
  if (!isRecord(input)) return null;
  const title = String(input.title ?? input.label ?? '').trim();
  if (!title) return null;
  const id = String(input.id ?? `badge-${slugId(title)}`).trim() || `badge-${slugId(title)}`;
  const story = String(
    input.story ?? input.reason ?? input.note ?? 'A legendary slip remembered down the corridor.',
  ).trim();
  const icon = typeof input.icon === 'string' && input.icon.trim() ? input.icon.trim() : '🏷️';
  const triggeredBy =
    typeof input.triggeredBy === 'string' && input.triggeredBy.trim() ? input.triggeredBy.trim() : title;
  const npc = typeof input.npc === 'string' && input.npc.trim() ? input.npc.trim() : undefined;
  return {
    id,
    title,
    icon,
    story,
    reason: story,
    triggeredBy,
    ...(npc ? { npc } : {}),
    earnedAt: typeof input.earnedAt === 'number' && Number.isFinite(input.earnedAt) ? input.earnedAt : Date.now(),
  };
}

function normalizeTelegram(
  input: string | ContractTelegram | ServerTelegramLike,
  fallbackStation = 'Next Junction Halt',
): CliffhangerTelegram | null {
  if (typeof input === 'string') {
    const body = input.trim();
    if (!body) return null;
    return {
      id: `tg-${slugId(body.slice(0, 36))}`,
      headline: 'Junction Halt Dispatch',
      title: 'Junction Halt Dispatch',
      body,
      station: fallbackStation,
      source: 'static',
      createdAt: Date.now(),
    };
  }
  if (!isRecord(input)) return null;
  const body = String(input.body ?? input.text ?? input.message ?? '').trim();
  const headline = String(input.headline ?? input.title ?? 'Urgent Bogie Telegram').trim();
  if (!body && !headline) return null;
  const id = String(input.id ?? `tg-${slugId(`${headline}-${body.slice(0, 24)}`)}`).trim();
  const source: CliffhangerTelegram['source'] =
    input.source === 'live' || input.source === 'mock' || input.source === 'static'
      ? input.source
      : 'static';
  const targetCoach =
    typeof input.targetCoach === 'string' && input.targetCoach.trim()
      ? input.targetCoach.trim()
      : undefined;
  const sender =
    typeof input.sender === 'string' && input.sender.trim()
      ? input.sender.trim()
      : typeof input.from === 'string' && input.from.trim()
        ? input.from.trim()
        : undefined;
  const priority =
    input.priority === 'URGENT' || input.priority === 'RUMOR' || input.priority === 'HEIST'
      ? input.priority
      : undefined;
  const corridor =
    typeof input.corridor === 'string' && input.corridor.trim() ? input.corridor.trim() : undefined;
  return {
    id,
    headline: headline || 'Urgent Bogie Telegram',
    title: headline || 'Urgent Bogie Telegram',
    body: body || headline,
    ...(targetCoach ? { targetCoach } : {}),
    station: String(input.station ?? input.halt ?? fallbackStation).trim() || fallbackStation,
    ...(sender ? { from: sender, sender } : {}),
    ...(priority ? { priority } : {}),
    ...(corridor ? { corridor } : {}),
    ...(input.urgent === true || priority === 'URGENT' || source === 'live' ? { urgent: true } : {}),
    source,
    createdAt: typeof input.createdAt === 'number' && Number.isFinite(input.createdAt) ? input.createdAt : Date.now(),
  };
}

function normalizeRumorText(input: string | ContractRumor): string {
  if (typeof input === 'string') return input.trim();
  if (!isRecord(input)) return '';
  if (input.solved === true) return '';
  return typeof input.text === 'string' ? input.text.trim() : '';
}

function sanitizeLogbookEntry(wordId: string, raw: unknown): LogbookEntry | null {
  if (!isRecord(raw)) return null;
  const native = typeof raw.native === 'string' ? raw.native : '';
  const phonetic = typeof raw.phonetic === 'string' ? raw.phonetic : '';
  if (!native && !wordId) return null;
  const uses =
    typeof raw.uses === 'number' && Number.isFinite(raw.uses) ? Math.max(0, Math.floor(raw.uses)) : 0;
  const heardClues = Array.isArray(raw.heardClues)
    ? raw.heardClues.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : [];
  const sealed = raw.sealed === true;
  const hintStripped = raw.hintStripped === true || uses >= 1;
  return {
    wordId: typeof raw.wordId === 'string' && raw.wordId.trim() ? raw.wordId : wordId,
    native,
    phonetic,
    guess: typeof raw.guess === 'string' ? raw.guess : '',
    uses,
    sealed,
    hintStripped,
    heardClues: Array.from(new Set(heardClues)),
    ...(typeof raw.gloss === 'string' && raw.gloss.trim() ? { gloss: raw.gloss.trim() } : {}),
    ...(typeof raw.coach === 'string' && raw.coach.trim() ? { coach: raw.coach.trim() } : {}),
    ...(typeof raw.speaker === 'string' && raw.speaker.trim() ? { speaker: raw.speaker.trim() } : {}),
    ...(typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? { updatedAt: raw.updatedAt } : {}),
  };
}

function sanitizeState(routeId: string, raw: unknown): ApnaState {
  if (!isRecord(raw)) return createEmptyApnaState(routeId);
  const st = createEmptyApnaState(typeof raw.routeId === 'string' && raw.routeId ? raw.routeId : routeId);

  if (isRecord(raw.logbook)) {
    for (const [k, v] of Object.entries(raw.logbook)) {
      const entry = sanitizeLogbookEntry(k, v);
      if (entry) st.logbook[entry.wordId] = entry;
    }
  }

  if (isRecord(raw.kinship)) {
    for (const [npc, score] of Object.entries(raw.kinship)) {
      if (typeof score === 'number' && Number.isFinite(score)) {
        st.kinship[npc] = clampKinship(score);
      }
    }
  }

  if (Array.isArray(raw.badges)) {
    const seen = new Set<string>();
    for (const item of raw.badges) {
      const badge = normalizeBadge(item as string | ContractBadge | ServerBadgeLike);
      if (badge && !seen.has(badge.id)) {
        seen.add(badge.id);
        st.badges.push(badge);
      }
    }
  }

  if (Array.isArray(raw.telegrams)) {
    const seen = new Set<string>();
    for (const item of raw.telegrams) {
      const tg = normalizeTelegram(item as string | ContractTelegram | ServerTelegramLike);
      if (tg && !seen.has(tg.id)) {
        seen.add(tg.id);
        st.telegrams.push(tg);
      }
    }
  }

  if (Array.isArray(raw.rumors)) {
    st.rumors = Array.from(
      new Set(raw.rumors.map((r) => normalizeRumorText(r as string | ContractRumor)).filter(Boolean)),
    );
  }

  st.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now();
  return st;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function loadApnaState(routeId: string): ApnaState {
  const key = apnaStorageKey(routeId);
  let raw: string | null = null;
  const ls = getStorage();
  if (ls) {
    try {
      raw = ls.getItem(key);
    } catch {
      raw = null;
    }
  }
  if (raw === null) raw = memory.get(key) ?? null;
  if (!raw) return createEmptyApnaState(routeId);

  try {
    return sanitizeState(routeId, JSON.parse(raw));
  } catch {
    return createEmptyApnaState(routeId);
  }
}

export function saveApnaState(routeId: string, st: ApnaState): boolean {
  const key = apnaStorageKey(routeId);
  const next: ApnaState = {
    ...st,
    version: APNA_STATE_VERSION,
    routeId: st.routeId || routeId,
    updatedAt: Date.now(),
  };
  const raw = JSON.stringify(next);
  memory.set(key, raw);
  const ls = getStorage();
  if (!ls) return false;
  try {
    ls.setItem(key, raw);
    return true;
  } catch {
    return false;
  }
}

export function clearApnaState(routeId: string): void {
  const key = apnaStorageKey(routeId);
  memory.delete(key);
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

/**
 * Register or enrich an overheard word node without overwriting the player's
 * editable guess, use count, hintStripped flag, or sealed status.
 */
export function registerOverheardWord(
  st: ApnaState,
  word: {
    wordId: string;
    native: string;
    phonetic: string;
    clue?: string;
    clues?: string[];
    gloss?: string;
    coach?: string;
    speaker?: string;
  },
): LogbookEntry {
  const id = word.wordId.trim() || word.native.trim();
  const prev = st.logbook[id];
  const incomingClues = [...(word.clue ? [word.clue] : []), ...(word.clues ?? [])]
    .map((c) => c.trim())
    .filter(Boolean);

  const mergedClues = Array.from(new Set([...(prev?.heardClues ?? []), ...incomingClues]));
  const entry: LogbookEntry = {
    wordId: id,
    native: word.native || prev?.native || id,
    phonetic: word.phonetic || prev?.phonetic || '',
    guess: prev?.guess ?? '',
    uses: prev?.uses ?? 0,
    sealed: prev?.sealed ?? false,
    hintStripped: prev?.hintStripped ?? false,
    heardClues: mergedClues,
    ...(word.gloss || prev?.gloss ? { gloss: word.gloss || prev?.gloss } : {}),
    ...(word.coach || prev?.coach ? { coach: word.coach || prev?.coach } : {}),
    ...(word.speaker || prev?.speaker ? { speaker: word.speaker || prev?.speaker } : {}),
    updatedAt: Date.now(),
  };
  st.logbook[id] = entry;
  st.updatedAt = Date.now();
  return entry;
}

/**
 * Seed initial zero-spoiler word nodes from `logbookWordsForRoute(routeId)`.
 * Keeps existing player guesses, uses, hintStripped flags, and sealed states intact.
 * `trueMeaning` is stored strictly hidden (only revealed in UI once `sealed === true`).
 */
export function seedLogbookWords(st: ApnaState, words: readonly SeedWordLike[]): ApnaState {
  for (const w of words) {
    const clues = (w.coachClues ?? []).map((c) => `${c.coach} · ${c.npc}: ${c.physicalClue}`);
    const first = w.coachClues?.[0];
    registerOverheardWord(st, {
      wordId: w.id,
      native: w.native,
      phonetic: w.phonetic,
      clues,
      ...(w.trueMeaning ? { gloss: w.trueMeaning } : {}),
      ...(first?.coach ? { coach: String(first.coach) } : {}),
      ...(first?.npc ? { speaker: first.npc } : {}),
    });
  }
  return st;
}

/** Update the player's editable hypothesis guess for a word node. */
export function setWordGuess(st: ApnaState, wordId: string, guess: string): LogbookEntry {
  const key = wordId.trim();
  const existing = st.logbook[key] ?? {
    wordId: key,
    native: key,
    phonetic: '',
    guess: '',
    uses: 0,
    sealed: false,
    hintStripped: false,
    heardClues: [],
  };
  const updated: LogbookEntry = {
    ...existing,
    guess: String(guess ?? '').slice(0, 120),
    updatedAt: Date.now(),
  };
  st.logbook[key] = updated;
  st.updatedAt = Date.now();
  return updated;
}

/**
 * Record an active deployment (voice or typed recall) of a word.
 * Automatically sets `hintStripped = true` after use #1 (fading scaffold rule!).
 * Once `sealed` flips true, it stays sealed permanently for this route.
 */
export function recordWordUse(st: ApnaState, wordId: string, sealed: boolean): LogbookEntry {
  const key = wordId.trim();
  const existing = st.logbook[key] ?? {
    wordId: key,
    native: key,
    phonetic: '',
    guess: '',
    uses: 0,
    sealed: false,
    hintStripped: false,
    heardClues: [],
  };
  const uses = existing.uses + 1;
  const isSealed = existing.sealed || Boolean(sealed);
  const updated: LogbookEntry = {
    ...existing,
    uses,
    sealed: isSealed,
    hintStripped: existing.hintStripped || uses >= 1,
    updatedAt: Date.now(),
  };
  st.logbook[key] = updated;
  st.updatedAt = Date.now();
  return updated;
}

export function isWordSealed(st: ApnaState, wordId: string): boolean {
  const key = wordId.trim();
  const direct = st.logbook[key];
  if (direct?.sealed) return true;
  for (const entry of Object.values(st.logbook)) {
    if (entry.sealed && (entry.native === key || entry.wordId === key)) return true;
  }
  return false;
}

export function addBadge(
  st: ApnaState,
  badgeInput: string | ContractBadge | ServerBadgeLike,
): GossipBadge | null {
  const badge = normalizeBadge(badgeInput);
  if (!badge) return null;
  const idx = st.badges.findIndex(
    (b) => b.id === badge.id || b.title.toLowerCase() === badge.title.toLowerCase(),
  );
  if (idx >= 0) {
    const prev = st.badges[idx];
    if (badge.story.length > prev.story.length) {
      st.badges[idx] = {
        ...prev,
        story: badge.story,
        reason: badge.story,
        icon: badge.icon || prev.icon,
        npc: badge.npc ?? prev.npc,
      };
    }
    return st.badges[idx];
  }
  st.badges.unshift(badge);
  st.updatedAt = Date.now();
  return badge;
}

export function addRumor(st: ApnaState, rumorInput: string | ContractRumor): boolean {
  const clean = normalizeRumorText(rumorInput);
  if (!clean) return false;
  if (st.rumors.some((r) => r.toLowerCase() === clean.toLowerCase())) return false;
  st.rumors.unshift(clean);
  if (st.rumors.length > 24) st.rumors = st.rumors.slice(0, 24);
  st.updatedAt = Date.now();
  return true;
}

export function addTelegram(
  st: ApnaState,
  tg: string | ContractTelegram | ServerTelegramLike,
): CliffhangerTelegram | null {
  const norm = normalizeTelegram(tg);
  if (!norm) return null;
  const existsIdx = st.telegrams.findIndex(
    (item) => item.id === norm.id || (item.headline === norm.headline && item.body === norm.body),
  );
  if (existsIdx >= 0) {
    st.telegrams[existsIdx] = { ...st.telegrams[existsIdx], ...norm, id: st.telegrams[existsIdx].id };
    return st.telegrams[existsIdx];
  }
  st.telegrams.unshift(norm);
  if (st.telegrams.length > 30) st.telegrams = st.telegrams.slice(0, 30);
  st.updatedAt = Date.now();
  return norm;
}

/**
 * Cleanly merge a server `ApnaSnapshot` (exact `shared/contracts.ts` shape or
 * partial/legacy shape) without clobbering player guesses or unsealing words.
 */
export function mergeServerApna(
  st: ApnaState,
  snap: ContractApnaSnapshot | ApnaSnapshot | null | undefined,
): ApnaState {
  if (!snap || typeof snap !== 'object') return st;

  if (snap.kinship && typeof snap.kinship === 'object') {
    for (const [npc, score] of Object.entries(snap.kinship)) {
      if (typeof score === 'number' && Number.isFinite(score)) {
        st.kinship[npc] = clampKinship(score);
      }
    }
  }

  const badges = [
    ...(snap.badges ?? []),
    ...('gossipBadges' in snap ? (snap.gossipBadges ?? []) : []),
  ];
  for (const rawBadge of badges) {
    addBadge(st, rawBadge);
  }

  const rumors = [
    ...(snap.activeRumors ?? []),
    ...('rumors' in snap ? (snap.rumors ?? []) : []),
  ];
  for (const rawRumor of rumors) {
    addRumor(st, rawRumor);
  }

  for (const rawTg of snap.telegrams ?? []) {
    addTelegram(st, rawTg);
  }

  const sealedIds = [
    ...(snap.sealedWords ?? []),
    ...('sealedWordIds' in snap ? (snap.sealedWordIds ?? []) : []),
  ];
  for (const wid of sealedIds) {
    if (typeof wid !== 'string' || !wid.trim()) continue;
    const key = wid.trim();
    const match =
      st.logbook[key] ??
      Object.values(st.logbook).find((e) => e.native === key || e.wordId === key);
    if (match) {
      match.sealed = true;
      match.hintStripped = true;
      match.updatedAt = Date.now();
    } else {
      st.logbook[key] = {
        wordId: key,
        native: key,
        phonetic: '',
        guess: '',
        uses: 1,
        sealed: true,
        hintStripped: true,
        heardClues: [],
        updatedAt: Date.now(),
      };
    }
  }

  if ('logbook' in snap && snap.logbook && typeof snap.logbook === 'object') {
    for (const [wordId, partial] of Object.entries(snap.logbook)) {
      if (!partial || typeof partial !== 'object') continue;
      const prev = st.logbook[wordId];
      const clues = Array.from(
        new Set([...(prev?.heardClues ?? []), ...(Array.isArray(partial.heardClues) ? partial.heardClues : [])]),
      );
      const uses = Math.max(prev?.uses ?? 0, typeof partial.uses === 'number' ? partial.uses : 0);
      st.logbook[wordId] = {
        wordId,
        native: partial.native || prev?.native || wordId,
        phonetic: partial.phonetic || prev?.phonetic || '',
        guess: prev?.guess || partial.guess || '',
        uses,
        sealed: Boolean(prev?.sealed || partial.sealed),
        hintStripped: Boolean(prev?.hintStripped || partial.hintStripped || uses >= 1),
        heardClues: clues,
        ...(partial.gloss || prev?.gloss ? { gloss: partial.gloss || prev?.gloss } : {}),
        ...(partial.coach || prev?.coach ? { coach: partial.coach || prev?.coach } : {}),
        ...(partial.speaker || prev?.speaker ? { speaker: partial.speaker || prev?.speaker } : {}),
        updatedAt: Date.now(),
      };
    }
  }

  st.updatedAt = Date.now();
  return st;
}
