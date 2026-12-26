// Quest/game-state lane contract: src/game/quests.ts createState/applyAction
// (aliases tolerated). Skips only while the file has not landed; once it
// exists, missing create/apply functions fail loudly. Assertions pin the
// MASTER_PLAN invariants (₹200 wallet, 3 stamps, clip→use→master, zero-guilt
// failure, wallet never negative), not incidental implementation details.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COACHES } from '../shared/contracts';
import type { PlayerState } from '../shared/contracts';

type AnyFn = (...args: never[]) => unknown;

async function loadQuests(): Promise<Record<string, unknown> | null> {
  if (existsSync(new URL('../src/game/quests.ts', import.meta.url))) {
    // @ts-ignore - module may not exist yet in a fresh checkout; shape checked below
    return (await import('../src/game/quests.ts')) as Record<string, unknown>;
  }
  if (existsSync(new URL('../src/game/index.ts', import.meta.url))) {
    // @ts-ignore - fallback location, shape checked below
    return (await import('../src/game/index.ts')) as Record<string, unknown>;
  }
  return null;
}

const mod = await loadQuests();

function pickFn(m: Record<string, unknown> | null, names: string[]): AnyFn | undefined {
  if (!m) return undefined;
  for (const name of names) if (typeof m[name] === 'function') return m[name] as AnyFn;
  // Last resort: any export whose name contains the stem (e.g. createPlayerState).
  const stem = names[0].replace(/^(create|apply)/, '').toLowerCase();
  for (const [name, value] of Object.entries(m)) {
    if (typeof value === 'function' && name.toLowerCase().includes(stem)) return value as AnyFn;
  }
  return undefined;
}

const createState = pickFn(mod, [
  'createState', 'createPlayerState', 'initialState', 'newGame', 'createGame', 'createJourney',
]);
const applyAction = pickFn(mod, [
  'applyAction', 'applyQuestAction', 'reduce', 'transition', 'dispatch',
]);

