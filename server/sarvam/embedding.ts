// EmbeddingGemma-2 — semantic embeddings (₹2/1M tokens) powering the
// Spaced-Repetition Director: words the player struggled with get woven
// into upcoming bay gossip, ranked by cosine similarity.
//
// RESEARCH FIXES (docs/SARVAM_RESEARCH.md §2.10, receipt:
// https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2):
//  B3: endpoint is POST /v2/embeddings only — /embeddings 400/404s.
//  B13: live vectors are 768-dim unit length (dot = cosine); a
//     `dimensions` param 400s, so we never send one. Mock vectors match
//     768-dim (mock.ts) so mock/live shapes are contract-identical.
//  Task prefixes are mandatory for quality and NOT added by the API:
//     queries `task: search result | query: `, documents
//     `title: none | text: `, similarity `task: sentence similarity |
//     query: `. Applied on the live wire only; mock embeds raw text so
//     keyless similarity behaviour is unchanged. Indic retrieval quality
//     is UNVERIFIED (§9) — smoke-test with our languages.
import { PRICING, SarvamValidationError, estimate, guarded, pick, sarvamPostJson } from './guard.js';
import type { CallMeta } from './guard.js';
import { mockEmbedding } from './mock.js';

export const EMBEDDING_ENDPOINT = '/v2/embeddings';
export const EMBEDDING_MODEL = 'embeddinggemma-2';
/** Live (and now mock) vector width — research B13. */
export const EMBEDDING_DIM = 768;

export type EmbedKind = 'query' | 'document' | 'similarity';
/** Mandatory task prefixes, not added by the API (research §2.10). */
export const EMBEDDING_PREFIXES: Record<EmbedKind, string> = {
  query: 'task: search result | query: ',
  document: 'title: none | text: ',
  similarity: 'task: sentence similarity | query: ',
};

export interface EmbedInput {
  texts: string[];
  /** Which task prefix the live call uses. Default 'document'; the
   *  director embeds struggled words as 'query', gossip as 'document'. */
  kind?: EmbedKind;
  sessionId?: string;
}
export interface EmbedResult {
  vectors: number[][];
  model: string;
  dimensions: number;
  meta: CallMeta;
}

export async function embed(o: EmbedInput): Promise<EmbedResult> {
  if (!o.texts.length || o.texts.some((t) => !t.trim()))
    throw new SarvamValidationError('embedding: texts must be non-empty strings');
  const kind = o.kind ?? 'document';
  const { data, meta } = await guarded({
    product: 'embedding', sessionId: o.sessionId, model: EMBEDDING_MODEL,
    estimatedInr: estimate.tokens(PRICING.embeddingPer1mTokens,
      o.texts.reduce((n, t) => n + t.length, 0)),
    cacheKey: `embedding:${kind}:${o.texts.join('\u0001')}`,
    fallback: () => ({ vectors: o.texts.map((t) => mockEmbedding(t)) }),
    live: async (signal) => {
      const prefix = EMBEDDING_PREFIXES[kind];
      const res = await sarvamPostJson(EMBEDDING_ENDPOINT,
        { model: EMBEDDING_MODEL, input: o.texts.map((t) => prefix + t) }, { signal });
      const raw = pick(res, 'data') ?? pick(res, 'embeddings');
      if (!Array.isArray(raw)) throw new Error('embedding: live response had no vectors');
      // OpenAI-shaped entries carry `index` — honour it over array order.
      const entries = [...raw].sort((a, b) =>
        ((pick(a, 'index') as number | undefined) ?? 0) -
        ((pick(b, 'index') as number | undefined) ?? 0));
      const vectors = entries.map((entry) => {
        const v = Array.isArray(entry) ? entry : pick(entry, 'embedding');
        if (!Array.isArray(v) || v.some((x) => typeof x !== 'number'))
          throw new Error('embedding: live vector malformed');
        if (v.length !== EMBEDDING_DIM)
          throw new Error(`embedding: live vector dim ${v.length}, expected ${EMBEDDING_DIM} (B13)`);
        return v as number[];
      });
      if (vectors.length !== o.texts.length)
        throw new Error('embedding: live vector count mismatch');
      return { vectors };
    },
  });
  return { ...data, model: EMBEDDING_MODEL,
           dimensions: data.vectors[0]?.length ?? 0, meta };
}

