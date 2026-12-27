/**
 * High-craft 3/4 Top-Down Oblique Canvas 2D Renderer
 * Swarna Vana Express — 6-Zone (5760px) Archival Hand-Inked Indian Railways Diorama.
 *
 * Strict painter's algorithm + Y-sorted entity plane + GIF-extracted idle frame
 * animation + festive D1 MEME EXPRESS canopy + zero-ghost smart speech bubbles.
 */

import { WORLD, COACHES, GANGWAYS, coachAtPos, bubbleCoachMatches } from './topdownLayout';
import type {
  WorldGeometry,
  NpcPlacement,
  BerthDef,
  TableDef,
  PartitionDef,
  CounterDef,
  PropDef,
} from './topdownLayout';
import type { TexturePatterns } from './topdownTextures';
import {
  BIOME_PALETTES,
  drawOutsideLandscape,
  drawClouds,
  drawBirds,
  drawVisibleCrows,
  drawPassingPolesAndWires,
  drawSunbeamsAndCurtains,
  drawFanShadows,
  drawGossipRipples,
  drawParticles,
  drawInteriorPolish,
} from './topdownAtmosphere';
import type { AtmosphereState, BiomeKind } from './topdownAtmosphere';
import { drawCustomCrowdNpc } from './crowdArt';
import { drawVanuCompanion, vanuAnchor, currentVanuHint } from './vanuCanvas';
import { voiceForNpc, type VoiceLangCode } from '../content/voices';
import { layoutBubbles, OBJECTIVE_ZONE_PX } from './bubbleLayout';

const INK = '#33241a';

/**
 * Platform-crowd gate (Aditya's bug: mother + balloon kid standing beside
 * a MOVING train). Platform props were already halt-gated, but platform
 * NPCs were added to the Y-sorted scene unconditionally, so they stood on
 * the south ballast while the countryside rushed past. Every renderer
 * surface that can show an NPC — body, bubble, objective ring/marker,
 * speaking ring, voice badge, gossip ripple, debug tick — now consumes
 * this one filtered list, so the crowd exists only at a station halt.
 */
export function isPlatformNpc(n: Pick<NpcPlacement, 'coach'>): boolean {
  return n.coach === 'PLATFORM';
}

export function visibleNpcsForHalt<T extends Pick<NpcPlacement, 'coach'>>(
  npcs: readonly T[],
  haltActive: boolean,
): T[] {
  return haltActive ? [...npcs] : npcs.filter((n) => !isPlatformNpc(n));
}

export interface PlayerState {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  speedMag: number;
  facing: 'up' | 'down' | 'left' | 'right';
  flipX: boolean;
  frame: string;
  walkPhase: number;
}

export interface HawkerState {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  dir: number;
  speed: number;
  pause: number;
  stride: number;
  frame: string;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetZoom: number;
}

export interface RenderFrameState {
  t: number;
  trainScroll: number;
  camera: CameraState;
  player: PlayerState;
  npcs: NpcPlacement[];
  hawker: HawkerState;
  debug: boolean;
  atmosphere: AtmosphereState;
  biomeKind: BiomeKind;
  haltActive: boolean;
  haltName: string;
  trainName: string;
  objectiveNpcId?: string | null;
  hawkerLine?: string;
  hawkerGloss?: string;
  speakingNpc?: string | null;
  xRayMode?: boolean;
  voiceLang?: VoiceLangCode;
  npcVoiceMeta?: Record<string, { speaker?: string; latencyMs?: number; source?: string; models?: string }>;
  walkTarget?: { x: number; y: number; pulse: number } | null;
  sarviHint?: string | null;
}

const SARVI_HINT_FONT =
  '600 11px "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Malayalam", "Noto Sans Bengali", "Noto Sans Telugu", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Oriya", "Nirmala UI", "Noto Sans", Inter, sans-serif';

const BUBBLE_INDIC_FONT =
  '600 11.5px "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Malayalam", "Noto Sans Bengali", "Noto Sans Telugu", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Oriya", "Nirmala UI", "Noto Sans", Inter, sans-serif';

