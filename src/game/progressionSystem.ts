import {
  DailyRewardState,
  PerkModifierSummary,
  StageModeState,
  SurvivorPerkDef,
  SurvivorProgressionState,
  ZombieArchetype,
  ZombieInstance,
} from './types';

export const MAX_SURVIVOR_LEVEL = 50;

export const SURVIVOR_PERKS: SurvivorPerkDef[] = [
  {
    id: 'iron_grip',
    name: 'Genggaman Baja',
    branch: 'Combat',
    requiredLevel: 1,
    description: '+15% damage serangan melee & jarak knockback lebih kuat.',
    icon: '⚔️',
  },
  {
    id: 'quick_hands',
    name: 'Tangan Cepat',
    branch: 'Combat',
    requiredLevel: 2,
    description: 'Reload senjata api 25% lebih cepat & fire rate +10%.',
    icon: '🔫',
  },
  {
    id: 'deadeye',
    name: 'Bidikan Mematikan',
    branch: 'Combat',
    requiredLevel: 4,
    description: '+12% peluang Headshot/Crit & +25% bonus damage kritikal.',
    icon: '🎯',
  },
  {
    id: 'adrenaline_rush',
    name: 'Adrenalin Tempur',
    branch: 'Combat',
    requiredLevel: 6,
    description: 'Setiap eliminasi zombie memulihkan +6 HP & +15 Stamina.',
    icon: '🩸',
  },
  {
    id: 'pack_mule',
    name: 'Ransel Ekspedisi',
    branch: 'Survival',
    requiredLevel: 1,
    description: '+10 kg kapasitas maksimum tas & penyimpanan lapangan.',
    icon: '🎒',
  },
  {
    id: 'field_medic',
    name: 'Medis Lapangan',
    branch: 'Survival',
    requiredLevel: 2,
    description: '+30% efektivitas penyembuhan medkit, perban & makanan.',
    icon: '🩹',
  },
  {
    id: 'night_stalker',
    name: 'Pengintai Malam',
    branch: 'Survival',
    requiredLevel: 3,
    description: '+25% jarak sorot senter malam & -20% jangkauan deteksi zombie.',
    icon: '🔦',
  },
  {
    id: 'iron_lungs',
    name: 'Paru-Paru Baja',
    branch: 'Survival',
    requiredLevel: 5,
    description: '-25% konsumsi stamina saat lari & +12% kecepatan gerak.',
    icon: '⚡',
  },
  {
    id: 'master_harvester',
    name: 'Penebang & Penambang Ahli',
    branch: 'Engineering',
    requiredLevel: 1,
    description: '+1 hasil ekstra setiap menebang pohon, menambang batu, atau besi.',
    icon: '🪓',
  },
  {
    id: 'fortifier',
    name: 'Arsitek Benteng',
    branch: 'Engineering',
    requiredLevel: 3,
    description: '+25% HP maksimum struktur pertahanan & barikade markas.',
    icon: '🧱',
  },
  {
    id: 'green_thumb',
    name: 'Tangan Dingin Kebun',
    branch: 'Engineering',
    requiredLevel: 4,
    description: '+50% kecepatan tumbuh kebun markas & +1 hasil panen ekstra.',
    icon: '🌱',
  },
  {
    id: 'generator_tech',
    name: 'Teknisi Generator',
    branch: 'Engineering',
    requiredLevel: 5,
    description: '-35% pemakaian BBM generator & +30% damage turret markas.',
    icon: '⚙️',
  },
];

export function createInitialSurvivorProgression(): SurvivorProgressionState {
  return {
    level: 1,
    xp: 0,
    totalXp: 0,
    perkPoints: 1, // Starter 1 perk point so players can immediately feel progression
    unlockedPerks: [],
    stageClearedLevel: 0,
  };
}

export function getXpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_SURVIVOR_LEVEL, Math.floor(level)));
  return Math.round(100 + (lv - 1) * 75 + (lv - 1) * (lv - 1) * 18);
}

