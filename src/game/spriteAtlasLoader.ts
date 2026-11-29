import type { BossKind, CompassDirection8, PlayerAnimationState } from './types';
import {
  ANIMATION_CLIP_METADATA,
  mapPlayerLegacyAnimState,
  mapZombieAIStateToAnim,
} from './animationController';

/**
 * Runtime contract matching `sprite-gen compose-atlas` (`manifest.json`).
 * Strictly consumes `frame_layout.rows` rectangles and `animation.rows` timing.
 */
export interface SpriteGenFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteGenAnimationRow {
  row: number;
  frames: number;
  fps: number;
  durations_ms?: number[];
  loop: boolean;
  frame_variant?: string;
}

export interface SpriteGenManifest {
  characterId: string;
  engine?: string;
  game_input?: string;
  sprite_sheet_alpha?: string;
  cell: {
    width: number;
    height: number;
    safe_margin_x?: number;
    safe_margin_y?: number;
  };
  animation: {
    cellWidth: number;
    cellHeight: number;
    columns: number;
    rows: Record<string, SpriteGenAnimationRow>;
  };
  frame_layout: {
    sheetWidth: number;
    sheetHeight: number;
    cellWidth: number;
    cellHeight: number;
    rows: Record<string, SpriteGenFrameRect[]>;
  };
}

export type SpriteAtlasMode =
  | 'style_32bit'   // DEFAULT: 32-Bit High-Color Survival (Sprite-Gen HD Atlas + 32-Bit Lighting)
  | 'chibi'         // Chibi Style (Cute compact proportions, oversized head & shiny eyes)
  | 'anime'         // Anime Style (Tall cel-shaded Japanese anime proportions & rim lighting)
  | 'watercolor'    // Watercolor Style (Painterly wet-edge washes, painted trees & cold-press paper)
  | 'style_3d'      // Style 3D (Volumetric 3D shading, specular highlights & directional cast shadows)
  | 'atlas_hd'      // Alias for 32-Bit Sprite-Gen HD Atlas
  | 'custom_pixel'; // Classic 16-Bit Pixel Art

export interface GraphicsArtStyleOption {
  id: SpriteAtlasMode;
  label: string;
  shortLabel: string;
  desc: string;
}

export const GRAPHICS_ART_STYLES: GraphicsArtStyleOption[] = [
  {
    id: 'style_32bit',
    label: '32-Bit (Default)',
    shortLabel: '32-Bit',
    desc: 'Grafis 32-Bit HD-2D tajam & kaya warna (Default)',
  },
  {
    id: 'chibi',
    label: 'Chibi Style',
    shortLabel: 'Chibi',
    desc: 'Karakter & zombie proporsi Chibi imut bermata besar',
  },
  {
    id: 'anime',
    label: 'Anime Style',
    shortLabel: 'Anime',
    desc: 'Gaya Anime Jepang cel-shaded proporsi tinggi & rim-light',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    shortLabel: 'Watercolor',
    desc: 'Lukisan cat air lembut dengan pohon cat air & tekstur kertas',
  },
  {
    id: 'style_3d',
    label: 'Style 3D',
    shortLabel: 'Style 3D',
    desc: 'Shading volumetrik 3D, kilau specular & bayangan berarah',
  },
  {
    id: 'custom_pixel',
    label: '16-Bit Pixel',
    shortLabel: 'Pixel',
    desc: 'Pixel art klasik 16-bit retro',
  },
];

export type SpriteAtlasId =
  | 'survivor_male'
  | 'survivor_male_ranger'
  | 'survivor_male_swat'
  | 'survivor_male_scavenger'
  | 'survivor_male_medic'
  | 'survivor_female'
  | 'survivor_female_ranger'
  | 'survivor_female_swat'
  | 'survivor_female_scavenger'
  | 'zombie_walker'
  | 'zombie_walker_toxic'
  | 'zombie_walker_screamer'
  | 'zombie_walker_civilian'
  | 'zombie_sprinter'
  | 'zombie_tanker'
  | 'boss_brute'
  | 'boss_abomination'
  | 'boss_screamer'
  | 'boss_stalker';

interface SpriteAtlasAssetSpec {
  manifestUrl: string;
  imageUrl?: string;
  /** Target rendered sprite height in 270p logical pixels at zoom = 1 */
  targetLogicalHeight: number;
  /** True if the source art faces right/front-right (SE/E) by default */
  facesRightByDefault?: boolean;
  /** Shadow ellipse radii in 270p logical pixels at zoom = 1 */
  shadowRx: number;
  shadowRy: number;
}

export const SPRITE_ATLAS_REGISTRY: Record<SpriteAtlasId, SpriteAtlasAssetSpec> = {
  survivor_male: {
    manifestUrl: '/assets/sprites/survivor_male/manifest.json',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.1,
  },
  survivor_male_ranger: {
    manifestUrl: '/assets/sprites/survivor_male/variants/ranger.manifest.json',
    imageUrl: '/assets/sprites/survivor_male/variants/ranger.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.1,
  },
  survivor_male_swat: {
    manifestUrl: '/assets/sprites/survivor_male/variants/swat.manifest.json',
    imageUrl: '/assets/sprites/survivor_male/variants/swat.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.1,
  },
  survivor_male_scavenger: {
    manifestUrl: '/assets/sprites/survivor_male/variants/scavenger.manifest.json',
    imageUrl: '/assets/sprites/survivor_male/variants/scavenger.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.1,
  },
  survivor_male_medic: {
    manifestUrl: '/assets/sprites/survivor_male/variants/medic.manifest.json',
    imageUrl: '/assets/sprites/survivor_male/variants/medic.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.1,
  },
  survivor_female: {
    manifestUrl: '/assets/sprites/survivor_female/manifest.json',
    targetLogicalHeight: 29,
    facesRightByDefault: true,
    shadowRx: 6.2,
    shadowRy: 3.0,
  },
  survivor_female_ranger: {
    manifestUrl: '/assets/sprites/survivor_female/variants/ranger.manifest.json',
    imageUrl: '/assets/sprites/survivor_female/variants/ranger.png',
    targetLogicalHeight: 29,
    facesRightByDefault: true,
    shadowRx: 6.2,
    shadowRy: 3.0,
  },
  survivor_female_swat: {
    manifestUrl: '/assets/sprites/survivor_female/variants/swat.manifest.json',
    imageUrl: '/assets/sprites/survivor_female/variants/swat.png',
    targetLogicalHeight: 29,
    facesRightByDefault: true,
    shadowRx: 6.2,
    shadowRy: 3.0,
  },
  survivor_female_scavenger: {
    manifestUrl: '/assets/sprites/survivor_female/variants/scavenger.manifest.json',
    imageUrl: '/assets/sprites/survivor_female/variants/scavenger.png',
    targetLogicalHeight: 29,
    facesRightByDefault: true,
    shadowRx: 6.2,
    shadowRy: 3.0,
  },
  zombie_walker: {
    manifestUrl: '/assets/sprites/zombie_walker/manifest.json',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.2,
  },
  zombie_walker_toxic: {
    manifestUrl: '/assets/sprites/zombie_walker/variants/toxic.manifest.json',
    imageUrl: '/assets/sprites/zombie_walker/variants/toxic.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.8,
    shadowRy: 3.3,
  },
  zombie_walker_screamer: {
    manifestUrl: '/assets/sprites/zombie_walker/variants/screamer.manifest.json',
    imageUrl: '/assets/sprites/zombie_walker/variants/screamer.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.2,
  },
  zombie_walker_civilian: {
    manifestUrl: '/assets/sprites/zombie_walker/variants/civilian.manifest.json',
    imageUrl: '/assets/sprites/zombie_walker/variants/civilian.png',
    targetLogicalHeight: 30,
    facesRightByDefault: true,
    shadowRx: 6.5,
    shadowRy: 3.2,
  },
  zombie_sprinter: {
    manifestUrl: '/assets/sprites/zombie_sprinter/manifest.json',
    targetLogicalHeight: 29,
    facesRightByDefault: true,
    shadowRx: 6.4,
    shadowRy: 3.0,
  },
  zombie_tanker: {
    manifestUrl: '/assets/sprites/zombie_tanker/manifest.json',
    targetLogicalHeight: 37,
    facesRightByDefault: true,
    shadowRx: 9.0,
    shadowRy: 4.3,
  },
  boss_brute: {
    manifestUrl: '/assets/sprites/zombie_tanker/variants/boss_brute.manifest.json',
    imageUrl: '/assets/sprites/zombie_tanker/variants/boss_brute.png',
    targetLogicalHeight: 46,
    facesRightByDefault: true,
    shadowRx: 12.5,
    shadowRy: 6.0,
  },
  boss_abomination: {
    manifestUrl: '/assets/sprites/boss_abomination/manifest.json',
    targetLogicalHeight: 48,
    facesRightByDefault: true,
    shadowRx: 13.0,
    shadowRy: 6.2,
  },
  boss_screamer: {
    manifestUrl: '/assets/sprites/boss_screamer/manifest.json',
    targetLogicalHeight: 45,
    facesRightByDefault: true,
    shadowRx: 10.5,
    shadowRy: 5.0,
  },
  boss_stalker: {
    manifestUrl: '/assets/sprites/boss_stalker/manifest.json',
    targetLogicalHeight: 44,
    facesRightByDefault: true,
    shadowRx: 11.0,
    shadowRy: 5.2,
  },
};

