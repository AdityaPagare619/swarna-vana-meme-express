/**
 * Offscreen cached procedural Canvas2D textures for tactile hand-painted
 * storybook warmth across all 5 zones (A1 2AC, B2 3AC, S2 Sleeper, PC Pantry,
 * and concrete Station Platform). Zero external requests, zero per-frame cost.
 */

export interface TexturePatterns {
  sleeperFloor: CanvasPattern | null;
  ac2Floor: CanvasPattern | null;
  ac2Carpet: CanvasPattern | null;
  ac3Floor: CanvasPattern | null;
  pantryFloor: CanvasPattern | null;
  washFloor: CanvasPattern | null;
  platformConcrete: CanvasPattern | null;
  tactileYellow: CanvasPattern | null;
  teak: CanvasPattern | null;
  ballast: CanvasPattern | null;
  grassVerge: CanvasPattern | null;
  paperGrain: CanvasPattern | null;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createPatterns(ctx: CanvasRenderingContext2D): TexturePatterns {
  // 1. Sleeper Coach warm terrazzo/speckled linoleum floor
  const sleeperFloor = (() => {
    const c = makeCanvas(96, 96);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(42);
    g.fillStyle = '#ead9bc';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = 'rgba(51,36,26,0.08)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 47, 47);
    g.strokeRect(48.5, 48.5, 47, 47);
    g.strokeRect(48.5, 0.5, 47, 47);
    g.strokeRect(0.5, 48.5, 47, 47);
    const cols = ['rgba(125,85,20,0.12)', 'rgba(255,249,236,0.35)', 'rgba(46,74,99,0.09)', 'rgba(180,106,62,0.11)'];
    for (let i = 0; i < 160; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.arc(rnd() * 96, rnd() * 96, 0.7 + rnd() * 1.4, 0, Math.PI * 2);
      g.fill();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 2. A1 2AC royal cream terrazzo floor
  const ac2Floor = (() => {
    const c = makeCanvas(96, 96);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(201);
    g.fillStyle = '#f2e8d7';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = 'rgba(122,47,62,0.08)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 47, 47);
    g.strokeRect(48.5, 48.5, 47, 47);
    g.strokeRect(48.5, 0.5, 47, 47);
    g.strokeRect(0.5, 48.5, 47, 47);
    const cols = ['rgba(122,47,62,0.1)', 'rgba(227,185,92,0.14)', 'rgba(255,252,245,0.45)'];
    for (let i = 0; i < 120; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.arc(rnd() * 96, rnd() * 96, 0.7 + rnd() * 1.2, 0, Math.PI * 2);
      g.fill();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 3. A1 2AC maroon-speckled plush carpet runner
  const ac2Carpet = (() => {
    const c = makeCanvas(64, 64);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(305);
    g.fillStyle = '#752736';
    g.fillRect(0, 0, 64, 64);
    // Subtle diamond weave motif
    g.strokeStyle = 'rgba(227,185,92,0.22)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(32, 8);
    g.lineTo(56, 32);
    g.lineTo(32, 56);
    g.lineTo(8, 32);
    g.closePath();
    g.stroke();
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,236,196,0.08)' : 'rgba(42,14,20,0.18)';
      g.fillRect(rnd() * 64, rnd() * 64, 2, 2);
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 4. B2 3AC cooler sage-cream terrazzo floor
  const ac3Floor = (() => {
    const c = makeCanvas(96, 96);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(108);
    g.fillStyle = '#e7e8de';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = 'rgba(46,74,99,0.09)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 47, 47);
    g.strokeRect(48.5, 48.5, 47, 47);
    g.strokeRect(48.5, 0.5, 47, 47);
    g.strokeRect(0.5, 48.5, 47, 47);
    const cols = ['rgba(54,101,125,0.12)', 'rgba(255,253,245,0.42)', 'rgba(92,115,96,0.11)'];
    for (let i = 0; i < 150; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.arc(rnd() * 96, rnd() * 96, 0.7 + rnd() * 1.3, 0, Math.PI * 2);
      g.fill();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 5. Pantry Car checkered warm cream & slate galley tile
  const pantryFloor = (() => {
    const c = makeCanvas(64, 64);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(77);
    g.fillStyle = '#e8dfd0';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ccd1ce';
    g.fillRect(0, 0, 32, 32);
    g.fillRect(32, 32, 32, 32);
    g.strokeStyle = 'rgba(51,36,26,0.12)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 31, 31);
    g.strokeRect(32.5, 0.5, 31, 31);
    g.strokeRect(0.5, 32.5, 31, 31);
    g.strokeRect(32.5, 32.5, 31, 31);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(51,36,26,0.06)';
      g.fillRect(rnd() * 64, rnd() * 64, 1.5, 1.5);
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 6. Washroom aqua-cream mosaic tile
  const washFloor = (() => {
    const c = makeCanvas(32, 32);
    const g = c.getContext('2d')!;
    g.fillStyle = '#d9e7e4';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#c4dbd8';
    g.fillRect(0, 0, 16, 16);
    g.fillRect(16, 16, 16, 16);
    g.strokeStyle = 'rgba(46,74,99,0.18)';
    g.lineWidth = 0.8;
    g.strokeRect(0, 0, 16, 16);
    g.strokeRect(16, 0, 16, 16);
    g.strokeRect(0, 16, 16, 16);
    g.strokeRect(16, 16, 16, 16);
    return ctx.createPattern(c, 'repeat');
  })();

  // 7. Concrete station platform slabs
  const platformConcrete = (() => {
    const c = makeCanvas(128, 96);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(512);
    g.fillStyle = '#c8c0b0';
    g.fillRect(0, 0, 128, 96);
    g.strokeStyle = 'rgba(51,36,26,0.16)';
    g.lineWidth = 1.2;
    g.strokeRect(0.5, 0.5, 63, 47);
    g.strokeRect(64.5, 0.5, 63, 47);
    g.strokeRect(0.5, 48.5, 63, 47);
    g.strokeRect(64.5, 48.5, 63, 47);
    const cols = ['rgba(80,72,62,0.1)', 'rgba(255,248,232,0.18)', 'rgba(130,118,100,0.11)'];
    for (let i = 0; i < 240; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.fillRect(rnd() * 128, rnd() * 96, 1.5 + rnd() * 2, 1.5 + rnd() * 2);
    }
    // Weathering: tea stains, hairline cracks, patched tar seams
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(122,92,58,0.10)';
      g.beginPath();
      g.ellipse(rnd() * 128, rnd() * 96, 8 + rnd() * 16, 5 + rnd() * 9, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(51,36,26,0.28)';
    g.lineWidth = 0.9;
    for (let i = 0; i < 5; i++) {
      let cx = rnd() * 128;
      let cy = rnd() * 96;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) {
        cx += (rnd() - 0.3) * 22;
        cy += (rnd() - 0.5) * 14;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 8. Yellow tactile safety stripe tiles
  const tactileYellow = (() => {
    const c = makeCanvas(32, 16);
    const g = c.getContext('2d')!;
    g.fillStyle = '#e5a922';
    g.fillRect(0, 0, 32, 16);
    g.fillStyle = '#b98212';
    for (let y = 4; y < 16; y += 6) {
      for (let x = 4; x < 32; x += 8) {
        g.beginPath();
        g.arc(x, y, 1.9, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,240,190,0.8)';
        g.beginPath();
        g.arc(x - 0.6, y - 0.7, 0.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#b98212';
      }
    }
    g.strokeStyle = 'rgba(51,36,26,0.18)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 31, 15);
    return ctx.createPattern(c, 'repeat');
  })();

  // 9. Warm teak wood grain for folding bay tables
  const teak = (() => {
    const c = makeCanvas(64, 48);
    const g = c.getContext('2d')!;
    g.fillStyle = '#b77d48';
    g.fillRect(0, 0, 64, 48);
    g.strokeStyle = 'rgba(51,36,26,0.14)';
    g.lineWidth = 1;
    for (let y = 3; y < 48; y += 5) {
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(20, y + (y % 2 ? 1.5 : -1.5), 44, y - 1, 64, y);
      g.stroke();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 10. Crushed railway ballast: angular fractured stones with shaded
  // facets and dark crevices, not confetti rectangles.
  const ballast = (() => {
    const c = makeCanvas(128, 128);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(999);
    g.fillStyle = '#6e665c';
    g.fillRect(0, 0, 128, 128);
    const cols = ['#7b746a', '#8b8378', '#9c9387', '#655d53', '#a89d8e', '#5c554d'];
    for (let i = 0; i < 340; i++) {
      const cx = rnd() * 128;
      const cy = rnd() * 128;
      const r = 2.4 + rnd() * 4.2;
      const a0 = rnd() * Math.PI * 2;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.strokeStyle = 'rgba(38,32,26,0.5)';
      g.lineWidth = 0.7;
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = a0 + (k * Math.PI * 2) / 5;
        const rr2 = r * (0.72 + rnd() * 0.45);
        const px = cx + Math.cos(a) * rr2;
        const py = cy + Math.sin(a) * rr2 * 0.78;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.stroke();
      // Sunlit top facet
      g.fillStyle = 'rgba(255,244,214,0.22)';
      g.beginPath();
      g.ellipse(cx - r * 0.22, cy - r * 0.3, r * 0.42, r * 0.22, -0.4, 0, Math.PI * 2);
      g.fill();
    }
    // Rust dust + sparse dry grass flecks between stones
    for (let i = 0; i < 46; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(150,84,44,0.28)' : 'rgba(110,138,74,0.4)';
      g.fillRect(rnd() * 128, rnd() * 128, 2.4, 1.2);
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 10b. Grass verge spilling past the platform edge / track cess
  const grassVerge = (() => {
    const c = makeCanvas(96, 32);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(4242);
    g.fillStyle = '#6d8a4c';
    g.fillRect(0, 0, 96, 32);
    const cols = ['#5a7a3e', '#7fa055', '#93b464', '#4f7038'];
    for (let i = 0; i < 260; i++) {
      const gx = rnd() * 96;
      const gy = 6 + rnd() * 26;
      g.strokeStyle = cols[Math.floor(rnd() * cols.length)];
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(gx, gy);
      g.quadraticCurveTo(gx + (rnd() - 0.5) * 4, gy - 4, gx + (rnd() - 0.5) * 7, gy - 6 - rnd() * 4);
      g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = rnd() > 0.5 ? '#f2d06b' : '#fdf3d0';
      g.beginPath();
      g.arc(rnd() * 96, 8 + rnd() * 20, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    return ctx.createPattern(c, 'repeat');
  })();

  // 11. Subtle paper-grain vignette overlay
  const paperGrain = (() => {
    const c = makeCanvas(140, 140);
    const g = c.getContext('2d')!;
    const rnd = seededRandom(2026);
    for (let i = 0; i < 650; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(51,36,26,0.025)' : 'rgba(255,248,225,0.035)';
      g.fillRect(rnd() * 140, rnd() * 140, 2, 2);
    }
    return ctx.createPattern(c, 'repeat');
  })();

  return {
    sleeperFloor,
    ac2Floor,
    ac2Carpet,
    ac3Floor,
    pantryFloor,
    washFloor,
    platformConcrete,
    tactileYellow,
    teak,
    ballast,
    grassVerge,
    paperGrain,
  };
}
