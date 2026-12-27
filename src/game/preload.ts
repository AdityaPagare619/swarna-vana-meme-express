/**
 * LAZY-BY-DEFAULT asset loading (PERF lane A).
 *
 * The old design auto-flooded the whole manifest in the background:
 * 148 assets / 50,960,667 bytes (25.8 MB radio mp3s, 8.2 MB morph
 * videos, 62 near assets) competing with gameplay, with Vanu sprites
 * queued behind the flood. Now ONLY the critical tier auto-loads.
 *
 * Boot wiring (unchanged — main.ts):
 *   import { startPreload } from './game/preload';
 *   startPreload();   // critical only: 15 assets, 517,548 bytes
 *
 * Tiers
 * ─────
 *   critical  AUTO: homepage hero, departure junction, Vanu idle,
 *             Amit/Ajji/chai/TTE sprites. After first paint (double
 *             rAF), fetchpriority high. No audio, no video, <1.5 MB —
 *             asserted in tests/preload.test.ts.
 *   near      predictive idle-warm after homepage (data-saver gated), or on demand: opening-film scenes + remix energy,
 *             remaining sprites/Vanu expressions, Marathi khidki,
 *             Adhuri onboarding art. Never auto-fetched.
 *   idle      ON-DEMAND ONLY: anim frames, other khidki panoramas,
 *             diary/relay art. Never auto-fetched.
 *   heavy     Empty in the manifest (see removals). The tier stays in
 *             the type/engine so prefetchUrls() can classify explicit
 *             audio/video URLs and data-saver can skip them.
 *
 * On-demand API — call when a feature actually opens:
 *   prefetchTier('near')        // e.g. opening film / coach entry
 *   prefetchTier('idle')        // e.g. anim-heavy coach view
 *   prefetchUrls(['/audio/radio/mr.mp3'])  // e.g. radio opens
 * On-demand runs are idle-gated (requestIdleCallback, 2s timeout
 * fallback), fetchpriority low, concurrency 2, deduped against
 * everything already warmed (auto or on-demand), and identical
 * concurrent calls join one run. They never reject.
 *
 * Removed from the manifest entirely (feature code loads them itself,
 * on demand): 6 radio mp3s, 3 morph/souls videos, opening_remix.mp3,
 * nani-home webp, unused opening_hero.jpg — 12 assets, 36,922,649
 * bytes that used to auto-fetch. Manifest now: 136 assets,
 * 6,914,355 bytes, of which only the critical 517,548 auto-load.
 *
 * Kept from the old design: URL dedupe (highest tier wins, warmed
 * URLs never refetched, failures/skips retry on a later call),
 * failure tolerance (404/offline counts failed, queue moves on,
 * promise never rejects), and data-saver policy (Save-Data skips
 * heavy; 2g/slow-2g also skips idle; opt out per call with
 * { respectDataSaver: false } — note this also gates explicit
 * prefetchTier('idle')/audio-video prefetchUrls on such connections).
 *
 * Loading = fetch() + drain body, then discard: populates the HTTP
 * cache so the game's own Image/Audio loads hit cache, without
 * pinning blobs/decoded bitmaps in memory. Cache lifetimes are set
 * in vercel.json (hashed /assets immutable 1y; public art 7d + SWR).
 *
 * tests/preload.test.ts asserts the manifest matches public/ minus
 * the deliberate exclusions above (+ README hero_demo.gif), so adding
 * an asset without classifying it here fails the suite.
 */

export type PreloadTier = 'critical' | 'near' | 'idle' | 'heavy';
export type PreloadKind = 'image' | 'audio' | 'video' | 'data';

export interface PreloadAsset {
  url: string;
  tier: PreloadTier;
  kind: PreloadKind;
  /** Size on disk when the manifest was generated (progress weighting). */
  bytes: number;
}

export const PRELOAD_TIER_RANK: Record<PreloadTier, number> = {
  critical: 0,
  near: 1,
  idle: 2,
  heavy: 3,
};

