// Lane A regression tests (playtest defects):
//  1. Stamps advance one honest step: an action earns only its own quest's
//     stamp, and stamp N cannot be earned before earlier stamps — banked
//     questStage flags must never cascade 1/3 -> 3/3 on a chai haggle.
//  2. Chai Rush title/item agree: a coffee (or lassi / coconut-water) route
//     must not sell its drink under a "Chai Rush" title.
//  3. Card duel is always winnable: every round's hand contains the target
//     phrase (act === targetAct), with unique card ids, on all 10 routes.
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../src/content/index';
import { buildCardDuel, buildChaiRush } from '../src/content/npcGames';
import {
  QUEST_FLAGS, applyAction, createState, currentObjective,
} from '../src/game/quests';
import type { PlayerState } from '../shared/contracts';

const ALL_FLAGS =
  QUEST_FLAGS.ordered | QUEST_FLAGS.negotiated |
  QUEST_FLAGS.dilemma | QUEST_FLAGS.tteOrHalt;

function haggle(s: PlayerState): PlayerState {
  s = applyAction(s, { type: 'order', coach: 'S2', item: 'Filter coffee', price: 20 }).state;
  s = applyAction(s, { type: 'negotiate', coach: 'S2', saved: 5 }).state;
  return s;
}

describe('lane A.1 stamps advance one honest step', () => {
  it('chai haggle with later flags banked earns Stamp 1 only (no 1/3 -> 3/3 cascade)', () => {
    // Dilemma + TTE steps already done (flags set) but no stamps punched —
    // e.g. banked out of order or restored from a save. The haggle must
    // punch Stamp 1 and nothing else.
    const start: PlayerState = {
      ...createState('kannada', 'en-IN'),
      questStage: QUEST_FLAGS.dilemma | QUEST_FLAGS.tteOrHalt,
    };
    const after = haggle(start);
    expect(after.stamps).toEqual([true, false, false]);
    expect(currentObjective(after).stampIndex).toBe(1);
  });

  it('re-haggling after Stamp 1 does not cascade into banked Stamp 2/3 flags', () => {
    const start: PlayerState = {
      ...createState('kannada', 'en-IN'),
      stamps: [true, false, false],
      questStage: ALL_FLAGS,
    };
    const after = haggle(start);
    expect(after.stamps).toEqual([true, false, false]);
  });

  it('stamp N cannot be earned before earlier stamps (out-of-order dilemma/TTE bank flags only)', () => {
    let s = createState('kannada', 'en-IN');
    s = applyAction(s, { type: 'dilemma', coach: 'B2' }).state;
    expect(s.stamps).toEqual([false, false, false]);
    expect(s.questStage & QUEST_FLAGS.dilemma).toBeTruthy();
    s = applyAction(s, { type: 'tte', coach: 'PC' }).state;
    expect(s.stamps).toEqual([false, false, false]);
    expect(s.questStage & QUEST_FLAGS.tteOrHalt).toBeTruthy();
    // Objective still points at Stamp 1 — Stamp 2/3 are not skipped.
    expect(currentObjective(s).stampIndex).toBe(0);
  });

  it('banked steps earn their stamp when honestly replayed in order', () => {
    let s = createState('kannada', 'en-IN');
    s = applyAction(s, { type: 'tte', coach: 'PC' }).state;
    s = applyAction(s, { type: 'dilemma', coach: 'B2' }).state;
    s = haggle(s);
    expect(s.stamps).toEqual([true, false, false]);
    s = applyAction(s, { type: 'dilemma', coach: 'B2' }).state;
    expect(s.stamps).toEqual([true, true, false]);
    s = applyAction(s, { type: 'tte', coach: 'PC' }).state;
    expect(s.stamps).toEqual([true, true, true]);
  });

  it('a non-quest action never punches a stamp, even with every flag set', () => {
    const start: PlayerState = {
      ...createState('kannada', 'en-IN'),
      questStage: ALL_FLAGS,
    };
    const after = applyAction(start, { type: 'spend', amount: 10, item: 'chikki' }).state;
    expect(after.stamps).toEqual([false, false, false]);
  });

  it('in-order journey still earns all three stamps, one per quest', () => {
    let s = haggle(createState('kannada', 'en-IN'));
    expect(s.stamps).toEqual([true, false, false]);
    s = applyAction(s, { type: 'dilemma', coach: 'B2' }).state;
    expect(s.stamps).toEqual([true, true, false]);
    s = applyAction(s, { type: 'tte', coach: 'PC' }).state;
    expect(s.stamps).toEqual([true, true, true]);
  });
});

