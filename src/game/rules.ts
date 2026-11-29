import { INDONESIAN_ITEMS } from './itemsData';
import {
  BuildingPartState,
  BuildingPartType,
  CharacterAttributes,
  CharacterSkills,
  CompassDirection8,
  CoopPlayerRole,
  CraftingRecipeDefinition,
  DayNightPhase,
  EquipmentSlotType,
  ExplorationBiomeType,
  InventoryItemInstance,
  MarkasRoomId,
  MarkasRoomState,
  MarkasRoomType,
  NPCInstance,
  PixelResolutionMeta,
  PixelResolutionMode,
  PlayerStructure,
  SkillNotificationEvent,
  SurvivalLogCategory,
  SurvivalLogEntry,
  UpgradeMaterialTier,
  VehicleInstance,
  WeatherIndicatorMeta,
  WeatherType,
  WorldBuilding,
  ZombieArchetype,
  ZombieInstance,
} from './types';
import { createInitialBuildingParts, createInitialMarkasRooms } from './worldGen';
import { isPointInWater } from './worldEnvironment';

export function getCompassDirection8(rotationRad: number): CompassDirection8 {
  const twoPi = Math.PI * 2;
  const norm = ((rotationRad % twoPi) + twoPi) % twoPi;
  const sector = Math.round((norm / twoPi) * 8) % 8;
  const dirs: CompassDirection8[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  return dirs[sector];
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function applySkillGain(
  skills: CharacterSkills,
  skillName: keyof CharacterSkills,
  delta: number,
  actionLabel: string
): {
  updatedSkills: CharacterSkills;
  event: SkillNotificationEvent;
} {
  const prevValue = skills[skillName] || 1;
  const newValue = Math.round(clamp(prevValue + delta, 1, 10) * 100) / 100;
  const isWholeLevelUp = Math.floor(newValue) > Math.floor(prevValue);
  const updatedSkills: CharacterSkills = {
    ...skills,
    [skillName]: newValue,
  };
  const event: SkillNotificationEvent = {
    id: `skill_${skillName}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    skillName,
    newValue,
    delta: Math.round((newValue - prevValue) * 100) / 100,
    isWholeLevelUp,
    actionLabel,
    timestamp: Date.now(),
  };
  return { updatedSkills, event };
}

export function getChunkCoords(x: number, z: number, chunkSize = 32): { cx: number; cz: number; key: string } {
  const cx = Math.floor(x / chunkSize);
  const cz = Math.floor(z / chunkSize);
  return { cx, cz, key: `${cx},${cz}` };
}

export function calculateInventoryWeight(items: InventoryItemInstance[]): number {
  let total = 0;
  for (const slot of items) {
    const def = INDONESIAN_ITEMS[slot.itemCode];
    if (def) {
      total += def.weight * slot.quantity;
    }
  }
  return Math.round(total * 100) / 100;
}

export function calculatePlayerMovementSpeed(
  baseSpeed: number,
  attrs: CharacterAttributes,
  skills: CharacterSkills,
  isSprinting: boolean,
  isCrouching: boolean,
  currentWeight: number,
  maxWeight: number
): number {
  let speed = baseSpeed * (1 + (skills.Fitness - 1) * 0.03);

  if (isCrouching) {
    speed *= 0.58;
  } else if (isSprinting && attrs.stamina > 8) {
    speed *= 1.55;
  }

  // Fatigue slows movement
  if (attrs.fatigue > 65) {
    speed *= 0.72;
  } else if (attrs.fatigue > 40) {
    speed *= 0.88;
  }

  // Pain slows movement
  if (attrs.pain > 50) {
    speed *= 0.82;
  }

  // Progressive heavy backpack / overweight penalty (starts slowing sprint at >=85% load!)
  if (currentWeight >= maxWeight) {
    const overRatio = clamp((currentWeight - maxWeight) / Math.max(1, maxWeight), 0, 0.5);
    speed *= isSprinting ? 0.62 - overRatio * 0.35 : 0.74 - overRatio * 0.3;
  } else if (currentWeight >= maxWeight * 0.85) {
    speed *= isSprinting ? 0.80 : 0.90;
  }

  return Math.round(speed * 100) / 100;
}

export const RAIN_EXPOSURE_SAKIT_THRESHOLD = 8; // seconds of unsheltered rain exposure before contracting 'Sakit'

export function isPlayerSheltered(
  playerX: number,
  playerZ: number,
  buildings: WorldBuilding[],
  drivingVehicleId: string | null = null,
  nearCampfire = false
): boolean {
  if (drivingVehicleId || nearCampfire) {
    return true;
  }
  for (const b of buildings) {
    const halfW = b.width / 2;
    const halfD = b.depth / 2;
    if (Math.abs(playerX - b.x) <= halfW && Math.abs(playerZ - b.z) <= halfD) {
      return true;
    }
  }
  return false;
}

export function stepCharacterAttributes(
  attrs: CharacterAttributes,
  dt: number,
  isSprinting: boolean,
  isMoving: boolean,
  nearbyZombiesCount: number,
  weather: WeatherType,
  nearCampfire: boolean,
  isSheltered = false
): CharacterAttributes {
  const next: CharacterAttributes = {
    ...attrs,
    isSakit: Boolean(attrs.isSakit),
    rainExposureSeconds: attrs.rainExposureSeconds ?? 0,
  };

  // Rain exposure & 'Sakit' (Fever/Illness) status effect calculation
  const isRainingOrStorm = weather === 'Hujan' || weather === 'Badai';
  const sheltered = isSheltered || nearCampfire;

  if (isRainingOrStorm && !sheltered) {
    const exposureRate = weather === 'Badai' ? 1.5 : 1.0;
    next.rainExposureSeconds = Math.round(((next.rainExposureSeconds || 0) + dt * exposureRate) * 100) / 100;
    if (next.rainExposureSeconds >= RAIN_EXPOSURE_SAKIT_THRESHOLD) {
      next.isSakit = true;
      // Prolonged unsheltered rain exposure directly increases infection
      next.infection = clamp(Math.max(next.infection, 4) + dt * 1.15, 0, 100);
    }
  } else {
    // Drying off under shelter or clear weather reduces exposure counter,
    // but 'Sakit' (Fever/Illness) persists until treated with medicine
    next.rainExposureSeconds = Math.max(0, Math.round(((next.rainExposureSeconds || 0) - dt * 1.5) * 100) / 100);
  }

  // Hunger and Thirst slowly deplete
  next.hunger = clamp(next.hunger - dt * 0.14, 0, 100);
  next.thirst = clamp(next.thirst - dt * 0.19, 0, 100);

  // Fatigue increases slowly when active (and faster when 'Sakit')
  const sakitFatiguePenalty = next.isSakit ? 0.06 : 0;
  const fatigueRate = (isSprinting ? 0.25 : isMoving ? 0.08 : -0.05) + sakitFatiguePenalty;
  next.fatigue = clamp(next.fatigue + dt * fatigueRate, 0, 100);

  // Stamina cap depends on Hunger and Fatigue
  const maxStamina = clamp(
    100 - (next.hunger < 30 ? (30 - next.hunger) * 0.9 : 0) - (next.fatigue > 70 ? (next.fatigue - 70) * 0.8 : 0),
    25,
    100
  );

  if (isSprinting && isMoving) {
    next.stamina = clamp(next.stamina - dt * 16, 0, maxStamina);
  } else {
    const baseRegenRate = isMoving ? 8 : 16;
    // 'Sakit' status effect reduces stamina regeneration by 60% until treated with medicine
    const sakitRegenMult = next.isSakit ? 0.4 : 1.0;
    const regenRate = baseRegenRate * sakitRegenMult;
    next.stamina = clamp(next.stamina + dt * regenRate, 0, maxStamina);
  }

  // Panic & Stress based on nearby zombies
  if (nearbyZombiesCount > 0) {
    next.panic = clamp(next.panic + dt * nearbyZombiesCount * 7.5, 0, 100);
    next.stress = clamp(next.stress + dt * nearbyZombiesCount * 2.2, 0, 100);
  } else {
    next.panic = clamp(next.panic - dt * 9.0, 0, 100);
    next.stress = clamp(next.stress - dt * 2.5, 0, 100);
  }

  // Body temperature regulation (Indonesian tropical climate + rain/storm/infection/Sakit fever)
  let targetTemp = 36.8;
  if (isRainingOrStorm && !sheltered) {
    targetTemp = 35.8;
  } else if (isSprinting) {
    targetTemp = 37.5;
  }
  if (nearCampfire) {
    targetTemp = Math.max(targetTemp, 37.0);
  }
  if (next.isSakit) {
    targetTemp = Math.max(targetTemp, 38.5);
  }
  if (next.infection > 25) {
    targetTemp += (next.infection / 100) * 2.4; // Fever from infection
  }
  next.bodyTemp = Math.round((next.bodyTemp + (targetTemp - next.bodyTemp) * Math.min(1, dt * 0.5)) * 10) / 10;

  // Bleeding & Infection progression
  if (next.bleeding) {
    next.health = clamp(next.health - dt * 1.8, 0, 100);
    next.pain = clamp(next.pain + dt * 1.5, 0, 100);
  }
  if (next.isSakit || next.infection > 0) {
    const infectionRate = next.isSakit ? 0.45 : 0.35;
    next.infection = clamp(next.infection + dt * infectionRate, 0, 100);
    if (next.infection >= 100) {
      next.health = 0;
    } else if (next.infection > 60) {
      next.health = clamp(next.health - dt * 0.9, 0, 100);
    }
  }

  // Severe hunger or dehydration drains health
  if (next.hunger <= 0) {
    next.health = clamp(next.health - dt * 1.2, 0, 100);
  }
  if (next.thirst <= 0) {
    next.health = clamp(next.health - dt * 1.8, 0, 100);
  }

  return next;
}

export function consumeItemEffects(
  attrs: CharacterAttributes,
  itemCode: string
): { updated: CharacterAttributes; consumed: boolean; message: string } {
  const def = INDONESIAN_ITEMS[itemCode];
  if (!def || !def.consumableEffects) {
    return { updated: attrs, consumed: false, message: 'Item tidak dapat dikonsumsi langsung.' };
  }

  const fx = def.consumableEffects;
  const isMedicine = def.category === 'Medical' || (fx.infection || 0) < 0 || Boolean(fx.curesSakit);
  const infectionDelta = fx.infection ?? (def.category === 'Medical' && attrs.isSakit ? -15 : 0);

  const next: CharacterAttributes = {
    ...attrs,
    health: clamp(attrs.health + (fx.health || 0), 0, 100),
    stamina: clamp(attrs.stamina + (fx.stamina || 0), 0, 100),
    hunger: clamp(attrs.hunger + (fx.hunger || 0), 0, 100),
    thirst: clamp(attrs.thirst + (fx.thirst || 0), 0, 100),
    fatigue: clamp(attrs.fatigue + (fx.fatigue || 0), 0, 100),
    stress: clamp(attrs.stress + (fx.stress || 0), 0, 100),
    pain: clamp(attrs.pain + (fx.pain || 0), 0, 100),
    infection: clamp(attrs.infection + infectionDelta, 0, 100),
    bleeding: fx.stopBleeding ? false : attrs.bleeding,
    isSakit: isMedicine ? false : Boolean(attrs.isSakit),
    rainExposureSeconds: isMedicine ? 0 : attrs.rainExposureSeconds ?? 0,
    bodyTemp: isMedicine && attrs.isSakit ? 36.8 : attrs.bodyTemp,
  };

  return {
    updated: next,
    consumed: true,
    message: isMedicine && attrs.isSakit
      ? `Menggunakan ${def.name}. Status Sakit (Demam) sembuh & regenerasi stamina pulih!`
      : `Menggunakan ${def.name}.`,
  };
}

export function checkBuildingCollision(
  nx: number,
  nz: number,
  radius: number,
  buildings: WorldBuilding[],
  structures: PlayerStructure[]
): boolean {
  for (const b of buildings) {
    const halfW = b.width / 2;
    const halfD = b.depth / 2;
    const minX = b.x - halfW;
    const maxX = b.x + halfW;
    const minZ = b.z - halfD;
    const maxZ = b.z + halfD;

    const insideOuter =
      nx + radius > minX &&
      nx - radius < maxX &&
      nz + radius > minZ &&
      nz - radius < maxZ;

    if (!insideOuter) continue;

    // 1. Exterior Wall Shell Collision (Solid unless passing through an OPEN front door)
    const wallThick = 0.55;
    const insideInner =
      nx - radius > minX + wallThick &&
      nx + radius < maxX - wallThick &&
      nz - radius > minZ + wallThick &&
      nz + radius < maxZ - wallThick;

    if (!insideInner) {
      const distToDoor = Math.hypot(nx - b.doorX, nz - b.doorZ);
      const isDoorBreached = (b.parts?.pintu && b.parts.pintu.health <= 0) || Boolean(b.breached);
      const isWallBreached = b.parts?.dinding && b.parts.dinding.health <= 0;
      if ((b.doorOpen || isDoorBreached) && distToDoor < (isDoorBreached ? 1.85 : 1.35)) {
        // Allowed to pass through open or breached main entrance doorway
      } else if (isWallBreached) {
        // Exterior wall breached by zombie siege: zombies and players can cross perimeter!
      } else {
        return true;
      }
    }

    // 2. Interior Room Partition Wall Collision (Project Zomboid authentic indoor room walls)
    // East-West Partition dividing Front Room from Back Rooms at z in [b.z - 0.44, b.z - 0.14]
    // with an open interior doorway gap in the center x in [b.x - 1.05, b.x + 1.05]
    const hitsEWPartitionZ = nz + radius > b.z - 0.44 && nz - radius < b.z - 0.14;
    if (hitsEWPartitionZ) {
      const inCenterDoorway = nx - radius > b.x - 1.05 && nx + radius < b.x + 1.05;
      if (!inCenterDoorway) {
        return true;
      }
    }

    // North-South Partition dividing Back-West Room from Back-East Room at x in [b.x + 0.32, b.x + 0.58]
    // running from minZ + 0.3 to b.z - 1.25 (leaving an open doorway gap near b.z - 0.75)
    const hitsNSPartitionX = nx + radius > b.x + 0.32 && nx - radius < b.x + 0.58;
    const hitsNSPartitionZ = nz + radius > minZ + 0.3 && nz - radius < b.z - 1.25;
    if (hitsNSPartitionX && hitsNSPartitionZ) {
      return true;
    }

    // 3. Solid Interior Furniture Collision (Beds, Stoves, Lockers along back-north corners)
    const hitsBackWestFurniture =
      nx + radius > minX + 0.75 &&
      nx - radius < minX + 2.25 &&
      nz + radius > minZ + 0.55 &&
      nz - radius < minZ + 1.45;
    if (hitsBackWestFurniture) {
      return true;
    }

    const hitsBackEastFurniture =
      nx + radius > b.x + 1.15 &&
      nx - radius < maxX - 0.75 &&
      nz + radius > minZ + 0.55 &&
      nz - radius < minZ + 1.35;
    if (hitsBackEastFurniture) {
      return true;
    }
  }

  for (const s of structures) {
    if (s.type === 'api_unggun' || s.type === 'tempat_tidur' || s.type === 'lantai_papan') continue;
    if ((s.type === 'reinforced_gate' || s.type === 'reinforced_door' || s.type === 'pintu_kayu') && s.isOpen) {
      continue;
    }
    if (s.health <= 0) continue;
    const dist = Math.hypot(nx - s.x, nz - s.z);
    if (dist < radius + 0.75) {
      return true;
    }
  }

  return false;
}

/**
 * 10-State Zombie AI State Machine with 3 Distinct Archetype Behaviors:
 * - 'shambler': Balanced visual/sound seeker, steady pressure
 * - 'sprinter': Line-of-sight charger with visible windup telegraph before lunge
 * - 'tanker': Heavy siege breaker that prioritizes smashing player barricades/structures in its path
 */
export function stepZombieAI(
  zombie: ZombieInstance,
  playerX: number,
  playerZ: number,
  isPlayerCrouching: boolean,
  latestSound: { x: number; z: number; radius: number } | null,
  structures: PlayerStructure[],
  dt: number,
  activeAttackersCount: number,
  maxConcurrentAttackers = 4,
  buildings: WorldBuilding[] = [],
  allZombies: ZombieInstance[] = [],
  siegeTargetBuilding: WorldBuilding | null = null
): {
  zombie: ZombieInstance;
  playerDamageDealt: number;
  damagedStructureId: string | null;
  structureDamageDealt: number;
  damagedBuildingId: string | null;
  buildingDamageDealt: number;
} {
  const z = { ...zombie };
  let playerDamageDealt = 0;
  let damagedStructureId: string | null;
  damagedStructureId = null;
  let structureDamageDealt = 0;
  let damagedBuildingId: string | null = null;
  let buildingDamageDealt = 0;

  // Helper that moves zombie while respecting building walls (axis sliding) and anti-stacking
  const moveZombieSafely = (vx: number, vz: number) => {
    let sepX = 0;
    let sepZ = 0;
    for (const other of allZombies) {
      if (other.id === z.id || other.state === 'Dead') continue;
      const odx = z.x - other.x;
      const odz = z.z - other.z;
      const odist = Math.hypot(odx, odz);
      if (odist > 0.01 && odist < 0.92) {
        const push = (0.92 - odist) * 1.8;
        sepX += (odx / odist) * push;
        sepZ += (odz / odist) * push;
      }
    }

    const candX = clamp(z.x + (vx + sepX) * dt, -72, 72);
    const candZ = clamp(z.z + (vz + sepZ) * dt, -72, 72);

    if (buildings.length === 0) {
      z.x = candX;
      z.z = candZ;
      return;
    }

    if (!checkBuildingCollision(candX, z.z, 0.42, buildings, structures)) {
      z.x = candX;
    }
    if (!checkBuildingCollision(z.x, candZ, 0.42, buildings, structures)) {
      z.z = candZ;
    }
  };

  if (z.hitFlashTimer > 0) {
    z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);
  }

  if (z.state === 'Dead' || z.health <= 0 || (z.deathProgress ?? 0) > 0) {
    z.state = 'Dead';
    z.health = 0;
    z.windupTimer = 0;
    z.attackCooldown = 0;
    if (z.koTimer > 0) {
      z.koTimer = Math.max(0, z.koTimer - dt);
    }
    return {
      zombie: z,
      playerDamageDealt: 0,
      damagedStructureId: null,
      structureDamageDealt: 0,
      damagedBuildingId: null,
      buildingDamageDealt: 0,
    };
  }

  if (z.attackCooldown > 0) {
    z.attackCooldown = Math.max(0, z.attackCooldown - dt);
  }

  const distToPlayer = Math.hypot(playerX - z.x, playerZ - z.z);
  const archStats = getZombieArchetypeStats(z.archetype);
  const detectionRange = archStats.detectionRange * (isPlayerCrouching ? 0.58 : 1.0);
  const loseSightRange = detectionRange * 1.55;

  const walkSpeed = archStats.walkSpeed;
  const chaseSpeed = archStats.chaseSpeed;
  const attackDamage = archStats.damage;

  // CoC-Style Building Siege Target Detection: Check if zombie is touching outer wall of siegeTargetBuilding
  let touchingSiegeBuilding: WorldBuilding | null = null;
  if (siegeTargetBuilding && (siegeTargetBuilding.health ?? 1000) > 0) {
    const halfW = siegeTargetBuilding.width / 2;
    const halfD = siegeTargetBuilding.depth / 2;
    const clampedX = clamp(z.x, siegeTargetBuilding.x - halfW, siegeTargetBuilding.x + halfW);
    const clampedZ = clamp(z.z, siegeTargetBuilding.z - halfD, siegeTargetBuilding.z + halfD);
    const distToWall = Math.hypot(z.x - clampedX, z.z - clampedZ);
    if (distToWall <= 1.35) {
      touchingSiegeBuilding = siegeTargetBuilding;
    }
  }

  // Check sound event perception
  if (
    latestSound &&
    z.state !== 'Chasing' &&
    z.state !== 'Attacking' &&
    Math.hypot(latestSound.x - z.x, latestSound.z - z.z) <= latestSound.radius
  ) {
    z.state = 'Hearing';
    z.targetX = latestSound.x;
    z.targetZ = latestSound.z;
    z.stateTimer = 0.6;
  }

  // Tank / Brute / Boss archetypes check for player barricades/structures within 3.2m to smash
  const isHeavyBreaker =
    z.archetype === 'tanker' ||
    z.archetype === 'tank' ||
    z.archetype === 'brute' ||
    z.archetype === 'boss';
  let blockingStructure: PlayerStructure | null = null;
  for (const s of structures) {
    if (s.health > 0 && Math.hypot(s.x - z.x, s.z - z.z) < (isHeavyBreaker ? 3.2 : 1.8)) {
      blockingStructure = s;
      break;
    }
  }

  switch (z.state) {
    case 'Idle': {
      z.stateTimer -= dt;
      if (distToPlayer <= detectionRange) {
        z.state = 'Detecting';
        z.stateTimer = 0.35;
      } else if (z.stateTimer <= 0) {
        z.state = 'Wandering';
        const angle = (Math.sin(z.x * 12.3 + z.z) + 1) * Math.PI;
        z.targetX = z.spawnX + Math.cos(angle) * 6;
        z.targetZ = z.spawnZ + Math.sin(angle) * 6;
        z.stateTimer = 4.0;
      }
      break;
    }

    case 'Wandering': {
      if (distToPlayer <= detectionRange) {
        z.state = 'Detecting';
        z.stateTimer = 0.35;
        break;
      }
      const dx = z.targetX - z.x;
      const dz = z.targetZ - z.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.6 || z.stateTimer <= 0) {
        z.state = 'Idle';
        z.stateTimer = 2.5;
      } else {
        z.rotation = Math.atan2(dx, dz);
        moveZombieSafely((dx / dist) * walkSpeed, (dz / dist) * walkSpeed);
        z.stateTimer -= dt;
      }
      break;
    }

    case 'Hearing': {
      z.stateTimer -= dt;
      if (distToPlayer <= detectionRange) {
        z.state = 'Detecting';
        z.stateTimer = 0.3;
      } else if (z.stateTimer <= 0) {
        z.state = 'Investigating';
        z.stateTimer = 5.0;
      }
      break;
    }

    case 'Investigating': {
      if (distToPlayer <= detectionRange) {
        z.state = 'Detecting';
        z.stateTimer = 0.3;
        break;
      }
      const dx = z.targetX - z.x;
      const dz = z.targetZ - z.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.0 || z.stateTimer <= 0) {
        z.state = 'Searching';
        z.stateTimer = 2.5;
      } else {
        z.rotation = Math.atan2(dx, dz);
        moveZombieSafely((dx / dist) * (walkSpeed * 1.25), (dz / dist) * (walkSpeed * 1.25));
        z.stateTimer -= dt;
      }
      break;
    }

    case 'Detecting': {
      z.rotation = Math.atan2(playerX - z.x, playerZ - z.z);
      z.stateTimer -= dt;
      if (z.stateTimer <= 0) {
        z.state = 'Chasing';
      }
      break;
    }

    case 'Chasing': {
      if (distToPlayer > loseSightRange && !siegeTargetBuilding) {
        z.state = 'Searching';
        z.targetX = playerX;
        z.targetZ = playerZ;
        z.stateTimer = 3.0;
        break;
      }

      if (blockingStructure) {
        z.state = 'Attacking';
        z.windupTimer = 0.4;
        break;
      }

      if (touchingSiegeBuilding && distToPlayer > 2.2) {
        z.state = 'Attacking';
        z.windupTimer = 0.38;
        break;
      }

      if (distToPlayer <= 1.85 && activeAttackersCount < maxConcurrentAttackers) {
        z.state = 'Attacking';
        z.windupTimer = z.archetype === 'tanker' ? 0.55 : z.archetype === 'sprinter' ? 0.32 : 0.42;
        break;
      }

      // During a CoC-style Base Siege, if the player is far away, march straight toward the Markas walls!
      const goalX =
        siegeTargetBuilding && distToPlayer > 8.5 ? siegeTargetBuilding.x : playerX;
      const goalZ =
        siegeTargetBuilding && distToPlayer > 8.5 ? siegeTargetBuilding.z : playerZ;
      const dx = goalX - z.x;
      const dz = goalZ - z.z;
      const distToGoal = Math.hypot(dx, dz);
      z.rotation = Math.atan2(dx, dz);

      if (z.archetype === 'sprinter') {
        const flankOffset = Math.sin(Date.now() * 0.006 + z.spawnX) * 0.35;
        const moveAngle = z.rotation + flankOffset;
        moveZombieSafely(Math.sin(moveAngle) * chaseSpeed, Math.cos(moveAngle) * chaseSpeed);
      } else if (distToGoal > 0.05) {
        moveZombieSafely((dx / distToGoal) * chaseSpeed, (dz / distToGoal) * chaseSpeed);
      }
      break;
    }

    case 'BreakingDoor':
    case 'BreakingWall':
    case 'Attacking': {
      z.rotation = Math.atan2(playerX - z.x, playerZ - z.z);
      if (blockingStructure) {
        z.state =
          blockingStructure.type === 'reinforced_door' ||
          blockingStructure.type === 'reinforced_gate' ||
          blockingStructure.type === 'pintu_kayu'
            ? 'BreakingDoor'
            : 'BreakingWall';
        if (z.windupTimer > 0) {
          z.windupTimer = Math.max(0, z.windupTimer - dt);
        } else if (z.attackCooldown <= 0) {
          damagedStructureId = blockingStructure.id;
          const resist = blockingStructure.damageResistance ?? 0;
          structureDamageDealt = Math.max(4, Math.round(archStats.structureDamage * (1 - resist)));
          // Spike trap counter-damages attacking zombie
          if (blockingStructure.type === 'spike_trap') {
            z.health = Math.max(0, z.health - 22);
            z.hitFlashTimer = 0.15;
            if (z.health <= 0) z.state = 'Dead';
          }
          z.attackCooldown = archStats.attackCooldown;
          z.windupTimer = 0.45;
        }
        break;
      }

      if (touchingSiegeBuilding && distToPlayer > 2.2) {
        z.rotation = Math.atan2(touchingSiegeBuilding.x - z.x, touchingSiegeBuilding.z - z.z);
        if (z.windupTimer > 0) {
          z.windupTimer = Math.max(0, z.windupTimer - dt);
        } else if (z.attackCooldown <= 0) {
          damagedBuildingId = touchingSiegeBuilding.id;
          buildingDamageDealt = archStats.buildingDamage;
          z.attackCooldown = archStats.attackCooldown;
          z.windupTimer = 0.4;
        }
        break;
      }

      if (distToPlayer > archStats.attackRange + 0.55) {
        z.state = 'Chasing';
        z.windupTimer = 0;
        break;
      }

      z.state = 'Attacking';
      if (z.windupTimer > 0) {
        z.windupTimer = Math.max(0, z.windupTimer - dt);
      } else if (z.attackCooldown <= 0) {
        playerDamageDealt = attackDamage;
        z.attackCooldown = archStats.attackCooldown;
        z.windupTimer = 0.42;
      }
      break;
    }

    case 'Knockback':
    case 'Falling': {
      z.stateTimer = Math.max(0, z.stateTimer - dt);
      if (z.stateTimer <= 0) {
        z.state = distToPlayer <= loseSightRange ? 'Chasing' : 'Searching';
      }
      break;
    }

    case 'Searching': {
      z.stateTimer -= dt;
      z.rotation += dt * 1.5;
      if (distToPlayer <= detectionRange || siegeTargetBuilding) {
        z.state = 'Chasing';
      } else if (z.stateTimer <= 0) {
        z.state = 'Returning';
      }
      break;
    }

    case 'Returning': {
      if (distToPlayer <= detectionRange || siegeTargetBuilding) {
        z.state = 'Chasing';
        z.stateTimer = 0.3;
        break;
      }
      const dx = z.spawnX - z.x;
      const dz = z.spawnZ - z.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.0) {
        z.state = 'Idle';
        z.stateTimer = 2.0;
      } else {
        z.rotation = Math.atan2(dx, dz);
        moveZombieSafely((dx / dist) * walkSpeed, (dz / dist) * walkSpeed);
      }
      break;
    }
  }

  return {
    zombie: z,
    playerDamageDealt,
    damagedStructureId,
    structureDamageDealt,
    damagedBuildingId,
    buildingDamageDealt,
  };
}

export function stepNPCAI(
  npc: NPCInstance,
  playerX: number,
  playerZ: number,
  zombies: ZombieInstance[],
  dt: number
): NPCInstance {
  const next = { ...npc };
  const distToPlayer = Math.hypot(playerX - next.x, playerZ - next.z);

  // Check if any alive zombie is within 5.5m of NPC
  let closestZombie: ZombieInstance | null = null;
  let minZDist = 5.5;
  for (const z of zombies) {
    if (z.state === 'Dead') continue;
    const d = Math.hypot(z.x - next.x, z.z - next.z);
    if (d < minZDist) {
      minZDist = d;
      closestZombie = z;
    }
  }

  if (closestZombie) {
    next.state = next.role === 'Petugas Keamanan' || next.role === 'Pemimpin Kelompok' ? 'Combat' : 'Fleeing';
    next.rotation = Math.atan2(closestZombie.x - next.x, closestZombie.z - next.z);
  } else if (distToPlayer < 3.6) {
    next.state = 'Talking';
    next.rotation = Math.atan2(playerX - next.x, playerZ - next.z);
  } else if (next.role === 'Pedagang' || next.role === 'Petugas Keamanan') {
    next.state = 'Patrolling';
    const patrolAngle = Date.now() * 0.0005 + next.spawnX;
    const targetX = next.spawnX + Math.cos(patrolAngle) * 1.8;
    const targetZ = next.spawnZ + Math.sin(patrolAngle) * 1.8;
    const dx = targetX - next.x;
    const dz = targetZ - next.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.1) {
      next.rotation = Math.atan2(dx, dz);
      next.x += (dx / d) * 0.9 * dt;
      next.z += (dz / d) * 0.9 * dt;
    }
  } else {
    next.state = 'Idle';
  }

  return next;
}

export function resolvePlayerAttack(
  playerX: number,
  playerZ: number,
  aimAngle: number,
  weaponCode: string,
  attrs: CharacterAttributes,
  skills: CharacterSkills,
  zombies: ZombieInstance[],
  weaponUpgradeLevel = 1
): {
  updatedZombies: ZombieInstance[];
  hitCount: number;
  killCount: number;
  criticalHit: boolean;
  soundRadius: number;
} {
  const def = INDONESIAN_ITEMS[weaponCode] || INDONESIAN_ITEMS.parang_baja;
  const stats = def.weaponStats || {
    type: 'melee',
    damage: 25,
    attackSpeed: 1.5,
    range: 2.3,
    accuracy: 0.9,
    soundRadius: 4.0,
  };

  const skillBonus =
    stats.type === 'melee'
      ? 1 + (skills.Melee - 1) * 0.08 + (skills.Strength - 1) * 0.05
      : 1 + (skills.Firearms - 1) * 0.1;

  // Weapon Upgrade Tier Multiplier (Lv1 Kayu = 1.0x, Lv2 Batu = 1.35x, Lv3 Besi = 1.75x, Lv4 Baja = 2.25x)
  const tierMult =
    weaponUpgradeLevel >= 4
      ? 2.25
      : weaponUpgradeLevel === 3
      ? 1.75
      : weaponUpgradeLevel === 2
      ? 1.35
      : 1.0;

  // Panic and Pain reduce crit chance / effective damage slightly
  const panicPenalty = attrs.panic > 50 ? 0.85 : 1.0;
  const isCrit = attrs.panic < 70 && Math.abs(Math.sin(playerX * 19 + playerZ * 7 + zombies.length)) > 0.72;
  const finalDamage = Math.round(stats.damage * tierMult * skillBonus * panicPenalty * (isCrit ? 1.45 : 1.0));

  let hitCount = 0;
  let killCount = 0;
  const maxTargets = stats.type === 'melee' ? 2 : 1;

  const updatedZombies = zombies.map((z) => {
    if (z.state === 'Dead' || hitCount >= maxTargets) return z;
    const dx = z.x - playerX;
    const dz = z.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > stats.range) return z;

    const angleToZombie = Math.atan2(dx, dz);
    let angleDiff = Math.abs(angleToZombie - aimAngle);
    if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

    const coneTolerance = stats.type === 'melee' ? 1.15 : 0.45;
    if (angleDiff <= coneTolerance || dist < 1.25) {
      hitCount++;
      const newHp = Math.max(0, z.health - finalDamage);
      const died = newHp === 0;
      if (died) killCount++;

      // Knockback impulse away from player
      const kb = stats.type === 'melee' ? 0.85 : 0.45;
      const nx = dist > 0.1 ? z.x + (dx / dist) * kb : z.x;
      const nz = dist > 0.1 ? z.z + (dz / dist) * kb : z.z;

      return {
        ...z,
        x: nx,
        z: nz,
        health: newHp,
        state: died ? ('Dead' as const) : ('Chasing' as const),
        hitFlashTimer: 0.12,
        koTimer: died ? 0.45 : 0,
      };
    }
    return z;
  });

  return {
    updatedZombies,
    hitCount,
    killCount,
    criticalHit: isCrit && hitCount > 0,
    soundRadius: stats.soundRadius,
  };
}

export function canCraftRecipe(
  recipe: CraftingRecipeDefinition,
  inventory: InventoryItemInstance[]
): boolean {
  for (const req of recipe.ingredients) {
    const owned = inventory
      .filter((i) => i.itemCode === req.itemCode)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (owned < req.quantity) return false;
  }
  return true;
}

export function executeCraftRecipe(
  recipe: CraftingRecipeDefinition,
  inventory: InventoryItemInstance[]
): { success: boolean; updatedInventory: InventoryItemInstance[]; message: string } {
  if (!canCraftRecipe(recipe, inventory)) {
    return {
      success: false,
      updatedInventory: inventory,
      message: 'Bahan crafting belum mencukupi.',
    };
  }

  const next = inventory.map((item) => ({ ...item }));

  // Deduct ingredients
  for (const req of recipe.ingredients) {
    let remaining = req.quantity;
    for (const slot of next) {
      if (slot.itemCode === req.itemCode && remaining > 0) {
        const take = Math.min(slot.quantity, remaining);
        slot.quantity -= take;
        remaining -= take;
      }
    }
  }

  const cleaned = next.filter((i) => i.quantity > 0);
  const resultDef = INDONESIAN_ITEMS[recipe.resultItemCode];
  const existingSlot = cleaned.find(
    (i) => i.itemCode === recipe.resultItemCode && i.quantity + recipe.resultQuantity <= (resultDef?.stackLimit || 10)
  );

  if (existingSlot) {
    existingSlot.quantity += recipe.resultQuantity;
  } else {
    cleaned.push({
      id: `crafted_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemCode: recipe.resultItemCode,
      quantity: recipe.resultQuantity,
      slotIndex: cleaned.length,
      durability: resultDef?.maxDurability || 100,
      isEquipped: false,
    });
  }

  return {
    success: true,
    updatedInventory: cleaned,
    message: `Berhasil membuat ${recipe.name}!`,
  };
}

