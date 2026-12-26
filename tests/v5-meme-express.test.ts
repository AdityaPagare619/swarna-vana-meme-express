import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALL_MEME_SPRITE_KEYS,
  MEME_LEGENDS,
  memeLegendById,
  memeLegendsForCoach,
} from '../src/content/memeCast';
import {
  CROSS_SCRIPT_BRIDGES,
  SCRIPT_PACKS,
  SHABD_FORGE_PUZZLES,
  scriptPackForRoute,
  shabdForgeForScript,
  splitAksharas,
  type ScriptId,
} from '../src/content/aksharaData';
import {
  BULBUL_TTS_LANG_FALLBACK,
  NPC_SPEAKERS,
  VERIFIED_NPC_SPEAKER_IDS,
  resolveBulbulTransportLang,
  voiceForNpc,
} from '../src/content/voices';
import { COACHES, WORLD, buildNpcs } from '../src/game/topdownLayout';
import { ANIM_SPRITE_MANIFEST, SPRITE_MANIFEST } from '../src/game/topdownEngine';
import {
  MEME_BADGE_MAP,
  canonicalNpcKey,
  getApnaSnapshot,
  mintMemeBadge,
  resetGossipForTests,
} from '../server/gossipGraph';
import { isVendorNpc, npcRoleGuidance } from '../server/orchestrator';

const ROOT = resolve(process.cwd());
const SPRITES_DIR = join(ROOT, 'public', 'sprites');
const MIN_PNG_BYTES = 5 * 1024;
const ALL_SCRIPT_IDS: ScriptId[] = ['hi', 'mr', 'kn', 'ta', 'te', 'ml', 'bn', 'gu', 'pa', 'od', 'as'];

interface ManifestJson {
  v5_sprites: Record<string, { file: string; w: number; h: number; anim?: boolean }>;
  v5_anim_frames: Record<string, { frames: string[]; w: number; h: number; fps: number }>;
  [key: string]: unknown;
}

describe('V5 Meme Express — Cast, Rounds & Sprite Assets (₹0)', () => {
  it('defines all 12 unique Meme Legends with 24 comedic rounds and valid sprite PNGs', () => {
    expect(MEME_LEGENDS).toHaveLength(12);
    expect(ALL_MEME_SPRITE_KEYS).toHaveLength(12);

    const ids = new Set<string>();
    const sprites = new Set<string>();
    let totalRounds = 0;

    for (const legend of MEME_LEGENDS) {
      expect(ids.has(legend.id)).toBe(false);
      expect(sprites.has(legend.sprite)).toBe(false);
      ids.add(legend.id);
      sprites.add(legend.sprite);

      expect(legend.battleRounds).toHaveLength(2);
      totalRounds += legend.battleRounds.length;
      expect(legend.wordByWord.length).toBeGreaterThanOrEqual(3);
      expect(legend.catchphraseNative.trim().length).toBeGreaterThan(0);
      expect(legend.personaPrompt.trim().length).toBeGreaterThan(0);

      // Lookup helpers stay consistent
      expect(memeLegendById(legend.id)?.id).toBe(legend.id);
      expect(memeLegendById(legend.sprite)?.id).toBe(legend.id);
      expect(memeLegendById(legend.name)?.id).toBe(legend.id);
      expect(memeLegendsForCoach(legend.coach).some((m) => m.id === legend.id)).toBe(true);

      // Exact sprite PNG exists on disk and is non-trivial
      const pngPath = join(SPRITES_DIR, `${legend.sprite}.png`);
      expect(existsSync(pngPath), `missing sprite ${legend.sprite}.png`).toBe(true);
      expect(statSync(pngPath).size, `${legend.sprite}.png too small`).toBeGreaterThan(MIN_PNG_BYTES);
    }

    expect(totalRounds).toBe(24);
  });

  it('has all 24 new V5 static PNGs + 54 anim PNGs (>5KB each) synced cleanly with manifest.json', () => {
    const manifest = JSON.parse(readFileSync(join(SPRITES_DIR, 'manifest.json'), 'utf8')) as ManifestJson;
    const v5StaticKeys = Object.keys(manifest.v5_sprites);
    const v5AnimKeys = Object.keys(manifest.v5_anim_frames);

    expect(v5StaticKeys).toHaveLength(24);
    expect(v5AnimKeys).toHaveLength(18);
    expect(SPRITE_MANIFEST).toHaveLength(45);
    expect(ANIM_SPRITE_MANIFEST).toHaveLength(18);

    // Every manifest static V5 PNG exists (>5KB) and is registered in SPRITE_MANIFEST
    for (const key of v5StaticKeys) {
      const entry = manifest.v5_sprites[key];
      const filePath = join(ROOT, 'public', entry.file);
      expect(entry.file).toBe(`sprites/${key}.png`);
      expect(SPRITE_MANIFEST).toContain(key);
      expect(existsSync(filePath), `missing ${entry.file}`).toBe(true);
      expect(statSync(filePath).size, `${entry.file} <= 5KB`).toBeGreaterThan(MIN_PNG_BYTES);
    }

    // Every manifest anim frame exists (>5KB) and matches ANIM_SPRITE_MANIFEST (18 × 3 = 54)
    let animFrameCount = 0;
    for (const key of v5AnimKeys) {
      const entry = manifest.v5_anim_frames[key];
      expect(ANIM_SPRITE_MANIFEST).toContain(key);
      expect(entry.frames).toHaveLength(3);
      for (const rel of entry.frames) {
        const framePath = join(ROOT, 'public', rel);
        expect(existsSync(framePath), `missing ${rel}`).toBe(true);
        expect(statSync(framePath).size, `${rel} <= 5KB`).toBeGreaterThan(MIN_PNG_BYTES);
        animFrameCount++;
      }
    }
    expect(animFrameCount).toBe(54);
  });
});

