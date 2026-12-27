/**
 * Swarna Vana Express — Production 5-Zone Top-Down 3/4 Canvas2D World Engine.
 *
 * Self-contained controller managing requestAnimationFrame cleanly (strict
 * destroy() canceling RAF + all listeners — zero duplicate loops!),
 * fixed-step WASD / Arrows / Shift jog, two-pass circle-vs-AABB corner
 * sliding, 4-direction Amit animation, patrolling Chai Wallah, auto-sliding
 * vestibule doors, route-reactive biomes & birds, and proximity callbacks.
 */

import {
  WORLD,
  COACHES,
  buildWorldGeometry,
  buildNpcs,
  coachAtPos,
  ambientLineForRoute,
  bubbleCoachMatches,
} from './topdownLayout';
import type {
  CoachZoneId,
  CoachZoneInfo,
  ColliderRect,
  NpcPlacement,
  WorldGeometry,
} from './topdownLayout';
import { createPatterns } from './topdownTextures';
import { createAtmosphereState, stepAtmosphere } from './topdownAtmosphere';
import type { AtmosphereState, BiomeKind } from './topdownAtmosphere';
import { TrainRenderer } from './topdownRenderer';
import type { CameraState, HawkerState, PlayerState } from './topdownRenderer';
import type { VoiceLangCode } from '../content/voices';
import { isClickOnVanu } from './vanuCanvas';

export type { CoachZoneId, CoachZoneInfo, BiomeKind, NpcPlacement };

export const SPRITE_MANIFEST: readonly string[] = [
  // Core hero + classic train cast (21)
  'amit_down_idle',
  'amit_down_a',
  'amit_down_b',
  'amit_up_a',
  'amit_up_b',
  'amit_right_a',
  'amit_right_pass',
  'amit_right_b',
  'ajji_seated',
  'chai_right_a',
  'chai_right_b',
  'tte_stand',
  'uncle_selfie',
  'uncle_negotiator',
  'card_squad',
  'sardarji_seated',
  'tolly_buff',
  'head_cook',
  'bengali_didi',
  'snack_aunty',
  'charging_raja',
  // Expanded crowd cast (12)
  'family_parents_kid',
  'kids_window_duo',
  'baby_grandpa',
  'newlywed_couple',
  'school_boys_duo',
  'classical_musician',
  'guitar_backpacker',
  'kashmiri_shawl_uncle',
  'rajasthani_dadi',
  'jhalmuri_seller',
  'cricketer_kid',
  'sleepy_techie',
  // Pan-India Meme Legends (12)
  'meme_binod',
  'meme_babubhaiya',
  'meme_landkarade',
  'meme_jalebifafda',
  'meme_addadada',
  'meme_systumm',
  'meme_nesamani',
  'meme_brahmi',
  'meme_munduhero',
  'meme_peakblr',
  'meme_bihu',
  'meme_chicha',
];

/** 18 × 3 = 54 live GIF-extracted idle frames loaded silently from /sprites/anim/<name>_f0..f2.png
 *  (12 crowd sprites + 6 Meme Sheet A legends; Meme Sheet B renders crisp static PNG + idle bob per #84/#85). */
export const ANIM_SPRITE_MANIFEST: readonly string[] = [
  // Meme Sheet A (6 — animSupported: true)
  'meme_binod',
  'meme_babubhaiya',
  'meme_landkarade',
  'meme_jalebifafda',
  'meme_addadada',
  'meme_systumm',
  // Expanded crowd cast (12 — 2 clean 3×2 GIFs)
  'family_parents_kid',
  'kids_window_duo',
  'baby_grandpa',
  'newlywed_couple',
  'school_boys_duo',
  'classical_musician',
  'guitar_backpacker',
  'kashmiri_shawl_uncle',
  'rajasthani_dadi',
  'jhalmuri_seller',
  'cricketer_kid',
  'sleepy_techie',
];

export interface NearestNpcInfo {
  id: string;
  archetypeId: string;
  name: string;
  role: string;
  coach: CoachZoneId | 'AISLE';
  sprite: string;
  line: string;
  gloss: string;
  ambientVoiceText?: string;
  memeId?: string;
  x: number;
  y: number;
  dist: number;
}

export interface TopDownDebugStats {
  x: number;
  y: number;
  speed: number;
  zone: string;
  coachLabel: string;
  coachId: CoachZoneInfo['id'];
  playerPct: number;
  hawkerPct: number;
  haltActive: boolean;
  fps: number;
}

