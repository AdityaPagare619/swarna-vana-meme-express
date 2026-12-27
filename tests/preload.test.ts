// Lane B: smart preloading — manifest coverage of public/, tier
// priority, dedupe, concurrency caps, idle/paint gating, data-saver
// skips, failure tolerance, cancel, and startPreload singleton joins.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  __resetPreloadForTests,
  createPreloadRun,
  CRITICAL_PRELOAD_URLS,
  dedupeAssets,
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

describe('PRELOAD_MANIFEST vs public/', () => {
  it('covers every game asset in public/ (only README art excluded)', () => {
    const onDisk = readdirSync(join(process.cwd(), 'public'), { recursive: true })
      .map((p) => `/${String(p).split('\\').join('/')}`)
      .filter((p) => /\.(png|jpe?g|gif|mp3|mp4|json)$/.test(p));
    const listed = new Set(PRELOAD_MANIFEST.map((a) => a.url));
    const missing = onDisk.filter(
      (p) => p !== '/readme/hero_demo.gif' && !listed.has(p),
    );
    expect(missing).toEqual([]);
    expect(listed.has('/readme/hero_demo.gif')).toBe(false);
  });

  it('has unique URLs, sane tiers/kinds/bytes, and known anchors', () => {
    const urls = PRELOAD_MANIFEST.map((a) => a.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect(PRELOAD_MANIFEST.length).toBeGreaterThanOrEqual(125);
    expect(PRELOAD_TOTAL_BYTES).toBe(
      PRELOAD_MANIFEST.reduce((s, a) => s + a.bytes, 0),
    );
    for (const a of PRELOAD_MANIFEST) {
      expect(a.bytes).toBeGreaterThan(0);
      expect(['critical', 'near', 'idle', 'heavy']).toContain(a.tier);
    }
    const tierOf = (url: string) =>
      PRELOAD_MANIFEST.find((a) => a.url === url)?.tier;
    // First screen + next screen are critical; bulk media is heavy.
    expect(tierOf('/opening_seq/hero.jpg')).toBe('critical');
    expect(tierOf('/images/departure_junction.jpg')).toBe('critical');
    expect(tierOf('/sprites/amit_down_idle.png')).toBe('critical');
    expect(tierOf('/opening_seq/opening_remix.mp3')).toBe('near');
    expect(tierOf('/khidki/mr.jpg')).toBe('near');
    expect(tierOf('/sprites/anim/meme_binod_f0.png')).toBe('idle');
    expect(tierOf('/audio/radio/hi.mp3')).toBe('heavy');
    expect(tierOf('/opening_seq/souls_alive.mp4')).toBe('heavy');
    // Every sprite anim frame + radio track is listed.
    expect(urls.filter((u) => u.startsWith('/sprites/anim/'))).toHaveLength(54);
    expect(urls.filter((u) => u.startsWith('/audio/radio/'))).toHaveLength(6);
    expect(urls.filter((u) => u.startsWith('/khidki/'))).toHaveLength(5);
  });

  it('index.html preloads only critical first-paint assets', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const preloads = [...html.matchAll(/rel="preload"[^>]*href="([^"]+)"/g)]
      .map((m) => m[1]);
    expect(preloads).toContain('/opening_seq/hero.jpg');
    for (const href of preloads) {
      expect(CRITICAL_PRELOAD_URLS).toContain(href);
      expect(href).not.toMatch(/\.(mp3|mp4)$/);
    }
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

describe('startPreload singleton', () => {
  it('concurrent calls join one run; later calls do not refetch', async () => {
    const fetched: string[] = [];
    const options = {
      ...noWait,
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'near')],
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
      manifest: [asset('/a.png', 'critical'), asset('/b.png', 'near')],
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
});