describe('V5 Akshara-Shala — Assamese, 11-Lang Bridges & 110 Shabd Forge Puzzles', () => {
  it('supports Assamese (as-IN) with distinctive ৰ and ৱ glyphs', () => {
    const asPack = SCRIPT_PACKS.assamese;
    expect(asPack).toBeDefined();
    expect(asPack.lang).toBe('as-IN');
    expect(asPack.blockStart).toBe(0x0980);
    expect(asPack.blockEnd).toBe(0x09ff);

    const consChars = asPack.consonants.map((c) => c.char);
    expect(consChars).toContain('ৰ');
    expect(consChars).toContain('ৱ');

    expect(scriptPackForRoute('assamese').id).toBe('assamese');
    expect(scriptPackForRoute('as-IN').id).toBe('assamese');
    expect(scriptPackForRoute('bihu').id).toBe('assamese');

    const raTiles = splitAksharas('গৰম');
    expect(raTiles.map((t) => t.cluster).join('')).toBe('গৰম');
    expect(raTiles.some((t) => t.base === 'ৰ' && t.baseRoman.startsWith('r'))).toBe(true);

    const waTiles = splitAksharas('ৱ');
    expect(waTiles[0]?.base).toBe('ৱ');
    expect(waTiles[0]?.baseRoman.startsWith('w')).toBe(true);
  });

  it('provides 10 Cross-Script Bridges spanning all 11 Indian scripts', () => {
    expect(CROSS_SCRIPT_BRIDGES).toHaveLength(10);
    for (const bridge of CROSS_SCRIPT_BRIDGES) {
      for (const sid of ALL_SCRIPT_IDS) {
        const entry = bridge.scripts[sid];
        expect(entry, `${bridge.id}.${sid} missing`).toBeDefined();
        expect(entry.native.trim().length, `${bridge.id}.${sid} native empty`).toBeGreaterThan(0);
        expect(entry.roman.trim().length, `${bridge.id}.${sid} roman empty`).toBeGreaterThan(0);
      }
    }
  });

  it('provides 11 × 10 = 110 valid Shabd Forge syllable-tile puzzles', () => {
    const scriptKeys = Object.keys(SHABD_FORGE_PUZZLES);
    expect(scriptKeys).toHaveLength(11);

    let totalPuzzles = 0;
    for (const key of scriptKeys) {
      const list = SHABD_FORGE_PUZZLES[key];
      expect(list, `${key} should have 10 puzzles`).toHaveLength(10);
      expect(shabdForgeForScript(key)).toHaveLength(10);

      for (const p of list) {
        expect(p.answerTiles.join(''), `${p.id} answer mismatch`).toBe(p.targetNative);
        expect(p.distractorTiles, `${p.id} distractors`).toHaveLength(2);
        expect(p.poolTiles.length).toBe(p.answerTiles.length + p.distractorTiles.length);
        totalPuzzles++;
      }
    }
    expect(totalPuzzles).toBe(110);
  });
});