/** Cosine similarity in [-1, 1]. Zero or non-finite vectors score 0, never NaN. */
export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  const sim = dot / (Math.sqrt(na) * Math.sqrt(nb));
  return Number.isFinite(sim) ? sim : 0;
}

export interface RankedCandidate<T> { item: T; score: number }
export function rankBySimilarity<T extends { vector: number[] }>(
  query: number[], candidates: T[], topK = candidates.length,
): Array<RankedCandidate<T>> {
  return candidates
    .map((item) => ({ item, score: cosineSimilarity(query, item.vector) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, topK);
}

export interface StruggledWord { word: string; gloss?: string; vector?: number[] }
export interface UpcomingLine { id: string; text: string; vector?: number[] }
export interface WeavePick {
  lineId: string;
  text: string;
  /** The struggled word this gossip line best reinforces. */
  matchedWord: string;
  score: number;
}

/**
 * Spaced-Repetition Director: rank upcoming gossip lines by how strongly
 * each one reinforces a struggled word (max cosine over struggled words).
 * Pure/sync when vectors are supplied; embeds what's missing otherwise.
 */
export async function spacedRepetitionDirector(o: {
  struggled: StruggledWord[];
  upcoming: UpcomingLine[];
  topK?: number;
  sessionId?: string;
}): Promise<{ picks: WeavePick[]; meta: CallMeta }> {
  if (!o.struggled.length || !o.upcoming.length)
    return { picks: [], meta: { product: 'embedding', source: 'seed-fallback',
             creditsSpent: 0, cached: false, model: EMBEDDING_MODEL, latencyMs: 0 } };

  // Never mutate caller arrays/objects — clone into local entries with vectors.
  const struggled = o.struggled.map((w) => ({ ...w }));
  const upcoming = o.upcoming.map((l) => ({ ...l }));
  const needWords = struggled.filter((w) => !w.vector);
  const needLines = upcoming.filter((l) => !l.vector);
  let meta: CallMeta = { product: 'embedding', source: 'seed-fallback',
    creditsSpent: 0, cached: false, model: EMBEDDING_MODEL, latencyMs: 0 };
  if (needWords.length || needLines.length) {
    // Struggled words are the query, gossip lines the documents — each
    // gets its own task prefix on the live wire (research §2.10/§3.12).
    let spent = 0;
    if (needWords.length) {
      const res = await embed({ sessionId: o.sessionId, kind: 'query',
        texts: needWords.map((w) => `${w.word} ${w.gloss ?? ''}`.trim()) });
      meta = res.meta; spent += res.meta.creditsSpent;
      needWords.forEach((w, i) => { w.vector = res.vectors[i]; });
    }
    if (needLines.length) {
      const res = await embed({ sessionId: o.sessionId, kind: 'document',
        texts: needLines.map((l) => l.text) });
      meta = res.meta; spent += res.meta.creditsSpent;
      needLines.forEach((l, i) => { l.vector = res.vectors[i]; });
    }
    meta = { ...meta, creditsSpent: spent };
  }

  const picks = upcoming.map((line) => {
    let best: WeavePick = { lineId: line.id, text: line.text, matchedWord: '', score: -1 };
    for (const w of struggled) {
      const score = cosineSimilarity(w.vector ?? [], line.vector ?? []);
      if (score > best.score)
        best = { lineId: line.id, text: line.text, matchedWord: w.word, score };
    }
    return best;
  }).sort((a, b) => b.score - a.score).slice(0, o.topK ?? 3);

  return { picks, meta };
}