export function grantSurvivorXp(
  current: SurvivorProgressionState,
  amount: number
): {
  next: SurvivorProgressionState;
  leveledUp: boolean;
  levelsGained: number;
  newLevel: number;
} {
  const gain = Math.max(0, Math.round(amount));
  if (gain <= 0) {
    return { next: current, leveledUp: false, levelsGained: 0, newLevel: current.level };
  }

  let level = Math.max(1, Math.min(MAX_SURVIVOR_LEVEL, current.level));
  let xp = Math.max(0, current.xp) + gain;
  const totalXp = Math.max(0, current.totalXp) + gain;
  let perkPoints = Math.max(0, current.perkPoints);
  let levelsGained = 0;

  while (level < MAX_SURVIVOR_LEVEL) {
    const req = getXpRequiredForLevel(level);
    if (xp < req) break;
    xp -= req;
    level += 1;
    perkPoints += 1;
    levelsGained += 1;
  }

  if (level >= MAX_SURVIVOR_LEVEL) {
    xp = Math.min(xp, getXpRequiredForLevel(MAX_SURVIVOR_LEVEL));
  }

  return {
    next: {
      ...current,
      level,
      xp,
      totalXp,
      perkPoints,
    },
    leveledUp: levelsGained > 0,
    levelsGained,
    newLevel: level,
  };
}

export function unlockSurvivorPerk(
  current: SurvivorProgressionState,
  perkId: string
): { ok: boolean; reason?: string; next: SurvivorProgressionState } {
  const def = SURVIVOR_PERKS.find((p) => p.id === perkId);
  if (!def) return { ok: false, reason: 'Perk tidak ditemukan.', next: current };
  if (current.unlockedPerks.includes(perkId)) {
    return { ok: false, reason: 'Perk sudah dibuka.', next: current };
  }
  if (current.level < def.requiredLevel) {
    return {
      ok: false,
      reason: `Butuh Survivor Lv. ${def.requiredLevel}.`,
      next: current,
    };
  }
  if (current.perkPoints < 1) {
    return { ok: false, reason: 'Poin Perk tidak cukup. Naikkan level dulu!', next: current };
  }

  return {
    ok: true,
    next: {
      ...current,
      perkPoints: current.perkPoints - 1,
      unlockedPerks: [...current.unlockedPerks, perkId],
    },
  };
}

export function computePerkModifiers(unlockedPerks: string[] = []): PerkModifierSummary {
  const has = (id: string) => unlockedPerks.includes(id);
  return {
    meleeDamageMult: has('iron_grip') ? 1.15 : 1.0,
    reloadSpeedMult: has('quick_hands') ? 0.75 : 1.0,
    fireRateMult: has('quick_hands') ? 1.1 : 1.0,
    critChanceBonus: has('deadeye') ? 0.12 : 0,
    critDamageBonus: has('deadeye') ? 0.25 : 0,
    healOnKill: has('adrenaline_rush') ? 6 : 0,
    staminaOnKill: has('adrenaline_rush') ? 15 : 0,
    extraCarryKg: has('pack_mule') ? 10 : 0,
    healingPowerMult: has('field_medic') ? 1.3 : 1.0,
    flashlightRangeMult: has('night_stalker') ? 1.25 : 1.0,
    stealthDetectionMult: has('night_stalker') ? 0.8 : 1.0,
    staminaDrainMult: has('iron_lungs') ? 0.75 : 1.0,
    moveSpeedMult: has('iron_lungs') ? 1.12 : 1.0,
    harvestBonusQty: has('master_harvester') ? 1 : 0,
    structureHpMult: has('fortifier') ? 1.25 : 1.0,
    cropGrowthMult: has('green_thumb') ? 1.5 : 1.0,
    cropYieldBonus: has('green_thumb') ? 1 : 0,
    generatorFuelMult: has('generator_tech') ? 0.65 : 1.0,
    turretDamageMult: has('generator_tech') ? 1.3 : 1.0,
  };
}

