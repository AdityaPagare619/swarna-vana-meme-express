// PERF lane A: LAZY-BY-DEFAULT loading. Auto = critical tier only
// (<1.5 MB, no audio/video); near/idle load only via prefetchTier /
// prefetchUrls (idle-gated, priority low, concurrency 2); radio mp3s,
// morph videos, remix, nani-home webp and opening_hero.jpg are out of
// the manifest entirely. Engine behaviour (tier order, dedupe,
// concurrency caps, gating, data-saver, failure tolerance, cancel,
// singleton joins) is covered below too.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  __resetPreloadForTests,
  AUTO_PRELOAD_MANIFEST,
  AUTO_PRELOAD_TOTAL_BYTES,
  createPreloadRun,
  CRITICAL_PRELOAD_URLS,
  dedupeAssets,
  PREFETCH_CONCURRENCY,
  prefetchTier,
  prefetchUrls,
  PRELOAD_MANIFEST,
  PRELOAD_TOTAL_BYTES,
  startPreload,
  type PreloadAsset,
  type PreloadProgress,
  type PreloadTier,
} from '../src/game/preload';

const asset = (url: string, tier: PreloadTier, bytes = 100): PreloadAsset => ({
  url,
  tier,
  kind: url.endsWith('.mp3') ? 'audio' : 'image',
  bytes,
});

/** Schedulers that fire immediately — no paint/idle waiting in tests. */
const immediate = (cb: () => void) => cb();
const noWait = { afterPaint: immediate, scheduleIdle: immediate, connection: null } as const;

const flush = async (times = 5) => {
  for (let i = 0; i < times; i++) await Promise.resolve();
};

function deferredLoader() {
  const started: string[] = [];
  const pending = new Map<string, { resolve: () => void; reject: (e: Error) => void }>();
  let inFlight = 0;
  let maxInFlight = 0;
  const loader = (a: PreloadAsset) => {
    started.push(a.url);
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    return new Promise<void>((resolve, reject) => {
      pending.set(a.url, {
        resolve: () => { pending.delete(a.url); inFlight -= 1; resolve(); },
        reject: (e) => { pending.delete(a.url); inFlight -= 1; reject(e); },
      });
    });
  };
  return { loader, started, pending, maxInFlight: () => maxInFlight };
}

beforeEach(() => __resetPreloadForTests());
afterEach(() => __resetPreloadForTests());

