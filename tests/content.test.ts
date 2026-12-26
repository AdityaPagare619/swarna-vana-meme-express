// Content lane contract: src/content/index.ts must export ROUTES: RoutePack[]
// (10 routes, flagship >=16 phrases, template >=10, all 8 acts per route,
// native script actually in native script, prices > 0).
//
// Defensive loading: if the content module has not landed yet the suite
// skips (parallel lanes); once the file exists, a missing ROUTES export
// (under any known alias) fails LOUDLY, and any import error propagates.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTS, COACHES } from '../shared/contracts';
import type { RoutePack } from '../shared/contracts';

const TARGET_LANGS = [
  'kn-IN', 'ta-IN', 'mr-IN', 'bn-IN', 'ml-IN',
  'te-IN', 'gu-IN', 'pa-IN', 'od-IN', 'hi-IN',
];
const COACH_IDS = new Set(COACHES.map((c) => c.id));
const hasNativeScript = (s: unknown): boolean =>
  typeof s === 'string' && /[^\x00-\x7F]/.test(s);
const nonEmpty = (s: unknown): boolean =>
  typeof s === 'string' && s.trim().length > 0;

async function loadContent(): Promise<Record<string, unknown> | null> {
  // Literal specifiers so Vite/Vitest transforms the TS module.
  if (existsSync(new URL('../src/content/index.ts', import.meta.url))) {
    // @ts-ignore - module may not exist yet in a fresh checkout; shape checked below
    return (await import('../src/content/index.ts')) as Record<string, unknown>;
  }
  if (existsSync(new URL('../src/content.ts', import.meta.url))) {
    // @ts-ignore - fallback location, shape checked below
    return (await import('../src/content.ts')) as Record<string, unknown>;
  }
  return null;
}

const mod = await loadContent();

function pickRoutes(m: Record<string, unknown>): unknown {
  for (const name of ['ROUTES', 'routes', 'ROUTE_PACKS', 'routePacks', 'ALL_ROUTES', 'default']) {
    if (Array.isArray(m[name])) return m[name];
  }
  return undefined;
}