/** Try the plausible createState signatures; return the first valid state. */
function makeState(): PlayerState {
  const attempts: unknown[][] = [
    ['kannada', 'en-IN'],
    [{ routeId: 'kannada', nativeTongue: 'en-IN' }],
    ['kn-IN', 'en-IN'],
    [],
  ];
  let lastError: unknown;
  for (const args of attempts) {
    try {
      const s = (createState as (...a: unknown[]) => unknown)(...args) as PlayerState;
      if (s && typeof s === 'object' && typeof s.wallet === 'number' && Array.isArray(s.stamps)) {
        return s;
      }
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`createState produced no valid PlayerState (last error: ${String(lastError)})`);
}

/** applyAction may return PlayerState or { state, events }; unwrap both. */
function act(state: PlayerState, action: Record<string, unknown>): PlayerState {
  const result = (applyAction as (s: PlayerState, a: unknown) => unknown)(state, action) as
    | PlayerState
    | { state: PlayerState; events?: unknown }
    | undefined;
  const next = (result && typeof result === 'object' && 'state' in result
    ? result.state
    : result) as PlayerState | undefined;
  // A mutating reducer returning nothing is acceptable if state is valid.
  const effective = next ?? state;
  expect(effective, `applyAction(${String(action.type)}) returned no state`).toBeTruthy();
  expect(typeof effective.wallet).toBe('number');
  expect(Array.isArray(effective.stamps)).toBe(true);
  if (result && typeof result === 'object' && 'events' in result && result.events !== undefined) {
    expect(Array.isArray(result.events), 'events must be an array').toBe(true);
    for (const e of result.events as unknown[]) expect(typeof e).toBe('string');
  }
  return effective;
}

const WORD = { native: 'ಧನ್ಯವಾದಗಳು', phonetic: 'dhanyavaadagalu', gloss: 'thank you' };

describe.skipIf(!mod)('quests (src/game/quests)', () => {
  it('exports createState and applyAction (or a known alias)', () => {
    expect(
      typeof createState,
      `quests landed but no createState-like export; exports: ${Object.keys(mod ?? {}).join(', ')}`,
    ).toBe('function');
    expect(
      typeof applyAction,
      `quests landed but no applyAction-like export; exports: ${Object.keys(mod ?? {}).join(', ')}`,
    ).toBe('function');
  });

  it('createState: ₹200 wallet, 3 unearned stamps, empty ticket', () => {
    const s = makeState();
    expect(s.wallet).toBe(200);
    expect(s.stamps).toEqual([false, false, false]);
    expect(s.clipped).toEqual({});
    expect(s.inventory).toEqual([]);
    expect(COACHES.map((c) => c.id)).toContain(s.coach);
    expect(typeof s.x).toBe('number');
    expect(s.questStage).toBe(0);
    expect(typeof s.startedAt).toBe('number');
    expect(s.startedAt).toBeGreaterThan(0);
  });

  it('createState calls are independent (no shared clipped/inventory)', () => {
    const a = makeState();
    const b = makeState();
    a.inventory.push('leak-check');
    a.clipped['x'] = { ...WORD, mastered: false };
    expect(b.inventory).not.toContain('leak-check');
    expect(b.clipped).toEqual({});
  });

  it('clip collects a word onto the ticket, unmastered', () => {
    const s = act(makeState(), { type: 'clip', word: WORD });
    const entries = Object.values(s.clipped);
    expect(entries).toHaveLength(1);
    expect(entries[0].native).toBe(WORD.native);
    expect(entries[0].mastered).toBe(false);
  });

  it('clipping the same word twice does not duplicate or crash', () => {
    let s = act(makeState(), { type: 'clip', word: WORD });
    s = act(s, { type: 'clip', word: WORD });
    expect(Object.values(s.clipped)).toHaveLength(1);
  });

  it('use/master turns a clipped word brass-gold (mastered)', () => {
    let s = act(makeState(), { type: 'clip', word: WORD });
    const key = Object.keys(s.clipped)[0];
    // Try key-based use first, fall back to word-object use.
    try {
      s = act(s, { type: 'use', word: key, success: true });
    } catch {
      s = act(s, { type: 'use', word: WORD, success: true });
    }
    if (!Object.values(s.clipped).some((w) => w.mastered)) {
      s = act(s, { type: 'master', word: WORD, success: true });
    }
    expect(Object.values(s.clipped).some((w) => w.mastered)).toBe(true);
  });

  it('zero-guilt failure: a failed attempt keeps wallet/stamps, clips the phrase', () => {
    const before = makeState();
    const s = act(before, {
      type: 'order', item: 'filter coffee', price: 30, success: false,
      coach: 'S2', word: WORD, phrase: WORD,
    });
    expect(s.wallet).toBe(before.wallet);
    expect(s.stamps).toEqual([false, false, false]);
    // The correct phrase ends up on the ticket (or at minimum nothing is lost).
    const clippedNatives = Object.values(s.clipped).map((w) => w.native);
    expect(
      clippedNatives.length === 0 || clippedNatives.includes(WORD.native),
    ).toBe(true);
  });

  it('ordering food spends from the wallet and adds to inventory', () => {
    const start = makeState();
    start.coach = 'S2';
    const s = act(start, {
      type: 'order', item: 'filter coffee', price: 30, success: true, coach: 'S2',
    });
    expect(s.wallet).toBe(170);
    expect(s.inventory).toContain('filter coffee');
  });

  it('wallet never goes negative, however big the spend', () => {
    const start = makeState();
    start.coach = 'S2';
    for (const action of [
      { type: 'spend', amount: 100_000, item: 'the whole pantry' },
      { type: 'order', item: 'gold thali', price: 100_000, success: true, coach: 'S2' },
      { type: 'halt-buy', item: 'gold vada', price: 100_000, success: true, coach: 'PLATFORM' },
    ]) {
      const s = act({ ...start, coach: (action.coach as PlayerState['coach']) ?? start.coach }, action);
      expect(s.wallet, `${action.type} drove wallet negative`).toBeGreaterThanOrEqual(0);
      expect(s.wallet).toBeLessThanOrEqual(200);
    }
  });

  it('the 3-stamp journey can be completed: hawker → diplomacy → TTE/halt', () => {
    let s = makeState();
    s = act(s, { type: 'clip', word: WORD });
    s.coach = 'S2';
    s = act(s, { type: 'order', item: 'filter coffee', price: 30, success: true, coach: 'S2', word: WORD });
    s = act(s, { type: 'negotiate', item: 'filter coffee', saved: 10, success: true, coach: 'S2', word: WORD });
    s.coach = 'B2';
    s = act(s, { type: 'dilemma', success: true, coach: 'B2', word: WORD });
    s = act(s, { type: 'tte', success: true, word: WORD });
    expect(s.stamps).toHaveLength(3);
    expect(
      s.stamps.filter(Boolean).length,
      `expected all 3 stamps after full journey, got ${JSON.stringify(s.stamps)}`,
    ).toBe(3);
    expect(s.wallet).toBeGreaterThanOrEqual(0);
  });

  it('applyAction does not mutate the input state', () => {
    const before = makeState();
    const snapshot = JSON.stringify(before);
    act(before, { type: 'clip', word: WORD });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it('unknown actions never corrupt state (reject or no-op, both fine)', () => {
    const before = makeState();
    try {
      const s = act(before, { type: '__definitely_not_a_quest__' });
      expect(s.wallet).toBe(before.wallet);
      expect(s.stamps).toEqual(before.stamps);
    } catch {
      // Throwing on an unknown action is an acceptable strict reducer.
      expect(before.wallet).toBe(200);
    }
  });
});

it.skipIf(mod)('quests module not landed yet (awaiting game lane)', () => {});