export function transferContainerItemToInventory(
  containerItems: InventoryItemInstance[],
  inventory: InventoryItemInstance[],
  targetItemId: string,
  maxWeight: number
): {
  success: boolean;
  updatedContainerItems: InventoryItemInstance[];
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const itemIdx = containerItems.findIndex((i) => i.id === targetItemId);
  if (itemIdx === -1) {
    return {
      success: false,
      updatedContainerItems: containerItems,
      updatedInventory: inventory,
      message: 'Item sudah tidak ada di dalam kontainer (Anti-Duplication Guard).',
    };
  }

  const item = containerItems[itemIdx];
  const def = INDONESIAN_ITEMS[item.itemCode];
  const addedWeight = (def?.weight || 0.5) * item.quantity;
  const currentWeight = calculateInventoryWeight(inventory);

  if (currentWeight + addedWeight > maxWeight + 5.0) {
    return {
      success: false,
      updatedContainerItems: containerItems,
      updatedInventory: inventory,
      message: 'Tas ransel terlalu penuh / melebihi batas beban maksimum!',
    };
  }

  const updatedContainerItems = containerItems.filter((i) => i.id !== targetItemId);
  const updatedInventory = inventory.map((i) => ({ ...i }));

  const stackable = updatedInventory.find(
    (i) => i.itemCode === item.itemCode && i.quantity + item.quantity <= (def?.stackLimit || 1)
  );

  if (stackable) {
    stackable.quantity += item.quantity;
  } else {
    updatedInventory.push({
      ...item,
      slotIndex: updatedInventory.length,
      isEquipped: false,
    });
  }

  return {
    success: true,
    updatedContainerItems,
    updatedInventory,
    message: `Mengambil ${def?.name || item.itemCode} (${item.quantity}x).`,
  };
}

