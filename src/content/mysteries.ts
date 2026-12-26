/**
 * Sprint B: Cross-Bogie Detective Mysteries.
 *
 * Language IS the puzzle clue: you cannot solve a mystery by tapping randomly —
 * walk between coaches, speak/read the clue from the right passenger, and
 * unlock the heritage souvenir + XP!
 */

import type { CoachId } from '../../shared/contracts';

export interface MysteryStep {
  npcMatch: string;
  npcLabel: string;
  coach: CoachId;
  clueTitle: string;
  clueHint: string;
  learnFocus: string;
  rewardLine: string;
}

export interface BogieMystery {
  id: string;
  title: string;
  summary: string;
  souvenir: string;
  souvenirEmoji: string;
  steps: MysteryStep[];
}

export const BOGIE_MYSTERIES: BogieMystery[] = [
  {
    id: 'pickle-dabba',
    title: 'The Case of Ajji’s Brass Pickle Dabba',
    summary: 'Ajji’s homemade mango pickle vanished before the next halt. Follow three spoken leads across B2 → S2 → PC!',
    souvenir: 'Grandmother’s Secret Pickle Jar',
    souvenirEmoji: '🫙',
    steps: [
      {
        npcMatch: 'ajji',
        npcLabel: 'Grandmother Ajji',
        coach: 'B2',
        clueTitle: 'Lead 1: Talk to Ajji (Coach B2)',
        clueHint: 'Greet Ajji respectfully and ask where she last set the brass dabba.',
        learnFocus: 'Polite greetings + asking "where?"',
        rewardLine: '"A blue cloth bag slipped past the curtains toward the card players in S2!"',
      },
      {
        npcMatch: 'card',
        npcLabel: 'College Card Squad',
        coach: 'S2',
        clueTitle: 'Lead 2: Question the Card Squad (Coach S2)',
        clueHint: 'Join their banter and ask how many bags passed their side berth.',
        learnFocus: 'Colloquial numbers + playful Sleeper register',
        rewardLine: '"Two bags went past! One smelled like heaven — ask Berth-Negotiator Uncle!"',
      },
      {
        npcMatch: 'negotiator',
        npcLabel: 'Berth-Negotiator Uncle',
        coach: 'S2',
        clueTitle: 'Lead 3: Negotiate politely (Coach S2)',
        clueHint: 'Politely ask him to swap or hand over the brass dabba tucked beside his newspaper.',
        learnFocus: 'Diplomacy & "please adjust"',
        rewardLine: '"Aiyyo, I was keeping it safe from rolling under the fan! Take it — tell Ajji I said namaskara!"',
      },
    ],
  },
  {
    id: 'cinema-ticket',
    title: 'The Missing First-Day Film Pass',
    summary: 'The Telugu Cinema Buff lost a coveted balcony ticket near the Pantry Car. Track down who saved it!',
    souvenir: 'Gold-Foil Balcony Ticket Stub',
    souvenirEmoji: '🎟️',
    steps: [
      {
        npcMatch: 'tolly',
        npcLabel: 'Telugu Cinema Buff',
        coach: 'S2',
        clueTitle: 'Lead 1: Hear the frantic story (Coach S2)',
        clueHint: 'Ask when he dropped the ticket — before or after his masala chai!',
        learnFocus: 'Time words & excited storytelling',
        rewardLine: '"Right after shouting for samosas near the Pantry door — check the Head Cook!"',
      },
      {
        npcMatch: 'cook',
        npcLabel: 'Pantry Head Cook',
        coach: 'PC',
        clueTitle: 'Lead 2: Ask over the steam (Coach PC)',
        clueHint: 'Order briskly and thank him before asking about the golden stub.',
        learnFocus: 'Fast Pantry ordering + gratitude',
        rewardLine: '"Found it by the samovar! Gave it to the TTE so nobody loses it."',
      },
      {
        npcMatch: 'tte',
        npcLabel: 'TTE',
        coach: 'PC',
        clueTitle: 'Lead 3: Claim it respectfully (Coach PC)',
        clueHint: 'Greet formally and state the berth & seat owner cleanly.',
        learnFocus: 'Formal A1/official register',
        rewardLine: '"Well spoken! Tell that film hero not to drop his ticket next time."',
      },
    ],
  },
];
