// Dictate — structured, vocabulary-biased STT for hawker orders
// (₹0.50/min, sync clips ≤30 s). Vocabulary/sounds-like biasing is what
// makes "Maddur vada", "jhalmuri", "cutting chai", "Dadar" land correctly.
//
// RESEARCH FIXES (docs/SARVAM_RESEARCH.md):
//  B2 (§2.5, receipt https://docs.sarvam.ai/api/api-guides-tutorials/dictate/overview):
//     clip endpoint is POST /v2/dictate (job /v2/dictate/jobs, live socket
//     WSS /v2/dictate/ws) — NOT /dictate. Never add a trailing slash: it
//     307-redirects to http:// and would leak the key if followed.
//  B10 (§2.5, receipts .../dictate/how-to/custom-vocabulary +
//     https://docs.sarvam.ai/api-reference/dictate/clip): vocabulary
//     entries are objects keyed by `word` (a plain string is refused 400),
//     `sounds_like` optional; `style.rules` is a STRING (≤2,000 chars,
//     form-only), not an array. Exact spellings beyond this UNVERIFIED (§9).
//  Odia code trap (§2.4/§2.5): Dictate uses `or-IN`, Bulbul/Mayura `od-IN`
//     — mapped at this boundary.
import type { LangCode } from '../../shared/contracts.js';
import { PRICING, SarvamValidationError, asString, estimate, guarded, pick, sarvamFetch } from './guard.js';
import type { CallMeta } from './guard.js';
import { mockTranscript } from './mock.js';

export const DICTATE_ENDPOINT = '/v2/dictate';
export const DICTATE_MAX_CLIP_SEC = 30;
export const DICTATE_MAX_CONTEXT_CHARS = 50_000;
/** Vocabulary cap (research §2.5: ≤1,000 {word, sounds_like} entries). */
export const DICTATE_MAX_VOCABULARY = 1_000;
/** style.rules cap (research B10: string, ≤2,000 chars, form-only). */
export const DICTATE_MAX_STYLE_RULES_CHARS = 2_000;

/** Caller shape: `term` (legacy) or `word` (documented, B10) — either. */
export interface VocabularyTerm { term?: string; word?: string; soundsLike?: string }
export interface DictateInput {
  audioBase64?: string;
  audioBytes?: Uint8Array;
  mimeType?: string;
  /** Clip length — hard-validated ≤30 s for the sync Dictate API. */
  durationSec: number;
  lang?: LangCode;
  /** Menu/station vocabulary to bias toward. */
  vocabulary?: Array<string | VocabularyTerm>;
  /** context.reference — up to 50K chars (menu, route pack, prior turns). */
  contextReference?: string;
  /** Form-only style rules. Live wire shape is ONE string ≤2,000 chars
   *  (research B10); an array is joined with newlines for caller compat. */
  styleRules?: string | string[];
  /** Domino/quick-type order text — mic-free parity at ₹0. */
  fallbackText?: string;
  sessionId?: string;
}
export interface DictateResult {
  transcript: string;
  /** Vocabulary terms detected in the transcript (order items, stations). */
  matchedVocabulary: string[];
  meta: CallMeta;
}

interface NormalisedTerm { term: string; soundsLike?: string }
const termsOf = (v: DictateInput['vocabulary']): NormalisedTerm[] =>
  (v ?? [])
    .map((t): NormalisedTerm => (typeof t === 'string'
      ? { term: t } : { term: t.word ?? t.term ?? '', soundsLike: t.soundsLike }))
    .filter((t) => t.term.trim())
    .slice(0, DICTATE_MAX_VOCABULARY);
const matchVocab = (transcript: string, vocab: NormalisedTerm[]): string[] => {
  const t = transcript.toLowerCase();
  return vocab.filter(({ term, soundsLike }) =>
    t.includes(term.toLowerCase()) || (soundsLike && t.includes(soundsLike.toLowerCase())))
    .map(({ term }) => term);
};

export async function dictateOrder(input: DictateInput): Promise<DictateResult> {
  if (!(input.durationSec > 0) || input.durationSec > DICTATE_MAX_CLIP_SEC)
    throw new SarvamValidationError(
      `dictate: sync clips must be 0–${DICTATE_MAX_CLIP_SEC}s (got ${input.durationSec}s)`);
  if (input.contextReference && input.contextReference.length > DICTATE_MAX_CONTEXT_CHARS)
    throw new SarvamValidationError(
      `dictate: contextReference exceeds ${DICTATE_MAX_CONTEXT_CHARS} chars`);
  const vocab = termsOf(input.vocabulary);

  if (input.fallbackText?.trim()) {
    const transcript = input.fallbackText.trim();
    return { transcript, matchedVocabulary: matchVocab(transcript, vocab),
      meta: { product: 'dictate', source: 'seed-fallback', creditsSpent: 0, cached: false, latencyMs: 0 } };
  }
  if (!input.audioBase64 && !input.audioBytes)
    throw new SarvamValidationError('dictate: provide audioBase64/audioBytes or fallbackText');

  const { data, meta } = await guarded({
    product: 'dictate', sessionId: input.sessionId,
    estimatedInr: estimate.minutes(PRICING.dictatePerMin, input.durationSec),
    fallback: () => {
      // Seed transcript that honours the vocabulary bias, like the real API.
      const head = vocab[0]?.term;
      const transcript = head
        ? `${mockTranscript(input.lang ?? 'en-IN', head)} ${head}`
        : mockTranscript(input.lang ?? 'en-IN');
      return { transcript, matchedVocabulary: matchVocab(transcript, vocab) };
    },
    live: async () => {
      const bytes = input.audioBytes ??
        Uint8Array.from(atob(input.audioBase64 as string), (c) => c.charCodeAt(0));
      const form = new FormData();
      form.append('file', new Blob([bytes as BlobPart], { type: input.mimeType ?? 'audio/webm' }), 'order.webm');
      form.append('mode', 'codemix');
      // Odia: Dictate wants or-IN, our LangCode carries od-IN (research §2.5).
      if (input.lang) form.append('language_code', input.lang === 'od-IN' ? 'or-IN' : input.lang);
      if (vocab.length)
        // B10: entries keyed by `word`; omit sounds_like when unknown.
        form.append('vocabulary', JSON.stringify(
          vocab.map(({ term, soundsLike }) => (soundsLike
            ? { word: term, sounds_like: soundsLike } : { word: term }))));
      if (input.contextReference)
        form.append('context', JSON.stringify({ reference: input.contextReference }));
      const rules = (Array.isArray(input.styleRules)
        ? input.styleRules.join('\n') : input.styleRules ?? '')
        .slice(0, DICTATE_MAX_STYLE_RULES_CHARS);
      if (rules.trim())
        // B10: style.rules is a string, never an array.
        form.append('style', JSON.stringify({ rules }));
      const res = await sarvamFetch(DICTATE_ENDPOINT, { method: 'POST', body: form });
      const transcript = asString(pick(res, 'transcript')) ?? asString(pick(res, 'text'));
      if (!transcript) throw new Error('dictate: live response had no transcript');
      return { transcript, matchedVocabulary: matchVocab(transcript, vocab) };
    },
  });
  return { ...data, meta };
}
