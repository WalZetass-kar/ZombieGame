import type {
  CompassDirection8,
  PlayerAnimationState,
  ZombieAIState,
  ZombieArchetype,
} from './types';

export type CanonicalAnimState =
  | 'Idle'
  | 'Walking'
  | 'BackwardWalking'
  | 'Strafing'
  | 'Running'
  | 'Sprinting'
  | 'CrouchWalking'
  | 'TurningLeft'
  | 'TurningRight'
  | 'Stopping'
  | 'Aiming'
  | 'Attacking'
  | 'HeavyAttack'
  | 'Shooting'
  | 'Reloading'
  | 'Throwing'
  | 'Dodging'
  | 'Interacting'
  | 'Crafting'
  | 'Building'
  | 'Healing'
  | 'TakingDamage'
  | 'Knockback'
  | 'Crawling'
  | 'Dead';

export interface AnimationClipEvent {
  frameIndex: number;
  event:
    | 'footstep_left'
    | 'footstep_right'
    | 'melee_hit_window'
    | 'heavy_slam_impact'
    | 'muzzle_flash'
    | 'reload_click'
    | 'hammer_strike'
    | 'interact_use'
    | 'dodge_dust'
    | 'death_thud';
}

export interface AnimationClipMetadata {
  name: CanonicalAnimState;
  atlasRow: string;
  upAtlasRow?: string;
  frameCount: number;
  frameDurationMs: number;
  playbackSpeed: number;
  looping: boolean;
  directions: 8;
  priority: number;
  blendMs: number;
  events: AnimationClipEvent[];
  interruptibleBy: CanonicalAnimState[] | 'higher_priority' | 'none';
}

