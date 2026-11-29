import {
  BaseRaidSummary,
  BaseSiegeState,
  CompassDirection8,
  OutbreakPhaseState,
  PlayerStructure,
  WeatherType,
  WorldBuilding,
  ZombieInstance,
} from './types';
import { getCompassDirection8 } from './rules';
import { generateInitialZombies } from './worldGen';

export type RaidDifficultyType = 'Small Horde' | 'Medium Horde' | 'Large Horde' | 'Special Horde';
export type RaidThreatLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';

export function computeRaidProfile(params: {
  waveNumber: number;
  dayCount: number;
  playerLevel: number;
  baseLevel: number;
  difficultyMult: number;
}): {
  raidType: RaidDifficultyType;
  threatLevel: RaidThreatLevel;
  zombieCount: number;
  includeSpecial: boolean;
} {
  const threatScore =
    params.waveNumber * 18 +
    params.dayCount * 8 +
    params.playerLevel * 4 +
    params.baseLevel * 12;
  const scaled = Math.round(threatScore * params.difficultyMult);

  if (params.waveNumber % 4 === 0 || scaled >= 165) {
    return {
      raidType: 'Special Horde',
      threatLevel: 'EXTREME',
      zombieCount: Math.min(18, Math.round((10 + params.waveNumber * 1.4) * Math.min(1.4, params.difficultyMult))),
      includeSpecial: true,
    };
  }
  if (scaled >= 115) {
    return {
      raidType: 'Large Horde',
      threatLevel: 'HIGH',
      zombieCount: Math.min(14, Math.round((8 + params.waveNumber * 1.2) * Math.min(1.3, params.difficultyMult))),
      includeSpecial: true,
    };
  }
  if (scaled >= 65) {
    return {
      raidType: 'Medium Horde',
      threatLevel: 'MEDIUM',
      zombieCount: Math.min(10, Math.round((6 + params.waveNumber) * Math.min(1.2, params.difficultyMult))),
      includeSpecial: false,
    };
  }
  return {
    raidType: 'Small Horde',
    threatLevel: 'LOW',
    zombieCount: Math.max(4, Math.min(7, 4 + params.waveNumber)),
    includeSpecial: false,
  };
}

/**
 * Picks a realistic outer perimeter approach vector 28–36m away from Main Base (NEVER spawns inside base).
 */
export function pickRaidApproachVector(
  baseX: number,
  baseZ: number,
  waveNumber: number
): { approachDir: CompassDirection8; approachX: number; approachZ: number; angle: number } {
  const angles = [0, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75, Math.PI, -Math.PI * 0.75, -Math.PI * 0.5, -Math.PI * 0.25];
  const angle = angles[Math.abs(waveNumber * 3 + 1) % angles.length];
  const dist = 30;
  const approachX = Math.round((baseX + Math.sin(angle) * dist) * 10) / 10;
  const approachZ = Math.round((baseZ + Math.cos(angle) * dist) * 10) / 10;
  const approachDir = getCompassDirection8(angle);
  return { approachDir, approachX, approachZ, angle };
}

/**
 * Spawns a directional raid wave from the outer approach perimeter moving deliberately toward Main Base.
 */