export const PRELOAD_MANIFEST: readonly PreloadAsset[] = [
  // ── critical (15) ── the ONLY auto-loaded tier ──
  { url: '/opening_seq/hero.jpg', tier: 'critical', kind: 'image', bytes: 201635 },
  { url: '/images/departure_junction.jpg', tier: 'critical', kind: 'image', bytes: 137727 },
  { url: '/sprites/amit_down_idle.png', tier: 'critical', kind: 'image', bytes: 12005 },
  { url: '/sprites/amit_down_a.png', tier: 'critical', kind: 'image', bytes: 11482 },
  { url: '/sprites/amit_down_b.png', tier: 'critical', kind: 'image', bytes: 11905 },
  { url: '/sprites/amit_up_a.png', tier: 'critical', kind: 'image', bytes: 11335 },
  { url: '/sprites/amit_up_b.png', tier: 'critical', kind: 'image', bytes: 11220 },
  { url: '/sprites/amit_right_a.png', tier: 'critical', kind: 'image', bytes: 12321 },
  { url: '/sprites/amit_right_pass.png', tier: 'critical', kind: 'image', bytes: 11487 },
  { url: '/sprites/amit_right_b.png', tier: 'critical', kind: 'image', bytes: 11893 },
  { url: '/sprites/ajji_seated.png', tier: 'critical', kind: 'image', bytes: 15265 },
  { url: '/sprites/chai_right_a.png', tier: 'critical', kind: 'image', bytes: 14189 },
  { url: '/sprites/chai_right_b.png', tier: 'critical', kind: 'image', bytes: 13684 },
  { url: '/sprites/tte_stand.png', tier: 'critical', kind: 'image', bytes: 13128 },
  { url: '/images/vanu/vanu-idle.png', tier: 'critical', kind: 'image', bytes: 28272 },
  // ── near (60) ── predictive idle-warm / on demand via prefetchTier('near') ──
  { url: '/opening_seq/remix_energy.json', tier: 'near', kind: 'data', bytes: 6373 },
  { url: '/images/painted/a1-dark.jpg', tier: 'near', kind: 'image', bytes: 228629 },
  { url: '/images/painted/a1-lit.jpg', tier: 'near', kind: 'image', bytes: 303594 },
  { url: '/images/painted/pantry.jpg', tier: 'near', kind: 'image', bytes: 293700 },
  { url: '/images/painted/station-arrival.jpg', tier: 'near', kind: 'image', bytes: 261252 },
  { url: '/images/vanu/vanu-celebrate.png', tier: 'near', kind: 'image', bytes: 27593 },
  { url: '/images/vanu/vanu-idle-maroon.png', tier: 'near', kind: 'image', bytes: 29193 },
  { url: '/images/vanu/vanu-idle-navy.png', tier: 'near', kind: 'image', bytes: 28669 },
  { url: '/images/vanu/vanu-idle-pink.png', tier: 'near', kind: 'image', bytes: 29196 },
  { url: '/images/vanu/vanu-idle-purple.png', tier: 'near', kind: 'image', bytes: 28469 },
  { url: '/images/vanu/vanu-idle-saffron.png', tier: 'near', kind: 'image', bytes: 29237 },
  { url: '/images/vanu/vanu-idle-teal.png', tier: 'near', kind: 'image', bytes: 28131 },
  { url: '/images/vanu/vanu-listening.png', tier: 'near', kind: 'image', bytes: 29259 },
  { url: '/images/vanu/vanu-sad.png', tier: 'near', kind: 'image', bytes: 28192 },
  { url: '/images/vanu/vanu-sleep.png', tier: 'near', kind: 'image', bytes: 26899 },
  { url: '/images/vanu/vanu-speaking.png', tier: 'near', kind: 'image', bytes: 28443 },
  { url: '/images/vanu/vanu-thinking.png', tier: 'near', kind: 'image', bytes: 29151 },
  { url: '/images/vanu/vanu-wink.png', tier: 'near', kind: 'image', bytes: 27196 },
  { url: '/opening_seq/souls.jpg', tier: 'near', kind: 'image', bytes: 245535 },
  { url: '/opening_seq/chorus.jpg', tier: 'near', kind: 'image', bytes: 244135 },
  { url: '/opening_seq/sarvi.jpg', tier: 'near', kind: 'image', bytes: 214436 },
  { url: '/opening_seq/memes.jpg', tier: 'near', kind: 'image', bytes: 225951 },
  { url: '/opening_seq/outro.jpg', tier: 'near', kind: 'image', bytes: 236985 },
  { url: '/khidki/mr.jpg', tier: 'near', kind: 'image', bytes: 191475 },
  { url: '/images/adhuri/onboarding-hero.jpg', tier: 'near', kind: 'image', bytes: 134120 },
  { url: '/images/adhuri/adhuri-baat-nani-voicemail.jpg', tier: 'near', kind: 'image', bytes: 232926 },
  { url: '/sprites/manifest.json', tier: 'near', kind: 'data', bytes: 17678 },
  { url: '/sprites/baby_grandpa.png', tier: 'near', kind: 'image', bytes: 26861 },
  { url: '/sprites/bengali_didi.png', tier: 'near', kind: 'image', bytes: 15001 },
  { url: '/sprites/card_squad.png', tier: 'near', kind: 'image', bytes: 27742 },
  { url: '/sprites/charging_raja.png', tier: 'near', kind: 'image', bytes: 11898 },
  { url: '/sprites/classical_musician.png', tier: 'near', kind: 'image', bytes: 19169 },
  { url: '/sprites/cricketer_kid.png', tier: 'near', kind: 'image', bytes: 16877 },
  { url: '/sprites/family_parents_kid.png', tier: 'near', kind: 'image', bytes: 38132 },
  { url: '/sprites/guitar_backpacker.png', tier: 'near', kind: 'image', bytes: 27925 },
  { url: '/sprites/head_cook.png', tier: 'near', kind: 'image', bytes: 15688 },
  { url: '/sprites/jhalmuri_seller.png', tier: 'near', kind: 'image', bytes: 18324 },
  { url: '/sprites/kashmiri_shawl_uncle.png', tier: 'near', kind: 'image', bytes: 23210 },
  { url: '/sprites/kids_window_duo.png', tier: 'near', kind: 'image', bytes: 30554 },
  { url: '/sprites/meme_addadada.png', tier: 'near', kind: 'image', bytes: 19467 },
  { url: '/sprites/meme_babubhaiya.png', tier: 'near', kind: 'image', bytes: 21011 },
  { url: '/sprites/meme_bihu.png', tier: 'near', kind: 'image', bytes: 19983 },
  { url: '/sprites/meme_binod.png', tier: 'near', kind: 'image', bytes: 27892 },
  { url: '/sprites/meme_brahmi.png', tier: 'near', kind: 'image', bytes: 20119 },
  { url: '/sprites/meme_chicha.png', tier: 'near', kind: 'image', bytes: 25688 },
  { url: '/sprites/meme_jalebifafda.png', tier: 'near', kind: 'image', bytes: 19851 },
  { url: '/sprites/meme_landkarade.png', tier: 'near', kind: 'image', bytes: 19088 },
  { url: '/sprites/meme_munduhero.png', tier: 'near', kind: 'image', bytes: 20418 },
  { url: '/sprites/meme_nesamani.png', tier: 'near', kind: 'image', bytes: 20708 },
  { url: '/sprites/meme_peakblr.png', tier: 'near', kind: 'image', bytes: 27505 },
  { url: '/sprites/meme_systumm.png', tier: 'near', kind: 'image', bytes: 17015 },
  { url: '/sprites/newlywed_couple.png', tier: 'near', kind: 'image', bytes: 26255 },
  { url: '/sprites/rajasthani_dadi.png', tier: 'near', kind: 'image', bytes: 27551 },
  { url: '/sprites/sardarji_seated.png', tier: 'near', kind: 'image', bytes: 15741 },
  { url: '/sprites/school_boys_duo.png', tier: 'near', kind: 'image', bytes: 42402 },
  { url: '/sprites/sleepy_techie.png', tier: 'near', kind: 'image', bytes: 17770 },
  { url: '/sprites/snack_aunty.png', tier: 'near', kind: 'image', bytes: 16594 },
  { url: '/sprites/tolly_buff.png', tier: 'near', kind: 'image', bytes: 14593 },
  { url: '/sprites/uncle_negotiator.png', tier: 'near', kind: 'image', bytes: 15475 },
  { url: '/sprites/uncle_selfie.png', tier: 'near', kind: 'image', bytes: 15418 },
  // ── idle (61) ── ON-DEMAND ONLY via prefetchTier('idle') ──
  { url: '/sprites/anim/baby_grandpa_f0.png', tier: 'idle', kind: 'image', bytes: 19676 },
  { url: '/sprites/anim/baby_grandpa_f1.png', tier: 'idle', kind: 'image', bytes: 19929 },
  { url: '/sprites/anim/baby_grandpa_f2.png', tier: 'idle', kind: 'image', bytes: 19747 },
  { url: '/sprites/anim/classical_musician_f0.png', tier: 'idle', kind: 'image', bytes: 14240 },
  { url: '/sprites/anim/classical_musician_f1.png', tier: 'idle', kind: 'image', bytes: 14510 },
  { url: '/sprites/anim/classical_musician_f2.png', tier: 'idle', kind: 'image', bytes: 14412 },
  { url: '/sprites/anim/cricketer_kid_f0.png', tier: 'idle', kind: 'image', bytes: 12725 },
  { url: '/sprites/anim/cricketer_kid_f1.png', tier: 'idle', kind: 'image', bytes: 12708 },
  { url: '/sprites/anim/cricketer_kid_f2.png', tier: 'idle', kind: 'image', bytes: 12369 },
  { url: '/sprites/anim/family_parents_kid_f0.png', tier: 'idle', kind: 'image', bytes: 27931 },
  { url: '/sprites/anim/family_parents_kid_f1.png', tier: 'idle', kind: 'image', bytes: 28001 },
  { url: '/sprites/anim/family_parents_kid_f2.png', tier: 'idle', kind: 'image', bytes: 28452 },
  { url: '/sprites/anim/guitar_backpacker_f0.png', tier: 'idle', kind: 'image', bytes: 19711 },
  { url: '/sprites/anim/guitar_backpacker_f1.png', tier: 'idle', kind: 'image', bytes: 19847 },
  { url: '/sprites/anim/guitar_backpacker_f2.png', tier: 'idle', kind: 'image', bytes: 19748 },
  { url: '/sprites/anim/jhalmuri_seller_f0.png', tier: 'idle', kind: 'image', bytes: 13006 },
  { url: '/sprites/anim/jhalmuri_seller_f1.png', tier: 'idle', kind: 'image', bytes: 12633 },
  { url: '/sprites/anim/jhalmuri_seller_f2.png', tier: 'idle', kind: 'image', bytes: 12844 },
  { url: '/sprites/anim/kashmiri_shawl_uncle_f0.png', tier: 'idle', kind: 'image', bytes: 16131 },
  { url: '/sprites/anim/kashmiri_shawl_uncle_f1.png', tier: 'idle', kind: 'image', bytes: 16471 },
  { url: '/sprites/anim/kashmiri_shawl_uncle_f2.png', tier: 'idle', kind: 'image', bytes: 16289 },
  { url: '/sprites/anim/kids_window_duo_f0.png', tier: 'idle', kind: 'image', bytes: 22248 },
  { url: '/sprites/anim/kids_window_duo_f1.png', tier: 'idle', kind: 'image', bytes: 23275 },
  { url: '/sprites/anim/kids_window_duo_f2.png', tier: 'idle', kind: 'image', bytes: 22885 },
  { url: '/sprites/anim/meme_addadada_f0.png', tier: 'idle', kind: 'image', bytes: 14051 },
  { url: '/sprites/anim/meme_addadada_f1.png', tier: 'idle', kind: 'image', bytes: 13821 },
  { url: '/sprites/anim/meme_addadada_f2.png', tier: 'idle', kind: 'image', bytes: 13959 },
  { url: '/sprites/anim/meme_babubhaiya_f0.png', tier: 'idle', kind: 'image', bytes: 15145 },
  { url: '/sprites/anim/meme_babubhaiya_f1.png', tier: 'idle', kind: 'image', bytes: 14905 },
  { url: '/sprites/anim/meme_babubhaiya_f2.png', tier: 'idle', kind: 'image', bytes: 14909 },
  { url: '/sprites/anim/meme_binod_f0.png', tier: 'idle', kind: 'image', bytes: 19426 },
  { url: '/sprites/anim/meme_binod_f1.png', tier: 'idle', kind: 'image', bytes: 19368 },
  { url: '/sprites/anim/meme_binod_f2.png', tier: 'idle', kind: 'image', bytes: 19500 },
  { url: '/sprites/anim/meme_jalebifafda_f0.png', tier: 'idle', kind: 'image', bytes: 14109 },
  { url: '/sprites/anim/meme_jalebifafda_f1.png', tier: 'idle', kind: 'image', bytes: 13975 },
  { url: '/sprites/anim/meme_jalebifafda_f2.png', tier: 'idle', kind: 'image', bytes: 15328 },
  { url: '/sprites/anim/meme_landkarade_f0.png', tier: 'idle', kind: 'image', bytes: 14024 },
  { url: '/sprites/anim/meme_landkarade_f1.png', tier: 'idle', kind: 'image', bytes: 13849 },
  { url: '/sprites/anim/meme_landkarade_f2.png', tier: 'idle', kind: 'image', bytes: 13206 },
  { url: '/sprites/anim/meme_systumm_f0.png', tier: 'idle', kind: 'image', bytes: 12113 },
  { url: '/sprites/anim/meme_systumm_f1.png', tier: 'idle', kind: 'image', bytes: 11853 },
  { url: '/sprites/anim/meme_systumm_f2.png', tier: 'idle', kind: 'image', bytes: 11890 },
  { url: '/sprites/anim/newlywed_couple_f0.png', tier: 'idle', kind: 'image', bytes: 19245 },
  { url: '/sprites/anim/newlywed_couple_f1.png', tier: 'idle', kind: 'image', bytes: 19061 },
  { url: '/sprites/anim/newlywed_couple_f2.png', tier: 'idle', kind: 'image', bytes: 19289 },
  { url: '/sprites/anim/rajasthani_dadi_f0.png', tier: 'idle', kind: 'image', bytes: 20133 },
  { url: '/sprites/anim/rajasthani_dadi_f1.png', tier: 'idle', kind: 'image', bytes: 19552 },
  { url: '/sprites/anim/rajasthani_dadi_f2.png', tier: 'idle', kind: 'image', bytes: 19705 },
  { url: '/sprites/anim/school_boys_duo_f0.png', tier: 'idle', kind: 'image', bytes: 30633 },
  { url: '/sprites/anim/school_boys_duo_f1.png', tier: 'idle', kind: 'image', bytes: 30939 },
  { url: '/sprites/anim/school_boys_duo_f2.png', tier: 'idle', kind: 'image', bytes: 30161 },
  { url: '/sprites/anim/sleepy_techie_f0.png', tier: 'idle', kind: 'image', bytes: 13010 },
  { url: '/sprites/anim/sleepy_techie_f1.png', tier: 'idle', kind: 'image', bytes: 13549 },
  { url: '/sprites/anim/sleepy_techie_f2.png', tier: 'idle', kind: 'image', bytes: 13609 },
  { url: '/khidki/bn.jpg', tier: 'idle', kind: 'image', bytes: 272443 },
  { url: '/khidki/kn.jpg', tier: 'idle', kind: 'image', bytes: 315270 },
  { url: '/khidki/pa.jpg', tier: 'idle', kind: 'image', bytes: 282198 },
  { url: '/khidki/ta.jpg', tier: 'idle', kind: 'image', bytes: 316452 },
  { url: '/images/adhuri/diary-page.jpg', tier: 'idle', kind: 'image', bytes: 132193 },
  { url: '/images/adhuri/relay-envelope.jpg', tier: 'idle', kind: 'image', bytes: 190841 },
  { url: '/opening_seq/energy.json', tier: 'idle', kind: 'data', bytes: 4963 },
];

