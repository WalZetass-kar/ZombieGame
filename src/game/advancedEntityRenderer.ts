import {
  BossKind,
  PlayerStructure,
  TireTrackMark,
  VehicleInstance,
  WorkbenchTier,
  ZombieInstance,
} from './types';
import { getVehicleSpec } from './vehicleSystem';
import { getCompassDirection8 } from './rules';
import {
  drawSpriteGenEntity,
  getSpriteAtlasMode,
  resolveEntitySpriteAtlasId,
} from './spriteAtlasLoader';
import { drawStyledBoss32Bit } from './chibiWatercolorRenderer';

export interface IsoProjectFn {
  (
    wx: number,
    wy: number,
    wz: number,
    camX: number,
    camZ: number,
    bufferW: number,
    bufferH: number,
    zoom: number
  ): { px: number; py: number };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ px: number; py: number }>,
  fill: string,
  stroke?: string,
  lineWidth = 1
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].px, pts[i].py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function fillRectPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(1, rw - 1), Math.max(1, rh - 1));
  }
}

/**
 * Projects a vehicle-local coordinate (right = lx, up = ly, forward = lz) into 2D isometric pixel space.
 */
function projectLocal(
  v: VehicleInstance,
  lx: number,
  ly: number,
  lz: number,
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): { px: number; py: number } {
  const sinR = Math.sin(v.rotation);
  const cosR = Math.cos(v.rotation);
  // Forward = (sinR, cosR), Right = (cosR, -sinR)
  const wx = v.x + sinR * lz + cosR * lx;
  const wz = v.z + cosR * lz - sinR * lx;
  return worldToIsoPixel(wx, ly, wz, camX, camZ, bufferW, bufferH, zoom);
}

/**
 * Draws a properly heading-oriented 3D prism in vehicle-local space (front/back/left/right/top faces sorted cleanly by viewer facing!).
 */
function drawOrientedPrism(
  ctx: CanvasRenderingContext2D,
  v: VehicleInstance,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  colors: { top: string; front: string; back: string; left: string; right: string; stroke: string },
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  const p = (lx: number, ly: number, lz: number) =>
    projectLocal(v, lx, ly, lz, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);

  // 8 corners
  const bFL = p(x0, y0, z1);
  const bFR = p(x1, y0, z1);
  const bRL = p(x0, y0, z0);
  const bRR = p(x1, y0, z0);
  const tFL = p(x0, y1, z1);
  const tFR = p(x1, y1, z1);
  const tRL = p(x0, y1, z0);
  const tRR = p(x1, y1, z0);

  // Determine which vertical faces face toward the isometric camera (+x, +z is closest to viewer)
  // Camera view vector in world XZ is roughly (+1, +1).
  // Face normals in world XZ:
  // Front (+lz): (sinR, cosR) -> dot (1,1) = sinR + cosR
  // Right (+lx): (cosR, -sinR) -> dot (1,1) = cosR - sinR
  const sinR = Math.sin(v.rotation);
  const cosR = Math.cos(v.rotation);
  const frontVisible = sinR + cosR >= 0;
  const rightVisible = cosR - sinR >= 0;

  if (frontVisible) {
    drawPoly(ctx, [bFL, bFR, tFR, tFL], colors.front, colors.stroke);
  } else {
    drawPoly(ctx, [bRR, bRL, tRL, tRR], colors.back, colors.stroke);
  }

  if (rightVisible) {
    drawPoly(ctx, [bFR, bRR, tRR, tFR], colors.right, colors.stroke);
  } else {
    drawPoly(ctx, [bRL, bFL, tFL, tRL], colors.left, colors.stroke);
  }

  // Roof / Top face always visible from isometric angle
  drawPoly(ctx, [tRL, tRR, tFR, tFL], colors.top, colors.stroke);
}

/**
 * Draws an individual rotating & steering isometric wheel with rubber tire tread, rim, and animated lug spoke.
 */