export function spawnDirectionalRaidWave(params: {
  markas: WorldBuilding;
  waveNumber: number;
  zombieCount: number;
  includeSpecial: boolean;
  approachX: number;
  approachZ: number;
  difficultyMult: number;
}): ZombieInstance[] {
  const { markas, waveNumber, zombieCount, includeSpecial, approachX, approachZ, difficultyMult } = params;
  const spawned: ZombieInstance[] = [];
  const now = Date.now();

  for (let i = 0; i < zombieCount; i++) {
    const spreadAng = ((i - zombieCount / 2) / Math.max(1, zombieCount)) * 0.85;
    const baseAng = Math.atan2(approachX - markas.x, approachZ - markas.z) + spreadAng;
    const dist = 26 + (i % 3) * 3.5;
    const x = Math.round((markas.x + Math.sin(baseAng) * dist) * 10) / 10;
    const z = Math.round((markas.z + Math.cos(baseAng) * dist) * 10) / 10;

    let archetype: ZombieInstance['archetype'] = 'walker';
    if (includeSpecial && i === 0) archetype = 'brute';
    else if (includeSpecial && i === 1) archetype = 'screamer';
    else if (i % 4 === 2) archetype = 'runner';
    else if (i % 5 === 3) archetype = 'toxic';
    else if (i % 3 === 0) archetype = 'sprinter';

    const baseHp =
      archetype === 'brute'
        ? 190
        : archetype === 'toxic'
        ? 115
        : archetype === 'screamer'
        ? 95
        : archetype === 'runner' || archetype === 'sprinter'
        ? 75
        : 90;
    const hp = Math.round(baseHp * Math.max(0.75, Math.min(1.6, difficultyMult)));

    spawned.push({
      id: `raid_w${waveNumber}_${now}_${i}`,
      archetype,
      variant: archetype === 'brute' ? 'keamanan' : archetype === 'toxic' ? 'pekerja' : 'sipil',
      x,
      z,
      spawnX: x,
      spawnZ: z,
      rotation: Math.atan2(markas.x - x, markas.z - z),
      health: hp,
      maxHealth: hp,
      state: 'Chasing',
      targetX: markas.doorX || markas.x,
      targetZ: markas.doorZ || markas.z,
      attackCooldown: 0.7,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 2,
      shirtColor:
        archetype === 'brute'
          ? '#ea580c'
          : archetype === 'screamer'
          ? '#7e22ce'
          : archetype === 'toxic'
          ? '#4d7c0f'
          : '#7f1d1d',
      raidSpawned: true,
    });
  }
  return spawned;
}

export interface BaseRaidStepResult {
  nextState: BaseSiegeState;
  warningStartedNow: boolean;
  raidStartedNow: boolean;
  raidFinishedNow: boolean;
  spawnedZombies: ZombieInstance[];
  completedSummary: BaseRaidSummary | null;
}

/**
 * Steps the configurable periodic Base Raid scheduler cleanly:
 * EXPLORATION -> SIEGE_WARNING (45s+ advance alert + direction + threat level) -> SIEGE_ACTIVE -> REPAIR_PHASE (60s recovery + report).
 */