export function getWeatherIndicatorMeta(weather: WeatherType): WeatherIndicatorMeta {
  switch (weather) {
    case 'Cerah':
      return {
        weather: 'Cerah',
        label: 'CERAH',
        englishLabel: 'SUNNY',
        iconCode: 'sunny',
        effectSummary: 'Visibilitas 100% · Suhu Tropis Stabil',
        accentColor: '#facc15',
        bgColor: '#1e1b10',
      };
    case 'Mendung':
      return {
        weather: 'Mendung',
        label: 'MENDUNG',
        englishLabel: 'CLOUDY',
        iconCode: 'cloudy',
        effectSummary: 'Terik Redup · Stamina Lebih Hemat',
        accentColor: '#94a3b8',
        bgColor: '#161b20',
      };
    case 'Hujan':
      return {
        weather: 'Hujan',
        label: 'HUJAN TROPIS',
        englishLabel: 'RAIN',
        iconCode: 'rain',
        effectSummary: 'Suhu -1.0°C · Kebun Tersiram Otomatis',
        accentColor: '#38bdf8',
        bgColor: '#101d26',
      };
    case 'Kabut':
      return {
        weather: 'Kabut',
        label: 'KABUT TEBAL',
        englishLabel: 'FOG',
        iconCode: 'fog',
        effectSummary: 'Jarak Pandang Rendah · Siluman +20%',
        accentColor: '#cbd5e1',
        bgColor: '#191d1f',
      };
    case 'Badai':
      return {
        weather: 'Badai',
        label: 'BADAI PETIR',
        englishLabel: 'STORM',
        iconCode: 'storm',
        effectSummary: 'Suhu -1.0°C · Suara Langkah Tersamar',
        accentColor: '#c084fc',
        bgColor: '#1c1426',
      };
  }
}

