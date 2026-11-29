import type { CharacterSpriteOptions } from './pixelCharacterRenderer';
import type { BossKind, ZombieInstance } from './types';

// ============================================================================
// 32-BIT CHIBI ANIME WATERCOLOR 3D CHARACTER, NPC, ZOMBIE & BOSS RENDERER
// Hand-inked warm sepia outlines, 3D cel-shaded watercolor gradients, luminous
// anime eyes, expressive chibi proportions (~1:2.1 head-to-body), full live
// customization sync & animated weapon/action poses.
// ============================================================================

interface WatercolorTone {
  light: string;
  base: string;
  shadow: string;
  deep: string;
  ink: string;
}

const TONE_CACHE = new Map<string, WatercolorTone>();

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function parseHex(hex: string): [number, number, number] {
  const c = (hex || '#64748b').replace('#', '').trim();
  if (c.length === 3) {
    return [
      parseInt(c[0] + c[0], 16) || 100,
      parseInt(c[1] + c[1], 16) || 100,
      parseInt(c[2] + c[2], 16) || 100,
    ];
  }
  if (c.length >= 6) {
    return [
      parseInt(c.slice(0, 2), 16) || 0,
      parseInt(c.slice(2, 4), 16) || 0,
      parseInt(c.slice(4, 6), 16) || 0,
    ];
  }
  return [100, 116, 139];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  return a >= 0.999
    ? `rgb(${clamp255(r)},${clamp255(g)},${clamp255(b)})`
    : `rgba(${clamp255(r)},${clamp255(g)},${clamp255(b)},${a.toFixed(2)})`;
}

/**
 * Generates a rich 32-bit watercolor palette with warm sunlit highlight
 * and cool plum/indigo watercolor core shadow (classic Japanese anime shading).
 */
function getWatercolorTone(hex: string): WatercolorTone {
  const key = hex || '#64748b';
  const hit = TONE_CACHE.get(key);
  if (hit) return hit;
  const [r, g, b] = parseHex(key);
  const tone: WatercolorTone = {
    // Warm sunlit cream-shifted highlight
    light: rgbStr(r * 1.18 + 34, g * 1.16 + 30, b * 1.1 + 20),
    // Soft vibrant watercolor pigment
    base: rgbStr(r * 1.04 + 6, g * 1.04 + 6, b * 1.03 + 6),
    // Cool violet/indigo watercolor shadow
    shadow: rgbStr(r * 0.72 - 6, g * 0.7 - 4, b * 0.8 + 10),
    // Deep ambient occlusion crease
    deep: rgbStr(r * 0.48 - 8, g * 0.46 - 6, b * 0.58 + 10),
    // Warm sepia-charcoal ink line
    ink: rgbStr(r * 0.22 + 18, g * 0.18 + 14, b * 0.24 + 18),
  };
  if (TONE_CACHE.size > 240) TONE_CACHE.clear();
  TONE_CACHE.set(key, tone);
  return tone;
}

const WARM_INK = '#251d21';

function drawRoundedCapsule(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  tone: WatercolorTone,
  outlineWidth: number
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(ang);

  const grad = ctx.createLinearGradient(0, -radius, 0, radius);
  grad.addColorStop(0, tone.light);
  grad.addColorStop(0.52, tone.base);
  grad.addColorStop(1, tone.shadow);

  ctx.beginPath();
  ctx.roundRect(-radius * 0.85, -radius, len + radius * 1.7, radius * 2, radius);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = WARM_INK;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();
  ctx.restore();
}

function draw3DSphereBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tone: WatercolorTone,
  outlineWidth: number,
  strokeCol = WARM_INK
): void {
  const grad = ctx.createRadialGradient(
    cx - rx * 0.32,
    cy - ry * 0.34,
    Math.max(0.5, rx * 0.12),
    cx,
    cy,
    Math.max(rx, ry) * 1.15
  );
  grad.addColorStop(0, tone.light);
  grad.addColorStop(0.56, tone.base);
  grad.addColorStop(1, tone.shadow);

  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  if (outlineWidth > 0) {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = outlineWidth;
    ctx.stroke();
  }
}