export function stepBaseRaidScheduler(params: {
  state: BaseSiegeState;
  markas: WorldBuilding | undefined;
  zombies: ZombieInstance[];
  dayCount: number;
  playerLevel: number;
  difficultyMult: number;
  dt: number;
}): BaseRaidStepResult {
  const { state, markas, zombies, dayCount, playerLevel, difficultyMult, dt } = params;
  if (!markas) {
    return {
      nextState: state,
      warningStartedNow: false,
      raidStartedNow: false,
      raidFinishedNow: false,
      spawnedZombies: [],
      completedSummary: null,
    };
  }

  const warningLead = state.warningLeadSeconds ?? 45;
  const nextWave = Math.max(1, state.waveNumber || 1);

  if (state.phase === 'REPAIR_PHASE') {
    const rem = Math.max(0, (state.recoverySecondsLeft ?? 45) - dt);
    if (rem <= 0) {
      return {
        nextState: {
          ...state,
          phase: 'EXPLORATION',
          countdownSeconds: state.cycleDurationSeconds || 600,
          recoverySecondsLeft: 0,
        },
        warningStartedNow: false,
        raidStartedNow: false,
        raidFinishedNow: false,
        spawnedZombies: [],
        completedSummary: null,
      };
    }
    return {
      nextState: { ...state, recoverySecondsLeft: rem },
      warningStartedNow: false,
      raidStartedNow: false,
      raidFinishedNow: false,
      spawnedZombies: [],
      completedSummary: null,
    };
  }

  if (state.phase === 'EXPLORATION') {
    const nextCd = Math.max(0, state.countdownSeconds - dt);
    if (nextCd <= warningLead) {
      const profile = computeRaidProfile({
        waveNumber: nextWave,
        dayCount,
        playerLevel,
        baseLevel: markas.level || 1,
        difficultyMult,
      });
      const vec = pickRaidApproachVector(markas.x, markas.z, nextWave);
      return {
        nextState: {
          ...state,
          phase: 'SIEGE_WARNING',
          countdownSeconds: Math.max(15, nextCd),
          raidType: profile.raidType,
          threatLevel: profile.threatLevel,
          approachDir: vec.approachDir,
          approachX: vec.approachX,
          approachZ: vec.approachZ,
        },
        warningStartedNow: true,
        raidStartedNow: false,
        raidFinishedNow: false,
        spawnedZombies: [],
        completedSummary: null,
      };
    }
    return {
      nextState: { ...state, countdownSeconds: nextCd },
      warningStartedNow: false,
      raidStartedNow: false,
      raidFinishedNow: false,
      spawnedZombies: [],
      completedSummary: null,
    };
  }

  if (state.phase === 'SIEGE_WARNING') {
    const nextCd = Math.max(0, state.countdownSeconds - dt);
    if (nextCd <= 0) {
      const profile = computeRaidProfile({
        waveNumber: nextWave,
        dayCount,
        playerLevel,
        baseLevel: markas.level || 1,
        difficultyMult,
      });
      const vec =
        state.approachX !== undefined && state.approachZ !== undefined
          ? { approachX: state.approachX, approachZ: state.approachZ, approachDir: state.approachDir || 'N' }
          : pickRaidApproachVector(markas.x, markas.z, nextWave);
      const spawnedZombies = spawnDirectionalRaidWave({
        markas,
        waveNumber: nextWave,
        zombieCount: profile.zombieCount,
        includeSpecial: profile.includeSpecial,
        approachX: vec.approachX,
        approachZ: vec.approachZ,
        difficultyMult,
      });
      return {
        nextState: {
          ...state,
          phase: 'SIEGE_ACTIVE',
          countdownSeconds: 0,
          siegeDurationSeconds: 240,
          raidType: profile.raidType,
          threatLevel: profile.threatLevel,
          approachDir: vec.approachDir,
          approachX: vec.approachX,
          approachZ: vec.approachZ,
          totalWaveZombies: spawnedZombies.length,
          zombiesRemainingInWave: spawnedZombies.length,
          waveDamageTaken: 0,
          waveStructuresDestroyed: 0,
          waveZombiesKilled: 0,
        },
        warningStartedNow: false,
        raidStartedNow: true,
        raidFinishedNow: false,
        spawnedZombies,
        completedSummary: null,
      };
    }
    return {
      nextState: { ...state, countdownSeconds: nextCd },
      warningStartedNow: false,
      raidStartedNow: false,
      raidFinishedNow: false,
      spawnedZombies: [],
      completedSummary: null,
    };
  }

  // SIEGE_ACTIVE
  const aliveRaid = zombies.filter(
    (z) => (z.raidSpawned || z.id.startsWith('siege_') || z.id.startsWith('raid_')) && z.state !== 'Dead' && z.health > 0
  ).length;
  const nextSiegeTimer = Math.max(0, (state.siegeDurationSeconds ?? 240) - dt);
  const killedSoFar = Math.max(
    state.waveZombiesKilled || 0,
    Math.max(0, (state.totalWaveZombies || 0) - aliveRaid)
  );

  if (aliveRaid === 0 || nextSiegeTimer <= 0) {
    const summary: BaseRaidSummary = {
      waveNumber: nextWave,
      raidType: state.raidType || 'Small Horde',
      threatLevel: state.threatLevel || 'MEDIUM',
      zombiesDefeated: killedSoFar,
      baseDamageTaken: Math.round(state.waveDamageTaken || 0),
      structuresDestroyed: state.waveStructuresDestroyed || 0,
      timestamp: Date.now(),
      survived: (markas.health ?? 1) > 0,
    };
    const prevHistory = state.raidHistory || [];
    return {
      nextState: {
        ...state,
        phase: 'REPAIR_PHASE',
        waveNumber: nextWave + 1,
        zombiesRemainingInWave: 0,
        siegeDurationSeconds: 0,
        recoverySecondsLeft: 45,
        lastRaidSummary: summary,
        raidHistory: [summary, ...prevHistory].slice(0, 12),
      },
      warningStartedNow: false,
      raidStartedNow: false,
      raidFinishedNow: true,
      spawnedZombies: [],
      completedSummary: summary,
    };
  }

  return {
    nextState: {
      ...state,
      zombiesRemainingInWave: aliveRaid,
      siegeDurationSeconds: nextSiegeTimer,
      waveZombiesKilled: killedSoFar,
    },
    warningStartedNow: false,
    raidStartedNow: false,
    raidFinishedNow: false,
    spawnedZombies: [],
    completedSummary: null,
  };
}