export function cycleNextWeather(current: WeatherType): WeatherType {
  const order: WeatherType[] = ['Cerah', 'Mendung', 'Hujan', 'Kabut', 'Badai'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export function formatGameClock(timeOfDay: number, dayCount: number): string {
  const hours = Math.floor(timeOfDay) % 24;
  const mins = Math.floor((timeOfDay - Math.floor(timeOfDay)) * 60);
  return `H${dayCount} ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function appendSurvivalLog(
  log: SurvivalLogEntry[],
  text: string,
  category: SurvivalLogCategory,
  timeOfDay: number,
  dayCount: number,
  maxEntries = 28
): SurvivalLogEntry[] {
  const entry: SurvivalLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text,
    category,
    gameTime: formatGameClock(timeOfDay, dayCount),
    timestamp: Date.now(),
  };
  return [entry, ...(log || [])].slice(0, maxEntries);
}

export function getPixelResolutionMeta(mode: PixelResolutionMode): PixelResolutionMeta {
  switch (mode) {
    case 'PIXEL_32BIT':
    case 'PIXEL_32BIT_WATERCOLOR':
      return {
        mode: 'PIXEL_32BIT',
        label: '32-BIT DEFAULT (960×540)',
        shortLabel: '32-BIT (DEFAULT)',
        targetHeight: 540,
        isPixel2D: false,
        scanlines: false,
        description:
          'Resolusi 32-Bit Default (Warna 32-Bit Penuh, Tajam 540p, Tanpa Scanline — Ideal untuk 32-Bit, Chibi, Anime, Watercolor & Style 3D)',
      };
    case 'PIXEL_2D_RETRO':
      return {
        mode: 'PIXEL_2D_RETRO',
        label: 'PIXEL 2D RETRO (320×200)',
        shortLabel: 'PIXEL 2D · 200p',
        targetHeight: 200,
        isPixel2D: true,
        scanlines: true,
        description: 'Resolusi Pixel 2D 16-bit Retro (Chunky Isometric Pixel Grid + Scanline)',
      };
    case 'PIXEL_2D_STD':
      return {
        mode: 'PIXEL_2D_STD',
        label: 'PIXEL 2D STANDAR (432×270)',
        shortLabel: 'PIXEL 2D · 270p',
        targetHeight: 270,
        isPixel2D: true,
        scanlines: true,
        description: 'Resolusi Pixel 2D Isometric Klasik (Tajam, Nearest-Neighbor, Tanpa Blur)',
      };
    case 'PIXEL_2D_HD':
      return {
        mode: 'PIXEL_2D_HD',
        label: 'PIXEL 2D TAJAM (576×360)',
        shortLabel: 'PIXEL 2D · 360p',
        targetHeight: 360,
        isPixel2D: true,
        scanlines: false,
        description: 'Resolusi Pixel 2D Detail Tinggi (Isometric Pixel Art 360p)',
      };
    case 'NATIVE_HD':
      return {
        mode: 'NATIVE_HD',
        label: 'HD NATIVE (SMOOTH)',
        shortLabel: 'HD NATIVE',
        targetHeight: 900,
        isPixel2D: false,
        scanlines: false,
        description: 'Resolusi Layar Penuh Native',
      };
  }
}

export function calculatePixelBufferDimensions(
  viewportWidth: number,
  viewportHeight: number,
  mode: PixelResolutionMode
): {
  bufferWidth: number;
  bufferHeight: number;
  pixelScale: number;
  isPixel2D: boolean;
} {
  const safeW = Math.max(320, Math.floor(viewportWidth || 1440));
  const safeH = Math.max(200, Math.floor(viewportHeight || 900));
  const meta = getPixelResolutionMeta(mode);

  if (mode === 'PIXEL_32BIT' || mode === 'PIXEL_32BIT_WATERCOLOR') {
    const aspect = safeW / safeH;
    const bufferHeight = Math.min(safeH, meta.targetHeight);
    const bufferWidth = Math.max(320, Math.round(bufferHeight * aspect));
    const pixelScale = Math.round((safeH / bufferHeight) * 100) / 100;
    return {
      bufferWidth,
      bufferHeight,
      pixelScale,
      isPixel2D: false,
    };
  }

  if (!meta.isPixel2D) {
    return {
      bufferWidth: safeW,
      bufferHeight: safeH,
      pixelScale: 1,
      isPixel2D: false,
    };
  }

  const aspect = safeW / safeH;
  const bufferHeight = Math.min(safeH, meta.targetHeight);
  const bufferWidth = Math.max(160, Math.round(bufferHeight * aspect));
  const pixelScale = Math.round((safeH / bufferHeight) * 100) / 100;

  return {
    bufferWidth,
    bufferHeight,
    pixelScale,
    isPixel2D: true,
  };
}

export function cycleNextPixelResolution(current: PixelResolutionMode): PixelResolutionMode {
  if (current === 'PIXEL_32BIT' || current === 'PIXEL_32BIT_WATERCOLOR') {
    return 'PIXEL_2D_HD';
  }
  const order: PixelResolutionMode[] = [
    'PIXEL_2D_STD',
    'PIXEL_2D_RETRO',
    'PIXEL_2D_HD',
    'NATIVE_HD',
  ];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

// ============================================================================
// CLASH OF CLANS STYLE ROOF-LESS MARKAS UPGRADE & ZOMBIE BASE SIEGE SYSTEM
// ============================================================================

export interface BaseUpgradeTierConfig {
  level: number;
  tier: UpgradeMaterialTier;
  name: string;
  maxHealth: number;
  armorReduction: number; // 0..0.75 damage reduction against zombie siege attacks
  turretLevel: number;
  cost: { itemCode: string; quantity: number }[];
  description: string;
}

export const BASE_UPGRADE_TIERS: Record<number, BaseUpgradeTierConfig> = {
  1: {
    level: 1,
    tier: 'Kayu',
    name: 'Lv.1 Markas Papan Kayu',
    maxHealth: 1000,
    armorReduction: 0,
    turretLevel: 0,
    cost: [],
    description: 'Dinding papan kayu dasar tanpa atap dengan 3 ruangan kerja terlihat penuh.',
  },
  2: {
    level: 2,
    tier: 'Batu',
    name: 'Lv.2 Markas Dinding Batu Bata',
    maxHealth: 2500,
    armorReduction: 0.25,
    turretLevel: 1,
    cost: [
      { itemCode: 'kayu_papan', quantity: 4 },
      { itemCode: 'batu_bata', quantity: 3 },
    ],
    description: 'Dinding batu bata kokoh (+2.500 HP, Reduksi Serangan Zombie 25%, +1 Turret Penjaga).',
  },
  3: {
    level: 3,
    tier: 'Besi',
    name: 'Lv.3 Markas Pelat Besi Tempa',
    maxHealth: 5500,
    armorReduction: 0.45,
    turretLevel: 2,
    cost: [
      { itemCode: 'kayu_papan', quantity: 5 },
      { itemCode: 'batu_bata', quantity: 4 },
      { itemCode: 'besi_logam', quantity: 3 },
    ],
    description: 'Dinding lapis besi tempa (+5.500 HP, Reduksi Serangan Zombie 45%, +2 Turret Penjaga).',
  },
  4: {
    level: 4,
    tier: 'Baja',
    name: 'Lv.4 Benteng Baja Taktis CoC',
    maxHealth: 10000,
    armorReduction: 0.65,
    turretLevel: 3,
    cost: [
      { itemCode: 'batu_bata', quantity: 6 },
      { itemCode: 'besi_logam', quantity: 5 },
      { itemCode: 'inti_baja', quantity: 1 },
    ],
    description: 'Benteng baja maksimal (+10.000 HP, Reduksi Serangan Zombie 65%, Turret Baja Otomatis).',
  },
};

export interface WeaponUpgradeTierConfig {
  level: number;
  tier: UpgradeMaterialTier;
  label: string;
  damageMultiplier: number;
  cost: { itemCode: string; quantity: number }[];
}

export const WEAPON_UPGRADE_TIERS: Record<number, WeaponUpgradeTierConfig> = {
  1: {
    level: 1,
    tier: 'Kayu',
    label: 'Lv.1 Gagang Kayu Standar',
    damageMultiplier: 1.0,
    cost: [],
  },
  2: {
    level: 2,
    tier: 'Batu',
    label: 'Lv.2 Asahan Batu (+35% DMG)',
    damageMultiplier: 1.35,
    cost: [
      { itemCode: 'kayu_papan', quantity: 2 },
      { itemCode: 'batu_bata', quantity: 2 },
    ],
  },
  3: {
    level: 3,
    tier: 'Besi',
    label: 'Lv.3 Tempa Besi (+75% DMG)',
    damageMultiplier: 1.75,
    cost: [
      { itemCode: 'batu_bata', quantity: 3 },
      { itemCode: 'besi_logam', quantity: 2 },
    ],
  },
  4: {
    level: 4,
    tier: 'Baja',
    label: 'Lv.4 Baja Taktis (+125% DMG)',
    damageMultiplier: 2.25,
    cost: [
      { itemCode: 'besi_logam', quantity: 4 },
      { itemCode: 'inti_baja', quantity: 1 },
    ],
  },
};

export function detectActiveMarkasRoom(
  playerX: number,
  playerZ: number,
  markas: WorldBuilding
): MarkasRoomType | null {
  const halfW = markas.width / 2;
  const halfD = markas.depth / 2;
  if (
    playerX < markas.x - halfW - 0.5 ||
    playerX > markas.x + halfW + 0.5 ||
    playerZ < markas.z - halfD - 0.5 ||
    playerZ > markas.z + halfD + 0.5
  ) {
    return null;
  }

  // Front South Room (z >= markas.z - 0.25) -> RUANG_UTAMA_MEDIS
  if (playerZ >= markas.z - 0.25) {
    return 'RUANG_UTAMA_MEDIS';
  }
  // Back-West Room (x <= markas.x + 0.45) -> RUANG_SENJATA (Weapon Forge)
  if (playerX <= markas.x + 0.45) {
    return 'RUANG_SENJATA';
  }
  // Back-East Room (x > markas.x + 0.45) -> RUANG_KONSTRUKSI (Building/Base Upgrade)
  return 'RUANG_KONSTRUKSI';
}

export function detectActiveMarkasRoomId(
  playerX: number,
  playerZ: number,
  markas: WorldBuilding
): MarkasRoomId | null {
  const halfW = markas.width / 2;
  const halfD = markas.depth / 2;
  if (
    playerX < markas.x - halfW - 0.5 ||
    playerX > markas.x + halfW + 0.5 ||
    playerZ < markas.z - halfD - 0.5 ||
    playerZ > markas.z + halfD + 0.5
  ) {
    return null;
  }

  const colWidth = markas.width / 3;
  const relX = playerX - (markas.x - halfW);
  const col = clamp(Math.floor(relX / colWidth), 0, 2);
  const isNorthRow = playerZ < markas.z;

  if (isNorthRow) {
    if (col === 0) return 'workshop';
    if (col === 1) return 'storage';
    return 'defense';
  } else {
    if (col === 0) return 'kitchen';
    if (col === 1) return 'living';
    return 'medical';
  }
}

export interface RoomUpgradeStepConfig {
  level: number;
  tier: UpgradeMaterialTier;
  maxHealth: number;
  cost: { itemCode: string; quantity: number }[];
  bonusText: string;
}

export const MARKAS_ROOM_UPGRADE_CONFIGS: Record<MarkasRoomId, Record<number, RoomUpgradeStepConfig>> = {
  workshop: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 300,
      cost: [{ itemCode: 'kayu_papan', quantity: 2 }],
      bonusText: 'Membuka meja tempa senjata tingkat Kayu & Batu.',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 550,
      cost: [
        { itemCode: 'kayu_papan', quantity: 3 },
        { itemCode: 'batu_bata', quantity: 3 },
      ],
      bonusText: 'Paron Batu: +15% kecepatan tempa & akses senjata Tingkat Besi.',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 900,
      cost: [
        { itemCode: 'batu_bata', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 3 },
      ],
      bonusText: 'Tungku Besi Tempa: +30% durabilitas senjata & akses Tingkat Baja.',
    },
  },
  storage: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 350,
      cost: [
        { itemCode: 'kayu_papan', quantity: 3 },
        { itemCode: 'kain_perca', quantity: 1 },
      ],
      bonusText: 'Membuka Gudang Material (+8 kg kapasitas beban logistik).',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 650,
      cost: [
        { itemCode: 'kayu_papan', quantity: 3 },
        { itemCode: 'batu_bata', quantity: 3 },
      ],
      bonusText: 'Rak Batu Kokoh (+16 kg kapasitas beban & proteksi jarahan).',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1000,
      cost: [
        { itemCode: 'batu_bata', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 3 },
      ],
      bonusText: 'Brankas Besi Logistik (+25 kg kapasitas beban maksimal).',
    },
  },
  kitchen: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 280,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 1 },
      ],
      bonusText: 'Membuka Dapur Masak untuk mengolah makanan hangat (+25% gizi).',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 520,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 3 },
      ],
      bonusText: 'Tungku Bata: Masakan memulihkan +40% Hunger & Stamina.',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 820,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'besi_logam', quantity: 3 },
      ],
      bonusText: 'Dapur Stainless: Masakan memberikan regenerasi Stamina ekstra.',
    },
  },
  medical: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 300,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'kain_perca', quantity: 2 },
      ],
      bonusText: 'Membuka Medical Room untuk meracik perban & obat infeksi.',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 560,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'kain_perca', quantity: 2 },
      ],
      bonusText: 'Meja Steril Batu: Efektivitas penyembuhan obat +35%.',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 880,
      cost: [
        { itemCode: 'besi_logam', quantity: 2 },
        { itemCode: 'komponen_elektronik', quantity: 1 },
      ],
      bonusText: 'Klinik Medis Besi: Menyembuhkan status Sakit & Infeksi 2x lebih cepat.',
    },
  },
  defense: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 400,
      cost: [
        { itemCode: 'kayu_papan', quantity: 3 },
        { itemCode: 'batu_bata', quantity: 2 },
      ],
      bonusText: 'Membuka Defense Room & Mengaktifkan Turret Penjaga Lv.1.',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 750,
      cost: [
        { itemCode: 'batu_bata', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 2 },
      ],
      bonusText: 'Pos Pertahanan Batu: Mengaktifkan Turret Penjaga Lv.2 & Amunisi.',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1200,
      cost: [
        { itemCode: 'besi_logam', quantity: 3 },
        { itemCode: 'komponen_elektronik', quantity: 1 },
      ],
      bonusText: 'Bunker Pertahanan Besi: Turret Otomatis Lv.3 daya tembak tinggi.',
    },
  },
  living: {
    1: {
      level: 1,
      tier: 'Kayu',
      maxHealth: 300,
      cost: [{ itemCode: 'kayu_papan', quantity: 2 }],
      bonusText: 'Membuka Living Room untuk istirahat & pemulihan Fatigue.',
    },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 550,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'kain_perca', quantity: 1 },
      ],
      bonusText: 'Ruang Istirahat Batu: Pemulihan Stamina & Stress +40% saat di markas.',
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 850,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'besi_logam', quantity: 2 },
      ],
      bonusText: 'Quarters Lapis Besi: Perlindungan penuh dari cuaca badai & panik.',
    },
  },
};

export interface BuildingPartUpgradeStepConfig {
  level: number;
  tier: UpgradeMaterialTier;
  maxHealth: number;
  cost: { itemCode: string; quantity: number }[];
}

export const BUILDING_PART_UPGRADE_CONFIGS: Record<BuildingPartType, Record<number, BuildingPartUpgradeStepConfig>> = {
  dinding: {
    1: { level: 1, tier: 'Kayu', maxHealth: 400, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 900,
      cost: [
        { itemCode: 'kayu_papan', quantity: 3 },
        { itemCode: 'batu_bata', quantity: 3 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1800,
      cost: [
        { itemCode: 'batu_bata', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 3 },
      ],
    },
  },
  pintu: {
    1: { level: 1, tier: 'Kayu', maxHealth: 250, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 600,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 2 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1200,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'besi_logam', quantity: 3 },
      ],
    },
  },
  jendela: {
    1: { level: 1, tier: 'Kayu', maxHealth: 180, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 420,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 2 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 850,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'besi_logam', quantity: 2 },
      ],
    },
  },
  lantai: {
    1: { level: 1, tier: 'Kayu', maxHealth: 350, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 750,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 3 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1400,
      cost: [
        { itemCode: 'batu_bata', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 2 },
      ],
    },
  },
  ruangan: {
    1: { level: 1, tier: 'Kayu', maxHealth: 300, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 650,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 2 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1250,
      cost: [
        { itemCode: 'batu_bata', quantity: 2 },
        { itemCode: 'besi_logam', quantity: 2 },
      ],
    },
  },
  fasilitas: {
    1: { level: 1, tier: 'Kayu', maxHealth: 250, cost: [] },
    2: {
      level: 2,
      tier: 'Batu',
      maxHealth: 550,
      cost: [
        { itemCode: 'kayu_papan', quantity: 2 },
        { itemCode: 'batu_bata', quantity: 2 },
      ],
    },
    3: {
      level: 3,
      tier: 'Besi',
      maxHealth: 1100,
      cost: [
        { itemCode: 'besi_logam', quantity: 2 },
        { itemCode: 'komponen_elektronik', quantity: 1 },
      ],
    },
  },
};

export function unlockOrUpgradeMarkasRoom(
  building: WorldBuilding,
  roomId: MarkasRoomId,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  updatedRoom: MarkasRoomState;
  newLevel: number;
  newTier: UpgradeMaterialTier;
  message: string;
} {
  const currentRooms = building.rooms ? { ...building.rooms } : createInitialMarkasRooms();
  const room = { ...currentRooms[roomId] };
  const curLevel = room.unlocked ? room.level : 0;

  if (curLevel >= 3) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      updatedRoom: room,
      newLevel: 3,
      newTier: 'Besi',
      message: `${room.name} sudah mencapai Level Maksimal (Lv.3 Besi)!`,
    };
  }

  const nextLevel = curLevel + 1;
  const stepCfg = MARKAS_ROOM_UPGRADE_CONFIGS[roomId][nextLevel];

  for (const req of stepCfg.cost) {
    const owned = inventory
      .filter((i) => i.itemCode === req.itemCode)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (owned < req.quantity) {
      const itemName = INDONESIAN_ITEMS[req.itemCode]?.name || req.itemCode;
      return {
        success: false,
        updatedBuilding: building,
        updatedInventory: inventory,
        updatedRoom: room,
        newLevel: curLevel,
        newTier: room.tier,
        message: `Material kurang untuk ${room.name}: butuh ${req.quantity}x ${itemName} (Tersedia: ${owned}).`,
      };
    }
  }

  const nextInv = inventory.map((i) => ({ ...i }));
  for (const req of stepCfg.cost) {
    let rem = req.quantity;
    for (const slot of nextInv) {
      if (slot.itemCode === req.itemCode && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
      }
    }
  }

  const updatedRoom: MarkasRoomState = {
    ...room,
    unlocked: true,
    level: nextLevel,
    tier: stepCfg.tier,
    maxHealth: stepCfg.maxHealth,
    health: stepCfg.maxHealth,
  };

  currentRooms[roomId] = updatedRoom;

  // If Defense Room is unlocked/upgraded, sync turretLevel on the Markas
  const newTurretLevel =
    roomId === 'defense'
      ? Math.max(building.turretLevel ?? 0, nextLevel)
      : building.turretLevel ?? 0;

  const updatedBuilding: WorldBuilding = {
    ...building,
    rooms: currentRooms,
    turretLevel: newTurretLevel,
  };

  const actionVerb = curLevel === 0 ? 'Membuka & membangun' : 'Mengupgrade';
  return {
    success: true,
    updatedBuilding,
    updatedInventory: nextInv.filter((i) => i.quantity > 0),
    updatedRoom,
    newLevel: nextLevel,
    newTier: stepCfg.tier,
    message: `${actionVerb} ${room.name} ke Lv.${nextLevel} (${stepCfg.tier})! ${stepCfg.bonusText}`,
  };
}

export function upgradeBuildingPart(
  building: WorldBuilding,
  partType: BuildingPartType,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  updatedPart: BuildingPartState;
  newLevel: number;
  newTier: UpgradeMaterialTier;
  message: string;
} {
  const currentParts = building.parts ? { ...building.parts } : createInitialBuildingParts();
  const part = { ...currentParts[partType] };

  if (part.level >= 3) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      updatedPart: part,
      newLevel: 3,
      newTier: 'Besi',
      message: `${part.name} sudah mencapai Level Maksimal (Lv.3 Besi)!`,
    };
  }

  const nextLevel = part.level + 1;
  const stepCfg = BUILDING_PART_UPGRADE_CONFIGS[partType][nextLevel];

  for (const req of stepCfg.cost) {
    const owned = inventory
      .filter((i) => i.itemCode === req.itemCode)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (owned < req.quantity) {
      const itemName = INDONESIAN_ITEMS[req.itemCode]?.name || req.itemCode;
      return {
        success: false,
        updatedBuilding: building,
        updatedInventory: inventory,
        updatedPart: part,
        newLevel: part.level,
        newTier: part.tier,
        message: `Material kurang untuk ${part.name}: butuh ${req.quantity}x ${itemName} (Tersedia: ${owned}).`,
      };
    }
  }

  const nextInv = inventory.map((i) => ({ ...i }));
  for (const req of stepCfg.cost) {
    let rem = req.quantity;
    for (const slot of nextInv) {
      if (slot.itemCode === req.itemCode && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
      }
    }
  }

  const hpGain = stepCfg.maxHealth - part.maxHealth;
  const updatedPart: BuildingPartState = {
    ...part,
    level: nextLevel,
    tier: stepCfg.tier,
    maxHealth: stepCfg.maxHealth,
    health: stepCfg.maxHealth,
    breached: false,
  };
  currentParts[partType] = updatedPart;

  const newBuildingMaxHp = (building.maxHealth ?? 1000) + hpGain;
  const newBuildingHp = Math.min(newBuildingMaxHp, (building.health ?? 1000) + hpGain);
  const stillBreached =
    currentParts.dinding.health <= 0 || currentParts.pintu.health <= 0;

  // If dinding is upgraded, reflect tier on building wallColor & materialTier
  const wallColorsByTier: Record<UpgradeMaterialTier, string> = {
    Kayu: '#c27c54',
    Batu: '#94a3b8',
    Besi: '#475569',
    Baja: '#1e293b',
  };

  const updatedBuilding: WorldBuilding = {
    ...building,
    parts: currentParts,
    maxHealth: newBuildingMaxHp,
    health: newBuildingHp,
    destructionPercent: Math.round(((newBuildingMaxHp - newBuildingHp) / newBuildingMaxHp) * 100),
    breached: stillBreached,
    ...(partType === 'dinding'
      ? {
          level: Math.max(building.level ?? 1, nextLevel),
          materialTier: stepCfg.tier,
          wallColor: wallColorsByTier[stepCfg.tier],
        }
      : {}),
  };

  return {
    success: true,
    updatedBuilding,
    updatedInventory: nextInv.filter((i) => i.quantity > 0),
    updatedPart,
    newLevel: nextLevel,
    newTier: stepCfg.tier,
    message: `Berhasil mengupgrade ${part.name} ke Lv.${nextLevel} (${stepCfg.tier} · HP ${stepCfg.maxHealth})!`,
  };
}

export function repairBuildingPart(
  building: WorldBuilding,
  partType: BuildingPartType,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  updatedPart: BuildingPartState;
  healedAmount: number;
  message: string;
} {
  const currentParts = building.parts ? { ...building.parts } : createInitialBuildingParts();
  const part = { ...currentParts[partType] };

  if (part.health >= part.maxHealth) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      updatedPart: part,
      healedAmount: 0,
      message: `${part.name} sudah dalam kondisi utuh 100% (${part.health}/${part.maxHealth} HP).`,
    };
  }

  // Repair cost matches material tier (Kayu -> kayu_papan, Batu -> batu_bata or kayu_papan, Besi -> besi_logam or batu_bata)
  const preferredCodes: string[] =
    part.tier === 'Besi'
      ? ['besi_logam', 'batu_bata', 'kayu_papan']
      : part.tier === 'Batu'
      ? ['batu_bata', 'kayu_papan']
      : ['kayu_papan', 'batu_bata'];

  let chosenCode: string | null = null;
  for (const code of preferredCodes) {
    const slot = inventory.find((i) => i.itemCode === code && i.quantity >= 1);
    if (slot) {
      chosenCode = code;
      break;
    }
  }

  if (!chosenCode) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      updatedPart: part,
      healedAmount: 0,
      message: `Butuh minimal 1x material (${part.tier}) untuk memperbaiki ${part.name}.`,
    };
  }

  const nextInv = inventory
    .map((i) => (i.itemCode === chosenCode ? { ...i, quantity: i.quantity - 1 } : { ...i }))
    .filter((i) => i.quantity > 0);

  const healDelta = part.maxHealth - part.health;
  const updatedPart: BuildingPartState = {
    ...part,
    health: part.maxHealth,
    breached: false,
  };
  currentParts[partType] = updatedPart;

  const maxHp = building.maxHealth ?? 1000;
  const newHp = Math.min(maxHp, (building.health ?? maxHp) + healDelta);
  const stillBreached =
    currentParts.dinding.health <= 0 || currentParts.pintu.health <= 0;

  const updatedBuilding: WorldBuilding = {
    ...building,
    parts: currentParts,
    health: newHp,
    destructionPercent: Math.round(((maxHp - newHp) / maxHp) * 100),
    breached: stillBreached,
  };

  return {
    success: true,
    updatedBuilding,
    updatedInventory: nextInv,
    updatedPart,
    healedAmount: healDelta,
    message: `Berhasil memperbaiki ${part.name} hingga 100% (${part.maxHealth}/${part.maxHealth} HP)!`,
  };
}

export function upgradeBuildingLevel(
  building: WorldBuilding,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  newLevel: number;
  newTier: UpgradeMaterialTier;
  message: string;
} {
  const currentLevel = building.level ?? 1;
  if (currentLevel >= 4) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      newLevel: 4,
      newTier: 'Baja',
      message: `${building.name} sudah mencapai Level Maksimal (Lv.4 Baja Taktis)!`,
    };
  }

  const nextLevel = currentLevel + 1;
  const cfg = BASE_UPGRADE_TIERS[nextLevel];
  for (const req of cfg.cost) {
    const owned = inventory
      .filter((i) => i.itemCode === req.itemCode)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (owned < req.quantity) {
      const itemName = INDONESIAN_ITEMS[req.itemCode]?.name || req.itemCode;
      return {
        success: false,
        updatedBuilding: building,
        updatedInventory: inventory,
        newLevel: currentLevel,
        newTier: building.materialTier ?? 'Kayu',
        message: `Material kurang: membutuhkan ${req.quantity}x ${itemName} (Tersedia: ${owned}).`,
      };
    }
  }

  const nextInv = inventory.map((i) => ({ ...i }));
  for (const req of cfg.cost) {
    let rem = req.quantity;
    for (const slot of nextInv) {
      if (slot.itemCode === req.itemCode && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
      }
    }
  }

  const wallColorsByTier: Record<UpgradeMaterialTier, string> = {
    Kayu: '#c27c54',
    Batu: '#94a3b8',
    Besi: '#475569',
    Baja: '#1e293b',
  };

  const syncedParts = building.parts
    ? {
        ...building.parts,
        dinding: {
          ...building.parts.dinding,
          level: Math.max(building.parts.dinding.level, nextLevel),
          tier: cfg.tier,
          maxHealth: Math.max(building.parts.dinding.maxHealth, Math.round(cfg.maxHealth * 0.4)),
          health: Math.max(building.parts.dinding.maxHealth, Math.round(cfg.maxHealth * 0.4)),
          breached: false,
        },
        pintu: {
          ...building.parts.pintu,
          level: Math.max(building.parts.pintu.level, nextLevel),
          tier: cfg.tier,
          maxHealth: Math.max(building.parts.pintu.maxHealth, Math.round(cfg.maxHealth * 0.25)),
          health: Math.max(building.parts.pintu.maxHealth, Math.round(cfg.maxHealth * 0.25)),
          breached: false,
        },
        jendela: {
          ...building.parts.jendela,
          level: Math.max(building.parts.jendela.level, nextLevel),
          tier: cfg.tier,
          health: building.parts.jendela.maxHealth,
          breached: false,
        },
        lantai: {
          ...building.parts.lantai,
          level: Math.max(building.parts.lantai.level, nextLevel),
          tier: cfg.tier,
        },
      }
    : building.parts;

  const updatedBuilding: WorldBuilding = {
    ...building,
    roofless: true,
    level: nextLevel,
    materialTier: cfg.tier,
    maxHealth: cfg.maxHealth,
    health: cfg.maxHealth,
    destructionPercent: 0,
    turretLevel: cfg.turretLevel,
    wallColor: wallColorsByTier[cfg.tier],
    parts: syncedParts,
  };

  return {
    success: true,
    updatedBuilding,
    updatedInventory: nextInv.filter((i) => i.quantity > 0),
    newLevel: nextLevel,
    newTier: cfg.tier,
    message: `Berhasil mengupgrade ${building.name} ke ${cfg.name} (HP ${cfg.maxHealth})!`,
  };
}

export function repairBuildingHealth(
  building: WorldBuilding,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  healedAmount: number;
  message: string;
} {
  const maxHp = building.maxHealth ?? 1000;
  const curHp = building.health ?? maxHp;
  if (curHp >= maxHp) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      healedAmount: 0,
      message: `${building.name} dalam kondisi utuh 100% (HP ${curHp}/${maxHp}).`,
    };
  }

  const woodSlot = inventory.find((i) => i.itemCode === 'kayu_papan' && i.quantity >= 1);
  const stoneSlot = inventory.find((i) => i.itemCode === 'batu_bata' && i.quantity >= 1);
  const chosenCode = woodSlot ? 'kayu_papan' : stoneSlot ? 'batu_bata' : null;
  if (!chosenCode) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      healedAmount: 0,
      message: 'Membutuhkan minimal 1x Papan Kayu atau 1x Batu Bata untuk memperbaiki kerusakan markas.',
    };
  }

  const nextInv = inventory
    .map((i) => (i.itemCode === chosenCode ? { ...i, quantity: i.quantity - 1 } : { ...i }))
    .filter((i) => i.quantity > 0);

  const healAmount = Math.round(maxHp * 0.45);
  const newHp = Math.min(maxHp, curHp + healAmount);
  const healedAmount = newHp - curHp;
  const destructionPercent = Math.round(((maxHp - newHp) / maxHp) * 100);

  return {
    success: true,
    updatedBuilding: {
      ...building,
      health: newHp,
      destructionPercent,
    },
    updatedInventory: nextInv,
    healedAmount,
    message: `Memperbaiki ${building.name}: HP pulih menjadi ${newHp}/${maxHp} (${destructionPercent}% Hancur).`,
  };
}

/**
 * Installs or reinforces window barricades (Lv.1 Wood Planks -> Lv.2 Iron Bars) on a building.
 */
export function barricadeBuildingWindow(
  building: WorldBuilding,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedBuilding: WorldBuilding;
  updatedInventory: InventoryItemInstance[];
  barricadeLevel: number;
  message: string;
} {
  const curLv = building.windowBarricadeLevel ?? 0;
  if (curLv >= 2) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      barricadeLevel: curLv,
      message: 'Jendela sudah dipasang Barikade Teralis Besi (Lv.2 Maksimal).',
    };
  }
  const reqCode = curLv === 0 ? 'kayu_papan' : 'besi_logam';
  const reqQty = curLv === 0 ? 2 : 2;
  const owned = inventory
    .filter((i) => i.itemCode === reqCode)
    .reduce((sum, i) => sum + i.quantity, 0);
  if (owned < reqQty) {
    return {
      success: false,
      updatedBuilding: building,
      updatedInventory: inventory,
      barricadeLevel: curLv,
      message: `Butuh ${reqQty}x ${reqCode === 'kayu_papan' ? 'Papan Kayu' : 'Besi Logam'} untuk memasang barikade jendela.`,
    };
  }

  let rem = reqQty;
  const nextInv = inventory
    .map((slot) => {
      if (slot.itemCode === reqCode && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        rem -= take;
        return { ...slot, quantity: slot.quantity - take };
      }
      return slot;
    })
    .filter((i) => i.quantity > 0);

  const nextLv = curLv + 1;
  const parts = building.parts ? { ...building.parts } : createInitialBuildingParts();
  const bonusHp = nextLv === 1 ? 140 : 240;
  const newWinMax = Math.max(parts.jendela.maxHealth, 180 + bonusHp);
  parts.jendela = {
    ...parts.jendela,
    maxHealth: newWinMax,
    health: newWinMax,
    breached: false,
  };

  return {
    success: true,
    updatedBuilding: {
      ...building,
      windowBarricadeLevel: nextLv,
      windowBroken: false,
      parts,
    },
    updatedInventory: nextInv,
    barricadeLevel: nextLv,
    message:
      nextLv === 1
        ? 'Barikade Papan Kayu (Lv.1) terpasang di semua jendela!'
        : 'Barikade Teralis Besi (Lv.2) memperkuat semua jendela!',
  };
}

/**
 * Repairs a damaged player-built structure back to 100% HP consuming 1x material.
 */
export function repairPlayerStructure(
  structureId: string,
  structures: PlayerStructure[],
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedStructures: PlayerStructure[];
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const target = structures.find((s) => s.id === structureId);
  if (!target) {
    return { success: false, updatedStructures: structures, updatedInventory: inventory, message: 'Struktur tidak ditemukan.' };
  }
  if (target.health >= target.maxHealth) {
    return { success: false, updatedStructures: structures, updatedInventory: inventory, message: `${target.name} masih utuh 100%.` };
  }
  const preferred =
    target.materialTier === 'Besi'
      ? ['besi_logam', 'kayu_papan']
      : target.materialTier === 'Batu'
      ? ['batu_bata', 'kayu_papan']
      : ['kayu_papan', 'bambu_batang', 'batu_bata'];
  const matCode = preferred.find((code) => inventory.some((i) => i.itemCode === code && i.quantity >= 1));
  if (!matCode) {
    return {
      success: false,
      updatedStructures: structures,
      updatedInventory: inventory,
      message: 'Butuh minimal 1x material (Kayu/Batu/Besi) untuk memperbaiki struktur.',
    };
  }
  let consumed = false;
  const nextInv = inventory
    .map((slot) => {
      if (!consumed && slot.itemCode === matCode && slot.quantity >= 1) {
        consumed = true;
        return { ...slot, quantity: slot.quantity - 1 };
      }
      return slot;
    })
    .filter((i) => i.quantity > 0);

  const updatedStructures = structures.map((s) =>
    s.id === structureId ? { ...s, health: s.maxHealth } : s
  );
  return {
    success: true,
    updatedStructures,
    updatedInventory: nextInv,
    message: `${target.name} diperbaiki 100% (${target.maxHealth} HP).`,
  };
}

/**
 * Upgrades a placed player wall/fence/door structure across Wooden (Kayu) -> Stone (Batu) -> Iron (Besi)
 * with visual model progression, higher maxHealth, and increased damage resistance.
 */
export function upgradePlayerStructureTier(
  structureId: string,
  structures: PlayerStructure[],
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedStructures: PlayerStructure[];
  updatedInventory: InventoryItemInstance[];
  newTier: UpgradeMaterialTier;
  message: string;
} {
  const target = structures.find((s) => s.id === structureId);
  if (!target) {
    return {
      success: false,
      updatedStructures: structures,
      updatedInventory: inventory,
      newTier: 'Kayu',
      message: 'Struktur tidak ditemukan.',
    };
  }

  const curTier: UpgradeMaterialTier =
    target.materialTier ||
    (target.type === 'iron_wall' || target.type === 'reinforced_door' || target.type === 'reinforced_gate'
      ? 'Besi'
      : target.type === 'stone_wall' || target.type === 'dinding_bata'
      ? 'Batu'
      : 'Kayu');

  if (curTier === 'Besi' || curTier === 'Baja') {
    return {
      success: false,
      updatedStructures: structures,
      updatedInventory: inventory,
      newTier: curTier,
      message: `${target.name} sudah berada pada tingkat maksimal (${curTier})!`,
    };
  }

  const nextTier: UpgradeMaterialTier = curTier === 'Kayu' ? 'Batu' : 'Besi';
  const reqCode = nextTier === 'Batu' ? 'batu_bata' : 'besi_logam';
  const reqQty = 2;
  const owned = inventory
    .filter((i) => i.itemCode === reqCode && !i.isEquipped)
    .reduce((sum, i) => sum + i.quantity, 0);

  if (owned < reqQty) {
    const matName = INDONESIAN_ITEMS[reqCode]?.name || reqCode;
    return {
      success: false,
      updatedStructures: structures,
      updatedInventory: inventory,
      newTier: curTier,
      message: `Butuh ${reqQty}x ${matName} untuk upgrade ${target.name} ke tingkat ${nextTier}.`,
    };
  }

  let rem = reqQty;
  const nextInv = inventory
    .map((slot) => {
      if (slot.itemCode === reqCode && !slot.isEquipped && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        rem -= take;
        return { ...slot, quantity: slot.quantity - take };
      }
      return slot;
    })
    .filter((i) => i.quantity > 0);

  const isWallOrFence =
    target.type === 'barikade_kayu' ||
    target.type === 'wooden_fence' ||
    target.type === 'pagar_bambu' ||
    target.type === 'dinding_bata' ||
    target.type === 'stone_wall';

  const nextType: PlayerStructure['type'] = isWallOrFence
    ? nextTier === 'Besi'
      ? 'iron_wall'
      : 'stone_wall'
    : target.type === 'pintu_kayu'
    ? 'reinforced_door'
    : target.type;

  const nextName = isWallOrFence
    ? nextTier === 'Besi'
      ? 'Iron Wall (Dinding Besi)'
      : 'Stone Wall (Dinding Batu)'
    : `${target.name.replace(/\s*\(Batu\)|\s*\(Besi\)/g, '')} (${nextTier})`;

  const nextMaxHp = nextTier === 'Besi' ? Math.max(850, Math.round(target.maxHealth * 1.65)) : Math.max(520, Math.round(target.maxHealth * 1.6));
  const nextRes = nextTier === 'Besi' ? 0.5 : 0.3;

  const updatedStructures = structures.map((s) =>
    s.id === structureId
      ? {
          ...s,
          type: nextType,
          name: nextName,
          materialTier: nextTier,
          upgradeLevel: nextTier === 'Besi' ? 3 : 2,
          maxHealth: nextMaxHp,
          health: nextMaxHp,
          damageResistance: nextRes,
        }
      : s
  );

  return {
    success: true,
    updatedStructures,
    updatedInventory: nextInv,
    newTier: nextTier,
    message: `${target.name} berhasil di-upgrade menjadi ${nextName} (${nextMaxHp} HP)!`,
  };
}

/**
 * Demolishes a player-built structure and refunds 50% of base building materials.
 */
export function demolishPlayerStructure(
  structureId: string,
  structures: PlayerStructure[],
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedStructures: PlayerStructure[];
  updatedInventory: InventoryItemInstance[];
  refundedCode: string;
  refundedQty: number;
  message: string;
} {
  const target = structures.find((s) => s.id === structureId);
  if (!target) {
    return {
      success: false,
      updatedStructures: structures,
      updatedInventory: inventory,
      refundedCode: 'kayu_papan',
      refundedQty: 0,
      message: 'Struktur tidak ditemukan.',
    };
  }
  const refundCode =
    target.materialTier === 'Besi'
      ? 'besi_logam'
      : target.materialTier === 'Batu'
      ? 'batu_bata'
      : 'kayu_papan';
  const refundQty = Math.max(1, Math.round((target.maxHealth >= 500 ? 2 : 1)));
  const updatedStructures = structures.filter((s) => s.id !== structureId);
  const updatedInventory = addMaterialToInventory(inventory, refundCode, refundQty);
  return {
    success: true,
    updatedStructures,
    updatedInventory,
    refundedCode: refundCode,
    refundedQty: refundQty,
    message: `Membongkar ${target.name} (+${refundQty}x ${INDONESIAN_ITEMS[refundCode]?.name || refundCode}).`,
  };
}

export function upgradeWeaponTier(
  weaponInstanceId: string,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedInventory: InventoryItemInstance[];
  newLevel: number;
  newTier: UpgradeMaterialTier;
  message: string;
} {
  const target = inventory.find((i) => i.id === weaponInstanceId);
  if (!target) {
    return {
      success: false,
      updatedInventory: inventory,
      newLevel: 1,
      newTier: 'Kayu',
      message: 'Senjata tidak ditemukan di dalam tas.',
    };
  }

  const curLevel = target.upgradeLevel ?? 1;
  if (curLevel >= 4) {
    return {
      success: false,
      updatedInventory: inventory,
      newLevel: 4,
      newTier: 'Baja',
      message: 'Senjata sudah berada di Tingkat Maksimal (Lv.4 Baja Taktis)!',
    };
  }

  const nextLevel = curLevel + 1;
  const cfg = WEAPON_UPGRADE_TIERS[nextLevel];

  for (const req of cfg.cost) {
    const owned = inventory
      .filter((i) => i.itemCode === req.itemCode)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (owned < req.quantity) {
      const itemName = INDONESIAN_ITEMS[req.itemCode]?.name || req.itemCode;
      return {
        success: false,
        updatedInventory: inventory,
        newLevel: curLevel,
        newTier: target.upgradeTier ?? 'Kayu',
        message: `Material kurang untuk upgrade senjata: butuh ${req.quantity}x ${itemName}.`,
      };
    }
  }

  const nextInv = inventory.map((i) => ({ ...i }));
  for (const req of cfg.cost) {
    let rem = req.quantity;
    for (const slot of nextInv) {
      if (slot.itemCode === req.itemCode && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
      }
    }
  }

  const def = INDONESIAN_ITEMS[target.itemCode];
  const updatedInv = nextInv
    .filter((i) => i.quantity > 0)
    .map((i) =>
      i.id === weaponInstanceId
        ? {
            ...i,
            upgradeLevel: nextLevel,
            upgradeTier: cfg.tier,
            durability: def?.maxDurability || 150,
          }
        : i
    );

  return {
    success: true,
    updatedInventory: updatedInv,
    newLevel: nextLevel,
    newTier: cfg.tier,
    message: `Berhasil menempa ${def?.name || target.itemCode} ke ${cfg.label}!`,
  };
}

export function applyZombieBuildingDamage(
  building: WorldBuilding,
  rawDamage: number,
  targetPart?: BuildingPartType
): {
  updatedBuilding: WorldBuilding;
  actualDamage: number;
  isDestroyed: boolean;
  damagedPart: BuildingPartType;
  isBreached: boolean;
  breachedNow: boolean;
} {
  const level = building.level ?? 1;
  const tierCfg = BASE_UPGRADE_TIERS[level] || BASE_UPGRADE_TIERS[1];
  const currentParts = building.parts ? { ...building.parts } : createInitialBuildingParts();
  const wasBreached = Boolean(building.breached);

  // Zombie Siege Attack order: Pintu -> Jendela -> Dinding -> (Breach!) -> Ruangan -> Fasilitas -> Lantai
  let chosenPart: BuildingPartType = targetPart || 'pintu';
  if (!targetPart) {
    if (currentParts.pintu.health > 0) {
      chosenPart = 'pintu';
    } else if (currentParts.jendela.health > 0) {
      chosenPart = 'jendela';
    } else if (currentParts.dinding.health > 0) {
      chosenPart = 'dinding';
    } else if (currentParts.fasilitas.health > 0) {
      chosenPart = 'fasilitas';
    } else if (currentParts.ruangan.health > 0) {
      chosenPart = 'ruangan';
    } else {
      chosenPart = 'lantai';
    }
  }

  const partObj = { ...currentParts[chosenPart] };
  const partArmor =
    partObj.level >= 3 ? 0.45 : partObj.level === 2 ? 0.25 : 0;

  const effectiveDamage = Math.max(2, Math.round(rawDamage * (1 - partArmor)));
  const newPartHp = Math.max(0, partObj.health - effectiveDamage);
  partObj.health = newPartHp;
  partObj.breached = newPartHp <= 0;
  currentParts[chosenPart] = partObj;

  const maxHp = building.maxHealth ?? tierCfg.maxHealth;
  const curHp = building.health ?? maxHp;
  const newHp = Math.max(0, curHp - effectiveDamage);
  const actualDamage = curHp - newHp;
  const destructionPercent = Math.min(100, Math.round(((maxHp - newHp) / maxHp) * 100));
  const isBreached =
    currentParts.pintu.health <= 0 || currentParts.dinding.health <= 0 || newHp <= 0;

  const updatedBuilding: WorldBuilding = {
    ...building,
    health: newHp,
    maxHealth: maxHp,
    destructionPercent,
    parts: currentParts,
    breached: isBreached,
    doorOpen: isBreached ? true : building.doorOpen,
    lastDamagedAt: Date.now(),
  };

  return {
    updatedBuilding,
    actualDamage,
    isDestroyed: newHp <= 0,
    damagedPart: chosenPart,
    isBreached,
    breachedNow: !wasBreached && isBreached,
  };
}

export function rollRandomScavengeMaterials(seed: number): {
  itemCode:
    | 'kayu_papan'
    | 'batu_bata'
    | 'besi_logam'
    | 'kain_perca'
    | 'mi_instan'
    | 'perban_steril'
    | 'komponen_elektronik'
    | 'inti_baja';
  quantity: number;
  label: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic';
} {
  const h = Math.abs(Math.floor(seed * 9973)) % 100;
  // Weighted drop table across all 8 required resource types (high-tier materials harder to find)
  if (h < 32) {
    const qty = 2 + (h % 3);
    return { itemCode: 'kayu_papan', quantity: qty, label: `+${qty} Kayu Papan 🪵`, rarity: 'Common' };
  }
  if (h < 54) {
    const qty = 1 + (h % 3);
    return { itemCode: 'batu_bata', quantity: qty, label: `+${qty} Batu Bata 🪨`, rarity: 'Uncommon' };
  }
  if (h < 68) {
    const qty = 1 + (h % 2);
    return { itemCode: 'kain_perca', quantity: qty, label: `+${qty} Kain Perca 🧶`, rarity: 'Common' };
  }
  if (h < 78) {
    const qty = 1 + (h % 2);
    return { itemCode: 'mi_instan', quantity: qty, label: `+${qty} Makanan Ransum 🍜`, rarity: 'Common' };
  }
  if (h < 86) {
    return { itemCode: 'perban_steril', quantity: 1, label: '+1 Obat & Perban Medis 🩹', rarity: 'Uncommon' };
  }
  if (h < 94) {
    const qty = 1 + (h % 2);
    return { itemCode: 'besi_logam', quantity: qty, label: `+${qty} Pelat Besi ⚙️`, rarity: 'Rare' };
  }
  if (h < 98) {
    return {
      itemCode: 'komponen_elektronik',
      quantity: 1,
      label: '+1 Komponen Elektronik 🔌',
      rarity: 'Rare',
    };
  }
  return {
    itemCode: 'inti_baja',
    quantity: 1,
    label: '+1 Material Langka Inti Baja 🔩',
    rarity: 'Epic',
  };
}

export function addMaterialToInventory(
  inventory: InventoryItemInstance[],
  itemCode: string,
  quantity: number
): InventoryItemInstance[] {
  const next = inventory.map((i) => ({ ...i }));
  const def = INDONESIAN_ITEMS[itemCode];
  const limit = def?.stackLimit || 50;
  const existing = next.find((i) => i.itemCode === itemCode && i.quantity + quantity <= limit);
  if (existing) {
    existing.quantity += quantity;
  } else {
    next.push({
      id: `mat_${itemCode}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemCode,
      quantity,
      slotIndex: next.length,
      durability: 100,
      isEquipped: false,
    });
  }
  return next;
}