describe('PRELOAD_MANIFEST vs public/ (lazy-by-default)', () => {
  // Deliberately NOT in the manifest: feature code loads these itself,
  // on demand. They used to auto-flood 36.9 MB in the background.
  const EXCLUDED = [
    '/audio/radio/bn.mp3',
    '/audio/radio/hi.mp3',
    '/audio/radio/kn.mp3',
    '/audio/radio/mr.mp3',
    '/audio/radio/pa.mp3',
    '/audio/radio/ta.mp3',
    '/images/opening_hero.jpg',
    '/images/vanu/media-generation-nani-home-0-fcf9c93d-8da3-42a6-a8dd-4a79e3cd5541.webp',
    '/opening_seq/intro-film.mp4',
    '/opening_seq/intro-film-poster.jpg',
    '/opening_seq/morph_hero_outro.mp4',
    '/opening_seq/morph_souls_chorus.mp4',
    '/opening_seq/opening_remix.mp3',
    '/opening_seq/souls_alive.mp4',
    '/readme/hero_demo.gif',
  ];

  it('covers public/ minus the deliberate exclusions, nothing stale', () => {
    const onDisk = readdirSync(join(process.cwd(), 'public'), { recursive: true })
      .map((p) => `/${String(p).split('\\').join('/')}`)
      .filter((p) => /\.(png|jpe?g|gif|webp|mp3|mp4|json)$/.test(p))
      .filter((p) => !/\.tmp\./.test(p)); // transcode scratch, not assets
    const listed = new Set(PRELOAD_MANIFEST.map((a) => a.url));
    // Every public asset is classified or deliberately excluded.
    // (Subset, not equality: an excluded file may later be deleted
    // from public/ entirely, which is also fine.)
    for (const p of onDisk.filter((p) => !listed.has(p))) {
      // Sliced UI art (/images/ui/*.webp, 44 files) is CSS-background
      // art: the browser fetches each only when a panel that paints it
      // opens. It must NEVER join the preload manifest/flood.
      const lazyUiArt = /^\/images\/ui\/[\w.-]+\.webp$/.test(p);
      expect(lazyUiArt || EXCLUDED.includes(p), p).toBe(true);
    }
    expect(PRELOAD_MANIFEST.some((a) => a.url.startsWith('/images/ui/'))).toBe(false);
    // ...and every manifest entry still exists on disk.
    expect([...listed].filter((u) => !onDisk.includes(u))).toEqual([]);
  });

  it('has unique URLs, sane tiers/kinds/bytes, and known anchors', () => {
    const urls = PRELOAD_MANIFEST.map((a) => a.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect(PRELOAD_MANIFEST).toHaveLength(136);
    expect(PRELOAD_TOTAL_BYTES).toBe(
      PRELOAD_MANIFEST.reduce((s, a) => s + a.bytes, 0),
    );
    for (const a of PRELOAD_MANIFEST) {
      expect(a.bytes).toBeGreaterThan(0);
      expect(['critical', 'near', 'idle', 'heavy']).toContain(a.tier);
      // No audio/video anywhere in the manifest any more.
      expect(['image', 'data']).toContain(a.kind);
      expect(a.url).not.toMatch(/\.(mp3|mp4|webp)$/);
    }
    const tierOf = (url: string) =>
      PRELOAD_MANIFEST.find((a) => a.url === url)?.tier;
    const count = (tier: PreloadTier) =>
      PRELOAD_MANIFEST.filter((a) => a.tier === tier).length;
    expect(count('critical')).toBe(15);
    expect(count('near')).toBe(60);
    expect(count('idle')).toBe(61);
    expect(count('heavy')).toBe(0);
    // Auto tier: hero, departure, Vanu idle, Amit/Ajji/chai/TTE.
    expect(tierOf('/opening_seq/hero.jpg')).toBe('critical');
    expect(tierOf('/images/departure_junction.jpg')).toBe('critical');
    expect(tierOf('/images/vanu/vanu-idle.png')).toBe('critical');
    expect(tierOf('/sprites/amit_down_idle.png')).toBe('critical');
    expect(tierOf('/sprites/ajji_seated.png')).toBe('critical');
    expect(tierOf('/sprites/chai_right_a.png')).toBe('critical');
    expect(tierOf('/sprites/tte_stand.png')).toBe('critical');
    // Film/remix data is on-demand now, with the film scenes.
    expect(tierOf('/opening_seq/remix_energy.json')).toBe('near');
    expect(tierOf('/khidki/mr.jpg')).toBe('near');
    expect(tierOf('/sprites/anim/meme_binod_f0.png')).toBe('idle');
    // Removed entirely — loaded by their features, on demand.
    for (const url of EXCLUDED) expect(tierOf(url)).toBeUndefined();
    expect(urls.filter((u) => u.startsWith('/sprites/anim/'))).toHaveLength(54);
    expect(urls.filter((u) => u.startsWith('/khidki/'))).toHaveLength(5);
  });

  it('AUTO manifest: critical only, <1.5 MB, no audio/video', () => {
    expect(AUTO_PRELOAD_MANIFEST).toHaveLength(15);
    expect(AUTO_PRELOAD_TOTAL_BYTES).toBeLessThan(1_500_000);
    expect(AUTO_PRELOAD_TOTAL_BYTES).toBe(
      AUTO_PRELOAD_MANIFEST.reduce((s, a) => s + a.bytes, 0),
    );
    for (const a of AUTO_PRELOAD_MANIFEST) {
      expect(a.tier).toBe('critical');
      expect(a.kind).not.toBe('audio');
      expect(a.kind).not.toBe('video');
    }
    expect(CRITICAL_PRELOAD_URLS).toEqual(
      AUTO_PRELOAD_MANIFEST.map((a) => a.url),
    );
  });

  it('index.html preloads only the hero image', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const preloads = [...html.matchAll(/rel="preload" as="image"[^>]*href="([^"]+)"/g)]
      .map((m) => m[1]);
    expect(preloads).toEqual(['/opening_seq/hero.jpg']);
    expect(CRITICAL_PRELOAD_URLS).toContain(preloads[0]);
  });

  it('vercel.json caches hashed assets immutable, public art 7d + SWR', () => {
    const vercel = JSON.parse(
      readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'),
    ) as {
      headers: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };
    const cacheOf = (source: string) =>
      vercel.headers
        .find((h) => h.source === source)
        ?.headers.find((h) => h.key === 'Cache-Control')?.value;
    expect(cacheOf('/assets/(.*)')).toBe(
      'public, max-age=31536000, immutable',
    );
    for (const source of [
      '/images/(.*)',
      '/sprites/(.*)',
      '/opening_seq/(.*)',
      '/khidki/(.*)',
    ]) {
      expect(cacheOf(source)).toContain('public');
      expect(cacheOf(source)).toContain('max-age=604800');
      expect(cacheOf(source)).toContain('stale-while-revalidate');
    }
    expect(cacheOf('/audio/(.*)')).toContain('max-age=604800');
  });
});

