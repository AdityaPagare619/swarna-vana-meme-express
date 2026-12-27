/**
 * Bespoke Hand-Inked Indian Express Crowd Cast + Hovering "Sarvi" Pocket Guru.
 *
 * Matches our archival storybook aesthetic (#33241A ink outlines, warm gouache
 * cel-shading, expressive joyful faces, subtle breathing/idle animation) so
 * every bogie is bursting with Indian families, children, couples, musicians,
 * backpackers, vendors & coolies — ZERO empty seats, ZERO broken images!
 */

const INK = '#33241a';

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

function drawPerson(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  opts: {
    scale?: number;
    skin?: string;
    torso: string;
    accent?: string;
    hair?: string;
    glasses?: boolean;
    beard?: boolean;
    bindi?: boolean;
    cap?: string;
    turban?: string;
    saree?: boolean;
    pigtails?: boolean;
    mustache?: boolean;
    smile?: number;
  },
): void {
  const s = opts.scale ?? 1;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4 / Math.max(0.75, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Torso
  ctx.fillStyle = opts.torso;
  rr(ctx, -18, -50, 36, 44, 12);
  ctx.fill();
  ctx.stroke();

  // Saree drape or kurta accent
  if (opts.accent) {
    ctx.fillStyle = opts.accent;
    if (opts.saree) {
      ctx.beginPath();
      ctx.moveTo(-16, -46);
      ctx.lineTo(15, -16);
      ctx.lineTo(16, -6);
      ctx.lineTo(-15, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-13, -40, 26, 9);
      ctx.strokeRect(-13, -40, 26, 9);
    }
  }

  // Head
  const skin = opts.skin ?? '#d49a6d';
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -64, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair / cap / pigtails
  const hair = opts.hair ?? '#261c17';
  if (opts.pigtails) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(-16, -61, 6, 0, Math.PI * 2);
    ctx.arc(16, -61, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e05a2b';
    ctx.beginPath();
    ctx.arc(-12, -64, 2.5, 0, Math.PI * 2);
    ctx.arc(12, -64, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = opts.cap ?? hair;
  ctx.beginPath();
  ctx.arc(0, -67, 15.2, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bindi
  if (opts.bindi) {
    ctx.fillStyle = '#c93e16';
    ctx.beginPath();
    ctx.arc(0, -68.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & smile
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-5, -64, 2, 0, Math.PI * 2);
  ctx.arc(5, -64, 2, 0, Math.PI * 2);
  ctx.fill();

  if (opts.glasses) {
    ctx.strokeStyle = '#33241a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-5, -64, 4.4, 0, Math.PI * 2);
    ctx.arc(5, -64, 4.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.mustache) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(-3, -58, 3.8, 1.6, -0.15, 0, Math.PI * 2);
    ctx.ellipse(3, -58, 3.8, 1.6, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, -59.5, opts.smile ?? 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws bespoke crowd NPC groups in the exact hand-inked #33241A style.
 * Returns `true` if `spriteKey` was drawn, `false` to fall back to generic silhouette.
 */
export function drawCustomCrowdNpc(
  ctx: CanvasRenderingContext2D,
  spriteKey: string,
  x: number,
  y: number,
  t: number,
): boolean {
  const bob = Math.sin(t * 2.4 + x * 0.015) * 1.3;
  ctx.save();
  ctx.translate(x, y + bob);

  switch (spriteKey) {
    case 'family_parents_kid': {
      drawPerson(ctx, -32, 0, { torso: '#2c7d7b', accent: '#e3b95c', saree: true, bindi: true, scale: 0.94 });
      drawPerson(ctx, 32, 0, { torso: '#6f7e4d', accent: '#e8d9bd', mustache: true, scale: 0.96, skin: '#c98e62' });
      drawPerson(ctx, 0, 8, { torso: '#f0a61a', accent: '#d94f2b', scale: 0.68, smile: 5.5 });
      ctx.restore();
      return true;
    }
    case 'kids_window_duo': {
      const spin = t * 5.2;
      drawPerson(ctx, -20, 4, { torso: '#f2c14e', accent: '#d94f2b', pigtails: true, scale: 0.72, smile: 5.5 });
      // Spinning paper pinwheel!
      ctx.save();
      ctx.translate(-37, -42);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 26);
      ctx.stroke();
      ctx.rotate(spin);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = i % 2 === 0 ? '#e05a2b' : '#2f9fb0';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(9, -3);
        ctx.lineTo(3, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      drawPerson(ctx, 20, 4, { torso: '#1f64b0', accent: '#f6ecd9', scale: 0.74, skin: '#c88c5e', smile: 5.5 });
      // Mini cricket bat
      ctx.fillStyle = '#c89a3d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.save();
      ctx.translate(36, -18);
      ctx.rotate(0.45);
      rr(ctx, -4, -18, 8, 28, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      return true;
    }
    case 'baby_grandpa': {
      drawPerson(ctx, -10, 0, { torso: '#f4eee0', accent: '#7a2f3e', hair: '#a0a6ad', glasses: true, mustache: true, scale: 0.96 });
      const bounce = Math.abs(Math.sin(t * 4.2)) * 2.5;
      drawPerson(ctx, 18, -10 - bounce, { torso: '#d94f2b', accent: '#f7d774', scale: 0.56, smile: 5.5 });
      // Brass rattle
      ctx.fillStyle = '#e8a91c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(33, -44 - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'newlywed_couple': {
      drawPerson(ctx, -20, 0, { torso: '#d4453d', accent: '#f5c842', saree: true, bindi: true, scale: 0.94 });
      drawPerson(ctx, 20, 0, { torso: '#f2e3c6', accent: '#c89a3d', scale: 0.98, skin: '#c88e60' });
      // Pink mithai box
      ctx.fillStyle = '#e89cb0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      rr(ctx, 24, -30, 20, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'school_boys_duo': {
      drawPerson(ctx, -22, 2, { torso: '#f7f8fa', accent: '#25435b', scale: 0.78 });
      drawPerson(ctx, 22, 2, { torso: '#f7f8fa', accent: '#25435b', scale: 0.78, skin: '#be8459' });
      // Shared comic book!
      ctx.fillStyle = '#f2c94c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, -12, -30, 24, 16, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'guitar_backpacker': {
      drawPerson(ctx, 0, 0, { torso: '#e09a2b', accent: '#36657d', scale: 0.94, bindi: false, smile: 5 });
      // Acoustic guitar across lap
      ctx.save();
      ctx.translate(4, -24);
      ctx.rotate(-0.28);
      ctx.fillStyle = '#9c6230';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d4a362';
      ctx.beginPath();
      ctx.arc(-6, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(6, -2.5, 22, 5);
      ctx.strokeRect(6, -2.5, 22, 5);
      ctx.restore();
      // Floating musical note!
      const ny = -86 - ((t * 18) % 24);
      ctx.globalAlpha = 1 - ((t * 18) % 24) / 24;
      ctx.fillStyle = '#c93e16';
      ctx.font = '800 15px Inter, sans-serif';
      ctx.fillText('♪', 20 + Math.sin(t * 3) * 4, ny);
      ctx.restore();
      return true;
    }
    case 'kashmiri_shawl_uncle': {
      drawPerson(ctx, 0, 0, { torso: '#eadbc0', accent: '#9e3c32', hair: '#9ba2a8', cap: '#6d503b', glasses: true, mustache: true, scale: 0.96 });
      // Brass kahwa cup
      ctx.fillStyle = '#e3b95c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      rr(ctx, 18, -32, 10, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'rajasthani_dadi': {
      drawPerson(ctx, 0, 0, { torso: '#c43e6b', accent: '#f0a61a', saree: true, hair: '#b8bec4', glasses: true, bindi: true, scale: 0.92 });
      // Painted sweet pot
      ctx.fillStyle = '#b85a27';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(22, -26, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'classical_musician': {
      drawPerson(ctx, 0, 0, { torso: '#f6efe2', accent: '#8c2d3e', saree: false, hair: '#8d959e', mustache: true, scale: 0.96, skin: '#bf855a' });
      // Tilak
      ctx.fillStyle = '#fff8dc';
      ctx.fillRect(-2, -73, 4, 6);
      // Mridangam drum
      ctx.fillStyle = '#7c4324';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      rr(ctx, -18, -28, 36, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'sleepy_techie': {
      drawPerson(ctx, 0, 0, { torso: '#44586e', accent: '#9ab0c4', scale: 0.94, smile: 2.5 });
      // Neck pillow
      ctx.strokeStyle = '#d97b54';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -52, 13, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
      // Floating Zzz
      const zy = -88 - ((t * 14) % 22);
      ctx.globalAlpha = 1 - ((t * 14) % 22) / 22;
      ctx.fillStyle = '#25435b';
      ctx.font = '800 11px Inter, sans-serif';
      ctx.fillText('Zzz', 14, zy);
      ctx.restore();
      return true;
    }
    case 'jhalmuri_seller': {
      drawPerson(ctx, 0, 0, { torso: '#f6f2e8', accent: '#c93e16', mustache: true, scale: 0.95, skin: '#be855a' });
      // Steel jhalmuri shaking tin!
      const shake = Math.sin(t * 12) * 2.5;
      ctx.fillStyle = '#b9c6cf';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      rr(ctx, 18 + shake, -42, 14, 24, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'cricketer_kid': {
      drawPerson(ctx, 0, 2, { torso: '#1c63c7', accent: '#f5a623', scale: 0.78, smile: 5.5 });
      // Red cricket ball
      ctx.fillStyle = '#c9302c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(20, -44 + Math.sin(t * 6) * 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'tea_apprentice': {
      drawPerson(ctx, 0, 2, { torso: '#e6a04e', accent: '#f6ecd9', scale: 0.82, smile: 5 });
      // Kettle
      ctx.fillStyle = '#d4a34c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(20, -28, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'balloon_kid_mom': {
      drawPerson(ctx, -16, 0, { torso: '#5a8f5e', accent: '#e3b95c', saree: true, bindi: true, scale: 0.92 });
      drawPerson(ctx, 16, 6, { torso: '#f07167', accent: '#f7d774', pigtails: true, scale: 0.64, smile: 5.5 });
      // Floating balloons!
      const sw = Math.sin(t * 2.2) * 5;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(24, -36);
      ctx.lineTo(30 + sw, -84);
      ctx.moveTo(24, -36);
      ctx.lineTo(14 - sw * 0.6, -78);
      ctx.stroke();
      ctx.fillStyle = '#e04f3e';
      ctx.beginPath();
      ctx.arc(30 + sw, -88, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5c842';
      ctx.beginPath();
      ctx.arc(14 - sw * 0.6, -82, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'station_coolie': {
      drawPerson(ctx, 0, 0, { torso: '#c9382a', accent: '#e8d9bd', mustache: true, cap: '#f2c14e', scale: 0.98, skin: '#b3794e' });
      // Brass arm badge
      ctx.fillStyle = '#f5c842';
      ctx.fillRect(10, -40, 8, 7);
      ctx.restore();
      return true;
    }
    case 'book_vendor': {
      drawPerson(ctx, 0, 0, { torso: '#4c7e8c', accent: '#f6ecd9', glasses: true, mustache: true, scale: 0.94 });
      ctx.fillStyle = '#e8c488';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, -28, -22, 18, 16, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    default:
      ctx.restore();
      return false;
  }
}

/**
 * Draws the adorable imaginary floating spirit "Vanu · Akshara-Mitra"
 * hovering gently above Amit's shoulder/head with orbiting Indic glyph sparks!
 */
export function drawSarviCompanion(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerY: number,
  t: number,
): void {
  const hoverX = playerX + 34 + Math.sin(t * 1.9) * 5;
  const hoverY = playerY - 122 + Math.sin(t * 3.1) * 5.5;

  ctx.save();
  ctx.translate(hoverX, hoverY);
  ctx.scale(3, 3); // ~90px visible Vanu, never a 22px speck

  // Soft golden aura halo
  const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
  glow.addColorStop(0, 'rgba(255, 224, 118, 0.72)');
  glow.addColorStop(0.55, 'rgba(232, 169, 28, 0.25)');
  glow.addColorStop(1, 'rgba(232, 169, 28, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  // Tiny fluttering brass origami wings
  const flap = Math.sin(t * 9.5) * 0.35;
  ctx.fillStyle = '#f5d061';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.save();
  ctx.rotate(-0.2 + flap);
  ctx.beginPath();
  ctx.moveTo(-10, -1);
  ctx.quadraticCurveTo(-24, -12, -19, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.rotate(0.2 - flap);
  ctx.beginPath();
  ctx.moveTo(10, -1);
  ctx.quadraticCurveTo(24, -12, 19, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cream-and-brass miniature ticket/diya body
  ctx.fillStyle = '#fdf4d8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, -11, -11, 22, 22, 9);
  ctx.fill();
  ctx.stroke();

  // Tiny vermilion bindi spark / crown flame
  ctx.fillStyle = '#e05a2b';
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.quadraticCurveTo(4.5, -13, 0, -10);
  ctx.quadraticCurveTo(-4.5, -13, 0, -19);
  ctx.fill();
  ctx.stroke();

  // Expressive smiling eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-4, -1, 1.8, 0, Math.PI * 2);
  ctx.arc(4, -1, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 2, 3.2, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Tiny orbiting script spark glyph!
  const orbAng = t * 2.2;
  ctx.font = '800 9px "Noto Sans Devanagari", "Noto Sans Kannada", sans-serif';
  ctx.fillStyle = '#16283c';
  ctx.textAlign = 'center';
  ctx.fillText('क', Math.cos(orbAng) * 20, Math.sin(orbAng) * 11 - 6);
  ctx.fillStyle = '#c93e16';
  ctx.fillText('A', Math.cos(orbAng + Math.PI) * 20, Math.sin(orbAng + Math.PI) * 11 + 6);

  ctx.restore();
}

/** Hit-test whether a canvas click landed directly on hovering Sarvi. */
export function isClickOnSarvi(
  wx: number,
  wy: number,
  playerX: number,
  playerY: number,
): boolean {
  const hoverX = playerX + 34;
  const hoverY = playerY - 122;
  return Math.hypot(wx - hoverX, wy - hoverY) <= 78;
}