function drawChibiWeapon3D(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  weaponCode: string,
  facingX: number,
  swingAngle: number,
  isShooting: boolean,
  isAttacking: boolean,
  u: number,
  outlineW: number
): void {
  const code = (weaponCode || 'parang_baja').toLowerCase();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(facingX < 0 ? -1 : 1, 1);
  ctx.rotate(swingAngle);

  const isPistol = code.includes('pistol') || code.includes('revolver');
  const isRifle = code.includes('senapan') || code.includes('ss2') || code.includes('smg') || code.includes('sniper');
  const isShotgun = code.includes('shotgun');
  const isBow = code.includes('busur');
  const isAxe = code.includes('kapak');
  const isHammer = code.includes('palu') || code.includes('kunci_inggris') || code.includes('linggis') || code.includes('tongkat');
  const isSpear = code.includes('tombak');

  if (isPistol) {
    // Chunky 32-bit chibi tactical pistol with glossy slide highlight
    const gunGrad = ctx.createLinearGradient(0, -3 * u, 0, 2 * u);
    gunGrad.addColorStop(0, '#cbd5e1');
    gunGrad.addColorStop(0.5, '#64748b');
    gunGrad.addColorStop(1, '#334155');
    ctx.fillStyle = '#5c3a21';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-1.5 * u, -0.5 * u, 3.2 * u, 4.4 * u, 0.9 * u);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gunGrad;
    ctx.beginPath();
    ctx.roundRect(-1.8 * u, -2.6 * u, 8.6 * u, 3.2 * u, 0.9 * u);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(0.2 * u, -2.1 * u, 5.2 * u, 0.7 * u);

    if (isShooting) {
      const mGrad = ctx.createRadialGradient(8.2 * u, -1.0 * u, 0.5 * u, 8.2 * u, -1.0 * u, 5.5 * u);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.45, '#fde047');
      mGrad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(8.2 * u, -1.0 * u, 5.5 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isRifle || isShotgun) {
    const bodyGrad = ctx.createLinearGradient(0, -3 * u, 0, 2 * u);
    bodyGrad.addColorStop(0, '#94a3b8');
    bodyGrad.addColorStop(0.55, '#475569');
    bodyGrad.addColorStop(1, '#1e293b');
    // Stock
    ctx.fillStyle = isShotgun ? '#92400e' : '#334155';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-5.8 * u, -1.5 * u, 5.5 * u, 3.3 * u, 0.9 * u);
    ctx.fill();
    ctx.stroke();
    // Receiver & long barrel
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-1.5 * u, -2.5 * u, 13.5 * u, 2.8 * u, 0.8 * u);
    ctx.fill();
    ctx.stroke();
    // Magazine or pump guard
    ctx.fillStyle = isShotgun ? '#b45309' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(2.2 * u, 0.1 * u, isShotgun ? 5.2 * u : 2.3 * u, isShotgun ? 1.8 * u : 4.2 * u, 0.6 * u);
    ctx.fill();
    ctx.stroke();
    // Scope / sight rail
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1.5 * u, -3.4 * u, 3.6 * u, 1.0 * u);

    if (isShooting) {
      const mGrad = ctx.createRadialGradient(13.2 * u, -1.1 * u, 0.6 * u, 13.2 * u, -1.1 * u, 6.8 * u);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.45, '#fef08a');
      mGrad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(13.2 * u, -1.1 * u, 6.8 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isBow) {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1.5, 2.0 * u);
    ctx.beginPath();
    ctx.arc(-1.5 * u, 0, 7.2 * u, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(0.8, 0.7 * u);
    ctx.beginPath();
    ctx.moveTo(1.5 * u, -6.5 * u);
    ctx.lineTo(1.5 * u, 6.5 * u);
    ctx.stroke();
    // Arrow
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(1, 1.1 * u);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9.5 * u, 0);
    ctx.stroke();
  } else if (isAxe || isHammer) {
    // Handle
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-1.2 * u, -10.5 * u, 2.4 * u, 12.5 * u, 0.8 * u);
    ctx.fill();
    ctx.stroke();
    // Sculpted 3D metallic head
    const mGrad = ctx.createLinearGradient(-4 * u, -11 * u, 5 * u, -6 * u);
    mGrad.addColorStop(0, '#f1f5f9');
    mGrad.addColorStop(0.55, '#94a3b8');
    mGrad.addColorStop(1, '#475569');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    if (isAxe) {
      ctx.moveTo(0.8 * u, -10.4 * u);
      ctx.quadraticCurveTo(7.4 * u, -11.4 * u, 6.8 * u, -5.8 * u);
      ctx.quadraticCurveTo(3.2 * u, -5.5 * u, 0.8 * u, -6.8 * u);
      ctx.closePath();
    } else {
      ctx.roundRect(-4.6 * u, -11.5 * u, 9.2 * u, 4.2 * u, 1.1 * u);
    }
    ctx.fill();
    ctx.stroke();
  } else if (isSpear) {
    ctx.fillStyle = '#a16207';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-1.0 * u, -13 * u, 2.0 * u, 18 * u, 0.7 * u);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -17.5 * u);
    ctx.lineTo(2.4 * u, -12.4 * u);
    ctx.lineTo(-2.4 * u, -12.4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic Heroic Chibi Machete / Parang / Katana with gleaming steel gradient!
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-1.3 * u, -1.6 * u, 2.6 * u, 4.4 * u, 0.8 * u);
    ctx.fill();
    ctx.stroke();
    // Brass handguard
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-2.6 * u, -2.5 * u, 5.2 * u, 1.5 * u, 0.6 * u);
    ctx.fill();
    ctx.stroke();
    // Curved gleaming steel blade
    const bladeGrad = ctx.createLinearGradient(-2 * u, -12.5 * u, 3 * u, -2 * u);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.45, '#cbd5e1');
    bladeGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(-1.2 * u, -2.5 * u);
    ctx.lineTo(-1.0 * u, -12.2 * u);
    ctx.quadraticCurveTo(2.4 * u, -13.4 * u, 3.0 * u, -9.2 * u);
    ctx.lineTo(1.5 * u, -2.5 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft anime watercolor slash trail ribbon while attacking!
    if (isAttacking) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.68)';
      ctx.lineWidth = Math.max(1.5, 2.6 * u);
      ctx.beginPath();
      ctx.arc(0, -5 * u, 9.5 * u, -1.9, -0.45);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws a rich 32-Bit Chibi Anime Watercolor 3D Character (Player, NPC, or Zombie)
 * anchored cleanly at (footX, footY).
 * `scale = 1.0` produces a ~31px tall chibi sprite matching the isometric world grid.
 */
