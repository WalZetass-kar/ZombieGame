import {
  CharacterAccessoryStyle,
  CharacterAppearance,
  CharacterArmorCosmetic,
  CharacterBackpackStyle,
  CharacterFaceStyle,
  CharacterHairStyle,
  CharacterJacketStyle,
  CharacterPantsStyle,
  CharacterShoesStyle,
  CharacterTopStyle,
  CompassDirection8,
  PlayerAnimationState,
} from './types';

export interface CharacterSpriteOptions {
  isZombie: boolean;
  isPlayer?: boolean;
  isNpc?: boolean;
  gender?: 'Pria' | 'Wanita';
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor?: string;
  hairColor: string;
  hairStyle?: CharacterHairStyle;
  faceStyle?: CharacterFaceStyle;
  topStyle?: CharacterTopStyle;
  jacketStyle?: CharacterJacketStyle;
  jacketColor?: string;
  pantsStyle?: CharacterPantsStyle;
  shoesStyle?: CharacterShoesStyle;
  backpackStyle?: CharacterBackpackStyle;
  backpackColor?: string;
  accessory?: CharacterAccessoryStyle | string;
  armorStyle?: CharacterArmorCosmetic;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  hasBackpack?: boolean;
  compassDir: CompassDirection8;
  animState: PlayerAnimationState | string;
  walkPhase: number;
  animProgress?: number; // 0..1 for one-shot anims (attack, shoot, gather, hurt)
  isCrouching?: boolean;
  equippedWeaponCode?: string;
  zombieVariant?: string;
  zombieArchetype?: string;
  hitFlash?: boolean;
  isDead?: boolean;
  deathProgress?: number;
  isDodging?: boolean;
  npcRole?: string;
  appearance?: Partial<CharacterAppearance>;
}

// ============================================================================
// TRUE PIXEL-ART RASTER BUFFER (52x56 logical pixels, zero GC allocation)
// ============================================================================
const GRID_W = 52;
const GRID_H = 56;
const CX = 26;
const FOOT_Y = 50;

// Packed ABGR Uint32 pixel buffer (little-endian Canvas ImageData)
const pixelBuf = new Uint32Array(GRID_W * GRID_H);
const maskBuf = new Uint8Array(GRID_W * GRID_H); // 1 = body/gear (gets outline), 2 = fx/shadow (no outline)

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;
let scratchImgData: ImageData | null = null;

function ensureScratchCanvas(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = GRID_W;
    scratchCanvas.height = GRID_H;
    scratchCtx = scratchCanvas.getContext('2d');
    if (scratchCtx) {
      scratchCtx.imageSmoothingEnabled = false;
      scratchImgData = scratchCtx.createImageData(GRID_W, GRID_H);
    }
  }
  return scratchCtx;
}

interface ColorRamp {
  hi: number;
  base: number;
  sh: number;
  deep: number;
}

const colorCache = new Map<string, ColorRamp>();

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function packRGBA(r: number, g: number, b: number, a = 255): number {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

function parseHexRGB(hex: string): [number, number, number] {
  const clean = (hex || '#555555').replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 90,
      parseInt(clean[1] + clean[1], 16) || 90,
      parseInt(clean[2] + clean[2], 16) || 90,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [100, 100, 100];
}

function getRamp(hex: string): ColorRamp {
  const key = hex || '#666666';
  const cached = colorCache.get(key);
  if (cached) return cached;
  const [r, g, b] = parseHexRGB(key);
  // Warm highlight (slight hue shift toward sunlight) and cool shadow (slight hue shift toward slate)
  const ramp: ColorRamp = {
    hi: packRGBA(clampByte(r * 1.2 + 16), clampByte(g * 1.18 + 13), clampByte(b * 1.12 + 8)),
    base: packRGBA(r, g, b),
    sh: packRGBA(clampByte(r * 0.74 - 5), clampByte(g * 0.74 - 4), clampByte(b * 0.79)),
    deep: packRGBA(clampByte(r * 0.5 - 8), clampByte(g * 0.51 - 7), clampByte(b * 0.56 - 2)),
  };
  if (colorCache.size > 256) colorCache.clear();
  colorCache.set(key, ramp);
  return ramp;
}

const OUTLINE_COL = packRGBA(11, 13, 12, 255);
const SHADOW_COL = packRGBA(6, 9, 8, 125);
const BLOOD_COL = packRGBA(138, 24, 24, 235);
const BLOOD_DARK = packRGBA(90, 14, 14, 220);
const WHITE_COL = packRGBA(244, 244, 242, 255);
const EYE_PUPIL = packRGBA(18, 20, 22, 255);
const ZOMBIE_EYE = packRGBA(239, 68, 68, 255);
const ZOMBIE_EYE_GLOW = packRGBA(252, 165, 165, 255);
const METAL_HI = packRGBA(226, 232, 240, 255);
const METAL_MID = packRGBA(148, 163, 184, 255);
const METAL_DARK = packRGBA(63, 72, 82, 255);
const WOOD_HI = packRGBA(168, 114, 62, 255);
const WOOD_MID = packRGBA(120, 74, 34, 255);
const WOOD_DARK = packRGBA(72, 42, 18, 255);
const BELT_DARK = packRGBA(30, 25, 22, 255);
const BUCKLE_COL = packRGBA(202, 162, 74, 255);

function px(x: number, y: number, col: number, maskVal = 1): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 1 || ix >= GRID_W - 1 || iy < 1 || iy >= GRID_H - 1) return;
  const idx = iy * GRID_W + ix;
  pixelBuf[idx] = col;
  maskBuf[idx] = maskVal;
}

function pxFx(x: number, y: number, col: number): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) return;
  const idx = iy * GRID_W + ix;
  pixelBuf[idx] = col;
  if (maskBuf[idx] === 0) maskBuf[idx] = 2;
}

function hSpan(
  y: number,
  x0: number,
  x1: number,
  ramp: ColorRamp,
  lightDir: number,
  creaseRight = true
): void {
  const iy = Math.round(y);
  const sx = Math.round(Math.min(x0, x1));
  const ex = Math.round(Math.max(x0, x1));
  const len = ex - sx + 1;
  for (let x = sx; x <= ex; x++) {
    let col = ramp.base;
    if (len >= 3) {
      if (lightDir <= 0) {
        if (x === sx) col = ramp.hi;
        else if (x === ex && creaseRight) col = ramp.sh;
      } else {
        if (x === ex) col = ramp.hi;
        else if (x === sx && creaseRight) col = ramp.sh;
      }
    }
    px(x, iy, col, 1);
  }
}

/**
 * Draws an anatomical tapered limb segment (e.g., thigh, calf, upper arm, forearm)
 * with directional cylindrical 3-tone shading so limbs look organic, never rectangular.
 */
function drawLimbSegment(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r0: number,
  r1: number,
  ramp: ColorRamp,
  lightDir: number,
  maskVal = 1
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(2, Math.ceil(Math.hypot(dx, dy) * 2.2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    const rad = r0 + (r1 - r0) * t;
    const rCeil = Math.ceil(rad);
    for (let oy = -rCeil; oy <= rCeil; oy++) {
      for (let ox = -rCeil; ox <= rCeil; ox++) {
        if (ox * ox + oy * oy <= rad * rad + 0.18) {
          let col = ramp.base;
          if (ox * lightDir > 0.35 || oy < -0.55) col = ramp.hi;
          else if (ox * lightDir < -0.35 || oy > 0.65) col = ramp.sh;
          px(cx + ox, cy + oy, col, maskVal);
        }
      }
    }
  }
}

function drawPixelLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  col: number,
  maskVal = 1
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, col, maskVal);
  }
}

function drawGroundShadow(cx: number, cy: number, rx: number, ry: number): void {
  for (let oy = -Math.ceil(ry); oy <= Math.ceil(ry); oy++) {
    for (let ox = -Math.ceil(rx); ox <= Math.ceil(rx); ox++) {
      const d = (ox * ox) / (rx * rx) + (oy * oy) / (ry * ry);
      if (d <= 1.0) {
        pxFx(cx + ox, cy + oy, SHADOW_COL);
      }
    }
  }
}

/**
 * Generates a crisp 1px dark silhouette outline around all body/gear pixels (mask === 1)
 * so the sprite reads with unmistakable pixel-art clarity against any terrain without
 * ugly box borders cutting between body parts.
 */
function applyPixelOutline(): void {
  for (let y = 1; y < GRID_H - 1; y++) {
    const row = y * GRID_W;
    for (let x = 1; x < GRID_W - 1; x++) {
      const idx = row + x;
      if (maskBuf[idx] === 1) continue;
      if (
        maskBuf[idx - 1] === 1 ||
        maskBuf[idx + 1] === 1 ||
        maskBuf[idx - GRID_W] === 1 ||
        maskBuf[idx + GRID_W] === 1
      ) {
        pixelBuf[idx] = OUTLINE_COL;
      }
    }
  }
}

type ViewOrientation = 'front' | 'front_34' | 'side' | 'back_34' | 'back';

function getOrientation(dir: CompassDirection8): { view: ViewOrientation; flipX: number } {
  switch (dir) {
    case 'S':
      return { view: 'front', flipX: 1 };
    case 'SE':
      return { view: 'front_34', flipX: 1 };
    case 'SW':
      return { view: 'front_34', flipX: -1 };
    case 'E':
      return { view: 'side', flipX: 1 };
    case 'W':
      return { view: 'side', flipX: -1 };
    case 'NE':
      return { view: 'back_34', flipX: 1 };
    case 'NW':
      return { view: 'back_34', flipX: -1 };
    case 'N':
    default:
      return { view: 'back', flipX: 1 };
  }
}

/**
 * Draws the anatomical horizontal downed/dead character on the ground.
 */
