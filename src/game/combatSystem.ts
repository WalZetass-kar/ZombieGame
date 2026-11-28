import { INDONESIAN_ITEMS } from './itemsData';
import { checkBuildingCollision } from './rules';
import {
  AttackSwingEffect,
  AutoAimMode,
  CharacterAttributes,
  CharacterSkills,
  InventoryItemInstance,
  PlayerStructure,
  Projectile2D,
  TargetPriorityMode,
  ThrownExplosionEffect,
  WeaponSwingStyle,
  WorldBuilding,
  ZombieInstance,
} from './types';

export interface WeaponCombatProfile {
  weaponCode: string;
  isRanged: boolean;
  style: WeaponSwingStyle;
  damage: number;
  range: number;
  cooldownSec: number;
  arcHalfAngle: number; // Radians from aim center (melee)
  maxMeleeTargets: number;
  knockbackForce: number;
  staminaCost: number;
  soundRadius: number;
  ammoCapacity: number;
  ammoCode?: string;
  projectileSpeed: number;
  pelletCount: number;
  spreadRadians: number;
  recoilKick: number; // camera trauma & spread buildup per shot
  critChance: number; // 0..1 base headshot/crit probability
  critMultiplier: number;
  armorPenetration: number; // 0..1 fraction of zombie armor bypassed
  effectColor: string;
}

export interface CombatHitResult {
  zombieId: string;
  x: number;
  z: number;
  damage: number;
  isCrit: boolean;
  isHeadshot?: boolean;
  killed: boolean;
  isBoss: boolean;
  archetype: ZombieInstance['archetype'];
  damageKind?: 'melee' | 'ranged' | 'headshot' | 'explosive' | 'fire';
}

export interface AutoTargetOptions {
  autoAimMode?: AutoAimMode;
  targetPriority?: TargetPriorityMode;
  targetLockEnabled?: boolean;
  buildings?: WorldBuilding[];
  structures?: PlayerStructure[];
}

export function getWeaponCombatProfile(weaponCode: string): WeaponCombatProfile {
  const def = INDONESIAN_ITEMS[weaponCode] || INDONESIAN_ITEMS.parang_baja;
  const stats = def.weaponStats || {
    type: 'melee',
    damage: 25,
    attackSpeed: 1.5,
    range: 2.4,
    accuracy: 0.9,
    soundRadius: 4.0,
  };

  const isRanged = stats.type === 'ranged';
  let style: WeaponSwingStyle = 'slash';
  let arcHalfAngle = 1.2;
  let maxMeleeTargets = 3;
  let knockbackForce = 5.2;
  let effectColor = '#f8fafc';
  let projectileSpeed = 32;
  let pelletCount = 1;
  let spreadRadians = Math.max(0.02, (1 - (stats.accuracy || 0.9)) * 0.42);
  let recoilKick = 0.14;
  let critChance = 0.2;
  let critMultiplier = 1.55;
  let armorPenetration = 0.15;

  if (isRanged) {
    style = 'ranged';
    arcHalfAngle = 0.25;
    maxMeleeTargets = 1;
    effectColor = '#fef08a';

    if (weaponCode === 'shotgun_taktis') {
      projectileSpeed = 28;
      pelletCount = 5;
      spreadRadians = 0.22;
      knockbackForce = 7.4;
      recoilKick = 0.34;
      critChance = 0.22;
      critMultiplier = 1.5;
      armorPenetration = 0.25;
    } else if (weaponCode === 'senapan_berburu') {
      projectileSpeed = 44;
      pelletCount = 1;
      spreadRadians = 0.015;
      knockbackForce = 5.2;
      recoilKick = 0.28;
      critChance = 0.34;
      critMultiplier = 1.85;
      armorPenetration = 0.65;
    } else {
      // pistol_g2 & sidearms
      projectileSpeed = 34;
      pelletCount = 1;
      spreadRadians = 0.045;
      knockbackForce = 3.2;
      recoilKick = 0.14;
      critChance = 0.24;
      critMultiplier = 1.65;
      armorPenetration = 0.3;
    }
  } else if (weaponCode === 'tombak_bambu') {
    style = 'thrust';
    arcHalfAngle = 0.62;
    maxMeleeTargets = 3;
    knockbackForce = 6.2;
    critChance = 0.24;
    critMultiplier = 1.6;
    armorPenetration = 0.35;
    effectColor = '#bef264';
  } else if (
    weaponCode === 'palu_besi' ||
    weaponCode === 'kapak_sederhana' ||
    weaponCode === 'kapak_kayu' ||
    weaponCode === 'perkakas_bengkel'
  ) {
    style = 'heavy';
    arcHalfAngle = 1.3;
    maxMeleeTargets = 4;
    knockbackForce = 8.4;
    critChance = 0.2;
    critMultiplier = 1.65;
    armorPenetration = 0.5;
    effectColor = '#fdba74';
  } else if (weaponCode === 'pisau_dapur') {
    style = 'stab';
    arcHalfAngle = 0.9;
    maxMeleeTargets = 2;
    knockbackForce = 3.2;
    critChance = 0.34;
    critMultiplier = 1.75;
    armorPenetration = 0.2;
    effectColor = '#e2e8f0';
  } else {
    // parang_baja & default melee blade
    style = 'slash';
    arcHalfAngle = 1.25;
    maxMeleeTargets = 4;
    knockbackForce = 5.8;
    critChance = 0.24;
    critMultiplier = 1.55;
    armorPenetration = 0.25;
    effectColor = '#fef08a';
  }

  return {
    weaponCode: def.code,
    isRanged,
    style,
    damage: stats.damage,
    range: isRanged ? stats.range : Math.max(stats.range, 2.3),
    cooldownSec: Math.max(0.24, 1 / Math.max(0.4, stats.attackSpeed || 1.5)),
    arcHalfAngle,
    maxMeleeTargets,
    knockbackForce,
    staminaCost: isRanged ? 2 : style === 'heavy' ? 10 : style === 'stab' ? 4 : 6,
    soundRadius: stats.soundRadius || (isRanged ? 28 : 4.5),
    ammoCapacity: stats.ammoCapacity || (isRanged ? 12 : 0),
    ammoCode: stats.ammoCode || (isRanged ? 'amunisi_9mm' : undefined),
    projectileSpeed,
    pelletCount,
    spreadRadians,
    recoilKick,
    critChance,
    critMultiplier,
    armorPenetration,
    effectColor,
  };
}