export function spawnSiegeZombieWave(
  markas: WorldBuilding,
  waveNumber: number,
  existingZombies: ZombieInstance[]
): {
  updatedZombies: ZombieInstance[];
  spawnedCount: number;
} {
  const waveSize = Math.min(12, 5 + waveNumber * 2);
  const newZombies: ZombieInstance[] = [];
  const variants: ZombieInstance['variant'][] = [
    'sipil',
    'pekerja',
    'keamanan',
    'medis',
    'formal',
    'rusak',
  ];
  const colors = ['#991b1b', '#ea580c', '#1e3a8a', '#3f6212', '#334155', '#78350f'];

  for (let i = 0; i < waveSize; i++) {
    const angle = (i / waveSize) * Math.PI * 2;
    const radius = 14 + (i % 3) * 3;
    const sx = clamp(Math.round((markas.x + Math.cos(angle) * radius) * 10) / 10, -66, 66);
    const sz = clamp(Math.round((markas.z + Math.sin(angle) * radius) * 10) / 10, -66, 66);
    const archetype: ZombieInstance['archetype'] =
      i % 4 === 0 ? 'tanker' : i % 3 === 0 ? 'sprinter' : 'shambler';
    const maxHp =
      (archetype === 'tanker' ? 160 : archetype === 'sprinter' ? 75 : 95) + (waveNumber - 1) * 15;

    newZombies.push({
      id: `siege_w${waveNumber}_z${i + 1}_${Date.now()}`,
      archetype,
      variant: variants[i % variants.length],
      x: sx,
      z: sz,
      spawnX: sx,
      spawnZ: sz,
      rotation: Math.atan2(markas.x - sx, markas.z - sz),
      health: maxHp,
      maxHealth: maxHp,
      state: 'Chasing',
      targetX: markas.x,
      targetZ: markas.z,
      attackCooldown: 0,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 10,
      shirtColor: colors[i % colors.length],
    });
  }

  return {
    updatedZombies: [...existingZombies, ...newZombies],
    spawnedCount: newZombies.length,
  };
}