export function getXpForZombieArchetype(archetype: ZombieArchetype): number {
  switch (archetype) {
    case 'boss':
      return 180;
    case 'tank':
    case 'tanker':
    case 'brute':
      return 55;
    case 'screamer':
    case 'toxic':
    case 'sprinter':
    case 'runner':
      return 32;
    default:
      return 22;
  }
}

export interface StageLevelSpec {
  stageLevel: number;
  title: string;
  zombieCount: number;
  hasBoss: boolean;
  bossName?: string;
  hpScale: number;
  rewardXp: number;
  rewardKpn: number;
  rewardItemCode: string;
  rewardItemQty: number;
  archetypes: ZombieArchetype[];
}

export function getStageLevelSpec(stageLevel: number): StageLevelSpec {
  const lv = Math.max(1, Math.floor(stageLevel));
  const hasBoss = lv % 3 === 0 || lv % 5 === 0;
  const zombieCount = Math.min(28, 5 + lv * 2);
  const hpScale = 1 + (lv - 1) * 0.14;

  let archetypes: ZombieArchetype[] = ['shambler', 'walker'];
  let title = `Level ${lv} — Gerombolan Pemula`;
  let rewardItemCode = 'amunisi_9mm';
  let rewardItemQty = 10;

  if (lv === 2) {
    archetypes = ['shambler', 'walker', 'sprinter'];
    title = `Level ${lv} — Pelari Malam`;
    rewardItemCode = 'perban_steril';
    rewardItemQty = 3;
  } else if (lv === 3) {
    archetypes = ['walker', 'sprinter', 'screamer', 'toxic'];
    title = `Level ${lv} — Serbuan Racun & Mini-Boss`;
    rewardItemCode = 'medkit_taktis';
    rewardItemQty = 1;
  } else if (lv === 4) {
    archetypes = ['sprinter', 'runner', 'toxic', 'tank'];
    title = `Level ${lv} — Pendobrak Barikade`;
    rewardItemCode = 'granat_tangan';
    rewardItemQty = 2;
  } else if (lv === 5) {
    archetypes = ['sprinter', 'screamer', 'toxic', 'brute', 'tank'];
    title = `Level ${lv} — Komandan Mutan`;
    rewardItemCode = 'shotgun_taktis';
    rewardItemQty = 1;
  } else if (lv >= 6) {
    archetypes = ['runner', 'sprinter', 'screamer', 'toxic', 'brute', 'tank'];
    title = `Level ${lv} — Zona Kritis Tier ${lv}`;
    rewardItemCode = lv % 2 === 0 ? 'inti_baja' : 'granat_tangan';
    rewardItemQty = 2;
  }

  return {
    stageLevel: lv,
    title,
    zombieCount,
    hasBoss,
    bossName: hasBoss
      ? lv % 5 === 0
        ? `KOMANDAN MUTAN STAGE ${lv}`
        : `ALPHA PENDOBRAK STAGE ${lv}`
      : undefined,
    hpScale,
    rewardXp: 70 + lv * 35,
    rewardKpn: 60 + lv * 35,
    rewardItemCode,
    rewardItemQty,
    archetypes,
  };
}

export function createInitialStageModeState(enabled = false, stageLevel = 1): StageModeState {
  const spec = getStageLevelSpec(stageLevel);
  return {
    enabled,
    stageLevel: spec.stageLevel,
    phase: 'prep',
    prepSecondsLeft: 10,
    zombiesTotal: spec.zombieCount + (spec.hasBoss ? 1 : 0),
    zombiesRemaining: spec.zombieCount + (spec.hasBoss ? 1 : 0),
    bossSpawned: false,
    totalStageKills: 0,
    lastRewardText: null,
  };
}