function drawOrientedWheel(
  ctx: CanvasRenderingContext2D,
  v: VehicleInstance,
  lx: number,
  lz: number,
  wheelRadius: number,
  steerOffset: number,
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  const sinR = Math.sin(v.rotation);
  const cosR = Math.cos(v.rotation);
  const wx = v.x + sinR * lz + cosR * lx;
  const wz = v.z + cosR * lz - sinR * lx;
  const blown = (v.tireCondition ?? 100) <= 18;
  const wobble = blown ? Math.sin((v.wheelSpin || 0) * 3) * 0.05 : 0;

  const center = worldToIsoPixel(wx, wheelRadius * 0.55 + wobble, wz, camX, camZ, bufferW, bufferH, zoom);
  const wheelAngle = v.rotation + steerOffset;
  const dirPt = worldToIsoPixel(
    wx + Math.sin(wheelAngle) * wheelRadius,
    wheelRadius * 0.55,
    wz + Math.cos(wheelAngle) * wheelRadius,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom
  );

  const rx = Math.max(2.2, wheelRadius * 8.4 * zoom);
  const ry = Math.max(1.8, wheelRadius * 5.8 * zoom);
  const screenAng = Math.atan2(dirPt.py - center.py, dirPt.px - center.px);

  ctx.save();
  ctx.translate(Math.round(center.px), Math.round(center.py));
  ctx.rotate(screenAng * 0.35);

  // Outer rubber tire
  ctx.fillStyle = blown ? '#3f2e21' : '#18181b';
  ctx.strokeStyle = '#090c0a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Metallic rim hubcap
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated rotating lug spoke (clearly shows wheel spin!)
  const spin = v.wheelSpin || 0;
  const sx1 = Math.cos(spin) * rx * 0.48;
  const sy1 = Math.sin(spin) * ry * 0.48;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = Math.max(1, zoom * 0.9);
  ctx.beginPath();
  ctx.moveTo(-sx1, -sy1);
  ctx.lineTo(sx1, sy1);
  ctx.stroke();

  // Second perpendicular spoke for unmistakable rotation
  const sx2 = Math.cos(spin + Math.PI * 0.5) * rx * 0.45;
  const sy2 = Math.sin(spin + Math.PI * 0.5) * ry * 0.45;
  ctx.beginPath();
  ctx.moveTo(-sx2, -sy2);
  ctx.lineTo(sx2, sy2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws pooled fading tire tracks on the ground surface before entities.
 */
export function drawTireTracks2D(
  ctx: CanvasRenderingContext2D,
  tracks: TireTrackMark[],
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  if (!tracks || tracks.length === 0) return;
  ctx.save();
  for (let i = 0; i < tracks.length; i++) {
    const tr = tracks[i];
    if (tr.life <= 0) continue;
    const p0 = worldToIsoPixel(tr.x, 0.02, tr.z, camX, camZ, bufferW, bufferH, zoom);
    if (p0.px < -16 || p0.px > bufferW + 16 || p0.py < -16 || p0.py > bufferH + 16) continue;

    const len = 0.42;
    const p1 = worldToIsoPixel(
      tr.x + Math.sin(tr.angle) * len,
      0.02,
      tr.z + Math.cos(tr.angle) * len,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );

    const fade = clamp(tr.life / Math.max(0.1, tr.maxLife), 0, 1);
    let col = 'rgba(20, 20, 22, ';
    if (tr.surface === 'dirt') col = 'rgba(84, 58, 32, ';
    else if (tr.surface === 'mud') col = 'rgba(46, 30, 14, ';
    else if (tr.surface === 'sand') col = 'rgba(136, 112, 68, ';
    else if (tr.surface === 'puddle') col = 'rgba(30, 58, 95, ';
    else if (tr.surface === 'grass') col = 'rgba(54, 72, 34, ';

    ctx.strokeStyle = `${col}${(fade * 0.52).toFixed(2)})`;
    ctx.lineWidth = Math.max(1.2, tr.width * 7.5 * zoom);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.px, p0.py);
    ctx.lineTo(p1.px, p1.py);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * TRUE 2D ISOMETRIC PIXEL-ART VEHICLE OVERHAUL:
 * Heading-projected body, hood, sloped windshield, cabin, doors, cargo bed, bumpers,
 * headlights/taillights/brake lights, rotating + steering wheels, suspension bobbing, & damage visuals!
 */
export function drawOverhauledVehicle2D(
  ctx: CanvasRenderingContext2D,
  v: VehicleInstance,
  isNearby: boolean,
  isDriverPlayer: boolean,
  now: number,
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  const spec = getVehicleSpec(v);
  const nameLower = v.name.toLowerCase();
  const isPolisi = nameLower.includes('polisi') || nameLower.includes('patroli');
  const isAmbulans = nameLower.includes('ambulans') || v.type === 'van';
  const isBajaj = nameLower.includes('bajaj');
  const outline = isNearby ? '#86efac' : '#090c0a';
  const suspY = v.suspensionOffset || 0;
  const steer = v.steerAngle || 0;
  const maxHp = v.maxHealth ?? spec.maxHealth;
  const hpRatio = clamp((v.health ?? maxHp) / Math.max(1, maxHp), 0, 1);

  const p = (lx: number, ly: number, lz: number) =>
    projectLocal(v, lx, ly, lz, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);

  // 1. BICYCLE & MOTORCYCLE (2-Wheel Oriented Frame + Rotating Wheels + Handlebars)
  if (v.type === 'bicycle' || v.type === 'motor') {
    const isMoto = v.type === 'motor';
    const halfLen = isMoto ? 0.72 : 0.62;
    const wheelR = isMoto ? 0.28 : 0.26;

    // Oriented ground shadow
    drawPoly(
      ctx,
      [
        p(-0.28, 0.01, -halfLen - 0.15),
        p(0.28, 0.01, -halfLen - 0.15),
        p(0.28, 0.01, halfLen + 0.15),
        p(-0.28, 0.01, halfLen + 0.15),
      ],
      'rgba(0,0,0,0.36)'
    );

    // Rear wheel & steering front wheel
    drawOrientedWheel(ctx, v, 0, -halfLen * 0.82, wheelR, 0, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
    drawOrientedWheel(ctx, v, 0, halfLen * 0.82, wheelR, steer, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);

    // Frame / Chassis body
    const frameTop = isMoto ? '#dc2626' : '#16a34a';
    const frameSide = isMoto ? '#991b1b' : '#15803d';
    drawOrientedPrism(
      ctx,
      v,
      -0.18,
      0.18,
      0.24 + suspY,
      (isMoto ? 0.68 : 0.56) + suspY,
      -halfLen * 0.75,
      halfLen * 0.65,
      { top: frameTop, front: frameTop, back: '#450a0a', left: frameSide, right: frameSide, stroke: outline },
      worldToIsoPixel,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );

    // Handlebars & steering fork
    const hL = p(-0.34, (isMoto ? 0.86 : 0.82) + suspY, halfLen * 0.55);
    const hR = p(0.34, (isMoto ? 0.86 : 0.82) + suspY, halfLen * 0.55);
    const stem = p(0, 0.55 + suspY, halfLen * 0.62);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.5, 1.8 * zoom);
    ctx.beginPath();
    ctx.moveTo(hL.px, hL.py);
    ctx.lineTo(hR.px, hR.py);
    ctx.moveTo((hL.px + hR.px) * 0.5, (hL.py + hR.py) * 0.5);
    ctx.lineTo(stem.px, stem.py);
    ctx.stroke();

    // Headlight & Taillight
    const hl = p(0, (isMoto ? 0.68 : 0.64) + suspY, halfLen * 0.76);
    fillRectPx(
      ctx,
      hl.px - 1.5 * zoom,
      hl.py - 1.5 * zoom,
      3 * zoom,
      3 * zoom,
      v.headlightsOn !== false && v.engineOn !== false ? '#fef08a' : '#94a3b8',
      '#090c0a'
    );
    const tl = p(0, 0.52 + suspY, -halfLen * 0.82);
    fillRectPx(ctx, tl.px - 1.2 * zoom, tl.py - 1.2 * zoom, 2.4 * zoom, 2.4 * zoom, v.isBraking ? '#ff2a2a' : '#b91c1c');

    // Rider helmet silhouette when driven
    if (isDriverPlayer) {
      const rider = p(0, 1.05 + suspY, -0.08);
      fillRectPx(ctx, rider.px - 2.5 * zoom, rider.py - 3 * zoom, 5 * zoom, 4.5 * zoom, '#f59e0b', '#090c0a');
    }
    return;
  }

  // 2. FOUR-WHEEL VEHICLES (Sedan / Police / Pickup / Truck / Ambulance Van / Bajaj)
  const halfW = v.type === 'truk' ? 0.88 : v.type === 'pickup' || isAmbulans ? 0.82 : isBajaj ? 0.62 : 0.76;
  const halfL = v.type === 'truk' ? 1.65 : v.type === 'pickup' || isAmbulans ? 1.48 : isBajaj ? 0.95 : 1.38;
  // Subtle dynamic pitch & roll suspension response during acceleration, braking & sharp turning
  const speedRatio = clamp(Math.abs(v.speed || 0) / 14, 0, 1);
  const brakeDip = v.isBraking && speedRatio > 0.08 ? -0.045 * speedRatio : 0;
  const accelSquat = !v.isBraking && (v.speed || 0) > 2.5 ? 0.028 * speedRatio : 0;
  const turnRoll = clamp(steer * speedRatio * 0.055, -0.05, 0.05);
  const chassisBottom = 0.22 + suspY + brakeDip + accelSquat;
  const beltlineY = (v.type === 'truk' ? 0.78 : isAmbulans ? 0.72 : 0.66) + suspY + brakeDip + Math.abs(turnRoll) * 0.35;
  const roofY = (v.type === 'truk' ? 1.42 : isAmbulans ? 1.38 : 1.12) + suspY + brakeDip + turnRoll * 0.4;
  const wheelR = v.type === 'truk' ? 0.38 : v.type === 'pickup' ? 0.34 : 0.29;

  // Color palette per archetype
  let bodyTop = '#3b82f6';
  let bodyLeft = '#2563eb';
  let bodyRight = '#1d4ed8';
  let hoodTop = '#60a5fa';
  if (isPolisi) {
    bodyTop = '#f1f5f9';
    hoodTop = '#e2e8f0';
    bodyLeft = '#334155';
    bodyRight = '#1e293b';
  } else if (isAmbulans) {
    bodyTop = '#f8fafc';
    hoodTop = '#f1f5f9';
    bodyLeft = '#e2e8f0';
    bodyRight = '#cbd5e1';
  } else if (isBajaj) {
    bodyTop = '#f97316';
    hoodTop = '#fb923c';
    bodyLeft = '#ea580c';
    bodyRight = '#c2410c';
  } else if (v.type === 'pickup') {
    bodyTop = '#4b5563';
    hoodTop = '#6b7280';
    bodyLeft = '#374151';
    bodyRight = '#1f2937';
  } else if (v.type === 'truk') {
    bodyTop = '#3f6212';
    hoodTop = '#4d7c0f';
    bodyLeft = '#365314';
    bodyRight = '#1a2e05';
  }

  // Oriented Ground Contact Shadow
  drawPoly(
    ctx,
    [
      p(-halfW - 0.12, 0.01, -halfL - 0.12),
      p(halfW + 0.12, 0.01, -halfL - 0.12),
      p(halfW + 0.12, 0.01, halfL + 0.12),
      p(-halfW - 0.12, 0.01, halfL + 0.12),
    ],
    'rgba(0,0,0,0.4)'
  );

  // Back-side wheels drawn BEFORE chassis, front-side wheels drawn AFTER chassis for crisp isometric occlusion!
  const sinR = Math.sin(v.rotation);
  const cosR = Math.cos(v.rotation);
  const rightVisible = cosR - sinR >= 0;
  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const wheelX = halfW * 0.96;

  // Far-side wheels (behind body)
  const farX = rightVisible ? -wheelX : wheelX;
  const nearX = rightVisible ? wheelX : -wheelX;
  drawOrientedWheel(ctx, v, farX, wheelZRear, wheelR, 0, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
  drawOrientedWheel(ctx, v, farX, wheelZFront, wheelR, steer, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);

  // Front & Rear Steel Bumpers
  drawOrientedPrism(
    ctx,
    v,
    -halfW * 0.96,
    halfW * 0.96,
    chassisBottom - 0.06,
    chassisBottom + 0.14,
    halfL - 0.04,
    halfL + 0.12,
    { top: '#52525b', front: '#3f3f46', back: '#27272a', left: '#27272a', right: '#27272a', stroke: '#090c0a' },
    worldToIsoPixel,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom
  );
  drawOrientedPrism(
    ctx,
    v,
    -halfW * 0.96,
    halfW * 0.96,
    chassisBottom - 0.06,
    chassisBottom + 0.13,
    -halfL - 0.1,
    -halfL + 0.04,
    { top: '#52525b', front: '#3f3f46', back: '#27272a', left: '#27272a', right: '#27272a', stroke: '#090c0a' },
    worldToIsoPixel,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom
  );

  // Main Lower Chassis Body (Front Hood + Mid Body + Rear Trunk/Bed)
  drawOrientedPrism(
    ctx,
    v,
    -halfW,
    halfW,
    chassisBottom,
    beltlineY,
    -halfL,
    halfL,
    {
      top: hoodTop,
      front: bodyLeft,
      back: bodyRight,
      left: bodyLeft,
      right: bodyRight,
      stroke: outline,
    },
    worldToIsoPixel,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom
  );

  // Front Grille Detail & Hood Engine Seam
  const frontVisible = sinR + cosR >= 0;
  if (frontVisible) {
    drawPoly(
      ctx,
      [
        p(-halfW * 0.56, chassisBottom + 0.12, halfL + 0.01),
        p(halfW * 0.56, chassisBottom + 0.12, halfL + 0.01),
        p(halfW * 0.56, beltlineY - 0.08, halfL + 0.01),
        p(-halfW * 0.56, beltlineY - 0.08, halfL + 0.01),
      ],
      '#18181b',
      '#090c0a'
    );
    // Headlights (warm glow when on)
    const hlColor = v.headlightsOn !== false && v.engineOn !== false ? '#fef08a' : '#cbd5e1';
    for (const side of [-1, 1]) {
      const hlPt = p(side * halfW * 0.74, beltlineY - 0.14, halfL + 0.02);
      fillRectPx(ctx, hlPt.px - 1.6 * zoom, hlPt.py - 1.2 * zoom, 3.2 * zoom, 2.4 * zoom, hlColor, '#090c0a');
    }
  } else {
    // Rear Taillights + Brake Lights + Reverse Lamps!
    const tailCol = v.isBraking ? '#ff1f1f' : '#dc2626';
    for (const side of [-1, 1]) {
      const tlPt = p(side * halfW * 0.74, beltlineY - 0.14, -halfL - 0.02);
      fillRectPx(ctx, tlPt.px - 1.6 * zoom, tlPt.py - 1.2 * zoom, 3.2 * zoom, 2.4 * zoom, tailCol, '#090c0a');
      if (v.isReversing) {
        const revPt = p(side * halfW * 0.45, beltlineY - 0.14, -halfL - 0.02);
        fillRectPx(ctx, revPt.px - 1.1 * zoom, revPt.py - 1 * zoom, 2.2 * zoom, 2 * zoom, '#f8fafc');
      }
    }
    // Rear license plate
    const platePt = p(0, chassisBottom + 0.18, -halfL - 0.02);
    fillRectPx(ctx, platePt.px - 2.2 * zoom, platePt.py - 1 * zoom, 4.4 * zoom, 2 * zoom, '#18181b', '#e2e8f0');
  }

  // Side Door Seam Line, Chrome Door Handle & Side Mirror on visible side
  const visSideX = rightVisible ? halfW + 0.01 : -halfW - 0.01;
  const doorTop = p(visSideX, beltlineY - 0.04, 0.08);
  const doorBot = p(visSideX, chassisBottom + 0.06, 0.08);
  const handlePt = p(visSideX, beltlineY - 0.12, -0.08);
  const mirrorPt = p(visSideX * 1.12, beltlineY + 0.04, halfL * 0.36);
  ctx.strokeStyle = 'rgba(9,12,10,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(doorTop.px, doorTop.py);
  ctx.lineTo(doorBot.px, doorBot.py);
  ctx.stroke();
  fillRectPx(ctx, handlePt.px - 1.1 * zoom, handlePt.py - 0.45 * zoom, 2.2 * zoom, 0.9 * zoom, '#cbd5e1', '#090c0a');
  fillRectPx(ctx, mirrorPt.px - 1.2 * zoom, mirrorPt.py - 0.9 * zoom, 2.4 * zoom, 1.6 * zoom, bodyLeft, '#090c0a');

  // Upper Cabin + Windshield + Windows (Tailored per vehicle body type!)
  const cabZ0 = v.type === 'pickup' || v.type === 'truk' ? -0.15 : isAmbulans ? -halfL * 0.94 : -halfL * 0.62;
  const cabZ1 = v.type === 'truk' ? halfL * 0.72 : isAmbulans ? halfL * 0.56 : halfL * 0.42;

  drawOrientedPrism(
    ctx,
    v,
    -halfW * 0.86,
    halfW * 0.86,
    beltlineY,
    roofY,
    cabZ0,
    cabZ1,
    {
      top: bodyTop,
      front: hpRatio < 0.4 ? '#334155' : '#38bdf8', // Front windshield glass (cracks when damaged!)
      back: '#1e3a5f',
      left: '#1e3a5f',
      right: '#172554',
      stroke: outline,
    },
    worldToIsoPixel,
    camX,
    camZ,
    bufferW,
    bufferH,
    zoom
  );

  // Specular windshield reflection streak & interior silhouette
  if (frontVisible) {
    const wA = p(-halfW * 0.55, beltlineY + (roofY - beltlineY) * 0.72, cabZ1 + 0.02);
    const wB = p(halfW * 0.25, beltlineY + (roofY - beltlineY) * 0.28, cabZ1 + 0.02);
    ctx.strokeStyle = hpRatio < 0.4 ? '#0f172a' : 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = Math.max(1, zoom);
    ctx.beginPath();
    ctx.moveTo(wA.px, wA.py);
    ctx.lineTo(wB.px, wB.py);
    ctx.stroke();
  }

  // Open Pickup / Truck Cargo Bed + Visible Loot Crates inside Bed!
  if (v.type === 'pickup' || v.type === 'truk') {
    drawPoly(
      ctx,
      [
        p(-halfW * 0.84, beltlineY + 0.02, -halfL * 0.92),
        p(halfW * 0.84, beltlineY + 0.02, -halfL * 0.92),
        p(halfW * 0.84, beltlineY + 0.02, cabZ0 - 0.06),
        p(-halfW * 0.84, beltlineY + 0.02, cabZ0 - 0.06),
      ],
      '#1c1917',
      '#090c0a'
    );
    if ((v.trunkItems || []).length > 0) {
      drawOrientedPrism(
        ctx,
        v,
        -halfW * 0.56,
        halfW * 0.15,
        beltlineY,
        beltlineY + 0.36,
        -halfL * 0.78,
        cabZ0 - 0.18,
        { top: '#b45309', front: '#92400e', back: '#78350f', left: '#92400e', right: '#78350f', stroke: '#090c0a' },
        worldToIsoPixel,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom
      );
    }
  }

  // Roof Markings: Ambulance Red Cross & Strobe / Police Strobe Siren Bar with live glow halo!
  const roofCenter = p(0, roofY + 0.04, (cabZ0 + cabZ1) * 0.5);
  if (isAmbulans) {
    fillRectPx(ctx, roofCenter.px - 2.5 * zoom, roofCenter.py - 1 * zoom, 5 * zoom, 2 * zoom, '#dc2626');
    fillRectPx(ctx, roofCenter.px - 1 * zoom, roofCenter.py - 2.5 * zoom, 2 * zoom, 5 * zoom, '#dc2626');
    const ambStrobe = Math.floor(now / 260) % 2 === 0;
    const ambBar = p(0, roofY + 0.07, cabZ1 - 0.16);
    fillRectPx(ctx, ambBar.px - 2.4 * zoom, ambBar.py - 1 * zoom, 2.4 * zoom, 1.8 * zoom, ambStrobe ? '#ef4444' : '#7f1d1d', '#090c0a');
    fillRectPx(ctx, ambBar.px, ambBar.py - 1 * zoom, 2.4 * zoom, 1.8 * zoom, ambStrobe ? '#e2e8f0' : '#38bdf8', '#090c0a');
  } else if (isPolisi) {
    const strobe = Math.floor(now / 180) % 2 === 0;
    fillRectPx(ctx, roofCenter.px - 2.5 * zoom, roofCenter.py - 1 * zoom, 2.5 * zoom, 2 * zoom, strobe ? '#ef4444' : '#7f1d1d', '#090c0a');
    fillRectPx(ctx, roofCenter.px, roofCenter.py - 1 * zoom, 2.5 * zoom, 2 * zoom, strobe ? '#1d4ed8' : '#38bdf8', '#090c0a');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = strobe ? 'rgba(239, 68, 68, 0.28)' : 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(roofCenter.px + (strobe ? -1.2 : 1.2) * zoom, roofCenter.py, 6.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Near-side wheels (drawn in front of body for authentic isometric depth!)
  drawOrientedWheel(ctx, v, nearX, wheelZRear, wheelR, 0, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);
  drawOrientedWheel(ctx, v, nearX, wheelZFront, wheelR, steer, worldToIsoPixel, camX, camZ, bufferW, bufferH, zoom);

  // Visual Body Damage Scratches & Smooth Rising Engine Smoke Plumes on Damaged / Abandoned Vehicles
  if (hpRatio < 0.72) {
    const dent = p(visSideX, (chassisBottom + beltlineY) * 0.5, 0.35);
    fillRectPx(ctx, dent.px - 2 * zoom, dent.py - 1 * zoom, 4 * zoom, 2 * zoom, '#18181b');
  }
  if (v.engineHealth < 65 || hpRatio < 0.65) {
    const hoodPt = p(0, beltlineY + 0.14, halfL * 0.65);
    const isCritical = v.engineHealth < 22;
    ctx.save();
    for (let si = 0; si < 3; si++) {
      const puffT = (now * 0.00095 + v.x * 0.17 + si * 0.333) % 1;
      const sx = hoodPt.px + Math.sin(puffT * 5.2 + si * 2.1 + v.z) * (2.2 + puffT * 4.2) * zoom;
      const sy = hoodPt.py - (2.5 + puffT * 17) * zoom;
      const sr = (2.2 + puffT * 4.8) * zoom;
      ctx.fillStyle = isCritical
        ? `rgba(42, 34, 34, ${((1 - puffT) * 0.58).toFixed(2)})`
        : `rgba(176, 188, 198, ${((1 - puffT) * 0.44).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (isCritical) {
      fillRectPx(ctx, hoodPt.px - 1.5 * zoom, hoodPt.py - 2 * zoom, 3 * zoom, 3 * zoom, '#f97316', '#fde047');
    }
  }
}

/**
 * Draws twin warm night headlight beams for vehicles & searchlight beams for base defense Searchlights.
 */
export function drawNightLightsOverlay2D(
  ctx: CanvasRenderingContext2D,
  vehicles: VehicleInstance[],
  structures: PlayerStructure[],
  generatorPowered: boolean,
  isDark: boolean,
  now: number,
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  if (!isDark) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Vehicle twin headlight cones
  for (const v of vehicles) {
    if (v.type === 'bicycle') continue;
    if (v.engineOn === false || v.headlightsOn === false || v.engineHealth <= 5 || v.fuel <= 0) continue;
    if (Math.abs(v.x - camX) > 36 || Math.abs(v.z - camZ) > 36) continue;

    const frontPt = worldToIsoPixel(
      v.x + Math.sin(v.rotation) * 1.4,
      0.55,
      v.z + Math.cos(v.rotation) * 1.4,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );
    const tipPt = worldToIsoPixel(
      v.x + Math.sin(v.rotation) * 13.5,
      0.2,
      v.z + Math.cos(v.rotation) * 13.5,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom
    );
    const ang = Math.atan2(tipPt.py - frontPt.py, tipPt.px - frontPt.px);
    const len = Math.max(24, Math.hypot(tipPt.px - frontPt.px, tipPt.py - frontPt.py));

    const grad = ctx.createRadialGradient(frontPt.px, frontPt.py, 2, frontPt.px, frontPt.py, len);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.52)');
    grad.addColorStop(0.6, 'rgba(254, 240, 138, 0.22)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(frontPt.px, frontPt.py);
    ctx.arc(frontPt.px, frontPt.py, len, ang - 0.32, ang + 0.32);
    ctx.closePath();
    ctx.fill();
  }

  // Sweeping Powered Base Searchlight beams
  if (generatorPowered) {
    for (const s of structures) {
      if (s.type !== 'searchlight' || s.health <= 0) continue;
      if (Math.abs(s.x - camX) > 34 || Math.abs(s.z - camZ) > 34) continue;
      const origin = worldToIsoPixel(s.x, 1.4, s.z, camX, camZ, bufferW, bufferH, zoom);
      const sweepAng = Math.sin(now * 0.0012 + s.x) * 1.15 + Math.PI * 0.25;
      const beamLen = 110 * zoom;
      const grad = ctx.createRadialGradient(origin.px, origin.py, 2, origin.px, origin.py, beamLen);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.48)');
      grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.18)');
      grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(origin.px, origin.py);
      ctx.arc(origin.px, origin.py, beamLen, sweepAng - 0.28, sweepAng + 0.28);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws the 4 UNIQUE ZOMBIE BOSSES with bespoke pixel-art anatomy, silhouettes, attack poses, & phase auras
 * (NEVER just a scaled-up normal zombie!).
 */
export function drawPixelBoss2D(
  ctx: CanvasRenderingContext2D,
  z: ZombieInstance,
  px: number,
  py: number,
  zoom: number,
  now: number
): void {
  const kind: BossKind = z.bossKind || 'brute';
  const s = Math.max(0.75, zoom);
  const isDead = z.state === 'Dead';
  const deathP = clamp(z.deathProgress ?? (isDead ? 1 : 0), 0, 1);
  const phase = z.bossPhase || 1;
  const flash = z.hitFlashTimer > 0;
  const stride = z.state === 'Chasing' || z.state === 'Attacking' ? Math.sin(now * 0.012) * 2.5 * s : 0;
  const windup = z.windupTimer > 0;

  ctx.save();
  ctx.translate(Math.round(px), Math.round(py));

  // Death topple collapse animation
  if (isDead) {
    ctx.rotate(deathP * Math.PI * 0.48);
    ctx.globalAlpha = Math.max(0.45, 1 - deathP * 0.45);
  }

  // Boss Presence Ground Aura
  if (!isDead) {
    const pulse = 1 + Math.sin(now * 0.008) * 0.1;
    const auraColor =
      kind === 'abomination'
        ? 'rgba(74, 222, 128, 0.28)'
        : kind === 'screamer'
        ? 'rgba(192, 132, 252, 0.3)'
        : kind === 'stalker'
        ? 'rgba(56, 189, 248, 0.26)'
        : 'rgba(239, 68, 68, 0.32)';
    const ringStroke =
      kind === 'abomination'
        ? '#4ade80'
        : kind === 'screamer'
        ? '#c084fc'
        : kind === 'stalker'
        ? '#38bdf8'
        : phase >= 2
        ? '#f97316'
        : '#ef4444';
    ctx.fillStyle = auraColor;
    ctx.strokeStyle = ringStroke;
    ctx.lineWidth = Math.max(1.2, 1.5 * s);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * s * pulse, 7 * s * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Render smooth articulated 32-Bit Procedural Pipeline for default 'style_32bit' and all stylized 32-bit styles!
  const spriteMode = getSpriteAtlasMode();
  if (
    spriteMode === 'style_32bit' ||
    spriteMode === 'chibi' ||
    spriteMode === 'anime' ||
    spriteMode === 'watercolor' ||
    spriteMode === 'style_3d'
  ) {
    ctx.restore();
    drawStyledBoss32Bit(ctx, z, px, py, zoom, now, spriteMode);
    return;
  }

  if (spriteMode === 'atlas_hd') {
    const bossAtlasId = resolveEntitySpriteAtlasId({
      isZombie: true,
      bossKind: kind,
    });
    const isStaggered = (z.staggerTimer ?? 0) > 0;
    const bossState = isDead
      ? 'Dead'
      : isStaggered
      ? 'Knockback'
      : z.state === 'Attacking' || z.state === 'BreakingDoor' || z.state === 'BreakingWall' || windup
      ? 'Attacking'
      : z.state === 'Chasing' ||
        z.state === 'Wandering' ||
        z.state === 'Investigating' ||
        z.state === 'Searching' ||
        z.state === 'Returning' ||
        z.state === 'Detecting'
      ? 'Chasing'
      : 'Idle';
    const attackProg = windup ? Math.min(0.45, Math.max(0.05, 1 - z.windupTimer)) : ((now * 0.0025) % 1);
    const drawnBoss = drawSpriteGenEntity(ctx, 0, 0, s, {
      atlasId: bossAtlasId,
      compassDir: getCompassDirection8(z.rotation),
      animState: bossState,
      timeSec: now * 0.001,
      animProgress: isStaggered ? Math.min(0.95, 1 - (z.staggerTimer ?? 0) * 3.2) : bossState === 'Attacking' ? attackProg : undefined,
      isDead,
      isZombie: true,
      zombieArchetype: kind,
      staggerTimer: z.staggerTimer,
      screamTimer: z.screamTimer,
      deathProgress: deathP,
      hitFlash: flash,
      drawShadow: false,
      scaleMultiplier: phase >= 2 ? 1.07 : 1.0,
    });
    if (drawnBoss) {
      if (!isDead && kind === 'screamer') {
        const waveR = (9 + ((now * 0.028) % 14)) * s;
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -28 * s, waveR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (!isDead && kind === 'stalker' && (z.bossDashTimer || 0) > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, -18 * s, 16 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
  }

  if (kind === 'brute') {
    // THE BRUTE: Massive armored colossus with iron pauldrons, rebar spikes & giant sledge fist
    const skin = flash ? '#ffffff' : '#576450';
    const armor = flash ? '#fef08a' : '#334155';
    const rage = phase >= 2 ? '#ef4444' : '#f97316';
    // Heavy legs
    fillRectPx(ctx, -7 * s, -9 * s + stride * 0.4, 5 * s, 9 * s, '#1e293b', '#090c0a');
    fillRectPx(ctx, 2 * s, -9 * s - stride * 0.4, 5 * s, 9 * s, '#1e293b', '#090c0a');
    // Massive barrel torso + cracked ribs
    fillRectPx(ctx, -10 * s, -24 * s, 20 * s, 16 * s, skin, '#090c0a');
    fillRectPx(ctx, -8 * s, -21 * s, 16 * s, 8 * s, armor, '#090c0a');
    // Armored spiked pauldrons
    fillRectPx(ctx, -13 * s, -26 * s, 6 * s, 6 * s, '#475569', '#090c0a');
    fillRectPx(ctx, 7 * s, -26 * s, 6 * s, 6 * s, '#475569', '#090c0a');
    fillRectPx(ctx, -12 * s, -29 * s, 2 * s, 3 * s, '#94a3b8');
    fillRectPx(ctx, 10 * s, -29 * s, 2 * s, 3 * s, '#94a3b8');
    // Giant sledge-arm (raises overhead during windup!)
    const armY = windup ? -34 * s : -20 * s;
    fillRectPx(ctx, 10 * s, armY, 6 * s, 14 * s, skin, '#090c0a');
    fillRectPx(ctx, 9 * s, armY + (windup ? -3 * s : 11 * s), 8 * s, 6 * s, '#52525b', '#090c0a');
    // Left arm
    fillRectPx(ctx, -14 * s, -21 * s - stride * 0.4, 5 * s, 12 * s, skin, '#090c0a');
    // Small snarling armored head with glowing eyes
    fillRectPx(ctx, -4.5 * s, -31 * s, 9 * s, 8 * s, skin, '#090c0a');
    fillRectPx(ctx, -3 * s, -28 * s, 2 * s, 2 * s, rage);
    fillRectPx(ctx, 1 * s, -28 * s, 2 * s, 2 * s, rage);
  } else if (kind === 'screamer') {
    // THE SCREAMER: Tall gaunt skeletal banshee with glowing violet acoustic maw & sonic rings
    const skin = flash ? '#ffffff' : '#9ca3af';
    const shroud = flash ? '#e9d5ff' : '#3b0764';
    const sway = Math.sin(now * 0.015) * 1.6 * s;
    // Thin skeletal legs
    fillRectPx(ctx, -3.5 * s, -11 * s + stride * 0.5, 2.5 * s, 11 * s, '#1f2937', '#090c0a');
    fillRectPx(ctx, 1 * s, -11 * s - stride * 0.5, 2.5 * s, 11 * s, '#1f2937', '#090c0a');
    // Tattered purple shroud & curved ribcage
    fillRectPx(ctx, -5.5 * s + sway, -24 * s, 11 * s, 14 * s, shroud, '#090c0a');
    fillRectPx(ctx, -3.5 * s + sway, -22 * s, 7 * s, 2 * s, '#d8b4fe');
    fillRectPx(ctx, -3 * s + sway, -18 * s, 6 * s, 2 * s, '#d8b4fe');
    // Raised clawing banshee arms
    fillRectPx(ctx, -10 * s + sway, -27 * s, 4 * s, 11 * s, skin, '#090c0a');
    fillRectPx(ctx, 6 * s + sway, -27 * s, 4 * s, 11 * s, skin, '#090c0a');
    // Elongated skull with gaping glowing violet jaw
    fillRectPx(ctx, -4.5 * s + sway, -34 * s, 9 * s, 10 * s, skin, '#090c0a');
    fillRectPx(ctx, -2.5 * s + sway, -29 * s, 5 * s, 4.5 * s, '#a855f7', '#f0abfc');
    fillRectPx(ctx, -3 * s + sway, -32 * s, 2 * s, 1.5 * s, '#f0abfc');
    fillRectPx(ctx, 1 * s + sway, -32 * s, 2 * s, 1.5 * s, '#f0abfc');
    // Pulsing acoustic wave arcs when alive
    if (!isDead) {
      const waveR = (7 + ((now * 0.025) % 10)) * s;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sway, -28 * s, waveR, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'abomination') {
    // THE ABOMINATION: Asymmetric bio-mutant titan with 3 pulsing toxic blister sacs & extra tendril arm
    const flesh = flash ? '#ffffff' : '#3f5a36';
    const sacPulse = 1 + Math.sin(now * 0.01) * 0.16;
    // Thick mutated legs
    fillRectPx(ctx, -8 * s, -9 * s + stride * 0.4, 6 * s, 9 * s, '#273822', '#090c0a');
    fillRectPx(ctx, 2 * s, -9 * s - stride * 0.4, 6 * s, 9 * s, '#273822', '#090c0a');
    // Asymmetric bloated bio-torso
    fillRectPx(ctx, -11 * s, -26 * s, 22 * s, 18 * s, flesh, '#090c0a');
    // 3 Glowing Toxic Green Pustule Sacs on shoulders & back
    fillRectPx(ctx, -10 * s, -30 * s, 6 * s * sacPulse, 6 * s * sacPulse, '#4ade80', '#14532d');
    fillRectPx(ctx, 4 * s, -29 * s, 7 * s * sacPulse, 6 * s * sacPulse, '#84cc16', '#14532d');
    fillRectPx(ctx, -3 * s, -22 * s, 6 * s * sacPulse, 5 * s * sacPulse, '#22c55e', '#14532d');
    // Three mutated arms/tendrils
    fillRectPx(ctx, -15 * s, -22 * s, 5 * s, 15 * s, '#4d7c0f', '#090c0a');
    fillRectPx(ctx, 10 * s, -24 * s, 6 * s, 16 * s, '#4d7c0f', '#090c0a');
    fillRectPx(ctx, 13 * s, -15 * s + stride, 4 * s, 9 * s, '#84cc16', '#090c0a');
    // Twin fused mutated heads
    fillRectPx(ctx, -6 * s, -32 * s, 7 * s, 7 * s, flesh, '#090c0a');
    fillRectPx(ctx, 0, -30 * s, 6 * s, 6 * s, '#4d7c0f', '#090c0a');
    fillRectPx(ctx, -4 * s, -29 * s, 2 * s, 2 * s, phase >= 2 ? '#ef4444' : '#fde047');
    fillRectPx(ctx, 2 * s, -28 * s, 2 * s, 2 * s, '#bef264');
  } else {
    // THE STALKER: Low crouched shadow predator with twin crimson scythe claws & blazing cyan eyes
    const cloak = flash ? '#ffffff' : '#0f172a';
    const dashGlow = (z.bossDashTimer || 0) > 0;
    if (dashGlow) {
      // Shadow afterimage trail during ambush lunge!
      fillRectPx(ctx, -10 * s, -18 * s, 12 * s, 16 * s, 'rgba(56, 189, 248, 0.28)');
    }
    // Crouched agile legs
    fillRectPx(ctx, -6 * s, -8 * s + stride, 3.5 * s, 8 * s, '#1e293b', '#090c0a');
    fillRectPx(ctx, 2.5 * s, -8 * s - stride, 3.5 * s, 8 * s, '#1e293b', '#090c0a');
    // Hunched forward predator torso & ragged dark cloak
    fillRectPx(ctx, -7 * s, -19 * s, 14 * s, 12 * s, cloak, '#38bdf8');
    // Twin elongated crimson-tipped scythe claws
    fillRectPx(ctx, -12 * s, -17 * s, 5 * s, 3 * s, '#334155', '#090c0a');
    fillRectPx(ctx, -15 * s, -16 * s, 4 * s, 7 * s, '#dc2626', '#090c0a');
    fillRectPx(ctx, 7 * s, -17 * s, 5 * s, 3 * s, '#334155', '#090c0a');
    fillRectPx(ctx, 11 * s, -16 * s, 4 * s, 7 * s, '#dc2626', '#090c0a');
    // Low horned predator head + glowing icy-cyan eyes
    fillRectPx(ctx, -4 * s, -25 * s, 8 * s, 7 * s, '#1e293b', '#090c0a');
    fillRectPx(ctx, -2.5 * s, -22 * s, 2 * s, 1.8 * s, '#38bdf8');
    fillRectPx(ctx, 1 * s, -22 * s, 2 * s, 1.8 * s, '#38bdf8');
  }

  ctx.restore();
}

/**
 * Draws the newly added Base Defense & Survival Structures with crisp isometric pixel art.
 * Returns true if this helper handled the structure type, false to fall back to existing renderer.
 */
export function drawExpandedStructure2D(
  ctx: CanvasRenderingContext2D,
  s: PlayerStructure,
  workbenchTier: WorkbenchTier,
  generatorPowered: boolean,
  now: number,
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): boolean {
  const sc = Math.max(0.85, zoom);
  const pt = worldToIsoPixel(s.x, 0, s.z, camX, camZ, bufferW, bufferH, zoom);

  if (s.type === 'metal_spike_trap') {
    fillRectPx(ctx, pt.px - 7 * sc, pt.py - 3 * sc, 14 * sc, 5 * sc, '#334155', '#090c0a');
    for (let i = -5; i <= 5; i += 3.3) {
      fillRectPx(ctx, pt.px + i * sc, pt.py - 8 * sc, 2 * sc, 6 * sc, '#cbd5e1', '#090c0a');
      fillRectPx(ctx, pt.px + i * sc, pt.py - 9 * sc, 1.5 * sc, 2 * sc, '#ef4444');
    }
    return true;
  }

  if (s.type === 'bear_trap') {
    const snapped = Boolean(s.isTriggered);
    fillRectPx(ctx, pt.px - 5 * sc, pt.py - 2 * sc, 10 * sc, 4 * sc, '#1f2937', '#090c0a');
    fillRectPx(
      ctx,
      pt.px - (snapped ? 2 : 5) * sc,
      pt.py - (snapped ? 5 : 3) * sc,
      (snapped ? 4 : 10) * sc,
      2.5 * sc,
      snapped ? '#dc2626' : '#94a3b8',
      '#090c0a'
    );
    return true;
  }

  if (s.type === 'searchlight') {
    // Tall steel tripod pole + rotating floodlight housing
    fillRectPx(ctx, pt.px - 4 * sc, pt.py - 2 * sc, 8 * sc, 3 * sc, '#334155', '#090c0a');
    fillRectPx(ctx, pt.px - 1 * sc, pt.py - 18 * sc, 2 * sc, 17 * sc, '#64748b', '#090c0a');
    fillRectPx(
      ctx,
      pt.px - 4 * sc,
      pt.py - 22 * sc,
      8 * sc,
      5 * sc,
      generatorPowered ? '#bae6fd' : '#475569',
      '#090c0a'
    );
    if (generatorPowered) {
      fillRectPx(ctx, pt.px - 2 * sc, pt.py - 21 * sc, 4 * sc, 3 * sc, '#ffffff');
    }
    return true;
  }

  if (s.type === 'auto_turret') {
    // Armored tripod + rotating gun head + red targeting laser pip
    fillRectPx(ctx, pt.px - 5 * sc, pt.py - 3 * sc, 10 * sc, 4 * sc, '#334155', '#090c0a');
    fillRectPx(ctx, pt.px - 2 * sc, pt.py - 11 * sc, 4 * sc, 9 * sc, '#475569', '#090c0a');
    fillRectPx(ctx, pt.px - 5 * sc, pt.py - 16 * sc, 10 * sc, 6 * sc, '#1e293b', '#090c0a');
    const barrelDir = Math.sin(now * 0.002 + s.x) > 0 ? 1 : -1;
    fillRectPx(
      ctx,
      pt.px + (barrelDir > 0 ? 4 : -10) * sc,
      pt.py - 14 * sc,
      6 * sc,
      2.5 * sc,
      '#94a3b8',
      '#090c0a'
    );
    fillRectPx(
      ctx,
      pt.px - 1 * sc,
      pt.py - 17 * sc,
      2.5 * sc,
      2 * sc,
      generatorPowered ? '#22c55e' : '#eab308'
    );
    return true;
  }

  if (s.type === 'rain_collector') {
    const waterPct = clamp((s.waterStored ?? 0) / 100, 0, 1);
    fillRectPx(ctx, pt.px - 6 * sc, pt.py - 11 * sc, 12 * sc, 11 * sc, '#78350f', '#090c0a');
    fillRectPx(ctx, pt.px - 7 * sc, pt.py - 14 * sc, 14 * sc, 3.5 * sc, '#94a3b8', '#090c0a');
    if (waterPct > 0.05) {
      fillRectPx(ctx, pt.px - 5 * sc, pt.py - 13 * sc, 10 * sc, 2 * sc, '#38bdf8');
    }
    return true;
  }

  if (s.type === 'water_purifier') {
    fillRectPx(ctx, pt.px - 6 * sc, pt.py - 13 * sc, 12 * sc, 13 * sc, '#334155', '#090c0a');
    fillRectPx(ctx, pt.px - 4 * sc, pt.py - 11 * sc, 3.5 * sc, 8 * sc, '#713f12', '#090c0a'); // Dirty tank
    fillRectPx(ctx, pt.px + 0.5 * sc, pt.py - 11 * sc, 3.5 * sc, 8 * sc, '#38bdf8', '#090c0a'); // Clean tank
    fillRectPx(ctx, pt.px - 2 * sc, pt.py - 15 * sc, 4 * sc, 2.5 * sc, '#cbd5e1', '#090c0a');
    return true;
  }

  if (s.type === 'workbench_station') {
    const topCol = workbenchTier === 3 ? '#0ea5e9' : workbenchTier === 2 ? '#64748b' : '#b45309';
    const legCol = workbenchTier === 3 ? '#1e293b' : workbenchTier === 2 ? '#334155' : '#78350f';
    fillRectPx(ctx, pt.px - 8 * sc, pt.py - 9 * sc, 16 * sc, 4 * sc, topCol, '#090c0a');
    fillRectPx(ctx, pt.px - 7 * sc, pt.py - 5 * sc, 2.5 * sc, 5 * sc, legCol, '#090c0a');
    fillRectPx(ctx, pt.px + 4.5 * sc, pt.py - 5 * sc, 2.5 * sc, 5 * sc, legCol, '#090c0a');
    if (workbenchTier >= 2) {
      // Pegboard tool rack
      fillRectPx(ctx, pt.px - 7 * sc, pt.py - 16 * sc, 14 * sc, 7 * sc, '#1e293b', '#090c0a');
      fillRectPx(ctx, pt.px - 5 * sc, pt.py - 14 * sc, 3 * sc, 3 * sc, '#eab308');
      fillRectPx(ctx, pt.px + 1 * sc, pt.py - 14 * sc, 4 * sc, 2 * sc, '#cbd5e1');
    }
    if (workbenchTier >= 3 && generatorPowered) {
      // Powered Industrial Monitor glow
      fillRectPx(ctx, pt.px - 2 * sc, pt.py - 14 * sc, 5 * sc, 3.5 * sc, '#38bdf8', '#e0f2fe');
    }
    return true;
  }

  return false;
}