export interface DefenseStructuresStepResult {
  updatedStructures: PlayerStructure[];
  damagedZombies: Array<{ zombieId: string; damage: number; staggerSec?: number; sourceType: PlayerStructure['type']; sx: number; sz: number; zx: number; zz: number }>;
  alarmTriggered: boolean;
  turretShots: Array<{ sx: number; sz: number; tx: number; tz: number; targetId: string; damage: number }>;
}

/**
 * Real-time active Base Defense & Survival Structures logic:
 * - Wooden Spike Trap & Metal Spike Trap deal periodic damage to nearby zombies
 * - Bear Trap snaps for heavy damage + 2.5s stagger then auto-resets
 * - Auto-Turret acquires & shoots targets in range (boosted by Generator power!)
 * - Alarm sounds perimeter alert when zombies enter 14m
 * - Rain Collector & Water Storage fill during Rain/Storm
 */
export function stepBaseDefenseStructures(params: {
  structures: PlayerStructure[];
  zombies: ZombieInstance[];
  weather: WeatherType;
  generatorPowered: boolean;
  turretDamageMult?: number;
  dt: number;
}): DefenseStructuresStepResult {
  const { structures, zombies, weather, generatorPowered, turretDamageMult = 1.0, dt } = params;
  const isRaining = weather === 'Hujan' || weather === 'Badai';
  const damagedZombies: DefenseStructuresStepResult['damagedZombies'] = [];
  const turretShots: DefenseStructuresStepResult['turretShots'] = [];
  let alarmTriggered = false;

  const updatedStructures = structures.map((s) => {
    if (s.health <= 0) return s;
    const next = { ...s };
    next.cooldownTimer = Math.max(0, (next.cooldownTimer || 0) - dt);

    // Rain filling for Water Storage & Rain Collector
    if (next.type === 'water_storage' || next.type === 'rain_collector') {
      if (isRaining) {
        const rate = weather === 'Badai' ? 6.5 : 3.5;
        next.waterStored = Math.min(100, (next.waterStored ?? 0) + rate * dt);
      }
      return next;
    }

    // Bear trap auto-reset after 5.5s
    if (next.type === 'bear_trap' && next.isTriggered && next.cooldownTimer <= 0) {
      next.isTriggered = false;
    }

    // Spike Traps & Bear Trap
    if (
      (next.type === 'spike_trap' || next.type === 'metal_spike_trap' || next.type === 'bear_trap') &&
      next.cooldownTimer <= 0
    ) {
      const range = next.range ?? (next.type === 'metal_spike_trap' ? 1.9 : 1.6);
      const hitZ = zombies.find(
        (z) => z.state !== 'Dead' && z.health > 0 && Math.hypot(z.x - next.x, z.z - next.z) <= range
      );
      if (hitZ) {
        const dmg =
          next.type === 'bear_trap'
            ? next.damage ?? 65
            : next.type === 'metal_spike_trap'
            ? next.damage ?? 36
            : next.damage ?? 18;
        damagedZombies.push({
          zombieId: hitZ.id,
          damage: dmg,
          staggerSec: next.type === 'bear_trap' ? 2.5 : 0.25,
          sourceType: next.type,
          sx: next.x,
          sz: next.z,
          zx: hitZ.x,
          zz: hitZ.z,
        });
        next.health = Math.max(0, next.health - (next.type === 'metal_spike_trap' ? 4 : 6));
        if (next.type === 'bear_trap') {
          next.isTriggered = true;
          next.cooldownTimer = 5.5;
        } else {
          next.cooldownTimer = 0.85;
        }
      }
      return next;
    }

    // Perimeter Alarm System
    if (next.type === 'alarm' && next.cooldownTimer <= 0) {
      const near = zombies.some(
        (z) => z.state !== 'Dead' && z.health > 0 && Math.hypot(z.x - next.x, z.z - next.z) <= (next.range ?? 14)
      );
      if (near) {
        alarmTriggered = true;
        next.isTriggered = true;
        next.cooldownTimer = 8.0;
      } else {
        next.isTriggered = false;
      }
      return next;
    }

    // Standalone Auto-Turret Structure
    if (next.type === 'auto_turret' && next.cooldownTimer <= 0) {
      const range = next.range ?? 12.5;
      let target: ZombieInstance | null = null;
      let bestDist = range;
      for (const z of zombies) {
        if (z.state === 'Dead' || z.health <= 0) continue;
        const d = Math.hypot(z.x - next.x, z.z - next.z);
        if (d < bestDist) {
          bestDist = d;
          target = z;
        }
      }
      if (target) {
        const baseDmg = next.damage ?? 32;
        const finalDmg = Math.round(baseDmg * (generatorPowered ? 1.2 : 0.72) * turretDamageMult);
        turretShots.push({
          sx: next.x,
          sz: next.z,
          tx: target.x,
          tz: target.z,
          targetId: target.id,
          damage: finalDmg,
        });
        damagedZombies.push({
          zombieId: target.id,
          damage: finalDmg,
          sourceType: 'auto_turret',
          sx: next.x,
          sz: next.z,
          zx: target.x,
          zz: target.z,
        });
        next.cooldownTimer = generatorPowered ? 0.65 : 1.35;
      }
      return next;
    }

    return next;
  });

  return { updatedStructures, damagedZombies, alarmTriggered, turretShots };
}