export interface TopDownGameOptions {
  canvas: HTMLCanvasElement;
  spriteBaseUrl?: string;
  initialRouteId?: string;
  hawkerLine?: string;
  hawkerGloss?: string;
  hawkerVoiceText?: string;
  initialBiome?: BiomeKind;
  initialTrainName?: string;
  initialHaltName?: string;
  initialHaltActive?: boolean;
  onNearestNpcChange?: (npc: NearestNpcInfo | null) => void;
  onCoachChange?: (coach: CoachZoneInfo) => void;
  onNpcClick?: (npc: NearestNpcInfo) => void;
  onSarviClick?: () => void;
  onDebugStats?: (stats: TopDownDebugStats) => void;
  onDoorSlide?: () => void;
  onSpriteProgress?: (fraction: number) => void;
}

export interface TopDownSnapshot {
  playerX: number;
  playerY: number;
  hawkerX: number;
  coach: CoachZoneInfo;
  haltActive: boolean;
  paused: boolean;
  zoomMode: 'fit' | 'close';
  debug: boolean;
  biomeKind: BiomeKind;
  activeKeys: string[];
}

function resolveCircleAABB(player: PlayerState, col: ColliderRect): void {
  const closestX = Math.max(col.x, Math.min(player.x, col.x + col.w));
  const closestY = Math.max(col.y, Math.min(player.y, col.y + col.h));
  const dx = player.x - closestX;
  const dy = player.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= player.r * player.r) return;

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = player.r - dist;
    player.x += (dx / dist) * push;
    player.y += (dy / dist) * push;
  } else {
    const left = Math.abs(player.x - col.x);
    const right = Math.abs(col.x + col.w - player.x);
    const top = Math.abs(player.y - col.y);
    const bot = Math.abs(col.y + col.h - player.y);
    const m = Math.min(left, right, top, bot);
    if (m === left) player.x = col.x - player.r;
    else if (m === right) player.x = col.x + col.w + player.r;
    else if (m === top) player.y = col.y - player.r;
    else player.y = col.y + col.h + player.r;
  }
}