export const PRELOAD_TOTAL_BYTES = PRELOAD_MANIFEST.reduce(
  (sum, a) => sum + a.bytes,
  0,
);

/**
 * The ONLY assets startPreload() auto-fetches: the critical tier.
 * Everything else in PRELOAD_MANIFEST is lazy — prefetchTier() /
 * prefetchUrls() when its feature opens, never in the background.
 */
export const AUTO_PRELOAD_MANIFEST: readonly PreloadAsset[] =
  PRELOAD_MANIFEST.filter((a) => a.tier === 'critical');

export const AUTO_PRELOAD_TOTAL_BYTES = AUTO_PRELOAD_MANIFEST.reduce(
  (sum, a) => sum + a.bytes,
  0,
);

/** URLs index.html may <link rel=preload> — first paint only. */
export const CRITICAL_PRELOAD_URLS: readonly string[] =
  AUTO_PRELOAD_MANIFEST.map((a) => a.url);

export interface PreloadProgress {
  total: number;
  /** loaded + failed + skipped. */
  settled: number;
  loaded: number;
  failed: number;
  skipped: number;
  /** settled / total, 0..1 (1 when total is 0). */
  ratio: number;
  bytesLoaded: number;
  totalBytes: number;
  /** Tier currently loading, or null before start / when done. */
  tier: PreloadTier | null;
  /** Last settled URL, if any. */
  url: string | null;
  done: boolean;
  cancelled: boolean;
}