function rasterizeDeathPose(
  dp: number,
  skinR: ColorRamp,
  shirtR: ColorRamp,
  pantsR: ColorRamp,
  shoesR: ColorRamp,
  hairR: ColorRamp,
  flipX: number
): void {
  // Expanding blood pool
  const poolRx = 6 + dp * 11;
  const poolRy = 2.2 + dp * 2.6;
  for (let oy = -Math.ceil(poolRy); oy <= Math.ceil(poolRy); oy++) {
    for (let ox = -Math.ceil(poolRx); ox <= Math.ceil(poolRx); ox++) {
      const d = (ox * ox) / (poolRx * poolRx) + (oy * oy) / (poolRy * poolRy);
      if (d <= 1.0) {
        pxFx(CX + ox, FOOT_Y - 1 + oy, d < 0.55 ? BLOOD_COL : BLOOD_DARK);
      }
    }
  }

  const lift = (1 - dp) * 14;
  const f = flipX;
  // Legs & boots lying splayed
  drawLimbSegment(CX - 11 * f, FOOT_Y - 2 - lift * 0.15, CX - 5 * f, FOOT_Y - 4 - lift * 0.35, 1.8, 2.2, pantsR, -f);
  drawLimbSegment(CX - 10 * f, FOOT_Y - 0.5 - lift * 0.1, CX - 4 * f, FOOT_Y - 2.5 - lift * 0.3, 1.7, 2.1, pantsR, -f);
  drawLimbSegment(CX - 13 * f, FOOT_Y - 2 - lift * 0.12, CX - 11 * f, FOOT_Y - 2 - lift * 0.15, 1.5, 1.6, shoesR, -f);
  drawLimbSegment(CX - 12 * f, FOOT_Y - 0.5 - lift * 0.08, CX - 10 * f, FOOT_Y - 0.5 - lift * 0.1, 1.5, 1.6, shoesR, -f);

  // Torso horizontal
  drawLimbSegment(CX - 4 * f, FOOT_Y - 3.5 - lift * 0.45, CX + 5 * f, FOOT_Y - 4.5 - lift * 0.72, 3.0, 3.3, shirtR, -f);
  // Splayed arm
  drawLimbSegment(CX + 2 * f, FOOT_Y - 4 - lift * 0.65, CX + 6 * f, FOOT_Y + 0.5 - lift * 0.45, 1.5, 1.3, shirtR, -f);
  px(CX + 7 * f, FOOT_Y + 1 - lift * 0.4, skinR.base);
  // Head & hair
  drawLimbSegment(CX + 8.5 * f, FOOT_Y - 4.5 - lift * 0.92, CX + 10.5 * f, FOOT_Y - 4.5 - lift, 2.8, 2.6, skinR, -f);
  drawLimbSegment(CX + 10 * f, FOOT_Y - 6.2 - lift * 0.96, CX + 11.5 * f, FOOT_Y - 5.2 - lift, 1.8, 1.6, hairR, -f);
}

function isRangedWeaponCode(weaponCode: string): boolean {
  const wep = (weaponCode || '').toLowerCase();
  return (
    wep.includes('pistol') ||
    wep.includes('smg') ||
    wep.includes('shotgun') ||
    wep.includes('senapan') ||
    wep.includes('rifle') ||
    wep.includes('sniper') ||
    wep.includes('plasma') ||
    wep.includes('busur')
  );
}

/**
 * Draws detailed held pixel-art weapon at the character's hand position.
 * Distinct silhouettes for ALL 19 weapons: Pistol, SMG, Shotgun, Assault Rifle, Sniper,
 * Plasma Rifle, Composite Bow, Katana, Spear, Sledgehammer, Axe, Knife, Club, Wrench, Parang.
 */