/**
 * Computes zombie natural armor reduction (0..0.35) based on archetype & uniform variant.
 */
export function getZombieArmorRating(z: ZombieInstance): number {
  let armor = 0;
  if (z.archetype === 'boss') armor += 0.32;
  else if (z.archetype === 'tank' || z.archetype === 'tanker' || z.archetype === 'brute') armor += 0.24;
  else if (z.variant === 'keamanan') armor += 0.14;
  else if (z.variant === 'pekerja') armor += 0.08;
  return Math.min(0.4, armor);
}

/**
 * Returns true if there is an unobstructed Line-of-Sight ray between (x0,z0) and (x1,z1),
 * rejecting targets hidden behind solid building walls or barricades.
 */
export function hasLineOfSight(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  buildings?: WorldBuilding[],
  structures?: PlayerStructure[]
): boolean {
  if ((!buildings || buildings.length === 0) && (!structures || structures.length === 0)) {
    return true;
  }
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  if (dist <= 0.65) return true;

  const stepSize = 0.38;
  const steps = Math.max(2, Math.ceil(dist / stepSize));
  const bList = buildings || [];
  const sList = structures || [];

  // Sample interior points excluding endpoints where player/zombie body stands
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = x0 + dx * t;
    const sz = z0 + dz * t;
    if (checkBuildingCollision(sx, sz, 0.14, bList, sList)) {
      return false;
    }
  }
  return true;
}

/**
 * Shortest signed angular difference from a -> b in [-PI, PI].
 */