export function drawChibiWatercolorCharacter3D(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: CharacterSpriteOptions
): void {
  // Base unit u so total character height ~ 30.5 * u * (1) = ~31 * scale
  const isTanker = opts.isZombie && (opts.zombieArchetype === 'tanker' || opts.zombieArchetype === 'brute');
  const isScreamer = opts.isZombie && opts.zombieArchetype === 'screamer';
  const isToxic = opts.isZombie && opts.zombieArchetype === 'toxic';
  const isSprinter = opts.isZombie && (opts.zombieArchetype === 'sprinter' || opts.zombieArchetype === 'runner');
  const archetypeScale = isTanker ? 1.24 : isScreamer ? 1.06 : isSprinter ? 0.96 : 1.0;

  const u = Math.max(0.45, scale * 0.96 * archetypeScale);
  const outlineW = Math.max(0.85, Math.min(2.6, 0.95 * u));

  const dir = opts.compassDir || 'SE';
  const isBack = dir === 'N' || dir === 'NE' || dir === 'NW';
  const isStraightBack = dir === 'N';
  const facingX = dir === 'W' || dir === 'NW' || dir === 'SW' ? -1 : 1;
  const sideBias = dir === 'N' || dir === 'S' ? 0 : facingX;

  const normAnim = String(opts.animState || 'Idle').trim().toLowerCase();
  const isDead = Boolean(opts.isDead || normAnim === 'death' || normAnim === 'dead');
  const isRunning = normAnim.includes('run') || normAnim.includes('sprint') || normAnim.includes('chas') || normAnim.includes('flee');
  const isWalking =
    isRunning ||
    normAnim.includes('walk') ||
    normAnim.includes('patrol') ||
    normAnim.includes('wander') ||
    normAnim.includes('straf') ||
    normAnim.includes('carry') ||
    normAnim.includes('follow');
  const isAttacking = normAnim.includes('attack') || normAnim.includes('chop') || normAnim.includes('mine') || normAnim.includes('gather') || normAnim.includes('build') || normAnim.includes('repair');
  const isShooting = normAnim.includes('shoot') || normAnim.includes('aim');
  const isDodging = Boolean(opts.isDodging || normAnim.includes('dodg'));
  const isHurt = Boolean(opts.hitFlash || normAnim.includes('damage') || normAnim.includes('knock'));

  const phase = opts.walkPhase || 0;
  const animP = opts.animProgress ?? ((phase * 0.12) % 1);
  const stride = isDead ? 0 : isWalking ? Math.sin(phase) * (isRunning ? 1.15 : 0.82) : 0;
  const bounce = isDead
    ? 0
    : isWalking
    ? Math.abs(Math.cos(phase)) * (isRunning ? 2.4 : 1.55) * u
    : Math.sin(phase * 0.45) * 0.55 * u;
  const crouchDrop = opts.isCrouching ? 2.6 * u : 0;

  // Resolve full palette (live customization sync!)
  const gender = opts.gender || opts.appearance?.gender || 'Pria';
  const isFemale = !opts.isZombie && gender === 'Wanita';
  const hairStyle = opts.hairStyle || opts.appearance?.hairStyle || (isFemale ? 'Sebahu' : 'Pendek Rapi');
  const faceStyle = opts.faceStyle || opts.appearance?.faceStyle || 'Tegas';
  const jacketStyle = opts.jacketStyle || opts.appearance?.jacketStyle || 'Tanpa Jaket';
  const backpackStyle = opts.backpackStyle || opts.appearance?.backpackStyle || (opts.hasBackpack ? 'Ransel Taktis' : 'Tanpa Tas');
  const accessory = opts.accessory || opts.appearance?.accessory || 'Tanpa Aksesori';

  const rawSkin = opts.isZombie
    ? isToxic
      ? '#749c57'
      : isScreamer
      ? '#9a94a8'
      : '#7d8e71'
    : opts.skinColor || opts.appearance?.skinColor || '#f2c29b';
  const rawShirt = opts.shirtColor || opts.appearance?.shirtColor || '#b91c1c';
  const rawJacket = opts.jacketColor || opts.appearance?.jacketColor || rawShirt;
  const rawPants = opts.pantsColor || opts.appearance?.pantsColor || '#2c3a4f';
  const rawShoes = opts.shoesColor || opts.appearance?.shoesColor || '#292222';
  const rawHair = opts.hairColor || opts.appearance?.hairColor || '#272026';
  const rawPack = opts.backpackColor || opts.appearance?.backpackColor || '#5e4934';

  const skinTone = getWatercolorTone(rawSkin);
  const shirtTone = getWatercolorTone(rawShirt);
  const jacketTone = getWatercolorTone(rawJacket);
  const pantsTone = getWatercolorTone(rawPants);
  const shoesTone = getWatercolorTone(rawShoes);
  const hairTone = getWatercolorTone(rawHair);
  const packTone = getWatercolorTone(rawPack);

  const hasVisibleJacket = !opts.isZombie && jacketStyle !== 'Tanpa Jaket';
  const hasVisiblePack = !opts.isZombie && (backpackStyle !== 'Tanpa Tas' || Boolean(opts.hasBackpack));

  ctx.save();
  ctx.imageSmoothingEnabled = true;

  // 1. Soft 3D Watercolor Ground Contact Shadow
  ctx.fillStyle = 'rgba(26, 22, 34, 0.34)';
  ctx.beginPath();
  ctx.ellipse(footX, footY + 0.6 * u, (isDead ? 11.5 : 7.8) * u, (isDead ? 4.8 : 3.2) * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 16, 28, 0.24)';
  ctx.beginPath();
  ctx.ellipse(footX, footY + 0.3 * u, (isDead ? 8.2 : 5.2) * u, (isDead ? 3.2 : 2.0) * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Apply root transform for dodge roll or death collapse
  ctx.translate(footX, footY);
  if (isDead) {
    const dp = Math.min(1, opts.deathProgress ?? 1);
    ctx.translate(0, -2.5 * u * dp);
    ctx.rotate((facingX >= 0 ? -1 : 1) * (Math.PI * 0.46) * dp);
  } else if (isDodging) {
    ctx.translate(0, -9 * u);
    ctx.rotate(facingX * animP * Math.PI * 2);
    ctx.translate(0, 9 * u);
  } else if (isHurt) {
    ctx.rotate(-facingX * 0.12);
  } else if (opts.isZombie) {
    // Classic zombie hunch tilt
    ctx.rotate(facingX * (isSprinter ? 0.14 : 0.08));
  } else if (isRunning) {
    ctx.rotate(facingX * 0.07);
  }

  const bodyBaseY = -bounce + crouchDrop;
  const hipY = bodyBaseY - 7.8 * u;
  const shoulderY = bodyBaseY - 14.8 * u;
  const headY = bodyBaseY - 21.8 * u;
  const torsoW = (isTanker ? 7.2 : isFemale ? 5.2 : 5.7) * u;
  const headRx = (isTanker ? 6.6 : 7.6) * u;
  const headRy = (isTanker ? 6.1 : 6.9) * u;

  // Helper: Draw Chibi Backpack
  const drawBackpack = () => {
    if (!hasVisiblePack) return;
    const isMedicalPack = backpackStyle === 'Tas Medis';
    const bx = isStraightBack ? 0 : -sideBias * 4.6 * u;
    const by = shoulderY + 3.6 * u;
    const pw = (isStraightBack ? 8.8 : 5.2) * u;
    const ph = 7.6 * u;
    const pGrad = ctx.createLinearGradient(bx - pw * 0.5, by - ph * 0.5, bx + pw * 0.5, by + ph * 0.5);
    pGrad.addColorStop(0, packTone.light);
    pGrad.addColorStop(0.55, packTone.base);
    pGrad.addColorStop(1, packTone.shadow);
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(bx - pw * 0.5, by - ph * 0.5, pw, ph, 2.2 * u);
    ctx.fill();
    ctx.stroke();

    // Top flap + brass buckles + rolled bedroll
    ctx.fillStyle = packTone.light;
    ctx.beginPath();
    ctx.roundRect(bx - pw * 0.45, by - ph * 0.48, pw * 0.9, ph * 0.34, 1.4 * u);
    ctx.fill();
    ctx.stroke();

    if (isMedicalPack) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx - 1.7 * u, by + 0.2 * u, 3.4 * u, 1.1 * u);
      ctx.fillRect(bx - 0.55 * u, by - 0.95 * u, 1.1 * u, 3.4 * u);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - pw * 0.26, by - 0.6 * u, 1.1 * u, 1.5 * u);
      ctx.fillRect(bx + pw * 0.12, by - 0.6 * u, 1.1 * u, 1.5 * u);
    }
  };

  // Back-layered Backpack (when facing front/side)
  if (!isBack) {
    drawBackpack();
  }

  // Back-layered Long Hair (for female / long hair styles facing forward)
  if (!isBack && !opts.isZombie && (hairStyle === 'Sebahu' || hairStyle === 'Gondrong Liar' || hairStyle === 'Kuncir Lapangan')) {
    const hairSway = Math.sin(phase * 0.9) * 1.1 * u;
    if (hairStyle === 'Kuncir Lapangan') {
      // Cute bouncy anime side/high ponytail!
      draw3DSphereBlob(ctx, -sideBias * 6.4 * u + hairSway, headY - 1.2 * u, 3.6 * u, 5.2 * u, hairTone, outlineW);
      // Red hair ribbon tie
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-sideBias * 4.6 * u, headY - 3.6 * u, 1.5 * u, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hLen = hairStyle === 'Gondrong Liar' ? 11.5 * u : 8.5 * u;
      const bgGrad = ctx.createLinearGradient(0, headY, 0, headY + hLen);
      bgGrad.addColorStop(0, hairTone.base);
      bgGrad.addColorStop(1, hairTone.deep);
      ctx.fillStyle = bgGrad;
      ctx.strokeStyle = WARM_INK;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.roundRect(-headRx * 0.96 + hairSway * 0.3, headY - 1.5 * u, headRx * 1.92, hLen, 4.2 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2. Chibi Legs & Chunky 3D Watercolor Boots
  const legSpread = 2.4 * u;
  const leftSwingX = stride * 3.1 * u * facingX;
  const rightSwingX = -stride * 3.1 * u * facingX;
  const leftLiftY = Math.max(0, stride) * 1.9 * u;
  const rightLiftY = Math.max(0, -stride) * 1.9 * u;

  const drawLegAndBoot = (lx: number, swingX: number, liftY: number) => {
    const footPosX = lx + swingX;
    const footPosY = bodyBaseY - 1.4 * u - liftY;
    // Pants leg capsule
    drawRoundedCapsule(ctx, lx, hipY + 0.8 * u, footPosX, footPosY - 1.4 * u, 2.05 * u, pantsTone, outlineW);
    // Chunky chibi 3D boot with sunlit toe cap
    const bootW = 3.2 * u;
    const bootH = 2.1 * u;
    draw3DSphereBlob(ctx, footPosX + sideBias * 0.7 * u, footPosY, bootW, bootH, shoesTone, outlineW);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(footPosX + sideBias * 1.3 * u, footPosY - 0.6 * u, 1.1 * u, 0.55 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLegAndBoot(-legSpread, leftSwingX, leftLiftY);
  drawLegAndBoot(legSpread, rightSwingX, rightLiftY);

  // 3. Back Arm
  const armSwing = -stride * 3.2 * u;
  const backArmX = -sideBias * (torsoW * 0.85) || -torsoW * 0.9;
  const backHandX = opts.isZombie
    ? backArmX + facingX * 5.2 * u
    : isShooting
    ? backArmX + facingX * 5.8 * u
    : backArmX - armSwing * 0.55;
  const backHandY = opts.isZombie
    ? shoulderY + 0.5 * u + Math.sin(phase) * 1.2 * u
    : isShooting
    ? shoulderY + 1.5 * u
    : shoulderY + 5.6 * u;
  drawRoundedCapsule(
    ctx,
    backArmX,
    shoulderY + 1.0 * u,
    backHandX,
    backHandY,
    1.75 * u,
    hasVisibleJacket ? jacketTone : shirtTone,
    outlineW
  );
  draw3DSphereBlob(ctx, backHandX, backHandY, 1.65 * u, 1.65 * u, skinTone, outlineW);

  // 4. Compact Chibi 3D Torso (Shirt + Jacket Lapels + Belt + Armor)
  const torsoGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY + 2 * u);
  torsoGrad.addColorStop(0, shirtTone.light);
  torsoGrad.addColorStop(0.55, shirtTone.base);
  torsoGrad.addColorStop(1, shirtTone.shadow);
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = WARM_INK;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.roundRect(-torsoW, shoulderY - 0.5 * u, torsoW * 2, hipY - shoulderY + 3.2 * u, 3.2 * u);
  ctx.fill();
  ctx.stroke();

  // Jacket / Vest Layer (open front showing inner shirt color!)
  if (hasVisibleJacket) {
    const jGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY + 2 * u);
    jGrad.addColorStop(0, jacketTone.light);
    jGrad.addColorStop(0.55, jacketTone.base);
    jGrad.addColorStop(1, jacketTone.shadow);
    ctx.fillStyle = jGrad;
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    if (isBack) {
      ctx.beginPath();
      ctx.roundRect(-torsoW * 1.04, shoulderY - 0.6 * u, torsoW * 2.08, hipY - shoulderY + 3.4 * u, 3.0 * u);
      ctx.fill();
      ctx.stroke();
    } else {
      // Left & right sculpted jacket panels leaving crisp shirt V visible in center
      ctx.beginPath();
      ctx.roundRect(-torsoW * 1.04, shoulderY - 0.5 * u, torsoW * 0.84, hipY - shoulderY + 3.3 * u, 2.2 * u);
      ctx.roundRect(torsoW * 0.2, shoulderY - 0.5 * u, torsoW * 0.84, hipY - shoulderY + 3.3 * u, 2.2 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tactical Armor / Shoulder Pauldrons if equipped or armored style
  const armorStyle = opts.armorStyle || opts.appearance?.armorStyle || 'Otomatis';
  const showArmor =
    !opts.isZombie &&
    armorStyle !== 'Tanpa Visual Armor' &&
    (Boolean(opts.hasArmor) || armorStyle === 'Rompi Taktis' || armorStyle === 'Pelindung Bahu');
  if (showArmor) {
    const armorTone = getWatercolorTone('#475569');
    ctx.fillStyle = armorTone.base;
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.roundRect(-torsoW * 0.82, shoulderY + 0.6 * u, torsoW * 1.64, 4.8 * u, 1.6 * u);
    ctx.fill();
    ctx.stroke();
    // 3D beveled steel shoulder pads
    draw3DSphereBlob(ctx, -torsoW * 0.95, shoulderY + 0.8 * u, 2.3 * u, 1.9 * u, armorTone, outlineW);
    draw3DSphereBlob(ctx, torsoW * 0.95, shoulderY + 0.8 * u, 2.3 * u, 1.9 * u, armorTone, outlineW);
  }

  // Waist Survival Belt + Brass Buckle
  ctx.fillStyle = '#36271d';
  ctx.fillRect(-torsoW * 0.96, hipY - 0.2 * u, torsoW * 1.92, 1.7 * u);
  if (!isBack) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1.2 * u + sideBias * 0.8 * u, hipY - 0.3 * u, 2.4 * u, 1.8 * u);
  }

  // Toxic Zombie glowing acid pustules on shoulders!
  if (isToxic) {
    const toxicGlow = getWatercolorTone('#4ade80');
    draw3DSphereBlob(ctx, -torsoW * 0.85, shoulderY - 0.2 * u, 2.6 * u, 2.3 * u, toxicGlow, outlineW);
    draw3DSphereBlob(ctx, torsoW * 0.78, shoulderY + 0.8 * u, 2.2 * u, 2.0 * u, toxicGlow, outlineW);
  }

  // Front-layered Backpack when facing North (back view!)
  if (isBack) {
    drawBackpack();
  }

  // 5. Expressive Chibi Anime Head (3D Soft Watercolor Shading!)
  // Warm chin ambient occlusion shadow on neck
  ctx.fillStyle = skinTone.shadow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY - 0.4 * u, 2.8 * u, 1.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Softly tapered anime chibi head contour
  const headGrad = ctx.createRadialGradient(
    -headRx * 0.3,
    headY - headRy * 0.35,
    headRx * 0.15,
    0,
    headY,
    headRx * 1.2
  );
  headGrad.addColorStop(0, skinTone.light);
  headGrad.addColorStop(0.62, skinTone.base);
  headGrad.addColorStop(1, skinTone.shadow);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = WARM_INK;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.moveTo(-headRx, headY - headRy * 0.1);
  ctx.bezierCurveTo(-headRx, headY - headRy * 1.12, headRx, headY - headRy * 1.12, headRx, headY - headRy * 0.1);
  ctx.bezierCurveTo(headRx, headY + headRy * 0.88, headRx * 0.45, headY + headRy * 1.08, 0, headY + headRy * 1.05);
  ctx.bezierCurveTo(-headRx * 0.45, headY + headRy * 1.08, -headRx, headY + headRy * 0.88, -headRx, headY - headRy * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute side ears
  draw3DSphereBlob(ctx, -headRx * 0.96, headY + 0.6 * u, 1.4 * u, 1.8 * u, skinTone, outlineW * 0.85);
  draw3DSphereBlob(ctx, headRx * 0.96, headY + 0.6 * u, 1.4 * u, 1.8 * u, skinTone, outlineW * 0.85);

  // 6. Luminous Multi-Layered Chibi Anime Face & Eyes (when not facing straight back!)
  if (!isStraightBack) {
    const faceOffX = sideBias * (isBack ? 2.6 : 1.35) * u;
    const eyeY = headY + 1.0 * u;
    const eyeSep = (isBack ? 2.1 : 3.05) * u;

    // Soft peach/rose watercolor cheek blush (humans only)
    if (!opts.isZombie) {
      ctx.fillStyle = isFemale ? 'rgba(244, 114, 128, 0.36)' : 'rgba(240, 128, 118, 0.24)';
      ctx.beginPath();
      ctx.ellipse(faceOffX - eyeSep - 0.7 * u, eyeY + 2.4 * u, 1.75 * u, 0.9 * u, 0, 0, Math.PI * 2);
      ctx.ellipse(faceOffX + eyeSep + 0.7 * u, eyeY + 2.4 * u, 1.75 * u, 0.9 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawAnimeEye = (ex: number, ey: number, sideSign: number) => {
      const ew = 1.95 * u;
      const eh = (isFemale ? 2.55 : 2.25) * u;
      if (isDead || isHurt) {
        // Expressive anime >< wince or X dead eyes
        ctx.strokeStyle = WARM_INK;
        ctx.lineWidth = Math.max(1.0, 1.15 * u);
        ctx.beginPath();
        if (isDead) {
          ctx.moveTo(ex - ew * 0.7, ey - eh * 0.55);
          ctx.lineTo(ex + ew * 0.7, ey + eh * 0.55);
          ctx.moveTo(ex + ew * 0.7, ey - eh * 0.55);
          ctx.lineTo(ex - ew * 0.7, ey + eh * 0.55);
        } else {
          ctx.moveTo(ex - ew * 0.7 * sideSign, ey - eh * 0.45);
          ctx.lineTo(ex + ew * 0.55 * sideSign, ey);
          ctx.lineTo(ex - ew * 0.7 * sideSign, ey + eh * 0.45);
        }
        ctx.stroke();
        return;
      }

      // Soft sclera oval
      ctx.fillStyle = opts.isZombie ? '#ecfccb' : '#fffdf9';
      ctx.beginPath();
      ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
      ctx.fill();

      // Jewel-like 32-bit vertical anime iris gradient
      const irisTop = opts.isZombie
        ? isScreamer
          ? '#7e22ce'
          : isToxic
          ? '#15803d'
          : '#991b1b'
        : isFemale
        ? '#1e3a5f'
        : '#2d2420';
      const irisBot = opts.isZombie
        ? isScreamer
          ? '#e879f9'
          : isToxic
          ? '#a3e635'
          : '#f87171'
        : isFemale
        ? '#38bdf8'
        : '#92400e';
      const irisGrad = ctx.createLinearGradient(ex, ey - eh * 0.8, ex, ey + eh * 0.9);
      irisGrad.addColorStop(0, irisTop);
      irisGrad.addColorStop(0.65, irisTop);
      irisGrad.addColorStop(1, irisBot);

      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex + sideBias * 0.25 * u, ey + 0.1 * u, ew * 0.78, eh * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep central pupil
      ctx.fillStyle = '#141016';
      ctx.beginPath();
      ctx.ellipse(ex + sideBias * 0.28 * u, ey + 0.15 * u, ew * 0.36, eh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twin luminous anime catchlight sparkles!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - ew * 0.28, ey - eh * 0.34, Math.max(0.55, 0.68 * u), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + ew * 0.32, ey + eh * 0.35, Math.max(0.35, 0.38 * u), 0, Math.PI * 2);
      ctx.fill();

      // Curved anime upper eyelash arch
      ctx.strokeStyle = WARM_INK;
      ctx.lineWidth = Math.max(1.1, (isFemale ? 1.45 : 1.2) * u);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + 0.35 * u, ew * 1.15, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    };

    if (!isBack || sideBias < 0) {
      drawAnimeEye(faceOffX - eyeSep, eyeY, -1);
    }
    if (!isBack || sideBias > 0) {
      drawAnimeEye(faceOffX + eyeSep, eyeY, 1);
    }

    // Face Details: Mouth / Screamer Sonic Maw / Beard / Scar
    if (opts.isZombie) {
      if (isScreamer) {
        ctx.fillStyle = '#581c87';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = outlineW;
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + 3.6 * u, 2.2 * u, 2.1 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3f191d';
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + 3.5 * u, 1.8 * u, 0.95 * u, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      if (faceStyle === 'Berewok') {
        ctx.fillStyle = 'rgba(42, 32, 28, 0.42)';
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + 4.3 * u, 3.6 * u, 1.6 * u, 0, 0, Math.PI);
        ctx.fill();
      }
      if (faceStyle === 'Bekas Luka') {
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = Math.max(0.8, 0.75 * u);
        ctx.beginPath();
        ctx.moveTo(faceOffX + 1.8 * u, eyeY - 1.2 * u);
        ctx.lineTo(faceOffX + 3.4 * u, eyeY + 2.6 * u);
        ctx.stroke();
      }
      // Cute expressive anime mouth
      ctx.strokeStyle = '#523434';
      ctx.lineWidth = Math.max(0.8, 0.85 * u);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (isAttacking || isShooting) {
        ctx.fillStyle = '#882b33';
        ctx.ellipse(faceOffX, eyeY + 3.4 * u, 1.2 * u, 0.85 * u, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (faceStyle === 'Ramah' || faceStyle === 'Tenang') {
        ctx.arc(faceOffX, eyeY + 2.8 * u, 1.4 * u, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        ctx.moveTo(faceOffX - 1.2 * u, eyeY + 3.5 * u);
        ctx.lineTo(faceOffX + 1.2 * u, eyeY + 3.4 * u);
        ctx.stroke();
      }
    }
  }

  // 7. Layered 32-Bit Watercolor Anime Hair Crown + Glossy Crescent Highlight
  const hairGrad = ctx.createLinearGradient(0, headY - headRy * 1.25, 0, headY + 2 * u);
  hairGrad.addColorStop(0, hairTone.light);
  hairGrad.addColorStop(0.5, hairTone.base);
  hairGrad.addColorStop(1, hairTone.shadow);
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = WARM_INK;
  ctx.lineWidth = outlineW;

  if (hairStyle === 'Mohawk') {
    // Stylized anime punk crest
    ctx.beginPath();
    ctx.moveTo(-2.5 * u, headY - headRy * 0.5);
    ctx.lineTo(-3.2 * u, headY - headRy * 1.55);
    ctx.lineTo(0.2 * u, headY - headRy * 1.25);
    ctx.lineTo(2.4 * u, headY - headRy * 1.5);
    ctx.lineTo(3.2 * u, headY - headRy * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Full rounded anime hair dome with jagged watercolor bangs!
    ctx.beginPath();
    if (isStraightBack) {
      ctx.ellipse(0, headY - 0.5 * u, headRx * 1.1, headRy * 1.12, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, headY - 0.9 * u, headRx * 1.09, Math.PI * 0.94, Math.PI * 2.06);
      // Side framing locks & sculpted anime bangs
      ctx.lineTo(headRx * 1.04, headY + 2.2 * u);
      ctx.lineTo(headRx * 0.72, headY - 0.8 * u);
      ctx.lineTo(headRx * 0.42, headY + 0.5 * u);
      ctx.lineTo(headRx * 0.14, headY - 1.5 * u);
      ctx.lineTo(-headRx * 0.16, headY + 0.7 * u);
      ctx.lineTo(-headRx * 0.5, headY - 1.2 * u);
      ctx.lineTo(-headRx * 0.76, headY + 0.5 * u);
      ctx.lineTo(-headRx * 1.04, headY + 2.2 * u);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Cute ahoge (bouncing anime hair tuft!) on top
    if (!opts.isZombie && (hairStyle === 'Ikal Tropis' || hairStyle === 'Gondrong Liar' || hairStyle === 'Pendek Rapi')) {
      ctx.strokeStyle = hairTone.base;
      ctx.lineWidth = Math.max(1.2, 1.5 * u);
      ctx.beginPath();
      ctx.moveTo(0, headY - headRy * 1.1);
      ctx.quadraticCurveTo(2.2 * u, headY - headRy * 1.55, 3.8 * u, headY - headRy * 1.25);
      ctx.stroke();
    }
  }

  // Luminous Anime Angel-Ring Hair Specular Highlight!
  if (!opts.isZombie) {
    ctx.strokeStyle = 'rgba(255, 253, 240, 0.58)';
    ctx.lineWidth = Math.max(1.0, 1.55 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, headY - 0.8 * u, headRx * 0.76, Math.PI * 1.18, Math.PI * 1.48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, headY - 0.8 * u, headRx * 0.76, Math.PI * 1.58, Math.PI * 1.76);
    ctx.stroke();
  }

  // 8. Live Accessories & Headgear (Helmets, Hats, Glasses, Masks, Bandana)
  const hasTacticalHelmet = !opts.isZombie && (Boolean(opts.hasHelmet) || accessory === 'Helm Taktis');
  if (hasTacticalHelmet) {
    const helmTone = getWatercolorTone('#495e3d');
    const hGrad = ctx.createRadialGradient(-headRx * 0.35, headY - headRy * 0.95, 1.5 * u, 0, headY - 2.6 * u, headRx * 1.25);
    hGrad.addColorStop(0, helmTone.light);
    hGrad.addColorStop(0.58, helmTone.base);
    hGrad.addColorStop(1, helmTone.shadow);
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.arc(0, headY - 2.4 * u, headRx * 1.08, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(0, headY - 3.6 * u, -headRx * 1.08, headY - 2.4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sleek tactical goggle strap on helmet forehead
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-headRx * 0.44, headY - headRy * 0.92, headRx * 0.88, 1.55 * u, 0.75 * u);
    ctx.fill();
    ctx.stroke();
    // Wispy anime bangs peeking cleanly beneath helmet rim!
    if (!isStraightBack) {
      ctx.fillStyle = hairTone.base;
      ctx.beginPath();
      ctx.moveTo(-headRx * 0.72, headY - 2.6 * u);
      ctx.lineTo(-headRx * 0.48, headY - 0.5 * u);
      ctx.lineTo(-headRx * 0.22, headY - 2.4 * u);
      ctx.lineTo(headRx * 0.08, headY - 0.4 * u);
      ctx.lineTo(headRx * 0.38, headY - 2.5 * u);
      ctx.lineTo(headRx * 0.68, headY - 0.7 * u);
      ctx.lineTo(headRx * 0.76, headY - 2.6 * u);
      ctx.closePath();
      ctx.fill();
    }
  } else if (!opts.isZombie && (accessory === 'Topi Rimba' || accessory === 'Topi Baseball')) {
    const hatTone = getWatercolorTone(accessory === 'Topi Rimba' ? '#5c6b3b' : '#b91c1c');
    ctx.fillStyle = hatTone.base;
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.arc(0, headY - 2.1 * u, headRx * 1.1, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wide brim / cap bill
    ctx.fillStyle = hatTone.shadow;
    ctx.beginPath();
    ctx.ellipse(
      accessory === 'Topi Baseball' ? sideBias * 2.4 * u : 0,
      headY - 2.1 * u,
      accessory === 'Topi Rimba' ? headRx * 1.45 : headRx * 1.18,
      2.1 * u,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  }

  if (!isStraightBack && !opts.isZombie) {
    const faceOffX = sideBias * 1.35 * u;
    const eyeY = headY + 1.0 * u;
    if (accessory === 'Kacamata' || accessory === 'Kacamata Taktis') {
      ctx.fillStyle = accessory === 'Kacamata Taktis' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(226, 232, 240, 0.24)';
      ctx.strokeStyle = '#252834';
      ctx.lineWidth = Math.max(0.75, 0.78 * u);
      ctx.beginPath();
      ctx.roundRect(faceOffX - 4.9 * u, eyeY - 1.45 * u, 3.9 * u, 2.75 * u, 0.9 * u);
      ctx.roundRect(faceOffX + 1.0 * u, eyeY - 1.45 * u, 3.9 * u, 2.75 * u, 0.9 * u);
      ctx.fill();
      ctx.stroke();
      // Crisp diagonal anime lens sheen highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(0.65, 0.65 * u);
      ctx.beginPath();
      ctx.moveTo(faceOffX - 4.2 * u, eyeY - 0.9 * u);
      ctx.lineTo(faceOffX - 2.6 * u, eyeY + 0.6 * u);
      ctx.moveTo(faceOffX + 1.7 * u, eyeY - 0.9 * u);
      ctx.lineTo(faceOffX + 3.3 * u, eyeY + 0.6 * u);
      ctx.stroke();
      ctx.strokeStyle = '#252834';
      ctx.beginPath();
      ctx.moveTo(faceOffX - 1.0 * u, eyeY - 0.25 * u);
      ctx.lineTo(faceOffX + 1.0 * u, eyeY - 0.25 * u);
      ctx.stroke();
    }
    if (accessory === 'Masker Medis' || accessory === 'Masker Kain' || accessory === 'Slayer Merah') {
      const mCol =
        accessory === 'Slayer Merah' ? '#dc2626' : accessory === 'Masker Medis' ? '#e0f2fe' : '#334155';
      ctx.fillStyle = mCol;
      ctx.strokeStyle = WARM_INK;
      ctx.lineWidth = outlineW * 0.85;
      ctx.beginPath();
      ctx.roundRect(faceOffX - 3.6 * u, eyeY + 2.1 * u, 7.2 * u, 3.2 * u, 1.2 * u);
      ctx.fill();
      ctx.stroke();
    }
    if (accessory === 'Topeng Gas') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = WARM_INK;
      ctx.lineWidth = outlineW * 0.85;
      ctx.beginPath();
      ctx.roundRect(faceOffX - 4.4 * u, eyeY - 1.2 * u, 8.8 * u, 6.4 * u, 2.0 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(faceOffX - 2.0 * u, eyeY + 0.6 * u, 1.55 * u, 0, Math.PI * 2);
      ctx.arc(faceOffX + 2.0 * u, eyeY + 0.6 * u, 1.55 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(faceOffX, eyeY + 4.1 * u, 1.8 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (accessory === 'Bandana') {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = WARM_INK;
      ctx.lineWidth = outlineW * 0.8;
      ctx.beginPath();
      ctx.roundRect(-headRx * 1.04, headY - 3.6 * u, headRx * 2.08, 2.0 * u, 0.8 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 9. Front Arm & Equipped 3D Chibi Weapon
  const frontArmX = sideBias * (torsoW * 0.85) || torsoW * 0.9;
  const attackSwing = isAttacking ? Math.sin(animP * Math.PI) * 1.95 - 0.55 : 0;
  const frontHandX = opts.isZombie
    ? frontArmX + facingX * (isAttacking ? 7.2 : 5.6) * u
    : isShooting
    ? frontArmX + facingX * 5.8 * u
    : isAttacking
    ? frontArmX + facingX * (4.2 + Math.sin(animP * Math.PI) * 3.8) * u
    : frontArmX + armSwing * 0.65 + sideBias * 1.1 * u;
  const frontHandY = opts.isZombie
    ? shoulderY + (isAttacking ? -1.4 : 0.8) * u - Math.sin(phase) * 1.2 * u
    : isShooting
    ? shoulderY + 1.4 * u
    : isAttacking
    ? shoulderY + 1.2 * u - Math.sin(animP * Math.PI) * 3.6 * u
    : shoulderY + 5.4 * u;

  drawRoundedCapsule(
    ctx,
    frontArmX,
    shoulderY + 1.0 * u,
    frontHandX,
    frontHandY,
    1.85 * u,
    hasVisibleJacket ? jacketTone : shirtTone,
    outlineW
  );
  draw3DSphereBlob(ctx, frontHandX, frontHandY, 1.7 * u, 1.7 * u, skinTone, outlineW);

  if (!opts.isZombie && opts.equippedWeaponCode) {
    const wepAngle = isShooting ? 0.02 : isAttacking ? attackSwing : 0.25 + stride * 0.14;
    drawChibiWeapon3D(
      ctx,
      frontHandX,
      frontHandY,
      opts.equippedWeaponCode,
      facingX,
      wepAngle,
      isShooting,
      isAttacking,
      u,
      outlineW
    );
  }

  // Soft contoured white watercolor hit-flash glow (never draws a square over ground!)
  if (opts.hitFlash) {
    ctx.fillStyle = 'rgba(255, 252, 240, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, bodyBaseY - 15.5 * u, 8.8 * u, 13.2 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws an expressive 32-Bit Chibi Anime Watercolor 3D Boss Titan
 * (The Brute, The Screamer, The Abomination, The Stalker) with aura & telegraph flair.
 */
export function drawChibiWatercolorBoss3D(
  ctx: CanvasRenderingContext2D,
  z: ZombieInstance,
  px: number,
  py: number,
  zoom: number,
  now: number
): void {
  const kind: BossKind = z.bossKind || 'brute';
  const phase = z.bossPhase || 1;
  const isDead = z.state === 'Dead';

  // Soft watercolor boss aura glow under feet
  if (!isDead) {
    const auraR = (16 + Math.sin(now * 0.008) * 2.5) * zoom;
    const auraCol =
      kind === 'screamer'
        ? 'rgba(192, 132, 252, 0.34)'
        : kind === 'abomination'
        ? 'rgba(74, 222, 128, 0.34)'
        : kind === 'stalker'
        ? 'rgba(56, 189, 248, 0.34)'
        : 'rgba(239, 68, 68, 0.34)';
    const g = ctx.createRadialGradient(px, py, 2, px, py, auraR);
    g.addColorStop(0, auraCol);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, auraR, auraR * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const bossScale = zoom * (phase >= 2 ? 1.56 : 1.44);
  const archetypeMap: Record<BossKind, string> = {
    brute: 'tanker',
    screamer: 'screamer',
    abomination: 'toxic',
    stalker: 'sprinter',
  };
  const shirtMap: Record<BossKind, string> = {
    brute: '#475569',
    screamer: '#581c87',
    abomination: '#365314',
    stalker: '#0f172a',
  };

  drawChibiWatercolorCharacter3D(ctx, px, py, bossScale, {
    isZombie: true,
    skinColor: kind === 'abomination' ? '#5e8c43' : kind === 'screamer' ? '#b4adc4' : '#6f7e65',
    shirtColor: shirtMap[kind],
    pantsColor: '#1e293b',
    hairColor: kind === 'screamer' ? '#3b0764' : '#18181b',
    compassDir: Math.sin(z.rotation || 0) < 0 ? 'SW' : 'SE',
    animState: z.state,
    walkPhase: now * 0.009 + z.spawnX,
    zombieArchetype: archetypeMap[kind],
    hitFlash: z.hitFlashTimer > 0,
    isDead,
    deathProgress: z.deathProgress,
  });

  // Glowing boss crown / horn emblem overhead so Bosses remain unmistakable
  if (!isDead) {
    const crownY = py - 35 * bossScale;
    ctx.save();
    ctx.fillStyle = phase >= 3 ? '#c084fc' : phase === 2 ? '#ef4444' : '#facc15';
    ctx.strokeStyle = WARM_INK;
    ctx.lineWidth = Math.max(1, zoom);
    ctx.beginPath();
    ctx.moveTo(px - 5 * zoom, crownY);
    ctx.lineTo(px - 3.5 * zoom, crownY - 4.5 * zoom);
    ctx.lineTo(px, crownY - 2 * zoom);
    ctx.lineTo(px + 3.5 * zoom, crownY - 4.5 * zoom);
    ctx.lineTo(px + 5 * zoom, crownY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
