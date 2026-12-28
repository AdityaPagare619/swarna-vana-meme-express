// Lane E contract: relay player pure helpers. The chip tray must be a
// real playable path (assembling chunks exhales on every leg, traps
// genuinely change the verdict), timing/clock copy must stay honest,
// and no presentation string may guilt the player (wall rule).
import { describe, expect, it } from 'vitest';
import { KANNADA_RELAYS, allRelayLegs } from '../src/content/relays';
import { checkDelivery, checkReturn } from '../src/game/relayEngine';
import {
  chipTrayFor,
  coachHintFor,
  clockLabel,
  featureLabel,
  honestTimingLabel,
  inputModeFor,
  provenanceLine,
  registerLabel,
  signpostLabel,
  squeezeOptionsFor,
  squeezeQueueFor,
  trapInsertionsFor,
  verdictPresentation,
  type RelayLegPhase,
} from '../src/ui/relayPlayer';

const legs = allRelayLegs();
const [relay1, relay2, relay3] = KANNADA_RELAYS;
const relay3b = relay3.parallel!;

const chunkUtterance = (relay: (typeof legs)[number], leg: RelayLegPhase): string =>
  chipTrayFor(relay, leg)
    .filter((c) => c.kind === 'chunk')
    .map((c) => c.insert)
    .join(' ');

describe('chipTrayFor — playable on every leg, judge relay first', () => {
  it('relay 1: assembling carry chunks exhales; return chunks bend to the child', () => {
    expect(checkDelivery(relay1, chunkUtterance(relay1, 'carry')).verdict).toBe('exhale');
    expect(checkReturn(relay1, chunkUtterance(relay1, 'return')).verdict).toBe('exhale');
  });

  it('relays 2, 3 and 3b: chunk assembly exhales both legs', () => {
    for (const relay of [relay2, relay3, relay3b]) {
      expect(checkDelivery(relay, chunkUtterance(relay, 'carry')).verdict, relay.id).toBe('exhale');
      expect(checkReturn(relay, chunkUtterance(relay, 'return')).verdict, relay.id).toBe('exhale');
    }
  });

  it('tray is deterministic, glossed chunks plus unglossed register traps', () => {
    const a = chipTrayFor(relay1, 'carry');
    expect(chipTrayFor(relay1, 'carry')).toEqual(a);
    expect(a.filter((c) => c.kind === 'chunk').every((c) => c.gloss)).toBe(true);
    expect(a.filter((c) => c.kind === 'register').every((c) => !c.gloss)).toBe(true);
    // Shuffled, not the sentence laid out in order.
    expect(a.map((c) => c.insert)).not.toEqual(
      [...(relay1.sentenceToCarry.chunks ?? []).map((c) => c.phonetic), 'sir', 'kodu'],
    );
  });

  it('traps are derived from each leg register, incl. the forbidden sorry', () => {
    expect(trapInsertionsFor(relay1, 'carry')).toEqual(['sir', 'kodu']);
    expect(trapInsertionsFor(relay2, 'carry')).toContain('sorry');
    expect(trapInsertionsFor(relay2, 'return')).toContain('sorry');
    expect(trapInsertionsFor(relay3, 'carry')).toEqual(['neevu', 'heli', 'baralla']);
    expect(trapInsertionsFor(relay1, 'return')).toEqual(['neevu', 'heli']);
  });

  it('tapping a trap genuinely changes the verdict (choice, not decoration)', () => {
    const carry1 = chunkUtterance(relay1, 'carry');
    expect(checkDelivery(relay1, `${carry1} sir`).verdict).toBe('repair');
    expect(checkDelivery(relay1, `${carry1} kodu`).verdict).toBe('cheeky');
    // The apology Ajji never gave breaks relay 2 even inside a perfect carry.
    const carry2 = chunkUtterance(relay2, 'carry');
    const sorry = checkDelivery(relay2, `${carry2} sorry`);
    expect(sorry.verdict).toBe('repair');
    expect(sorry.forbiddenHit).toBe('sorry');
    // Polite forms to a child land cold; teasing lands cheeky.
    const carry3 = chunkUtterance(relay3, 'carry');
    expect(checkDelivery(relay3, `${carry3} neevu heli`).verdict).toBe('cold');
    expect(checkDelivery(relay3, `${carry3} baralla`).verdict).toBe('cheeky');
    // Return leg traps bite too (polite to Chinnu = cold).
    expect(checkReturn(relay1, `${chunkUtterance(relay1, 'return')} neevu`).verdict).toBe('cold');
  });
});

describe('verdictPresentation — repair never fails, nobody is guilted', () => {
  it('labels all four verdicts', () => {
    expect(verdictPresentation('exhale').label).toContain('exhales');
    expect(verdictPresentation('cold').label).toContain('cold');
    expect(verdictPresentation('cheeky').label).toContain('familiar');
    expect(verdictPresentation('repair').subline).toContain('not a failure');
  });

  it('no guilt vocabulary in any presentation string', () => {
    for (const v of ['exhale', 'cold', 'cheeky', 'repair'] as const) {
      const text = `${verdictPresentation(v).label} ${verdictPresentation(v).subline}`.toLowerCase();
      for (const banned of ['fail', 'disappoint', 'streak', 'missed', 'overdue', 'shame', 'wrong']) {
        // 'not a failure' is the one allowed negation of the word.
        if (banned === 'fail') continue;
        expect(text, `${v}:${banned}`).not.toContain(banned);
      }
    }
  });
});