export function spawnStageWaveZombies(
  stageLevel: number,
  centerX: number,
  centerZ: number
): ZombieInstance[] {
  const spec = getStageLevelSpec(stageLevel);
  const spawned: ZombieInstance[] = [];
  const now = Date.now();
  const baseRadius = 15.5;

  for (let i = 0; i < spec.zombieCount; i++) {
    const angle = (i / spec.zombieCount) * Math.PI * 2 + (stageLevel * 0.45);
    const radius = baseRadius + (i % 3) * 2.4;
    const x = Math.round((centerX + Math.cos(angle) * radius) * 10) / 10;
    const z = Math.round((centerZ + Math.sin(angle) * radius) * 10) / 10;
    const arch = spec.archetypes[i % spec.archetypes.length];
    const baseHp =
      arch === 'tank' || arch === 'brute'
        ? 165
        : arch === 'toxic' || arch === 'screamer'
        ? 95
        : arch === 'sprinter' || arch === 'runner'
        ? 75
        : 65;
    const hp = Math.round(baseHp * spec.hpScale);

    spawned.push({
      id: `stage_z_${stageLevel}_${now}_${i}`,
      archetype: arch,
      variant: arch === 'tank' || arch === 'brute' ? 'keamanan' : arch === 'toxic' ? 'medis' : 'sipil',
      x,
      z,
      spawnX: x,
      spawnZ: z,
      rotation: Math.atan2(centerX - x, centerZ - z),
      health: hp,
      maxHealth: hp,
      state: 'Chasing',
      targetX: centerX,
      targetZ: centerZ,
      attackCooldown: 0.8,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 1.0,
      shirtColor: arch === 'toxic' ? '#16a34a' : arch === 'tank' ? '#475569' : '#7f1d1d',
      stageSpawned: true,
    });
  }

  if (spec.hasBoss) {
    const bx = Math.round((centerX + 16.5) * 10) / 10;
    const bz = Math.round((centerZ + 4.5) * 10) / 10;
    const bossHp = Math.round(420 * spec.hpScale);
    spawned.push({
      id: `stage_boss_${stageLevel}_${now}`,
      archetype: 'boss',
      variant: 'keamanan',
      bossName: spec.bossName || `STAGE BOSS LV.${stageLevel}`,
      bossPhase: 1,
      bossAbilityCooldown: 4.5,
      bossSummonCooldown: 14,
      x: bx,
      z: bz,
      spawnX: bx,
      spawnZ: bz,
      rotation: Math.PI,
      health: bossHp,
      maxHealth: bossHp,
      state: 'Chasing',
      targetX: centerX,
      targetZ: centerZ,
      attackCooldown: 1.0,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 1.0,
      shirtColor: '#7f1d1d',
      stageSpawned: true,
    });
  }

  return spawned;
}

export interface DailyRewardBonusItem {
  itemCode: string;
  qty: number;
}

export interface DailyRewardTier {
  day: number; // 1..7
  title: string;
  badge?: string;
  currency: number;
  xp: number;
  itemCode: string;
  itemQty: number;
  bonusItems: DailyRewardBonusItem[];
}

