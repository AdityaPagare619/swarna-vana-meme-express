// Lane B contract: Adhuri Baat relays + deterministic relay engine.
// Deterministic rules decide pass (no LLM in the engine); repair never
// fails; the station arriving makes an adhuri baat that waits.
import { describe, expect, it } from 'vitest';
import { KANNADA_RELAYS, allRelayLegs, relayById } from '../src/content/relays';
import type { Phrase, Relay } from '../src/content/relays';
import {
  ADHURI_BACKUP_KEY,
  ADHURI_STORAGE_KEY,
  adhuriRecordFor,
  checkDelivery,
  checkReturn,
  clearAdhuri,
  createRelaySession,
  isAdhuri,
  isComplete,
  ledgerEntryFor,
  loadAdhuri,
  normalizeUtterance,
  parseAdhuri,
  planSqueeze,
  saveAdhuri,
  sessionFromAdhuri,
  serializeAdhuri,
  tick,
  transition,
} from '../src/game/relayEngine';
import type { RelaySession, StorageLike } from '../src/game/relayEngine';

const [r1, r2, r3] = KANNADA_RELAYS;
const r3b = r3.parallel as Relay;

function toCarry(relay: Relay): RelaySession {
  let s = createRelaySession(relay);
  s = transition(s, { type: 'heard' }).session;
  s = transition(s, { type: 'learned' }).session;
  return s;
}
function complete(relay: Relay): RelaySession {
  let s = toCarry(relay);
  s = transition(s, { type: 'deliver', utterance: relay.sentenceToCarry.native }).session;
  s = transition(s, { type: 'returned', utterance: relay.reply.carryBack.native }).session;
  return s;
}
const memStorage = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
};