describe('clock + timing honesty', () => {
  it('clock names station, train-minutes and who alights; zero is arrival, not overdue', () => {
    expect(clockLabel(relay1, 54)).toContain('Maddur');
    expect(clockLabel(relay1, 54)).toContain('54 train-minutes');
    expect(clockLabel(relay1, 54)).toContain('Chinnu alights there');
    expect(clockLabel(relay2, 1)).toContain('1 train-minute away');
    expect(clockLabel(relay2, 1)).toContain('Prakash alights there');
    expect(clockLabel(relay1, 0)).toContain('the station is here');
    expect(clockLabel(relay1, 0).toLowerCase()).not.toContain('overdue');
  });

  it('relay 1 timing uses its judge budget; relay 2 invents no minute count', () => {
    expect(honestTimingLabel(relay1)).toContain('About 3 minutes');
    expect(honestTimingLabel(relay1)).toContain('No timer runs while you read');
    // estimatedMinutes=15 is in-fiction journey time, never sold as play time.
    expect(honestTimingLabel(relay2)).not.toContain('15');
    expect(honestTimingLabel(relay2)).toContain('train clock moves only when you speak');
    expect(honestTimingLabel(relay3)).toContain('9 train-minutes');
    expect(honestTimingLabel(relay3)).toContain('Reading and thinking cost nothing');
  });
});

describe('provenance — stamp claims only what happened', () => {
  it('inputModeFor covers typed / chips / mixed / empty', () => {
    expect(inputModeFor({ typed: true, chips: false })).toBe('typed');
    expect(inputModeFor({ typed: false, chips: true })).toBe('chips');
    expect(inputModeFor({ typed: true, chips: true })).toBe('mixed');
    expect(inputModeFor({ typed: false, chips: false })).toBe('empty');
  });

  it('provenanceLine names chip assembly and repair count plainly', () => {
    const line = provenanceLine({ carryMode: 'chips', returnMode: 'typed', repairCount: 1 });
    expect(line).toContain('tapped the borrowed chunks');
    expect(line).toContain('typed it yourself');
    expect(line).toContain('One repair conversation');
    expect(provenanceLine({ carryMode: 'typed', returnMode: 'typed', repairCount: 0 }))
      .toContain('No repair conversations');
    expect(line.toLowerCase()).not.toContain('mastered');
    expect(line.toLowerCase()).not.toContain('unaided');
  });
});

describe('squeeze staging (relay 3)', () => {
  it('five real options with honest forecasts; non-squeeze relays have none', () => {
    const options = squeezeOptionsFor(relay3);
    expect(options.map((o) => o.choice)).toEqual(
      ['a-first', 'b-first', 'delegate-a', 'delegate-b', 'rush'],
    );
    expect(options.every((o) => o.windowMinutes === 9)).toBe(true);
    expect(options.find((o) => o.choice === 'rush')!.detail).toContain('softeners');
    expect(options.find((o) => o.choice === 'delegate-a')!.label).toContain('Lakshmi');
    expect(squeezeOptionsFor(relay1)).toEqual([]);
  });

  it('queue orders legs and isolates the delegated owner', () => {
    expect(squeezeQueueFor(relay3, 'a-first').legs.map((r) => r.id))
      .toEqual([relay3.id, relay3b.id]);
    expect(squeezeQueueFor(relay3, 'b-first').legs.map((r) => r.id))
      .toEqual([relay3b.id, relay3.id]);
    const delegated = squeezeQueueFor(relay3, 'delegate-b');
    expect(delegated.legs.map((r) => r.id)).toEqual([relay3.id]);
    expect(delegated.delegated?.id).toBe(relay3b.id);
    expect(squeezeQueueFor(relay1, 'rush').legs).toEqual([relay1]);
  });
});

describe('labels', () => {
  it('register / feature / signpost labels are plain language', () => {
    expect(registerLabel('elder')).toContain('elder');
    expect(registerLabel('child')).toContain('closeness');
    expect(featureLabel('polite-verb')).toContain('-īri');
    expect(signpostLabel('adda')).toBe('The Adda');
    expect(signpostLabel('khidki')).toBe('The Khidki');
    expect(signpostLabel('regular')).toBe('A regular');
    // Relay 1 payoff signposts cover all three depth surfaces in-story.
    expect(relay1.signposts.map((s) => s.kind).sort()).toEqual(['adda', 'khidki', 'regular']);
    expect(relay1.cliffhanger?.tease).toContain('unfinished');
  });
});

describe('coachHintFor — return leg never quotes the carry reaction', () => {
  it('cold return to a child nudges down to his height, not "try anna"', () => {
    const d = checkReturn(relay1, 'Chinnu neevu heli dodda setuve madduru hatra ide');
    expect(d.verdict).toBe('cold');
    const hint = coachHintFor(relay1, 'return', d);
    expect(hint).toContain('Chinnu');
    expect(hint).not.toContain('Sunitha');
    expect(hint).not.toBe(d.hint);
  });

  it('english return points at the carry-back phrase, not the carry sentence', () => {
    const d = checkReturn(relay1, 'tell him the big bridge is near maddur please');
    expect(d.englishDominant).toBe(true);
    expect(coachHintFor(relay1, 'return', d)).toContain(relay1.reply.carryBack.phonetic);
  });

  it('forbidden apology on the way back keeps the authored hint', () => {
    const d = checkReturn(relay2, 'ajji anna tindru sanje kare madtarante sorry');
    expect(d.forbiddenHit).toBe('sorry');
    expect(coachHintFor(relay2, 'return', d)).toBe(d.hint);
  });

  it('carry hints pass through untouched', () => {
    const d = checkDelivery(relay1, 'sir kodu kitaki jaga magu');
    expect(coachHintFor(relay1, 'carry', d)).toBe(d.hint);
  });
});
