import { clamp, getCompassDirection8, getPixelResolutionMeta } from './rules';
import type { SimulationSharedState } from './IsometricEngine';
import { INDONESIAN_ITEMS } from './itemsData';
import {
  drawAnatomicalPixelCharacter,
  type CharacterSpriteOptions,
} from './pixelCharacterRenderer';
import {
  drawStyledCharacter32Bit,
  type ProceduralArtStyle32,
} from './chibiWatercolorRenderer';
import {
  drawSpriteGenEntity,
  getSpriteAtlasMode,
  preloadCoreSpriteAtlases,
  resolveEntitySpriteAtlasId,
  type SpriteAtlasMode,
} from './spriteAtlasLoader';
import {
  drawExpandedStructure2D,
  drawNightLightsOverlay2D,
  drawOverhauledVehicle2D,
  drawPixelBoss2D,
  drawTireTracks2D,
} from './advancedEntityRenderer';
import type {
  AttackSwingEffect,
  ChunkProceduralProp,
  CompassDirection8,
  FallingTreeEffect,
  GroundDecal2D,
  ImpactFlash2D,
  PixelResolutionMode,
  PlayerAnimationState,
  Projectile2D,
  ThrownExplosionEffect,
  VehicleInstance,
  WorldBuilding,
  WorldResourceNode,
} from './types';
import {
  drawDistinctLootContainer2D,
  drawGroundDecals2D,
  drawImpactFlashes2D,
  getCachedRadialGlowStamp,
  getPixelTreeStamp,
  getWatercolorPaperOverlay,
  getWatercolorTreeStamp,
  prewarmWorldPixelStamps,
  type PixelTreeStampKind,
} from './worldPixelStamps';
import {
  getLocationAt,
  isPointInFarmlandField,
  isPointInWater,
  isPointOnBridge,
  isPointOnDirtPath,
  isPointOnHill,
  WORLD_FISHING_PIERS,
} from './worldEnvironment';

// Classic 2D Isometric Project Zomboid Tile Scale (2:1 isometric diamond grid at 270p buffer)
export const ISO_TILE_W = 16;
export const ISO_TILE_H = 8;
export const ISO_HEIGHT_SCALE = 7.5;

export interface PixelParticle2D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface FloatingCombatText2D {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
}

export interface IsoScreenPoint {
  px: number;
  py: number;
}

/**
 * Converts world (wx, wy, wz) meters into 2D Isometric Pixel Canvas coordinates (px, py).
 *   W key moves (-1, -1) -> straight UP on screen (py decreases)
 *   S key moves (+1, +1) -> straight DOWN on screen (py increases)
 *   A key moves (-1, +1) -> straight LEFT on screen (px decreases)
 *   D key moves (+1, -1) -> straight RIGHT on screen (px increases)
 */
export function worldToIsoPixel(
  wx: number,
  wy: number,
  wz: number,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): IsoScreenPoint {
  const dx = wx - camX;
  const dz = wz - camZ;
  const halfW = (ISO_TILE_W * zoom) / 2;
  const halfH = (ISO_TILE_H * zoom) / 2;
  const px = Math.round(bufferW * 0.5 + (dx - dz) * halfW);
  const py = Math.round(bufferH * 0.5 + (dx + dz) * halfH - wy * ISO_HEIGHT_SCALE * zoom);
  return { px, py };
}

export function getEffectiveRenderZoom(
  baseZoom: number,
  bufferH: number,
  mode?: PixelResolutionMode
): number {
  const safeBase = clamp(baseZoom || 1.24, 0.58, 2.85);
  if ((mode === 'PIXEL_32BIT' || mode === 'PIXEL_32BIT_WATERCOLOR') && bufferH > 380) {
    return clamp(safeBase * (bufferH / 340), 0.72, 4.6);
  }
  return safeBase;
}

/**
 * Exact inverse of worldToIsoPixel on the ground plane (wy = 0).
 */
export function isoPixelToWorld(
  px: number,
  py: number,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): { wx: number; wz: number } {
  const halfW = (ISO_TILE_W * zoom) / 2;
  const halfH = (ISO_TILE_H * zoom) / 2;
  const sx = (px - bufferW * 0.5) / Math.max(1e-5, halfW); // dx - dz
  const sy = (py - bufferH * 0.5) / Math.max(1e-5, halfH); // dx + dz
  const dx = (sx + sy) * 0.5;
  const dz = (sy - sx) * 0.5;
  return {
    wx: camX + dx,
    wz: camZ + dz,
  };
}