export const ANIMATION_CLIP_METADATA: Record<CanonicalAnimState, AnimationClipMetadata> = {
  Idle: {
    name: 'Idle',
    atlasRow: 'idle',
    upAtlasRow: 'up_idle',
    frameCount: 4,
    frameDurationMs: 200,
    playbackSpeed: 1.0,
    looping: true,
    directions: 8,
    priority: 10,
    blendMs: 90,
    events: [],
    interruptibleBy: 'higher_priority',
  },
  Stopping: {
    name: 'Stopping',
    atlasRow: 'idle',
    upAtlasRow: 'up_idle',
    frameCount: 4,
    frameDurationMs: 140,
    playbackSpeed: 1.1,
    looping: false,
    directions: 8,
    priority: 15,
    blendMs: 80,
    events: [{ frameIndex: 0, event: 'footstep_right' }],
    interruptibleBy: 'higher_priority',
  },
  Aiming: {
    name: 'Aiming',
    atlasRow: 'shoot',
    upAtlasRow: 'up_idle',
    frameCount: 1,
    frameDurationMs: 160,
    playbackSpeed: 1.0,
    looping: true,
    directions: 8,
    priority: 34,
    blendMs: 65,
    events: [],
    interruptibleBy: 'higher_priority',
  },
  TurningLeft: {
    name: 'TurningLeft',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 6,
    frameDurationMs: 110,
    playbackSpeed: 0.9,
    looping: true,
    directions: 8,
    priority: 20,
    blendMs: 70,
    events: [],
    interruptibleBy: 'higher_priority',
  },
  TurningRight: {
    name: 'TurningRight',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 6,
    frameDurationMs: 110,
    playbackSpeed: 0.9,
    looping: true,
    directions: 8,
    priority: 20,
    blendMs: 70,
    events: [],
    interruptibleBy: 'higher_priority',
  },
  CrouchWalking: {
    name: 'CrouchWalking',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 120,
    playbackSpeed: 0.78,
    looping: true,
    directions: 8,
    priority: 28,
    blendMs: 85,
    events: [
      { frameIndex: 0, event: 'footstep_right' },
      { frameIndex: 4, event: 'footstep_left' },
    ],
    interruptibleBy: 'higher_priority',
  },
  Walking: {
    name: 'Walking',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 96,
    playbackSpeed: 1.0,
    looping: true,
    directions: 8,
    priority: 30,
    blendMs: 85,
    events: [
      { frameIndex: 0, event: 'footstep_right' },
      { frameIndex: 4, event: 'footstep_left' },
    ],
    interruptibleBy: 'higher_priority',
  },
  BackwardWalking: {
    name: 'BackwardWalking',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 108,
    playbackSpeed: -0.85,
    looping: true,
    directions: 8,
    priority: 30,
    blendMs: 85,
    events: [
      { frameIndex: 0, event: 'footstep_left' },
      { frameIndex: 4, event: 'footstep_right' },
    ],
    interruptibleBy: 'higher_priority',
  },
  Strafing: {
    name: 'Strafing',
    atlasRow: 'walk',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 100,
    playbackSpeed: 0.95,
    looping: true,
    directions: 8,
    priority: 31,
    blendMs: 80,
    events: [
      { frameIndex: 0, event: 'footstep_right' },
      { frameIndex: 4, event: 'footstep_left' },
    ],
    interruptibleBy: 'higher_priority',
  },
  Running: {
    name: 'Running',
    atlasRow: 'run',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 76,
    playbackSpeed: 1.15,
    looping: true,
    directions: 8,
    priority: 36,
    blendMs: 70,
    events: [
      { frameIndex: 0, event: 'footstep_right' },
      { frameIndex: 4, event: 'footstep_left' },
    ],
    interruptibleBy: 'higher_priority',
  },
  Sprinting: {
    name: 'Sprinting',
    atlasRow: 'run',
    upAtlasRow: 'up_walk',
    frameCount: 8,
    frameDurationMs: 64,
    playbackSpeed: 1.38,
    looping: true,
    directions: 8,
    priority: 40,
    blendMs: 65,
    events: [
      { frameIndex: 0, event: 'footstep_right' },
      { frameIndex: 4, event: 'footstep_left' },
    ],
    interruptibleBy: 'higher_priority',
  },
  Crawling: {
    name: 'Crawling',
    atlasRow: 'crawl',
    frameCount: 4,
    frameDurationMs: 185,
    playbackSpeed: 0.85,
    looping: true,
    directions: 8,
    priority: 42,
    blendMs: 110,
    events: [{ frameIndex: 2, event: 'footstep_left' }],
    interruptibleBy: 'higher_priority',
  },
  Interacting: {
    name: 'Interacting',
    atlasRow: 'interact',
    frameCount: 4,
    frameDurationMs: 120,
    playbackSpeed: 1.0,
    looping: false,
    directions: 8,
    priority: 52,
    blendMs: 75,
    events: [{ frameIndex: 2, event: 'interact_use' }],
    interruptibleBy: 'higher_priority',
  },
  Healing: {
    name: 'Healing',
    atlasRow: 'interact',
    frameCount: 4,
    frameDurationMs: 145,
    playbackSpeed: 0.9,
    looping: true,
    directions: 8,
    priority: 54,
    blendMs: 85,
    events: [{ frameIndex: 2, event: 'interact_use' }],
    interruptibleBy: 'higher_priority',
  },
  Crafting: {
    name: 'Crafting',
    atlasRow: 'interact',
    frameCount: 4,
    frameDurationMs: 110,
    playbackSpeed: 1.15,
    looping: true,
    directions: 8,
    priority: 55,
    blendMs: 75,
    events: [{ frameIndex: 2, event: 'hammer_strike' }],
    interruptibleBy: 'higher_priority',
  },
  Building: {
    name: 'Building',
    atlasRow: 'interact',
    frameCount: 4,
    frameDurationMs: 95,
    playbackSpeed: 1.25,
    looping: true,
    directions: 8,
    priority: 56,
    blendMs: 65,
    events: [{ frameIndex: 2, event: 'hammer_strike' }],
    interruptibleBy: 'higher_priority',
  },
  Reloading: {
    name: 'Reloading',
    atlasRow: 'interact',
    frameCount: 4,
    frameDurationMs: 135,
    playbackSpeed: 1.0,
    looping: false,
    directions: 8,
    priority: 60,
    blendMs: 70,
    events: [{ frameIndex: 3, event: 'reload_click' }],
    interruptibleBy: 'higher_priority',
  },
  Throwing: {
    name: 'Throwing',
    atlasRow: 'attack',
    frameCount: 4,
    frameDurationMs: 85,
    playbackSpeed: 1.2,
    looping: false,
    directions: 8,
    priority: 64,
    blendMs: 55,
    events: [{ frameIndex: 2, event: 'melee_hit_window' }],
    interruptibleBy: 'higher_priority',
  },
  Attacking: {
    name: 'Attacking',
    atlasRow: 'attack',
    frameCount: 4,
    frameDurationMs: 85,
    playbackSpeed: 1.15,
    looping: false,
    directions: 8,
    priority: 66,
    blendMs: 50,
    events: [{ frameIndex: 2, event: 'melee_hit_window' }],
    interruptibleBy: 'higher_priority',
  },
  HeavyAttack: {
    name: 'HeavyAttack',
    atlasRow: 'attack',
    frameCount: 4,
    frameDurationMs: 110,
    playbackSpeed: 0.92,
    looping: false,
    directions: 8,
    priority: 68,
    blendMs: 55,
    events: [{ frameIndex: 2, event: 'heavy_slam_impact' }],
    interruptibleBy: 'higher_priority',
  },
  Shooting: {
    name: 'Shooting',
    atlasRow: 'shoot',
    frameCount: 4,
    frameDurationMs: 75,
    playbackSpeed: 1.25,
    looping: false,
    directions: 8,
    priority: 67,
    blendMs: 45,
    events: [{ frameIndex: 1, event: 'muzzle_flash' }],
    interruptibleBy: 'higher_priority',
  },
  Dodging: {
    name: 'Dodging',
    atlasRow: 'dodge',
    frameCount: 4,
    frameDurationMs: 70,
    playbackSpeed: 1.3,
    looping: false,
    directions: 8,
    priority: 76,
    blendMs: 40,
    events: [{ frameIndex: 0, event: 'dodge_dust' }],
    interruptibleBy: ['TakingDamage', 'Knockback', 'Dead'],
  },
  TakingDamage: {
    name: 'TakingDamage',
    atlasRow: 'hurt',
    frameCount: 3,
    frameDurationMs: 90,
    playbackSpeed: 1.0,
    looping: false,
    directions: 8,
    priority: 85,
    blendMs: 35,
    events: [],
    interruptibleBy: ['Knockback', 'Dead'],
  },
  Knockback: {
    name: 'Knockback',
    atlasRow: 'hurt',
    frameCount: 3,
    frameDurationMs: 105,
    playbackSpeed: 0.95,
    looping: false,
    directions: 8,
    priority: 88,
    blendMs: 35,
    events: [],
    interruptibleBy: ['Dead'],
  },
  Dead: {
    name: 'Dead',
    atlasRow: 'death',
    frameCount: 4,
    frameDurationMs: 140,
    playbackSpeed: 1.0,
    looping: false,
    directions: 8,
    priority: 100,
    blendMs: 40,
    events: [{ frameIndex: 3, event: 'death_thud' }],
    interruptibleBy: 'none',
  },
};