function rasterizeWeapon(
  weaponCode: string,
  handX: number,
  handY: number,
  flipX: number,
  isBack: boolean,
  isAttacking: boolean,
  isShooting: boolean,
  isGathering: boolean,
  swingPhase: number
): void {
  const wep = (weaponCode || 'parang_baja').toLowerCase();
  const f = flipX;
  const PLASMA_GLOW = packRGBA(56, 189, 248, 255);
  const PLASMA_CORE = packRGBA(224, 242, 254, 255);
  const GOLD_COL = packRGBA(234, 179, 8, 255);

  if (wep.includes('pistol')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 2.2 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Crisp tactical handgun grip + receiver + silver top slide
    px(gx, gy + 1, METAL_DARK);
    px(gx, gy + 2, METAL_DARK);
    px(gx + f, gy + 2, BELT_DARK); // trigger guard
    for (let i = 0; i <= 5; i++) {
      px(gx + i * f, gy - 1, i >= 1 ? METAL_HI : METAL_MID);
      px(gx + i * f, gy, i < 2 ? METAL_MID : METAL_DARK);
    }
    if (isShooting && swingPhase < 0.55) {
      const fx = gx + 7 * f;
      pxFx(fx, gy - 1, packRGBA(254, 240, 138, 255));
      pxFx(fx + f, gy - 1, packRGBA(250, 204, 21, 255));
      pxFx(fx + 2 * f, gy - 1, packRGBA(234, 88, 12, 230));
      pxFx(fx + f, gy - 2, packRGBA(251, 146, 60, 220));
      pxFx(fx + f, gy, packRGBA(251, 146, 60, 220));
    }
    return;
  }

  if (wep.includes('smg')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 1.8 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Compact SMG receiver + stock + curved extended mag + short barrel
    for (let i = -2; i <= 6; i++) {
      px(gx + i * f, gy, i % 2 === 0 ? METAL_DARK : METAL_MID);
      if (i >= 0 && i <= 4) px(gx + i * f, gy + 1, METAL_DARK);
    }
    // Extended curved magazine sticking down
    px(gx + 3 * f, gy + 2, METAL_DARK);
    px(gx + 3 * f, gy + 3, METAL_MID);
    px(gx + 4 * f, gy + 4, METAL_DARK);
    // Red-dot optic
    px(gx + 1 * f, gy - 1, METAL_HI);
    px(gx + 2 * f, gy - 1, packRGBA(239, 68, 68, 255));
    if (isShooting && swingPhase < 0.65) {
      const fx = gx + 8 * f;
      pxFx(fx, gy, packRGBA(254, 249, 195, 255));
      pxFx(fx + f, gy, packRGBA(250, 204, 21, 240));
      pxFx(fx + f, gy - 1, packRGBA(249, 115, 22, 210));
      pxFx(fx + f, gy + 1, packRGBA(249, 115, 22, 210));
    }
    return;
  }

  if (wep.includes('plasma')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 2.2 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Sci-fi heavy chassis + glowing cyan plasma coils
    for (let i = -3; i <= 8; i++) {
      px(gx + i * f, gy, METAL_DARK);
      if (i >= -1 && i <= 6) px(gx + i * f, gy + 1, METAL_MID);
      if (i >= 1 && i <= 5) px(gx + i * f, gy - 1, i % 2 === 0 ? PLASMA_GLOW : METAL_DARK);
    }
    px(gx + 3 * f, gy, PLASMA_CORE);
    px(gx + 5 * f, gy, PLASMA_GLOW);
    px(gx + 8 * f, gy, PLASMA_CORE);
    if (isShooting && swingPhase < 0.7) {
      const fx = gx + 10 * f;
      for (let d = 0; d < 5; d++) {
        pxFx(fx + d * f, gy, d < 2 ? PLASMA_CORE : PLASMA_GLOW);
      }
      pxFx(fx + f, gy - 1, PLASMA_GLOW);
      pxFx(fx + f, gy + 1, PLASMA_GLOW);
    }
    return;
  }

  if (wep.includes('sniper')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 3.0 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Heavy precision sniper stock + extra-long fluted barrel + elevated scope + bipod
    for (let i = -4; i <= 11; i++) {
      px(gx + i * f, gy, i > 6 ? METAL_HI : METAL_DARK);
      if (i <= 3) px(gx + i * f, gy + 1, i < 0 ? WOOD_DARK : METAL_MID);
    }
    // Elevated optical scope
    px(gx + 0 * f, gy - 2, METAL_DARK);
    px(gx + 1 * f, gy - 2, METAL_HI);
    px(gx + 2 * f, gy - 2, METAL_HI);
    px(gx + 3 * f, gy - 2, METAL_DARK);
    px(gx + 1 * f, gy - 1, METAL_MID);
    px(gx + 2 * f, gy - 1, METAL_MID);
    // Muzzle brake + front bipod
    px(gx + 12 * f, gy, METAL_DARK);
    px(gx + 8 * f, gy + 1, METAL_DARK);
    px(gx + 9 * f, gy + 2, METAL_DARK);
    if (isShooting && swingPhase < 0.65) {
      const fx = gx + 13 * f;
      for (let d = 0; d < 5; d++) {
        pxFx(fx + d * f, gy, d < 2 ? packRGBA(254, 249, 195, 255) : packRGBA(249, 115, 22, 230));
      }
      pxFx(fx + f, gy - 1, packRGBA(250, 204, 21, 240));
      pxFx(fx + f, gy + 1, packRGBA(250, 204, 21, 240));
    }
    return;
  }

  if (wep.includes('shotgun')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 2.8 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Thick tactical pump-action shotgun: wooden stock + chunky double-line barrel + pump grip
    for (let i = -3; i <= 0; i++) {
      px(gx + i * f, gy + 1, WOOD_MID);
      if (i <= -1) px(gx + i * f, gy + 2, WOOD_DARK);
    }
    for (let i = 0; i <= 8; i++) {
      px(gx + i * f, gy, METAL_DARK);
      px(gx + i * f, gy + 1, i >= 3 && i <= 6 ? WOOD_HI : METAL_MID); // pump handle
    }
    if (isShooting && swingPhase < 0.65) {
      const fx = gx + 10 * f;
      for (let d = 0; d < 4; d++) {
        pxFx(fx + d * f, gy, d < 2 ? packRGBA(254, 249, 195, 255) : packRGBA(234, 88, 12, 240));
        pxFx(fx + d * f, gy - Math.min(2, d), packRGBA(251, 146, 60, 210));
        pxFx(fx + d * f, gy + Math.min(2, d), packRGBA(251, 146, 60, 210));
      }
    }
    return;
  }

  if (wep.includes('senapan') || wep.includes('rifle')) {
    const recoil = isShooting ? Math.sin(swingPhase * Math.PI) * 2.4 : 0;
    const gx = handX - recoil * f;
    const gy = handY - 1;
    // Assault / Hunting Rifle: stock + curved magazine + optic rail + long barrel
    const isAssault = wep.includes('ss2') || wep.includes('serbu');
    for (let i = -3; i <= 0; i++) {
      px(gx + i * f, gy + 1, isAssault ? METAL_DARK : WOOD_MID);
      if (i <= -1) px(gx + i * f, gy + 2, isAssault ? BELT_DARK : WOOD_DARK);
    }
    for (let i = 0; i <= 9; i++) {
      px(gx + i * f, gy, i % 2 === 0 ? METAL_DARK : METAL_MID);
      if (i <= 5) px(gx + i * f, gy + 1, METAL_DARK);
    }
    if (isAssault) {
      px(gx + 2 * f, gy + 2, METAL_DARK);
      px(gx + 3 * f, gy + 3, METAL_MID);
    }
    px(gx + 1 * f, gy - 1, METAL_MID);
    px(gx + 2 * f, gy - 1, METAL_HI);
    px(gx + 3 * f, gy - 1, METAL_DARK);
    if (isShooting && swingPhase < 0.6) {
      const fx = gx + 11 * f;
      for (let d = 0; d < 4; d++) {
        pxFx(fx + d * f, gy, d < 2 ? packRGBA(254, 249, 195, 255) : packRGBA(234, 88, 12, 220));
      }
      pxFx(fx + f, gy - 1, packRGBA(250, 204, 21, 240));
      pxFx(fx + f, gy + 1, packRGBA(250, 204, 21, 240));
    }
    return;
  }

  if (wep.includes('busur')) {
    // Recurve Tactical Composite Bow + Bowstring + Notched Arrow
    const bx = handX + 2 * f;
    const by = handY - 1;
    drawPixelLine(bx - 1 * f, by - 5, bx + 1 * f, by - 2, WOOD_HI);
    drawPixelLine(bx + 1 * f, by - 2, bx + 1 * f, by + 2, METAL_DARK);
    drawPixelLine(bx + 1 * f, by + 2, bx - 1 * f, by + 5, WOOD_HI);
    // String
    const pull = isShooting ? Math.sin(swingPhase * Math.PI) * 2.5 : 0;
    drawPixelLine(bx - 1 * f, by - 5, bx - (1 + pull) * f, by, METAL_HI);
    drawPixelLine(bx - (1 + pull) * f, by, bx - 1 * f, by + 5, METAL_HI);
    // Arrow
    drawPixelLine(bx - (1 + pull) * f, by, bx + 5 * f, by, WOOD_MID);
    px(bx + 6 * f, by, METAL_HI);
    return;
  }

  // Melee weapons (Katana, Tombak, Kapak, Palu, Pisau, Tongkat, Perkakas, Parang)
  const isKatana = wep.includes('katana');
  const isSpear = wep.includes('tombak') || wep.includes('bambu');
  const isAxe = wep.includes('kapak');
  const isHammer = wep.includes('palu');
  const isKnife = wep.includes('pisau');
  const isClub = wep.includes('tongkat');
  const isWrench = wep.includes('perkakas');

  if (isAttacking || isGathering) {
    // Dynamic slash angle sweep
    const baseAngle = isGathering
      ? -1.4 + swingPhase * 2.2
      : -1.15 + swingPhase * 2.35;
    const len = isSpear ? 14 : isKatana ? 12 : isKnife ? 6 : 9;
    const dirA = f > 0 ? baseAngle : Math.PI - baseAngle;
    const tipX = handX + Math.cos(dirA) * len;
    const tipY = handY + Math.sin(dirA) * len;

    const midX = handX + Math.cos(dirA) * (len * 0.3);
    const midY = handY + Math.sin(dirA) * (len * 0.3);
    drawPixelLine(handX, handY, midX, midY, isKatana ? BELT_DARK : isSpear ? WOOD_HI : WOOD_MID);
    if (isKatana) {
      px(midX, midY, GOLD_COL);
      drawPixelLine(midX, midY, tipX, tipY, WHITE_COL);
    } else if (isClub) {
      drawPixelLine(midX, midY, tipX, tipY, WOOD_HI);
    } else {
      drawPixelLine(midX, midY, tipX, tipY, isSpear ? WOOD_HI : METAL_HI);
    }
    if (isAxe || isHammer || isWrench) {
      const pxPerp = -Math.sin(dirA) * (isHammer ? 2.8 : 2.2);
      const pyPerp = Math.cos(dirA) * (isHammer ? 2.8 : 2.2);
      drawPixelLine(tipX - pxPerp, tipY - pyPerp, tipX + pxPerp, tipY + pyPerp, isAxe ? METAL_HI : METAL_MID);
    }

    // Crisp pixel slash trail arc during peak melee strike
    if (isAttacking && swingPhase > 0.2 && swingPhase < 0.85) {
      const arcCol = isKatana ? PLASMA_CORE : packRGBA(254, 240, 138, 220);
      const arcCol2 = isKatana ? PLASMA_GLOW : packRGBA(226, 232, 240, 170);
      for (let k = -3; k <= 1; k++) {
        const a = dirA - k * 0.24 * f;
        const rx = handX + Math.cos(a) * (len + 1.5);
        const ry = handY + Math.sin(a) * (len + 1.5);
        pxFx(rx, ry, k === 0 ? arcCol : arcCol2);
      }
    }
    return;
  }

  // Idle / Walking carried pose
  const angleOffset = isBack ? -0.35 : 0.15;
  if (isKatana) {
    // Sleek long silver katana with wrapped black handle + golden tsuba guard
    px(handX, handY + 2, BELT_DARK);
    px(handX, handY + 1, BELT_DARK);
    px(handX + f, handY, GOLD_COL);
    drawPixelLine(handX + f, handY - 1, handX + 5 * f, handY - 11, WHITE_COL);
    drawPixelLine(handX + f, handY, handX + 4 * f, handY - 10, METAL_MID);
  } else if (isSpear) {
    drawPixelLine(handX - 2 * f, handY + 5, handX + 5 * f, handY - 9, wep.includes('besi') ? METAL_MID : WOOD_HI);
    px(handX + 5 * f, handY - 10, METAL_HI);
    px(handX + 6 * f, handY - 11, WHITE_COL);
    px(handX + 3 * f, handY - 5, packRGBA(185, 28, 28, 255));
  } else if (isAxe) {
    drawPixelLine(handX, handY + 2, handX + 2 * f, handY - 7, WOOD_MID);
    px(handX + 3 * f, handY - 7, METAL_HI);
    px(handX + 4 * f, handY - 6, METAL_HI);
    px(handX + 3 * f, handY - 5, METAL_MID);
  } else if (isHammer) {
    const isHeavy = wep.includes('godam') || wep.includes('brute');
    drawPixelLine(handX, handY + 2, handX + 2 * f, handY - (isHeavy ? 8 : 6), WOOD_MID);
    const hy = handY - (isHeavy ? 8 : 6);
    for (let h = -1; h <= (isHeavy ? 3 : 2); h++) {
      px(handX + (1 + h) * f, hy, METAL_MID);
      px(handX + (1 + h) * f, hy - 1, METAL_HI);
      if (isHeavy) px(handX + (1 + h) * f, hy + 1, METAL_DARK);
    }
  } else if (isKnife) {
    px(handX, handY + 1, WOOD_DARK);
    drawPixelLine(handX + f, handY, handX + 3 * f, handY - 3, METAL_HI);
  } else if (isClub) {
    drawPixelLine(handX, handY + 1, handX + 3 * f, handY - 7, WOOD_MID);
    px(handX + 3 * f, handY - 8, WOOD_HI);
    px(handX + 4 * f, handY - 7, WOOD_HI);
  } else if (isWrench) {
    drawPixelLine(handX, handY + 1, handX + 2 * f, handY - 6, METAL_MID);
    px(handX + 1 * f, handY - 7, METAL_HI);
    px(handX + 3 * f, handY - 7, METAL_HI);
  } else {
    // Classic curved Indonesian Parang machete
    px(handX, handY + 1, WOOD_DARK);
    px(handX, handY, WOOD_MID);
    px(handX + f * angleOffset, handY - 1, METAL_DARK);
    for (let b = 2; b <= 7; b++) {
      const curve = b >= 5 ? f * 1 : 0;
      px(handX + f + curve, handY - b, b >= 6 ? METAL_HI : METAL_MID);
      if (b >= 4 && b <= 6) {
        px(handX + f * 2 + curve, handY - b, METAL_HI);
      }
    }
  }
}

/**
 * Draws the backpack either behind the torso (front/side views) or prominently on the back (back view).
 */
function rasterizeBackpack(
  style: CharacterBackpackStyle,
  packRamp: ColorRamp,
  cx: number,
  torsoTop: number,
  view: ViewOrientation,
  flipX: number,
  isMilitaryEquipped: boolean
): void {
  const effectiveStyle: CharacterBackpackStyle =
    style === 'Tanpa Tas' && isMilitaryEquipped ? 'Ransel Taktis' : style;
  if (effectiveStyle === 'Tanpa Tas') return;

  const isBack = view === 'back' || view === 'back_34';
  const isSide = view === 'side';
  const isMed = effectiveStyle === 'Tas Medis';
  const isTac = effectiveStyle === 'Ransel Taktis';
  const packH = isTac ? 10 : 8;
  const packW = isBack ? (isTac ? 9 : 7) : isSide ? (isTac ? 5 : 4) : (isTac ? 4 : 3);
  const offsetX = isBack ? (view === 'back_34' ? -flipX * 1.5 : 0) : -flipX * (isSide ? 4.5 : 5.2);
  const bx = cx + offsetX;
  const by = torsoTop + 1;

  for (let y = 0; y < packH; y++) {
    const hw = packW / 2 - (y === 0 || y === packH - 1 ? 0.6 : 0);
    hSpan(by + y, bx - hw, bx + hw, packRamp, -flipX);
  }
  // Top flap seam & sleeping roll for tactical pack
  if (isTac) {
    hSpan(by - 1, bx - packW / 2 + 1, bx + packW / 2 - 1, getRamp('#364132'), -flipX);
    if (isBack) {
      px(bx - 2, by + 3, BUCKLE_COL);
      px(bx + 2, by + 3, BUCKLE_COL);
      // Lower MOLLE pouch
      hSpan(by + packH - 3, bx - 3, bx + 3, packRamp, flipX);
    }
  }
  if (isMed && isBack) {
    // Crisp white medical patch + red cross
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        px(bx + dx, by + 4 + dy, dx === 0 || dy === 0 ? WHITE_COL : packRamp.base);
      }
    }
  }
}

