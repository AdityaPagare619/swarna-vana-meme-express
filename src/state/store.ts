// Persistence for Swarna Vana Express — localStorage with versioning and an
// in-memory fallback. No DOM rendering; storage access is fully guarded so
// this module is safe in browsers, tests, SSR, and privacy-mode iframes.
//
// Save format (v1): { version: 1, savedAt: epochMs, state: PlayerState }
// A bare PlayerState (pre-versioning v0) is migrated on load. A save from a
// NEWER version than this build understands is left untouched and load
// returns null rather than guessing at its shape.

import type { CoachId, PlayerState } from '../../shared/contracts';

export const SAVE_KEY = 'swarna-vana-express:save';
export const SAVE_VERSION = 1;

export interface SaveEnvelope {
  version: number;
  savedAt: number;
  state: PlayerState;
}

const COACHES: CoachId[] = ['A1', 'B2', 'S2', 'PC', 'PLATFORM'];

// In-memory mirror: always updated on save, consulted when localStorage is
// unavailable (throws, quota, disabled) or empty. Keyed like localStorage so
// alternate slots behave the same in both backends.
const memory = new Map<string, string>();

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null; // accessing localStorage itself can throw in some embeds
  }
}

/**
 * Persist a journey. Returns true when written to localStorage; false when
 * only the in-memory fallback holds it (still loadable this session).
 */
export function saveGame(state: PlayerState, key: string = SAVE_KEY): boolean {
  const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state };
  const raw = JSON.stringify(envelope);
  memory.set(key, raw);
  const ls = storage();
  if (!ls) return false;
  try {
    ls.setItem(key, raw);
    return true;
  } catch {
    return false; // quota / privacy mode — memory mirror still has it
  }
}

/** Load and validate a saved journey, or null when there is none usable. */
export function loadGame(key: string = SAVE_KEY): PlayerState | null {
  let raw: string | null = null;
  const ls = storage();
  if (ls) {
    try {
      raw = ls.getItem(key);
    } catch {
      raw = null;
    }
  }
  if (raw === null) raw = memory.get(key) ?? null;
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null; // corrupt save: start fresh, never crash the departure board
  }
  if (!isRecord(parsed)) return null;

  // v0 migration: a bare PlayerState with no envelope.
  if (typeof parsed.version !== 'number') return sanitize(parsed);
  if (parsed.version > SAVE_VERSION) return null; // from the future; don't guess
  if (!isRecord(parsed.state)) return null;
  return sanitize(parsed.state);
}

/** Forget a saved journey in both backends. */
export function clearSave(key: string = SAVE_KEY): void {
  memory.delete(key);
  const ls = storage();
  if (!ls) return;
  try {
    ls.removeItem(key);
  } catch {
    // Nothing else to do — the memory copy is already gone.
  }
}

/** True when a loadable save exists (either backend). */
export function hasSave(key: string = SAVE_KEY): boolean {
  return loadGame(key) !== null;
}

// Aliases for lanes that think in state terms.
export const saveState = saveGame;
export const loadState = loadGame;
export const clearState = clearSave;

// ---------------------------------------------------------------------------
// Validation / sanitization — a hand-edited or half-written save must never
// produce a broken PlayerState. Unknown fields are dropped; missing fields
// fall back to fresh-journey defaults; irrecoverable shapes return null.
// ---------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function sanitize(raw: Record<string, unknown>): PlayerState | null {
  if (typeof raw.routeId !== 'string' || raw.routeId.length === 0) return null;

  const clipped: PlayerState['clipped'] = {};
  if (isRecord(raw.clipped)) {
    for (const [key, v] of Object.entries(raw.clipped)) {
      if (!isRecord(v) || typeof v.native !== 'string') continue;
      clipped[key] = {
        native: v.native,
        phonetic: typeof v.phonetic === 'string' ? v.phonetic : '',
        gloss: typeof v.gloss === 'string' ? v.gloss : '',
        mastered: v.mastered === true,
      };
    }
  }

  const stampsRaw = Array.isArray(raw.stamps) ? raw.stamps : [];
  const stamps = [0, 1, 2].map((i) => stampsRaw[i] === true);

  return {
    routeId: raw.routeId,
    nativeTongue: typeof raw.nativeTongue === 'string' ? raw.nativeTongue : 'en-IN',
    wallet: Math.max(0, Math.floor(num(raw.wallet, 200))),
    stamps,
    clipped,
    inventory: Array.isArray(raw.inventory)
      ? raw.inventory.filter((i): i is string => typeof i === 'string')
      : [],
    coach: COACHES.includes(raw.coach as CoachId) ? (raw.coach as CoachId) : 'A1',
    x: num(raw.x, 0),
    questStage: Math.max(0, Math.floor(num(raw.questStage, 0))),
    startedAt: num(raw.startedAt, Date.now()),
  };
}
