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
      sctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-atop';
      sctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      sctx.fillRect(0, 0, rect.w, rect.h);
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc, 0, 0, rect.w, rect.h, dx, dy, drawW, drawH);
    } else {
      ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
    }
  } else {
    ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, dx, dy, drawW, drawH);
  }

  ctx.restore();
  return true;
}