/**
 * Renders an anatomically proportioned 2D Isometric Pixel Art Human Survivor, NPC, or Zombie.
 * Uses a true 52x56 pixel-art rasterizer with sculpted cranium/jaw/ears, shaded neck,
 * sloped shoulders, tapered chest & waist, articulated 2-segment arms & legs, layered
 * clothing/jackets/armor/backpacks/weapons, and a single crisp 1px silhouette outline.
 */
export function drawAnatomicalPixelCharacter(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: CharacterSpriteOptions
): void {
  const sCtx = ensureScratchCanvas();
  if (!sCtx || !scratchCanvas || !scratchImgData) return;

  pixelBuf.fill(0);
  maskBuf.fill(0);

  const app = opts.appearance || {};
  const gender = opts.gender || app.gender || 'Pria';
  const hairStyle: CharacterHairStyle = opts.hairStyle || app.hairStyle || 'Cepak Taktis';
  const faceStyle: CharacterFaceStyle = opts.faceStyle || app.faceStyle || 'Tegas';
  const topStyle: CharacterTopStyle = opts.topStyle || app.topStyle || 'Kaos Lapangan';
  const jacketStyle: CharacterJacketStyle = opts.jacketStyle || app.jacketStyle || (opts.isPlayer ? 'Jaket Parka' : 'Tanpa Jaket');
  const jacketColor = opts.jacketColor || app.jacketColor || '#323a30';
  const pantsStyle: CharacterPantsStyle = opts.pantsStyle || app.pantsStyle || 'Celana Kargo';
  const shoesStyle: CharacterShoesStyle = opts.shoesStyle || app.shoesStyle || 'Boots Tempur';
  const shoesColor = opts.shoesColor || app.shoesColor || '#1c1917';
  const backpackStyle: CharacterBackpackStyle =
    opts.backpackStyle || app.backpackStyle || (opts.hasBackpack ? 'Ransel Taktis' : 'Tanpa Tas');
  const backpackColor = opts.backpackColor || app.backpackColor || '#4c3e2c';
  const accessory = (opts.accessory ?? app.accessory ?? 'Tanpa Aksesori') as CharacterAccessoryStyle;
  const armorCosmetic: CharacterArmorCosmetic = opts.armorStyle || app.armorStyle || 'Otomatis';

  const { view, flipX } = getOrientation(opts.compassDir || 'SE');
  const isBack = view === 'back' || view === 'back_34';
  const isSide = view === 'side';
  const isTanker =
    opts.zombieArchetype === 'tanker' ||
    opts.zombieArchetype === 'tank' ||
    opts.zombieArchetype === 'brute' ||
    opts.zombieArchetype === 'boss';

  // Color ramps (with crisp hit flash tinting)
  const skinR = getRamp(opts.hitFlash ? '#ffe4e6' : opts.skinColor || '#c68642');
  const shirtR = getRamp(opts.hitFlash ? '#fca5a5' : opts.shirtColor || '#7f1d1d');
  const jacketR = getRamp(opts.hitFlash ? '#fecaca' : jacketColor);
  const pantsR = getRamp(opts.hitFlash ? '#fecaca' : opts.pantsColor || '#1e293b');
  const shoesR = getRamp(opts.hitFlash ? '#e2e8f0' : shoesColor);
  const hairR = getRamp(opts.hairColor || '#1c1917');
  const packR = getRamp(backpackColor || '#4c3e2c');
  const armorR = getRamp('#334155');
  const helmetR = getRamp('#364a2b');

  // 1. Ground Shadow
  drawGroundShadow(CX, FOOT_Y + 1, isTanker ? 10 : 7.5, isTanker ? 3.2 : 2.5);

  // 2. Death / Downed Horizontal Anatomical Corpse
  if (opts.isDead || opts.animState === 'Death') {
    const dp = typeof opts.deathProgress === 'number' ? Math.max(0, Math.min(1, opts.deathProgress)) : 1;
    rasterizeDeathPose(dp, skinR, shirtR, pantsR, shoesR, hairR, flipX);
    applyPixelOutline();
    stampBuffer(ctx, footX, footY, scale, opts.isDodging);
    return;
  }

  // 3. Crawler Zombie Special Pose
  if (opts.zombieArchetype === 'crawler') {
    const crawl = Math.sin(opts.walkPhase) * 2.2;
    drawLimbSegment(CX - 7 * flipX, FOOT_Y - 2, CX - 1 * flipX, FOOT_Y - 3, 2.0, 2.5, pantsR, -flipX);
    drawLimbSegment(CX - 1 * flipX, FOOT_Y - 3.5, CX + 5 * flipX, FOOT_Y - 5, 2.8, 3.0, shirtR, -flipX);
    drawLimbSegment(CX + 7 * flipX, FOOT_Y - 7, CX + 9 * flipX, FOOT_Y - 7, 2.7, 2.5, skinR, -flipX);
    drawLimbSegment(CX + 5 * flipX, FOOT_Y - 4, CX + (10 + crawl) * flipX, FOOT_Y - 1.5, 1.4, 1.2, skinR, -flipX);
    px(CX + 9 * flipX, FOOT_Y - 7, ZOMBIE_EYE);
    applyPixelOutline();
    stampBuffer(ctx, footX, footY, scale, false);
    return;
  }

  // 4. Animation State Kinematics (Real Biomechanics across all 24 Character & Zombie states!)
  const st = opts.animState || 'Idle';
  const isRunning = st === 'Running' || st === 'Sprinting' || st === 'Chasing' || st === 'Fleeing' || st === 'Dodging';
  const isWalking =
    st === 'Walking' || st === 'Crouch walking' || st === 'Carrying items' || st === 'Patrolling' || st === 'Wandering' || st === 'Investigating';
  const isMoving = isRunning || isWalking;
  const isAttacking = st === 'Attacking' || st === 'Combat';
  const isBreaking = st === 'BreakingDoor' || st === 'BreakingWall';
  const isShooting = st === 'Shooting';
  const isChopping = st === 'Chopping';
  const isMining = st === 'Mining';
  const isBuilding = st === 'Building' || st === 'Repairing';
  const isFishing = st === 'Fishing';
  const isHealing = st === 'Healing';
  const isEatingOrDrinking = st === 'Eating' || st === 'Drinking';
  const isCooking = st === 'Cooking';
  const isGathering = st === 'Gathering' || isChopping || isMining || isBuilding;
  const isInteracting =
    st === 'Looting' ||
    st === 'Opening door' ||
    st === 'Picking up item' ||
    st === 'Interaction' ||
    st === 'Reloading' ||
    st === 'Entering vehicle' ||
    st === 'Exiting vehicle' ||
    isCooking;
  const isHurt = st === 'Taking damage' || st === 'Knockback' || st === 'Falling';
  const isCrouch = Boolean(opts.isCrouching || st === 'Crouching' || st === 'Crouch walking' || st === 'Picking up item' || st === 'Dodging');

  const phase = opts.walkPhase || 0;
  const swingPhase =
    typeof opts.animProgress === 'number'
      ? Math.max(0, Math.min(1, opts.animProgress))
      : (phase * 0.45) % 1;

  // Breathing & Stride Physics
  const breathY = !isMoving ? Math.sin(phase * 0.7) * 0.65 : 0;
  const strideAmp = isRunning ? 5.2 : isWalking ? 3.4 : 0;
  const strideSin = isMoving ? Math.sin(phase) : 0;
  const strideCos = isMoving ? Math.cos(phase) : 0;
  const runBob = isMoving ? Math.abs(strideCos) * (isRunning ? 2.1 : 1.1) : 0;
  const crouchDrop = st === 'Dodging' ? 5.2 : isCrouch ? 4.5 : isInteracting ? 2.5 : isHealing ? 1.8 : 0;
  const zombieHunch = opts.isZombie ? (isBreaking ? 2.6 : 1.8) : 0;

  const torsoLeanX =
    (st === 'Dodging'
      ? 3.8
      : isRunning
      ? 2.0
      : isHurt
      ? -2.8
      : isBreaking
      ? 2.4 + Math.sin(phase * 2.2) * 1.4
      : isFishing
      ? -0.8
      : isInteracting || isGathering
      ? 1.8
      : opts.isZombie
      ? 1.5
      : 0) *
    (view === 'front' || view === 'back' ? 0.35 : flipX);

  const hipY = FOOT_Y - 14 - runBob + crouchDrop;
  const hipX = CX + torsoLeanX * 0.25;
  const waistY = hipY - 3;
  const torsoTopY = waistY - (isTanker ? 10.5 : 9) + breathY * 0.5;
  const torsoCenterX = CX + torsoLeanX * 0.75;
  const neckY = torsoTopY - 2;
  const headCenterY = neckY - 4.2 + zombieHunch * 0.5;
  const headCenterX = torsoCenterX + (opts.isZombie ? 1.4 * flipX : torsoLeanX * 0.28);

  const isFemale = gender === 'Wanita' && !opts.isZombie && !isTanker;
  const shoulderHalf = isTanker ? 6.8 : isSide ? 3.1 : isFemale ? 4.2 : 5.0;
  const chestHalf = isTanker ? 6.2 : isSide ? 3.2 : isFemale ? 3.9 : 4.5;
  const waistHalf = isTanker ? 5.6 : isSide ? 2.8 : isFemale ? 3.2 : 3.8;
  const hipHalf = isTanker ? 5.8 : isSide ? 3.1 : isFemale ? 4.0 : 4.2;

  // Compute Left & Right Leg Joint Kinematics (Hip -> Knee -> Ankle -> Foot)
  const legSpreadX = isSide ? 0.9 : isFemale ? 2.2 : 2.5;
  const leftHipX = hipX - legSpreadX;
  const rightHipX = hipX + legSpreadX;

  const computeFoot = (sign: number) => {
    const s = strideSin * sign;
    const lift = isMoving ? Math.max(0, strideCos * sign) * (isRunning ? 3.8 : 2.3) : 0;
    const isCardinalFB = view === 'front' || view === 'back';
    const fxOffset = isCardinalFB
      ? sign * 0.45 + s * 0.4
      : s * strideAmp * flipX * (isSide ? 1.08 : 0.92);
    const fyOffset = isCardinalFB
      ? s * (isRunning ? 3.0 : 2.0) - lift * 0.65
      : s * (isSide ? 0.45 : 1.05) - lift;
    const fx = (sign < 0 ? leftHipX : rightHipX) + fxOffset;
    const fy = FOOT_Y - 1.5 + fyOffset;
    // Anatomical knee bends forward smoothly in direction of travel/facing
    const kneeBend =
      (isCrouch ? 3.0 : isRunning ? 2.5 : isMoving ? 1.6 : 0.8) * (isCardinalFB ? 0 : flipX);
    const kx =
      ((sign < 0 ? leftHipX : rightHipX) + fx) * 0.5 +
      kneeBend +
      (lift > 0.4 ? 1.35 * (isCardinalFB ? 0 : flipX) : 0);
    const ky = (hipY + fy) * 0.5 - (isCrouch ? 1.0 : 0) - lift * 0.38;
    return { hx: sign < 0 ? leftHipX : rightHipX, hy: hipY, kx, ky, fx, fy };
  };

  const leftLeg = computeFoot(-1);
  const rightLeg = computeFoot(1);

  const drawSingleLeg = (leg: ReturnType<typeof computeFoot>, shadeFlip: number) => {
    const thighR = isTanker ? 2.4 : isFemale ? 1.85 : 2.05;
    const kneeR = isTanker ? 2.1 : 1.65;
    const calfR = isTanker ? 1.9 : 1.45;
    // Thigh (Hip -> Knee)
    drawLimbSegment(leg.hx, leg.hy, leg.kx, leg.ky, thighR, kneeR, pantsR, shadeFlip);
    // Calf / Shin (Knee -> Ankle)
    drawLimbSegment(leg.kx, leg.ky, leg.fx, leg.fy - 1.5, kneeR * 0.92, calfR, pantsR, shadeFlip);

    // Pants style details
    if (pantsStyle === 'Celana Taktis') {
      // Tactical knee pad
      px(leg.kx + (isSide ? flipX : 0), leg.ky, BELT_DARK);
      px(leg.kx + (isSide ? flipX : 0), leg.ky + 1, METAL_DARK);
    } else if (pantsStyle === 'Celana Kargo') {
      // Side cargo pocket highlight
      const midX = (leg.hx + leg.kx) * 0.5;
      const midY = (leg.hy + leg.ky) * 0.5;
      px(midX + shadeFlip, midY, pantsR.hi);
      px(midX + shadeFlip, midY + 1, pantsR.sh);
    } else if (pantsStyle === 'Jeans Sobek') {
      px(leg.kx, leg.ky, skinR.sh); // subtle worn tear at knee
    }

    // Anatomical Shoe / Boot (heel + arch + angled toe box + rubber sole)
    const toeDir = view === 'front' || view === 'back' ? (leg.hx < hipX ? -0.6 : 0.6) : flipX * 1.6;
    const bootTop = shoesStyle === 'Boots Tempur' ? leg.fy - 2.6 : leg.fy - 1.4;
    drawLimbSegment(leg.fx, bootTop, leg.fx, leg.fy, 1.45, 1.55, shoesR, shadeFlip);
    // Toe box extending forward
    drawLimbSegment(leg.fx, leg.fy - 0.5, leg.fx + toeDir, leg.fy - 0.2, 1.35, 1.1, shoesR, shadeFlip);
    // Sole line
    const soleCol = shoesStyle === 'Sneakers' ? METAL_HI : BELT_DARK;
    px(leg.fx - 1, leg.fy + 1, soleCol);
    px(leg.fx, leg.fy + 1, soleCol);
    px(leg.fx + toeDir, leg.fy + 1, soleCol);
  };

  // Compute Left & Right Arm Joint Kinematics (Shoulder -> Elbow -> Hand)
  const shoulderY = torsoTopY + 1.5;
  const computeArms = () => {
    const lShX = torsoCenterX - (isSide ? -0.5 * flipX : shoulderHalf);
    const rShX = torsoCenterX + (isSide ? 0.5 * flipX : shoulderHalf);

    const armSwing = isMoving ? strideSin * (isRunning ? 4.4 : 2.6) : 0;
    const idleSway = !isMoving ? Math.sin(phase * 0.7) * 0.5 : 0;

    if (opts.isZombie) {
      // Zombies reach outward/forward; when BreakingDoor/BreakingWall perform two-handed slam!
      const slam = isBreaking ? Math.sin(phase * 2.6) * 4.2 : 0;
      const reach = (isSide ? 7.5 : 5.5) * flipX;
      const zSway = isBreaking ? slam : Math.sin(phase * 0.9) * 1.2;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX + reach * 0.55, ey: shoulderY + 1.8 + zSway,
          hx: lShX + reach, hy: shoulderY + (isBreaking ? -1.5 + slam : 0.8 - zSway * 0.5),
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + reach * 0.55, ey: shoulderY + 2.4 + (isBreaking ? slam : -zSway),
          hx: rShX + reach * 1.05, hy: shoulderY + (isBreaking ? -1.2 + slam : 1.5 + zSway * 0.5),
        },
      };
    }

    if (isFishing) {
      // Calm two-handed angled fishing rod hold with gentle tug oscillation
      const tug = Math.sin(phase * 1.4) * 1.1;
      const reachX = (isSide ? 6.2 : 4.8) * flipX;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX + reachX * 0.45, ey: shoulderY + 3.0,
          hx: torsoCenterX + reachX * 0.72, hy: shoulderY + 2.5 + tug * 0.5,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + reachX * 0.5, ey: shoulderY + 2.4,
          hx: torsoCenterX + reachX, hy: shoulderY + 1.4 + tug,
        },
      };
    }

    if (isHealing || isEatingOrDrinking) {
      // Bringing bandage or food/bottle up toward torso/mouth
      const bob = Math.sin(phase * 2.4) * 1.1;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX + 1.8 * flipX, ey: shoulderY + 3.2,
          hx: torsoCenterX + 0.5 * flipX, hy: shoulderY + (isHealing ? 3.0 : 0.8) + bob,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + 1.6 * flipX, ey: shoulderY + 2.8,
          hx: torsoCenterX + 1.4 * flipX, hy: shoulderY + (isHealing ? 2.8 : 0.2) - bob,
        },
      };
    }

    const wep = opts.equippedWeaponCode || 'parang_baja';
    const isRanged = isRangedWeaponCode(wep);

    if (isShooting || (isAttacking && isRanged)) {
      // Braced two-handed / aimed combat shooting stance
      const aimX = (isSide ? 7.2 : 6.2) * flipX;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX + aimX * 0.45, ey: shoulderY + 2.5,
          hx: torsoCenterX + aimX * 0.85, hy: shoulderY + 1.2,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + aimX * 0.42, ey: shoulderY + 2.2,
          hx: torsoCenterX + aimX, hy: shoulderY + 1.0,
        },
      };
    }

    if (isAttacking || isGathering) {
      // Full dynamic melee slash / overhead gathering chop
      const strikeArc = Math.sin((swingPhase - 0.15) * Math.PI);
      const liftY = isGathering ? -5.5 + swingPhase * 9.5 : -2.5 + swingPhase * 5.0;
      const extX = (3.5 + strikeArc * 4.5) * flipX;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX - 1.5 * flipX, ey: shoulderY + 3.5,
          hx: lShX - 0.5 * flipX, hy: shoulderY + 6.0,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + extX * 0.5, ey: shoulderY + liftY * 0.5 + 1.2,
          hx: rShX + extX, hy: shoulderY + liftY + 1.5,
        },
      };
    }

    if (isInteracting) {
      // Reaching forward working with both hands (looting/opening/crafting)
      const workWiggle = Math.sin(phase * 1.8) * 1.2;
      const reachX = (isSide ? 5.5 : 3.5) * flipX;
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX + reachX * 0.45, ey: shoulderY + 3.2,
          hx: lShX + reachX, hy: shoulderY + 4.5 + workWiggle,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + reachX * 0.45, ey: shoulderY + 3.0,
          hx: rShX + reachX, hy: shoulderY + 4.2 - workWiggle,
        },
      };
    }

    if (isHurt) {
      // Defensive recoil pose
      return {
        left: {
          sx: lShX, sy: shoulderY,
          ex: lShX - 3 * flipX, ey: shoulderY + 1.5,
          hx: lShX - 2 * flipX, hy: shoulderY - 1.5,
        },
        right: {
          sx: rShX, sy: shoulderY,
          ex: rShX + 2.5 * flipX, ey: shoulderY + 2.0,
          hx: rShX + 3.5 * flipX, hy: shoulderY - 0.5,
        },
      };
    }

    // Tactical Combat-Ready Ranged Stance (Idle / Walking / Running while holding Pistol, SMG, Rifle, Shotgun, Sniper, Bow!)
    if (isRanged && !opts.isZombie) {
      const gunBobY = isMoving ? Math.abs(strideCos) * (isRunning ? 1.4 : 0.85) : idleSway * 0.7;
      const gunSwayX = isMoving ? strideSin * (isRunning ? 1.4 : 0.8) * flipX : 0;
      const aimReach = (isSide ? 5.8 : view === 'front' || view === 'back' ? 2.6 : 4.8) * flipX;
      const isOneHandPistol = wep.includes('pistol');
      const freeSwing = isMoving ? -armSwing : 0;
      const isCardinalFB = view === 'front' || view === 'back';
      // Support arm swings naturally for pistol while moving, or braces two-handed for rifles/shotguns/SMG/bow!
      const leftArm = isOneHandPistol && isMoving
        ? {
            sx: lShX,
            sy: shoulderY,
            ex: lShX + (isCardinalFB ? -1.8 : freeSwing * flipX * 0.55),
            ey: shoulderY + 4.0 - Math.max(0, freeSwing) * 0.25,
            hx: lShX + (isCardinalFB ? -1.4 : freeSwing * flipX * 1.05),
            hy: shoulderY + (isRunning ? 5.8 : 7.6) - freeSwing * (isCardinalFB ? 0.55 : 0.35),
          }
        : {
            sx: lShX,
            sy: shoulderY,
            ex: lShX + aimReach * 0.42 + gunSwayX * 0.4,
            ey: shoulderY + 3.1 + gunBobY * 0.6,
            hx: torsoCenterX + aimReach * 0.78 + gunSwayX,
            hy: shoulderY + 2.4 + gunBobY,
          };
      return {
        left: leftArm,
        right: {
          sx: rShX,
          sy: shoulderY,
          ex: rShX + aimReach * 0.38 + gunSwayX * 0.4,
          ey: shoulderY + 2.9 + gunBobY * 0.6,
          hx: torsoCenterX + aimReach + gunSwayX,
          hy: shoulderY + 2.2 + gunBobY,
        },
      };
    }

    // Natural Articulated Idle / Walk / Run Arm Counter-Swing across ALL 8 DIRECTIONS!
    // Left arm swings OPPOSITE to Left leg (strideSin < 0), Right arm OPPOSITE to Right leg (strideSin > 0)
    const isCardinalFB = view === 'front' || view === 'back';
    const swingXScale = isSide ? 1.15 : isCardinalFB ? 0.22 : 0.88;
    const swingYScale = isCardinalFB ? 0.62 : 0.36;
    const idleFlare = isSide ? 0 : 1.75;
    const lSwing = isMoving ? armSwing : 0; // opposite of leftLeg (-strideSin)
    const rSwing = isMoving ? -armSwing : 0; // opposite of rightLeg (+strideSin)
    const elbowBend = isRunning ? 2.5 : isMoving ? 1.55 : 0.85;
    const backArmDir = isCardinalFB ? 0.35 : flipX;

    return {
      left: {
        sx: lShX,
        sy: shoulderY,
        ex: lShX - idleFlare + lSwing * flipX * swingXScale * 0.58,
        ey: shoulderY + 4.1 - Math.abs(lSwing) * 0.16 - lSwing * swingYScale * 0.4 + idleSway,
        hx:
          lShX -
          idleFlare * 0.78 +
          lSwing * flipX * swingXScale * 1.12 +
          elbowBend * backArmDir * (isMoving ? 0.45 : 0.3),
        hy:
          shoulderY +
          (isRunning ? 5.9 : 8.0) -
          lSwing * swingYScale -
          Math.max(0, lSwing) * 0.28 +
          idleSway,
      },
      right: {
        sx: rShX,
        sy: shoulderY,
        ex: rShX + idleFlare + rSwing * flipX * swingXScale * 0.58,
        ey: shoulderY + 4.1 - Math.abs(rSwing) * 0.16 - rSwing * swingYScale * 0.4 - idleSway,
        hx:
          rShX +
          idleFlare * 0.85 +
          rSwing * flipX * swingXScale * 1.12 +
          elbowBend * backArmDir * (isMoving ? 0.45 : 0.35),
        hy:
          shoulderY +
          (isRunning ? 5.7 : 7.8) -
          rSwing * swingYScale -
          Math.max(0, rSwing) * 0.28 -
          idleSway,
      },
    };
  };

  const arms = computeArms();
  const hasJacketSleeves =
    jacketStyle === 'Jaket Denim' || jacketStyle === 'Jaket Parka' || jacketStyle === 'Jaket Kulit';
  const isTankTop = topStyle === 'Tank Top' && !hasJacketSleeves;
  const sleeveRamp = hasJacketSleeves ? jacketR : shirtR;
  const forearmRamp =
    isTankTop || topStyle === 'Kaos Lapangan' || topStyle === 'Seragam Medis'
      ? hasJacketSleeves
        ? jacketR
        : skinR
      : sleeveRamp;

  const drawSingleArm = (
    arm: { sx: number; sy: number; ex: number; ey: number; hx: number; hy: number },
    shadeFlip: number
  ) => {
    const upperR = isTanker ? 2.1 : isFemale ? 1.35 : 1.55;
    const elbowR = isTanker ? 1.85 : isFemale ? 1.2 : 1.35;
    const wristR = isTanker ? 1.6 : 1.1;
    // Upper arm (Shoulder -> Elbow)
    drawLimbSegment(arm.sx, arm.sy, arm.ex, arm.ey, upperR, elbowR, isTankTop ? skinR : sleeveRamp, shadeFlip);
    // Forearm (Elbow -> Wrist)
    drawLimbSegment(arm.ex, arm.ey, arm.hx, arm.hy, elbowR * 0.92, wristR, forearmRamp, shadeFlip);
    // Anatomical Skin Hand / Fist
    drawLimbSegment(arm.hx, arm.hy, arm.hx + 0.5 * flipX, arm.hy + 0.6, 1.25, 1.15, skinR, shadeFlip);
  };

  // Determine far vs near limbs for authentic isometric 3/4 & side depth sorting
  const backArm = flipX >= 0 ? arms.left : arms.right;
  const frontArm = flipX >= 0 ? arms.right : arms.left;
  const backLeg = flipX >= 0 ? leftLeg : rightLeg;
  const frontLeg = flipX >= 0 ? rightLeg : leftLeg;

  // =========================================================================
  // LAYER ORDERING:
  // 1. Backpack (when facing Front or Side)
  // 2. Far Arm (behind torso in Side / 3/4)
  // 3. Far Leg -> Near Leg
  // 4. Anatomical Torso (Hips -> Waist -> Belt -> Ribcage -> Chest -> Shoulders -> Shirt -> Jacket -> Armor)
  // 5. Backpack (when facing Back / Back-3/4)
  // 6. Shaded Neck -> Sculpted Head -> Ears -> Face -> Hair -> Headgear/Helmet
  // 7. Near Arm & Held Weapon
  // =========================================================================

  // LAYER 1: Backpack behind torso (front / front_34 / side)
  if (!isBack && !opts.isZombie) {
    rasterizeBackpack(backpackStyle, packR, torsoCenterX, torsoTopY, view, flipX, Boolean(opts.hasBackpack));
  }

  // LAYER 2: Far Arm (behind torso)
  if (!isBack) {
    drawSingleArm(backArm, -flipX);
  }

  // LAYER 3: Legs (back leg then front leg)
  drawSingleLeg(backLeg, -flipX);
  drawSingleLeg(frontLeg, flipX);

  // LAYER 4: Sculpted Anatomical Torso (Pelvis -> Waist -> Chest -> Sloped Shoulders)
  const torsoRows = Math.round(hipY - torsoTopY + 1);
  for (let row = 0; row <= torsoRows; row++) {
    const y = torsoTopY + row;
    const t = row / Math.max(1, torsoRows); // 0 = shoulders, 0.55 = waist, 1.0 = hips
    let hw: number;
    if (t < 0.14) {
      // Sloped deltoid shoulders (narrower at top collar edge!)
      hw = shoulderHalf * (0.68 + (t / 0.14) * 0.32);
    } else if (t < 0.45) {
      // Broad ribcage / chest tapering gently down
      const k = (t - 0.14) / 0.31;
      hw = chestHalf + (shoulderHalf - chestHalf) * (1 - k);
    } else if (t < 0.78) {
      // Anatomical waist taper
      const k = (t - 0.45) / 0.33;
      hw = chestHalf + (waistHalf - chestHalf) * Math.sin(k * Math.PI * 0.85);
    } else {
      // Hip flare into pelvis
      const k = (t - 0.78) / 0.22;
      hw = waistHalf + (hipHalf - waistHalf) * k;
    }

    const rowRamp = t > 0.85 ? pantsR : shirtR;
    hSpan(y, torsoCenterX - hw, torsoCenterX + hw, rowRamp, -flipX);

    // Flannel shirt subtle plaid pattern
    if (topStyle === 'Kemeja Flanel' && !opts.isZombie && t > 0.1 && t < 0.8) {
      if (row % 3 === 0) {
        px(torsoCenterX - hw * 0.45, y, shirtR.sh);
        px(torsoCenterX + hw * 0.45, y, shirtR.sh);
      }
      if (!isBack && !isSide) px(torsoCenterX, y, shirtR.deep); // button placket
    }

    // Tank Top bare shoulders skin reveal
    if (isTankTop && t < 0.28) {
      px(torsoCenterX - hw, y, skinR.hi);
      px(torsoCenterX + hw, y, skinR.sh);
    }

    // Jacket / Outerwear Layer over Shirt
    if (!opts.isZombie && jacketStyle !== 'Tanpa Jaket' && t >= 0.05 && t <= 0.84) {
      if (isBack || isSide) {
        hSpan(y, torsoCenterX - hw - 0.2, torsoCenterX + hw + 0.2, jacketR, -flipX);
      } else {
        // Open front jacket showing undershirt strip down center chest!
        const openGap = jacketStyle === 'Jaket Parka' ? 0.6 : 1.5;
        hSpan(y, torsoCenterX - hw - 0.2, torsoCenterX - openGap, jacketR, -flipX, false);
        hSpan(y, torsoCenterX + openGap, torsoCenterX + hw + 0.2, jacketR, -flipX, true);
        // Lapel / zipper highlight
        if (jacketStyle === 'Jaket Kulit' || jacketStyle === 'Jaket Denim') {
          px(torsoCenterX - openGap, y, jacketR.hi);
          px(torsoCenterX + openGap, y, jacketR.sh);
        }
      }
    }
  }

  // Collar / V-Neck Skin Detail at top of chest (front view)
  if (!isBack && !isSide) {
    px(torsoCenterX, torsoTopY, skinR.base);
    px(torsoCenterX - 1, torsoTopY, skinR.hi);
    px(torsoCenterX + 1, torsoTopY, skinR.sh);
    if (topStyle === 'Seragam Medis') {
      px(torsoCenterX, torsoTopY + 1, skinR.sh);
      px(torsoCenterX + 2, torsoTopY + 3, packRGBA(220, 38, 38, 255)); // medic emblem
    }
  }

  // Belt & Metallic Buckle at Waist
  const beltY = Math.round(waistY + 1);
  for (let bx = Math.round(torsoCenterX - waistHalf); bx <= Math.round(torsoCenterX + waistHalf); bx++) {
    px(bx, beltY, BELT_DARK);
  }
  if (!isBack) {
    px(torsoCenterX + (isSide ? flipX * 1.5 : 0), beltY, BUCKLE_COL);
  }

  // Backpack front shoulder straps (visible on chest when wearing a backpack!)
  if (!isBack && !opts.isZombie && (backpackStyle !== 'Tanpa Tas' || opts.hasBackpack)) {
    const strapOffset = isSide ? 0.5 * flipX : Math.max(2, chestHalf - 1.5);
    for (let sy = 1; sy <= 6; sy++) {
      px(torsoCenterX - strapOffset, torsoTopY + sy, packR.deep);
      if (!isSide) px(torsoCenterX + strapOffset, torsoTopY + sy, packR.deep);
    }
  }

  // Equipped Body Armor / Tactical Vest / Shoulder Guards
  const showFullArmor =
    !opts.isZombie &&
    armorCosmetic !== 'Tanpa Visual Armor' &&
    (Boolean(opts.hasArmor) || armorCosmetic === 'Rompi Taktis');
  const showShoulderArmor =
    !opts.isZombie &&
    armorCosmetic !== 'Tanpa Visual Armor' &&
    (showFullArmor || armorCosmetic === 'Pelindung Bahu');

  if (showFullArmor) {
    for (let ay = 1; ay <= 7; ay++) {
      const aw = Math.max(2, chestHalf - (ay === 1 || ay === 7 ? 1 : 0.3));
      hSpan(torsoTopY + ay, torsoCenterX - aw, torsoCenterX + aw, armorR, -flipX);
      if (ay === 3 || ay === 5) {
        // MOLLE horizontal plate webbing
        px(torsoCenterX - aw + 1, torsoTopY + ay, armorR.deep);
        px(torsoCenterX + aw - 1, torsoTopY + ay, armorR.deep);
      }
    }
  }
  if (showShoulderArmor) {
    // Tactical shoulder pauldrons
    hSpan(torsoTopY + 1, torsoCenterX - shoulderHalf - 0.5, torsoCenterX - shoulderHalf + 1.5, armorR, -1);
    hSpan(torsoTopY + 1, torsoCenterX + shoulderHalf - 1.5, torsoCenterX + shoulderHalf + 0.5, armorR, 1);
  }

  // Zombie Torso Bloodstains, Torn Shirt & Variant Details
  if (opts.isZombie) {
    px(torsoCenterX - 1, torsoTopY + 2, BLOOD_COL);
    px(torsoCenterX, torsoTopY + 3, BLOOD_COL);
    px(torsoCenterX + 1, torsoTopY + 4, BLOOD_DARK);
    px(torsoCenterX - 2, torsoTopY + 5, BLOOD_DARK);
    if (opts.zombieVariant === 'pekerja' || opts.zombieVariant === 'pekerja_proyek') {
      // High-vis vest stripe
      hSpan(torsoTopY + 4, torsoCenterX - chestHalf, torsoCenterX + chestHalf, getRamp('#eab308'), -flipX);
    } else if (opts.zombieVariant === 'medis' || opts.zombieVariant === 'tenaga_medis') {
      px(torsoCenterX + 1, torsoTopY + 2, BLOOD_COL);
      px(torsoCenterX + 2, torsoTopY + 2, WHITE_COL);
    }
  }

  // LAYER 5: Backpack on top of back when facing Back / Back-3/4
  if (isBack && !opts.isZombie) {
    rasterizeBackpack(backpackStyle, packR, torsoCenterX, torsoTopY, view, flipX, Boolean(opts.hasBackpack));
  }

  // LAYER 6: Anatomical Shaded Neck + Sculpted Head + Ears + Face + Hair + Headgear
  // Neck (3px wide, darker shadow right under jawline!)
  hSpan(neckY, torsoCenterX - 1.2, torsoCenterX + 1.2, skinR, -flipX);
  px(torsoCenterX - 1, neckY - 1, skinR.sh);
  px(torsoCenterX, neckY - 1, skinR.sh);
  px(torsoCenterX + 1, neckY - 1, skinR.deep);

  // Sculpted Oval Human Head + Tapered Jawline & Chin (height ~8px, width ~7px)
  const headProfile: Array<[number, number]> = [
    [-3.5, 2.2], // crown top
    [-2.5, 3.1], // upper forehead
    [-1.5, 3.5], // temples
    [-0.5, 3.5], // eyes / cheeks
    [0.5, 3.3],  // lower cheeks
    [1.5, 2.8],  // jawline
    [2.5, 2.0],  // chin
  ];
  const sideScale = isSide ? 0.85 : 1.0;
  for (const [dy, baseHw] of headProfile) {
    const hw = baseHw * sideScale * (isTanker ? 1.12 : 1.0);
    hSpan(headCenterY + dy, headCenterX - hw, headCenterX + hw, skinR, -flipX);
  }
  // Subtle Ears on side of head
  if (!isSide) {
    px(headCenterX - 4 * sideScale, headCenterY - 0.5, skinR.base);
    px(headCenterX - 4 * sideScale, headCenterY + 0.5, skinR.sh);
    px(headCenterX + 4 * sideScale, headCenterY - 0.5, skinR.sh);
    px(headCenterX + 4 * sideScale, headCenterY + 0.5, skinR.deep);
  } else {
    px(headCenterX - 2.5 * flipX, headCenterY, skinR.sh);
  }

  // Face Details (Eyes, Brows, Nose, Mouth, Beard, Scar) when NOT facing pure back
  if (!isBack) {
    const eyeY = Math.round(headCenterY - 0.5);
    const faceOffset = view === 'front' ? 0 : isSide ? flipX * 1.8 : flipX * 0.9;
    const isBlinking = !opts.isZombie && !isMoving && Math.sin(phase * 0.32) > 0.96;

    if (!isBlinking) {
      if (isSide) {
        px(headCenterX + faceOffset, eyeY, opts.isZombie ? ZOMBIE_EYE : EYE_PUPIL);
        if (!opts.isZombie) px(headCenterX + faceOffset - flipX, eyeY, WHITE_COL);
      } else {
        const exL = Math.round(headCenterX + faceOffset - 1.6);
        const exR = Math.round(headCenterX + faceOffset + 1.6);
        px(exL, eyeY, opts.isZombie ? ZOMBIE_EYE : EYE_PUPIL);
        px(exR, eyeY, opts.isZombie ? ZOMBIE_EYE : EYE_PUPIL);
        if (opts.isZombie) {
          pxFx(exL, eyeY, ZOMBIE_EYE);
          pxFx(exR, eyeY, ZOMBIE_EYE_GLOW);
        } else {
          // Eyebrow shading for crisp expression
          px(exL, eyeY - 1, hairR.deep);
          px(exR, eyeY - 1, hairR.deep);
        }
      }
    } else {
      // Closed eyelid blink line
      px(headCenterX + faceOffset - 1.5, eyeY, skinR.deep);
      if (!isSide) px(headCenterX + faceOffset + 1.5, eyeY, skinR.deep);
    }

    // Subtle nose highlight & mouth / face style
    px(headCenterX + faceOffset, eyeY + 1, skinR.hi);
    if (opts.isZombie) {
      px(headCenterX + faceOffset, eyeY + 2, BLOOD_DARK);
      if (!isSide) px(headCenterX + faceOffset + flipX, eyeY + 2, BLOOD_COL);
    } else if (faceStyle === 'Berewok') {
      // Full rugged beard & jawline stubble
      for (let bx = -2; bx <= 2; bx++) {
        if (isSide && bx * flipX < -1) continue;
        px(headCenterX + faceOffset * 0.5 + bx, eyeY + 2, hairR.sh);
        if (Math.abs(bx) <= 1) px(headCenterX + faceOffset * 0.5 + bx, eyeY + 3, hairR.deep);
      }
    } else if (faceStyle === 'Bekas Luka') {
      px(headCenterX + faceOffset + flipX, eyeY + 1, packRGBA(175, 72, 72, 255));
      px(headCenterX + faceOffset + flipX * 2, eyeY + 2, packRGBA(155, 58, 58, 255));
      px(headCenterX + faceOffset, eyeY + 2, skinR.deep);
    } else {
      px(headCenterX + faceOffset, eyeY + 2, faceStyle === 'Ramah' ? skinR.sh : skinR.deep);
    }
  }

  // Hair Layer (Distinct silhouettes across Front, Side, and Back!)
  const drawHair = () => {
    const crownY = headCenterY - 4;
    if (hairStyle === 'Mohawk') {
      for (let y = -2; y <= 2; y++) {
        px(headCenterX, crownY + y, y < 0 ? hairR.hi : hairR.base);
        px(headCenterX + (isSide ? -flipX : 0), crownY + y + 1, hairR.sh);
      }
      if (isBack) {
        for (let y = 1; y <= 4; y++) px(headCenterX, crownY + y, hairR.base);
      }
      return;
    }

    // Base Hair Cap across cranium
    const capWidth = isSide ? 3.2 : 3.7;
    hSpan(crownY, headCenterX - capWidth * 0.72, headCenterX + capWidth * 0.72, hairR, -flipX);
    hSpan(crownY + 1, headCenterX - capWidth, headCenterX + capWidth, hairR, -flipX);
    if (isBack) {
      // Full back of head covered by hair
      for (let y = 2; y <= 5; y++) {
        hSpan(crownY + y, headCenterX - capWidth + (y > 4 ? 0.8 : 0), headCenterX + capWidth - (y > 4 ? 0.8 : 0), hairR, -flipX);
      }
    } else if (isSide) {
      // Back-side hair drape + sideburn
      hSpan(crownY + 2, headCenterX - capWidth * flipX, headCenterX + 0.5 * flipX, hairR, -flipX);
      px(headCenterX - 2.5 * flipX, crownY + 3, hairR.sh);
      px(headCenterX - 2.5 * flipX, crownY + 4, hairR.deep);
    } else {
      // Side hair framing temples
      px(headCenterX - 3.5, crownY + 2, hairR.base);
      px(headCenterX + 3.5, crownY + 2, hairR.sh);
    }

    if (hairStyle === 'Ikal Tropis') {
      // Voluminous curly crown tufts
      hSpan(crownY - 1, headCenterX - 2.5, headCenterX + 2.5, hairR, -flipX);
      px(headCenterX - 3.6, crownY + 1, hairR.hi);
      px(headCenterX + 3.6, crownY + 1, hairR.sh);
    } else if (hairStyle === 'Kuncir Lapangan') {
      // Tied-back tactical ponytail visible in side & back views (and peeking in 3/4)
      const tailX = isBack ? headCenterX : headCenterX - 4.2 * flipX;
      drawLimbSegment(tailX, headCenterY - 0.5, tailX - (isBack ? 0 : 1.5 * flipX), headCenterY + 4.5, 1.35, 0.9, hairR, -flipX);
    } else if (hairStyle === 'Gondrong Liar') {
      // Long shoulder-framing locks
      if (!isSide) {
        drawLimbSegment(headCenterX - 3.6, headCenterY - 1, headCenterX - 4.2, headCenterY + 4.5, 1.15, 0.95, hairR, -1);
        drawLimbSegment(headCenterX + 3.6, headCenterY - 1, headCenterX + 4.2, headCenterY + 4.5, 1.15, 0.95, hairR, 1);
      } else {
        drawLimbSegment(headCenterX - 2.4 * flipX, headCenterY - 1, headCenterX - 3.4 * flipX, headCenterY + 5.0, 1.5, 1.1, hairR, -flipX);
      }
      if (isBack) {
        for (let y = 5; y <= 8; y++) {
          hSpan(crownY + y, headCenterX - 3.4, headCenterX + 3.4, hairR, -flipX);
        }
      }
    } else if (hairStyle === 'Pendek Rapi' && !isBack) {
      // Neat side-part fringe
      hSpan(crownY + 2, headCenterX - 2.5, headCenterX + 1.2 * flipX, hairR, -flipX);
    }
  };
  drawHair();

  // Headgear / Equipped Helmet / Face Accessories
  if (opts.zombieVariant === 'pekerja' || opts.zombieVariant === 'pekerja_proyek') {
    const hardHatR = getRamp('#eab308');
    hSpan(headCenterY - 5, headCenterX - 3.2, headCenterX + 3.2, hardHatR, -flipX);
    hSpan(headCenterY - 4, headCenterX - 4.2, headCenterX + 4.2, hardHatR, -flipX);
    hSpan(headCenterY - 3, headCenterX - 4.5, headCenterX + 4.5, hardHatR, -flipX);
  } else if (
    opts.zombieVariant === 'keamanan' ||
    opts.zombieVariant === 'petugas_keamanan' ||
    opts.npcRole?.includes('Keamanan')
  ) {
    const capR = getRamp('#1e293b');
    hSpan(headCenterY - 4.5, headCenterX - 3.5, headCenterX + 3.5, capR, -flipX);
    hSpan(headCenterY - 3.5, headCenterX - 4.0, headCenterX + 4.8 * flipX, capR, -flipX);
  } else if (opts.hasHelmet && armorCosmetic !== 'Tanpa Visual Armor' && accessory === 'Tanpa Aksesori') {
    // Ballistic Kevlar Tactical Helmet with contoured dome, ear coverage & NVG mount
    hSpan(headCenterY - 5.2, headCenterX - 2.6, headCenterX + 2.6, helmetR, -flipX);
    hSpan(headCenterY - 4.2, headCenterX - 3.7, headCenterX + 3.7, helmetR, -flipX);
    hSpan(headCenterY - 3.2, headCenterX - 4.1, headCenterX + 4.1, helmetR, -flipX);
    hSpan(headCenterY - 2.2, headCenterX - 3.9, headCenterX + 3.9, helmetR, -flipX);
    // Side ear guards
    if (!isSide) {
      px(headCenterX - 4.0, headCenterY - 1.2, helmetR.sh);
      px(headCenterX + 4.0, headCenterY - 1.2, helmetR.deep);
    }
    if (!isBack) px(headCenterX + (isSide ? flipX * 2 : 0), headCenterY - 3.5, METAL_DARK);
  } else if (accessory === 'Topi Rimba') {
    const hatR = getRamp('#48593c');
    hSpan(headCenterY - 5.2, headCenterX - 3.0, headCenterX + 3.0, hatR, -flipX);
    hSpan(headCenterY - 4.2, headCenterX - 3.5, headCenterX + 3.5, hatR, -flipX);
    hSpan(headCenterY - 3.2, headCenterX - 5.5, headCenterX + 5.5, hatR, -flipX);
  } else if (accessory === 'Slayer Merah') {
    const bandR = getRamp('#dc2626');
    hSpan(headCenterY - 2.5, headCenterX - 3.8, headCenterX + 3.8, bandR, -flipX);
    if (isBack || isSide) {
      px(headCenterX - 4.2 * flipX, headCenterY - 1.5, bandR.base);
      px(headCenterX - 4.8 * flipX, headCenterY - 0.5, bandR.sh);
    }
  }

  // Face-covering Accessories (Front / 3/4 / Side)
  if (!isBack && !opts.isZombie) {
    const faceOffset = view === 'front' ? 0 : isSide ? flipX * 1.4 : flipX * 0.7;
    if (accessory === 'Masker Medis') {
      const maskR = getRamp('#cbd5e1');
      hSpan(headCenterY + 1, headCenterX + faceOffset - 2.4, headCenterX + faceOffset + 2.4, maskR, -flipX);
      hSpan(headCenterY + 2, headCenterX + faceOffset - 2.0, headCenterX + faceOffset + 2.0, maskR, -flipX);
    } else if (accessory === 'Kacamata Taktis') {
      const gogCol = packRGBA(56, 189, 248, 255);
      const gogFrame = packRGBA(24, 28, 32, 255);
      for (let gx = -2; gx <= 2; gx++) {
        if (isSide && gx * flipX < 0) continue;
        px(headCenterX + faceOffset + gx, Math.round(headCenterY - 0.5), gx === 0 ? gogFrame : gogCol);
      }
    } else if (accessory === 'Topeng Gas') {
      const gasR = getRamp('#27272a');
      hSpan(headCenterY, headCenterX + faceOffset - 2.6, headCenterX + faceOffset + 2.6, gasR, -flipX);
      hSpan(headCenterY + 1, headCenterX + faceOffset - 2.8, headCenterX + faceOffset + 2.8, gasR, -flipX);
      hSpan(headCenterY + 2, headCenterX + faceOffset - 2.2, headCenterX + faceOffset + 2.2, gasR, -flipX);
      // Dual filter canisters & tinted visor lenses
      px(headCenterX + faceOffset - 1.5, headCenterY - 0.5, packRGBA(250, 204, 21, 255));
      if (!isSide) px(headCenterX + faceOffset + 1.5, headCenterY - 0.5, packRGBA(250, 204, 21, 255));
      px(headCenterX + faceOffset - 3, headCenterY + 2, METAL_MID);
      if (!isSide) px(headCenterX + faceOffset + 3, headCenterY + 2, METAL_MID);
    }
  }

  // LAYER 7: Near Arm & Held Weapon
  if (isBack) {
    drawSingleArm(backArm, -flipX);
    drawSingleArm(frontArm, flipX);
  } else {
    drawSingleArm(frontArm, flipX);
  }

  if (!opts.isZombie) {
    if (isFishing) {
      // Draw long arched Bamboo Fishing Rod in hands!
      const rodTipX = frontArm.hx + 12 * flipX;
      const rodTipY = frontArm.hy - 9 + Math.sin(phase * 1.4) * 1.2;
      drawPixelLine(frontArm.hx, frontArm.hy + 1, rodTipX, rodTipY, WOOD_HI);
      px(rodTipX, rodTipY, METAL_HI);
    } else if (isHealing) {
      // White sterile bandage roll in hand
      px(frontArm.hx, frontArm.hy, WHITE_COL);
      px(frontArm.hx + flipX, frontArm.hy, WHITE_COL);
      px(frontArm.hx, frontArm.hy + 1, packRGBA(220, 38, 38, 255));
    } else if (isEatingOrDrinking) {
      const col = st === 'Drinking' ? packRGBA(56, 189, 248, 255) : packRGBA(234, 88, 12, 255);
      px(frontArm.hx, frontArm.hy, col);
      px(frontArm.hx, frontArm.hy - 1, col);
    } else {
      const effectiveTool = isBuilding
        ? 'palu_besi'
        : isChopping
        ? 'kapak_sederhana'
        : isMining
        ? 'palu_besi'
        : opts.equippedWeaponCode;
      if (effectiveTool) {
        rasterizeWeapon(
          effectiveTool,
          frontArm.hx,
          frontArm.hy,
          flipX,
          isBack,
          isAttacking,
          isShooting,
          isGathering,
          swingPhase
        );
      }
    }
  }

  // Final Crisp 1px Silhouette Outline Pass
  applyPixelOutline();

  // Stamp integer pixel-art canvas onto destination context
  stampBuffer(ctx, footX, footY, scale, opts.isDodging);
}

function stampBuffer(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  isDodging?: boolean
): void {
  if (!scratchCtx || !scratchCanvas || !scratchImgData) return;
  const u32View = new Uint32Array(scratchImgData.data.buffer);
  u32View.set(pixelBuf);
  scratchCtx.putImageData(scratchImgData, 0, 0);

  // Calibrated world/preview multiplier:
  // At world zoom=1.0, character stands ~26px tall (authentic to doors/cars while 2.5x sharper anatomy).
  // At preview scale=3.8, character stands ~130px tall with razor-sharp pixel art!
  const pxScale = Math.max(0.42, scale * 0.78);
  const drawW = Math.round(GRID_W * pxScale);
  const drawH = Math.round(GRID_H * pxScale);
  const dstX = Math.round(footX - CX * pxScale);
  const dstY = Math.round(footY - FOOT_Y * pxScale);

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (isDodging) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(scratchCanvas, 0, 0, GRID_W, GRID_H, dstX, dstY, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(scratchCanvas, 0, 0, GRID_W, GRID_H, dstX, dstY, drawW, drawH);
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}