/**
 * Initializes the peaceful zombie-free world opening ("Zona Tenang"):
 * fresh matches start with 0 zombies (only player(s) + living NPCs) while players explore,
 * talk to NPCs, gather materials, and reinforce before the outbreak wave arrives.
 */
export function createInitialOutbreakState(
  prepSeconds = 180,
  warningLeadSeconds = Math.min(30, Math.max(2, Math.round(prepSeconds * 0.25))),
  originX = -14,
  originZ = -6.8
): OutbreakPhaseState {
  const safePrep = Math.max(4, prepSeconds);
  const safeWarn = Math.min(safePrep - 1, Math.max(2, warningLeadSeconds));
  return {
    phase: 'PEACEFUL_PREP',
    prepTotalSeconds: safePrep,
    remainingSeconds: safePrep,
    warningLeadSeconds: safeWarn,
    firstWaveSpawned: false,
    originX,
    originZ,
  };
}

export interface OutbreakStepResult {
  nextState: OutbreakPhaseState;
  warningStartedNow: boolean;
  outbreakStartedNow: boolean;
  spawnedHorde: ZombieInstance[];
  ambientZombies: ZombieInstance[];
}

export function stepOutbreakPhase(params: {
  state: OutbreakPhaseState;
  anchorX: number;
  anchorZ: number;
  difficultyMult: number;
  isHordeMode?: boolean;
  dt: number;
}): OutbreakStepResult {
  const { state, anchorX, anchorZ, difficultyMult, isHordeMode = false, dt } = params;
  if (state.phase === 'OUTBREAK_ACTIVE') {
    return {
      nextState: state,
      warningStartedNow: false,
      outbreakStartedNow: false,
      spawnedHorde: [],
      ambientZombies: [],
    };
  }

  const nextRemaining = Math.max(0, state.remainingSeconds - Math.max(0, dt));
  const lead = Math.max(2, state.warningLeadSeconds ?? 30);

  if (state.phase === 'PEACEFUL_PREP' && nextRemaining > 0 && nextRemaining <= lead) {
    const vec = pickRaidApproachVector(anchorX, anchorZ, 1);
    return {
      nextState: {
        ...state,
        phase: 'OUTBREAK_WARNING',
        remainingSeconds: nextRemaining,
        approachDir: vec.approachDir,
        approachX: vec.approachX,
        approachZ: vec.approachZ,
      },
      warningStartedNow: true,
      outbreakStartedNow: false,
      spawnedHorde: [],
      ambientZombies: [],
    };
  }

  if (nextRemaining <= 0) {
    const vec = state.approachDir
      ? {
          approachDir: state.approachDir,
          approachX: state.approachX ?? anchorX + 30,
          approachZ: state.approachZ ?? anchorZ + 12,
        }
      : pickRaidApproachVector(anchorX, anchorZ, 1);
    const waveCount = isHordeMode ? 12 : 8;
    const now = Date.now();
    const spawnedHorde: ZombieInstance[] = [];
    const baseAngle = Math.atan2(vec.approachX - anchorX, vec.approachZ - anchorZ);

    for (let i = 0; i < waveCount; i++) {
      const spread = ((i - waveCount / 2) / Math.max(1, waveCount)) * 0.9;
      const ang = baseAngle + spread;
      const dist = 26 + (i % 3) * 3.2;
      const x = Math.round((anchorX + Math.sin(ang) * dist) * 10) / 10;
      const z = Math.round((anchorZ + Math.cos(ang) * dist) * 10) / 10;
      const archetype: ZombieInstance['archetype'] =
        isHordeMode && i === 0
          ? 'brute'
          : i % 3 === 1
          ? 'runner'
          : i % 4 === 2
          ? 'sprinter'
          : 'walker';
      const baseHp =
        archetype === 'brute' ? 190 : archetype === 'runner' || archetype === 'sprinter' ? 70 : 90;
      const hp = Math.round(baseHp * Math.max(0.75, Math.min(1.5, difficultyMult)));

      spawnedHorde.push({
        id: `outbreak_horde_${now}_${i}`,
        archetype,
        variant: i % 3 === 0 ? 'keamanan' : i % 2 === 0 ? 'pekerja' : 'sipil',
        x,
        z,
        spawnX: x,
        spawnZ: z,
        rotation: Math.atan2(anchorX - x, anchorZ - z),
        health: hp,
        maxHealth: hp,
        state: 'Chasing',
        targetX: anchorX,
        targetZ: anchorZ,
        attackCooldown: 0.75,
        windupTimer: 0,
        hitFlashTimer: 0,
        koTimer: 0,
        stateTimer: 2.5,
        shirtColor:
          archetype === 'brute' ? '#ea580c' : archetype === 'runner' ? '#991b1b' : '#475569',
        raidSpawned: true,
      });
    }

    // Populate outer-world ambient zombies strictly >= 28m from player anchor so exploration feels alive post-outbreak
    const ambientZombies = generateInitialZombies().filter(
      (z) => Math.hypot(z.x - anchorX, z.z - anchorZ) >= 28
    );

    return {
      nextState: {
        ...state,
        phase: 'OUTBREAK_ACTIVE',
        remainingSeconds: 0,
        firstWaveSpawned: true,
        approachDir: vec.approachDir,
        approachX: vec.approachX,
        approachZ: vec.approachZ,
      },
      warningStartedNow: state.phase === 'PEACEFUL_PREP',
      outbreakStartedNow: true,
      spawnedHorde,
      ambientZombies,
    };
  }

  return {
    nextState: {
      ...state,
      remainingSeconds: nextRemaining,
    },
    warningStartedNow: false,
    outbreakStartedNow: false,
    spawnedHorde: [],
    ambientZombies: [],
  };
}