export class TopDownGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: TopDownGameOptions;
  private geom: WorldGeometry;
  private npcs: NpcPlacement[];
  private sprites: Record<string, HTMLImageElement> = {};
  private animSprites: Record<string, (HTMLImageElement | undefined)[]> = {};
  private renderer: TrainRenderer;
  private atmosphere: AtmosphereState;

  private player: PlayerState;
  private hawker: HawkerState;
  private camera: CameraState;

  private vpW = 1280;
  private vpH = 640;
  private zoomMode: 'fit' | 'close' = 'fit';
  private debug = false;
  private paused = false;
  private haltActive = false;
  private biomeKind: BiomeKind = 'deccan';
  private trainName = 'Swarna Vana Express';
  private haltName = 'Mysuru Jn';
  private routeId = 'kannada';
  private hawkerLine = '';
  private hawkerGloss = '';
  private hawkerVoiceText = '';
  private speakingNpc: string | null = null;
  private objectiveNpcId: string | null = null;
  private sarviHint: string | null = null;
  private walkTarget: { x: number; y: number; ttl: number } | null = null;
  private walkStallSec = 0;
  private xRayMode = false;
  private voiceLang: VoiceLangCode = 'kn-IN';
  private npcVoiceMeta: Record<string, { speaker?: string; latencyMs?: number; source?: string; models?: string }> = {};

  private rafId: number | null = null;
  private destroyed = false;
  private lastFrame = 0;
  private t = 0;
  private trainScroll = 0;
  private fpsSmooth = 60;

  private lastCoachId: string = '';
  private lastNearestId: string = '';
  private statsAccum = 0;

  private keys = new Set<string>();
  private activeDirs = new Set<string>();
  private externalDirs = new Set<string>();

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundClick: (e: MouseEvent) => void;

  private keyMap: Record<string, string> = {
    w: 'up',
    arrowup: 'up',
    s: 'down',
    arrowdown: 'down',
    a: 'left',
    arrowleft: 'left',
    d: 'right',
    arrowright: 'right',
    shift: 'shift',
  };

  constructor(options: TopDownGameOptions) {
    this.opts = options;
    this.canvas = options.canvas;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context for TopDownGame');
    }
    this.ctx = ctx;
    this.biomeKind = options.initialBiome ?? 'deccan';
    this.trainName = options.initialTrainName ?? 'Swarna Vana Express';
    this.haltName = options.initialHaltName ?? 'Mysuru Jn';
    this.haltActive = options.initialHaltActive ?? false;
    this.routeId = options.initialRouteId ?? 'kannada';

    const hawkerAmb = ambientLineForRoute('hawker', this.routeId);
    this.hawkerLine = options.hawkerLine ?? hawkerAmb.line;
    this.hawkerGloss = options.hawkerGloss ?? hawkerAmb.gloss;
    this.hawkerVoiceText = options.hawkerVoiceText ?? hawkerAmb.voiceText;

    this.npcs = buildNpcs(this.routeId);
    this.geom = buildWorldGeometry(this.npcs);
    this.atmosphere = createAtmosphereState();

    const patterns = createPatterns(this.ctx);
    this.renderer = new TrainRenderer(this.ctx, patterns, this.sprites, this.animSprites);

    // Spawn Amit in the sunlit central aisle of S2 Sleeper!
    const s2 = COACHES[2];
    const lastCoach = COACHES[COACHES.length - 1];
    this.player = {
      x: s2.x0 + 296,
      y: 382,
      r: 17,
      vx: 0,
      vy: 0,
      speedMag: 0,
      facing: 'down',
      flipX: false,
      frame: 'amit_down_idle',
      walkPhase: 0,
    };

    // Roaming Chai Wallah patrolling all 5 coaches: A1 ↔ B2 ↔ S2 ↔ D1 ↔ PC
    this.hawker = {
      x: s2.x0 + 646,
      y: 378,
      minX: COACHES[0].x0 + 220,
      maxX: lastCoach.x0 + 520,
      dir: -1,
      speed: 72,
      pause: 0,
      stride: 0,
      frame: 'chai_right_a',
    };

    this.camera = { x: this.player.x, y: 364, zoom: 1.0, targetZoom: 1.0 };

    this.boundResize = () => this.resize();
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.clearInput();
    this.boundClick = (e) => this.handleCanvasClick(e);
  }

  public start(): void {
    if (this.paused) return;
    if (this.rafId !== null || this.destroyed) return;

    this.canvas.style.touchAction = 'manipulation';
    this.loadSprites();
    this.resize();
    this.camera.zoom = this.camera.targetZoom;

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    this.canvas.addEventListener('click', this.boundClick);

    this.lastFrame = performance.now();
    this.emitCoachAndNearest();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    this.canvas.removeEventListener('click', this.boundClick);
  }

  public jumpToCoach(coachId: CoachZoneId): void {
    this.walkTarget = null;
    this.walkStallSec = 0;
    if (coachId === 'PLATFORM') {
      this.haltActive = true;
      this.player.x = 3380;
      this.player.y = WORLD.platformTop + 44;
      this.player.vx = 0;
      this.player.vy = 0;
      this.emitCoachAndNearest();
      return;
    }
    const coach = COACHES.find((c) => c.id === coachId);
    if (!coach) return;
    this.player.x = (coach.x0 + coach.x1) / 2;
    this.player.y = 380;
    this.player.vx = 0;
    this.player.vy = 0;
    this.emitCoachAndNearest();
  }

  public setZoom(mode: 'fit' | 'close'): void {
    this.zoomMode = mode;
    this.resize();
  }

  public setDebug(enabled: boolean): void {
    this.debug = enabled;
  }

  public setRouteBiome(biomeKind: BiomeKind, trainName?: string, haltName?: string): void {
    this.biomeKind = biomeKind;
    if (trainName) this.trainName = trainName;
    if (haltName) this.haltName = haltName;
  }

  public setRouteLanguage(routeId: string): void {
    this.routeId = routeId;
    this.npcs = buildNpcs(routeId);
    const hawkerAmb = ambientLineForRoute('hawker', routeId);
    this.hawkerLine = hawkerAmb.line;
    this.hawkerGloss = hawkerAmb.gloss;
    this.hawkerVoiceText = hawkerAmb.voiceText;
    this.lastNearestId = '';
    this.emitCoachAndNearest();
  }

  public setSpeakingNpc(npc: string | null): void {
    this.speakingNpc = npc && npc.trim() ? npc.trim() : null;
  }

  public setXRayMode(enabled: boolean): void {
    this.xRayMode = enabled;
  }

  public getXRayMode(): boolean {
    return this.xRayMode;
  }

  public setVoiceLang(lang: VoiceLangCode): void {
    this.voiceLang = lang;
  }

  public setNpcVoiceMeta(
    npc: string,
    meta: { speaker?: string; latencyMs?: number; source?: string; models?: string },
  ): void {
    if (!npc.trim()) return;
    this.npcVoiceMeta[npc] = { ...this.npcVoiceMeta[npc], ...meta };
  }

  public getProximityNpcs(): {
    id: string;
    name: string;
    coach: CoachZoneId | 'AISLE';
    x: number;
    y: number;
    line: string;
    ambientVoiceText: string;
  }[] {
    return [
      ...this.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        coach: n.coach,
        x: n.x,
        y: n.y,
        line: n.line,
        ambientVoiceText: n.ambientVoiceText,
      })),
      {
        id: 'hawker',
        name: 'Chai Wallah',
        coach: 'AISLE' as const,
        x: this.hawker.x,
        y: this.hawker.y,
        line: this.hawkerLine,
        ambientVoiceText: this.hawkerVoiceText,
      },
    ];
  }

  public getPlayerPosition(): { x: number; y: number } {
    return { x: this.player.x, y: this.player.y };
  }

  public setObjectiveNpc(npcIdOrMatch: string | null): void {
    this.objectiveNpcId = npcIdOrMatch ? npcIdOrMatch.trim() : null;
  }

  public setSarviHint(text: string | null): void {
    const trimmed = text?.trim() ?? '';
    this.sarviHint = trimmed.length > 0 ? trimmed : null;
  }

  public walkTo(wx: number, wy: number): void {
    if (this.paused) return;
    const minX = COACHES[0].x0 + 16;
    const maxX = COACHES[COACHES.length - 1].x1 - 16;
    const maxY = this.haltActive ? WORLD.platformBottom - 16 : WORLD.floorBottom - 16;
    const clampedY = Math.max(WORLD.floorTop + 18, Math.min(maxY, wy));
    const onPlatform = this.haltActive && clampedY > WORLD.floorBottom - 16;
    const clampedX = onPlatform
      ? Math.max(WORLD.platformX0 + 16, Math.min(WORLD.platformX1 - 16, wx))
      : Math.max(minX, Math.min(maxX, wx));
    if (Math.hypot(clampedX - this.player.x, clampedY - this.player.y) < 14) {
      this.walkTarget = null;
      this.walkStallSec = 0;
      return;
    }
    this.walkTarget = { x: clampedX, y: clampedY, ttl: 8 };
    this.walkStallSec = 0;
  }

  /** Smoothly place Amit beside the target NPC (facing them) and return its info. */
  public focusNpc(npcIdOrMatch: string): NearestNpcInfo | null {
    const q = npcIdOrMatch.trim().toLowerCase();
    if (!q) return null;
    this.walkTarget = null;
    this.walkStallSec = 0;
    const lastCoach = COACHES[COACHES.length - 1];

    if (q.includes('chai') || q.includes('hawker')) {
      const h = this.hawker;
      const offset = h.x > COACHES[0].x0 + 180 ? -68 : 68;
      this.player.x = Math.max(COACHES[0].x0 + 60, Math.min(lastCoach.x1 - 60, h.x + offset));
      this.player.y = 382;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.facing = offset < 0 ? 'right' : 'left';
      this.player.flipX = offset > 0;
      this.player.frame = 'amit_right_pass';
      h.pause = Math.max(h.pause, 3.5);
      this.emitCoachAndNearest();
      return {
        id: 'hawker',
        archetypeId: 'chai-wallah',
        name: 'Chai Wallah',
        role: 'Roaming Aisle',
        coach: 'AISLE',
        sprite: h.frame,
        line: this.hawkerLine,
        gloss: this.hawkerGloss,
        ambientVoiceText: this.hawkerVoiceText,
        x: h.x,
        y: h.y,
        dist: Math.hypot(this.player.x - h.x, this.player.y - h.y),
      };
    }

    const npc = this.npcs.find((n) => {
      const idLow = n.id.toLowerCase();
      const archLow = n.archetypeId.toLowerCase();
      const nameLow = n.name.toLowerCase();
      const memeLow = (n.memeId ?? '').toLowerCase();
      return idLow === q || archLow === q || memeLow === q || idLow.includes(q) || archLow.includes(q) || nameLow.includes(q);
    });
    if (!npc) return null;

    if (npc.coach === 'PLATFORM') {
      this.haltActive = true;
      this.player.x = Math.max(WORLD.platformX0 + 40, Math.min(WORLD.platformX1 - 40, npc.x));
      this.player.y = Math.max(WORLD.platformTop + 28, Math.min(WORLD.platformBottom - 26, npc.y - 46));
    } else {
      this.player.x = Math.max(COACHES[0].x0 + 40, Math.min(lastCoach.x1 - 40, npc.x));
      this.player.y = npc.side === 'south' ? 416 : 368;
    }
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = npc.side === 'south' ? 'down' : 'up';
    this.player.flipX = false;
    this.player.frame = npc.side === 'south' ? 'amit_down_idle' : 'amit_up_a';
    this.emitCoachAndNearest();

    return {
      id: npc.id,
      archetypeId: npc.archetypeId,
      name: npc.name,
      role: npc.role,
      coach: npc.coach,
      sprite: npc.sprite,
      line: npc.line,
      gloss: npc.gloss,
      ambientVoiceText: npc.ambientVoiceText,
      ...(npc.memeId ? { memeId: npc.memeId } : {}),
      x: npc.x,
      y: npc.y,
      dist: Math.hypot(this.player.x - npc.x, this.player.y - npc.y),
    };
  }

  public setHaltActive(active: boolean): void {
    this.haltActive = active;
    // If train resumes moving while player is on platform, step safely back into S2 aisle
    if (!active && this.player.y > WORLD.floorBottom - 6) {
      this.walkTarget = null;
      this.walkStallSec = 0;
      this.player.x = COACHES[2].x1 - 75;
      this.player.y = 408;
    }
    this.emitCoachAndNearest();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearInput();
      this.walkTarget = null;
      this.walkStallSec = 0;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.speedMag = 0;
    }
  }

  /** Optional touch D-pad control helper. */
  public setVirtualDir(dir: 'up' | 'down' | 'left' | 'right' | 'shift', active: boolean): void {
    if (active) this.externalDirs.add(dir);
    else this.externalDirs.delete(dir);
  }

  public getState(): Readonly<TopDownSnapshot> {
    return {
      playerX: this.player.x,
      playerY: this.player.y,
      hawkerX: this.hawker.x,
      coach: coachAtPos(this.player.x, this.player.y),
      haltActive: this.haltActive,
      paused: this.paused,
      zoomMode: this.zoomMode,
      debug: this.debug,
      biomeKind: this.biomeKind,
      activeKeys: [...new Set([...this.activeDirs, ...this.externalDirs])],
    };
  }

  public getSpriteManifest(): string[] {
    return [...SPRITE_MANIFEST];
  }

  private loadSprites(): void {
    const base = (this.opts.spriteBaseUrl ?? '/sprites').replace(/\/$/, '');
    let loaded = 0;
    for (const name of SPRITE_MANIFEST) {
      const img = new Image();
      img.onload = () => {
        if (this.destroyed) return;
        this.sprites[name] = img;
        loaded++;
        this.opts.onSpriteProgress?.(loaded / SPRITE_MANIFEST.length);
      };
      img.onerror = () => {
        loaded++;
        this.opts.onSpriteProgress?.(loaded / SPRITE_MANIFEST.length);
      };
      img.src = `${base}/${name}.png`;
    }
    this.loadAnimFrames(base);
  }

  private loadAnimFrames(base: string): void {
    for (const name of ANIM_SPRITE_MANIFEST) {
      const frames: (HTMLImageElement | undefined)[] = [undefined, undefined, undefined];
      this.animSprites[name] = frames;
      for (let i = 0; i < 3; i++) {
        const img = new Image();
        img.onload = () => {
          if (this.destroyed) return;
          frames[i] = img;
        };
        img.onerror = () => {
          // Silently fall back to static PNG if anim frame is missing
        };
        img.src = `${base}/anim/${name}_f${i}.png`;
      }
    }
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    this.vpW = parent ? parent.clientWidth || window.innerWidth : window.innerWidth;
    this.vpH = parent ? parent.clientHeight || window.innerHeight : window.innerHeight;
    this.canvas.width = Math.round(this.vpW * dpr);
    this.canvas.height = Math.round(this.vpH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const verticalSpan = this.haltActive ? 780 : 680;
    const fitZoom = Math.max(0.72, Math.min(1.36, this.vpH / verticalSpan));
    this.camera.targetZoom = this.zoomMode === 'close' ? fitZoom * 1.28 : fitZoom;
  }

  private clearInput(): void {
    this.keys.clear();
    this.activeDirs.clear();
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.paused || this.isEditableTarget(e.target)) return;
    const k = e.key.toLowerCase();
    const mapped = this.keyMap[k];
    if (!mapped) return;
    e.preventDefault();
    this.keys.add(k);
    this.activeDirs.add(mapped);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    if (!this.keys.has(k)) return;
    this.keys.delete(k);
    this.activeDirs.clear();
    for (const held of this.keys) {
      if (this.keyMap[held]) this.activeDirs.add(this.keyMap[held]);
    }
  }

  private isWalkableClick(wx: number, wy: number): boolean {
    const onTrainFloor =
      wx >= COACHES[0].x0 + 16 &&
      wx <= COACHES[COACHES.length - 1].x1 - 16 &&
      wy >= WORLD.floorTop &&
      wy <= WORLD.floorBottom;
    if (onTrainFloor) return true;
    return (
      this.haltActive &&
      wx >= WORLD.platformX0 &&
      wx <= WORLD.platformX1 &&
      wy > WORLD.floorBottom &&
      wy <= WORLD.platformBottom
    );
  }

  private handleCanvasClick(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wx = (sx - this.vpW / 2) / this.camera.zoom + this.camera.x;
    const wy = (sy - this.vpH / 2) / this.camera.zoom + this.camera.y;

    // Tap Vanu above Amit's head → Word Powers panel
    if (this.opts.onSarviClick && isClickOnVanu(wx, wy, this.player.x, this.player.y)) {
      this.walkTarget = null;
      this.walkStallSec = 0;
      this.opts.onSarviClick();
      return;
    }

    // Check NPCs and patrolling Chai Wallah first so direct taps stay instant
    const hit = this.findNpcAtWorldPoint(wx, wy);
    if (hit) {
      if (this.opts.onNpcClick) {
        this.walkTarget = null;
        this.walkStallSec = 0;
        this.opts.onNpcClick(hit);
      }
      return;
    }

    if (!this.paused && this.isWalkableClick(wx, wy)) {
      this.walkTo(wx, wy);
    }
  }

  private findNpcAtWorldPoint(wx: number, wy: number): NearestNpcInfo | null {
    for (const n of this.npcs) {
      if (wx >= n.x - n.w * 0.55 && wx <= n.x + n.w * 0.55 && wy >= n.y - n.h && wy <= n.y + 12) {
        return {
          id: n.id,
          archetypeId: n.archetypeId,
          name: n.name,
          role: n.role,
          coach: n.coach,
          sprite: n.sprite,
          line: n.line,
          gloss: n.gloss,
          ambientVoiceText: n.ambientVoiceText,
          ...(n.memeId ? { memeId: n.memeId } : {}),
          x: n.x,
          y: n.y,
          dist: Math.hypot(this.player.x - n.x, this.player.y - n.y),
        };
      }
    }
    const h = this.hawker;
    if (wx >= h.x - 56 && wx <= h.x + 56 && wy >= h.y - 130 && wy <= h.y + 12) {
      return {
        id: 'hawker',
        archetypeId: 'chai-wallah',
        name: 'Chai Wallah',
        role: 'Roaming Aisle',
        coach: 'AISLE',
        sprite: h.frame,
        line: this.hawkerLine,
        gloss: this.hawkerGloss,
        ambientVoiceText: this.hawkerVoiceText,
        x: h.x,
        y: h.y,
        dist: Math.hypot(this.player.x - h.x, this.player.y - h.y),
      };
    }
    return null;
  }

  /**
   * Clear any proximity speech bubble / overheard-phrase lens NOW
   * (bug 4). Canvas bubbles are coach-gated per frame in the renderer,
   * so they already vanish on coach change; this drops the DOM-side
   * nearest-NPC state immediately. Safe to call from main.ts
   * onCoachChange (see report) — the next frame re-emits the nearest
   * NPC of the NEW coach only.
   */
  public clearSpeechBubbles(): void {
    if (this.lastNearestId !== '') {
      this.lastNearestId = '';
      this.opts.onNearestNpcChange?.(null);
    }
  }

  private computeNearestNpc(): NearestNpcInfo | null {
    // Same-coach gate (bug 4): nearest/lens/proximity-voice must clear
    // when the player crosses into another coach, even if the previous
    // coach's NPC is still within radius through the vestibule.
    const playerCoach = coachAtPos(this.player.x, this.player.y).id;
    let best: NearestNpcInfo | null = null;
    for (const n of this.npcs) {
      if (!bubbleCoachMatches(playerCoach, n.coach)) continue;
      if (n.coach === 'PLATFORM' && !this.haltActive) continue; // crowd only at halt
      const dist = Math.hypot(this.player.x - n.x, this.player.y - n.y);
      if (dist < n.radius && (!best || dist < best.dist)) {
        best = {
          id: n.id,
          archetypeId: n.archetypeId,
          name: n.name,
          role: n.role,
          coach: n.coach,
          sprite: n.sprite,
          line: n.line,
          gloss: n.gloss,
          ambientVoiceText: n.ambientVoiceText,
          ...(n.memeId ? { memeId: n.memeId } : {}),
          x: n.x,
          y: n.y,
          dist,
        };
      }
    }
    const hd = Math.hypot(this.player.x - this.hawker.x, this.player.y - this.hawker.y);
    const hawkerSameCoach = bubbleCoachMatches(
      playerCoach,
      coachAtPos(this.hawker.x, this.hawker.y).id,
    );
    if (hawkerSameCoach && hd < 170 && (!best || hd < best.dist)) {
      best = {
        id: 'hawker',
        archetypeId: 'chai-wallah',
        name: 'Chai Wallah',
        role: 'Roaming Aisle',
        coach: 'AISLE',
        sprite: this.hawker.frame,
        line: this.hawkerLine,
        gloss: this.hawkerGloss,
        ambientVoiceText: this.hawkerVoiceText,
        x: this.hawker.x,
        y: this.hawker.y,
        dist: hd,
      };
    }
    return best;
  }

  private emitCoachAndNearest(): void {
    const coach = coachAtPos(this.player.x, this.player.y);
    if (coach.id !== this.lastCoachId) {
      this.lastCoachId = coach.id;
      this.clearSpeechBubbles();
      this.opts.onCoachChange?.(coach);
    }
    const nearest = this.computeNearestNpc();
    const nid = nearest?.id ?? '';
    if (nid !== this.lastNearestId) {
      this.lastNearestId = nid;
      this.opts.onNearestNpcChange?.(nearest);
    }
  }

  private step(dt: number): void {
    this.t += dt;
    if (!this.haltActive) {
      this.trainScroll += 410 * dt;
    }

    // Player movement vector (suppressed while paused / typing in dialogue)
    let ix = 0;
    let iy = 0;
    let walkingToTarget = false;
    if (!this.paused) {
      const has = (d: string) => this.activeDirs.has(d) || this.externalDirs.has(d);
      if (has('left')) ix -= 1;
      if (has('right')) ix += 1;
      if (has('up')) iy -= 1;
      if (has('down')) iy += 1;

      if (ix !== 0 || iy !== 0) {
        // Any manual keyboard or virtual D-pad direction immediately cancels tap-to-walk
        this.walkTarget = null;
        this.walkStallSec = 0;
      } else if (this.walkTarget) {
        this.walkTarget.ttl -= dt;
        const dx = this.walkTarget.x - this.player.x;
        const dy = this.walkTarget.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14 || this.walkTarget.ttl <= 0) {
          this.walkTarget = null;
          this.walkStallSec = 0;
        } else {
          ix = dx / dist;
          iy = dy / dist;
          walkingToTarget = true;
        }
      }
    }

    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
    }
    const maxSpeed = (this.activeDirs.has('shift') || this.externalDirs.has('shift')) ? 295 : 198;
    const accel = mag > 0 ? 15 : 18;
    this.player.vx += (ix * maxSpeed - this.player.vx) * Math.min(1, accel * dt);
    this.player.vy += (iy * maxSpeed - this.player.vy) * Math.min(1, accel * dt);
    this.player.speedMag = Math.hypot(this.player.vx, this.player.vy);

    // Move + two-pass circle-vs-AABB corner sliding
    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;
    for (let pass = 0; pass < 2; pass++) {
      for (const col of this.geom.colliders) {
        if (col.haltGate && this.haltActive) continue;
        resolveCircleAABB(this.player, col);
      }
    }

    // Safety bounds across all 5 coaches (A1..PC) + widened Platform
    const lastCoach = COACHES[COACHES.length - 1];
    const maxY = this.haltActive ? WORLD.platformBottom - 16 : WORLD.floorBottom - 16;
    this.player.x = Math.max(COACHES[0].x0 + 16, Math.min(lastCoach.x1 - 16, this.player.x));
    this.player.y = Math.max(WORLD.floorTop + 18, Math.min(maxY, this.player.y));

    if (walkingToTarget && this.walkTarget) {
      const rem = Math.hypot(this.walkTarget.x - this.player.x, this.walkTarget.y - this.player.y);
      const moved = Math.hypot(this.player.x - prevX, this.player.y - prevY);
      if (rem < 14) {
        this.walkTarget = null;
        this.walkStallSec = 0;
      } else if (moved < 18 * dt) {
        this.walkStallSec += dt;
        if (this.walkStallSec > 0.35) {
          this.walkTarget = null;
          this.walkStallSec = 0;
        }
      } else {
        this.walkStallSec = 0;
      }
    }

    // Update Amit's 4-dir animation
    if (this.player.speedMag > 10) {
      if (Math.abs(ix) >= Math.abs(iy) && ix !== 0) {
        this.player.facing = ix > 0 ? 'right' : 'left';
        this.player.flipX = ix < 0;
      } else if (iy !== 0) {
        this.player.facing = iy < 0 ? 'up' : 'down';
        this.player.flipX = false;
      }
      this.player.walkPhase += (this.player.speedMag / 68) * dt;
      const cycle = Math.floor(this.player.walkPhase * 2) % 4;
      if (this.player.facing === 'right' || this.player.facing === 'left') {
        const seq = ['amit_right_a', 'amit_right_pass', 'amit_right_b', 'amit_right_pass'];
        this.player.frame = seq[cycle];
      } else if (this.player.facing === 'down') {
        this.player.frame = cycle % 2 === 0 ? 'amit_down_a' : 'amit_down_b';
      } else {
        this.player.frame = cycle % 2 === 0 ? 'amit_up_a' : 'amit_up_b';
      }
    } else {
      this.player.walkPhase = 0;
      if (this.player.facing === 'right' || this.player.facing === 'left') {
        this.player.frame = 'amit_right_pass';
      } else if (this.player.facing === 'up') {
        this.player.frame = 'amit_up_a';
      } else {
        this.player.frame = 'amit_down_idle';
      }
    }

    // Roaming Chai Wallah patrolling A1 ↔ B2 ↔ S2 ↔ PC
    const h = this.hawker;
    if (h.pause > 0) {
      h.pause -= dt;
      h.frame = 'chai_right_a';
    } else {
      h.x += h.dir * h.speed * dt;
      h.stride += dt * 7.2;
      h.frame = Math.sin(h.stride) >= 0 ? 'chai_right_a' : 'chai_right_b';
      if (h.x <= h.minX) {
        h.x = h.minX;
        h.dir = 1;
        h.pause = 1.6;
      } else if (h.x >= h.maxX) {
        h.x = h.maxX;
        h.dir = -1;
        h.pause = 1.6;
      }
    }

    // Sliding gangway vestibule doors auto-open smoothly
    for (const d of this.geom.gangwayDoors) {
      const distP = Math.abs(this.player.x - d.cx);
      const distH = Math.abs(h.x - d.cx);
      const wantOpen = distP < 128 || distH < 108 ? 1 : 0;
      const wasOpen = d.open > 0.3;
      d.open += (wantOpen - d.open) * Math.min(1, 9 * dt);
      if (!wasOpen && d.open > 0.3 && distP < 130) {
        this.opts.onDoorSlide?.();
      }
    }

    // Update birds, clouds, steam, dust motes, sparrows
    stepAtmosphere(this.atmosphere, dt, this.t, h, this.haltActive);

    // Smooth camera lerp clamped within world edges
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * Math.min(1, 6 * dt);
    const halfViewW = (this.vpW / 2) / this.camera.zoom;
    const minCamX = Math.max(0, 60 + halfViewW);
    const maxCamX = Math.min(WORLD.width, WORLD.width - 60 - halfViewW);
    const desiredX = minCamX < maxCamX
      ? Math.max(minCamX, Math.min(maxCamX, this.player.x))
      : WORLD.width / 2;
    this.camera.x += (desiredX - this.camera.x) * Math.min(1, 7.5 * dt);

    const baseCenterY = this.haltActive ? 418 : 362;
    const desiredY = this.zoomMode === 'close'
      ? Math.max(296, Math.min(this.haltActive ? 540 : 410, this.player.y))
      : baseCenterY;
    this.camera.y += (desiredY - this.camera.y) * Math.min(1, 6.5 * dt);

    this.emitCoachAndNearest();

    // Throttled debug/HUD telemetry callback (~12 Hz)
    this.statsAccum += dt;
    if (this.opts.onDebugStats && this.statsAccum >= 0.08) {
      this.statsAccum = 0;
      const coach = coachAtPos(this.player.x, this.player.y);
      const worldMinX = COACHES[0].x0;
      const worldSpan = COACHES[COACHES.length - 1].x1 - worldMinX;
      const zone =
        this.player.y > WORLD.southWallBottom - 4 ? 'Platform'
        : this.player.y < WORLD.aisleTop ? 'North Bay'
        : this.player.y > WORLD.aisleBottom ? 'Side Berth'
        : 'Central Aisle';
      this.opts.onDebugStats({
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
        speed: Math.round(this.player.speedMag),
        zone,
        coachLabel: coach.label,
        coachId: coach.id,
        playerPct: Math.max(2, Math.min(98, ((this.player.x - worldMinX) / worldSpan) * 100)),
        hawkerPct: Math.max(2, Math.min(98, ((this.hawker.x - worldMinX) / worldSpan) * 100)),
        haltActive: this.haltActive,
        fps: Math.round(this.fpsSmooth),
      });
    }
  }

  private loop(now: number): void {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.fpsSmooth = this.fpsSmooth * 0.9 + (1 / dt) * 0.1;

    this.step(dt);
    this.renderer.render(
      {
        t: this.t,
        trainScroll: this.trainScroll,
        camera: this.camera,
        player: this.player,
        npcs: this.npcs,
        hawker: this.hawker,
        debug: this.debug,
        atmosphere: this.atmosphere,
        biomeKind: this.biomeKind,
        haltActive: this.haltActive,
        haltName: this.haltName,
        trainName: this.trainName,
        objectiveNpcId: this.objectiveNpcId,
        hawkerLine: this.hawkerLine,
        hawkerGloss: this.hawkerGloss,
        speakingNpc: this.speakingNpc,
        xRayMode: this.xRayMode,
        voiceLang: this.voiceLang,
        npcVoiceMeta: this.npcVoiceMeta,
        walkTarget: this.walkTarget
          ? { x: this.walkTarget.x, y: this.walkTarget.y, pulse: (this.t * 1.4) % 1 }
          : null,
        sarviHint: this.sarviHint,
      },
      this.geom,
      this.vpW,
      this.vpH,
    );

    this.rafId = requestAnimationFrame((next) => this.loop(next));
  }
}
