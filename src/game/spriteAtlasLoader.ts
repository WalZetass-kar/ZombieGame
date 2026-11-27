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

export type SpriteAtlasMode = 'atlas_hd' | 'custom_pixel';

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

const SPRITE_MODE_STORAGE_KEY = 'afterfall_sprite_atlas_mode';
let cachedSpriteMode: SpriteAtlasMode | null = null;

export function getSpriteAtlasMode(): SpriteAtlasMode {
  if (cachedSpriteMode) return cachedSpriteMode;
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SPRITE_MODE_STORAGE_KEY);
      if (saved === 'atlas_hd' || saved === 'custom_pixel') {
        cachedSpriteMode = saved;
        return saved;
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }
  cachedSpriteMode = 'atlas_hd';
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

/**
 * Pure helper: Maps AFTERFALL's gameplay animation states AND 8-way compass direction
 * to canonical `sprite-gen` directional & action rows (`idle`, `walk`, `run`, `up_idle`,
 * `up_walk`, `attack`, `shoot`, `dodge`, `interact`, `hurt`, `death`, `crawl`).
 */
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

/**
 * Pure helper: Picks exact frame index from `sprite-gen` row timing (`durations_ms` / `fps`),
 * or normalized `progress` (0..1) for one-shot actions (attack/death).
 */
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

/**
 * Pure helper: Determines horizontal mirroring for isometric 8-way compass facing.
 */
export function shouldFlipAtlasHorizontal(
  compassDir: CompassDirection8,
  facesRightByDefault = true
): boolean {
  const facingLeft = compassDir === 'W' || compassDir === 'SW' || compassDir === 'NW';
  return facesRightByDefault ? facingLeft : !facingLeft;
}

/**
 * Pure helper: Selects the closest `sprite-gen` atlas ID for any AFTERFALL humanoid/zombie entity.
 */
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
  shirtColor?: string;
  pantsColor?: string;
  backpackColor?: string;
  hairColor?: string;
  skinColor?: string;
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
  isZombie?: boolean;
  zombieArchetype?: string;
  hpRatio?: number;
  lodLow?: boolean;
  customPalette?: SpriteGenCustomPalette;
}

const CUSTOM_SHEET_CACHE = new Map<string, HTMLCanvasElement>();
const MAX_CUSTOM_SHEETS = 24;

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
  baseLum: number,
  blendStrength = 0.92
): [number, number, number] {
  const ratio = Math.max(0.28, Math.min(1.65, lum / Math.max(0.08, baseLum)));
  const nr = Math.min(255, Math.max(12, Math.round(targetRgb[0] * ratio)));
  const ng = Math.min(255, Math.max(12, Math.round(targetRgb[1] * ratio)));
  const nb = Math.min(255, Math.max(12, Math.round(targetRgb[2] * ratio)));
  if (blendStrength >= 0.99) return [nr, ng, nb];
  return [nr, ng, nb];
}

function isNonDefaultWeaponCode(code?: string): boolean {
  if (!code) return false;
  const c = code.toLowerCase();
  return !c.includes('parang') && !c.includes('pisau');
}