export interface AnimationControllerState {
  currentState: CanonicalAnimState;
  previousState: CanonicalAnimState;
  stateTimeSec: number;
  transitionElapsedMs: number;
  lastFrameIndex: number;
  lastFacingRad: number;
  lastSpeed: number;
  stopSettleTimer: number;
  facingDir: CompassDirection8;
}

export function createAnimationControllerState(
  initialState: CanonicalAnimState = 'Idle',
  facingDir: CompassDirection8 = 'S'
): AnimationControllerState {
  return {
    currentState: initialState,
    previousState: initialState,
    stateTimeSec: 0,
    transitionElapsedMs: 999,
    lastFrameIndex: -1,
    lastFacingRad: 0,
    lastSpeed: 0,
    stopSettleTimer: 0,
    facingDir,
  };
}

/**
 * Pure transition validator enforcing strict animation priority rules:
 * - Dead can NEVER be interrupted by movement, combat, or damage.
 * - Non-looping high-priority clips (Attack/Dodge/Hurt) hold until finished unless preempted by higher priority.
 */
export function canTransitionAnimState(
  current: CanonicalAnimState,
  next: CanonicalAnimState,
  currentClipFinished: boolean
): boolean {
  if (current === next) return true;
  const curMeta = ANIMATION_CLIP_METADATA[current];
  const nextMeta = ANIMATION_CLIP_METADATA[next];
  if (!curMeta || !nextMeta) return true;

  // Death is strictly terminal (never returns to Idle/Walk)
  if (curMeta.interruptibleBy === 'none') {
    return false;
  }

  if (Array.isArray(curMeta.interruptibleBy)) {
    if (curMeta.interruptibleBy.includes(next)) return true;
    return currentClipFinished;
  }

  if (curMeta.looping || currentClipFinished) {
    return true;
  }

  return nextMeta.priority > curMeta.priority;
}

/**
 * Resolves movement sub-state from actual velocity vector vs facing vector
 * (Idle, Stopping, TurningLeft/Right, Walking, BackwardWalking, Strafing, Running, Sprinting, CrouchWalking).
 */