const SPRITE_MODE_STORAGE_KEY = 'afterfall_art_style_mode_v32b';
let cachedSpriteMode: SpriteAtlasMode | null = null;

const VALID_ART_STYLES: ReadonlySet<string> = new Set([
  'style_32bit',
  'chibi',
  'anime',
  'watercolor',
  'style_3d',
  'atlas_hd',
  'custom_pixel',
]);

export function getSpriteAtlasMode(): SpriteAtlasMode {
  if (cachedSpriteMode) return cachedSpriteMode;
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SPRITE_MODE_STORAGE_KEY);
      if (saved && VALID_ART_STYLES.has(saved)) {
        cachedSpriteMode = saved as SpriteAtlasMode;
        return cachedSpriteMode;
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }
  cachedSpriteMode = 'style_32bit';
  return cachedSpriteMode;
}

export function setSpriteAtlasMode(mode: SpriteAtlasMode): void {
  cachedSpriteMode = mode;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SPRITE_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }
}

interface LoadedSpriteAtlas {
  id: SpriteAtlasId;
  spec: SpriteAtlasAssetSpec;
  status: 'loading' | 'ready' | 'error';
  manifest?: SpriteGenManifest;
  image?: HTMLImageElement;
}

const atlasCache = new Map<SpriteAtlasId, LoadedSpriteAtlas>();

let flashCanvas: HTMLCanvasElement | null = null;
let flashCtx: CanvasRenderingContext2D | null = null;

function ensureFlashScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!flashCanvas) {
    flashCanvas = document.createElement('canvas');
    flashCanvas.width = Math.max(96, w);
    flashCanvas.height = Math.max(96, h);
    flashCtx = flashCanvas.getContext('2d');
  }
  if (!flashCtx) return null;
  if (flashCanvas.width < w || flashCanvas.height < h) {
    flashCanvas.width = Math.max(flashCanvas.width, w);
    flashCanvas.height = Math.max(flashCanvas.height, h);
  }
  flashCtx.imageSmoothingEnabled = false;
  return { canvas: flashCanvas, ctx: flashCtx };
}

function resolveRelativeUrl(manifestUrl: string, assetPath: string): string {
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('/')) {
    return assetPath;
  }
  const slashIdx = manifestUrl.lastIndexOf('/');
  const baseDir = slashIdx >= 0 ? manifestUrl.slice(0, slashIdx + 1) : '/';
  return `${baseDir}${assetPath}`;
}

export function requestSpriteAtlas(id: SpriteAtlasId): LoadedSpriteAtlas | null {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  const existing = atlasCache.get(id);
  if (existing) return existing;

  const spec = SPRITE_ATLAS_REGISTRY[id];
  if (!spec) return null;

  const entry: LoadedSpriteAtlas = {
    id,
    spec,
    status: 'loading',
  };
  atlasCache.set(id, entry);

  fetch(spec.manifestUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<SpriteGenManifest>;
    })
    .then((manifest) => {
      if (!manifest || !manifest.frame_layout || !manifest.frame_layout.rows) {
        throw new Error('Invalid sprite-gen manifest');
      }
      entry.manifest = manifest;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        entry.image = img;
        entry.status = 'ready';
      };
      img.onerror = () => {
        entry.status = 'error';
      };
      const sheetName =
        spec.imageUrl ||
        manifest.sprite_sheet_alpha ||
        manifest.game_input ||
        'sprite-sheet-alpha.png';
      img.src = resolveRelativeUrl(spec.manifestUrl, sheetName);
    })
    .catch(() => {
      entry.status = 'error';
    });

  return entry;
}

export function preloadCoreSpriteAtlases(): void {
  const core: SpriteAtlasId[] = [
    'survivor_male',
    'survivor_female',
    'zombie_walker',
    'zombie_sprinter',
    'zombie_tanker',
    'boss_brute',
    'boss_abomination',
    'boss_screamer',
    'boss_stalker',
  ];
  for (const id of core) {
    requestSpriteAtlas(id);
  }
}

export function getLoadedSpriteAtlasCount(): { ready: number; loading: number; error: number } {
  let ready = 0;
  let loading = 0;
  let error = 0;
  for (const entry of atlasCache.values()) {
    if (entry.status === 'ready') ready += 1;
    else if (entry.status === 'loading') loading += 1;
    else error += 1;
  }
  return { ready, loading, error };
}

