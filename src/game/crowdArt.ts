/**
 * Bespoke Hand-Inked Indian Express Crowd Cast + Hovering "Sarvi" Pocket Guru.
 *
 * Matches our archival storybook aesthetic (#33241A ink outlines, warm gouache
 * cel-shading, expressive joyful faces, subtle breathing/idle animation) so
 * every bogie is bursting with Indian families, children, couples, musicians,
 * backpackers, vendors & coolies — ZERO empty seats, ZERO broken images!
 */

const INK = '#33241a';

/** Code-drawn figures that live on the station platform, never in a coach.
 *  The renderer gates these (and every coach==='PLATFORM' NPC) on the halt:
 *  a moving train must never have people standing beside its coaches. */
export const PLATFORM_CROWD_SPRITES = [
  'balloon_kid_mom',
  'station_coolie',
  'book_vendor',
  'jhalmuri_seller',
] as const;

export function isPlatformCrowdSprite(spriteKey: string): boolean {
  return (PLATFORM_CROWD_SPRITES as readonly string[]).includes(spriteKey);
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
    bun?: boolean;
    dress?: boolean;
    lower?: string;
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

  // Lower body: saree/dress skirt with hem, or trouser legs + shoes.
  // Baseline is y=0 (the NPC anchor / ground shadow), so figures stand
  // on the platform instead of floating as a torso-and-head bust.
  if (opts.saree || opts.dress) {
    ctx.fillStyle = opts.torso;
    ctx.beginPath();
    ctx.moveTo(-13, -22);
    ctx.lineTo(13, -22);
    ctx.lineTo(18, -2);
    ctx.lineTo(-18, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pleat lines + contrast hem border
    ctx.strokeStyle = 'rgba(51,36,26,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const px of [-9, -3, 3, 9]) {
      ctx.moveTo(px * 0.7, -20);
      ctx.lineTo(px, -4);
    }
    ctx.stroke();
    ctx.fillStyle = opts.accent ?? '#e3b95c';
    ctx.fillRect(-17, -6, 34, 3.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 / Math.max(0.75, s);
  } else {
    ctx.fillStyle = opts.lower ?? '#4a4238';
    rr(ctx, -14, -20, 12, 18, 4);
    ctx.fill();
    ctx.stroke();
    rr(ctx, 2, -20, 12, 18, 4);
    ctx.fill();
    ctx.stroke();
  }
  // Shoes / sandals peeking under the hem
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.ellipse(-8, -1, 6, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(8, -1, 6, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arms: sleeves angled down from the shoulders, skin hands.
  const skinArm = opts.skin ?? '#d49a6d';
  for (const side of [-1, 1] as const) {
    ctx.strokeStyle = opts.torso;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(side * 15, -44);
    ctx.quadraticCurveTo(side * 21, -32, side * 19, -19);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(side * 18.5, -45);
    ctx.quadraticCurveTo(side * 24, -32, side * 22, -20);
    ctx.stroke();
    ctx.fillStyle = skinArm;
    ctx.beginPath();
    ctx.arc(side * 19, -16.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.lineWidth = 2.4 / Math.max(0.75, s);

  // Torso
  ctx.fillStyle = opts.torso;
  rr(ctx, -18, -50, 36, 44, 12);
  ctx.fill();
  ctx.stroke();

  // Cel shade down one side + collar notch so the torso reads as cloth,
  // not a flat rounded rectangle.
  ctx.fillStyle = 'rgba(51,36,26,0.16)';
  rr(ctx, 7, -48, 10, 40, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,248,225,0.20)';
  rr(ctx, -15, -48, 6, 38, 4);
  ctx.fill();
  ctx.fillStyle = opts.skin ?? '#d49a6d';
  ctx.beginPath();
  ctx.moveTo(-5, -50);
  ctx.lineTo(5, -50);
  ctx.lineTo(0, -43);
  ctx.closePath();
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
  // Ears (+ tiny gold studs when a bindi is worn)
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(side * 15, -63, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (opts.bindi) {
      ctx.fillStyle = '#e8a91c';
      ctx.beginPath();
      ctx.arc(side * 15.5, -59.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin;
    }
  }
  if (opts.bun) {
    ctx.fillStyle = opts.hair ?? '#261c17';
    ctx.beginPath();
    ctx.arc(13, -76, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0a61a'; // marigold tucked in the bun
    ctx.beginPath();
    ctx.arc(16.5, -79, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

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
  // Brows, nose tick, warm cheeks
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-7.5, -68.5);
  ctx.quadraticCurveTo(-5, -69.8, -2.5, -68.5);
  ctx.moveTo(2.5, -68.5);
  ctx.quadraticCurveTo(5, -69.8, 7.5, -68.5);
  ctx.moveTo(0.8, -63);
  ctx.quadraticCurveTo(1.8, -61, 0.4, -60.2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(224,110,80,0.35)';
  ctx.beginPath();
  ctx.ellipse(-9, -59, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -59, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.fill();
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
      // Platform mother + son, drawn as full vector puppets in the
      // same hand-inked style as every coach NPC: saree with pleats/hem,
      // hair bun with marigold, handbag, joined hands, and three oval
      // balloons on strings tied to the child's raised hand. Only ever
      // rendered at a halt (renderer gates coach==='PLATFORM').
      const sway = Math.sin(t * 1.9) * 4;
      const handX = 34;
      const handY = -46 + Math.sin(t * 2.6) * 1.6;
      const balloons = [
        { x: 30 + sway, y: -92, rx: 10.5, ry: 13, col: '#e04f3e', hi: '#ffb3a0' },
        { x: 12 - sway * 0.6, y: -86, rx: 9.5, ry: 12, col: '#f5c842', hi: '#fff0b8' },
        { x: 46 + sway * 0.8, y: -80, rx: 8.5, ry: 11, col: '#2f9fb0', hi: '#b8ecf4' },
      ];
      // Strings first (behind figures), converging on the child's hand
      ctx.strokeStyle = 'rgba(51,36,26,0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const b of balloons) {
        ctx.moveTo(handX, handY);
        ctx.quadraticCurveTo((handX + b.x) / 2 + sway * 0.4, (handY + b.y) / 2, b.x, b.y + b.ry + 3);
      }
      ctx.stroke();

      drawPerson(ctx, -19, 0, {
        torso: '#3e7a5e', accent: '#e3b95c', saree: true, bindi: true, bun: true, scale: 0.94,
      });
      // Mother's handbag on her free arm
      ctx.fillStyle = '#8c4b34';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, -44, -26, 15, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-36.5, -26, 5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#e3b95c';
      ctx.fillRect(-44, -21, 15, 2.6);

      drawPerson(ctx, 17, 2, {
        torso: '#f07167', accent: '#f7d774', lower: '#2c5f7c', cap: '#f5c842', scale: 0.66, smile: 5.5,
      });
      // Joined hands: mother's hand reaching to the child's shoulder hand
      ctx.strokeStyle = '#d49a6d';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -30);
      ctx.quadraticCurveTo(4, -26, 8, -24);
      ctx.stroke();
      // Child's raised arm holding the balloon strings
      ctx.strokeStyle = '#f07167';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(27, -34);
      ctx.quadraticCurveTo(33, -41, handX, handY);
      ctx.stroke();
      ctx.fillStyle = '#d49a6d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(handX, handY, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Balloons last: oval body, knot, specular highlight
      for (const b of balloons) {
        ctx.fillStyle = b.col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.rx, b.ry, sway * 0.012, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x - 2.6, b.y + b.ry - 0.5);
        ctx.lineTo(b.x + 2.6, b.y + b.ry - 0.5);
        ctx.lineTo(b.x, b.y + b.ry + 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.hi;
        ctx.beginPath();
        ctx.ellipse(b.x - b.rx * 0.36, b.y - b.ry * 0.38, b.rx * 0.26, b.ry * 0.34, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return true;
    }
    case 'station_coolie': {
      drawPerson(ctx, 0, 0, { torso: '#c9382a', accent: '#e8d9bd', mustache: true, cap: '#f2c14e', scale: 0.98, skin: '#b3794e' });
      // Brass arm badge
      ctx.fillStyle = '#f5c842';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(10, -40, 8, 7);
      ctx.strokeRect(10, -40, 8, 7);
      // Steel trunk waiting at his feet, rope handle on top
      ctx.fillStyle = '#7d8a94';
      ctx.lineWidth = 2;
      rr(ctx, 20, -18, 30, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c6670';
      ctx.fillRect(20, -11, 30, 3);
      ctx.strokeStyle = '#8c6a3d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(35, -18, 6, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
      return true;
    }
    case 'book_vendor': {
      drawPerson(ctx, 0, 0, { torso: '#4c7e8c', accent: '#f6ecd9', glasses: true, mustache: true, scale: 0.94 });
      // Fanned comic + a leaning stack of paperbacks at his feet
      const stack: Array<[number, string]> = [[0, '#c9432b'], [7, '#2f6f8f'], [14, '#e8a91c']];
      for (const [dy, col] of stack) {
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        rr(ctx, 16 + dy * 0.4, -20 + dy, 24, 7, 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#e8c488';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, -32, -30, 18, 22, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c93e16';
      ctx.font = '800 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('कॉमिक', -23, -16);
      ctx.restore();
      return true;
    }
    default:
      ctx.restore();
      return false;
  }
}
