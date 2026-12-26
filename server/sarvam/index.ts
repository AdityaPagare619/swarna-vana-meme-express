// Swarna Vana Express — Sarvam server layer (8 load-bearing products).
//
// KEYLESS-FIRST: SARVAM_MODE=mock (default) runs the full game on seed
// dialogue with ZERO credits. Going live is env-only, no code change:
//   SARVAM_MODE=live  SARVAM_API_KEY=<key>
//   [SARVAM_LLM_MODEL=sarvam-105b]  [SARVAM_BULBUL_PRO=1 — ID UNVERIFIED]
// Optional caps: SARVAM_SESSION_CAP_INR (15), SARVAM_DAILY_CAP_INR (150).
// The key lives in server env only and never reaches the browser.
// Live request shapes follow docs/SARVAM_RESEARCH.md blockers B1–B14
// (26 Dec 2026); each wrapper file carries its receipts in comments.
import { COACHES } from '../../shared/contracts.js';
import type { TurnRequest, TurnResponse } from '../../shared/contracts.js';
import { getSpendMeter, liveRequestedWithoutKey, sarvamMode } from './guard.js';
import { transcribeCodemix, SAARAS_ENDPOINT } from './saaras.js';
import { dictateOrder, DICTATE_ENDPOINT } from './dictate.js';
import { prismChoice, prismScore, prismNoul, refereeTurn, PRISM_ENDPOINT } from './prism.js';
import { npcReply, LLM_ENDPOINT } from './llm105b.js';
import { synthesize, BULBUL_ENDPOINT } from './bulbul.js';
import { translate, gloss, MAYURA_ENDPOINT } from './mayura.js';
import { cloneVoice, speakAsTwin, detectWatermark, deleteVoice,
         IVC_CREATE_ENDPOINT, IVC_SPEAK_ENDPOINT, IVC_LIST_ENDPOINT,
         IVC_WATERMARK_DETECT_ENDPOINT } from './ivc.js';
import { embed, cosineSimilarity, rankBySimilarity, spacedRepetitionDirector,
         EMBEDDING_ENDPOINT } from './embedding.js';

export * from './guard.js';
export * from './mock.js';
export * from './saaras.js';
export * from './dictate.js';
export * from './prism.js';
export * from './llm105b.js';
export * from './bulbul.js';
export * from './mayura.js';
export * from './ivc.js';
export * from './embedding.js';

/** Every live endpoint constant in one place, corrected per
 *  docs/SARVAM_RESEARCH.md B1–B14; the capped smoke run re-verifies. */
export const SARVAM_ENDPOINTS = {
  saaras: SAARAS_ENDPOINT, dictate: DICTATE_ENDPOINT, prism: PRISM_ENDPOINT,
  llm105b: LLM_ENDPOINT, bulbul: BULBUL_ENDPOINT, mayura: MAYURA_ENDPOINT,
  ivcCreate: IVC_CREATE_ENDPOINT, ivcSpeak: IVC_SPEAK_ENDPOINT,
  ivcList: IVC_LIST_ENDPOINT,
  ivcWatermarkDetect: IVC_WATERMARK_DETECT_ENDPOINT, embedding: EMBEDDING_ENDPOINT,
} as const;

export function getSarvamStatus(): {
  mode: 'mock' | 'live';
  liveRequestedWithoutKey: boolean;
  endpoints: typeof SARVAM_ENDPOINTS;
  meter: ReturnType<typeof getSpendMeter>;
} {
  return { mode: sarvamMode(), liveRequestedWithoutKey: liveRequestedWithoutKey(),
           endpoints: SARVAM_ENDPOINTS, meter: getSpendMeter() };
}

/** Namespaced facade for api/ handlers. */
export const sarvam = {
  saaras: { transcribeCodemix },
  dictate: { dictateOrder },
  prism: { prismChoice, prismScore, prismNoul, refereeTurn },
  llm105b: { npcReply },
  bulbul: { synthesize },
  mayura: { translate, gloss },
  ivc: { cloneVoice, speakAsTwin, detectWatermark, deleteVoice },
  embedding: { embed, cosineSimilarity, rankBySimilarity, spacedRepetitionDirector },
  status: getSarvamStatus,
} as const;

/**
 * One full NPC turn in contract shape: Prism referee (instant reaction)
 * + 105B reply (strict JSON) + Bulbul voice at coach pace. In mock mode
 * the whole turn costs ₹0; live, creditsSpent is the summed estimate and
 * any degraded leg flips source to "seed-fallback".
 */
export async function npcTurn(
  req: TurnRequest & { sessionId?: string; withAudio?: boolean },
): Promise<TurnResponse> {
  const [referee, reply] = await Promise.all([
    refereeTurn({ playerText: req.playerText, lang: req.lang, coach: req.coach,
                  clippedWords: req.clippedWords, sessionId: req.sessionId }),
    npcReply({ lang: req.lang, coach: req.coach, npc: req.npc,
               playerText: req.playerText, routeId: req.routeId,
               clippedWords: req.clippedWords, sessionId: req.sessionId }),
  ]);
  let creditsSpent = referee.meta.creditsSpent + reply.meta.creditsSpent;
  let source: TurnResponse['source'] =
    referee.meta.source === 'seed-fallback' || reply.meta.source === 'seed-fallback'
      ? 'seed-fallback'
      : referee.meta.source === 'live' || reply.meta.source === 'live' ? 'live' : 'mock';
  let audioUrl: string | undefined;
  if (req.withAudio !== false) {
    const pace = COACHES.find((c) => c.id === req.coach)?.pace ?? 1;
    const voice = await synthesize({ text: reply.native, lang: req.lang, pace,
                                     sessionId: req.sessionId });
    audioUrl = voice.audioUrl;
    creditsSpent += voice.meta.creditsSpent;
    if (voice.meta.source === 'seed-fallback' && source === 'live') source = 'seed-fallback';
  }
  return {
    npcNative: reply.native, npcPhonetic: reply.phonetic, npcGloss: reply.gloss,
    prism: { intent: referee.intent, politeness: referee.politeness > 1 ? referee.politeness / 10 : referee.politeness, // normalize Prism 2-10 score to 0-1 contract
             masteredWord: referee.masteredWord ?? reply.masteredWord },
    audioUrl, source, creditsSpent,
  };
}
