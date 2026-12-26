import { describe, expect, it } from 'vitest';
import type { LangCode } from '../shared/contracts';
import { ROUTES } from '../src/content/index';
import {
  buildCardDuel,
  buildChaiRush,
  buildTiffinRound,
  buildTteGates,
  phraseForRole,
} from '../src/content/npcGames';
import { VERIFIED_NPC_SPEAKER_IDS, voiceForNpc } from '../src/content/voices';
import { isVendorNpc, npcRoleGuidance } from '../server/orchestrator';

const TTE_LEAK_RE =
  /\b(coffee|kaapi|kāphi|chai|chahā|tea|rupee|rupees|rūpāyi|roobaai|rupaye|taka|price|cost|vada|vadai|dose|dosa|pongal|sundal|jhalmuri|pohe|misal|sabzi|puri|chikki|pack|spicy|sugar|butter|chutney|onion|lemon|hungry|meal|food|stomach)\b/i;

const VOICE_LANGS: LangCode[] = ['kn-IN', 'ta-IN', 'te-IN', 'hi-IN', 'mr-IN', 'en-IN'];
const SIX_NPCS = ['Ajji', 'TTE', 'Card Squad', 'Chai Wallah', 'Sardarji', 'Bengali Didi'] as const;

describe('gameplay-v3: role-safe phrases, mini-game builders, voices & prompt isolation', () => {
  it('covers all 10 routes', () => {
    expect(ROUTES).toHaveLength(10);
  });

  describe('phraseForRole() across all 10 routes', () => {
    for (const route of ROUTES) {
      it(`[${route.id}] tte never gets order/numbers or coffee/chai/tea/rupee/price/food keywords`, () => {
        const phrase = phraseForRole(route, 'tte');
        expect(phrase).toBeDefined();
        expect(phrase.act).not.toBe('order');
        expect(phrase.act).not.toBe('numbers');

        const haystack = `${phrase.id} ${phrase.gloss} ${phrase.phonetic} ${phrase.speaker} ${phrase.word.gloss}`;
        expect(haystack).not.toMatch(TTE_LEAK_RE);
      });
    }
  });

  describe('buildCardDuel() across all 10 routes', () => {
    for (const route of ROUTES) {
      it(`[${route.id}] produces 3 rounds x 4 cards including targetPhrase`, () => {
        const duel = buildCardDuel(route);
        expect(duel.rounds).toHaveLength(3);
        expect(duel.rounds.map((r) => r.roundNo)).toEqual([1, 2, 3]);

        for (const round of duel.rounds) {
          expect(round.hand).toHaveLength(4);
          expect(round.cuePhrase).toBeDefined();
          expect(round.targetPhrase).toBeDefined();
          const ids = round.hand.map((c) => c.id);
          expect(new Set(ids).size).toBe(4);
          expect(ids).toContain(round.targetPhrase.id);
        }
      });
    }
  });

  describe('buildTteGates() across all 10 routes', () => {
    for (const route of ROUTES) {
      it(`[${route.id}] produces 3 gates x 3 non-coffee/non-food options with valid correctId`, () => {
        const tte = buildTteGates(route);
        expect(tte.gates).toHaveLength(3);
        expect(tte.gates.map((g) => g.gateNo)).toEqual([1, 2, 3]);

        for (const gate of tte.gates) {
          expect(gate.options).toHaveLength(3);
          const ids = gate.options.map((o) => o.id);
          expect(new Set(ids).size).toBe(3);
          expect(ids).toContain(gate.correctId);

          for (const opt of gate.options) {
            expect(opt.act).not.toBe('order');
            expect(opt.act).not.toBe('numbers');
            const haystack = `${opt.id} ${opt.gloss} ${opt.phonetic} ${opt.speaker} ${opt.word.gloss}`;
            expect(haystack).not.toMatch(TTE_LEAK_RE);
          }
        }
      });
    }
  });

  describe('buildTiffinRound() across all 10 routes', () => {
    for (const route of ROUTES) {
      it(`[${route.id}] produces 3 rounds each with exactly 1 correct dish`, () => {
        const tiffin = buildTiffinRound(route);
        expect(tiffin.rounds).toHaveLength(3);
        expect(tiffin.rounds.map((r) => r.roundNo)).toEqual([1, 2, 3]);

        for (const round of tiffin.rounds) {
          expect(round.dishes.length).toBeGreaterThanOrEqual(1);
          const correctDishes = round.dishes.filter((d) => d.isCorrect);
          expect(correctDishes).toHaveLength(1);
          expect(correctDishes[0].name).toBe(round.targetFood.name);
          expect(round.askNative.trim().length).toBeGreaterThan(0);
          expect(round.politeReply).toBeDefined();
        }
      });
    }
  });

  describe('buildChaiRush() across all 10 routes', () => {
    for (const route of ROUTES) {
      it(`[${route.id}] produces 3 replies with exactly 1 bargain win`, () => {
        const chai = buildChaiRush(route);
        expect(chai.cupOptions).toEqual([1, 2, 3]);
        expect(chai.sugarOptions).toEqual(['less', 'normal']);
        expect(chai.basePricePerCup).toBeGreaterThanOrEqual(15);
        expect(chai.replies).toHaveLength(3);

        const wins = chai.replies.filter((r) => r.isBargainWin);
        expect(wins).toHaveLength(1);
        expect(wins[0].discount).toBeGreaterThan(0);
        expect(chai.orderPhrase).toBeDefined();
        expect(chai.bargainTargetPhrase).toBeDefined();
      });
    }
  });

  describe('voiceForNpc() distinct verified bulbul:v4-flash speakers', () => {
    for (const lang of VOICE_LANGS) {
      it(`[${lang}] returns 6 DISTINCT verified speaker IDs for the 6 core NPCs`, () => {
        const speakers = SIX_NPCS.map((npc) => voiceForNpc(npc, lang).speaker);
        for (const sp of speakers) {
          expect(VERIFIED_NPC_SPEAKER_IDS.has(sp)).toBe(true);
        }
        expect(new Set(speakers).size).toBe(6);
      });
    }
  });

  describe('non-vendor prompt isolation (isVendorNpc + npcRoleGuidance)', () => {
    it('isolates TTE, Card Squad, Ajji, Sardarji, and Bengali Didi from vendor pricing', () => {
      for (const coach of ['A1', 'B2', 'S2', 'PC'] as const) {
        expect(isVendorNpc('TTE', coach)).toBe(false);
        expect(isVendorNpc('College Card Squad', coach)).toBe(false);
        expect(isVendorNpc('Ajji', coach)).toBe(false);
        expect(isVendorNpc('Sardarji', coach)).toBe(false);
        expect(isVendorNpc('Bengali Literary Didi', coach)).toBe(false);
        expect(isVendorNpc('Chai Wallah', coach)).toBe(true);
      }
      expect(isVendorNpc('Chai Wallah', 'PLATFORM')).toBe(true);
    });

    it('gives TTE and Card Squad explicit anti-chai/anti-coffee/anti-price guidance', () => {
      const tteGuide = npcRoleGuidance('TTE');
      expect(tteGuide).toMatch(/never sell chai, coffee/i);
      expect(tteGuide).toMatch(/never mention prices/i);

      const squadGuide = npcRoleGuidance('College Card Squad');
      expect(squadGuide).toMatch(/never offer filter coffee or tea/i);
      expect(squadGuide).toMatch(/never quote prices/i);
    });
  });
});
