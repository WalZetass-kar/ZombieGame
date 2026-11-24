import { clamp, getCompassDirection8, getPixelResolutionMeta } from './rules';
import type { SimulationSharedState } from './IsometricEngine';
import type {
  CompassDirection8,
  PlayerAnimationState,
  VehicleInstance,
  WorldBuilding,
} from './types';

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

// Helper: Draw a 2.5D isometric pixel block with crisp 1px pixel art borders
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

  // Left-front face (South-West face)
  ctx.beginPath();
  ctx.moveTo(bLeft.px, bLeft.py);
  ctx.lineTo(bFront.px, bFront.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.lineTo(tLeft.px, tLeft.py);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Right-front face (South-East face)
  ctx.beginPath();
  ctx.moveTo(bFront.px, bFront.py);
  ctx.lineTo(bRight.px, bRight.py);
  ctx.lineTo(tRight.px, tRight.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top face
  ctx.beginPath();
  ctx.moveTo(tBack.px, tBack.py);
  ctx.lineTo(tRight.px, tRight.py);
  ctx.lineTo(tFront.px, tFront.py);
  ctx.lineTo(tLeft.px, tLeft.py);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Helper: Draw a small pixel rectangle with optional 1px outline
function fillPixelRect(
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

/**
 * Draws a detailed 2D Pixel Art Humanoid or Zombie Sprite at screen position (footX, footY).
 * Includes 1px crisp dark pixel outlines, two-tone pixel shading, 8-direction orientation,
 * clothing details, headgear, weapons, and 15 animation states.
 */
function drawPixelCharacterSprite(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: {
    isZombie: boolean;
    isPlayer?: boolean;
    isNpc?: boolean;
    skinColor: string;
    shirtColor: string;
    pantsColor: string;
    hairColor: string;
    compassDir: CompassDirection8;
    animState: PlayerAnimationState | string;
    walkPhase: number;
    isCrouching?: boolean;
    equippedWeaponCode?: string;
    zombieVariant?: string;
    zombieArchetype?: string;
    hitFlash?: boolean;
    isDead?: boolean;
    npcRole?: string;
  }
): void {
  const s = Math.max(1, Math.round(scale));
  const outline = '#090c0a';

  // 1. Dithered Pixel Ground Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(footX - 4 * s, footY - 1 * s, 8 * s, 2 * s);
  ctx.fillRect(footX - 3 * s, footY - 2 * s, 6 * s, 4 * s);

  // Dead horizontal pixel corpse
  if (opts.isDead || opts.animState === 'Death') {
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(footX - 6 * s, footY - 2 * s, 12 * s, 4 * s);
    fillPixelRect(ctx, footX - 5 * s, footY - 3 * s, 4 * s, 2 * s, opts.pantsColor, outline);
    fillPixelRect(ctx, footX - 1 * s, footY - 3 * s, 4 * s, 3 * s, opts.shirtColor, outline);
    fillPixelRect(ctx, footX + 3 * s, footY - 3 * s, 3 * s, 3 * s, opts.skinColor, outline);
    return;
  }

  if (opts.zombieArchetype === 'crawler') {
    const crawlOff = Math.round(Math.sin(opts.walkPhase) * s);
    fillPixelRect(ctx, footX - 4 * s, footY - 2 * s, 3 * s, 2 * s, opts.pantsColor, outline);
    fillPixelRect(ctx, footX - 1 * s, footY - 3 * s, 4 * s, 2 * s, opts.shirtColor, outline);
    fillPixelRect(ctx, footX + 2 * s, footY - 5 * s, 3 * s, 3 * s, opts.skinColor, outline);
    fillPixelRect(ctx, footX + 4 * s + crawlOff, footY - 2 * s, 2 * s, s, opts.skinColor, outline);
    return;
  }

  const isTanker = opts.zombieArchetype === 'tanker';
  const bodyW = isTanker ? 7 * s : 5 * s;
  const crouchDrop = opts.isCrouching ? 2 * s : 0;
  const torsoH = (isTanker ? 7 * s : 6 * s) - (opts.isCrouching ? 2 * s : 0);
  const legH = opts.isCrouching ? 3 * s : 4 * s;

  const isMoving =
    opts.animState === 'Walking' ||
    opts.animState === 'Running' ||
    opts.animState === 'Sprinting' ||
    opts.animState === 'Crouch walking' ||
    opts.animState === 'Chasing' ||
    opts.animState === 'Patrolling' ||
    opts.animState === 'Fleeing';

  const legStride = isMoving ? Math.round(Math.sin(opts.walkPhase) * 1.6 * s) : 0;
  const bobY = isMoving ? Math.abs(Math.round(Math.cos(opts.walkPhase) * s)) : 0;

  const skin = opts.hitFlash ? '#ffffff' : opts.skinColor;
  const shirt = opts.hitFlash ? '#fca5a5' : opts.shirtColor;
  const pants = opts.hitFlash ? '#fecaca' : opts.pantsColor;

  const facingBack = opts.compassDir === 'N' || opts.compassDir === 'NE' || opts.compassDir === 'NW';
  const facingRight = opts.compassDir === 'E' || opts.compassDir === 'SE' || opts.compassDir === 'NE';
  const facingLeft = opts.compassDir === 'W' || opts.compassDir === 'SW' || opts.compassDir === 'NW';
  const dirSign = facingLeft ? -1 : 1;

  // 2. Pixel Boots & Legs
  const leftLegY = footY - legH + (legStride > 0 ? -legStride : 0);
  const rightLegY = footY - legH + (legStride < 0 ? legStride : 0);
  fillPixelRect(ctx, footX - Math.floor(bodyW / 2), leftLegY, 2 * s, legH, pants, outline);
  fillPixelRect(ctx, footX - Math.floor(bodyW / 2), leftLegY + legH - s, 2 * s, s, '#1c1917');
  fillPixelRect(ctx, footX + Math.floor(bodyW / 2) - 2 * s, rightLegY, 2 * s, legH, pants, outline);
  fillPixelRect(ctx, footX + Math.floor(bodyW / 2) - 2 * s, rightLegY + legH - s, 2 * s, s, '#1c1917');

  // 3. Pixel Torso / Jacket / Vest with two-tone pixel shading
  const torsoTopY = footY - legH - torsoH - bobY + crouchDrop;
  fillPixelRect(ctx, footX - Math.floor(bodyW / 2), torsoTopY, bodyW, torsoH, shirt, outline);
  // Subtle right-side shadow column for 2D pixel depth
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(footX + Math.floor(bodyW / 2) - s, torsoTopY, s, torsoH);

  if (opts.isPlayer || opts.isNpc) {
    if (facingBack) {
      fillPixelRect(ctx, footX - 2 * s, torsoTopY + s, 4 * s, torsoH - 2 * s, '#453222', outline);
    } else {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(footX - Math.floor(bodyW / 2), torsoTopY + torsoH - s, bodyW, s);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(footX - Math.floor(bodyW / 2), torsoTopY, s, torsoH - s);
    }
  } else if (opts.isZombie) {
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(footX - s, torsoTopY + s, 2 * s, 2 * s);
    ctx.fillRect(footX + s, torsoTopY + 3 * s, s, 2 * s);
    if (opts.zombieVariant === 'pekerja_proyek') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(footX - Math.floor(bodyW / 2), torsoTopY + 2 * s, bodyW, s);
    } else if (opts.zombieVariant === 'tenaga_medis') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(footX + s, torsoTopY + s, s, 2 * s);
    }
  }

  // 4. Pixel Head & Hair / Helmet
  const headW = isTanker ? 5 * s : 4 * s;
  const headH = 4 * s;
  const headX = footX - Math.floor(headW / 2);
  const headY = torsoTopY - headH;
  fillPixelRect(ctx, headX, headY, headW, headH, skin, outline);

  if (opts.zombieVariant === 'pekerja_proyek') {
    fillPixelRect(ctx, headX - s, headY - s, headW + 2 * s, 2 * s, '#eab308', outline);
  } else if (
    opts.zombieVariant === 'petugas_keamanan' ||
    opts.npcRole?.includes('TNI') ||
    opts.npcRole?.includes('Polisi')
  ) {
    fillPixelRect(ctx, headX, headY - s, headW + s * dirSign, 2 * s, '#1e293b', outline);
  } else if (opts.isPlayer) {
    fillPixelRect(ctx, headX, headY - s, headW, 2 * s, '#273826', outline);
  } else {
    fillPixelRect(ctx, headX, headY - s, headW, 2 * s, opts.hairColor || '#18181b', outline);
  }

  if (!facingBack) {
    const eyeColor = opts.isZombie ? '#ef4444' : '#090c0a';
    const eyeY = headY + 2 * s;
    ctx.fillStyle = eyeColor;
    if (facingRight) {
      ctx.fillRect(headX + headW - s, eyeY, s, s);
      ctx.fillRect(headX + headW - 3 * s, eyeY, s, s);
    } else if (facingLeft) {
      ctx.fillRect(headX, eyeY, s, s);
      ctx.fillRect(headX + 2 * s, eyeY, s, s);
    } else {
      ctx.fillRect(headX, eyeY, s, s);
      ctx.fillRect(headX + headW - s, eyeY, s, s);
    }
  }

  // 5. Pixel Arms & Equipped Weapon
  const armY = torsoTopY + s;
  if (opts.isZombie) {
    const reachX = facingLeft ? footX - Math.floor(bodyW / 2) - 2 * s : footX + Math.floor(bodyW / 2);
    fillPixelRect(ctx, reachX, armY, 2 * s, 2 * s, skin, outline);
    fillPixelRect(ctx, reachX, armY + 2 * s, 2 * s, s, shirt, outline);
  } else {
    const isAttacking =
      opts.animState === 'Attacking' || opts.animState === 'Shooting' || opts.animState === 'Combat';
    const leftArmX = footX - Math.floor(bodyW / 2) - s;
    const rightArmX = footX + Math.floor(bodyW / 2);
    fillPixelRect(ctx, leftArmX, armY - Math.round(legStride * 0.35), s, 3 * s, shirt, outline);
    fillPixelRect(
      ctx,
      rightArmX,
      armY + (isAttacking ? -s : Math.round(legStride * 0.35)),
      s,
      3 * s,
      shirt,
      outline
    );

    // 2D Pixel Equipped Weapon (Parang / Firearm)
    const wep = opts.equippedWeaponCode || 'parang_baja';
    const handX = facingLeft ? leftArmX - s : rightArmX + s;
    const handY = armY + s;

    if (wep.includes('pistol') || wep.includes('senapan')) {
      const barrelLen = wep.includes('senapan') ? 5 * s : 3 * s;
      const gunX = facingLeft ? handX - barrelLen : handX;
      fillPixelRect(ctx, gunX, handY, barrelLen, s, '#27272a', outline);
      if (opts.animState === 'Shooting') {
        const flashX = facingLeft ? gunX - 2 * s : gunX + barrelLen;
        fillPixelRect(ctx, flashX, handY - s, 2 * s, 2 * s, '#facc15', '#ea580c');
      }
    } else {
      const bladeColor = wep.includes('bambu') ? '#ca8a04' : '#e2e8f0';
      if (opts.animState === 'Attacking') {
        const slashX = facingLeft ? handX - 5 * s : handX;
        fillPixelRect(ctx, slashX, handY - 2 * s, 5 * s, s, bladeColor, outline);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(slashX, handY - 3 * s, 5 * s, s);
      } else {
        // Slim 1px wide pixel machete blade with wooden hilt
        fillPixelRect(ctx, handX, handY, s, s, '#78350f', outline);
        fillPixelRect(ctx, handX, handY - 3 * s, s, 3 * s, bladeColor, outline);
      }
    }
  }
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
  zoom: number
): void {
  const centerPt = worldToIsoPixel(b.x, 0, b.z, camX, camZ, bufferW, bufferH, zoom);
  if (
    centerPt.px < -240 * zoom ||
    centerPt.px > bufferW + 240 * zoom ||
    centerPt.py < -240 * zoom ||
    centerPt.py > bufferH + 240 * zoom
  ) {
    return;
  }

  const halfW = b.width / 2;
  const halfD = b.depth / 2;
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

  // 1. Multi-Room Checkerboard Ceramic / Workshop Interior Floor Tiles
  const floorStartX = Math.ceil(minX);
  const floorEndX = Math.floor(maxX);
  const floorStartZ = Math.ceil(minZ);
  const floorEndZ = Math.floor(maxZ);
  const halfTileW = Math.ceil((ISO_TILE_W * zoom) / 2);
  const halfTileH = Math.ceil((ISO_TILE_H * zoom) / 2);

  for (let tx = floorStartX; tx <= floorEndX; tx++) {
    for (let tz = floorStartZ; tz <= floorEndZ; tz++) {
      const pt = worldToIsoPixel(tx, 0.02, tz, camX, camZ, bufferW, bufferH, zoom);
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
      drawIsoDiamond(ctx, pt.px, pt.py, halfTileW, halfTileH, fColor, 'rgba(0,0,0,0.24)');
    }
  }

  // 2. North & West Back Exterior Walls (Scaled & colored by Dinding Part Tier: Kayu -> Batu -> Besi -> Baja)
  const wallPartTier = b.parts?.dinding?.tier || bTier;
  const wallPartLevel = b.parts?.dinding?.level || bLevel;
  const wallH = isRoofless ? 1.65 : 2.6;
  const wallThickness = 0.28 + (wallPartLevel - 1) * 0.04;

  let wallBase = '#b4a692';
  let wallShade = '#8c7f6d';
  let wallTop = '#3f3a34';

  if (b.isMainBase || wallPartLevel > 1) {
    if (wallPartTier === 'Baja') {
      wallBase = '#334155';
      wallShade = '#1e293b';
      wallTop = '#facc15';
    } else if (wallPartTier === 'Besi') {
      wallBase = '#64748b';
      wallShade = '#475569';
      wallTop = '#cbd5e1';
    } else if (wallPartTier === 'Batu') {
      wallBase = '#a8a29e';
      wallShade = '#78716c';
      wallTop = '#d6d3d1';
    } else {
      wallBase = '#9a6b43';
      wallShade = '#78502f';
      wallTop = '#b45309';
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

  // Render Jendela (Windows) along North & West back walls
  const winTier = b.parts?.jendela?.tier || 'Kayu';
  const winBreached = b.parts?.jendela ? b.parts.jendela.health <= 0 : false;
  const winColor = winBreached
    ? '#7f1d1d'
    : winTier === 'Besi'
    ? '#38bdf8'
    : winTier === 'Batu'
    ? '#cbd5e1'
    : '#f59e0b';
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

  // 3. Multi-Room 2D Pixel Art Interior Furniture & 6 Cutaway Markas Rooms
  if (b.isMainBase) {
    const rooms = b.rooms;
    // 1. Workshop (North-West — always unlocked from start): Weapon Anvil & Forge Furnace
    drawIsoBox(ctx, minX + 0.75, minZ + 0.6, minX + 2.0, minZ + 1.35, 0, 0.92, camX, camZ, bufferW, bufferH, zoom, '#ea580c', '#c2410c', '#7c2d12');
    drawIsoBox(ctx, minX + 2.1, minZ + 0.7, minX + 2.65, minZ + 1.2, 0, 0.72, camX, camZ, bufferW, bufferH, zoom, '#94a3b8', '#64748b', '#334155');

    // 2. Storage (North-Center — unlocked via material build)
    if (rooms?.storage?.unlocked) {
      drawIsoBox(ctx, b.x - 0.85, minZ + 0.55, b.x + 0.2, minZ + 1.25, 0, 0.88, camX, camZ, bufferW, bufferH, zoom, '#eab308', '#ca8a04', '#854d0e');
    }

    // 3. Defense Room (North-East — unlocked via material build)
    if (rooms?.defense?.unlocked) {
      drawIsoBox(ctx, b.x + 1.25, minZ + 0.6, maxX - 0.8, minZ + 1.35, 0, 0.98, camX, camZ, bufferW, bufferH, zoom, '#38bdf8', '#0284c7', '#0369a1');
    }

    // 4. Kitchen (South-West — unlocked via material build)
    if (rooms?.kitchen?.unlocked) {
      drawIsoBox(ctx, minX + 0.8, b.z + 0.45, minX + 2.2, b.z + 1.25, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, '#f97316', '#ea580c', '#9a3412');
    }

    // 5. Living Room (South-Center — always unlocked from start): Survivor Dipan & Radio
    drawIsoBox(ctx, b.x - 0.85, b.z + 1.5, b.x + 0.65, maxZ - 0.75, 0, 0.55, camX, camZ, bufferW, bufferH, zoom, '#84cc16', '#4d7c0f', '#365314');

    // 6. Medical Room (South-East — unlocked via material build)
    if (rooms?.medical?.unlocked) {
      drawIsoBox(ctx, b.x + 1.35, b.z + 0.45, maxX - 0.8, b.z + 1.25, 0, 0.88, camX, camZ, bufferW, bufferH, zoom, '#22c55e', '#16a34a', '#14532d');
    }
  } else if (b.zone === 'Puskesmas' || b.zone === 'Rumah Sakit') {
    drawIsoBox(ctx, minX + 0.8, b.z + 0.3, minX + 2.2, b.z + 1.4, 0, 0.65, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.65, camX, camZ, bufferW, bufferH, zoom, '#f8fafc', '#cbd5e1', '#94a3b8');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.15, camX, camZ, bufferW, bufferH, zoom, '#059669', '#047857', '#065f46');
  } else if (b.zone === 'Warung Kelontong' || b.zone === 'Minimarket' || b.zone === 'Pasar Tradisional') {
    drawIsoBox(ctx, minX + 0.8, b.z + 0.4, b.x - 1.2, b.z + 1.2, 0, 0.95, camX, camZ, bufferW, bufferH, zoom, '#b45309', '#92400e', '#78350f');
    drawIsoBox(ctx, b.x + 1.2, b.z + 0.4, maxX - 0.8, b.z + 1.2, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, '#d97706', '#b45309', '#92400e');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.8, camX, camZ, bufferW, bufferH, zoom, '#52525b', '#3f3f46', '#27272a');
    drawIsoBox(ctx, minX + 2.35, minZ + 0.7, minX + 2.85, minZ + 1.2, 0, 0.55, camX, camZ, bufferW, bufferH, zoom, '#22c55e', '#16a34a', '#15803d');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 0.95, camX, camZ, bufferW, bufferH, zoom, '#a16207', '#854d0e', '#713f12');
  } else if (b.zone === 'Pos Keamanan' || b.zone === 'Kantor Pemerintahan') {
    drawIsoBox(ctx, minX + 0.8, b.z + 0.4, b.x - 1.1, b.z + 1.2, 0, 0.75, camX, camZ, bufferW, bufferH, zoom, '#475569', '#334155', '#1e293b');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.85, camX, camZ, bufferW, bufferH, zoom, '#1e293b', '#0f172a', '#020617');
    const radioPt = worldToIsoPixel(minX + 1.5, 1.0, minZ + 1.0, camX, camZ, bufferW, bufferH, zoom);
    fillPixelRect(ctx, radioPt.px - 2, radioPt.py - 2, 4, 3, '#22c55e', '#090c0a');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.15, camX, camZ, bufferW, bufferH, zoom, '#334155', '#1e293b', '#0f172a');
  } else {
    drawIsoBox(ctx, minX + 0.8, b.z + 0.4, b.x - 1.1, b.z + 1.2, 0, 0.72, camX, camZ, bufferW, bufferH, zoom, '#78502f', '#5c3d22', '#472e19');
    drawIsoBox(ctx, minX + 0.8, minZ + 0.6, minX + 2.2, minZ + 1.4, 0, 0.65, camX, camZ, bufferW, bufferH, zoom, '#dc2626', '#991b1b', '#7f1d1d');
    drawIsoBox(ctx, b.x + 1.2, minZ + 0.6, maxX - 0.8, minZ + 1.3, 0, 1.05, camX, camZ, bufferW, bufferH, zoom, '#5c3d22', '#472e19', '#362212');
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
  zoom: number
): void {
  const centerPt = worldToIsoPixel(b.x, 0, b.z, camX, camZ, bufferW, bufferH, zoom);
  if (
    centerPt.px < -240 * zoom ||
    centerPt.px > bufferW + 240 * zoom ||
    centerPt.py < -240 * zoom ||
    centerPt.py > bufferH + 240 * zoom
  ) {
    return;
  }

  const halfW = b.width / 2;
  const halfD = b.depth / 2;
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

  const bLevel = b.parts?.dinding?.level || b.level || 1;
  const bTier = b.parts?.dinding?.tier || b.materialTier || 'Kayu';
  const wallThickness = 0.28 + (bLevel - 1) * 0.04;

  let wallBase = '#b4a692';
  let wallShade = '#8c7f6d';
  let wallTop = '#3f3a34';
  let accentStripe = '#b45309';

  if (b.isMainBase || bLevel > 1) {
    if (bTier === 'Baja') {
      wallBase = '#334155';
      wallShade = '#1e293b';
      wallTop = '#facc15';
      accentStripe = '#facc15';
    } else if (bTier === 'Besi') {
      wallBase = '#64748b';
      wallShade = '#475569';
      wallTop = '#cbd5e1';
      accentStripe = '#38bdf8';
    } else if (bTier === 'Batu') {
      wallBase = '#a8a29e';
      wallShade = '#78716c';
      wallTop = '#d6d3d1';
      accentStripe = '#f97316';
    } else {
      wallBase = '#9a6b43';
      wallShade = '#78502f';
      wallTop = '#b45309';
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

  // 4. Cutaway Front South & East Exterior Walls (Low open-top cutaway wall so interior rooms are 100% visible without a roof)
  const isWallBreached = b.parts?.dinding ? b.parts.dinding.health <= 0 : false;
  const frontWallHeight = isWallBreached
    ? 0.16
    : playerInFootprint
    ? 0.35
    : isRoofless
    ? 0.58
    : 2.6;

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

  // Pixel Door at (b.doorX, b.doorZ) — Reflects Pintu tier (Kayu, Batu, Besi) or breached state
  const doorBreached = b.parts?.pintu ? b.parts.pintu.health <= 0 : false;
  const doorTier = b.parts?.pintu?.tier || 'Kayu';
  const doorHeight = doorBreached ? 0.14 : playerInFootprint ? 0.48 : 0.95;
  const doorColor = doorBreached
    ? '#dc2626'
    : b.doorOpen
    ? '#16a34a'
    : doorTier === 'Besi'
    ? '#38bdf8'
    : doorTier === 'Batu'
    ? '#94a3b8'
    : '#7c2d12';

  drawIsoBox(
    ctx,
    b.doorX - 0.5,
    b.doorZ - 0.35,
    b.doorX + 0.5,
    b.doorZ + 0.35,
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

  // 4B. Automated Defense Turrets on Corner Walls when Defense Room is Unlocked / Upgraded
  const turretLv = b.turretLevel ?? 0;
  if (turretLv > 0) {
    const turretCorners: [number, number][] = [
      [minX + 0.4, maxZ - 0.4],
      [maxX - 0.4, maxZ - 0.4],
      [maxX - 0.4, minZ + 0.4],
    ];
    for (let ti = 0; ti < Math.min(turretLv, turretCorners.length); ti++) {
      const [tx, tz] = turretCorners[ti];
      drawIsoBox(
        ctx,
        tx - 0.35,
        tz - 0.35,
        tx + 0.35,
        tz + 0.35,
        frontWallHeight,
        frontWallHeight + 0.65,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        '#facc15',
        '#475569',
        '#1e293b'
      );
    }
  }

  // 4C. CoC-Style Visual Wall Damage Cracks & Rubble when Destruction Percent > 0
  const destruction = b.destructionPercent ?? 0;
  if (destruction > 0) {
    const numRubble = Math.min(6, Math.ceil(destruction / 18));
    for (let ri = 0; ri < numRubble; ri++) {
      const rx = minX + 1.0 + ((ri * 2.3) % Math.max(2, b.width - 2));
      const rz = maxZ - 0.2;
      drawIsoBox(
        ctx,
        rx - 0.3,
        rz - 0.3,
        rx + 0.3,
        rz + 0.3,
        0,
        0.35,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        '#7f1d1d',
        '#44403c',
        '#1c1917'
      );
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
 * Draws a 2D Isometric Pixel Art Indonesian Vehicle (Bajaj, Motor Bebek, Angkot, Pickup, Mobil Polisi, Ambulans).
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
  let vxHalf = 1.15;
  let vzHalf = 0.75;
  let bodyH = 1.05;
  let topColor = '#3b82f6';
  let leftColor = '#2563eb';
  let rightColor = '#1d4ed8';
  const nameLower = v.name.toLowerCase();
  const isBajaj = nameLower.includes('bajaj');
  const isAmbulans = nameLower.includes('ambulans') || v.type === 'van';
  const isPolisi = nameLower.includes('polisi') || nameLower.includes('patroli');

  if (isBajaj) {
    vxHalf = 0.85;
    vzHalf = 0.65;
    bodyH = 1.0;
    topColor = '#f97316';
    leftColor = '#ea580c';
    rightColor = '#c2410c';
  } else if (v.type === 'motor') {
    vxHalf = 0.7;
    vzHalf = 0.35;
    bodyH = 0.72;
    topColor = '#dc2626';
    leftColor = '#b91c1c';
    rightColor = '#991b1b';
  } else if (v.type === 'pickup' || v.type === 'truk') {
    vxHalf = 1.35;
    vzHalf = 0.82;
    bodyH = 1.0;
    topColor = '#52525b';
    leftColor = '#3f3f46';
    rightColor = '#27272a';
  } else if (isPolisi) {
    topColor = '#e2e8f0';
    leftColor = '#334155';
    rightColor = '#1e293b';
  } else if (isAmbulans) {
    vxHalf = 1.4;
    vzHalf = 0.85;
    bodyH = 1.25;
    topColor = '#f8fafc';
    leftColor = '#e2e8f0';
    rightColor = '#cbd5e1';
  }

  const outline = isNearby ? '#86efac' : '#090c0a';

  // Ground shadow under vehicle
  const centerGround = worldToIsoPixel(v.x, 0, v.z, camX, camZ, bufferW, bufferH, zoom);
  drawIsoDiamond(
    ctx,
    centerGround.px,
    centerGround.py,
    Math.round(vxHalf * ISO_TILE_W * 0.55 * zoom),
    Math.round(vzHalf * ISO_TILE_H * 0.65 * zoom),
    'rgba(0,0,0,0.38)'
  );

  // Wheels tucked neatly under chassis corners
  const w1 = worldToIsoPixel(v.x - vxHalf * 0.6, 0.1, v.z + vzHalf * 0.88, camX, camZ, bufferW, bufferH, zoom);
  const w2 = worldToIsoPixel(v.x + vxHalf * 0.6, 0.1, v.z + vzHalf * 0.88, camX, camZ, bufferW, bufferH, zoom);
  const w3 = worldToIsoPixel(v.x + vxHalf * 0.88, 0.1, v.z - vzHalf * 0.55, camX, camZ, bufferW, bufferH, zoom);
  const wheelR = Math.max(2, Math.round(2.5 * zoom));
  fillPixelRect(ctx, w1.px - wheelR, w1.py - wheelR, wheelR * 2, wheelR * 2, '#18181b', '#090c0a');
  fillPixelRect(ctx, w2.px - wheelR, w2.py - wheelR, wheelR * 2, wheelR * 2, '#18181b', '#090c0a');
  fillPixelRect(ctx, w3.px - wheelR, w3.py - wheelR, wheelR * 2, wheelR * 2, '#18181b', '#090c0a');

  // Lower Chassis
  drawIsoBox(
    ctx,
    v.x - vxHalf,
    v.z - vzHalf,
    v.x + vxHalf,
    v.z + vzHalf,
    0.16,
    bodyH * 0.58,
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

  // Upper Cabin / Windshield
  if (v.type !== 'motor') {
    drawIsoBox(
      ctx,
      v.x - vxHalf * 0.55,
      v.z - vzHalf * 0.82,
      v.x + vxHalf * 0.42,
      v.z + vzHalf * 0.82,
      bodyH * 0.58,
      bodyH,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      topColor,
      '#1e3a5f',
      '#172554',
      outline
    );
  }

  // Ambulance Red Cross or Police Siren Bar
  const roofCenter = worldToIsoPixel(v.x, bodyH + 0.08, v.z, camX, camZ, bufferW, bufferH, zoom);
  if (isAmbulans) {
    fillPixelRect(ctx, roofCenter.px - 2, roofCenter.py - 1, 5, 2, '#dc2626');
    fillPixelRect(ctx, roofCenter.px - 1, roofCenter.py - 2, 2, 5, '#dc2626');
  } else if (isPolisi) {
    fillPixelRect(ctx, roofCenter.px - 2, roofCenter.py - 1, 2, 2, '#ef4444');
    fillPixelRect(ctx, roofCenter.px, roofCenter.py - 1, 2, 2, '#3b82f6');
  }
}

/**
 * Draws a 2D Isometric Pixel Art Tropical Tree (Pohon Pisang, Kelapa, Beringin)
 * or Indonesian Street Prop (Tiang Listrik PLN, Tong Bakar).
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
  now: number
): void {
  const base = worldToIsoPixel(wx, 0, wz, camX, camZ, bufferW, bufferH, zoom);
  if (base.px < -60 || base.px > bufferW + 60 || base.py < -60 || base.py > bufferH + 60) return;
  const s = Math.max(1, Math.round(zoom));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(base.px - 5 * s, base.py - 2 * s, 10 * s, 3 * s);

  if (kind === 'pole') {
    fillPixelRect(ctx, base.px - s, base.py - 24 * s, 2 * s, 24 * s, '#78716c', '#1c1917');
    fillPixelRect(ctx, base.px - 5 * s, base.py - 22 * s, 10 * s, 2 * s, '#57534e', '#1c1917');
    return;
  }

  if (kind === 'drum') {
    fillPixelRect(ctx, base.px - 3 * s, base.py - 8 * s, 6 * s, 8 * s, '#44403c', '#090c0a');
    const flicker = Math.round(Math.sin(now * 0.015 + wx) * s);
    fillPixelRect(ctx, base.px - 2 * s, base.py - (11 + flicker) * s, 4 * s, 3 * s, '#ea580c');
    fillPixelRect(ctx, base.px - s, base.py - (10 + flicker) * s, 2 * s, 2 * s, '#fef08a');
    return;
  }

  const trunkH = kind === 'coconut' ? 16 * s : kind === 'banyan' ? 12 * s : 9 * s;
  const trunkW = kind === 'banyan' ? 3 * s : 2 * s;
  fillPixelRect(
    ctx,
    base.px - Math.floor(trunkW / 2),
    base.py - trunkH,
    trunkW,
    trunkH,
    kind === 'banana' ? '#4d7c0f' : '#5c3a21',
    '#090c0a'
  );

  const topY = base.py - trunkH;
  if (kind === 'banana') {
    fillPixelRect(ctx, base.px - 8 * s, topY - 3 * s, 16 * s, 4 * s, '#3f6212', '#090c0a');
    fillPixelRect(ctx, base.px - 5 * s, topY - 6 * s, 10 * s, 4 * s, '#65a30d', '#090c0a');
  } else if (kind === 'coconut') {
    fillPixelRect(ctx, base.px - 9 * s, topY - 3 * s, 18 * s, 3 * s, '#15803d', '#090c0a');
    fillPixelRect(ctx, base.px - 3 * s, topY - 7 * s, 6 * s, 7 * s, '#16a34a', '#090c0a');
    fillPixelRect(ctx, base.px - 2 * s, topY, 2 * s, 2 * s, '#78350f');
    fillPixelRect(ctx, base.px + s, topY, 2 * s, 2 * s, '#78350f');
  } else {
    fillPixelRect(ctx, base.px - 10 * s, topY - 4 * s, 20 * s, 6 * s, '#1e3a1e', '#090c0a');
    fillPixelRect(ctx, base.px - 7 * s, topY - 8 * s, 14 * s, 5 * s, '#274e27', '#090c0a');
    fillPixelRect(ctx, base.px - 4 * s, topY - 11 * s, 8 * s, 4 * s, '#346632', '#090c0a');
  }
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

/**
 * Main 2D Isometric Pixel Art Frame Renderer.
 * Renders the complete Project Zombied: Indonesia Survival world in pure 2D Isometric Pixel Art.
 */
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
  floatingTexts: FloatingCombatText2D[]
): void {
  ctx.imageSmoothingEnabled = false;
  const zoom = clamp(sim.cameraZoom || 1.0, 0.55, 2.2);

  // 1. Clear background with Project Zomboid base survival turf tone
  ctx.fillStyle = '#2f4222';
  ctx.fillRect(0, 0, bufferW, bufferH);

  // 2. Render Visible 2D Isometric Ground Tiles (Grass Dither, Sidewalk, Asphalt Road, Crosswalk)
  const tileRadius = Math.ceil(22 / zoom);
  const centerTX = Math.round(camX);
  const centerTZ = Math.round(camZ);
  const halfTileW = Math.ceil((ISO_TILE_W * zoom) / 2);
  const halfTileH = Math.ceil((ISO_TILE_H * zoom) / 2);

  for (let tx = centerTX - tileRadius; tx <= centerTX + tileRadius; tx++) {
    for (let tz = centerTZ - tileRadius; tz <= centerTZ + tileRadius; tz++) {
      const pt = worldToIsoPixel(tx, 0, tz, camX, camZ, bufferW, bufferH, zoom);
      if (
        pt.px < -halfTileW * 2 ||
        pt.px > bufferW + halfTileW * 2 ||
        pt.py < -halfTileH * 2 ||
        pt.py > bufferH + halfTileH * 2
      ) {
        continue;
      }

      const h = tileHash(tx, tz);
      const isRoadX = Math.abs(tx) <= 3;
      const isRoadZ = Math.abs(tz) <= 3;
      const isSidewalkX = Math.abs(tx) === 4;
      const isSidewalkZ = Math.abs(tz) === 4;

      if (isRoadX || isRoadZ) {
        const roadTone = (h & 1) === 0 ? '#2b2f33' : '#262a2e';
        drawIsoDiamond(ctx, pt.px, pt.py, halfTileW + 1, halfTileH + 1, roadTone);

        if ((Math.abs(tx) === 4 && Math.abs(tz) <= 2) || (Math.abs(tz) === 4 && Math.abs(tx) <= 2)) {
          drawIsoDiamond(
            ctx,
            pt.px,
            pt.py,
            Math.floor(halfTileW * 0.65),
            Math.floor(halfTileH * 0.65),
            '#d6d3d1'
          );
        } else if (tx === 0 && !isRoadZ && Math.abs(tz) % 2 === 0) {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(pt.px - 1, pt.py - 1, 2, 2);
        } else if (tz === 0 && !isRoadX && Math.abs(tx) % 2 === 0) {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(pt.px - 1, pt.py - 1, 2, 2);
        }
      } else if (isSidewalkX || isSidewalkZ) {
        const curbColor = (tx + tz) % 2 === 0 ? '#646a73' : '#525861';
        drawIsoDiamond(ctx, pt.px, pt.py, halfTileW + 1, halfTileH + 1, curbColor, '#383d45');
      } else {
        // Fast 2D Pixel Art Grass Turf Dithering & Tuft Detailing (zero polygon path overhead)
        const variant = h & 3;
        if (variant === 1) {
          ctx.fillStyle = '#354a27';
          ctx.fillRect(pt.px - 4, pt.py - 2, 8, 4);
        } else if (variant === 2) {
          ctx.fillStyle = '#27381b';
          ctx.fillRect(pt.px - 4, pt.py - 2, 8, 4);
        }
        if ((h & 7) === 0) {
          ctx.fillStyle = '#4d6b37';
          ctx.fillRect(pt.px - 1, pt.py - 1, 1, 2);
          ctx.fillRect(pt.px + 1, pt.py - 2, 1, 2);
        } else if ((h & 15) === 1) {
          ctx.fillStyle = '#4a3b2c';
          ctx.fillRect(pt.px - 1, pt.py, 2, 1);
        }
      }
    }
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

  // 4. Draw Farming Plots
  for (const plot of sim.farmingPlots) {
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
      '#452c1e',
      '#362217',
      '#291911'
    );
    const pt = worldToIsoPixel(plot.x, 0.18, plot.z, camX, camZ, bufferW, bufferH, zoom);
    const s = Math.max(1, Math.round(zoom));
    const cropH = (1 + plot.stage) * 2 * s;
    const fruitColor =
      plot.cropType === 'Cabai' || plot.cropType === 'Tomat'
        ? '#dc2626'
        : plot.cropType === 'Jagung' || plot.cropType === 'Pisang'
        ? '#eab308'
        : '#22c55e';
    for (const [ox, oy] of [
      [-3 * s, -2 * s],
      [3 * s, -2 * s],
      [-3 * s, 2 * s],
      [3 * s, 2 * s],
    ]) {
      fillPixelRect(ctx, pt.px + ox - s, pt.py + oy - cropH, 2 * s, cropH, '#16a34a', '#090c0a');
      if (plot.stage >= 2) {
        fillPixelRect(ctx, pt.px + ox - s, pt.py + oy - cropH - s, 2 * s, 2 * s, fruitColor);
      }
    }
  }

  // 5. Depth-Sorted Painter's Algorithm Render Queue
  interface RenderSortable {
    depth: number;
    draw: () => void;
  }
  const renderQueue: RenderSortable[] = [];

  for (const b of sim.buildings) {
    const halfW = b.width / 2;
    const halfD = b.depth / 2;
    // Back layer (Floor, North/West back walls, interior partitions & furniture) draws behind characters inside the building
    renderQueue.push({
      depth: (b.x - halfW) + (b.z - halfD) - 0.5,
      draw: () => drawPixelBuildingBackAndInterior2D(ctx, b, sim, camX, camZ, bufferW, bufferH, zoom),
    });
    // Front layer (South/East exterior walls, front door, and roof) draws in front of interior floors/characters (and cuts away when player enters)
    renderQueue.push({
      depth: (b.x + halfW) + (b.z + halfD) - 0.2,
      draw: () => drawPixelBuildingFrontAndRoof2D(ctx, b, sim, camX, camZ, bufferW, bufferH, zoom),
    });
  }

  for (const c of sim.containers) {
    renderQueue.push({
      depth: c.x + c.z + 0.1,
      draw: () => {
        const isNearby = sim.nearbyContainerId === c.id;
        const isMedical =
          c.zone === 'Puskesmas' ||
          c.name.toLowerCase().includes('medis') ||
          c.name.toLowerCase().includes('puskesmas');
        const topC = isMedical ? '#f8fafc' : '#b45309';
        const leftC = isMedical ? '#cbd5e1' : '#92400e';
        const rightC = isMedical ? '#94a3b8' : '#78350f';
        const outline = isNearby ? '#facc15' : '#090c0a';

        drawIsoBox(
          ctx,
          c.x - 0.45,
          c.z - 0.45,
          c.x + 0.45,
          c.z + 0.45,
          0,
          0.65,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom,
          topC,
          leftC,
          rightC,
          outline
        );

        const pt = worldToIsoPixel(c.x, 0.72, c.z, camX, camZ, bufferW, bufferH, zoom);
        if (isMedical) {
          fillPixelRect(ctx, pt.px - 2, pt.py - 1, 5, 2, '#dc2626');
          fillPixelRect(ctx, pt.px - 1, pt.py - 2, 2, 5, '#dc2626');
        }
        if (isNearby) {
          fillPixelRect(ctx, pt.px - 5, pt.py - 12, 10, 8, '#111512', '#facc15');
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 6px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('E', pt.px, pt.py - 8);
        }
      },
    });
  }

  for (const s of sim.structures) {
    if (s.health <= 0) continue;
    renderQueue.push({
      depth: s.x + s.z,
      draw: () => {
        if (s.type === 'api_unggun') {
          const pt = worldToIsoPixel(s.x, 0, s.z, camX, camZ, bufferW, bufferH, zoom);
          const sc = Math.max(1, Math.round(zoom));
          fillPixelRect(ctx, pt.px - 4 * sc, pt.py - 2 * sc, 8 * sc, 3 * sc, '#57534e', '#090c0a');
          fillPixelRect(ctx, pt.px - 3 * sc, pt.py - 3 * sc, 6 * sc, 2 * sc, '#451a03', '#090c0a');
          const fH = (4 + Math.round(Math.sin(now * 0.018) * 1.5)) * sc;
          fillPixelRect(ctx, pt.px - 2 * sc, pt.py - 2 * sc - fH, 4 * sc, fH, '#ea580c');
          fillPixelRect(
            ctx,
            pt.px - sc,
            pt.py - 2 * sc - Math.floor(fH * 0.7),
            2 * sc,
            Math.floor(fH * 0.7),
            '#fef08a'
          );
        } else {
          const topC = s.type === 'dinding_bata' ? '#78716c' : '#854d0e';
          const leftC = s.type === 'dinding_bata' ? '#57534e' : '#713f12';
          drawIsoBox(
            ctx,
            s.x - 0.75,
            s.z - 0.2,
            s.x + 0.75,
            s.z + 0.2,
            0,
            1.15,
            camX,
            camZ,
            bufferW,
            bufferH,
            zoom,
            topC,
            leftC,
            '#422006'
          );
        }
      },
    });
  }

  for (const v of sim.vehicles) {
    renderQueue.push({
      depth: v.x + v.z,
      draw: () =>
        drawPixelVehicle2D(
          ctx,
          v,
          sim.nearbyVehicleId === v.id,
          camX,
          camZ,
          bufferW,
          bufferH,
          zoom
        ),
    });
  }

  for (const prop of STATIC_PIXEL_PROPS) {
    renderQueue.push({
      depth: prop.x + prop.z,
      draw: () =>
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
          now
        ),
    });
  }

  for (const npc of sim.npcs || []) {
    renderQueue.push({
      depth: npc.x + npc.z,
      draw: () => {
        const pt = worldToIsoPixel(npc.x, 0, npc.z, camX, camZ, bufferW, bufferH, zoom);
        if (pt.px < -40 || pt.px > bufferW + 40 || pt.py < -40 || pt.py > bufferH + 40) return;

        drawIsoDiamond(
          ctx,
          pt.px,
          pt.py,
          Math.round(7 * zoom),
          Math.round(3.5 * zoom),
          'rgba(56, 189, 248, 0.2)',
          sim.nearbyNpcId === npc.id ? '#facc15' : '#38bdf8'
        );

        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          isNpc: true,
          skinColor: npc.skinColor,
          shirtColor: npc.shirtColor,
          pantsColor: npc.pantsColor,
          hairColor: npc.hairColor || '#18181b',
          compassDir: getCompassDirection8(npc.rotation),
          animState: npc.state,
          walkPhase: now * 0.008 + npc.spawnX,
          equippedWeaponCode: npc.role === 'Petugas Keamanan' ? 'pistol_rakitan' : 'parang_baja',
          npcRole: npc.role,
        });

        const barW = 14;
        const bx = pt.px - Math.floor(barW / 2);
        const by = pt.py - Math.round(21 * zoom);
        fillPixelRect(ctx, bx, by, barW, 2, '#090c0a', '#090c0a');
        fillPixelRect(
          ctx,
          bx,
          by,
          Math.max(1, Math.round((npc.health / Math.max(1, npc.maxHealth)) * barW)),
          2,
          '#22c55e'
        );
      },
    });
  }

  for (const rp of Object.values(sim.remotePlayers || {})) {
    renderQueue.push({
      depth: rp.x + rp.z,
      draw: () => {
        const pt = worldToIsoPixel(rp.x, 0, rp.z, camX, camZ, bufferW, bufferH, zoom);
        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          skinColor: '#d97706',
          shirtColor: rp.shirtColor || '#0284c7',
          pantsColor: '#1e293b',
          hairColor: '#18181b',
          compassDir: getCompassDirection8(rp.rotation),
          animState: rp.animState,
          walkPhase: now * 0.01,
          equippedWeaponCode: rp.equippedItemCode,
        });
      },
    });
  }

  for (const z of sim.zombies) {
    renderQueue.push({
      depth: z.x + z.z + (z.state === 'Dead' ? -0.35 : 0),
      draw: () => {
        const pt = worldToIsoPixel(z.x, 0, z.z, camX, camZ, bufferW, bufferH, zoom);
        if (pt.px < -40 || pt.px > bufferW + 40 || pt.py < -40 || pt.py > bufferH + 40) return;

        if (z.state !== 'Dead' && z.windupTimer > 0) {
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

        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: true,
          skinColor: '#657359',
          shirtColor: z.shirtColor || '#4b5563',
          pantsColor: '#1f2937',
          hairColor: '#18181b',
          compassDir: getCompassDirection8(z.rotation),
          animState: z.state,
          walkPhase: now * (z.state === 'Chasing' ? 0.013 : 0.007) + z.spawnX,
          zombieVariant: z.variant,
          zombieArchetype: z.archetype,
          hitFlash: z.hitFlashTimer > 0,
          isDead: z.state === 'Dead',
        });

        if (z.state !== 'Dead') {
          const headY = pt.py - Math.round((z.archetype === 'tanker' ? 24 : 21) * zoom);
          if (z.health < z.maxHealth || z.state === 'Chasing' || z.state === 'Attacking') {
            const barW = 13;
            const bx = pt.px - Math.floor(barW / 2);
            fillPixelRect(ctx, bx, headY, barW, 2, '#18181b', '#090c0a');
            const hpRatio = clamp(z.health / Math.max(1, z.maxHealth), 0, 1);
            const barColor =
              z.archetype === 'tanker'
                ? '#a855f7'
                : z.archetype === 'sprinter'
                ? '#f97316'
                : '#ef4444';
            fillPixelRect(ctx, bx, headY, Math.max(1, Math.round(barW * hpRatio)), 2, barColor);
          }

          if (z.windupTimer > 0) {
            fillPixelRect(ctx, pt.px - 3, headY - 9, 6, 7, '#dc2626', '#090c0a');
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(pt.px, headY - 8, 1, 3);
            ctx.fillRect(pt.px, headY - 4, 1, 1);
          }
        }
      },
    });
  }

  if (!sim.drivingVehicleId) {
    const equipped = sim.inventory.find((i) => i.isEquipped) || sim.inventory[0];
    renderQueue.push({
      depth: sim.playerX + sim.playerZ,
      draw: () => {
        const pt = worldToIsoPixel(sim.playerX, 0, sim.playerZ, camX, camZ, bufferW, bufferH, zoom);
        drawPixelCharacterSprite(ctx, pt.px, pt.py, zoom, {
          isZombie: false,
          isPlayer: true,
          skinColor: sim.appearance.skinColor || '#d97706',
          shirtColor: sim.appearance.shirtColor || '#991b1b',
          pantsColor: sim.appearance.pantsColor || '#1e293b',
          hairColor: sim.appearance.hairColor || '#18181b',
          compassDir: sim.compassDir || 'S',
          animState: sim.animState,
          walkPhase: walkCycleDistance * 2.8,
          isCrouching: sim.isCrouching,
          equippedWeaponCode: equipped?.itemCode || 'parang_baja',
        });
      },
    });
  }

  renderQueue.sort((a, b) => a.depth - b.depth);
  for (const item of renderQueue) {
    item.draw();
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

  // 6. 2D Pixel Blood & Spark Particles
  for (const p of particles) {
    if (p.life <= 0) continue;
    const pt = worldToIsoPixel(p.x, p.y, p.z, camX, camZ, bufferW, bufferH, zoom);
    ctx.fillStyle = p.color;
    const sz = Math.max(1, Math.round(p.size * zoom));
    ctx.fillRect(pt.px, pt.py, sz, sz);
  }

  // 7. Floating 2D Pixel Combat Damage Numbers
  for (const ft of floatingTexts) {
    if (ft.life <= 0) continue;
    const pt = worldToIsoPixel(ft.x, ft.y, ft.z, camX, camZ, bufferW, bufferH, zoom);
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c0a';
    ctx.fillText(ft.text, pt.px + 1, pt.py + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pt.px, pt.py);
  }

  // 8. 2D Pixel Aim Crosshair Reticle
  if (sim.gameState === 'playing') {
    const aimPt = worldToIsoPixel(pointerWorldX, 0.8, pointerWorldZ, camX, camZ, bufferW, bufferH, zoom);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(aimPt.px - 4, aimPt.py, 3, 1);
    ctx.fillRect(aimPt.px + 2, aimPt.py, 3, 1);
    ctx.fillRect(aimPt.px, aimPt.py - 4, 1, 3);
    ctx.fillRect(aimPt.px, aimPt.py + 2, 1, 3);
  }

  // 9. Project Zomboid 2D Day/Night Ambient Lighting & Flashlight Vision Cone
  const isNight = sim.timeOfDay < 5.5 || sim.timeOfDay > 18.5;
  const isDuskOrDawn =
    (sim.timeOfDay >= 5.5 && sim.timeOfDay < 7.0) ||
    (sim.timeOfDay >= 17.0 && sim.timeOfDay <= 18.5);

  if (isNight || isDuskOrDawn) {
    ctx.fillStyle = isNight ? 'rgba(6, 10, 18, 0.52)' : 'rgba(120, 53, 15, 0.22)';
    ctx.fillRect(0, 0, bufferW, bufferH);
  }

  if (sim.flashlightOn && sim.gameState === 'playing') {
    const playerPt = worldToIsoPixel(sim.playerX, 0.9, sim.playerZ, camX, camZ, bufferW, bufferH, zoom);
    const beamTargetPt = worldToIsoPixel(
      sim.playerX + Math.sin(sim.playerRotation) * 9,
      0.5,
      sim.playerZ + Math.cos(sim.playerRotation) * 9,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );
    const beamAngle = Math.atan2(beamTargetPt.py - playerPt.py, beamTargetPt.px - playerPt.px);
    const beamLen = 85 * zoom;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.moveTo(playerPt.px, playerPt.py);
    ctx.arc(playerPt.px, playerPt.py, beamLen, beamAngle - 0.38, beamAngle + 0.38);
    ctx.closePath();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.18)';
    ctx.fill();
    ctx.restore();
  }

  // 10. 2D Pixel Tropical Rain, Storm & Fog
  if (sim.weather === 'Hujan' || sim.weather === 'Badai') {
    const dropCount = sim.weather === 'Badai' ? 75 : 42;
    ctx.fillStyle =
      sim.weather === 'Badai' ? 'rgba(186, 230, 253, 0.78)' : 'rgba(125, 211, 252, 0.58)';
    const tickStep = Math.floor(now * 0.2);
    for (let r = 0; r < dropCount; r++) {
      const rx = (r * 73 + tickStep * 2) % bufferW;
      const ry = (r * 47 + tickStep * 5) % bufferH;
      ctx.fillRect(rx, ry, 1, 4);
      ctx.fillRect(rx - 1, ry + 4, 1, 3);
    }
  } else if (sim.weather === 'Kabut') {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.fillRect(0, 0, bufferW, bufferH);
  }

  // 11. Authentic 2D Retro Pixel Scanline Pass
  const pixelMeta = getPixelResolutionMeta(sim.pixelResolutionMode || 'PIXEL_2D_STD');
  if (pixelMeta.scanlines) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    for (let sy = 0; sy < bufferH; sy += 2) {
      ctx.fillRect(0, sy, bufferW, 1);
    }
  }
}