describe('dedupeAssets', () => {
  it('keeps one entry per URL at the highest-priority tier', () => {
    const out = dedupeAssets([
      asset('/a.png', 'idle'),
      asset('/b.png', 'near'),
      asset('/a.png', 'critical'),
      asset('/b.png', 'heavy'),
    ]);
    expect(out).toHaveLength(2);
    expect(out.find((a) => a.url === '/a.png')?.tier).toBe('critical');
    expect(out.find((a) => a.url === '/b.png')?.tier).toBe('near');
  });
});

describe('createPreloadRun queue', () => {
  it('loads strictly in tier order regardless of manifest order', async () => {
    const order: string[] = [];
    const run = createPreloadRun(undefined, {
      ...noWait,
      concurrency: 1,
      manifest: [
        asset('/heavy.mp3', 'heavy'),
        asset('/idle.png', 'idle'),
        asset('/near.png', 'near'),
        asset('/crit.png', 'critical'),
        asset('/crit2.png', 'critical'),
      ],
      loader: async (a) => { order.push(a.url); },
    });
    const summary = await run.promise;
    expect(order).toEqual([
      '/crit.png', '/crit2.png', '/near.png', '/idle.png', '/heavy.mp3',
    ]);
    expect(summary).toMatchObject({ loaded: 5, failed: 0, ratio: 1, done: true });
  });

  it('dedupes duplicate URLs in the queue (fetched once)', async () => {
    const fetched: string[] = [];
    const run = createPreloadRun(undefined, {
      ...noWait,
      manifest: [asset('/a.png', 'idle'), asset('/a.png', 'critical')],
      loader: async (a) => { fetched.push(a.url); },
    });
    const summary = await run.promise;
    expect(fetched).toEqual(['/a.png']);
    expect(summary.total).toBe(1);
  });

  it('caps concurrency, with a tighter cap for heavy assets', async () => {
    const d = deferredLoader();
    const manifest = [
      ...Array.from({ length: 6 }, (_, i) => asset(`/c${i}.png`, 'critical')),
      ...Array.from({ length: 4 }, (_, i) => asset(`/h${i}.mp3`, 'heavy')),
    ];
    const run = createPreloadRun(undefined, {
      ...noWait, concurrency: 3, heavyConcurrency: 1, manifest, loader: d.loader,
    });
    await flush();
    expect(d.started).toHaveLength(3); // cap hit, rest queued
    for (const url of [...d.pending.keys()]) d.pending.get(url)!.resolve();
    await flush();
    expect(d.started).toHaveLength(6);
    for (const url of [...d.pending.keys()]) d.pending.get(url)!.resolve();
    await flush();
    // Heavy phase: only 1 at a time despite overall cap of 3.
    expect(d.started.filter((u) => u.startsWith('/h'))).toHaveLength(1);
    for (let i = 0; i < 4; i++) {
      const [url] = [...d.pending.keys()];
      d.pending.get(url)!.resolve();
      await flush();
    }
    const summary = await run.promise;
    expect(summary.loaded).toBe(10);
    expect(d.maxInFlight()).toBeLessThanOrEqual(3);
  });

  it('is failure-tolerant: failures count, queue continues, never rejects', async () => {
    const progress: PreloadProgress[] = [];
    const run = createPreloadRun((p) => progress.push(p), {
      ...noWait,
      manifest: [
        asset('/ok.png', 'critical'),
        asset('/missing.png', 'near'),
        asset('/also-ok.png', 'idle'),
      ],
      loader: async (a) => {
        if (a.url === '/missing.png') throw new Error('HTTP 404');
      },
    });
    const summary = await run.promise;
    expect(summary).toMatchObject({ loaded: 2, failed: 1, ratio: 1, done: true });
    expect(summary.failures).toEqual([{ url: '/missing.png', error: 'HTTP 404' }]);
    const ratios = progress.map((p) => p.ratio);
    expect(ratios).toEqual([...ratios].sort((x, y) => x - y)); // monotonic
    expect(progress.at(-1)).toMatchObject({ done: true, settled: 3 });
  });

  it('a throwing progress listener does not break the queue', async () => {
    const run = createPreloadRun(
      () => { throw new Error('listener boom'); },
      { ...noWait, manifest: [asset('/a.png', 'critical')], loader: async () => {} },
    );
    await expect(run.promise).resolves.toMatchObject({ loaded: 1, done: true });
  });

  it('gates critical on afterPaint and later tiers on idle', async () => {
    const paintCbs: Array<() => void> = [];
    const idleCbs: Array<() => void> = [];
    const fetched: string[] = [];
    const run = createPreloadRun(undefined, {
      connection: null,
      afterPaint: (cb) => paintCbs.push(cb),
      scheduleIdle: (cb) => idleCbs.push(cb),
      manifest: [asset('/crit.png', 'critical'), asset('/near.png', 'near')],
      loader: async (a) => { fetched.push(a.url); },
    });
    await flush();
    expect(fetched).toEqual([]); // nothing before first paint
    paintCbs.forEach((cb) => cb());
    await flush();
    expect(fetched).toEqual(['/crit.png']); // near still idle-gated
    idleCbs.forEach((cb) => cb());
    const summary = await run.promise;
    expect(fetched).toEqual(['/crit.png', '/near.png']);
    expect(summary.loaded).toBe(2);
  });

  it('skips heavy on Save-Data, idle+heavy on 2g, unless opted out', async () => {
    const manifest = [
      asset('/c.png', 'critical'), asset('/n.png', 'near'),
      asset('/i.png', 'idle'), asset('/h.mp3', 'heavy'),
    ];
    const loader = async () => {};
    const saveData = await createPreloadRun(undefined, {
      afterPaint: immediate, scheduleIdle: immediate,
      connection: { saveData: true }, manifest, loader,
    }).promise;
    expect(saveData).toMatchObject({ loaded: 3, skipped: 1 });

    const slow = await createPreloadRun(undefined, {
      afterPaint: immediate, scheduleIdle: immediate,
      connection: { effectiveType: '2g' }, manifest, loader,
    }).promise;
    expect(slow).toMatchObject({ loaded: 2, skipped: 2 });

    const optedOut = await createPreloadRun(undefined, {
      afterPaint: immediate, scheduleIdle: immediate,
      connection: { saveData: true, effectiveType: '2g' },
      respectDataSaver: false, manifest, loader,
    }).promise;
    expect(optedOut).toMatchObject({ loaded: 4, skipped: 0 });
  });

  it('cancel stops new loads and resolves as cancelled', async () => {
    const d = deferredLoader();
    const run = createPreloadRun(undefined, {
      ...noWait,
      concurrency: 1,
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'critical')],
      loader: d.loader,
    });
    await flush();
    expect(d.started).toEqual(['/a.png']);
    run.cancel();
    const summary = await run.promise;
    expect(summary).toMatchObject({ done: true, cancelled: true, loaded: 0 });
    d.pending.get('/a.png')!.resolve();
    await flush();
    expect(d.started).toEqual(['/a.png']); // /b.png never started
  });

  it('counts already-warmed URLs as loaded without fetching', async () => {
    const fetched: string[] = [];
    const run = createPreloadRun(undefined, {
      ...noWait,
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'near')],
      loadedCache: new Set(['/a.png']),
      loader: async (a) => { fetched.push(a.url); },
    });
    const summary = await run.promise;
    expect(fetched).toEqual(['/b.png']);
    expect(summary.loaded).toBe(2);
  });
});