/**
 * Generates and caches a live pixel-recolored copy of a base `sprite-gen` HD survivor atlas
 * (preserving 100% of original pixel shading, outlines, and 11-row animations!) so custom
 * jacket/shirt, pants, backpack, hair, and skin colors reflect immediately on the HD sprite,
 * and clears the baked machete blade when holding a Pistol/SMG/Shotgun/Sniper/Katana/etc.
 */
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

  const jacketHex = (custom.jacketColor || custom.shirtColor || '').toLowerCase();
  const pantsHex = (custom.pantsColor || '').toLowerCase();
  const packHex = (custom.backpackColor || '').toLowerCase();
  const hairHex = (custom.hairColor || '').toLowerCase();
  const hideBlade = isNonDefaultWeaponCode(custom.equippedWeaponCode);

  // Skip processing if completely default appearance & default parang
  const isDefaultJacket = !jacketHex || jacketHex === '#8c2d23' || jacketHex === '#323a30';
  const isDefaultPants = !pantsHex || pantsHex === '#252d36' || pantsHex === '#1c2419';
  const isDefaultPack = !packHex || packHex === '#4c3e2c';
  const isDefaultHair = !hairHex || hairHex === '#1c1917' || hairHex === '#111111';
  if (isDefaultJacket && isDefaultPants && isDefaultPack && isDefaultHair && !hideBlade) {
    return image;
  }

  const cacheKey = `${atlasId}|${jacketHex}|${pantsHex}|${packHex}|${hairHex}|${hideBlade ? '1' : '0'}`;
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

  const jacketRgb = !isDefaultJacket ? parseHexToRgb(jacketHex) : null;
  const pantsRgb = !isDefaultPants ? parseHexToRgb(pantsHex) : null;
  const packRgb = !isDefaultPack ? parseHexToRgb(packHex) : null;
  const hairRgb = !isDefaultHair ? parseHexToRgb(hairHex) : null;

  const shootRowIdx = manifest.animation?.rows?.shoot?.row ?? 8;
  const deathRowIdx = manifest.animation?.rows?.death?.row ?? 6;
  const upWalkRowIdx = manifest.animation?.rows?.up_walk?.row ?? 3;
  const upIdleRowIdx = manifest.animation?.rows?.up_idle?.row ?? 7;
  const bladeClearedMask = hideBlade ? new Uint8Array(w * h) : null;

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
      // Preserve crisp dark pixel outlines untouched
      if (r < 28 && g < 28 && b < 28) continue;

      const lx = (x % cellW) / cellW;
      const [hh, s, v] = rgbToHsv(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // 1. Cleanly remove baked machete blade pixels when holding Pistol / SMG / Shotgun / Sniper / Katana / etc.
      if (
        hideBlade &&
        !isBackRow &&
        !isDeathRow &&
        !isShootRow &&
        ly >= 0.55 &&
        ly <= 0.76 &&
        lx >= 0.42 &&
        lx <= 0.72 &&
        s < 0.22 &&
        v > 0.28
      ) {
        d[i + 3] = 0;
        if (bladeClearedMask) bladeClearedMask[y * w + x] = 1;
        continue;
      }

      // 2. Jacket / Outer Shirt (brick-red terracotta band H in [342..12], S > 0.38, torso zone)
      if (
        jacketRgb &&
        !isDeathRow &&
        ly >= 0.23 &&
        ly <= 0.66 &&
        s > 0.38 &&
        v > 0.18 &&
        (hh <= 12.5 || hh >= 342)
      ) {
        const [nr, ng, nb] = recolorPixel(lum, jacketRgb, 0.34);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      // 3. Backpack (warm tan/khaki-ochre band H in [26..50], S > 0.34, back/shoulder zone — NEVER touches face!)
      if (
        packRgb &&
        !isDeathRow &&
        ly >= 0.22 &&
        ly <= 0.61 &&
        (isBackRow || lx <= 0.46) &&
        s > 0.32 &&
        v > 0.22 &&
        hh >= 26 &&
        hh <= 52
      ) {
        const [nr, ng, nb] = recolorPixel(lum, packRgb, 0.45);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
        continue;
      }

      // 4. Pants (olive green on male H in [58..155], denim blue on female H in [170..255], lower half)
      if (pantsRgb && !isDeathRow && ly >= 0.5 && ly <= 0.88 && s > 0.14 && v > 0.11) {
        const isPantsHue = isBaseMale ? hh >= 58 && hh <= 155 : hh >= 170 && hh <= 255;
        if (isPantsHue) {
          const [nr, ng, nb] = recolorPixel(lum, pantsRgb, 0.22);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
          continue;
        }
      }

      // 5. Hair (top crown of head, dark neutral pixels above pure outline)
      if (hairRgb && !isDeathRow && ly >= 0.05 && ly <= 0.22 && lx >= 0.34 && lx <= 0.66 && s < 0.26 && v >= 0.11 && v <= 0.36) {
        const [nr, ng, nb] = recolorPixel(lum, hairRgb, 0.17);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
      }
    }
  }

  // Second pass: clean orphaned dark outline pixels protruding off removed machete blade tip
  if (bladeClearedMask) {
    for (let y = 1; y < h - 1; y++) {
      const lxY = (y % cellH) / cellH;
      if (lxY < 0.55 || lxY > 0.77) continue;
      for (let x = 1; x < w - 1; x++) {
        const lx = (x % cellW) / cellW;
        if (lx < 0.54 || lx > 0.74) continue;
        const idx = y * w + x;
        const i = idx * 4;
        if (d[i + 3] < 128) continue;
        if (d[i] < 36 && d[i + 1] < 36 && d[i + 2] < 36) {
          if (
            bladeClearedMask[idx - 1] ||
            bladeClearedMask[idx + 1] ||
            bladeClearedMask[idx - w] ||
            bladeClearedMask[idx + w]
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

/**
 * Draws a crisp, pixel-aligned equipped weapon right in the `sprite-gen` HD survivor's hand
 * whenever a non-default weapon (Pistol, SMG, Shotgun, Assault Rifle, Sniper, Plasma, Bow,
 * Katana, Spear, Sledgehammer, Axe) is equipped.
 */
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
  // Row 8 (`shoot`) already has a crisp hand-drawn pixel firearm & muzzle flash built into the HD atlas!
  if (isShooting && (wep.includes('pistol') || wep.includes('smg'))) return;

  const u = Math.max(0.65, drawH / 58); // razor-sharp pixel unit matching HD 72x72 sprite density!
  const bob = stateKey === 'walk' || stateKey === 'run' ? Math.sin((frameIdx / 8) * Math.PI * 2) * 1.0 * u : 0;

  // Hand anchor in sprite-local space (facing right by default before ctx.scale(-1,1))
  const hx = dx + drawW * 0.53;
  const hy = dy + drawH * (isShooting ? 0.43 : 0.56) + bob;

  const rect = (ox: number, oy: number, rw: number, rh: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(hx + ox * u), Math.round(hy + oy * u), Math.max(1, Math.round(rw * u)), Math.max(1, Math.round(rh * u)));
  };

  // Firearms (Pistol, SMG, Shotgun, Assault Rifle, Sniper, Plasma)
  if (wep.includes('pistol')) {
    rect(-0.8, -1.2, 6.2, 2.8, '#090c0a');
    rect(-0.2, 0.4, 2.0, 2.8, '#090c0a');
    rect(0.2, 0.6, 1.3, 2.0, '#27272a'); // grip
    rect(0, -0.7, 4.8, 0.9, '#94a3b8'); // crisp silver-gunmetal slide
    rect(0, 0.2, 4.8, 0.8, '#334155'); // lower receiver
    return;
  }

  if (wep.includes('smg')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -1.5 : 0;
    rect(-3 + rec, -1.5, 11, 3.5, '#090c0a');
    rect(-2.5 + rec, -1, 10, 2.2, '#334155');
    rect(1 + rec, -1.2, 6, 1, '#94a3b8');
    rect(3 + rec, 1.2, 1.8, 3.5, '#1e293b'); // extended mag
    rect(1 + rec, -2.2, 1.8, 1, '#ef4444'); // red dot
    if (isShooting && (frameIdx === 1 || frameIdx === 2)) {
      rect(8.5 + rec, -1.8, 3.5, 2.4, '#fef08a');
      rect(11 + rec, -1.2, 2.5, 1.4, '#f97316');
    }
    return;
  }

  if (wep.includes('shotgun')) {
    const rec = isShooting && (frameIdx === 1 || frameIdx === 2) ? -2 : 0;
    rect(-4 + rec, -1.4, 14.5, 3.4, '#090c0a');
    rect(-3.5 + rec, 0, 4, 2, '#78350f'); // wood stock
    rect(0 + rec, -1, 10, 1.4, '#475569'); // barrel
    rect(3 + rec, 0.2, 4.5, 1.5, '#92400e'); // pump grip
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
    rect(1 + rec, -2.8, 4.5, 1.5, '#090c0a'); // optical scope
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
    // Curved recurve composite bow + arrow
    ctx.save();
    ctx.strokeStyle = '#090c0a';
    ctx.lineWidth = Math.max(2, 2.2 * u);
    ctx.beginPath();
    ctx.arc(hx + 1.5 * u, hy, 5.5 * u, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(1.2, 1.3 * u);
    ctx.stroke();
    // Bowstring + arrow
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

  // Distinct Melee Weapons (Katana, Spear, Sledgehammer, Axe)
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
    ctx.fillRect(2 * u, -1.4 * u, 1.2 * u, 2.8 * u); // golden tsuba
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(3.2 * u, -0.7 * u, 10.5 * u, 1.2 * u); // sleek steel blade
  } else if (wep.includes('tombak')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-5 * u, -1 * u, 21 * u, 2 * u);
    ctx.fillStyle = wep.includes('besi') ? '#64748b' : '#a16207';
    ctx.fillRect(-4.5 * u, -0.6 * u, 16 * u, 1.2 * u);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(11.5 * u, -1.1 * u, 4 * u, 2.2 * u); // spearhead
  } else if (wep.includes('palu')) {
    ctx.fillStyle = '#090c0a';
    ctx.fillRect(-2 * u, -1 * u, 12 * u, 2 * u);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1.5 * u, -0.6 * u, 9.5 * u, 1.2 * u);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(7.5 * u, -3.2 * u, 3.8 * u, 6.4 * u); // heavy sledgehammer head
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

/**
 * Draws an entity from its `sprite-gen` atlas (`sprite-sheet-alpha.png` + `manifest.json`).
 * Returns `true` when the atlas is loaded and rendered, or `false` to fall back seamlessly
 * to the procedural pixel renderer while assets load.
 */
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
  const oneShotProgress = opts.isDead
    ? opts.deathProgress ?? 1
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
  const dodgeLean = opts.isDodging && !opts.isDead ? (flipX ? -0.22 : 0.22) : 0;

  // Grounded stride rendering: feet stay planted directly on the ground shadow during Walk
  // (body vertical bob is baked into the 8-frame sprite art); only Running adds a subtle 1px aerial drive lift!
  const stridePhaseRad = frames.length > 1 ? (frameIdx / frames.length) * Math.PI * 2 : 0;
  const isRunningState = resolved.stateKey === 'run';
  const stepBouncePx =
    resolved.isMoving && isRunningState && !opts.isDead
      ? -Math.round(Math.abs(Math.sin(stridePhaseRad)) * 1.1 * zoom * scaleMult)
      : 0;
  const shadowPulse =
    resolved.isMoving && !opts.isDead
      ? 0.94 + 0.12 * Math.abs(Math.cos(stridePhaseRad))
      : 1.0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Grounded contact shadow ellipse (skipped for far-LOD entities to reduce canvas paths)
  if (opts.drawShadow !== false && !opts.lodLow) {
    const shScale = (opts.isDead ? 1.25 : 1.0) * shadowPulse;
    ctx.fillStyle = 'rgba(6, 9, 8, 0.42)';
    ctx.beginPath();
    ctx.ellipse(
      Math.round(footX),
      Math.round(footY + 0.5 * zoom),
      Math.max(3, spec.shadowRx * zoom * scaleMult * shScale),
      Math.max(1.5, spec.shadowRy * zoom * scaleMult * shScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.translate(Math.round(footX), Math.round(footY + stepBouncePx));
  if (dodgeLean !== 0) {
    ctx.transform(1, 0, dodgeLean, 1, 0, 0);
  }
  if (flipX) {
    ctx.scale(-1, crouchSquash);
  } else if (crouchSquash !== 1) {
    ctx.scale(1, crouchSquash);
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
      sctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      sctx.fillRect(0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc, 0, 0, rect.w, rect.h, dx, dy, drawW, drawH);
    } else {
      ctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
    }
  } else {
    ctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
  }

  // Live crisp weapon overlay in hand whenever holding a non-parang weapon (Pistol, SMG, Shotgun, Sniper, Katana, etc.)
  if (!opts.isZombie && opts.customPalette?.equippedWeaponCode) {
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

  ctx.restore();
  return true;
}
