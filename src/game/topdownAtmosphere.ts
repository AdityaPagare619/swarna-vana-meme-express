/**
 * Route-Reactive Atmosphere, Birds, Clouds, Passing Scenery & Interior Life
 * for Swarna Vana Express Top-Down 3/4 World Engine.
 *
 * Biomes match the 6 route biomeKind values across all 10 routes:
 *   'deccan' | 'ghats' | 'coast' | 'delta' | 'plains' | 'river'
 */

import { WORLD, COACHES } from './topdownLayout';
import type { NpcPlacement, WindowDef, FanDef } from './topdownLayout';

export type BiomeKind = 'deccan' | 'ghats' | 'coast' | 'delta' | 'plains' | 'river';

export interface BiomePalette {
  backdrop: string;
  northTop: string;
  northMid: string;
  northRim: string;
  southRim: string;
  southMid: string;
  southBot: string;
  fieldA: string;
  fieldB: string;
  fieldC: string;
  treeDark: string;
  treeLight: string;
  treeCrown: string;
  treeStyle: 'acacia' | 'banyan' | 'coconut' | 'mustard' | 'paddy';
  waterBand?: string;
  rockColor: string;
  hutRoof: string;
}

export const BIOME_PALETTES: Record<BiomeKind, BiomePalette> = {
  deccan: {
    backdrop: '#7d8a50',
    northTop: '#8ba064',
    northMid: '#9eb06e',
    northRim: '#c7a974',
    southRim: '#c2a470',
    southMid: '#91a562',
    southBot: '#6d8249',
    fieldA: 'rgba(212,182,118,0.40)',
    fieldB: 'rgba(104,138,70,0.36)',
    fieldC: 'rgba(146,164,86,0.34)',
    treeDark: '#4f7c46',
    treeLight: '#68914b',
    treeCrown: 'rgba(192,216,122,0.48)',
    treeStyle: 'acacia',
    rockColor: '#a89a87',
    hutRoof: '#b95b3c',
  },
  ghats: {
    backdrop: '#4e754a',
    northTop: '#4e7b52',
    northMid: '#64935e',
    northRim: '#9d936c',
    southRim: '#968b66',
    southMid: '#568452',
    southBot: '#3d633e',
    fieldA: 'rgba(72,126,74,0.46)',
    fieldB: 'rgba(98,148,84,0.40)',
    fieldC: 'rgba(168,186,112,0.32)',
    treeDark: '#2f613b',
    treeLight: '#457a49',
    treeCrown: 'rgba(154,198,116,0.46)',
    treeStyle: 'banyan',
    rockColor: '#7a7772',
    hutRoof: '#a64d32',
  },
  coast: {
    backdrop: '#5c8c72',
    northTop: '#4b8f9e',
    northMid: '#69b098',
    northRim: '#e0c994',
    southRim: '#dac28c',
    southMid: '#5fa078',
    southBot: '#3f7c5f',
    fieldA: 'rgba(76,158,154,0.42)',
    fieldB: 'rgba(116,174,108,0.38)',
    fieldC: 'rgba(222,202,148,0.38)',
    treeDark: '#2e6e48',
    treeLight: '#468c5a',
    treeCrown: 'rgba(174,218,128,0.45)',
    treeStyle: 'coconut',
    waterBand: 'rgba(62,142,164,0.52)',
    rockColor: '#9c9586',
    hutRoof: '#c25e38',
  },
  delta: {
    backdrop: '#648f56',
    northTop: '#6b9d68',
    northMid: '#86b56e',
    northRim: '#bfa972',
    southRim: '#b8a26c',
    southMid: '#76a862',
    southBot: '#508048',
    fieldA: 'rgba(128,182,92,0.42)',
    fieldB: 'rgba(78,148,142,0.32)',
    fieldC: 'rgba(172,200,104,0.36)',
    treeDark: '#3c7344',
    treeLight: '#589152',
    treeCrown: 'rgba(196,226,130,0.48)',
    treeStyle: 'paddy',
    waterBand: 'rgba(84,158,162,0.34)',
    rockColor: '#9a9284',
    hutRoof: '#bc5a39',
  },
  plains: {
    backdrop: '#989a4e',
    northTop: '#c4b852',
    northMid: '#b5b85c',
    northRim: '#cfb074',
    southRim: '#c8a86e',
    southMid: '#9eb058',
    southBot: '#7c8e42',
    fieldA: 'rgba(232,200,72,0.45)',
    fieldB: 'rgba(138,168,74,0.36)',
    fieldC: 'rgba(218,176,92,0.36)',
    treeDark: '#51793e',
    treeLight: '#6c9248',
    treeCrown: 'rgba(214,224,116,0.48)',
    treeStyle: 'mustard',
    rockColor: '#b0a084',
    hutRoof: '#b86239',
  },
  river: {
    backdrop: '#5c8c78',
    northTop: '#5697a8',
    northMid: '#77ad8e',
    northRim: '#c9b482',
    southRim: '#c2ad7c',
    southMid: '#6ba074',
    southBot: '#4a7a5c',
    fieldA: 'rgba(74,152,172,0.45)',
    fieldB: 'rgba(110,162,92,0.38)',
    fieldC: 'rgba(182,196,120,0.32)',
    treeDark: '#366e46',
    treeLight: '#508a52',
    treeCrown: 'rgba(176,216,128,0.46)',
    treeStyle: 'banyan',
    waterBand: 'rgba(66,144,174,0.48)',
    rockColor: '#8d8c86',
    hutRoof: '#b35536',
  },
};

export interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

export interface SteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  tint?: string;
}

export interface BirdFlock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  count: number;
  scale: number;
  flapPhase: number;
  side: 'north' | 'south';
}

export interface DartingSparrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  flap: number;
}

export interface CloudShadow {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
}

export interface AtmosphereState {
  dustMotes: DustMote[];
  steamPuffs: SteamPuff[];
  flocks: BirdFlock[];
  sparrows: DartingSparrow[];
  clouds: CloudShadow[];
  steamTimer: number;
  sparrowTimer: number;
}

const INK = '#33241a';

/** Parallax layers move slower than the train: hills 0.35x, fields 0.92x,
 *  poles 1.15x (foreground). Pure so tests can pin the depth ordering. */
export function parallaxOffset(scroll: number, factor: number): number {
  return scroll * factor;
}

/** Lower-quadrant semaphore: horizontal arm + red lamp while halted at a
 *  station, arm raised 45 degrees + green lamp when running clear. */
export function semaphoreAspect(haltActive: boolean): 'stop' | 'clear' {
  return haltActive ? 'stop' : 'clear';
}

