import {
  BossEventState,
  BossKind,
  BossTelegraphZone,
  EvacuationState,
  ZombieInstance,
} from './types';

export const EVAC_TOWER_POS = { x: -56, z: 62 };
export const EVAC_HOLDOUT_SECONDS = 75;

export interface BossArchetypeSpec {
  kind: BossKind;
  name: string;
  title: string;
  baseHp: number;
  moveSpeedMult: number;
  structureDamageMult: number;
  abilityCooldownP1: number;
  abilityCooldownP2: number;
  primaryColor: string;
  rewardCurrency: number;
  rewardXp: number;
  rewardBlueprintId: string;
  rewardItems: { itemCode: string; quantity: number }[];
  preferredLocationLabel: string;
}

export const BOSS_ARCHETYPE_SPECS: Record<BossKind, BossArchetypeSpec> = {
  brute: {
    kind: 'brute',
    name: 'THE BRUTE',
    title: 'Juggernaut Penghancur Benteng',
    baseHp: 420,
    moveSpeedMult: 0.78,
    structureDamageMult: 3.0,
    abilityCooldownP1: 4.8,
    abilityCooldownP2: 3.4,
    primaryColor: '#ef4444',
    rewardCurrency: 180,
    rewardXp: 240,
    rewardBlueprintId: 'bp_boss_brute_maul',
    rewardItems: [
      { itemCode: 'inti_baja', quantity: 2 },
      { itemCode: 'inti_mutagen_boss', quantity: 1 },
      { itemCode: 'besi_logam', quantity: 6 },
    ],
    preferredLocationLabel: 'Zona Industri & Perbatasan Markas',
  },
  screamer: {
    kind: 'screamer',
    name: 'THE SCREAMER',
    title: 'Banshee Sonik Pemanggil Horde',
    baseHp: 300,
    moveSpeedMult: 1.08,
    structureDamageMult: 1.2,
    abilityCooldownP1: 5.2,
    abilityCooldownP2: 3.6,
    primaryColor: '#c084fc',
    rewardCurrency: 165,
    rewardXp: 220,
    rewardBlueprintId: 'bp_boss_carbine_mk2',
    rewardItems: [
      { itemCode: 'modul_elektronik_taktis', quantity: 2 },
      { itemCode: 'obat_antibiotik', quantity: 2 },
      { itemCode: 'inti_mutagen_boss', quantity: 1 },
    ],
    preferredLocationLabel: 'Rumah Sakit & Pusat Kota',
  },
  abomination: {
    kind: 'abomination',
    name: 'THE ABOMINATION',
    title: 'Titan Mutasi Bio-Toksik',
    baseHp: 560,
    moveSpeedMult: 0.85,
    structureDamageMult: 2.2,
    abilityCooldownP1: 4.5,
    abilityCooldownP2: 3.0,
    primaryColor: '#4ade80',
    rewardCurrency: 250,
    rewardXp: 340,
    rewardBlueprintId: 'bp_boss_carbine_mk2',
    rewardItems: [
      { itemCode: 'inti_mutagen_boss', quantity: 2 },
      { itemCode: 'blueprint_senjata_militer', quantity: 1 },
      { itemCode: 'inti_baja', quantity: 2 },
    ],
    preferredLocationLabel: 'Zona Militer & Reruntuhan Kota',
  },
  stalker: {
    kind: 'stalker',
    name: 'THE STALKER',
    title: 'Pemburu Bayangan Apex',
    baseHp: 340,
    moveSpeedMult: 1.38,
    structureDamageMult: 1.3,
    abilityCooldownP1: 4.0,
    abilityCooldownP2: 2.7,
    primaryColor: '#38bdf8',
    rewardCurrency: 200,
    rewardXp: 260,
    rewardBlueprintId: 'bp_boss_brute_maul',
    rewardItems: [
      { itemCode: 'komponen_logam', quantity: 6 },
      { itemCode: 'kit_perbaikan', quantity: 2 },
      { itemCode: 'inti_mutagen_boss', quantity: 1 },
    ],
    preferredLocationLabel: 'Hutan Tropis & Tepi Sungai',
  },
};

export const BOSS_ROTATION_ORDER: BossKind[] = ['brute', 'screamer', 'abomination', 'stalker'];

export function createInitialBossEventState(): BossEventState {
  return {
    nextScheduledDay: 5,
    lastBossDay: 0,
    activeBossKind: null,
    activeBossId: null,
    defeatedBossKinds: [],
    totalBossesDefeated: 0,
    activeEventTitle: null,
  };
}