export interface PreloadSummary extends PreloadProgress {
  done: true;
  failures: Array<{ url: string; error: string }>;
}

export type PreloadProgressCallback = (progress: PreloadProgress) => void;
export type PreloadLoader = (
  asset: PreloadAsset,
  signal: AbortSignal,
) => Promise<void>;
/** Schedule `cb` for an idle slot (requestIdleCallback in browsers). */
export type IdleScheduler = (cb: () => void) => void;

export interface PreloadOptions {
  /** Override the manifest (tests / staged rollouts). */
  manifest?: readonly PreloadAsset[];
  /** Max simultaneous loads. Default 4, clamped 1..8. */
  concurrency?: number;
  /** Max simultaneous heavy (audio/video) loads. Default 2. */
  heavyConcurrency?: number;
  /** Custom loader (tests). Default: fetch + drain into HTTP cache. */
  loader?: PreloadLoader;
  /** Idle gate for non-critical tiers. Default requestIdleCallback. */
  scheduleIdle?: IdleScheduler;
  /** First-paint gate for the critical tier. Default double rAF. */
  afterPaint?: IdleScheduler;
  /** Skip heavy/idle tiers on Save-Data / 2g. Default true. */
  respectDataSaver?: boolean;
  /** Connection override (tests); null forces "no data saver". */
  connection?: { saveData?: boolean; effectiveType?: string } | null;
  /** URLs already warmed by an earlier run — counted loaded, not fetched. */
  loadedCache?: Set<string>;
}