describe.skipIf(!mod)('content routes (src/content)', () => {
  const routes = (mod ? pickRoutes(mod) : undefined) as RoutePack[] | undefined;

  it('exports ROUTES as an array (fails loudly if the export is missing)', () => {
    expect(
      Array.isArray(routes),
      `src/content landed but exports no ROUTES/routes/ROUTE_PACKS array; ` +
        `exports seen: ${mod ? Object.keys(mod).join(', ') : '(none)'}`,
    ).toBe(true);
  });

  it('ships exactly 10 routes, one per Bulbul target language', () => {
    expect(routes).toHaveLength(10);
    const langs = (routes ?? []).map((r) => r.lang).sort();
    expect(langs).toEqual([...TARGET_LANGS].sort());
    expect(langs).not.toContain('en-IN');
  });

  it('route ids are unique and tiers are flagship/new with >=5 flagship', () => {
    const ids = (routes ?? []).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of routes ?? []) {
      expect(['flagship', 'new'], `${r.id} tier`).toContain(r.tier);
    }
    expect((routes ?? []).filter((r) => r.tier === 'flagship').length)
      .toBeGreaterThanOrEqual(5);
  });

  it('every route has complete identity/biome/dilemma fields', () => {
    for (const r of routes ?? []) {
      for (const field of [
        'id', 'language', 'nativeName', 'trainName', 'trainNo',
        'from', 'to', 'halt', 'biome', 'biomeKind', 'accent',
      ] as const) {
        expect(nonEmpty(r[field]), `${r.id}.${field}`).toBe(true);
      }
      expect(Array.isArray(r.sky) && r.sky.length === 2, `${r.id}.sky`).toBe(true);
      expect(r.sky.every(nonEmpty), `${r.id}.sky entries`).toBe(true);
      for (const field of ['title', 'setup', 'clue', 'resolution'] as const) {
        expect(nonEmpty(r.dilemma?.[field]), `${r.id}.dilemma.${field}`).toBe(true);
      }
      expect(Array.isArray(r.gossip) && r.gossip.length >= 1, `${r.id}.gossip`).toBe(true);
      expect(r.gossip.every(nonEmpty), `${r.id}.gossip entries`).toBe(true);
    }
  });

  it('phrase floors: flagship >=16, new/template >=10', () => {
    for (const r of routes ?? []) {
      const floor = r.tier === 'flagship' ? 16 : 10;
      expect(
        r.phrases.length,
        `${r.id} (${r.tier}) has ${r.phrases.length} phrases, floor is ${floor}`,
      ).toBeGreaterThanOrEqual(floor);
    }
  });

  it('every route covers all 8 speech acts', () => {
    for (const r of routes ?? []) {
      const covered = new Set(r.phrases.map((p) => p.act));
      for (const act of ACTS) {
        expect(covered.has(act), `${r.id} is missing act "${act}"`).toBe(true);
      }
    }
  });

  it('phrases are well-formed: valid act/coach, unique ids per route', () => {
    for (const r of routes ?? []) {
      const ids = r.phrases.map((p) => p.id);
      expect(new Set(ids).size, `${r.id} duplicate phrase ids`).toBe(ids.length);
      for (const p of r.phrases) {
        expect(ACTS, `${r.id}/${p.id} act`).toContain(p.act);
        expect(COACH_IDS.has(p.coach), `${r.id}/${p.id} coach ${p.coach}`).toBe(true);
        for (const field of ['native', 'phonetic', 'gloss', 'speaker'] as const) {
          expect(nonEmpty(p[field]), `${r.id}/${p.id}.${field}`).toBe(true);
        }
        for (const field of ['native', 'phonetic', 'gloss'] as const) {
          expect(nonEmpty(p.word?.[field]), `${r.id}/${p.id}.word.${field}`).toBe(true);
        }
      }
    }
  });

  it('native script is really native script (non-ASCII), not romanized', () => {
    for (const r of routes ?? []) {
      expect(hasNativeScript(r.nativeName), `${r.id}.nativeName`).toBe(true);
      expect(hasNativeScript(r.hawkerCry?.native), `${r.id}.hawkerCry.native`).toBe(true);
      expect(nonEmpty(r.hawkerCry?.phonetic), `${r.id}.hawkerCry.phonetic`).toBe(true);
      expect(nonEmpty(r.hawkerCry?.gloss), `${r.id}.hawkerCry.gloss`).toBe(true);
      expect(hasNativeScript(r.haltSpecialty?.native), `${r.id}.haltSpecialty.native`).toBe(true);
      for (const p of r.phrases) {
        expect(hasNativeScript(p.native), `${r.id}/${p.id}.native "${p.native}"`).toBe(true);
        expect(hasNativeScript(p.word?.native), `${r.id}/${p.id}.word.native`).toBe(true);
        if (p.replyNative !== undefined) {
          expect(hasNativeScript(p.replyNative), `${r.id}/${p.id}.replyNative`).toBe(true);
        }
      }
      for (const f of r.foods) {
        expect(hasNativeScript(f.native), `${r.id} food "${f.name}" native`).toBe(true);
      }
    }
  });

  it('all prices are positive, finite and buyable-ish', () => {
    for (const r of routes ?? []) {
      expect(r.foods.length, `${r.id}.foods`).toBeGreaterThanOrEqual(1);
      for (const f of r.foods) {
        expect(nonEmpty(f.name), `${r.id} food name`).toBe(true);
        expect(Number.isFinite(f.price) && f.price > 0, `${r.id}/${f.name} price`).toBe(true);
        // Pocket economy is ₹200; a single snack must not dwarf it.
        expect(f.price, `${r.id}/${f.name} price vs ₹200 wallet`).toBeLessThanOrEqual(500);
      }
      expect(
        Number.isFinite(r.haltSpecialty?.price) && r.haltSpecialty.price > 0,
        `${r.id}.haltSpecialty.price`,
      ).toBe(true);
      expect(nonEmpty(r.haltSpecialty?.name), `${r.id}.haltSpecialty.name`).toBe(true);
      expect(nonEmpty(r.haltSpecialty?.line), `${r.id}.haltSpecialty.line`).toBe(true);
    }
  });

  it('validateRoutes(), when exported, reports no issues', () => {
    const validate = mod?.validateRoutes;
    if (typeof validate !== 'function') return; // optional helper
    const issues = (validate as (r?: RoutePack[]) => unknown)(routes);
    expect(Array.isArray(issues), 'validateRoutes must return an array').toBe(true);
    expect(issues, `validateRoutes issues: ${JSON.stringify(issues)}`).toEqual([]);
  });
});

it.skipIf(mod)('content module not landed yet (awaiting content lane)', () => {});
