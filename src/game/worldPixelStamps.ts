import type { GroundDecal2D, ImpactFlash2D, WorldContainer } from './types';

export interface PixelStampEntry {
  canvas: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
  logicalW: number;
  logicalH: number;
}

const TREE_STAMP_CACHE = new Map<string, PixelStampEntry>();
const WATERCOLOR_TREE_STAMP_CACHE = new Map<string, PixelStampEntry>();
const GLOW_STAMP_CACHE = new Map<string, HTMLCanvasElement>();
let WATERCOLOR_PAPER_CANVAS: HTMLCanvasElement | null = null;

/**
 * Generates and caches a tileable 256x256 cold-press watercolor paper grain canvas
 * for the 32-bit Chibi Anime Watercolor 3D renderer (1 fast draw/pattern fill per frame!).
 */
export function getWatercolorPaperOverlay(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (WATERCOLOR_PAPER_CANVAS) return WATERCOLOR_PAPER_CANVAS;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  let seed = 948271;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const n = (seed >>> 24) / 255;
      // Soft organic cold-press tooth wave + fine paper fiber
      const tooth = Math.sin(x * 0.21 + y * 0.13) * 0.5 + Math.cos(y * 0.27 - x * 0.09) * 0.5;
      const v = Math.max(0, Math.min(255, Math.round(234 + (n - 0.5) * 34 + tooth * 11)));
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, v + 5);     // Warm cream paper tint
      d[idx + 1] = v;
      d[idx + 2] = Math.max(0, v - 10);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  WATERCOLOR_PAPER_CANVAS = canvas;
  return canvas;
}

/**
 * Returns a pre-baked 32-Bit Painterly Organic tree/shrub offscreen stamp
 * with gnarled flared roots, textured bark, forked branches, scalloped multi-leaf botanical canopies,
 * sunlit leaf flecks & soft dappled ground shadow (zero stiff circle lollipop trees!).
 */