export function resolveLocomotionState(params: {
  speed: number;
  moveDirX: number;
  moveDirZ: number;
  facingRad: number;
  prevFacingRad: number;
  isSprinting: boolean;
  isCrouching: boolean;
  wasMoving: boolean;
  stopSettleTimer: number;
  dt: number;
}): { state: CanonicalAnimState; speedScale: number } {
  const {
    speed,
    moveDirX,
    moveDirZ,
    facingRad,
    prevFacingRad,
    isSprinting,
    isCrouching,
    wasMoving,
    stopSettleTimer,
    dt,
  } = params;

  if (speed < 0.08) {
    if (wasMoving || stopSettleTimer > 0) {
      return { state: 'Stopping', speedScale: 1.0 };
    }
    const rawDelta = Math.atan2(
      Math.sin(facingRad - prevFacingRad),
      Math.cos(facingRad - prevFacingRad)
    );
    const angVel = Math.abs(rawDelta) / Math.max(0.008, dt);
    if (angVel > 4.2) {
      return { state: rawDelta > 0 ? 'TurningRight' : 'TurningLeft', speedScale: 0.9 };
    }
    return { state: 'Idle', speedScale: 1.0 };
  }

  if (isCrouching) {
    return { state: 'CrouchWalking', speedScale: Math.max(0.55, Math.min(1.25, speed / 2.6)) };
  }

  if (isSprinting && speed >= 5.1) {
    return { state: 'Sprinting', speedScale: Math.max(1.0, Math.min(1.65, speed / 5.4)) };
  }

  if (isSprinting || speed >= 4.4) {
    return { state: 'Running', speedScale: Math.max(0.95, Math.min(1.45, speed / 4.4)) };
  }

  // Compare movement vector against facing vector for BackwardWalking / Strafing
  const fx = Math.sin(facingRad);
  const fz = Math.cos(facingRad);
  const mag = Math.hypot(moveDirX, moveDirZ);
  if (mag > 0.01) {
    const dot = (moveDirX / mag) * fx + (moveDirZ / mag) * fz;
    if (dot < -0.55) {
      return { state: 'BackwardWalking', speedScale: Math.max(0.65, Math.min(1.25, speed / 3.4)) };
    }
    if (Math.abs(dot) < 0.35) {
      return { state: 'Strafing', speedScale: Math.max(0.75, Math.min(1.3, speed / 3.6)) };
    }
  }

  return { state: 'Walking', speedScale: Math.max(0.65, Math.min(1.4, speed / 3.6)) };
}

/**
 * Maps legacy `PlayerAnimationState` strings cleanly into our canonical prioritized state machine.
 */
export function mapPlayerLegacyAnimState(
  animState: PlayerAnimationState | string,
  isDead = false
): CanonicalAnimState {
  if (isDead) return 'Dead';
  const norm = String(animState || 'Idle').trim().toLowerCase();
  if (norm === 'death' || norm === 'dead') return 'Dead';
  if (norm === 'knockback') return 'Knockback';
  if (norm === 'taking damage' || norm === 'hurt' || norm === 'falling') return 'TakingDamage';
  if (norm === 'dodging' || norm === 'dodge') return 'Dodging';
  if (norm === 'aiming' || norm === 'aim') return 'Aiming';
  if (norm === 'shooting' || norm === 'shoot') return 'Shooting';
  if (norm === 'heavy attack' || norm === 'heavyattack') return 'HeavyAttack';
  if (norm === 'attacking' || norm === 'attack' || norm === 'breakingdoor' || norm === 'breakingwall') return 'Attacking';
  if (norm === 'throwing') return 'Throwing';
  if (norm === 'reloading') return 'Reloading';
  if (norm === 'building' || norm === 'repairing') return 'Building';
  if (norm === 'crafting' || norm === 'cooking') return 'Crafting';
  if (norm === 'healing' || norm === 'eating' || norm === 'drinking') return 'Healing';
  if (
    norm === 'gathering' ||
    norm === 'chopping' ||
    norm === 'mining' ||
    norm === 'looting' ||
    norm === 'opening door' ||
    norm === 'picking up item' ||
    norm === 'interaction' ||
    norm === 'fishing'
  ) {
    return 'Interacting';
  }
  if (norm === 'crawling') return 'Crawling';
  if (norm === 'sprinting' || norm === 'fleeing') return 'Sprinting';
  if (norm === 'running' || norm === 'chasing') return 'Running';
  if (norm === 'crouch walking' || norm === 'crouchwalk') return 'CrouchWalking';
  if (norm === 'backward walking' || norm === 'backwardwalking') return 'BackwardWalking';
  if (norm === 'strafing') return 'Strafing';
  if (norm === 'turningleft' || norm === 'turning left') return 'TurningLeft';
  if (norm === 'turningright' || norm === 'turning right') return 'TurningRight';
  if (
    norm === 'walking' ||
    norm === 'carrying items' ||
    norm === 'wandering' ||
    norm === 'investigating' ||
    norm === 'searching' ||
    norm === 'returning' ||
    norm === 'detecting' ||
    norm === 'patrolling'
  ) {
    return 'Walking';
  }
  if (norm === 'stopping') return 'Stopping';
  return 'Idle';
}

