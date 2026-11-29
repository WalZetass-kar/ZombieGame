import type { CharacterSpriteOptions } from './pixelCharacterRenderer';
import type { BossKind, ZombieInstance } from './types';

// ============================================================================
// MULTI-STYLE 32-BIT CHARACTER, NPC, ZOMBIE & BOSS RENDERER
// Distinct handcrafted rendering pipelines for 4 separate selectable art styles:
//   1. 'chibi'      — Cute compact Chibi proportions (~1:2.0), big sparkling eyes, rosy blush
//   2. 'anime'      — Tall athletic Japanese cel-shaded Anime (~1:4.2), sharp V-jaw, rim lighting
//   3. 'watercolor' — Storybook hand-painted Watercolor washes, delicate sepia ink, pastel blooms
//   4. 'style_3d'   — Volumetric 3D Isometric shading, Phong specular hotspots & directional cast shadows
// Full 100% live customization sync across all 4 styles!
// ============================================================================

export type ProceduralArtStyle32 = 'chibi' | 'anime' | 'watercolor' | 'style_3d';

interface StyleColorRamp {
  specular: string;
  light: string;
  base: string;
  shadow: string;
  deep: string;
}

const TONE_CACHE = new Map<string, StyleColorRamp>();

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

function getStyleRamp(hex: string, style: ProceduralArtStyle32): StyleColorRamp {
  const key = `${style}:${hex || '#64748b'}`;
  const hit = TONE_CACHE.get(key);
  if (hit) return hit;
  const [r, g, b] = parseHex(hex);

  let ramp: StyleColorRamp;
  if (style === 'watercolor') {
    // Soft luminous pastel watercolor washes with cool lavender-indigo core shadow
    ramp = {
      specular: rgbStr(r * 0.65 + 98, g * 0.65 + 94, b * 0.62 + 86),
      light: rgbStr(r * 0.88 + 56, g * 0.88 + 52, b * 0.84 + 44),
      base: rgbStr(r * 0.92 + 24, g * 0.92 + 22, b * 0.9 + 20),
      shadow: rgbStr(r * 0.72 + 4, g * 0.68 + 6, b * 0.8 + 20),
      deep: rgbStr(r * 0.5 + 2, g * 0.48 + 4, b * 0.62 + 18),
    };
  } else if (style === 'anime') {
    // High-contrast crisp Japanese cel-shading ramp
    ramp = {
      specular: rgbStr(r * 1.15 + 68, g * 1.15 + 65, b * 1.12 + 56),
      light: rgbStr(r * 1.2 + 24, g * 1.18 + 20, b * 1.14 + 14),
      base: rgbStr(r * 1.06 + 4, g * 1.04 + 4, b * 1.04 + 4),
      shadow: rgbStr(r * 0.62 - 6, g * 0.6 - 4, b * 0.74 + 14),
      deep: rgbStr(r * 0.38 - 6, g * 0.36 - 4, b * 0.52 + 14),
    };
  } else if (style === 'style_3d') {
    // Deep volumetric 3D Phong specular shading ramp
    ramp = {
      specular: rgbStr(r * 0.7 + 125, g * 0.7 + 124, b * 0.7 + 120),
      light: rgbStr(r * 1.24 + 28, g * 1.22 + 26, b * 1.2 + 22),
      base: rgbStr(r, g, b),
      shadow: rgbStr(r * 0.54, g * 0.55, b * 0.62 + 8),
      deep: rgbStr(r * 0.28, g * 0.3, b * 0.38 + 6),
    };
  } else {
    // Chibi: bright cheerful warm highlight + soft cozy shadow
    ramp = {
      specular: rgbStr(r * 1.1 + 65, g * 1.1 + 60, b * 1.05 + 48),
      light: rgbStr(r * 1.18 + 34, g * 1.16 + 30, b * 1.1 + 20),
      base: rgbStr(r * 1.05 + 8, g * 1.05 + 8, b * 1.04 + 6),
      shadow: rgbStr(r * 0.74 - 4, g * 0.72 - 2, b * 0.8 + 10),
      deep: rgbStr(r * 0.5 - 6, g * 0.48 - 4, b * 0.58 + 10),
    };
  }

  if (TONE_CACHE.size > 400) TONE_CACHE.clear();
  TONE_CACHE.set(key, ramp);
  return ramp;
}

function getInkStyle(style: ProceduralArtStyle32, u: number): { color: string; width: number } {
  if (style === 'style_3d') {
    return { color: 'rgba(14, 18, 28, 0.45)', width: Math.max(0.45, Math.min(1.0, 0.45 * u)) };
  }
  if (style === 'watercolor') {
    return { color: '#46332c', width: Math.max(0.75, Math.min(1.9, 0.8 * u)) };
  }
  if (style === 'anime') {
    return { color: '#14111c', width: Math.max(0.95, Math.min(2.3, 1.0 * u)) };
  }
  return { color: '#251d21', width: Math.max(0.9, Math.min(2.4, 0.95 * u)) };
}

function drawStyledLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r0: number,
  r1: number,
  ramp: StyleColorRamp,
  style: ProceduralArtStyle32,
  ink: { color: string; width: number }
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const rMid = (r0 + r1) * 0.5;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(ang);

  const grad = ctx.createLinearGradient(0, -rMid, 0, rMid);
  if (style === 'anime') {
    // Hard 2-tone cel-shaded limb band!
    grad.addColorStop(0, ramp.light);
    grad.addColorStop(0.56, ramp.base);
    grad.addColorStop(0.58, ramp.shadow);
    grad.addColorStop(1, ramp.shadow);
  } else if (style === 'style_3d') {
    grad.addColorStop(0, ramp.specular);
    grad.addColorStop(0.28, ramp.light);
    grad.addColorStop(0.62, ramp.base);
    grad.addColorStop(1, ramp.deep);
  } else {
    grad.addColorStop(0, ramp.light);
    grad.addColorStop(0.55, ramp.base);
    grad.addColorStop(1, ramp.shadow);
  }

  ctx.beginPath();
  ctx.roundRect(-r0 * 0.75, -rMid, len + rMid * 1.5, rMid * 2, rMid);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = ink.width;
  ctx.stroke();
  ctx.restore();
}

function drawStyledBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: StyleColorRamp,
  style: ProceduralArtStyle32,
  ink: { color: string; width: number }
): void {
  const grad = ctx.createRadialGradient(
    cx - rx * 0.34,
    cy - ry * 0.36,
    Math.max(0.4, rx * 0.08),
    cx,
    cy,
    Math.max(rx, ry) * 1.2
  );
  if (style === 'style_3d') {
    grad.addColorStop(0, ramp.specular);
    grad.addColorStop(0.26, ramp.light);
    grad.addColorStop(0.6, ramp.base);
    grad.addColorStop(0.92, ramp.shadow);
    grad.addColorStop(1, ramp.deep);
  } else if (style === 'anime') {
    grad.addColorStop(0, ramp.light);
    grad.addColorStop(0.58, ramp.base);
    grad.addColorStop(0.62, ramp.shadow);
    grad.addColorStop(1, ramp.shadow);
  } else {
    grad.addColorStop(0, ramp.light);
    grad.addColorStop(0.58, ramp.base);
    grad.addColorStop(1, ramp.shadow);
  }

  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  if (ink.width > 0) {
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.stroke();
  }
}

function drawStyledWeapon32(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  weaponCode: string,
  facingX: number,
  swingAngle: number,
  isShooting: boolean,
  isAttacking: boolean,
  u: number,
  style: ProceduralArtStyle32,
  ink: { color: string; width: number }
): void {
  const code = (weaponCode || 'parang_baja').toLowerCase();
  const wepScale = style === 'chibi' ? 1.05 : style === 'anime' ? 1.15 : 1.0;
  const wu = u * wepScale;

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
    const gunGrad = ctx.createLinearGradient(0, -3 * wu, 0, 2 * wu);
    gunGrad.addColorStop(0, style === 'style_3d' ? '#ffffff' : '#cbd5e1');
    gunGrad.addColorStop(0.45, '#64748b');
    gunGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = '#5c3a21';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-1.4 * wu, -0.4 * wu, 3.0 * wu, 4.1 * wu, 0.8 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gunGrad;
    ctx.beginPath();
    ctx.roundRect(-1.6 * wu, -2.5 * wu, 8.2 * wu, 2.9 * wu, 0.8 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillRect(0.2 * wu, -2.0 * wu, 5.0 * wu, 0.65 * wu);
    if (isShooting) {
      const mGrad = ctx.createRadialGradient(8.0 * wu, -1.0 * wu, 0.4 * wu, 8.0 * wu, -1.0 * wu, 5.6 * wu);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.45, '#fde047');
      mGrad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(8.0 * wu, -1.0 * wu, 5.6 * wu, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isRifle || isShotgun) {
    const bodyGrad = ctx.createLinearGradient(0, -3 * wu, 0, 2 * wu);
    bodyGrad.addColorStop(0, style === 'style_3d' ? '#f8fafc' : '#94a3b8');
    bodyGrad.addColorStop(0.5, '#475569');
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = isShotgun ? '#92400e' : '#334155';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-5.6 * wu, -1.4 * wu, 5.4 * wu, 3.1 * wu, 0.8 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-1.4 * wu, -2.3 * wu, 13.2 * wu, 2.6 * wu, 0.7 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isShotgun ? '#b45309' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(2.1 * wu, 0.1 * wu, isShotgun ? 5.0 * wu : 2.1 * wu, isShotgun ? 1.6 * wu : 4.0 * wu, 0.5 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1.5 * wu, -3.2 * wu, 3.4 * wu, 0.9 * wu);
    if (isShooting) {
      const mGrad = ctx.createRadialGradient(13.0 * wu, -1.0 * wu, 0.5 * wu, 13.0 * wu, -1.0 * wu, 6.8 * wu);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.45, '#fef08a');
      mGrad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(13.0 * wu, -1.0 * wu, 6.8 * wu, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isBow) {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1.4, 1.8 * wu);
    ctx.beginPath();
    ctx.arc(-1.4 * wu, 0, 7.0 * wu, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(0.7, 0.65 * wu);
    ctx.beginPath();
    ctx.moveTo(1.4 * wu, -6.3 * wu);
    ctx.lineTo(1.4 * wu, 6.3 * wu);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(1, 1.05 * wu);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9.2 * wu, 0);
    ctx.stroke();
  } else if (isAxe || isHammer) {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-1.1 * wu, -10.5 * wu, 2.2 * wu, 12.2 * wu, 0.7 * wu);
    ctx.fill();
    ctx.stroke();
    const mGrad = ctx.createLinearGradient(-4 * wu, -11 * wu, 5 * wu, -6 * wu);
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.5, '#94a3b8');
    mGrad.addColorStop(1, '#334155');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    if (isAxe) {
      ctx.moveTo(0.8 * wu, -10.4 * wu);
      ctx.quadraticCurveTo(7.2 * wu, -11.2 * wu, 6.6 * wu, -5.8 * wu);
      ctx.quadraticCurveTo(3.0 * wu, -5.4 * wu, 0.8 * wu, -6.6 * wu);
      ctx.closePath();
    } else {
      ctx.roundRect(-4.4 * wu, -11.4 * wu, 8.8 * wu, 4.0 * wu, 1.0 * wu);
    }
    ctx.fill();
    ctx.stroke();
  } else if (isSpear) {
    ctx.fillStyle = '#a16207';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-0.9 * wu, -13 * wu, 1.8 * wu, 18 * wu, 0.6 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -17.5 * wu);
    ctx.lineTo(2.3 * wu, -12.4 * wu);
    ctx.lineTo(-2.3 * wu, -12.4 * wu);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Sleek Blade / Parang / Anime Katana
    const bladeLen = style === 'anime' ? 14.5 : 12.2;
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-1.2 * wu, -1.5 * wu, 2.4 * wu, 4.2 * wu, 0.7 * wu);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-2.4 * wu, -2.4 * wu, 4.8 * wu, 1.4 * wu, 0.5 * wu);
    ctx.fill();
    ctx.stroke();
    const bladeGrad = ctx.createLinearGradient(-2 * wu, -bladeLen * wu, 3 * wu, -2 * wu);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.45, '#cbd5e1');
    bladeGrad.addColorStop(1, '#475569');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(-1.0 * wu, -2.4 * wu);
    ctx.lineTo(-0.8 * wu, -bladeLen * wu);
    ctx.quadraticCurveTo(2.3 * wu, -(bladeLen + 1.0) * wu, 2.6 * wu, -(bladeLen - 2.8) * wu);
    ctx.lineTo(1.3 * wu, -2.4 * wu);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isAttacking) {
      ctx.strokeStyle = style === 'anime' ? 'rgba(56, 189, 248, 0.82)' : 'rgba(254, 240, 138, 0.68)';
      ctx.lineWidth = Math.max(1.5, (style === 'anime' ? 3.2 : 2.4) * wu);
      ctx.beginPath();
      ctx.arc(0, -5 * wu, (bladeLen - 2.5) * wu, -1.95, -0.4);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws a Character, NPC, or Zombie in one of 4 distinct selectable 32-bit Art Styles:
 *   - 'chibi'      : Cute compact chibi (~1:2.0 head-to-body, big glossy eyes, rosy blush)
 *   - 'anime'      : Tall cel-shaded Japanese anime (~1:4.2 ratio, sharp V-jaw, almond eyes, rim light)
 *   - 'watercolor' : Painterly storybook watercolor washes, sepia ink & soft translucent edges
 *   - 'style_3d'   : Volumetric 3D Isometric shading, Phong specular highlights & long 3D cast shadow
 */
export function drawStyledCharacter32Bit(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: CharacterSpriteOptions,
  style: ProceduralArtStyle32 = 'chibi'
): void {
  const isTanker = opts.isZombie && (opts.zombieArchetype === 'tanker' || opts.zombieArchetype === 'brute');
  const isScreamer = opts.isZombie && opts.zombieArchetype === 'screamer';
  const isToxic = opts.isZombie && opts.zombieArchetype === 'toxic';
  const isSprinter = opts.isZombie && (opts.zombieArchetype === 'sprinter' || opts.zombieArchetype === 'runner');
  const archetypeScale = isTanker ? 1.22 : isScreamer ? 1.05 : isSprinter ? 0.96 : 1.0;

  const u = Math.max(0.45, scale * 0.96 * archetypeScale);
  const ink = getInkStyle(style, u);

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
  const bounceMult = style === 'chibi' ? 1.0 : style === 'anime' ? 0.72 : 0.65;
  const bounce = isDead
    ? 0
    : isWalking
    ? Math.abs(Math.cos(phase)) * (isRunning ? 2.4 : 1.55) * bounceMult * u
    : Math.sin(phase * 0.45) * 0.45 * u;
  const crouchDrop = opts.isCrouching ? 2.6 * u : 0;

  // Resolve full live customization palette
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

  const skinTone = getStyleRamp(rawSkin, style);
  const shirtTone = getStyleRamp(rawShirt, style);
  const jacketTone = getStyleRamp(rawJacket, style);
  const pantsTone = getStyleRamp(rawPants, style);
  const shoesTone = getStyleRamp(rawShoes, style);
  const hairTone = getStyleRamp(rawHair, style);
  const packTone = getStyleRamp(rawPack, style);

  const hasVisibleJacket = !opts.isZombie && jacketStyle !== 'Tanpa Jaket';
  const hasVisiblePack = !opts.isZombie && (backpackStyle !== 'Tanpa Tas' || Boolean(opts.hasBackpack));

  // PROPORTION PRESETS PER ART STYLE (makes Chibi vs Anime vs Watercolor vs 3D unmistakably distinct!)
  const bodyBaseY = -bounce + crouchDrop;
  const hipY =
    bodyBaseY -
    (style === 'chibi' ? 7.6 : style === 'anime' ? 11.4 : style === 'style_3d' ? 11.8 : 9.4) * u;
  const shoulderY =
    bodyBaseY -
    (style === 'chibi' ? 14.6 : style === 'anime' ? 21.4 : style === 'style_3d' ? 22.0 : 18.2) * u;
  const headY =
    bodyBaseY -
    (style === 'chibi' ? 21.8 : style === 'anime' ? 26.8 : style === 'style_3d' ? 27.1 : 24.4) * u;
  const torsoW =
    (isTanker
      ? style === 'chibi'
        ? 7.2
        : 6.4
      : style === 'chibi'
      ? isFemale
        ? 5.1
        : 5.6
      : style === 'anime'
      ? isFemale
        ? 3.9
        : 4.5
      : style === 'style_3d'
      ? isFemale
        ? 4.3
        : 5.0
      : isFemale
      ? 4.4
      : 4.9) * u;
  const headRx =
    (style === 'chibi' ? (isTanker ? 6.6 : 7.6) : style === 'anime' ? 4.8 : style === 'style_3d' ? 4.6 : 5.7) * u;
  const headRy =
    (style === 'chibi' ? (isTanker ? 6.1 : 6.9) : style === 'anime' ? 5.3 : style === 'style_3d' ? 5.0 : 5.6) * u;
  const limbRad = (style === 'chibi' ? 2.0 : style === 'anime' ? 1.55 : style === 'style_3d' ? 1.72 : 1.75) * u;
  const armRad = (style === 'chibi' ? 1.75 : style === 'anime' ? 1.35 : style === 'style_3d' ? 1.55 : 1.5) * u;

  ctx.save();
  ctx.imageSmoothingEnabled = true;

  // 1. Ground Shadow (Style 3D projects a long angled directional 3D cast shadow!)
  if (style === 'style_3d' && !isDead) {
    ctx.save();
    ctx.translate(footX, footY);
    ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
    ctx.beginPath();
    ctx.ellipse(6.5 * u, 2.2 * u, 11.2 * u, 3.8 * u, 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8, 10, 18, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0.5 * u, 0.4 * u, 6.2 * u, 2.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = style === 'watercolor' ? 'rgba(42, 34, 58, 0.26)' : 'rgba(22, 18, 30, 0.34)';
    ctx.beginPath();
    ctx.ellipse(footX, footY + 0.6 * u, (isDead ? 11.5 : 7.6) * u, (isDead ? 4.8 : 3.1) * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(footX, footY);
  if (isDead) {
    const dp = Math.min(1, opts.deathProgress ?? 1);
    ctx.translate(0, -2.5 * u * dp);
    ctx.rotate((facingX >= 0 ? -1 : 1) * (Math.PI * 0.46) * dp);
  } else if (isDodging) {
    ctx.translate(0, -10 * u);
    ctx.rotate(facingX * animP * Math.PI * 2);
    ctx.translate(0, 10 * u);
  } else if (isHurt) {
    ctx.rotate(-facingX * 0.12);
  } else if (opts.isZombie) {
    ctx.rotate(facingX * (isSprinter ? 0.14 : 0.08));
  } else if (isRunning) {
    ctx.rotate(facingX * 0.08);
  }

  // Helper: Backpack
  const drawBackpack = () => {
    if (!hasVisiblePack) return;
    const isMedicalPack = backpackStyle === 'Tas Medis';
    const bx = isStraightBack ? 0 : -sideBias * (torsoW * 0.85);
    const by = shoulderY + (hipY - shoulderY) * 0.45;
    const pw = (isStraightBack ? torsoW * 1.55 : torsoW * 0.9) ;
    const ph = (hipY - shoulderY) * 0.92;
    const pGrad = ctx.createLinearGradient(bx - pw * 0.5, by - ph * 0.5, bx + pw * 0.5, by + ph * 0.5);
    pGrad.addColorStop(0, style === 'style_3d' ? packTone.specular : packTone.light);
    pGrad.addColorStop(0.55, packTone.base);
    pGrad.addColorStop(1, packTone.shadow);
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(bx - pw * 0.5, by - ph * 0.5, pw, ph, 1.9 * u);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = packTone.light;
    ctx.beginPath();
    ctx.roundRect(bx - pw * 0.45, by - ph * 0.48, pw * 0.9, ph * 0.34, 1.2 * u);
    ctx.fill();
    ctx.stroke();

    if (isMedicalPack) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx - 1.5 * u, by + 0.1 * u, 3.0 * u, 1.0 * u);
      ctx.fillRect(bx - 0.5 * u, by - 0.9 * u, 1.0 * u, 3.0 * u);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - pw * 0.25, by - 0.4 * u, 1.0 * u, 1.4 * u);
      ctx.fillRect(bx + pw * 0.12, by - 0.4 * u, 1.0 * u, 1.4 * u);
    }
  };

  if (!isBack) drawBackpack();

  // Back-layered Long Hair (Sebahu, Gondrong Liar, Kuncir Lapangan)
  if (!isBack && !opts.isZombie && (hairStyle === 'Sebahu' || hairStyle === 'Gondrong Liar' || hairStyle === 'Kuncir Lapangan')) {
    const hairSway = Math.sin(phase * 0.9) * (style === 'anime' ? 1.8 : 1.1) * u;
    if (hairStyle === 'Kuncir Lapangan') {
      drawStyledBlob(ctx, -sideBias * (headRx * 0.85) + hairSway, headY - 0.8 * u, headRx * 0.48, headRy * 0.78, hairTone, style, ink);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-sideBias * (headRx * 0.6), headY - headRy * 0.5, 1.3 * u, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hLen = (hairStyle === 'Gondrong Liar' ? 11.8 : 8.5) * u;
      const bgGrad = ctx.createLinearGradient(0, headY, 0, headY + hLen);
      bgGrad.addColorStop(0, hairTone.base);
      bgGrad.addColorStop(1, hairTone.deep);
      ctx.fillStyle = bgGrad;
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = ink.width;
      ctx.beginPath();
      ctx.roundRect(-headRx * 0.98 + hairSway * 0.35, headY - 1.2 * u, headRx * 1.96, hLen, 3.6 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2. Legs & Boots
  const legSpread = torsoW * 0.46;
  const strideAmp = (style === 'chibi' ? 3.1 : 4.2) * u;
  const leftSwingX = stride * strideAmp * facingX;
  const rightSwingX = -stride * strideAmp * facingX;
  const leftLiftY = Math.max(0, stride) * 2.1 * u;
  const rightLiftY = Math.max(0, -stride) * 2.1 * u;

  const drawLeg = (lx: number, swingX: number, liftY: number) => {
    const footPosX = lx + swingX;
    const footPosY = bodyBaseY - 1.3 * u - liftY;
    drawStyledLimb(ctx, lx, hipY + 0.6 * u, footPosX, footPosY - 1.3 * u, limbRad, limbRad * 0.88, pantsTone, style, ink);
    const bootW = (style === 'chibi' ? 3.1 : 2.7) * u;
    const bootH = (style === 'chibi' ? 2.0 : 1.7) * u;
    drawStyledBlob(ctx, footPosX + sideBias * 0.7 * u, footPosY, bootW, bootH, shoesTone, style, ink);
    if (style === 'style_3d' || style === 'anime') {
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(footPosX + sideBias * 1.2 * u, footPosY - 0.5 * u, 1.0 * u, 0.45 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawLeg(-legSpread, leftSwingX, leftLiftY);
  drawLeg(legSpread, rightSwingX, rightLiftY);

  // 3. Back Arm
  const armLen = (hipY - shoulderY) * 0.78;
  const armSwing = -stride * 3.4 * u;
  const backArmX = -sideBias * (torsoW * 0.88) || -torsoW * 0.92;
  const backHandX = opts.isZombie
    ? backArmX + facingX * 5.2 * u
    : isShooting
    ? backArmX + facingX * 5.8 * u
    : backArmX - armSwing * 0.55;
  const backHandY = opts.isZombie
    ? shoulderY + 0.8 * u + Math.sin(phase) * 1.2 * u
    : isShooting
    ? shoulderY + 2.0 * u
    : shoulderY + armLen;
  drawStyledLimb(
    ctx,
    backArmX,
    shoulderY + 1.0 * u,
    backHandX,
    backHandY,
    armRad,
    armRad * 0.86,
    hasVisibleJacket ? jacketTone : shirtTone,
    style,
    ink
  );
  drawStyledBlob(ctx, backHandX, backHandY, armRad * 0.9, armRad * 0.9, skinTone, style, ink);

  // 4. Torso (Shirt + Jacket + Tactical Armor + Belt)
  const torsoH = hipY - shoulderY + 2.8 * u;
  const torsoGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY + 2 * u);
  if (style === 'anime') {
    torsoGrad.addColorStop(0, shirtTone.light);
    torsoGrad.addColorStop(0.55, shirtTone.base);
    torsoGrad.addColorStop(0.58, shirtTone.shadow);
    torsoGrad.addColorStop(1, shirtTone.shadow);
  } else if (style === 'style_3d') {
    torsoGrad.addColorStop(0, shirtTone.specular);
    torsoGrad.addColorStop(0.28, shirtTone.light);
    torsoGrad.addColorStop(0.65, shirtTone.base);
    torsoGrad.addColorStop(1, shirtTone.deep);
  } else {
    torsoGrad.addColorStop(0, shirtTone.light);
    torsoGrad.addColorStop(0.58, shirtTone.base);
    torsoGrad.addColorStop(1, shirtTone.shadow);
  }
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = ink.width;
  ctx.beginPath();
  ctx.roundRect(-torsoW, shoulderY - 0.4 * u, torsoW * 2, torsoH, (style === 'chibi' ? 3.2 : 2.1) * u);
  ctx.fill();
  ctx.stroke();

  if (hasVisibleJacket) {
    const jGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY + 2 * u);
    jGrad.addColorStop(0, style === 'style_3d' ? jacketTone.specular : jacketTone.light);
    jGrad.addColorStop(0.55, jacketTone.base);
    jGrad.addColorStop(1, jacketTone.shadow);
    ctx.fillStyle = jGrad;
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    if (isBack) {
      ctx.beginPath();
      ctx.roundRect(-torsoW * 1.05, shoulderY - 0.5 * u, torsoW * 2.1, torsoH + 0.3 * u, 2.2 * u);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-torsoW * 1.05, shoulderY - 0.4 * u, torsoW * 0.82, torsoH + 0.2 * u, 1.8 * u);
      ctx.roundRect(torsoW * 0.23, shoulderY - 0.4 * u, torsoW * 0.82, torsoH + 0.2 * u, 1.8 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Anime Scarf / Collar Flair (adds unmistakable Japanese Anime hero silhouette!)
  if (style === 'anime' && !opts.isZombie) {
    ctx.fillStyle = hasVisibleJacket ? shirtTone.light : '#f8fafc';
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width * 0.85;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.65, shoulderY - 0.4 * u);
    ctx.lineTo(0, shoulderY + 2.2 * u);
    ctx.lineTo(torsoW * 0.65, shoulderY - 0.4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const armorStyle = opts.armorStyle || opts.appearance?.armorStyle || 'Otomatis';
  const showArmor =
    !opts.isZombie &&
    armorStyle !== 'Tanpa Visual Armor' &&
    (Boolean(opts.hasArmor) || armorStyle === 'Rompi Taktis' || armorStyle === 'Pelindung Bahu');
  if (showArmor) {
    const armorTone = getStyleRamp('#475569', style);
    ctx.fillStyle = armorTone.base;
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.roundRect(-torsoW * 0.82, shoulderY + 0.6 * u, torsoW * 1.64, torsoH * 0.58, 1.4 * u);
    ctx.fill();
    ctx.stroke();
    drawStyledBlob(ctx, -torsoW * 0.95, shoulderY + 0.9 * u, 2.1 * u, 1.8 * u, armorTone, style, ink);
    drawStyledBlob(ctx, torsoW * 0.95, shoulderY + 0.9 * u, 2.1 * u, 1.8 * u, armorTone, style, ink);
  }

  ctx.fillStyle = '#36271d';
  ctx.fillRect(-torsoW * 0.96, hipY - 0.1 * u, torsoW * 1.92, 1.5 * u);
  if (!isBack) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1.1 * u + sideBias * 0.7 * u, hipY - 0.2 * u, 2.2 * u, 1.6 * u);
  }

  if (isToxic) {
    const toxicGlow = getStyleRamp('#4ade80', style);
    drawStyledBlob(ctx, -torsoW * 0.85, shoulderY - 0.2 * u, 2.4 * u, 2.1 * u, toxicGlow, style, ink);
    drawStyledBlob(ctx, torsoW * 0.78, shoulderY + 0.8 * u, 2.0 * u, 1.8 * u, toxicGlow, style, ink);
  }

  if (isBack) drawBackpack();

  // 5. Head (Chibi soft oval vs Anime sharp V-chin vs Watercolor gentle round vs 3D sculptural oval!)
  // Neck & chin shadow
  ctx.fillStyle = skinTone.shadow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY - 0.6 * u, (style === 'chibi' ? 2.6 : 1.9) * u, 1.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  const headGrad = ctx.createRadialGradient(
    -headRx * 0.34,
    headY - headRy * 0.36,
    headRx * 0.1,
    0,
    headY,
    headRx * 1.25
  );
  if (style === 'anime') {
    headGrad.addColorStop(0, skinTone.light);
    headGrad.addColorStop(0.65, skinTone.base);
    headGrad.addColorStop(0.68, skinTone.shadow);
    headGrad.addColorStop(1, skinTone.shadow);
  } else if (style === 'style_3d') {
    headGrad.addColorStop(0, skinTone.specular);
    headGrad.addColorStop(0.3, skinTone.light);
    headGrad.addColorStop(0.68, skinTone.base);
    headGrad.addColorStop(1, skinTone.deep);
  } else {
    headGrad.addColorStop(0, skinTone.light);
    headGrad.addColorStop(0.62, skinTone.base);
    headGrad.addColorStop(1, skinTone.shadow);
  }

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = ink.width;
  ctx.beginPath();
  if (style === 'anime') {
    // Iconic sharp Japanese Anime V-tapered jawline!
    ctx.moveTo(-headRx, headY - headRy * 0.15);
    ctx.bezierCurveTo(-headRx, headY - headRy * 1.12, headRx, headY - headRy * 1.12, headRx, headY - headRy * 0.15);
    ctx.lineTo(headRx * 0.82, headY + headRy * 0.52);
    ctx.lineTo(0, headY + headRy * 1.06);
    ctx.lineTo(-headRx * 0.82, headY + headRy * 0.52);
    ctx.closePath();
  } else {
    ctx.moveTo(-headRx, headY - headRy * 0.1);
    ctx.bezierCurveTo(-headRx, headY - headRy * 1.12, headRx, headY - headRy * 1.12, headRx, headY - headRy * 0.1);
    ctx.bezierCurveTo(headRx, headY + headRy * 0.88, headRx * 0.45, headY + headRy * 1.08, 0, headY + headRy * 1.05);
    ctx.bezierCurveTo(-headRx * 0.45, headY + headRy * 1.08, -headRx, headY + headRy * 0.88, -headRx, headY - headRy * 0.1);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Watercolor wet-edge pastel aura halo on head
  if (style === 'watercolor') {
    ctx.strokeStyle = 'rgba(255, 245, 232, 0.32)';
    ctx.lineWidth = Math.max(1.2, 1.5 * u);
    ctx.stroke();
  }

  // Ears
  drawStyledBlob(ctx, -headRx * 0.96, headY + 0.5 * u, headRx * 0.18, headRy * 0.24, skinTone, style, ink);
  drawStyledBlob(ctx, headRx * 0.96, headY + 0.5 * u, headRx * 0.18, headRy * 0.24, skinTone, style, ink);

  // 6. Eyes & Facial Expression (Customized per Art Style!)
  if (!isStraightBack) {
    const faceOffX = sideBias * (isBack ? headRx * 0.32 : headRx * 0.18);
    const eyeY = headY + headRy * 0.14;
    const eyeSep = headRx * (isBack ? 0.28 : 0.4);

    if (!opts.isZombie && (style === 'chibi' || style === 'watercolor' || (style === 'anime' && isFemale))) {
      ctx.fillStyle = style === 'watercolor' ? 'rgba(244, 128, 134, 0.26)' : isFemale ? 'rgba(244, 114, 128, 0.36)' : 'rgba(240, 128, 118, 0.22)';
      ctx.beginPath();
      ctx.ellipse(faceOffX - eyeSep - headRx * 0.08, eyeY + headRy * 0.32, headRx * 0.21, headRy * 0.12, 0, 0, Math.PI * 2);
      ctx.ellipse(faceOffX + eyeSep + headRx * 0.08, eyeY + headRy * 0.32, headRx * 0.21, headRy * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawEye = (ex: number, ey: number, sideSign: number) => {
      const ew = headRx * (style === 'chibi' ? 0.26 : style === 'anime' ? 0.27 : style === 'style_3d' ? 0.21 : 0.23);
      const eh = headRy * (style === 'chibi' ? (isFemale ? 0.37 : 0.33) : style === 'anime' ? 0.24 : style === 'style_3d' ? 0.22 : 0.29);
      if (isDead || isHurt) {
        ctx.strokeStyle = ink.color;
        ctx.lineWidth = Math.max(0.95, 1.1 * u);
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

      ctx.fillStyle = opts.isZombie ? '#ecfccb' : '#fffdf9';
      ctx.beginPath();
      ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
      ctx.fill();

      const irisTop = opts.isZombie
        ? isScreamer ? '#7e22ce' : isToxic ? '#15803d' : '#991b1b'
        : style === 'anime' ? '#0f2d52' : isFemale ? '#1e3a5f' : '#2d2420';
      const irisBot = opts.isZombie
        ? isScreamer ? '#e879f9' : isToxic ? '#a3e635' : '#f87171'
        : style === 'anime' ? '#38bdf8' : isFemale ? '#38bdf8' : '#92400e';
      const irisGrad = ctx.createLinearGradient(ex, ey - eh * 0.8, ex, ey + eh * 0.9);
      irisGrad.addColorStop(0, irisTop);
      irisGrad.addColorStop(0.62, irisTop);
      irisGrad.addColorStop(1, irisBot);

      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex + sideBias * 0.2 * u, ey + 0.08 * u, ew * 0.78, eh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#141016';
      ctx.beginPath();
      ctx.ellipse(ex + sideBias * 0.22 * u, ey + 0.1 * u, ew * 0.36, eh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular catchlight sparkles
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - ew * 0.28, ey - eh * 0.32, Math.max(0.45, ew * 0.34), 0, Math.PI * 2);
      ctx.fill();
      if (style === 'chibi' || style === 'anime') {
        ctx.beginPath();
        ctx.arc(ex + ew * 0.3, ey + eh * 0.32, Math.max(0.3, ew * 0.19), 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper eyelash arch (sharper & angled in Anime style!)
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = Math.max(1.0, (style === 'anime' ? 1.55 : isFemale ? 1.4 : 1.15) * u);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (style === 'anime') {
        ctx.moveTo(ex - ew * 1.15, ey - eh * 0.35 + sideSign * 0.25 * u);
        ctx.quadraticCurveTo(ex, ey - eh * 1.25, ex + ew * 1.18, ey - eh * 0.45 - sideSign * 0.25 * u);
      } else {
        ctx.arc(ex, ey + 0.25 * u, ew * 1.14, Math.PI * 1.12, Math.PI * 1.88);
      }
      ctx.stroke();

      // Expressive anime eyebrow
      if (style === 'anime' || style === 'style_3d') {
        ctx.strokeStyle = hairTone.deep;
        ctx.lineWidth = Math.max(0.8, 0.85 * u);
        ctx.beginPath();
        ctx.moveTo(ex - ew * 0.9, ey - eh * 1.45 - (isAttacking || isShooting ? sideSign * 0.5 * u : 0));
        ctx.lineTo(ex + ew * 0.9, ey - eh * 1.55 + (isAttacking || isShooting ? sideSign * 0.5 * u : 0));
        ctx.stroke();
      }
    };

    if (!isBack || sideBias < 0) drawEye(faceOffX - eyeSep, eyeY, -1);
    if (!isBack || sideBias > 0) drawEye(faceOffX + eyeSep, eyeY, 1);

    // Mouth / Facial details
    if (opts.isZombie) {
      if (isScreamer) {
        ctx.fillStyle = '#581c87';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = ink.width;
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + headRy * 0.5, headRx * 0.28, headRy * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3f191d';
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + headRy * 0.48, headRx * 0.22, headRy * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      if (faceStyle === 'Berewok') {
        ctx.fillStyle = 'rgba(42, 32, 28, 0.42)';
        ctx.beginPath();
        ctx.ellipse(faceOffX, eyeY + headRy * 0.6, headRx * 0.48, headRy * 0.24, 0, 0, Math.PI);
        ctx.fill();
      }
      if (faceStyle === 'Bekas Luka') {
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = Math.max(0.75, 0.75 * u);
        ctx.beginPath();
        ctx.moveTo(faceOffX + headRx * 0.24, eyeY - headRy * 0.18);
        ctx.lineTo(faceOffX + headRx * 0.44, eyeY + headRy * 0.34);
        ctx.stroke();
      }
      // Subtle nose highlight/dot for Anime & 3D styles
      if (style === 'anime' || style === 'style_3d') {
        ctx.fillStyle = style === 'style_3d' ? skinTone.shadow : 'rgba(90, 56, 48, 0.45)';
        ctx.beginPath();
        ctx.ellipse(
          faceOffX + sideBias * 0.35 * u,
          eyeY + headRy * 0.26,
          Math.max(0.5, headRx * 0.045),
          Math.max(0.5, headRy * 0.055),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.strokeStyle = style === 'anime' ? '#2c1e24' : '#5c3c3a';
      ctx.lineWidth = Math.max(0.7, (style === 'chibi' ? 0.68 : 0.62) * u);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const mouthY = eyeY + headRy * (style === 'anime' ? 0.5 : 0.48);
      if (isAttacking || isShooting) {
        ctx.fillStyle = '#882b33';
        ctx.ellipse(faceOffX, mouthY, headRx * 0.13, headRy * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (faceStyle === 'Ramah') {
        ctx.moveTo(faceOffX - headRx * 0.13, mouthY - headRy * 0.02);
        ctx.quadraticCurveTo(faceOffX, mouthY + headRy * 0.1, faceOffX + headRx * 0.13, mouthY - headRy * 0.02);
        ctx.stroke();
      } else if (faceStyle === 'Tenang') {
        ctx.moveTo(faceOffX - headRx * 0.1, mouthY);
        ctx.quadraticCurveTo(faceOffX, mouthY + headRy * 0.055, faceOffX + headRx * 0.1, mouthY - headRy * 0.01);
        ctx.stroke();
      } else {
        ctx.moveTo(faceOffX - headRx * 0.12, mouthY + headRy * 0.01);
        ctx.lineTo(faceOffX + headRx * 0.12, mouthY - headRy * 0.01);
        ctx.stroke();
      }
    }
  }

  // 7. Layered Hair Crown + Style-Specific Specular Shine
  const hairGrad = ctx.createLinearGradient(0, headY - headRy * 1.25, 0, headY + 2 * u);
  hairGrad.addColorStop(0, style === 'style_3d' ? hairTone.specular : hairTone.light);
  hairGrad.addColorStop(0.5, hairTone.base);
  hairGrad.addColorStop(1, hairTone.shadow);
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = ink.width;

  if (hairStyle === 'Mohawk') {
    ctx.beginPath();
    ctx.moveTo(-headRx * 0.35, headY - headRy * 0.5);
    ctx.lineTo(-headRx * 0.45, headY - headRy * 1.58);
    ctx.lineTo(headRx * 0.04, headY - headRy * 1.25);
    ctx.lineTo(headRx * 0.35, headY - headRy * 1.54);
    ctx.lineTo(headRx * 0.42, headY - headRy * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    if (isStraightBack) {
      ctx.ellipse(0, headY - headRy * 0.08, headRx * 1.12, headRy * 1.12, 0, 0, Math.PI * 2);
    } else if (style === 'anime') {
      // Spiky dynamic Japanese anime hair crown & sharp swept bangs!
      ctx.arc(0, headY - headRy * 0.14, headRx * 1.14, Math.PI * 0.92, Math.PI * 2.08);
      ctx.lineTo(headRx * 1.22, headY + headRy * 0.35);
      ctx.lineTo(headRx * 0.8, headY - headRy * 0.1);
      ctx.lineTo(headRx * 0.52, headY + headRy * 0.2);
      ctx.lineTo(headRx * 0.16, headY - headRy * 0.28);
      ctx.lineTo(-headRx * 0.18, headY + headRy * 0.24);
      ctx.lineTo(-headRx * 0.56, headY - headRy * 0.2);
      ctx.lineTo(-headRx * 0.82, headY + headRy * 0.15);
      ctx.lineTo(-headRx * 1.22, headY + headRy * 0.35);
      ctx.closePath();
    } else {
      ctx.arc(0, headY - headRy * 0.12, headRx * 1.09, Math.PI * 0.94, Math.PI * 2.06);
      ctx.lineTo(headRx * 1.04, headY + headRy * 0.32);
      ctx.lineTo(headRx * 0.72, headY - headRy * 0.12);
      ctx.lineTo(headRx * 0.42, headY + headRy * 0.08);
      ctx.lineTo(headRx * 0.14, headY - headRy * 0.22);
      ctx.lineTo(-headRx * 0.16, headY + headRy * 0.1);
      ctx.lineTo(-headRx * 0.5, headY - headRy * 0.18);
      ctx.lineTo(-headRx * 0.76, headY + headRy * 0.08);
      ctx.lineTo(-headRx * 1.04, headY + headRy * 0.32);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    if (!opts.isZombie && (style === 'anime' || hairStyle === 'Ikal Tropis' || hairStyle === 'Gondrong Liar')) {
      ctx.strokeStyle = hairTone.base;
      ctx.lineWidth = Math.max(1.1, 1.35 * u);
      ctx.beginPath();
      ctx.moveTo(0, headY - headRy * 1.12);
      ctx.quadraticCurveTo(headRx * 0.32, headY - headRy * 1.56, headRx * 0.55, headY - headRy * 1.24);
      ctx.stroke();
    }
  }

  // Angel-ring hair highlight (Chibi/Anime) or 3D glossy crown highlight (Style 3D)
  if (!opts.isZombie) {
    ctx.strokeStyle = style === 'style_3d' ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 253, 240, 0.56)';
    ctx.lineWidth = Math.max(0.95, 1.4 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, headY - headRy * 0.12, headRx * 0.76, Math.PI * 1.18, Math.PI * 1.48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, headY - headRy * 0.12, headRx * 0.76, Math.PI * 1.58, Math.PI * 1.76);
    ctx.stroke();
  }

  // Anime Dramatic Cyan/Gold Rim Light along left silhouette!
  if (style === 'anime' && !opts.isZombie) {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = Math.max(0.85, 1.05 * u);
    ctx.beginPath();
    ctx.arc(0, headY - headRy * 0.12, headRx * 1.08, Math.PI * 0.96, Math.PI * 1.42);
    ctx.stroke();
  }

  // 8. Live Accessories & Headgear
  const hasTacticalHelmet = !opts.isZombie && (Boolean(opts.hasHelmet) || accessory === 'Helm Taktis');
  if (hasTacticalHelmet) {
    const helmTone = getStyleRamp('#495e3d', style);
    const hGrad = ctx.createRadialGradient(-headRx * 0.35, headY - headRy * 0.95, 1.2 * u, 0, headY - headRy * 0.36, headRx * 1.25);
    hGrad.addColorStop(0, style === 'style_3d' ? helmTone.specular : helmTone.light);
    hGrad.addColorStop(0.58, helmTone.base);
    hGrad.addColorStop(1, helmTone.shadow);
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.arc(0, headY - headRy * 0.34, headRx * 1.09, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(0, headY - headRy * 0.52, -headRx * 1.09, headY - headRy * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-headRx * 0.44, headY - headRy * 0.92, headRx * 0.88, headRy * 0.22, 0.65 * u);
    ctx.fill();
    ctx.stroke();
    if (!isStraightBack) {
      ctx.fillStyle = hairTone.base;
      ctx.beginPath();
      ctx.moveTo(-headRx * 0.72, headY - headRy * 0.38);
      ctx.lineTo(-headRx * 0.48, headY - headRy * 0.08);
      ctx.lineTo(-headRx * 0.22, headY - headRy * 0.35);
      ctx.lineTo(headRx * 0.08, headY - headRy * 0.06);
      ctx.lineTo(headRx * 0.38, headY - headRy * 0.36);
      ctx.lineTo(headRx * 0.68, headY - headRy * 0.1);
      ctx.lineTo(headRx * 0.76, headY - headRy * 0.38);
      ctx.closePath();
      ctx.fill();
    }
  } else if (!opts.isZombie && (accessory === 'Topi Rimba' || accessory === 'Topi Baseball')) {
    const hatTone = getStyleRamp(accessory === 'Topi Rimba' ? '#5c6b3b' : '#b91c1c', style);
    ctx.fillStyle = hatTone.base;
    ctx.strokeStyle = ink.color;
    ctx.lineWidth = ink.width;
    ctx.beginPath();
    ctx.arc(0, headY - headRy * 0.32, headRx * 1.1, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hatTone.shadow;
    ctx.beginPath();
    ctx.ellipse(
      accessory === 'Topi Baseball' ? sideBias * headRx * 0.32 : 0,
      headY - headRy * 0.32,
      accessory === 'Topi Rimba' ? headRx * 1.45 : headRx * 1.18,
      headRy * 0.28,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  }

  if (!isStraightBack && !opts.isZombie) {
    const faceOffX = sideBias * headRx * 0.18;
    const eyeY = headY + headRy * 0.14;
    if (accessory === 'Kacamata' || accessory === 'Kacamata Taktis') {
      ctx.fillStyle = accessory === 'Kacamata Taktis' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(226, 232, 240, 0.24)';
      ctx.strokeStyle = '#252834';
      ctx.lineWidth = Math.max(0.75, 0.78 * u);
      const gw = headRx * 0.52;
      const gh = headRy * 0.38;
      ctx.beginPath();
      ctx.roundRect(faceOffX - headRx * 0.64, eyeY - gh * 0.52, gw, gh, 0.8 * u);
      ctx.roundRect(faceOffX + headRx * 0.12, eyeY - gh * 0.52, gw, gh, 0.8 * u);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(0.6, 0.65 * u);
      ctx.beginPath();
      ctx.moveTo(faceOffX - headRx * 0.54, eyeY - gh * 0.32);
      ctx.lineTo(faceOffX - headRx * 0.34, eyeY + gh * 0.2);
      ctx.moveTo(faceOffX + headRx * 0.22, eyeY - gh * 0.32);
      ctx.lineTo(faceOffX + headRx * 0.42, eyeY + gh * 0.2);
      ctx.stroke();
    }
    if (accessory === 'Masker Medis' || accessory === 'Masker Kain' || accessory === 'Slayer Merah') {
      const mCol =
        accessory === 'Slayer Merah' ? '#dc2626' : accessory === 'Masker Medis' ? '#e0f2fe' : '#334155';
      ctx.fillStyle = mCol;
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = ink.width * 0.85;
      ctx.beginPath();
      ctx.roundRect(faceOffX - headRx * 0.48, eyeY + headRy * 0.3, headRx * 0.96, headRy * 0.44, 1.1 * u);
      ctx.fill();
      ctx.stroke();
    }
    if (accessory === 'Topeng Gas') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = ink.width * 0.85;
      ctx.beginPath();
      ctx.roundRect(faceOffX - headRx * 0.58, eyeY - headRy * 0.18, headRx * 1.16, headRy * 0.92, 1.7 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(faceOffX - headRx * 0.26, eyeY + headRy * 0.08, headRx * 0.2, 0, Math.PI * 2);
      ctx.arc(faceOffX + headRx * 0.26, eyeY + headRy * 0.08, headRx * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(faceOffX, eyeY + headRy * 0.56, headRx * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (accessory === 'Bandana') {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = ink.width * 0.8;
      ctx.beginPath();
      ctx.roundRect(-headRx * 1.04, headY - headRy * 0.52, headRx * 2.08, headRy * 0.28, 0.7 * u);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 9. Front Arm & Equipped 32-Bit Weapon
  const frontArmX = sideBias * (torsoW * 0.88) || torsoW * 0.92;
  const attackSwing = isAttacking ? Math.sin(animP * Math.PI) * 1.95 - 0.55 : 0;
  const frontHandX = opts.isZombie
    ? frontArmX + facingX * (isAttacking ? 7.0 : 5.4) * u
    : isShooting
    ? frontArmX + facingX * 5.8 * u
    : isAttacking
    ? frontArmX + facingX * (4.2 + Math.sin(animP * Math.PI) * 3.8) * u
    : frontArmX + armSwing * 0.65 + sideBias * 1.1 * u;
  const frontHandY = opts.isZombie
    ? shoulderY + (isAttacking ? -1.4 : 0.8) * u - Math.sin(phase) * 1.2 * u
    : isShooting
    ? shoulderY + 1.8 * u
    : isAttacking
    ? shoulderY + 1.4 * u - Math.sin(animP * Math.PI) * 3.6 * u
    : shoulderY + armLen;

  drawStyledLimb(
    ctx,
    frontArmX,
    shoulderY + 1.0 * u,
    frontHandX,
    frontHandY,
    armRad * 1.04,
    armRad * 0.9,
    hasVisibleJacket ? jacketTone : shirtTone,
    style,
    ink
  );
  drawStyledBlob(ctx, frontHandX, frontHandY, armRad * 0.92, armRad * 0.92, skinTone, style, ink);

  if (!opts.isZombie && opts.equippedWeaponCode) {
    const wepAngle = isShooting ? 0.02 : isAttacking ? attackSwing : 0.25 + stride * 0.14;
    drawStyledWeapon32(
      ctx,
      frontHandX,
      frontHandY,
      opts.equippedWeaponCode,
      facingX,
      wepAngle,
      isShooting,
      isAttacking,
      u,
      style,
      ink
    );
  }

  // Soft contoured hit-flash glow (zero square box over ground!)
  if (opts.hitFlash) {
    ctx.fillStyle = 'rgba(255, 252, 240, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, bodyBaseY - 16 * u, 8.2 * u, 13.8 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Backward-compatible export alias */
export function drawChibiWatercolorCharacter3D(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  opts: CharacterSpriteOptions
): void {
  drawStyledCharacter32Bit(ctx, footX, footY, scale, opts, 'chibi');
}

/**
 * Draws a Boss Titan in the active 32-bit Art Style ('chibi' | 'anime' | 'watercolor' | 'style_3d').
 */
export function drawStyledBoss32Bit(
  ctx: CanvasRenderingContext2D,
  z: ZombieInstance,
  px: number,
  py: number,
  zoom: number,
  now: number,
  style: ProceduralArtStyle32 = 'chibi'
): void {
  const kind: BossKind = z.bossKind || 'brute';
  const phase = z.bossPhase || 1;
  const isDead = z.state === 'Dead';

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

  drawStyledCharacter32Bit(
    ctx,
    px,
    py,
    bossScale,
    {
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
    },
    style
  );

  if (!isDead) {
    const crownY = py - 35 * bossScale;
    ctx.save();
    ctx.fillStyle = phase >= 3 ? '#c084fc' : phase === 2 ? '#ef4444' : '#facc15';
    ctx.strokeStyle = '#251d21';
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

export function drawChibiWatercolorBoss3D(
  ctx: CanvasRenderingContext2D,
  z: ZombieInstance,
  px: number,
  py: number,
  zoom: number,
  now: number
): void {
  drawStyledBoss32Bit(ctx, z, px, py, zoom, now, 'chibi');
}