export function getWatercolorTreeStamp(kind: PixelTreeStampKind, variant = 0): PixelStampEntry | null {
  if (typeof document === 'undefined') return null;
  const v = Math.abs(variant) % 3;
  const key = `wc2_${kind}_${v}`;
  const cached = WATERCOLOR_TREE_STAMP_CACHE.get(key);
  if (cached) return cached;

  const isBush = kind === 'bush_berry' || kind === 'bush_herb' || kind === 'bush_depleted';
  const w = isBush ? 76 : kind === 'banyan' ? 148 : 124;
  const h = isBush ? 56 : kind === 'banyan' ? 148 : 138;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;

  const cx = w * 0.5;
  const baseY = h - 10;
  const ink = '#292124';

  // Soft dappled ground shadow beneath roots
  ctx.fillStyle = 'rgba(18, 22, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, baseY + 1, isBush ? 22 : kind === 'banyan' ? 38 : 26, isBush ? 7 : 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Organic scalloped multi-lobe botanical leaf cluster (replaces flat ellipses!)
  const paintOrganicCluster = (
    bx: number,
    by: number,
    rx: number,
    ry: number,
    hi: string,
    mid: string,
    sh: string,
    seed: number
  ) => {
    const lobes = 9;
    const g = ctx.createRadialGradient(bx - rx * 0.32, by - ry * 0.42, rx * 0.08, bx, by, Math.max(rx, ry) * 1.18);
    g.addColorStop(0, hi);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, sh);

    ctx.beginPath();
    for (let i = 0; i <= lobes; i++) {
      const a0 = (i / lobes) * Math.PI * 2;
      const aMid = ((i + 0.5) / lobes) * Math.PI * 2;
      const a1 = ((i + 1) / lobes) * Math.PI * 2;
      const jitter0 = 0.92 + Math.sin(seed * 3.1 + i * 2.7) * 0.1;
      const puff = 1.16 + Math.cos(seed * 1.9 + i * 3.4) * 0.08;
      const x0 = bx + Math.cos(a0) * rx * jitter0;
      const y0 = by + Math.sin(a0) * ry * jitter0;
      const xCtrl = bx + Math.cos(aMid) * rx * puff;
      const yCtrl = by + Math.sin(aMid) * ry * puff;
      const x1 = bx + Math.cos(a1) * rx * (0.92 + Math.sin(seed * 3.1 + (i + 1) * 2.7) * 0.1);
      const y1 = by + Math.sin(a1) * ry * (0.92 + Math.sin(seed * 3.1 + (i + 1) * 2.7) * 0.1);
      if (i === 0) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(xCtrl, yCtrl, x1, y1);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(38, 30, 34, 0.52)';
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // Sunlit painterly leaf flecks along top-left crown + shadow leaf notches at bottom
    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.65;
    for (let li = 0; li < 6; li++) {
      const ang = -Math.PI * 0.88 + (li / 5) * Math.PI * 0.72;
      const lx = bx + Math.cos(ang) * rx * (0.42 + (li % 2) * 0.24);
      const ly = by + Math.sin(ang) * ry * (0.42 + ((li + 1) % 2) * 0.2);
      ctx.beginPath();
      ctx.ellipse(lx, ly, Math.max(2.2, rx * 0.17), Math.max(1.4, ry * 0.11), ang * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = sh;
    ctx.globalAlpha = 0.42;
    for (let li = 0; li < 4; li++) {
      const ang = Math.PI * 0.18 + (li / 3) * Math.PI * 0.64;
      const lx = bx + Math.cos(ang) * rx * 0.54;
      const ly = by + Math.sin(ang) * ry * 0.52;
      ctx.beginPath();
      ctx.ellipse(lx, ly, Math.max(2.0, rx * 0.16), Math.max(1.3, ry * 0.1), ang * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  if (isBush) {
    const hi = kind === 'bush_depleted' ? '#8c9c6b' : '#b7f57a';
    const mid = kind === 'bush_depleted' ? '#5e6d47' : '#4fa357';
    const sh = kind === 'bush_depleted' ? '#3a4630' : '#215740';
    paintOrganicCluster(cx - 13, baseY - 12, 15, 11, hi, mid, sh, 1 + v);
    paintOrganicCluster(cx + 13, baseY - 11, 14, 10, hi, mid, sh, 2 + v);
    paintOrganicCluster(cx, baseY - 18, 18, 13, hi, mid, sh, 3 + v);
    if (kind !== 'bush_depleted') {
      const bCol = kind === 'bush_herb' ? '#6ee7b7' : '#fb7185';
      for (const [ox, oy] of [[-12, -14], [9, -18], [-2, -11], [12, -10], [-6, -20]]) {
        ctx.fillStyle = bCol;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(cx + ox, baseY + oy, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(cx + ox - 0.9, baseY + oy - 0.9, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 19, logicalH: 14 };
    WATERCOLOR_TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  if (kind === 'dead_tree') {
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const tGrad = ctx.createLinearGradient(cx - 10, baseY - 56, cx + 10, baseY);
    tGrad.addColorStop(0, '#9c7c63');
    tGrad.addColorStop(0.55, '#6e5340');
    tGrad.addColorStop(1, '#45332a');
    ctx.fillStyle = tGrad;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx - 14, baseY + 1);
    ctx.quadraticCurveTo(cx - 6, baseY - 18, cx - 4.5, baseY - 54);
    ctx.lineTo(cx + 4.5, baseY - 54);
    ctx.quadraticCurveTo(cx + 6, baseY - 18, cx + 14, baseY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Expressive jagged dry branches + twigs
    ctx.strokeStyle = '#4e392d';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(cx - 1, baseY - 46);
    ctx.quadraticCurveTo(cx - 18, baseY - 62, cx - 28, baseY - 84);
    ctx.moveTo(cx + 1, baseY - 42);
    ctx.quadraticCurveTo(cx + 16, baseY - 58, cx + 26, baseY - 78);
    ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - 15, baseY - 64);
    ctx.lineTo(cx - 10, baseY - 82);
    ctx.moveTo(cx + 14, baseY - 60);
    ctx.lineTo(cx + 28, baseY - 62);
    ctx.stroke();
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 26, logicalH: 30 };
    WATERCOLOR_TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  // Bamboo Grove with segmented culms & crisp angled bamboo leaf sprays!
  if (kind === 'bamboo') {
    for (const [ox, bh, curve] of [[-13, 66, -4], [-4, 82, 2], [5, 73, 4], [14, 60, 7]]) {
      const g = ctx.createLinearGradient(cx + ox - 3, baseY, cx + ox + 3, baseY);
      g.addColorStop(0, '#d9f99d');
      g.addColorStop(0.55, '#65a30d');
      g.addColorStop(1, '#365314');
      ctx.strokeStyle = g;
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + ox, baseY);
      ctx.quadraticCurveTo(cx + ox + curve * 0.4, baseY - bh * 0.5, cx + ox + curve, baseY - bh);
      ctx.stroke();
      // Bamboo ring nodes
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 1.4;
      for (let ny = 12; ny < bh - 8; ny += 14) {
        const t = ny / bh;
        const nx = cx + ox + curve * t * 0.7;
        ctx.beginPath();
        ctx.moveTo(nx - 2.8, baseY - ny);
        ctx.lineTo(nx + 2.8, baseY - ny);
        ctx.stroke();
      }
    }
    paintOrganicCluster(cx - 14, baseY - 70, 17, 11, '#d9f99d', '#84cc16', '#3f6212', 11 + v);
    paintOrganicCluster(cx + 13, baseY - 74, 17, 11, '#ecfccb', '#84cc16', '#3f6212', 12 + v);
    paintOrganicCluster(cx + 1, baseY - 84, 20, 13, '#fef9c3', '#a3e635', '#4d7c0f', 13 + v);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 24, logicalH: 30 };
    WATERCOLOR_TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  // Gnarled Painted Trunk with Flared Roots & Bark Ridges
  const trunkH = kind === 'coconut' ? 78 : kind === 'banana' ? 42 : 54;
  const trunkW = kind === 'banyan' ? 18 : 13;
  const lean = kind === 'coconut' ? (v === 1 ? -15 : 15) : (v - 1) * 3;

  const tGrad = ctx.createLinearGradient(cx - trunkW, baseY - trunkH, cx + trunkW, baseY);
  tGrad.addColorStop(0, '#c08e62');
  tGrad.addColorStop(0.52, '#7c5134');
  tGrad.addColorStop(1, '#442b21');
  ctx.fillStyle = tGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  // Flared organic roots anchoring into soil!
  ctx.moveTo(cx - trunkW * 1.12, baseY + 1);
  ctx.quadraticCurveTo(cx - trunkW * 0.62, baseY - 9, cx - trunkW * 0.44 + lean * 0.45, baseY - trunkH * 0.52);
  ctx.quadraticCurveTo(cx - trunkW * 0.4 + lean * 0.85, baseY - trunkH * 0.85, cx - trunkW * 0.58 + lean, baseY - trunkH - 4);
  ctx.lineTo(cx + trunkW * 0.58 + lean, baseY - trunkH - 4);
  ctx.quadraticCurveTo(cx + trunkW * 0.4 + lean * 0.85, baseY - trunkH * 0.85, cx + trunkW * 0.44 + lean * 0.45, baseY - trunkH * 0.52);
  ctx.quadraticCurveTo(cx + trunkW * 0.62, baseY - 9, cx + trunkW * 1.12, baseY + 1);
  ctx.quadraticCurveTo(cx + trunkW * 0.35, baseY - 2.5, cx, baseY + 2);
  ctx.quadraticCurveTo(cx - trunkW * 0.35, baseY - 2.5, cx - trunkW * 1.12, baseY + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Textured vertical bark grooves & moss patch at root collar
  ctx.strokeStyle = 'rgba(42, 24, 18, 0.42)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 2 + lean * 0.2, baseY - 8);
  ctx.quadraticCurveTo(cx - 3 + lean * 0.5, baseY - trunkH * 0.5, cx - 1 + lean * 0.8, baseY - trunkH + 6);
  ctx.moveTo(cx + 3 + lean * 0.2, baseY - 6);
  ctx.quadraticCurveTo(cx + 4 + lean * 0.5, baseY - trunkH * 0.45, cx + 2 + lean * 0.75, baseY - trunkH + 10);
  ctx.stroke();

  // Lush Botanical Foliage Palette
  const palettes = [
    { hi: '#d9f99d', mid: '#4ade80', sh: '#1b5e43' },
    { hi: '#fef08a', mid: '#65a30d', sh: '#264d2f' },
    { hi: '#a7f3d0', mid: '#34d399', sh: '#174a45' },
  ];
  const pal = palettes[v];
  const crownX = cx + lean;
  const crownY = baseY - trunkH - 8;

  if (kind === 'coconut' || kind === 'banana') {
    // Sweeping arched serrated palm/banana fronds with golden midribs!
    const frondAngles =
      kind === 'coconut'
        ? [-2.85, -2.25, -1.55, -0.75, -0.15, 0.45]
        : [-2.65, -2.0, -1.35, -0.65, 0.1];
    for (let i = 0; i < frondAngles.length; i++) {
      const ang = frondAngles[i];
      const len = kind === 'coconut' ? 38 : 32;
      const tipX = crownX + Math.cos(ang) * len;
      const tipY = crownY + Math.sin(ang) * len * 0.55 + 14;
      const ctrlX = crownX + Math.cos(ang) * len * 0.58;
      const ctrlY = crownY + Math.sin(ang) * len * 0.58 - 10;
      const fGrad = ctx.createLinearGradient(crownX, crownY, tipX, tipY);
      fGrad.addColorStop(0, pal.hi);
      fGrad.addColorStop(0.55, pal.mid);
      fGrad.addColorStop(1, pal.sh);
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = 'rgba(38, 30, 34, 0.52)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.quadraticCurveTo(ctrlX - Math.sin(ang) * 7, ctrlY + Math.cos(ang) * 7, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + Math.sin(ang) * 7, ctrlY - Math.cos(ang) * 7, crownX, crownY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Central sunlit frond midrib
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.65)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
    }
    if (kind === 'coconut') {
      for (const [cxo, cyo] of [[-4, 4], [4, 5], [0, 8]]) {
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(crownX + cxo, crownY + cyo, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (kind === 'banyan') {
    // Hanging tropical banyan aerial roots descending from wide canopy!
    ctx.strokeStyle = 'rgba(110, 78, 52, 0.65)';
    ctx.lineWidth = 1.6;
    for (const [vx, vh] of [[-26, 36], [-16, 44], [18, 42], [28, 32]]) {
      ctx.beginPath();
      ctx.moveTo(crownX + vx, crownY + 8);
      ctx.quadraticCurveTo(crownX + vx + (vx < 0 ? -3 : 3), crownY + vh * 0.5, crownX + vx, crownY + vh);
      ctx.stroke();
    }
    paintOrganicCluster(crownX - 30, crownY + 5, 25, 18, pal.mid, pal.sh, '#12382b', 21 + v);
    paintOrganicCluster(crownX + 30, crownY + 6, 24, 18, pal.mid, pal.sh, '#12382b', 22 + v);
    paintOrganicCluster(crownX, crownY + 8, 30, 20, pal.hi, pal.mid, pal.sh, 23 + v);
    paintOrganicCluster(crownX - 19, crownY - 12, 24, 18, pal.hi, pal.mid, pal.sh, 24 + v);
    paintOrganicCluster(crownX + 19, crownY - 11, 24, 18, pal.hi, pal.mid, pal.sh, 25 + v);
    paintOrganicCluster(crownX - 2, crownY - 24, 26, 18, '#fef9c3', pal.hi, pal.mid, 26 + v);
  } else {
    paintOrganicCluster(crownX - 21, crownY + 5, 21, 15, pal.mid, pal.sh, '#12382b', 31 + v);
    paintOrganicCluster(crownX + 21, crownY + 6, 21, 15, pal.mid, pal.sh, '#12382b', 32 + v);
    paintOrganicCluster(crownX, crownY + 6, 24, 16, pal.hi, pal.mid, pal.sh, 33 + v);
    paintOrganicCluster(crownX - 12, crownY - 12, 19, 15, pal.hi, pal.mid, pal.sh, 34 + v);
    paintOrganicCluster(crownX + 12, crownY - 11, 19, 15, pal.hi, pal.mid, pal.sh, 35 + v);
    paintOrganicCluster(crownX - 1, crownY - 23, 20, 15, '#fef9c3', pal.hi, pal.mid, 36 + v);
  }

  const entry: PixelStampEntry = {
    canvas,
    anchorX: cx,
    anchorY: baseY,
    logicalW: kind === 'banyan' ? 37 : 31,
    logicalH: kind === 'banyan' ? 37 : 34.5,
  };
  WATERCOLOR_TREE_STAMP_CACHE.set(key, entry);
  return entry;
}

function createCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Draws a crisp nearest-neighbor pixel circle (zero anti-aliased ellipse fuzz!).
 */
function fillPixelDisk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    const dy = (y - cy) / Math.max(0.5, ry);
    const dy2 = dy * dy;
    if (dy2 > 1) continue;
    const span = Math.sqrt(1 - dy2) * rx;
    const lx = Math.round(cx - span);
    const rw = Math.max(1, Math.round(cx + span) - lx + 1);
    ctx.fillRect(lx, y, rw, 1);
  }
}

/**
 * Stamps a crisp 1px dark silhouette outline around all opaque pixels on an offscreen sprite canvas.
 */
function apply1pxPixelOutline(canvas: HTMLCanvasElement, outlineRgba: [number, number, number, number] = [9, 12, 10, 255]): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const alphaCopy = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    alphaCopy[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (alphaCopy[idx]) continue;
      if (alphaCopy[idx - 1] || alphaCopy[idx + 1] || alphaCopy[idx - w] || alphaCopy[idx + w]) {
        const p = idx * 4;
        d[p] = outlineRgba[0];
        d[p + 1] = outlineRgba[1];
        d[p + 2] = outlineRgba[2];
        d[p + 3] = outlineRgba[3];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Draws organic clustered pixel foliage tufts with dithered leaf highlights (authentic 16-bit pixel art!).
 */
function paintPixelFoliageCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dark: string,
  mid: string,
  hi: string,
  rim: string,
  seed: number
): void {
  // Base shadow underside
  fillPixelDisk(ctx, cx, cy + 1, rx, ry, dark);
  // Core lush leaf body
  fillPixelDisk(ctx, cx - 1, cy - 1, Math.max(2, rx - 1), Math.max(2, ry - 1), mid);
  // Sunlit upper-left leaf tufts
  fillPixelDisk(ctx, cx - Math.round(rx * 0.25), cy - Math.round(ry * 0.32), Math.max(2, rx * 0.58), Math.max(2, ry * 0.52), hi);
  // Crisp individual pixel leaf speckles & top sunlit rim
  ctx.fillStyle = rim;
  for (let i = 0; i < 6; i++) {
    const lx = Math.round(cx - rx * 0.65 + (((seed * 17 + i * 29) % 100) / 100) * rx * 1.1);
    const ly = Math.round(cy - ry * 0.72 + (((seed * 31 + i * 13) % 100) / 100) * ry * 0.65);
    ctx.fillRect(lx, ly, 2, 1);
  }
  ctx.fillStyle = dark;
  for (let i = 0; i < 5; i++) {
    const lx = Math.round(cx - rx * 0.5 + (((seed * 23 + i * 41) % 100) / 100) * rx * 1.0);
    const ly = Math.round(cy + ry * 0.1 + (((seed * 19 + i * 37) % 100) / 100) * ry * 0.55);
    ctx.fillRect(lx, ly, 2, 1);
  }
}

export type PixelTreeStampKind =
  | 'banyan'
  | 'timber'
  | 'coconut'
  | 'banana'
  | 'bamboo'
  | 'dead_tree'
  | 'bush_berry'
  | 'bush_herb'
  | 'bush_depleted';

/**
 * Pre-warms all offscreen pixel tree, shrub, and radial light glow stamps asynchronously
 * so the first camera pan in gameplay never experiences a stamp-bake frame spike.
 */
export function prewarmWorldPixelStamps(): void {
  if (typeof document === 'undefined') return;
  const kinds: PixelTreeStampKind[] = [
    'banyan',
    'timber',
    'coconut',
    'banana',
    'bamboo',
    'dead_tree',
    'bush_berry',
    'bush_herb',
    'bush_depleted',
  ];
  for (const k of kinds) {
    for (let v = 0; v < 3; v++) {
      getPixelTreeStamp(k, v);
      getWatercolorTreeStamp(k, v);
    }
  }
  getWatercolorPaperOverlay();
  const glows: Array<'fire' | 'lamp' | 'generator' | 'acid' | 'sonic'> = [
    'fire',
    'lamp',
    'generator',
    'acid',
    'sonic',
  ];
  for (const g of glows) {
    getCachedRadialGlowStamp(g);
  }
}

/**
 * Returns a pre-baked crisp pixel-art tree/shrub offscreen canvas stamp (1 drawImage per tree!).
 * Eliminates 18+ smooth vector ellipse calls per tree while giving cohesive pixel-art foliage.
 */
export function getPixelTreeStamp(kind: PixelTreeStampKind, variant = 0): PixelStampEntry | null {
  if (typeof document === 'undefined') return null;
  const v = Math.abs(variant) % 3;
  const key = `${kind}_${v}`;
  const cached = TREE_STAMP_CACHE.get(key);
  if (cached) return cached;

  // Render at crisp 2x logical pixel grid (1 pixel = 0.5 logical unit) so detail stays razor-sharp at zoom 1.0..2.2
  if (kind === 'bush_berry' || kind === 'bush_herb' || kind === 'bush_depleted') {
    const w = 36;
    const h = 24;
    const { canvas, ctx } = createCanvas(w, h);
    if (!ctx) return null;
    const cx = 18;
    const baseY = 20;
    const dark = kind === 'bush_depleted' ? '#2c3521' : '#163519';
    const mid = kind === 'bush_depleted' ? '#3d4a2d' : '#225928';
    const hi = kind === 'bush_depleted' ? '#52623c' : '#398039';
    const rim = kind === 'bush_depleted' ? '#677a4d' : '#58a34b';

    paintPixelFoliageCluster(ctx, cx - 6, baseY - 5, 6, 5, dark, mid, hi, rim, 11 + v);
    paintPixelFoliageCluster(ctx, cx + 6, baseY - 5, 6, 5, dark, mid, hi, rim, 23 + v);
    paintPixelFoliageCluster(ctx, cx, baseY - 8, 8, 6, dark, mid, hi, rim, 37 + v);

    if (kind !== 'bush_depleted') {
      const dot = kind === 'bush_herb' ? '#34d399' : '#ef4444';
      const dotHi = kind === 'bush_herb' ? '#d1fae5' : '#fecaca';
      const spots: Array<[number, number]> = [
        [cx - 6, baseY - 7],
        [cx + 4, baseY - 9],
        [cx - 1, baseY - 5],
        [cx + 6, baseY - 5],
        [cx - 3, baseY - 10],
      ];
      for (const [sx, sy] of spots) {
        ctx.fillStyle = '#090c0a';
        ctx.fillRect(sx - 1, sy - 1, 4, 4);
        ctx.fillStyle = dot;
        ctx.fillRect(sx, sy, 2, 2);
        ctx.fillStyle = dotHi;
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
    apply1pxPixelOutline(canvas);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 18, logicalH: 12 };
    TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  if (kind === 'dead_tree') {
    const w = 48;
    const h = 56;
    const { canvas, ctx } = createCanvas(w, h);
    if (!ctx) return null;
    const cx = 24;
    const baseY = 52;
    // Gnarled dead root flare
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(cx - 6, baseY - 4, 12, 4);
    // Weathered leafless trunk
    ctx.fillStyle = '#574131';
    ctx.fillRect(cx - 3, baseY - 26, 6, 24);
    ctx.fillStyle = '#785c46';
    ctx.fillRect(cx - 2, baseY - 25, 2, 22);
    // Forked dry skeletal branches
    const dir = v === 1 ? -1 : 1;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = '#574131';
      ctx.fillRect(cx - 2 - i * dir, baseY - 24 - i * 2, 3, 3);
      ctx.fillRect(cx + 1 + i * dir, baseY - 22 - i * 2, 3, 3);
      if (i > 4) {
        ctx.fillStyle = '#785c46';
        ctx.fillRect(cx - 2 - i * dir, baseY - 28 - i, 2, 2);
        ctx.fillRect(cx + 2 + i * dir, baseY - 26 - i, 2, 2);
      }
    }
    apply1pxPixelOutline(canvas);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 24, logicalH: 28 };
    TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  if (kind === 'bamboo') {
    const w = 40;
    const h = 54;
    const { canvas, ctx } = createCanvas(w, h);
    if (!ctx) return null;
    const cx = 20;
    const baseY = 50;
    const stalks: Array<[number, number, string, string]> = [
      [-6, 32, '#4d7c0f', '#84cc16'],
      [-2, 39, '#65a30d', '#a3e635'],
      [2, 35, '#4d7c0f', '#84cc16'],
      [6, 29, '#3f6212', '#65a30d'],
    ];
    for (const [ox, sh, col, hi] of stalks) {
      const sx = cx + ox;
      ctx.fillStyle = col;
      ctx.fillRect(sx - 1, baseY - sh, 3, sh);
      ctx.fillStyle = hi;
      ctx.fillRect(sx - 1, baseY - sh, 1, sh);
      ctx.fillStyle = '#d9f99d';
      for (let ny = 6; ny < sh - 2; ny += 7) {
        ctx.fillRect(sx - 1, baseY - ny, 3, 1);
      }
    }
    paintPixelFoliageCluster(ctx, cx - 7, baseY - 35, 7, 5, '#2b4a10', '#4d7c0f', '#84cc16', '#bef264', 15 + v);
    paintPixelFoliageCluster(ctx, cx + 6, baseY - 37, 7, 5, '#2b4a10', '#65a30d', '#a3e635', '#d9f99d', 29 + v);
    paintPixelFoliageCluster(ctx, cx, baseY - 41, 8, 5, '#365314', '#65a30d', '#a3e635', '#ecfccb', 43 + v);
    apply1pxPixelOutline(canvas);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 20, logicalH: 27 };
    TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  if (kind === 'banana') {
    const w = 48;
    const h = 44;
    const { canvas, ctx } = createCanvas(w, h);
    if (!ctx) return null;
    const cx = 24;
    const baseY = 40;
    // Broad tropical banana pseudostem
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(cx - 2, baseY - 20, 5, 20);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(cx - 1, baseY - 19, 2, 18);
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(cx - 1, baseY - 18, 1, 16);

    // 5 arching pixel banana fronds with central midribs
    const fronds: Array<[number, number, number]> = [
      [-15, -24, -1],
      [-11, -30, -1],
      [0, -33, 0],
      [11, -29, 1],
      [15, -23, 1],
    ];
    for (const [fx, fy, side] of fronds) {
      const steps = 11;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = Math.round(cx + fx * t);
        const arc = Math.sin(t * Math.PI) * 5;
        const py = Math.round(baseY - 19 + (fy + 19) * t - arc);
        const leafW = Math.max(2, Math.round(Math.sin(t * Math.PI) * 5.2));
        ctx.fillStyle = side < 0 ? '#65a30d' : '#4d7c0f';
        ctx.fillRect(px - Math.floor(leafW * 0.5), py - 1, leafW, 4);
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(px - Math.floor(leafW * 0.4), py - 1, Math.max(1, leafW - 1), 1);
      }
    }
    // Golden hanging banana bunch + dark purple heart blossom
    ctx.fillStyle = '#eab308';
    ctx.fillRect(cx + 3, baseY - 18, 5, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(cx + 4, baseY - 17, 2, 4);
    ctx.fillStyle = '#881337';
    ctx.fillRect(cx + 4, baseY - 12, 3, 3);
    apply1pxPixelOutline(canvas);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 24, logicalH: 22 };
    TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  if (kind === 'coconut') {
    const w = 54;
    const h = 62;
    const { canvas, ctx } = createCanvas(w, h);
    if (!ctx) return null;
    const cx = 25;
    const baseY = 58;
    const leanDir = v === 1 ? -1 : 1;
    let tipX = cx;
    let tipY = baseY;
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const nx = Math.round(cx + Math.sin(t * 1.2) * 7 * leanDir);
      const ny = Math.round(baseY - (i + 1) * 3.1);
      const tw = Math.max(3, Math.round(5.4 - t * 2.0));
      ctx.fillStyle = i % 2 === 0 ? '#6b4423' : '#57361b';
      ctx.fillRect(nx - Math.floor(tw / 2), ny, tw, 4);
      ctx.fillStyle = '#8f5e36';
      ctx.fillRect(nx - Math.floor(tw / 2), ny, 1, 3);
      tipX = nx;
      tipY = ny;
    }
    // 6 serrated pixel palm fronds drooping naturally
    const angles = [-2.75, -2.15, -1.25, -0.35, 0.28, 0.85];
    for (const ang of angles) {
      const len = 19;
      for (let i = 1; i <= 14; i++) {
        const t = i / 14;
        const px = Math.round(tipX + Math.cos(ang) * len * t);
        const py = Math.round(tipY + Math.sin(ang) * len * 0.52 * t - Math.sin(t * Math.PI) * 5.5 + t * t * 5.2);
        const leafletDrop = Math.max(2, Math.round(Math.sin(t * Math.PI) * 4.5));
        ctx.fillStyle = ang < -1.0 ? '#16a34a' : '#15803d';
        ctx.fillRect(px - 1, py, 2, leafletDrop);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(px - 1, py, 2, 1);
      }
    }
    // 3 coconuts clustered at crown base
    ctx.fillStyle = '#78350f';
    ctx.fillRect(tipX - 4, tipY + 1, 4, 4);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(tipX + 1, tipY + 2, 4, 4);
    ctx.fillStyle = '#713f12';
    ctx.fillRect(tipX - 1, tipY + 4, 4, 4);
    apply1pxPixelOutline(canvas);
    const entry: PixelStampEntry = { canvas, anchorX: cx, anchorY: baseY, logicalW: 27, logicalH: 31 };
    TREE_STAMP_CACHE.set(key, entry);
    return entry;
  }

  // BANYAN & TIMBER: Organic multi-cluster pixel canopy trees with flared roots, bark texture & natural hue variation!
  const isBanyan = kind === 'banyan';
  const w = isBanyan ? 68 : 56;
  const h = isBanyan ? 68 : 64;
  const { canvas, ctx } = createCanvas(w, h);
  if (!ctx) return null;
  const cx = Math.floor(w / 2);
  const baseY = h - 4;

  // Palette variation across variants (deep emerald / warm tropical olive / sunlit rainforest green)
  const palettes = [
    { dark: '#142d17', mid: '#1f4d22', hi: '#357834', rim: '#58a34b' },
    { dark: '#1a3316', mid: '#2c5922', hi: '#468232', rim: '#70ab49' },
    { dark: '#132a1d', mid: '#1d4930', hi: '#2f7248', rim: '#4fa165' },
  ];
  const pal = palettes[v];

  // Flared trunk with root buttresses + bark grain
  const trunkTopY = baseY - (isBanyan ? 26 : 25);
  const trunkW = isBanyan ? 9 : 7;
  // Roots flaring out at base
  ctx.fillStyle = '#4a2e19';
  ctx.fillRect(cx - Math.floor(trunkW * 0.9), baseY - 5, Math.round(trunkW * 1.8), 5);
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(cx - Math.floor(trunkW * 0.55), trunkTopY, trunkW, baseY - trunkTopY);
  // Sunlit left bark highlight & shadowed right grain
  ctx.fillStyle = '#855834';
  ctx.fillRect(cx - Math.floor(trunkW * 0.45), trunkTopY + 1, 2, baseY - trunkTopY - 3);
  ctx.fillStyle = '#3d2413';
  ctx.fillRect(cx + Math.floor(trunkW * 0.15), trunkTopY + 2, 2, baseY - trunkTopY - 3);

  // Hanging aerial banyan vines
  if (isBanyan) {
    ctx.fillStyle = '#4a3520';
    ctx.fillRect(cx - 11, trunkTopY + 2, 1, 16);
    ctx.fillRect(cx + 10, trunkTopY + 4, 1, 14);
  }

  // Organic asymmetric cluster of 7-8 pixel foliage puffs (NEVER a symmetric smooth oval!)
  const cy = trunkTopY - 5;
  if (isBanyan) {
    paintPixelFoliageCluster(ctx, cx - 14, cy + 3, 11, 8, pal.dark, pal.mid, pal.hi, pal.rim, 10 + v);
    paintPixelFoliageCluster(ctx, cx + 14, cy + 4, 10, 8, pal.dark, pal.mid, pal.hi, pal.rim, 21 + v);
    paintPixelFoliageCluster(ctx, cx, cy + 5, 13, 9, pal.dark, pal.mid, pal.hi, pal.rim, 32 + v);
    paintPixelFoliageCluster(ctx, cx - 9, cy - 5, 11, 8, pal.dark, pal.mid, pal.hi, pal.rim, 43 + v);
    paintPixelFoliageCluster(ctx, cx + 8, cy - 4, 10, 8, pal.dark, pal.mid, pal.hi, pal.rim, 54 + v);
    paintPixelFoliageCluster(ctx, cx - 1, cy - 11, 12, 8, pal.dark, pal.mid, pal.hi, pal.rim, 65 + v);
    paintPixelFoliageCluster(ctx, cx + (v === 1 ? -5 : 4), cy - 15, 8, 6, pal.mid, pal.hi, pal.rim, '#84cc16', 76 + v);
  } else {
    const crownShift = v === 1 ? -2 : v === 2 ? 2 : 0;
    paintPixelFoliageCluster(ctx, cx - 10 + crownShift, cy + 2, 9, 7, pal.dark, pal.mid, pal.hi, pal.rim, 14 + v);
    paintPixelFoliageCluster(ctx, cx + 10 + crownShift, cy + 3, 9, 7, pal.dark, pal.mid, pal.hi, pal.rim, 25 + v);
    paintPixelFoliageCluster(ctx, cx + crownShift, cy + 3, 11, 7, pal.dark, pal.mid, pal.hi, pal.rim, 36 + v);
    paintPixelFoliageCluster(ctx, cx - 5 + crownShift, cy - 6, 9, 7, pal.dark, pal.mid, pal.hi, pal.rim, 47 + v);
    paintPixelFoliageCluster(ctx, cx + 5 + crownShift, cy - 5, 9, 7, pal.dark, pal.mid, pal.hi, pal.rim, 58 + v);
    paintPixelFoliageCluster(ctx, cx + crownShift, cy - 12, 9, 7, pal.mid, pal.hi, pal.rim, '#84cc16', 69 + v);
  }

  apply1pxPixelOutline(canvas);
  const entry: PixelStampEntry = {
    canvas,
    anchorX: cx,
    anchorY: baseY,
    logicalW: w * 0.5,
    logicalH: h * 0.5,
  };
  TREE_STAMP_CACHE.set(key, entry);
  return entry;
}

/**
 * Returns a cached radial light-glow offscreen canvas stamp so campfires, streetlamps & generators
 * draw warm additive light in 1 fast `drawImage` call instead of rebuilding radial gradients every frame.
 */
export function getCachedRadialGlowStamp(
  key: 'fire' | 'lamp' | 'generator' | 'acid' | 'sonic'
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = GLOW_STAMP_CACHE.get(key);
  if (cached) return cached;
  const size = 64;
  const { canvas, ctx } = createCanvas(size, size);
  if (!ctx) return null;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  if (key === 'fire') {
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.36)');
    grad.addColorStop(0.55, 'rgba(234, 88, 12, 0.14)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  } else if (key === 'lamp') {
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
    grad.addColorStop(0.6, 'rgba(251, 191, 36, 0.10)');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  } else if (key === 'generator') {
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    grad.addColorStop(0.55, 'rgba(251, 191, 36, 0.12)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  } else if (key === 'acid') {
    grad.addColorStop(0, 'rgba(74, 222, 128, 0.32)');
    grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
  } else {
    grad.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  GLOW_STAMP_CACHE.set(key, canvas);
  return canvas;
}

export type IsoBoxFn = (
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
  outlineColor?: string
) => void;

export type IsoProjectFn = (
  wx: number,
  wy: number,
  wz: number,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
) => { px: number; py: number };

function rectPx(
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
 * Draws unmistakable, recognizable pixel silhouettes for every loot container type
 * (Medical Box, Backpack, Refrigerator, Cabinet/Storage, Drawer, Ground Loot, Supply Crate).
 */
export function drawDistinctLootContainer2D(
  ctx: CanvasRenderingContext2D,
  c: WorldContainer,
  isNearby: boolean,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number,
  now: number,
  worldToIsoPixel: IsoProjectFn,
  drawIsoBox: IsoBoxFn
): void {
  const s = Math.max(0.65, zoom);
  const outline = isNearby ? '#facc15' : '#090c0a';
  const nameLower = c.name.toLowerCase();
  const isMedical =
    c.type === 'Medical box' ||
    c.zone === 'Puskesmas' ||
    nameLower.includes('medis') ||
    nameLower.includes('puskesmas') ||
    nameLower.includes('obat');
  const searched = Boolean(c.isSearched);
  const basePt = worldToIsoPixel(c.x, 0, c.z, camX, camZ, bufferW, bufferH, zoom);

  // Subtle grounded shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(basePt.px, basePt.py + 0.6 * s, 6.2 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  let topLabelY = 0.72;

  if (isMedical) {
    // Hard-shell white first-aid case with hinged open lid when searched, handle, clasps & crimson cross!
    const caseH = searched ? 0.44 : 0.56;
    drawIsoBox(
      ctx,
      c.x - 0.42,
      c.z - 0.3,
      c.x + 0.42,
      c.z + 0.3,
      0,
      caseH,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      searched ? '#1e293b' : '#f8fafc',
      '#cbd5e1',
      '#94a3b8',
      outline
    );
    if (searched) {
      // Hinged open white case lid tilted upright along rear edge!
      drawIsoBox(
        ctx,
        c.x - 0.42,
        c.z - 0.34,
        c.x + 0.42,
        c.z - 0.22,
        caseH,
        caseH + 0.42,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        '#f8fafc',
        '#e2e8f0',
        '#cbd5e1',
        outline
      );
      const lidPt = worldToIsoPixel(c.x, caseH + 0.24, c.z - 0.22, camX, camZ, bufferW, bufferH, zoom);
      rectPx(ctx, lidPt.px - 1.8 * s, lidPt.py - 0.4 * s, 3.6 * s, 1.1 * s, '#dc2626');
      rectPx(ctx, lidPt.px - 0.6 * s, lidPt.py - 1.4 * s, 1.2 * s, 3.1 * s, '#dc2626');
    } else {
      const pt = worldToIsoPixel(c.x, 0.58, c.z, camX, camZ, bufferW, bufferH, zoom);
      rectPx(ctx, pt.px - 2.2 * s, pt.py - 3.0 * s, 4.4 * s, 1.3 * s, '#475569', '#090c0a');
      rectPx(ctx, pt.px - 2.4 * s, pt.py - 0.5 * s, 4.8 * s, 1.5 * s, '#dc2626');
      rectPx(ctx, pt.px - 0.8 * s, pt.py - 2.0 * s, 1.6 * s, 4.5 * s, '#dc2626');
    }
    topLabelY = 0.82;
  } else if (c.type === 'Backpack' || nameLower.includes('ransel') || nameLower.includes('tas')) {
    // Sculpted canvas survival backpack resting on the ground with flap (flips open when searched!), pocket & straps!
    const px = basePt.px;
    const py = basePt.py;
    const bodyCol = searched ? '#6b5e4c' : '#855834';
    const flapCol = searched ? '#82735e' : '#a67243';
    const pocketCol = searched ? '#544a3c' : '#634124';
    rectPx(ctx, px - 4.5 * s, py - 7.5 * s, 9.0 * s, 7.2 * s, bodyCol, outline);
    if (searched) {
      // Open dark interior pouch + flipped-up canvas lid
      rectPx(ctx, px - 3.6 * s, py - 7.1 * s, 7.2 * s, 2.4 * s, '#1c1917');
      rectPx(ctx, px - 4.0 * s, py - 10.2 * s, 8.0 * s, 2.6 * s, flapCol, '#090c0a');
    } else {
      rectPx(ctx, px - 4.2 * s, py - 8.2 * s, 8.4 * s, 3.2 * s, flapCol, '#090c0a');
      rectPx(ctx, px - 2.4 * s, py - 5.4 * s, 1.4 * s, 1.6 * s, '#eab308');
      rectPx(ctx, px + 1.0 * s, py - 5.4 * s, 1.4 * s, 1.6 * s, '#eab308');
      rectPx(ctx, px - 3.6 * s, py - 10.0 * s, 7.2 * s, 1.8 * s, '#3f6212', '#090c0a');
    }
    rectPx(ctx, px - 3.2 * s, py - 3.6 * s, 6.4 * s, 3.0 * s, pocketCol, '#090c0a');
    topLabelY = 0.85;
  } else if (c.type === 'Refrigerator' || nameLower.includes('kulkas')) {
    // Tall retro dual-door cream refrigerator with freezer seam & metallic vertical door handles
    drawIsoBox(
      ctx,
      c.x - 0.4,
      c.z - 0.4,
      c.x + 0.4,
      c.z + 0.4,
      0,
      1.32,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#f1f5f9',
      '#cbd5e1',
      '#94a3b8',
      outline
    );
    const midPt = worldToIsoPixel(c.x + 0.2, 0.84, c.z + 0.4, camX, camZ, bufferW, bufferH, zoom);
    rectPx(ctx, midPt.px - 4.5 * s, midPt.py, 5.2 * s, 1, '#475569');
    rectPx(ctx, midPt.px - 1.5 * s, midPt.py - 3.2 * s, 1.1 * s, 2.4 * s, '#64748b');
    rectPx(ctx, midPt.px - 1.5 * s, midPt.py + 1.2 * s, 1.1 * s, 3.5 * s, '#64748b');
    topLabelY = 1.45;
  } else if (c.type === 'Cabinet' || c.type === 'Kitchen cupboard' || c.type === 'Warehouse storage') {
    // Industrial steel locker / supply cabinet with horizontal louvers & top box
    const isSteel = c.type === 'Warehouse storage' || nameLower.includes('gudang') || nameLower.includes('loker');
    drawIsoBox(
      ctx,
      c.x - 0.48,
      c.z - 0.36,
      c.x + 0.48,
      c.z + 0.36,
      0,
      1.08,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      isSteel ? '#64748b' : '#a16207',
      isSteel ? '#475569' : '#854d0e',
      isSteel ? '#334155' : '#5c3a21',
      outline
    );
    const doorPt = worldToIsoPixel(c.x, 0.56, c.z + 0.38, camX, camZ, bufferW, bufferH, zoom);
    rectPx(ctx, doorPt.px - 1 * s, doorPt.py - 3.5 * s, 1, 7 * s, '#0f172a');
    rectPx(ctx, doorPt.px - 2.6 * s, doorPt.py - 1 * s, 1.2 * s, 2.2 * s, '#cbd5e1');
    rectPx(ctx, doorPt.px + 0.8 * s, doorPt.py - 1 * s, 1.2 * s, 2.2 * s, '#cbd5e1');
    topLabelY = 1.2;
  } else if (c.type === 'Drawer') {
    // Wooden chest of drawers with 3 horizontal drawer slots & brass handles
    drawIsoBox(
      ctx,
      c.x - 0.46,
      c.z - 0.34,
      c.x + 0.46,
      c.z + 0.34,
      0,
      0.78,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      '#b45309',
      '#92400e',
      '#6b3410',
      outline
    );
    const fPt = worldToIsoPixel(c.x, 0.42, c.z + 0.35, camX, camZ, bufferW, bufferH, zoom);
    for (const dy of [-2.2, 0.2, 2.5]) {
      rectPx(ctx, fPt.px - 3.5 * s, fPt.py + dy * s, 6.2 * s, 1, '#451a03');
      rectPx(ctx, fPt.px - 1.0 * s, fPt.py + (dy - 0.6) * s, 1.6 * s, 1, '#facc15');
    }
    topLabelY = 0.9;
  } else if (c.type === 'Ground loot') {
    // Open olive canvas supply tarp with scattered ammo box & canteen silhouette
    const px = basePt.px;
    const py = basePt.py;
    rectPx(ctx, px - 5.5 * s, py - 2.8 * s, 11 * s, 4.5 * s, '#4d5d3f', outline);
    rectPx(ctx, px - 4.2 * s, py - 5.2 * s, 4.4 * s, 3.2 * s, '#78350f', '#090c0a');
    rectPx(ctx, px + 0.8 * s, py - 4.4 * s, 3.4 * s, 2.6 * s, '#334155', '#090c0a');
    rectPx(ctx, px - 3.0 * s, py - 4.2 * s, 2.2 * s, 1, '#facc15');
    topLabelY = 0.62;
  } else {
    // Braced Military / Wooden Supply Crate with hinged open lid when searched, overhanging rim & diagonal bracing!
    const isMilitary =
      c.zone === 'Pos Keamanan' || nameLower.includes('militer') || nameLower.includes('amunisi');
    const crateTopH = searched ? 0.56 : 0.64;
    drawIsoBox(
      ctx,
      c.x - 0.44,
      c.z - 0.4,
      c.x + 0.44,
      c.z + 0.4,
      0,
      crateTopH,
      camX,
      camZ,
      bufferW,
      bufferH,
      zoom,
      searched ? '#181410' : isMilitary ? '#4d5d3f' : '#c27838',
      isMilitary ? '#3b4a30' : '#92400e',
      isMilitary ? '#2b3623' : '#6b3410',
      outline
    );
    if (searched) {
      // Hinged open wooden/military crate lid flipped upright along rear edge!
      drawIsoBox(
        ctx,
        c.x - 0.48,
        c.z - 0.44,
        c.x + 0.48,
        c.z - 0.3,
        crateTopH,
        crateTopH + 0.46,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        isMilitary ? '#5c6e4b' : '#b8763b',
        isMilitary ? '#455438' : '#8f5222',
        isMilitary ? '#313d28' : '#6b3410',
        outline
      );
    } else {
      // Slightly wider closed overhanging crate lid rim + steel clasp
      drawIsoBox(
        ctx,
        c.x - 0.48,
        c.z - 0.44,
        c.x + 0.48,
        c.z + 0.44,
        crateTopH,
        crateTopH + 0.1,
        camX,
        camZ,
        bufferW,
        bufferH,
        zoom,
        isMilitary ? '#5c6e4b' : '#d68945',
        isMilitary ? '#455438' : '#a1531a',
        isMilitary ? '#313d28' : '#783a0f',
        outline
      );
      const lidPt = worldToIsoPixel(c.x, crateTopH + 0.11, c.z, camX, camZ, bufferW, bufferH, zoom);
      rectPx(ctx, lidPt.px - 4.2 * s, lidPt.py - 0.4 * s, 8.4 * s, 1.1 * s, isMilitary ? '#facc15' : '#451a03');
      rectPx(ctx, lidPt.px - 1.2 * s, lidPt.py + 2.0 * s, 2.4 * s, 1.5 * s, '#94a3b8', '#090c0a');
    }
    const frontFacePt = worldToIsoPixel(c.x + 0.08, crateTopH * 0.5, c.z + 0.4, camX, camZ, bufferW, bufferH, zoom);
    ctx.strokeStyle = isMilitary ? '#1f291a' : '#451a03';
    ctx.lineWidth = Math.max(1, 1.15 * s);
    ctx.beginPath();
    ctx.moveTo(frontFacePt.px - 3.2 * s, frontFacePt.py - 2.0 * s);
    ctx.lineTo(frontFacePt.px + 2.4 * s, frontFacePt.py + 2.4 * s);
    ctx.stroke();
    topLabelY = searched ? 1.05 : 0.85;
  }

  const labelPt = worldToIsoPixel(c.x, topLabelY, c.z, camX, camZ, bufferW, bufferH, zoom);

  // Subtle amber sparkle pip on unsearched loot when player is close enough to spot it
  if (!searched && !isNearby) {
    const shimmer = Math.sin(now * 0.0055 + c.x * 1.9 + c.z * 1.3);
    if (shimmer > 0.72) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(labelPt.px - 1, labelPt.py - 3, 3, 1);
      ctx.fillRect(labelPt.px, labelPt.py - 4, 1, 3);
    }
  }

  if (isNearby) {
    rectPx(ctx, labelPt.px - 5, labelPt.py - 12, 10, 8, '#111512', '#facc15');
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 6px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', labelPt.px, labelPt.py - 8);
  }
}

/**
 * Draws pooled ground combat decals (blood pools, toxic acid puddles, explosive scorch marks, brass casings).
 */
export function drawGroundDecals2D(
  ctx: CanvasRenderingContext2D,
  decals: GroundDecal2D[],
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  if (!decals || decals.length === 0) return;
  ctx.save();
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    if (d.life <= 0) continue;
    const pt = worldToIsoPixel(d.x, 0.02, d.z, camX, camZ, bufferW, bufferH, zoom);
    if (pt.px < -24 || pt.px > bufferW + 24 || pt.py < -24 || pt.py > bufferH + 24) continue;
    const fade = Math.min(1, d.life / Math.min(4, d.maxLife));
    const rx = Math.max(2, Math.round(d.radius * 10 * zoom));
    const ry = Math.max(1, Math.round(d.radius * 5 * zoom));

    if (d.kind === 'shell') {
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = '#eab308';
      ctx.fillRect(pt.px, pt.py, Math.max(1, Math.round(1.6 * zoom)), Math.max(1, Math.round(zoom)));
      continue;
    }

    ctx.globalAlpha = fade * (d.kind === 'scorch' ? 0.52 : 0.62);
    ctx.fillStyle = d.kind === 'acid' ? '#16a34a' : d.kind === 'scorch' ? '#1c1917' : '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(pt.px, pt.py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner darker core + tiny organic pixel droplets around splatter edge
    ctx.fillStyle = d.kind === 'acid' ? '#4ade80' : d.kind === 'scorch' ? '#0c0a09' : '#450a0a';
    ctx.beginPath();
    ctx.ellipse(pt.px - Math.round(rx * 0.15), pt.py, Math.max(1, Math.round(rx * 0.55)), Math.max(1, Math.round(ry * 0.55)), 0, 0, Math.PI * 2);
    ctx.fill();

    if (d.kind !== 'scorch') {
      const sOff = (d.seed % 5) - 2;
      ctx.fillRect(pt.px + rx - 1, pt.py + sOff, 2, 1);
      ctx.fillRect(pt.px - rx, pt.py - sOff, 2, 1);
    }
  }
  ctx.restore();
}

/**
 * Draws snappy 4-point combat impact star-flashes & expanding sonic shriek waves (clean, never obscures sprites!).
 */
export function drawImpactFlashes2D(
  ctx: CanvasRenderingContext2D,
  flashes: ImpactFlash2D[],
  worldToIsoPixel: IsoProjectFn,
  camX: number,
  camZ: number,
  bufferW: number,
  bufferH: number,
  zoom: number
): void {
  if (!flashes || flashes.length === 0) return;
  ctx.save();
  for (let i = 0; i < flashes.length; i++) {
    const f = flashes[i];
    if (f.life <= 0) continue;
    const pt = worldToIsoPixel(f.x, f.y, f.z, camX, camZ, bufferW, bufferH, zoom);
    if (pt.px < -30 || pt.px > bufferW + 30 || pt.py < -30 || pt.py > bufferH + 30) continue;
    const p = 1 - f.life / Math.max(0.01, f.maxLife);
    const alpha = Math.max(0, 1 - p);

    if (f.kind === 'sonic') {
      const rx = Math.max(3, Math.round((4 + p * 22 * f.size) * zoom));
      const ry = Math.max(2, Math.round(rx * 0.55));
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = Math.max(1.2, 2.0 * (1 - p * 0.6) * zoom);
      ctx.beginPath();
      ctx.ellipse(pt.px, pt.py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }

    const r = Math.max(2, Math.round((3.5 + p * 5.5) * f.size * zoom));
    ctx.globalAlpha = alpha;
    // Crisp 4-point starburst cross
    ctx.strokeStyle = f.color;
    ctx.lineWidth = Math.max(1, (f.kind === 'crit' ? 2.0 : 1.4) * zoom);
    ctx.beginPath();
    ctx.moveTo(pt.px - r, pt.py);
    ctx.lineTo(pt.px + r, pt.py);
    ctx.moveTo(pt.px, pt.py - r);
    ctx.lineTo(pt.px, pt.py + r);
    if (f.kind === 'crit' || f.kind === 'slash') {
      const dr = Math.round(r * 0.7);
      ctx.moveTo(pt.px - dr, pt.py - dr);
      ctx.lineTo(pt.px + dr, pt.py + dr);
      ctx.moveTo(pt.px - dr, pt.py + dr);
      ctx.lineTo(pt.px + dr, pt.py - dr);
    }
    ctx.stroke();

    // Bright hot center spark
    const core = Math.max(1, Math.round((1 - p) * 3 * zoom));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pt.px - Math.floor(core * 0.5), pt.py - Math.floor(core * 0.5), core, core);
  }
  ctx.restore();
}