export interface PreloadHandle {
  /** Resolves (never rejects) with the final summary. */
  promise: Promise<PreloadSummary>;
  /** Stop scheduling new loads and abort in-flight ones. Idempotent. */
  cancel: () => void;
  /** Current progress snapshot. */
  snapshot: () => PreloadProgress;
}

/** Dedupe by URL, keeping the highest-priority (lowest-rank) tier. */
export function dedupeAssets(
  assets: readonly PreloadAsset[],
): PreloadAsset[] {
  const byUrl = new Map<string, PreloadAsset>();
  for (const asset of assets) {
    const prev = byUrl.get(asset.url);
    if (!prev || PRELOAD_TIER_RANK[asset.tier] < PRELOAD_TIER_RANK[prev.tier]) {
      byUrl.set(asset.url, asset);
    }
  }
  return [...byUrl.values()];
}

function fetchLoader(
  priority: 'high' | 'low',
): PreloadLoader {
  return (asset, signal) =>
    fetch(asset.url, {
      signal,
      // Respect HTTP caching (a fresh cached copy costs nothing); the
      // point is warming the cache, not bypassing it.
      cache: 'default',
      priority,
    }).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${asset.url}`);
      await res.blob(); // drain so the full body lands in cache; discard
    });
}

/** Auto (critical) loads go high; everything on-demand goes low. */
const defaultLoader: PreloadLoader = (asset, signal) =>
  fetchLoader(asset.tier === 'critical' ? 'high' : 'low')(asset, signal);
const lowPriorityLoader: PreloadLoader = fetchLoader('low');

function defaultAfterPaint(cb: () => void): void {
  if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
    setTimeout(cb, 0);
    return;
  }
  let fired = false;
  const once = () => {
    if (!fired) {
      fired = true;
      cb();
    }
  };
  // Double rAF = after first paint. Timeout race: rAF never fires in a
  // hidden tab, and preloading should not wait for visibility forever.
  requestAnimationFrame(() => requestAnimationFrame(once));
  setTimeout(once, 1000);
}

function defaultScheduleIdle(cb: () => void): void {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    // Timeout guarantees progress even if the game loop keeps the main
    // thread busy — idle-gated must not mean starved.
    window.requestIdleCallback(() => cb(), { timeout: 2000 });
  } else {
    setTimeout(cb, 50);
  }
}

function detectConnection(
  override: PreloadOptions['connection'],
): { saveData?: boolean; effectiveType?: string } | null {
  if (override !== undefined) return override;
  if (typeof navigator === 'undefined') return null;
  const conn = (navigator as { connection?: unknown }).connection;
  return conn && typeof conn === 'object'
    ? (conn as { saveData?: boolean; effectiveType?: string })
    : null;
}

/** Tiers to skip entirely for this connection (data-saver policy). */
function skippedTiers(options: PreloadOptions): Set<PreloadTier> {
  if (options.respectDataSaver === false) return new Set();
  const conn = detectConnection(options.connection);
  if (!conn) return new Set();
  const slow = conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
  if (slow) return new Set<PreloadTier>(['idle', 'heavy']);
  if (conn.saveData) return new Set<PreloadTier>(['heavy']);
  return new Set();
}

const clampInt = (value: number | undefined, fallback: number, max: number) =>
  Math.min(max, Math.max(1, Math.floor(value ?? fallback) || fallback));

/**
 * One independent preload run. Most callers want startPreload() (the
 * deduped singleton); this is exported for tests and staged rollouts.
 */
export function createPreloadRun(
  onProgress?: PreloadProgressCallback,
  options: PreloadOptions = {},
): PreloadHandle {
  const queue = dedupeAssets(options.manifest ?? PRELOAD_MANIFEST)
    .map((asset, index) => ({ asset, index }))
    .sort(
      (a, b) =>
        PRELOAD_TIER_RANK[a.asset.tier] - PRELOAD_TIER_RANK[b.asset.tier] ||
        a.index - b.index,
    )
    .map(({ asset }) => asset);

  const concurrency = clampInt(options.concurrency, 4, 8);
  const heavyConcurrency = Math.min(
    concurrency,
    clampInt(options.heavyConcurrency, 2, 8),
  );
  const loader = options.loader ?? defaultLoader;
  const scheduleIdle = options.scheduleIdle ?? defaultScheduleIdle;
  const afterPaint = options.afterPaint ?? defaultAfterPaint;
  const skipTiers = skippedTiers(options);
  const loadedCache = options.loadedCache;

  const progress: PreloadProgress = {
    total: queue.length,
    settled: 0,
    loaded: 0,
    failed: 0,
    skipped: 0,
    ratio: queue.length === 0 ? 1 : 0,
    bytesLoaded: 0,
    totalBytes: queue.reduce((sum, a) => sum + a.bytes, 0),
    tier: null,
    url: null,
    done: false,
    cancelled: false,
  };
  const failures: PreloadSummary['failures'] = [];
  const abort = new AbortController();

  let nextIndex = 0;
  let inFlight = 0;
  let heavyInFlight = 0;
  let currentTier: PreloadTier | null = null;
  let gatePending = false;
  let finished = false;
  let resolvePromise!: (summary: PreloadSummary) => void;
  const promise = new Promise<PreloadSummary>((resolve) => {
    resolvePromise = resolve;
  });

  const emit = () => {
    progress.ratio =
      progress.total === 0 ? 1 : progress.settled / progress.total;
    progress.tier = progress.done ? null : currentTier;
    if (!onProgress) return;
    try {
      onProgress({ ...progress });
    } catch {
      // A broken progress listener must never break preloading.
    }
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    progress.done = true;
    emit();
    resolvePromise({ ...progress, done: true, failures: [...failures] });
  };

  const settle = (
    asset: PreloadAsset,
    outcome: 'loaded' | 'failed' | 'skipped',
    error?: unknown,
  ) => {
    progress.settled += 1;
    progress[outcome] += 1;
    progress.url = asset.url;
    if (outcome === 'loaded') {
      progress.bytesLoaded += asset.bytes;
      loadedCache?.add(asset.url);
    } else if (outcome === 'failed') {
      failures.push({
        url: asset.url,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    emit();
  };

  const startOne = (asset: PreloadAsset) => {
    inFlight += 1;
    if (asset.tier === 'heavy') heavyInFlight += 1;
    let result: Promise<void>;
    try {
      result = Promise.resolve(loader(asset, abort.signal));
    } catch (error) {
      result = Promise.reject(error);
    }
    result.then(
      () => {
        inFlight -= 1;
        if (asset.tier === 'heavy') heavyInFlight -= 1;
        if (finished) {
          // Cancelled while in flight but the bytes landed — remember
          // it so a later run does not refetch.
          loadedCache?.add(asset.url);
          return;
        }
        settle(asset, 'loaded');
        pump();
      },
      (error) => {
        inFlight -= 1;
        if (asset.tier === 'heavy') heavyInFlight -= 1;
        if (finished) return;
        settle(asset, 'failed', error);
        pump();
      },
    );
  };

  function pump(): void {
    if (finished) return;
    while (nextIndex < queue.length) {
      const asset = queue[nextIndex];

      // Tier gate: critical waits for first paint, every later tier
      // waits for an idle slot — and only once the previous tier has
      // fully settled (inFlight === 0 at a tier boundary).
      if (asset.tier !== currentTier) {
        if (inFlight > 0) return; // previous tier still draining
        if (!gatePending) {
          gatePending = true;
          const gate = asset.tier === 'critical' ? afterPaint : scheduleIdle;
          gate(() => {
            gatePending = false;
            if (finished) return;
            currentTier = asset.tier;
            pump();
          });
        }
        return;
      }

      if (skipTiers.has(asset.tier) || loadedCache?.has(asset.url)) {
        nextIndex += 1;
        settle(asset, skipTiers.has(asset.tier) ? 'skipped' : 'loaded');
        continue;
      }

      if (inFlight >= concurrency) return;
      if (asset.tier === 'heavy' && heavyInFlight >= heavyConcurrency) return;

      nextIndex += 1;
      startOne(asset);
    }
    if (inFlight === 0) finish();
  }

  emit(); // initial snapshot (settled may already count cached assets)
  pump();
  if (queue.length === 0) finish();

  return {
    promise,
    cancel: () => {
      if (finished) return;
      progress.cancelled = true;
      abort.abort();
      finish();
    },
    snapshot: () => ({ ...progress }),
  };
}

// ── Auto entry (critical only) + on-demand prefetch API ────────────────

let activeRun: PreloadHandle | null = null;
let activeListeners = new Set<PreloadProgressCallback>();
let lastSummary: PreloadSummary | null = null;
const warmedUrls = new Set<string>();

/**
 * Start (or join) AUTO preloading — critical tier ONLY, ever.
 *
 * near/idle/heavy assets in the manifest are never auto-fetched, even
 * if a custom manifest is passed: they load via prefetchTier() /
 * prefetchUrls() when their feature opens. Safe to call multiple
 * times and before first paint: concurrent calls share one run (each
 * onProgress still fires), already-warmed URLs are never refetched,
 * and a call after failures/cancel retries only what is missing.
 * Returns a handle; ignoring it is fine.
 */
export function startPreload(
  onProgress?: PreloadProgressCallback,
  options: PreloadOptions = {},
): PreloadHandle {
  if (activeRun && !lastSummary) {
    if (onProgress) {
      activeListeners.add(onProgress);
      try {
        onProgress(activeRun.snapshot());
      } catch {
        /* listener errors never break preloading */
      }
    }
    return activeRun;
  }
  if (
    lastSummary &&
    !lastSummary.cancelled &&
    lastSummary.failed === 0 &&
    lastSummary.skipped === 0 &&
    activeRun
  ) {
    if (onProgress) {
      try {
        onProgress({ ...lastSummary });
      } catch {
        /* as above */
      }
    }
    return activeRun;
  }

  activeListeners = new Set(onProgress ? [onProgress] : []);
  lastSummary = null;
  const run = createPreloadRun(
    (p) => {
      for (const listener of [...activeListeners]) {
        try {
          listener(p);
        } catch {
          /* as above */
        }
      }
    },
    {
      ...options,
      // LAZY-BY-DEFAULT invariant: auto = critical only. A custom
      // manifest is filtered too — no caller can re-arm the flood
      // through startPreload; use prefetchTier/prefetchUrls instead.
      manifest: (options.manifest ?? PRELOAD_MANIFEST).filter(
        (a) => a.tier === 'critical',
      ),
      loadedCache: options.loadedCache ?? warmedUrls,
    },
  );
  activeRun = run;
  void run.promise.then((summary) => {
    if (activeRun === run) lastSummary = summary;
  });
  return run;
}

// ── On-demand prefetch: features call this when they open ─────────────

export interface PrefetchOptions {
  /** Progress callback (same shape as startPreload's). */
  onProgress?: PreloadProgressCallback;
  /** Custom loader (tests). Default: fetch at priority 'low'. */
  loader?: PreloadLoader;
  /** Idle gate. Default requestIdleCallback (2s timeout fallback). */
  scheduleIdle?: IdleScheduler;
  /** Skip heavy/idle on Save-Data / 2g. Default true (kept policy). */
  respectDataSaver?: boolean;
  /** Connection override (tests); null forces "no data saver". */
  connection?: PreloadOptions['connection'];
}

/** On-demand concurrency: gentle — a feature just opened, gameplay wins. */
export const PREFETCH_CONCURRENCY = 2;

const activePrefetches = new Map<string, PreloadHandle>();

function runPrefetch(
  key: string,
  assets: readonly PreloadAsset[],
  options: PrefetchOptions,
): PreloadHandle {
  const existing = activePrefetches.get(key);
  if (existing) return existing; // identical concurrent call joins
  const scheduleIdle = options.scheduleIdle ?? defaultScheduleIdle;
  const run = createPreloadRun(options.onProgress, {
    manifest: assets,
    concurrency: PREFETCH_CONCURRENCY,
    heavyConcurrency: PREFETCH_CONCURRENCY,
    loader: options.loader ?? lowPriorityLoader,
    scheduleIdle,
    // Even a critical-tier prefetch is idle-gated: on-demand means
    // "when there's a spare moment", never "compete with gameplay".
    afterPaint: scheduleIdle,
    respectDataSaver: options.respectDataSaver,
    connection: options.connection,
    loadedCache: warmedUrls,
  });
  activePrefetches.set(key, run);
  void run.promise.then(() => {
    if (activePrefetches.get(key) === run) activePrefetches.delete(key);
  });
  return run;
}

/**
 * Warm one lazy tier on demand — e.g. prefetchTier('near') when the
 * opening film / coach is about to show, prefetchTier('idle') for an
 * anim-heavy view. Idle-gated, priority low, concurrency 2, deduped
 * against everything already warmed. prefetchTier('heavy') is a
 * no-op today (tier is empty — radio/morphs load via their features
 * or explicit prefetchUrls). Never rejects; ignoring the handle is
 * fine.
 */
export function prefetchTier(
  tier: PreloadTier,
  options: PrefetchOptions = {},
): PreloadHandle {
  return runPrefetch(
    `tier:${tier}`,
    PRELOAD_MANIFEST.filter((a) => a.tier === tier),
    options,
  );
}

function inferAsset(url: string): PreloadAsset {
  const known = PRELOAD_MANIFEST.find((a) => a.url === url);
  if (known) return known;
  // Not in the manifest (radio mp3s, morph videos, remix — removed on
  // purpose): classify by extension so data-saver still applies.
  // bytes unknown (0) — progress counts assets, not bytes, for these.
  if (/\.(mp3|m4a|wav|ogg)$/i.test(url))
    return { url, tier: 'heavy', kind: 'audio', bytes: 0 };
  if (/\.(mp4|webm|mov)$/i.test(url))
    return { url, tier: 'heavy', kind: 'video', bytes: 0 };
  if (/\.json$/i.test(url))
    return { url, tier: 'near', kind: 'data', bytes: 0 };
  return { url, tier: 'near', kind: 'image', bytes: 0 };
}

/**
 * Warm specific URLs on demand — e.g.
 * prefetchUrls(['/audio/radio/mr.mp3']) when the radio opens.
 * Manifest URLs keep their tier/bytes; unknown URLs are classified
 * by extension. Same idle/low/concurrency-2/dedupe contract as
 * prefetchTier. Never rejects.
 */
export function prefetchUrls(
  urls: readonly string[],
  options: PrefetchOptions = {},
): PreloadHandle {
  const unique = [...new Set(urls)];
  return runPrefetch(
    `urls:${[...unique].sort().join('\n')}`,
    unique.map(inferAsset),
    options,
  );
}

/** Test-only: clear singleton + warmed-URL state between cases. */
export function __resetPreloadForTests(): void {
  activeRun?.cancel();
  for (const run of activePrefetches.values()) run.cancel();
  activePrefetches.clear();
  activeRun = null;
  activeListeners = new Set();
  lastSummary = null;
  warmedUrls.clear();
}

export default startPreload;
