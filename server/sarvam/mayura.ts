// Mayura v1 — translation for fog glosses (₹2/1K chars, 11 languages).
// Always modern-colloquial for train banter — never stiff formal.
import type { LangCode } from '../../shared/contracts.js';
import { PRICING, SarvamValidationError, asString, estimate, guarded, pick, sarvamPostJson } from './guard.js';
import type { CallMeta } from './guard.js';
import { SEED_PHRASES, guessIntent, seedReply } from './mock.js';

// ENDPOINT (verify path/fields against docs.sarvam.ai before live smoke):
export const MAYURA_ENDPOINT = '/translate';
export const MAYURA_MODEL = 'mayura:v1';

export type MayuraMode = 'modern-colloquial' | 'code-mixed' | 'formal';
export interface MayuraInput {
  text: string;
  sourceLang: LangCode | 'auto';
  targetLang: LangCode;
  /** Defaults to modern-colloquial — the only mode train banter should use. */
  mode?: MayuraMode;
  sessionId?: string;
}
export interface MayuraResult { translatedText: string; mode: MayuraMode; meta: CallMeta }

function mockTranslate(o: MayuraInput): string {
  // Exact seed-phrase reverse lookup: native -> English gloss.
  if (o.targetLang === 'en-IN') {
    for (const table of Object.values(SEED_PHRASES))
      for (const phrase of Object.values(table))
        if (phrase.native === o.text.trim()) return phrase.gloss;
    return o.text; // unknown seed text passes through, labelled mock
  }
  // English/romanised -> target seed phrase for the detected intent.
  const intent = guessIntent(o.text);
  return seedReply(o.targetLang, intent, o.text).native;
}

export async function translate(o: MayuraInput): Promise<MayuraResult> {
  if (!o.text.trim()) throw new SarvamValidationError('mayura: text is empty');
  const mode = o.mode ?? 'modern-colloquial';
  if (o.sourceLang === o.targetLang)
    return { translatedText: o.text, mode,
      meta: { product: 'mayura', source: 'seed-fallback', creditsSpent: 0,
              cached: false, model: MAYURA_MODEL, latencyMs: 0 } };

  const { data, meta } = await guarded({
    product: 'mayura', sessionId: o.sessionId, model: MAYURA_MODEL,
    estimatedInr: estimate.chars(PRICING.mayuraPer1kChars, o.text.length),
    cacheKey: `mayura:${mode}:${o.sourceLang}->${o.targetLang}:${o.text}`,
    fallback: () => ({ translatedText: mockTranslate(o), mode }),
    live: async () => {
      const res = await sarvamPostJson(MAYURA_ENDPOINT, {
        input: o.text, source_language_code: o.sourceLang,
        target_language_code: o.targetLang, model: MAYURA_MODEL, mode });
      const translatedText = asString(pick(res, 'translated_text'))
        ?? asString(pick(res, 'translation'));
      if (!translatedText) throw new Error('mayura: live response had no translated_text');
      return { translatedText, mode };
    },
  });
  return { ...data, meta };
}

/** Fog-gloss helper: native phrase -> plain English gloss. */
export const gloss = (text: string, sourceLang: LangCode, sessionId?: string): Promise<MayuraResult> =>
  translate({ text, sourceLang, targetLang: 'en-IN', mode: 'modern-colloquial', sessionId });