// Maps gameplay states and 8-way compass facing to sprite-gen manifest rows.
export function resolveSpriteGenStateName(
  animState: PlayerAnimationState | string,
  manifestRows: Record<string, SpriteGenFrameRect[]>,
  isDead = false,
  compassDir: CompassDirection8 = 'S',
  opts?: { isZombie?: boolean; zombieArchetype?: string; hpRatio?: number }
): { stateKey: string; speedMultiplier: number; isOneShot: boolean; isMoving: boolean; reversePlayback: boolean } {
  const isNorthFacing = compassDir === 'N' || compassDir === 'NE' || compassDir === 'NW';
  const pick = (candidates: string[]): string | null => {
    for (const c of candidates) {
      if (manifestRows[c] && manifestRows[c].length > 0) return c;
    }
    return null;
  };

  // Use canonical prioritized state machine mappers
  const canonical = opts?.isZombie
    ? mapZombieAIStateToAnim({
        aiState: String(animState || 'Idle'),
        archetype: opts.zombieArchetype,
        hpRatio: opts.hpRatio,
        isDead,
      })
    : mapPlayerLegacyAnimState(animState, isDead);

  const meta = ANIMATION_CLIP_METADATA[canonical] || ANIMATION_CLIP_METADATA.Idle;
  const reversePlayback = meta.playbackSpeed < 0;

  if (canonical === 'Dead') {
    const key = pick(['death', 'dead', 'hurt', 'idle']);
    return {
      stateKey: key || Object.keys(manifestRows)[0] || 'idle',
      speedMultiplier: 1,
      isOneShot: true,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (canonical === 'TakingDamage' || canonical === 'Knockback') {
    const key = pick(['hurt', 'death', 'attack', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: 1.0,
      isOneShot: true,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (canonical === 'Dodging') {
    const key = pick(['dodge', 'run', 'walk', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: 1.25,
      isOneShot: true,
      isMoving: true,
      reversePlayback: false,
    };
  }

  if (canonical === 'Aiming') {
    const key = isNorthFacing ? pick(['up_idle', 'idle']) : pick(['shoot', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: 0.01,
      isOneShot: true,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (canonical === 'Shooting') {
    const key = pick(['shoot', 'attack', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: 1.2,
      isOneShot: true,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (canonical === 'Attacking' || canonical === 'HeavyAttack' || canonical === 'Throwing') {
    const key = pick(['attack', 'walk', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: canonical === 'HeavyAttack' ? 0.92 : 1.15,
      isOneShot: true,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (
    canonical === 'Interacting' ||
    canonical === 'Crafting' ||
    canonical === 'Building' ||
    canonical === 'Healing' ||
    canonical === 'Reloading'
  ) {
    const key = pick(['interact', 'attack', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: canonical === 'Building' ? 1.25 : 1.0,
      isOneShot: !meta.looping,
      isMoving: false,
      reversePlayback: false,
    };
  }

  if (canonical === 'Crawling') {
    const key = pick(['crawl', 'walk', 'idle']);
    return {
      stateKey: key || 'idle',
      speedMultiplier: 0.85,
      isOneShot: false,
      isMoving: true,
      reversePlayback: false,
    };
  }

  if (canonical === 'Sprinting' || canonical === 'Running') {
    const candidates = isNorthFacing ? ['up_walk', 'run', 'walk', 'idle'] : ['run', 'walk', 'idle'];
    const key = pick(candidates);
    const usesRun = key === 'run';
    return {
      stateKey: key || 'idle',
      speedMultiplier:
        canonical === 'Sprinting'
          ? usesRun
            ? 1.18
            : 1.55
          : usesRun
          ? 1.0
          : 1.35,
      isOneShot: false,
      isMoving: true,
      reversePlayback: false,
    };
  }

  if (
    canonical === 'Walking' ||
    canonical === 'BackwardWalking' ||
    canonical === 'Strafing' ||
    canonical === 'CrouchWalking' ||
    canonical === 'TurningLeft' ||
    canonical === 'TurningRight'
  ) {
    // Also support explicit legacy NPC/Zombie move strings directly
    const candidates = isNorthFacing ? ['up_walk', 'walk', 'run', 'idle'] : ['walk', 'run', 'idle'];
    const key = pick(candidates);
    const slow = canonical === 'CrouchWalking' || canonical === 'BackwardWalking';
    return {
      stateKey: key || 'idle',
      speedMultiplier: slow ? 0.85 : 1.05,
      isOneShot: false,
      isMoving: true,
      reversePlayback,
    };
  }

  // Fallback check for NPC states ('Patrolling', 'Working', 'Fleeing', 'Combat')
  const rawLower = String(animState || '').trim().toLowerCase();
  if (rawLower === 'combat') {
    return { stateKey: pick(['attack', 'idle']) || 'idle', speedMultiplier: 1.1, isOneShot: true, isMoving: false, reversePlayback: false };
  }
  if (rawLower === 'fleeing') {
    const candidates = isNorthFacing ? ['up_walk', 'run', 'walk', 'idle'] : ['run', 'walk', 'idle'];
    return { stateKey: pick(candidates) || 'idle', speedMultiplier: 1.25, isOneShot: false, isMoving: true, reversePlayback: false };
  }
  if (rawLower === 'patrolling' || rawLower === 'following' || rawLower === 'working' || rawLower === 'moving') {
    const candidates = isNorthFacing ? ['up_walk', 'walk', 'idle'] : ['walk', 'idle'];
    return { stateKey: pick(candidates) || 'idle', speedMultiplier: 1.0, isOneShot: false, isMoving: true, reversePlayback: false };
  }

  const idleCandidates = isNorthFacing ? ['up_idle', 'idle', 'walk'] : ['idle', 'walk'];
  return {
    stateKey: pick(idleCandidates) || Object.keys(manifestRows)[0] || 'idle',
    speedMultiplier: 1.0,
    isOneShot: false,
    isMoving: false,
    reversePlayback: false,
  };
}

export function selectSpriteGenFrameIndex(
  frameCount: number,
  rowMeta: SpriteGenAnimationRow | undefined,
  timeSec: number,
  speedMultiplier: number,
  isOneShot: boolean,
  oneShotProgress?: number
): number {
  if (frameCount <= 1) return 0;

  if (isOneShot && typeof oneShotProgress === 'number' && Number.isFinite(oneShotProgress)) {
    const clamped = Math.max(0, Math.min(0.9999, oneShotProgress));
    return Math.min(frameCount - 1, Math.floor(clamped * frameCount));
  }

  const durations = rowMeta?.durations_ms;
  if (durations && durations.length === frameCount) {
    const totalMs = durations.reduce((acc, ms) => acc + Math.max(16, ms), 0);
    if (totalMs > 0) {
      const scaledMs = Math.max(0, timeSec * 1000 * Math.max(0.2, speedMultiplier));
      const loop = rowMeta?.loop !== false && !isOneShot;
      const targetMs = loop ? scaledMs % totalMs : Math.min(totalMs - 1, scaledMs);
      let acc = 0;
      for (let i = 0; i < frameCount; i++) {
        acc += Math.max(16, durations[i]);
        if (targetMs < acc) return i;
      }
      return frameCount - 1;
    }
  }

  const fps = Math.max(1, (rowMeta?.fps || 8) * Math.max(0.2, speedMultiplier));
  const rawIdx = Math.floor(Math.max(0, timeSec) * fps);
  const loop = rowMeta?.loop !== false && !isOneShot;
  return loop ? rawIdx % frameCount : Math.min(frameCount - 1, rawIdx);
}

export function shouldFlipAtlasHorizontal(
  compassDir: CompassDirection8,
  facesRightByDefault = true
): boolean {
  const facingLeft = compassDir === 'W' || compassDir === 'SW' || compassDir === 'NW';
  return facesRightByDefault ? facingLeft : !facingLeft;
}

export function resolveEntitySpriteAtlasId(params: {
  isZombie: boolean;
  isPlayer?: boolean;
  isNpc?: boolean;
  gender?: 'Pria' | 'Wanita';
  shirtColor?: string;
  jacketColor?: string;
  zombieArchetype?: string;
  zombieVariant?: string;
  bossKind?: BossKind;
  npcRole?: string;
}): SpriteAtlasId {
  if (params.bossKind) {
    if (params.bossKind === 'abomination') return 'boss_abomination';
    if (params.bossKind === 'screamer') return 'boss_screamer';
    if (params.bossKind === 'stalker') return 'boss_stalker';
    return 'boss_brute';
  }

  if (params.isZombie) {
    const arch = (params.zombieArchetype || 'walker').toLowerCase();
    const variant = (params.zombieVariant || '').toLowerCase();
    if (arch === 'tanker' || arch === 'brute') return 'zombie_tanker';
    if (arch === 'sprinter' || arch === 'runner') return 'zombie_sprinter';
    if (arch === 'toxic' || variant.includes('toxic') || variant.includes('hazmat')) {
      return 'zombie_walker_toxic';
    }
    if (arch === 'screamer' || variant.includes('screamer')) {
      return 'zombie_walker_screamer';
    }
    if (variant.includes('worker') || variant.includes('civilian') || variant.includes('police')) {
      return 'zombie_walker_civilian';
    }
    return 'zombie_walker';
  }

  if (params.isNpc) {
    const role = (params.npcRole || '').toLowerCase();
    if (role.includes('medis') || role.includes('dokter') || role.includes('medic')) {
      return 'survivor_male_medic';
    }
    if (role.includes('keamanan') || role.includes('guard') || role.includes('militer')) {
      return 'survivor_male_swat';
    }
    if (role.includes('pemburu') || role.includes('scout') || role.includes('petani')) {
      return 'survivor_male_ranger';
    }
    return 'survivor_male_scavenger';
  }

  // Player / Remote survivor: pick gender + closest recolor palette based on shirt/jacket hue
  const isFemale = params.gender === 'Wanita';
  const colorHex = (params.jacketColor || params.shirtColor || '#8c2d23').replace('#', '').toLowerCase();
  let variant: '' | '_ranger' | '_swat' | '_scavenger' = '';
  if (colorHex.length >= 6) {
    const r = parseInt(colorHex.slice(0, 2), 16) || 0;
    const g = parseInt(colorHex.slice(2, 4), 16) || 0;
    const b = parseInt(colorHex.slice(4, 6), 16) || 0;
    if (b > r + 24 && b >= g) {
      variant = '_swat';
    } else if (g > r + 15 && g >= b) {
      variant = '_ranger';
    } else if (r > 165 && g > 115 && b < 110) {
      variant = '_scavenger';
    }
  }
  return `${isFemale ? 'survivor_female' : 'survivor_male'}${variant}` as SpriteAtlasId;
}

export interface SpriteGenCustomPalette {
  jacketColor?: string;
  jacketStyle?: string;
  shirtColor?: string;
  topStyle?: string;
  pantsColor?: string;
  pantsStyle?: string;
  shoesColor?: string;
  backpackColor?: string;
  backpackStyle?: string;
  hairColor?: string;
  hairStyle?: string;
  faceStyle?: string;
  skinColor?: string;
  accessory?: string;
  armorStyle?: string;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  equippedWeaponCode?: string;
}

export interface DrawSpriteAtlasOptions {
  atlasId: SpriteAtlasId;
  compassDir: CompassDirection8;
  animState: PlayerAnimationState | string;
  timeSec: number;
  animProgress?: number;
  isDead?: boolean;
  deathProgress?: number;
  hitFlash?: boolean;
  isCrouching?: boolean;
  isDodging?: boolean;
  drawShadow?: boolean;
  scaleMultiplier?: number;
  isPlayer?: boolean;
  isZombie?: boolean;
  zombieArchetype?: string;
  hpRatio?: number;
  lodLow?: boolean;
  staggerTimer?: number;
  screamTimer?: number;
  customPalette?: SpriteGenCustomPalette;
}

const CUSTOM_SHEET_CACHE = new Map<string, HTMLCanvasElement>();
const MAX_CUSTOM_SHEETS = 32;

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return null;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0.0001) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max > 0.0001 ? d / max : 0;
  return [h, s, max];
}

function recolorPixel(
  lum: number,
  targetRgb: [number, number, number],
  baseLum: number
): [number, number, number] {
  const ratio = Math.max(0.32, Math.min(1.68, lum / Math.max(0.08, baseLum)));
  const nr = Math.min(255, Math.max(14, Math.round(targetRgb[0] * ratio)));
  const ng = Math.min(255, Math.max(14, Math.round(targetRgb[1] * ratio)));
  const nb = Math.min(255, Math.max(14, Math.round(targetRgb[2] * ratio)));
  return [nr, ng, nb];
}

function isNonDefaultWeaponCode(code?: string): boolean {
  if (!code) return false;
  const c = code.toLowerCase();
  return !c.includes('parang') && !c.includes('pisau');
}

// Recolors base survivor atlas clusters on a cached canvas so live customization preserves sprite-gen shading.
function getCustomizedSurvivorSheet(
  atlasId: SpriteAtlasId,
  image: HTMLImageElement,
  manifest: SpriteGenManifest,
  custom: SpriteGenCustomPalette
): HTMLImageElement | HTMLCanvasElement {
  if (typeof document === 'undefined') return image;
  const isBaseMale = atlasId === 'survivor_male';
  const isBaseFemale = atlasId === 'survivor_female';
  if (!isBaseMale && !isBaseFemale) return image;

  const noJacket = custom.jacketStyle === 'Tanpa Jaket';
  const outerHex = (noJacket ? custom.shirtColor || '' : custom.jacketColor || custom.shirtColor || '').toLowerCase();
  const shirtHex = (custom.shirtColor || '').toLowerCase();
  const pantsHex = (custom.pantsColor || '').toLowerCase();
  const shoesHex = (custom.shoesColor || '').toLowerCase();
  const packHex = (custom.backpackColor || '').toLowerCase();
  const hidePack = custom.backpackStyle === 'Tanpa Tas';
  const hairHex = (custom.hairColor || '').toLowerCase();
  const skinHex = (custom.skinColor || '').toLowerCase();
  const hideBlade = isNonDefaultWeaponCode(custom.equippedWeaponCode);

  const cacheKey = [
    atlasId,
    outerHex,
    shirtHex,
    pantsHex,
    shoesHex,
    packHex,
    hidePack ? 'np' : 'p',
    hairHex,
    skinHex,
    hideBlade ? 'nb' : 'b',
  ].join('|');
  const cached = CUSTOM_SHEET_CACHE.get(cacheKey);
  if (cached) return cached;

  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  if (!w || !h) return image;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const cctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!cctx) return image;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(image, 0, 0);

  const imgData = cctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const cellW = manifest.cell?.width || 72;
  const cellH = manifest.cell?.height || 72;

  const outerRgb = outerHex && outerHex !== '#8c2d23' ? parseHexToRgb(outerHex) : null;
  const shirtRgb = shirtHex ? parseHexToRgb(shirtHex) : null;
  const pantsRgb = pantsHex ? parseHexToRgb(pantsHex) : null;
  const shoesRgb = shoesHex && shoesHex !== '#18181b' && shoesHex !== '#1c1917' ? parseHexToRgb(shoesHex) : null;
  const packRgb = packHex ? parseHexToRgb(packHex) : null;
  const hairRgb = hairHex && hairHex !== '#111111' && hairHex !== '#1c1917' ? parseHexToRgb(hairHex) : null;
  const skinRgb = skinHex && skinHex !== '#c68642' ? parseHexToRgb(skinHex) : null;

  const shootRowIdx = manifest.animation?.rows?.shoot?.row ?? 8;
  const deathRowIdx = manifest.animation?.rows?.death?.row ?? 6;
  const upWalkRowIdx = manifest.animation?.rows?.up_walk?.row ?? 3;
  const upIdleRowIdx = manifest.animation?.rows?.up_idle?.row ?? 7;
  const clearedMask = hideBlade || hidePack ? new Uint8Array(w * h) : null;

  for (let y = 0; y < h; y++) {
    const rowIdx = Math.floor(y / cellH);
    const ly = (y % cellH) / cellH;
    const isBackRow = rowIdx === upWalkRowIdx || rowIdx === upIdleRowIdx;
    const isDeathRow = rowIdx === deathRowIdx;
    const isShootRow = rowIdx === shootRowIdx;

    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = d[i + 3];
      if (a < 128) continue;

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lx = (x % cellW) / cellW;
      const [hh, s, v] = rgbToHsv(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // Recolor interior hair and boot pixels before the dark-outline guard, keeping 1px exterior silhouettes black.
      const hasOpaqueNeighbors =
        x > 0 &&
        x < w - 1 &&
        y > 0 &&
        y < h - 1 &&
        d[i - 1] >= 128 &&
        d[i + 7] >= 128 &&
        d[( (y - 1) * w + x ) * 4 + 3] >= 128 &&
        d[( (y + 1) * w + x ) * 4 + 3] >= 128;

      if (
        hairRgb &&
        !isDeathRow &&
        ly >= 0.06 &&
        ly <= 0.23 &&
        lx >= 0.32 &&
        lx <= 0.68 &&
        hasOpaqueNeighbors &&
        v >= 0.03 &&
        v <= 0.44 &&
        (s < 0.34 || (isBaseFemale && hh >= 175 && hh <= 260))
      ) {
        const [nr, ng, nb] = recolorPixel(Math.max(0.11, lum), hairRgb, 0.16);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      if (
        shoesRgb &&
        !isDeathRow &&
        ly >= 0.74 &&
        ly <= 0.94 &&
        hasOpaqueNeighbors &&
        v >= 0.04 &&
        v <= 0.55 &&
        (isBaseFemale ? hh <= 55 || s < 0.25 : s < 0.26)
      ) {
        const [nr, ng, nb] = recolorPixel(Math.max(0.12, lum), shoesRgb, 0.2);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      // Preserve 1px black outlines so sprite silhouettes stay crisp.
      if (r < 26 && g < 26 && b < 26) continue;

      if (
        hideBlade &&
        !isBackRow &&
        !isDeathRow &&
        !isShootRow &&
        ly >= 0.54 &&
        ly <= 0.78 &&
        lx >= 0.56 &&
        lx <= 0.78 &&
        s < 0.17 &&
        v > 0.42
      ) {
        d[i + 3] = 0;
        if (clearedMask) clearedMask[y * w + x] = 1;
        continue;
      }

      // Face and hand skin spans hue 12.5..36 in head/hand boxes without touching the side backpack (lx <= 0.42).
      const isFaceZone = ly >= 0.12 && ly <= 0.29 && lx >= 0.43 && lx <= 0.65;
      const isHandZone =
        ly >= 0.49 &&
        ly <= 0.62 &&
        ((lx >= 0.32 && lx <= 0.46) || (lx >= 0.59 && lx <= 0.73));
      if (
        skinRgb &&
        !isDeathRow &&
        (isFaceZone || isHandZone) &&
        s > 0.28 &&
        v > 0.2 &&
        hh >= 12.5 &&
        hh <= 37
      ) {
        const [nr, ng, nb] = recolorPixel(lum, skinRgb, 0.44);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      // Backpack pixels occupy hue 25..54 on the left back edge (or center on north-facing rows).
      const isBackpackPixel =
        !isDeathRow &&
        ly >= 0.21 &&
        ly <= 0.56 &&
        (isBackRow || lx <= 0.45) &&
        s > 0.26 &&
        v > 0.2 &&
        hh >= 25 &&
        hh <= 54;

      if (isBackpackPixel) {
        if (hidePack && !isBackRow && lx <= 0.42) {
          d[i + 3] = 0;
          if (clearedMask) clearedMask[y * w + x] = 1;
          continue;
        }
        if (hidePack && isBackRow && (outerRgb || shirtRgb)) {
          const [nr, ng, nb] = recolorPixel(lum, (outerRgb || shirtRgb)!, 0.44);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
          continue;
        }
        if (packRgb) {
          const [nr, ng, nb] = recolorPixel(lum, packRgb, 0.45);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
          continue;
        }
      }

      if (
        !isDeathRow &&
        ly >= 0.23 &&
        ly <= 0.64 &&
        s > 0.34 &&
        v > 0.17 &&
        (hh <= 12.8 || hh >= 340)
      ) {
        const target = outerRgb || shirtRgb;
        if (target) {
          const [nr, ng, nb] = recolorPixel(lum, target, 0.34);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
          continue;
        }
      }

      // Open-lapel center undershirt strip responds independently to shirtColor on both male and female atlases.
      if (
        shirtRgb &&
        !isBackRow &&
        !isDeathRow &&
        ly >= 0.28 &&
        ly <= 0.52 &&
        lx >= 0.47 &&
        lx <= 0.62 &&
        v >= 0.14 &&
        v <= 0.65 &&
        (s < 0.28 || (isBaseFemale && hh >= 175 && hh <= 258))
      ) {
        const [nr, ng, nb] = recolorPixel(lum, shirtRgb, 0.34);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      if (pantsRgb && !isDeathRow && ly >= 0.5 && ly <= 0.84 && s > 0.12 && v > 0.1) {
        const isPantsHue = isBaseMale ? hh >= 56 && hh <= 165 : hh >= 168 && hh <= 258;
        if (isPantsHue) {
          const [nr, ng, nb] = recolorPixel(lum, pantsRgb, 0.23);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
        }
      }
    }
  }

  // Strip orphaned dark outline pixels next to cleared blade or hidden backpack regions.
  if (clearedMask) {
    for (let y = 1; y < h - 1; y++) {
      const ly = (y % cellH) / cellH;
      const inBladeY = ly >= 0.54 && ly <= 0.78;
      const inPackY = hidePack && ly >= 0.2 && ly <= 0.62;
      if (!inBladeY && !inPackY) continue;
      for (let x = 1; x < w - 1; x++) {
        const lx = (x % cellW) / cellW;
        const inBladeX = inBladeY && lx >= 0.53 && lx <= 0.74;
        const inPackX = inPackY && lx >= 0.2 && lx <= 0.42;
        if (!inBladeX && !inPackX) continue;
        const idx = y * w + x;
        const i = idx * 4;
        if (d[i + 3] < 128) continue;
        if (d[i] < 38 && d[i + 1] < 38 && d[i + 2] < 38) {
          if (
            clearedMask[idx - 1] ||
            clearedMask[idx + 1] ||
            clearedMask[idx - w] ||
            clearedMask[idx + w]
          ) {
            d[i + 3] = 0;
          }
        }
      }
    }
  }

  cctx.putImageData(imgData, 0, 0);

  if (CUSTOM_SHEET_CACHE.size >= MAX_CUSTOM_SHEETS) {
    const oldestKey = CUSTOM_SHEET_CACHE.keys().next().value;
    if (oldestKey) CUSTOM_SHEET_CACHE.delete(oldestKey);
  }
  CUSTOM_SHEET_CACHE.set(cacheKey, canvas);
  return canvas;
}

// Draws pixel-aligned hair styles, facial details, headgear, outfit accents, armor, and pack patches onto the HD sprite.
function drawSpriteGenCosmeticOverlays(
  ctx: CanvasRenderingContext2D,
  custom: SpriteGenCustomPalette,
  dx: number,
  dy: number,
  drawW: number,
  drawH: number,
  stateKey: string,
  frameIdx: number
): void {
  if (stateKey === 'death' || stateKey === 'dodge') return;
  const isBack = stateKey === 'up_walk' || stateKey === 'up_idle';
  const u = Math.max(0.65, drawH / 58);
  const bob = stateKey === 'walk' || stateKey === 'run' ? Math.sin((frameIdx / 8) * Math.PI * 2) * 0.8 * u : 0;
  const headCx = dx + drawW * 0.52;
  const headTopY = dy + drawH * 0.13 + bob;

  const px = (ox: number, oy: number, rw: number, rh: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(
      Math.round(headCx + ox * u),
      Math.round(headTopY + oy * u),
      Math.max(1, Math.round(rw * u)),
      Math.max(1, Math.round(rh * u))
    );
  };

  const hairCol = custom.hairColor || '#1c1917';
  const hairStyle = custom.hairStyle || 'Cepak Taktis';
  const accessory = custom.accessory || 'Tanpa Aksesori';
  const faceStyle = custom.faceStyle || 'Tegas';
  const armorCosmetic = custom.armorStyle || 'Otomatis';

  if (accessory !== 'Topi Rimba') {
    if (hairStyle === 'Mohawk') {
      px(-1.6, -5.2, 3.2, 5.4, '#090c0a');
      px(-1.0, -4.6, 2.0, 4.4, hairCol);
    } else if (hairStyle === 'Pendek Rapi') {
      px(-4.4, -2.0, 8.8, 2.2, '#090c0a');
      px(-3.8, -1.5, 7.6, 1.4, hairCol);
      if (!isBack) px(1.0, -0.4, 3.2, 1.4, hairCol);
    } else if (hairStyle === 'Kuncir Lapangan') {
      const tx = isBack ? -1.4 : -6.6;
      px(tx - 0.6, 1.2, 3.2, 7.0, '#090c0a');
      px(tx, 1.8, 2.0, 5.8, hairCol);
    } else if (hairStyle === 'Gondrong Liar') {
      px(-6.0, 0.2, 2.5, 8.0, '#090c0a');
      px(-5.4, 0.8, 1.5, 6.8, hairCol);
      px(3.5, 0.2, 2.5, 8.0, '#090c0a');
      px(4.0, 0.8, 1.5, 6.8, hairCol);
    } else if (hairStyle === 'Ikal Tropis') {
      px(-5.4, -3.4, 10.8, 3.8, '#090c0a');
      px(-4.7, -2.7, 9.4, 2.6, hairCol);
    }
  }

  if (!isBack) {
    if (faceStyle === 'Berewok') {
      px(-2.2, 4.8, 6.0, 2.6, '#090c0a');
      px(-1.6, 5.2, 4.8, 1.8, hairCol);
    } else if (faceStyle === 'Bekas Luka') {
      px(1.6, 2.2, 1.1, 2.8, '#b91c1c');
      px(2.4, 3.8, 1.0, 1.5, '#dc2626');
    }
  }

  if (accessory === 'Topi Rimba') {
    px(-7.4, -0.8, 14.8, 2.6, '#090c0a');
    px(-5.0, -4.4, 10.0, 4.2, '#090c0a');
    px(-4.3, -3.7, 8.6, 3.2, '#4d5d3f');
    px(-6.6, -0.2, 13.2, 1.4, '#5e704d');
  } else if (accessory === 'Slayer Merah') {
    px(-5.2, 0.2, 10.4, 2.2, '#090c0a');
    px(-4.6, 0.6, 9.2, 1.3, '#dc2626');
    if (!isBack) px(-6.4, 1.4, 2.2, 3.4, '#b91c1c');
  }

  if (!isBack) {
    if (accessory === 'Kacamata Taktis') {
      ctx.save();
      ctx.fillStyle = '#090c0a';
      ctx.beginPath();
      ctx.roundRect(headCx - 2.2 * u, headTopY + 1.6 * u, 7.2 * u, 2.2 * u, 0.7 * u);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(headCx - 1.5 * u, headTopY + 2.0 * u, 2.4 * u, 1.3 * u, 0.4 * u);
      ctx.roundRect(headCx + 1.9 * u, headTopY + 2.0 * u, 2.4 * u, 1.3 * u, 0.4 * u);
      ctx.fill();
      ctx.restore();
    } else if (accessory === 'Masker Medis') {
      ctx.save();
      ctx.fillStyle = '#090c0a';
      ctx.beginPath();
      ctx.roundRect(headCx - 2.0 * u, headTopY + 3.6 * u, 6.2 * u, 3.0 * u, 0.9 * u);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(headCx - 1.4 * u, headTopY + 4.0 * u, 5.0 * u, 2.1 * u, 0.7 * u);
      ctx.fill();
      ctx.restore();
    } else if (accessory === 'Topeng Gas') {
      ctx.save();
      ctx.fillStyle = '#090c0a';
      ctx.beginPath();
      ctx.roundRect(headCx - 3.0 * u, headTopY + 1.6 * u, 8.2 * u, 6.0 * u, 1.4 * u);
      ctx.fill();
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.roundRect(headCx - 2.3 * u, headTopY + 2.2 * u, 6.8 * u, 4.7 * u, 1.2 * u);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(headCx - 0.5 * u, headTopY + 3.3 * u, 1.1 * u, 0, Math.PI * 2);
      ctx.arc(headCx + 2.8 * u, headTopY + 3.3 * u, 1.1 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (!isBack) {
    if (custom.topStyle === 'Seragam Medis') {
      px(-1.2, 10.2, 3.4, 3.4, '#f8fafc');
      px(-0.1, 10.6, 1.2, 2.6, '#dc2626');
      px(-0.8, 11.3, 2.6, 1.2, '#dc2626');
    } else if (custom.topStyle === 'Kemeja Flanel') {
      px(-0.8, 9.8, 2.8, 0.9, '#090c0a');
      px(-0.8, 12.6, 2.8, 0.9, '#090c0a');
      px(-0.8, 15.4, 2.8, 0.9, '#090c0a');
    }

    if (custom.jacketStyle === 'Rompi Utilitas') {
      px(-4.4, 15.2, 2.6, 2.4, '#090c0a');
      px(-3.9, 15.6, 1.6, 1.6, '#57534e');
      px(2.6, 15.2, 2.6, 2.4, '#090c0a');
      px(3.1, 15.6, 1.6, 1.6, '#57534e');
    } else if (custom.jacketStyle === 'Jaket Kulit') {
      px(-3.2, 8.2, 1.8, 3.4, '#cbd5e1');
      px(2.4, 8.2, 1.8, 3.4, '#cbd5e1');
    }
  }

  const showVest = armorCosmetic === 'Rompi Taktis' || (armorCosmetic === 'Otomatis' && Boolean(custom.hasArmor));
  const showShoulders = showVest || armorCosmetic === 'Pelindung Bahu';
  if (showShoulders) {
    px(-7.6, 8.4, 3.8, 3.2, '#090c0a');
    px(-7.0, 9.0, 2.6, 2.0, '#475569');
    px(4.2, 8.4, 3.8, 3.2, '#090c0a');
    px(4.8, 9.0, 2.6, 2.0, '#475569');
  }
  if (showVest && !isBack) {
    px(-4.2, 9.8, 8.8, 8.2, '#090c0a');
    px(-3.4, 10.6, 7.2, 6.6, '#334155');
    px(-2.6, 12.4, 5.6, 1.0, '#1e293b');
    px(-2.6, 14.8, 5.6, 1.0, '#1e293b');
  }

  if (custom.backpackStyle === 'Tas Medis') {
    const mx = isBack ? -2.0 : -10.2;
    const my = isBack ? 11.2 : 10.6;
    px(mx - 0.5, my - 0.5, 4.6, 4.6, '#090c0a');
    px(mx, my, 3.6, 3.6, '#f8fafc');
    px(mx + 1.2, my + 0.4, 1.2, 2.8, '#dc2626');
    px(mx + 0.4, my + 1.2, 2.8, 1.2, '#dc2626');
  } else if (custom.backpackStyle === 'Ransel Taktis') {
    const rx = isBack ? -3.6 : -10.2;
    px(rx, 8.6, isBack ? 7.2 : 4.2, 1.8, '#090c0a');
    px(rx + 0.5, 9.0, isBack ? 6.2 : 3.2, 1.0, '#a16207');
  }
}

function drawSpriteGenWeaponOverlay(
  ctx: CanvasRenderingContext2D,
  weaponCode: string,
  dx: number,
  dy: number,
  drawW: number,
  drawH: number,
  stateKey: string,
  frameIdx: number,
  animProgress?: number
): void {
  if (!isNonDefaultWeaponCode(weaponCode)) return;
  if (stateKey === 'death' || stateKey === 'up_walk' || stateKey === 'up_idle' || stateKey === 'dodge') return;

  const wep = weaponCode.toLowerCase();
  const isShooting = stateKey === 'shoot';
  const isAttacking = stateKey === 'attack';
  // Attack row already renders the baked melee slash blade on default/blunt melee sheets — avoid double-overlay!
  const isMeleeWeapon =
    !wep.includes('pistol') &&
    !wep.includes('smg') &&
    !wep.includes('shotgun') &&
    !wep.includes('sniper') &&
    !wep.includes('plasma') &&
    !wep.includes('senapan') &&
    !wep.includes('rifle') &&
    !wep.includes('busur');
  if (isAttacking && isMeleeWeapon) return;
  // Row 8 (shoot) already includes a drawn handgun and muzzle flash in the base atlas.
  if (isShooting && (wep.includes('pistol') || wep.includes('smg'))) return;

  const u = Math.max(0.65, drawH / 58);
  const bob = stateKey === 'walk' || stateKey === 'run' ? Math.sin((frameIdx / 8) * Math.PI * 2) * 1.0 * u : 0;

  const hx = dx + drawW * (isShooting ? 0.56 : 0.53);
  const hy = dy + drawH * (isShooting ? 0.39 : 0.54) + bob;

  const rect = (ox: number, oy: number, rw: number, rh: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(hx + ox * u), Math.round(hy + oy * u), Math.max(1, Math.round(rw * u)), Math.max(1, Math.round(rh * u)));
  };

  if (wep.includes('pistol')) {
    rect(-0.8, -1.2, 6.2, 2.8, '#090c0a');
    rect(-0.2, 0.4, 2.0, 2.8, '#090c0a');
    rect(0.2, 0.6, 1.3, 2.0, '#27272a');
    rect(0, -0.7, 4.8, 0.9, '#94a3b8');
    rect(0, 0.2, 4.8, 0.8, '#334155');
    return;
  }

  if (wep.includes('smg')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -1.5 : 0;
    rect(-3 + rec, -1.5, 11, 3.5, '#090c0a');
    rect(-2.5 + rec, -1, 10, 2.2, '#334155');
    rect(1 + rec, -1.2, 6, 1, '#94a3b8');
    rect(3 + rec, 1.2, 1.8, 3.5, '#1e293b');
    rect(1 + rec, -2.2, 1.8, 1, '#ef4444');
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(8.5 + rec, -1.8, 3.5, 2.4, '#fef08a');
      rect(11 + rec, -1.2, 2.5, 1.4, '#f97316');
    }
    return;
  }

  if (wep.includes('shotgun')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -2 : 0;
    rect(-4 + rec, -1.4, 14.5, 3.4, '#090c0a');
    rect(-3.5 + rec, 0, 4, 2, '#78350f');
    rect(0 + rec, -1, 10, 1.4, '#475569');
    rect(3 + rec, 0.2, 4.5, 1.5, '#92400e');
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(10.5 + rec, -2.8, 4.5, 4.6, '#f97316');
      rect(10.5 + rec, -1.6, 3, 2.2, '#fef08a');
    }
    return;
  }

  if (wep.includes('sniper')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -2.2 : 0;
    rect(-5 + rec, -1.4, 19, 3.2, '#090c0a');
    rect(-4.5 + rec, 0, 5, 1.8, '#3f3f46');
    rect(0 + rec, -1, 13.5, 1.3, '#64748b');
    rect(1 + rec, -2.8, 4.5, 1.5, '#090c0a');
    rect(1.5 + rec, -2.4, 3.5, 0.9, '#cbd5e1');
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(14.5 + rec, -2.2, 5.5, 3, '#fef08a');
      rect(18 + rec, -1.5, 3, 1.8, '#f97316');
    }
    return;
  }

  if (wep.includes('plasma')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -1.6 : 0;
    rect(-4 + rec, -1.8, 15, 4, '#090c0a');
    rect(-3.2 + rec, -1.2, 13.5, 2.8, '#1e293b');
    rect(1 + rec, -0.8, 7, 1.2, '#38bdf8');
    rect(2.5 + rec, -0.6, 3, 0.8, '#e0f2fe');
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(11.5 + rec, -2.2, 5, 3, '#38bdf8');
      rect(12 + rec, -1.3, 3.5, 1.4, '#e0f2fe');
    }
    return;
  }

  if (wep.includes('senapan') || wep.includes('rifle')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -1.8 : 0;
    rect(-4 + rec, -1.5, 15, 3.4, '#090c0a');
    rect(-3.5 + rec, 0, 4, 2, wep.includes('ss2') ? '#27272a' : '#78350f');
    rect(0 + rec, -1, 10.5, 1.6, '#475569');
    if (wep.includes('ss2') || wep.includes('serbu')) {
      rect(2.5 + rec, 1, 1.8, 3, '#18181b');
    }
    rect(1.5 + rec, -2.2, 3, 1, '#94a3b8');
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(11 + rec, -2, 4, 2.8, '#fef08a');
      rect(14 + rec, -1.3, 2.5, 1.5, '#f97316');
    }
    return;
  }

  if (wep.includes('busur')) {
    ctx.save();
    ctx.strokeStyle = '#090c0a';
    ctx.lineWidth = Math.max(2, 2.2 * u);
    ctx.beginPath();
    ctx.arc(hx + 1.5 * u, hy, 5.5 * u, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(1.2, 1.3 * u);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(0.8, 0.8 * u);
    ctx.beginPath();
    ctx.moveTo(hx + 3.5 * u, hy - 5 * u);
    ctx.lineTo(hx + 3.5 * u, hy + 5 * u);
    ctx.stroke();
    rect(2.5, -0.5, 7, 1, '#d6d3d1');
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(hx, hy);
  const swingAngle = isAttacking ? -0.9 + (animProgress ?? frameIdx / 4) * 2.1 : -0.42;
  ctx.rotate(swingAngle);
  if (wep.includes('katana')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-2 * u, -1.2 * u, 16 * u, 2.4 * u);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-1.5 * u, -0.7 * u, 3.5 * u, 1.4 * u);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(2 * u, -1.4 * u, 1.2 * u, 2.8 * u);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(3.2 * u, -0.7 * u, 10.5 * u, 1.2 * u);
  } else if (wep.includes('tombak')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-5 * u, -1 * u, 21 * u, 2 * u);
    ctx.fillStyle = wep.includes('besi') ? '#64748b' : '#a16207';
    ctx.fillRect(-4.5 * u, -0.6 * u, 16 * u, 1.2 * u);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(11.5 * u, -1.1 * u, 4 * u, 2.2 * u);
  } else if (wep.includes('palu')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-2 * u, -1 * u, 12 * u, 2 * u);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1.5 * u, -0.6 * u, 9.5 * u, 1.2 * u);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(7.5 * u, -3.2 * u, 3.8 * u, 6.4 * u);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(8 * u, -2.6 * u, 1.6 * u, 5.2 * u);
  } else if (wep.includes('kapak')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-1.5 * u, -0.9 * u, 11 * u, 1.8 * u);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1 * u, -0.5 * u, 9 * u, 1 * u);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(6.5 * u, -0.5 * u, 3.5 * u, 3.4 * u);
  }
  ctx.restore();
}

function drawSpriteGenActionOverlay(
  ctx: CanvasRenderingContext2D,
  animState: string,
  dx: number,
  dy: number,
  drawW: number,
  drawH: number,
  animProgress: number,
  timeSec: number,
  stateKey: string
): void {
  if (stateKey === 'death' || stateKey === 'dodge') return;
  const norm = String(animState || '').trim().toLowerCase();
  const u = Math.max(0.65, drawH / 58);
  const hx = dx + drawW * 0.56;
  const hy = dy + drawH * 0.52;
  const p = Math.max(0, Math.min(1, animProgress));

  if (norm === 'chopping' || norm === 'mining' || norm === 'building' || norm === 'repairing') {
    // Swinging working tool (Axe / Pickaxe / Carpenter Hammer) synchronized with interact cadence!
    const swing = -1.15 + Math.sin(p * Math.PI) * 2.15;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(swing);
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-1.5 * u, -1.1 * u, 11.5 * u, 2.2 * u);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1 * u, -0.6 * u, 9.5 * u, 1.2 * u);
    if (norm === 'chopping') {
      // Woodcutter Axe head
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(6.5 * u, -1.2 * u, 4.4 * u, 4.4 * u);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(7.1 * u, -0.6 * u, 3.2 * u, 3.2 * u);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(9.2 * u, -0.4 * u, 1.1 * u, 2.8 * u);
    } else if (norm === 'mining') {
      // Twin-pointed Mining Pickaxe head
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(7.0 * u, -4.6 * u, 3.2 * u, 9.2 * u);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(7.6 * u, -4.0 * u, 2.0 * u, 8.0 * u);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(8.4 * u, -4.0 * u, 1.0 * u, 2.2 * u);
    } else {
      // Heavy Construction / Repair Hammer + golden impact spark at peak strike
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(6.8 * u, -3.4 * u, 4.0 * u, 6.8 * u);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(7.4 * u, -2.8 * u, 2.8 * u, 5.6 * u);
      if (p > 0.42 && p < 0.72) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(10.5 * u, -1.5 * u, 3.2 * u, 3.0 * u);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(11.3 * u, -0.7 * u, 1.5 * u, 1.4 * u);
      }
    }
    ctx.restore();
    return;
  }

  if (norm === 'reloading') {
    // Magazine swap slide motion + crisp brass chamber flash
    const drop = Math.sin(p * Math.PI) * 5.2 * u;
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(Math.round(hx + 2 * u), Math.round(hy + drop), Math.max(2, Math.round(2.4 * u)), Math.max(3, Math.round(4.6 * u)));
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(hx + 2.4 * u), Math.round(hy + 0.5 * u + drop), Math.max(1, Math.round(1.6 * u)), Math.max(2, Math.round(3.4 * u)));
    if (p > 0.72) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(hx + 4 * u), Math.round(hy - 3 * u), Math.max(2, Math.round(2.6 * u)), Math.max(1, Math.round(1.4 * u)));
    }
    return;
  }

  if (norm === 'healing' || norm === 'eating' || norm === 'drinking') {
    const floatY = -Math.sin(p * Math.PI) * 4.5 * u;
    const cx = Math.round(dx + drawW * 0.64);
    const cy = Math.round(dy + drawH * 0.34 + floatY);
    if (norm === 'healing') {
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(cx - Math.round(2.6 * u), cy - Math.round(2.6 * u), Math.max(4, Math.round(5.2 * u)), Math.max(4, Math.round(5.2 * u)));
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx - Math.round(0.8 * u), cy - Math.round(2.1 * u), Math.max(1, Math.round(1.6 * u)), Math.max(3, Math.round(4.2 * u)));
      ctx.fillRect(cx - Math.round(2.1 * u), cy - Math.round(0.8 * u), Math.max(3, Math.round(4.2 * u)), Math.max(1, Math.round(1.6 * u)));
    } else if (norm === 'drinking') {
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(cx - Math.round(1.5 * u), cy - Math.round(2 * u), Math.max(3, Math.round(3 * u)), Math.max(4, Math.round(4.5 * u)));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - Math.round(1 * u), cy - Math.round(1.2 * u), Math.max(2, Math.round(2 * u)), Math.max(3, Math.round(3.2 * u)));
    } else {
      ctx.fillStyle = '#090c0a';
      ctx.fillRect(cx - Math.round(1.8 * u), cy - Math.round(1.5 * u), Math.max(3, Math.round(3.6 * u)), Math.max(3, Math.round(3 * u)));
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - Math.round(1.2 * u), cy - Math.round(0.9 * u), Math.max(2, Math.round(2.4 * u)), Math.max(2, Math.round(1.8 * u)));
    }
    return;
  }

  if (norm === 'looting' || norm === 'picking up item' || norm === 'opening door' || norm === 'gathering') {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 18);
    if (pulse > 0.35) {
      const gx = Math.round(hx + 4 * u);
      const gy = Math.round(hy + 1 * u);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(gx - 1, gy, 3, 1);
      ctx.fillRect(gx, gy - 1, 1, 3);
    }
  }
}