export function spawnUniqueBossZombie(
  kind: BossKind,
  x: number,
  z: number,
  difficultyMult = 1.0
): ZombieInstance {
  const spec = BOSS_ARCHETYPE_SPECS[kind];
  const hp = Math.round(spec.baseHp * Math.max(0.75, Math.min(1.8, difficultyMult)));
  return {
    id: `boss_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    archetype: 'boss',
    bossKind: kind,
    bossName: `${spec.name} · ${spec.title}`,
    bossPhase: 1,
    bossAbilityCooldown: 3.0,
    bossSummonCooldown: kind === 'screamer' ? 7.5 : 12.0,
    bossLungeCooldown: kind === 'stalker' ? 3.5 : 9.0,
    variant: kind === 'brute' ? 'keamanan' : kind === 'screamer' ? 'medis' : 'rusak',
    x,
    z,
    spawnX: x,
    spawnZ: z,
    rotation: 0,
    health: hp,
    maxHealth: hp,
    state: 'Chasing',
    targetX: x,
    targetZ: z,
    attackCooldown: 0.9,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 2,
    shirtColor: spec.primaryColor,
  };
}

/**
 * Evaluates Day-based Boss Event Schedule (Day 5 Brute -> Day 10 Screamer -> Day 15 Abomination -> Day 20 Stalker).
 */
export function stepBossEventScheduler(params: {
  bossEvent: BossEventState;
  dayCount: number;
  playerX: number;
  playerZ: number;
  zombies: ZombieInstance[];
  difficultyMult: number;
}): {
  nextBossEvent: BossEventState;
  spawnedBoss: ZombieInstance | null;
  announcement: string | null;
} {
  const { bossEvent, dayCount, playerX, playerZ, zombies, difficultyMult } = params;
  const hasAliveBoss = zombies.some((z) => z.archetype === 'boss' && z.state !== 'Dead' && z.health > 0);
  if (hasAliveBoss) {
    return { nextBossEvent: bossEvent, spawnedBoss: null, announcement: null };
  }

  if (dayCount >= bossEvent.nextScheduledDay && dayCount > bossEvent.lastBossDay) {
    const idx = Math.floor(Math.max(0, (dayCount - 5) / 5)) % BOSS_ROTATION_ORDER.length;
    const kind = BOSS_ROTATION_ORDER[idx];
    const spec = BOSS_ARCHETYPE_SPECS[kind];
    const ang = (dayCount * 1.7) % (Math.PI * 2);
    const dist = 24;
    const bx = Math.round((playerX + Math.sin(ang) * dist) * 10) / 10;
    const bz = Math.round((playerZ + Math.cos(ang) * dist) * 10) / 10;
    const boss = spawnUniqueBossZombie(kind, bx, bz, difficultyMult);

    return {
      nextBossEvent: {
        ...bossEvent,
        lastBossDay: dayCount,
        nextScheduledDay: dayCount + 5,
        activeBossKind: kind,
        activeBossId: boss.id,
        activeEventTitle: `BOSS EVENT: ${spec.name} (${spec.title})`,
      },
      spawnedBoss: boss,
      announcement: `⚠️ BOSS MUNCUL! ${spec.name} — ${spec.title} terdeteksi di dekatmu!`,
    };
  }

  return { nextBossEvent: bossEvent, spawnedBoss: null, announcement: null };
}

export function recordBossDefeat(
  bossEvent: BossEventState,
  bossKind: BossKind
): {
  nextBossEvent: BossEventState;
  rewards: {
    currency: number;
    xp: number;
    blueprintId: string;
    items: { itemCode: string; quantity: number }[];
    bossTitle: string;
  };
} {
  const spec = BOSS_ARCHETYPE_SPECS[bossKind] || BOSS_ARCHETYPE_SPECS.brute;
  const defeatedSet = new Set<BossKind>(bossEvent.defeatedBossKinds || []);
  defeatedSet.add(bossKind);
  return {
    nextBossEvent: {
      ...bossEvent,
      activeBossKind: null,
      activeBossId: null,
      activeEventTitle: null,
      defeatedBossKinds: Array.from(defeatedSet),
      totalBossesDefeated: (bossEvent.totalBossesDefeated || 0) + 1,
    },
    rewards: {
      currency: spec.rewardCurrency,
      xp: spec.rewardXp,
      blueprintId: spec.rewardBlueprintId,
      items: spec.rewardItems,
      bossTitle: spec.name,
    },
  };
}

export function createInitialEvacuationState(): EvacuationState {
  return {
    status: 'idle',
    remainingSeconds: EVAC_HOLDOUT_SECONDS,
    totalSeconds: EVAC_HOLDOUT_SECONDS,
    towerX: EVAC_TOWER_POS.x,
    towerZ: EVAC_TOWER_POS.z,
    wavesSpawned: 0,
    victoryAcknowledged: false,
  };
}

export function startEvacuationHoldout(current: EvacuationState): EvacuationState {
  if (current.status === 'holding' || current.status === 'evacuated') return current;
  return {
    ...current,
    status: 'holding',
    remainingSeconds: current.totalSeconds || EVAC_HOLDOUT_SECONDS,
    wavesSpawned: 0,
    victoryAcknowledged: false,
  };
}

export function stepEvacuationHoldout(
  current: EvacuationState,
  dt: number
): {
  next: EvacuationState;
  shouldSpawnWave: boolean;
  completedNow: boolean;
} {
  if (current.status !== 'holding') {
    return { next: current, shouldSpawnWave: false, completedNow: false };
  }

  const nextRemaining = Math.max(0, current.remainingSeconds - dt);
  const elapsed = current.totalSeconds - nextRemaining;
  const expectedWaves = Math.floor(elapsed / 22) + 1;
  const shouldSpawnWave = expectedWaves > current.wavesSpawned && nextRemaining > 4;

  if (nextRemaining <= 0) {
    return {
      next: {
        ...current,
        status: 'evacuated',
        remainingSeconds: 0,
        evacuatedAt: Date.now(),
      },
      shouldSpawnWave: false,
      completedNow: true,
    };
  }

  return {
    next: {
      ...current,
      remainingSeconds: nextRemaining,
      wavesSpawned: shouldSpawnWave ? expectedWaves : current.wavesSpawned,
    },
    shouldSpawnWave,
    completedNow: false,
  };
}

export function spawnEvacuationHordeWave(
  towerX: number,
  towerZ: number,
  waveNum: number
): ZombieInstance[] {
  const count = Math.min(8, 4 + waveNum);
  const out: ZombieInstance[] = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + waveNum * 0.7;
    const dist = 16 + (i % 2) * 3;
    const x = Math.round((towerX + Math.cos(angle) * dist) * 10) / 10;
    const z = Math.round((towerZ + Math.sin(angle) * dist) * 10) / 10;
    const arch = i === 0 && waveNum >= 2 ? 'brute' : i % 2 === 0 ? 'sprinter' : 'runner';
    const hp = arch === 'brute' ? 185 : 85;
    out.push({
      id: `evac_z_${waveNum}_${now}_${i}`,
      archetype: arch,
      variant: 'keamanan',
      x,
      z,
      spawnX: x,
      spawnZ: z,
      rotation: Math.atan2(towerX - x, towerZ - z),
      health: hp,
      maxHealth: hp,
      state: 'Chasing',
      targetX: towerX,
      targetZ: towerZ,
      attackCooldown: 0.8,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 1,
      shirtColor: '#991b1b',
    });
  }
  return out;
}

export function calculateVictoryRank(params: {
  survivorLevel: number;
  zombieKills: number;
  bossesDefeated: number;
  deaths: number;
}): 'S' | 'A' | 'B' | 'C' {
  const score =
    params.survivorLevel * 12 +
    params.zombieKills * 2 +
    params.bossesDefeated * 60 -
    params.deaths * 35;
  if (score >= 220) return 'S';
  if (score >= 130) return 'A';
  if (score >= 65) return 'B';
  return 'C';
}

// ============================================================================
// MULTI-PHASE 4-BOSS ABILITIES, TELEGRAPH AOE, SUMMONS & STALKER AMBUSH ENGINE
// ============================================================================
export interface BossStepResult {
  activeBoss: ZombieInstance | null;
  telegraphs: BossTelegraphZone[];
  playerHitDamage: number;
  playerHitKind: 'slam' | 'toxic_nova' | 'sonic_scream' | 'ambush_lunge' | 'acid_pool' | null;
  playerDisoriented: boolean;
  phaseTwoTriggered: boolean;
  screamerAlertRadius: number;
  summonedMinions: ZombieInstance[];
  detonatedZones: BossTelegraphZone[];
}

export function stepBossAbilities(params: {
  zombies: ZombieInstance[];
  telegraphs: BossTelegraphZone[];
  playerX: number;
  playerZ: number;
  isPlayerDodging: boolean;
  dt: number;
}): BossStepResult {
  const { zombies, playerX, playerZ, isPlayerDodging, dt } = params;
  const telegraphs = params.telegraphs.map((t) => ({ ...t, elapsed: t.elapsed + dt }));
  const detonatedZones: BossTelegraphZone[] = [];
  const survivingTelegraphs: BossTelegraphZone[] = [];
  let playerHitDamage = 0;
  let playerHitKind: BossStepResult['playerHitKind'] = null;
  let playerDisoriented = false;
  let phaseTwoTriggered = false;
  let screamerAlertRadius = 0;
  const summonedMinions: ZombieInstance[] = [];

  // Resolve telegraph detonations
  for (const t of telegraphs) {
    if (t.elapsed >= t.duration) {
      detonatedZones.push(t);
      const dist = Math.hypot(playerX - t.x, playerZ - t.z);
      if (dist <= t.radius && !isPlayerDodging) {
        playerHitDamage += t.damage;
        if (t.kind === 'toxic_nova' || t.kind === 'acid_pool') {
          playerHitKind = t.kind;
        } else if (t.kind === 'sonic_scream') {
          playerHitKind = 'sonic_scream';
          playerDisoriented = true;
        } else if (t.kind === 'ambush_lunge') {
          playerHitKind = 'ambush_lunge';
        } else {
          playerHitKind = 'slam';
        }
      }
    } else {
      survivingTelegraphs.push(t);
    }
  }

  // Locate nearest engaged alive boss within 28m
  let activeBoss: ZombieInstance | null = null;
  let bestDist = 28;
  for (const z of zombies) {
    if (z.archetype !== 'boss' || z.state === 'Dead' || z.health <= 0) continue;
    const d = Math.hypot(z.x - playerX, z.z - playerZ);
    if (d < bestDist) {
      bestDist = d;
      activeBoss = z;
    }
  }

  if (activeBoss) {
    const kind: BossKind = activeBoss.bossKind || 'brute';
    activeBoss.bossKind = kind;
    const spec = BOSS_ARCHETYPE_SPECS[kind];
    if (!activeBoss.bossName) {
      activeBoss.bossName = `${spec.name} · ${spec.title}`;
    }

    const prevPhase = activeBoss.bossPhase || 1;
    const hpRatio = activeBoss.health / Math.max(1, activeBoss.maxHealth);
    if (kind === 'abomination' && hpRatio <= 0.3 && prevPhase < 3) {
      activeBoss.bossPhase = 3;
      phaseTwoTriggered = true;
    } else if (hpRatio <= 0.55 && prevPhase === 1) {
      activeBoss.bossPhase = 2;
      phaseTwoTriggered = true;
    } else if (!activeBoss.bossPhase) {
      activeBoss.bossPhase = 1;
    }

    const isEnraged = (activeBoss.bossPhase || 1) >= 2;
    activeBoss.bossAbilityCooldown = Math.max(0, (activeBoss.bossAbilityCooldown ?? 3.5) - dt);
    activeBoss.bossSummonCooldown = Math.max(0, (activeBoss.bossSummonCooldown ?? 10.0) - dt);

    // Handle active Stalker Dash burst motion
    if ((activeBoss.bossDashTimer || 0) > 0) {
      activeBoss.bossDashTimer = Math.max(0, (activeBoss.bossDashTimer || 0) - dt);
      activeBoss.x += (activeBoss.bossDashVx || 0) * dt;
      activeBoss.z += (activeBoss.bossDashVz || 0) * dt;
    }

    // Distinct Attack Patterns per Boss Archetype!
    if (activeBoss.bossAbilityCooldown <= 0 && bestDist <= 14.5) {
      const now = Date.now();
      if (kind === 'brute') {
        // THE BRUTE: Heavy Ground Smash Cleave
        survivingTelegraphs.push({
          id: `bt_brute_${now}`,
          sourceZombieId: activeBoss.id,
          x: playerX,
          z: playerZ,
          radius: isEnraged ? 3.8 : 3.2,
          kind: 'slam',
          elapsed: 0,
          duration: isEnraged ? 1.1 : 1.35,
          damage: isEnraged ? 28 : 20,
        });
        activeBoss.windupTimer = 0.7;
      } else if (kind === 'screamer') {
        // THE SCREAMER: Expanding Sonic Shockwave + alerts zombies within 38m!
        survivingTelegraphs.push({
          id: `bt_scream_${now}`,
          sourceZombieId: activeBoss.id,
          x: activeBoss.x,
          z: activeBoss.z,
          radius: isEnraged ? 6.2 : 5.0,
          kind: 'sonic_scream',
          elapsed: 0,
          duration: 1.2,
          damage: isEnraged ? 18 : 13,
        });
        screamerAlertRadius = 38;
      } else if (kind === 'abomination') {
        // THE ABOMINATION: Multi-Phase Acid Pool + Toxic Nova
        const atkKind: 'toxic_nova' | 'acid_pool' | 'slam' =
          activeBoss.bossPhase === 3
            ? 'toxic_nova'
            : Math.floor(now / 1000) % 2 === 0
            ? 'acid_pool'
            : 'slam';
        survivingTelegraphs.push({
          id: `bt_abom_${now}`,
          sourceZombieId: activeBoss.id,
          x: atkKind === 'toxic_nova' ? activeBoss.x : playerX,
          z: atkKind === 'toxic_nova' ? activeBoss.z : playerZ,
          radius: atkKind === 'toxic_nova' ? 4.8 : 3.4,
          kind: atkKind,
          elapsed: 0,
          duration: isEnraged ? 1.15 : 1.45,
          damage: activeBoss.bossPhase === 3 ? 30 : 22,
        });
      } else {
        // THE STALKER: Fast Ambush Dash Lunge toward player!
        const dx = playerX - activeBoss.x;
        const dz = playerZ - activeBoss.z;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        const dashSpeed = isEnraged ? 15.5 : 12.5;
        activeBoss.bossDashTimer = 0.34;
        activeBoss.bossDashVx = (dx / d) * dashSpeed;
        activeBoss.bossDashVz = (dz / d) * dashSpeed;
        activeBoss.rotation = Math.atan2(dx, dz);
        survivingTelegraphs.push({
          id: `bt_stalk_${now}`,
          sourceZombieId: activeBoss.id,
          x: playerX,
          z: playerZ,
          radius: 2.5,
          kind: 'ambush_lunge',
          elapsed: 0,
          duration: 0.72,
          damage: isEnraged ? 26 : 19,
        });
      }
      activeBoss.bossAbilityCooldown = isEnraged ? spec.abilityCooldownP2 : spec.abilityCooldownP1;
    }

    // Minion Summoning (The Screamer summons constantly; others summon in Phase 2+)
    const canSummon = kind === 'screamer' || isEnraged;
    if (canSummon && activeBoss.bossSummonCooldown <= 0 && bestDist <= 18) {
      const aliveMinions = zombies.filter(
        (z) => z.state !== 'Dead' && z.id.startsWith('boss_minion_')
      ).length;
      const cap = kind === 'screamer' ? 4 : 3;
      if (aliveMinions < cap) {
        const now = Date.now();
        const count = kind === 'screamer' ? 2 : 1 + (isEnraged ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const ang = (i === 0 ? 1 : -1) * 1.15 + activeBoss.rotation;
          const mx = Math.round((activeBoss.x + Math.cos(ang) * 3.4) * 10) / 10;
          const mz = Math.round((activeBoss.z + Math.sin(ang) * 3.4) * 10) / 10;
          summonedMinions.push({
            id: `boss_minion_${now}_${i}`,
            archetype: kind === 'abomination' ? 'toxic' : 'sprinter',
            variant: 'rusak',
            x: mx,
            z: mz,
            spawnX: mx,
            spawnZ: mz,
            rotation: activeBoss.rotation,
            health: 55,
            maxHealth: 55,
            state: 'Chasing',
            targetX: playerX,
            targetZ: playerZ,
            attackCooldown: 0.9,
            windupTimer: 0,
            hitFlashTimer: 0,
            koTimer: 0,
            stateTimer: 1,
            shirtColor: kind === 'screamer' ? '#7e22ce' : '#991b1b',
          });
        }
      }
      activeBoss.bossSummonCooldown = kind === 'screamer' ? 9.5 : 14.0;
    }
  }

  return {
    activeBoss,
    telegraphs: survivingTelegraphs,
    playerHitDamage,
    playerHitKind,
    playerDisoriented,
    phaseTwoTriggered,
    screamerAlertRadius,
    summonedMinions,
    detonatedZones,
  };
}