describe('lane A.2 chai-rush title matches the drink sold', () => {
  it('covers all 10 routes', () => {
    expect(ROUTES).toHaveLength(10);
  });

  for (const route of ROUTES) {
    it(`[${route.id}] title and itemName name the same drink`, () => {
      const rush = buildChaiRush(route);
      const item = rush.itemName.toLowerCase();
      const title = rush.title.toLowerCase();
      const itemIsChai = /\b(chai|cha|tea)\b/.test(item);
      const itemIsCoffee = /coffee|kaapi/.test(item);
      if (itemIsChai) {
        expect(title).toContain('chai');
      } else {
        // Non-chai drink: title must carry the route-authentic drink name
        // and must not claim to be a chai rush.
        expect(title).toContain(item);
        expect(title).not.toContain('chai rush');
      }
      if (itemIsCoffee) {
        expect(rush.npcName.toLowerCase()).not.toContain('chai');
      }
      // The drink sold is a real route food, never an invented item.
      expect(route.foods.map((f) => f.name)).toContain(rush.itemName);
    });
  }

  it('prefers an actual chai/tea when the route serves one', () => {
    for (const route of ROUTES) {
      const chaiFood = route.foods.find((f) => /\b(chai|cha|tea)\b/i.test(f.name));
      if (chaiFood) {
        expect(buildChaiRush(route).itemName, route.id).toBe(chaiFood.name);
      }
    }
  });

  it('never haggles over a solid snack when the route has a drink', () => {
    const drinkRe = /chai|cha\b|tea|coffee|kaapi|lassi|coconut water|juice|milk|soda/i;
    for (const route of ROUTES) {
      if (route.foods.some((f) => drinkRe.test(f.name))) {
        expect(buildChaiRush(route).itemName, route.id).toMatch(drinkRe);
      }
    }
  });
});

describe('lane A.3 card duel is always winnable', () => {
  for (const route of ROUTES) {
    it(`[${route.id}] every round hand contains the target phrase, unique ids`, () => {
      const duel = buildCardDuel(route);
      expect(duel.rounds).toHaveLength(3);
      for (const round of duel.rounds) {
        // The needed phrase itself is in hand…
        expect(
          round.hand.some((c) => c.id === round.targetPhrase.id),
          `${route.id} trick ${round.roundNo}: target ${round.targetPhrase.id} not in hand [${round.hand.map((c) => c.id).join(', ')}]`,
        ).toBe(true);
        // …it matches the announced target act (Trick 2 = NUMBER)…
        expect(round.targetPhrase.act).toBe(round.targetAct);
        expect(round.hand.some((c) => c.act === round.targetAct)).toBe(true);
        // …exactly one card wins the trick (no ambiguous same-act cards)…
        expect(round.hand.filter((c) => c.act === round.targetAct)).toHaveLength(1);
        // …and ids are unique so a tap can never resolve to the wrong card.
        const ids = round.hand.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(round.hand).toHaveLength(4);
      }
    });
  }

  it('a pack missing the target act retargets honestly instead of dealing an unwinnable trick', () => {
    // Latent hole: with no `numbers` phrase the old builder fell back to a
    // role phrase of a different act while still labelling the trick NUMBER,
    // so no card in hand matched the announced target.
    const base = ROUTES[0];
    const thin = {
      ...base,
      phrases: base.phrases.filter((p) => p.act !== 'numbers' && p.act !== 'negotiate'),
    };
    for (const round of buildCardDuel(thin).rounds) {
      expect(round.targetPhrase.act).toBe(round.targetAct);
      expect(round.hand.some((c) => c.id === round.targetPhrase.id)).toBe(true);
      expect(round.hand.filter((c) => c.act === round.targetAct)).toHaveLength(1);
      const ids = round.hand.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