describe('startPreload singleton (auto = critical only)', () => {
  it('concurrent calls join one run; later calls do not refetch', async () => {
    const fetched: string[] = [];
    const options = {
      ...noWait,
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'critical')],
      loader: async (a: PreloadAsset) => { fetched.push(a.url); },
    };
    const seenA: number[] = [];
    const seenB: number[] = [];
    const first = startPreload((p) => seenA.push(p.ratio), options);
    const second = startPreload((p) => seenB.push(p.ratio), options);
    expect(second).toBe(first);
    await first.promise;
    expect(fetched.sort()).toEqual(['/a.png', '/b.png']);
    expect(seenA.at(-1)).toBe(1);
    expect(seenB.at(-1)).toBe(1);

    const third = startPreload(undefined, options);
    expect(third).toBe(first);
    await flush();
    expect(fetched).toHaveLength(2); // still no refetch
  });

  it('retries only failures on a later call', async () => {
    let failB = true;
    const fetched: string[] = [];
    const options = {
      ...noWait,
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'critical')],
      loader: async (a: PreloadAsset) => {
        fetched.push(a.url);
        if (a.url === '/b.png' && failB) throw new Error('offline');
      },
    };
    const first = await startPreload(undefined, options).promise;
    expect(first).toMatchObject({ loaded: 1, failed: 1 });
    failB = false;
    const second = await startPreload(undefined, options).promise;
    expect(second).toMatchObject({ loaded: 2, failed: 0 });
    expect(fetched).toEqual(['/a.png', '/b.png', '/b.png']); // /a.png cached
  });

  it('NEVER auto-fetches near/idle/heavy, even from a custom manifest', async () => {
    const fetched: string[] = [];
    const summary = await startPreload(undefined, {
      ...noWait,
      manifest: [
        asset('/crit.png', 'critical'),
        asset('/near.png', 'near'),
        asset('/idle.png', 'idle'),
        asset('/radio.mp3', 'heavy'),
      ],
      loader: async (a) => { fetched.push(a.url); },
    }).promise;
    expect(fetched).toEqual(['/crit.png']);
    expect(summary).toMatchObject({ total: 1, loaded: 1, done: true });
  });

  it('default manifest auto-loads exactly the 15 critical assets', async () => {
    const fetched: string[] = [];
    const summary = await startPreload(undefined, {
      ...noWait,
      loader: async (a) => { fetched.push(a.url); },
    }).promise;
    expect(fetched.sort()).toEqual([...CRITICAL_PRELOAD_URLS].sort());
    expect(fetched).toContain('/images/vanu/vanu-idle.png');
    expect(summary.totalBytes).toBe(AUTO_PRELOAD_TOTAL_BYTES);
    expect(summary.totalBytes).toBeLessThan(1_500_000);
  });
});