export const DAILY_REWARD_TIERS: DailyRewardTier[] = [
  {
    day: 1,
    title: 'Paket Pemula Survival',
    currency: 200,
    xp: 100,
    itemCode: 'perban_steril',
    itemQty: 4,
    bonusItems: [
      { itemCode: 'air_mineral', qty: 3 },
      { itemCode: 'nasi_goreng_darurat', qty: 2 },
    ],
  },
  {
    day: 2,
    title: 'Supply Amunisi & Sidearm',
    currency: 300,
    xp: 140,
    itemCode: 'amunisi_9mm',
    itemQty: 30,
    bonusItems: [
      { itemCode: 'pistol_g2', qty: 1 },
      { itemCode: 'perban_steril', qty: 2 },
    ],
  },
  {
    day: 3,
    title: 'Paket Medis Darurat',
    currency: 420,
    xp: 190,
    itemCode: 'medkit_taktis',
    itemQty: 3,
    bonusItems: [
      { itemCode: 'obat_antibiotik', qty: 3 },
      { itemCode: 'kopi_tubruk_panas', qty: 4 },
    ],
  },
  {
    day: 4,
    title: 'Logistik Markas & BBM',
    currency: 550,
    xp: 250,
    itemCode: 'jeriken_bensin',
    itemQty: 4,
    bonusItems: [
      { itemCode: 'kayu_papan', qty: 12 },
      { itemCode: 'batu_bata', qty: 10 },
    ],
  },
  {
    day: 5,
    title: 'Paket Peledak Taktis',
    badge: 'BONUS BESAR',
    currency: 700,
    xp: 320,
    itemCode: 'granat_tangan',
    itemQty: 5,
    bonusItems: [
      { itemCode: 'molotov_rakitan', qty: 4 },
      { itemCode: 'medkit_taktis', qty: 2 },
    ],
  },
  {
    day: 6,
    title: 'Benteng Baja & Armor',
    badge: 'ELIT',
    currency: 900,
    xp: 420,
    itemCode: 'inti_baja',
    itemQty: 8,
    bonusItems: [
      { itemCode: 'besi_logam', qty: 14 },
      { itemCode: 'rompi_anti_peluru', qty: 1 },
    ],
  },
  {
    day: 7,
    title: 'Peti Legendaris Nusantara',
    badge: 'JACKPOT HARI 7',
    currency: 1500,
    xp: 650,
    itemCode: 'shotgun_taktis',
    itemQty: 1,
    bonusItems: [
      { itemCode: 'senapan_serbu_ss2', qty: 1 },
      { itemCode: 'granat_tangan', qty: 5 },
      { itemCode: 'medkit_taktis', qty: 3 },
    ],
  },
];

export function createInitialDailyRewardState(): DailyRewardState {
  return {
    streakDays: 0,
    lastClaimedDate: null,
    totalClaimedCount: 0,
  };
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(state: DailyRewardState, todayKey = getLocalDateKey()): boolean {
  return state.lastClaimedDate !== todayKey;
}

export function getNextDailyRewardTier(state: DailyRewardState): DailyRewardTier {
  const nextIndex = state.streakDays % DAILY_REWARD_TIERS.length;
  return DAILY_REWARD_TIERS[nextIndex];
}

export function claimDailyRewardState(
  state: DailyRewardState,
  todayKey = getLocalDateKey()
): { ok: boolean; tier?: DailyRewardTier; next: DailyRewardState } {
  if (!canClaimDailyReward(state, todayKey)) {
    return { ok: false, next: state };
  }
  const tier = getNextDailyRewardTier(state);
  const nextStreak = state.streakDays >= 7 ? 1 : state.streakDays + 1;
  return {
    ok: true,
    tier,
    next: {
      streakDays: nextStreak,
      lastClaimedDate: todayKey,
      totalClaimedCount: state.totalClaimedCount + 1,
    },
  };
}

/**
 * Merges two DailyRewardState snapshots safely so an older world save or delayed cloud load
 * never overwrites a newer claimed reward after a page refresh.
 */
export function mergeDailyRewardStates(
  primary: DailyRewardState,
  secondary: DailyRewardState
): DailyRewardState {
  const aDate = primary?.lastClaimedDate || '';
  const bDate = secondary?.lastClaimedDate || '';
  if (aDate !== bDate) {
    return aDate > bDate ? primary : secondary;
  }
  const aScore = (primary?.totalClaimedCount || 0) * 10 + (primary?.streakDays || 0);
  const bScore = (secondary?.totalClaimedCount || 0) * 10 + (secondary?.streakDays || 0);
  return bScore > aScore ? secondary : primary;
}