describe('V5 World Layout — 5760px 5-Coach Train & D1 Meme Express', () => {
  it('expands world to 5760px with 5 coaches including D1 and 39 non-overlapping NPCs', () => {
    expect(WORLD.width).toBe(5760);
    expect(COACHES).toHaveLength(5);
    expect(COACHES.map((c) => c.id)).toEqual(['A1', 'B2', 'S2', 'D1', 'PC']);

    const npcs = buildNpcs('kannada');
    expect(npcs).toHaveLength(39);

    const memeIds = new Set(npcs.map((n) => n.memeId).filter(Boolean));
    expect(memeIds.size).toBe(12);
    for (const legend of MEME_LEGENDS) {
      expect(memeIds.has(legend.id), `missing placed meme ${legend.id}`).toBe(true);
    }

    // Zero identical (x, y) overlapping anchor coordinates
    const coords = new Set<string>();
    for (const npc of npcs) {
      const key = `${Math.round(npc.x)},${Math.round(npc.y)}`;
      expect(coords.has(key), `overlapping NPC anchor at ${key} (${npc.id})`).toBe(false);
      coords.add(key);
    }

    // Atmosphere pantry steam points at PC (COACHES[4]), not D1 (COACHES[3])
    const atmSrc = readFileSync(join(ROOT, 'src', 'game', 'topdownAtmosphere.ts'), 'utf8');
    expect(atmSrc).toContain('const pcX0 = COACHES[4].x0;');
    expect(atmSrc).not.toContain('const pcX0 = COACHES[3].x0;');
  });
});

describe('V5 Voices, Gossip Badges & Non-Vendor Safety', () => {
  beforeEach(() => {
    resetGossipForTests();
  });

  it('routes all 12 Meme Legends and safe as-IN → bn-IN Bulbul fallback with verified speaker IDs', () => {
    expect(BULBUL_TTS_LANG_FALLBACK['as-IN']).toBe('bn-IN');
    expect(resolveBulbulTransportLang('as-IN')).toBe('bn-IN');
    expect(resolveBulbulTransportLang('kn-IN')).toBe('kn-IN');

    // Every as-IN speaker ID reuses ONLY verified bn speakers (zero guessed IDs)
    const bnSpeakers = new Set(Object.values(NPC_SPEAKERS['bn-IN']));
    for (const [arch, spk] of Object.entries(NPC_SPEAKERS['as-IN'])) {
      expect(bnSpeakers.has(spk), `as-IN ${arch} speaker ${spk} not verified bn-IN`).toBe(true);
      expect(VERIFIED_NPC_SPEAKER_IDS.has(spk)).toBe(true);
    }

    for (const legend of MEME_LEGENDS) {
      for (const query of [legend.id, legend.name, legend.memeTitle]) {
        const profile = voiceForNpc(query, legend.lang);
        expect(profile.label.startsWith(`${legend.id} `), `${query} -> ${profile.label}`).toBe(true);
        expect(VERIFIED_NPC_SPEAKER_IDS.has(profile.speaker)).toBe(true);
      }
    }
  });

  it('mints all 12 Meme Gossip Badges and prevents vendor ₹40 chai leaks on all Meme Legends', () => {
    expect(Object.keys(MEME_BADGE_MAP)).toHaveLength(12);
    const sessionId = 'v5-test-badges';

    for (const legend of MEME_LEGENDS) {
      // Zero ₹40 chai leak for any Meme Legend regardless of coach or query string
      for (const query of [legend.id, legend.name, legend.memeTitle]) {
        expect(isVendorNpc(query, 'S2'), `vendor leak for ${query} in S2`).toBe(false);
        expect(isVendorNpc(query, 'PC'), `vendor leak for ${query} in PC`).toBe(false);
      }

      // Role guidance stays populated and non-empty
      expect(npcRoleGuidance(legend.name).length).toBeGreaterThan(20);

      // Canonical key + badge minting
      const key = canonicalNpcKey(legend.id);
      expect(key).toBe(legend.name);
      const mut = mintMemeBadge(sessionId, legend.name, `Cleared ${legend.name}`);
      expect(mut?.newBadge?.title).toBe(legend.badgeTitle);
      expect(mut?.newRumor).toBeTruthy();
      expect(mut?.kinshipDelta).toBeGreaterThan(0);
    }

    const snap = getApnaSnapshot(sessionId);
    expect(snap.badges).toHaveLength(12);
    expect(snap.activeRumors).toHaveLength(12);
  });

  it('keeps main.ts wired for D1, Meme Battle, Sarvi Forge, and redteam static fetch/interval budgets', () => {
    const mainSrc = readFileSync(join(ROOT, 'src', 'main.ts'), 'utf8');
    expect(mainSrc).toContain('data-jump-coach="D1"');
    expect(mainSrc).toContain("D1 · MEME EXPRESS");
    expect(mainSrc).toContain("openAddaArcade('meme-battle', npc.memeId)");
    expect(mainSrc).toContain('onMemeVictory:');
    expect(mainSrc).toContain('onForgeComplete:');
    expect(mainSrc).toContain('resolveBulbulTransportLang');
    expect((mainSrc.match(/setInterval\(/g) ?? []).length).toBeLessThanOrEqual(1);
    expect((mainSrc.match(/fetch\(/g) ?? []).length).toBeLessThanOrEqual(4);
  });
});