/**
 * Strictly maps Zombie AI states + archetype + HP ratio to zombie animation states.
 * Guarantees zombies NEVER play Attacking while walking/wandering and Dead is strictly terminal.
 */
export function mapZombieAIStateToAnim(params: {
  aiState: ZombieAIState | string;
  archetype?: ZombieArchetype | string;
  hpRatio?: number;
  isDead?: boolean;
}): CanonicalAnimState {
  const { aiState, archetype, isDead = false } = params;
  if (isDead || aiState === 'Dead') return 'Dead';
  if (aiState === 'Crawling') return 'Crawling';
  if (aiState === 'Knockback' || aiState === 'Falling') return 'Knockback';
  if (aiState === 'Attacking' || aiState === 'BreakingDoor' || aiState === 'BreakingWall') {
    const arch = String(archetype || '').toLowerCase();
    if (arch === 'tanker' || arch === 'brute' || arch === 'boss') {
      return 'HeavyAttack';
    }
    return 'Attacking';
  }
  if (aiState === 'Chasing') {
    const arch = String(archetype || '').toLowerCase();
    // Always keep living chasing zombies UPRIGHT (never lie flat like a corpse while chasing/attacking!)
    return arch === 'sprinter' || arch === 'runner' ? 'Sprinting' : 'Running';
  }
  if (
    aiState === 'Wandering' ||
    aiState === 'Investigating' ||
    aiState === 'Searching' ||
    aiState === 'Returning' ||
    aiState === 'Detecting'
  ) {
    return 'Walking';
  }
  return 'Idle';
}

/**
 * Advances an AnimationControllerState by `dt`, enforcing priority transitions
 * and firing any animation events whose frame boundary was just crossed.
 */
export function stepAnimationController(
  ctrl: AnimationControllerState,
  requestedState: CanonicalAnimState,
  dt: number,
  speedScale = 1.0,
  facingDir?: CompassDirection8
): {
  state: CanonicalAnimState;
  meta: AnimationClipMetadata;
  frameIndex: number;
  blendAlpha: number;
  firedEvents: AnimationClipEvent['event'][];
} {
  const curMeta = ANIMATION_CLIP_METADATA[ctrl.currentState] || ANIMATION_CLIP_METADATA.Idle;
  const clipTotalSec = Math.max(0.05, (curMeta.frameCount * curMeta.frameDurationMs) / 1000);
  const currentClipFinished = !curMeta.looping && ctrl.stateTimeSec >= clipTotalSec;

  if (facingDir) {
    ctrl.facingDir = facingDir;
  }

  if (requestedState !== ctrl.currentState) {
    if (canTransitionAnimState(ctrl.currentState, requestedState, currentClipFinished)) {
      ctrl.previousState = ctrl.currentState;
      ctrl.currentState = requestedState;
      ctrl.stateTimeSec = 0;
      ctrl.transitionElapsedMs = 0;
      ctrl.lastFrameIndex = -1;
    }
  }

  const meta = ANIMATION_CLIP_METADATA[ctrl.currentState] || ANIMATION_CLIP_METADATA.Idle;
  const effectiveSpeed = Math.abs(meta.playbackSpeed) * Math.max(0.35, Math.min(2.2, speedScale));
  ctrl.stateTimeSec += Math.max(0, dt) * effectiveSpeed;
  ctrl.transitionElapsedMs += Math.max(0, dt) * 1000;

  const frameDurSec = Math.max(0.025, meta.frameDurationMs / 1000);
  const rawFrame = Math.floor(ctrl.stateTimeSec / frameDurSec);
  let frameIndex = meta.looping
    ? rawFrame % Math.max(1, meta.frameCount)
    : Math.min(Math.max(0, meta.frameCount - 1), rawFrame);

  // Reverse playback order for BackwardWalking
  if (meta.playbackSpeed < 0 && meta.frameCount > 1) {
    frameIndex = meta.frameCount - 1 - frameIndex;
  }

  const firedEvents: AnimationClipEvent['event'][] = [];
  if (frameIndex !== ctrl.lastFrameIndex) {
    for (const ev of meta.events) {
      if (ev.frameIndex === frameIndex) {
        firedEvents.push(ev.event);
      }
    }
    ctrl.lastFrameIndex = frameIndex;
  }

  const blendAlpha =
    meta.blendMs > 0 ? Math.max(0, Math.min(1, ctrl.transitionElapsedMs / meta.blendMs)) : 1;

  return {
    state: ctrl.currentState,
    meta,
    frameIndex,
    blendAlpha,
    firedEvents,
  };
}