function matchObjectiveNpc(
  objectiveId: string | null | undefined,
  id: string,
  archetypeId: string,
  name: string,
): boolean {
  if (!objectiveId) return false;
  const q = objectiveId.trim().toLowerCase();
  if (!q) return false;
  const idLow = id.toLowerCase();
  const archLow = archetypeId.toLowerCase();
  const nameLow = name.toLowerCase();
  return (
    idLow === q ||
    archLow === q ||
    idLow.includes(q) ||
    archLow.includes(q) ||
    nameLow.includes(q) ||
    ((q.includes('chai') || q.includes('hawker')) && (idLow === 'hawker' || archLow.includes('chai')))
  );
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

export class TrainRenderer {
  private ctx: CanvasRenderingContext2D;
  private patterns: TexturePatterns;
  private sprites: Record<string, HTMLImageElement>;
  private animSprites: Record<string, (HTMLImageElement | undefined)[]>;

  constructor(
    ctx: CanvasRenderingContext2D,
    patterns: TexturePatterns,
    sprites: Record<string, HTMLImageElement>,
    animSprites: Record<string, (HTMLImageElement | undefined)[]> = {},
  ) {
    this.ctx = ctx;
    this.patterns = patterns;
    this.sprites = sprites;
    this.animSprites = animSprites;
  }

  render(state: RenderFrameState, geom: WorldGeometry, vpW: number, vpH: number): void {
    const ctx = this.ctx;
    const {
      t, trainScroll, camera, player, npcs, hawker,
      debug, atmosphere, biomeKind, haltActive, haltName, objectiveNpcId,
      hawkerLine, hawkerGloss, speakingNpc, xRayMode, voiceLang, npcVoiceMeta,
      walkTarget, sarviHint,
    } = state;

    const pal = BIOME_PALETTES[biomeKind] || BIOME_PALETTES.deccan;
    // Single choke point: no platform figure (or its bubble/marker/badge)
    // can render while the train is moving. Interior coach NPCs unaffected.
    const visibleNpcs = visibleNpcsForHalt(npcs, haltActive);
    const swayY = haltActive ? 0 : Math.sin(t * 2.1) * 0.9 + Math.sin(t * 9.8) * 0.35;
    const railBump = haltActive ? 0 : Math.pow(Math.max(0, Math.sin(t * 4.4)), 14) * 1.1;

    ctx.save();
    ctx.fillStyle = pal.backdrop;
    ctx.fillRect(0, 0, vpW, vpH);

    ctx.translate(vpW / 2, vpH / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y + swayY + railBump);

    const halfW = (vpW / 2) / camera.zoom + 160;
    const visX0 = camera.x - halfW;
    const visX1 = camera.x + halfW;

    // 1. Route-reactive rushing outside countryside & rails
    drawOutsideLandscape(ctx, visX0, visX1, trainScroll, t, biomeKind, this.patterns.ballast, true);

    // 2. Concrete Station Platform strip on south side (S2 + PC) when halted!
    if (haltActive) {
      this.drawPlatformBase(haltName, t);
    }

    // 3. Under-train grounded shadow & bogie wheelsets
    this.drawTrainShadowAndBogies();

    // 4. Gangway accordion bellows & steel coupler footplates
    this.drawGangwayBase();

    // 5. Coach interior floors (2AC maroon carpet, 3AC sage, Sleeper terrazzo, Pantry checkered)
    this.drawCoachFloors();
    drawInteriorPolish(ctx, visX0, visX1, t);
    this.drawFlatFloorDetails(geom);
    this.drawUnderBerthLuggage(geom);
    this.drawWashrooms(geom);

    // 5b. Pulsing golden floor beacon ring beneath the active objective NPC
    this.drawObjectiveFloorRing(visibleNpcs, hawker, objectiveNpcId, t);

    // 5c. Subtle animated golden destination ripple ring for tap-to-walk (below entities)
    if (walkTarget) {
      this.drawWalkTargetRipple(walkTarget);
    }

    // 6. Strict Y-sorted furniture + platform props + NPCs + Hawker + Amit
    this.drawYSortedScene(geom, player, visibleNpcs, hawker, t, haltActive, haltName);

    // 7. North & South cutaway walls, windows, south platform exit doors
    this.drawCutawayWalls(geom, haltActive);
    this.drawGangwayDoors(geom);
    this.drawExteriorBadges(state.trainName);
    this.drawMarigoldTorans(t);
    this.drawMemeCoachFestiveCanopy(t);
    if (haltActive) this.drawPlatformPigeons(t);

    // 8. Fluttering curtains, diagonal sunbeams, fan blade shadows, gossip ripples, particles
    drawSunbeamsAndCurtains(ctx, geom.windows, trainScroll, t);
    drawFanShadows(ctx, geom.fans, t);
    drawGossipRipples(ctx, visibleNpcs, t);
    drawParticles(ctx, atmosphere.steamPuffs, atmosphere.dustMotes);

    // 9. Drifting clouds, soaring V-formation birds, darting sparrows, passing poles
    drawClouds(ctx, atmosphere.clouds);
    drawBirds(ctx, atmosphere.flocks, atmosphere.sparrows);
    // Guaranteed-visible crows pacing the moving train (camera-anchored,
    // both exterior strips, clear of HUD) — drawn before poles/wires so
    // foreground masts pass in front of them.
    drawVisibleCrows(ctx, visX0, visX1, trainScroll, t, haltActive);
    drawPassingPolesAndWires(ctx, visX0, visX1, trainScroll, t, haltActive);

    // 9b. Subtle stereo acoustic soundwave ring above whichever NPC is speaking
    this.drawSpeakingRing(visibleNpcs, hawker, speakingNpc, t);

    // 9c. Live Sarvam Model / Bulbul Voice Profile head badges (auto on speaking/nearest, all in [X] X-Ray mode)
    this.drawSarvamBadges(player, visibleNpcs, hawker, speakingNpc, xRayMode, voiceLang, npcVoiceMeta, camera, vpW, vpH);

    // 10. Floating golden objective diamond + "PLAY!" badge above target NPC
    this.drawObjectiveMarker(visibleNpcs, hawker, objectiveNpcId, t, camera, vpH);

    // 11. Smart zero-ghost proximity speech bubbles (clamped below #objective-pill & edges)
    const npcBubbleRect = this.drawProximityBubbles(player, visibleNpcs, hawker, t, hawkerLine, hawkerGloss, camera, vpW, vpH);

    // 11b. TOPMOST overlay: Vanu + her bubble, after world/NPCs/walls/bubbles —
    // never occluded by berth/NPC artwork near top berths.
    const vanuBob = player.speedMag > 6 ? Math.abs(Math.sin(player.walkPhase * Math.PI)) * 4.5 : Math.sin(t * 2.5) * 1.1;
    drawVanuCompanion(ctx, player.x, player.y - vanuBob, t);
    const vanuHint = sarviHint ?? currentVanuHint();
    if (vanuHint && !xRayMode) {
      this.drawSarviHintBubble(player, vanuHint, t, camera, vpW, vpH, npcBubbleRect);
    }

    // 11. Optional debug hitboxes overlay
    if (debug) {
      this.drawDebugOverlay(geom, player, visibleNpcs, hawker, haltActive);
    }

    ctx.restore();

    // Subtle warm paper-grain storybook glaze
    if (this.patterns.paperGrain) {
      ctx.save();
      ctx.fillStyle = this.patterns.paperGrain;
      ctx.fillRect(0, 0, vpW, vpH);
      ctx.restore();
    }

    // Gentle warm cinematic edge vignette
    const vig = ctx.createRadialGradient(
      vpW / 2, vpH / 2, Math.min(vpW, vpH) * 0.36,
      vpW / 2, vpH / 2, Math.max(vpW, vpH) * 0.78,
    );
    vig.addColorStop(0, 'rgba(30,22,14,0)');
    vig.addColorStop(1, 'rgba(26,18,12,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vpW, vpH);
  }

  private drawPlatformBase(haltName: string, t: number): void {
    const ctx = this.ctx;
    const x0 = WORLD.platformX0;
    const x1 = WORLD.platformX1;
    const y0 = WORLD.platformTop;
    const h = WORLD.platformBottom - y0;

    // Platform drop shadow onto south soil
    ctx.fillStyle = 'rgba(20,16,10,0.28)';
    rr(ctx, x0, y0 + 10, x1 - x0, h + 4, 8);
    ctx.fill();

    // Concrete slab base
    ctx.fillStyle = this.patterns.platformConcrete || '#c8c0b0';
    ctx.fillRect(x0, y0, x1 - x0, h);

    // Yellow tactile safety stripe right beside train doors
    if (this.patterns.tactileYellow) {
      ctx.fillStyle = this.patterns.tactileYellow;
      ctx.fillRect(x0 + 4, y0 + 4, x1 - x0 - 8, 16);
    } else {
      ctx.fillStyle = '#e5a922';
      ctx.fillRect(x0 + 4, y0 + 4, x1 - x0 - 8, 16);
    }

    // Crisp outer concrete border
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(x0, y0, x1 - x0, h);

    // Warm station lamp pool glow along platform apron
    for (let lx = x0 + 220; lx < x1 - 120; lx += 440) {
      const pulse = 0.9 + Math.sin(t * 1.8 + lx * 0.01) * 0.1;
      const g = ctx.createRadialGradient(lx, y0 + 70, 10, lx, y0 + 70, 110);
      g.addColorStop(0, `rgba(255,226,154,${0.24 * pulse})`);
      g.addColorStop(1, 'rgba(255,226,154,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, y0 + 70, 110, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slab expansion joints + drainage channel along the south edge
    ctx.strokeStyle = 'rgba(51,36,26,0.20)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let jx = x0 + 128; jx < x1; jx += 128) {
      ctx.moveTo(jx, y0 + 24);
      ctx.lineTo(jx, WORLD.platformBottom - 14);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(51,36,26,0.28)';
    ctx.fillRect(x0 + 6, WORLD.platformBottom - 13, x1 - x0 - 12, 5);
    ctx.fillStyle = 'rgba(255,248,232,0.35)';
    for (let gx = x0 + 22; gx < x1 - 16; gx += 44) ctx.fillRect(gx, WORLD.platformBottom - 12, 18, 2.4);

    // White safety line behind the tactile strip + worn edge coping stones
    ctx.fillStyle = 'rgba(253,248,236,0.85)';
    ctx.fillRect(x0 + 4, y0 + 22, x1 - x0 - 8, 3.5);
    for (let cx = x0 + 8; cx < x1 - 40; cx += 56) {
      ctx.fillStyle = (cx / 56) % 2 < 1 ? 'rgba(120,108,92,0.35)' : 'rgba(255,248,232,0.20)';
      ctx.fillRect(cx, y0 + 1.5, 50, 2.6);
    }

    // Painted coach-position markers so the halt reads as a real station:
    // each marker sits under its coach centre, clear of the tactile strip.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of COACHES) {
      const mx = (c.x0 + c.x1) / 2;
      if (mx < x0 + 60 || mx > x1 - 60) continue;
      ctx.fillStyle = 'rgba(22,40,60,0.78)';
      ctx.strokeStyle = 'rgba(253,248,236,0.8)';
      ctx.lineWidth = 1.4;
      rr(ctx, mx - 34, y0 + 30, 68, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fdf3d0';
      ctx.font = '800 10px Inter, sans-serif';
      ctx.fillText(`▼ ${c.label}`, mx, y0 + 39);
    }
    ctx.restore();

    // Grass verge + weeds spilling over the south platform edge, with a
    // low post-and-rail fence behind it (station boundary, not void).
    if (this.patterns.grassVerge) {
      ctx.fillStyle = this.patterns.grassVerge;
      ctx.fillRect(x0, WORLD.platformBottom, x1 - x0, 16);
    }
    ctx.strokeStyle = 'rgba(51,36,26,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, WORLD.platformBottom + 12);
    ctx.lineTo(x1, WORLD.platformBottom + 12);
    ctx.stroke();
    ctx.fillStyle = '#6d5a43';
    for (let fx = x0 + 30; fx < x1; fx += 118) ctx.fillRect(fx, WORLD.platformBottom + 4, 5, 13);
    ctx.strokeStyle = '#4f7c46';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let wx = x0 + 18; wx < x1 - 10; wx += 37) {
      const lean = Math.sin(wx * 0.7) * 3;
      ctx.moveTo(wx, WORLD.platformBottom + 2);
      ctx.quadraticCurveTo(wx + lean, WORLD.platformBottom - 5, wx + lean * 1.6, WORLD.platformBottom - 9);
    }
    ctx.stroke();

    // Subtle painted platform stencil
    ctx.save();
    ctx.fillStyle = 'rgba(51,36,26,0.22)';
    ctx.font = '800 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`PF 1 · ${haltName.toUpperCase()} · 60s HALT`, x0 + 26, WORLD.platformBottom - 16);
    ctx.restore();
  }

  private drawTrainShadowAndBogies(): void {
    const ctx = this.ctx;
    for (const c of COACHES) {
      ctx.fillStyle = 'rgba(20,16,10,0.34)';
      rr(ctx, c.x0 + 6, WORLD.southWallBottom - 4, c.x1 - c.x0, 20, 10);
      ctx.fill();

      for (const bx of [c.x0 + 130, c.x1 - 190]) {
        ctx.fillStyle = '#2d333a';
        rr(ctx, bx, WORLD.southWallBottom - 3, 60, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#68737d';
        ctx.fillRect(bx + 6, WORLD.southWallBottom + 1, 14, 5);
        ctx.fillRect(bx + 40, WORLD.southWallBottom + 1, 14, 5);
        // Wheel discs + axleboxes + coil-spring ticks on the bogie frame
        for (const wx of [bx + 13, bx + 47]) {
          ctx.fillStyle = '#1d2227';
          ctx.strokeStyle = '#8b96a1';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(wx, WORLD.southWallBottom + 7, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#aeb8c0';
          ctx.beginPath();
          ctx.arc(wx, WORLD.southWallBottom + 7, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(174,184,192,0.8)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let sx = bx + 24; sx <= bx + 36; sx += 4) {
          ctx.moveTo(sx, WORLD.southWallBottom);
          ctx.lineTo(sx + 2, WORLD.southWallBottom + 6);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(20,16,10,0.16)';
      ctx.fillRect(c.x0, WORLD.northWallTop - 7, c.x1 - c.x0, 7);
    }
  }

  private drawGangwayBase(): void {
    const ctx = this.ctx;
    for (const g of GANGWAYS) {
      ctx.fillStyle = '#4c463f';
      ctx.fillRect(g.x0 - 2, g.yTop - 8, g.x1 - g.x0 + 4, g.yBottom - g.yTop + 16);

      const drawBellows = (y0: number, h: number) => {
        ctx.fillStyle = '#2e343a';
        ctx.fillRect(g.x0, y0, g.x1 - g.x0, h);
        for (let rx = g.x0 + 4; rx < g.x1 - 4; rx += 10) {
          ctx.fillStyle = '#464f57';
          ctx.fillRect(rx, y0, 5, h);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(rx, y0, 5, h);
        }
      };
      drawBellows(g.yTop - 22, 22);
      drawBellows(g.yBottom, 22);

      ctx.fillStyle = '#6e767d';
      ctx.fillRect(g.x0, g.yTop, g.x1 - g.x0, g.yBottom - g.yTop);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x0, g.yTop, g.x1 - g.x0, g.yBottom - g.yTop);

      ctx.fillStyle = 'rgba(255,250,235,0.18)';
      for (let x = g.x0 + 10; x < g.x1 - 6; x += 14) {
        ctx.fillRect(x, g.yTop + 8, 4, g.yBottom - g.yTop - 16);
      }
      ctx.strokeStyle = '#262b30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo((g.x0 + g.x1) / 2, g.yTop);
      ctx.lineTo((g.x0 + g.x1) / 2, g.yBottom);
      ctx.stroke();

      ctx.fillStyle = '#e8a91c';
      ctx.fillRect(g.x0 + 1, g.yTop + 2, 5, g.yBottom - g.yTop - 4);
      ctx.fillRect(g.x1 - 6, g.yTop + 2, 5, g.yBottom - g.yTop - 4);
    }
  }

  private drawCoachFloors(): void {
    const ctx = this.ctx;
    for (const c of COACHES) {
      if (c.floorStyle === 'meme') {
        // Festive warm marigold-cream floor with alternating subtle carnival stripes!
        ctx.fillStyle = '#f7e8ca';
        ctx.fillRect(c.x0, WORLD.floorTop, c.x1 - c.x0, WORLD.floorBottom - WORLD.floorTop);
        const stripeW = 46;
        for (let sx = c.x0; sx < c.x1; sx += stripeW * 2) {
          ctx.fillStyle = 'rgba(240,154,32,0.14)';
          ctx.fillRect(sx, WORLD.floorTop, Math.min(stripeW, c.x1 - sx), WORLD.floorBottom - WORLD.floorTop);
        }
        // Subtle confetti flecks across floor
        ctx.fillStyle = 'rgba(224,79,43,0.16)';
        for (let fx = c.x0 + 38; fx < c.x1 - 30; fx += 92) {
          ctx.fillRect(fx, WORLD.floorTop + 26 + ((fx * 7) % 28), 6, 3);
          ctx.fillRect(fx + 28, WORLD.floorBottom - 44 + ((fx * 3) % 18), 5, 3);
        }
      } else {
        const pat =
          c.floorStyle === 'ac2' ? this.patterns.ac2Floor
          : c.floorStyle === 'ac3' ? this.patterns.ac3Floor
          : c.floorStyle === 'pantry' ? this.patterns.pantryFloor
          : this.patterns.sleeperFloor;

        ctx.fillStyle = pat || '#ead9bc';
        ctx.fillRect(c.x0, WORLD.floorTop, c.x1 - c.x0, WORLD.floorBottom - WORLD.floorTop);
      }

      // Ambient occlusion strips along walls
      const topAO = ctx.createLinearGradient(0, WORLD.floorTop, 0, WORLD.floorTop + 24);
      topAO.addColorStop(0, 'rgba(51,36,26,0.16)');
      topAO.addColorStop(1, 'rgba(51,36,26,0)');
      ctx.fillStyle = topAO;
      ctx.fillRect(c.x0, WORLD.floorTop, c.x1 - c.x0, 24);

      const botAO = ctx.createLinearGradient(0, WORLD.floorBottom - 18, 0, WORLD.floorBottom);
      botAO.addColorStop(0, 'rgba(51,36,26,0)');
      botAO.addColorStop(1, 'rgba(51,36,26,0.15)');
      ctx.fillStyle = botAO;
      ctx.fillRect(c.x0, WORLD.floorBottom - 18, c.x1 - c.x0, 18);

      // Central aisle runner strip (A1 maroon carpet, D1 festive saffron-cream runner!)
      if (c.floorStyle === 'ac2' && this.patterns.ac2Carpet) {
        ctx.fillStyle = this.patterns.ac2Carpet;
        ctx.fillRect(c.x0 + 24, WORLD.aisleTop + 12, c.x1 - c.x0 - 48, WORLD.aisleBottom - WORLD.aisleTop - 24);
        ctx.strokeStyle = '#e3b95c';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x0 + 28, WORLD.aisleTop + 16, c.x1 - c.x0 - 56, WORLD.aisleBottom - WORLD.aisleTop - 32);
      } else if (c.floorStyle === 'meme') {
        const rx = c.x0 + 22;
        const ry = WORLD.aisleTop + 10;
        const rw = c.x1 - c.x0 - 44;
        const rh = WORLD.aisleBottom - WORLD.aisleTop - 20;
        ctx.fillStyle = '#d96b1f';
        ctx.fillRect(rx, ry, rw, rh);
        // Alternating saffron-cream diagonal chevron-style bands
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        for (let cx = rx - rh; cx < rx + rw + rh; cx += 64) {
          ctx.fillStyle = '#f8e6bd';
          ctx.beginPath();
          ctx.moveTo(cx, ry);
          ctx.lineTo(cx + 28, ry);
          ctx.lineTo(cx + 28 - rh * 0.35, ry + rh);
          ctx.lineTo(cx - rh * 0.35, ry + rh);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        // Vermilion & brass-gold braided runner border
        ctx.strokeStyle = '#9e2c1a';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#f5c842';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
      } else {
        const runnerCol =
          c.floorStyle === 'ac3' ? 'rgba(54,101,125,0.08)'
          : c.floorStyle === 'pantry' ? 'rgba(51,36,26,0.06)'
          : 'rgba(200,154,61,0.11)';
        ctx.fillStyle = runnerCol;
        ctx.fillRect(c.x0 + 18, WORLD.aisleTop + 10, c.x1 - c.x0 - 36, WORLD.aisleBottom - WORLD.aisleTop - 20);
      }

      // Painted floor coach stencil
      ctx.save();
      ctx.fillStyle =
        c.floorStyle === 'ac2' ? 'rgba(246,236,217,0.22)'
        : c.floorStyle === 'meme' ? 'rgba(75,35,56,0.28)'
        : 'rgba(51,36,26,0.14)';
      ctx.font = '800 28px Fraunces, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.label, c.x0 + 54, (WORLD.aisleTop + WORLD.aisleBottom) / 2);
      ctx.restore();
    }
  }

  private drawFlatFloorDetails(geom: WorldGeometry): void {
    const ctx = this.ctx;
    for (const p of geom.props) {
      if (p.kind === 'mat' || p.kind === 'door-mat') {
        ctx.fillStyle = p.kind === 'mat' ? '#8c4b34' : '#7d5533';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        rr(ctx, p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#e8c488';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        rr(ctx, p.x + 5, p.y + 5, p.w - 10, p.h - 10, 3);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  private drawUnderBerthLuggage(geom: WorldGeometry): void {
    const ctx = this.ctx;
    for (const bag of geom.luggage) {
      ctx.fillStyle = 'rgba(51,36,26,0.22)';
      rr(ctx, bag.x + 2, bag.y - 2, bag.w, bag.h, 4);
      ctx.fill();
      ctx.fillStyle = bag.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      rr(ctx, bag.x, bag.y, bag.w, bag.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c89a3d';
      ctx.fillRect(bag.x + bag.w / 2 - 7, bag.y - 2, 14, 4);
      ctx.strokeRect(bag.x + bag.w / 2 - 7, bag.y - 2, 14, 4);
    }
  }

  private drawWashrooms(geom: WorldGeometry): void {
    const ctx = this.ctx;
    for (const w of geom.washrooms) {
      ctx.fillStyle = this.patterns.washFloor || '#d9e7e4';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      ctx.fillStyle = '#eef4f5';
      ctx.strokeStyle = '#4e636e';
      ctx.lineWidth = 2.2;
      if (w.label === 'WC') {
        rr(ctx, w.x + 28, w.y + 20, 44, 56, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c7d9dc';
        ctx.beginPath();
        ctx.arc(w.x + 50, w.y + 48, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#365466';
        rr(ctx, w.x + w.w - 14, w.y + w.h - 46, 14, 38, 3);
        ctx.fill();
      } else {
        ctx.fillStyle = '#b4c6c9';
        rr(ctx, w.x + 18, w.y + 22, 102, 42, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f4f9fa';
        ctx.beginPath();
        ctx.ellipse(w.x + 69, w.y + 43, 24, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5c6670';
        ctx.beginPath();
        ctx.arc(w.x + 69, w.y + 43, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(46,74,99,0.55)';
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(w.label, w.x + w.w / 2, w.y + w.h - 16);
    }
  }

  private drawYSortedScene(
    geom: WorldGeometry,
    player: PlayerState,
    npcs: NpcPlacement[],
    hawker: HawkerState,
    t: number,
    haltActive: boolean,
    haltName: string,
  ): void {
    const items: { sortY: number; draw: () => void }[] = [];

    for (const p of geom.partitions) {
      items.push({ sortY: p.y + p.h, draw: () => this.drawPartition(p) });
    }
    for (const b of geom.berths) {
      items.push({ sortY: b.y + b.h, draw: () => this.drawBerth(b) });
    }
    for (const tb of geom.tables) {
      items.push({ sortY: tb.y + tb.h, draw: () => this.drawTable(tb, t) });
    }
    for (const ct of geom.counters) {
      items.push({ sortY: ct.y + ct.h, draw: () => this.drawCounter(ct) });
    }
    for (const pr of geom.props) {
      if (pr.kind === 'mat' || pr.kind === 'door-mat') continue;
      if (pr.kind.startsWith('platform-') && !haltActive) continue;
      items.push({
        sortY: pr.kind === 'platform-nameboard' || pr.kind === 'platform-clock' ? WORLD.platformTop + 2 : pr.y + pr.h,
        draw: () => this.drawProp(pr, t, haltName),
      });
    }
    for (const n of npcs) {
      // Defence in depth: even if a caller passes the unfiltered list,
      // platform figures never draw beside a moving train.
      if (!haltActive && isPlatformNpc(n)) continue;
      items.push({ sortY: n.sortY ?? n.y, draw: () => this.drawNpc(n, t) });
    }
    items.push({ sortY: hawker.y, draw: () => this.drawHawker(hawker) });
    items.push({ sortY: player.y, draw: () => this.drawPlayer(player, t) });

    items.sort((a, b) => a.sortY - b.sortY);
    for (const it of items) it.draw();
  }

  private drawPartition(p: PartitionDef): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(51,36,26,0.18)';
    ctx.fillRect(p.x + 5, p.y + 4, p.w, p.h);

    ctx.fillStyle = p.coach === 'A1' ? '#e7dcc8' : (p.coach === 'B2' ? '#d8d5c7' : (p.coach === 'D1' ? '#f3d9a8' : '#e5d4b1'));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    rr(ctx, p.x, p.y, p.w, p.h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c89a3d';
    ctx.fillRect(p.x + 2, p.y + 4, p.w - 4, 8);

    ctx.fillStyle = '#9aa6b0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h - 4, p.w / 2 + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (p.curtain && p.curtainColor) {
      // Gathered tied-back curtain bundle on aisle post
      ctx.fillStyle = p.curtainColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      rr(ctx, p.x - 4, p.y + p.h - 32, p.w + 8, 22, 6);
      ctx.fill();
      ctx.stroke();
      // Gold tie-band
      ctx.fillStyle = '#e3b95c';
      ctx.fillRect(p.x - 4, p.y + p.h - 23, p.w + 8, 4);
    }
  }

  private drawBerth(b: BerthDef): void {
    const ctx = this.ctx;
    const depthFace = b.orientation === 'vert' ? 16 : 14;

    ctx.fillStyle = 'rgba(51,36,26,0.24)';
    rr(ctx, b.x + 4, b.y + 8, b.w + 2, b.h + 4, 8);
    ctx.fill();

    ctx.fillStyle = b.shade;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    rr(ctx, b.x, b.y + depthFace * 0.45, b.w, b.h - depthFace * 0.45, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = b.color;
    rr(ctx, b.x, b.y, b.w, b.h - depthFace * 0.55, 7);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = b.trim;
    ctx.lineWidth = 1.6;
    rr(ctx, b.x + 5, b.y + 5, b.w - 10, b.h - depthFace * 0.55 - 10, 4);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(18,28,38,0.28)';
    ctx.lineWidth = 1.2;
    if (b.orientation === 'vert') {
      ctx.beginPath();
      ctx.moveTo(b.x + 6, b.y + 62);
      ctx.lineTo(b.x + b.w - 6, b.y + 62);
      ctx.moveTo(b.x + 6, b.y + 106);
      ctx.lineTo(b.x + b.w - 6, b.y + 106);
      ctx.stroke();

      ctx.fillStyle = b.ac ? '#fbf6ea' : '#f1e5cd';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, b.x + 9, b.y + 10, b.w - 18, 30, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.blanket;
      rr(ctx, b.x + 8, b.y + b.h - 60, b.w - 16, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,249,236,0.45)';
      ctx.fillRect(b.x + 9, b.y + b.h - 46, b.w - 18, 5);

      ctx.fillStyle = '#e3b95c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      rr(ctx, b.x + b.w / 2 - 11, b.y + b.h - 14, 22, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '800 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.number), b.x + b.w / 2, b.y + b.h - 7.5);
    } else {
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, b.y + 6);
      ctx.lineTo(b.x + b.w / 2, b.y + b.h - depthFace * 0.55 - 6);
      ctx.stroke();

      if (!b.occupied) {
        const px = b.pillowSide === 'west' ? b.x + 10 : b.x + b.w - 46;
        ctx.fillStyle = b.ac ? '#fbf6ea' : '#f1e5cd';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        rr(ctx, px, b.y + 12, 36, b.h - 32, 9);
        ctx.fill();
        ctx.stroke();

        const bx = b.pillowSide === 'west' ? b.x + b.w - 62 : b.x + 14;
        ctx.fillStyle = b.blanket;
        rr(ctx, bx, b.y + 11, 48, b.h - 30, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,249,236,0.45)';
        ctx.fillRect(bx + 18, b.y + 12, 5, b.h - 32);
      } else {
        for (let ci = 0; ci < 3; ci++) {
          ctx.save();
          ctx.translate(b.x + 22 + ci * 10, b.y + 20 + (ci % 2) * 4);
          ctx.rotate((ci - 1) * 0.3);
          ctx.fillStyle = '#fdf8ec';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          rr(ctx, -5, -7, 10, 14, 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.fillStyle = '#e3b95c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      rr(ctx, b.x + b.w / 2 - 11, b.y + 3, 22, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '800 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.number), b.x + b.w / 2, b.y + 9.5);
    }
  }

  private drawTable(tb: TableDef, t: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(51,36,26,0.22)';
    rr(ctx, tb.x + 3, tb.y + 8, tb.w, tb.h, 7);
    ctx.fill();
    ctx.fillStyle = '#6e4522';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    rr(ctx, tb.x, tb.y + 6, tb.w, tb.h - 2, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.patterns.teak || '#b77d48';
    rr(ctx, tb.x, tb.y, tb.w, tb.h - 6, 7);
    ctx.fill();
    ctx.stroke();

    if (tb.lamp) {
      const glow = 0.85 + Math.sin(t * 2.5 + tb.x * 0.02) * 0.15;
      ctx.fillStyle = `rgba(255,220,130,${0.25 * glow})`;
      ctx.beginPath();
      ctx.arc(tb.x + tb.w / 2, tb.y + 18, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    if (tb.prop === 'tiffin-flower') {
      ctx.fillStyle = '#e8a91c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tb.x + 22, tb.y + 18, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d94f2b';
      ctx.beginPath();
      ctx.arc(tb.x + 48, tb.y + 22, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (tb.prop === 'cards') {
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(tb.x + 24 + i * 11, tb.y + 19 + (i % 2) * 3);
        ctx.rotate((i - 1) * 0.28);
        ctx.fillStyle = '#fdf8ec';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        rr(ctx, -6, -8, 12, 16, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (tb.prop === 'newspaper') {
      ctx.save();
      ctx.translate(tb.x + 34, tb.y + 21);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#ede5d2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      rr(ctx, -16, -10, 32, 20, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(51,36,26,0.35)';
      ctx.fillRect(-12, -5, 24, 2);
      ctx.fillRect(-12, 0, 18, 2);
      ctx.fillRect(-12, 5, 20, 2);
      ctx.restore();
    } else if (tb.prop === 'book') {
      ctx.fillStyle = '#9e322a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      rr(ctx, tb.x + 16, tb.y + 12, 24, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8f0df';
      ctx.fillRect(tb.x + 20, tb.y + 14, 16, 14);
    } else if (tb.prop === 'powerbank') {
      ctx.fillStyle = '#2d3748';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      rr(ctx, tb.x + 18, tb.y + 14, 18, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tb.x + 36, tb.y + 20);
      ctx.quadraticCurveTo(tb.x + 48, tb.y + 14, tb.x + 54, tb.y + 24);
      ctx.stroke();
    } else if (tb.prop === 'chai-glass') {
      ctx.fillStyle = '#c88246';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tb.x + 22, tb.y + 20, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tb.x + 42, tb.y + 18, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#c8d2da';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tb.x + tb.w - 18, tb.y + 18, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawCounter(ct: CounterDef): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(51,36,26,0.22)';
    rr(ctx, ct.x + 4, ct.y + 10, ct.w, ct.h, 8);
    ctx.fill();

    ctx.fillStyle = ct.kind === 'crate-shelf' ? '#6d4a2f' : '#6f7c85';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, ct.x, ct.y + 10, ct.w, ct.h - 4, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ct.kind === 'crate-shelf' ? '#9e7045' : '#cfd7dc';
    rr(ctx, ct.x, ct.y, ct.w, ct.h - 14, 8);
    ctx.fill();
    ctx.stroke();

    if (ct.kind === 'pantry-main') {
      const sx = ct.x + 92;
      const sy = ct.y + 28;
      ctx.fillStyle = '#e3b95c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c89a3d';
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const bx = ct.x + 195 + i * 74;
        ctx.fillStyle = '#d4a362';
        ctx.beginPath();
        ctx.ellipse(bx, ct.y + 28, 24, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = i === 1 ? '#b85a27' : '#d6822f';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(bx + k * 8.5, ct.y + 28 + (k === 0 ? -4 : 3.5), 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.fillStyle = '#9aa8b2';
      rr(ctx, ct.x + 428, ct.y + 12, 104, 34, 6);
      ctx.fill();
      ctx.stroke();
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = r === 0 && c < 2 ? '#c78349' : '#f1f5f7';
          ctx.beginPath();
          ctx.arc(ct.x + 445 + c * 22, ct.y + 21 + r * 15, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (ct.kind === 'crate-shelf') {
      const cols = ['#d97b38', '#4d8252', '#c89a3d'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        rr(ctx, ct.x + 16 + i * 84, ct.y + 12, 72, 38, 5);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#e8eff2';
      ctx.beginPath();
      ctx.arc(ct.x + 56, ct.y + 30, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d94f2b';
      rr(ctx, ct.x + 116, ct.y + 14, 72, 34, 6);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawProp(pr: PropDef, t: number, haltName: string): void {
    const ctx = this.ctx;
    switch (pr.kind) {
      case 'luggage-stack': {
        const bags = [
          { dx: 6, dy: 6, w: 54, h: 36, col: '#9e472c' },
          { dx: 10, dy: 46, w: 48, h: 32, col: '#3e6e58' },
          { dx: 6, dy: 82, w: 52, h: 28, col: '#c89a3d' },
        ];
        for (const b of bags) {
          ctx.fillStyle = 'rgba(51,36,26,0.22)';
          rr(ctx, pr.x + b.dx + 3, pr.y + b.dy + 5, b.w, b.h, 6);
          ctx.fill();
          ctx.fillStyle = b.col;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          rr(ctx, pr.x + b.dx, pr.y + b.dy, b.w, b.h, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#33241a';
          ctx.fillRect(pr.x + b.dx + 12, pr.y + b.dy, 4, b.h);
          ctx.fillRect(pr.x + b.dx + b.w - 16, pr.y + b.dy, 4, b.h);
        }
        break;
      }
      case 'tiffin-tower':
        ctx.fillStyle = 'rgba(51,36,26,0.2)';
        ctx.beginPath();
        ctx.arc(pr.x + 25, pr.y + 26, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4a34c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pr.x + 23, pr.y + 22, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'brake-wheel':
        ctx.fillStyle = '#d94f2b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pr.x + 15, pr.y + 15, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8c488';
        ctx.beginPath();
        ctx.arc(pr.x + 15, pr.y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'ladle-rack':
        ctx.strokeStyle = '#5c6670';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y + 4);
        ctx.lineTo(pr.x + pr.w, pr.y + 4);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const lx = pr.x + 18 + i * 28;
          ctx.fillStyle = '#8b96a1';
          ctx.fillRect(lx - 1.5, pr.y + 4, 3, 12);
          ctx.beginPath();
          ctx.arc(lx, pr.y + 16, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'lamp-sconce':
        ctx.fillStyle = '#e3b95c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pr.x + 6, pr.y + 6, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,224,138,0.28)';
        ctx.beginPath();
        ctx.arc(pr.x + 6, pr.y + 6, 15, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'platform-bench':
        ctx.fillStyle = 'rgba(20,16,10,0.24)';
        rr(ctx, pr.x + 4, pr.y + 8, pr.w, pr.h, 5);
        ctx.fill();
        ctx.fillStyle = '#d99e26';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        rr(ctx, pr.x, pr.y, pr.w, pr.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#785012';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pr.x + 4, pr.y + 12);
        ctx.lineTo(pr.x + pr.w - 4, pr.y + 12);
        ctx.moveTo(pr.x + 4, pr.y + 22);
        ctx.lineTo(pr.x + pr.w - 4, pr.y + 22);
        ctx.stroke();
        break;
      case 'platform-chai-stall': {
        // Warm glowing canopy glow
        const g = ctx.createRadialGradient(pr.x + pr.w / 2, pr.y + pr.h / 2, 12, pr.x + pr.w / 2, pr.y + pr.h / 2, 110);
        g.addColorStop(0, 'rgba(255,204,96,0.34)');
        g.addColorStop(1, 'rgba(255,204,96,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pr.x + pr.w / 2, pr.y + pr.h / 2, 110, 0, Math.PI * 2);
        ctx.fill();

        // Striped awning roof (custom color for Jalebi-Fafda stall vs classic red chai awning!)
        ctx.fillStyle = 'rgba(20,16,10,0.28)';
        rr(ctx, pr.x + 5, pr.y + 8, pr.w, pr.h, 7);
        ctx.fill();
        const stripes = 8;
        const sw = pr.w / stripes;
        const stripeCol = pr.color || '#c9432b';
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? stripeCol : '#f7ead0';
          ctx.fillRect(pr.x + i * sw, pr.y, sw + 0.5, pr.h);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        rr(ctx, pr.x, pr.y, pr.w, pr.h, 7);
        ctx.stroke();
        // Plaque
        ctx.fillStyle = '#1b2b3d';
        rr(ctx, pr.x + 28, pr.y + 22, pr.w - 56, 22, 4);
        ctx.fill();
        ctx.fillStyle = '#f2c94c';
        ctx.font = '800 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pr.label || 'CHAI STALL', pr.x + pr.w / 2, pr.y + 33.5);
        break;
      }
      case 'platform-trolley':
        ctx.fillStyle = 'rgba(20,16,10,0.25)';
        rr(ctx, pr.x + 4, pr.y + 7, pr.w, pr.h, 5);
        ctx.fill();
        ctx.fillStyle = '#c43a2b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        rr(ctx, pr.x, pr.y, pr.w, pr.h, 5);
        ctx.fill();
        ctx.stroke();
        // Brass parcel boxes on trolley
        ctx.fillStyle = '#d4a362';
        rr(ctx, pr.x + 8, pr.y + 6, 36, 28, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4e7c64';
        rr(ctx, pr.x + 48, pr.y + 9, 28, 22, 3);
        ctx.fill();
        ctx.stroke();
        break;
      case 'platform-crate':
        ctx.fillStyle = 'rgba(20,16,10,0.24)';
        rr(ctx, pr.x + 3, pr.y + 6, pr.w, pr.h, 4);
        ctx.fill();
        ctx.fillStyle = pr.color || '#9c6838';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        rr(ctx, pr.x, pr.y, pr.w, pr.h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(51,36,26,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pr.x + 4, pr.y + pr.h / 2);
        ctx.lineTo(pr.x + pr.w - 4, pr.y + pr.h / 2);
        ctx.stroke();
        break;
      case 'platform-nameboard':
        ctx.fillStyle = '#f2c230';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        rr(ctx, pr.x, pr.y, pr.w, pr.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pr.label || haltName.toUpperCase(), pr.x + pr.w / 2, pr.y + pr.h / 2 + 1);
        break;
      case 'platform-clock': {
        const cx = pr.x + pr.w / 2;
        const cy = pr.y + pr.h / 2;
        const rad = pr.w / 2;
        ctx.fillStyle = '#f7f1e3';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Animated hands
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(t * 0.4) * (rad - 7), cy + Math.sin(t * 0.4) * (rad - 7));
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(t * 0.08 - 1.2) * (rad - 11), cy + Math.sin(t * 0.08 - 1.2) * (rad - 11));
        ctx.stroke();
        break;
      }
      default:
        break;
    }
  }

  private drawNpcFallback(n: NpcPlacement, bob: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(n.x, n.y + bob);
    // Charming hand-inked placeholder silhouette until PNG sprite loads
    ctx.fillStyle = n.fallbackColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, -24, -64, 48, 56, 16);
    ctx.fill();
    ctx.stroke();
    // Accent scarf/sash
    ctx.fillStyle = n.fallbackAccent;
    ctx.fillRect(-18, -46, 36, 12);
    ctx.strokeRect(-18, -46, 36, 12);
    // Head
    ctx.fillStyle = '#d79e72';
    ctx.beginPath();
    ctx.arc(0, -78, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Eyes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5.5, -79, 2.2, 0, Math.PI * 2);
    ctx.arc(5.5, -79, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawNpc(n: NpcPlacement, t: number): void {
    const ctx = this.ctx;
    if (n.seat) {
      const s = n.seat;
      ctx.fillStyle = 'rgba(34,24,16,0.24)';
      rr(ctx, s.x + 3, s.y + 16, s.w, s.h, 7);
      ctx.fill();
      ctx.fillStyle = '#5a6670';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(s.x + 8, s.y + s.h - 2, 7, 16);
      ctx.strokeRect(s.x + 8, s.y + s.h - 2, 7, 16);
      ctx.fillRect(s.x + s.w - 15, s.y + s.h - 2, 7, 16);
      ctx.strokeRect(s.x + s.w - 15, s.y + s.h - 2, 7, 16);
      ctx.fillStyle = s.shade;
      rr(ctx, s.x, s.y + 8, s.w, s.h - 4, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.color;
      rr(ctx, s.x, s.y, s.w, s.h - 8, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = s.trim;
      ctx.lineWidth = 1.4;
      rr(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 16, 4);
      ctx.stroke();
    }

    // Subtle pulsing saffron-gold aura beneath Pan-India Meme Legends!
    if (n.memeId) {
      const mPulse = 0.72 + Math.sin(t * 3.8 + n.x * 0.015) * 0.28;
      ctx.save();
      ctx.fillStyle = `rgba(255,180,36,${0.18 * mPulse})`;
      ctx.strokeStyle = `rgba(224,90,43,${0.48 * mPulse})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y - 2, n.w * 0.42, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(34,24,16,0.26)';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y - 2, n.id === 'card-squad' ? n.w * 0.43 : n.w * 0.34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animate GIF-extracted idle frames (_f0 -> _f1 -> _f2) at ~3.5 fps staggered loop!
    const rawFrames = this.animSprites[n.sprite];
    const animLoaded = rawFrames
      ? rawFrames.filter((im): im is HTMLImageElement => Boolean(im && im.complete && im.naturalWidth > 0))
      : [];
    const img =
      animLoaded.length >= 2
        ? animLoaded[Math.floor(t * 3.5 + n.x * 0.017) % animLoaded.length]
        : this.sprites[n.sprite];

    const bob = animLoaded.length >= 2
      ? Math.sin(t * 2.2 + n.x * 0.01) * 0.6
      : Math.sin(t * 2.2 + n.x * 0.01) * 1.1;

    if (!img) {
      if (drawCustomCrowdNpc(ctx, n.sprite, n.x, n.y, t)) return;
      this.drawNpcFallback(n, bob);
      return;
    }

    // Aspect-preserving bottom-baseline alignment + crisp downscaled rendering
    const natW = img.naturalWidth || n.w;
    const natH = img.naturalHeight || n.h;
    const scale = Math.min(n.w / natW, n.h / natH);
    const dw = natW * scale;
    const dh = natH * scale;
    ctx.save();
    ctx.translate(n.x, n.y + bob);
    if (n.flip) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -dw / 2, -dh + 8, dw, dh);
    ctx.restore();
  }

  private drawHawker(h: HawkerState): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(34,24,16,0.3)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y - 2, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const img = this.sprites[h.frame];
    if (!img) return;
    const bob = Math.abs(Math.sin(h.stride)) * 3.5;
    ctx.save();
    ctx.translate(h.x, h.y - bob);
    if (h.dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -62, -130, 124, 138);
    ctx.restore();
  }

  private drawPlayer(p: PlayerState, t: number): void {
    const ctx = this.ctx;
    const pulse = 0.85 + Math.sin(t * 4) * 0.15;
    ctx.strokeStyle = `rgba(232,169,28,${0.55 * pulse})`;
    ctx.fillStyle = `rgba(232,169,28,${0.14 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 2, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(34,24,16,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, 21, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = this.sprites[p.frame];
    if (!img) return;
    const moving = p.speedMag > 6;
    const bob = moving ? Math.abs(Math.sin(p.walkPhase * Math.PI)) * 4.5 : Math.sin(t * 2.5) * 1.1;
    const tilt = moving && p.facing === 'right' ? 0.025 : (moving && p.facing === 'left' ? -0.025 : 0);

    ctx.save();
    ctx.translate(p.x, p.y - bob);
    ctx.rotate(tilt);
    if (p.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -56, -125, 112, 132);
    ctx.restore();
    // Vanu is NOT drawn here: Y-sorted scene + walls/berths painted over her.
    // She renders in the topmost overlay pass (11b) with her hint bubble.
  }

  private drawCutawayWalls(geom: WorldGeometry, haltActive: boolean): void {
    const ctx = this.ctx;
    for (const c of COACHES) {
      ctx.fillStyle = c.exteriorColor;
      ctx.fillRect(c.x0, WORLD.northWallTop, c.x1 - c.x0, 9);
      ctx.fillStyle = '#efe0c4';
      ctx.fillRect(c.x0, WORLD.northWallTop + 9, c.x1 - c.x0, 15);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(c.x0, WORLD.northWallTop, c.x1 - c.x0, WORLD.northWallBottom - WORLD.northWallTop);

      ctx.fillStyle = '#e5d4b1';
      ctx.fillRect(c.x0, WORLD.floorTop, 12, WORLD.floorBottom - WORLD.floorTop);
      ctx.strokeRect(c.x0, WORLD.floorTop, 12, WORLD.floorBottom - WORLD.floorTop);
      ctx.fillRect(c.x1 - 12, WORLD.floorTop, 12, WORLD.floorBottom - WORLD.floorTop);
      ctx.strokeRect(c.x1 - 12, WORLD.floorTop, 12, WORLD.floorBottom - WORLD.floorTop);

      for (const g of GANGWAYS) {
        if (Math.abs(c.x1 - g.x0) < 2) {
          ctx.fillStyle = '#6e767d';
          ctx.fillRect(c.x1 - 13, g.yTop, 15, g.yBottom - g.yTop);
        }
        if (Math.abs(c.x0 - g.x1) < 2) {
          ctx.fillStyle = '#6e767d';
          ctx.fillRect(c.x0 - 2, g.yTop, 15, g.yBottom - g.yTop);
        }
      }

      ctx.fillStyle = '#efe0c4';
      ctx.fillRect(c.x0, WORLD.southWallTop, c.x1 - c.x0, WORLD.southWallRimBottom - WORLD.southWallTop);
      ctx.fillStyle = c.exteriorColor;
      ctx.fillRect(c.x0, WORLD.southWallRimBottom, c.x1 - c.x0, WORLD.southWallBottom - WORLD.southWallRimBottom);
      ctx.fillStyle = c.stripeColor;
      ctx.fillRect(c.x0 + 2, WORLD.southWallRimBottom + 13, c.x1 - c.x0 - 4, 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(c.x0, WORLD.southWallTop, c.x1 - c.x0, WORLD.southWallBottom - WORLD.southWallTop);
      ctx.beginPath();
      ctx.moveTo(c.x0, WORLD.southWallRimBottom);
      ctx.lineTo(c.x1, WORLD.southWallRimBottom);
      ctx.stroke();
      // Exterior panel seams + rivet row: the south flank is a riveted
      // steel coach side, not a flat colour band.
      ctx.strokeStyle = 'rgba(10,16,24,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let px = c.x0 + 112; px < c.x1 - 40; px += 112) {
        ctx.moveTo(px, WORLD.southWallRimBottom + 2);
        ctx.lineTo(px, WORLD.southWallBottom - 2);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(246,236,217,0.55)';
      for (let rx = c.x0 + 18; rx < c.x1 - 10; rx += 36) {
        ctx.beginPath();
        ctx.arc(rx, WORLD.southWallBottom - 4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Lower skirt shadow so the body sits on its bogies
      ctx.fillStyle = 'rgba(10,14,20,0.30)';
      ctx.fillRect(c.x0, WORLD.southWallBottom - 3, c.x1 - c.x0, 3);
    }

    // Platform south exit doorways (visually open onto concrete platform when halted!)
    for (const d of geom.platformDoors) {
      if (haltActive) {
        ctx.fillStyle = '#c8c0b0';
        ctx.fillRect(d.x0, d.yTop, d.x1 - d.x0, d.yBottom - d.yTop);
        ctx.fillStyle = '#e5a922';
        ctx.fillRect(d.x0, d.yTop + 2, d.x1 - d.x0, 5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x0, d.yTop);
        ctx.lineTo(d.x0, d.yBottom);
        ctx.moveTo(d.x1, d.yTop);
        ctx.lineTo(d.x1, d.yBottom);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#5c6670';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(d.x0, d.yTop + 4, d.x1 - d.x0, d.yBottom - d.yTop - 8);
        ctx.strokeRect(d.x0, d.yTop + 4, d.x1 - d.x0, d.yBottom - d.yTop - 8);
      }
    }

    // Window slots & security bars
    for (const w of geom.windows) {
      const wy = w.side === 'north' ? WORLD.northWallTop + 4 : WORLD.southWallTop + 2;
      const wh = w.side === 'north' ? 16 : 9;
      ctx.fillStyle = w.coach === 'A1' ? '#95b9cc' : (w.coach === 'B2' ? '#a6c9d6' : '#cbe0e8');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(w.x, wy, w.w, wh);
      ctx.strokeRect(w.x, wy, w.w, wh);
      if (w.bars) {
        ctx.strokeStyle = '#5c6670';
        ctx.lineWidth = 1.3;
        for (let bx = w.x + 14; bx < w.x + w.w - 6; bx += 14) {
          ctx.beginPath();
          ctx.moveTo(bx, wy);
          ctx.lineTo(bx, wy + wh);
          ctx.stroke();
        }
      }
    }
  }

  private drawGangwayDoors(geom: WorldGeometry): void {
    const ctx = this.ctx;
    for (const d of geom.gangwayDoors) {
      const h = d.yBottom - d.yTop;
      const panelH = h / 2;
      const slide = d.open * (panelH - 6);

      const drawPair = (px: number) => {
        ctx.fillStyle = '#9aa6b0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(px - 5, d.yTop - slide, 10, panelH);
        ctx.strokeRect(px - 5, d.yTop - slide, 10, panelH);
        ctx.fillRect(px - 5, d.yTop + panelH + slide, 10, panelH);
        ctx.strokeRect(px - 5, d.yTop + panelH + slide, 10, panelH);
        ctx.fillStyle = '#d9ecf2';
        ctx.fillRect(px - 2, d.yTop - slide + 14, 4, 16);
        ctx.fillRect(px - 2, d.yTop + panelH + slide + panelH - 30, 4, 16);
      };
      drawPair(d.leftWallX - 6);
      drawPair(d.rightWallX + 6);
    }
  }

  private drawExteriorBadges(trainName = 'Swarna Vana Express'): void {
    const ctx = this.ctx;
    for (const c of COACHES) {
      const by = WORLD.southWallRimBottom + 4;
      const plate = (x: number, w: number, text: string, font: string) => {
        ctx.fillStyle = c.floorStyle === 'meme' ? '#4b2338' : '#16283c';
        ctx.strokeStyle = c.floorStyle === 'meme' ? '#ff9f1c' : '#e3b95c';
        ctx.lineWidth = 1.6;
        rr(ctx, x, by, w, 20, 4);
        ctx.fill();
        ctx.stroke();
        // Corner rivets
        ctx.fillStyle = '#e3b95c';
        for (const [rx, ry] of [[x + 4, by + 4], [x + w - 4, by + 4], [x + 4, by + 16], [x + w - 4, by + 16]] as const) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = c.floorStyle === 'meme' ? '#fff3d0' : '#f6ecd9';
        ctx.font = font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x + w / 2, by + 10.5);
      };

      // West-end coach class plate (A1 · 2AC etc.)
      ctx.font = '800 10px Inter, sans-serif';
      const badgeW = Math.max(106, Math.ceil(ctx.measureText(c.shortTag).width + 24));
      plate(c.x0 + 36, badgeW, c.shortTag, '800 10px Inter, sans-serif');

      // Centre destination board, as painted on Indian coach flanks
      const dest = trainName.toUpperCase().slice(0, 30);
      ctx.font = '700 8.5px Inter, sans-serif';
      const destW = Math.ceil(ctx.measureText(dest).width + 30);
      const destX = (c.x0 + c.x1) / 2 - destW / 2;
      if (destX > c.x0 + 36 + badgeW + 24) {
        plate(destX, destW, dest, '700 8.5px Inter, sans-serif');
      }

      // East-end coach number plate
      plate(c.x1 - 36 - 52, 52, c.label, '800 11px Inter, sans-serif');
    }
  }

  /** Festive fairy-light canopy dots & golden bunting pennants strung across D1 · MEME EXPRESS! */
  private drawMemeCoachFestiveCanopy(t: number): void {
    const d1 = COACHES.find((c) => c.floorStyle === 'meme');
    if (!d1) return;
    const ctx = this.ctx;
    const spanStart = d1.x0 + 32;
    const spanEnd = d1.x1 - 32;
    const pennantColors = ['#f5c842', '#ff9f1c', '#e05a2b', '#fdf3d0'];
    const bulbColors = ['#ffe27a', '#ff9f43', '#ff7675', '#fff5cc'];

    ctx.save();
    // 1. Scalloped tiny golden bunting along north wall rim (overhead canopy)
    const segW = 220;
    let flagIdx = 0;
    for (let sx = spanStart; sx < spanEnd - 20; sx += segW) {
      const ex = Math.min(spanEnd, sx + segW);
      const sw = ex - sx;
      const sway = Math.sin(t * 2.1 + sx * 0.01) * 1.4;
      const topY = WORLD.northWallBottom - 3;

      ctx.strokeStyle = 'rgba(51,36,26,0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.quadraticCurveTo(sx + sw / 2, topY + 18 + sway, ex, topY);
      ctx.stroke();

      const flags = Math.max(4, Math.floor(sw / 26));
      for (let i = 1; i < flags; i++) {
        const u = i / flags;
        const fx = sx + sw * u;
        const fy = topY + 4 * u * (1 - u) * (18 + sway);
        ctx.fillStyle = pennantColors[flagIdx++ % pennantColors.length];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(fx - 5, fy);
        ctx.lineTo(fx + 5, fy);
        ctx.lineTo(fx, fy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 2. Twinkling fairy-light canopy dots tracing north & south interior eaves
    const rows = [WORLD.northWallBottom + 3, WORLD.southWallTop - 3];
    for (let r = 0; r < rows.length; r++) {
      const ry = rows[r];
      ctx.strokeStyle = 'rgba(51,36,26,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(spanStart, ry);
      ctx.lineTo(spanEnd, ry);
      ctx.stroke();

      let bi = r * 2;
      for (let bx = spanStart + 18; bx < spanEnd - 10; bx += 44) {
        const twinkle = 0.55 + 0.45 * Math.sin(t * 4.2 + bi * 0.9);
        const col = bulbColors[bi % bulbColors.length];
        // Soft warm glow halo
        ctx.fillStyle = `rgba(255,214,102,${0.26 * twinkle})`;
        ctx.beginPath();
        ctx.arc(bx, ry, 7.5, 0, Math.PI * 2);
        ctx.fill();
        // Crisp bulb bead
        ctx.globalAlpha = 0.72 + twinkle * 0.28;
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(bx, ry, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 1;
        bi++;
      }
    }
    ctx.restore();
  }

  /** Festive Indian marigold & mango-leaf toran garlands draped across every vestibule! */
  private drawMarigoldTorans(t: number): void {
    const ctx = this.ctx;
    for (const g of GANGWAYS) {
      const sway = Math.sin(t * 2.8 + g.x0 * 0.01) * 1.4;
      const gx = g.x0 + 6;
      const gw = g.x1 - g.x0 - 12;
      const y = g.yTop - 16;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.quadraticCurveTo(gx + gw / 2, y + 10 + sway, gx + gw, y);
      ctx.stroke();
      const beads = 7;
      for (let i = 1; i < beads; i++) {
        const u = i / beads;
        const bx = gx + gw * u;
        const by = y + 4 * u * (1 - u) * (10 + sway);
        ctx.fillStyle = '#3e7a4e';
        ctx.beginPath();
        ctx.moveTo(bx - 3, by + 1);
        ctx.lineTo(bx + 3, by + 1);
        ctx.lineTo(bx, by + 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? '#f0a61a' : '#e05a2b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(bx, by + 1, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  /** Lively hopping platform pigeons pecking near the chai stall when halted. */
  private drawPlatformPigeons(t: number): void {
    const ctx = this.ctx;
    const spots = [
      { x: 2660, y: 650, p: 0.2 },
      { x: 2692, y: 668, p: 1.5 },
      { x: 2980, y: 656, p: 2.7 },
      { x: 3014, y: 642, p: 3.9 },
      { x: 3420, y: 662, p: 5.1 },
      { x: 4520, y: 654, p: 0.8 },
      { x: 5040, y: 664, p: 2.1 },
      { x: 5360, y: 648, p: 4.4 },
    ];
    for (const s of spots) {
      const hop = Math.max(0, Math.sin(t * 4.5 + s.p)) * 2.5;
      const peck = Math.sin(t * 2.8 + s.p * 2) > 0.65 ? 2 : 0;
      ctx.fillStyle = 'rgba(20,16,10,0.2)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 4, 6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b99a6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - hop, 5.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6c7c8c';
      ctx.beginPath();
      ctx.arc(s.x + 5, s.y - 2 - hop + peck, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e09a2b';
      ctx.beginPath();
      ctx.arc(s.x + 7.5, s.y - 1.5 - hop + peck, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private findObjectiveTarget(
    npcs: NpcPlacement[],
    hawker: HawkerState,
    objectiveNpcId: string | null | undefined,
  ): { x: number; y: number; h: number; side: 'north' | 'south' | 'center'; rx: number } | null {
    if (!objectiveNpcId) return null;
    for (const n of npcs) {
      if (matchObjectiveNpc(objectiveNpcId, n.id, n.archetypeId, n.name)) {
        return {
          x: n.x,
          y: n.y,
          h: n.h,
          side: n.side,
          rx: n.id === 'card-squad' ? Math.max(66, n.w * 0.48) : Math.max(46, n.w * 0.46),
        };
      }
    }
    if (matchObjectiveNpc(objectiveNpcId, 'hawker', 'chai-wallah', 'Chai Wallah')) {
      return { x: hawker.x, y: hawker.y, h: 132, side: 'north', rx: 48 };
    }
    return null;
  }

  private drawObjectiveFloorRing(
    npcs: NpcPlacement[],
    hawker: HawkerState,
    objectiveNpcId: string | null | undefined,
    t: number,
  ): void {
    const target = this.findObjectiveTarget(npcs, hawker, objectiveNpcId);
    if (!target) return;
    const ctx = this.ctx;
    const pulse = (t * 0.95) % 1;
    const breathe = 0.78 + Math.sin(t * 4.5) * 0.22;

    ctx.save();
    // Soft golden floor aura
    const aura = ctx.createRadialGradient(target.x, target.y - 2, 8, target.x, target.y - 2, target.rx * 1.38);
    aura.addColorStop(0, `rgba(245, 200, 66, ${0.34 * breathe})`);
    aura.addColorStop(0.6, `rgba(227, 180, 92, ${0.14 * breathe})`);
    aura.addColorStop(1, 'rgba(227, 180, 92, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y - 2, target.rx * 1.38, target.rx * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding pulse ripple
    const expand = 0.92 + pulse * 0.42;
    ctx.strokeStyle = `rgba(247, 205, 76, ${(1 - pulse) * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y - 2, target.rx * expand, target.rx * 0.36 * expand, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp inner brass ring
    ctx.strokeStyle = `rgba(255, 232, 138, ${0.88 * breathe})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y - 2, target.rx * 0.92, target.rx * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawWalkTargetRipple(target: { x: number; y: number; pulse: number }): void {
    const ctx = this.ctx;
    const pulse = ((target.pulse % 1) + 1) % 1;
    const rx = 10 + pulse * 20;
    const ry = rx * 0.44;
    const alpha = (1 - pulse) * 0.78;

    ctx.save();
    // Soft warm floor dot glow
    const glow = ctx.createRadialGradient(target.x, target.y, 1, target.x, target.y, 20);
    glow.addColorStop(0, 'rgba(245, 200, 66, 0.28)');
    glow.addColorStop(1, 'rgba(245, 200, 66, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding golden ripple ring
    ctx.strokeStyle = `rgba(245, 200, 66, ${alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp inner target ellipse
    ctx.fillStyle = 'rgba(255, 232, 138, 0.52)';
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 6.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawSarviHintBubble(
    player: PlayerState,
    rawHint: string,
    t: number,
    camera: CameraState,
    vpW: number,
    vpH: number,
    avoidRect: { x0: number; x1: number; y0: number; y1: number } | null,
  ): void {
    const text = rawHint.trim();
    if (!text) return;
    const ctx = this.ctx;

    const bob = player.speedMag > 6 ? Math.abs(Math.sin(player.walkPhase * Math.PI)) * 4.5 : Math.sin(t * 2.5) * 1.1;
    const anchor = vanuAnchor(player.x, player.y - bob, t);
    const sarviX = anchor.x;
    const sarviY = anchor.y;

    const viewLeft = camera.x - (vpW / 2) / camera.zoom;
    const viewRight = camera.x + (vpW / 2) / camera.zoom;
    const viewTop = camera.y - (vpH / 2) / camera.zoom;
    const viewBottom = camera.y + (vpH / 2) / camera.zoom;
    const padX = 12 / camera.zoom;
    const minLeft = viewLeft + padX;
    const maxRight = viewRight - padX;
    const minTop = Math.max(66, viewTop + OBJECTIVE_ZONE_PX / camera.zoom);
    const maxBottom = Math.min(WORLD.height - 12, viewBottom - 16 / camera.zoom);

    const maxBubbleW = Math.min(240, Math.max(120, maxRight - minLeft));
    const padH = 10;
    const starW = 13;
    const maxTextW = Math.max(64, maxBubbleW - padH * 2 - starW);

    ctx.save();
    ctx.font = SARVI_HINT_FONT;

    // Wrap cleanly to at most 2 compact lines (word-aware with graceful ellipsis)
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const next = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(next).width <= maxTextW || !cur) {
        cur = next;
      } else if (lines.length === 0) {
        lines.push(cur);
        cur = w;
      } else {
        cur = `${cur} ${w}`;
        while (cur.length > 1 && ctx.measureText(`${cur}…`).width > maxTextW) {
          cur = cur.slice(0, -1).trimEnd();
        }
        cur = `${cur}…`;
        break;
      }
    }
    if (cur) lines.push(cur);
    if (lines.length > 0 && ctx.measureText(lines[lines.length - 1]).width > maxTextW) {
      let last = lines[lines.length - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxTextW) {
        last = last.slice(0, -1).trimEnd();
      }
      lines[lines.length - 1] = `${last}…`;
    }

    const lineH = 14.5;
    const measuredW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const bw = Math.min(maxBubbleW, Math.ceil(measuredW + starW + padH * 2));
    const bh = lines.length > 1 ? 39 : 25;

    const headRect = { x0: player.x - 24, x1: player.x + 24, y0: player.y - 118, y1: player.y - 20 };
    const overlaps = (
      ax: number, ay: number,
      r: { x0: number; x1: number; y0: number; y1: number },
    ) => !(ax + bw + 4 < r.x0 || ax - 4 > r.x1 || ay + bh + 4 < r.y0 || ay - 4 > r.y1);
    const clampX = (x: number) => Math.max(minLeft, Math.min(maxRight - bw, x));
    const clampY = (y: number) => Math.max(minTop, Math.min(maxBottom - bh, y));

    const candidates: Array<{ x: number; y: number; side: 'right' | 'left' | 'top' }> = [
      { x: sarviX + 44, y: sarviY - bh / 2 - 4, side: 'right' }, // clear of Vanu sprite
      { x: player.x - 86 - bw, y: sarviY - bh / 2 - 4, side: 'left' }, // clear of Vanu sprite
      { x: clampX(sarviX - bw / 2), y: sarviY - 44 - bh, side: 'top' },
    ];
    if (avoidRect) {
      candidates.push({ x: clampX(sarviX - bw / 2), y: avoidRect.y1 + 8, side: 'top' });
      candidates.push({ x: clampX(sarviX - bw / 2), y: avoidRect.y0 - bh - 8, side: 'top' });
    }

    let chosen: { x: number; y: number; side: 'right' | 'left' | 'top' } | null = null;
    for (const c of candidates) {
      const cx = clampX(c.x);
      const cy = clampY(c.y);
      const fitsInside = Math.abs(cx - c.x) < 12 && Math.abs(cy - c.y) < 12;
      if (!fitsInside && c.side !== 'top') continue;
      if (overlaps(cx, cy, headRect)) continue;
      if (avoidRect && overlaps(cx, cy, avoidRect)) continue;
      chosen = { x: cx, y: cy, side: c.side };
      break;
    }
    let bx = chosen ? chosen.x : clampX(sarviX - bw / 2);
    let by = chosen ? chosen.y : clampY(sarviY - 44 - bh);
    if (!chosen) {
      // No candidate was clear: stack below the NPC bubble / player head
      // (never over them, never in the objective zone). If even that
      // cannot fit, the hint waits a frame instead of overlapping.
      const [placedHint] = layoutBubbles(
        [{ x: bx, y: by, w: bw, h: bh }],
        {
          minTop,
          maxBottom,
          minLeft,
          maxRight,
          avoid: avoidRect ? [avoidRect, headRect] : [headRect],
        },
      );
      if (!placedHint) { ctx.restore(); return; }
      bx = placedHint.x0;
      by = placedHint.y0;
    }
    const side = chosen ? chosen.side : 'top';

    // Subtle warm drop shadow
    ctx.fillStyle = 'rgba(22, 40, 60, 0.16)';
    rr(ctx, bx + 1.5, by + 2.5, bw, bh, 11);
    ctx.fill();

    // Cream pill with thin brass border
    ctx.fillStyle = '#fcf5e3';
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = 1.5;
    rr(ctx, bx, by, bw, bh, 11);
    ctx.fill();
    ctx.stroke();

    // Subtle directional tail pointing gently toward Sarvi
    ctx.fillStyle = '#fcf5e3';
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = 1.5;
    if (side === 'right' && bx >= sarviX + 12) {
      const ty = Math.max(by + 9, Math.min(by + bh - 9, sarviY - 2));
      ctx.beginPath();
      ctx.moveTo(bx + 1.5, ty - 4.5);
      ctx.lineTo(bx - 6.5, ty);
      ctx.lineTo(bx + 1.5, ty + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx, ty - 4.5);
      ctx.lineTo(bx - 6.5, ty);
      ctx.lineTo(bx, ty + 4.5);
      ctx.stroke();
    } else if (side === 'left' && bx + bw <= sarviX - 10) {
      const ty = Math.max(by + 9, Math.min(by + bh - 9, sarviY - 2));
      ctx.beginPath();
      ctx.moveTo(bx + bw - 1.5, ty - 4.5);
      ctx.lineTo(bx + bw + 6.5, ty);
      ctx.lineTo(bx + bw - 1.5, ty + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx + bw, ty - 4.5);
      ctx.lineTo(bx + bw + 6.5, ty);
      ctx.lineTo(bx + bw, ty + 4.5);
      ctx.stroke();
    } else if (by + bh <= sarviY - 12) {
      const tx = Math.max(bx + 12, Math.min(bx + bw - 12, sarviX));
      ctx.beginPath();
      ctx.moveTo(tx - 4.5, by + bh - 1.5);
      ctx.lineTo(tx, by + bh + 6);
      ctx.lineTo(tx + 4.5, by + bh - 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx - 4.5, by + bh);
      ctx.lineTo(tx, by + bh + 6);
      ctx.lineTo(tx + 4.5, by + bh);
      ctx.stroke();
    }

    // Tiny gold star prefix + deep navy ink hint text
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const firstLineY = lines.length > 1 ? by + 12.5 : by + bh / 2 + 0.5;
    ctx.fillStyle = '#c9973f';
    ctx.font = '700 10.5px Inter, sans-serif';
    ctx.fillText('✦', bx + padH, firstLineY);

    ctx.fillStyle = '#16283c';
    ctx.font = SARVI_HINT_FONT;
    lines.forEach((line, idx) => {
      ctx.fillText(line, bx + padH + starW, firstLineY + idx * lineH);
    });
    ctx.restore();
  }

  private drawSarvamBadges(
    player: PlayerState,
    npcs: NpcPlacement[],
    hawker: HawkerState,
    speakingNpc: string | null | undefined,
    xRayMode?: boolean,
    voiceLang?: VoiceLangCode,
    npcVoiceMeta?: Record<string, { speaker?: string; latencyMs?: number; source?: string; models?: string }>,
    camera?: CameraState,
    vpW = 1280,
    vpH = 640,
  ): void {
    const lang: VoiceLangCode = voiceLang ?? 'hi-IN';
    const ctx = this.ctx;
    const halfW = camera ? (vpW / 2) / camera.zoom + 80 : 1200;
    const minVisX = camera ? camera.x - halfW : 0;
    const maxVisX = camera ? camera.x + halfW : WORLD.width;

    // Identify nearest NPC within interaction range (used when X-Ray is off)
    let nearestId: string | null = null;
    let nearestDist = 175;
    for (const n of npcs) {
      const d = Math.hypot(player.x - n.x, player.y - n.y);
      if (d < nearestDist) { nearestDist = d; nearestId = n.id; }
    }
    const hDist = Math.hypot(player.x - hawker.x, player.y - hawker.y);
    if (hDist < nearestDist) { nearestId = 'hawker'; }

    const items: Array<{ id: string; name: string; x: number; y: number; h: number; side: 'north' | 'south' | 'center'; isSpeaking: boolean }> = [
      ...npcs
        .filter((n) => n.x >= minVisX && n.x <= maxVisX)
        .map((n) => ({
          id: n.id,
          name: n.name,
          x: n.x,
          y: n.y,
          h: n.h,
          side: n.side,
          isSpeaking: matchObjectiveNpc(speakingNpc, n.id, n.archetypeId, n.name),
        })),
      ...(hawker.x >= minVisX && hawker.x <= maxVisX
        ? [{
            id: 'hawker',
            name: 'Chai Wallah',
            x: hawker.x,
            y: hawker.y,
            h: 132,
            side: 'north' as const,
            isSpeaking: matchObjectiveNpc(speakingNpc, 'hawker', 'chai-wallah', 'Chai Wallah'),
          }]
        : []),
    ];

    // Cap simultaneous badges (speaker first, then nearest) and lay them
    // out de-overlapped below the objective-pill zone — in every mode,
    // not just X-Ray. A badge that cannot fit is dropped, never stacked
    // on top of another label.
    const shownItems = items
      .filter((it) => (xRayMode ? true : it.isSpeaking || it.id === nearestId))
      .sort((a, b) =>
        Number(b.isSpeaking) - Number(a.isSpeaking) ||
        Math.hypot(player.x - a.x, player.y - a.y) - Math.hypot(player.x - b.x, player.y - b.y))
      .slice(0, xRayMode ? 8 : 2);

    ctx.save();
    const measured = shownItems.map((it) => {
      const meta = npcVoiceMeta?.[it.name] ?? npcVoiceMeta?.[it.id];
      const profile = voiceForNpc(it.name, lang);
      const speaker = meta?.speaker ?? profile.speaker;
      const line1 = xRayMode
        ? `${meta?.models ?? '105B · bulbul:v4'}${meta?.source ? ` [${meta.source.toUpperCase()}${meta.latencyMs ? ` ${meta.latencyMs}ms` : ''}]` : ''}`
        : `bulbul · ${speaker}`;
      const line2 = xRayMode
        ? `${speaker}  ·  ${profile.pace.toFixed(2)}× / ${profile.pitch >= 0 ? '+' : ''}${profile.pitch.toFixed(2)}`
        : '';
      ctx.font = '700 8.5px "JetBrains Mono", Consolas, monospace';
      const w1 = ctx.measureText(line1).width;
      ctx.font = '600 8px "JetBrains Mono", Consolas, monospace';
      const w2 = line2 ? ctx.measureText(line2).width : 0;
      const bw = Math.max(w1, w2) + 14;
      const bh = xRayMode ? 24 : 14;
      const baseTop = xRayMode
        ? (it.side === 'south' ? Math.min(WORLD.height - bh - 6, it.y + 18) : it.y - it.h - 24)
        : (it.side === 'south' ? Math.min(WORLD.height - bh - 6, it.y + 10) : it.y - it.h - 14);
      return { it, line1, line2, bw, bh, bx: it.x - bw / 2, by: baseTop };
    });
    const viewTop = camera ? camera.y - (vpH / 2) / camera.zoom : 0;
    const badgeMinTop = camera
      ? Math.max(96, viewTop + OBJECTIVE_ZONE_PX / camera.zoom)
      : 96;
    const laidOut = layoutBubbles(
      measured.map((m) => ({ x: m.bx, y: m.by, w: m.bw, h: m.bh })),
      { minTop: badgeMinTop, maxBottom: WORLD.height - 4, gap: 4, maxSimultaneous: xRayMode ? 8 : 2 },
    );

    measured.forEach((m, i) => {
      const rect = laidOut[i];
      if (!rect) return;
      const { it, line1, line2, bw, bh } = m;
      const bx = rect.x0;
      const by = rect.y0;
      const cx = bx + bw / 2;

      ctx.fillStyle = it.isSpeaking ? 'rgba(192, 57, 31, 0.92)' : 'rgba(16, 28, 48, 0.88)';
      ctx.strokeStyle = it.isSpeaking ? '#ffd97a' : (xRayMode ? '#65d6ad' : 'rgba(242, 184, 75, 0.85)');
      ctx.lineWidth = it.isSpeaking ? 1.5 : 1.1;
      rr(ctx, bx, by, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = it.isSpeaking ? '#fff9e6' : (xRayMode ? '#a8f5d6' : '#fce39c');
      ctx.font = '700 8.5px "JetBrains Mono", Consolas, monospace';
      ctx.fillText(line1, cx, by + (xRayMode ? 7.5 : bh / 2 + 0.5));
      if (xRayMode && line2) {
        ctx.fillStyle = '#f3e7cf';
        ctx.font = '600 8px "JetBrains Mono", Consolas, monospace';
        ctx.fillText(line2, cx, by + 17.5);
      }
    });
    ctx.restore();
  }

  private drawSpeakingRing(
    npcs: NpcPlacement[],
    hawker: HawkerState,
    speakingNpc: string | null | undefined,
    t: number,
  ): void {
    const target = this.findObjectiveTarget(npcs, hawker, speakingNpc);
    if (!target) return;

    const ctx = this.ctx;
    const cx = target.x;
    const cy = Math.max(96, target.y - target.h + 14);

    ctx.save();
    // Subtle concentric expanding acoustic soundwave arcs hovering above the speaker
    for (let i = 0; i < 3; i++) {
      const phase = (t * 1.65 + i * 0.33) % 1;
      const radius = 12 + phase * 26;
      const alpha = (1 - phase) * 0.78;
      ctx.strokeStyle = i % 2 === 0
        ? `rgba(245, 200, 66, ${alpha})`
        : `rgba(217, 79, 43, ${alpha * 0.85})`;
      ctx.lineWidth = 2.2 - phase * 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
    }

    // Soft center pulse glow
    const glow = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy - 2, 12);
    glow.addColorStop(0, 'rgba(255, 224, 120, 0.75)');
    glow.addColorStop(1, 'rgba(255, 224, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 12, 0, Math.PI * 2);
    ctx.fill();

    // Crisp tiny equalizer triad
    const bars = [-5, 0, 5];
    ctx.fillStyle = '#f5d061';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    bars.forEach((dx, idx) => {
      const h = 4 + Math.abs(Math.sin(t * 10 + idx * 1.25)) * 7;
      rr(ctx, cx + dx - 1.5, cy - h / 2 - 2, 3, h, 1.5);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawObjectiveMarker(
    npcs: NpcPlacement[],
    hawker: HawkerState,
    objectiveNpcId: string | null | undefined,
    t: number,
    camera: CameraState,
    vpH: number,
  ): void {
    const target = this.findObjectiveTarget(npcs, hawker, objectiveNpcId);
    if (!target) return;
    const ctx = this.ctx;
    const bob = Math.sin(t * 5.2) * 5;
    const viewTop = camera.y - (vpH / 2) / camera.zoom;
    const safeObjTop = Math.max(150, viewTop + (OBJECTIVE_ZONE_PX + 40) / camera.zoom);
    const anchorY = target.side === 'south'
      ? Math.min(WORLD.floorBottom - 118, target.y - target.h - 26)
      : Math.max(safeObjTop, target.y - target.h - 28);
    const my = anchorY + bob;
    const mx = target.x;

    ctx.save();
    // Subtle glow behind diamond
    const glow = ctx.createRadialGradient(mx, my, 2, mx, my, 26);
    glow.addColorStop(0, 'rgba(255, 214, 79, 0.55)');
    glow.addColorStop(1, 'rgba(255, 214, 79, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();

    // Compact "PLAY!" pill
    const pw = 54;
    const ph = 18;
    const py = my - 24;
    ctx.fillStyle = '#16283c';
    ctx.strokeStyle = '#f5d061';
    ctx.lineWidth = 2;
    rr(ctx, mx - pw / 2, py - ph / 2, pw, ph, 9);
    ctx.fill();
    ctx.stroke();

    // Tiny pulsing dot inside PLAY! pill
    const dotAlpha = 0.55 + Math.sin(t * 7) * 0.45;
    ctx.fillStyle = `rgba(255, 110, 64, ${dotAlpha})`;
    ctx.beginPath();
    ctx.arc(mx - 18, py, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fdf3d0';
    ctx.font = '800 9.5px Inter, sans-serif';
    ctx.fillText('PLAY!', mx + 4, py + 0.5);

    // Golden floating diamond pointer
    ctx.fillStyle = '#f5c842';
    ctx.strokeStyle = '#33241a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my - 10);
    ctx.lineTo(mx + 9, my);
    ctx.lineTo(mx, my + 12);
    ctx.lineTo(mx - 9, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular facet highlight
    ctx.fillStyle = '#fff3be';
    ctx.beginPath();
    ctx.moveTo(mx, my - 7);
    ctx.lineTo(mx + 4.5, my - 1);
    ctx.lineTo(mx, my + 1);
    ctx.lineTo(mx - 4.5, my - 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawProximityBubbles(
    player: PlayerState,
    npcs: NpcPlacement[],
    hawker: HawkerState,
    t: number,
    hawkerLine?: string,
    hawkerGloss?: string,
    camera?: CameraState,
    vpW = 1280,
    vpH = 640,
  ): { x0: number; x1: number; y0: number; y1: number } | null {
    const ctx = this.ctx;
    // Bug 4: bubbles clear on coach change — only NPCs in the player's
    // current coach may speak; the previous coach's bubble must not
    // persist through the vestibule just because it is still in radius.
    const playerCoach = coachAtPos(player.x, player.y).id;
    const candidates = [
      ...npcs
        .filter((n) => bubbleCoachMatches(playerCoach, n.coach))
        .map((n) => ({
        id: n.id,
        x: n.x,
        y: n.y,
        h: n.h,
        radius: n.radius,
        side: n.side,
        line: n.line,
        gloss: n.gloss,
        dist: Math.hypot(player.x - n.x, player.y - n.y),
      })),
      {
        id: 'hawker',
        x: hawker.x,
        y: hawker.y,
        h: 132,
        radius: 170,
        side: 'north' as const,
        // No hard-coded Kannada default: route line comes from the engine;
        // English fallback keeps the bubble route-pure if it ever doesn't.
        line: hawkerLine ?? 'Hot tea! Hot coffee!',
        gloss: hawkerGloss ?? 'Hot tea! Hot coffee!',
        dist: Math.hypot(player.x - hawker.x, player.y - hawker.y),
      },
    ];

    let best: (typeof candidates)[number] | null = null;
    for (const c of candidates) {
      if (c.id === 'hawker' && !bubbleCoachMatches(playerCoach, coachAtPos(hawker.x, hawker.y).id)) continue;
      if (c.dist < c.radius && (!best || c.dist < best.dist)) best = c;
    }
    if (!best) return null;

    const rawK = Math.min(1, (best.radius - best.dist) / 52);
    if (rawK < 0.25) return null; // Zero ghosted faint border artifacts!
    const k = Math.min(1, (rawK - 0.25) / 0.75);

    ctx.save();
    ctx.globalAlpha = k;
    ctx.font = BUBBLE_INDIC_FONT;
    const w1 = ctx.measureText(best.line).width;
    ctx.font = '500 10px Inter, sans-serif';
    const w2 = ctx.measureText(best.gloss).width;
    const maxBw = camera ? Math.max(140, vpW / camera.zoom - 28) : 560;
    const bw = Math.min(maxBw, Math.max(w1, w2) + 26);
    const bh = 42;

    const placeBelow = best.side === 'south';
    const floatBob = Math.sin(t * 3) * 2;

    // Keep north-bay bubbles cleanly below #objective-pill (top: 6px) across zoom modes & viewports
    const viewTop = camera ? camera.y - (vpH / 2) / camera.zoom : 0;
    const minNorthBubbleTop = camera
      ? Math.max(120, viewTop + OBJECTIVE_ZONE_PX / camera.zoom)
      : 120;
    const by = placeBelow
      ? Math.min(WORLD.height - 20, best.y + 16 + bh + floatBob)
      : Math.max(minNorthBubbleTop + bh, best.y - best.h - 14 + floatBob);

    // Clamp bx away from extreme viewport and world edges
    const worldMinX = bw / 2 + 16;
    const worldMaxX = WORLD.width - bw / 2 - 16;
    const viewMinX = camera ? camera.x - (vpW / 2) / camera.zoom + bw / 2 + 14 : worldMinX;
    const viewMaxX = camera ? camera.x + (vpW / 2) / camera.zoom - bw / 2 - 14 : worldMaxX;
    const minX = Math.max(worldMinX, viewMinX);
    const maxX = Math.min(worldMaxX, viewMaxX);
    const bx = minX <= maxX ? Math.max(minX, Math.min(maxX, best.x)) : best.x;
    const tailX = Math.max(bx - bw / 2 + 14, Math.min(bx + bw / 2 - 14, best.x));

    ctx.fillStyle = 'rgba(51,36,26,0.2)';
    rr(ctx, bx - bw / 2 + 2, by - bh + 3, bw, bh, 10);
    ctx.fill();
    ctx.fillStyle = '#fdf8ec';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    rr(ctx, bx - bw / 2, by - bh, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fdf8ec';
    if (placeBelow) {
      ctx.beginPath();
      ctx.moveTo(tailX - 6, by - bh);
      ctx.lineTo(tailX + 6, by - bh);
      ctx.lineTo(tailX, by - bh - 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tailX - 6, by - bh);
      ctx.lineTo(tailX, by - bh - 8);
      ctx.lineTo(tailX + 6, by - bh);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(tailX - 6, by);
      ctx.lineTo(tailX + 6, by);
      ctx.lineTo(tailX, by + 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tailX - 6, by);
      ctx.lineTo(tailX, by + 8);
      ctx.lineTo(tailX + 6, by);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = BUBBLE_INDIC_FONT;
    ctx.fillText(best.line, bx, by - bh + 14.5, bw - 18);
    ctx.fillStyle = '#7d5514';
    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillText(best.gloss, bx, by - bh + 29.5, bw - 18);
    ctx.restore();
    return { x0: bx - bw / 2, x1: bx + bw / 2, y0: by - bh, y1: by };
  }

  private drawDebugOverlay(
    geom: WorldGeometry,
    player: PlayerState,
    npcs: NpcPlacement[],
    hawker: HawkerState,
    haltActive: boolean,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    for (const c of geom.colliders) {
      const active = !c.haltGate || !haltActive;
      ctx.fillStyle = active ? 'rgba(217,79,43,0.18)' : 'rgba(24,163,74,0.12)';
      ctx.strokeStyle = active ? '#d94f2b' : '#18a34a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);
    }
    ctx.strokeStyle = '#18a34a';
    ctx.fillStyle = 'rgba(24,163,74,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.5;
    for (const e of [...npcs, hawker, player]) {
      ctx.beginPath();
      ctx.moveTo(e.x - 24, e.y);
      ctx.lineTo(e.x + 24, e.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