// ============================================================================
// MASTER SURVIVAL SYSTEMS:
// 1. 4-CHARACTER MULTIPLAYER ROOM CODE GENERATOR
// 2. 4-PHASE DAY & NIGHT SYSTEM (PAGI, SIANG, SORE, MALAM)
// 3. 6+1 ZOMBIE AI ARCHETYPES (WALKER, RUNNER, TANK, SCREAMER, TOXIC, BRUTE, BOSS)
// 4. 6 EXPLORATION LOCATION BIOMES & 4-RARITY LOOT (COMMON, UNCOMMON, RARE, LEGENDARY)
// 5. 5-SLOT CHARACTER EQUIPMENT & DEFENSE SYSTEM
// ============================================================================

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a unique 4-character uppercase alphanumeric room code (e.g. "K9W4")
 * for Multiplayer 'Create Room' and WebSocket registration handshakes.
 */
export function generateUniqueRoomCode(
  existingCodes: string[] = [],
  seed?: number
): string {
  const normalizedExisting = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  for (let attempt = 0; attempt < 64; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      const idx =
        typeof seed === 'number'
          ? Math.abs(Math.floor(seed * 997 + attempt * 37 + i * 19)) % ROOM_CODE_ALPHABET.length
          : Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!normalizedExisting.has(code)) {
      return code;
    }
  }
  return 'Z9K4';
}