// Deterministic hash for tile & prop pixel variation
function tileHash(tx: number, tz: number): number {
  let n = tx * 374761393 + tz * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

// ============================================================================
// RENDERING PERFORMANCE OPTIMIZATION:
// 1. Static Ground Tile Classification Cache (eliminates ~4,500 biome/water/road queries/frame!)
// 2. Color-Batched Isometric Path Buckets (reduces ~6,500 fill/stroke calls/frame -> ~18!)
// ============================================================================
interface CachedGroundTileInfo {
  kind: 'bridge' | 'water' | 'road' | 'sidewalk' | 'dirt' | 'farm' | 'hill' | 'turf';
  fill: string;
  stroke?: string;
  hash: number;
  farmCrop?: string;
  hillLv?: number;
  locId?: string;
  roadDash?: boolean;
  roadCrosswalk?: boolean;
  roadEdge?: boolean;
  roadDetail?: 'crack' | 'grate' | 'pebble';
  bridgeAccent?: boolean;
  turfPatchColor?: string;
  grassBladeColor?: string;
  grassTall?: boolean;
}

const groundTileCache = new Map<number, CachedGroundTileInfo>();

function packTileKey(tx: number, tz: number): number {
  return ((tx + 32768) << 16) | ((tz + 32768) & 0xffff);
}

function getCachedGroundTileInfo(tx: number, tz: number): CachedGroundTileInfo {
  const key = packTileKey(tx, tz);
  const existing = groundTileCache.get(key);
  if (existing) return existing;

  if (groundTileCache.size > 24000) {
    groundTileCache.clear();
  }

  const h = tileHash(tx, tz);
  const isRoadX = Math.abs(tx) <= 3;
  const isRoadZ = Math.abs(tz) <= 3;
  const isSidewalkX = Math.abs(tx) === 4;
  const isSidewalkZ = Math.abs(tz) === 4;
  const onBridge = isPointOnBridge(tx, tz);
  const inWater = !onBridge && isPointInWater(tx, tz);

  let info: CachedGroundTileInfo;
  if (onBridge) {
    info = {
      kind: 'bridge',
      fill: (tx + tz) % 2 === 0 ? '#78502f' : '#634024',
      stroke: '#3d2514',
      hash: h,
      bridgeAccent: Math.abs(tz % 3) === 0,
    };
  } else if (inWater) {
    info = { kind: 'water', fill: '#0e495e', hash: h };
  } else if (isRoadX || isRoadZ) {
    const isEdge = (Math.abs(tx) === 3 && !isRoadZ) || (Math.abs(tz) === 3 && !isRoadX);
    info = {
      kind: 'road',
      fill: (h & 3) === 0 ? '#32373d' : (h & 1) === 0 ? '#2d3238' : '#282d33',
      hash: h,
      roadEdge: isEdge,
      roadDetail:
        isEdge && (h & 15) === 2
          ? 'grate'
          : (h & 15) === 5
          ? 'crack'
          : (h & 15) === 9
          ? 'pebble'
          : undefined,
      roadCrosswalk:
        (Math.abs(tx) === 4 && Math.abs(tz) <= 2) || (Math.abs(tz) === 4 && Math.abs(tx) <= 2),
      roadDash:
        (tx === 0 && !isRoadZ && Math.abs(tz) % 2 === 0) ||
        (tz === 0 && !isRoadX && Math.abs(tx) % 2 === 0),
    };
  } else if (isSidewalkX || isSidewalkZ) {
    info = {
      kind: 'sidewalk',
      fill: (tx + tz) % 2 === 0 ? '#646a73' : '#555b64',
      hash: h,
    };
  } else if (isPointOnDirtPath(tx, tz)) {
    info = {
      kind: 'dirt',
      fill: (h & 1) === 0 ? '#5c4632' : '#4f3b29',
      hash: h,
    };
  } else {
    const farmPatch = isPointInFarmlandField(tx, tz);
    if (farmPatch) {
      const rowStripe = Math.abs(tz) % 2 === 0;
      const patchCol =
        farmPatch.cropTone === 'paddy'
          ? rowStripe
            ? '#4d7c2c'
            : '#365314'
          : farmPatch.cropTone === 'corn'
          ? rowStripe
            ? '#65a30d'
            : '#4d6b23'
          : rowStripe
          ? '#3f6212'
          : '#4a3728';
      info = {
        kind: 'farm',
        fill: patchCol,
        stroke: 'rgba(20,30,12,0.22)',
        hash: h,
        farmCrop: farmPatch.cropTone,
      };
    } else {
      const hillLv = isPointOnHill(tx, tz);
      const loc = getLocationAt(tx, tz);
      if (hillLv > 0) {
        info = {
          kind: 'hill',
          fill: hillLv === 2 ? '#456132' : '#3a5429',
          stroke: hillLv === 2 ? '#293b1d' : undefined,
          hash: h,
          hillLv,
          locId: loc.id,
        };
      } else {
        const variant = h & 3;
        let turfPatchColor: string | undefined;
        if (variant === 1) {
          turfPatchColor =
            loc.id === 'forest'
              ? '#1c3317'
              : loc.id === 'industrial'
              ? '#3d4132'
              : loc.id === 'riverside_farmland'
              ? '#3a5728'
              : '#354a27';
        } else if (variant === 2) {
          turfPatchColor = loc.id === 'military_base' ? '#262d24' : '#27381b';
        }
        info = {
          kind: 'turf',
          fill: loc.id !== 'residential' ? loc.groundTint : '',
          hash: h,
          locId: loc.id,
          turfPatchColor,
          grassBladeColor:
            (h & 3) === 0
              ? loc.id === 'forest'
                ? '#457e34'
                : (h & 8) === 0
                ? '#5a7e3d'
                : '#4b6b33'
              : undefined,
          grassTall: (h & 15) === 0,
        };
      }
    }
  }

  groundTileCache.set(key, info);
  return info;
}

// Pre-allocated color-batch buckets (reused via `.length = 0` each frame -> zero GC!)
const diamondFillBuckets = new Map<string, number[]>();
const diamondStrokeBuckets = new Map<string, number[]>();
const groundRectBuckets = new Map<string, number[]>();
const particleColorBuckets = new Map<string, number[]>();
const buildingFloorFillBuckets = new Map<string, number[]>();
const buildingFloorStrokeCoords: number[] = [];

function pushBucket2(map: Map<string, number[]>, color: string, x: number, y: number): void {
  let arr = map.get(color);
  if (!arr) {
    arr = [];
    map.set(color, arr);
  }
  arr.push(x, y);
}

function pushRect4(map: Map<string, number[]>, color: string, x: number, y: number, w: number, h: number): void {
  let arr = map.get(color);
  if (!arr) {
    arr = [];
    map.set(color, arr);
  }
  arr.push(x, y, w, h);
}

// Helper: Draw a filled 2D isometric diamond tile centered at (cx, cy)
function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  fill: string,
  stroke?: string
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

let activeArtStyle: SpriteAtlasMode = 'style_32bit';

function isStylizedArtMode(style: SpriteAtlasMode): style is ProceduralArtStyle32 {
  return (
    style === 'style_32bit' ||
    style === 'chibi' ||
    style === 'anime' ||
    style === 'watercolor' ||
    style === 'style_3d'
  );
}

// Helper: Draw a 2.5D isometric block adapted to active art style (32-Bit, Chibi, Anime, Watercolor, Style 3D, Pixel)
function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  bottomY: number,
  topY: number,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  outlineColor = '#0b0e0c'
): void {
  const bBack = worldToIsoPixel(minX, bottomY, minZ, camX, camZ, bufferW, bufferH, zoom);
  const bRight = worldToIsoPixel(maxX, bottomY, minZ, camX, camZ, bufferW, bufferH, zoom);
  const bFront = worldToIsoPixel(maxX, bottomY, maxZ, camX, camZ, bufferW, bufferH, zoom);
  const bLeft = worldToIsoPixel(minX, bottomY, maxZ, camX, camZ, bufferW, bufferH, zoom);

  const tBack = worldToIsoPixel(minX, topY, minZ, camX, camZ, bufferW, bufferH, zoom);
  const tRight = worldToIsoPixel(maxX, topY, minZ, camX, camZ, bufferW, bufferH, zoom);
  const tFront = worldToIsoPixel(maxX, topY, maxZ, camX, camZ, bufferW, bufferH, zoom);
  const tLeft = worldToIsoPixel(minX, topY, maxZ, camX, camZ, bufferW, bufferH, zoom);

  const heightUnits = topY - bottomY;

  // Ground contact ambient occlusion under ALL ground-resting walls, crates & furniture!
  if (bottomY <= 0.05 && heightUnits >= 0.22) {
    const aoPad = Math.max(1.5, Math.min(4.5, 2.2 * zoom));
    ctx.beginPath();
    ctx.moveTo(bLeft.px - aoPad, bLeft.py + aoPad * 0.45);
    ctx.lineTo(bFront.px, bFront.py + aoPad * 0.95);
    ctx.lineTo(bRight.px + aoPad, bRight.py + aoPad * 0.45);
    ctx.lineTo(bRight.px, bRight.py);
    ctx.lineTo(bFront.px, bFront.py);
    ctx.lineTo(bLeft.px, bLeft.py);
    ctx.closePath();
    ctx.fillStyle = activeArtStyle === 'watercolor' ? 'rgba(28, 22, 42, 0.26)' : 'rgba(6, 10, 14, 0.34)';
    ctx.fill();
  }

  // STYLE 3D: Volumetric directional 3D ground cast shadow beside walls/structures!
  if (activeArtStyle === 'style_3d' && bottomY <= 0.05 && heightUnits >= 0.35) {
    const shOffX = Math.round(heightUnits * 5.2 * zoom);
    const shOffY = Math.round(heightUnits * 2.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(bFront.px, bFront.py);
    ctx.lineTo(bRight.px, bRight.py);
    ctx.lineTo(bRight.px + shOffX, bRight.py + shOffY);
    ctx.lineTo(bFront.px + shOffX, bFront.py + shOffY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.28)';
    ctx.fill();
  }

  // Left-front face (South-West sunlit side)
  ctx.beginPath();
  ctx.moveTo(bLeft.px, bLeft.py);
  ctx.lineTo(bFront.px, bFront.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.lineTo(tLeft.px, tLeft.py);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (activeArtStyle === 'watercolor') {
    const wcL = ctx.createLinearGradient(tLeft.px, tLeft.py, bFront.px, bFront.py);
    wcL.addColorStop(0, 'rgba(255, 248, 226, 0.22)');
    wcL.addColorStop(0.75, 'rgba(255, 246, 224, 0.06)');
    wcL.addColorStop(1, 'rgba(38, 32, 56, 0.18)');
    ctx.fillStyle = wcL;
    ctx.fill();
  } else if (activeArtStyle === 'style_3d') {
    const lGrad = ctx.createLinearGradient(tLeft.px, tLeft.py, bFront.px, bFront.py);
    lGrad.addColorStop(0, 'rgba(255, 252, 242, 0.24)');
    lGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.04)');
    lGrad.addColorStop(1, 'rgba(10, 14, 26, 0.22)');
    ctx.fillStyle = lGrad;
    ctx.fill();
  } else if (activeArtStyle === 'anime') {
    ctx.fillStyle = 'rgba(255, 250, 232, 0.14)';
    ctx.fill();
  } else {
    // Subtle vertical weathering gradient (brighter top sunlit edge, darker grounded base)
    const defL = ctx.createLinearGradient(tLeft.px, tLeft.py, bLeft.px, bLeft.py);
    defL.addColorStop(0, 'rgba(255, 252, 236, 0.12)');
    defL.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
    defL.addColorStop(1, 'rgba(8, 12, 10, 0.24)');
    ctx.fillStyle = defL;
    ctx.fill();
  }

  // Right-front face (South-East cool shadow side)
  ctx.beginPath();
  ctx.moveTo(bFront.px, bFront.py);
  ctx.lineTo(bRight.px, bRight.py);
  ctx.lineTo(tRight.px, tRight.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (activeArtStyle === 'watercolor') {
    const wcR = ctx.createLinearGradient(tFront.px, tFront.py, bRight.px, bRight.py);
    wcR.addColorStop(0, 'rgba(34, 28, 62, 0.14)');
    wcR.addColorStop(1, 'rgba(22, 18, 46, 0.3)');
    ctx.fillStyle = wcR;
    ctx.fill();
  } else if (activeArtStyle === 'style_3d') {
    const rGrad = ctx.createLinearGradient(tFront.px, tFront.py, bRight.px, bRight.py);
    rGrad.addColorStop(0, 'rgba(18, 22, 38, 0.18)');
    rGrad.addColorStop(1, 'rgba(6, 10, 22, 0.38)');
    ctx.fillStyle = rGrad;
    ctx.fill();
  } else if (activeArtStyle === 'anime') {
    ctx.fillStyle = 'rgba(20, 18, 42, 0.22)';
    ctx.fill();
  } else {
    const defR = ctx.createLinearGradient(tFront.px, tFront.py, bFront.px, bFront.py);
    defR.addColorStop(0, 'rgba(0, 0, 0, 0.04)');
    defR.addColorStop(1, 'rgba(6, 10, 14, 0.28)');
    ctx.fillStyle = defR;
    ctx.fill();
  }

  // Perspective-aligned architectural plank / masonry seam lines & grounded baseboard weathering!
  const facePxH = Math.abs(bFront.py - tFront.py);
  if (facePxH >= 7) {
    const courseCount = facePxH >= 18 ? 3 : 2;
    ctx.beginPath();
    for (let c = 1; c < courseCount; c++) {
      const f = c / courseCount;
      const ly0 = bLeft.py + (tLeft.py - bLeft.py) * f;
      const fy0 = bFront.py + (tFront.py - bFront.py) * f;
      const ry0 = bRight.py + (tRight.py - bRight.py) * f;
      ctx.moveTo(bLeft.px, ly0);
      ctx.lineTo(bFront.px, fy0);
      ctx.lineTo(bRight.px, ry0);
    }
    ctx.strokeStyle =
      activeArtStyle === 'watercolor' ? 'rgba(54, 38, 30, 0.22)' : 'rgba(8, 12, 14, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle sunlit bevel along the front vertical corner (breaks flat polygonal look!)
    ctx.beginPath();
    ctx.moveTo(tFront.px - 0.8, tFront.py + 1);
    ctx.lineTo(bFront.px - 0.8, bFront.py - 1);
    ctx.strokeStyle = 'rgba(255, 252, 238, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Top face
  ctx.beginPath();
  ctx.moveTo(tBack.px, tBack.py);
  ctx.lineTo(tRight.px, tRight.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.lineTo(tLeft.px, tLeft.py);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  if (activeArtStyle === 'watercolor' || activeArtStyle === 'style_3d' || activeArtStyle === 'chibi') {
    ctx.fillStyle = activeArtStyle === 'style_3d' ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 250, 232, 0.16)';
    ctx.fill();
  } else {
    const topGrad = ctx.createLinearGradient(tBack.px, tBack.py, tFront.px, tFront.py);
    topGrad.addColorStop(0, 'rgba(255, 252, 238, 0.14)');
    topGrad.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = topGrad;
    ctx.fill();
  }

  // Batched 1-pass silhouette & edge outline
  if (outlineColor) {
    ctx.beginPath();
    ctx.moveTo(bLeft.px, bLeft.py);
    ctx.lineTo(bFront.px, bFront.py);
    ctx.lineTo(bRight.px, bRight.py);
    ctx.lineTo(tRight.px, tRight.py);
    ctx.lineTo(tBack.px, tBack.py);
    ctx.lineTo(tLeft.px, tLeft.py);
    ctx.closePath();
    ctx.moveTo(tLeft.px, tLeft.py);
    ctx.lineTo(tFront.px, tFront.py);
    ctx.lineTo(tRight.px, tRight.py);
    ctx.moveTo(tFront.px, tFront.py);
    ctx.lineTo(bFront.px, bFront.py);
    ctx.strokeStyle =
      outlineColor === '#0b0e0c'
        ? activeArtStyle === 'watercolor'
          ? '#46332c'
          : activeArtStyle === 'style_3d'
          ? 'rgba(16, 20, 32, 0.45)'
          : activeArtStyle === 'anime'
          ? '#12101a'
          : '#161b18'
        : outlineColor;
    ctx.lineWidth = activeArtStyle === 'anime' ? 1.25 : activeArtStyle === 'style_3d' ? 0.85 : 1;
    ctx.stroke();

    // Crisp sunlit top-edge rim highlight across all 32-bit & stylized modes
    if (activeArtStyle !== 'custom_pixel') {
      ctx.beginPath();
      ctx.moveTo(tLeft.px, tLeft.py);
      ctx.lineTo(tFront.px, tFront.py);
      ctx.lineTo(tRight.px, tRight.py);
      ctx.strokeStyle =
        activeArtStyle === 'style_3d'
          ? 'rgba(255, 255, 255, 0.5)'
          : activeArtStyle === 'anime'
          ? 'rgba(224, 242, 254, 0.38)'
          : activeArtStyle === 'watercolor'
          ? 'rgba(255, 252, 236, 0.34)'
          : 'rgba(255, 250, 232, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

// Helper: Draw a small pixel rectangle with optional 1px outline
export function fillPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline?: string
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));
  if (outline) {
    ctx.fillStyle = outline;
    ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

let spriteAtlasesPreloaded = false;

/**
 * Draws a detailed anatomical 2D Isometric Pixel Art Humanoid or Zombie Sprite at (footX, footY).
 * Uses baked `sprite-gen` transparent atlases (`manifest.json.frame_layout`) when `atlas_hd` mode is active,
 * falling back seamlessly to the sculpted 52x56 procedural rasterizer while loading or in `custom_pixel` mode.
 */
export function drawPixelCharacterSprite(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: CharacterSpriteOptions
): void {
  if (!spriteAtlasesPreloaded && typeof window !== 'undefined') {
    spriteAtlasesPreloaded = true;
    preloadCoreSpriteAtlases();
  }

  const mode = getSpriteAtlasMode();
  if (isStylizedArtMode(mode)) {
    drawStyledCharacter32Bit(ctx, footX, footY, scale, opts, mode);
    return;
  }

  // Optional baked Sprite-Gen HD Atlas mode ('atlas_hd')
  const useAtlas = mode === 'atlas_hd';
  if (useAtlas) {
    const useLivePlayerSheet = Boolean(opts.isPlayer && !opts.isZombie);
    const atlasId = useLivePlayerSheet
      ? (opts.gender || opts.appearance?.gender) === 'Wanita'
        ? 'survivor_female'
        : 'survivor_male'
      : resolveEntitySpriteAtlasId({
          isZombie: opts.isZombie,
          isPlayer: opts.isPlayer,
          isNpc: opts.isNpc,
          gender: opts.gender || opts.appearance?.gender,
          shirtColor: opts.shirtColor,
          jacketColor: opts.jacketColor || opts.appearance?.jacketColor,
          zombieArchetype: opts.zombieArchetype,
          zombieVariant: opts.zombieVariant,
          npcRole: opts.npcRole,
        });
    const normState = String(opts.animState || 'Idle').trim().toLowerCase();
    const isMoving =
      normState.includes('walk') ||
      normState.includes('run') ||
      normState.includes('sprint') ||
      normState.includes('chas') ||
      normState.includes('wander') ||
      normState.includes('investigat') ||
      normState.includes('search') ||
      normState.includes('return') ||
      normState.includes('detect') ||
      normState.includes('patrol') ||
      normState.includes('follow') ||
      normState.includes('flee') ||
      normState.includes('carry') ||
      normState.includes('dodge') ||
      normState.includes('sneak') ||
      normState.includes('work');
    const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : Date.now() * 0.001;
    // Calibrated grounded cadence: ~1.05 natural 8-frame left+right cycles/sec walking (~2.1 steps/sec)
    const timeSec = isMoving ? Math.abs(opts.walkPhase) * 0.085 : nowSec;

    const drawn = drawSpriteGenEntity(ctx, footX, footY, scale, {
      atlasId,
      compassDir: opts.compassDir,
      animState: opts.animState,
      timeSec,
      animProgress: opts.animProgress,
      isDead: opts.isDead,
      deathProgress: opts.deathProgress,
      hitFlash: opts.hitFlash,
      isCrouching: opts.isCrouching,
      isDodging: opts.isDodging,
      drawShadow: true,
      isPlayer: opts.isPlayer,
      isZombie: opts.isZombie,
      zombieArchetype: opts.zombieArchetype,
      hpRatio: (opts as { hpRatio?: number }).hpRatio,
      lodLow: (opts as { lodLow?: boolean }).lodLow,
      staggerTimer: (opts as { staggerTimer?: number }).staggerTimer,
      screamTimer: (opts as { screamTimer?: number }).screamTimer,
      customPalette: !opts.isZombie
        ? {
            jacketColor: opts.jacketColor || opts.appearance?.jacketColor,
            jacketStyle: opts.jacketStyle || opts.appearance?.jacketStyle,
            shirtColor: opts.shirtColor || opts.appearance?.shirtColor,
            topStyle: opts.topStyle || opts.appearance?.topStyle,
            pantsColor: opts.pantsColor || opts.appearance?.pantsColor,
            pantsStyle: opts.pantsStyle || opts.appearance?.pantsStyle,
            shoesColor: opts.shoesColor || opts.appearance?.shoesColor,
            backpackColor: opts.backpackColor || opts.appearance?.backpackColor,
            backpackStyle: opts.backpackStyle || opts.appearance?.backpackStyle,
            hairColor: opts.hairColor || opts.appearance?.hairColor,
            hairStyle: opts.hairStyle || opts.appearance?.hairStyle,
            faceStyle: opts.faceStyle || opts.appearance?.faceStyle,
            skinColor: opts.skinColor || opts.appearance?.skinColor,
            accessory: opts.accessory || opts.appearance?.accessory,
            armorStyle: opts.armorStyle || opts.appearance?.armorStyle,
            hasArmor: opts.hasArmor,
            hasHelmet: opts.hasHelmet,
            equippedWeaponCode: opts.equippedWeaponCode,
          }
        : undefined,
    });
    if (drawn) {
      return;
    }
  }

  drawAnatomicalPixelCharacter(ctx, footX, footY, scale, opts);
}

/**
 * Draws an authentic 2D Isometric Pixel Art Indonesian Building with interior floor,
 * interior pixel furniture, North/West back walls, South/East front walls with signboard,
 * and automatic Project Zomboid roof cutaway when the player is inside or behind it.
 */
export function drawPixelBuildingBackAndInterior2D(
  ctx: CanvasRenderingContext2D,
  b: WorldBuilding,
  sim: SimulationSharedState,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  now = performance.now()
): void {
  const halfW = b.width / 2;
  const halfD = b.depth / 2;
  const halfTileW = Math.ceil((ISO_TILE_W * zoom) / 2);
  const halfTileH = Math.ceil((ISO_TILE_H * zoom) / 2);
  const centerPt = worldToIsoPixel(b.x, 0, b.z, camX, camZ, bufferW, bufferH, zoom);
  const bSpanX = (halfW + halfD) * halfTileW + 24;
  const bSpanY = (halfW + halfD) * halfTileH + 48 * zoom;
  if (
    centerPt.px < -bSpanX ||
    centerPt.px > bufferW + bSpanX ||
    centerPt.py < -bSpanY ||
    centerPt.py > bufferH + bSpanY
  ) {
    return;
  }

  const minX = b.x - halfW;
  const maxX = b.x + halfW;
  const minZ = b.z - halfD;
  const maxZ = b.z + halfD;

  // Roofs are permanently removed ("atapnya dihilangkan") so players always see the interior rooms, workbenches, and floor layout
  const isRoofless = b.roofless !== false;
  const playerInFootprint =
    sim.playerX >= minX - 0.35 &&
    sim.playerX <= maxX + 0.35 &&
    sim.playerZ >= minZ - 0.35 &&
    sim.playerZ <= maxZ + 0.35;
  const playerAtOpenDoor =
    b.doorOpen && Math.hypot(sim.playerX - b.doorX, sim.playerZ - b.doorZ) <= 1.45;
  const playerInside = isRoofless || playerInFootprint || playerAtOpenDoor;

  const bLevel = b.level ?? 1;
  const bTier = b.materialTier ?? 'Kayu';

  // 1. Multi-Room Checkerboard Ceramic / Workshop Interior Floor Tiles (Color-Batched: ~100 draws -> ~4 draws/building!)
  const floorStartX = Math.ceil(minX);
  const floorEndX = Math.floor(maxX);
  const floorStartZ = Math.ceil(minZ);
  const floorEndZ = Math.floor(maxZ);

  for (const arr of buildingFloorFillBuckets.values()) arr.length = 0;
  buildingFloorStrokeCoords.length = 0;

  for (let tx = floorStartX; tx <= floorEndX; tx++) {
    for (let tz = floorStartZ; tz <= floorEndZ; tz++) {
      const pt = worldToIsoPixel(tx, 0.02, tz, camX, camZ, bufferW, bufferH, zoom);
      if (
        pt.px < -halfTileW * 2 ||
        pt.px > bufferW + halfTileW * 2 ||
        pt.py < -halfTileH * 2 ||
        pt.py > bufferH + halfTileH * 2
      ) {
        continue;
      }
      const isBackRoom = tz < b.z - 0.3;
      const isEastBackRoom = isBackRoom && tx > b.x + 0.4;
      let fColor = (tx + tz) % 2 === 0 ? '#5c5449' : '#4a433a';
      if (b.isMainBase) {
        const colW = b.width / 3;
        const colIdx = clamp(Math.floor((tx - minX) / colW), 0, 2);
        const isNorthRow = tz < b.z;
        const roomKey = isNorthRow
          ? colIdx === 0
            ? 'workshop'
            : colIdx === 1
            ? 'storage'
            : 'defense'
          : colIdx === 0
          ? 'kitchen'
          : colIdx === 1
          ? 'living'
          : 'medical';
        const roomState = b.rooms?.[roomKey];
        const isUnlocked = roomState ? roomState.unlocked : roomKey === 'workshop' || roomKey === 'living';
        const floorTier = b.parts?.lantai?.tier || bTier;

        if (!isUnlocked) {
          // Locked room blueprint grid pattern
          fColor = (tx + tz) % 2 === 0 ? '#1e293b' : '#0f172a';
        } else if (roomKey === 'workshop') {
          fColor = (tx + tz) % 2 === 0 ? '#572818' : '#431407';
        } else if (roomKey === 'storage') {
          fColor = (tx + tz) % 2 === 0 ? '#422006' : '#2e1605';
        } else if (roomKey === 'defense') {
          fColor = (tx + tz) % 2 === 0 ? '#1e3a5f' : '#172554';
        } else if (roomKey === 'kitchen') {
          fColor = (tx + tz) % 2 === 0 ? '#7c2d12' : '#5c1f0b';
        } else if (roomKey === 'medical') {
          fColor = (tx + tz) % 2 === 0 ? '#14532d' : '#052e16';
        } else {
          // Living room floor scales with Lantai part tier
          fColor =
            floorTier === 'Besi'
              ? (tx + tz) % 2 === 0
                ? '#475569'
                : '#334155'
              : floorTier === 'Batu'
              ? (tx + tz) % 2 === 0
                ? '#57534e'
                : '#44403c'
              : (tx + tz) % 2 === 0
              ? '#3f4d3b'
              : '#2d382a';
        }
      } else if (b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit') {
        fColor = isEastBackRoom
          ? (tx + tz) % 2 === 0
            ? '#cbd5e1'
            : '#94a3b8'
          : isBackRoom
          ? (tx + tz) % 2 === 0
            ? '#bbf7d0'
            : '#86efac'
          : (tx + tz) % 2 === 0
          ? '#d6e4dc'
          : '#b8ccc2';
      } else if (isEastBackRoom) {
        fColor = (tx + tz) % 2 === 0 ? '#44403c' : '#292524';
      } else if (isBackRoom) {
        fColor = (tx + tz) % 2 === 0 ? '#78716c' : '#57534e';
      }
      pushBucket2(buildingFloorFillBuckets, fColor, pt.px, pt.py);
      buildingFloorStrokeCoords.push(pt.px, pt.py);
    }
  }

  for (const [fCol, coords] of buildingFloorFillBuckets) {
    if (coords.length === 0) continue;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const cx = coords[i];
      const cy = coords[i + 1];
      ctx.moveTo(cx, cy - halfTileH);
      ctx.lineTo(cx + halfTileW, cy);
      ctx.lineTo(cx, cy + halfTileH);
      ctx.lineTo(cx - halfTileW, cy);
      ctx.closePath();
    }
    ctx.fillStyle = fCol;
    ctx.fill();
  }
  if (buildingFloorStrokeCoords.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < buildingFloorStrokeCoords.length; i += 2) {
      const cx = buildingFloorStrokeCoords[i];
      const cy = buildingFloorStrokeCoords[i + 1];
      ctx.moveTo(cx, cy - halfTileH);
      ctx.lineTo(cx + halfTileW, cy);
      ctx.lineTo(cx, cy + halfTileH);
      ctx.lineTo(cx - halfTileW, cy);
      ctx.closePath();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 2. North & West Back Exterior Walls (True 4-Tier Visual Transformation: Kayu -> Batu -> Besi -> Baja)
  const effectiveWallLevel = b.isMainBase
    ? Math.max(bLevel, b.parts?.dinding?.level || 1)
    : b.parts?.dinding?.level || bLevel;
  const wallPartTier: 'Kayu' | 'Batu' | 'Besi' | 'Baja' = b.isMainBase
    ? effectiveWallLevel >= 4
      ? 'Baja'
      : effectiveWallLevel === 3
      ? 'Besi'
      : effectiveWallLevel === 2
      ? 'Batu'
      : 'Kayu'
    : (b.parts?.dinding?.tier || bTier);
  const wallPartLevel = effectiveWallLevel;

  // Live 2.2s Construction & Morph Bounce Animation during Base Upgrade!
  const upgradeTimer = b.isMainBase ? sim.baseUpgradeEffectTimer || 0 : 0;
  const isUpgradingNow = upgradeTimer > 0;
  let upgradeHeightScale = 1.0;
  let upgradeFlash = false;
  if (isUpgradingNow) {
    const p = 1 - clamp(upgradeTimer / 2.2, 0, 1);
    if (p < 0.24) {
      // Phase 1: Demolition settle & dust squish
      upgradeHeightScale = 1.0 - (p / 0.24) * 0.42;
    } else if (p < 0.78) {
      // Phase 2: Rising new tier walls with elastic overshoot bounce
      const riseP = (p - 0.24) / 0.54;
      upgradeHeightScale = 0.58 + riseP * 0.56 - Math.sin(riseP * Math.PI) * 0.08 + Math.sin(riseP * Math.PI * 1.5) * 0.14;
    } else {
      // Phase 3: Completion snap & golden energy flash
      const endP = (p - 0.78) / 0.22;
      upgradeHeightScale = 1.0 + (1 - endP) * 0.08;
      upgradeFlash = Math.floor(now / 65) % 2 === 0;
    }
  }

  const baseTierHeight = b.isMainBase
    ? wallPartLevel >= 4
      ? 2.32
      : wallPartLevel === 3
      ? 2.04
      : wallPartLevel === 2
      ? 1.82
      : 1.55
    : isRoofless
    ? 1.65
    : 2.6;
  const wallH = Math.max(0.55, baseTierHeight * upgradeHeightScale);
  const wallThickness = 0.28 + (wallPartLevel - 1) * 0.06;

  let wallBase = '#b4a692';
  let wallShade = '#8c7f6d';
  let wallTop = '#3f3a34';

  if (b.isMainBase || wallPartLevel > 1) {
    if (wallPartTier === 'Baja') {
      wallBase = '#273549';
      wallShade = '#131c2b';
      wallTop = '#facc15';
    } else if (wallPartTier === 'Besi') {
      wallBase = '#64748b';
      wallShade = '#334155';
      wallTop = '#e2e8f0';
    } else if (wallPartTier === 'Batu') {
      wallBase = '#a8a29e';
      wallShade = '#78716c';
      wallTop = '#e7e5e4';
    } else {
      wallBase = '#9a6b43';
      wallShade = '#78502f';
      wallTop = '#c27838';
    }
    if (upgradeFlash) {
      wallTop = '#fef08a';
    }
  } else if (b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit') {
    wallBase = '#d1fae5';
    wallShade = '#a7f3d0';
  } else if (b.zone === 'Minimarket') {
    wallBase = '#e5e7eb';
    wallShade = '#d1d5db';
  } else if (b.zone === 'Warung Kelontong' || b.zone === 'Pasar Tradisional') {
    wallBase = '#9a6b43';
    wallShade = '#78502f';
  } else if (b.zone === 'Pos Keamanan' || b.zone === 'Kantor Pemerintahan') {
    wallBase = '#64748b';
    wallShade = '#475569';
  } else if (b.zone === 'Bengkel') {
    wallBase = '#78716c';
    wallShade = '#57534e';
  }

  // North back wall
  drawIsoBox(
    ctx,
    minX,
    minZ,
    maxX,
    minZ + wallThickness,
    0,
    wallH,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    wallTop,
    wallShade,
    wallBase
  );

  // West back wall
  drawIsoBox(
    ctx,
    minX,
    minZ,
    minX + wallThickness,
    maxZ,
    0,
    wallH,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    wallTop,
    wallBase,
    wallShade
  );

  // 2A-0. Authentic Nusantara Exterior Architectural Trim on Back Walls (Framed Glass Windows, Terracotta Eaves Lip & Siding Lines)
  if (b.width >= 4 && b.depth >= 4) {
    // Terracotta / Steel Roof Eaves Trim Lip along top of North & West cutaway walls
    const eavesCol =
      b.isMainBase && wallPartLevel >= 4
        ? '#facc15'
        : b.isMainBase && wallPartLevel === 3
        ? '#38bdf8'
        : b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit'
        ? '#059669'
        : b.zone === 'Minimarket'
        ? '#dc2626'
        : '#9a3412';
    const eavesShade = b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit' ? '#065f46' : '#7c2d12';
    drawIsoBox(ctx, minX - 0.14, minZ - 0.14, maxX + 0.12, minZ + wallThickness + 0.12, wallH, wallH + 0.16, camX, camZ, bufferW, bufferH, zoom, eavesCol, eavesShade, '#1c1917');
    drawIsoBox(ctx, minX - 0.14, minZ - 0.14, minX + wallThickness + 0.12, maxZ + 0.12, wallH, wallH + 0.16, camX, camZ, bufferW, bufferH, zoom, eavesCol, eavesShade, '#1c1917');

    // Framed Glass Windows with dark mullions & soft sky reflection along North back wall
    const winCount = Math.max(1, Math.min(3, Math.floor(b.width / 3.4)));
    for (let wi = 0; wi < winCount; wi++) {
      const wx = minX + ((wi + 0.5) / winCount) * (b.width - 1.2) + 0.6;
      const wPt = worldToIsoPixel(wx, wallH * 0.54, minZ + wallThickness + 0.02, camX, camZ, bufferW, bufferH, zoom);
      const ww = Math.max(4, Math.round(5.5 * zoom));
      const wh = Math.max(4, Math.round(4.8 * zoom));
      fillPixelRect(ctx, wPt.px - Math.floor(ww / 2), wPt.py - Math.floor(wh / 2), ww, wh, '#1e3a5f', '#292524');
      // Sky glint & window cross mullion
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(Math.round(wPt.px - ww * 0.35), Math.round(wPt.py - wh * 0.32), Math.max(1, Math.round(ww * 0.32)), Math.max(1, Math.round(wh * 0.28)));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(Math.round(wPt.px), Math.round(wPt.py - wh / 2), 1, wh);
      ctx.fillRect(Math.round(wPt.px - ww / 2), Math.round(wPt.py), ww, 1);
    }

    // Small AC condenser box / exterior pipe on modern shops/hospitals/houses
    if (b.zone === 'Minimarket' || b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit' || b.buildingStyle === 'city_office' || b.buildingStyle === 'hospital') {
      drawIsoBox(ctx, minX - 0.36, minZ + 1.1, minX, minZ + 1.9, 0.55, 1.05, camX, camZ, bufferW, bufferH, zoom, '#e2e8f0', '#94a3b8', '#475569');
    }
  }

  // 2A. Tier-Distinct Architectural Details on Back Walls (Wood Beams -> Stone Pillars -> Iron Bastions -> Gold Steel Citadel!)
  if (b.isMainBase) {
    if (wallPartLevel === 1) {
      // Lv.1 Kayu: Rustic corner wooden support posts
      drawIsoBox(ctx, minX - 0.06, minZ - 0.06, minX + 0.36, minZ + 0.36, 0, wallH + 0.14, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#78350f', '#451a03');
    } else if (wallPartLevel === 2) {
      // Lv.2 Batu: Carved Stone Brick Coping Course & 3 Back Corner Stone Buttresses
      const stonePillars: [number, number][] = [
        [minX + 0.15, minZ + 0.15],
        [maxX - 0.2, minZ + 0.15],
        [minX + 0.15, maxZ - 0.2],
      ];
      for (const [px, pz] of stonePillars) {
        drawIsoBox(ctx, px - 0.3, pz - 0.3, px + 0.3, pz + 0.3, 0, wallH + 0.36, camX, camZ, bufferW, bufferH, zoom, '#f5f5f4', '#a8a29e', '#57534e');
      }
      // Stone decorative brick band mid-wall
      drawIsoBox(ctx, minX, minZ, maxX, minZ + wallThickness + 0.04, wallH * 0.45, wallH * 0.56, camX, camZ, bufferW, bufferH, zoom, '#d6d3d1', '#78716c', '#57534e');
    } else if (wallPartLevel === 3) {
      // Lv.3 Besi: Riveted Steel Fortress Towers + Glowing Cyan Tactical Armor Stripe
      const ironTowers: [number, number][] = [
        [minX + 0.18, minZ + 0.18],
        [maxX - 0.22, minZ + 0.18],
        [minX + 0.18, maxZ - 0.22],
      ];
      for (const [px, pz] of ironTowers) {
        drawIsoBox(ctx, px - 0.38, pz - 0.38, px + 0.38, pz + 0.38, 0, wallH + 0.62, camX, camZ, bufferW, bufferH, zoom, '#38bdf8', '#475569', '#1e293b');
      }
      drawIsoBox(ctx, minX, minZ, maxX, minZ + wallThickness + 0.06, wallH - 0.22, wallH - 0.06, camX, camZ, bufferW, bufferH, zoom, '#38bdf8', '#0284c7', '#0369a1');
    } else if (wallPartLevel >= 4) {
      // Lv.4 Baja Taktis: Towering Gold-Crested Citadel Bastions + Floodlight Beacons + Laser Crest Rail
      const steelBastions: [number, number][] = [
        [minX + 0.2, minZ + 0.2],
        [maxX - 0.22, minZ + 0.2],
        [minX + 0.2, maxZ - 0.22],
      ];
      for (const [px, pz] of steelBastions) {
        drawIsoBox(ctx, px - 0.44, pz - 0.44, px + 0.44, pz + 0.44, 0, wallH + 0.92, camX, camZ, bufferW, bufferH, zoom, '#facc15', '#1e293b', '#090d16');
        const beaconPt = worldToIsoPixel(px, wallH + 1.02, pz, camX, camZ, bufferW, bufferH, zoom);
        const blink = Math.floor(now / 320) % 2 === 0;
        fillPixelRect(ctx, beaconPt.px - 2, beaconPt.py - 2, 4, 4, blink ? '#38bdf8' : '#fde047', '#090c0a');
      }
      drawIsoBox(ctx, minX, minZ, maxX, minZ + wallThickness + 0.07, wallH - 0.26, wallH - 0.08, camX, camZ, bufferW, bufferH, zoom, '#facc15', '#ca8a04', '#854d0e');
    }

    // Holographic Blueprint Construction Sweep during Upgrade Animation
    if (isUpgradingNow) {
      const p = 1 - clamp(upgradeTimer / 2.2, 0, 1);
      const scanY = Math.max(0.1, p * (wallH + 0.5));
      drawIsoBox(
        ctx,
        minX - 0.1,
        minZ - 0.1,
        maxX + 0.1,
        minZ + wallThickness + 0.12,
        Math.max(0, scanY - 0.18),
        scanY,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        '#fef08a',
        '#facc15',
        '#f59e0b',
        '#ffffff'
      );
    }
  }

  // 2A-2. Rich Roofline Eaves / Gutter Trim & Exterior Architectural Details per Building Style
  const roofAccent =
    b.roofType === 'genteng'
      ? '#9a3412'
      : b.roofType === 'seng'
      ? '#64748b'
      : b.roofType === 'kanopi'
      ? '#dc2626'
      : '#475569';
  // Decorative roof eaves/gutter band along North & West crown so buildings never look like plain cubes
  if (!b.isMainBase) {
    drawIsoBox(
      ctx,
      minX - 0.14,
      minZ - 0.14,
      maxX + 0.14,
      minZ + wallThickness + 0.08,
      wallH - 0.16,
      wallH + 0.12,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      roofAccent,
      b.roofColor || roofAccent,
      '#1e293b'
    );
    drawIsoBox(
      ctx,
      minX - 0.14,
      minZ - 0.14,
      minX + wallThickness + 0.08,
      maxZ + 0.14,
      wallH - 0.16,
      wallH + 0.12,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      roofAccent,
      b.roofColor || roofAccent,
      '#1e293b'
    );
  }

  // Exterior Roof-Mounted Water Tank (Tandon Air)
  if (b.hasWaterTank) {
    drawIsoBox(
      ctx,
      minX + 0.35,
      minZ - 0.12,
      minX + 1.2,
      minZ + 0.58,
      wallH + 0.08,
      wallH + 0.96,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#38bdf8',
      '#0284c7',
      '#0369a1'
    );
  }

  // Exterior TV / Radio Antenna Mast with Blinking Signal LED
  if (b.hasAntenna) {
    const antBase = worldToIsoPixel(maxX - 0.6, wallH + 0.05, minZ + 0.25, camX, camZ, bufferW, bufferH, zoom);
    const antTop = worldToIsoPixel(maxX - 0.6, wallH + 1.85, minZ + 0.25, camX, camZ, bufferW, bufferH, zoom);
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1, zoom);
    ctx.beginPath();
    ctx.moveTo(antBase.px, antBase.py);
    ctx.lineTo(antTop.px, antTop.py);
    ctx.moveTo(antTop.px - 4 * zoom, antTop.py + 2 * zoom);
    ctx.lineTo(antTop.px + 4 * zoom, antTop.py + 2 * zoom);
    ctx.stroke();
    const antBlink = Math.floor(now / 650 + b.x) % 2 === 0;
    fillPixelRect(ctx, antTop.px - 1, antTop.py - 1, 2, 2, antBlink ? '#ef4444' : '#7f1d1d');
    ctx.restore();
  }

  // Exterior Wall-Mounted AC Unit on West Facade
  if (b.hasAC) {
    drawIsoBox(
      ctx,
      minX - 0.42,
      b.z + 0.4,
      minX + 0.02,
      b.z + 1.2,
      0.55,
      1.15,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#e2e8f0',
      '#cbd5e1',
      '#94a3b8'
    );
  }

  // Industrial Smokestack Chimney with Living Rising Smoke Wisps
  if (b.buildingStyle === 'industrial') {
    drawIsoBox(
      ctx,
      maxX - 1.15,
      minZ + 0.1,
      maxX - 0.45,
      minZ + 0.78,
      wallH,
      wallH + 1.45,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#52525b',
      '#3f3f46',
      '#27272a'
    );
    for (let si = 0; si < 3; si++) {
      const smokePhase = ((now * 0.00055 + si * 0.33 + b.x * 0.1) % 1);
      const smPt = worldToIsoPixel(
        maxX - 0.8 + Math.sin(smokePhase * 5 + si) * 0.45,
        wallH + 1.55 + smokePhase * 2.1,
        minZ + 0.4,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - smokePhase) * 0.42);
      const sr = Math.max(2, Math.round((2 + smokePhase * 4) * zoom));
      fillPixelRect(ctx, smPt.px - sr, smPt.py - sr, sr * 2, sr * 1.4, '#94a3b8');
      ctx.restore();
    }
  }

  // Render Jendela (Windows) along North & West back walls + Visible Window Barricades!
  const winTier = b.parts?.jendela?.tier || 'Kayu';
  const winBreached = b.parts?.jendela ? b.parts.jendela.health <= 0 : false;
  const winBroken = Boolean(b.windowBroken || winBreached || (b.destructionPercent ?? 0) >= 30);
  const winBarricadeLv = b.windowBarricadeLevel ?? 0;
  const winColor = winBreached
    ? '#450a0a'
    : winBroken
    ? '#1e293b'
    : winTier === 'Besi'
    ? '#38bdf8'
    : winTier === 'Batu'
    ? '#cbd5e1'
    : '#7dd3fc';
  drawIsoBox(
    ctx,
    b.x - 1.6,
    minZ + 0.04,
    b.x - 0.5,
    minZ + wallThickness + 0.05,
    0.65,
    1.35,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    winColor,
    winColor,
    '#0f172a'
  );
  drawIsoBox(
    ctx,
    minX + 0.04,
    b.z - 1.5,
    minX + wallThickness + 0.05,
    b.z - 0.4,
    0.65,
    1.35,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    winColor,
    winColor,
    '#0f172a'
  );

  // Visible Wooden Planks (Lv.1) or Steel Bars (Lv.2) nailed across barricaded windows!
  if (winBarricadeLv > 0) {
    const plankTop = winBarricadeLv >= 2 ? '#94a3b8' : '#d97706';
    const plankSide = winBarricadeLv >= 2 ? '#475569' : '#92400e';
    for (const barY of [0.76, 1.04, 1.24]) {
      drawIsoBox(
        ctx,
        b.x - 1.72,
        minZ + 0.06,
        b.x - 0.38,
        minZ + wallThickness + 0.14,
        barY,
        barY + 0.11,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        plankTop,
        plankSide,
        '#1c1917'
      );
      drawIsoBox(
        ctx,
        minX + 0.06,
        b.z - 1.62,
        minX + wallThickness + 0.14,
        b.z - 0.28,
        barY,
        barY + 0.11,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        plankTop,
        plankSide,
        '#1c1917'
      );
    }
  }

  // 2B. Interior Partition Walls (Dividing Building into Distinct Visible Rooms with Open Interior Doorways)
  const partH = 0.95;
  // East-West Partition (separating South Rooms from North Rooms, leaving open center doorway [b.x - 1.05, b.x + 1.05])
  drawIsoBox(
    ctx,
    minX + 0.3,
    b.z - 0.42,
    b.x - 1.05,
    b.z - 0.16,
    0,
    partH,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    wallTop,
    wallShade,
    wallBase
  );
  drawIsoBox(
    ctx,
    b.x + 1.05,
    b.z - 0.42,
    maxX - 0.3,
    b.z - 0.16,
    0,
    partH,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    wallTop,
    wallShade,
    wallBase
  );
  // North-South Partition in Back Half
  drawIsoBox(
    ctx,
    b.x + 0.34,
    minZ + 0.3,
    b.x + 0.56,
    b.z - 1.25,
    0,
    partH,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    wallTop,
    wallBase,
    wallShade
  );

  // 3. Multi-Room 2D Pixel Art Interior Furniture (Detailed tables, chairs, beds, sofas, stoves, fridges, TVs, shelves, scattered loot)
  if (b.isMainBase) {
    const rooms = b.rooms;
    // 1. Workshop (North-West — always unlocked): Forge Furnace + Steel Anvil + Tool Rack
    drawIsoBox(ctx, minX + 0.75, minZ + 0.6, minX + 1.95, minZ + 1.35, 0, 0.92, camX, camZ, bufferW, bufferH, zoom, '#ea580c', '#c2410c', '#7c2d12');
    const forgePt = worldToIsoPixel(minX + 1.35, 0.95, minZ + 0.98, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, forgePt.px - 2, forgePt.py - 2, 4, 2, Math.floor(now / 180) % 2 === 0 ? '#fef08a' : '#f97316');
    drawIsoBox(ctx, minX + 2.1, minZ + 0.7, minX + 2.68, minZ + 1.22, 0, 0.72, camX, camZ, bufferW, bufferH, zoom, '#94a3b8', '#64748b', '#334155');

    // 2. Storage (North-Center): Stacked Logistic Crates & Steel Shelf
    if (rooms?.storage?.unlocked) {
      drawIsoBox(ctx, b.x - 0.95, minZ + 0.55, b.x + 0.25, minZ + 1.25, 0, 0.92, camX, camZ, bufferW, bufferH, zoom, '#eab308', '#ca8a04', '#854d0e');
      drawIsoBox(ctx, b.x - 0.65, minZ + 0.65, b.x - 0.05, minZ + 1.15, 0.92, 1.35, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#92400e', '#78350f');
    }

    // 3. Defense Room (North-East): Tactical Radar Console + Ammo Rack
    if (rooms?.defense?.unlocked) {
      drawIsoBox(ctx, b.x + 1.25, minZ + 0.6, maxX - 0.8, minZ + 1.35, 0, 0.98, camX, camZ, bufferW, bufferH, zoom, '#38bdf8', '#0284c7', '#0369a1');
      const radarPt = worldToIsoPixel(b.x + 1.85, 1.05, minZ + 0.95, camX, camZ, bufferW, bufferH, zoom);
      fillPixelRect(ctx, radarPt.px - 3, radarPt.py - 2, 6, 3, '#0f172a', '#38bdf8');
      fillPixelRect(ctx, radarPt.px - 1 + (Math.floor(now / 260) % 3), radarPt.py - 1, 1, 1, '#4ade80');
    }

    // 4. Kitchen (South-West): Gas Stove + Silver Refrigerator + Prep Counter
    if (rooms?.kitchen?.unlocked) {
      drawIsoBox(ctx, minX + 0.78, b.z + 0.45, minX + 1.75, b.z + 1.22, 0, 0.84, camX, camZ, bufferW, bufferH, zoom, '#f97316', '#ea580c', '#9a3412');
      drawIsoBox(ctx, minX + 1.88, b.z + 0.42, minX + 2.48, b.z + 1.18, 0, 1.28, camX, camZ, bufferW, bufferH, zoom, '#f1f5f9', '#cbd5e1', '#94a3b8');
    }

    // 5. Living Room (South-Center): Bed with White Pillow + CRT TV + Coffee Table + Radio
    drawIsoBox(ctx, b.x - 0.95, b.z + 1.45, b.x + 0.58, maxZ - 0.78, 0, 0.52, camX, camZ, bufferW, bufferH, zoom, '#84cc16', '#4d7c0f', '#365314');
    drawIsoBox(ctx, b.x - 0.88, b.z + 1.52, b.x - 0.35, b.z + 2.15, 0.52, 0.68, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#e2e8f0', '#cbd5e1');
    // Small CRT TV & Table
    drawIsoBox(ctx, b.x + 0.75, b.z + 0.42, b.x + 1.28, b.z + 0.98, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#334155', '#1e293b', '#0f172a');
    const tvPt = worldToIsoPixel(b.x + 1.0, 0.76, b.z + 0.7, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, tvPt.px - 2, tvPt.py - 2, 4, 3, Math.floor(now / 350) % 2 === 0 ? '#38bdf8' : '#1d4ed8', '#090c0a');

    // 6. Medical Room (South-East): Sterile Treatment Table + Medicine Cabinet
    if (rooms?.medical?.unlocked) {
      drawIsoBox(ctx, b.x + 1.35, b.z + 0.45, maxX - 0.8, b.z + 1.25, 0, 0.88, camX, camZ, bufferW, bufferH, zoom, '#22c55e', '#16a34a', '#14532d');
      const medCross = worldToIsoPixel(b.x + 1.95, 0.95, b.z + 0.85, camX, camZ, bufferW, bufferH, zoom);
      fillPixelRect(ctx, medCross.px - 2, medCross.py, 5, 1, '#ffffff');
      fillPixelRect(ctx, medCross.px, medCross.py - 2, 1, 5, '#ffffff');
    }
  } else if (b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit') {
    // Hospital beds with crisp white sheets & green pillows + sterile medicine cabinet + reception desk
    drawIsoBox(ctx, minX + 0.8, b.z + 0.3, minX + 2.2, b.z + 1.35, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8');
    drawIsoBox(ctx, minX + 0.85, b.z + 0.35, minX + 1.3, b.z + 1.25, 0.62, 0.76, camX, camZ, bufferW, bufferH, zoom, '#86efac', '#4ade80', '#16a34a');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.22, camX, camZ, bufferW, bufferH, zoom, '#059669', '#047857', '#065f46');
    drawIsoBox(ctx, b.x + 1.0, b.z + 0.45, maxX - 1.1, b.z + 1.15, 0, 0.78, camX, camZ, bufferW, bufferH, zoom, '#e2e8f0', '#94a3b8', '#64748b');
  } else if (b.zone === 'Warung Kelontong' || b.zone === 'Minimarket' || b.zone === 'Pasar Tradisional') {
    // Stocked Display Shelves + Cashier Desk + Glass Drink Refrigerator + Stove
    drawIsoBox(ctx, minX + 0.8, b.z + 0.4, b.x - 1.2, b.z + 1.2, 0, 0.95, camX, camZ, bufferW, bufferH, zoom, '#b45309', '#92400e', '#78350f');
    drawIsoBox(ctx, b.x + 1.2, b.z + 0.4, maxX - 0.8, b.z + 1.2, 0, 0.88, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#b45309', '#92400e');
    // Glass Beverage Fridge
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 1.65, minZ + 1.38, 0, 1.32, camX, camZ, bufferW, bufferH, zoom, '#e0f2fe', '#38bdf8', '#0284c7');
    drawIsoBox(ctx, minX + 1.85, minZ + 0.68, minX + 2.55, minZ + 1.25, 0, 0.68, camX, camZ, bufferW, bufferH, zoom, '#52525b', '#3f3f46', '#27272a');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.05, camX, camZ, bufferW, bufferH, zoom, '#a16207', '#854d0e', '#713f12');
  } else if (b.zone === 'Pos Keamanan' || b.zone === 'Kantor Pemerintahan') {
    // Tactical Briefing Desk + Chairs + Radio Transceiver + Steel Gun Lockers
    drawIsoBox(ctx, minX + 0.8, b.z + 0.4, b.x - 1.1, b.z + 1.2, 0, 0.75, camX, camZ, bufferW, bufferH, zoom, '#475569', '#334155', '#1e293b');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, '#1e293b', '#0f172a', '#020617');
    const radioPt = worldToIsoPixel(minX + 1.5, 1.0, minZ + 1.0, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, radioPt.px - 2, radioPt.py - 2, 4, 3, Math.floor(now / 420) % 2 === 0 ? '#22c55e' : '#15803d', '#090c0a');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.28, camX, camZ, bufferW, bufferH, zoom, '#334155', '#1e293b', '#0f172a');
  } else if (b.buildingStyle === 'farmhouse') {
    // Farmhouse interior: Wooden bed, kitchen hearth stove, grain sacks, dining table & chairs
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.15, minZ + 1.45, 0, 0.58, camX, camZ, bufferW, bufferH, zoom, '#dc2626', '#991b1b', '#7f1d1d');
    drawIsoBox(ctx, minX + 0.85, minZ + 0.65, minX + 1.32, minZ + 1.38, 0.58, 0.72, camX, camZ, bufferW, bufferH, zoom, '#fef3c7', '#fde68a', '#d97706');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, '#eab308', '#ca8a04', '#854d0e');
    drawIsoBox(ctx, minX + 0.9, b.z + 0.45, b.x - 1.1, b.z + 1.2, 0, 0.72, camX, camZ, bufferW, bufferH, zoom, '#92400e', '#78350f', '#451a03');
    drawIsoBox(ctx, b.x + 1.1, b.z + 0.5, maxX - 0.9, b.z + 1.15, 0, 0.68, camX, camZ, bufferW, bufferH, zoom, '#57534e', '#44403c', '#292524');
  } else {
    // Residential / Industrial detailed interior: Sofa, Dining Table + Chair, Bed with Pillow, Fridge & Wardrobe + scattered items
    drawIsoBox(ctx, minX + 0.8, b.z + 0.42, b.x - 1.1, b.z + 1.18, 0, 0.68, camX, camZ, bufferW, bufferH, zoom, '#9a5b32', '#784422', '#472814'); // Table
    drawIsoBox(ctx, minX + 1.0, b.z + 1.35, minX + 1.55, b.z + 1.8, 0, 0.46, camX, camZ, bufferW, bufferH, zoom, '#b45309', '#78350f', '#451a03'); // Chair
    drawIsoBox(ctx, b.x + 1.15, b.z + 0.48, maxX - 0.85, b.z + 1.22, 0, 0.66, camX, camZ, bufferW, bufferH, zoom, '#4f46e5', '#3730a3', '#312e81'); // Sofa
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#dc2626', '#991b1b', '#7f1d1d'); // Bed
    drawIsoBox(ctx, minX + 0.85, minZ + 0.66, minX + 1.3, minZ + 1.32, 0.62, 0.74, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8'); // Pillow
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.18, camX, camZ, bufferW, bufferH, zoom, '#cbd5e1', '#94a3b8', '#64748b'); // Fridge/Wardrobe
  }

  // Subtle floor-level room decals ONLY inside Main Base Markas when player is inside or inspecting
  if (b.isMainBase && (playerInFootprint || sim.selectedBuildingId === b.id)) {
    ctx.font = `bold ${Math.max(4, Math.round(4.5 * zoom))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const roomCoords: [number, number, string, string, boolean][] = [
      [minX + 1.5, minZ + 1.8, 'WORKSHOP', '#fdba74', b.rooms?.workshop?.unlocked ?? true],
      [b.x, minZ + 1.8, 'STORAGE', '#fde047', b.rooms?.storage?.unlocked ?? false],
      [maxX - 1.5, minZ + 1.8, 'DEFENSE', '#7dd3fc', b.rooms?.defense?.unlocked ?? false],
      [minX + 1.5, maxZ - 1.8, 'KITCHEN', '#fca5a5', b.rooms?.kitchen?.unlocked ?? false],
      [b.x, maxZ - 1.8, 'LIVING', '#bef264', b.rooms?.living?.unlocked ?? true],
      [maxX - 1.5, maxZ - 1.8, 'MEDICAL', '#86efac', b.rooms?.medical?.unlocked ?? false],
    ];
    for (const [rx, rz, label, col, unlocked] of roomCoords) {
      const pt = worldToIsoPixel(rx, 0.12, rz, camX, camZ, bufferW, bufferH, zoom);
      const txt = unlocked ? label : `🔒${label}`;
      ctx.fillStyle = '#090c0a';
      ctx.fillText(txt, pt.px + 1, pt.py + 1);
      ctx.fillStyle = unlocked ? col : '#64748b';
      ctx.fillText(txt, pt.px, pt.py);
    }
  }
}

export function drawPixelBuildingFrontAndRoof2D(
  ctx: CanvasRenderingContext2D,
  b: WorldBuilding,
  sim: SimulationSharedState,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  now = performance.now()
): void {
  const halfW = b.width / 2;
  const halfD = b.depth / 2;
  const halfTileW = Math.ceil((ISO_TILE_W * zoom) / 2);
  const halfTileH = Math.ceil((ISO_TILE_H * zoom) / 2);
  const centerPt = worldToIsoPixel(b.x, 0, b.z, camX, camZ, bufferW, bufferH, zoom);
  const bSpanX = (halfW + halfD) * halfTileW + 24;
  const bSpanY = (halfW + halfD) * halfTileH + 48 * zoom;
  if (
    centerPt.px < -bSpanX ||
    centerPt.px > bufferW + bSpanX ||
    centerPt.py < -bSpanY ||
    centerPt.py > bufferH + bSpanY
  ) {
    return;
  }

  const minX = b.x - halfW;
  const maxX = b.x + halfW;
  const minZ = b.z - halfD;
  const maxZ = b.z + halfD;

  const isRoofless = b.roofless !== false;
  const playerInFootprint =
    sim.playerX >= minX - 0.35 &&
    sim.playerX <= maxX + 0.35 &&
    sim.playerZ >= minZ - 0.35 &&
    sim.playerZ <= maxZ + 0.35;

  const bLevel = b.isMainBase
    ? Math.max(b.level || 1, b.parts?.dinding?.level || 1)
    : b.parts?.dinding?.level || b.level || 1;
  const bTier: 'Kayu' | 'Batu' | 'Besi' | 'Baja' = b.isMainBase
    ? bLevel >= 4
      ? 'Baja'
      : bLevel === 3
      ? 'Besi'
      : bLevel === 2
      ? 'Batu'
      : 'Kayu'
    : (b.parts?.dinding?.tier || b.materialTier || 'Kayu');
  const wallThickness = 0.28 + (bLevel - 1) * 0.06;

  const frontUpgradeTimer = b.isMainBase ? sim.baseUpgradeEffectTimer || 0 : 0;
  const frontUpgradeScale =
    frontUpgradeTimer > 0
      ? 0.65 + (1 - clamp(frontUpgradeTimer / 2.2, 0, 1)) * 0.42
      : 1.0;

  let wallBase = '#b4a692';
  let wallShade = '#8c7f6d';
  let wallTop = '#3f3a34';
  let accentStripe = '#b45309';

  if (b.isMainBase || bLevel > 1) {
    if (bTier === 'Baja') {
      wallBase = '#273549';
      wallShade = '#131c2b';
      wallTop = '#facc15';
      accentStripe = '#facc15';
    } else if (bTier === 'Besi') {
      wallBase = '#64748b';
      wallShade = '#334155';
      wallTop = '#e2e8f0';
      accentStripe = '#38bdf8';
    } else if (bTier === 'Batu') {
      wallBase = '#a8a29e';
      wallShade = '#78716c';
      wallTop = '#e7e5e4';
      accentStripe = '#f97316';
    } else {
      wallBase = '#9a6b43';
      wallShade = '#78502f';
      wallTop = '#c27838';
      accentStripe = '#22c55e';
    }
  } else if (b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit') {
    wallBase = '#d1fae5';
    wallShade = '#a7f3d0';
    accentStripe = '#059669';
  } else if (b.zone === 'Minimarket') {
    wallBase = '#e5e7eb';
    wallShade = '#d1d5db';
    accentStripe = '#dc2626';
  } else if (b.zone === 'Warung Kelontong' || b.zone === 'Pasar Tradisional') {
    wallBase = '#9a6b43';
    wallShade = '#78502f';
    accentStripe = '#ea580c';
  } else if (b.zone === 'Pos Keamanan' || b.zone === 'Kantor Pemerintahan') {
    wallBase = '#64748b';
    wallShade = '#475569';
    accentStripe = '#eab308';
  } else if (b.zone === 'Bengkel') {
    wallBase = '#78716c';
    wallShade = '#57534e';
    accentStripe = '#f97316';
  }

  // 4. Cutaway Front South & East Exterior Walls with Dynamic Occlusion Transparency
  const playerBehindFrontWall =
    playerInFootprint ||
    (sim.playerX >= minX - 2.2 &&
      sim.playerX <= maxX + 1.2 &&
      sim.playerZ >= minZ - 2.2 &&
      sim.playerZ <= maxZ + 0.35);

  const isWallBreached = b.parts?.dinding ? b.parts.dinding.health <= 0 : false;
  const rawFrontH = isWallBreached
    ? 0.16
    : playerInFootprint
    ? 0.35
    : isRoofless
    ? 0.58 + (b.isMainBase ? (bLevel - 1) * 0.14 : 0)
    : 2.6;
  const frontWallHeight = rawFrontH * frontUpgradeScale;

  if (playerBehindFrontWall && !isWallBreached) {
    ctx.save();
    ctx.globalAlpha = 0.44;
  }

  drawIsoBox(
    ctx,
    minX,
    maxZ - wallThickness,
    maxX,
    maxZ,
    0,
    frontWallHeight,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    isWallBreached ? '#7f1d1d' : wallTop,
    wallBase,
    wallShade
  );

  drawIsoBox(
    ctx,
    maxX - wallThickness,
    minZ,
    maxX,
    maxZ,
    0,
    frontWallHeight,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    isWallBreached ? '#7f1d1d' : wallTop,
    wallShade,
    wallBase
  );

  if (playerBehindFrontWall && !isWallBreached) {
    ctx.restore();
  }

  // Tier-Specific Facade Detailing (Plank grooves / Mortar masonry / Steel rivets / Baja hazard plating)
  if (!isWallBreached && frontWallHeight > 0.36) {
    ctx.save();
    if (playerBehindFrontWall) ctx.globalAlpha = 0.44;
    if (b.isMainBase || bLevel > 1) {
      if (bTier === 'Baja') {
        const stripeL = worldToIsoPixel(minX + 0.35, frontWallHeight * 0.72, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
        const stripeR = worldToIsoPixel(maxX - 0.35, frontWallHeight * 0.72, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.4, 1.5 * zoom);
        ctx.beginPath();
        ctx.moveTo(stripeL.px, stripeL.py);
        ctx.lineTo(stripeR.px, stripeR.py);
        ctx.stroke();
      } else if (bTier === 'Besi') {
        for (let ri = 0; ri < 4; ri++) {
          const rx = minX + 0.55 + ((b.width - 1.1) * ri) / 3;
          const rPt = worldToIsoPixel(rx, frontWallHeight * 0.65, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
          fillPixelRect(ctx, rPt.px - 1, rPt.py - 1, 2, 2, '#7dd3fc', '#0f172a');
        }
      } else if (bTier === 'Batu') {
        const courseL = worldToIsoPixel(minX + 0.2, frontWallHeight * 0.5, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
        const courseR = worldToIsoPixel(maxX - 0.2, frontWallHeight * 0.5, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = Math.max(1, zoom);
        ctx.beginPath();
        ctx.moveTo(courseL.px, courseL.py);
        ctx.lineTo(courseR.px, courseR.py);
        ctx.stroke();
      } else {
        for (const px of [minX + 0.35, maxX - 0.35]) {
          const pBot = worldToIsoPixel(px, 0.05, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
          const pTop = worldToIsoPixel(px, frontWallHeight, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
          ctx.strokeStyle = '#5c3a21';
          ctx.lineWidth = Math.max(1.3, 1.4 * zoom);
          ctx.beginPath();
          ctx.moveTo(pBot.px, pBot.py);
          ctx.lineTo(pTop.px, pTop.py);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // Sculpted Framed Door with Side Pillars, Canopy Awning & Brass Handle at (b.doorX, b.doorZ)
  const doorBreached = b.parts?.pintu ? b.parts.pintu.health <= 0 : false;
  const doorTier = b.parts?.pintu?.tier || 'Kayu';
  const doorHeight = doorBreached ? 0.14 : playerInFootprint ? 0.48 : 1.02;
  const doorColor = doorBreached
    ? '#dc2626'
    : b.doorOpen
    ? '#16a34a'
    : doorTier === 'Besi'
    ? '#38bdf8'
    : doorTier === 'Batu'
    ? '#94a3b8'
    : '#7c2d12';

  // Door jamb pillars flanking entry
  drawIsoBox(ctx, b.doorX - 0.68, b.doorZ - 0.22, b.doorX - 0.48, b.doorZ + 0.22, 0, doorHeight + 0.14, camX, camZ, bufferW, bufferH, zoom, '#d6d3d1', '#78716c', '#292524');
  drawIsoBox(ctx, b.doorX + 0.48, b.doorZ - 0.22, b.doorX + 0.68, b.doorZ + 0.22, 0, doorHeight + 0.14, camX, camZ, bufferW, bufferH, zoom, '#d6d3d1', '#78716c', '#292524');

  // Door leaf
  drawIsoBox(
    ctx,
    b.doorX - 0.48,
    b.doorZ - 0.18,
    b.doorX + 0.48,
    b.doorZ + 0.18,
    0,
    doorHeight,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    doorColor,
    doorColor,
    '#1c1917'
  );

  // Brass doorknob & overhead sloped awning canopy (when not standing directly inside)
  if (!doorBreached && !playerInFootprint) {
    const knobPt = worldToIsoPixel(b.doorX + 0.26, doorHeight * 0.48, b.doorZ + 0.22, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, knobPt.px, knobPt.py, Math.max(1, Math.round(1.5 * zoom)), Math.max(1, Math.round(1.5 * zoom)), '#fde047');

    // Striped shop/house canopy awning over entrance
    const awningColor =
      b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit'
        ? '#059669'
        : b.zone === 'Minimarket'
        ? '#dc2626'
        : b.zone === 'Warung Kelontong' || b.zone === 'Pasar Tradisional'
        ? '#ea580c'
        : '#9a3412';
    drawIsoBox(
      ctx,
      b.doorX - 0.88,
      b.doorZ - 0.08,
      b.doorX + 0.88,
      b.doorZ + 0.66,
      doorHeight + 0.06,
      doorHeight + 0.2,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      awningColor,
      '#e2e8f0',
      '#1c1917'
    );

    // Potted tropical plant by doorway for authentic Indonesian home/shop feel
    const potPt = worldToIsoPixel(b.doorX - 0.98, 0.04, b.doorZ + 0.45, camX, camZ, bufferW, bufferH, zoom);
    const ps = Math.max(0.7, zoom);
    fillPixelRect(ctx, potPt.px - 2 * ps, potPt.py - 2.5 * ps, 4 * ps, 2.5 * ps, '#9a3412', '#1c1917');
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(potPt.px, potPt.py - 4 * ps, 2.6 * ps, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(potPt.px - 0.8 * ps, potPt.py - 4.8 * ps, 1.3 * ps, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4B. Animated Rotating Automated Defense Turrets + Front Corner Bastion Pillar
  if (b.isMainBase && bLevel >= 2 && !isWallBreached) {
    // South-East front corner bastion pillar matching the House Tier!
    const pColTop = bLevel >= 4 ? '#facc15' : bLevel === 3 ? '#38bdf8' : '#f5f5f4';
    const pColL = bLevel >= 4 ? '#1e293b' : bLevel === 3 ? '#475569' : '#a8a29e';
    const pColR = bLevel >= 4 ? '#090d16' : bLevel === 3 ? '#1e293b' : '#57534e';
    drawIsoBox(
      ctx,
      maxX - 0.55,
      maxZ - 0.55,
      maxX + 0.08,
      maxZ + 0.08,
      0,
      frontWallHeight + 0.32 * (bLevel - 1),
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      pColTop,
      pColL,
      pColR
    );
  }

  const turretLv = b.turretLevel ?? 0;
  if (turretLv > 0) {
    const turretCorners: [number, number][] = [
      [minX + 0.4, maxZ - 0.4],
      [maxX - 0.4, maxZ - 0.4],
      [maxX - 0.4, minZ + 0.4],
    ];
    const genPowered = Boolean(sim.baseGenerator?.isRunning);
    for (let ti = 0; ti < Math.min(turretLv, turretCorners.length); ti++) {
      const [tx, tz] = turretCorners[ti];
      // Pedestal mount
      drawIsoBox(
        ctx,
        tx - 0.36,
        tz - 0.36,
        tx + 0.36,
        tz + 0.36,
        frontWallHeight,
        frontWallHeight + 0.52,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        bLevel >= 4 ? '#facc15' : '#cbd5e1',
        '#475569',
        '#1e293b'
      );
      // Rotating Turret Head tracking nearest live zombie or sweeping smoothly!
      let nearestZ: { x: number; z: number } | null = null;
      let bestD = 18;
      for (const z of sim.zombies) {
        if (z.state === 'Dead' || z.health <= 0) continue;
        const d = Math.hypot(z.x - tx, z.z - tz);
        if (d < bestD) {
          bestD = d;
          nearestZ = z;
        }
      }
      const aimAng = nearestZ
        ? Math.atan2(nearestZ.x - tx, nearestZ.z - tz)
        : Math.sin(now * 0.0018 + ti * 2.1) * 1.35 + 0.6;
      const headPt = worldToIsoPixel(tx, frontWallHeight + 0.68, tz, camX, camZ, bufferW, bufferH, zoom);
      const muzzlePt = worldToIsoPixel(
        tx + Math.sin(aimAng) * 1.05,
        frontWallHeight + 0.68,
        tz + Math.cos(aimAng) * 1.05,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      ctx.save();
      // Rotating heavy gun barrel
      ctx.strokeStyle = '#090c0a';
      ctx.lineWidth = Math.max(2.6, 3.4 * zoom);
      ctx.beginPath();
      ctx.moveTo(headPt.px, headPt.py);
      ctx.lineTo(muzzlePt.px, muzzlePt.py);
      ctx.stroke();
      ctx.strokeStyle = bLevel >= 4 ? '#fde047' : '#cbd5e1';
      ctx.lineWidth = Math.max(1.4, 2.0 * zoom);
      ctx.beginPath();
      ctx.moveTo(headPt.px, headPt.py);
      ctx.lineTo(muzzlePt.px, muzzlePt.py);
      ctx.stroke();
      // Targeting LED & Laser Sight when locked on a zombie!
      if (nearestZ) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = 1;
        const targetPt = worldToIsoPixel(nearestZ.x, 0.7, nearestZ.z, camX, camZ, bufferW, bufferH, zoom);
        ctx.beginPath();
        ctx.moveTo(muzzlePt.px, muzzlePt.py);
        ctx.lineTo(targetPt.px, targetPt.py);
        ctx.stroke();
      }
      fillPixelRect(
        ctx,
        headPt.px - 2,
        headPt.py - 2,
        4,
        4,
        nearestZ ? '#ef4444' : genPowered ? '#4ade80' : '#f59e0b',
        '#090c0a'
      );
      ctx.restore();
    }
  }

  // 4C. Front Entry Steps, Flickering Exterior Wall Lamp, Balcony / Farmhouse / Military Exterior Trim & 4-Stage Visual Damage!
  // Entry stone/wood threshold step right outside doorway
  drawIsoBox(
    ctx,
    b.doorX - 0.7,
    b.doorZ + 0.25,
    b.doorX + 0.7,
    b.doorZ + 0.78,
    0,
    0.16,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    '#94a3b8',
    '#64748b',
    '#475569'
  );

  // Exterior Flickering Wall Lamp beside doorway (casts warm glow in dusk/night)
  const lampPt = worldToIsoPixel(b.doorX + 0.85, frontWallHeight + 0.12, b.doorZ + 0.1, camX, camZ, bufferW, bufferH, zoom);
  const isNightOrDusk = sim.timeOfDay < 6.5 || sim.timeOfDay >= 17.5;
  const lampFlicker = ((Math.sin(now * 0.017 + b.x * 3.1) + Math.sin(now * 0.043 + b.z)) > -1.35) || b.isMainBase;
  if (lampFlicker && (isNightOrDusk || b.isMainBase)) {
    fillPixelRect(ctx, lampPt.px - 1, lampPt.py - 1, 3, 3, '#fef08a', '#090c0a');
    if (isNightOrDusk) {
      const lampStamp = getCachedRadialGlowStamp('lamp');
      if (lampStamp) {
        const glowD = Math.round(30 * zoom);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(lampStamp, Math.round(lampPt.px - glowD * 0.5), Math.round(lampPt.py - glowD * 0.5), glowD, glowD);
        ctx.restore();
      }
    }
  } else {
    fillPixelRect(ctx, lampPt.px - 1, lampPt.py - 1, 2, 2, '#52525b', '#090c0a');
  }

  // Balcony Guardrail on City/Hospital buildings, Hay Bales on Farmhouse, Sandbags on Military
  if (b.hasBalcony && !isWallBreached) {
    drawIsoBox(ctx, minX + 0.5, maxZ, minX + 2.6, maxZ + 0.45, 0.2, 0.58, camX, camZ, bufferW, bufferH, zoom, '#cbd5e1', '#64748b', '#334155');
  } else if (b.buildingStyle === 'farmhouse') {
    drawIsoBox(ctx, maxX + 0.15, maxZ - 1.2, maxX + 0.95, maxZ - 0.3, 0, 0.65, camX, camZ, bufferW, bufferH, zoom, '#eab308', '#ca8a04', '#854d0e');
  } else if (b.buildingStyle === 'military') {
    drawIsoBox(ctx, minX + 0.3, maxZ + 0.1, minX + 2.4, maxZ + 0.52, 0, 0.44, camX, camZ, bufferW, bufferH, zoom, '#a3a380', '#7c7c5c', '#54543d');
  }

  // Live Construction Scaffolding & Hammer Sparks during Base Upgrade
  if (b.isMainBase && (sim.baseUpgradeEffectTimer || 0) > 0) {
    const scafAlpha = clamp((sim.baseUpgradeEffectTimer || 0) / 1.5, 0.2, 1);
    ctx.save();
    ctx.globalAlpha = scafAlpha;
    for (const sx of [minX + 0.4, maxX - 0.4]) {
      const botPt = worldToIsoPixel(sx, 0, maxZ + 0.22, camX, camZ, bufferW, bufferH, zoom);
      const topPt = worldToIsoPixel(sx, frontWallHeight + 0.55, maxZ + 0.22, camX, camZ, bufferW, bufferH, zoom);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = Math.max(1.5, 1.6 * zoom);
      ctx.beginPath();
      ctx.moveTo(botPt.px, botPt.py);
      ctx.lineTo(topPt.px, topPt.py);
      ctx.stroke();
    }
    const plankL = worldToIsoPixel(minX + 0.3, frontWallHeight * 0.72, maxZ + 0.24, camX, camZ, bufferW, bufferH, zoom);
    const plankR = worldToIsoPixel(maxX - 0.3, frontWallHeight * 0.72, maxZ + 0.24, camX, camZ, bufferW, bufferH, zoom);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(2, 2.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(plankL.px, plankL.py);
    ctx.lineTo(plankR.px, plankR.py);
    ctx.stroke();
    ctx.restore();
  }

  // 4-Stage Progressive Destruction Visuals (0: Normal <25%, 1: Cracked 25-54%, 2: Heavily Damaged + Burn Marks 55-84%, 3: Destroyed/Breached 85%+)
  const destruction = b.destructionPercent ?? 0;
  const damageStage = isWallBreached || destruction >= 85 ? 3 : destruction >= 55 ? 2 : destruction >= 25 ? 1 : 0;

  // Stage 1+: Visible Wall Cracks & Broken Glass Shards
  if (damageStage >= 1) {
    const crackCount = damageStage === 1 ? 2 : damageStage === 2 ? 4 : 6;
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1, zoom * 0.9);
    for (let ci = 0; ci < crackCount; ci++) {
      const cx = minX + 1.1 + ((ci * 1.9) % Math.max(1.8, b.width - 2.2));
      const p1 = worldToIsoPixel(cx, frontWallHeight * 0.85, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
      const p2 = worldToIsoPixel(cx + 0.25, frontWallHeight * 0.45, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
      const p3 = worldToIsoPixel(cx - 0.12, 0.08, maxZ + 0.02, camX, camZ, bufferW, bufferH, zoom);
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.lineTo(p3.px, p3.py);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stage 2+ or Burn Marks: Scorched Char Patches on Exterior Facade
  if (damageStage >= 2 || b.burnMarks) {
    const scorchPt = worldToIsoPixel(minX + b.width * 0.32, frontWallHeight * 0.45, maxZ + 0.03, camX, camZ, bufferW, bufferH, zoom);
    ctx.save();
    ctx.globalAlpha = damageStage >= 2 ? 0.58 : 0.34;
    fillPixelRect(ctx, scorchPt.px - 4 * zoom, scorchPt.py - 3 * zoom, 8 * zoom, 5 * zoom, '#1c1917');
    ctx.restore();
  }

  // Rubble & Debris scaling with destructionPercent + Stage 3 Rising Smoke
  if (destruction > 0) {
    const numRubble = Math.min(7, Math.ceil(destruction / 15));
    for (let ri = 0; ri < numRubble; ri++) {
      const rx = minX + 1.0 + ((ri * 2.3) % Math.max(2, b.width - 2));
      const rz = maxZ - 0.15;
      drawIsoBox(
        ctx,
        rx - 0.32,
        rz - 0.28,
        rx + 0.32,
        rz + 0.28,
        0,
        damageStage >= 3 ? 0.48 : 0.32,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        damageStage >= 3 ? '#7f1d1d' : '#78716c',
        '#44403c',
        '#1c1917'
      );
    }
    if (damageStage >= 3) {
      const smPhase = (now * 0.0007 + b.x) % 1;
      const smPt = worldToIsoPixel(b.x, 0.7 + smPhase * 2.2, maxZ - 0.2, camX, camZ, bufferW, bufferH, zoom);
      ctx.save();
      ctx.globalAlpha = (1 - smPhase) * 0.55;
      fillPixelRect(ctx, smPt.px - 4 * zoom, smPt.py - 3 * zoom, 8 * zoom, 5 * zoom, '#334155');
      ctx.restore();
    }
  }

  // 5. Contextual Building Status Bar (ONLY visible when clicked/selected/inspected OR actively under zombie attack!)
  const isSelectedOrInspected = sim.selectedBuildingId === b.id;
  const isUnderZombieAttack = Boolean(b.lastDamagedAt && Date.now() - b.lastDamagedAt < 4500);
  if (isSelectedOrInspected || isUnderZombieAttack) {
    const curHp = b.health ?? 1000;
    const maxHp = b.maxHealth ?? 1000;
    const hpRatio = Math.max(0, Math.min(1, curHp / Math.max(1, maxHp)));
    const stepPt = worldToIsoPixel(b.doorX, 0.04, b.doorZ + 0.6, camX, camZ, bufferW, bufferH, zoom);
    const barW = Math.round(28 * zoom);
    const barX = stepPt.px - Math.floor(barW / 2);
    const barY = stepPt.py;
    fillPixelRect(ctx, barX, barY, barW, 4, '#090c0a', isUnderZombieAttack ? '#ef4444' : accentStripe);
    const fillCol = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = fillCol;
    ctx.fillRect(barX + 1, barY + 1, Math.max(1, Math.round((barW - 2) * hpRatio)), 2);
  }
}

/**
 * Draws a sculpted, detailed 2D Isometric Pixel Art Indonesian Vehicle
 * (Sepeda, Motor Bebek, Bajaj, Mobil Sedan/Angkot, Pickup/Truk, Mobil Polisi, Ambulans)
 * with rounded wheel arches, alloy hubs, sloped glass windshields, headlights, taillights, bumpers & roof gear.
 */
function drawPixelVehicle2D(
  ctx: CanvasRenderingContext2D,
  v: VehicleInstance,
  isNearby: boolean,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  const s = Math.max(0.65, zoom);
  const outline = isNearby ? '#86efac' : '#090c0a';
  const centerGround = worldToIsoPixel(v.x, 0, v.z, camX, camZ, bufferW, bufferH, zoom);
  const nameLower = v.name.toLowerCase();
  const isBajaj = nameLower.includes('bajaj');
  const isAmbulans = nameLower.includes('ambulans') || v.type === 'van';
  const isPolisi = nameLower.includes('polisi') || nameLower.includes('patroli');
  const isPickup = v.type === 'pickup' || v.type === 'truk';

  // Helper: rounded rubber tire with metallic hubcap rim
  const drawWheel = (wx: number, wy: number, r: number) => {
    ctx.save();
    ctx.fillStyle = '#090c0a';
    ctx.beginPath();
    ctx.ellipse(wx, wy, r * 1.18, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.ellipse(wx, wy, r * 0.92, r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(wx, wy, r * 0.42, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (v.type === 'bicycle') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(centerGround.px, centerGround.py + 1 * s, 9 * s, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    drawWheel(centerGround.px - 5.5 * s, centerGround.py - 2 * s, 2.8 * s);
    drawWheel(centerGround.px + 5.5 * s, centerGround.py - 2 * s, 2.8 * s);
    ctx.save();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(centerGround.px - 5.5 * s, centerGround.py - 2 * s);
    ctx.lineTo(centerGround.px - 1 * s, centerGround.py - 7 * s);
    ctx.lineTo(centerGround.px + 4 * s, centerGround.py - 7 * s);
    ctx.lineTo(centerGround.px + 5.5 * s, centerGround.py - 2 * s);
    ctx.stroke();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = Math.max(1.2, 1.4 * s);
    ctx.stroke();
    // Seat & Handlebars
    fillPixelRect(ctx, centerGround.px - 3 * s, centerGround.py - 8.5 * s, 3.2 * s, 1.4 * s, '#292524', '#090c0a');
    fillPixelRect(ctx, centerGround.px + 2.8 * s, centerGround.py - 10 * s, 3.4 * s, 1.2 * s, '#e2e8f0', '#090c0a');
    ctx.restore();
    return;
  }

  if (v.type === 'motor') {
    // Sleek sculpted Indonesian Motor Bebek / Trail Bike
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(centerGround.px, centerGround.py + 1 * s, 10 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    drawWheel(centerGround.px - 6.5 * s, centerGround.py - 2.2 * s, 3.2 * s);
    drawWheel(centerGround.px + 6.5 * s, centerGround.py - 2.2 * s, 3.2 * s);
    // Chrome exhaust + engine block
    fillPixelRect(ctx, centerGround.px - 7 * s, centerGround.py - 3.5 * s, 7 * s, 1.8 * s, '#94a3b8', '#090c0a');
    fillPixelRect(ctx, centerGround.px - 2 * s, centerGround.py - 5.5 * s, 5 * s, 3.5 * s, '#3f3f46', '#090c0a');
    // Curved red chassis fairing + padded leather seat + front fork + headlight
    ctx.save();
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 1.1 * s);
    ctx.beginPath();
    ctx.moveTo(centerGround.px - 7.5 * s, centerGround.py - 6.5 * s);
    ctx.lineTo(centerGround.px + 2 * s, centerGround.py - 7 * s);
    ctx.lineTo(centerGround.px + 7.5 * s, centerGround.py - 9.5 * s);
    ctx.lineTo(centerGround.px + 8.5 * s, centerGround.py - 5 * s);
    ctx.lineTo(centerGround.px - 4 * s, centerGround.py - 4.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    fillPixelRect(ctx, centerGround.px - 6.5 * s, centerGround.py - 8.2 * s, 6.5 * s, 2.2 * s, '#18181b', '#090c0a');
    fillPixelRect(ctx, centerGround.px + 4.5 * s, centerGround.py - 11.2 * s, 3.2 * s, 1.5 * s, '#cbd5e1', '#090c0a');
    fillPixelRect(ctx, centerGround.px + 7.8 * s, centerGround.py - 8.5 * s, 2.2 * s, 2 * s, '#fef08a', '#090c0a');
    return;
  }

  let vxHalf = 1.25;
  let vzHalf = 0.78;
  let bodyH = 1.05;
  let topColor = '#3b82f6';
  let leftColor = '#2563eb';
  let rightColor = '#1d4ed8';
  let stripeColor = '#93c5fd';

  if (isBajaj) {
    vxHalf = 0.9;
    vzHalf = 0.65;
    bodyH = 1.08;
    topColor = '#f97316';
    leftColor = '#ea580c';
    rightColor = '#c2410c';
    stripeColor = '#fed7aa';
  } else if (isPickup) {
    vxHalf = 1.4;
    vzHalf = 0.82;
    bodyH = 1.06;
    topColor = '#52525b';
    leftColor = '#3f3f46';
    rightColor = '#27272a';
    stripeColor = '#a1a1aa';
  } else if (isPolisi) {
    vxHalf = 1.3;
    vzHalf = 0.78;
    bodyH = 1.02;
    topColor = '#f8fafc';
    leftColor = '#1e293b';
    rightColor = '#0f172a';
    stripeColor = '#eab308';
  } else if (isAmbulans) {
    vxHalf = 1.45;
    vzHalf = 0.85;
    bodyH = 1.28;
    topColor = '#f8fafc';
    leftColor = '#e2e8f0';
    rightColor = '#cbd5e1';
    stripeColor = '#dc2626';
  }

  // Soft rounded elliptical ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(
    centerGround.px,
    centerGround.py + 1.5 * s,
    Math.round(vxHalf * ISO_TILE_W * 0.56 * zoom),
    Math.round(vzHalf * ISO_TILE_H * 0.66 * zoom),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Metallic dark bumpers (front & rear overhang)
  drawIsoBox(ctx, v.x - vxHalf - 0.08, v.z - vzHalf + 0.04, v.x + vxHalf + 0.08, v.z + vzHalf - 0.04, 0.14, 0.28, camX, camZ, bufferW, bufferH, zoom, '#334155', '#1e293b', '#090c0a');

  // Lower sculpted car body chassis
  drawIsoBox(
    ctx,
    v.x - vxHalf,
    v.z - vzHalf,
    v.x + vxHalf,
    v.z + vzHalf,
    0.22,
    bodyH * 0.56,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    topColor,
    leftColor,
    rightColor,
    outline
  );

  // Side accent trim stripe (Ambulance red band / Police gold stripe / Civilian body molding)
  drawIsoBox(
    ctx,
    v.x - vxHalf - 0.01,
    v.z - vzHalf - 0.01,
    v.x + vxHalf + 0.01,
    v.z + vzHalf + 0.01,
    bodyH * 0.34,
    bodyH * 0.43,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom,
    topColor,
    stripeColor,
    stripeColor
  );

  // Upper Cabin / Greenhouse (different profile for Pickup vs Ambulance vs Bajaj vs Sedan!)
  if (isPickup) {
    // Front cab + recessed open cargo bed in rear
    drawIsoBox(ctx, v.x - vxHalf * 0.12, v.z - vzHalf * 0.84, v.x + vxHalf * 0.58, v.z + vzHalf * 0.84, bodyH * 0.56, bodyH * 1.02, camX, camZ, bufferW, bufferH, zoom, topColor, '#1e3a5f', '#0f2544', outline);
    // Open truck bed floor + spare supply crate inside
    drawIsoBox(ctx, v.x - vxHalf * 0.92, v.z - vzHalf * 0.72, v.x - vxHalf * 0.18, v.z + vzHalf * 0.72, bodyH * 0.44, bodyH * 0.58, camX, camZ, bufferW, bufferH, zoom, '#18181b', '#27272a', '#090c0a');
    drawIsoBox(ctx, v.x - vxHalf * 0.78, v.z - vzHalf * 0.45, v.x - vxHalf * 0.32, v.z + vzHalf * 0.35, bodyH * 0.56, bodyH * 0.82, camX, camZ, bufferW, bufferH, zoom, '#92400e', '#78350f', '#451a03');
  } else if (isAmbulans) {
    // Full high-roof ambulance box + beveled cab windshield
    drawIsoBox(ctx, v.x - vxHalf * 0.92, v.z - vzHalf * 0.86, v.x + vxHalf * 0.64, v.z + vzHalf * 0.86, bodyH * 0.56, bodyH * 1.06, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8', outline);
    // Tinted front windshield panel
    drawIsoBox(ctx, v.x + vxHalf * 0.35, v.z - vzHalf * 0.78, v.x + vxHalf * 0.67, v.z + vzHalf * 0.78, bodyH * 0.62, bodyH * 0.96, camX, camZ, bufferW, bufferH, zoom, '#1e3a5f', '#38bdf8', '#0c4a6e');
  } else if (isBajaj) {
    // Iconic dark canvas roof canopy over orange cab
    drawIsoBox(ctx, v.x - vxHalf * 0.75, v.z - vzHalf * 0.82, v.x + vxHalf * 0.55, v.z + vzHalf * 0.82, bodyH * 0.56, bodyH * 1.0, camX, camZ, bufferW, bufferH, zoom, '#27272a', '#1e3a5f', '#18181b', outline);
  } else {
    // Sleek Sedan / Police Cabin with glass greenhouse & sky reflection highlight
    drawIsoBox(ctx, v.x - vxHalf * 0.56, v.z - vzHalf * 0.82, v.x + vxHalf * 0.46, v.z + vzHalf * 0.82, bodyH * 0.56, bodyH * 0.98, camX, camZ, bufferW, bufferH, zoom, topColor, '#1e3a5f', '#172554', outline);
    const glassGlint = worldToIsoPixel(v.x + vxHalf * 0.25, bodyH * 0.82, v.z + vzHalf * 0.6, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, glassGlint.px - 2 * s, glassGlint.py - 1 * s, 4 * s, 1.5 * s, 'rgba(186, 230, 253, 0.75)');
  }

  // Sculpted Round Wheels with Silver Alloy Hubs drawn cleanly at lower fender arches
  const wFront = worldToIsoPixel(v.x + vxHalf * 0.58, 0.14, v.z + vzHalf * 0.86, camX, camZ, bufferW, bufferH, zoom);
  const wRear = worldToIsoPixel(v.x - vxHalf * 0.58, 0.14, v.z + vzHalf * 0.86, camX, camZ, bufferW, bufferH, zoom);
  const wFarFront = worldToIsoPixel(v.x + vxHalf * 0.86, 0.14, v.z - vzHalf * 0.52, camX, camZ, bufferW, bufferH, zoom);
  const wheelR = Math.max(2.4, 3.1 * s);
  drawWheel(wFarFront.px, wFarFront.py, wheelR * 0.9);
  drawWheel(wRear.px, wRear.py, wheelR);
  drawWheel(wFront.px, wFront.py, wheelR);

  // Dual Glowing Front Headlights & Front Grille
  const hl1 = worldToIsoPixel(v.x + vxHalf + 0.02, bodyH * 0.4, v.z - vzHalf * 0.52, camX, camZ, bufferW, bufferH, zoom);
  const hl2 = worldToIsoPixel(v.x + vxHalf + 0.02, bodyH * 0.4, v.z + vzHalf * 0.52, camX, camZ, bufferW, bufferH, zoom);
  fillPixelRect(ctx, hl1.px - 1 * s, hl1.py - 1 * s, 2.2 * s, 1.8 * s, '#fef08a', '#090c0a');
  fillPixelRect(ctx, hl2.px - 1 * s, hl2.py - 1 * s, 2.2 * s, 1.8 * s, '#fef08a', '#090c0a');

  // Dual Rear Crimson Taillights
  const tl1 = worldToIsoPixel(v.x - vxHalf - 0.02, bodyH * 0.42, v.z + vzHalf * 0.58, camX, camZ, bufferW, bufferH, zoom);
  fillPixelRect(ctx, tl1.px - 1 * s, tl1.py - 1 * s, 2.2 * s, 1.8 * s, '#ef4444', '#090c0a');

  // Roof Details: Ambulance Red Cross & Siren Lightbar OR Police Siren Bar
  const roofCenter = worldToIsoPixel(v.x, bodyH * 1.06 + 0.06, v.z, camX, camZ, bufferW, bufferH, zoom);
  if (isAmbulans) {
    fillPixelRect(ctx, roofCenter.px - 3 * s, roofCenter.py - 1 * s, 6 * s, 2 * s, '#dc2626');
    fillPixelRect(ctx, roofCenter.px - 1 * s, roofCenter.py - 3 * s, 2 * s, 6 * s, '#dc2626');
    const barPt = worldToIsoPixel(v.x + vxHalf * 0.3, bodyH * 1.1, v.z, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, barPt.px - 2.5 * s, barPt.py - 1 * s, 2.5 * s, 2 * s, '#ef4444', '#090c0a');
    fillPixelRect(ctx, barPt.px, barPt.py - 1 * s, 2.5 * s, 2 * s, '#38bdf8', '#090c0a');
  } else if (isPolisi) {
    fillPixelRect(ctx, roofCenter.px - 3 * s, roofCenter.py - 1 * s, 3 * s, 2.2 * s, '#ef4444', '#090c0a');
    fillPixelRect(ctx, roofCenter.px, roofCenter.py - 1 * s, 3 * s, 2.2 * s, '#3b82f6', '#090c0a');
  }
}

/**
 * Helper: draws an organic multi-lobe pixel foliage tuft (never a flat rectangle!).
 */
function drawOrganicCanopyPuff(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  darkCol: string,
  midCol: string,
  hiCol: string,
  outline = '#090c0a'
): void {
  ctx.save();
  // Crisp silhouette rim
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Deep shaded underside
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Mid foliage lobe shifted slightly up-left
  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.08, cy - ry * 0.14, rx * 0.86, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sunlit upper-left leaf crown highlights
  ctx.fillStyle = hiCol;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.22, cy - ry * 0.34, rx * 0.45, ry * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPixelTreeStampWithSway(
  ctx: CanvasRenderingContext2D,
  kind: PixelTreeStampKind,
  variant: number,
  px: number,
  py: number,
  s: number,
  swayRad: number,
  occludeAlpha = 1,
  hitFlash = false
): boolean {
  const usePaintedTrees = isStylizedArtMode(activeArtStyle);
  const stamp = usePaintedTrees
    ? getWatercolorTreeStamp(kind, variant) || getPixelTreeStamp(kind, variant)
    : getPixelTreeStamp(kind, variant);
  if (!stamp) return false;
  const dw = Math.max(8, Math.round(stamp.logicalW * s));
  const dh = Math.max(8, Math.round(stamp.logicalH * s));
  const ax = Math.round((stamp.anchorX / stamp.canvas.width) * dw);
  const ay = Math.round((stamp.anchorY / stamp.canvas.height) * dh);

  ctx.save();
  if (occludeAlpha < 0.99) {
    ctx.globalAlpha = occludeAlpha;
  }
  ctx.imageSmoothingEnabled = usePaintedTrees;
  ctx.translate(Math.round(px), Math.round(py));
  if (swayRad !== 0) {
    ctx.transform(1, 0, swayRad, 1, 0, 0);
  }
  ctx.drawImage(stamp.canvas, -ax, -ay, dw, dh);
  if (hitFlash) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(-ax, -ay, dw, dh);
  }
  ctx.restore();
  return true;
}

/**
 * Draws an organic sculpted 2D Isometric Pixel Art Tropical Tree (Pohon Pisang, Kelapa, Beringin)
 * or Indonesian Street Prop (Tiang Listrik PLN + Lampu Jalan, Tong Bakar) with automatic foreground cutaway!
 */
function drawPixelTreeOrProp2D(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  kind: 'banana' | 'coconut' | 'banyan' | 'pole' | 'drum',
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  now: number,
  playerScreenX = -9999,
  playerScreenY = -9999,
  playerDepth = -9999,
  isNightOrDusk = false
): void {
  const base = worldToIsoPixel(wx, 0, wz, camX, camZ, bufferW, bufferH, zoom);
  if (base.px < -60 || base.px > bufferW + 60 || base.py < -60 || base.py > bufferH + 60) return;
  const s = Math.max(0.58, zoom);

  // Foreground cutaway transparency so tall trees/poles NEVER obscure the player!
  const isForegroundOfPlayer = wx + wz > playerDepth + 0.1;
  const overlapsPlayer =
    isForegroundOfPlayer &&
    Math.abs(base.px - playerScreenX) < (kind === 'banyan' ? 19 : 13) * s &&
    playerScreenY <= base.py + 3 * s &&
    playerScreenY >= base.py - 30 * s;
  const occludeAlpha = overlapsPlayer ? 0.36 : 1;

  // Crisp pixel-art ground shadow (zero anti-aliased ellipse overhead!)
  const shRx = Math.round((kind === 'banyan' ? 9.5 : 6.5) * s);
  const shRy = Math.max(2, Math.round((kind === 'banyan' ? 3.5 : 2.4) * s));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(base.px - shRx, base.py - shRy + 1, shRx * 2, Math.max(2, shRy * 2 - 2));
  ctx.fillRect(base.px - Math.max(2, shRx - 2), base.py - shRy, Math.max(4, (shRx - 2) * 2), shRy * 2);

  if (kind === 'pole') {
    ctx.save();
    if (occludeAlpha < 0.99) ctx.globalAlpha = occludeAlpha;
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(Math.round(base.px - 1.7 * s), Math.round(base.py - 26 * s), Math.max(3, Math.round(3.4 * s)), Math.round(26 * s));
    ctx.fillStyle = '#78716c';
    ctx.fillRect(Math.round(base.px - 1.1 * s), Math.round(base.py - 25.5 * s), Math.max(2, Math.round(2.2 * s)), Math.round(25 * s));
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(Math.round(base.px - 1.1 * s), Math.round(base.py - 25.5 * s), Math.max(1, Math.round(0.9 * s)), Math.round(25 * s));
    fillPixelRect(ctx, base.px - 1.2 * s, base.py - 6 * s, 2.4 * s, 1.5 * s, '#eab308');
    fillPixelRect(ctx, base.px - 5 * s, base.py - 22.5 * s, 10 * s, 1.6 * s, '#57534e', '#1c1917');
    fillPixelRect(ctx, base.px - 4.5 * s, base.py - 24 * s, 1.4 * s, 1.5 * s, '#cbd5e1');
    fillPixelRect(ctx, base.px + 3.2 * s, base.py - 24 * s, 1.4 * s, 1.5 * s, '#cbd5e1');
    fillPixelRect(ctx, base.px + 1 * s, base.py - 26 * s, 5.5 * s, 1.5 * s, '#334155', '#090c0a');
    // Subtle realistic streetlamp electrical flicker
    const poleFlicker = Math.sin(now * 0.013 + wx * 2.7) + Math.sin(now * 0.037 + wz * 1.9) > -1.35;
    fillPixelRect(ctx, base.px + 4.8 * s, base.py - 24.5 * s, 2.2 * s, 1.4 * s, poleFlicker ? '#fef08a' : '#52525b');
    if (poleFlicker && isNightOrDusk) {
      const lampStamp = getCachedRadialGlowStamp('lamp');
      if (lampStamp) {
        const gd = Math.round(32 * s);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(lampStamp, Math.round(base.px + 5.8 * s - gd * 0.5), Math.round(base.py - 23 * s - gd * 0.5), gd, gd);
      }
    }
    ctx.restore();
    return;
  }

  if (kind === 'drum') {
    // Organic cylindrical steel burn barrel with rimmed collar, curved tongues of flame & ember glow
    const fireStamp = getCachedRadialGlowStamp('fire');
    if (fireStamp) {
      const gd = Math.round((26 + Math.sin(now * 0.015 + wx) * 3) * s);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(fireStamp, Math.round(base.px - gd * 0.5), Math.round(base.py - 10 * s - gd * 0.5), gd, gd);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = '#44403c';
    ctx.strokeStyle = '#090c0a';
    ctx.lineWidth = Math.max(0.9, 1.0 * s);
    ctx.beginPath();
    ctx.roundRect(base.px - 3.6 * s, base.py - 8.5 * s, 7.2 * s, 8.6 * s, 1.4 * s);
    ctx.fill();
    ctx.stroke();
    // Cylindrical ribs & rusted highlight
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = Math.max(0.7, 0.85 * s);
    ctx.beginPath();
    ctx.moveTo(base.px - 3.3 * s, base.py - 5.6 * s);
    ctx.quadraticCurveTo(base.px, base.py - 4.9 * s, base.px + 3.3 * s, base.py - 5.6 * s);
    ctx.moveTo(base.px - 3.3 * s, base.py - 2.8 * s);
    ctx.quadraticCurveTo(base.px, base.py - 2.1 * s, base.px + 3.3 * s, base.py - 2.8 * s);
    ctx.stroke();
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.ellipse(base.px - 1.4 * s, base.py - 4.4 * s, 1.1 * s, 2.2 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(base.px, base.py - 8.4 * s, 3.3 * s, 1.1 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    const f1 = Math.sin(now * 0.016 + wx) * 1.6 * s;
    const f2 = Math.cos(now * 0.022 + wz) * 1.2 * s;
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(base.px - 3.0 * s, base.py - 8.4 * s);
    ctx.quadraticCurveTo(base.px - 1.8 * s, base.py - 12.8 * s, base.px + f2 * 0.5, base.py - 14.8 * s - f1);
    ctx.quadraticCurveTo(base.px + 2.0 * s, base.py - 12.5 * s, base.px + 3.0 * s, base.py - 8.4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(base.px - 1.7 * s, base.py - 8.4 * s);
    ctx.quadraticCurveTo(base.px - 0.8 * s, base.py - 11.2 * s, base.px - f2 * 0.3, base.py - 12.5 * s - f1 * 0.7);
    ctx.quadraticCurveTo(base.px + 0.9 * s, base.py - 11.0 * s, base.px + 1.7 * s, base.py - 8.4 * s);
    ctx.closePath();
    ctx.fill();

    const emberY = ((now * 0.02 + Math.abs(wx) * 9) % 12) * s;
    const emberX = Math.sin(now * 0.009 + wz) * 2.5 * s;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(base.px + emberX, base.py - 12 * s - emberY, Math.max(0.8, s * 0.65), 0, Math.PI * 2);
    ctx.fill();
    for (let si = 0; si < 3; si++) {
      const sp = (now * 0.00075 + Math.abs(wx) * 0.13 + si * 0.333) % 1;
      const sx = base.px + Math.sin(sp * 4.5 + si * 2.1 + wz) * (1.8 + sp * 3.8) * s;
      const sy = base.py - (13 + sp * 18) * s;
      ctx.fillStyle = `rgba(182, 192, 202, ${((1 - sp) * 0.3).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (2.0 + sp * 4.2) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const swayRad = Math.sin(now * 0.0024 + wx * 0.55 + wz * 0.35) * 0.042;
  const variant = Math.abs(Math.round(wx * 7 + wz * 13)) % 3;
  drawPixelTreeStampWithSway(ctx, kind, variant, base.px, base.py, s, swayRad, occludeAlpha);
}

const STATIC_PIXEL_PROPS: Array<{
  x: number;
  z: number;
  kind: 'banana' | 'coconut' | 'banyan' | 'pole' | 'drum';
}> = [
  { x: -6.5, z: -6.5, kind: 'pole' },
  { x: 6.5, z: -6.5, kind: 'pole' },
  { x: -6.5, z: 6.5, kind: 'pole' },
  { x: 6.5, z: 6.5, kind: 'pole' },
  { x: -5.2, z: 2.2, kind: 'drum' },
  { x: 5.2, z: -2.2, kind: 'drum' },
  { x: -8.5, z: -5.5, kind: 'banana' },
  { x: -13, z: 5.5, kind: 'coconut' },
  { x: 7.5, z: -6.5, kind: 'banyan' },
  { x: 8.5, z: 6.5, kind: 'banana' },
  { x: -7, z: 11, kind: 'coconut' },
  { x: 9, z: 13, kind: 'banyan' },
  { x: -18, z: -10, kind: 'banyan' },
  { x: 18, z: -11, kind: 'coconut' },
  { x: -16, z: 16, kind: 'banana' },
  { x: 17, z: 17, kind: 'banyan' },
];

function drawPixelResourceNode2D(
  ctx: CanvasRenderingContext2D,
  node: WorldResourceNode,
  isNearby: boolean,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  now: number,
  playerScreenX = -9999,
  playerScreenY = -9999,
  playerDepth = -9999
): void {
  const base = worldToIsoPixel(node.x, 0, node.z, camX, camZ, bufferW, bufferH, zoom);
  if (base.px < -60 || base.px > bufferW + 60 || base.py < -60 || base.py > bufferH + 60) return;
  const s = Math.max(0.58, zoom) * (node.sizeScale ?? 1.0);
  const flash = Boolean(node.hitFlash && node.hitFlash > 0);
  const outline = isNearby ? '#facc15' : '#090c0a';

  if (isNearby && !node.depleted) {
    drawIsoDiamond(
      ctx,
      base.px,
      base.py,
      Math.round(8 * s),
      Math.round(4 * s),
      'rgba(250, 204, 21, 0.18)',
      '#facc15'
    );
  }

  if (node.kind === 'wildlife_chicken') {
    if (node.depleted) return;
    const peck = Math.sin(now * 0.008 + node.x * 2) * 1.4 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(base.px + peck * 0.4, base.py + 0.4 * s, 3.6 * s, 1.3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(0.75, 0.85 * s);
    // Tail feathers
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.ellipse(base.px - 2.6 * s + peck, base.py - 3.8 * s, 1.8 * s, 1.1 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Plump rounded chicken body
    ctx.fillStyle = flash ? '#ffffff' : '#f5f5f4';
    ctx.beginPath();
    ctx.ellipse(base.px - 0.3 * s + peck, base.py - 2.7 * s, 2.7 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Neck & head + red comb + beak
    ctx.fillStyle = flash ? '#ffffff' : '#fafaf9';
    ctx.beginPath();
    ctx.arc(base.px + 2.0 * s + peck, base.py - 4.7 * s, 1.45 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(base.px + 2.1 * s + peck, base.py - 6.3 * s, 0.85 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(base.px + 3.2 * s + peck, base.py - 5.0 * s);
    ctx.lineTo(base.px + 4.4 * s + peck, base.py - 4.5 * s);
    ctx.lineTo(base.px + 3.2 * s + peck, base.py - 4.0 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (node.kind === 'wildlife_rabbit') {
    if (node.depleted) return;
    const hopY = Math.abs(Math.sin(now * 0.006 + node.z)) * 2.2 * s;
    const hopX = Math.cos(now * 0.003 + node.x) * 1.5 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(base.px + hopX, base.py + 0.3 * s, 3.2 * s, 1.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(0.7, 0.8 * s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(base.px - 2.9 * s + hopX, base.py - 2.6 * s - hopY, 1.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#d6d3d1';
    ctx.beginPath();
    ctx.ellipse(base.px - 0.4 * s + hopX, base.py - 2.5 * s - hopY, 2.5 * s, 1.65 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Upright curved ears + rounded head
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.ellipse(base.px + 1.4 * s + hopX, base.py - 6.6 * s - hopY, 0.55 * s, 1.7 * s, -0.15, 0, Math.PI * 2);
    ctx.ellipse(base.px + 2.4 * s + hopX, base.py - 6.5 * s - hopY, 0.55 * s, 1.65 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#e7e5e4';
    ctx.beginPath();
    ctx.arc(base.px + 1.8 * s + hopX, base.py - 4.3 * s - hopY, 1.35 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (node.kind === 'wildlife_deer') {
    if (node.depleted) return;
    const step = Math.sin(now * 0.004 + node.x) * 1.6 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(base.px, base.py + 0.5 * s, 5.4 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(0.75, 0.85 * s);
    // Slender articulated legs
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = Math.max(1.2, 1.25 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.px - 3.2 * s, base.py - 4.2 * s);
    ctx.lineTo(base.px - 3.6 * s + step, base.py);
    ctx.moveTo(base.px + 2.6 * s, base.py - 4.2 * s);
    ctx.lineTo(base.px + 3.0 * s - step, base.py);
    ctx.stroke();
    // Contoured torso + arched neck + head
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(0.75, 0.85 * s);
    ctx.fillStyle = flash ? '#ffffff' : '#9a5b32';
    ctx.beginPath();
    ctx.ellipse(base.px - 0.5 * s, base.py - 5.4 * s, 4.5 * s, 2.3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(base.px - 5.0 * s, base.py - 6.0 * s, 0.95 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#b4693a';
    ctx.beginPath();
    ctx.ellipse(base.px + 3.2 * s, base.py - 8.6 * s, 1.45 * s, 2.8 * s, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(base.px + 4.4 * s, base.py - 11.4 * s, 1.85 * s, 1.2 * s, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Branching antlers
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = Math.max(0.9, 1.0 * s);
    ctx.beginPath();
    ctx.moveTo(base.px + 3.4 * s, base.py - 12.2 * s);
    ctx.quadraticCurveTo(base.px + 2.2 * s, base.py - 14.8 * s, base.px + 1.4 * s, base.py - 15.6 * s);
    ctx.moveTo(base.px + 4.2 * s, base.py - 12.3 * s);
    ctx.quadraticCurveTo(base.px + 4.8 * s, base.py - 14.9 * s, base.px + 5.6 * s, base.py - 15.8 * s);
    ctx.stroke();
    ctx.restore();
  } else if (node.kind === 'river_fish_spot') {
    if (node.depleted) return;
    const ripple = (now * 0.0018 + node.z * 0.3) % 1;
    const fishArc = Math.sin(ripple * Math.PI);
    ctx.save();
    ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ripple) * 0.85})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(base.px, base.py, Math.max(3, (4 + ripple * 8) * s), Math.max(1.5, (2 + ripple * 4) * s), 0, 0, Math.PI * 2);
    ctx.stroke();
    const fy = base.py - fishArc * 5.5 * s;
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = Math.max(0.7, 0.8 * s);
    ctx.beginPath();
    ctx.ellipse(base.px, fy, 2.7 * s, 1.25 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(base.px - 2.3 * s, fy + 0.4 * s);
    ctx.lineTo(base.px - 4.1 * s, fy - 0.9 * s);
    ctx.lineTo(base.px - 3.7 * s, fy + 1.4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (node.kind === 'wildlife_boar') {
    if (node.depleted) return;
    const hop = Math.sin(now * 0.004 + node.x) * 1.5 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(base.px + hop * 0.4, base.py + 0.4 * s, 4.4 * s, 1.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(0.8, 0.9 * s);
    ctx.fillStyle = flash ? '#ffffff' : '#6b4423';
    ctx.beginPath();
    ctx.ellipse(base.px - 0.4 * s + hop, base.py - 3.0 * s, 3.8 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#543318';
    ctx.beginPath();
    ctx.ellipse(base.px + 3.2 * s + hop, base.py - 2.7 * s, 1.8 * s, 1.55 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d6a485';
    ctx.beginPath();
    ctx.ellipse(base.px + 4.9 * s + hop, base.py - 2.3 * s, 0.95 * s, 0.75 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (node.kind === 'rock_stone' || node.kind === 'rock_iron') {
    // Sculpted Multi-Faceted Natural Rock / Iron Ore Boulder (NEVER a flat rectangle!)
    const isIron = node.kind === 'rock_iron';
    if (node.depleted) {
      ctx.save();
      ctx.fillStyle = '#44403c';
      ctx.strokeStyle = '#090c0a';
      ctx.lineWidth = Math.max(1, 0.9 * s);
      ctx.beginPath();
      ctx.ellipse(base.px - 2 * s, base.py - 0.5 * s, 2.6 * s, 1.4 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(base.px + 2.2 * s, base.py, 2.1 * s, 1.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(base.px, base.py + 0.8 * s, 7.6 * s, 2.9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    // Main angular boulder silhouette
    ctx.beginPath();
    ctx.moveTo(base.px - 6.8 * s, base.py);
    ctx.lineTo(base.px - 5.8 * s, base.py - 5.2 * s);
    ctx.lineTo(base.px - 1.6 * s, base.py - 9.2 * s);
    ctx.lineTo(base.px + 3.2 * s, base.py - 7.8 * s);
    ctx.lineTo(base.px + 6.6 * s, base.py - 3.6 * s);
    ctx.lineTo(base.px + 5.8 * s, base.py + 0.6 * s);
    ctx.lineTo(base.px - 1.5 * s, base.py + 1.4 * s);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : isIron ? '#334155' : '#57534e';
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 1.15 * s);
    ctx.stroke();

    // Lit upper-left beveled rock facet
    ctx.beginPath();
    ctx.moveTo(base.px - 5.8 * s, base.py - 5.2 * s);
    ctx.lineTo(base.px - 1.6 * s, base.py - 9.2 * s);
    ctx.lineTo(base.px + 3.2 * s, base.py - 7.8 * s);
    ctx.lineTo(base.px + 0.6 * s, base.py - 4.0 * s);
    ctx.lineTo(base.px - 3.2 * s, base.py - 3.2 * s);
    ctx.closePath();
    ctx.fillStyle = flash ? '#f1f5f9' : isIron ? '#64748b' : '#a8a29e';
    ctx.fill();

    // Mid slope facet
    ctx.beginPath();
    ctx.moveTo(base.px - 5.8 * s, base.py - 5.2 * s);
    ctx.lineTo(base.px - 3.2 * s, base.py - 3.2 * s);
    ctx.lineTo(base.px + 0.6 * s, base.py - 4.0 * s);
    ctx.lineTo(base.px - 1.5 * s, base.py + 1.0 * s);
    ctx.lineTo(base.px - 6.4 * s, base.py - 0.2 * s);
    ctx.closePath();
    ctx.fillStyle = flash ? '#e2e8f0' : isIron ? '#475569' : '#78716c';
    ctx.fill();

    // Crevice crack & subtle moss tuft at foot
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = Math.max(0.8, 0.85 * s);
    ctx.beginPath();
    ctx.moveTo(base.px + 0.6 * s, base.py - 4.0 * s);
    ctx.lineTo(base.px + 2.8 * s, base.py - 1.2 * s);
    ctx.stroke();

    if (isIron) {
      // Shimmering metallic ore veins & specular glint
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(Math.round(base.px - 2.6 * s), Math.round(base.py - 6.8 * s), Math.max(2, Math.round(2.6 * s)), Math.max(1, Math.round(1.4 * s)));
      ctx.fillRect(Math.round(base.px + 1.2 * s), Math.round(base.py - 5.2 * s), Math.max(2, Math.round(2.4 * s)), Math.max(1, Math.round(1.3 * s)));
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(Math.round(base.px - 2.2 * s), Math.round(base.py - 6.8 * s), Math.max(1, Math.round(1.1 * s)), Math.max(1, Math.round(1 * s)));
    } else {
      // Small green moss patch on stone
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(Math.round(base.px - 5.4 * s), Math.round(base.py - 1.5 * s), Math.max(2, Math.round(2.6 * s)), Math.max(1, Math.round(1.2 * s)));
    }
    ctx.restore();
  } else if (node.kind === 'bush_berry' || node.kind === 'bush_herb') {
    // Crisp Pre-Baked Pixel-Art Berry / Medicinal Herb Shrub (1 fast drawImage!)
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(base.px, base.py + 0.5 * s, 6.2 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const bushKind: PixelTreeStampKind = node.depleted
      ? 'bush_depleted'
      : node.kind === 'bush_herb'
      ? 'bush_herb'
      : 'bush_berry';
    const sway = Math.sin(now * 0.003 + node.x * 0.6 + node.z * 0.4) * 0.03;
    drawPixelTreeStampWithSway(ctx, bushKind, node.variant ?? 0, base.px, base.py, s, sway, 1, flash);
  } else {
    // Crisp Pre-Baked Pixel-Art Choppable Trees with Wind Sway, Chop Shake & Foreground Player Cutaway!
    if (node.depleted) {
      ctx.save();
      ctx.fillStyle = '#5c3a21';
      ctx.strokeStyle = '#090c0a';
      ctx.lineWidth = Math.max(1, 0.9 * s);
      ctx.beginPath();
      ctx.moveTo(base.px - 3.2 * s, base.py + 0.5 * s);
      ctx.lineTo(base.px - 2.2 * s, base.py - 3.4 * s);
      ctx.lineTo(base.px + 2.2 * s, base.py - 3.4 * s);
      ctx.lineTo(base.px + 3.2 * s, base.py + 0.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c69c6d';
      ctx.beginPath();
      ctx.ellipse(base.px, base.py - 3.4 * s, 2.3 * s, 1.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    const isForegroundOfPlayer = node.x + node.z > playerDepth + 0.1;
    const overlapsPlayer =
      isForegroundOfPlayer &&
      Math.abs(base.px - playerScreenX) < 17 * s &&
      playerScreenY <= base.py + 3 * s &&
      playerScreenY >= base.py - 30 * s;
    const occludeAlpha = overlapsPlayer ? 0.36 : 1;

    const shakeRad = flash ? Math.sin(now * 0.09) * 0.12 : 0;
    const windRad = Math.sin(now * 0.0026 + node.x * 0.4 + node.z * 0.3) * 0.042 + shakeRad;
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(base.px, base.py + 0.8 * s, 7.6 * s, 3.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    const stampKind: PixelTreeStampKind =
      node.kind === 'tree_bamboo'
        ? 'bamboo'
        : node.kind === 'tree_coconut'
        ? 'coconut'
        : (node.variant ?? 0) % 3 === 2
        ? 'banyan'
        : 'timber';
    const treeVariant = Math.abs(Math.round(node.x * 5 + node.z * 11 + (node.variant ?? 0))) % 3;
    drawPixelTreeStampWithSway(ctx, stampKind, treeVariant, base.px, base.py, s, windRad, occludeAlpha, flash);
  }

  // Show mini harvest HP bar when damaged
  if (!node.depleted && node.health < node.maxHealth) {
    const barW = 12;
    fillPixelRect(ctx, base.px - 6, base.py - Math.round(14 * s), barW, 2, '#090c0a', '#090c0a');
    fillPixelRect(
      ctx,
      base.px - 6,
      base.py - Math.round(14 * s),
      Math.max(1, Math.round((node.health / Math.max(1, node.maxHealth)) * barW)),
      2,
      '#4ade80'
    );
  }
}

// Zero-GC pre-allocated flat depth-sort render queue (reused across every frame — zero per-frame closure allocations!)
const enum RenderItemKind {
  BUILDING_BACK = 0,
  BUILDING_FRONT = 1,
  CONTAINER = 2,
  STRUCTURE = 3,
  FISHING_PIER = 4,
  CHUNK_PROP = 5,
  FALLING_TREE = 6,
  VEHICLE = 7,
  DEATH_BAG = 8,
  STATIC_PROP = 9,
  RESOURCE_NODE = 10,
  NPC = 11,
  REMOTE_PLAYER = 12,
  ZOMBIE = 13,
  PLAYER = 14,
}

interface FlatRenderItem {
  depth: number;
  kind: RenderItemKind;
  index: number;
}

const FLAT_RENDER_POOL: FlatRenderItem[] = [];
const activeRenderSlice: FlatRenderItem[] = [];
let activeRenderCount = 0;

function pushFlatRenderItem(depth: number, kind: RenderItemKind, index: number): void {
  let slot = FLAT_RENDER_POOL[activeRenderCount];
  if (!slot) {
    slot = { depth, kind, index };
    FLAT_RENDER_POOL.push(slot);
  } else {
    slot.depth = depth;
    slot.kind = kind;
    slot.index = index;
  }
  activeRenderSlice[activeRenderCount] = slot;
  activeRenderCount += 1;
}

/**
 * Main 2D Isometric Pixel Art Frame Renderer.
 * Renders the complete AFTERFALL survival world in pure 2D Isometric Pixel Art.
 */
let stampsPrewarmed = false;

export function renderPixel2DWorld(
  ctx: CanvasRenderingContext2D,
  sim: SimulationSharedState,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  now: number,
  walkCycleDistance: number,
  pointerWorldX: number,
  pointerWorldZ: number,
  particles: PixelParticle2D[],
  floatingTexts: FloatingCombatText2D[],
  swingEffects: AttackSwingEffect[] = [],
  projectiles: Projectile2D[] = [],
  explosions: ThrownExplosionEffect[] = [],
  groundDecals: GroundDecal2D[] = [],
  impactFlashes: ImpactFlash2D[] = []
): void {
  if (!stampsPrewarmed) {
    stampsPrewarmed = true;
    prewarmWorldPixelStamps();
  }
  const activeResMode: PixelResolutionMode = sim.pixelResolutionMode || 'PIXEL_32BIT';
  activeArtStyle = getSpriteAtlasMode();
  const isSmoothStyle = isStylizedArtMode(activeArtStyle);
  ctx.imageSmoothingEnabled = isSmoothStyle;
  const zoom = getEffectiveRenderZoom(sim.cameraZoom || 1.24, bufferH, activeResMode);

  // 1. Clear background tailored to active art style
  ctx.fillStyle =
    activeArtStyle === 'watercolor'
      ? '#50723e'
      : activeArtStyle === 'chibi'
      ? '#446835'
      : activeArtStyle === 'anime'
      ? '#3d6332'
      : activeArtStyle === 'style_3d'
      ? '#354f2c'
      : '#334925';
  ctx.fillRect(0, 0, bufferW, bufferH);

  // 2. Render Visible 2D Isometric Ground Tiles (Frustum-Culled + Cached Tile Info + Color-Batched Paths!)
  const halfWExact = (ISO_TILE_W * zoom) * 0.5;
  const halfHExact = (ISO_TILE_H * zoom) * 0.5;
  const halfTileW = Math.ceil(halfWExact);
  const halfTileH = Math.ceil(halfHExact);
  const c00 = isoPixelToWorld(0, 0, camX, camZ, bufferW, bufferH, zoom);
  const c10 = isoPixelToWorld(bufferW, 0, camX, camZ, bufferW, bufferH, zoom);
  const c01 = isoPixelToWorld(0, bufferH, camX, camZ, bufferW, bufferH, zoom);
  const c11 = isoPixelToWorld(bufferW, bufferH, camX, camZ, bufferW, bufferH, zoom);
  const minTX = Math.floor(Math.min(c00.wx, c10.wx, c01.wx, c11.wx)) - 2;
  const maxTX = Math.ceil(Math.max(c00.wx, c10.wx, c01.wx, c11.wx)) + 2;
  const minTZ = Math.floor(Math.min(c00.wz, c10.wz, c01.wz, c11.wz)) - 2;
  const maxTZ = Math.ceil(Math.max(c00.wz, c10.wz, c01.wz, c11.wz)) + 2;
  const tileRadius = Math.max(Math.abs(maxTX - minTX), Math.abs(maxTZ - minTZ)) * 0.5;

  for (const arr of diamondFillBuckets.values()) arr.length = 0;
  for (const arr of diamondStrokeBuckets.values()) arr.length = 0;
  for (const arr of groundRectBuckets.values()) arr.length = 0;

  const halfBufW = bufferW * 0.5;
  const halfBufH = bufferH * 0.5;
  const waterTime = now * 0.004;
  const sparkleTime = Math.floor(now * 0.005);
  const swayTime = now * 0.0028;
  const swayLut = [
    Math.round(Math.sin(swayTime) * 1.1),
    Math.round(Math.sin(swayTime + 0.785) * 1.1),
    Math.round(Math.sin(swayTime + 1.57) * 1.1),
    Math.round(Math.sin(swayTime + 2.356) * 1.1),
    Math.round(Math.sin(swayTime + 3.14) * 1.1),
    Math.round(Math.sin(swayTime + 3.927) * 1.1),
    Math.round(Math.sin(swayTime + 4.712) * 1.1),
    Math.round(Math.sin(swayTime + 5.498) * 1.1),
  ];
  const padX = halfTileW * 2;
  const padY = halfTileH * 2;

  for (let tx = minTX; tx <= maxTX; tx++) {
    const dx = tx - camX;
    for (let tz = minTZ; tz <= maxTZ; tz++) {
      const dz = tz - camZ;
      const px = Math.round(halfBufW + (dx - dz) * halfWExact);
      const py = Math.round(halfBufH + (dx + dz) * halfHExact);
      if (px < -padX || px > bufferW + padX || py < -padY || py > bufferH + padY) {
        continue;
      }

      const info = getCachedGroundTileInfo(tx, tz);
      if (info.kind === 'bridge') {
        pushBucket2(diamondFillBuckets, info.fill, px, py);
        if (info.stroke) pushBucket2(diamondStrokeBuckets, info.stroke, px, py);
        if (info.bridgeAccent) pushRect4(groundRectBuckets, '#9a6b43', px - 2, py - 1, 4, 1);
      } else if (info.kind === 'water') {
        // Animated flowing river/lake current bands + drifting white/cyan water streaks & sunlight ripples!
        const flowPhase = waterTime * 1.15 + tx * 0.45 - tz * 0.55;
        const waveTick = Math.floor(flowPhase) & 3;
        const waterTone =
          waveTick === 0 ? '#155e75' : waveTick === 1 ? '#125368' : waveTick === 2 ? '#164e63' : '#0e495e';
        pushBucket2(diamondFillBuckets, waterTone, px, py);
        const streakDrift = Math.round(((flowPhase * 2.2) % 6) - 3);
        if (((info.hash + Math.floor(waterTime * 0.8)) & 3) === 0) {
          pushRect4(groundRectBuckets, 'rgba(125, 211, 252, 0.32)', px - 4 + streakDrift, py - 1, 6, 1);
        }
        if (((info.hash + sparkleTime) & 7) === 0) {
          pushRect4(groundRectBuckets, '#bae6fd', px - 2 + streakDrift, py, 3, 1);
          pushRect4(groundRectBuckets, '#ffffff', px - 1 + streakDrift, py, 1, 1);
        }
      } else if (info.kind === 'road') {
        pushBucket2(diamondFillBuckets, info.fill, px, py);
        if (info.roadCrosswalk) {
          pushRect4(groundRectBuckets, '#d6d3d1', px - Math.floor(halfTileW * 0.45), py - Math.floor(halfTileH * 0.45), Math.max(2, Math.floor(halfTileW * 0.9)), Math.max(2, Math.floor(halfTileH * 0.9)));
          pushRect4(groundRectBuckets, 'rgba(28, 32, 36, 0.25)', px - 2, py, 3, 1);
        } else if (info.roadDash) {
          pushRect4(groundRectBuckets, '#eab308', px - 2, py - 1, 4, 2);
          pushRect4(groundRectBuckets, '#fef08a', px - 1, py - 1, 2, 1);
        } else if (info.roadDetail === 'crack') {
          // Branching weathered asphalt cracks with tiny grass weeds poking through!
          pushRect4(groundRectBuckets, '#14171c', px - 3, py - 1, 3, 1);
          pushRect4(groundRectBuckets, '#14171c', px - 1, py, 3, 1);
          pushRect4(groundRectBuckets, '#14171c', px + 1, py + 1, 2, 1);
          if ((info.hash & 3) === 0) {
            pushRect4(groundRectBuckets, '#4d7c2c', px - 1, py - 1, 1, 2);
          }
        } else if (info.roadDetail === 'grate') {
          pushRect4(groundRectBuckets, '#1e293b', px - 3, py - 1, 6, 3);
          pushRect4(groundRectBuckets, '#64748b', px - 2, py - 1, 1, 3);
          pushRect4(groundRectBuckets, '#64748b', px, py - 1, 1, 3);
          pushRect4(groundRectBuckets, '#64748b', px + 2, py - 1, 1, 3);
        } else if (info.roadDetail === 'pebble') {
          pushRect4(groundRectBuckets, '#475569', px - 2, py, 2, 1);
          pushRect4(groundRectBuckets, '#64748b', px + 1, py - 1, 1, 1);
        } else if ((info.hash & 7) === 2) {
          // Subtle asphalt tire wear scuff & oil smudge
          pushRect4(groundRectBuckets, 'rgba(15, 19, 24, 0.28)', px - 3, py, 6, 2);
        }
        if (info.roadEdge) {
          pushRect4(groundRectBuckets, '#525b66', px - 3, py - 1, 6, 1);
          if ((info.hash & 3) === 1) {
            // Fallen dry leaves & roadside weed clump softening the rigid road border
            pushRect4(groundRectBuckets, '#715b37', px + 1, py, 2, 1);
            pushRect4(groundRectBuckets, '#4f7a32', px - 2, py - 2, 1, 2);
          }
        }
      } else if (info.kind === 'sidewalk') {
        pushBucket2(diamondFillBuckets, info.fill, px, py);
        if (info.stroke) pushBucket2(diamondStrokeBuckets, info.stroke, px, py);
        // Sidewalk concrete expansion joint + light top edge bevel
        pushRect4(groundRectBuckets, 'rgba(255, 255, 255, 0.1)', px - 3, py - 2, 5, 1);
        if ((info.hash & 7) === 3) {
          pushRect4(groundRectBuckets, '#3f4752', px - 2, py, 4, 1);
        } else if ((info.hash & 15) === 4) {
          pushRect4(groundRectBuckets, '#5b7f36', px + 1, py - 1, 2, 1);
        }
      } else if (info.kind === 'dirt') {
        pushBucket2(diamondFillBuckets, info.fill, px, py);
        if ((info.hash & 3) === 0) pushRect4(groundRectBuckets, '#786048', px - 2, py, 3, 1);
        if ((info.hash & 7) === 3) pushRect4(groundRectBuckets, '#3e2d1e', px + 1, py + 1, 2, 1);
      } else if (info.kind === 'farm') {
        pushBucket2(diamondFillBuckets, info.fill, px, py);
        if (info.stroke) pushBucket2(diamondStrokeBuckets, info.stroke, px, py);
        const cropSway = swayLut[(tx + tz) & 7];
        pushRect4(groundRectBuckets, info.farmCrop === 'corn' ? '#eab308' : '#86efac', px - 1 + cropSway, py - 2, 2, 2);
      } else if (info.kind === 'hill') {
        const hy = py - (info.hillLv || 1);
        pushBucket2(diamondFillBuckets, info.fill, px, hy);
        if (info.stroke) pushBucket2(diamondStrokeBuckets, info.stroke, px, hy);
      } else {
        if (info.fill) {
          pushRect4(groundRectBuckets, info.fill, px - halfTileW, py - halfTileH, halfTileW * 2, halfTileH * 2);
        }
        if (info.turfPatchColor) {
          // Layered organic meadow turf cluster (breaks repetitive flat grass grid!)
          pushRect4(groundRectBuckets, info.turfPatchColor, px - 6, py - 2, 12, 4);
          pushRect4(groundRectBuckets, info.turfPatchColor, px - 3, py - 4, 7, 2);
        }
        if (info.grassBladeColor) {
          const bladeSway = swayLut[(tx * 3 + tz) & 7];
          const bh = info.grassTall ? 4 : 3;
          // Natural fanned 3-blade swaying grass tuft instead of stiff vertical sticks
          pushRect4(groundRectBuckets, '#223819', px - 2, py, 5, 1);
          pushRect4(groundRectBuckets, info.grassBladeColor, px - 2 + bladeSway, py - bh + 1, 1, bh);
          pushRect4(groundRectBuckets, info.grassBladeColor, px + bladeSway, py - bh, 1, bh + 1);
          pushRect4(groundRectBuckets, info.grassBladeColor, px + 2 + bladeSway, py - bh + 1, 1, Math.max(2, bh - 1));
          if (info.grassTall) {
            pushRect4(groundRectBuckets, '#7cc043', px + bladeSway, py - bh - 1, 2, 2);
          }
          // Occasional tiny meadow wildflower bud (golden dandelion / white clover / violet petal)
          if ((info.hash & 31) === 0) {
            const flowerCol = (info.hash & 64) === 0 ? '#fde047' : (info.hash & 128) === 0 ? '#f8fafc' : '#e879f9';
            pushRect4(groundRectBuckets, flowerCol, px + 2 + bladeSway, py - bh, 2, 2);
          }
        } else if ((info.hash & 15) === 1) {
          // Scattered natural pebbles & fallen dry leaf litter
          pushRect4(groundRectBuckets, '#5e4a35', px - 2, py, 3, 1);
          pushRect4(groundRectBuckets, '#7c5d3b', px + 2, py - 1, 2, 1);
        } else if ((info.hash & 15) === 6) {
          pushRect4(groundRectBuckets, 'rgba(134, 198, 92, 0.22)', px - 3, py - 1, 6, 2);
        }
      }
    }
  }

  // Flush batched isometric ground diamonds: ONE beginPath + ONE fill per color!
  const dw = halfTileW + 1;
  const dh = halfTileH + 1;
  for (const [color, coords] of diamondFillBuckets) {
    if (coords.length === 0) continue;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const cx = coords[i];
      const cy = coords[i + 1];
      ctx.moveTo(cx, cy - dh);
      ctx.lineTo(cx + dw, cy);
      ctx.lineTo(cx, cy + dh);
      ctx.lineTo(cx - dw, cy);
      ctx.closePath();
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.lineWidth = 1;
  for (const [strokeCol, coords] of diamondStrokeBuckets) {
    if (coords.length === 0) continue;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const cx = coords[i];
      const cy = coords[i + 1];
      ctx.moveTo(cx, cy - dh);
      ctx.lineTo(cx + dw, cy);
      ctx.lineTo(cx, cy + dh);
      ctx.lineTo(cx - dw, cy);
      ctx.closePath();
    }
    ctx.strokeStyle = strokeCol;
    ctx.stroke();
  }
  for (const [color, rects] of groundRectBuckets) {
    if (rects.length === 0) continue;
    ctx.beginPath();
    for (let i = 0; i < rects.length; i += 4) {
      ctx.rect(rects[i], rects[i + 1], rects[i + 2], rects[i + 3]);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  // 3. Draw 2D Isometric Pixel Tile Selector around Player Feet & Mouse Target Tile
  if (sim.gameState === 'playing') {
    const pTileX = Math.round(sim.playerX);
    const pTileZ = Math.round(sim.playerZ);
    const pTilePt = worldToIsoPixel(pTileX, 0.02, pTileZ, camX, camZ, bufferW, bufferH, zoom);
    drawIsoDiamond(
      ctx,
      pTilePt.px,
      pTilePt.py,
      halfTileW,
      halfTileH,
      'rgba(134, 239, 172, 0.14)',
      'rgba(134, 239, 172, 0.7)'
    );

    if (!sim.isTouchDevice) {
      const aimTileX = Math.round(pointerWorldX);
      const aimTileZ = Math.round(pointerWorldZ);
      const aimTilePt = worldToIsoPixel(aimTileX, 0.02, aimTileZ, camX, camZ, bufferW, bufferH, zoom);
      drawIsoDiamond(
        ctx,
        aimTilePt.px,
        aimTilePt.py,
        Math.floor(halfTileW * 0.72),
        Math.floor(halfTileH * 0.72),
        'rgba(250, 204, 21, 0.15)',
        'rgba(250, 204, 21, 0.78)'
      );
    }
  }

  // 4. Draw Farming Plots (plus style-specific ground lighting glaze before structures & entities!)
  if (activeArtStyle === 'watercolor') {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const meadowGrad = ctx.createLinearGradient(0, 0, bufferW, bufferH);
    meadowGrad.addColorStop(0, 'rgba(232, 250, 184, 0.42)');
    meadowGrad.addColorStop(0.55, 'rgba(176, 226, 158, 0.25)');
    meadowGrad.addColorStop(1, 'rgba(132, 168, 212, 0.28)');
    ctx.fillStyle = meadowGrad;
    ctx.fillRect(0, 0, bufferW, bufferH);
    ctx.restore();
  } else if (activeArtStyle === 'anime' || activeArtStyle === 'chibi') {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const popGrad = ctx.createLinearGradient(0, 0, bufferW, bufferH);
    popGrad.addColorStop(0, activeArtStyle === 'anime' ? 'rgba(220, 245, 255, 0.24)' : 'rgba(255, 244, 196, 0.24)');
    popGrad.addColorStop(1, 'rgba(42, 58, 92, 0.16)');
    ctx.fillStyle = popGrad;
    ctx.fillRect(0, 0, bufferW, bufferH);
    ctx.restore();
  }

  const cullRadius = tileRadius + 6;
  const isWithinView = (wx: number, wz: number, margin = 0) => {
    if (Math.abs(wx - camX) > cullRadius + margin || Math.abs(wz - camZ) > cullRadius + margin) {
      return false;
    }
    const dx = wx - camX;
    const dz = wz - camZ;
    const spx = halfBufW + (dx - dz) * halfWExact;
    const spy = halfBufH + (dx + dz) * halfHExact;
    const padPxX = (margin + 2.5) * halfWExact + 28;
    const padPxY = (margin + 2.5) * halfHExact + 42 * zoom;
    return spx >= -padPxX && spx <= bufferW + padPxX && spy >= -padPxY && spy <= bufferH + padPxY;
  };

  // Single canonical pass for Farming Plots (zero duplicate draw!) with moist organic soil + curved plants
  for (const plot of sim.farmingPlots || []) {
    if (!isWithinView(plot.x, plot.z, 3)) continue;
    const isMoist = (plot.waterLevel ?? 0) >= 40;
    drawIsoBox(
      ctx,
      plot.x - 0.85,
      plot.z - 0.85,
      plot.x + 0.85,
      plot.z + 0.85,
      0,
      0.12,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      isMoist ? '#3d2518' : '#573926',
      isMoist ? '#2f1c12' : '#442b1c',
      isMoist ? '#23140c' : '#321f13'
    );
    const pt = worldToIsoPixel(plot.x, 0.16, plot.z, camX, camZ, bufferW, bufferH, zoom);
    const s = Math.max(0.85, zoom);
    const cropH = Math.max(2, (1.4 + plot.stage * 1.45) * s);
    const fruitColor =
      plot.cropType === 'Cabai' || plot.cropType === 'Tomat'
        ? '#ef4444'
        : plot.cropType === 'Jagung' || plot.cropType === 'Pisang'
        ? '#facc15'
        : '#4ade80';
    ctx.save();
    for (const [ox, oy] of [
      [-3.4 * s, -1.8 * s],
      [3.4 * s, -1.8 * s],
      [-3.4 * s, 1.8 * s],
      [3.4 * s, 1.8 * s],
    ]) {
      const cx = pt.px + ox;
      const cy = pt.py + oy;
      // Soft organic arched leaves & stem
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = Math.max(1.2, 1.35 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.sin(now * 0.0025 + cx) * 0.8 * s, cy - cropH * 0.55, cx, cy - cropH);
      ctx.stroke();

      ctx.fillStyle = plot.stage >= 3 ? '#22c55e' : '#4ade80';
      ctx.beginPath();
      ctx.ellipse(cx - 1.4 * s, cy - cropH * 0.52, 1.6 * s, 0.75 * s, -0.45, 0, Math.PI * 2);
      ctx.ellipse(cx + 1.4 * s, cy - cropH * 0.62, 1.6 * s, 0.75 * s, 0.45, 0, Math.PI * 2);
      ctx.fill();

      if (plot.stage >= 2) {
        const bob = plot.stage >= 4 ? Math.sin(now * 0.006 + cx) * 0.8 * s : 0;
        ctx.fillStyle = fruitColor;
        ctx.strokeStyle = '#141110';
        ctx.lineWidth = Math.max(0.65, 0.7 * s);
        ctx.beginPath();
        ctx.arc(cx, cy - cropH - 0.6 * s + bob, (plot.stage >= 4 ? 1.45 : 1.1) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4b. Pooled Ground Tire Tracks & Combat Decals Layer (blood pools, acid puddles, blast scorches, brass casings)
  if (sim.tireTracks && sim.tireTracks.length > 0) {
    drawTireTracks2D(ctx, sim.tireTracks, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
  }
  if (groundDecals.length > 0) {
    drawGroundDecals2D(ctx, groundDecals, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
  }

  // 5. Depth-Sorted Painter's Algorithm Render Queue (Zero-GC Flat Pool + Tight Screen-Space Frustum Culling!)
  activeRenderCount = 0;
  const playerScreenPt = worldToIsoPixel(sim.playerX, 0, sim.playerZ, camX, camZ, bufferW, bufferH, zoom);
  const playerDepth = sim.playerX + sim.playerZ;
  const isNightOrDuskNow = sim.timeOfDay < 6.5 || sim.timeOfDay >= 17.5;
  const remotePlayersList = Object.values(sim.remotePlayers || {});
  const chunkPropsList = sim.chunkProps || [];
  const fallingTreesList = sim.fallingTrees || [];
  const deathBagsList = sim.deathDropMarkers || [];
  const resourceNodesList = sim.resourceNodes || [];
  const npcsList = sim.npcs || [];

  for (let i = 0; i < sim.buildings.length; i++) {
    const b = sim.buildings[i];
    const halfW = b.width / 2;
    const halfD = b.depth / 2;
    if (!isWithinView(b.x, b.z, Math.max(halfW, halfD))) continue;
    pushFlatRenderItem((b.x - halfW) + (b.z - halfD) - 0.5, RenderItemKind.BUILDING_BACK, i);
    pushFlatRenderItem((b.x + halfW) + (b.z + halfD) - 0.2, RenderItemKind.BUILDING_FRONT, i);
  }
  for (let i = 0; i < sim.containers.length; i++) {
    const c = sim.containers[i];
    if (isWithinView(c.x, c.z, 2)) pushFlatRenderItem(c.x + c.z + 0.1, RenderItemKind.CONTAINER, i);
  }
  for (let i = 0; i < sim.structures.length; i++) {
    const s = sim.structures[i];
    if (s.health > 0 && isWithinView(s.x, s.z, 2)) pushFlatRenderItem(s.x + s.z, RenderItemKind.STRUCTURE, i);
  }
  for (let i = 0; i < WORLD_FISHING_PIERS.length; i++) {
    const pier = WORLD_FISHING_PIERS[i];
    if (isWithinView(pier.x, pier.z, 4)) pushFlatRenderItem(pier.x + pier.z - 0.8, RenderItemKind.FISHING_PIER, i);
  }
  for (let i = 0; i < chunkPropsList.length; i++) {
    const prop = chunkPropsList[i];
    if (isWithinView(prop.x, prop.z, 2)) pushFlatRenderItem(prop.x + prop.z + (prop.solid ? 0 : -0.45), RenderItemKind.CHUNK_PROP, i);
  }
  for (let i = 0; i < fallingTreesList.length; i++) {
    const ft = fallingTreesList[i];
    if (isWithinView(ft.x, ft.z, 3)) pushFlatRenderItem(ft.x + ft.z + 0.15, RenderItemKind.FALLING_TREE, i);
  }
  for (let i = 0; i < sim.vehicles.length; i++) {
    const v = sim.vehicles[i];
    if (isWithinView(v.x, v.z, 3)) pushFlatRenderItem(v.x + v.z, RenderItemKind.VEHICLE, i);
  }
  for (let i = 0; i < deathBagsList.length; i++) {
    const bag = deathBagsList[i];
    if (isWithinView(bag.x, bag.z, 2)) pushFlatRenderItem(bag.x + bag.z + 0.12, RenderItemKind.DEATH_BAG, i);
  }
  for (let i = 0; i < STATIC_PIXEL_PROPS.length; i++) {
    const prop = STATIC_PIXEL_PROPS[i];
    if (!isWithinView(prop.x, prop.z, 2)) continue;
    // Deduplicate against buildings, resource nodes, containers, and farming plots so zero double/overlapping props render!
    let overlaps = false;
    for (let bi = 0; bi < sim.buildings.length; bi++) {
      const b = sim.buildings[bi];
      if (
        Math.abs(prop.x - b.x) < b.width * 0.5 + 1.2 &&
        Math.abs(prop.z - b.z) < b.depth * 0.5 + 1.2
      ) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      for (let ri = 0; ri < resourceNodesList.length; ri++) {
        const rn = resourceNodesList[ri];
        if (!rn.depleted && Math.hypot(prop.x - rn.x, prop.z - rn.z) < 1.35) {
          overlaps = true;
          break;
        }
      }
    }
    if (!overlaps) {
      for (let ci = 0; ci < sim.containers.length; ci++) {
        const c = sim.containers[ci];
        if (Math.hypot(prop.x - c.x, prop.z - c.z) < 1.1) {
          overlaps = true;
          break;
        }
      }
    }
    if (!overlaps) {
      for (let fi = 0; fi < (sim.farmingPlots || []).length; fi++) {
        const fp = sim.farmingPlots[fi];
        if (Math.hypot(prop.x - fp.x, prop.z - fp.z) < 1.45) {
          overlaps = true;
          break;
        }
      }
    }
    if (!overlaps) {
      pushFlatRenderItem(prop.x + prop.z, RenderItemKind.STATIC_PROP, i);
    }
  }
  for (let i = 0; i < resourceNodesList.length; i++) {
    const resNode = resourceNodesList[i];
    if (isWithinView(resNode.x, resNode.z, 2)) {
      pushFlatRenderItem(resNode.x + resNode.z + (resNode.depleted ? -0.2 : 0), RenderItemKind.RESOURCE_NODE, i);
    }
  }
  for (let i = 0; i < npcsList.length; i++) {
    const npc = npcsList[i];
    if (npc.status !== 'dead' && isWithinView(npc.x, npc.z, 2)) pushFlatRenderItem(npc.x + npc.z, RenderItemKind.NPC, i);
  }
  for (let i = 0; i < remotePlayersList.length; i++) {
    const rp = remotePlayersList[i];
    if (isWithinView(rp.x, rp.z, 2)) pushFlatRenderItem(rp.x + rp.z, RenderItemKind.REMOTE_PLAYER, i);
  }
  for (let i = 0; i < sim.zombies.length; i++) {
    const z = sim.zombies[i];
    if (isWithinView(z.x, z.z, 2)) {
      pushFlatRenderItem(z.x + z.z + (z.state === 'Dead' ? -0.35 : 0), RenderItemKind.ZOMBIE, i);
    }
  }
  if (!sim.drivingVehicleId) {
    pushFlatRenderItem(playerDepth, RenderItemKind.PLAYER, 0);
  }

  // Sort ONLY active slice in-place (zero closure allocation!)
  activeRenderSlice.length = activeRenderCount;
  activeRenderSlice.sort((a, b) => a.depth - b.depth);

  const equippedWep = !sim.drivingVehicleId
    ? sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
      sim.inventory.find((i) => i.isEquipped) ||
      sim.inventory[0]
    : undefined;
  const hasArmor = !sim.drivingVehicleId
    ? sim.inventory.some((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor')
    : false;
  const hasHelmet = !sim.drivingVehicleId
    ? sim.inventory.some((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet')
    : false;
  const hasBackpack = !sim.drivingVehicleId
    ? sim.inventory.some((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack')
    : false;

  for (let qi = 0; qi < activeRenderCount; qi++) {
    const item = activeRenderSlice[qi];
    const idx = item.index;
    switch (item.kind) {
      case RenderItemKind.BUILDING_BACK:
        drawPixelBuildingBackAndInterior2D(ctx, sim.buildings[idx], sim, camX, camZ, bufferW, bufferH, zoom, now);
        break;
      case RenderItemKind.BUILDING_FRONT:
        drawPixelBuildingFrontAndRoof2D(ctx, sim.buildings[idx], sim, camX, camZ, bufferW, bufferH, zoom, now);
        break;
      case RenderItemKind.CONTAINER: {
        const c = sim.containers[idx];
        drawDistinctLootContainer2D(
          ctx,
          c,
          sim.nearbyContainerId === c.id,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom,
          now,
          worldToIsoPixel,
          drawIsoBox
        );
        break;
      }
      case RenderItemKind.STRUCTURE: {
        const s = sim.structures[idx];
        const sc = Math.max(1, Math.round(zoom));
        const hpRatio = clamp(s.health / Math.max(1, s.maxHealth), 0, 1);
        const handledNew = drawExpandedStructure2D(
          ctx,
          s,
          sim.craftingWorkbench?.tier || 1,
          Boolean(sim.baseGenerator?.isRunning),
          now,
          worldToIsoPixel,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom
        );
        if (handledNew) {
          if (hpRatio < 0.99) {
            const pt = worldToIsoPixel(s.x, 0, s.z, camX, camZ, bufferW, bufferH, zoom);
            fillPixelRect(ctx, pt.px - 6 * sc, pt.py - 18 * sc, 12 * sc, 2, '#18181b', '#090c0a');
            fillPixelRect(
              ctx,
              pt.px - 6 * sc,
              pt.py - 18 * sc,
              Math.max(1, Math.round(12 * sc * hpRatio)),
              2,
              hpRatio > 0.5 ? '#22c55e' : '#ef4444'
            );
          }
          break;
        }
        if (s.type === 'api_unggun') {
          const pt = worldToIsoPixel(s.x, 0, s.z, camX, camZ, bufferW, bufferH, zoom);
          const fireStamp = getCachedRadialGlowStamp('fire');
          if (fireStamp) {
            const glowD = Math.round((34 + Math.sin(now * 0.012 + s.x) * 6) * sc);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(fireStamp, Math.round(pt.px - glowD * 0.5), Math.round(pt.py - 2 * sc - glowD * 0.5), glowD, glowD);
            ctx.restore();
          }
          ctx.save();
          // Ring of rounded hearth stones + crossed charred logs + flickering curved flame
          for (let st = 0; st < 6; st++) {
            const ang = (st / 6) * Math.PI * 2;
            ctx.fillStyle = st % 2 === 0 ? '#57534e' : '#78716c';
            ctx.strokeStyle = '#090c0a';
            ctx.lineWidth = Math.max(0.7, 0.8 * sc);
            ctx.beginPath();
            ctx.ellipse(pt.px + Math.cos(ang) * 3.8 * sc, pt.py + Math.sin(ang) * 1.9 * sc, 1.5 * sc, 1.0 * sc, ang * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = Math.max(1.8, 2.0 * sc);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.px - 2.6 * sc, pt.py - 0.6 * sc);
          ctx.lineTo(pt.px + 2.6 * sc, pt.py - 2.6 * sc);
          ctx.moveTo(pt.px + 2.6 * sc, pt.py - 0.6 * sc);
          ctx.lineTo(pt.px - 2.6 * sc, pt.py - 2.6 * sc);
          ctx.stroke();

          const fH = (4.6 + Math.sin(now * 0.018) * 1.6) * sc;
          const swayF = Math.cos(now * 0.022 + s.z) * sc * 0.7;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.moveTo(pt.px - 2.5 * sc, pt.py - 1.8 * sc);
          ctx.quadraticCurveTo(pt.px - 2.2 * sc, pt.py - 2.5 * sc - fH * 0.6, pt.px + swayF, pt.py - 2.5 * sc - fH);
          ctx.quadraticCurveTo(pt.px + 2.2 * sc, pt.py - 2.5 * sc - fH * 0.6, pt.px + 2.5 * sc, pt.py - 1.8 * sc);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(pt.px - 1.3 * sc, pt.py - 1.8 * sc);
          ctx.quadraticCurveTo(pt.px - 1.0 * sc, pt.py - 2.2 * sc - fH * 0.45, pt.px + swayF * 0.6, pt.py - 2.2 * sc - fH * 0.72);
          ctx.quadraticCurveTo(pt.px + 1.0 * sc, pt.py - 2.2 * sc - fH * 0.45, pt.px + 1.3 * sc, pt.py - 1.8 * sc);
          ctx.closePath();
          ctx.fill();

          const sparkY = ((now * 0.025 + s.x * 13) % 14) * sc;
          const sparkX = Math.sin(now * 0.01 + s.x) * 3 * sc;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(pt.px + sparkX, pt.py - 5 * sc - sparkY, Math.max(0.7, 0.7 * sc), 0, Math.PI * 2);
          ctx.fill();
          for (let si = 0; si < 3; si++) {
            const sp = (now * 0.0008 + Math.abs(s.x) * 0.19 + si * 0.333) % 1;
            const sx = pt.px + Math.sin(sp * 4.8 + si * 2.0 + s.z) * (2.0 + sp * 4.0) * sc;
            const sy = pt.py - (7 + sp * 17) * sc;
            ctx.fillStyle = `rgba(186, 196, 206, ${((1 - sp) * 0.28).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, (1.8 + sp * 3.8) * sc, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (s.type === 'water_storage') {
          drawIsoBox(ctx, s.x - 0.55, s.z - 0.55, s.x + 0.55, s.z + 0.55, 0, 0.45, camX, camZ, bufferW, bufferH, zoom, '#78350f', '#5c3a21', '#451a03');
          drawIsoBox(ctx, s.x - 0.48, s.z - 0.48, s.x + 0.48, s.z + 0.48, 0.45, 1.48, camX, camZ, bufferW, bufferH, zoom, '#38bdf8', '#0284c7', '#0369a1');
          const topPt = worldToIsoPixel(s.x, 1.56, s.z, camX, camZ, bufferW, bufferH, zoom);
          const waterPct = clamp((s.waterStored ?? 65) / 100, 0, 1);
          fillPixelRect(ctx, topPt.px - 5, topPt.py - 4, 10, 2, '#0f172a', '#090c0a');
          fillPixelRect(ctx, topPt.px - 5, topPt.py - 4, Math.max(1, Math.round(10 * waterPct)), 2, '#38bdf8');
        } else if (s.type === 'reinforced_gate' || s.type === 'reinforced_door' || s.type === 'pintu_kayu') {
          const isOpen = Boolean(s.isOpen);
          const isSteel = s.type !== 'pintu_kayu';
          const topC = isOpen ? '#22c55e' : isSteel ? '#94a3b8' : '#b45309';
          const leftC = isSteel ? '#475569' : '#78350f';
          if (isOpen) {
            drawIsoBox(ctx, s.x - 0.85, s.z - 0.25, s.x - 0.55, s.z + 0.25, 0, 1.35, camX, camZ, bufferW, bufferH, zoom, topC, leftC, '#1e293b');
            drawIsoBox(ctx, s.x + 0.55, s.z - 0.25, s.x + 0.85, s.z + 0.25, 0, 1.35, camX, camZ, bufferW, bufferH, zoom, topC, leftC, '#1e293b');
          } else {
            drawIsoBox(ctx, s.x - 0.85, s.z - 0.22, s.x + 0.85, s.z + 0.22, 0, 1.38, camX, camZ, bufferW, bufferH, zoom, topC, leftC, '#1e293b');
          }
        } else if (s.type === 'watchtower') {
          drawIsoBox(ctx, s.x - 0.72, s.z - 0.72, s.x + 0.72, s.z + 0.72, 0, 2.15, camX, camZ, bufferW, bufferH, zoom, '#a8a29e', '#78502f', '#5c3a21');
          drawIsoBox(ctx, s.x - 0.82, s.z - 0.82, s.x + 0.82, s.z + 0.82, 2.15, 2.55, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#92400e', '#451a03');
        } else if (s.type === 'spike_trap') {
          drawIsoBox(ctx, s.x - 0.7, s.z - 0.45, s.x + 0.7, s.z + 0.45, 0, 0.35, camX, camZ, bufferW, bufferH, zoom, '#92400e', '#78350f', '#451a03');
          const pt = worldToIsoPixel(s.x, 0.42, s.z, camX, camZ, bufferW, bufferH, zoom);
          for (const ox of [-4, 0, 4]) {
            fillPixelRect(ctx, pt.px + ox * sc * 0.6, pt.py - 3 * sc, sc, 3 * sc, '#e2e8f0', '#090c0a');
          }
        } else if (s.type === 'defensive_lighting' || s.type === 'alarm') {
          drawIsoBox(ctx, s.x - 0.25, s.z - 0.25, s.x + 0.25, s.z + 0.25, 0, 1.85, camX, camZ, bufferW, bufferH, zoom, '#94a3b8', '#475569', '#1e293b');
          const topPt = worldToIsoPixel(s.x, 1.95, s.z, camX, camZ, bufferW, bufferH, zoom);
          const blink = Math.floor(now / 320) % 2 === 0;
          fillPixelRect(ctx, topPt.px - 2, topPt.py - 2, 4, 4, s.type === 'alarm' ? (blink ? '#ef4444' : '#7f1d1d') : '#fef08a', '#090c0a');
        } else if (s.type === 'tempat_tidur') {
          drawIsoBox(ctx, s.x - 0.72, s.z - 0.45, s.x + 0.72, s.z + 0.45, 0, 0.48, camX, camZ, bufferW, bufferH, zoom, '#22c55e', '#15803d', '#14532d');
          drawIsoBox(ctx, s.x - 0.66, s.z - 0.38, s.x - 0.2, s.z + 0.38, 0.48, 0.62, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#e2e8f0', '#cbd5e1');
        } else {
          // 3-Tier Visual Progression: Wooden Wall (Kayu) -> Stone Wall (Batu) -> Iron Wall (Besi/Baja)
          const resolvedTier =
            s.materialTier ||
            (s.type === 'iron_wall' || (s.upgradeLevel ?? 1) >= 3
              ? 'Besi'
              : s.type === 'dinding_bata' || s.type === 'stone_wall' || s.upgradeLevel === 2
              ? 'Batu'
              : 'Kayu');
          const isIron = resolvedTier === 'Besi' || resolvedTier === 'Baja';
          const isStone = resolvedTier === 'Batu';
          const wallH = hpRatio < 0.35 ? 0.72 : isIron ? 1.32 : isStone ? 1.24 : 1.12;
          const topC = isIron ? '#94a3b8' : isStone ? '#d6d3d1' : '#b45309';
          const leftC = isIron ? '#475569' : isStone ? '#a8a29e' : '#854d0e';
          const rightC = isIron ? '#1e293b' : isStone ? '#78716c' : '#422006';

          // Main wall core
          drawIsoBox(
            ctx,
            s.x - 0.75,
            s.z - 0.22,
            s.x + 0.75,
            s.z + 0.22,
            0,
            wallH,
            camX,
            camZ,
            bufferW,
            bufferH,
            zoom,
            topC,
            leftC,
            rightC
          );

          if (isIron) {
            // Tier 3 Iron Wall: Reinforced steel I-beam end-pillars + hazard stripe + top steel rail
            drawIsoBox(ctx, s.x - 0.82, s.z - 0.28, s.x - 0.56, s.z + 0.28, 0, wallH + 0.16, camX, camZ, bufferW, bufferH, zoom, '#facc15', '#334155', '#0f172a');
            drawIsoBox(ctx, s.x + 0.56, s.z - 0.28, s.x + 0.82, s.z + 0.28, 0, wallH + 0.16, camX, camZ, bufferW, bufferH, zoom, '#facc15', '#334155', '#0f172a');
            const midPt = worldToIsoPixel(s.x, wallH * 0.55, s.z + 0.24, camX, camZ, bufferW, bufferH, zoom);
            fillPixelRect(ctx, midPt.px - 6 * sc, midPt.py - sc, 12 * sc, 2 * sc, '#eab308', '#090c0a');
            fillPixelRect(ctx, midPt.px - 4 * sc, midPt.py - 3 * sc, 2 * sc, 1.5 * sc, '#38bdf8');
            fillPixelRect(ctx, midPt.px + 2 * sc, midPt.py - 3 * sc, 2 * sc, 1.5 * sc, '#38bdf8');
          } else if (isStone) {
            // Tier 2 Stone Wall: Masonry stone battlements (crenellations) & dark mortar courses
            drawIsoBox(ctx, s.x - 0.72, s.z - 0.24, s.x - 0.36, s.z + 0.24, wallH, wallH + 0.18, camX, camZ, bufferW, bufferH, zoom, '#e7e5e4', '#a8a29e', '#57534e');
            drawIsoBox(ctx, s.x - 0.14, s.z - 0.24, s.x + 0.14, s.z + 0.24, wallH, wallH + 0.18, camX, camZ, bufferW, bufferH, zoom, '#e7e5e4', '#a8a29e', '#57534e');
            drawIsoBox(ctx, s.x + 0.36, s.z - 0.24, s.x + 0.72, s.z + 0.24, wallH, wallH + 0.18, camX, camZ, bufferW, bufferH, zoom, '#e7e5e4', '#a8a29e', '#57534e');
            const seamPt = worldToIsoPixel(s.x, wallH * 0.5, s.z + 0.23, camX, camZ, bufferW, bufferH, zoom);
            fillPixelRect(ctx, seamPt.px - 6 * sc, seamPt.py, 12 * sc, 1, '#292524');
          } else {
            // Tier 1 Wooden Wall: Vertical sharpened log stakes & iron nails
            for (const ox of [-0.55, 0, 0.55]) {
              drawIsoBox(ctx, s.x + ox - 0.12, s.z - 0.25, s.x + ox + 0.12, s.z + 0.25, 0, wallH + 0.15, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#92400e', '#451a03');
            }
          }
        }
        if (hpRatio < 0.99) {
          const hpPt = worldToIsoPixel(s.x, 1.45, s.z, camX, camZ, bufferW, bufferH, zoom);
          fillPixelRect(ctx, hpPt.px - 7, hpPt.py, 14, 2, '#090c0a', '#090c0a');
          fillPixelRect(ctx, hpPt.px - 7, hpPt.py, Math.max(1, Math.round(14 * hpRatio)), 2, hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444');
        }
        break;
      }
      case RenderItemKind.FISHING_PIER: {
        const pier = WORLD_FISHING_PIERS[idx];
        const dx = pier.waterDirX * 1.4;
        const dz = pier.waterDirZ * 1.4;
        drawIsoBox(
          ctx,
          Math.min(pier.x - 0.7, pier.x + dx - 0.7),
          Math.min(pier.z - 0.95, pier.z + dz - 0.95),
          Math.max(pier.x + 0.7, pier.x + dx + 0.7),
          Math.max(pier.z + 0.95, pier.z + dz + 0.95),
          0,
          0.26,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom,
          '#9a6b43',
          '#78502f',
          '#451a03'
        );
        drawIsoBox(ctx, pier.x + dx - 0.16, pier.z - 0.88, pier.x + dx + 0.16, pier.z - 0.56, 0, 0.78, camX, camZ, bufferW, bufferH, zoom, '#c27838', '#78350f', '#451a03');
        drawIsoBox(ctx, pier.x + dx - 0.16, pier.z + 0.56, pier.x + dx + 0.16, pier.z + 0.88, 0, 0.78, camX, camZ, bufferW, bufferH, zoom, '#c27838', '#78350f', '#451a03');
        break;
      }
      case RenderItemKind.CHUNK_PROP: {
        const prop = chunkPropsList[idx];
        const base = worldToIsoPixel(prop.x, 0, prop.z, camX, camZ, bufferW, bufferH, zoom);
        const s = Math.max(0.6, zoom) * prop.scale;
        let rustlePush = 0;
        if (prop.kind === 'grass_tuft' || prop.kind === 'wildflower') {
          const pdx = prop.x - sim.playerX;
          const pdz = prop.z - sim.playerZ;
          const pDistSq = pdx * pdx + pdz * pdz;
          if (pDistSq < 1.96) {
            const pushDir = pdx - pdz >= 0 ? 1 : -1;
            rustlePush = Math.round(pushDir * (1.4 - Math.sqrt(pDistSq)) * 3.4 * s);
          }
        }
        const sway = Math.round(Math.sin(now * 0.0034 + prop.x * 0.7 + prop.z * 0.5) * 1.3 * s) + rustlePush;
        if (prop.kind === 'puddle') {
          drawIsoDiamond(ctx, base.px, base.py, Math.round(6 * s), Math.round(3 * s), 'rgba(56, 189, 248, 0.38)', 'rgba(186, 230, 253, 0.45)');
          if (Math.floor(now * 0.004 + prop.x) % 2 === 0) {
            fillPixelRect(ctx, base.px - 2 * s, base.py - s * 0.3, 3 * s, 1, '#bae6fd');
          }
        } else if (prop.kind === 'wildflower') {
          fillPixelRect(ctx, base.px + sway * 0.4, base.py - 3 * s, 1.5 * s, 3 * s, '#22c55e');
          fillPixelRect(ctx, base.px - 1 * s + sway, base.py - 4.5 * s, 3 * s, 2 * s, prop.color, '#090c0a');
        } else if (prop.kind === 'grass_tuft') {
          const tuftH = prop.variant % 2 === 0 ? 4.5 : 3.2;
          fillPixelRect(ctx, base.px - 2 * s + sway, base.py - tuftH * 0.75 * s, 1.2 * s, tuftH * 0.75 * s, prop.color);
          fillPixelRect(ctx, base.px + sway, base.py - tuftH * s, 1.2 * s, tuftH * s, '#65a30d');
          fillPixelRect(ctx, base.px + 2 * s + sway, base.py - tuftH * 0.65 * s, 1.2 * s, tuftH * 0.65 * s, prop.color);
        } else if (prop.kind === 'hay_bale') {
          drawIsoBox(ctx, prop.x - 0.48, prop.z - 0.38, prop.x + 0.48, prop.z + 0.38, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#eab308', '#ca8a04', '#854d0e');
        } else if (prop.kind === 'scarecrow') {
          fillPixelRect(ctx, base.px - s, base.py - 12 * s, 2 * s, 12 * s, '#78350f', '#090c0a');
          fillPixelRect(ctx, base.px - 5 * s, base.py - 9 * s, 10 * s, 2 * s, '#92400e', '#090c0a');
          fillPixelRect(ctx, base.px - 2 * s, base.py - 14 * s, 4 * s, 3.5 * s, '#eab308', '#090c0a');
        } else if (prop.kind === 'barrel') {
          drawIsoBox(ctx, prop.x - 0.32, prop.z - 0.32, prop.x + 0.32, prop.z + 0.32, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, prop.color, prop.color, '#0f172a');
        } else if (prop.kind === 'road_cone') {
          fillPixelRect(ctx, base.px - 2.5 * s, base.py - 1.5 * s, 5 * s, 2 * s, '#ea580c', '#090c0a');
          fillPixelRect(ctx, base.px - 1.5 * s, base.py - 4.5 * s, 3 * s, 3 * s, '#f97316', '#090c0a');
          fillPixelRect(ctx, base.px - 1 * s, base.py - 3 * s, 2 * s, 1 * s, '#f8fafc');
        } else if (prop.kind === 'ruin_wall') {
          drawIsoBox(ctx, prop.x - 0.65, prop.z - 0.22, prop.x + 0.65, prop.z + 0.22, 0, 0.78, camX, camZ, bufferW, bufferH, zoom, '#a8a29e', '#78716c', '#44403c');
        } else if (prop.kind === 'cracked_crate') {
          drawIsoBox(ctx, prop.x - 0.38, prop.z - 0.38, prop.x + 0.38, prop.z + 0.38, 0, 0.62, camX, camZ, bufferW, bufferH, zoom, '#b45309', '#92400e', '#451a03');
        } else if (prop.kind === 'signpost') {
          fillPixelRect(ctx, base.px - s, base.py - 10 * s, 2 * s, 10 * s, '#78350f', '#090c0a');
          fillPixelRect(ctx, base.px - 4 * s, base.py - 11 * s, 8 * s, 4 * s, '#d97706', '#090c0a');
        } else if (prop.kind === 'dead_tree') {
          const isFg = prop.x + prop.z > playerDepth + 0.1;
          const overlaps =
            isFg &&
            Math.abs(base.px - playerScreenPt.px) < 13 * s &&
            playerScreenPt.py <= base.py + 3 * s &&
            playerScreenPt.py >= base.py - 26 * s;
          drawPixelTreeStampWithSway(ctx, 'dead_tree', prop.variant, base.px, base.py, s, sway * 0.015, overlaps ? 0.38 : 1);
        } else if (prop.kind === 'broken_fence') {
          // Jagged broken wooden perimeter fence posts & snapped rail
          fillPixelRect(ctx, base.px - 6 * s, base.py - 7 * s, 2 * s, 7 * s, '#78350f', '#090c0a');
          fillPixelRect(ctx, base.px + 4 * s, base.py - 5 * s, 2 * s, 5 * s, '#5c3a21', '#090c0a');
          fillPixelRect(ctx, base.px - 6 * s, base.py - 5 * s, 7 * s, 1.8 * s, '#92400e', '#090c0a');
          fillPixelRect(ctx, base.px - 1 * s, base.py - 2.5 * s, 6 * s, 1.6 * s, '#78350f', '#090c0a');
        } else if (prop.kind === 'abandoned_car') {
          // Post-apocalyptic rusted/burned car wreck with broken windows & weeds
          drawIsoBox(ctx, prop.x - 1.05, prop.z - 0.62, prop.x + 1.05, prop.z + 0.62, 0.1, 0.56, camX, camZ, bufferW, bufferH, zoom, prop.color, '#334155', '#1c1917');
          drawIsoBox(ctx, prop.x - 0.52, prop.z - 0.56, prop.x + 0.42, prop.z + 0.56, 0.56, 0.92, camX, camZ, bufferW, bufferH, zoom, '#475569', '#0f172a', '#090c0a');
          // Rusted patches & weed tufts around wheels
          fillPixelRect(ctx, base.px - 6 * s, base.py - 3 * s, 4 * s, 2 * s, '#7c2d12');
          fillPixelRect(ctx, base.px + 3 * s, base.py - 2 * s, 2 * s, 3 * s, '#3f6212');
        } else if (prop.kind === 'rubble_pile') {
          // Collapsed concrete masonry blocks & exposed steel rebar
          drawIsoBox(ctx, prop.x - 0.58, prop.z - 0.44, prop.x + 0.22, prop.z + 0.36, 0, 0.42, camX, camZ, bufferW, bufferH, zoom, '#a8a29e', '#78716c', '#44403c');
          drawIsoBox(ctx, prop.x - 0.12, prop.z - 0.28, prop.x + 0.56, prop.z + 0.48, 0, 0.32, camX, camZ, bufferW, bufferH, zoom, '#78716c', '#57534e', '#292524');
          fillPixelRect(ctx, base.px - 2 * s, base.py - 8 * s, 1.2 * s, 4 * s, '#dc2626');
          fillPixelRect(ctx, base.px + 2 * s, base.py - 7 * s, 1.2 * s, 3.5 * s, '#64748b');
        } else if (prop.kind === 'trash_scatter') {
          // Scattered papers, ration wrappers & crushed cans
          fillPixelRect(ctx, base.px - 4 * s, base.py - 1 * s, 3 * s, 2 * s, '#cbd5e1', '#090c0a');
          fillPixelRect(ctx, base.px + 1 * s, base.py - 2 * s, 2.5 * s, 1.8 * s, '#dc2626', '#090c0a');
          fillPixelRect(ctx, base.px - 1 * s, base.py + 1 * s, 2.5 * s, 1.5 * s, '#eab308');
        } else if (prop.kind === 'supply_pile') {
          // Tarped quarantine/industrial supply stack with hazard stencil
          drawIsoBox(ctx, prop.x - 0.62, prop.z - 0.52, prop.x + 0.62, prop.z + 0.52, 0, 0.74, camX, camZ, bufferW, bufferH, zoom, prop.color, '#14532d', '#052e16');
          const topPt = worldToIsoPixel(prop.x, 0.76, prop.z, camX, camZ, bufferW, bufferH, zoom);
          fillPixelRect(ctx, topPt.px - 3 * s, topPt.py - 1 * s, 6 * s, 1.6 * s, '#facc15', '#090c0a');
        }
        break;
      }
      case RenderItemKind.FALLING_TREE: {
        const ft = fallingTreesList[idx];
        const base = worldToIsoPixel(ft.x, 0, ft.z, camX, camZ, bufferW, bufferH, zoom);
        const s = Math.max(0.6, zoom) * ft.sizeScale;
        const t = clamp(ft.elapsed / Math.max(0.1, ft.duration), 0, 1);
        const ease = t * t;
        const angle = ease * (Math.PI * 0.47) * ft.fallDir;
        const alpha = t > 0.78 ? clamp((1 - t) / 0.22, 0, 1) : 1;
        fillPixelRect(ctx, base.px - 2 * s, base.py - 3 * s, 4 * s, 3 * s, '#6b4423', '#090c0a');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(base.px, base.py - 2 * s);
        ctx.rotate(angle);
        fillPixelRect(ctx, -1.5 * s, -12 * s, 3 * s, 12 * s, ft.kind === 'tree_bamboo' ? '#65a30d' : '#5c3a21', '#090c0a');
        fillPixelRect(ctx, -8 * s, -16 * s, 16 * s, 6 * s, '#1e3a1e', '#090c0a');
        fillPixelRect(ctx, -5 * s, -20 * s, 10 * s, 5 * s, '#274e27', '#090c0a');
        ctx.restore();
        break;
      }
      case RenderItemKind.VEHICLE: {
        const v = sim.vehicles[idx];
        drawOverhauledVehicle2D(
          ctx,
          v,
          sim.nearbyVehicleId === v.id,
          sim.drivingVehicleId === v.id,
          now,
          worldToIsoPixel,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom
        );
        const vMaxHp = v.maxHealth ?? 150;
        const vHp = v.health ?? vMaxHp;
        if (vHp < vMaxHp || sim.nearbyVehicleId === v.id) {
          const topPt = worldToIsoPixel(v.x, 1.35, v.z, camX, camZ, bufferW, bufferH, zoom);
          const barW = 16;
          fillPixelRect(ctx, topPt.px - 8, topPt.py - 4, barW, 2, '#090c0a', '#090c0a');
          fillPixelRect(
            ctx,
            topPt.px - 8,
            topPt.py - 4,
            Math.max(1, Math.round((vHp / Math.max(1, vMaxHp)) * barW)),
            2,
            vHp / vMaxHp > 0.45 ? '#38bdf8' : '#ef4444'
          );
        }
        break;
      }
      case RenderItemKind.DEATH_BAG: {
        const bag = deathBagsList[idx];
        const pt = worldToIsoPixel(bag.x, 0.25, bag.z, camX, camZ, bufferW, bufferH, zoom);
        const pulse = Math.sin(now * 0.008) > 0;
        drawIsoDiamond(
          ctx,
          pt.px,
          pt.py + 2,
          Math.round(7 * zoom),
          Math.round(3.5 * zoom),
          'rgba(239, 68, 68, 0.24)',
          pulse ? '#facc15' : '#ef4444'
        );
        fillPixelRect(ctx, pt.px - 4, pt.py - 5, 8, 6, '#991b1b', '#090c0a');
        fillPixelRect(ctx, pt.px - 2, pt.py - 4, 4, 2, '#facc15');
        break;
      }
      case RenderItemKind.STATIC_PROP: {
        const prop = STATIC_PIXEL_PROPS[idx];
        drawPixelTreeOrProp2D(
          ctx,
          prop.x,
          prop.z,
          prop.kind,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom,
          now,
          playerScreenPt.px,
          playerScreenPt.py,
          playerDepth,
          isNightOrDuskNow
        );
        break;
      }
      case RenderItemKind.RESOURCE_NODE: {
        const resNode = resourceNodesList[idx];
        drawPixelResourceNode2D(
          ctx,
          resNode,
          sim.nearbyResourceNodeId === resNode.id,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom,
          now,
          playerScreenPt.px,
          playerScreenPt.py,
          playerDepth
        );
        break;
      }
      case RenderItemKind.NPC: {
        const npc = npcsList[idx];
        const pt = worldToIsoPixel(npc.x, 0, npc.z, camX, camZ, bufferW, bufferH, zoom);
        if (pt.px < -40 || pt.px > bufferW + 40 || pt.py < -40 || pt.py > bufferH + 40) break;

        const isStranded = npc.status === 'stranded';
        drawIsoDiamond(
          ctx,
          pt.px,
          pt.py,
          Math.round(7 * zoom),
          Math.round(3.5 * zoom),
          isStranded ? 'rgba(250, 204, 21, 0.22)' : 'rgba(56, 189, 248, 0.2)',
          sim.nearbyNpcId === npc.id ? '#facc15' : isStranded ? '#fb923c' : '#38bdf8'
        );

        const npcAnimState =
          npc.state === 'Fleeing'
            ? 'Running'
            : npc.state === 'Patrolling' || npc.state === 'Working'
            ? 'Walking'
            : npc.state === 'Combat'
            ? npc.job === 'Guard' || npc.role === 'Petugas Keamanan'
              ? 'Shooting'
              : 'Attacking'
            : 'Idle';
        const npcWeapon =
          npc.job === 'Guard' || npc.role === 'Petugas Keamanan'
            ? 'pistol_g2'
            : npc.job === 'Woodcutter'
            ? 'kapak_sederhana'
            : npc.job === 'Miner' || npc.job === 'Technician'
            ? 'palu_besi'
            : 'parang_baja';

        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          isNpc: true,
          skinColor: npc.skinColor,
          shirtColor: npc.shirtColor,
          pantsColor: npc.pantsColor,
          hairColor: npc.hairColor || '#18181b',
          backpackStyle: npc.job === 'Scavenger' ? 'Ransel Taktis' : npc.role === 'Dokter' ? 'Tas Medis' : 'Tas Harian',
          backpackColor: npc.role === 'Dokter' ? '#991b1b' : '#4c3e2c',
          compassDir: getCompassDirection8(npc.rotation),
          animState: npcAnimState,
          walkPhase: now * (npc.state === 'Fleeing' ? 0.014 : 0.0085) + npc.spawnX,
          equippedWeaponCode: npcWeapon,
          npcRole: npc.role,
        });

        const hpRatio = npc.health / Math.max(1, npc.maxHealth);
        const isUnderAttack = npc.state === 'Fleeing' || npc.actionLabel?.includes('Diserang');
        const barW = 14;
        const bx = pt.px - Math.floor(barW / 2);
        const by = pt.py - Math.round((isStylizedArtMode(activeArtStyle) ? 34 : 23) * zoom);
        fillPixelRect(ctx, bx, by, barW, 2, '#090c0a', isUnderAttack ? '#ef4444' : '#090c0a');
        fillPixelRect(
          ctx,
          bx,
          by,
          Math.max(1, Math.round(hpRatio * barW)),
          2,
          hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444'
        );
        if (isUnderAttack) {
          fillPixelRect(ctx, pt.px - 3, by - 8, 6, 6, Math.floor(now / 220) % 2 === 0 ? '#dc2626' : '#f97316', '#090c0a');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(pt.px, by - 7, 1, 3);
          ctx.fillRect(pt.px, by - 3, 1, 1);
        } else if (isStranded) {
          fillPixelRect(ctx, pt.px - 3, by - 8, 6, 6, '#d97706', '#090c0a');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(pt.px, by - 7, 1, 3);
          ctx.fillRect(pt.px, by - 3, 1, 1);
        }
        break;
      }
      case RenderItemKind.REMOTE_PLAYER: {
        const rp = remotePlayersList[idx];
        const pt = worldToIsoPixel(rp.x, 0, rp.z, camX, camZ, bufferW, bufferH, zoom);
        const isDowned = rp.vitalStatus === 'downed';
        const rpApp = rp.appearance;
        const rpMoving = /walk|run|sprint|strafe|loot|gather/i.test(String(rp.animState || ''));
        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          appearance: rpApp,
          gender: rpApp?.gender,
          skinColor: rpApp?.skinColor || '#f2c29b',
          shirtColor: rpApp?.shirtColor || rp.shirtColor || '#0284c7',
          jacketColor: rpApp?.jacketColor,
          jacketStyle: rpApp?.jacketStyle,
          topStyle: rpApp?.topStyle,
          pantsColor: rpApp?.pantsColor || '#1e293b',
          pantsStyle: rpApp?.pantsStyle,
          shoesColor: rpApp?.shoesColor || '#1c1917',
          hairColor: rpApp?.hairColor || '#18181b',
          hairStyle: rpApp?.hairStyle,
          faceStyle: rpApp?.faceStyle,
          backpackStyle: rpApp?.backpackStyle,
          backpackColor: rpApp?.backpackColor,
          accessory: rpApp?.accessory,
          armorStyle: rpApp?.armorStyle,
          hasArmor: rp.hasArmor,
          hasHelmet: rp.hasHelmet,
          hasBackpack: rp.hasBackpack,
          compassDir: getCompassDirection8(rp.rotation),
          animState: isDowned ? 'Death' : rp.animState,
          walkPhase: (rpMoving ? now * 0.011 : now * 0.004) + (rp.x + rp.z) * 0.35,
          equippedWeaponCode: rp.equippedItemCode,
          isDead: isDowned || rp.vitalStatus === 'dead',
        });
        if (!isDowned && rp.vitalStatus !== 'dead') {
          const headY = pt.py - Math.round((isStylizedArtMode(activeArtStyle) ? 34 : 23) * zoom);
          const nameLabel = rp.partyRole === 'host' ? `★ ${rp.username}` : rp.username;
          ctx.save();
          ctx.font = `bold ${Math.max(5, Math.round(4.6 * zoom))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(10, 14, 18, 0.72)';
          const tw = ctx.measureText(nameLabel).width + 8;
          ctx.beginPath();
          ctx.roundRect(pt.px - tw * 0.5, headY - 9, tw, 9, 3);
          ctx.fill();
          ctx.fillStyle = rp.partyRole === 'host' ? '#fde047' : '#bae6fd';
          ctx.fillText(nameLabel, pt.px, headY - 2.2);
          ctx.restore();
        }
        if (isDowned) {
          const pulse = Math.sin(now * 0.012) > 0;
          fillPixelRect(ctx, pt.px - 4, pt.py - 14, 8, 8, pulse ? '#dc2626' : '#991b1b', '#090c0a');
          fillPixelRect(ctx, pt.px - 2, pt.py - 11, 4, 2, '#ffffff');
          fillPixelRect(ctx, pt.px - 1, pt.py - 12, 2, 4, '#ffffff');
        }
        break;
      }
      case RenderItemKind.ZOMBIE: {
        const z = sim.zombies[idx];
        const pt = worldToIsoPixel(z.x, 0, z.z, camX, camZ, bufferW, bufferH, zoom);
        if (pt.px < -40 || pt.px > bufferW + 40 || pt.py < -40 || pt.py > bufferH + 40) break;

        const isLockedTarget = sim.lockedTargetZombieId === z.id && z.state !== 'Dead';
        const isAutoAimTarget = !isLockedTarget && sim.autoAimTargetZombieId === z.id && z.state !== 'Dead';

        if (isLockedTarget) {
          const lockPulse = 1 + Math.sin(now * 0.014) * 0.14;
          drawIsoDiamond(
            ctx,
            pt.px,
            pt.py,
            Math.round(9.5 * zoom * lockPulse),
            Math.round(4.8 * zoom * lockPulse),
            'rgba(239, 68, 68, 0.28)',
            '#facc15'
          );
          const pPt = worldToIsoPixel(sim.playerX, 0.7, sim.playerZ, camX, camZ, bufferW, bufferH, zoom);
          const zAimPt = worldToIsoPixel(z.x, 0.7, z.z, camX, camZ, bufferW, bufferH, zoom);
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(pPt.px, pPt.py);
          ctx.lineTo(zAimPt.px, zAimPt.py);
          ctx.stroke();
          ctx.restore();
        } else if (isAutoAimTarget) {
          const aimPulse = 1 + Math.sin(now * 0.01) * 0.08;
          drawIsoDiamond(
            ctx,
            pt.px,
            pt.py,
            Math.round(8.5 * zoom * aimPulse),
            Math.round(4.2 * zoom * aimPulse),
            'rgba(56, 189, 248, 0.16)',
            '#38bdf8'
          );
        } else if (z.state !== 'Dead' && z.windupTimer > 0) {
          drawIsoDiamond(
            ctx,
            pt.px,
            pt.py,
            Math.round(8 * zoom),
            Math.round(4 * zoom),
            'rgba(220, 38, 38, 0.28)',
            '#ef4444'
          );
        }

        if (z.archetype === 'boss') {
          drawPixelBoss2D(ctx, z, pt.px, pt.py, zoom, now);
        } else {
          const zDistSq = (z.x - camX) * (z.x - camX) + (z.z - camZ) * (z.z - camZ);
          const zHpRatio = z.health / Math.max(1, z.maxHealth);
          const isStaggered =
            z.state !== 'Dead' &&
            ((z.staggerTimer ?? 0) > 0 || Math.hypot(z.knockbackVx || 0, z.knockbackVz || 0) > 0.9);
          const isScreaming = z.state !== 'Dead' && z.archetype === 'screamer' && (z.screamTimer ?? 0) > 0;
          const resolvedZombieAnimState =
            z.state === 'Dead'
              ? 'Dead'
              : isStaggered
              ? 'Knockback'
              : isScreaming
              ? 'Attacking'
              : z.state;
          const staggerProg = isStaggered
            ? clamp(1 - (z.staggerTimer ?? 0) / 0.24, 0, 0.95)
            : isScreaming
            ? clamp(1 - (z.screamTimer ?? 0) / 1.0, 0, 0.95)
            : undefined;
          drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
            isZombie: true,
            skinColor: '#657359',
            shirtColor: z.shirtColor || '#4b5563',
            pantsColor: '#1f2937',
            hairColor: '#18181b',
            compassDir: getCompassDirection8(z.rotation),
            animState: resolvedZombieAnimState,
            animProgress: staggerProg,
            walkPhase: now * (z.state === 'Chasing' ? 0.013 : 0.007) + z.spawnX,
            zombieVariant: z.variant,
            zombieArchetype: z.archetype,
            hitFlash: z.hitFlashTimer > 0,
            isDead: z.state === 'Dead',
            deathProgress: z.deathProgress,
            ...({
              hpRatio: zHpRatio,
              lodLow: zDistSq > 400,
              staggerTimer: z.staggerTimer,
              screamTimer: z.screamTimer,
            } as Record<string, unknown>),
          });
        }

        if (z.state !== 'Dead') {
          const isBigZ = z.archetype === 'tanker' || z.archetype === 'brute';
          const headY =
            pt.py -
            Math.round(
              (isStylizedArtMode(activeArtStyle) ? (isBigZ ? 39 : 33) : isBigZ ? 25 : 22) * zoom
            );
          if (z.health < z.maxHealth || z.state === 'Chasing' || z.state === 'Attacking') {
            const barW = 13;
            const bx = pt.px - Math.floor(barW / 2);
            fillPixelRect(ctx, bx, headY, barW, 2, '#18181b', '#090c0a');
            const hpRatio = clamp(z.health / Math.max(1, z.maxHealth), 0, 1);
            const barColor =
              z.archetype === 'tanker' || z.archetype === 'brute'
                ? '#a855f7'
                : z.archetype === 'sprinter' || z.archetype === 'runner'
                ? '#f97316'
                : z.archetype === 'toxic'
                ? '#22c55e'
                : z.archetype === 'screamer'
                ? '#c084fc'
                : '#ef4444';
            fillPixelRect(ctx, bx, headY, Math.max(1, Math.round(barW * hpRatio)), 2, barColor);
          }

          if (isLockedTarget) {
            const bSize = Math.max(5, Math.round(6 * zoom));
            const bTop = headY - 3;
            const bBot = pt.py - 2;
            const bL = pt.px - bSize;
            const bR = pt.px + bSize;
            ctx.fillStyle = '#facc15';
            ctx.fillRect(bL, bTop, 3, 1);
            ctx.fillRect(bL, bTop, 1, 3);
            ctx.fillRect(bR - 2, bTop, 3, 1);
            ctx.fillRect(bR, bTop, 1, 3);
            ctx.fillRect(bL, bBot, 3, 1);
            ctx.fillRect(bL, bBot - 2, 1, 3);
            ctx.fillRect(bR - 2, bBot, 3, 1);
            ctx.fillRect(bR, bBot - 2, 1, 3);
            fillPixelRect(ctx, pt.px - 1, bTop - 4, 3, 3, '#ef4444', '#facc15');
          } else if (isAutoAimTarget) {
            fillPixelRect(ctx, pt.px - 2, headY - 6, 5, 1, '#38bdf8');
            fillPixelRect(ctx, pt.px - 1, headY - 5, 3, 1, '#bae6fd');
            fillPixelRect(ctx, pt.px, headY - 4, 1, 1, '#ffffff');
          }

          if (z.windupTimer > 0) {
            fillPixelRect(ctx, pt.px - 3, headY - 9, 6, 7, '#dc2626', '#090c0a');
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(pt.px, headY - 8, 1, 3);
            ctx.fillRect(pt.px, headY - 4, 1, 1);
          }
        }
        break;
      }
      case RenderItemKind.PLAYER: {
        const pt = playerScreenPt;
        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          isPlayer: true,
          appearance: sim.appearance,
          gender: sim.appearance.gender,
          skinColor: sim.appearance.skinColor || '#c68642',
          shirtColor: sim.appearance.shirtColor || '#8c2d23',
          pantsColor: sim.appearance.pantsColor || '#252d36',
          shoesColor: sim.appearance.shoesColor || '#1c1917',
          hairColor: sim.appearance.hairColor || '#1c1917',
          hairStyle: sim.appearance.hairStyle,
          faceStyle: sim.appearance.faceStyle,
          topStyle: sim.appearance.topStyle,
          jacketStyle: sim.appearance.jacketStyle,
          jacketColor: sim.appearance.jacketColor,
          pantsStyle: sim.appearance.pantsStyle,
          shoesStyle: sim.appearance.shoesStyle,
          backpackStyle: sim.appearance.backpackStyle,
          backpackColor: sim.appearance.backpackColor,
          accessory: sim.appearance.accessory,
          armorStyle: sim.appearance.armorStyle,
          hasArmor,
          hasHelmet,
          hasBackpack,
          compassDir: sim.compassDir || 'S',
          animState: sim.animState,
          walkPhase: walkCycleDistance * 2.8,
          animProgress: sim.animProgress ?? 0.5,
          hitFlash: sim.animState === 'Taking damage' && (sim.animProgress ?? 0) < 0.45,
          isDead: sim.vitalLifecycle?.status === 'downed' || sim.vitalLifecycle?.status === 'dead',
          isCrouching: sim.isCrouching,
          isDodging: sim.isDodging,
          equippedWeaponCode: equippedWep?.itemCode || 'parang_baja',
        });

        if (sim.animState === 'Fishing') {
          const rodTipX = pt.px + Math.sin(sim.playerRotation) * 14 * zoom;
          const rodTipY = pt.py - 16 * zoom;
          const castWx = sim.playerX + Math.sin(sim.playerRotation) * 3.1;
          const castWz = sim.playerZ + Math.cos(sim.playerRotation) * 3.1;
          const bobPt = worldToIsoPixel(castWx, 0.05, castWz, camX, camZ, bufferW, bufferH, zoom);
          const bobDip = Math.round(Math.sin(now * 0.012) * 1.6);
          ctx.save();
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.quadraticCurveTo((rodTipX + bobPt.px) * 0.5, Math.min(rodTipY, bobPt.py) - 4, bobPt.px, bobPt.py + bobDip);
          ctx.stroke();
          const rip = (now * 0.0014) % 1;
          ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - rip) * 0.75})`;
          ctx.beginPath();
          ctx.ellipse(bobPt.px, bobPt.py + 1, Math.max(2, (2 + rip * 8) * zoom), Math.max(1, (1 + rip * 4) * zoom), 0, 0, Math.PI * 2);
          ctx.stroke();
          fillPixelRect(ctx, bobPt.px - 1, bobPt.py - 2 + bobDip, 3, 2, '#ef4444', '#090c0a');
          fillPixelRect(ctx, bobPt.px - 1, bobPt.py + bobDip, 3, 2, '#f8fafc', '#090c0a');
          ctx.restore();
        }

        if (sim.activeTimedActivity) {
          const act = sim.activeTimedActivity;
          const pct = clamp(act.elapsed / Math.max(0.1, act.duration), 0, 1);
          const barW = Math.round(30 * zoom);
          const bx = pt.px - Math.floor(barW / 2);
          const by = pt.py - Math.round(28 * zoom);
          fillPixelRect(ctx, bx, by, barW, 4, '#090c0a', '#facc15');
          ctx.fillStyle = act.kind === 'fishing' ? '#38bdf8' : act.kind === 'repairing' ? '#4ade80' : '#f59e0b';
          ctx.fillRect(bx + 1, by + 1, Math.max(1, Math.round((barW - 2) * pct)), 2);
          ctx.font = `bold ${Math.max(4, Math.round(4.5 * zoom))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090c0a';
          ctx.fillText(act.label, pt.px + 1, by - 3);
          ctx.fillStyle = '#fef08a';
          ctx.fillText(act.label, pt.px, by - 4);
        }
        break;
      }
    }
  }

  // 5b. 2D Pixel Mission Objective Beacons & In-Room Mission Consoles
  if (sim.quests && sim.quests.length > 0) {
    const activeQuests = sim.quests.filter((q) => q.status === 'active');
    const primaryQuest = activeQuests[0];

    for (const q of activeQuests.slice(0, 3)) {
      if (Math.abs(q.targetX - camX) < 32 && Math.abs(q.targetZ - camZ) < 32) {
        const qPt = worldToIsoPixel(q.targetX, 0.08, q.targetZ, camX, camZ, bufferW, bufferH, zoom);
        const pulse = Math.round(Math.sin(now * 0.006) * 2 * zoom);
        const isPrimary = primaryQuest && q.id === primaryQuest.id;
        const markerColor = isPrimary ? '#facc15' : '#38bdf8';

        // Pulsing isometric floor beacon diamond
        drawIsoDiamond(
          ctx,
          qPt.px,
          qPt.py,
          Math.round(9 * zoom),
          Math.round(4.5 * zoom),
          isPrimary ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.2)',
          markerColor
        );

        // Subtle 2D pixel pin on ground beacon (no large floating text box)
        const pinY = qPt.py - Math.round(8 * zoom) + pulse;
        fillPixelRect(ctx, qPt.px - 2, pinY - 4, 4, 4, markerColor, '#090c0a');
      }
    }

    // Compact 2D Pixel Waypoint Compass near player when primary mission room is far away
    if (primaryQuest && sim.gameState === 'playing') {
      const distToTarget = Math.hypot(
        primaryQuest.targetX - sim.playerX,
        primaryQuest.targetZ - sim.playerZ
      );
      if (distToTarget > 9) {
        const angleToTarget = Math.atan2(
          primaryQuest.targetX - sim.playerX,
          primaryQuest.targetZ - sim.playerZ
        );
        const guideWx = sim.playerX + Math.sin(angleToTarget) * 3.4;
        const guideWz = sim.playerZ + Math.cos(angleToTarget) * 3.4;
        const gPt = worldToIsoPixel(guideWx, 0.2, guideWz, camX, camZ, bufferW, bufferH, zoom);
        fillPixelRect(ctx, gPt.px - 2, gPt.py - 2, 5, 5, '#facc15', '#090c0a');
        ctx.font = 'bold 6px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090c0a';
        ctx.fillText(`${Math.round(distToTarget)}m`, gPt.px + 1, gPt.py - 4);
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${Math.round(distToTarget)}m`, gPt.px, gPt.py - 5);
      }
    }
  }

  // 5c. Active Random World Event Beacons
  for (const ev of sim.dynamicEvents || []) {
    if (!ev.active || ev.resolved || ev.failed) continue;
    if (!isWithinView(ev.x, ev.z, 4)) continue;
    const ePt = worldToIsoPixel(ev.x, 0.1, ev.z, camX, camZ, bufferW, bufferH, zoom);
    const eColor = ev.isHarmful ? '#ef4444' : '#38bdf8';
    drawIsoDiamond(
      ctx,
      ePt.px,
      ePt.py,
      Math.round(10 * zoom),
      Math.round(5 * zoom),
      ev.isHarmful ? 'rgba(239, 68, 68, 0.2)' : 'rgba(56, 189, 248, 0.2)',
      eColor
    );
    fillPixelRect(ctx, ePt.px - 2, ePt.py - 10, 4, 4, eColor, '#090c0a');
  }

  // 5c2. Interactive Base Generator & Evacuation Radio Tower (farmingPlots rendered once cleanly in pass 4)
  if (sim.baseGenerator && isWithinView(sim.baseGenerator.x, sim.baseGenerator.z, 3)) {
    const g = sim.baseGenerator;
    drawIsoBox(
      ctx,
      g.x - 0.55,
      g.z - 0.45,
      g.x + 0.55,
      g.z + 0.45,
      0,
      0.85,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#d97706',
      '#92400e',
      '#78350f',
      '#090c0a'
    );
    const gLed = worldToIsoPixel(g.x, 0.92, g.z, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(
      ctx,
      gLed.px - 1,
      gLed.py - 1,
      3,
      3,
      g.isRunning ? '#4ade80' : '#ef4444',
      '#090c0a'
    );
  }

  if (sim.evacuation && isWithinView(sim.evacuation.towerX, sim.evacuation.towerZ, 5)) {
    const evc = sim.evacuation;
    drawIsoBox(
      ctx,
      evc.towerX - 0.7,
      evc.towerZ - 0.7,
      evc.towerX + 0.7,
      evc.towerZ + 0.7,
      0,
      2.9,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#cbd5e1',
      '#64748b',
      '#475569',
      '#090c0a'
    );
    const topPt = worldToIsoPixel(evc.towerX, 3.1, evc.towerZ, camX, camZ, bufferW, bufferH, zoom);
    const blink = Math.floor(now / 300) % 2 === 0;
    const beaconCol =
      evc.status === 'evacuated' ? '#4ade80' : evc.status === 'holding' ? '#ef4444' : '#38bdf8';
    fillPixelRect(ctx, topPt.px - 2, topPt.py - 2, 4, 4, blink ? beaconCol : '#ffffff', '#090c0a');
    if (evc.status === 'holding') {
      const groundPt = worldToIsoPixel(evc.towerX, 0.08, evc.towerZ, camX, camZ, bufferW, bufferH, zoom);
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = Math.max(1.5, 2 * zoom);
      ctx.beginPath();
      ctx.ellipse(
        groundPt.px,
        groundPt.py,
        Math.round((18 + pulse * 8) * zoom),
        Math.round((9 + pulse * 4) * zoom),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5c4. Interactive Base Building Blueprint Ghost Preview (green = valid, red = blocked)
  if (sim.pendingBuildPlacement && sim.gameState === 'playing') {
    const bp = sim.pendingBuildPlacement;
    const pulse = 0.72 + Math.sin(now * 0.01) * 0.14;
    const ghostTop = bp.isValid ? 'rgba(74, 222, 128, 0.55)' : 'rgba(248, 113, 113, 0.55)';
    const ghostL = bp.isValid ? 'rgba(34, 197, 94, 0.45)' : 'rgba(220, 38, 38, 0.45)';
    const ghostR = bp.isValid ? 'rgba(21, 128, 61, 0.45)' : 'rgba(153, 27, 27, 0.45)';
    const ghostBorder = bp.isValid ? '#86efac' : '#fca5a5';

    // 3x3 snap alignment helper diamond grid on ground around preview target
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        const gPt = worldToIsoPixel(bp.x + gx * 0.5, 0.03, bp.z + gz * 0.5, camX, camZ, bufferW, bufferH, zoom);
        const isCenter = gx === 0 && gz === 0;
        drawIsoDiamond(
          ctx,
          gPt.px,
          gPt.py,
          Math.max(4, Math.round(halfTileW * 0.48)),
          Math.max(2, Math.round(halfTileH * 0.48)),
          isCenter ? (bp.isValid ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.25)') : 'rgba(148, 163, 184, 0.06)',
          isCenter ? ghostBorder : 'rgba(148, 163, 184, 0.25)'
        );
      }
    }

    ctx.save();
    ctx.globalAlpha = pulse;
    const isTrapOrFloor =
      bp.type === 'lantai_papan' ||
      bp.type === 'spike_trap' ||
      bp.type === 'metal_spike_trap' ||
      bp.type === 'bear_trap';
    const ghostH = bp.type === 'watchtower' ? 1.85 : isTrapOrFloor ? 0.24 : 0.92;
    drawIsoBox(
      ctx,
      bp.x - 0.52,
      bp.z - 0.52,
      bp.x + 0.52,
      bp.z + 0.52,
      0,
      ghostH,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      ghostTop,
      ghostL,
      ghostR,
      ghostBorder
    );
    ctx.restore();

    const labelPt = worldToIsoPixel(bp.x, ghostH + 0.55, bp.z, camX, camZ, bufferW, bufferH, zoom);
    const labelText = bp.isValid
      ? `[KLIK / E] Bangun ${bp.name}`
      : `X ${bp.invalidReason || 'Lokasi Terhalang'}`;
    ctx.save();
    ctx.font = `bold ${Math.min(10.5, Math.max(8, Math.round(5.0 * zoom)))}px monospace`;
    const metrics = ctx.measureText(labelText);
    const padX = Math.max(4, Math.round(2.5 * zoom));
    const pillW = metrics.width + padX * 2;
    const pillH = Math.min(16, Math.max(11, Math.round(8.5 * zoom)));
    fillPixelRect(
      ctx,
      Math.round(labelPt.px - pillW / 2),
      Math.round(labelPt.py - pillH / 2),
      Math.round(pillW),
      Math.round(pillH),
      bp.isValid ? 'rgba(11, 28, 16, 0.9)' : 'rgba(42, 12, 12, 0.9)',
      ghostBorder
    );
    ctx.fillStyle = bp.isValid ? '#bbf7d0' : '#fecaca';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, labelPt.px, labelPt.py);
    ctx.restore();
  }

  // 5c3. Multi-Phase Boss AoE Telegraph Danger Circles (Slam, Toxic Nova, Sonic Scream, Acid Pool, Ambush Lunge)
  for (const tg of sim.bossTelegraphs || []) {
    const tPt = worldToIsoPixel(tg.x, 0.06, tg.z, camX, camZ, bufferW, bufferH, zoom);
    const ratio = clamp(tg.elapsed / Math.max(0.05, tg.duration), 0, 1);
    const outerRx = Math.round(tg.radius * ISO_TILE_W * 0.5 * zoom);
    const outerRy = Math.round(tg.radius * ISO_TILE_H * 0.5 * zoom);
    const isToxic = tg.kind === 'toxic_nova' || tg.kind === 'acid_pool';
    const isSonic = tg.kind === 'sonic_scream';
    const isLunge = tg.kind === 'ambush_lunge';
    ctx.save();
    ctx.fillStyle = isToxic
      ? 'rgba(34, 197, 94, 0.18)'
      : isSonic
      ? 'rgba(192, 132, 252, 0.22)'
      : isLunge
      ? 'rgba(56, 189, 248, 0.2)'
      : 'rgba(220, 38, 38, 0.18)';
    ctx.strokeStyle = isToxic ? '#4ade80' : isSonic ? '#c084fc' : isLunge ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = Math.max(1.5, 1.8 * zoom);
    ctx.beginPath();
    ctx.ellipse(tPt.px, tPt.py, outerRx, outerRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Expanding inner countdown fill ring
    ctx.fillStyle = isToxic ? 'rgba(74, 222, 128, 0.34)' : 'rgba(239, 68, 68, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      tPt.px,
      tPt.py,
      Math.max(2, Math.round(outerRx * ratio)),
      Math.max(1, Math.round(outerRy * ratio)),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  // 5c4. Co-op Tactical Quick-Ping Beacons
  const wallNow = Date.now();
  // In-World Main Base Floating Signboard + Golden Upgrade Shockwave Animation
  const mainBaseWorld = sim.buildings.find((b) => b.isMainBase);
  if (mainBaseWorld && sim.gameState === 'playing') {
    const distBase = Math.hypot(mainBaseWorld.x - sim.playerX, mainBaseWorld.z - sim.playerZ);
    if (distBase <= 16 && isWithinView(mainBaseWorld.x, mainBaseWorld.z, 5)) {
      const signPt = worldToIsoPixel(
        mainBaseWorld.x,
        2.55,
        mainBaseWorld.z,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      const bob = Math.round(Math.sin(now * 0.004) * 1.5);
      const label = `MARKAS LV.${mainBaseWorld.level || 1} (${(mainBaseWorld.materialTier || 'Kayu').toUpperCase()}) · [B] UPGRADE`;
      ctx.save();
      ctx.font = 'bold 6px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      const boxW = Math.round(tw + 10);
      const boxH = 11;
      const bx = Math.round(signPt.px - boxW / 2);
      const by = Math.round(signPt.py - 10 + bob);
      ctx.fillStyle = 'rgba(12, 16, 13, 0.86)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(label, signPt.px, by + 8);
      ctx.restore();
    }

    if ((sim.baseUpgradeEffectTimer || 0) > 0) {
      const ratio = 1 - clamp((sim.baseUpgradeEffectTimer || 0) / 2.2, 0, 1);
      const ringPt = worldToIsoPixel(
        mainBaseWorld.x,
        0.18,
        mainBaseWorld.z,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      ctx.save();
      // Double expanding golden shockwave rings during live house transformation!
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rr = clamp(ratio * 1.25 - rIdx * 0.22, 0, 1);
        if (rr <= 0) continue;
        ctx.strokeStyle =
          rIdx === 0
            ? `rgba(253, 224, 71, ${(1 - rr * 0.85).toFixed(2)})`
            : `rgba(251, 146, 60, ${(1 - rr * 0.85).toFixed(2)})`;
        ctx.lineWidth = Math.max(2, (2.6 - rIdx * 0.7) * zoom);
        ctx.beginPath();
        ctx.ellipse(
          ringPt.px,
          ringPt.py,
          Math.max(4, Math.round((16 + rr * 76) * zoom)),
          Math.max(2, Math.round((8 + rr * 38) * zoom)),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  for (const ping of sim.worldPings || []) {
    const pingAge = Math.max(0, wallNow - ping.createdAt);
    if (pingAge > ping.durationMs) continue;
    if (!isWithinView(ping.x, ping.z, 6)) continue;
    const pPt = worldToIsoPixel(ping.x, 0.15, ping.z, camX, camZ, bufferW, bufferH, zoom);
    const pingColor =
      ping.kind === 'boss'
        ? '#ef4444'
        : ping.kind === 'help'
        ? '#f59e0b'
        : ping.kind === 'loot'
        ? '#4ade80'
        : '#38bdf8';
    const pulse = (pingAge % 900) / 900;
    ctx.save();
    ctx.strokeStyle = pingColor;
    ctx.globalAlpha = Math.max(0.15, 1 - pulse * 0.7);
    ctx.lineWidth = Math.max(1.2, 1.6 * zoom);
    ctx.beginPath();
    ctx.ellipse(
      pPt.px,
      pPt.py,
      Math.max(2, Math.round((8 + pulse * 14) * zoom)),
      Math.max(1, Math.round((4 + pulse * 7) * zoom)),
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 6px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c0a';
    ctx.fillText(ping.label.toUpperCase(), pPt.px + 1, pPt.py - Math.round(10 * zoom) + 1);
    ctx.fillStyle = pingColor;
    ctx.fillText(ping.label.toUpperCase(), pPt.px, pPt.py - Math.round(10 * zoom));
    ctx.restore();
  }

  // 5d. Tapered Weapon Attack Swing Ribbons & 3-Prong Directional Muzzle Flashes
  for (const sw of swingEffects) {
    if (sw.life <= 0) continue;
    const progress = 1 - sw.life / Math.max(0.01, sw.maxLife);
    const alpha = Math.max(0, 1 - progress);
    const originPt = worldToIsoPixel(sw.x, 0.85, sw.z, camX, camZ, bufferW, bufferH, zoom);

    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    if (sw.style === 'ranged') {
      // Crisp 3-prong directional muzzle flash + tiny smoke wisp (never covers sprite!)
      const tipX = sw.x + Math.sin(sw.angle) * 1.15;
      const tipZ = sw.z + Math.cos(sw.angle) * 1.15;
      const tipPt = worldToIsoPixel(tipX, 0.85, tipZ, camX, camZ, bufferW, bufferH, zoom);
      const wingL = worldToIsoPixel(
        sw.x + Math.sin(sw.angle - 0.42) * 0.72,
        0.92,
        sw.z + Math.cos(sw.angle - 0.42) * 0.72,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      const wingR = worldToIsoPixel(
        sw.x + Math.sin(sw.angle + 0.42) * 0.72,
        0.78,
        sw.z + Math.cos(sw.angle + 0.42) * 0.72,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = Math.max(2, Math.round(2.8 * zoom));
      ctx.beginPath();
      ctx.moveTo(originPt.px, originPt.py);
      ctx.lineTo(tipPt.px, tipPt.py);
      ctx.moveTo(originPt.px, originPt.py);
      ctx.lineTo(wingL.px, wingL.py);
      ctx.moveTo(originPt.px, originPt.py);
      ctx.lineTo(wingR.px, wingR.py);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.2, 1.5 * zoom);
      ctx.beginPath();
      ctx.moveTo(originPt.px, originPt.py);
      ctx.lineTo((originPt.px + tipPt.px) * 0.5, (originPt.py + tipPt.py) * 0.5);
      ctx.stroke();
      fillPixelRect(ctx, originPt.px - 1, originPt.py - 1, 3, 3, '#ffffff', '#f97316');
    } else if (sw.style === 'thrust' || sw.style === 'stab') {
      const reach = sw.range * (0.55 + progress * 0.55);
      const tipX = sw.x + Math.sin(sw.angle) * reach;
      const tipZ = sw.z + Math.cos(sw.angle) * reach;
      const tipPt = worldToIsoPixel(tipX, 0.8, tipZ, camX, camZ, bufferW, bufferH, zoom);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.6, 2.4 * zoom);
      ctx.beginPath();
      ctx.moveTo(originPt.px, originPt.py);
      ctx.lineTo(tipPt.px, tipPt.py);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, 1.0 * zoom);
      ctx.stroke();
    } else {
      // Tapered Crescent Slash Ribbon (outer razor edge + inner trailing curve — reads cleanly without obscuring!)
      const steps = 8;
      const sweepStart = sw.angle - sw.arcHalfAngle * 0.85;
      const sweepEnd = sw.angle + sw.arcHalfAngle * (0.88 * Math.min(1, progress * 1.7));
      const innerR = sw.range * (sw.style === 'heavy' ? 0.52 : 0.62);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = sweepStart + ((sweepEnd - sweepStart) * i) / steps;
        const p = worldToIsoPixel(sw.x + Math.sin(a) * sw.range, 0.78, sw.z + Math.cos(a) * sw.range, camX, camZ, bufferW, bufferH, zoom);
        if (i === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = sweepStart + ((sweepEnd - sweepStart) * i) / steps;
        const r = innerR + (sw.range - innerR) * (1 - Math.sin(t * Math.PI)) * 0.7;
        const p = worldToIsoPixel(sw.x + Math.sin(a) * r, 0.74, sw.z + Math.cos(a) * r, camX, camZ, bufferW, bufferH, zoom);
        ctx.lineTo(p.px, p.py);
      }
      ctx.closePath();
      ctx.fillStyle = sw.style === 'heavy' ? 'rgba(251, 146, 60, 0.42)' : 'rgba(248, 250, 252, 0.36)';
      ctx.fill();

      // Razor-bright outer blade highlight arc
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = sweepStart + ((sweepEnd - sweepStart) * i) / steps;
        const p = worldToIsoPixel(sw.x + Math.sin(a) * sw.range, 0.8, sw.z + Math.cos(a) * sw.range, camX, camZ, bufferW, bufferH, zoom);
        if (i === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      }
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.4, (sw.style === 'heavy' ? 2.4 : 1.6) * zoom);
      ctx.stroke();

      // Heavy slam subtle shockwave arc on peak impact
      if (sw.style === 'heavy' && progress > 0.25 && progress < 0.85) {
        const impX = sw.x + Math.sin(sw.angle) * sw.range * 0.82;
        const impZ = sw.z + Math.cos(sw.angle) * sw.range * 0.82;
        const impPt = worldToIsoPixel(impX, 0.12, impZ, camX, camZ, bufferW, bufferH, zoom);
        const rPulse = (progress - 0.25) / 0.6;
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.7 * (1 - rPulse)).toFixed(2)})`;
        ctx.lineWidth = Math.max(1, 1.4 * zoom);
        ctx.beginPath();
        ctx.ellipse(impPt.px, impPt.py, Math.round((4 + rPulse * 14) * zoom), Math.round((2 + rPulse * 7) * zoom), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 5e. Active Ranged Projectiles (Crisp Tracer Streak + Glowing Tip)
  for (const proj of projectiles) {
    const pHead = worldToIsoPixel(proj.x, 0.82, proj.z, camX, camZ, bufferW, bufferH, zoom);
    const pTail = worldToIsoPixel(proj.prevX, 0.82, proj.prevZ, camX, camZ, bufferW, bufferH, zoom);
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = Math.max(1, Math.round(1.5 * zoom));
    ctx.beginPath();
    ctx.moveTo(pTail.px, pTail.py);
    ctx.lineTo(pHead.px, pHead.py);
    ctx.stroke();
    fillPixelRect(ctx, pHead.px - 1, pHead.py - 1, 2, 2, '#ffffff');
  }

  // 5f. Layered Thrown Explosions & Fire Blasts (Granat Shockwave + Fireball + Smoke / Molotov Fire Ring)
  for (const exp of explosions) {
    if (exp.life <= 0) continue;
    const progress = 1 - exp.life / Math.max(0.01, exp.maxLife);
    const alpha = Math.max(0, 1 - progress * 0.88);
    const pt = worldToIsoPixel(exp.x, 0.25, exp.z, camX, camZ, bufferW, bufferH, zoom);
    const rScale = 0.25 + progress * 0.92;
    const rx = Math.round(exp.radius * ISO_TILE_W * 0.5 * zoom * rScale);
    const ry = Math.round(exp.radius * ISO_TILE_H * 0.5 * zoom * rScale);
    ctx.save();
    ctx.globalAlpha = alpha;
    // Outer shockwave ring
    ctx.strokeStyle = exp.kind === 'molotov' ? '#fb923c' : '#fef08a';
    ctx.lineWidth = Math.max(1.5, 2.5 * (1 - progress * 0.6) * zoom);
    ctx.beginPath();
    ctx.ellipse(pt.px, pt.py, Math.max(4, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
    ctx.fillStyle = exp.kind === 'molotov' ? 'rgba(234, 88, 12, 0.28)' : 'rgba(250, 204, 21, 0.24)';
    ctx.fill();
    ctx.stroke();
    // Rising dark smoke puffs around blast perimeter
    if (progress > 0.2) {
      const smokeR = Math.max(3, Math.round((3 + progress * 7) * zoom));
      ctx.fillStyle = 'rgba(38, 38, 42, 0.55)';
      ctx.fillRect(pt.px - smokeR - Math.round(rx * 0.35), pt.py - Math.round(progress * 14 * zoom) - smokeR, smokeR * 2, smokeR * 2);
      ctx.fillRect(pt.px + Math.round(rx * 0.25), pt.py - Math.round(progress * 11 * zoom) - smokeR, smokeR * 2, smokeR * 2);
    }
    // White-hot inner fireball core
    const coreR = Math.max(2, Math.round((1 - progress) * 11 * zoom));
    fillPixelRect(ctx, pt.px - coreR, pt.py - coreR - Math.round(progress * 4 * zoom), coreR * 2, coreR * 2, '#f97316', '#dc2626');
    const hotR = Math.max(1, Math.round(coreR * 0.55));
    fillPixelRect(ctx, pt.px - hotR, pt.py - hotR - Math.round(progress * 4 * zoom), hotR * 2, hotR * 2, '#fef9c3');
    ctx.restore();
  }

  // 5g. Snappy 4-Point Combat Impact Star-Flashes & Sonic Waves
  if (impactFlashes.length > 0) {
    drawImpactFlashes2D(ctx, impactFlashes, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
  }

  // 6. Color-Batched & Frustum-Culled 2D Pixel VFX Particles (Blood, Sparks, Dust, Smoke, Leaves)
  for (const arr of particleColorBuckets.values()) arr.length = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.life <= 0) continue;
    const dx = p.x - camX;
    const dz = p.z - camZ;
    const px = Math.round(halfBufW + (dx - dz) * halfWExact);
    const py = Math.round(halfBufH + (dx + dz) * halfHExact - p.y * ISO_HEIGHT_SCALE * zoom);
    if (px < -8 || px > bufferW + 8 || py < -8 || py > bufferH + 8) continue;
    const sz = Math.max(1, Math.round(p.size * zoom));
    pushRect4(particleColorBuckets, p.color, px, py, sz, sz);
  }
  for (const [color, rects] of particleColorBuckets) {
    if (rects.length === 0) continue;
    ctx.beginPath();
    for (let i = 0; i < rects.length; i += 4) {
      ctx.rect(rects[i], rects[i + 1], rects[i + 2], rects[i + 3]);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  // 7. Floating 2D Pixel Combat Damage Numbers & Level-Up Popups
  for (const ft of floatingTexts) {
    if (ft.life <= 0) continue;
    const pt = worldToIsoPixel(ft.x, ft.y, ft.z, camX, camZ, bufferW, bufferH, zoom);
    const isBig =
      ft.text.includes('HEADSHOT') ||
      ft.text.includes('CRIT') ||
      ft.text.includes('LEVEL UP') ||
      ft.text.includes('STAGE');
    ctx.font = isBig
      ? '900 10px "JetBrains Mono", monospace'
      : 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c0a';
    ctx.fillText(ft.text, pt.px + 1, pt.py + 1);
    ctx.fillText(ft.text, pt.px - 1, pt.py);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pt.px, pt.py);
  }

  // 8. 2D Pixel Aim Crosshair Reticle (Desktop Mouse Only — Hidden on Mobile Touch)
  if (sim.gameState === 'playing' && !sim.isTouchDevice) {
    const aimPt = worldToIsoPixel(pointerWorldX, 0.8, pointerWorldZ, camX, camZ, bufferW, bufferH, zoom);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(aimPt.px - 4, aimPt.py, 3, 1);
    ctx.fillRect(aimPt.px + 2, aimPt.py, 3, 1);
    ctx.fillRect(aimPt.px, aimPt.py - 4, 1, 3);
    ctx.fillRect(aimPt.px, aimPt.py + 2, 1, 3);
  }

  // 8b. Interactive Tutorial Pulsing Ground Beacon Ring (Guides player to world targets)
  if (sim.gameState === 'playing' && sim.tutorialSpotlightWorld) {
    const tb = sim.tutorialSpotlightWorld;
    const tbPt = worldToIsoPixel(tb.x, 0.08, tb.z, camX, camZ, bufferW, bufferH, zoom);
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
    const rx = Math.round((13 + pulse * 4) * zoom);
    const ry = Math.round((6.5 + pulse * 2) * zoom);
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${(0.65 + pulse * 0.35).toFixed(2)})`;
    ctx.lineWidth = Math.max(1, Math.round(1.5 * zoom));
    ctx.beginPath();
    ctx.ellipse(tbPt.px, tbPt.py, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating directional chevron above world beacon
    const chevY = tbPt.py - Math.round((18 + pulse * 4) * zoom);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(tbPt.px, chevY + 4);
    ctx.lineTo(tbPt.px - 4, chevY - 2);
    ctx.lineTo(tbPt.px + 4, chevY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 9. Project Zomboid 2D Day/Night Ambient Lighting, Base Floodlights & Flashlight Vision Cone
  const isNight = sim.timeOfDay < 5.5 || sim.timeOfDay > 18.5;
  const isDuskOrDawn =
    (sim.timeOfDay >= 5.5 && sim.timeOfDay < 7.0) ||
    (sim.timeOfDay >= 17.0 && sim.timeOfDay <= 18.5);

  if (isNight || isDuskOrDawn) {
    ctx.fillStyle = isNight ? 'rgba(5, 9, 18, 0.56)' : 'rgba(120, 53, 15, 0.22)';
    ctx.fillRect(0, 0, bufferW, bufferH);

    // Warm Powered Base Floodlights when Base Generator is running (cached glow stamp!)
    if (sim.baseGenerator?.isRunning) {
      const gPt = worldToIsoPixel(
        sim.baseGenerator.x,
        0.5,
        sim.baseGenerator.z,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
      const genStamp = getCachedRadialGlowStamp('generator');
      if (genStamp) {
        const glowD = Math.round(270 * zoom);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(genStamp, Math.round(gPt.px - glowD * 0.5), Math.round(gPt.py - glowD * 0.5), glowD, glowD);
        ctx.restore();
      }
    }
    // Vehicle Headlights & Powered Base Searchlights at Dusk/Night
    drawNightLightsOverlay2D(
      ctx,
      sim.vehicles,
      sim.structures,
      Boolean(sim.baseGenerator?.isRunning),
      true,
      now,
      worldToIsoPixel,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );
  }

  if (sim.flashlightOn && sim.gameState === 'playing' && (sim.flashlightBattery ?? 100) > 0) {
    const playerPt = worldToIsoPixel(sim.playerX, 0.9, sim.playerZ, camX, camZ, bufferW, bufferH, zoom);
    const rangeMult = sim.perkModifiers?.flashlightRangeMult || 1.0;
    const beamTargetPt = worldToIsoPixel(
      sim.playerX + Math.sin(sim.playerRotation) * 10 * rangeMult,
      0.5,
      sim.playerZ + Math.cos(sim.playerRotation) * 10 * rangeMult,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );
    const beamAngle = Math.atan2(beamTargetPt.py - playerPt.py, beamTargetPt.px - playerPt.px);
    const beamLen = 96 * zoom * rangeMult;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const coneGrad = ctx.createRadialGradient(
      playerPt.px,
      playerPt.py,
      4,
      playerPt.px,
      playerPt.py,
      beamLen
    );
    coneGrad.addColorStop(0, isNight ? 'rgba(254, 249, 195, 0.42)' : 'rgba(254, 249, 195, 0.22)');
    coneGrad.addColorStop(0.55, isNight ? 'rgba(254, 240, 138, 0.22)' : 'rgba(254, 240, 138, 0.10)');
    coneGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.beginPath();
    ctx.moveTo(playerPt.px, playerPt.py);
    ctx.arc(playerPt.px, playerPt.py, beamLen, beamAngle - 0.4, beamAngle + 0.4);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    // Subtle personal lantern rim around survivor at night
    if (isNight) {
      const auraR = Math.round(34 * zoom);
      const auraGrad = ctx.createRadialGradient(playerPt.px, playerPt.py, 2, playerPt.px, playerPt.py, auraR);
      auraGrad.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
      auraGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(playerPt.px, playerPt.py, auraR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Ambient Living Atmosphere: Localized Thin Fog Wisps in Quarantine/Riverside/Forest/Night + Fireflies & Dust Motes
  const activeLoc = getLocationAt(camX, camZ);
  const hasLocalizedFog =
    activeLoc.id === 'hospital' ||
    activeLoc.id === 'riverside_farmland' ||
    activeLoc.id === 'forest' ||
    isNight ||
    isDuskOrDawn ||
    sim.gameState === 'title';

  if (hasLocalizedFog) {
    const fogTint =
      activeLoc.id === 'hospital'
        ? 'rgba(167, 243, 208, 0.065)'
        : activeLoc.id === 'riverside_farmland'
        ? 'rgba(186, 230, 253, 0.06)'
        : 'rgba(203, 213, 225, 0.055)';
    const tFog = now * 0.00028;
    ctx.save();
    ctx.fillStyle = fogTint;
    for (let fi = 0; fi < 5; fi++) {
      const fx = Math.round(((fi * 173 + tFog * (55 + fi * 14)) % (bufferW + 180)) - 90);
      const fy = Math.round(((fi * 89 + Math.sin(tFog * 3 + fi) * 24) % bufferH));
      const fw = Math.round((110 + (fi % 3) * 45) * zoom);
      const fh = Math.round((18 + (fi % 2) * 10) * zoom);
      ctx.fillRect(fx, fy, fw, fh);
      ctx.fillRect(fx + Math.round(fw * 0.15), fy - Math.round(fh * 0.35), Math.round(fw * 0.7), Math.round(fh * 0.5));
    }
    ctx.restore();
  }

  if (sim.weather !== 'Badai') {
    const moteCount = isNight ? 20 : 14;
    const tSec = now * 0.001;
    ctx.save();
    for (let m = 0; m < moteCount; m++) {
      const mx = ((m * 97 + Math.sin(tSec * 0.7 + m * 1.3) * 28 + tSec * (isNight ? 4 : 11)) % bufferW + bufferW) % bufferW;
      const my = ((m * 61 + Math.cos(tSec * 0.9 + m * 1.7) * 18 + tSec * (isNight ? 0 : 4.5)) % bufferH + bufferH) % bufferH;
      const blink = 0.35 + 0.65 * Math.abs(Math.sin(tSec * (isNight ? 2.6 : 1.1) + m));
      ctx.globalAlpha = isNight ? blink * 0.85 : blink * 0.34;
      ctx.fillStyle = isNight ? (m % 2 === 0 ? '#fde047' : '#86efac') : '#fef9c3';
      ctx.fillRect(Math.round(mx), Math.round(my), isNight ? 2 : 1, isNight ? 2 : 1);
    }

    // Gentle wind-drifting tropical leaves (adds living motion across the whole world!)
    if (!isNight) {
      for (let li = 0; li < 6; li++) {
        const lx = ((li * 163 + tSec * (24 + li * 4) + Math.sin(tSec * 1.5 + li) * 16) % (bufferW + 40) + bufferW + 40) % (bufferW + 40) - 20;
        const ly = ((li * 87 + tSec * (11 + (li % 3) * 3) + Math.cos(tSec * 2.1 + li * 1.7) * 10) % (bufferH + 30) + bufferH + 30) % (bufferH + 30) - 15;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(Math.sin(tSec * 2.4 + li * 2) * 0.9);
        ctx.globalAlpha = 0.58;
        ctx.fillStyle = li % 3 === 0 ? '#84cc16' : li % 3 === 1 ? '#4ade80' : '#d97706';
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.8, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Subtle diagonal warm sunlight shafts during clear daytime (gives lush depth & stops flat look!)
  if (sim.weather === 'Cerah' && !isNight) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayAlpha = activeArtStyle === 'watercolor' ? 0.065 : activeArtStyle === 'style_3d' ? 0.075 : 0.045;
    const drift = Math.sin(now * 0.0003) * 18;
    const rayGrad = ctx.createLinearGradient(0, 0, bufferW * 0.65, bufferH * 0.85);
    rayGrad.addColorStop(0, `rgba(255, 248, 212, ${rayAlpha})`);
    rayGrad.addColorStop(1, 'rgba(255, 248, 212, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(bufferW * 0.05 + drift, 0);
    ctx.lineTo(bufferW * 0.28 + drift, 0);
    ctx.lineTo(bufferW * 0.52 + drift, bufferH);
    ctx.lineTo(bufferW * 0.24 + drift, bufferH);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bufferW * 0.56 - drift * 0.5, 0);
    ctx.lineTo(bufferW * 0.74 - drift * 0.5, 0);
    ctx.lineTo(bufferW * 0.94 - drift * 0.5, bufferH);
    ctx.lineTo(bufferW * 0.72 - drift * 0.5, bufferH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 11. Art-Style Atmospheric Post-Processing Pass (32-Bit Clean, Watercolor Paper, Anime Rim, Style 3D Sunbeams, or Retro Scanlines)
  const pixelMeta = getPixelResolutionMeta(activeResMode);
  if (activeArtStyle === 'watercolor') {
    ctx.save();
    const wcGrad = ctx.createLinearGradient(0, 0, bufferW, bufferH);
    wcGrad.addColorStop(0, 'rgba(255, 245, 214, 0.14)');
    wcGrad.addColorStop(0.55, 'rgba(255, 250, 240, 0.04)');
    wcGrad.addColorStop(1, 'rgba(42, 36, 78, 0.16)');
    ctx.fillStyle = wcGrad;
    ctx.fillRect(0, 0, bufferW, bufferH);

    const paperCanvas = getWatercolorPaperOverlay();
    if (paperCanvas) {
      const paperPat = ctx.createPattern(paperCanvas, 'repeat');
      if (paperPat) {
        ctx.globalAlpha = 0.09;
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = paperPat;
        ctx.fillRect(0, 0, bufferW, bufferH);
      }
    }
    ctx.restore();
  } else if (activeArtStyle === 'style_3d') {
    // Volumetric 3D diagonal warm sunlight + subtle depth vignette
    ctx.save();
    const sunGrad = ctx.createRadialGradient(bufferW * 0.18, bufferH * 0.14, 20, bufferW * 0.5, bufferH * 0.5, Math.max(bufferW, bufferH) * 0.88);
    sunGrad.addColorStop(0, 'rgba(255, 248, 224, 0.14)');
    sunGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
    sunGrad.addColorStop(1, 'rgba(8, 12, 24, 0.22)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, bufferW, bufferH);
    ctx.restore();
  } else if (activeArtStyle === 'anime') {
    // Subtle crisp anime daylight rim wash
    ctx.save();
    const anGrad = ctx.createLinearGradient(0, 0, bufferW, bufferH);
    anGrad.addColorStop(0, 'rgba(186, 230, 253, 0.08)');
    anGrad.addColorStop(1, 'rgba(30, 27, 75, 0.10)');
    ctx.fillStyle = anGrad;
    ctx.fillRect(0, 0, bufferW, bufferH);
    ctx.restore();
  } else if (pixelMeta.scanlines) {
    ctx.beginPath();
    for (let sy = 0; sy < bufferH; sy += 2) {
      ctx.rect(0, sy, bufferW, 1);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fill();
  }
}