describe('authored content integrity', () => {
  it('ships 3 relays / 4 legs on the Kannada route, in journey order', () => {
    expect(KANNADA_RELAYS.map((r) => r.kind)).toEqual(['warm-up', 'knot', 'squeeze']);
    expect(allRelayLegs()).toHaveLength(4);
    for (const leg of allRelayLegs()) {
      expect(leg.routeId).toBe('kannada');
      expect(leg.lang).toBe('kn-IN');
      expect(relayById(leg.id)).toBe(leg);
    }
    expect(relayById('nope')).toBeNull();
    // Alight stations advance along Bengaluru → Mysuru.
    const minutes = allRelayLegs().map((l) => l.alightStation.minutesFromBoarding);
    expect(minutes[0]).toBeLessThan(minutes[1]);
    expect(minutes[1]).toBeLessThan(minutes[2]);
  });

  it('squeeze: two owners, one station, a real choice', () => {
    expect(r3.parallel).toBeDefined();
    expect(r3b.alightStation.name).toBe(r3.alightStation.name);
    expect(r3.squeeze?.windowMinutes).toBeGreaterThan(0);
    expect(r3.squeeze?.delegateOption.who.length).toBeGreaterThan(0);
    expect(r3.squeeze?.choicePrompt).toContain(r3.alightStation.name);
  });

  it('register targets triangulate elder / peer / child', () => {
    const targets = new Set(allRelayLegs().map((l) => l.register.target));
    expect(targets).toEqual(new Set(['elder', 'peer', 'child']));
  });

  it('every leg has giver, receiver, indirect confession, reply counter-confession', () => {
    for (const leg of allRelayLegs()) {
      expect(leg.giver.name.length).toBeGreaterThan(0);
      expect(leg.receiver.name.length).toBeGreaterThan(0);
      expect(leg.indirectConfession.subtext.length).toBeGreaterThan(20);
      expect(leg.reply.counterConfession.length).toBeGreaterThan(20);
      expect(leg.adhuriReturnHint.length).toBeGreaterThan(20);
      for (const verdict of ['exhale', 'cold', 'cheeky', 'repair'] as const) {
        expect(leg.toneOutcomes[verdict].reaction.native).toMatch(/[ಀ-೿]/);
        expect(leg.toneOutcomes[verdict].coachHint.length).toBeGreaterThan(10);
      }
    }
  });

  it('phrase chunks align mechanically with native + phonetic (no gloss drift)', () => {
    const strip = (s: string) =>
      s.replace(/[.,!?;:"'“”‘’()\-—–]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const phrases: Phrase[] = [];
    for (const leg of allRelayLegs()) {
      phrases.push(
        leg.indirectConfession.line,
        leg.learnBeat.line,
        leg.sentenceToCarry,
        leg.reply.line,
        leg.reply.carryBack,
      );
      if (leg.cliffhanger) phrases.push(leg.cliffhanger.line);
    }
    expect(phrases.length).toBeGreaterThanOrEqual(20);
    for (const phrase of phrases) {
      expect(phrase.native).toMatch(/[ಀ-೿]/);
      expect(phrase.phonetic.length).toBeGreaterThan(0);
      expect(phrase.gloss.length).toBeGreaterThan(0);
      expect(phrase.chunks, phrase.native).toBeDefined();
      const chunks = phrase.chunks ?? [];
      expect(strip(chunks.map((c) => c.native).join(' '))).toBe(strip(phrase.native));
      expect(strip(chunks.map((c) => c.phonetic).join(' '))).toBe(strip(phrase.phonetic));
      for (const chunk of chunks) expect(chunk.gloss.length).toBeGreaterThan(0);
    }
  });

  it('judge flow: 90s cold open + relay ≤180s = ≤270s, repair slack inside', () => {
    expect(r1.judgeFlow).toBeDefined();
    const beats = r1.judgeFlow?.beats ?? [];
    expect(beats.map((b) => b.phase)).toEqual([
      'listen', 'learn', 'carry', 'repair-slack', 'return', 'payoff',
    ]);
    const totalSeconds = beats.reduce((sum, b) => sum + b.seconds, 0);
    expect(totalSeconds).toBeLessThanOrEqual(180);
    expect((r1.judgeFlow?.coldOpenSeconds ?? 0) + totalSeconds).toBeLessThanOrEqual(270);
    expect(r1.estimatedMinutes).toBeLessThanOrEqual(3);
    expect(r1.stamp.canDo.length).toBeGreaterThan(10);
    expect(r1.cliffhanger?.tease).toMatch(/unfinished/i);
    // Depth signposted in-story, not hidden buttons.
    const kinds = new Set(r1.signposts.map((s) => s.kind));
    expect(kinds).toEqual(new Set(['adda', 'khidki', 'regular']));
  });
});

describe('deterministic intent + register checker', () => {
  it('the authored sentence exhales on every leg (native script)', () => {
    for (const leg of allRelayLegs()) {
      const result = checkDelivery(leg, leg.sentenceToCarry.native);
      expect(result.verdict, leg.id).toBe('exhale');
      expect(result.passed).toBe(true);
      expect(result.intent.missingGroupIds).toEqual([]);
      expect(result.register.featuresMissing).toEqual([]);
    }
  });

  it('romanised Kannada (typed, no diacritics) also exhales', () => {
    const result = checkDelivery(
      r1,
      'anna kshamisi, putta maguvige kitaki pakka svalpa jaga kodtira? avanu setuve enisoke ase padtiddane',
    );
    expect(result.verdict).toBe('exhale');
    expect(normalizeUtterance('Koḍtīrā!')).toBe('kodtira');
  });

  it('too formal = cold (sir + literary verb, no kinship)', () => {
    const result = checkDelivery(r1, 'ಕ್ಷಮಿಸಿ ಸಾರ್, ದಯವಿಟ್ಟು ಕಿಟಕಿ ಪಕ್ಕದ ಸೀಟನ್ನು ಕೊಡುವಿರಾ?');
    expect(result.verdict).toBe('cold');
    expect(result.passed).toBe(false);
    expect(result.hint).toMatch(/ಅಣ್ಣಾ/);
  });

  it('too familiar = cheeky (familiar imperative to an elder)', () => {
    expect(checkDelivery(r1, 'ಏಯ್, ಕಿಟಕಿ ಸೀಟು ಕೊಡು').verdict).toBe('cheeky');
    expect(checkDelivery(r3b, 'ಏಯ್ ಅಂಕಲ್, ಇಮ್ರಾನ್‌ಗೆ ಕೆಲಸ ಸಿಕ್ತು, ಆಟೋ ಬಿಡು').verdict).toBe('cheeky');
  });

  it('missing register piece = repair naming the piece, never fail', () => {
    const result = checkDelivery(r1, 'ಕ್ಷಮಿಸಿ, ಕಿಟಕಿ ಪಕ್ಕ ಸ್ವಲ್ಪ ಜಾಗ ಕೊಡ್ತೀರಾ?');
    expect(result.verdict).toBe('repair');
    expect(result.register.featuresMissing).toEqual(['kinship']);
    expect(result.hint).toMatch(/kinship/);
  });

  it('missing intent = repair naming what has not arrived', () => {
    const result = checkDelivery(r2, 'ಅಣ್ಣಾ, ಅಜ್ಜಿ ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದಾರೆ. ಸ್ವಲ್ಪ ತಿಂತೀರಾ?');
    expect(result.verdict).toBe('repair');
    expect(result.intent.missingGroupIds).toEqual(['tamarind']);
    expect(result.hint).toMatch(/tamarind/);
  });

  it('English alone is understood but never carries', () => {
    const result = checkDelivery(r1, 'Anna, please give the kid a little space by the window');
    expect(result.verdict).toBe('repair');
    expect(result.englishOnly).toBe(true);
    expect(result.englishDominant).toBe(true);
    expect(result.hint).toMatch(/Kannada/);
  });

  it('relay 2: adding the unsaid "sorry" is putting words in her mouth', () => {
    const result = checkDelivery(
      r2,
      'ಅಣ್ಣಾ, ಅಜ್ಜಿ ಕ್ಷಮೆ ಕೇಳ್ತಿದ್ದಾರೆ. ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದಾರೆ, ಹುಣಸೆ ಜಾಸ್ತಿ ಹಾಕಿಲ್ಲ, ಸ್ವಲ್ಪ ತಿಂತೀರಾ?',
    );
    expect(result.verdict).toBe('repair');
    expect(result.forbiddenHit).not.toBeNull();
    expect(result.hint).toMatch(/never gave you/);
  });

  it('relay 2 cold: textbook delivery turns a mother into catering', () => {
    const result = checkDelivery(
      r2,
      'ಸಾರ್, ನಿಮ್ಮ ತಾಯಿಯವರು ಪುಳಿಯೋಗರೆ ತಂದಿದ್ದಾರೆ. ಹುಣಸೆ ಜಾಸ್ತಿ ಇಲ್ಲ. ಸ್ವಲ್ಪ ತಿಂತೀರಾ?',
    );
    expect(result.verdict).toBe('cold');
  });

  it('child register inverts: polite distance = cold, teasing = cheeky', () => {
    expect(
      checkDelivery(r3, 'ಅರ್ಜುನ್, ನಿಮ್ಮ ತಾಯಿಯವರು ಸಂಜೆ ಕರೆ ಮಾಡುವರು. ಊಟ ಮಾಡಿ.').verdict,
    ).toBe('cold');
    expect(
      checkDelivery(r3, 'ಅರ್ಜುನ್, ಅಮ್ಮ ಓಡಿಹೋದ್ಲು, ಸಂಜೆ ಕರೆ ಇಲ್ಲ, ಊಟ ಮಾಡು ಸರಿನಾ').verdict,
    ).toBe('cheeky');
  });

  it('empty utterance repairs; cold/cheeky earn no kinship', () => {
    expect(checkDelivery(r1, '   ').verdict).toBe('repair');
    expect(checkDelivery(r1, 'ಏಯ್, ಕಿಟಕಿ ಸೀಟು ಕೊಡು').kinshipDelta).toBe(0);
    expect(checkDelivery(r1, 'ಕ್ಷಮಿಸಿ ಸಾರ್, ಕಿಟಕಿ ಸೀಟು ಕೊಡುವಿರಾ?').kinshipDelta).toBe(0);
    expect(checkDelivery(r1, r1.sentenceToCarry.native).kinshipDelta).toBe(2);
  });
});

describe('state machine Listen → Learn → Carry → Return → Done/Adhuri', () => {
  it('relay 1 happy path completes and earns a ledger stamp', () => {
    const s = complete(r1);
    expect(isComplete(s)).toBe(true);
    expect(s.history.map((h) => h.phase)).toEqual(['listen', 'learn', 'carry', 'return', 'done']);
    const entry = ledgerEntryFor(s, '2026-12-27T19:30:00+05:30');
    expect(entry?.stampId).toBe(r1.stamp.id);
    expect(entry?.deliveredVerdict).toBe('exhale');
    expect(adhuriRecordFor(s, '2026-12-27T19:30:00+05:30')).toBeNull();
  });

  it('cold/cheeky/repair stay in carry — repair path, never fail', () => {
    let s = toCarry(r1);
    const cold = transition(s, { type: 'deliver', utterance: 'ಕ್ಷಮಿಸಿ ಸಾರ್, ಕಿಟಕಿ ಸೀಟು ಕೊಡುವಿರಾ?' });
    expect(cold.delivery?.verdict).toBe('cold');
    expect(cold.session.phase).toBe('carry');
    s = cold.session;
    const cheeky = transition(s, { type: 'deliver', utterance: 'ಏಯ್, ಕಿಟಕಿ ಸೀಟು ಕೊಡು' });
    expect(cheeky.delivery?.verdict).toBe('cheeky');
    expect(cheeky.session.phase).toBe('carry');
    expect(cheeky.session.repairCount).toBe(2);
    const exhale = transition(cheeky.session, {
      type: 'deliver',
      utterance: r1.sentenceToCarry.native,
    });
    expect(exhale.session.phase).toBe('return');
    expect(exhale.session.attempts.map((a) => a.verdict)).toEqual(['cold', 'cheeky', 'exhale']);
  });

  it('invalid transitions are refused with the session unchanged', () => {
    const s = createRelaySession(r1);
    for (const event of [
      { type: 'learned' } as const,
      { type: 'deliver', utterance: r1.sentenceToCarry.native } as const,
      { type: 'returned', utterance: r1.reply.carryBack.native } as const,
    ]) {
      const result = transition(s, event);
      expect(result.ok).toBe(false);
      expect(result.session).toBe(s);
      expect(result.reason).toBeTruthy();
    }
  });

  it('sessions are immutable values', () => {
    const s0 = createRelaySession(r2);
    const s1 = transition(s0, { type: 'heard' }).session;
    expect(s0.phase).toBe('listen');
    expect(s1.phase).toBe('learn');
    expect(s1.history).toHaveLength(2);
  });

  it('alighting mid-relay → adhuri, from any unfinished phase', () => {
    const listen = transition(createRelaySession(r2), { type: 'alight' }).session;
    expect(isAdhuri(listen)).toBe(true);
    const carry = transition(toCarry(r2), { type: 'alight' }).session;
    expect(isAdhuri(carry)).toBe(true);
    let ret = toCarry(r2);
    ret = transition(ret, { type: 'deliver', utterance: r2.sentenceToCarry.native }).session;
    const adhuriReturn = transition(ret, { type: 'alight' }).session;
    expect(isAdhuri(adhuriReturn)).toBe(true);
    const record = adhuriRecordFor(adhuriReturn, '2026-12-27T20:00:00+05:30');
    expect(record?.phaseReached).toBe('return');
    expect(record?.alightStation).toBe('Mandya');
  });

  it('alighting after completion changes nothing', () => {
    const done = complete(r1);
    const after = transition(done, { type: 'alight' }).session;
    expect(isComplete(after)).toBe(true);
    expect(tick(done, 999).session.phase).toBe('done');
  });

  it('alight clock ticks down and the station arrives on its own', () => {
    let s = createRelaySession(r1, { minutesToAlight: 10 });
    s = tick(s, 4).session;
    expect(s.phase).toBe('listen');
    expect(s.minutesToAlight).toBe(6);
    s = tick(s, 6).session;
    expect(isAdhuri(s)).toBe(true);
    expect(s.minutesToAlight).toBe(0);
  });
});

describe('squeeze triage', () => {
  it('order choices report honest window fit', () => {
    const plan = planSqueeze(r3, 'a-first');
    expect(plan.order).toEqual([r3.id, r3b.id]);
    expect(plan.minutesNeeded).toBe(r3.estimatedMinutes + r3b.estimatedMinutes);
    expect(plan.fitsWindow).toBe(plan.minutesNeeded <= plan.windowMinutes);
    expect(planSqueeze(r3, 'b-first').order).toEqual([r3b.id, r3.id]);
  });

  it('delegate names the carrier and the tone risk; rush names its cost', () => {
    const delegate = planSqueeze(r3, 'delegate-b');
    expect(delegate.delegatedLegId).toBe(r3b.id);
    expect(delegate.order).toEqual([r3.id]);
    expect(delegate.delegateWho).toContain('Meenakshi');
    expect(delegate.delegateWho).not.toContain('Sunitha');
    expect(delegate.toneRisk?.length).toBeGreaterThan(10);
    expect(planSqueeze(r3, 'rush').toneRisk).toMatch(/softener/);
  });

  it('planSqueeze refuses a non-squeeze relay', () => {
    expect(() => planSqueeze(r1, 'rush')).toThrow(/no parallel owner/);
  });
});

describe('adhuri-baat persistence (localStorage-ready)', () => {
  it('record round-trips through injected storage, upserted by relay', () => {
    const storage = memStorage();
    let s = toCarry(r2);
    s = transition(s, { type: 'deliver', utterance: 'ಏಯ್, ಪುಳಿಯೋಗರೆ ತಿನ್ನು, ಹುಣಸೆ ಕಡಿಮೆ' }).session;
    s = transition(s, { type: 'alight' }).session;
    const record = adhuriRecordFor(s, '2026-12-27T20:05:00+05:30');
    expect(record).not.toBeNull();
    expect(record?.toneHistory).toEqual(['cheeky']);
    expect(record?.repairCount).toBe(1);
    expect(record?.returnHint).toBe(r2.adhuriReturnHint);
    expect(record?.diaryLine).toMatch(/waits/);

    expect(saveAdhuri(storage, record as NonNullable<typeof record>).saved).toBe(true);
    expect(saveAdhuri(storage, record as NonNullable<typeof record>).saved).toBe(true);
    const loaded = loadAdhuri(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toEqual(record);
    expect(storage.data.has(ADHURI_STORAGE_KEY)).toBe(true);

    expect(clearAdhuri(storage, r2.id).records).toEqual([]);
    expect(loadAdhuri(storage)).toEqual([]);
  });

  it('corrupt or foreign storage data yields [], never a crash', () => {
    expect(parseAdhuri(null)).toEqual([]);
    expect(parseAdhuri('not json')).toEqual([]);
    expect(parseAdhuri('{"version":1,"records":[{"bogus":true}]}')).toEqual([]);
    expect(parseAdhuri(serializeAdhuri([]))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Round-2 adversarial suite: every measured critic example (relays-critic-1)
// ---------------------------------------------------------------------------

describe('S1.1 relay 2 forbidden apology — any form blocks exhale', () => {
  const apologies = [
    'anna ajji is sorry, she made puliyogare, no extra tamarind, swalpa tintira',
    'anna sorry puliyogare hunase swalpa tintira',
    'ಅಣ್ಣಾ ಸಾರಿ ಪುಳಿಯೋಗರೆ ಹುಣಸೆ ಸ್ವಲ್ಪ ತಿಂತೀರಾ',
    'anna kshame puliyogare hunase swalpa tintira',
    'anna please forgive ajji puliyogare hunase swalpa tintira',
    'ಅಣ್ಣಾ ಅಜ್ಜಿ ಕ್ಷಮೆ ಬೇಡ್ತಿದ್ದಾರೆ ಪುಳಿಯೋಗರೆ ಹುಣಸೆ ಸ್ವಲ್ಪ ತಿಂತೀರಾ',
    'anna ajji tappu aytu anta helidru puliyogare hunase swalpa tintira',
    'anna kshamisi puliyogare hunase tintira',
    'ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಅಜ್ಜಿ ಪುಳಿಯೋಗರೆ ಹುಣಸೆ ಸ್ವಲ್ಪ ತಿಂತೀರಾ',
    'annaa saari ajji puliyogare hunase swalpa tintira',
  ];
  it.each(apologies)('repair, never exhale: %s', (utterance) => {
    const result = checkDelivery(r2, utterance);
    expect(result.verdict).toBe('repair');
    expect(result.passed).toBe(false);
    expect(result.forbiddenHit).not.toBeNull();
  });
  it('kshamisi is not relay 2 softener; swalpa is', () => {
    expect(r2.register.softeners).not.toContain('kshamisi');
    expect(r2.register.softeners).not.toContain('ಕ್ಷಮಿಸಿ');
    const ok = checkDelivery(r2, 'anna ajji puliyogare hunase swalpa tintira');
    expect(ok.verdict).toBe('exhale');
  });
  it('"sari" (okay) does not trip the saari ban', () => {
    const result = checkDelivery(r2, 'anna ajji puliyogare hunase swalpa tintira sari');
    expect(result.forbiddenHit).toBeNull();
    expect(result.verdict).toBe('exhale');
  });
});

describe('S1.2 English-dominant never carries (garnish included)', () => {
  it.each([
    'Anna please, the kid wants window seat, swalpa jaga kodtira, thanks so much',
    'Anna excuse me please give this child your window seat right now kshamisi kitaki kodtira swalpa',
  ])('repair: %s', (utterance) => {
    const result = checkDelivery(r1, utterance);
    expect(result.verdict).toBe('repair');
    expect(result.englishDominant).toBe(true);
  });
  it('English variants never satisfy an intent group', () => {
    const result = checkDelivery(r1, 'anna kshamisi window seat swalpa jaga kodtira maguvige');
    expect(result.verdict).toBe('repair');
    expect(result.intent.missingGroupIds).toContain('window');
    expect(result.kannadaCoverage.ratio).toBeLessThan(1);
    expect(result.hint).toMatch(/understood in English/);
  });
  it('one English loanword in Kannada speech still carries', () => {
    expect(
      checkDelivery(r1, 'anna swalpa adjust maadi kitaki pakka maguvige').verdict,
    ).toBe('exhale');
  });
});

describe('S1.3 negation, verb-required, promise conjunctions', () => {
  it.each([
    [r1, 'ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಕಿಟಕಿ ಜಾಗ ಕೊಡ್ತೀರಾ ಬೇಡ ಕೊಡಬೇಡಿ'],
    [r1, 'anna kshamisi kitaki jaga kodtira maguvige illa andre nodu'],
    [r2, 'anna ajji puliyogare hunase jasti hakiddare tintira beda swalpa'],
    [r2, 'anna nanu puliyogare madiddini hunase swalpa tintira'],
    [r3, 'arjun amma sanje kare madalla uta madu sarina ninu'],
    [r3b, 'ankal imran ge kelasa sikkilla ato odisabedi'],
  ] as [Relay, string][])('inverted promise repairs: %s', (relay, utterance) => {
    const result = checkDelivery(relay, utterance);
    expect(result.verdict).toBe('repair');
    expect(result.negationHit).not.toBeNull();
  });
  it('authored negations are content, not inversion (hakilla/odisabedi/ato beda)', () => {
    expect(checkDelivery(r2, r2.sentenceToCarry.native).negationHit).toBeNull();
    expect(checkDelivery(r3b, r3b.sentenceToCarry.native).negationHit).toBeNull();
    expect(
      checkDelivery(r3b, 'ಅಂಕಲ್ ಇಮ್ರಾನ್‌ಗೆ ಕೆಲಸ ಸಿಕ್ತು ವಿಶ್ರಾಂತಿ ತಗೊಳ್ಳಿ ಆಟೋ ಬೇಡ').verdict,
    ).toBe('exhale');
  });
  it('pronoun is not a polite verb; no verb = repair', () => {
    const result = checkDelivery(r1, 'anna nimma kitaki jaga swalpa maguvige');
    expect(result.verdict).toBe('repair');
    expect(result.register.polite).toBe(false);
    expect(result.register.politePronoun).toBe(true);
    expect(result.register.featuresMissing).toContain('polite-verb');
  });
  it('pronoun is not a familiar verb either', () => {
    const result = checkDelivery(r3, 'arjun ninu amma sanje kare uta sarina');
    expect(result.verdict).toBe('repair');
    expect(result.register.familiarVerb).toBe(false);
    expect(result.register.featuresMissing).toContain('familiar-verb');
  });
  it('evening alone is not the call promise; job alone is not got-it', () => {
    const call = checkDelivery(r3, 'arjun amma sanje uta madu sarina');
    expect(call.verdict).toBe('repair');
    expect(call.intent.missingGroupIds).toContain('call');
    const job = checkDelivery(r3b, 'ankal kelasa ato odisabedi');
    expect(job.verdict).toBe('repair');
    expect(job.intent.missingGroupIds).toContain('got-it');
    expect(job.hint).not.toMatch(/Quoting/);
  });
  it('keyword salad without the child does not carry relay 1', () => {
    expect(checkDelivery(r1, 'anna kshamisi kitaki jaga kodtira').verdict).toBe('repair');
  });
});

describe('S1.4 valid colloquial Kannada exhales; native token matching', () => {
  it.each([
    'anna swalpa adjust maadi kitaki pakka maguvige',
    'ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಸ್ವಲ್ಪ ಸರಕೊಳ್ಳಿ ಕಿಟಕಿ ಮಗುವಿಗೆ',
    'ಅಣ್ಣಾ ಸ್ವಲ್ಪ ಜಾಗ ಬಿಡ್ರಿ ಕಿಟಕಿ ಮಗುವಿಗೆ',
    'annaa kshamisi kitki jaga kodteera swalpa maguvige',
    'annavre kshamisi kitaki jaga kodteeraa swalpa maguvige',
  ])('exhale: %s', (utterance) => {
    expect(checkDelivery(r1, utterance).verdict).toBe('exhale');
  });
  it('annaa long-vowel romanisation registers kinship', () => {
    const result = checkDelivery(r1, 'annaa kshamisi kitaki jaga kodteera swalpa');
    expect(result.register.kinship).toBe(true);
    expect(result.register.featuresMissing).not.toContain('kinship');
  });
  it('ಕೊಡುತ್ತೇನೆ (I will give) is not cheeky ಕೊಡು', () => {
    const result = checkDelivery(
      r1,
      'ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಕಿಟಕಿ ಜಾಗ ಮಗುವಿಗೆ ನಾನು ಕೊಡುತ್ತೇನೆ ಸ್ವಲ್ಪ',
    );
    expect(result.verdict).not.toBe('cheeky');
    expect(result.register.familiar).toBe(false);
  });
  it('ಹೇಳಿದ್ದೀನಿ (I have said) earns no polite-verb credit', () => {
    const result = checkDelivery(r1, 'ಅಣ್ಣಾ ಸ್ವಲ್ಪ ಕಿಟಕಿ ಜಾಗ ಮಗುವಿಗೆ ಹೇಳಿದ್ದೀನಿ');
    expect(result.register.polite).toBe(false);
    expect(result.verdict).toBe('repair');
  });
  it('udyoga is job vocabulary, not formal distance', () => {
    const result = checkDelivery(r3b, 'ankal udyoga siktu ato odisabedi');
    expect(result.verdict).toBe('exhale');
    expect(result.register.formal).toBe(false);
    expect(result.hint).not.toMatch(/cancel out/);
  });
  it('English anti/mama register no kinship', () => {
    const result = checkDelivery(r1, 'my anti mama said kitaki jaga kodtira swalpa maguvige');
    expect(result.register.kinship).toBe(false);
  });
});

describe('S1.5/S2.1 return leg checked, peer distinct, quoted speech', () => {
  it('authored carry-back exhales on every leg', () => {
    for (const leg of allRelayLegs()) {
      expect(checkReturn(leg, leg.reply.carryBack.native).verdict, leg.id).toBe('exhale');
    }
  });
  it('stamp requires exhale + return bend, not clicks', () => {
    let s = toCarry(r1);
    s = transition(s, { type: 'deliver', utterance: r1.sentenceToCarry.native }).session;
    expect(ledgerEntryFor(s, '2026-12-27T20:00:00+05:30')).toBeNull();
    const click = transition(s, { type: 'returned', utterance: '' });
    expect(click.ok).toBe(false);
    expect(click.session.phase).toBe('return');
    // Polite distance to the child on the way back: repair, stays return.
    const cold = transition(s, {
      type: 'returned',
      utterance: 'ಸಾರ್, ದೊಡ್ಡ ಸೇತುವೆ ಮದ್ದೂರು ಹತ್ರ ಇದೆ, ನೀವು ನೋಡಿ',
    });
    expect(cold.delivery?.verdict).toBe('cold');
    expect(cold.session.phase).toBe('return');
    const done = transition(cold.session, {
      type: 'returned',
      utterance: r1.reply.carryBack.native,
    });
    expect(done.session.phase).toBe('done');
    const entry = ledgerEntryFor(done.session, '2026-12-27T20:00:00+05:30');
    expect(entry?.returnedVerdict).toBe('exhale');
    expect(entry?.canDo).toMatch(/once, with help/);
  });
  it('peer: familiar pronoun beside anna is warmth; elder: cheeky', () => {
    expect(
      checkDelivery(r2, 'anna ninu ajji puliyogare hunase swalpa tintira').verdict,
    ).toBe('exhale');
    expect(
      checkDelivery(r1, 'anna ninu kshamisi kitaki jaga kodtira swalpa maguvige').verdict,
    ).toBe('cheeky');
  });
  it('peer: sir cancels kinship (cold); elder: repair naming the cancel', () => {
    expect(
      checkDelivery(r2, 'anna sir ajji puliyogare hunase swalpa tintira').verdict,
    ).toBe('cold');
    expect(
      checkDelivery(r1, 'anna sir kshamisi kitaki jaga kodtira swalpa maguvige').verdict,
    ).toBe('repair');
  });
  it('peer: familiar imperative is still cheeky', () => {
    expect(
      checkDelivery(r2, 'anna ajji puliyogare hunase swalpa tinnu').verdict,
    ).toBe('cheeky');
  });
  it('child: polite verb beside ninu is cold, not forgiven', () => {
    expect(
      checkDelivery(r3, 'arjun amma sanje kare uta madi ninu sarina').verdict,
    ).toBe('cold');
  });
  it('quoted/reported speech is not cheeky', () => {
    const reported = checkDelivery(
      r1,
      'anna kshamisi magu kodu anta helida kitaki jaga kodtira swalpa maguvige',
    );
    expect(reported.verdict).toBe('exhale');
    expect(reported.quotedSpeech).toBe(true);
    const quoted = checkDelivery(
      r1,
      'anna kshamisi "kodu" anta helida kitaki jaga kodtira swalpa maguvige',
    );
    expect(quoted.verdict).toBe('exhale');
  });
  it('exhale hint only credits quoting when the son was quoted', () => {
    const noQuote = checkDelivery(r3b, 'ankal kelasa siktu ato odisabedi');
    expect(noQuote.verdict).toBe('exhale');
    expect(noQuote.hint).not.toMatch(/Quoting/);
    const quote = checkDelivery(r3b, r3b.sentenceToCarry.native);
    expect(quote.verdict).toBe('exhale');
    expect(quote.hint).toMatch(/Quoting/);
  });
});

describe('S1.6/S2.2 clock + persistence hardening', () => {
  it('deliver/repair consume clock minutes', () => {
    let s = createRelaySession(r1, { minutesToAlight: 3 });
    s = transition(s, { type: 'heard' }).session;
    s = transition(s, { type: 'learned' }).session;
    const repair = transition(s, { type: 'deliver', utterance: 'anna kitaki' });
    expect(repair.session.minutesToAlight).toBe(2);
    const exhale = transition(repair.session, {
      type: 'deliver',
      utterance: r1.sentenceToCarry.native,
    });
    expect(exhale.session.phase).toBe('return');
    expect(exhale.session.minutesToAlight).toBe(1);
  });
  it('tick(NaN/Infinity/negative) refuses, session unchanged', () => {
    const s = createRelaySession(r1);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -5]) {
      const result = tick(s, bad);
      expect(result.ok).toBe(false);
      expect(result.session).toBe(s);
      expect(result.session.phase).toBe('listen');
    }
    expect(createRelaySession(r1, { minutesToAlight: Number.NaN }).minutesToAlight)
      .toBe(r1.alightStation.minutesFromBoarding);
  });
  it('strict parse rejects skeleton/foreign/mistyped records', () => {
    expect(parseAdhuri('{"version":1,"records":[{"version":1,"relayId":"x","sentence":{"native":"hi"}}]}')).toEqual([]);
    expect(parseAdhuri('{"version":999,"records":[]}')).toEqual([]);
    const good = adhuriRecordFor(
      transition(createRelaySession(r2), { type: 'alight' }).session,
      '2026-12-27T20:00:00+05:30',
    ) as NonNullable<ReturnType<typeof adhuriRecordFor>>;
    const wrap = (patch: Record<string, unknown>) =>
      JSON.stringify({ version: 1, records: [{ ...good, ...patch }] });
    expect(parseAdhuri(wrap({ phaseReached: 'done' }))).toEqual([]);
    expect(parseAdhuri(wrap({ repairCount: 'lots' }))).toEqual([]);
    expect(parseAdhuri(wrap({ savedAt: 123 }))).toEqual([]);
    expect(parseAdhuri(wrap({ toneHistory: ['banana'] }))).toEqual([]);
    expect(parseAdhuri(wrap({}))).toHaveLength(1);
    // Duplicate relayIds dedupe on load, last wins.
    const dup = JSON.stringify({
      version: 1,
      records: [good, { ...good, repairCount: 7 }],
    });
    const loaded = parseAdhuri(dup);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].repairCount).toBe(7);
  });
  it('save over corruption preserves prior blob + valid records', () => {
    const storage = memStorage();
    const good = adhuriRecordFor(
      transition(createRelaySession(r2), { type: 'alight' }).session,
      '2026-12-27T20:00:00+05:30',
    ) as NonNullable<ReturnType<typeof adhuriRecordFor>>;
    const other = adhuriRecordFor(
      transition(createRelaySession(r1), { type: 'alight' }).session,
      '2026-12-27T20:01:00+05:30',
    ) as NonNullable<ReturnType<typeof adhuriRecordFor>>;
    // One valid record + one skeleton = corrupt blob with salvageable data.
    const corruptBlob = JSON.stringify({
      version: 1,
      records: [good, { version: 1, relayId: 'x', sentence: { native: 'hi' } }],
    });
    storage.data.set(ADHURI_STORAGE_KEY, corruptBlob);
    const result = saveAdhuri(storage, other);
    expect(result.saved).toBe(true);
    expect(result.preservedCorruptBackup).toBe(true);
    expect(storage.data.get(ADHURI_BACKUP_KEY)).toBe(corruptBlob);
    expect(loadAdhuri(storage).map((r) => r.relayId).sort()).toEqual(
      [r1.id, r2.id].sort(),
    );
  });
  it('quota/private-mode storage failures never throw, prior intact', () => {
    const good = adhuriRecordFor(
      transition(createRelaySession(r2), { type: 'alight' }).session,
      '2026-12-27T20:00:00+05:30',
    ) as NonNullable<ReturnType<typeof adhuriRecordFor>>;
    const quota: StorageLike = {
      getItem: () => serializeAdhuri([good]),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const result = saveAdhuri(quota, { ...good, relayId: r1.id });
    expect(result.saved).toBe(false);
    expect(result.error).toMatch(/QuotaExceededError/);
    expect(result.records).toEqual([good]);
    const privateMode: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => undefined,
    };
    expect(loadAdhuri(privateMode)).toEqual([]);
    expect(saveAdhuri(privateMode, good).saved).toBe(false);
  });
  it('adhuri during return keeps deliveredVerdict; listen keeps no spoiler', () => {
    let s = toCarry(r2);
    s = transition(s, { type: 'deliver', utterance: r2.sentenceToCarry.native }).session;
    s = transition(s, { type: 'alight' }).session;
    const record = adhuriRecordFor(s, '2026-12-27T20:00:00+05:30');
    expect(record?.phaseReached).toBe('return');
    expect(record?.deliveredVerdict).toBe('exhale');
    expect(record?.sentenceHeard).toBe(true);
    const resumed = sessionFromAdhuri(
      record as NonNullable<typeof record>,
      r2,
    );
    expect(resumed?.phase).toBe('return');
    expect(resumed?.deliveredVerdict).toBe('exhale');
    expect(sessionFromAdhuri(record as NonNullable<typeof record>, r1)).toBeNull();

    const unheard = adhuriRecordFor(
      transition(createRelaySession(r2), { type: 'alight' }).session,
      '2026-12-27T20:00:00+05:30',
    );
    expect(unheard?.sentenceHeard).toBe(false);
    expect(unheard?.sentence.native).not.toBe(r2.sentenceToCarry.native);
  });
  it('squeeze order choice fits the window honestly; delegate is present', () => {
    const plan = planSqueeze(r3, 'a-first');
    expect(plan.minutesNeeded).toBeLessThanOrEqual(plan.windowMinutes);
    expect(plan.fitsWindow).toBe(true);
    expect(r3.squeeze?.delegateOption.who).not.toContain('Sunitha');
  });
});