// Renders an entity from its sprite-gen atlas; returns false until loaded so callers fall back to procedural rendering.
export function drawSpriteGenEntity(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  zoom: number,
  opts: DrawSpriteAtlasOptions
): boolean {
  const primary = requestSpriteAtlas(opts.atlasId);
  let readyEntry = primary && primary.status === 'ready' ? primary : null;

  // Fallback from variant to base atlas while variant is still loading or unavailable
  if (!readyEntry && opts.atlasId.includes('_')) {
    const parts = opts.atlasId.split('_');
    if (parts.length >= 3) {
      const baseId = `${parts[0]}_${parts[1]}` as SpriteAtlasId;
      if (baseId in SPRITE_ATLAS_REGISTRY) {
        const base = requestSpriteAtlas(baseId);
        if (base && base.status === 'ready') {
          readyEntry = base;
        }
      }
    }
  }

  if (!readyEntry || !readyEntry.manifest || !readyEntry.image) {
    return false;
  }

  const { manifest, image, spec } = readyEntry;
  const sourceImage =
    opts.customPalette && (opts.atlasId === 'survivor_male' || opts.atlasId === 'survivor_female')
      ? getCustomizedSurvivorSheet(opts.atlasId, image, manifest, opts.customPalette)
      : image;
  const rows = manifest.frame_layout.rows;
  const resolved = resolveSpriteGenStateName(opts.animState, rows, opts.isDead, opts.compassDir, {
    isZombie: opts.isZombie,
    zombieArchetype: opts.zombieArchetype,
    hpRatio: opts.hpRatio,
  });
  const frames = rows[resolved.stateKey];
  if (!frames || frames.length === 0) return false;

  const rowMeta = manifest.animation?.rows?.[resolved.stateKey];
  const isAimingState = String(opts.animState || '').trim().toLowerCase() === 'aiming';
  const oneShotProgress = opts.isDead
    ? opts.deathProgress ?? 1
    : isAimingState
    ? 0
    : resolved.isOneShot
    ? opts.animProgress
    : undefined;

  // Distance-based LOD: distant entities quantize animation time to 6 Hz to save updates
  const sampledTimeSec = opts.lodLow ? Math.floor(opts.timeSec * 6) / 6 : opts.timeSec;
  let frameIdx = selectSpriteGenFrameIndex(
    frames.length,
    rowMeta,
    sampledTimeSec,
    resolved.speedMultiplier,
    resolved.isOneShot,
    oneShotProgress
  );
  if (resolved.reversePlayback && frames.length > 1) {
    frameIdx = frames.length - 1 - frameIdx;
  }
  const rect = frames[frameIdx] || frames[0];
  if (!rect || rect.w <= 0 || rect.h <= 0) return false;

  const safeMarginY = manifest.cell?.safe_margin_y ?? Math.round(rect.h * 0.09);
  const visibleHeightFraction = Math.max(0.55, (rect.h - safeMarginY * 2) / rect.h);
  const scaleMult = opts.scaleMultiplier ?? 1;
  const targetH = spec.targetLogicalHeight * zoom * scaleMult;
  const drawH = Math.max(12, Math.round(targetH / visibleHeightFraction));
  const drawW = Math.max(12, Math.round((rect.w / rect.h) * drawH));
  const footOffsetFromBottom = Math.round((safeMarginY / rect.h) * drawH);

  const flipX = shouldFlipAtlasHorizontal(opts.compassDir, spec.facesRightByDefault !== false);
  const crouchSquash = opts.isCrouching && !opts.isDead ? 0.86 : 1.0;

  // Archetype & state-specific 12-principle animation kinematics (anticipation, follow-through, weight & momentum!)
  const arch = String(opts.zombieArchetype || '').toLowerCase();
  const normAnimRaw = String(opts.animState || 'Idle').trim().toLowerCase();
  const stridePhaseRad = frames.length > 1 ? (frameIdx / frames.length) * Math.PI * 2 : 0;
  const ap = Math.max(0, Math.min(1, opts.animProgress ?? ((opts.timeSec * 2.2) % 1)));
  let skewX = opts.isDodging && !opts.isDead ? (flipX ? -0.22 : 0.22) : 0;
  let extraSquashY = 1.0;
  let stepBouncePx = 0;
  let lungeShiftPx = 0;

  if (!opts.isDead) {
    if (opts.isZombie) {
      const isStaggered = (opts.staggerTimer ?? 0) > 0 || resolved.stateKey === 'hurt';
      const isZAttacking = resolved.stateKey === 'attack' || normAnimRaw.includes('attack');
      const isZScreaming = arch === 'screamer' && (opts.screamTimer ?? 0) > 0;
      if (isStaggered) {
        if (arch === 'sprinter' || arch === 'runner') {
          // Runner loses balance dramatically when struck!
          skewX += Math.sin(opts.timeSec * 38) * 0.19;
          extraSquashY = 0.91;
        } else if (arch === 'tanker' || arch === 'brute') {
          // Heavy brute absorbs blow with low-amplitude rock
          skewX += flipX ? 0.05 : -0.05;
          extraSquashY = 0.97;
        } else {
          skewX += flipX ? 0.12 : -0.12;
          extraSquashY = 0.93;
        }
      } else if (isZScreaming) {
        // Screamer throws head & chest backward during sonic shriek!
        skewX += flipX ? 0.14 : -0.14;
        extraSquashY = 1.05 + Math.sin(opts.timeSec * 28) * 0.03;
      } else if (isZAttacking) {
        // 3-phase zombie attack: anticipation pullback -> forward strike lunge -> follow-through recovery
        const dirSign = flipX ? -1 : 1;
        if (ap < 0.3) {
          const wt = ap / 0.3;
          skewX += -dirSign * wt * (arch === 'tanker' || arch === 'brute' ? 0.14 : 0.1);
          extraSquashY = 1.0 + wt * (arch === 'tanker' || arch === 'brute' ? 0.08 : 0.03);
        } else if (ap < 0.65) {
          const st = Math.sin(((ap - 0.3) / 0.35) * Math.PI);
          skewX += dirSign * st * (arch === 'sprinter' || arch === 'runner' ? 0.2 : 0.14);
          lungeShiftPx = Math.round(dirSign * st * (arch === 'sprinter' || arch === 'runner' ? 3.2 : 2.2) * zoom * scaleMult);
          extraSquashY = 1.0 - st * (arch === 'tanker' || arch === 'brute' ? 0.09 : 0.04);
        } else {
          const rt = 1 - (ap - 0.65) / 0.35;
          skewX += dirSign * rt * 0.06;
        }
      } else if (resolved.isMoving) {
        if (arch === 'walker' || arch === 'shambler') {
          // Asymmetric shambling limp with crooked drag
          const asym = Math.sin(stridePhaseRad) + Math.sin(stridePhaseRad * 2) * 0.32;
          skewX += asym * 0.075;
          stepBouncePx = -Math.round(Math.max(0, Math.sin(stridePhaseRad)) * 0.8 * zoom * scaleMult);
        } else if (arch === 'sprinter' || arch === 'runner') {
          // Aggressive hunched predatory sprint drive
          skewX += flipX ? -0.15 : 0.15;
          stepBouncePx = -Math.round(Math.abs(Math.sin(stridePhaseRad)) * 1.8 * zoom * scaleMult);
        } else if (arch === 'tanker' || arch === 'brute') {
          // Heavy thudding stomp compression with huge perceived weight
          extraSquashY = 1.0 - Math.abs(Math.sin(stridePhaseRad)) * 0.065;
          skewX += Math.sin(stridePhaseRad) * 0.05;
        }
      } else {
        // Alive zombie idle sway / breathing
        skewX += Math.sin(opts.timeSec * 1.9 + footX * 0.07) * 0.03;
        extraSquashY = 1.0 + Math.sin(opts.timeSec * 2.1 + footY * 0.05) * 0.015;
      }
      if (arch === 'toxic') {
        // Abnormal mutated shudder even while shambling/idle
        skewX += Math.sin(opts.timeSec * 16 + footX * 0.1) * 0.042;
      }
    } else {
      // PLAYER & HUMAN NPC KINEMATICS (Idle breathing, Run/Sprint lean, Stopping heel-plant, Turn pivot, Attack lunge, Recoil, Stoop Loot!)
      const dirSign = flipX ? -1 : 1;
      if (normAnimRaw === 'sprinting') {
        skewX += dirSign * 0.13;
        stepBouncePx = -Math.round(Math.abs(Math.sin(stridePhaseRad)) * 1.8 * zoom * scaleMult);
      } else if (resolved.isMoving && resolved.stateKey === 'run') {
        skewX += dirSign * 0.085;
        stepBouncePx = -Math.round(Math.abs(Math.sin(stridePhaseRad)) * 1.3 * zoom * scaleMult);
      } else if (resolved.isMoving) {
        skewX += dirSign * 0.03;
        stepBouncePx = -Math.round(Math.abs(Math.sin(stridePhaseRad)) * 0.85 * zoom * scaleMult);
      } else if (normAnimRaw === 'stopping') {
        // Momentum heel-plant settle transitioning smoothly from Run -> Idle!
        const settle = 1 - ap;
        skewX += -dirSign * settle * 0.09;
        extraSquashY = 1.0 - settle * 0.045;
      } else if (normAnimRaw === 'turningleft' || normAnimRaw === 'turningright') {
        skewX += (normAnimRaw === 'turningleft' ? -1 : 1) * 0.06;
      } else if (normAnimRaw === 'attacking' || normAnimRaw === 'heavyattack') {
        // Anticipation pullback -> crisp melee strike lunge -> follow-through settle
        if (ap < 0.25) {
          const wt = ap / 0.25;
          skewX += -dirSign * wt * 0.11;
        } else if (ap < 0.62) {
          const st = Math.sin(((ap - 0.25) / 0.37) * Math.PI);
          skewX += dirSign * st * 0.15;
          lungeShiftPx = Math.round(dirSign * st * 2.4 * zoom * scaleMult);
          extraSquashY = 1.0 - st * 0.035;
        } else {
          const rt = 1 - (ap - 0.62) / 0.38;
          skewX += dirSign * rt * 0.05;
        }
      } else if (normAnimRaw === 'shooting') {
        // Crisp firearm recoil impulse settling cleanly back to aim stance
        const kick = Math.exp(-ap * 7.5);
        skewX += -dirSign * kick * 0.11;
        lungeShiftPx = -Math.round(dirSign * kick * 1.8 * zoom * scaleMult);
      } else if (
        normAnimRaw === 'looting' ||
        normAnimRaw === 'picking up item' ||
        normAnimRaw === 'interacting' ||
        normAnimRaw === 'opening door'
      ) {
        // Natural stoop/bend forward while picking up items or opening crates!
        const bend = Math.sin(ap * Math.PI);
        skewX += dirSign * bend * 0.12;
        extraSquashY = 1.0 - bend * 0.095;
      } else if (
        normAnimRaw === 'chopping' ||
        normAnimRaw === 'mining' ||
        normAnimRaw === 'building' ||
        normAnimRaw === 'repairing' ||
        normAnimRaw === 'gathering'
      ) {
        // Rhythmic woodcutting / mining / hammering body drive synchronized with tool swing!
        const drive = Math.sin(ap * Math.PI * 2 - 0.6);
        skewX += dirSign * drive * 0.1;
        extraSquashY = 1.0 - Math.max(0, drive) * 0.04;
      } else if (normAnimRaw === 'healing' || normAnimRaw === 'eating' || normAnimRaw === 'drinking') {
        extraSquashY = 0.96 + Math.sin(opts.timeSec * 3.5) * 0.018;
      } else if (normAnimRaw === 'reloading') {
        const rack = ap > 0.72 ? Math.sin(((ap - 0.72) / 0.28) * Math.PI) : 0;
        stepBouncePx = -Math.round(rack * 1.1 * zoom * scaleMult);
      } else if (resolved.stateKey === 'idle') {
        // Alive natural idle breathing rhythm (subtle, zero pixel-art jitter!)
        extraSquashY = 1.0 + Math.sin(opts.timeSec * 2.4 + footX * 0.03) * 0.018;
      }
    }
  }

  const shadowPulse =
    resolved.isMoving && !opts.isDead
      ? 0.94 + 0.12 * Math.abs(Math.cos(stridePhaseRad))
      : 1.0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Crisp 2-pass pixel-art contact shadow oval + player silhouette separation ring (5x faster than ctx.ellipse on low-spec!)
  if (opts.drawShadow !== false && !opts.lodLow) {
    const shScale = (opts.isDead ? 1.25 : 1.0) * shadowPulse;
    const rx = Math.max(3, Math.round(spec.shadowRx * zoom * scaleMult * shScale));
    const ry = Math.max(2, Math.round(spec.shadowRy * zoom * scaleMult * shScale));
    const sx = Math.round(footX + lungeShiftPx * 0.5);
    const sy = Math.round(footY + 0.5 * zoom);
    if (opts.isPlayer && !opts.isDead) {
      // Crisp grounded warm-ivory silhouette separation indicator under player feet
      const prx = rx + Math.max(2, Math.round(2 * zoom));
      const pry = ry + Math.max(1, Math.round(zoom));
      ctx.fillStyle = 'rgba(254, 249, 195, 0.34)';
      ctx.fillRect(sx - prx, sy - pry + 1, prx * 2, Math.max(1, pry * 2 - 2));
      ctx.fillRect(sx - prx + 2, sy - pry, Math.max(2, prx * 2 - 4), pry * 2);
    }
    ctx.fillStyle = 'rgba(6, 9, 8, 0.44)';
    ctx.fillRect(sx - rx, sy - Math.max(1, ry - 1), rx * 2, Math.max(2, (ry - 1) * 2));
    ctx.fillRect(sx - Math.max(2, rx - 2), sy - ry, Math.max(4, (rx - 2) * 2), ry * 2);
  }

  // Toxic Zombie glowing acid vapor pool under feet (cheap batched-style ellipse, skipped on far LOD)
  if (opts.isZombie && !opts.isDead && !opts.lodLow && arch === 'toxic') {
    const toxicPulse = 0.72 + 0.28 * Math.sin(opts.timeSec * 5.2);
    ctx.fillStyle = `rgba(74, 222, 128, ${(0.18 * toxicPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(
      Math.round(footX),
      Math.round(footY + 0.3 * zoom),
      Math.max(4, 8.5 * zoom * toxicPulse),
      Math.max(2, 4.2 * zoom * toxicPulse),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.translate(Math.round(footX + lungeShiftPx), Math.round(footY + stepBouncePx));
  if (skewX !== 0) {
    ctx.transform(1, 0, skewX, 1, 0, 0);
  }
  const finalScaleY = crouchSquash * extraSquashY;
  if (flipX) {
    ctx.scale(-1, finalScaleY);
  } else if (finalScaleY !== 1) {
    ctx.scale(1, finalScaleY);
  }

  const dx = -Math.round(drawW * 0.5);
  const dy = -drawH + footOffsetFromBottom;

  if (opts.hitFlash) {
    const scratch = ensureFlashScratch(rect.w, rect.h);
    if (scratch) {
      const { canvas: sc, ctx: sctx } = scratch;
      sctx.clearRect(0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-over';
      sctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-atop';
      sctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      sctx.fillRect(0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc, 0, 0, rect.w, rect.h, dx, dy, drawW, drawH);
    } else {
      ctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
    }
  } else {
    ctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
  }

  if (!opts.isZombie && opts.customPalette) {
    drawSpriteGenCosmeticOverlays(
      ctx,
      opts.customPalette,
      dx,
      dy,
      drawW,
      drawH,
      resolved.stateKey,
      frameIdx
    );
  }

  const rawNorm = String(opts.animState || '').trim().toLowerCase();
  const isWorkToolAnim =
    rawNorm === 'chopping' || rawNorm === 'mining' || rawNorm === 'building' || rawNorm === 'repairing';

  if (!opts.isZombie && opts.customPalette?.equippedWeaponCode && !isWorkToolAnim) {
    drawSpriteGenWeaponOverlay(
      ctx,
      opts.customPalette.equippedWeaponCode,
      dx,
      dy,
      drawW,
      drawH,
      resolved.stateKey,
      frameIdx,
      opts.animProgress
    );
  }

  if (!opts.isZombie && !opts.isDead) {
    drawSpriteGenActionOverlay(
      ctx,
      String(opts.animState || ''),
      dx,
      dy,
      drawW,
      drawH,
      opts.animProgress ?? ((opts.timeSec * 2.2) % 1),
      opts.timeSec,
      resolved.stateKey
    );
  }

  // Screamer expanding violet acoustic sonic wave rings when shrieking or attacking!
  if (
    opts.isZombie &&
    !opts.isDead &&
    !opts.lodLow &&
    arch === 'screamer' &&
    ((opts.screamTimer ?? 0) > 0 || resolved.stateKey === 'attack')
  ) {
    const wavePhase = (opts.timeSec * 2.8) % 1;
    const headY = dy + drawH * 0.24;
    ctx.strokeStyle = `rgba(192, 132, 252, ${(0.82 * (1 - wavePhase)).toFixed(2)})`;
    ctx.lineWidth = Math.max(1.2, 1.5 * zoom);
    ctx.beginPath();
    ctx.arc(0, headY, (4 + wavePhase * 14) * zoom, 0, Math.PI * 2);
    ctx.stroke();
    const wave2 = (wavePhase + 0.5) % 1;
    ctx.strokeStyle = `rgba(232, 121, 249, ${(0.62 * (1 - wave2)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, headY, (4 + wave2 * 14) * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
  return true;
}