describe('on-demand prefetch API', () => {
  it('prefetchTier loads only that tier, idle-gated, concurrency 2', async () => {
    const idleCbs: Array<() => void> = [];
    const d = deferredLoader();
    const run = prefetchTier('near', {
      connection: null,
      scheduleIdle: (cb) => idleCbs.push(cb),
      loader: d.loader,
    });
    await flush();
    expect(d.started).toEqual([]); // nothing before an idle slot
    idleCbs.forEach((cb) => cb());
    await flush();
    expect(d.started).toHaveLength(PREFETCH_CONCURRENCY);
    expect(PREFETCH_CONCURRENCY).toBe(2);
    // Drain: resolve whatever is pending until the run settles.
    for (let guard = 0; guard < 100 && d.pending.size > 0; guard++) {
      for (const url of [...d.pending.keys()]) d.pending.get(url)!.resolve();
      await flush();
    }
    const summary = await run.promise;
    const nearUrls = PRELOAD_MANIFEST
      .filter((a) => a.tier === 'near')
      .map((a) => a.url);
    expect(d.started.sort()).toEqual([...nearUrls].sort());
    expect(summary).toMatchObject({ loaded: 60, failed: 0, done: true });
    expect(d.maxInFlight()).toBeLessThanOrEqual(2);
  });

  it('prefetchTier(heavy) is a no-op; warmed tiers are not refetched', async () => {
    const fetched: string[] = [];
    const loader = async (a: PreloadAsset) => { fetched.push(a.url); };
    const heavy = await prefetchTier('heavy', {
      connection: null, scheduleIdle: immediate, loader,
    }).promise;
    expect(heavy).toMatchObject({ total: 0, loaded: 0, done: true });
    expect(fetched).toEqual([]);

    await prefetchTier('idle', {
      connection: null, scheduleIdle: immediate, loader,
    }).promise;
    expect(fetched).toHaveLength(61);
    const again = await prefetchTier('idle', {
      connection: null, scheduleIdle: immediate, loader,
    }).promise;
    expect(again.loaded).toBe(61); // counted from warmed cache
    expect(fetched).toHaveLength(61); // zero refetches
  });

  it('identical concurrent prefetch calls join one run', async () => {
    const d = deferredLoader();
    const options = {
      connection: null, scheduleIdle: immediate, loader: d.loader,
    } as const;
    const first = prefetchUrls(['/khidki/mr.jpg', '/opening_seq/souls.jpg'], options);
    const second = prefetchUrls(['/opening_seq/souls.jpg', '/khidki/mr.jpg'], options);
    expect(second).toBe(first);
    await flush();
    expect(d.started.sort()).toEqual(['/khidki/mr.jpg', '/opening_seq/souls.jpg']);
    for (const url of [...d.pending.keys()]) d.pending.get(url)!.resolve();
    await expect(first.promise).resolves.toMatchObject({ loaded: 2 });
  });

  it('prefetchUrls dedupes, classifies unknown audio/video, respects data-saver', async () => {
    const fetched: string[] = [];
    const loader = async (a: PreloadAsset) => { fetched.push(a.url); };
    const summary = await prefetchUrls(
      ['/audio/radio/mr.mp3', '/audio/radio/mr.mp3', '/opening_seq/hero.jpg'],
      { connection: null, scheduleIdle: immediate, loader },
    ).promise;
    expect(fetched.sort()).toEqual([
      '/audio/radio/mr.mp3', '/opening_seq/hero.jpg',
    ]);
    expect(summary.loaded).toBe(2);

    // Save-Data still skips heavy (radio) unless explicitly opted out.
    const skipped = await prefetchUrls(['/audio/radio/hi.mp3'], {
      connection: { saveData: true }, scheduleIdle: immediate, loader,
    }).promise;
    expect(skipped).toMatchObject({ loaded: 0, skipped: 1 });
    const optedOut = await prefetchUrls(['/audio/radio/hi.mp3'], {
      connection: { saveData: true },
      respectDataSaver: false,
      scheduleIdle: immediate,
      loader,
    }).promise;
    expect(optedOut.loaded).toBe(1);
  });

  it('default on-demand loader fetches at priority low; auto at high', async () => {
    const calls: Array<{ url: string; priority?: string }> = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), priority: init?.priority });
      return { ok: true, status: 200, blob: async () => new Blob([]) };
    }) as typeof fetch;
    try {
      await prefetchUrls(['/khidki/pa.jpg'], {
        connection: null, scheduleIdle: immediate,
      }).promise;
      expect(calls).toEqual([{ url: '/khidki/pa.jpg', priority: 'low' }]);
      calls.length = 0;
      await startPreload(undefined, { ...noWait }).promise;
      expect(calls).toHaveLength(15);
      expect(calls.every((c) => c.priority === 'high')).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