export function shortestAngleDelta(fromAngle: number, toAngle: number): number {
  let d = (toAngle - fromAngle) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Smoothly applies Aim Assist angular magnetism from player's raw aim direction
 * toward an auto-aim target, scaled by Auto Aim Mode ('off' | 'low' | 'high') & Aim Sensitivity.
 */
export function applyAimAssistAngle(
  rawAngle: number,
  targetAngle: number,
  mode: AutoAimMode = 'high',
  aimSensitivity = 1.0,
  isHardLocked = false
): number {
  if (isHardLocked) return targetAngle;
  if (mode === 'off') return rawAngle;

  const delta = shortestAngleDelta(rawAngle, targetAngle);
  const absDelta = Math.abs(delta);
  const sens = Math.max(0.5, Math.min(2.0, aimSensitivity));

  if (mode === 'low') {
    // Low assist: only gently magnetizes targets already within ±42 deg of aim cone
    const maxCone = 0.74;
    if (absDelta > maxCone) return rawAngle;
    const pull = Math.min(0.75, 0.45 * sens);
    return rawAngle + delta * pull;
  }

  // High assist: strong lock-on snap inside wide combat cone
  const pull = Math.min(1.0, 0.88 * sens);
  return rawAngle + delta * pull;
}

function getZombieThreatWeight(z: ZombieInstance): number {
  let bonus = 0;
  if (z.archetype === 'boss') bonus += 6.5;
  else if (z.archetype === 'screamer' || z.archetype === 'toxic') bonus += 4.2;
  else if (z.archetype === 'sprinter' || z.archetype === 'runner') bonus += 3.8;
  else if (z.archetype === 'tank' || z.archetype === 'tanker' || z.archetype === 'brute') bonus += 3.0;
  if (z.state === 'Attacking') bonus += 3.5;
  else if (z.state === 'Chasing') bonus += 1.6;
  return bonus;
}

/**
 * Finds the best live, visible (LOS-checked) zombie target within effective weapon range.
 * Respects Auto Aim strength ('off' | 'low' | 'high'), Target Lock, and Target Priority ('nearest' | 'facing' | 'threat').
 */
export function findAutoTargetZombie(
  playerX: number,
  playerZ: number,
  facingAngle: number,
  zombies: ZombieInstance[],
  maxRange: number,
  lockedZombieId?: string | null,
  options?: AutoTargetOptions
): ZombieInstance | null {
  const mode: AutoAimMode = options?.autoAimMode || 'high';
  const priority: TargetPriorityMode = options?.targetPriority || 'facing';
  const lockEnabled = options?.targetLockEnabled !== false;
  const buildings = options?.buildings;
  const structures = options?.structures;

  // 1. Validate active Target Lock first (must be alive, in range, and visible via LOS)
  if (lockedZombieId && lockEnabled) {
    const locked = zombies.find(
      (z) =>
        z.id === lockedZombieId &&
        z.state !== 'Dead' &&
        z.health > 0 &&
        Math.hypot(z.x - playerX, z.z - playerZ) <= maxRange * 1.18
    );
    if (locked && hasLineOfSight(playerX, playerZ, locked.x, locked.z, buildings, structures)) {
      return locked;
    }
  }

  if (mode === 'off') return null;

  // Cone restriction for Low vs High auto-aim
  const maxAngleCone = mode === 'low' ? 0.78 : Math.PI; // Low: ~45 deg cone; High: full tactical sweep

  let best: ZombieInstance | null = null;
  let bestScore = Infinity;

  for (const z of zombies) {
    if (z.state === 'Dead' || z.health <= 0) continue;
    const dx = z.x - playerX;
    const dz = z.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange) continue;

    const angleTo = Math.atan2(dx, dz);
    const diff = Math.abs(shortestAngleDelta(facingAngle, angleTo));

    // In 'low' mode, only assist targets in front cone (or immediate melee danger < 1.8m)
    if (mode === 'low' && diff > maxAngleCone && dist > 1.8) continue;

    // Never target zombies hidden behind walls or barricades
    if (!hasLineOfSight(playerX, playerZ, z.x, z.z, buildings, structures)) continue;

    let score = dist;
    if (priority === 'nearest') {
      score = dist + diff * 0.25;
    } else if (priority === 'threat') {
      score = dist * 0.85 + diff * 0.5 - getZombieThreatWeight(z);
    } else {
      // 'facing' default: strongly prefers enemies in player's facing direction + close threats
      const angleWeight = dist < 1.8 ? 0.35 : 1.45;
      score = dist + diff * angleWeight - (z.state === 'Attacking' ? 0.8 : 0);
    }

    if (score < bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best;
}

/**
 * Returns sorted list of valid, visible (LOS) zombies within lock-on range for manual target cycling.
 */
export function getLockableZombiesInRange(
  playerX: number,
  playerZ: number,
  zombies: ZombieInstance[],
  maxRange: number,
  buildings?: WorldBuilding[],
  structures?: PlayerStructure[]
): ZombieInstance[] {
  return zombies
    .filter(
      (z) =>
        z.state !== 'Dead' &&
        z.health > 0 &&
        Math.hypot(z.x - playerX, z.z - playerZ) <= maxRange &&
        hasLineOfSight(playerX, playerZ, z.x, z.z, buildings, structures)
    )
    .sort(
      (a, b) =>
        Math.hypot(a.x - playerX, a.z - playerZ) - Math.hypot(b.x - playerX, b.z - playerZ)
    );
}

export function computeWeaponDamage(
  profile: WeaponCombatProfile,
  attrs: CharacterAttributes,
  skills: CharacterSkills,
  weaponUpgradeLevel: number,
  critSeed: number,
  targetZombie?: ZombieInstance
): { damage: number; isCrit: boolean; isHeadshot: boolean } {
  const skillBonus = profile.isRanged
    ? 1 + (skills.Firearms - 1) * 0.1
    : 1 + (skills.Melee - 1) * 0.08 + (skills.Strength - 1) * 0.05;

  const tierMult =
    weaponUpgradeLevel >= 4
      ? 2.25
      : weaponUpgradeLevel === 3
      ? 1.75
      : weaponUpgradeLevel === 2
      ? 1.35
      : 1.0;

  const panicPenalty = attrs.panic > 55 ? 0.88 : 1.0;
  const roll = (Math.sin(critSeed * 17.31 + 1.9) + 1) * 0.5; // deterministic 0..1
  const skillCritBonus = profile.isRanged ? (skills.Firearms - 1) * 0.02 : (skills.Melee - 1) * 0.015;
  const effectiveCritChance = Math.min(0.55, profile.critChance + skillCritBonus);
  const isCrit = attrs.panic < 75 && roll > 1 - effectiveCritChance;
  const isHeadshot = isCrit && (profile.isRanged || profile.style === 'stab' || profile.style === 'thrust');

  // Zombie armor mitigation (partially bypassed by weapon armorPenetration & headshots)
  const rawArmor = targetZombie ? getZombieArmorRating(targetZombie) : 0;
  const pen = isHeadshot ? Math.min(0.9, profile.armorPenetration + 0.35) : profile.armorPenetration;
  const armorFactor = 1 - rawArmor * (1 - pen);

  const damage = Math.max(
    5,
    Math.round(
      profile.damage *
        tierMult *
        skillBonus *
        panicPenalty *
        armorFactor *
        (isCrit ? profile.critMultiplier : 1.0)
    )
  );
  return { damage, isCrit, isHeadshot };
}

/**
 * Resolves a directional melee cleave/thrust/heavy/stab hitbox attack with LOS wall protection
 * and 3-hit combo arc variation.
 */
export function executeMeleeAttack(params: {
  playerX: number;
  playerZ: number;
  aimAngle: number;
  weaponCode: string;
  weaponUpgradeLevel?: number;
  comboStep?: number;
  attrs: CharacterAttributes;
  skills: CharacterSkills;
  zombies: ZombieInstance[];
  buildings?: WorldBuilding[];
  structures?: PlayerStructure[];
  seed?: number;
}): {
  updatedZombies: ZombieInstance[];
  hits: CombatHitResult[];
  swingEffect: AttackSwingEffect;
  profile: WeaponCombatProfile;
} {
  const profile = getWeaponCombatProfile(params.weaponCode);
  const comboStep = (params.comboStep || 0) % 3;
  const comboDamageMult = comboStep === 2 ? 1.18 : 1.0;
  const comboKnockMult = comboStep === 2 ? 1.22 : 1.0;

  // Collect candidates within exact weapon range, directional arc, AND clear Line-of-Sight
  const candidates: Array<{ idx: number; dist: number; dx: number; dz: number }> = [];
  for (let i = 0; i < params.zombies.length; i++) {
    const z = params.zombies[i];
    if (z.state === 'Dead' || z.health <= 0) continue;
    const dx = z.x - params.playerX;
    const dz = z.z - params.playerZ;
    const dist = Math.hypot(dx, dz);
    // Hard range enforcement: never hit zombies outside weapon reach (+0.35m zombie body radius)
    if (dist > profile.range + 0.35) continue;

    const angleTo = Math.atan2(dx, dz);
    const diff = Math.abs(shortestAngleDelta(params.aimAngle, angleTo));

    if (diff <= profile.arcHalfAngle || dist <= 1.2) {
      if (!hasLineOfSight(params.playerX, params.playerZ, z.x, z.z, params.buildings, params.structures)) {
        continue;
      }
      candidates.push({ idx: i, dist, dx, dz });
    }
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const chosen = candidates.slice(0, profile.maxMeleeTargets);
  const hitIndices = new Set(chosen.map((c) => c.idx));
  const hits: CombatHitResult[] = [];
  let anyCritHit = false;

  const updatedZombies = params.zombies.map((z, idx) => {
    if (!hitIndices.has(idx)) return z;
    const dx = z.x - params.playerX;
    const dz = z.z - params.playerZ;
    const dist = Math.max(0.05, Math.hypot(dx, dz));
    const dmgRoll = computeWeaponDamage(
      profile,
      params.attrs,
      params.skills,
      params.weaponUpgradeLevel || 1,
      (params.seed ?? Date.now()) * 0.01 + params.playerX + idx * 3.1,
      z
    );
    const damage = Math.max(5, Math.round(dmgRoll.damage * comboDamageMult));
    if (dmgRoll.isCrit) anyCritHit = true;

    const newHp = Math.max(0, z.health - damage);
    const killed = newHp === 0;
    const knockScale =
      z.archetype === 'boss'
        ? 0.25
        : z.archetype === 'tank' || z.archetype === 'tanker' || z.archetype === 'brute'
        ? 0.45
        : 1.0;

    const hitDamageKind = dmgRoll.isHeadshot ? ('headshot' as const) : ('melee' as const);
    hits.push({
      zombieId: z.id,
      x: z.x,
      z: z.z,
      damage,
      isCrit: dmgRoll.isCrit,
      isHeadshot: dmgRoll.isHeadshot,
      killed,
      isBoss: z.archetype === 'boss',
      archetype: z.archetype,
      damageKind: hitDamageKind,
    });

    return {
      ...z,
      health: newHp,
      hitFlashTimer: 0.18,
      staggerTimer: killed ? 0 : z.archetype === 'runner' || z.archetype === 'sprinter' ? 0.3 : 0.22,
      lastDamageKind: hitDamageKind,
      knockbackVx: (dx / dist) * profile.knockbackForce * comboKnockMult * knockScale,
      knockbackVz: (dz / dist) * profile.knockbackForce * comboKnockMult * knockScale,
      state: killed ? ('Dead' as const) : ('Chasing' as const),
      koTimer: killed ? 0.55 : z.koTimer,
      deathProgress: killed ? 0.05 : z.deathProgress,
      windupTimer: killed ? 0 : Math.max(0, z.windupTimer - 0.15),
    };
  });

  const swingDuration = profile.style === 'heavy' ? 0.24 : profile.style === 'stab' ? 0.13 : 0.18;
  const comboStyle: WeaponSwingStyle =
    comboStep === 2 && profile.style === 'slash' ? 'heavy' : profile.style;
  const swingEffect: AttackSwingEffect = {
    id: `sw_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    x: params.playerX,
    z: params.playerZ,
    angle: params.aimAngle + (comboStep === 1 ? -0.14 : comboStep === 2 ? 0 : 0.14),
    range: profile.range,
    arcHalfAngle: profile.arcHalfAngle * (comboStep === 2 ? 1.12 : 1.0),
    style: comboStyle,
    color: anyCritHit || comboStep === 2 ? '#facc15' : profile.effectColor,
    life: swingDuration,
    maxLife: swingDuration,
  };

  return { updatedZombies, hits, swingEffect, profile };
}

export function reloadActiveWeapon(
  inventory: InventoryItemInstance[],
  equippedWeaponId?: string
): {
  reloaded: boolean;
  loadedAmount: number;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const wepIdx = inventory.findIndex((i) =>
    equippedWeaponId
      ? i.id === equippedWeaponId
      : i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats?.type === 'ranged'
  );
  if (wepIdx < 0) {
    return { reloaded: false, loadedAmount: 0, updatedInventory: inventory, message: 'No firearm equipped' };
  }
  const wep = inventory[wepIdx];
  const profile = getWeaponCombatProfile(wep.itemCode);
  if (!profile.isRanged || !profile.ammoCode) {
    return { reloaded: false, loadedAmount: 0, updatedInventory: inventory, message: 'Melee weapon' };
  }

  const currentLoaded = wep.ammoLoaded ?? 0;
  const needed = Math.max(0, profile.ammoCapacity - currentLoaded);
  if (needed <= 0) {
    return { reloaded: false, loadedAmount: 0, updatedInventory: inventory, message: 'Magazine Full' };
  }

  let available = 0;
  for (const slot of inventory) {
    if (slot.itemCode === profile.ammoCode) available += slot.quantity;
  }
  if (available <= 0) {
    return { reloaded: false, loadedAmount: 0, updatedInventory: inventory, message: 'Out of Ammo' };
  }

  const takeTotal = Math.min(needed, available);
  let remainingTake = takeTotal;
  const updatedInventory = inventory
    .map((slot, idx) => {
      if (idx === wepIdx) {
        return { ...slot, ammoLoaded: currentLoaded + takeTotal };
      }
      if (slot.itemCode === profile.ammoCode && remainingTake > 0) {
        const deduct = Math.min(slot.quantity, remainingTake);
        remainingTake -= deduct;
        return { ...slot, quantity: slot.quantity - deduct };
      }
      return slot;
    })
    .filter((slot) => slot.quantity > 0);

  return {
    reloaded: true,
    loadedAmount: takeTotal,
    updatedInventory,
    message: `Reloaded +${takeTotal}`,
  };
}

/**
 * Fires real world projectiles for ranged weapons, consuming loaded magazine ammunition,
 * applying distinct weapon ballistics, multi-pellet shotgun spreads, and cumulative recoil.
 */
export function spawnRangedProjectiles(params: {
  playerX: number;
  playerZ: number;
  aimAngle: number;
  weaponSlot: InventoryItemInstance;
  inventory: InventoryItemInstance[];
  attrs: CharacterAttributes;
  skills: CharacterSkills;
  recoilBloom?: number; // extra radians from rapid fire recoil
  seed?: number;
}): {
  fired: boolean;
  outOfAmmo: boolean;
  projectiles: Projectile2D[];
  updatedInventory: InventoryItemInstance[];
  profile: WeaponCombatProfile;
  muzzleEffect: AttackSwingEffect | null;
} {
  const profile = getWeaponCombatProfile(params.weaponSlot.itemCode);
  let nextInventory = params.inventory;
  let slot = nextInventory.find((i) => i.id === params.weaponSlot.id) || params.weaponSlot;

  let ammoLoaded = typeof slot.ammoLoaded === 'number' ? slot.ammoLoaded : profile.ammoCapacity;

  if (ammoLoaded <= 0) {
    const reloadTry = reloadActiveWeapon(nextInventory, slot.id);
    if (!reloadTry.reloaded) {
      return {
        fired: false,
        outOfAmmo: true,
        projectiles: [],
        updatedInventory: nextInventory,
        profile,
        muzzleEffect: null,
      };
    }
    nextInventory = reloadTry.updatedInventory;
    slot = nextInventory.find((i) => i.id === params.weaponSlot.id) || slot;
    ammoLoaded = slot.ammoLoaded ?? 0;
  }

  // Deduct 1 round from magazine
  nextInventory = nextInventory.map((s) =>
    s.id === slot.id ? { ...s, ammoLoaded: Math.max(0, ammoLoaded - 1) } : s
  );

  const { damage, isCrit } = computeWeaponDamage(
    profile,
    params.attrs,
    params.skills,
    slot.upgradeLevel || 1,
    (params.seed ?? Date.now()) * 0.013 + params.playerZ
  );

  const projectiles: Projectile2D[] = [];
  const muzzleX = params.playerX + Math.sin(params.aimAngle) * 0.65;
  const muzzleZ = params.playerZ + Math.cos(params.aimAngle) * 0.65;
  const totalSpread = profile.spreadRadians + (params.recoilBloom || 0);

  for (let p = 0; p < profile.pelletCount; p++) {
    const jitter =
      profile.pelletCount > 1
        ? (p / (profile.pelletCount - 1) - 0.5) * totalSpread * 2
        : Math.sin((params.seed ?? 1) + p * 7) * 0.5 * totalSpread;
    const ang = params.aimAngle + jitter;
    projectiles.push({
      id: `proj_${Date.now()}_${p}_${Math.random().toString(36).slice(2, 5)}`,
      x: muzzleX,
      z: muzzleZ,
      prevX: muzzleX,
      prevZ: muzzleZ,
      vx: Math.sin(ang) * profile.projectileSpeed,
      vz: Math.cos(ang) * profile.projectileSpeed,
      damage,
      isCrit,
      weaponCode: profile.weaponCode,
      rangeRemaining: profile.range,
      color: isCrit ? '#facc15' : '#fef08a',
      life: Math.min(1.5, profile.range / profile.projectileSpeed + 0.08),
    });
  }

  const muzzleEffect: AttackSwingEffect = {
    id: `muz_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    x: muzzleX,
    z: muzzleZ,
    angle: params.aimAngle,
    range: profile.pelletCount > 1 ? 2.4 : 1.6,
    arcHalfAngle: profile.pelletCount > 1 ? 0.42 : 0.28,
    style: 'ranged',
    color: '#fef08a',
    life: 0.09,
    maxLife: 0.09,
  };

  return {
    fired: true,
    outOfAmmo: false,
    projectiles,
    updatedInventory: nextInventory,
    profile,
    muzzleEffect,
  };
}

/**
 * Advances all active projectiles, checking wall collisions (bullets never penetrate solid walls)
 * and zombie hitboxes with armor reduction & headshot crit feedback.
 */
export function stepProjectiles(params: {
  projectiles: Projectile2D[];
  zombies: ZombieInstance[];
  buildings: WorldBuilding[];
  structures: PlayerStructure[];
  dt: number;
}): {
  remainingProjectiles: Projectile2D[];
  updatedZombies: ZombieInstance[];
  hits: CombatHitResult[];
  wallImpacts: Array<{ x: number; z: number }>;
} {
  if (params.projectiles.length === 0) {
    return {
      remainingProjectiles: [],
      updatedZombies: params.zombies,
      hits: [],
      wallImpacts: [],
    };
  }

  const nextZombies = params.zombies.map((z) => ({ ...z }));
  const remainingProjectiles: Projectile2D[] = [];
  const hits: CombatHitResult[] = [];
  const wallImpacts: Array<{ x: number; z: number }> = [];

  for (const proj of params.projectiles) {
    const stepDist = Math.hypot(proj.vx * params.dt, proj.vz * params.dt);
    const nx = proj.x + proj.vx * params.dt;
    const nz = proj.z + proj.vz * params.dt;
    const nextLife = proj.life - params.dt;
    const nextRange = proj.rangeRemaining - stepDist;

    // Multi-point wall collision along bullet segment so fast bullets never tunnel through thin walls!
    const subSteps = Math.max(1, Math.ceil(stepDist / 0.35));
    let hitWall = false;
    let wallX = nx;
    let wallZ = nz;
    for (let s = 1; s <= subSteps; s++) {
      const t = s / subSteps;
      const sx = proj.x + (nx - proj.x) * t;
      const sz = proj.z + (nz - proj.z) * t;
      if (checkBuildingCollision(sx, sz, 0.15, params.buildings, params.structures)) {
        hitWall = true;
        wallX = sx;
        wallZ = sz;
        break;
      }
    }
    if (hitWall) {
      wallImpacts.push({ x: wallX, z: wallZ });
      continue;
    }

    // Check zombie hit along segment (prev -> next)
    let hitZombieIdx = -1;
    let bestT = Infinity;
    for (let zi = 0; zi < nextZombies.length; zi++) {
      const z = nextZombies[zi];
      if (z.state === 'Dead' || z.health <= 0) continue;
      const segDx = nx - proj.x;
      const segDz = nz - proj.z;
      const segLenSq = segDx * segDx + segDz * segDz;
      let t = 0;
      if (segLenSq > 1e-6) {
        t = Math.max(0, Math.min(1, ((z.x - proj.x) * segDx + (z.z - proj.z) * segDz) / segLenSq));
      }
      const closestX = proj.x + segDx * t;
      const closestZ = proj.z + segDz * t;
      const hitRadius =
        z.archetype === 'boss' || z.archetype === 'tank' || z.archetype === 'tanker' ? 0.95 : 0.74;
      if (Math.hypot(z.x - closestX, z.z - closestZ) <= hitRadius && t < bestT) {
        bestT = t;
        hitZombieIdx = zi;
      }
    }

    if (hitZombieIdx >= 0) {
      const target = nextZombies[hitZombieIdx];
      const profile = getWeaponCombatProfile(proj.weaponCode);
      const rawArmor = getZombieArmorRating(target);
      const pen = proj.isCrit ? Math.min(0.9, profile.armorPenetration + 0.35) : profile.armorPenetration;
      const finalDamage = Math.max(5, Math.round(proj.damage * (1 - rawArmor * (1 - pen))));

      const newHp = Math.max(0, target.health - finalDamage);
      const killed = newHp === 0;
      const speedLen = Math.max(0.01, Math.hypot(proj.vx, proj.vz));
      const knockScale = target.archetype === 'boss' ? 0.2 : 0.7;

      const projDamageKind = proj.isCrit ? ('headshot' as const) : ('ranged' as const);
      target.health = newHp;
      target.hitFlashTimer = 0.16;
      target.staggerTimer = killed ? 0 : target.archetype === 'runner' || target.archetype === 'sprinter' ? 0.24 : 0.16;
      target.lastDamageKind = projDamageKind;
      target.knockbackVx = (proj.vx / speedLen) * profile.knockbackForce * knockScale;
      target.knockbackVz = (proj.vz / speedLen) * profile.knockbackForce * knockScale;
      if (killed) {
        target.state = 'Dead';
        target.koTimer = 0.55;
        target.deathProgress = 0.05;
        target.windupTimer = 0;
      } else if (target.state !== 'Attacking') {
        target.state = 'Chasing';
      }

      hits.push({
        zombieId: target.id,
        x: target.x,
        z: target.z,
        damage: finalDamage,
        isCrit: proj.isCrit,
        isHeadshot: proj.isCrit,
        killed,
        isBoss: target.archetype === 'boss',
        archetype: target.archetype,
        damageKind: projDamageKind,
      });
      continue;
    }

    if (nextLife > 0 && nextRange > 0) {
      remainingProjectiles.push({
        ...proj,
        prevX: proj.x,
        prevZ: proj.z,
        x: nx,
        z: nz,
        life: nextLife,
        rangeRemaining: nextRange,
      });
    }
  }

  return { remainingProjectiles, updatedZombies: nextZombies, hits, wallImpacts };
}

/**
 * Resolves a thrown explosive (Frag Grenade or Molotov Cocktail) at world coordinates (throwX, throwZ).
 * Applies radial AoE damage with distance falloff, outward knockback, stagger, and death transitions.
 */
export function executeThrowableExplosion(params: {
  throwX: number;
  throwZ: number;
  kind: 'grenade' | 'molotov';
  zombies: ZombieInstance[];
  seed?: number;
}): {
  updatedZombies: ZombieInstance[];
  hits: CombatHitResult[];
  explosionEffect: ThrownExplosionEffect;
  soundRadius: number;
} {
  const radius = params.kind === 'grenade' ? 5.2 : 4.6;
  const maxDamage = params.kind === 'grenade' ? 185 : 135;
  const baseKnock = params.kind === 'grenade' ? 11.5 : 6.0;
  const hits: CombatHitResult[] = [];

  const updatedZombies = params.zombies.map((z) => {
    if (z.state === 'Dead' || z.health <= 0) return z;
    const dx = z.x - params.throwX;
    const dz = z.z - params.throwZ;
    const dist = Math.hypot(dx, dz);
    if (dist > radius) return z;

    const falloff = Math.max(0.38, 1 - (dist / (radius + 0.5)) * 0.65);
    const damage = Math.max(25, Math.round(maxDamage * falloff));
    const newHp = Math.max(0, z.health - damage);
    const killed = newHp === 0;
    const safeDist = Math.max(0.1, dist);
    const knockScale =
      z.archetype === 'boss' ? 0.35 : z.archetype === 'tank' || z.archetype === 'tanker' ? 0.55 : 1.0;

    const expDamageKind = params.kind === 'molotov' ? ('fire' as const) : ('explosive' as const);
    hits.push({
      zombieId: z.id,
      x: z.x,
      z: z.z,
      damage,
      isCrit: dist < radius * 0.45,
      killed,
      isBoss: z.archetype === 'boss',
      archetype: z.archetype,
      damageKind: expDamageKind,
    });

    return {
      ...z,
      health: newHp,
      hitFlashTimer: 0.24,
      staggerTimer: killed ? 0 : 0.38,
      lastDamageKind: expDamageKind,
      knockbackVx: (dx / safeDist) * baseKnock * knockScale,
      knockbackVz: (dz / safeDist) * baseKnock * knockScale,
      state: killed ? ('Dead' as const) : ('Chasing' as const),
      koTimer: killed ? 0.55 : z.koTimer,
      deathProgress: killed ? 0.05 : z.deathProgress,
      windupTimer: 0,
    };
  });

  const life = params.kind === 'grenade' ? 0.55 : 0.85;
  const explosionEffect: ThrownExplosionEffect = {
    id: `exp_${Date.now()}_${params.seed ?? 0}_${Math.random().toString(36).slice(2, 5)}`,
    x: params.throwX,
    z: params.throwZ,
    radius,
    kind: params.kind,
    life,
    maxLife: life,
  };

  return {
    updatedZombies,
    hits,
    explosionEffect,
    soundRadius: params.kind === 'grenade' ? 36 : 24,
  };
}