export interface DayNightPhaseMeta {
  phase: DayNightPhase;
  label: string;
  isNight: boolean;
  visibilityMultiplier: number; // 1.0 in Siang, reduced in Malam
  darknessOverlayAlpha: number; // 0.0 in Siang -> 0.56 in Malam
  zombieDetectionMultiplier: number; // Higher in Malam (more aggressive)
  zombieSpeedMultiplier: number;
  requiresFlashlight: boolean;
}

export function getDayNightPhaseMeta(timeOfDay: number): DayNightPhaseMeta {
  const hour = ((timeOfDay % 24) + 24) % 24;
  if (hour >= 5 && hour < 11) {
    return {
      phase: 'Pagi',
      label: 'PAGI',
      isNight: false,
      visibilityMultiplier: 0.92,
      darknessOverlayAlpha: 0.08,
      zombieDetectionMultiplier: 0.95,
      zombieSpeedMultiplier: 0.95,
      requiresFlashlight: false,
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      phase: 'Siang',
      label: 'SIANG',
      isNight: false,
      visibilityMultiplier: 1.0,
      darknessOverlayAlpha: 0.0,
      zombieDetectionMultiplier: 1.0,
      zombieSpeedMultiplier: 1.0,
      requiresFlashlight: false,
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      phase: 'Sore',
      label: 'SORE',
      isNight: false,
      visibilityMultiplier: 0.8,
      darknessOverlayAlpha: 0.24,
      zombieDetectionMultiplier: 1.12,
      zombieSpeedMultiplier: 1.06,
      requiresFlashlight: false,
    };
  }
  return {
    phase: 'Malam',
    label: 'MALAM',
    isNight: true,
    visibilityMultiplier: 0.52,
    darknessOverlayAlpha: 0.54,
    zombieDetectionMultiplier: 1.32,
    zombieSpeedMultiplier: 1.2,
    requiresFlashlight: true,
  };
}

export interface ZombieArchetypeStats {
  archetype: ZombieArchetype;
  displayName: string;
  maxHealth: number;
  damage: number;
  walkSpeed: number;
  chaseSpeed: number;
  attackRange: number;
  detectionRange: number;
  attackCooldown: number;
  structureDamage: number;
  buildingDamage: number;
  infectionBonus: number;
  callRadius: number;
  lootDrops: string[];
  description: string;
}

