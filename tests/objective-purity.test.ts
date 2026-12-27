// Lane F: objective consistency + language purity.
// HUD objective, ticket stamps and hints must all derive from
// currentObjective(state); journey content for a route must contain no
// other target language's script or signature romanized words.
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../src/content/index';
import { purityViolations } from '../src/content/purity';
import {
  JOURNEY_OBJECTIVES, buildCardDuel, buildChaiRush, buildTiffinRound,
  buildTteGates, officerOpenerForRole, phraseForRole,
} from '../src/content/npcGames';
import { lessonForPhrase } from '../src/content/lessons';
import { logbookWordsForRoute, rhymeClashesForRoute, slipsForRoute } from '../src/content/rhymeClashes';
import { buildTrainAddaPack } from '../src/content/trainGames';
import { stationsForRoute } from '../src/content/heritageWorld';
import { scenarioForGuest } from '../src/content/culturalScenarios';
import {
  QUESTS, STAMP_TITLES, applyAction, createState, currentObjective, nextHint,
} from '../src/game/quests';

describe('single objective source of truth', () => {
  it('fresh journey points at Stamp 1 order step', () => {
    const obj = currentObjective(createState('kannada', 'en-IN'));
    expect(obj.stampIndex).toBe(0);
    expect(obj.stepId).toBe('order');
    expect(obj.label).toContain(STAMP_TITLES[0]);
    expect(obj.stampsDone).toBe(0);
  });

  it('order without negotiate stays on Stamp 1 (chai-rush partial win)', () => {
    let s = createState('kannada', 'en-IN');
    s = applyAction(s, { type: 'order', coach: 'S2' }).state;
    const obj = currentObjective(s);
    expect(obj.stampIndex).toBe(0);
    expect(obj.stepId).toBe('negotiate');
  });

  it('stamp earned by dialogue (no mini-game) advances the objective', () => {
    let s = createState('kannada', 'en-IN');
    s = applyAction(s, { type: 'order', coach: 'S2' }).state;
    s = applyAction(s, { type: 'negotiate', coach: 'S2' }).state;
    expect(s.stamps[0]).toBe(true);
    const obj = currentObjective(s);
    expect(obj.stampIndex).toBe(1);
    expect(obj.label).toContain(STAMP_TITLES[1]);
  });

  it('objective walks stamps in order and completes', () => {
    let s = createState('kannada', 'en-IN');
    const seen: (number | null)[] = [];
    for (const a of [
      { type: 'order', coach: 'S2' }, { type: 'negotiate', coach: 'S2' },
      { type: 'dilemma', coach: 'B2' }, { type: 'tte' },
    ] as const) {
      seen.push(currentObjective(s).stampIndex);
      s = applyAction(s, a).state;
    }
    expect(seen).toEqual([0, 0, 1, 2]);
    const done = currentObjective(s);
    expect(done.complete).toBe(true);
    expect(done.stampsDone).toBe(3);
  });

  it('nextHint always agrees with currentObjective', () => {
    let s = createState('tamil', 'en-IN');
    for (const a of [
      { type: 'order', coach: 'PC' }, { type: 'negotiate', coach: 'PC' },
      { type: 'dilemma', coach: 'B2' }, { type: 'tte' },
    ] as const) {
      expect(nextHint(s)).toBe(currentObjective(s).hint);
      s = applyAction(s, a).state;
    }
    expect(nextHint(s)).toBe(currentObjective(s).hint);
  });

  it('JOURNEY_OBJECTIVES are in stamp order with honest stampIndex', () => {
    expect(JOURNEY_OBJECTIVES.map((o) => o.stampIndex)).toEqual([0, 1, 2, null]);
    expect(JOURNEY_OBJECTIVES.map((o) => o.stepNo)).toEqual([1, 2, 3, 4]);
    for (const o of JOURNEY_OBJECTIVES) {
      if (o.stampIndex !== null) {
        // Signpost title must name the same stamp the ticket punches.
        expect(o.shortTitle).toContain(QUESTS[o.stampIndex].title);
        expect(o.rewardSummary).toContain(`Stamp ${o.stampIndex + 1}`);
      } else {
        expect(o.shortTitle.toLowerCase()).toContain('no stamp');
      }
    }
  });
});

describe('language purity of journey surfaces', () => {
  const ROLES = ['tte', 'chai-wallah', 'ajji', 'card-squad', 'head-cook', 'snack-aunty'];

  for (const route of ROUTES) {
    it(`${route.id} (${route.lang}) journey content is pure`, () => {
      const entries: { where: string; text: string }[] = [];
      const add = (where: string, v: unknown) => entries.push({ where, text: JSON.stringify(v) ?? '' });
      add('route-pack', route);
      add('card-duel', buildCardDuel(route));
      add('chai-rush', buildChaiRush(route));
      add('tiffin', buildTiffinRound(route));
      add('tte-gates', buildTteGates(route));
      add('train-adda', buildTrainAddaPack(route));
      add('stations', stationsForRoute(route.id));
      add('rhyme-clashes', rhymeClashesForRoute(route.id));
      add('logbook-words', logbookWordsForRoute(route.id));
      add('slips', slipsForRoute(route.id));
      for (const role of ROLES) {
        add(`phrase:${role}`, phraseForRole(route, role));
        add(`opener:${role}`, officerOpenerForRole(route, role));
        add(`scenario:${role}`, scenarioForGuest(role, route.lang));
      }
      for (const p of route.phrases) add(`lesson:${p.id}`, lessonForPhrase(route.id, p));

      const violations = purityViolations(entries, route.lang);
      expect(
        violations.map((v) => `${v.where}: scripts=${v.foreignScripts} roman=${v.foreignRoman}`),
      ).toEqual([]);
    });
  }

  it('Kannada journey specifically carries no Tamil', () => {
    const kn = ROUTES.find((r) => r.id === 'kannada')!;
    const text = JSON.stringify([kn, buildTteGates(kn), buildChaiRush(kn), rhymeClashesForRoute('kannada')]);
    expect(/[\u0B80-\u0BFF]/.test(text)).toBe(false);
    expect(text.toLowerCase()).not.toContain('vanakkam');
    expect(text.toLowerCase()).not.toContain('paatti');
  });
});