function hash(i: number, salt = 0): number {
  let n = Math.imul(i | 0, 374761393) + Math.imul(salt | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function createAtmosphereState(): AtmosphereState {
  const xMin = COACHES[0].x0;
  const xMax = COACHES[COACHES.length - 1].x1;
  const span = xMax - xMin;

  const dustMotes: DustMote[] = Array.from({ length: 44 }, (_, i) => ({
    x: xMin + 60 + Math.random() * (span - 120),
    y: 158 + Math.random() * 310,
    vx: 10 + Math.random() * 14,
    vy: (Math.random() - 0.5) * 6,
    r: 1.2 + Math.random() * 2.2,
    alpha: 0.18 + Math.random() * 0.42,
    phase: i * 0.7,
  }));

  // Flocks live INSIDE the visible exterior strips (north y<116, south
  // y>578), clear of the DOM HUD bands — never above/below the viewport.
  const flocks: BirdFlock[] = [
    { x: 900, y: 64, vx: 96, vy: 2, count: 7, scale: 1.15, flapPhase: 0.2, side: 'north' },
    { x: 2400, y: 88, vx: 84, vy: -1.5, count: 6, scale: 1.0, flapPhase: 1.7, side: 'north' },
    { x: 3500, y: 622, vx: -92, vy: 1.2, count: 8, scale: 1.25, flapPhase: 3.1, side: 'south' },
    { x: 1600, y: 652, vx: 78, vy: -2, count: 6, scale: 1.0, flapPhase: 4.5, side: 'south' },
  ];

  const clouds: CloudShadow[] = [
    { x: 400, y: 120, rx: 280, ry: 130, speed: 18, alpha: 0.085 },
    { x: 1850, y: 380, rx: 360, ry: 160, speed: 14, alpha: 0.075 },
    { x: 3100, y: 210, rx: 310, ry: 140, speed: 21, alpha: 0.08 },
    { x: 4100, y: 540, rx: 290, ry: 135, speed: 16, alpha: 0.07 },
  ];

  return {
    dustMotes,
    steamPuffs: [],
    flocks,
    sparrows: [],
    clouds,
    steamTimer: 0,
    sparrowTimer: 2.2,
  };
}

export function stepAtmosphere(
  atm: AtmosphereState,
  dt: number,
  t: number,
  hawker: { x: number; y: number; dir: number },
  haltActive: boolean,
): void {
  const xMin = COACHES[0].x0;
  const xMax = COACHES[COACHES.length - 1].x1;
  const pcX0 = COACHES[4].x0;

  // Steam wisps from Chai Wallah kettle, Pantry samovar, cook pan & platform chai stall
  atm.steamTimer += dt;
  if (atm.steamTimer > 0.12) {
    atm.steamTimer = 0;
    // Chai Wallah brass kettle
    atm.steamPuffs.push({
      x: hawker.x + hawker.dir * 38 + (Math.random() - 0.5) * 4,
      y: hawker.y - 34,
      vx: -14 + Math.random() * 6,
      vy: -25 - Math.random() * 14,
      r: 4 + Math.random() * 3,
      alpha: 0.58,
    });
    // Pantry Car giant brass samovar
    atm.steamPuffs.push({
      x: pcX0 + 180 + 92 + (Math.random() - 0.5) * 14,
      y: WORLD.floorTop + 82,
      vx: -10 + Math.random() * 10,
      vy: -28 - Math.random() * 14,
      r: 6 + Math.random() * 5,
      alpha: 0.45,
    });
    // Pantry Head Cook wok/pan
    atm.steamPuffs.push({
      x: pcX0 + 480 + (Math.random() - 0.5) * 20,
      y: WORLD.floorTop + 78,
      vx: -8 + Math.random() * 16,
      vy: -22 - Math.random() * 10,
      r: 5 + Math.random() * 4,
      alpha: 0.36,
      tint: 'rgba(255,244,218,',
    });
    // Platform Chai Stall steam when halted
    if (haltActive) {
      atm.steamPuffs.push({
        x: 3860 + (Math.random() - 0.5) * 18,
        y: WORLD.platformTop + 62,
        vx: -8 + Math.random() * 16,
        vy: -26 - Math.random() * 12,
        r: 5 + Math.random() * 4,
        alpha: 0.48,
      });
    }
  }
  for (let i = atm.steamPuffs.length - 1; i >= 0; i--) {
    const s = atm.steamPuffs[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.r += 9.5 * dt;
    s.alpha -= 0.44 * dt;
    if (s.alpha <= 0) atm.steamPuffs.splice(i, 1);
  }

  // Golden floating dust motes inside coach sunbeams
  for (const d of atm.dustMotes) {
    d.x += d.vx * dt;
    d.y += (d.vy + Math.sin(t * 1.4 + d.phase) * 5) * dt;
    if (d.x > xMax) d.x = xMin;
    if (d.y < 148 || d.y > 470) d.vy *= -1;
  }

  // V-formation flocks soaring smoothly across north & south countryside
  for (const fl of atm.flocks) {
    fl.x += fl.vx * dt;
    fl.y += Math.sin(t * 0.7 + fl.flapPhase) * 4 * dt;
    fl.flapPhase += dt * (6.2 + fl.scale * 1.2);
    if (fl.vx > 0 && fl.x > WORLD.width + 260) {
      fl.x = -240;
      fl.y = fl.side === 'north' ? 50 + Math.random() * 42 : WORLD.southTrackTop + 34 + Math.random() * 72;
    } else if (fl.vx < 0 && fl.x < -260) {
      fl.x = WORLD.width + 240;
      fl.y = fl.side === 'north' ? 50 + Math.random() * 42 : WORLD.southTrackTop + 34 + Math.random() * 72;
    }
  }

  // Occasional sparrows darting off overhead wires when train rushes past
  if (!haltActive) {
    atm.sparrowTimer -= dt;
    if (atm.sparrowTimer <= 0) {
      atm.sparrowTimer = 2.6 + Math.random() * 3.8;
      const baseX = xMin + Math.random() * (xMax - xMin);
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        atm.sparrows.push({
          x: baseX + (Math.random() - 0.5) * 40,
          y: WORLD.northTrackBottom - 62 + (Math.random() - 0.5) * 14,
          vx: -110 - Math.random() * 90,
          vy: -36 - Math.random() * 44,
          life: 0,
          maxLife: 1.5 + Math.random() * 1.1,
          flap: Math.random() * Math.PI * 2,
        });
      }
    }
  }
  for (let i = atm.sparrows.length - 1; i >= 0; i--) {
    const sp = atm.sparrows[i];
    sp.life += dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy -= 14 * dt;
    sp.flap += dt * 18;
    if (sp.life >= sp.maxLife) atm.sparrows.splice(i, 1);
  }

  // Drifting golden-hour clouds
  for (const c of atm.clouds) {
    c.x += c.speed * dt;
    if (c.x - c.rx > WORLD.width + 200) {
      c.x = -c.rx - 180;
    }
  }
}

export function drawOutsideLandscape(
  ctx: CanvasRenderingContext2D,
  visX0: number,
  visX1: number,
  scroll: number,
  t: number,
  biomeKind: BiomeKind,
  ballastPattern: CanvasPattern | null,
  showSouthBand: boolean,
): void {
  const pal = BIOME_PALETTES[biomeKind] || BIOME_PALETTES.deccan;
  const x0 = Math.floor(visX0 - 400);
  const x1 = Math.ceil(visX1 + 400);

  const drawBand = (yStart: number, yEnd: number, side: 'north' | 'south') => {
    const grad = ctx.createLinearGradient(0, yStart, 0, yEnd);
    if (side === 'north') {
      grad.addColorStop(0, pal.northTop);
      grad.addColorStop(0.55, pal.northMid);
      grad.addColorStop(1, pal.northRim);
    } else {
      grad.addColorStop(0, pal.southRim);
      grad.addColorStop(0.35, pal.southMid);
      grad.addColorStop(1, pal.southBot);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x0, yStart, x1 - x0, yEnd - yStart);

    // Far parallax hills + tree line on the outer edge of each band,
    // scrolling at 0.35x so depth reads against the 0.92x fields and
    // 1.15x foreground poles. Clipped to the band; deterministic humps.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, yStart, x1 - x0, yEnd - yStart);
    ctx.clip();
    const hillOff = parallaxOffset(scroll, 0.35);
    const hillPitch = 460;
    const h0 = Math.floor((x0 + hillOff) / hillPitch) - 1;
    const h1 = Math.ceil((x1 + hillOff) / hillPitch) + 1;
    for (let i = h0; i <= h1; i++) {
      const hx = i * hillPitch - hillOff;
      const hr = 150 + hash(i, side === 'north' ? 307 : 311) * 130;
      const hy = side === 'north' ? yStart - hr * 0.42 : yEnd + hr * 0.42;
      ctx.fillStyle = side === 'north' ? 'rgba(62,94,58,0.38)' : 'rgba(52,84,50,0.34)';
      ctx.beginPath();
      ctx.ellipse(hx + hillPitch / 2, hy, hr, hr * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,200,0.16)';
      ctx.beginPath();
      ctx.ellipse(hx + hillPitch / 2 - hr * 0.3, hy - hr * 0.18, hr * 0.42, hr * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tree-line scallops riding the hill foot, 0.55x
    const tlOff = parallaxOffset(scroll, 0.55);
    const tlPitch = 64;
    const t0 = Math.floor((x0 + tlOff) / tlPitch) - 1;
    const t1 = Math.ceil((x1 + tlOff) / tlPitch) + 1;
    ctx.fillStyle = pal.treeDark;
    for (let i = t0; i <= t1; i++) {
      if (hash(i, side === 'north' ? 401 : 409) < 0.3) continue;
      const tx = i * tlPitch - tlOff;
      const ty = side === 'north' ? yStart + 16 + hash(i, 419) * 12 : yEnd - 16 - hash(i, 421) * 12;
      const tr = 13 + hash(i, 431) * 10;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.arc(tx + tr * 0.8, ty + 3, tr * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Optional glistening river / coast backwater ribbon
    if (pal.waterBand) {
      const wy = side === 'north' ? yStart + 4 : yEnd - 72;
      const wh = 48;
      ctx.fillStyle = pal.waterBand;
      ctx.fillRect(x0, wy, x1 - x0, wh);
      ctx.strokeStyle = 'rgba(255,252,235,0.28)';
      ctx.lineWidth = 2;
      for (let wx = Math.floor((x0 + scroll * 0.5) / 140) * 140 - scroll * 0.5; wx < x1; wx += 140) {
        ctx.beginPath();
        ctx.moveTo(wx, wy + 18 + Math.sin(t * 2 + wx * 0.01) * 4);
        ctx.lineTo(wx + 44, wy + 18 + Math.sin(t * 2 + wx * 0.01) * 4);
        ctx.stroke();
      }
    }

    // Patchwork fields, trees, huts, hay bales, grazing silhouettes, wildflowers
    const tileW = 240;
    const off = scroll * 0.92;
    const i0 = Math.floor((x0 + off) / tileW) - 1;
    const i1 = Math.ceil((x1 + off) / tileW) + 1;
    for (let i = i0; i <= i1; i++) {
      const sx = i * tileW - off;
      const r = hash(i, side === 'north' ? 11 : 29);
      const h = yEnd - yStart;
      ctx.fillStyle = r < 0.35 ? pal.fieldA : (r < 0.7 ? pal.fieldB : pal.fieldC);
      rr(ctx, sx + 8, yStart + (side === 'north' ? 6 : 26), tileW - 18, Math.max(20, h - 38), 8);
      ctx.fill();

      // Occasional wildflower tufts
      if (hash(i, side === 'north' ? 41 : 43) > 0.45) {
        const fx = sx + 28 + hash(i, 47) * 170;
        const fy = side === 'north' ? yStart + 36 + hash(i, 49) * 24 : yStart + 68 + hash(i, 51) * 54;
        const wfCol = biomeKind === 'plains' ? '#f7d94a' : '#f7d3a2';
        ctx.fillStyle = wfCol;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(fx + k * 6 - 9, fy + (k % 2 ? 4 : -2), 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Occasional village terracotta hut (small storybook overhead roof)
      if (hash(i, side === 'north' ? 61 : 67) > 0.82) {
        const hx = sx + 60 + hash(i, 71) * 100;
        const hy = side === 'north' ? yStart + 18 : yEnd - 86;
        ctx.fillStyle = 'rgba(30,22,14,0.22)';
        rr(ctx, hx + 5, hy + 5, 42, 30, 4);
        ctx.fill();
        ctx.fillStyle = pal.hutRoof;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        rr(ctx, hx, hy, 42, 30, 4);
        ctx.fill();
        ctx.stroke();
        // Ridge beam
        ctx.strokeStyle = 'rgba(255,236,196,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx + 3, hy + 15);
        ctx.lineTo(hx + 39, hy + 15);
        ctx.stroke();
      } else if (hash(i, side === 'north' ? 73 : 79) > 0.72) {
        // Stacked golden hay bales
        const bx = sx + 120 + hash(i, 83) * 60;
        const by = side === 'north' ? yStart + 34 : yEnd - 72;
        ctx.fillStyle = '#d4aa4c';
        ctx.strokeStyle = 'rgba(51,36,26,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
        ctx.arc(bx + 11, by + 3, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Occasional distant grazing cow/buffalo silhouette
      if (hash(i, side === 'north' ? 89 : 97) > 0.84) {
        const gx = sx + 55 + hash(i, 103) * 120;
        const gy = side === 'north' ? yStart + 28 : yEnd - 96;
        ctx.fillStyle = 'rgba(58,48,38,0.46)';
        ctx.beginPath();
        ctx.ellipse(gx, gy, 7.5, 4, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(gx + 7, gy - 1, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Boulder / stone patch
      if (hash(i, side === 'north' ? 7 : 53) > 0.65) {
        const bx = sx + 50 + hash(i, 3) * 140;
        const by = side === 'north' ? yStart + 26 + hash(i, 4) * 32 : yStart + 62 + hash(i, 5) * 44;
        ctx.fillStyle = pal.rockColor;
        ctx.strokeStyle = 'rgba(51,36,26,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(bx, by, 13 + hash(i, 9) * 11, 8 + hash(i, 10) * 6, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Biome-specific top-down tree canopy
      const treeProb = hash(i, side === 'north' ? 101 : 202);
      if (treeProb > 0.28) {
        const tx = sx + 30 + hash(i, 17) * 180;
        const ty = side === 'north' ? yStart + 28 + hash(i, 19) * 28 : yEnd - 44 - hash(i, 23) * 32;
        const rad = 18 + hash(i, 31) * 14;
        const sway = Math.sin(t * 2.3 + i) * 1.6;
        ctx.fillStyle = 'rgba(34,46,24,0.22)';
        ctx.beginPath();
        ctx.ellipse(tx + 8, ty + 6, rad * 1.05, rad * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();

        if (pal.treeStyle === 'coconut') {
          // Starburst coconut palm fronds from above!
          ctx.save();
          ctx.translate(tx + sway, ty);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          for (let f = 0; f < 7; f++) {
            const ang = (f * Math.PI * 2) / 7 + (i % 3) * 0.3;
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = f % 2 === 0 ? pal.treeDark : pal.treeLight;
            ctx.beginPath();
            ctx.ellipse(rad * 0.56, 0, rad * 0.62, rad * 0.19, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = '#5c3c22';
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = treeProb > 0.72 ? pal.treeDark : pal.treeLight;
          ctx.strokeStyle = 'rgba(42,32,20,0.62)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + sway, ty, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pal.treeCrown;
          ctx.beginPath();
          ctx.arc(tx + sway - rad * 0.26, ty - rad * 0.24, rad * 0.46, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Yellow/black distance mileposts streaking along north shoulder
    if (side === 'north') {
      const mpPitch = 820;
      const mpOff = scroll * 1.0;
      const m0 = Math.floor((x0 + mpOff) / mpPitch) - 1;
      const m1 = Math.ceil((x1 + mpOff) / mpPitch) + 1;
      for (let m = m0; m <= m1; m++) {
        const mx = m * mpPitch - mpOff;
        const my = WORLD.northTrackBottom - 56;
        ctx.fillStyle = '#f2c230';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        rr(ctx, mx, my, 18, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 7.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(Math.abs(m * 2 + 12)), mx + 9, my + 7);
      }
    }
  };

  drawBand(-220, WORLD.northTrackBottom, 'north');
  if (showSouthBand) {
    drawBand(WORLD.southTrackTop, WORLD.height + 240, 'south');
  }

  // Ballast beds
  ctx.save();
  ctx.translate(-(scroll % 128), 0);
  if (ballastPattern) {
    ctx.fillStyle = ballastPattern;
    ctx.fillRect(x0 - 128, WORLD.northTrackBottom - 46, x1 - x0 + 384, 54);
    if (showSouthBand) {
      ctx.fillRect(x0 - 128, WORLD.southTrackTop - 6, x1 - x0 + 384, 58);
    }
  }
  ctx.restore();

  // Embankment ink divider lines
  ctx.strokeStyle = 'rgba(51,36,26,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, WORLD.northTrackBottom - 46);
  ctx.lineTo(x1, WORLD.northTrackBottom - 46);
  if (showSouthBand) {
    ctx.moveTo(x0, WORLD.southTrackTop + 52);
    ctx.lineTo(x1, WORLD.southTrackTop + 52);
  }
  ctx.stroke();

  // Ballast shoulder: sunlit crest + shaded toe on each bed so the track
  // sits on a raised embankment instead of a flat gravel rectangle.
  const shoulder = (bedTop: number) => {
    ctx.fillStyle = 'rgba(255,244,214,0.20)';
    ctx.fillRect(x0, bedTop, x1 - x0, 5);
    ctx.fillStyle = 'rgba(34,26,18,0.24)';
    ctx.fillRect(x0, bedTop + 47, x1 - x0, 7);
    ctx.fillStyle = 'rgba(34,26,18,0.14)';
    ctx.fillRect(x0, bedTop + 42, x1 - x0, 5);
  };
  shoulder(WORLD.northTrackBottom - 46);
  if (showSouthBand) shoulder(WORLD.southTrackTop - 6);

  // Sleepers (concrete/wood ties) with end grain, chair plates under each
  // rail, and grass tufts colonising the cess between ties.
  const sleeperPitch = 34;
  const sOff = scroll % sleeperPitch;
  const sx0 = Math.floor((x0 + sOff) / sleeperPitch) * sleeperPitch - sOff;
  const drawSleeperRow = (topY: number, railYs: number[]) => {
    for (let x = sx0; x <= x1; x += sleeperPitch) {
      const idx = Math.round((x + scroll) / sleeperPitch);
      ctx.fillStyle = idx % 2 ? '#5f4a38' : '#53402f';
      ctx.strokeStyle = 'rgba(34,24,16,0.5)';
      ctx.lineWidth = 1;
      rr(ctx, x, topY, 11, 44, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,238,200,0.18)';
      ctx.fillRect(x + 1.5, topY + 2, 3, 40);
      // Rail chair plates + clips
      ctx.fillStyle = '#3a4046';
      for (const ry of railYs) ctx.fillRect(x - 1.5, ry - 4, 14, 8);
      // Grass tuft in the cess, deterministic per sleeper
      if (hash(idx, 503) > 0.55) {
        const gx = x + 16 + hash(idx, 509) * 10;
        const gy = topY + 6 + hash(idx, 521) * 32;
        ctx.strokeStyle = pal.treeLight;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const lean of [-4, 0, 4]) {
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + lean, gy - 6, gx + lean * 1.7, gy - 9);
        }
        ctx.stroke();
      }
    }
  };
  drawSleeperRow(WORLD.northTrackBottom - 40, [WORLD.northTrackBottom - 31, WORLD.northTrackBottom - 9]);
  if (showSouthBand) {
    drawSleeperRow(WORLD.southTrackTop - 2, [WORLD.southTrackTop + 9, WORLD.southTrackTop + 31]);
  }

  // Gleaming steel rails
  const drawRail = (ry: number) => {
    ctx.fillStyle = '#4e555c';
    ctx.fillRect(x0, ry - 2, x1 - x0, 5);
    ctx.fillStyle = '#cfd5db';
    ctx.fillRect(x0, ry - 1, x1 - x0, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(x0, ry - 1, x1 - x0, 0.8);
    ctx.fillStyle = 'rgba(120,72,40,0.35)'; // rust bloom on the rail foot
    ctx.fillRect(x0, ry + 2, x1 - x0, 1.2);
  };
  drawRail(WORLD.northTrackBottom - 31);
  drawRail(WORLD.northTrackBottom - 9);
  if (showSouthBand) {
    drawRail(WORLD.southTrackTop + 9);
    drawRail(WORLD.southTrackTop + 31);
  }
}

export function drawClouds(ctx: CanvasRenderingContext2D, clouds: CloudShadow[]): void {
  ctx.save();
  for (const c of clouds) {
    const grad = ctx.createRadialGradient(c.x, c.y, c.rx * 0.2, c.x, c.y, c.rx);
    grad.addColorStop(0, `rgba(28,34,22,${c.alpha})`);
    grad.addColorStop(1, 'rgba(28,34,22,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface VisibleCrow {
  x: number; y: number; scale: number; flap: number; dir: 1 | -1; side: 'north' | 'south';
}

/** Generated crow sprite (Aditya green-screen sheet, chroma-keyed). Lazy: first draw loads it, never preloaded. */
export const CROW_SPRITE_SRC = '/images/ui/crow.webp';
export const CROW_ASPECT = 320 / 290; // h/w of trimmed sprite
let crowSprite: HTMLImageElement | null = null;
let crowSpriteReady = false;
function loadCrowSprite(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!crowSprite) {
    crowSprite = new Image();
    crowSprite.decoding = 'async';
    crowSprite.onload = () => { crowSpriteReady = true; };
    crowSprite.src = CROW_SPRITE_SRC;
  }
  return crowSpriteReady ? crowSprite : null;
}
/** Display width for a crow at scale 1; height follows sprite aspect. */
export const crowWidth = (scale: number): number => 40 * scale;
export const crowHeight = (scale: number): number => crowWidth(scale) * CROW_ASPECT;

export interface CrowBand { top: number; bottom: number; centerY: number }
export interface CoachScreenRect { top: number; bottom: number }

/**
 * Strictly-outside-coach bands, screen-space: north = sky between HUD
 * (objective pill ~44px) and coach roofline; south = grass between coach
 * bottom and dock/phrase overlays (~52px). A band with no room for the
 * sprite (close zoom / short viewport) is null — crows never fly over
 * berths, bubbles or pills to stay visible.
 */
export function crowSafeBands(
  vpH: number, coach?: CoachScreenRect,
): { north: CrowBand | null; south: CrowBand | null } {
  const hudBottom = 46;
  const dockTop = vpH - 56;
  const coachTop = coach ? coach.top : vpH * 0.16;
  const coachBottom = coach ? coach.bottom : vpH * 0.84;
  const band = (top: number, bottom: number): CrowBand | null =>
    bottom - top >= 26 ? { top, bottom, centerY: (top + bottom) / 2 } : null;
  return {
    north: band(hudBottom, Math.min(coachTop - 4, dockTop)),
    south: band(Math.max(coachBottom + 4, hudBottom), dockTop),
  };
}

/**
 * Crows pacing the moving train, SCREEN-space, continuous travel: each crow
 * crosses the full width and wraps (north flies right, south flies left),
 * so motion is unmistakable within 4s. Scale shrinks to fit its band height.
 */
export function screenCrowPositions(
  vpW: number, vpH: number, trainScroll: number, t: number, coach?: CoachScreenRect,
): VisibleCrow[] {
  const bands = crowSafeBands(vpH, coach);
  const perSide = Math.max(3, Math.min(6, Math.floor(vpW / 400)));
  const baseScale = vpW < 520 ? 1.05 : 1.3; // ~42-52px wide sprite
  const crows: VisibleCrow[] = [];
  for (const [side, dir] of [['north', 1], ['south', -1]] as const) {
    const b = bands[side];
    if (!b) continue;
    const bandH = b.bottom - b.top;
    for (let i = 0; i < perSide; i++) {
      const scale = Math.min(baseScale * (0.9 + (i % 3) * 0.1), (bandH - 6) / crowHeight(1));
      const w = crowWidth(scale);
      const span = vpW + w * 2;
      const speed = (side === 'north' ? 68 : 58) + (i % 3) * 9; // px/s, visible in 4s
      const raw = (i / perSide) * span + dir * (t * speed + trainScroll * 0.02) + i * 37;
      const x = (((raw % span) + span) % span) - w;
      const bobAmp = Math.max(0, Math.min(5, (bandH - crowHeight(scale)) / 2 - 1));
      crows.push({
        x,
        y: b.centerY + Math.sin(t * 2.2 + i * 1.9 + (side === 'south' ? 1.7 : 0)) * bobAmp,
        scale,
        flap: Math.sin(t * 10 + i * 1.35 + (side === 'south' ? 2 : 0)),
        dir: dir as 1 | -1,
        side,
      });
    }
  }
  return crows;
}

/**
 * One crow = generated sprite, flap faked by scaleY squash + rotation bob,
 * flipped to flight direction (sprite faces right). While the lazy sprite
 * loads (or if it fails) nothing is drawn — no code silhouette.
 */
export function drawCrow(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  scale: number, flap: number, dir: 1 | -1, alpha = 1,
): void {
  const img = loadCrowSprite();
  if (!img) return;
  const w = crowWidth(scale);
  const h = crowHeight(scale);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(dir * flap * 0.07 + Math.sin(flap * Math.PI) * 0.03); // rotation bob
  ctx.scale(dir, 0.78 + 0.22 * Math.abs(flap)); // flap squash
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

export function drawScreenCrows(
  ctx: CanvasRenderingContext2D,
  vpW: number, vpH: number, trainScroll: number, t: number, haltActive: boolean,
  camera?: { y: number; zoom: number },
): void {
  if (haltActive) return; // pacing crows belong to the moving train
  // Coach roofline/bottom in screen space from world walls + camera.
  const coach: CoachScreenRect | undefined = camera
    ? {
        top: vpH / 2 + (WORLD.northWallTop - camera.y) * camera.zoom,
        bottom: vpH / 2 + (WORLD.southWallBottom - camera.y) * camera.zoom,
      }
    : undefined;
  for (const crow of screenCrowPositions(vpW, vpH, trainScroll, t, coach)) {
    drawCrow(ctx, crow.x, crow.y, crow.scale, crow.flap, crow.dir, 0.97);
  }
}

export function drawBirds(ctx: CanvasRenderingContext2D, flocks: BirdFlock[], sparrows: DartingSparrow[]): void {
  // Crows/birds pacing the moving train are CORRECT and stay: layered
  // parallax flocks (far echo layer smaller/fainter), crow bodies with
  // fan tails and fingered wingtips on the big flock, soft ground shadows.
  ctx.save();
  for (const fl of flocks) {
    const dir = fl.vx >= 0 ? 1 : -1;
    const isCrow = fl.count >= 7; // the big south flock reads as crows
    for (const layer of [0, 1] as const) {
      const lScale = layer === 0 ? 0.62 : 1;
      const lAlpha = layer === 0 ? 0.38 : 1;
      const lOffX = layer === 0 ? -dir * 90 : 0;
      const lOffY = layer === 0 ? -34 : 0;
      for (let i = 0; i < fl.count; i++) {
        const side = i === 0 ? 0 : (i % 2 === 0 ? -1 : 1);
        const rank = Math.ceil(i / 2);
        const bx = fl.x + lOffX - dir * rank * 18 * fl.scale * lScale;
        const by = fl.y + lOffY + side * rank * 11 * fl.scale * lScale
          + Math.sin(fl.flapPhase * 0.5 + i) * 1.6;
        const wing = Math.sin(fl.flapPhase + i * 0.7) * 5.2 * fl.scale * lScale;
        const sz = 12 * fl.scale * lScale;

        if (layer === 1) {
          ctx.strokeStyle = 'rgba(26,22,16,0.18)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx + 18 - sz, by + 22 + wing * 0.6);
          ctx.quadraticCurveTo(bx + 18, by + 20, bx + 18 + sz, by + 22 + wing * 0.6);
          ctx.stroke();
        }

        ctx.globalAlpha = lAlpha;
        ctx.strokeStyle = isCrow ? '#241d18' : '#2d2219';
        ctx.lineWidth = 3.0 * fl.scale * lScale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx - sz, by + wing);
        ctx.quadraticCurveTo(bx - sz * 0.35, by - 3 * fl.scale * lScale, bx, by);
        ctx.quadraticCurveTo(bx + sz * 0.35, by - 3 * fl.scale * lScale, bx + sz, by + wing);
        ctx.stroke();
        if (isCrow) {
          // Body + fan tail + fingered primary feathers at the wingtips
          ctx.fillStyle = '#241d18';
          ctx.beginPath();
          ctx.ellipse(bx, by + 0.5, sz * 0.42, sz * 0.2, dir * 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(bx - dir * sz * 0.35, by);
          ctx.lineTo(bx - dir * sz * 0.95, by - sz * 0.28);
          ctx.lineTo(bx - dir * sz * 0.95, by + sz * 0.34);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 1.1 * fl.scale * lScale;
          ctx.beginPath();
          for (const tip of [-1, 1] as const) {
            for (const f of [-0.16, 0, 0.16]) {
              ctx.moveTo(bx + tip * sz, by + wing);
              ctx.lineTo(bx + tip * sz * 1.22, by + wing + f * sz * 2.2);
            }
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // Darting sparrows startled off overhead wires
  for (const sp of sparrows) {
    const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
    const wing = Math.sin(sp.flap) * 4;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(sp.x - 5, sp.y + wing);
    ctx.lineTo(sp.x, sp.y);
    ctx.lineTo(sp.x + 5, sp.y + wing);
    ctx.stroke();
    ctx.fillStyle = '#6b4c30';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + 0.6, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPassingPolesAndWires(
  ctx: CanvasRenderingContext2D,
  visX0: number,
  visX1: number,
  scroll: number,
  t: number,
  haltActive: boolean,
): void {
  const pitch = 520;
  const off = scroll * 1.15;
  const i0 = Math.floor((visX0 + off) / pitch) - 1;
  const i1 = Math.ceil((visX1 + off) / pitch) + 1;

  ctx.save();
  // Catenary wires with real sag between masts (two contact wires),
  // instead of one ruler-straight line.
  for (const wy of [WORLD.northTrackBottom - 62, WORLD.northTrackBottom - 56]) {
    ctx.strokeStyle = 'rgba(40,46,52,0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = i0 - 1; i <= i1; i++) {
      const px = i * pitch - off;
      const nx = (i + 1) * pitch - off;
      ctx.moveTo(px + 4, wy);
      ctx.quadraticCurveTo((px + nx) / 2, wy + 7, nx + 4, wy);
    }
    ctx.stroke();
  }

  for (let i = i0; i <= i1; i++) {
    const px = i * pitch - off;
    ctx.fillStyle = '#4a5258';
    ctx.fillRect(px, WORLD.northTrackBottom - 70, 8, 28);
    // Red/cream warning stripes
    ctx.fillStyle = '#d94f2b';
    ctx.fillRect(px - 2, WORLD.northTrackBottom - 46, 12, 6);
    ctx.fillStyle = '#f2ead8';
    ctx.fillRect(px - 2, WORLD.northTrackBottom - 40, 12, 3);
    // Mast shadow streaking across ballast
    ctx.fillStyle = 'rgba(20,16,10,0.18)';
    ctx.fillRect(px + 8, WORLD.northTrackBottom - 44, 18, 44);
    // Crossarm + porcelain insulators + registration dropper to the wire
    ctx.fillStyle = '#3d454c';
    ctx.fillRect(px - 16, WORLD.northTrackBottom - 72, 40, 4);
    ctx.strokeStyle = 'rgba(40,46,52,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 4, WORLD.northTrackBottom - 68);
    ctx.lineTo(px + 22, WORLD.northTrackBottom - 60);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    for (const ix of [px - 12, px + 4, px + 20]) {
      ctx.beginPath();
      ctx.arc(ix, WORLD.northTrackBottom - 74, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Lower-quadrant semaphore every third mast: red arm horizontal at a
    // halt, raised green when running clear — the exterior tells the
    // same stopped/moving story as the platform crowd gate.
    if (((i % 3) + 3) % 3 === 0) {
      const sx = px + 34;
      const baseY = WORLD.northTrackBottom - 40;
      const topY = baseY - 52;
      ctx.strokeStyle = '#e8e2d4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.lineTo(sx, topY);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx - 2, baseY);
      ctx.lineTo(sx - 2, topY);
      ctx.moveTo(sx + 2, baseY);
      ctx.lineTo(sx + 2, topY);
      ctx.stroke();
      // Ladder rungs + finial
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let ry = baseY - 8; ry > topY + 10; ry -= 9) {
        ctx.moveTo(sx - 4, ry);
        ctx.lineTo(sx + 4, ry);
      }
      ctx.stroke();
      ctx.fillStyle = '#c9432b';
      ctx.beginPath();
      ctx.arc(sx, topY - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const aspect = semaphoreAspect(haltActive);
      const armAng = aspect === 'stop' ? 0 : -Math.PI / 4;
      ctx.save();
      ctx.translate(sx, topY + 8);
      ctx.rotate(armAng);
      ctx.fillStyle = '#c9302c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      rr(ctx, 0, -4, 34, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fdf8ec';
      ctx.fillRect(20, -4, 7, 8);
      ctx.restore();
      // Spectacle lamp: red at halt, green when clear
      const lampCol = aspect === 'stop' ? '#ff4f33' : '#2ecc71';
      ctx.fillStyle = 'rgba(20,16,10,0.35)';
      ctx.beginPath();
      ctx.arc(sx, topY + 20, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lampCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, topY + 20, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Occasional blinking level-crossing signal lamp
    if (!haltActive && Math.abs(i) % 5 === 0) {
      const blink = Math.sin(t * 9) > 0;
      ctx.fillStyle = blink ? '#ff4f33' : '#631d14';
      ctx.beginPath();
      ctx.arc(px + 4, WORLD.northTrackBottom - 72, 4, 0, Math.PI * 2);
      ctx.fill();
      if (blink) {
        ctx.fillStyle = 'rgba(255,90,60,0.3)';
        ctx.beginPath();
        ctx.arc(px + 4, WORLD.northTrackBottom - 72, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawSunbeamsAndCurtains(
  ctx: CanvasRenderingContext2D,
  windows: WindowDef[],
  scroll: number,
  t: number,
): void {
  ctx.save();
  for (const w of windows) {
    if (w.side !== 'north') continue;
    const flick = 0.88 + Math.sin(scroll * 0.014 + w.x * 0.01) * 0.12;
    const grad = ctx.createLinearGradient(w.x, WORLD.floorTop, w.x + 88, WORLD.aisleBottom + 40);
    grad.addColorStop(0, `rgba(255,242,190,${0.25 * flick})`);
    grad.addColorStop(0.6, `rgba(255,232,165,${0.12 * flick})`);
    grad.addColorStop(1, 'rgba(255,232,165,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w.x, WORLD.floorTop);
    ctx.lineTo(w.x + w.w, WORLD.floorTop);
    ctx.lineTo(w.x + w.w + 92, WORLD.aisleBottom + 24);
    ctx.lineTo(w.x + 62, WORLD.aisleBottom + 24);
    ctx.closePath();
    ctx.fill();

    // Warm light pool where the shaft lands on the aisle carpet
    const pool = ctx.createRadialGradient(
      w.x + w.w / 2 + 76, WORLD.aisleTop + 46, 6,
      w.x + w.w / 2 + 76, WORLD.aisleTop + 46, 86);
    pool.addColorStop(0, `rgba(255,238,180,${0.20 * flick})`);
    pool.addColorStop(1, 'rgba(255,238,180,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(w.x + w.w / 2 + 76, WORLD.aisleTop + 46, 86, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brass reading lamp beside the window (paintings: little gold sconces),
    // glow breathing gently with the train's sway — parallax vs the shaft.
    const lampX = w.x - 14 + Math.sin(t * 2.1 + w.x * 0.02) * 1.2;
    const lampY = WORLD.floorTop + 16;
    const glow = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 34);
    glow.addColorStop(0, 'rgba(255,214,130,0.50)');
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lampX, lampY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c89a3d';
    ctx.strokeStyle = 'rgba(51,36,26,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lampX - 6, lampY + 4); ctx.lineTo(lampX + 6, lampY + 4);
    ctx.lineTo(lampX + 3, lampY - 5); ctx.lineTo(lampX - 3, lampY - 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(lampX, lampY + 5, 2.4, 0, Math.PI * 2); ctx.fill();

    // Subtle fluttering gathered curtains inside A1 / B2 windows!
    if (w.curtainColor) {
      const flutter = Math.sin(t * 3.1 + w.x * 0.03) * 3.5;
      ctx.fillStyle = w.curtainColor;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(w.x - 4, WORLD.floorTop + 2);
      ctx.quadraticCurveTo(w.x + 12 + flutter, WORLD.floorTop + 16, w.x + 4, WORLD.floorTop + 28);
      ctx.lineTo(w.x - 4, WORLD.floorTop + 28);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w.x + w.w + 4, WORLD.floorTop + 2);
      ctx.quadraticCurveTo(w.x + w.w - 12 + flutter, WORLD.floorTop + 16, w.x + w.w - 4, WORLD.floorTop + 28);
      ctx.lineTo(w.x + w.w + 4, WORLD.floorTop + 28);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function drawFanShadows(ctx: CanvasRenderingContext2D, fans: FanDef[], t: number): void {
  ctx.save();
  for (const f of fans) {
    ctx.save();
    // Shadow lags the fan by the train's sway — cheap parallax depth.
    ctx.translate(f.x + 5 + Math.sin(t * 2.1 + f.phase) * 2, f.y + 7);
    ctx.rotate(t * f.speed + f.phase);
    ctx.fillStyle = 'rgba(42,30,18,0.09)';
    ctx.strokeStyle = 'rgba(42,30,18,0.16)';
    ctx.lineWidth = 1.2;
    for (let b = 0; b < 3; b++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.ellipse(27, 0, 25, 7, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    // Brass hub catches the light even in shadow
    ctx.fillStyle = 'rgba(200,154,61,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,176,0.7)';
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawGossipRipples(ctx: CanvasRenderingContext2D, npcs: NpcPlacement[], t: number): void {
  ctx.save();
  for (const n of npcs) {
    if (!n.chatter) continue;
    const cycle = (t * 0.55 + n.x * 0.0023) % 1;
    if (cycle > 0.65) continue;
    const alpha = (1 - cycle / 0.65) * 0.34;
    const r = 10 + cycle * 28;
    ctx.strokeStyle = `rgba(232,169,28,${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(n.x + (n.side === 'south' ? 0 : 18), n.y - n.h * 0.72, r, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  steamPuffs: SteamPuff[],
  dustMotes: DustMote[],
): void {
  for (const s of steamPuffs) {
    ctx.fillStyle = `${s.tint || 'rgba(255,252,244,'}${(s.alpha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `${s.tint || 'rgba(255,252,244,'}${s.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x - s.r * 0.18, s.y - s.r * 0.22, s.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of dustMotes) {
    ctx.fillStyle = `rgba(255,244,195,${d.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    if (d.r > 2.5) { // big motes catch a four-point twinkle in the shaft
      ctx.strokeStyle = `rgba(255,238,180,${(d.alpha * 0.8).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(d.x - d.r * 2.2, d.y); ctx.lineTo(d.x + d.r * 2.2, d.y);
      ctx.moveTo(d.x, d.y - d.r * 2.2); ctx.lineTo(d.x, d.y + d.r * 2.2);
      ctx.stroke();
    }
  }
}

/**
 * INTERIOR POLISH — painted-coach geometry, floor layer (Lane D).
 *
 * Inspired by the A1/pantry paintings (teal-and-gold diamond aisle carpet,
 * brass sconces, tiffin stacks, samosa tray, cage lamps) but drawn as
 * geometry in world coords: the playable coach is never a static image.
 *
 * HOOK (renderer, floor layer — after drawCoachFloors(), before entities):
 *   import { drawInteriorPolish } from './topdownAtmosphere';
 *   drawInteriorPolish(ctx, visX0, visX1, t);
 * Until that one line lands, the lamp/shaft/fan/particle enrichment above
 * (already called every frame) carries the visible polish.
 */
export function drawInteriorPolish(
  ctx: CanvasRenderingContext2D,
  visX0: number,
  visX1: number,
  t: number,
): void {
  const sway = Math.sin(t * 2.1) * 0.9; // matches renderer body sway
  ctx.save();
  for (const c of COACHES) {
    if (c.x1 < visX0 || c.x0 > visX1) continue;
    const aisleY = WORLD.aisleTop + 8;
    const aisleH = WORLD.aisleBottom - WORLD.aisleTop - 16;

    if (c.floorStyle === 'ac2' || c.floorStyle === 'ac3') {
      // Teal aisle carpet with gold diamond motif, straight from the painting
      ctx.fillStyle = c.floorStyle === 'ac2' ? '#2e5a74' : '#3a6a72';
      rr(ctx, c.x0 + 26, aisleY, c.x1 - c.x0 - 52, aisleH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(227,185,92,0.85)';
      ctx.lineWidth = 2;
      rr(ctx, c.x0 + 30, aisleY + 4, c.x1 - c.x0 - 60, aisleH - 8, 6);
      ctx.stroke();
      ctx.save();
      rr(ctx, c.x0 + 30, aisleY + 4, c.x1 - c.x0 - 60, aisleH - 8, 6);
      ctx.clip();
      const pitch = 44;
      const i0 = Math.max(0, Math.floor((visX0 - c.x0) / pitch));
      const i1 = Math.ceil((Math.min(visX1, c.x1) - c.x0) / pitch);
      for (let i = i0; i <= i1; i++) {
        const cx = c.x0 + 52 + i * pitch;
        for (const rowY of [aisleY + aisleH * 0.28, aisleY + aisleH * 0.72]) {
          const cy = rowY + (i % 2 ? 3 : -3);
          ctx.fillStyle = 'rgba(227,185,92,0.75)';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 9); ctx.lineTo(cx + 7, cy);
          ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 7, cy);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(246,236,217,0.8)';
          ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Travelling sheen: light breathing along the carpet as poles pass
      const sheenX = c.x0 + ((t * 130) % (c.x1 - c.x0 + 240)) - 120;
      const sheen = ctx.createLinearGradient(sheenX - 70, 0, sheenX + 70, 0);
      sheen.addColorStop(0, 'rgba(255,238,180,0)');
      sheen.addColorStop(0.5, 'rgba(255,238,180,0.10)');
      sheen.addColorStop(1, 'rgba(255,238,180,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(c.x0 + 26, aisleY, c.x1 - c.x0 - 52, aisleH);
      ctx.restore();
    } else if (c.floorStyle === 'pantry') {
      drawPantryProps(ctx, c.x0, c.x1, t, sway);
    }

    // Brass wall sconces along the north wall, glow flickering with sway
    for (let x = c.x0 + 120; x < c.x1 - 60; x += 216) {
      if (x < visX0 - 60 || x > visX1 + 60) continue;
      const flick = 0.85 + Math.sin(t * 7 + x * 0.05) * 0.08 + sway * 0.05;
      const g = ctx.createRadialGradient(x, WORLD.floorTop + 12, 2, x, WORLD.floorTop + 12, 42);
      g.addColorStop(0, `rgba(255,214,130,${(0.42 * flick).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, WORLD.floorTop + 12, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c89a3d';
      ctx.strokeStyle = 'rgba(51,36,26,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 7, WORLD.floorTop + 16); ctx.lineTo(x + 7, WORLD.floorTop + 16);
      ctx.lineTo(x + 3.5, WORLD.floorTop + 5); ctx.lineTo(x - 3.5, WORLD.floorTop + 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Luggage + tiffin stack tucked at each coach end (painting props),
    // deterministic per coach so they never jump between frames.
    for (const endX of [c.x0 + 44, c.x1 - 78]) {
      if (endX < visX0 - 60 || endX > visX1 + 60) continue;
      const seed = Math.round(endX);
      const caseCol = ['#8c5a33', '#6e3b2e', '#4c5a68'][seed % 3];
      ctx.fillStyle = 'rgba(30,22,14,0.25)';
      rr(ctx, endX + 3, WORLD.aisleBottom - 26, 34, 22, 4); ctx.fill();
      ctx.fillStyle = caseCol;
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      rr(ctx, endX, WORLD.aisleBottom - 29, 34, 22, 4); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(246,236,217,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(endX + 9, WORLD.aisleBottom - 29); ctx.lineTo(endX + 9, WORLD.aisleBottom - 7);
      ctx.moveTo(endX + 25, WORLD.aisleBottom - 29); ctx.lineTo(endX + 25, WORLD.aisleBottom - 7);
      ctx.stroke();
      // Tiffin stack beside it: three brass tiers + handle
      const tx = endX + 42;
      for (let tier = 0; tier < 3; tier++) {
        ctx.fillStyle = tier % 2 ? '#b98a35' : '#e8c877';
        ctx.strokeStyle = 'rgba(125,85,20,0.8)'; ctx.lineWidth = 1.1;
        rr(ctx, tx, WORLD.aisleBottom - 13 - tier * 7, 17, 7, 3);
        ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = '#7d5514'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(tx + 8.5, WORLD.aisleBottom - 34, 5.5, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Pantry props from the painting: cage lamps, samosa tray, bananas, crates. */
function drawPantryProps(
  ctx: CanvasRenderingContext2D, x0: number, x1: number, t: number, sway: number,
): void {
  // Hanging cage lamps along the north counter, swinging a degree with sway
  for (let x = x0 + 110; x < x1 - 40; x += 190) {
    const swing = Math.sin(t * 2.1 + x * 0.01) * 3 + sway;
    const g = ctx.createRadialGradient(x + swing, WORLD.floorTop + 30, 3, x + swing, WORLD.floorTop + 30, 58);
    g.addColorStop(0, 'rgba(255,220,150,0.45)');
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + swing, WORLD.floorTop + 30, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(51,36,26,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, WORLD.floorTop); ctx.lineTo(x + swing, WORLD.floorTop + 18);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.strokeStyle = '#7d5514';
    rr(ctx, x + swing - 7, WORLD.floorTop + 18, 14, 18, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); // cage bars
    ctx.moveTo(x + swing - 3.5, WORLD.floorTop + 18); ctx.lineTo(x + swing - 3.5, WORLD.floorTop + 36);
    ctx.moveTo(x + swing + 3.5, WORLD.floorTop + 18); ctx.lineTo(x + swing + 3.5, WORLD.floorTop + 36);
    ctx.stroke();
  }
  // Samosa tray on the counter: golden triangles in rows
  const trayX = x0 + 560; const trayY = WORLD.floorTop + 96;
  ctx.fillStyle = '#9aa4ac'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  rr(ctx, trayX, trayY, 92, 40, 5); ctx.fill(); ctx.stroke();
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 5; i++) {
      const sx = trayX + 10 + i * 17 + (r % 2) * 6;
      const sy = trayY + 8 + r * 12;
      ctx.fillStyle = '#d99a3d'; ctx.strokeStyle = 'rgba(125,70,20,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 8); ctx.lineTo(sx + 6, sy - 3); ctx.lineTo(sx + 12, sy + 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // Banana bunch beside the tray
  ctx.strokeStyle = '#e3b93e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(trayX + 112 + i * 5, trayY + 16, 13 - i * 1.5, 0.4, 2.2);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // Steel counter sheen sweeping the north run
  const sheenX = x0 + ((t * 160) % (x1 - x0 + 200)) - 100;
  const sheen = ctx.createLinearGradient(sheenX - 60, 0, sheenX + 60, 0);
  sheen.addColorStop(0, 'rgba(255,252,240,0)');
  sheen.addColorStop(0.5, 'rgba(255,252,240,0.13)');
  sheen.addColorStop(1, 'rgba(255,252,240,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x0 + 30, WORLD.floorTop + 62, x1 - x0 - 60, 66);
}