export function getZombieArchetypeStats(archetype: ZombieArchetype): ZombieArchetypeStats {
  switch (archetype) {
    case 'walker':
    case 'shambler':
      return {
        archetype,
        displayName: 'Walker (Shambler)',
        maxHealth: 90,
        damage: 12,
        walkSpeed: 1.7,
        chaseSpeed: 3.2,
        attackRange: 1.85,
        detectionRange: 13,
        attackCooldown: 1.35,
        structureDamage: 18,
        buildingDamage: 34,
        infectionBonus: 2,
        callRadius: 0,
        lootDrops: ['kain_perca', 'kayu_papan', 'mi_instan'],
        description: 'Zombie biasa dengan kecepatan rendah dan serangan stabil.',
      };
    case 'runner':
    case 'sprinter':
      return {
        archetype,
        displayName: 'Runner (Sprinter)',
        maxHealth: 65,
        damage: 15,
        walkSpeed: 2.4,
        chaseSpeed: 4.9,
        attackRange: 1.85,
        detectionRange: 16,
        attackCooldown: 1.0,
        structureDamage: 18,
        buildingDamage: 28,
        infectionBonus: 3,
        callRadius: 0,
        lootDrops: ['perban_steril', 'air_mineral', 'kain_perca'],
        description: 'Zombie cepat yang mengejar penyintas dengan agresif.',
      };
    case 'tank':
    case 'tanker':
      return {
        archetype,
        displayName: 'Tank (Siege Breaker)',
        maxHealth: 160,
        damage: 22,
        walkSpeed: 1.3,
        chaseSpeed: 2.4,
        attackRange: 2.0,
        detectionRange: 13,
        attackCooldown: 1.2,
        structureDamage: 45,
        buildingDamage: 55,
        infectionBonus: 4,
        callRadius: 0,
        lootDrops: ['besi_logam', 'batu_bata', 'amunisi_9mm'],
        description: 'Zombie dengan HP besar dan kemampuan menghancurkan bangunan.',
      };
    case 'screamer':
      return {
        archetype: 'screamer',
        displayName: 'Screamer (Pemanggil Horde)',
        maxHealth: 75,
        damage: 11,
        walkSpeed: 1.9,
        chaseSpeed: 3.6,
        attackRange: 1.85,
        detectionRange: 18,
        attackCooldown: 1.3,
        structureDamage: 15,
        buildingDamage: 24,
        infectionBonus: 2,
        callRadius: 22,
        lootDrops: ['komponen_elektronik', 'radio_ht', 'kain_perca'],
        description: 'Zombie yang berteriak untuk memanggil zombie lain di sekitarnya.',
      };
    case 'toxic':
      return {
        archetype: 'toxic',
        displayName: 'Toxic (Penyembur Racun)',
        maxHealth: 110,
        damage: 16,
        walkSpeed: 1.6,
        chaseSpeed: 3.1,
        attackRange: 2.2,
        detectionRange: 14,
        attackCooldown: 1.25,
        structureDamage: 22,
        buildingDamage: 36,
        infectionBonus: 14,
        callRadius: 0,
        lootDrops: ['antiseptik', 'obat_antibiotik', 'perban_steril'],
        description: 'Zombie beracun yang meningkatkan infeksi pemain saat menyerang.',
      };
    case 'brute':
      return {
        archetype: 'brute',
        displayName: 'Brute (Penghancur Pertahanan)',
        maxHealth: 210,
        damage: 26,
        walkSpeed: 1.25,
        chaseSpeed: 2.55,
        attackRange: 2.1,
        detectionRange: 14,
        attackCooldown: 1.3,
        structureDamage: 65,
        buildingDamage: 75,
        infectionBonus: 5,
        callRadius: 0,
        lootDrops: ['besi_logam', 'inti_baja', 'batu_bata'],
        description: 'Zombie raksasa dengan serangan sangat kuat terhadap pertahanan markas.',
      };
    case 'boss':
      return {
        archetype: 'boss',
        displayName: 'BOSS: Kolosal Nusantara',
        maxHealth: 650,
        damage: 38,
        walkSpeed: 1.4,
        chaseSpeed: 2.85,
        attackRange: 2.5,
        detectionRange: 22,
        attackCooldown: 1.15,
        structureDamage: 95,
        buildingDamage: 110,
        infectionBonus: 10,
        callRadius: 25,
        lootDrops: ['inti_mutagen_boss', 'blueprint_senjata_militer', 'inti_baja'],
        description: 'Boss zombie langka dengan HP sangat besar, pola serangan kejut, dan reward Legendary.',
      };
  }
}

export interface BiomeLocationConfig {
  biome: ExplorationBiomeType;
  indonesianName: string;
  dangerLevel: 'Rendah' | 'Sedang' | 'Tinggi' | 'Ekstrem';
  commonPool: string[];
  uncommonPool: string[];
  rarePool: string[];
  legendaryPool: string[];
  zombieArchetypes: ZombieArchetype[];
}

export const EXPLORATION_BIOME_CONFIGS: Record<ExplorationBiomeType, BiomeLocationConfig> = {
  Forest: {
    biome: 'Forest',
    indonesianName: 'Hutan Tropis & Bambu',
    dangerLevel: 'Rendah',
    commonPool: ['kayu_papan', 'bambu_batang', 'benih_tanaman'],
    uncommonPool: ['batu_bata', 'hasil_panen_segar'],
    rarePool: ['kapak_sederhana', 'obat_antibiotik'],
    legendaryPool: ['inti_baja'],
    zombieArchetypes: ['walker', 'runner'],
  },
  'Residential Area': {
    biome: 'Residential Area',
    indonesianName: 'Perumahan Warga & Kompleks',
    dangerLevel: 'Sedang',
    commonPool: ['mi_instan', 'kain_perca', 'air_mineral'],
    uncommonPool: ['panci_masak', 'pisau_dapur', 'korek_api'],
    rarePool: ['tas_ransel_militer', 'beras_5kg'],
    legendaryPool: ['blueprint_senjata_militer'],
    zombieArchetypes: ['walker', 'runner', 'screamer'],
  },
  Supermarket: {
    biome: 'Supermarket',
    indonesianName: 'Supermarket & Minimarket 24 Jam',
    dangerLevel: 'Sedang',
    commonPool: ['mi_instan', 'air_mineral', 'keripik_singkong'],
    uncommonPool: ['sarden_kaleng', 'beras_5kg'],
    rarePool: ['nasi_goreng_darurat', 'tas_ransel_militer'],
    legendaryPool: ['inti_baja'],
    zombieArchetypes: ['walker', 'runner', 'toxic'],
  },
  Hospital: {
    biome: 'Hospital',
    indonesianName: 'Rumah Sakit & Puskesmas',
    dangerLevel: 'Tinggi',
    commonPool: ['perban_steril', 'kain_perca'],
    uncommonPool: ['antiseptik', 'air_mineral'],
    rarePool: ['obat_antibiotik', 'komponen_elektronik'],
    legendaryPool: ['inti_mutagen_boss'],
    zombieArchetypes: ['toxic', 'screamer', 'runner'],
  },
  Workshop: {
    biome: 'Workshop',
    indonesianName: 'Workshop Bengkel & Industri',
    dangerLevel: 'Tinggi',
    commonPool: ['kayu_papan', 'batu_bata'],
    uncommonPool: ['besi_logam', 'obeng_mekanik', 'palu_besi'],
    rarePool: ['komponen_elektronik', 'perkakas_bengkel', 'perangkap_zombie'],
    legendaryPool: ['inti_baja'],
    zombieArchetypes: ['tank', 'brute', 'walker'],
  },
  'Military Base': {
    biome: 'Military Base',
    indonesianName: 'Markas Militer & Pos Komando',
    dangerLevel: 'Ekstrem',
    commonPool: ['amunisi_9mm', 'besi_logam'],
    uncommonPool: ['helm_taktis', 'barikade_kit'],
    rarePool: ['pistol_g2', 'rompi_anti_peluru', 'peralatan_pertahanan'],
    legendaryPool: ['senapan_berburu', 'blueprint_senjata_militer', 'inti_baja'],
    zombieArchetypes: ['tank', 'brute', 'screamer', 'boss'],
  },
};

export function rollBiomeExplorationLoot(
  biome: ExplorationBiomeType,
  seed: number
): {
  itemCode: string;
  quantity: number;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Legendary';
  biome: ExplorationBiomeType;
} {
  const cfg = EXPLORATION_BIOME_CONFIGS[biome] || EXPLORATION_BIOME_CONFIGS.Forest;
  const roll = Math.abs(Math.floor(seed * 9973)) % 100;

  let rarity: 'Common' | 'Uncommon' | 'Rare' | 'Legendary' = 'Common';
  let pool = cfg.commonPool;
  let qty = 2 + (roll % 3);

  if (roll >= 95) {
    rarity = 'Legendary';
    pool = cfg.legendaryPool;
    qty = 1;
  } else if (roll >= 78) {
    rarity = 'Rare';
    pool = cfg.rarePool;
    qty = 1;
  } else if (roll >= 48) {
    rarity = 'Uncommon';
    pool = cfg.uncommonPool;
    qty = 1 + (roll % 2);
  }

  const pickIdx = Math.abs(Math.floor(seed * 3571)) % pool.length;
  return {
    itemCode: pool[pickIdx],
    quantity: qty,
    rarity,
    biome,
  };
}

export function calculateEquipmentBonuses(inventory: InventoryItemInstance[]): {
  defense: number;
  totalDefense: number;
  backpackBonusKg: number;
  equippedBySlot: Partial<Record<EquipmentSlotType, InventoryItemInstance>>;
} {
  let totalDefense = 0;
  let backpackBonusKg = 0;
  const equippedBySlot: Partial<Record<EquipmentSlotType, InventoryItemInstance>> = {};

  for (const item of inventory) {
    if (!item.isEquipped) continue;
    const def = INDONESIAN_ITEMS[item.itemCode];
    if (!def) continue;

    const slot: EquipmentSlotType | undefined =
      item.equippedSlot ||
      def.equipmentStats?.slot ||
      (def.weaponStats
        ? equippedBySlot.main_weapon
          ? 'secondary_weapon'
          : 'main_weapon'
        : undefined);

    if (slot && !equippedBySlot[slot]) {
      equippedBySlot[slot] = item;
    }

    if (def.equipmentStats?.defenseBonus) {
      totalDefense += def.equipmentStats.defenseBonus;
    }
    if (def.equipmentStats?.capacityBonusKg) {
      backpackBonusKg += def.equipmentStats.capacityBonusKg;
    }
  }

  return {
    defense: totalDefense,
    totalDefense,
    backpackBonusKg,
    equippedBySlot,
  };
}

export function getCoopRoleBonusMeta(role: CoopPlayerRole): {
  role: CoopPlayerRole;
  label: string;
  description: string;
  title: string;
  bonusSummary: string;
  primarySkill: keyof CharacterSkills;
} {
  switch (role) {
    case 'Builder':
      return {
        role: 'Builder',
        label: 'Builder',
        description: '+25% Repair & +15% HP Pertahanan',
        title: 'Builder (Ahli Konstruksi Markas)',
        bonusSummary: '+25% Efisiensi Repair Bangunan & +15% HP Struktur Pertahanan',
        primarySkill: 'Carpentry',
      };
    case 'Fighter':
      return {
        role: 'Fighter',
        label: 'Fighter',
        description: '+20% Damage & +10 Defense Tempur',
        title: 'Fighter (Garda Pertahanan)',
        bonusSummary: '+20% Damage Senjata Melee/Ranged & +10 Defense Tempur',
        primarySkill: 'Melee',
      };
    case 'Medic':
      return {
        role: 'Medic',
        label: 'Medic',
        description: '+35% Efek Obat & Revive Cepat',
        title: 'Medic (Tim Medis & Evakuasi)',
        bonusSummary: '+35% Efektivitas Penyembuhan Perban/Obat & Revive Rekan Cepat',
        primarySkill: 'FirstAid',
      };
    case 'Scavenger':
      return {
        role: 'Scavenger',
        label: 'Scavenger',
        description: '+6 KG Ransel & +Loot Rare/Legendary',
        title: 'Scavenger (Pengintai Logistik)',
        bonusSummary: '+6 KG Kapasitas Ransel & Peluang Material Rare/Legendary Lebih Tinggi',
        primarySkill: 'Survival',
      };
  }
}

export function validateStructurePlacement(params: {
  x: number;
  z: number;
  playerX: number;
  playerZ: number;
  buildings: WorldBuilding[];
  structures: PlayerStructure[];
  vehicles?: VehicleInstance[];
  maxRangeMeters?: number;
  checkWaterFn?: (x: number, z: number) => boolean;
}): { valid: boolean; reason?: string } {
  const maxRange = params.maxRangeMeters ?? 8.5;
  const distToPlayer = Math.hypot(params.x - params.playerX, params.z - params.playerZ);
  if (distToPlayer > maxRange) {
    return { valid: false, reason: `Terlalu jauh (maks ${maxRange.toFixed(0)}m)` };
  }
  const inWater = params.checkWaterFn ? params.checkWaterFn(params.x, params.z) : isPointInWater(params.x, params.z);
  if (inWater) {
    return { valid: false, reason: 'Tidak bisa dibangun di air' };
  }
  if (checkBuildingCollision(params.x, params.z, 0.52, params.buildings, [])) {
    return { valid: false, reason: 'Menabrak dinding bangunan' };
  }
  if (params.structures.some((s) => Math.hypot(s.x - params.x, s.z - params.z) < 1.1)) {
    return { valid: false, reason: 'Bertumpuk struktur lain' };
  }
  if ((params.vehicles || []).some((v) => Math.hypot(v.x - params.x, v.z - params.z) < 1.55)) {
    return { valid: false, reason: 'Terhalang kendaraan' };
  }
  return { valid: true };
}



