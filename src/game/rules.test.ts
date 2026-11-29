import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorldBuilding } from './types';
import {
  ANIMATION_CLIP_METADATA,
  canTransitionAnimState,
  createAnimationControllerState,
  mapZombieAIStateToAnim,
  resolveLocomotionState,
  stepAnimationController,
} from './animationController';
import { PixelParticlePool } from './particlePool';
import {
  getSpriteAtlasMode,
  GRAPHICS_ART_STYLES,
  resolveEntitySpriteAtlasId,
  resolveSpriteGenStateName,
  selectSpriteGenFrameIndex,
  shouldFlipAtlasHorizontal,
  SPRITE_ATLAS_REGISTRY,
} from './spriteAtlasLoader';
import {
  addMaterialToInventory,
  appendSurvivalLog,
  applySkillGain,
  applyZombieBuildingDamage,
  barricadeBuildingWindow,
  calculateEquipmentBonuses,
  calculateInventoryWeight,
  calculatePixelBufferDimensions,
  calculatePlayerMovementSpeed,
  canCraftRecipe,
  checkBuildingCollision,
  consumeItemEffects,
  cycleNextPixelResolution,
  cycleNextWeather,
  demolishPlayerStructure,
  detectActiveMarkasRoom,
  detectActiveMarkasRoomId,
  executeCraftRecipe,
  generateUniqueRoomCode,
  getChunkCoords,
  getCompassDirection8,
  getCoopRoleBonusMeta,
  getDayNightPhaseMeta,
  getPixelResolutionMeta,
  getWeatherIndicatorMeta,
  getZombieArchetypeStats,
  isPlayerSheltered,
  RAIN_EXPOSURE_SAKIT_THRESHOLD,
  repairBuildingHealth,
  repairBuildingPart,
  upgradePlayerStructureTier,
  repairPlayerStructure,
  resolvePlayerAttack,
  rollBiomeExplorationLoot,
  rollRandomScavengeMaterials,
  spawnSiegeZombieWave,
  stepCharacterAttributes,
  stepNPCAI,
  stepZombieAI,
  transferContainerItemToInventory,
  unlockOrUpgradeMarkasRoom,
  upgradeBuildingLevel,
  upgradeBuildingPart,
  upgradeWeaponTier,
  validateStructurePlacement,
} from './rules';
import { CRAFTING_RECIPES, INDONESIAN_ITEMS } from './itemsData';
import { isoPixelToWorld, worldToIsoPixel } from './pixel2dRenderer';
import {
  createInitialNPCs,
  createInitialQuests,
  evaluateQuestAction,
  generateDailyChallenges,
  rotateDailyChallenges,
} from './questsData';
import {
  generateChunkLootContainer,
  generateInitialBuildings,
  generateInitialVehicles,
} from './worldGen';
import {
  wrapWorldCoordinate,
} from './worldEnvironment';
import {
  executeMinecraftGridCraft,
  matchMinecraftGridPattern,
} from './craftingGridSystem';
import {
  CAMPAIGN_LEVELS,
  createDefaultMetaProfile,
  getCampaignLevelSpec,
  unlockNextCampaignLevel,
} from './campaignShopSystem';
import {
  assignNPCJob,
  createExpandedNPCs,
  feedOrHealNPC,
  rescueAndRecruitNPC,
  stepNPCSystem,
} from './npcSystem';
import {
  canClaimDailyReward,
  claimDailyRewardState,
  computePerkModifiers,
  createInitialDailyRewardState,
  createInitialStageModeState,
  createInitialSurvivorProgression,
  getStageLevelSpec,
  grantSurvivorXp,
  mergeDailyRewardStates,
  spawnStageWaveZombies,
  unlockSurvivorPerk,
} from './progressionSystem';
import {
  calculateVictoryRank,
  createInitialEvacuationState,
  startEvacuationHoldout,
  stepBossAbilities,
  stepEvacuationHoldout,
} from './bossAndEndingSystem';
import {
  applyOrRefreshFoodBuff,
  canSleepAtBase,
  computeActiveBuffBonuses,
  createInitialBaseFarmingPlots,
  createInitialGeneratorState,
  executeSleepAtBase,
  interactWithFarmingPlot,
  refuelGeneratorFromInventory,
  repairGeneratorFromInventory,
  purifyDirtyWaterFromInventory,
  stepBaseGenerator,
  stepFarmingPlots,
} from './baseLifeSystem';
import {
  CRAFTING_CATEGORIES,
  WORKBENCH_TIERS,
  cancelCraftQueueItem,
  claimCraftingOutputItem,
  createInitialCraftingWorkbenchState,
  enqueueCraftRecipe,
  getRecipeCraftingCategory,
  repairInventoryItemWithKit,
  stepCraftingQueue,
  upgradeCraftingWorkbenchTier,
} from './craftingSystem';
import {
  stepBaseDefenseStructures,
  stepBaseRaidScheduler,
} from './baseRaidSystem';
import {
  BOSS_ARCHETYPE_SPECS,
  createInitialBossEventState,
  recordBossDefeat,
  spawnUniqueBossZombie,
  stepBossEventScheduler,
} from './bossAndEndingSystem';
import {
  buyItemFromNPC,
  calculatePersonalStorageCapacity,
  createInitialPersonalStorage,
  createInitialSharedStorage,
  exchangeItemWithNPC,
  sellItemToNPC,
  transferInventoryToStorage,
  transferStorageToInventory,
} from './tradingStorage';
import {
  createInitialWorldEvents,
  spawnRandomWorldEvent,
  stepWorldEvents,
} from './worldEvents';
import {
  createInitialVitalLifecycle,
  DIFFICULTY_CONFIGS,
  recoverDeathDropBag,
  stepDownedBleedout,
  triggerPlayerDownOrDeath,
} from './deathRevival';
import {
  MAX_TIRE_TRACKS,
  appendVehicleTireTracks,
  applyVehicleDamage,
  calculateVehicleEffectiveSpeed,
  canDriveVehicle,
  refuelVehicleFromInventory,
  repairVehicleFromInventory,
  stepTireTracks,
  stepVehiclePhysics,
  toggleVehicleEngine,
  toggleVehicleHeadlights,
  transferFromVehicleTrunk,
  transferToVehicleTrunk,
} from './vehicleSystem';
import {
  createInitialAchievements,
  createInitialStatistics,
  evaluateAchievements,
} from './achievementsData';
import {
  applyAimAssistAngle,
  executeMeleeAttack,
  executeThrowableExplosion,
  findAutoTargetZombie,
  getLockableZombiesInRange,
  getWeaponCombatProfile,
  hasLineOfSight,
  reloadActiveWeapon,
  spawnRangedProjectiles,
  stepProjectiles,
} from './combatSystem';
import {
  CHARACTER_PRESET_SKINS,
  DEFAULT_HUD_SETTINGS,
  DEFAULT_QUICK_SLOTS,
  WORLD_BRIDGES,
  WORLD_FARMLAND_FIELDS,
  WORLD_FISHING_PIERS,
  WORLD_LAKES,
  WORLD_LOCATIONS,
  generateWorldResourceNodes,
  getEastRiverCenterX,
  getLocationAt,
  getRiverCenterX,
  harvestResourceNode,
  isNearWaterSource,
  isPointInFarmlandField,
  isPointInWater,
  isPointOnBridge,
  isPointOnDirtPath,
  isPointOnHill,
} from './worldEnvironment';
import {
  DEFAULT_WORLD_SEED,
  generateChunkContent,
  parseWorldSeed,
  recordChunkDelta,
  syncActiveWorldChunks,
} from './openWorldChunks';
import { BUILDING_BLUEPRINTS } from './itemsData';
import {
  DEFAULT_WORLD_CONFIG,
  applyLootFrequencyToContainers,
  applyZombiePopulationToZombies,
  createNewWorldSlot,
  deleteWorldSlot,
  getWorldGameplayModifiers,
  getWorldSnapshotStorageKey,
  listWorldSlots,
  loadWorldSlotSnapshot,
  saveWorldSlotSnapshot,
  validateWorldConfiguration,
} from './worldSaveManager';
import { computeSpatialAudio } from './sound';
import { sanitizeForFirestore } from '../lib/firebaseSync';
import {
  advanceTutorialOnAction,
  createInitialTutorialProgress,
  evaluateBaseUpgradeReadiness,
  getActiveTutorialStep,
  markContextualHintSeen,
  pauseTutorial,
  projectWorldEntityToViewportRect,
  replayTutorialModule,
  resetTutorialProgress,
  resolveTutorialStateOnEnterGameplay,
  resumeTutorial,
  skipTutorialAll,
  stepTutorialBack,
  stepTutorialNext,
  TUTORIAL_MODULES,
  TUTORIAL_STEPS,
} from './tutorialSystem';
import {
  CharacterAttributes,
  CharacterSkills,
  InventoryItemInstance,
  SurvivalLogEntry,
  ZombieInstance,
} from './types';

const baseAttrs: CharacterAttributes = {
  health: 100,
  hunger: 85,
  thirst: 85,
  fatigue: 15,
  stamina: 100,
  stress: 10,
  panic: 0,
  bodyTemp: 36.8,
  infection: 0,
  pain: 0,
  bleeding: false,
};

const baseSkills: CharacterSkills = {
  Strength: 2,
  Fitness: 2,
  Melee: 2,
  Firearms: 1,
  Cooking: 1,
  Farming: 1,
  Carpentry: 1,
  Mechanics: 1,
  FirstAid: 1,
  Sneaking: 1,
  Survival: 2,
};

test('chunk coordinate calculation partitions world into 32m chunks', () => {
  const c0 = getChunkCoords(10, 15, 32);
  assert.equal(c0.cx, 0);
  assert.equal(c0.cz, 0);
  assert.equal(c0.key, '0,0');

  const cNeg = getChunkCoords(-5, -35, 32);
  assert.equal(cNeg.cx, -1);
  assert.equal(cNeg.cz, -2);
});

test('8-direction compass mapping accurately resolves N, NE, E, SE, S, SW, W, NW', () => {
  assert.equal(getCompassDirection8(0), 'S');
  assert.equal(getCompassDirection8(Math.PI / 4), 'SE');
  assert.equal(getCompassDirection8(Math.PI / 2), 'E');
  assert.equal(getCompassDirection8((3 * Math.PI) / 4), 'NE');
  assert.equal(getCompassDirection8(Math.PI), 'N');
  assert.equal(getCompassDirection8((-3 * Math.PI) / 4), 'NW');
  assert.equal(getCompassDirection8(-Math.PI / 2), 'W');
  assert.equal(getCompassDirection8(-Math.PI / 4), 'SW');
});

test('survival attributes deplete and couple stamina with hunger/fatigue', () => {
  const afterSprint = stepCharacterAttributes(baseAttrs, 2.0, true, true, 3, 'Hujan', false);
  assert.ok(afterSprint.stamina < baseAttrs.stamina, 'Sprinting should drain stamina');
  assert.ok(afterSprint.panic > 0, 'Nearby zombies should increase panic');
  assert.ok(afterSprint.hunger < baseAttrs.hunger, 'Hunger should decrease over time');
});

test('consuming Indonesian food and medical items restores attributes', () => {
  const injured: CharacterAttributes = {
    ...baseAttrs,
    health: 60,
    hunger: 40,
    bleeding: true,
    infection: 35,
  };
  const afterMi = consumeItemEffects(injured, 'mi_instan');
  assert.equal(afterMi.consumed, true);
  assert.ok(afterMi.updated.hunger > injured.hunger);

  const afterPerban = consumeItemEffects(afterMi.updated, 'perban_steril');
  assert.equal(afterPerban.updated.bleeding, false);
  assert.ok(afterPerban.updated.health > injured.health);
});

test('10-state zombie AI transitions from Idle -> Detecting -> Chasing -> Attacking and respects building collision', () => {
  const z: ZombieInstance = {
    id: 'z_test',
    archetype: 'shambler',
    variant: 'sipil',
    x: 0,
    z: 0,
    spawnX: 0,
    spawnZ: 0,
    rotation: 0,
    health: 90,
    maxHealth: 90,
    state: 'Idle',
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1.0,
    shirtColor: '#475569',
  };

  // Player within detection range (5m away)
  const step1 = stepZombieAI(z, 0, 5, false, null, [], 0.2, 0);
  assert.equal(step1.zombie.state, 'Detecting');

  // Finish detection timer -> Chasing
  const step2 = stepZombieAI(step1.zombie, 0, 5, false, null, [], 0.5, 0);
  assert.equal(step2.zombie.state, 'Chasing');

  // Move forward toward player
  const step3 = stepZombieAI(step2.zombie, 0, 5, false, null, [], 0.5, 0, 4, generateInitialBuildings());
  assert.ok(step3.zombie.z > 0, 'Zombie should advance toward player Z');
});

test('player melee combat damages and eliminates zombies in range', () => {
  const z: ZombieInstance = {
    id: 'z_combat',
    archetype: 'shambler',
    variant: 'pekerja',
    x: 0,
    z: 1.5,
    spawnX: 0,
    spawnZ: 1.5,
    rotation: 0,
    health: 30,
    maxHealth: 90,
    state: 'Chasing',
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1.0,
    shirtColor: '#475569',
  };

  const res = resolvePlayerAttack(0, 0, 0, 'parang_baja', baseAttrs, baseSkills, [z]);
  assert.equal(res.hitCount, 1);
  assert.equal(res.killCount, 1);
  assert.equal(res.updatedZombies[0].state, 'Dead');
});

test('crafting and anti-duplication container loot transfer work deterministically', () => {
  const inv = [
    { id: 'i1', itemCode: 'kain_perca', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
  ];
  const recipe = CRAFTING_RECIPES.find((r) => r.code === 'craft_perban')!;
  assert.equal(canCraftRecipe(recipe, inv), true);

  const crafted = executeCraftRecipe(recipe, inv);
  assert.equal(crafted.success, true);
  assert.equal(crafted.updatedInventory[0].itemCode, 'perban_steril');
  assert.equal(crafted.updatedInventory[0].quantity, 2);

  // Loot transfer & anti-duplication
  const container = [
    { id: 'c_item_1', itemCode: 'mi_instan', quantity: 3, slotIndex: 0, durability: 100, isEquipped: false },
  ];
  const loot1 = transferContainerItemToInventory(container, crafted.updatedInventory, 'c_item_1', 25.0);
  assert.equal(loot1.success, true);
  assert.equal(loot1.updatedContainerItems.length, 0);

  // Second attempt on same item ID must be rejected (anti-duplication)
  const loot2 = transferContainerItemToInventory(loot1.updatedContainerItems, loot1.updatedInventory, 'c_item_1', 25.0);
  assert.equal(loot2.success, false);
  assert.ok(calculateInventoryWeight(loot1.updatedInventory) > 0);
  assert.ok(calculatePlayerMovementSpeed(5.0, baseAttrs, baseSkills, false, false, 3.0, 25.0) > 0);
});

test('applySkillGain tracks skill increases and detects whole-level progression for HUD & sound triggers', () => {
  const step1 = applySkillGain(baseSkills, 'Melee', 0.45, 'Serangan Melee');
  assert.equal(step1.updatedSkills.Melee, 2.45);
  assert.equal(step1.event.skillName, 'Melee');
  assert.equal(step1.event.isWholeLevelUp, false);
  assert.equal(step1.event.actionLabel, 'Serangan Melee');

  const step2 = applySkillGain(step1.updatedSkills, 'Melee', 0.65, 'Eliminasi Zombie');
  assert.equal(step2.updatedSkills.Melee, 3.1);
  assert.equal(step2.event.isWholeLevelUp, true);
});

test('generateChunkLootContainer places Warung or Puskesmas loot crates with Indonesian items in discovered chunks', () => {
  const warungOrPuskesmasA = generateChunkLootContainer(1, 0);

  assert.ok(
    warungOrPuskesmasA.name.includes('Warung') || warungOrPuskesmasA.name.includes('Puskesmas'),
    'Chunk loot crate must be Warung or Puskesmas themed'
  );
  assert.ok(warungOrPuskesmasA.items.length >= 4, 'Chunk crate should contain multiple Indonesian items');
  for (const item of warungOrPuskesmasA.items) {
    assert.ok(INDONESIAN_ITEMS[item.itemCode], `Item ${item.itemCode} must exist in INDONESIAN_ITEMS`);
  }

  // Verify both Warung and Puskesmas crates appear across chunk coordinates
  const names = [
    generateChunkLootContainer(1, 0).name,
    generateChunkLootContainer(2, 0).name,
    generateChunkLootContainer(3, 0).name,
  ];
  assert.ok(names.some((n) => n.includes('Warung')), 'Should generate Warung crates');
  assert.ok(names.some((n) => n.includes('Puskesmas')), 'Should generate Puskesmas crates');
});

test('getWeatherIndicatorMeta maps all Indonesian weather states to distinct icons and cycleNextWeather rotates cleanly', () => {
  const sunny = getWeatherIndicatorMeta('Cerah');
  assert.equal(sunny.iconCode, 'sunny');
  assert.equal(sunny.englishLabel, 'SUNNY');

  const rain = getWeatherIndicatorMeta('Hujan');
  assert.equal(rain.iconCode, 'rain');
  assert.equal(rain.englishLabel, 'RAIN');

  const storm = getWeatherIndicatorMeta('Badai');
  assert.equal(storm.iconCode, 'storm');
  assert.equal(storm.englishLabel, 'STORM');

  assert.equal(cycleNextWeather('Cerah'), 'Mendung');
  assert.equal(cycleNextWeather('Mendung'), 'Hujan');
  assert.equal(cycleNextWeather('Hujan'), 'Kabut');
  assert.equal(cycleNextWeather('Kabut'), 'Badai');
  assert.equal(cycleNextWeather('Badai'), 'Cerah');
});

test('appendSurvivalLog records recent survival events (found wood, defeated zombie, cooked meal) with game time', () => {
  let log: SurvivalLogEntry[] = [];
  log = appendSurvivalLog(log, 'Menemukan Kayu Papan (4x) · Found Wood', 'loot', 8.5, 1);
  log = appendSurvivalLog(log, 'Mengalahkan Zombie (Parang Baja) · Defeated Zombie', 'combat', 9.25, 1);
  log = appendSurvivalLog(log, 'Memasak Nasi Goreng Darurat · Cooked Meal', 'cooking', 10.0, 1);

  assert.equal(log.length, 3);
  assert.equal(log[0].category, 'cooking');
  assert.ok(log[0].text.includes('Cooked Meal'));
  assert.equal(log[1].category, 'combat');
  assert.ok(log[1].text.includes('Defeated Zombie'));
  assert.equal(log[2].category, 'loot');
  assert.ok(log[2].text.includes('Found Wood'));
  assert.equal(log[2].gameTime, 'H1 08:30');
});

test('Hari-Hari Terakhir Quest System updates objectives in real-time and chains MISSION 01 -> MISSION 02', () => {
  let quests = createInitialQuests();
  assert.equal(quests.filter((q) => q.type === 'main').length, 9, 'Must have all 9 Main Missions');

  const m1Initial = quests.find((q) => q.id === 'main_01')!;
  assert.equal(m1Initial.status, 'active');

  // Step 1: Enter Warung building
  const afterEnter = evaluateQuestAction(quests, 'enter_building', 'Warung Kelontong', 1);
  quests = afterEnter.updatedQuests;
  assert.equal(afterEnter.progressedTitles.includes('MISSION 01 — AWAL KEKACAUAN'), true);

  // Step 2: Loot 2 food items -> completes MISSION 01 and automatically activates MISSION 02
  const afterLoot = evaluateQuestAction(quests, 'loot_item', 'mi_instan', 2);
  quests = afterLoot.updatedQuests;
  assert.equal(afterLoot.completedQuests.length, 1);
  assert.equal(afterLoot.completedQuests[0].id, 'main_01');

  const m2After = quests.find((q) => q.id === 'main_02')!;
  assert.equal(m2After.status, 'active', 'MISSION 02 should automatically become active');
});

test('NPC AI transitions between Idle/Patrolling, Talking to nearby player, and Combat/Fleeing when zombie approaches', () => {
  const npcs = createInitialNPCs();
  assert.equal(npcs.length, 7, 'Must have all 7 distinct survivor NPCs');

  const hendra = npcs[0];
  // Player approaches within 2m of Hendra
  const talkingHendra = stepNPCAI(hendra, hendra.x + 1, hendra.z + 1, [], 0.16);
  assert.equal(talkingHendra.state, 'Talking');

  // Zombie approaches within 3m of Hendra (Leader -> Combat)
  const nearZombie: ZombieInstance = {
    id: 'z_near',
    archetype: 'shambler',
    variant: 'sipil',
    x: hendra.x + 2,
    z: hendra.z,
    spawnX: 0,
    spawnZ: 0,
    rotation: 0,
    health: 80,
    maxHealth: 80,
    state: 'Chasing',
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#333',
  };
  const combatHendra = stepNPCAI(hendra, 50, 50, [nearZombie], 0.16);
  assert.equal(combatHendra.state, 'Combat');
});

test('2D Pixel Art resolution scaling computes low-res pixel buffer dimensions and cycles presets cleanly', () => {
  const stdMeta = getPixelResolutionMeta('PIXEL_2D_STD');
  assert.equal(stdMeta.isPixel2D, true);
  assert.equal(stdMeta.targetHeight, 270);

  const stdDims = calculatePixelBufferDimensions(1440, 900, 'PIXEL_2D_STD');
  assert.equal(stdDims.isPixel2D, true);
  assert.equal(stdDims.bufferWidth, 432);
  assert.equal(stdDims.bufferHeight, 270);
  assert.ok(stdDims.pixelScale > 3);

  const retroDims = calculatePixelBufferDimensions(1440, 900, 'PIXEL_2D_RETRO');
  assert.equal(retroDims.bufferWidth, 320);
  assert.equal(retroDims.bufferHeight, 200);

  const hdDims = calculatePixelBufferDimensions(1440, 900, 'PIXEL_2D_HD');
  assert.equal(hdDims.bufferWidth, 576);
  assert.equal(hdDims.bufferHeight, 360);

  assert.equal(cycleNextPixelResolution('PIXEL_2D_STD'), 'PIXEL_2D_RETRO');
  assert.equal(cycleNextPixelResolution('PIXEL_2D_RETRO'), 'PIXEL_2D_HD');
  assert.equal(cycleNextPixelResolution('PIXEL_2D_HD'), 'NATIVE_HD');
  assert.equal(cycleNextPixelResolution('NATIVE_HD'), 'PIXEL_2D_STD');
});

test('2D Isometric Pixel Art projection maps cardinal directions and round-trips world <-> pixel coordinates', () => {
  const center = worldToIsoPixel(0, 0, 0, 0, 0, 432, 270, 1.0);
  assert.equal(center.px, 216);
  assert.equal(center.py, 135);

  // W key moves (-1, -1) -> straight UP on screen (py decreases, px unchanged)
  const moveUp = worldToIsoPixel(-1, 0, -1, 0, 0, 432, 270, 1.0);
  assert.equal(moveUp.px, center.px);
  assert.ok(moveUp.py < center.py, 'Moving W (-1,-1) must move UP on 2D isometric canvas');

  // D key moves (+1, -1) -> straight RIGHT on screen (px increases, py unchanged)
  const moveRight = worldToIsoPixel(1, 0, -1, 0, 0, 432, 270, 1.0);
  assert.ok(moveRight.px > center.px, 'Moving D (+1,-1) must move RIGHT on 2D isometric canvas');
  assert.equal(moveRight.py, center.py);

  // Round-trip inverse projection
  const targetPt = worldToIsoPixel(6, 0, -4, 0, 0, 432, 270, 1.0);
  const backToWorld = isoPixelToWorld(targetPt.px, targetPt.py, 0, 0, 432, 270, 1.0);
  assert.ok(Math.abs(backToWorld.wx - 6) < 0.05);
  assert.ok(Math.abs(backToWorld.wz - -4) < 0.05);
});

test('Zero buildings overlap the asphalt road or sidewalk corridors and walls/partitions/closed doors block phasing', () => {
  const buildings = generateInitialBuildings();
  for (const b of buildings) {
    const minX = b.x - b.width / 2;
    const maxX = b.x + b.width / 2;
    const minZ = b.z - b.depth / 2;
    const maxZ = b.z + b.depth / 2;

    const overlapsNSRoad = minX < 5.0 && maxX > -5.0;
    const overlapsEWRoad = minZ < 5.0 && maxZ > -5.0;
    assert.equal(
      overlapsNSRoad,
      false,
      `Building ${b.id} (${b.name}) must not overlap North-South road/sidewalk corridor [-5, 5] (got x=[${minX}, ${maxX}])`
    );
    assert.equal(
      overlapsEWRoad,
      false,
      `Building ${b.id} (${b.name}) must not overlap East-West road/sidewalk corridor [-5, 5] (got z=[${minZ}, ${maxZ}])`
    );
  }

  const warung = buildings.find((b) => b.id === 'b_warung')!;
  // Solid North back wall of Warung blocks player from walking through
  const backWallZ = warung.z - warung.depth / 2 + 0.1;
  assert.equal(
    checkBuildingCollision(warung.x, backWallZ, 0.45, buildings, []),
    true,
    'Solid exterior back wall must block player from phasing through building'
  );

  // Open front doorway of Warung allows entry
  assert.equal(
    checkBuildingCollision(warung.doorX, warung.doorZ, 0.45, buildings, []),
    false,
    'Open doorway of Warung must allow player entry'
  );

  // Closed door of RM Padang blocks entry until opened with [E]
  const rmPadang = buildings.find((b) => b.id === 'b_rm_padang')!;
  assert.equal(rmPadang.doorOpen, false);
  assert.equal(
    checkBuildingCollision(rmPadang.doorX, rmPadang.doorZ, 0.45, buildings, []),
    true,
    'Closed door must block player from phasing into building'
  );

  // Interior East-West room partition wall blocks phasing except through center interior doorway
  assert.equal(
    checkBuildingCollision(warung.x - 2.2, warung.z - 0.3, 0.45, buildings, []),
    true,
    'Interior room partition wall must block player from phasing between rooms outside doorway'
  );
  assert.equal(
    checkBuildingCollision(warung.x, warung.z - 0.3, 0.45, buildings, []),
    false,
    'Center interior doorway gap must allow walking between front and back rooms'
  );
});

test('Sakit (Fever/Illness) triggers after prolonged unsheltered rain exposure, increases infection, reduces stamina regen, and is cured by medicine', () => {
  const buildings = generateInitialBuildings();
  const warung = buildings.find((b) => b.id === 'b_warung');
  assert.ok(warung);

  // 1. Player inside a building is sheltered; player on open street is unsheltered
  assert.equal(isPlayerSheltered(warung.x, warung.z, buildings, null, false), true);
  assert.equal(isPlayerSheltered(0, 0, buildings, null, false), false);

  // 2. Staying in rain WHILE SHELTERED does not accumulate rain exposure or cause Sakit
  const shelteredAfterRain = stepCharacterAttributes(
    { ...baseAttrs, stamina: 40 },
    RAIN_EXPOSURE_SAKIT_THRESHOLD + 5,
    false,
    false,
    0,
    'Hujan',
    false,
    true
  );
  assert.equal(shelteredAfterRain.isSakit, false);
  assert.equal(shelteredAfterRain.infection, 0);

  // 3. Staying in rain WITHOUT SHELTER past threshold triggers 'Sakit' and increases infection
  const unshelteredAfterRain = stepCharacterAttributes(
    { ...baseAttrs, stamina: 40 },
    RAIN_EXPOSURE_SAKIT_THRESHOLD + 2,
    false,
    false,
    0,
    'Hujan',
    false,
    false
  );
  assert.equal(unshelteredAfterRain.isSakit, true);
  assert.ok(
    unshelteredAfterRain.infection > 0,
    'Unsheltered prolonged rain exposure must increase infection attribute'
  );

  // 4. Stamina regeneration is reduced while 'Sakit' (even after rain stops) until treated with medicine
  const healthyRegen = stepCharacterAttributes(
    { ...baseAttrs, stamina: 30, isSakit: false },
    1.0,
    false,
    false,
    0,
    'Cerah',
    false,
    true
  );
  const sakitRegen = stepCharacterAttributes(
    { ...unshelteredAfterRain, stamina: 30 },
    1.0,
    false,
    false,
    0,
    'Cerah',
    false,
    true
  );
  assert.equal(sakitRegen.isSakit, true, 'Sakit must persist after rain stops until treated with medicine');
  const healthyGain = healthyRegen.stamina - 30;
  const sakitGain = sakitRegen.stamina - 30;
  assert.ok(
    sakitGain < healthyGain * 0.5,
    `Expected Sakit stamina regen (${sakitGain}) to be reduced compared to healthy regen (${healthyGain})`
  );

  // 5. Treating with medicine ('obat_antibiotik') cures 'Sakit', reduces infection, and restores full stamina regen
  const curedRes = consumeItemEffects(sakitRegen, 'obat_antibiotik');
  assert.equal(curedRes.consumed, true);
  assert.equal(curedRes.updated.isSakit, false);
  assert.equal(curedRes.updated.rainExposureSeconds, 0);
  assert.equal(curedRes.updated.infection, 0);

  const postCureRegen = stepCharacterAttributes(
    { ...curedRes.updated, stamina: 30 },
    1.0,
    false,
    false,
    0,
    'Cerah',
    false,
    true
  );
  assert.equal(postCureRegen.stamina - 30, healthyGain);
});

test('Roof-less Markas rooms, Kayu->Batu->Besi->Baja upgrades, random scavenge materials, and CoC Zombie Siege building destruction work', () => {
  const buildings = generateInitialBuildings();
  const markas = buildings.find((b) => b.isMainBase);
  assert.ok(markas, 'Main Base Markas (b_warung) must exist');
  assert.equal(markas.roofless, true, 'All buildings must have roofless=true');
  assert.equal(markas.level, 1);
  assert.equal(markas.materialTier, 'Kayu');
  assert.equal(markas.health, 1000);
  assert.equal(markas.maxHealth, 1000);

  // 1. Detect 3 specialized interior upgrade rooms inside the roof-less Markas
  assert.equal(
    detectActiveMarkasRoom(markas.x, markas.z + 1.5, markas),
    'RUANG_UTAMA_MEDIS',
    'Front South hall should be RUANG_UTAMA_MEDIS'
  );
  assert.equal(
    detectActiveMarkasRoom(markas.x - 1.8, markas.z - 1.8, markas),
    'RUANG_SENJATA',
    'Back-West room should be RUANG_SENJATA'
  );
  assert.equal(
    detectActiveMarkasRoom(markas.x + 2.0, markas.z - 1.8, markas),
    'RUANG_KONSTRUKSI',
    'Back-East room should be RUANG_KONSTRUKSI'
  );
  assert.equal(detectActiveMarkasRoom(0, 0, markas), null);

  // 2. Random scavenge material drops & inventory stacking
  const mats = rollRandomScavengeMaterials(42);
  assert.ok(mats.quantity >= 1);
  let inv: InventoryItemInstance[] = [
    {
      id: 'wep_1',
      itemCode: 'parang_baja',
      quantity: 1,
      slotIndex: 0,
      durability: 100,
      isEquipped: true,
      upgradeLevel: 1,
      upgradeTier: 'Kayu',
    },
  ];
  inv = addMaterialToInventory(inv, 'kayu_papan', 25);
  inv = addMaterialToInventory(inv, 'batu_bata', 25);
  inv = addMaterialToInventory(inv, 'besi_logam', 25);
  inv = addMaterialToInventory(inv, 'inti_baja', 15);

  // 3. Upgrade Markas from Lv.1 Kayu (1,000 HP) -> Lv.2 Batu (2,500 HP) -> Lv.3 Besi (5,500 HP) -> Lv.4 Baja (10,000 HP)
  const upLv2 = upgradeBuildingLevel(markas, inv);
  assert.equal(upLv2.success, true);
  assert.equal(upLv2.newLevel, 2);
  assert.equal(upLv2.newTier, 'Batu');
  assert.equal(upLv2.updatedBuilding.maxHealth, 2500);
  assert.equal(upLv2.updatedBuilding.turretLevel, 1);

  const upLv3 = upgradeBuildingLevel(upLv2.updatedBuilding, upLv2.updatedInventory);
  assert.equal(upLv3.success, true);
  assert.equal(upLv3.newLevel, 3);
  assert.equal(upLv3.newTier, 'Besi');
  assert.equal(upLv3.updatedBuilding.maxHealth, 5500);

  const upLv4 = upgradeBuildingLevel(upLv3.updatedBuilding, upLv3.updatedInventory);
  assert.equal(upLv4.success, true);
  assert.equal(upLv4.newLevel, 4);
  assert.equal(upLv4.newTier, 'Baja');
  assert.equal(upLv4.updatedBuilding.maxHealth, 10000);
  assert.equal(upLv4.updatedBuilding.turretLevel, 3);

  // 4. Upgrade Weapon in Ruang Senjata from Lv.1 Kayu -> Lv.2 Batu -> Lv.3 Besi
  const wepUp2 = upgradeWeaponTier('wep_1', upLv4.updatedInventory);
  assert.equal(wepUp2.success, true);
  assert.equal(wepUp2.newLevel, 2);
  assert.equal(wepUp2.newTier, 'Batu');

  // 5. CoC Scaled Building Damage & Repair
  const lv1Base = { ...markas, level: 1, health: 1000, maxHealth: 1000 };
  const dmgOut = applyZombieBuildingDamage(lv1Base, 400);
  assert.equal(dmgOut.updatedBuilding.health, 600);
  assert.equal(dmgOut.updatedBuilding.destructionPercent, 40);
  assert.equal(dmgOut.isDestroyed, false);

  const repOut = repairBuildingHealth(dmgOut.updatedBuilding, wepUp2.updatedInventory);
  assert.equal(repOut.success, true);
  assert.equal(repOut.updatedBuilding.health, 1000);
  assert.equal(repOut.updatedBuilding.destructionPercent, 0);

  // 6. Spawn CoC Zombie Siege Wave & verify zombie attacks Markas perimeter walls
  const siegeWave = spawnSiegeZombieWave(markas, 1, []);
  assert.equal(siegeWave.spawnedCount, 7);
  assert.equal(siegeWave.updatedZombies.length, 7);

  // Position a siege zombie right against the Markas south wall and step AI with siegeTargetBuilding
  const wallAttacker: ZombieInstance = {
    ...siegeWave.updatedZombies[0],
    x: markas.x,
    z: markas.z + markas.depth / 2 + 0.4,
    attackCooldown: 0,
  };
  const aiTick1 = stepZombieAI(
    wallAttacker,
    50, // player is far away exploring
    50,
    false,
    null,
    [],
    0.5,
    0,
    4,
    buildings,
    [wallAttacker],
    markas
  );
  assert.equal(aiTick1.zombie.state, 'Attacking');
  const aiSiegeOut = stepZombieAI(
    { ...aiTick1.zombie, windupTimer: 0, attackCooldown: 0 },
    50,
    50,
    false,
    null,
    [],
    0.5,
    0,
    4,
    buildings,
    [aiTick1.zombie],
    markas
  );
  assert.equal(aiSiegeOut.damagedBuildingId, markas.id);
  assert.ok(aiSiegeOut.buildingDamageDealt > 0, 'Siege zombie must deal damage to the Markas building');
});

test('6 Cutaway Markas Rooms, 6 Modular Building Parts (Kayu->Batu->Besi), Door/Wall Breach mechanics, and 8-resource scavenge rolls work', () => {
  const buildings = generateInitialBuildings();
  let markas = buildings.find((b) => b.isMainBase)!;
  assert.ok(markas.rooms, 'Markas must have 6 rooms initialized');
  assert.ok(markas.parts, 'Markas must have 6 modular building parts initialized');

  // 1. Verify initial unlocked rooms (workshop & living) and locked rooms (storage, kitchen, medical, defense)
  assert.equal(markas.rooms!.workshop.unlocked, true);
  assert.equal(markas.rooms!.living.unlocked, true);
  assert.equal(markas.rooms!.storage.unlocked, false);
  assert.equal(markas.rooms!.kitchen.unlocked, false);
  assert.equal(markas.rooms!.medical.unlocked, false);
  assert.equal(markas.rooms!.defense.unlocked, false);

  // 2. Verify 3x2 grid room detection
  assert.equal(detectActiveMarkasRoomId(markas.x - 2.2, markas.z - 1.8, markas), 'workshop');
  assert.equal(detectActiveMarkasRoomId(markas.x, markas.z - 1.8, markas), 'storage');
  assert.equal(detectActiveMarkasRoomId(markas.x + 2.2, markas.z - 1.8, markas), 'defense');
  assert.equal(detectActiveMarkasRoomId(markas.x - 2.2, markas.z + 1.8, markas), 'kitchen');
  assert.equal(detectActiveMarkasRoomId(markas.x, markas.z + 1.8, markas), 'living');
  assert.equal(detectActiveMarkasRoomId(markas.x + 2.2, markas.z + 1.8, markas), 'medical');

  // 3. Unlock and upgrade a locked room (Medical Room: Lv.0 -> Lv.1 Kayu -> Lv.2 Batu -> Lv.3 Besi)
  let inv: InventoryItemInstance[] = [];
  inv = addMaterialToInventory(inv, 'kayu_papan', 50);
  inv = addMaterialToInventory(inv, 'batu_bata', 50);
  inv = addMaterialToInventory(inv, 'besi_logam', 50);
  inv = addMaterialToInventory(inv, 'kain_perca', 30);
  inv = addMaterialToInventory(inv, 'komponen_elektronik', 30);
  inv = addMaterialToInventory(inv, 'inti_baja', 20);

  const unlockMed = unlockOrUpgradeMarkasRoom(markas, 'medical', inv);
  assert.equal(unlockMed.success, true);
  assert.equal(unlockMed.newLevel, 1);
  assert.equal(unlockMed.newTier, 'Kayu');
  assert.equal(unlockMed.updatedBuilding.rooms!.medical.unlocked, true);
  markas = unlockMed.updatedBuilding;
  inv = unlockMed.updatedInventory;

  const upMed2 = unlockOrUpgradeMarkasRoom(markas, 'medical', inv);
  assert.equal(upMed2.success, true);
  assert.equal(upMed2.newLevel, 2);
  assert.equal(upMed2.newTier, 'Batu');
  markas = upMed2.updatedBuilding;
  inv = upMed2.updatedInventory;

  const upMed3 = unlockOrUpgradeMarkasRoom(markas, 'medical', inv);
  assert.equal(upMed3.success, true);
  assert.equal(upMed3.newLevel, 3);
  assert.equal(upMed3.newTier, 'Besi');
  markas = upMed3.updatedBuilding;
  inv = upMed3.updatedInventory;

  // 4. Upgrade a modular building part (Dinding: Lv.1 Kayu -> Lv.2 Batu -> Lv.3 Besi)
  const upWall2 = upgradeBuildingPart(markas, 'dinding', inv);
  assert.equal(upWall2.success, true);
  assert.equal(upWall2.newLevel, 2);
  assert.equal(upWall2.newTier, 'Batu');
  assert.equal(upWall2.updatedBuilding.parts!.dinding.maxHealth, 900);
  markas = upWall2.updatedBuilding;
  inv = upWall2.updatedInventory;

  const upWall3 = upgradeBuildingPart(markas, 'dinding', inv);
  assert.equal(upWall3.success, true);
  assert.equal(upWall3.newLevel, 3);
  assert.equal(upWall3.newTier, 'Besi');
  assert.equal(upWall3.updatedBuilding.parts!.dinding.maxHealth, 1800);
  markas = upWall3.updatedBuilding;
  inv = upWall3.updatedInventory;

  // 5. Zombie attacks Pintu until Pintu HP reaches 0 -> triggers building.breached = true and allows passing through closed door
  const closedDoorMarkas = { ...markas, doorOpen: false };
  assert.equal(
    checkBuildingCollision(closedDoorMarkas.doorX, closedDoorMarkas.doorZ, 0.45, [closedDoorMarkas], []),
    true,
    'Closed unbreached door must block movement'
  );

  const doorBreak = applyZombieBuildingDamage(closedDoorMarkas, 350, 'pintu');
  assert.equal(doorBreak.updatedBuilding.parts!.pintu.health, 0);
  assert.equal(doorBreak.updatedBuilding.breached, true);
  assert.equal(doorBreak.breachedNow, true);

  assert.equal(
    checkBuildingCollision(
      doorBreak.updatedBuilding.doorX,
      doorBreak.updatedBuilding.doorZ,
      0.45,
      [doorBreak.updatedBuilding],
      []
    ),
    false,
    'Breached door (0 HP) must allow zombies and entities to enter the building'
  );

  // Repairing the breached door restores HP and clears breach
  const repairDoor = repairBuildingPart(doorBreak.updatedBuilding, 'pintu', inv);
  assert.equal(repairDoor.success, true);
  assert.ok(repairDoor.updatedBuilding.parts!.pintu.health > 0);
  assert.equal(repairDoor.updatedBuilding.breached, false);

  // 6. Rarity-weighted scavenge table covers all 8 resource categories across seeds
  const droppedCodes = new Set<string>();
  for (let s = 0; s < 100; s++) {
    droppedCodes.add(rollRandomScavengeMaterials(s).itemCode);
  }
  assert.ok(droppedCodes.has('kayu_papan'));
  assert.ok(droppedCodes.has('batu_bata'));
  assert.ok(droppedCodes.has('kain_perca'));
  assert.ok(droppedCodes.has('besi_logam'));
  assert.ok(droppedCodes.has('komponen_elektronik'));
  assert.ok(droppedCodes.has('inti_baja'));
});

test('4-character Room Code generator, 4-phase Day/Night system, 7 Zombie AI types, 6 Biome Loot tables, and 5-slot Equipment bonuses work', () => {
  // 1. Unique 4-character Room Code generator
  const code1 = generateUniqueRoomCode(['WNS1', 'BNY2', 'SQD9'], 42);
  assert.equal(code1.length, 4, 'Generated room code must be 4 characters');
  assert.match(code1, /^[A-Z0-9]{4}$/, 'Generated room code must be uppercase alphanumeric');
  assert.notEqual(code1, 'WNS1');

  // 2. Day and Night 4-phase system (Pagi, Siang, Sore, Malam)
  assert.equal(getDayNightPhaseMeta(7).phase, 'Pagi');
  assert.equal(getDayNightPhaseMeta(12).phase, 'Siang');
  assert.equal(getDayNightPhaseMeta(17).phase, 'Sore');
  const nightMeta = getDayNightPhaseMeta(22);
  assert.equal(nightMeta.phase, 'Malam');
  assert.equal(nightMeta.requiresFlashlight, true);
  assert.ok(nightMeta.zombieDetectionMultiplier > 1.0);
  assert.ok(nightMeta.zombieSpeedMultiplier > 1.0);

  // 3. 7 Zombie AI archetypes (Walker, Runner, Tank, Screamer, Toxic, Brute, Boss) + Spike Trap counter-damage
  const walkerStats = getZombieArchetypeStats('walker');
  const runnerStats = getZombieArchetypeStats('runner');
  const tankStats = getZombieArchetypeStats('tank');
  const screamerStats = getZombieArchetypeStats('screamer');
  const toxicStats = getZombieArchetypeStats('toxic');
  const bruteStats = getZombieArchetypeStats('brute');
  const bossStats = getZombieArchetypeStats('boss');

  assert.ok(runnerStats.chaseSpeed > walkerStats.chaseSpeed);
  assert.ok(tankStats.buildingDamage > walkerStats.buildingDamage);
  assert.ok(screamerStats.detectionRange > walkerStats.detectionRange);
  assert.ok(toxicStats.infectionBonus > walkerStats.infectionBonus);
  assert.ok(bruteStats.maxHealth > tankStats.maxHealth);
  assert.equal(bossStats.maxHealth, 650);
  assert.equal(bossStats.lootDrops[0], 'inti_mutagen_boss');

  // Verify Spike Trap counter-damage against an attacking zombie
  const attackerZ: ZombieInstance = {
    id: 'z_spike_test',
    archetype: 'walker',
    variant: 'sipil',
    x: 0,
    z: 0,
    spawnX: 0,
    spawnZ: 0,
    rotation: 0,
    health: 90,
    maxHealth: 90,
    state: 'Attacking',
    targetX: 0,
    targetZ: 1,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#475569',
  };
  const spikeOut = stepZombieAI(
    attackerZ,
    10,
    10,
    false,
    null,
    [
      {
        id: 'trap_1',
        type: 'spike_trap',
        name: 'Spike Trap',
        x: 0,
        z: 1,
        health: 260,
        maxHealth: 260,
        builderName: 'Raka',
        damageResistance: 0.2,
      },
    ],
    0.5,
    0,
    4,
    []
  );
  assert.equal(spikeOut.damagedStructureId, 'trap_1');
  assert.ok(spikeOut.zombie.health < 90, 'Spike Trap must deal counter-damage back to the attacking zombie');

  // 4. World Exploration 6 Biomes (Forest, Residential Area, Supermarket, Hospital, Workshop, Military Base) across 4 rarities
  const biomes = [
    'Forest',
    'Residential Area',
    'Supermarket',
    'Hospital',
    'Workshop',
    'Military Base',
  ] as const;
  const raritiesSeen = new Set<string>();
  for (const b of biomes) {
    for (let s = 1; s <= 30; s++) {
      const drop = rollBiomeExplorationLoot(b, s * 13);
      assert.equal(drop.biome, b);
      assert.ok(drop.quantity >= 1);
      raritiesSeen.add(drop.rarity);
    }
  }
  assert.ok(raritiesSeen.has('Common'));
  assert.ok(raritiesSeen.has('Uncommon'));
  assert.ok(raritiesSeen.has('Rare'));
  assert.ok(raritiesSeen.has('Legendary'));

  // 5. 5-Slot Equipment bonuses (Helmet + Body Armor Defense, Backpack Carry Capacity) & Co-op Roles
  const eqInv: InventoryItemInstance[] = [
    {
      id: 'eq_1',
      itemCode: 'helm_taktis',
      quantity: 1,
      slotIndex: 0,
      durability: 100,
      isEquipped: true,
      equippedSlot: 'helmet',
    },
    {
      id: 'eq_2',
      itemCode: 'rompi_anti_peluru',
      quantity: 1,
      slotIndex: 1,
      durability: 100,
      isEquipped: true,
      equippedSlot: 'body_armor',
    },
    {
      id: 'eq_3',
      itemCode: 'tas_ransel_militer',
      quantity: 1,
      slotIndex: 2,
      durability: 100,
      isEquipped: true,
      equippedSlot: 'backpack',
    },
  ];
  const bonuses = calculateEquipmentBonuses(eqInv);
  assert.equal(bonuses.defense, 36);
  assert.equal(bonuses.backpackBonusKg, 12);
  assert.equal(getCoopRoleBonusMeta('Builder').role, 'Builder');
});

test('Expansion A: NPC Survivor rescue, needs care, and all 6 base jobs (Woodcutter, Miner, Guard, Medic, Technician, Scavenger) produce real results', () => {
  const buildings = generateInitialBuildings();
  const mainBase = buildings.find((b) => b.isMainBase)!;
  const npcs = createExpandedNPCs();
  assert.ok(npcs.length >= 9, 'Expanded NPCs must include stranded outer specialists');

  const stranded = npcs.find((n) => n.id === 'npc_agus')!;
  assert.equal(stranded.status, 'stranded');

  // Blocked rescue when >= 3 nearby zombies threaten survivor
  const threatZombies: ZombieInstance[] = [1, 2, 3].map((i) => ({
    id: `zt_${i}`,
    archetype: 'walker',
    variant: 'sipil',
    x: stranded.x + i * 0.5,
    z: stranded.z,
    spawnX: stranded.x,
    spawnZ: stranded.z,
    rotation: 0,
    health: 80,
    maxHealth: 80,
    state: 'Chasing',
    targetX: stranded.x,
    targetZ: stranded.z,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#444',
  }));
  const blockedRescue = rescueAndRecruitNPC(stranded, mainBase, threatZombies);
  assert.equal(blockedRescue.success, false, 'Rescue must require clearing nearby zombies first');

  // Successful rescue once cleared
  const okRescue = rescueAndRecruitNPC(stranded, mainBase, []);
  assert.equal(okRescue.success, true);
  assert.equal(okRescue.updatedNpc.status, 'base_member');
  assert.equal(okRescue.updatedNpc.job, 'Woodcutter');

  // Feed/Heal NPC consumes real food item and restores needs/HP
  const hurtNpc = { ...okRescue.updatedNpc, health: 65, needs: { hunger: 40, morale: 50, stamina: 60 } };
  const feedInv: InventoryItemInstance[] = [
    { id: 'f1', itemCode: 'mi_instan', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
  ];
  const fed = feedOrHealNPC(hurtNpc, 'mi_instan', feedInv);
  assert.equal(fed.success, true);
  assert.equal(fed.updatedInventory[0].quantity, 1);
  assert.ok(fed.updatedNpc.needs!.hunger > 40);
  assert.ok(fed.updatedNpc.health > 65);

  // Assign & simulate all 6 jobs (positioned at each job's workstation anchor)
  const baseCrew = npcs.slice(0, 6).map((n, i) => {
    const member = { ...n, status: 'base_member' as const, health: 100, needs: { hunger: 90, morale: 90, stamina: 90 } };
    const jobs = ['Woodcutter', 'Miner', 'Guard', 'Medic', 'Technician', 'Scavenger'] as const;
    const assigned = assignNPCJob(member, jobs[i], mainBase).updatedNpc;
    return { ...assigned, x: assigned.spawnX, z: assigned.spawnZ };
  });

  const guard = baseCrew[2];
  const nearGuardZombie: ZombieInstance = {
    id: 'z_guard_target',
    archetype: 'walker',
    variant: 'sipil',
    x: guard.x + 1.5,
    z: guard.z,
    spawnX: guard.x,
    spawnZ: guard.z,
    rotation: 0,
    health: 25,
    maxHealth: 80,
    state: 'Chasing',
    targetX: guard.x,
    targetZ: guard.z,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#444',
  };

  const damagedBase = buildings.map((b) => (b.isMainBase ? { ...b, health: 750, maxHealth: 1000 } : b));
  const storage = createInitialPersonalStorage(mainBase);
  const initialWood = storage.items.find((i) => i.itemCode === 'kayu_papan')?.quantity ?? 0;

  // Step 40s so every job completes at least one full production/action cycle
  const simOut = stepNPCSystem({
    npcs: baseCrew,
    zombies: [nearGuardZombie],
    storage,
    buildings: damagedBase,
    structures: [],
    vehicles: generateInitialVehicles(),
    playerX: baseCrew[3].x + 2, // near Medic
    playerZ: baseCrew[3].z,
    playerHealth: 60,
    dt: 40,
    tickSeed: 3,
  });

  const updatedWood = simOut.updatedStorage.items.find((i) => i.itemCode === 'kayu_papan')?.quantity ?? 0;
  assert.ok(updatedWood > initialWood, 'Woodcutter must deposit kayu_papan into Base Storage');
  assert.ok(
    simOut.updatedStorage.items.some((i) => i.itemCode === 'batu_bata' || i.itemCode === 'besi_logam'),
    'Miner must deposit stone or iron into Base Storage'
  );
  assert.equal(simOut.zombiesKilledByGuards, 1, 'Guard must engage and kill nearby zombie');
  assert.ok(simOut.playerHealDelta > 0, 'Medic must heal nearby injured player');
  assert.ok(simOut.updatedBuildings.find((b) => b.isMainBase)!.health! > 750, 'Technician must repair damaged Main Base');
  assert.ok(simOut.currencyEarned > 0, 'Scavenger must earn KPN currency');
});

test('Expansion B: Daily Challenges rotate per day and new quest triggers (upgrade_base, kill_boss) update progress', () => {
  const initial = createInitialQuests();
  const dailiesDay1 = initial.filter((q) => q.type === 'daily');
  assert.equal(dailiesDay1.length, 3, 'Must start with 3 Daily Challenges');

  const rotated = rotateDailyChallenges(initial, 2);
  const dailiesDay2 = rotated.filter((q) => q.type === 'daily');
  assert.equal(dailiesDay2.length, 3);
  assert.ok(dailiesDay2.every((d) => d.dailyDay === 2), 'Rotated dailies must reflect Day 2');

  // Verify daily challenge completion on combat
  const combatStep = evaluateQuestAction(generateDailyChallenges(1), 'kill_zombie', 'any', 4);
  assert.equal(combatStep.completedQuests.length, 1);
  assert.equal(combatStep.completedQuests[0].id, 'daily_1_combat');

  // Verify upgrade_base satisfies build_structure daily objective
  const baseStep = evaluateQuestAction(generateDailyChallenges(1), 'upgrade_base', 'any', 1);
  assert.equal(baseStep.completedQuests.some((q) => q.id === 'daily_1_base'), true);
});

test('Expansion C: Random World Events spawn real entities, resolve on completion, and inflict harmful consequences when ignored', () => {
  const initialEvents = createInitialWorldEvents();
  assert.equal(initialEvents.length, 1);

  // 1. Supply Drop spawns real crate + zombies and resolves when crate is looted
  const supply = spawnRandomWorldEvent({
    existingEvents: [],
    playerX: 0,
    playerZ: 0,
    dayCount: 2,
    seed: 11,
    forcedType: 'supply_drop',
  });
  assert.ok(supply.event);
  assert.equal(supply.spawnedContainers.length, 1);
  assert.ok(supply.spawnedZombies.length >= 1);

  const lootedContainers = supply.spawnedContainers.map((c) => ({ ...c, isSearched: true, items: [] }));
  const supplyStep = stepWorldEvents({
    events: [supply.event!],
    containers: lootedContainers,
    zombies: supply.spawnedZombies,
    npcs: [],
    dt: 5,
  });
  assert.equal(supplyStep.resolvedEvents.length, 1);

  // 2. Ignored Zombie Horde expires and damages Main Base (-180 HP)
  const horde = spawnRandomWorldEvent({
    existingEvents: [],
    playerX: 0,
    playerZ: 0,
    dayCount: 2,
    seed: 17,
    forcedType: 'zombie_horde',
  });
  assert.ok(horde.event);
  assert.equal(horde.spawnedZombies.length, 5);

  const expiredHorde = stepWorldEvents({
    events: [{ ...horde.event!, remainingSeconds: 2 }],
    containers: [],
    zombies: horde.spawnedZombies,
    npcs: [],
    dt: 5,
  });
  assert.equal(expiredHorde.failedEvents.length, 1);
  assert.equal(expiredHorde.baseDamageFromIgnoredHorde, 180);

  // 3. Ignored Survivor Distress inflicts reputation penalty; Military Convoy triggers sound alert
  const distress = spawnRandomWorldEvent({
    existingEvents: [],
    playerX: 0,
    playerZ: 0,
    dayCount: 2,
    seed: 23,
    forcedType: 'survivor_distress',
  });
  assert.ok(distress.spawnedNpc);
  const expiredDistress = stepWorldEvents({
    events: [{ ...distress.event!, remainingSeconds: 1 }],
    containers: [],
    zombies: distress.spawnedZombies,
    npcs: [distress.spawnedNpc!],
    dt: 3,
  });
  assert.equal(expiredDistress.reputationPenalty, 10);

  const convoy = spawnRandomWorldEvent({
    existingEvents: [],
    playerX: 0,
    playerZ: 0,
    dayCount: 3,
    seed: 29,
    forcedType: 'military_convoy',
  });
  assert.ok(convoy.soundAlert && convoy.soundAlert.radius >= 25, 'Military Convoy alarm must emit sound radius');
});

test('Expansion D: Death & Revival handles Survival/Normal/Hardcore drop bags, recovery, permadeath, and MP downed/revive bleedout', () => {
  const sampleInv: InventoryItemInstance[] = [
    { id: 'eq_wep', itemCode: 'parang_baja', quantity: 1, slotIndex: 0, durability: 100, isEquipped: true },
    { id: 'bag_1', itemCode: 'mi_instan', quantity: 3, slotIndex: 1, durability: 100, isEquipped: false },
    { id: 'bag_2', itemCode: 'kayu_papan', quantity: 4, slotIndex: 2, durability: 100, isEquipped: false },
    { id: 'bag_3', itemCode: 'perban_steril', quantity: 2, slotIndex: 3, durability: 100, isEquipped: false },
  ];

  // Single Player Normal: keeps equipped weapon, drops ~60% of unequipped items into recoverable Death Bag
  const spNormal = triggerPlayerDownOrDeath({
    isMultiplayerWithAliveTeammate: false,
    difficulty: 'Normal',
    lifecycle: createInitialVitalLifecycle('Normal'),
    inventory: sampleInv,
    currency: 100,
    playerX: 12,
    playerZ: -5,
    ownerName: 'Raka',
  });
  assert.equal(spNormal.enteredDownedState, false);
  assert.equal(spNormal.isPermadeath, false);
  assert.ok(spNormal.createdDeathBag);
  assert.equal(spNormal.updatedInventory.some((i) => i.id === 'eq_wep'), true);
  assert.equal(spNormal.createdDeathBag!.items.length, 2);
  assert.equal(spNormal.createdDeathBag!.currencyDropped, 35);

  // Recover Death Bag restores items & currency
  const recovered = recoverDeathDropBag(
    spNormal.createdDeathBag!,
    spNormal.updatedInventory,
    spNormal.updatedCurrency,
    30
  );
  assert.equal(recovered.remainingMarker, null);
  assert.equal(recovered.updatedCurrency, 100);
  assert.ok(recovered.recoveredCount > 0);

  // Single Player Hardcore: 100% drop + permadeath flag
  const spHardcore = triggerPlayerDownOrDeath({
    isMultiplayerWithAliveTeammate: false,
    difficulty: 'Hardcore',
    lifecycle: createInitialVitalLifecycle('Hardcore'),
    inventory: sampleInv,
    currency: 100,
    playerX: 12,
    playerZ: -5,
    ownerName: 'Raka',
  });
  assert.equal(spHardcore.isPermadeath, true);
  assert.equal(spHardcore.updatedInventory.length, 0);
  assert.equal(spHardcore.updatedCurrency, 0);

  // Multiplayer with living teammate: enters downed state with bleedout countdown, teammate revives faster as Medic
  const mpDown = triggerPlayerDownOrDeath({
    isMultiplayerWithAliveTeammate: true,
    difficulty: 'Survival',
    lifecycle: createInitialVitalLifecycle('Survival'),
    inventory: sampleInv,
    currency: 100,
    playerX: 0,
    playerZ: 0,
    ownerName: 'Raka',
  });
  assert.equal(mpDown.enteredDownedState, true);
  assert.equal(mpDown.updatedLifecycle.status, 'downed');
  assert.equal(mpDown.updatedLifecycle.bleedoutSeconds, DIFFICULTY_CONFIGS.Survival.bleedoutSeconds);

  const reviving = stepDownedBleedout(mpDown.updatedLifecycle, 2.5, true, true, 'Dina');
  assert.equal(reviving.reviveCompleted, true);
  assert.equal(reviving.updatedLifecycle.status, 'alive');
});

test('Expansion E: Vehicle System supports Bicycle, Motorcycle, Car, Pickup Truck with health, engine, fuel, repair, and trunk storage', () => {
  const vehicles = generateInitialVehicles();
  const types = new Set(vehicles.map((v) => v.type));
  assert.ok(types.has('bicycle'), 'Must include Bicycle');
  assert.ok(types.has('motor'), 'Must include Motorcycle');
  assert.ok(types.has('mobil'), 'Must include Car');
  assert.ok(types.has('pickup'), 'Must include Pickup Truck');

  // Bicycle needs no fuel and is always drivable when intact
  const bike = vehicles.find((v) => v.type === 'bicycle')!;
  assert.equal(canDriveVehicle(bike).ok, true);
  const bikeRefuel = refuelVehicleFromInventory(bike, []);
  assert.equal(bikeRefuel.success, false, 'Bicycle does not consume fuel');

  // Damage Car chassis & engine -> reduces speed -> wrecking blocks driving -> Repair Kit restores it
  const car = vehicles.find((v) => v.type === 'mobil')!;
  const fastSpeed = calculateVehicleEffectiveSpeed(car, true);
  const damaged = applyVehicleDamage(car, 140, 65);
  const slowSpeed = calculateVehicleEffectiveSpeed(damaged.updatedVehicle, true);
  assert.ok(slowSpeed < fastSpeed, 'Damaged engine must reduce effective vehicle speed');

  const wrecked = applyVehicleDamage(damaged.updatedVehicle, 200, 40);
  assert.equal(wrecked.wrecked, true);
  assert.equal(canDriveVehicle(wrecked.updatedVehicle).ok, false);

  const repairInv: InventoryItemInstance[] = [
    { id: 'rk1', itemCode: 'kit_perbaikan_kendaraan', quantity: 1, slotIndex: 0, durability: 100, isEquipped: false },
    { id: 'fc1', itemCode: 'jeriken_bensin', quantity: 1, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const repaired = repairVehicleFromInventory(wrecked.updatedVehicle, repairInv, 2);
  assert.equal(repaired.success, true);
  assert.equal(canDriveVehicle(repaired.updatedVehicle).ok, true);

  // Refuel vehicle consumes jeriken_bensin
  const lowFuel = { ...repaired.updatedVehicle, fuel: 20 };
  const refueled = refuelVehicleFromInventory(lowFuel, repaired.updatedInventory);
  assert.equal(refueled.success, true);
  assert.equal(refueled.updatedVehicle.fuel, 75);

  // Trunk deposit & withdraw
  const pickup = vehicles.find((v) => v.type === 'pickup')!;
  const initialTrunkLen = pickup.trunkItems.length;
  const cargoInv: InventoryItemInstance[] = [
    { id: 'c1', itemCode: 'beras_5kg', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
  ];
  const loaded = transferToVehicleTrunk(pickup, cargoInv, 'c1');
  assert.equal(loaded.success, true);
  assert.equal(loaded.updatedInventory.length, 0);
  assert.equal(loaded.updatedVehicle.trunkItems.length, initialTrunkLen + 1);

  const loadedSlot = loaded.updatedVehicle.trunkItems.find((t) => t.itemCode === 'beras_5kg')!;
  const unloaded = transferFromVehicleTrunk(
    loaded.updatedVehicle,
    loaded.updatedInventory,
    loadedSlot.id,
    25
  );
  assert.equal(unloaded.success, true);
  assert.equal(unloaded.updatedVehicle.trunkItems.length, initialTrunkLen);
  assert.equal(unloaded.updatedInventory.length, 1);
});

test('Expansion F: Trading (Buy/Sell/Exchange) and Personal/Shared Storage validate currency, stock, and weight limits cleanly', () => {
  const mainBase = generateInitialBuildings().find((b) => b.isMainBase)!;
  const personal = createInitialPersonalStorage(mainBase);
  const shared = createInitialSharedStorage();
  assert.equal(calculatePersonalStorageCapacity(mainBase), 100);
  assert.equal(shared.maxWeightKg, 200);

  let inv: InventoryItemInstance[] = [
    { id: 'i_wood', itemCode: 'kayu_papan', quantity: 5, slotIndex: 0, durability: 100, isEquipped: false },
  ];
  // Deposit to Personal Storage
  const dep = transferInventoryToStorage(inv, personal, 'i_wood', 3);
  assert.equal(dep.success, true);
  assert.equal(dep.updatedInventory[0].quantity, 2);

  // Deposit to Shared Storage then withdraw (anti-overflow weight check — starts empty with zero dummy items)
  assert.equal(shared.items.length, 0);
  const shDep = transferInventoryToStorage(dep.updatedInventory, shared, 'i_wood', 2);
  assert.equal(shDep.success, true);
  const badTake = transferStorageToInventory(
    shDep.updatedStorage,
    shDep.updatedInventory,
    shDep.updatedStorage.items[0].id,
    2,
    0.5
  );
  assert.equal(badTake.success, false, 'Should reject withdrawal exceeding player carry capacity');

  const okTake = transferStorageToInventory(
    shDep.updatedStorage,
    shDep.updatedInventory,
    shDep.updatedStorage.items[0].id,
    2,
    25
  );
  assert.equal(okTake.success, true);

  // Buy from NPC deducts KPN and stock
  const stock = [{ itemCode: 'perban_steril', quantity: 3 }];
  const bought = buyItemFromNPC(okTake.updatedInventory, 100, 'perban_steril', 2, 60, 25, stock);
  assert.equal(bought.success, true);
  assert.ok(bought.updatedCurrency < 100);
  assert.equal(bought.updatedStock![0].quantity, 1);

  // Sell to NPC grants KPN and removes item
  const sellSlot = bought.updatedInventory.find((i) => i.itemCode === 'perban_steril')!;
  const sold = sellItemToNPC(bought.updatedInventory, bought.updatedCurrency, sellSlot.id, 1, 60);
  assert.equal(sold.success, true);
  assert.ok(sold.updatedCurrency > bought.updatedCurrency);

  // Barter exchange validates required cost items
  const barter = exchangeItemWithNPC(
    [{ id: 'b1', itemCode: 'kayu_papan', quantity: 4, slotIndex: 0, durability: 100, isEquipped: false }],
    { id: 't1', giveItemCode: 'sarden_kaleng', giveQuantity: 1, costItemCode: 'kayu_papan', costQuantity: 4 },
    25
  );
  assert.equal(barter.success, true);
  assert.equal(barter.updatedInventory[0].itemCode, 'sarden_kaleng');
});

test('Expansion H: Achievements & Statistics track milestones across combat, survival, resources, base, exploration, and social', () => {
  const stats = createInitialStatistics();
  const achs = createInitialAchievements();
  assert.ok(achs.length >= 14);

  const updatedStats = {
    ...stats,
    zombieKills: 25,
    bossesDefeated: 1,
    survivalDays: 3,
    resourcesCollected: 22,
    buildingsConstructed: 3,
    baseUpgrades: 3,
    chunksExplored: 5,
    npcsRescued: 2,
    tradesCompleted: 3,
    eventsResolved: 2,
  };

  const res = evaluateAchievements(updatedStats, achs);
  assert.ok(res.newlyUnlocked.length >= 10, `Expected >=10 unlocked achievements, got ${res.newlyUnlocked.length}`);
  assert.ok(res.newlyUnlocked.some((a) => a.id === 'ach_boss_hunter'));
  assert.ok(res.newlyUnlocked.some((a) => a.id === 'ach_base_upgrade'));

  // Re-evaluating same stats must not duplicate already-unlocked achievements
  const res2 = evaluateAchievements(updatedStats, res.updatedAchievements);
  assert.equal(res2.newlyUnlocked.length, 0);
});

test('Enhancement 2: Improved Action Combat supports directional multi-hit melee cleave, knockback, range enforcement, auto-target, and ranged projectiles with ammo/reload', () => {
  const makeZ = (id: string, x: number, z: number, hp = 80): ZombieInstance => ({
    id,
    archetype: 'walker',
    variant: 'sipil',
    x,
    z,
    spawnX: x,
    spawnZ: z,
    rotation: 0,
    health: hp,
    maxHealth: hp,
    state: 'Chasing',
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#444',
  });

  // 2 zombies inside melee arc + 1 far zombie outside range
  const zombies = [
    makeZ('z_near_1', 0.4, 1.8, 30),
    makeZ('z_near_2', -0.6, 2.0, 90),
    makeZ('z_far', 0, 9.0, 90),
  ];

  // Auto-target finds closest live threat without clicking
  const autoTarget = findAutoTargetZombie(0, 0, 0, zombies, 4.0);
  assert.ok(autoTarget);
  assert.equal(autoTarget!.id, 'z_near_1');

  // Directional melee cleave hits both nearby zombies, applies knockback & kills z_near_1, never hits z_far
  const melee = executeMeleeAttack({
    playerX: 0,
    playerZ: 0,
    aimAngle: 0,
    weaponCode: 'parang_baja',
    attrs: baseAttrs,
    skills: baseSkills,
    zombies,
    seed: 10,
  });
  assert.equal(melee.hits.length, 2, 'Melee cleave must hit multiple zombies within arc');
  assert.equal(melee.hits.some((h) => h.zombieId === 'z_far'), false, 'Out-of-range zombie must not be hit');
  const z1After = melee.updatedZombies.find((z) => z.id === 'z_near_1')!;
  const z2After = melee.updatedZombies.find((z) => z.id === 'z_near_2')!;
  assert.equal(z1After.state, 'Dead');
  assert.ok((z2After.knockbackVz || 0) > 0, 'Melee hit must apply knockback velocity');
  assert.ok((z2After.staggerTimer || 0) > 0, 'Melee hit must stagger zombie');

  // Ranged firearm spawns real projectile, deducts magazine ammo, reloads from reserve, and hits target
  const gunInv: InventoryItemInstance[] = [
    { id: 'gun1', itemCode: 'pistol_g2', quantity: 1, slotIndex: 0, durability: 100, isEquipped: true, ammoLoaded: 1 },
    { id: 'ammo1', itemCode: 'amunisi_9mm', quantity: 10, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const fired = spawnRangedProjectiles({
    playerX: 0,
    playerZ: 0,
    aimAngle: 0,
    weaponSlot: gunInv[0],
    inventory: gunInv,
    attrs: baseAttrs,
    skills: baseSkills,
    seed: 5,
  });
  assert.equal(fired.fired, true);
  assert.equal(fired.projectiles.length, 1);
  assert.equal(fired.updatedInventory.find((i) => i.id === 'gun1')!.ammoLoaded, 0);

  // Step projectile forward to hit z_far at (0, 9)
  let activeProjs = fired.projectiles;
  let simZ = [makeZ('z_target', 0, 5.5, 50)];
  let totalHits = 0;
  for (let step = 0; step < 15 && activeProjs.length > 0; step++) {
    const res = stepProjectiles({ projectiles: activeProjs, zombies: simZ, buildings: [], structures: [], dt: 0.033 });
    activeProjs = res.remainingProjectiles;
    simZ = res.updatedZombies;
    totalHits += res.hits.length;
  }
  assert.equal(totalHits, 1, 'Projectile must strike zombie along travel path');
  assert.equal(simZ[0].state, 'Dead');

  // Manual reload refills magazine from reserve amunisi_9mm
  const rel = reloadActiveWeapon(fired.updatedInventory, 'gun1');
  assert.equal(rel.reloaded, true);
  assert.equal(rel.updatedInventory.find((i) => i.id === 'gun1')!.ammoLoaded, 10);
});

test('Enhancement 7: Spatial Audio attenuates distant zombies and pans stereo left/right in isometric space', () => {
  const close = computeSpatialAudio(1, 0, 0, 0, 26);
  const mid = computeSpatialAudio(10, 0, 0, 0, 26);
  const far = computeSpatialAudio(30, 0, 0, 0, 26);
  assert.equal(close.gainScale, 1);
  assert.ok(mid.gainScale > 0 && mid.gainScale < 1, 'Mid-distance zombie must be attenuated');
  assert.equal(far.gainScale, 0, 'Out-of-range zombie must be silent');
  assert.ok(mid.pan > 0, 'Zombie to isometric screen-right (+x, 0) must pan right');
  const left = computeSpatialAudio(-10, 0, 0, 0, 26);
  assert.ok(left.pan < 0, 'Zombie to isometric screen-left (-x, 0) must pan left');
});

test('Expansion Features 2, 3, 7: 6 Map Locations, 8 New Buildings, Natural Environment (river/bridges/lakes/hills/paths), and Resource Harvesting work cleanly', () => {
  // 1. All 7 Distinct Map Locations exist (including Riverside & Farmland) and map cleanly by coordinate
  assert.equal(WORLD_LOCATIONS.length, 7);
  assert.equal(getLocationAt(-18, -14).id, 'residential');
  assert.equal(getLocationAt(28, 10).id, 'city');
  assert.equal(getLocationAt(38, 34).id, 'hospital');
  assert.equal(getLocationAt(92, 16).id, 'riverside_farmland');
  assert.equal(getLocationAt(46, -42).id, 'industrial');
  assert.equal(getLocationAt(-62, -18).id, 'forest');
  assert.equal(isPointInWater(-62, -18), false, 'Forest fast-travel point must be on dry land near lake');
  assert.equal(getLocationAt(-58, 64).id, 'military_base');

  // 2. Expanded buildings include Supermarket, Klinik Bedah, Industrial Workshop, Warehouse, Watchtower, Military Barracks & Armory, Crafting Outpost
  const buildings = generateInitialBuildings();
  for (const id of [
    'b_supermarket',
    'b_klinik_bedah',
    'b_bengkel_berat',
    'b_gudang_pabrik',
    'b_menara_pengawas',
    'b_barak_militer',
    'b_armory_militer',
    'b_pos_crafting',
  ]) {
    assert.ok(buildings.some((b) => b.id === id), `Expected new building ${id}`);
  }

  // 3. Water, Traversable Bridges, Lakes, Dirt Paths & Terraced Hills
  assert.equal(isPointInWater(getRiverCenterX(12), 12), true, 'River channel must be water');
  assert.equal(isPointOnBridge(-50, 0), true, 'West main bridge must span river');
  assert.equal(isPointInWater(-50, 0), false, 'Bridge deck over river must be walkable (not water)');
  assert.equal(isPointInWater(WORLD_LAKES[0].x, WORLD_LAKES[0].z), true, 'Forest lake must be water');
  assert.equal(isNearWaterSource(WORLD_LAKES[0].x + WORLD_LAKES[0].rx + 1.2, WORLD_LAKES[0].z).near, true);
  assert.equal(isPointOnDirtPath(-40, -38), true, 'Forest trail must register as dirt path');
  assert.ok(isPointOnHill(-82, -56) >= 1, 'Hill area must return elevation >= 1');
  assert.equal(WORLD_BRIDGES.length, 5);

  // 4. Interactive Resource Nodes (Trees, Rocks, Iron, Bushes, Forest Wildlife) & Tool-Bonus Harvesting
  const nodes = generateWorldResourceNodes(buildings);
  assert.ok(nodes.length >= 60, `Expected >=60 world resource nodes, got ${nodes.length}`);
  const treeNode = nodes.find((n) => n.kind === 'tree_wood')!;
  const rockNode = nodes.find((n) => n.kind === 'rock_iron')!;
  const boarNode = nodes.find((n) => n.kind === 'wildlife_boar')!;
  assert.ok(treeNode && rockNode && boarNode, 'Must spawn choppable trees, mineable iron rocks, and forest boars');

  // Chop tree using parang_baja tool bonus (2 dmg/hit -> finishes 3HP tree in 2 chops & grants +1 bonus yield)
  const hit1 = harvestResourceNode({
    node: treeNode,
    inventory: [],
    equippedItemCode: 'parang_baja',
    currentDay: 1,
  });
  assert.equal(hit1.harvested, false);
  assert.equal(hit1.updatedNode.health, 1);

  const hit2 = harvestResourceNode({
    node: hit1.updatedNode,
    inventory: hit1.updatedInventory,
    equippedItemCode: 'parang_baja',
    currentDay: 1,
  });
  assert.equal(hit2.harvested, true);
  assert.equal(hit2.updatedNode.depleted, true);
  assert.equal(hit2.yieldedQty, treeNode.yieldQuantity + 1);
  assert.equal(hit2.updatedInventory[0].itemCode, treeNode.yieldItemCode);
  assert.equal(hit2.updatedInventory[0].quantity, treeNode.yieldQuantity + 1);
});

test('Expansion Features 4, 5, 6, 8: Expanded Missions, Throwable Explosions, Character Presets, Custom Quick Slots & HUD Defaults work cleanly', () => {
  // 1. Throwable AoE Grenade & Molotov Explosion
  const zombies: ZombieInstance[] = [
    {
      id: 'z_exp_1',
      archetype: 'walker',
      variant: 'sipil',
      x: 10.5,
      z: 10.2,
      spawnX: 10.5,
      spawnZ: 10.2,
      rotation: 0,
      health: 90,
      maxHealth: 90,
      state: 'Chasing',
      targetX: 0,
      targetZ: 0,
      attackCooldown: 0,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 1,
      shirtColor: '#444',
    },
    {
      id: 'z_exp_far',
      archetype: 'walker',
      variant: 'sipil',
      x: 30,
      z: 30,
      spawnX: 30,
      spawnZ: 30,
      rotation: 0,
      health: 90,
      maxHealth: 90,
      state: 'Idle',
      targetX: 30,
      targetZ: 30,
      attackCooldown: 0,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 1,
      shirtColor: '#444',
    },
  ];
  const blast = executeThrowableExplosion({
    throwX: 10,
    throwZ: 10,
    kind: 'grenade',
    zombies,
    seed: 7,
  });
  assert.equal(blast.hits.length, 1);
  assert.equal(blast.hits[0].killed, true);
  assert.equal(blast.updatedZombies[0].state, 'Dead');
  assert.equal(blast.updatedZombies[1].state, 'Idle', 'Far zombie must remain unaffected');
  assert.ok(INDONESIAN_ITEMS.granat_tangan && INDONESIAN_ITEMS.molotov_rakitan && INDONESIAN_ITEMS.medkit_taktis);

  // 2. Expanded Mission Triggers (visit_location, gather_resource, repair_building, secure_area)
  let quests = createInitialQuests();
  assert.equal(quests.filter((q) => q.type === 'main').length, 9, 'Keep all 9 main campaign missions intact');
  assert.ok(quests.filter((q) => q.type === 'side').length >= 10, 'Must include expanded side missions');

  const visitForest = evaluateQuestAction(quests, 'visit_location', 'forest', 1);
  quests = visitForest.updatedQuests;
  const forestQuest = quests.find((q) => q.id === 'side_forest_timber')!;
  assert.equal(forestQuest.objectives[0].completed, true, 'Visiting forest must complete location objective');

  const gatherRes = evaluateQuestAction(quests, 'gather_resource', 'kayu_papan', 3);
  quests = gatherRes.updatedQuests;
  assert.equal(
    quests.find((q) => q.id === 'side_forest_timber')!.status,
    'completed',
    'Gathering 3 resources must complete Forest Timber side mission'
  );

  const repairRes = evaluateQuestAction(quests, 'repair_building', 'dinding', 1);
  assert.equal(
    repairRes.updatedQuests.find((q) => q.id === 'side_repair_outpost')!.status,
    'completed',
    'Repairing building must complete Repair Outpost mission'
  );

  // 3. Character Presets, 6 Quick Access Defaults & Custom HUD Defaults
  assert.equal(CHARACTER_PRESET_SKINS.length, 5);
  assert.equal(DEFAULT_QUICK_SLOTS.length, 6);
  assert.equal(DEFAULT_HUD_SETTINGS.showMinimap, true);
  assert.equal(DEFAULT_HUD_SETTINGS.showQuickSlots, true);
  assert.equal(DEFAULT_HUD_SETTINGS.quickSlotPosition, 'bottom');
});

test('AFTERFALL Camera & LOS Auto Aim: ignores walled/dead zombies, respects Off/Low/High, Target Priority, Target Lock, Shotgun spread & Painkillers', () => {
  const wallBuilding: WorldBuilding = {
    id: 'b_los_wall',
    name: 'Concrete Wall House',
    zone: 'Kota Kecil',
    x: 5,
    z: 0,
    width: 4,
    depth: 6,
    height: 3,
    wallColor: '#888',
    roofColor: '#444',
    roofType: 'beton',
    doorOpen: false,
    doorX: 5,
    doorZ: 3,
  };

  // Zombie behind solid wall vs open-sightline walker vs high-threat boss
  const zBehindWall: ZombieInstance = {
    id: 'z_walled',
    archetype: 'walker',
    variant: 'sipil',
    x: 9,
    z: 0,
    spawnX: 9,
    spawnZ: 0,
    rotation: 0,
    health: 100,
    maxHealth: 100,
    state: 'Idle',
    targetX: 9,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#444',
  };
  const zOpenNear: ZombieInstance = {
    ...zBehindWall,
    id: 'z_open_near',
    x: 0,
    z: 5,
    spawnX: 0,
    spawnZ: 5,
  };
  const zOpenBoss: ZombieInstance = {
    ...zBehindWall,
    id: 'z_open_boss',
    archetype: 'boss',
    x: 0,
    z: 8,
    spawnX: 0,
    spawnZ: 8,
    health: 600,
    maxHealth: 600,
    state: 'Chasing',
  };
  const zDead: ZombieInstance = {
    ...zBehindWall,
    id: 'z_dead',
    x: 0,
    z: 2,
    health: 0,
    state: 'Dead',
  };

  // 1. Line of Sight rejects zombie behind building wall, accepts open sightline
  assert.equal(hasLineOfSight(0, 0, zBehindWall.x, zBehindWall.z, [wallBuilding], []), false);
  assert.equal(hasLineOfSight(0, 0, zOpenNear.x, zOpenNear.z, [wallBuilding], []), true);

  // 2. Auto Aim never selects walled or dead zombies
  const pickOnlyWalled = findAutoTargetZombie(0, 0, Math.PI / 2, [zBehindWall, zDead], 15, null, {
    autoAimMode: 'high',
    buildings: [wallBuilding],
  });
  assert.equal(pickOnlyWalled, null, 'Must never target zombie behind solid wall or dead zombie');

  // 3. Auto Aim Off returns null when not locked
  const pickOff = findAutoTargetZombie(0, 0, 0, [zOpenNear, zOpenBoss], 15, null, {
    autoAimMode: 'off',
    buildings: [wallBuilding],
  });
  assert.equal(pickOff, null, 'Auto Aim Off must not auto-acquire target');

  // 4. Auto Aim Low restricts to forward cone (facing opposite direction = null)
  const pickLowOpposite = findAutoTargetZombie(0, 0, Math.PI, [zOpenNear], 15, null, {
    autoAimMode: 'low',
    buildings: [wallBuilding],
  });
  assert.equal(pickLowOpposite, null, 'Auto Aim Low must ignore distant zombie behind player');

  // 5. Target Priority: nearest vs threat
  const pickNearest = findAutoTargetZombie(0, 0, 0, [zOpenNear, zOpenBoss], 15, null, {
    autoAimMode: 'high',
    targetPriority: 'nearest',
    buildings: [wallBuilding],
  });
  assert.equal(pickNearest?.id, 'z_open_near');

  const pickThreat = findAutoTargetZombie(0, 0, 0, [zOpenNear, zOpenBoss], 15, null, {
    autoAimMode: 'high',
    targetPriority: 'threat',
    buildings: [wallBuilding],
  });
  assert.equal(pickThreat?.id, 'z_open_boss');

  // 6. Lockable list excludes walled/dead targets
  const lockable = getLockableZombiesInRange(0, 0, [zBehindWall, zDead, zOpenNear, zOpenBoss], 15, [wallBuilding], []);
  assert.deepEqual(
    lockable.map((z) => z.id),
    ['z_open_near', 'z_open_boss']
  );

  // 7. Aim Assist angle blending scales off < low < high
  const aOff = applyAimAssistAngle(0, 0.5, 'off', 1.0, false);
  const aLow = applyAimAssistAngle(0, 0.5, 'low', 1.0, false);
  const aHigh = applyAimAssistAngle(0, 0.5, 'high', 1.0, false);
  assert.equal(aOff, 0);
  assert.ok(aLow > 0.1 && aLow < aHigh && aHigh <= 0.5);

  // 8. Distinct Ranged Weapons (Shotgun 5-pellet spread vs Sniper Rifle) & Painkillers
  const sgProf = getWeaponCombatProfile('shotgun_taktis');
  const rifleProf = getWeaponCombatProfile('senapan_berburu');
  assert.equal(sgProf.pelletCount, 5);
  assert.ok(rifleProf.projectileSpeed > sgProf.projectileSpeed);
  assert.ok(INDONESIAN_ITEMS.painkiller_tablet.consumableEffects?.pain! < 0);
});

test('Firebase Cloud Save sanitizer strips undefined/functions and converts Sets to Firestore-safe arrays', () => {
  const dirty = {
    characterName: 'Raka',
    discoveredChunks: new Set(['0,0', '1,-1']),
    optionalField: undefined,
    nested: {
      ok: true,
      skipMe: undefined,
      fn: () => 42,
      list: [1, undefined, { a: 'x', b: undefined }],
    },
  };

  const clean = sanitizeForFirestore(dirty) as unknown as Record<string, unknown>;
  assert.equal(clean.characterName, 'Raka');
  assert.deepEqual(clean.discoveredChunks, ['0,0', '1,-1']);
  assert.equal('optionalField' in clean, false);

  const nested = clean.nested as Record<string, unknown>;
  assert.equal(nested.ok, true);
  assert.equal('skipMe' in nested, false);
  assert.equal('fn' in nested, false);
  assert.deepEqual(nested.list, [1, { a: 'x' }]);
});

test('AFTERFALL Interactive Tutorial System: 12 modules, new vs veteran auto-start, real actions, pause/resume/skip/replay, upgrade material check & world projection', () => {
  assert.equal(TUTORIAL_MODULES.length, 13, 'Must define all 13 onboarding tutorial modules (covering all 14 topics incl. Map Navigation)');
  assert.ok(TUTORIAL_STEPS.length >= 18, 'Must include granular interactive steps across all 12 modules');

  // 1. New player auto-starts tutorial; veteran player is not interrupted
  const fresh = createInitialTutorialProgress();
  const newPlayerState = resolveTutorialStateOnEnterGameplay(fresh, 0, 0);
  assert.equal(newPlayerState.started, true);
  assert.equal(newPlayerState.active, true);
  assert.equal(getActiveTutorialStep(newPlayerState)?.id, 'step_movement');

  const veteranState = resolveTutorialStateOnEnterGameplay(fresh, 120, 12);
  assert.equal(veteranState.active, false, 'Veteran player must not be forced into first-time tutorial');

  // 2. Real gameplay actions auto-advance tutorial steps (Movement -> Camera -> Interaction -> Chapter 1 break)
  const wrongAction = advanceTutorialOnAction(newPlayerState, 'crafted_item');
  assert.equal(wrongAction.matched, false);

  const afterMove = advanceTutorialOnAction(newPlayerState, 'player_moved');
  assert.equal(afterMove.matched, true);
  assert.equal(afterMove.finishedModule, 'movement');
  assert.equal(getActiveTutorialStep(afterMove.next)?.id, 'step_camera');

  const afterZoom = advanceTutorialOnAction(afterMove.next, 'camera_zoomed');
  assert.equal(afterZoom.matched, true);
  assert.equal(getActiveTutorialStep(afterZoom.next)?.id, 'step_interaction');

  const afterLoot = advanceTutorialOnAction(afterZoom.next, 'looted_item');
  assert.equal(afterLoot.matched, true);
  assert.equal(afterLoot.next.chapterBreakPending, 1, 'Should offer bite-sized chapter break after Chapter 1');

  // Continue Chapter 2, test Back, Pause, Resume, Exit/Re-enter resume, Skip & Replay single module
  const ch2 = stepTutorialNext(afterLoot.next, false);
  assert.equal(getActiveTutorialStep(ch2)?.moduleId, 'inventory');

  const backed = stepTutorialBack(ch2);
  assert.equal(getActiveTutorialStep(backed)?.moduleId, 'interaction');

  const paused = pauseTutorial(ch2);
  assert.equal(paused.paused, true);
  assert.equal(getActiveTutorialStep(paused), null);

  const resumed = resumeTutorial(paused);
  assert.equal(resumed.paused, false);
  assert.equal(getActiveTutorialStep(resumed)?.moduleId, 'inventory');

  // Simulating exit & re-enter mid-tutorial resumes at exact last step
  const reloadedMid = resolveTutorialStateOnEnterGameplay(resumed, 45, 3);
  assert.equal(reloadedMid.active, true);
  assert.equal(getActiveTutorialStep(reloadedMid)?.id, getActiveTutorialStep(resumed)?.id);

  // Skip tutorial permanently stops auto-start until replayed or reset
  const skipped = skipTutorialAll(resumed);
  assert.equal(skipped.skippedAll, true);
  assert.equal(resolveTutorialStateOnEnterGameplay(skipped, 0, 0).active, false);

  // Replay single specific module (House Upgrade) runs only House Upgrade then stops cleanly
  let replayUpgrade = replayTutorialModule(skipped, 'house_upgrade', true);
  assert.equal(getActiveTutorialStep(replayUpgrade)?.id, 'step_upgrade_select_house');
  replayUpgrade = advanceTutorialOnAction(replayUpgrade, 'selected_building').next;
  assert.equal(getActiveTutorialStep(replayUpgrade)?.id, 'step_upgrade_open_menu');
  replayUpgrade = advanceTutorialOnAction(replayUpgrade, 'opened_markas_upgrade').next;
  assert.equal(getActiveTutorialStep(replayUpgrade)?.id, 'step_upgrade_execute');
  replayUpgrade = advanceTutorialOnAction(replayUpgrade, 'upgraded_building').next;
  assert.equal(replayUpgrade.active, false, 'Single-module replay must conclude cleanly after finishing its module');
  assert.ok(replayUpgrade.replayedModules.includes('house_upgrade'));

  // 3. Base Upgrade material readiness check (insufficient vs sufficient resources)
  const mainBase = generateInitialBuildings().find((b) => b.isMainBase)!;
  const poorReadiness = evaluateBaseUpgradeReadiness(mainBase, []);
  assert.equal(poorReadiness.canUpgrade, false);
  assert.ok(poorReadiness.missingMaterials.length > 0);
  assert.ok(poorReadiness.hintText.includes('Material kurang'));

  let richInv: InventoryItemInstance[] = [];
  richInv = addMaterialToInventory(richInv, 'kayu_papan', 20);
  richInv = addMaterialToInventory(richInv, 'batu_bata', 20);
  const richReadiness = evaluateBaseUpgradeReadiness(mainBase, richInv);
  assert.equal(richReadiness.canUpgrade, true);
  assert.equal(richReadiness.missingMaterials.length, 0);

  // 4. Contextual hints mark seen once & Reset clears all progress cleanly
  const seenInv = markContextualHintSeen(skipped, 'first_inventory');
  assert.ok(seenInv.seenContextualHints.includes('first_inventory'));
  const resetState = resetTutorialProgress();
  assert.equal(resetState.completedModules.length, 0);
  assert.equal(resetState.seenContextualHints.length, 0);
  assert.equal(resetState.active, true);

  // 5. World-to-Viewport projection maps world entity to valid clamped screen rect
  const proj = projectWorldEntityToViewportRect(
    -14,
    -12,
    0.9,
    120,
    90,
    { camX: -14, camZ: -12, zoom: 1.18, bufferW: 576, bufferH: 360 },
    { left: 0, top: 0, width: 1280, height: 800 }
  );
  assert.equal(proj.offScreen, false);
  assert.ok(proj.x > 400 && proj.x < 800 && proj.y > 200 && proj.y < 500);
});

test('AFTERFALL Progression: Survivor Level 1-50 XP, 12-Perk Tree, Stage Defense Levels 1-5 & Daily Login Streak', () => {
  const prog0 = createInitialSurvivorProgression();
  assert.equal(prog0.level, 1);
  assert.equal(prog0.perkPoints, 1);

  // Grant enough XP to reach Level 4+ and earn perk points
  const lvUp = grantSurvivorXp(prog0, 680);
  assert.equal(lvUp.leveledUp, true);
  assert.ok(lvUp.newLevel >= 4, `Expected Lv>=4, got ${lvUp.newLevel}`);
  assert.ok(lvUp.next.perkPoints >= 4);

  // Unlock perks across Combat, Survival, Engineering and verify real modifier multipliers
  const u1 = unlockSurvivorPerk(lvUp.next, 'iron_grip');
  assert.equal(u1.ok, true);
  const u2 = unlockSurvivorPerk(u1.next, 'pack_mule');
  assert.equal(u2.ok, true);
  const u3 = unlockSurvivorPerk(u2.next, 'green_thumb');
  assert.equal(u3.ok, true);
  const mods = computePerkModifiers(u3.next.unlockedPerks);
  assert.equal(mods.meleeDamageMult, 1.15);
  assert.equal(mods.extraCarryKg, 10);
  assert.equal(mods.cropGrowthMult, 1.5);
  assert.equal(mods.cropYieldBonus, 1);

  // Stage Defense Levels 1, 2, 3, 4, 5 escalate count, HP & spawn Stage Boss at Lv.3 & Lv.5
  const st1 = createInitialStageModeState(true, 1);
  assert.equal(st1.stageLevel, 1);
  const wave1 = spawnStageWaveZombies(1, 0, 0);
  const wave3 = spawnStageWaveZombies(3, 0, 0);
  const wave5 = spawnStageWaveZombies(5, 0, 0);
  assert.ok(wave5.length > wave1.length, 'Stage 5 must spawn more hostiles than Stage 1');
  assert.equal(wave1.some((z) => z.archetype === 'boss'), false);
  assert.equal(wave3.some((z) => z.archetype === 'boss'), true, 'Stage 3 must include a Boss');
  assert.equal(wave5.some((z) => z.archetype === 'boss'), true, 'Stage 5 must include Commander Boss');
  assert.ok(getStageLevelSpec(5).rewardXp > getStageLevelSpec(1).rewardXp);

  // Daily Login 7-Day Streak blocks double claim on same calendar day, allows next day, and awards generous multi-item bundles
  const dr0 = createInitialDailyRewardState();
  assert.equal(canClaimDailyReward(dr0, '2026-11-25'), true);
  const claim1 = claimDailyRewardState(dr0, '2026-11-25');
  assert.equal(claim1.ok, true);
  assert.equal(claim1.tier?.day, 1);
  assert.ok((claim1.tier?.currency || 0) >= 200, 'Day 1 daily coin reward should be >= 200 KPN');
  assert.ok((claim1.tier?.bonusItems?.length || 0) >= 2, 'Day 1 daily reward should include multi-item bundle');
  assert.equal(claim1.next.streakDays, 1);
  assert.equal(canClaimDailyReward(claim1.next, '2026-11-25'), false, 'Same day must not double-claim');
  const claim2 = claimDailyRewardState(claim1.next, '2026-11-26');
  assert.equal(claim2.ok, true);
  assert.equal(claim2.tier?.day, 2);
  assert.ok((claim2.tier?.currency || 0) >= 300, 'Day 2 daily coin reward should escalate generously');
  assert.equal(claim2.next.streakDays, 2);
});

test('AFTERFALL Boss Multi-Phase AoE Telegraphs, Evacuation Holdout & Victory Rank', () => {
  const boss = {
    id: 'z_boss_test',
    archetype: 'boss' as const,
    x: 5,
    z: 0,
    spawnX: 5,
    spawnZ: 0,
    rotation: 0,
    health: 200,
    maxHealth: 500, // 40% HP -> triggers Phase 2 Enraged!
    state: 'Chasing' as const,
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0.5,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#7f1d1d',
    bossPhase: 1 as const,
    bossAbilityCooldown: 0,
    bossSummonCooldown: 0,
  };

  const step1 = stepBossAbilities({
    zombies: [boss],
    telegraphs: [],
    playerX: 0,
    playerZ: 0,
    isPlayerDodging: false,
    dt: 0.1,
  });
  assert.equal(step1.phaseTwoTriggered, true, 'Boss <= 50% HP must enter Phase 2');
  assert.equal(step1.telegraphs.length, 1, 'Boss must cast AoE telegraph');
  assert.equal(step1.summonedMinions.length, 2, 'Phase 2 Boss must summon 2 sprinter minions');

  // Telegraph detonates and hits standing player, but dodging avoids damage
  const dodgeCheck = stepBossAbilities({
    zombies: [boss],
    telegraphs: step1.telegraphs,
    playerX: step1.telegraphs[0].x,
    playerZ: step1.telegraphs[0].z,
    isPlayerDodging: true,
    dt: 2.0,
  });
  assert.equal(dodgeCheck.playerHitDamage, 0, 'Dodging must avoid Boss AoE telegraph');

  const hitCheck = stepBossAbilities({
    zombies: [boss],
    telegraphs: step1.telegraphs,
    playerX: step1.telegraphs[0].x,
    playerZ: step1.telegraphs[0].z,
    isPlayerDodging: false,
    dt: 2.0,
  });
  assert.ok(hitCheck.playerHitDamage > 0, 'Standing in Boss AoE must deal damage');

  // Evacuation Holdout transitions idle -> holding -> evacuated and grades Rank S
  const ev0 = createInitialEvacuationState();
  const evHold = startEvacuationHoldout(ev0);
  assert.equal(evHold.status, 'holding');
  const evMid = stepEvacuationHoldout(evHold, 25);
  assert.equal(evMid.shouldSpawnWave, true);
  const evDone = stepEvacuationHoldout(evMid.next, 60);
  assert.equal(evDone.completedNow, true);
  assert.equal(evDone.next.status, 'evacuated');
  assert.equal(
    calculateVictoryRank({ survivorLevel: 12, zombieKills: 60, bossesDefeated: 2, deaths: 0 }),
    'S'
  );
});

test('AFTERFALL Base Life: Generator Fuel/Refuel, Sleep Fast-Forward, Interactive Farming & Cooking Buffs', () => {
  // Generator fuel consumption & refuel from jeriken_bensin
  const gen0 = createInitialGeneratorState();
  const genBurn = stepBaseGenerator(gen0, 100, 0.65);
  assert.ok(genBurn.next.fuel < gen0.fuel);
  const fuelInv = addMaterialToInventory([], 'jeriken_bensin', 1);
  const refueled = refuelGeneratorFromInventory({ ...gen0, fuel: 20, isRunning: false }, fuelInv);
  assert.equal(refueled.ok, true);
  assert.equal(refueled.nextGenerator.isRunning, true);
  assert.equal(refueled.nextGenerator.fuel, 65);
  assert.equal(refueled.nextInventory.length, 0);

  // Sleep at base blocks if zombie too close, otherwise skips night & clears fatigue
  const unsafeSleep = canSleepAtBase({
    playerX: -14.8,
    playerZ: -10.4,
    zombies: [
      {
        id: 'z_near',
        archetype: 'shambler',
        x: -12,
        z: -10,
        spawnX: -12,
        spawnZ: -10,
        rotation: 0,
        health: 50,
        maxHealth: 50,
        state: 'Chasing',
        targetX: -14,
        targetZ: -10,
        attackCooldown: 1,
        windupTimer: 0,
        hitFlashTimer: 0,
        koTimer: 0,
        stateTimer: 1,
        shirtColor: '#64748b',
      },
    ],
  });
  assert.equal(unsafeSleep.ok, false);

  const plots = createInitialBaseFarmingPlots();
  const slept = executeSleepAtBase({
    timeOfDay: 21.5,
    dayCount: 1,
    attributes: {
      health: 55,
      hunger: 80,
      thirst: 80,
      fatigue: 85,
      stamina: 20,
      stress: 50,
      panic: 10,
      bodyTemp: 36.8,
      infection: 0,
      pain: 0,
      bleeding: false,
    },
    farmingPlots: plots,
    cropGrowthMult: 1.5,
  });
  assert.equal(slept.dayCount, 2);
  assert.equal(slept.timeOfDay, 6.5);
  assert.equal(slept.attributes.fatigue, 0);
  assert.equal(slept.attributes.stamina, 100);
  assert.ok(slept.attributes.health > 55);

  // Interactive farming: plant empty plot -> grow with rain -> harvest with green_thumb bonus
  const emptyPlot = plots.find((p) => p.stage === 0)!;
  const planted = interactWithFarmingPlot({ plot: emptyPlot, inventory: [], cropYieldBonus: 1 });
  assert.equal(planted.action, 'planted');
  assert.equal(planted.nextPlot.stage, 1);
  const grown = stepFarmingPlots([planted.nextPlot], 65, 'Hujan', 1.5)[0];
  assert.equal(grown.stage, 4, 'Watered/rained crop with green_thumb must mature to stage 4');
  const harvested = interactWithFarmingPlot({ plot: grown, inventory: [], cropYieldBonus: 1 });
  assert.equal(harvested.action, 'harvested');
  assert.equal(harvested.yieldQty, 3, 'Base 2 + 1 green_thumb bonus');

  // Cooking Buffs: Sup Hangat Markas & Kopi Tubruk Panas grant real timed combat/regen bonuses
  let buffs = applyOrRefreshFoodBuff([], 'sup_hangat_markas');
  buffs = applyOrRefreshFoodBuff(buffs, 'kopi_tubruk_panas');
  const bonus = computeActiveBuffBonuses(buffs);
  assert.equal(bonus.defenseBonus, 8);
  assert.ok(bonus.hpRegenPerSec > 0);
  assert.ok(bonus.moveSpeedBonus > 0.1);
});

test('Open World Chunk Streaming: seeded determinism, dynamic unload/reload, and persistent chunkDeltas', () => {
  const buildings = generateInitialBuildings();
  const seedA = parseWorldSeed('AFTERFALL-2026');
  const seedB = parseWorldSeed('AFTERFALL-2026');
  assert.equal(seedA, seedB, 'Same string world seed must hash identically');
  assert.ok(seedA > 0);

  // Determinism check: generating same chunk twice produces identical coordinates & IDs
  const chunk1 = generateChunkContent({
    worldSeed: DEFAULT_WORLD_SEED,
    cx: 3,
    cz: 0,
    buildings,
    existingStaticCoords: [],
  });
  const chunk2 = generateChunkContent({
    worldSeed: DEFAULT_WORLD_SEED,
    cx: 3,
    cz: 0,
    buildings,
    existingStaticCoords: [],
  });
  assert.equal(chunk1.regionId, 'riverside_farmland');
  assert.equal(chunk1.resourceNodes.length, chunk2.resourceNodes.length);
  assert.ok(chunk1.resourceNodes.length >= 4, 'Riverside chunk must populate procedural nodes');
  assert.equal(chunk1.resourceNodes[0].id, chunk2.resourceNodes[0].id);

  // Dynamic streaming: load near (96, 0), chop a tree, travel far away to (-120, -120) so chunk unloads, then return and verify chopped tree stays depleted!
  const step1 = syncActiveWorldChunks({
    worldSeed: DEFAULT_WORLD_SEED,
    playerX: 96,
    playerZ: 0,
    loadedChunkKeys: [],
    chunkDeltas: {},
    buildings,
    resourceNodes: [],
    containers: [],
    chunkProps: [],
  });
  assert.ok(step1.loadedChunkKeys.includes('3,0'));
  const targetNode = step1.resourceNodes.find((n) => n.chunkKey === '3,0' && !n.depleted)!;
  assert.ok(targetNode, 'Expected procedural node in chunk 3,0');

  const deltas = recordChunkDelta({}, '3,0', { depletedNodeId: targetNode.id });

  // Move far away so chunk 3,0 is unloaded cleanly from memory
  const step2 = syncActiveWorldChunks({
    worldSeed: DEFAULT_WORLD_SEED,
    playerX: -120,
    playerZ: -120,
    loadedChunkKeys: step1.loadedChunkKeys,
    chunkDeltas: deltas,
    buildings,
    resourceNodes: step1.resourceNodes,
    containers: step1.containers,
    chunkProps: step1.chunkProps,
  });
  assert.ok(step2.unloadedKeys.includes('3,0'), 'Distant chunk 3,0 must be unloaded');
  assert.equal(step2.resourceNodes.some((n) => n.chunkKey === '3,0'), false);

  // Return to (96, 0) -> chunk 3,0 reloads with delta applied so chopped tree does NOT respawn
  const step3 = syncActiveWorldChunks({
    worldSeed: DEFAULT_WORLD_SEED,
    playerX: 96,
    playerZ: 0,
    loadedChunkKeys: step2.loadedChunkKeys,
    chunkDeltas: deltas,
    buildings,
    resourceNodes: step2.resourceNodes,
    containers: step2.containers,
    chunkProps: step2.chunkProps,
  });
  const reloadedNode = step3.resourceNodes.find((n) => n.id === targetNode.id)!;
  assert.ok(reloadedNode, 'Node stub should reload');
  assert.equal(reloadedNode.depleted, true, 'Depleted tree must remain depleted after chunk unload/reload');
});

test('Region 7 Riverside & Farmland, Eastern River/Bridges/Piers, Fishing Items & Grilled Fish Buff work', () => {
  const buildings = generateInitialBuildings();
  assert.equal(getLocationAt(92, 16).id, 'riverside_farmland');
  assert.ok(buildings.some((b) => b.id === 'b_farmhouse_tirta'));
  assert.ok(buildings.some((b) => b.id === 'b_dermaga_nelayan'));
  assert.ok(buildings.some((b) => b.id === 'b_lumbung_sawah'));

  const eastRiverX = getEastRiverCenterX(18);
  assert.equal(isPointInWater(eastRiverX, 18), true, 'Eastern Sungai Tirta must be water');
  assert.equal(isPointInWater(86, 0), false, 'Farmland main bridge must be walkable over Sungai Tirta');
  assert.ok(WORLD_FISHING_PIERS.length >= 4);
  assert.ok(WORLD_FARMLAND_FIELDS.length >= 3);
  assert.ok(isPointInFarmlandField(72, 18), 'Irrigated paddy patch must register');
  const pierCheck = isNearWaterSource(WORLD_FISHING_PIERS[0].x, WORLD_FISHING_PIERS[0].z);
  assert.equal(pierCheck.near, true);
  assert.equal(pierCheck.isFishingPier, true);

  // Fishing rod, fresh fish, grilled fish item & buff
  assert.ok(INDONESIAN_ITEMS.pancingan_bambu);
  assert.ok(INDONESIAN_ITEMS.ikan_segar);
  assert.ok(INDONESIAN_ITEMS.ikan_bakar_markas);
  const fishBuffs = applyOrRefreshFoodBuff([], 'ikan_bakar_markas');
  assert.equal(fishBuffs.length, 1);
  assert.equal(computeActiveBuffBonuses(fishBuffs).defenseBonus, 4);
});

test('Modular Building Expansion: Window Barricades, Water Storage, Toggleable Gate Collision & Structure Repair/Demolish', () => {
  assert.ok(BUILDING_BLUEPRINTS.some((bp) => bp.type === 'water_storage'));
  assert.ok(BUILDING_BLUEPRINTS.some((bp) => bp.type === 'reinforced_gate'));

  // Window Barricades Lv.1 Wood -> Lv.2 Iron
  const markas = generateInitialBuildings().find((b) => b.isMainBase)!;
  let inv = [
    { id: 'w1', itemCode: 'kayu_papan', quantity: 5, slotIndex: 0, durability: 100, isEquipped: false },
    { id: 'i1', itemCode: 'besi_logam', quantity: 5, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const bar1 = barricadeBuildingWindow(markas, inv);
  assert.equal(bar1.success, true);
  assert.equal(bar1.barricadeLevel, 1);
  assert.equal(bar1.updatedBuilding.windowBarricadeLevel, 1);
  inv = bar1.updatedInventory;
  const bar2 = barricadeBuildingWindow(bar1.updatedBuilding, inv);
  assert.equal(bar2.success, true);
  assert.equal(bar2.barricadeLevel, 2);

  // Toggleable Reinforced Gate collision
  const closedGate = {
    id: 'gate_1',
    type: 'reinforced_gate' as const,
    name: 'Gerbang Baja',
    x: 10,
    z: 10,
    health: 600,
    maxHealth: 780,
    builderName: 'Raka',
    materialTier: 'Besi' as const,
    isOpen: false,
  };
  assert.equal(checkBuildingCollision(10, 10, 0.45, [], [closedGate]), true, 'Closed gate must block movement');
  assert.equal(
    checkBuildingCollision(10, 10, 0.45, [], [{ ...closedGate, isOpen: true }]),
    false,
    'Opened gate must allow movement'
  );

  // Repair & Demolish structure with refund
  const repRes = repairPlayerStructure('gate_1', [closedGate], bar2.updatedInventory);
  assert.equal(repRes.success, true);
  assert.equal(repRes.updatedStructures[0].health, 780);

  const demRes = demolishPlayerStructure('gate_1', repRes.updatedStructures, repRes.updatedInventory);
  assert.equal(demRes.success, true);
  assert.equal(demRes.updatedStructures.length, 0);
  assert.ok(demRes.refundedQty >= 1);
});

test('Expanded World Events: distant_gunshot, traveling_horde, special_loot_location & sudden_weather_change spawn cleanly', () => {
  for (const forcedType of [
    'distant_gunshot',
    'traveling_horde',
    'special_loot_location',
    'sudden_weather_change',
  ] as const) {
    const out = spawnRandomWorldEvent({
      existingEvents: [],
      playerX: 0,
      playerZ: 0,
      dayCount: 2,
      seed: 42,
      forcedType,
    });
    assert.ok(out.event, `Expected event to spawn for ${forcedType}`);
    assert.equal(out.event?.type, forcedType);
  }
});

test('Complete Game Flow: World Configuration validation, gameplay modifiers (Size/DayLength/Loot/Pop), Multi-World Save isolation, v2 migration & corruption handling', () => {
  // 1. Invalid configuration caught cleanly
  const badCfg = validateWorldConfiguration({ worldName: 'A' });
  assert.equal(badCfg.valid, false);
  assert.ok(badCfg.errors.length > 0);

  // 2. Valid configuration modifiers affect World Size bounds, Day Length, Difficulty & Rules
  const largeNightmare = getWorldGameplayModifiers({
    ...DEFAULT_WORLD_CONFIG,
    difficulty: 'Nightmare',
    worldSize: 'Large',
    zombiePopulation: 'High',
    lootFrequency: 'Rare',
    dayLengthMinutes: 45,
    baseDamage: false,
  });
  assert.equal(largeNightmare.boundMax, 224);
  assert.equal(largeNightmare.permadeath, true);
  assert.equal(largeNightmare.baseDamage, false);
  assert.ok(largeNightmare.zombieDamageMult > 1.5);
  assert.ok(largeNightmare.dayHoursPerSec < 0.01, '45-minute day must advance slower than 15-minute day');

  const smallEasy = getWorldGameplayModifiers({
    ...DEFAULT_WORLD_CONFIG,
    difficulty: 'Easy',
    worldSize: 'Small',
    dayLengthMinutes: 15,
  });
  assert.equal(smallEasy.boundMax, 96);
  assert.ok(smallEasy.dayHoursPerSec > largeNightmare.dayHoursPerSec * 2.5);

  // 3. Loot frequency & Zombie population scaling
  const sampleContainers = [
    {
      id: 'c1',
      name: 'Box',
      type: 'Storage box' as const,
      zone: 'Kota Kecil' as const,
      x: 0,
      z: 0,
      isSearched: false,
      items: [{ id: 'i1', itemCode: 'mi_instan', quantity: 6, slotIndex: 0, durability: 100, isEquipped: false }],
    },
  ];
  const rareLoot = applyLootFrequencyToContainers(sampleContainers, 'Rare');
  const abundantLoot = applyLootFrequencyToContainers(sampleContainers, 'Abundant');
  assert.ok(rareLoot[0].items[0].quantity < abundantLoot[0].items[0].quantity);

  const sampleZombies = Array.from({ length: 6 }, (_, i) => ({
    id: `z_${i}`,
    archetype: 'walker' as const,
    x: i * 2,
    z: 0,
    spawnX: i * 2,
    spawnZ: 0,
    rotation: 0,
    health: 80,
    maxHealth: 80,
    state: 'Idle' as const,
    targetX: 0,
    targetZ: 0,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    stateTimer: 1,
    shirtColor: '#333',
  }));
  const lowZ = applyZombiePopulationToZombies(sampleZombies, 'Low', 'Easy');
  const highZ = applyZombiePopulationToZombies(sampleZombies, 'High', 'Hard');
  assert.ok(lowZ.length < sampleZombies.length);
  assert.ok(highZ.length > sampleZombies.length);
  assert.ok(highZ[0].maxHealth > lowZ[0].maxHealth);

  // 4. In-memory Storage mock testing Multi-World isolation, duplicate prevention, v2 migration & corruption recovery
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };

  // Seed legacy v2 save -> verify safe auto-migration into v3 World Slot
  mockStorage.setItem(
    'pz_save_v2_survivor@test.id',
    JSON.stringify({ version: 2, playerX: -12, playerZ: -5, dayCount: 4, inventory: [], zombieKills: 19 })
  );
  const migrated = listWorldSlots('survivor@test.id', mockStorage);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].currentDay, 4);
  assert.equal(migrated[0].corrupted, false);

  // Create two worlds with the same requested name -> auto-deduplicates name & keeps separate worldIds!
  const w1 = createNewWorldSlot(
    'survivor@test.id',
    { ...DEFAULT_WORLD_CONFIG, worldName: 'Sector Alpha', gameMode: 'survival' },
    { characterName: 'Raka', profession: 'Mekanik Bengkel' },
    { playerX: -14, playerZ: -6.8, inventory: [] },
    mockStorage
  );
  const w2 = createNewWorldSlot(
    'survivor@test.id',
    { ...DEFAULT_WORLD_CONFIG, worldName: 'Sector Alpha', gameMode: 'story' },
    { characterName: 'Siti', profession: 'Perawat Puskesmas' },
    { playerX: 2, playerZ: 3, inventory: [] },
    mockStorage
  );
  assert.equal(w1.ok, true);
  assert.equal(w2.ok, true);
  assert.notEqual(w1.slot?.worldId, w2.slot?.worldId);
  assert.equal(w2.slot?.worldName, 'Sector Alpha #2');

  // Saving existing world updates in-place without duplicating slot count
  const beforeCount = listWorldSlots('survivor@test.id', mockStorage).length;
  const saveRes = saveWorldSlotSnapshot(
    'survivor@test.id',
    w1.slot!.worldId,
    { playerX: 55, playerZ: 12, dayCount: 3, inventory: [] },
    { currentDay: 3, zombieKills: 11 },
    mockStorage
  );
  assert.equal(saveRes.ok, true);
  assert.equal(listWorldSlots('survivor@test.id', mockStorage).length, beforeCount, 'Saving must never create duplicate slot rows');
  const loadedW1 = loadWorldSlotSnapshot('survivor@test.id', w1.slot!.worldId, mockStorage);
  assert.equal(loadedW1.ok, true);
  assert.equal(loadedW1.snapshot?.playerX, 55);

  // Save corruption handling -> malformed JSON must flag slot as corrupted without crashing!
  mockStorage.setItem(getWorldSnapshotStorageKey('survivor@test.id', w2.slot!.worldId), '{BROKEN_JSON!!!');
  const afterCorrupt = listWorldSlots('survivor@test.id', mockStorage);
  const badSlot = afterCorrupt.find((s) => s.worldId === w2.slot!.worldId)!;
  assert.equal(badSlot.corrupted, true, 'Corrupted JSON save must be safely flagged');
  const loadCorrupt = loadWorldSlotSnapshot('survivor@test.id', w2.slot!.worldId, mockStorage);
  assert.equal(loadCorrupt.ok, false);

  // Delete corrupted world cleanly
  const afterDelete = deleteWorldSlot('survivor@test.id', w2.slot!.worldId, mockStorage);
  assert.equal(afterDelete.some((s) => s.worldId === w2.slot!.worldId), false);
});

test('Phase 1 — Advanced Crafting: 10 categories, 3-tier Workbench, Queue/Cancel refund, Output Storage overflow, Equipped-Item protection & Repair Kit', () => {
  // 1. All 10 required Crafting Categories are populated by real recipes
  assert.equal(CRAFTING_CATEGORIES.length, 10);
  const coveredCats = new Set(CRAFTING_RECIPES.map((r) => getRecipeCraftingCategory(r)));
  for (const cat of CRAFTING_CATEGORIES) {
    assert.ok(coveredCats.has(cat), `Crafting category "${cat}" must have at least one real recipe`);
  }

  // 2. Equipped item MUST NEVER be consumed as crafting material
  let wb = createInitialCraftingWorkbenchState();
  const baseSkills = {
    Strength: 2, Fitness: 2, Melee: 2, Firearms: 1, Cooking: 4, Farming: 1,
    Carpentry: 2, Mechanics: 2, FirstAid: 2, Sneaking: 1, Survival: 2,
  };
  const woodenBatRecipe = CRAFTING_RECIPES.find((r) => r.code === 'craft_wooden_bat')!;
  const equippedOnlyInv: InventoryItemInstance[] = [
    { id: 'eq_wood', itemCode: 'kayu_papan', quantity: 5, slotIndex: 0, durability: 100, isEquipped: true },
    { id: 'cloth1', itemCode: 'kain_perca', quantity: 2, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const blockedEq = enqueueCraftRecipe({
    recipe: woodenBatRecipe,
    inventory: equippedOnlyInv,
    workbench: wb,
    skills: baseSkills,
  });
  assert.equal(blockedEq.ok, false, 'Equipped stack must NOT be consumable as crafting material');

  // 3. Valid Queue -> Exact Material Deduction -> Cancel Refunds Exact Materials (anti-duplication!)
  let inv: InventoryItemInstance[] = [
    { id: 'w1', itemCode: 'kayu_papan', quantity: 20, slotIndex: 0, durability: 100, isEquipped: false },
    { id: 'c1', itemCode: 'kain_perca', quantity: 10, slotIndex: 1, durability: 100, isEquipped: false },
    { id: 'st1', itemCode: 'batu_bata', quantity: 10, slotIndex: 2, durability: 100, isEquipped: false },
    { id: 'fe1', itemCode: 'besi_logam', quantity: 20, slotIndex: 3, durability: 100, isEquipped: false },
    { id: 'mp1', itemCode: 'komponen_logam', quantity: 15, slotIndex: 4, durability: 100, isEquipped: false },
    { id: 'el1', itemCode: 'komponen_elektronik', quantity: 10, slotIndex: 5, durability: 100, isEquipped: false },
    { id: 'ib1', itemCode: 'inti_baja', quantity: 2, slotIndex: 6, durability: 100, isEquipped: false },
  ];
  const q1 = enqueueCraftRecipe({ recipe: woodenBatRecipe, inventory: inv, workbench: wb, skills: baseSkills });
  assert.equal(q1.ok, true);
  assert.equal(q1.updatedInventory.find((i) => i.itemCode === 'kayu_papan')!.quantity, 15);
  assert.equal(q1.updatedInventory.find((i) => i.itemCode === 'kain_perca')!.quantity, 8);
  assert.equal(q1.updatedWorkbench.queue.length, 1);

  const cancelled = cancelCraftQueueItem({
    queueItemId: q1.queuedItem!.id,
    inventory: q1.updatedInventory,
    workbench: q1.updatedWorkbench,
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.updatedWorkbench.queue.length, 0);
  assert.equal(cancelled.updatedInventory.find((i) => i.itemCode === 'kayu_papan')!.quantity, 20, 'Cancel must refund exact wood');
  assert.equal(cancelled.updatedInventory.find((i) => i.itemCode === 'kain_perca')!.quantity, 10, 'Cancel must refund exact cloth');

  // 4. Queue completion with FULL inventory safely routes output to Output Storage Buffer -> Claim works cleanly
  const q2 = enqueueCraftRecipe({ recipe: woodenBatRecipe, inventory: cancelled.updatedInventory, workbench: wb, skills: baseSkills });
  const steppedFull = stepCraftingQueue({
    workbench: q2.updatedWorkbench,
    inventory: q2.updatedInventory,
    dt: 10,
    maxCarryWeightKg: 0.1, // Simulate completely full backpack
  });
  assert.equal(steppedFull.completedItems.length, 1);
  assert.equal(steppedFull.completedItems[0].storedInOutputBuffer, true);
  assert.equal(steppedFull.updatedWorkbench.outputStorage.length, 1);

  const claimed = claimCraftingOutputItem({
    outputItemId: steppedFull.updatedWorkbench.outputStorage[0].id,
    workbench: steppedFull.updatedWorkbench,
    inventory: steppedFull.updatedInventory,
    maxCarryWeightKg: 120,
  });
  assert.equal(claimed.ok, true);
  assert.equal(claimed.updatedWorkbench.outputStorage.length, 0);
  assert.ok(claimed.updatedInventory.some((i) => i.itemCode === 'tongkat_kayu'));

  // 5. Workbench Progression Tier 1 -> Tier 2 (Advanced) -> Tier 3 (Industrial)
  const up2 = upgradeCraftingWorkbenchTier({ workbench: claimed.updatedWorkbench, inventory: claimed.updatedInventory });
  assert.equal(up2.ok, true);
  assert.equal(up2.updatedWorkbench.tier, 2);
  const up3 = upgradeCraftingWorkbenchTier({ workbench: up2.updatedWorkbench, inventory: up2.updatedInventory });
  assert.equal(up3.ok, true);
  assert.equal(up3.updatedWorkbench.tier, 3);
  assert.equal(WORKBENCH_TIERS[3].name, 'Industrial Workbench');

  // 6. Repair Kit restores damaged weapon durability
  const damagedInv: InventoryItemInstance[] = [
    { id: 'wep_dmg', itemCode: 'parang_baja', quantity: 1, slotIndex: 0, durability: 25, maxDurability: 120, isEquipped: true },
    { id: 'rk1', itemCode: 'kit_perbaikan', quantity: 1, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const repRes = repairInventoryItemWithKit({ targetItemId: 'wep_dmg', inventory: damagedInv, mechanicsSkill: 2 });
  assert.equal(repRes.ok, true);
  assert.ok(repRes.updatedInventory.find((i) => i.id === 'wep_dmg')!.durability > 80);
  assert.equal(repRes.updatedInventory.some((i) => i.itemCode === 'kit_perbaikan'), false);
});

test('Phase 2 — Advanced Vehicle Physics: acceleration, inertia, braking, reverse, turning radius, terrain drag, wheel spin, suspension, pooled tire tracks & spare tire repair', () => {
  let car = generateInitialVehicles().find((v) => v.type === 'mobil')!;
  car = { ...car, x: 0, z: 0, rotation: 0, speed: 0, fuel: 80, engineHealth: 100, tireCondition: 100, health: 240, maxHealth: 240, engineOn: true };

  // 1. Acceleration + Steering + Wheel Spin + Suspension
  let tracks: import('./types').TireTrackMark[] = [];
  for (let i = 0; i < 20; i++) {
    const step = stepVehiclePhysics({
      vehicle: car,
      throttle: 1,
      steerInput: 0.7,
      handbrake: false,
      boost: false,
      surface: 'mud',
      dt: 0.1,
      canMoveTo: () => true,
    });
    car = step.updatedVehicle;
    if (step.emitTracks) {
      tracks = appendVehicleTireTracks(tracks, car, 'mud', step.emitSkid);
    }
  }
  assert.ok(car.speed > 5, 'Vehicle must accelerate smoothly');
  assert.ok(Math.abs(car.rotation) > 0.4, 'Vehicle must turn while moving with steer input');
  assert.ok((car.wheelSpin || 0) > 4, 'Wheels must rotate proportionally to travel distance');
  assert.ok(Math.abs(car.steerAngle || 0) > 0.25, 'Front wheels must deflect smoothly with steerAngle');
  assert.ok(tracks.length > 10 && tracks.length <= MAX_TIRE_TRACKS, 'Tire tracks must record curved path within pool cap');

  // 2. Active Braking -> Full Stop -> Reverse Gear
  for (let i = 0; i < 25; i++) {
    car = stepVehiclePhysics({
      vehicle: car,
      throttle: -1,
      steerInput: 0,
      handbrake: false,
      boost: false,
      surface: 'asphalt',
      dt: 0.1,
      canMoveTo: () => true,
    }).updatedVehicle;
  }
  assert.ok(car.speed < -1.5 && car.isReversing === true, 'Holding reverse after braking must engage reverse gear');

  // 3. Engine Toggle & Headlights Toggle
  const engOff = toggleVehicleEngine(car);
  assert.equal(engOff.updatedVehicle.engineOn, false);
  const hlOff = toggleVehicleHeadlights(engOff.updatedVehicle);
  assert.equal(hlOff.headlightsOn, false);

  // 4. Tire Tracks decay & hard pool cap
  for (let i = 0; i < 150; i++) {
    tracks = appendVehicleTireTracks(tracks, car, 'dirt', false);
  }
  assert.ok(tracks.length <= MAX_TIRE_TRACKS, 'Tire track pool must never exceed MAX_TIRE_TRACKS');
  const decayed = stepTireTracks(tracks, 25);
  assert.equal(decayed.length, 0, 'Expired tire tracks must clean up completely');

  // 5. Blown tires & Spare Tire repair
  const damagedCar = applyVehicleDamage(car, 60, 30, 96).updatedVehicle;
  assert.equal(canDriveVehicle(damagedCar).ok, false, 'Blown tires must prevent driving until repaired');
  const spareRep = repairVehicleFromInventory(damagedCar, [
    { id: 'sp1', itemCode: 'ban_cadangan', quantity: 1, slotIndex: 0, durability: 100, isEquipped: false },
  ]);
  assert.equal(spareRep.success, true);
  assert.equal(spareRep.updatedVehicle.tireCondition, 100);
});

test('Phase 3 & 4 — Dynamic Base Raid Scheduler, Active Base Defenses & 4 Unique Zombie Bosses', () => {
  const buildings = generateInitialBuildings();
  const mainBase = buildings.find((b) => b.isMainBase)!;

  // 1. Base Raid transitions EXPLORATION -> SIEGE_WARNING -> SIEGE_ACTIVE -> REPAIR_PHASE with summary
  let siege: import('./types').BaseSiegeState = {
    phase: 'EXPLORATION',
    waveNumber: 1,
    countdownSeconds: 50,
    cycleDurationSeconds: 600,
    zombiesRemainingInWave: 0,
    totalWaveZombies: 0,
    baseId: mainBase.id,
    warningLeadSeconds: 45,
    raidHistory: [],
  };
  const warnStep = stepBaseRaidScheduler({
    state: siege,
    markas: mainBase,
    zombies: [],
    dayCount: 3,
    playerLevel: 4,
    difficultyMult: 1.0,
    dt: 10,
  });
  assert.equal(warnStep.warningStartedNow, true);
  assert.equal(warnStep.nextState.phase, 'SIEGE_WARNING');
  assert.ok(warnStep.nextState.approachDir && warnStep.nextState.threatLevel && warnStep.nextState.raidType);

  const activeStep = stepBaseRaidScheduler({
    state: warnStep.nextState,
    markas: mainBase,
    zombies: [],
    dayCount: 3,
    playerLevel: 4,
    difficultyMult: 1.0,
    dt: 45,
  });
  assert.equal(activeStep.raidStartedNow, true);
  assert.equal(activeStep.nextState.phase, 'SIEGE_ACTIVE');
  assert.ok(activeStep.spawnedZombies.length >= 4);
  // Ensure raid zombies spawned from outer perimeter, NEVER inside Main Base!
  for (const rz of activeStep.spawnedZombies) {
    assert.ok(Math.hypot(rz.x - mainBase.x, rz.z - mainBase.z) >= 20, 'Raid zombies must approach from perimeter');
  }

  // 2. Active Defense Structures: Bear Trap snap + Auto-Turret shot + Metal Spike Trap + Alarm
  const defs: import('./types').PlayerStructure[] = [
    { id: 'd_bear', type: 'bear_trap', name: 'Bear Trap', x: 5, z: 5, health: 320, maxHealth: 320, builderName: 'Raka', damage: 65, range: 1.5 },
    { id: 'd_turret', type: 'auto_turret', name: 'Auto-Turret', x: 0, z: 0, health: 620, maxHealth: 620, builderName: 'Raka', damage: 32, range: 12.5 },
    { id: 'd_alarm', type: 'alarm', name: 'Alarm', x: 0, z: 0, health: 220, maxHealth: 220, builderName: 'Raka', range: 14 },
  ];
  const testZ = spawnUniqueBossZombie('brute', 5.2, 5.2, 1.0);
  const defRes = stepBaseDefenseStructures({
    structures: defs,
    zombies: [testZ],
    weather: 'Hujan',
    generatorPowered: true,
    dt: 0.1,
  });
  assert.equal(defRes.alarmTriggered, true, 'Alarm must trigger when threat enters range');
  assert.equal(defRes.turretShots.length, 1, 'Auto-Turret must fire at threat in range');
  assert.ok(defRes.damagedZombies.some((d) => d.sourceType === 'bear_trap' && (d.staggerSec || 0) >= 2.0));

  // Complete Raid -> generates persistent BaseRaidSummary
  const finishStep = stepBaseRaidScheduler({
    state: { ...activeStep.nextState, waveDamageTaken: 45 },
    markas: mainBase,
    zombies: [], // all raid zombies defeated
    dayCount: 3,
    playerLevel: 4,
    difficultyMult: 1.0,
    dt: 1.0,
  });
  assert.equal(finishStep.raidFinishedNow, true);
  assert.equal(finishStep.nextState.phase, 'REPAIR_PHASE');
  assert.equal(finishStep.completedSummary?.baseDamageTaken, 45);
  assert.equal(finishStep.nextState.raidHistory?.length, 1);

  // 3. All 4 Unique Zombie Bosses (Brute, Screamer, Abomination, Stalker) + Day 5 Scheduler + Rewards
  assert.deepEqual(Object.keys(BOSS_ARCHETYPE_SPECS).sort(), ['abomination', 'brute', 'screamer', 'stalker']);
  const bossSched = stepBossEventScheduler({
    bossEvent: createInitialBossEventState(),
    dayCount: 5,
    playerX: 0,
    playerZ: 0,
    zombies: [],
    difficultyMult: 1.0,
  });
  assert.ok(bossSched.spawnedBoss && bossSched.spawnedBoss.bossKind === 'brute');

  const screamer = spawnUniqueBossZombie('screamer', 4, 0, 1.0);
  screamer.bossAbilityCooldown = 0;
  const screamStep = stepBossAbilities({
    zombies: [screamer],
    telegraphs: [],
    playerX: 0,
    playerZ: 0,
    isPlayerDodging: false,
    dt: 0.1,
  });
  assert.ok(screamStep.screamerAlertRadius >= 30, 'Screamer must emit wide zombie rally sound alert');
  assert.ok(screamStep.telegraphs.some((t) => t.kind === 'sonic_scream'));

  const stalker = spawnUniqueBossZombie('stalker', 5, 0, 1.0);
  stalker.bossAbilityCooldown = 0;
  const stalkStep = stepBossAbilities({
    zombies: [stalker],
    telegraphs: [],
    playerX: 0,
    playerZ: 0,
    isPlayerDodging: false,
    dt: 0.1,
  });
  assert.ok((stalker.bossDashTimer || 0) > 0, 'Stalker must trigger high-speed ambush dash lunge');
  assert.ok(stalkStep.telegraphs.some((t) => t.kind === 'ambush_lunge'));

  const bossDefeat = recordBossDefeat(bossSched.nextBossEvent, 'abomination');
  assert.equal(bossDefeat.nextBossEvent.totalBossesDefeated, 1);
  assert.ok(bossDefeat.nextBossEvent.defeatedBossKinds.includes('abomination'));
  assert.ok(bossDefeat.rewards.blueprintId && bossDefeat.rewards.items.length >= 2);
});

test('Phase 5 & 6 — Survival Expansion: Generator Maintenance, Dirty->Clean Water Purifier & New Random World Events', () => {
  // 1. Generator condition wear & maintenance repair
  const gen = { ...createInitialGeneratorState(), condition: 35 };
  const repGen = repairGeneratorFromInventory(gen, [
    { id: 'rk_g', itemCode: 'kit_perbaikan', quantity: 1, slotIndex: 0, durability: 100, isEquipped: false },
  ]);
  assert.equal(repGen.ok, true);
  assert.equal(repGen.nextGenerator.condition, 100);

  // 2. Dirty Water -> Clean Water purification
  const pur = purifyDirtyWaterFromInventory(
    [{ id: 'dw1', itemCode: 'air_kotor', quantity: 3, slotIndex: 0, durability: 100, isEquipped: false }],
    true
  );
  assert.equal(pur.ok, true);
  assert.equal(pur.nextInventory.find((i) => i.itemCode === 'air_mineral')?.quantity, 2);
  assert.equal(pur.nextInventory.find((i) => i.itemCode === 'air_kotor')?.quantity, 1);

  // 3. New Random World Events (Abandoned Convoy, Military Patrol Remains, Loot Stash, Dangerous Weather)
  for (const evtType of ['abandoned_convoy', 'military_patrol_remains', 'loot_stash', 'dangerous_weather'] as const) {
    const sp = spawnRandomWorldEvent({
      existingEvents: [],
      playerX: 0,
      playerZ: 0,
      dayCount: 4,
      seed: 123,
      forcedType: evtType,
    });
    assert.ok(sp.event && sp.event.type === evtType, `Expected world event ${evtType} to spawn cleanly`);
  }
});

test('Sprite-Gen Manifest Atlas Loader — State Mapping, Timing, Direction Flip & Entity Resolution', () => {
  const sampleRows = {
    idle: [
      { x: 0, y: 0, w: 72, h: 72 },
      { x: 72, y: 0, w: 72, h: 72 },
      { x: 144, y: 0, w: 72, h: 72 },
      { x: 216, y: 0, w: 72, h: 72 },
    ],
    walk: [
      { x: 0, y: 72, w: 72, h: 72 },
      { x: 72, y: 72, w: 72, h: 72 },
      { x: 144, y: 72, w: 72, h: 72 },
      { x: 216, y: 72, w: 72, h: 72 },
    ],
    attack: [
      { x: 0, y: 144, w: 72, h: 72 },
      { x: 72, y: 144, w: 72, h: 72 },
      { x: 144, y: 144, w: 72, h: 72 },
      { x: 216, y: 144, w: 72, h: 72 },
    ],
    death: [
      { x: 0, y: 216, w: 72, h: 72 },
      { x: 72, y: 216, w: 72, h: 72 },
      { x: 144, y: 216, w: 72, h: 72 },
      { x: 216, y: 216, w: 72, h: 72 },
    ],
  };

  // 1. Animation state mapping (covers Player, ZombieAIState & NPC moving states)
  assert.equal(resolveSpriteGenStateName('Idle', sampleRows).stateKey, 'idle');
  assert.equal(resolveSpriteGenStateName('Walking', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Crouch walking', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Carrying items', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Wandering', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Investigating', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Searching', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Returning', sampleRows).stateKey, 'walk');
  assert.equal(resolveSpriteGenStateName('Detecting', sampleRows).stateKey, 'walk');
  const chase = resolveSpriteGenStateName('Chasing', sampleRows);
  assert.equal(chase.stateKey, 'walk');
  assert.ok(chase.speedMultiplier > 1.2, 'Chasing without separate run row must play walk faster');
  assert.equal(resolveSpriteGenStateName('Attacking', sampleRows).stateKey, 'attack');
  assert.equal(resolveSpriteGenStateName('BreakingDoor', sampleRows).stateKey, 'attack');
  assert.equal(resolveSpriteGenStateName('Dead', sampleRows, true).stateKey, 'death');

  // 2. Frame selection respects durations_ms and one-shot progress
  const rowMeta = { row: 1, frames: 4, fps: 8, durations_ms: [125, 125, 125, 125], loop: true };
  assert.equal(selectSpriteGenFrameIndex(4, rowMeta, 0.0, 1.0, false), 0);
  assert.equal(selectSpriteGenFrameIndex(4, rowMeta, 0.13, 1.0, false), 1);
  assert.equal(selectSpriteGenFrameIndex(4, rowMeta, 0.39, 1.0, false), 3);
  assert.equal(selectSpriteGenFrameIndex(4, rowMeta, 0.51, 1.0, false), 0); // wraps cleanly
  assert.equal(selectSpriteGenFrameIndex(4, undefined, 0.0, 1.0, true, 0.99), 3); // clamps one-shot

  // 3. Compass horizontal mirroring for right-facing source art
  assert.equal(shouldFlipAtlasHorizontal('SE', true), false);
  assert.equal(shouldFlipAtlasHorizontal('E', true), false);
  assert.equal(shouldFlipAtlasHorizontal('W', true), true);
  assert.equal(shouldFlipAtlasHorizontal('SW', true), true);

  // 4. Entity resolution covers Survivors (recolor variants), Zombies, NPCs, and all 4 Unique Bosses
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: false, isPlayer: true, gender: 'Pria', shirtColor: '#8c2d23' }), 'survivor_male');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: false, isPlayer: true, gender: 'Pria', shirtColor: '#2d6a3e' }), 'survivor_male_ranger');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: false, isPlayer: true, gender: 'Wanita', shirtColor: '#1d4ed8' }), 'survivor_female_swat');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: false, isNpc: true, npcRole: 'Dokter Medis' }), 'survivor_male_medic');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, zombieArchetype: 'walker' }), 'zombie_walker');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, zombieArchetype: 'toxic' }), 'zombie_walker_toxic');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, zombieArchetype: 'sprinter' }), 'zombie_sprinter');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, zombieArchetype: 'tanker' }), 'zombie_tanker');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, bossKind: 'brute' }), 'boss_brute');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, bossKind: 'abomination' }), 'boss_abomination');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, bossKind: 'screamer' }), 'boss_screamer');
  assert.equal(resolveEntitySpriteAtlasId({ isZombie: true, bossKind: 'stalker' }), 'boss_stalker');
  assert.ok(Object.keys(SPRITE_ATLAS_REGISTRY).length >= 19, 'All 19 sprite-gen atlases must be registered');
});

test('Animation Controller State Machine, Priority Rules, Events & Zero-GC Particle Pool', () => {
  // 1. Metadata covers full combat/locomotion/interaction/death lifecycle
  assert.ok(ANIMATION_CLIP_METADATA.Idle.looping);
  assert.equal(ANIMATION_CLIP_METADATA.Dead.interruptibleBy, 'none');
  assert.ok(ANIMATION_CLIP_METADATA.Walking.events.some((e) => e.event === 'footstep_left'));
  assert.ok(ANIMATION_CLIP_METADATA.Attacking.events.some((e) => e.event === 'melee_hit_window'));
  assert.ok(ANIMATION_CLIP_METADATA.Building.events.some((e) => e.event === 'hammer_strike'));

  // 2. Priority transition enforcement (Death MUST NEVER return to Idle or Walking!)
  assert.equal(canTransitionAnimState('Dead', 'Idle', true), false);
  assert.equal(canTransitionAnimState('Dead', 'Walking', true), false);
  assert.equal(canTransitionAnimState('Attacking', 'Walking', false), false);
  assert.equal(canTransitionAnimState('Attacking', 'TakingDamage', false), true);
  assert.equal(canTransitionAnimState('Attacking', 'Walking', true), true);

  // 3. Locomotion velocity & facing decomposition (Walking, Running, Sprinting, BackwardWalking, Strafing, Stopping)
  const back = resolveLocomotionState({
    speed: 3.4,
    moveDirX: 0,
    moveDirZ: -1,
    facingRad: 0, // facing +Z
    prevFacingRad: 0,
    isSprinting: false,
    isCrouching: false,
    wasMoving: true,
    stopSettleTimer: 0,
    dt: 0.016,
  });
  assert.equal(back.state, 'BackwardWalking');

  const sprint = resolveLocomotionState({
    speed: 5.6,
    moveDirX: 0,
    moveDirZ: 1,
    facingRad: 0,
    prevFacingRad: 0,
    isSprinting: true,
    isCrouching: false,
    wasMoving: true,
    stopSettleTimer: 0,
    dt: 0.016,
  });
  assert.equal(sprint.state, 'Sprinting');

  const stop = resolveLocomotionState({
    speed: 0,
    moveDirX: 0,
    moveDirZ: 0,
    facingRad: 0,
    prevFacingRad: 0,
    isSprinting: false,
    isCrouching: false,
    wasMoving: true,
    stopSettleTimer: 0.1,
    dt: 0.016,
  });
  assert.equal(stop.state, 'Stopping');

  // 4. Zombie AI -> Anim mapping prevents attack while wandering & keeps living injured zombies upright (never lying flat like corpses!)
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Wandering', archetype: 'walker', hpRatio: 1 }), 'Walking');
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Wandering', archetype: 'walker', hpRatio: 0.2 }), 'Walking');
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Crawling', archetype: 'walker', hpRatio: 0.2 }), 'Crawling');
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Chasing', archetype: 'sprinter', hpRatio: 1 }), 'Sprinting');
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Attacking', archetype: 'tanker', hpRatio: 1 }), 'HeavyAttack');
  assert.equal(mapZombieAIStateToAnim({ aiState: 'Dead', archetype: 'walker', hpRatio: 0, isDead: true }), 'Dead');

  // 5. Controller stepping fires animation events and refuses leaving Dead
  const ctrl = createAnimationControllerState('Idle', 'SE');
  const s1 = stepAnimationController(ctrl, 'Attacking', 0.2, 1.0, 'E');
  assert.equal(s1.state, 'Attacking');
  assert.ok(s1.firedEvents.includes('melee_hit_window'));
  stepAnimationController(ctrl, 'Dead', 0.1, 1.0, 'E');
  const afterDead = stepAnimationController(ctrl, 'Walking', 0.5, 1.0, 'E');
  assert.equal(afterDead.state, 'Dead');

  // 6. Zero-GC Fixed-Capacity Particle Pool stays bounded under heavy burst load
  const pool = new PixelParticlePool(64);
  for (let i = 0; i < 20; i++) {
    pool.spawnBurst(0, 0.5, 0, '#f59e0b', 10);
  }
  assert.equal(pool.slots.length, 64);
  pool.step(0.05);
  assert.ok(pool.getActiveCount() > 0 && pool.getActiveCount() <= 64);
  pool.step(2.0);
  assert.equal(pool.getActiveCount(), 0);
});

test('Gameplay Polish Overhaul: 3x3 Minecraft Grid Craft, Toroidal Wrap-Around, Markas Spacing, Wildlife, Dead Zombie Guard & Campaign Unlock', () => {
  // 1. Minecraft-style 3x3 Crafting Table Grid matches patterns & consumes inventory cleanly
  const katanaCells: (string | null)[] = [
    null, 'besi_logam', null,
    null, 'besi_logam', null,
    null, 'kayu_papan', null,
  ];
  const matched = matchMinecraftGridPattern(katanaCells);
  assert.ok(matched, 'Katana 3x3 pattern must match');
  assert.equal(matched?.resultItemCode, 'katana_baja');

  const craftRes = executeMinecraftGridCraft(katanaCells, [
    { id: 'm1', itemCode: 'besi_logam', quantity: 3, slotIndex: 0, durability: 100, isEquipped: false },
    { id: 'm2', itemCode: 'kayu_papan', quantity: 2, slotIndex: 1, durability: 100, isEquipped: false },
  ]);
  assert.equal(craftRes.ok, true);
  assert.equal(craftRes.pattern?.resultItemCode, 'katana_baja');
  assert.ok(craftRes.updatedInventory.some((it) => it.itemCode === 'katana_baja'));

  // 2. Toroidal open-world wrap-around ("mengelilingi dunia")
  const wrappedEast = wrapWorldCoordinate(205, -192, 192);
  assert.ok(wrappedEast.wrappedDelta !== 0, 'Crossing East edge must wrap');
  assert.ok(wrappedEast.value < 0, 'Crossing East edge wraps cleanly to West side');
  const wrappedNorth = wrapWorldCoordinate(-210, -192, 192);
  assert.ok(wrappedNorth.wrappedDelta !== 0, 'Crossing North edge must wrap');
  assert.ok(wrappedNorth.value > 0, 'Crossing North edge wraps cleanly to South side');

  // 3. Dedicated Markas Utama clearing (no cramped neighboring houses right next to Markas!)
  const buildings = generateInitialBuildings();
  const markas = buildings.find((b) => b.isMainBase)!;
  assert.ok(markas);
  for (const b of buildings) {
    if (b.id === markas.id) continue;
    const dist = Math.hypot(b.x - markas.x, b.z - markas.z);
    assert.ok(dist >= 25, `Building ${b.name} (${dist.toFixed(1)}m) must not crowd Markas Utama`);
  }

  // 4. Huntable wildlife & river fish spots generated in forest & along rivers
  const nodes = generateWorldResourceNodes(buildings);
  assert.ok(nodes.some((n) => n.kind === 'wildlife_chicken'), 'Wild chickens must spawn');
  assert.ok(nodes.some((n) => n.kind === 'wildlife_rabbit'), 'Wild rabbits must spawn');
  assert.ok(nodes.some((n) => n.kind === 'wildlife_deer'), 'Wild deer must spawn');
  assert.ok(nodes.some((n) => n.kind === 'river_fish_spot'), 'Interactive river fish spots must spawn');

  // 5. Dead / 0-HP / lying-down zombie guard: NEVER chases or damages player!
  const deadLyingZombie = {
    id: 'z_dead_test',
    archetype: 'walker' as const,
    variant: 'sipil' as const,
    x: 0.4,
    z: 0.2,
    spawnX: 0,
    spawnZ: 0,
    targetX: 0,
    targetZ: 0,
    rotation: 0,
    health: 0,
    maxHealth: 80,
    state: 'Chasing' as const,
    attackCooldown: 0,
    windupTimer: 0.4,
    hitFlashTimer: 0,
    koTimer: 0,
    deathProgress: 0.8,
    stateTimer: 1,
    shirtColor: '#334155',
  };
  const stepRes = stepZombieAI(deadLyingZombie, 0, 0, false, null, [], 0.2, 0);
  assert.equal(stepRes.playerDamageDealt, 0, 'Dead/lying zombie must deal ZERO damage');
  assert.equal(stepRes.zombie.state, 'Dead', 'Dead/lying zombie must lock to Dead state');
  assert.equal(stepRes.zombie.x, 0.4, 'Dead/lying zombie must not chase or slide');

  // 6. Progressive heavy-backpack slowdown starts at >=85% load
  const testAttrs = {
    health: 100, hunger: 100, thirst: 100, fatigue: 0, stamina: 100,
    stress: 0, panic: 0, bodyTemp: 36.8, infection: 0, pain: 0, bleeding: false,
  };
  const testSkills = {
    Carpentry: 1, Cooking: 1, Farming: 1, FirstAid: 1, Mechanics: 1,
    Melee: 1, Firearms: 1, Sneaking: 1, Stealth: 1, Survival: 1, Fitness: 1, Strength: 1,
  };
  const lightSpeed = calculatePlayerMovementSpeed(5.0, testAttrs, testSkills, true, false, 8, 20);
  const heavySpeed = calculatePlayerMovementSpeed(5.0, testAttrs, testSkills, true, false, 18, 20);
  assert.ok(heavySpeed < lightSpeed * 0.88, 'Heavy backpack (>=85%) must noticeably slow sprint speed');

  // 7. Campaign Level 1-30 (5 Chapters) Boss Scaling & Unlock Progression + Sparse Open-World POIs
  assert.equal(CAMPAIGN_LEVELS.length, 30);
  assert.ok(buildings.length >= 60, `Expected >=60 sparse open-world POIs across map, got ${buildings.length}`);
  assert.ok(getCampaignLevelSpec(30).bossHp > getCampaignLevelSpec(1).bossHp * 10);
  assert.ok(getCampaignLevelSpec(30).zombieTarget > getCampaignLevelSpec(1).zombieTarget * 8);
  assert.equal(getCampaignLevelSpec(1).chapter, 1);
  assert.equal(getCampaignLevelSpec(30).chapter, 5);
  const p0 = createDefaultMetaProfile();
  assert.equal(p0.unlockedLevel, 1);
  const p1 = unlockNextCampaignLevel(p0, 1);
  assert.equal(p1.unlockedLevel, 2, 'Defeating Level 1 Boss must unlock Level 2');
  assert.ok(p1.coins > p0.coins, 'Clearing Level 1 must award KPN coins');
  assert.ok(p1.ownedShopWeapons.includes(getCampaignLevelSpec(1).rewardItemCode));

  // 8. Placed Player Wall/Fence Structure Upgrade Progression: Wooden (Kayu) -> Stone (Batu) -> Iron (Besi)
  const initialStructures = [
    {
      id: 'wall_test_1',
      type: 'wooden_fence' as const,
      name: 'Wooden Fence',
      x: -10,
      z: -10,
      health: 320,
      maxHealth: 320,
      builderName: 'Raka',
      materialTier: 'Kayu' as const,
    },
  ];
  const invWithMats = [
    { id: 'm1', itemCode: 'batu_bata', quantity: 3, slotIndex: 0, durability: 100, isEquipped: false },
    { id: 'm2', itemCode: 'besi_logam', quantity: 3, slotIndex: 1, durability: 100, isEquipped: false },
  ];
  const upToStone = upgradePlayerStructureTier('wall_test_1', initialStructures, invWithMats);
  assert.equal(upToStone.success, true);
  assert.equal(upToStone.newTier, 'Batu');
  assert.equal(upToStone.updatedStructures[0].type, 'stone_wall');
  assert.ok(upToStone.updatedStructures[0].maxHealth >= 520);

  const upToIron = upgradePlayerStructureTier('wall_test_1', upToStone.updatedStructures, upToStone.updatedInventory);
  assert.equal(upToIron.success, true);
  assert.equal(upToIron.newTier, 'Besi');
  assert.equal(upToIron.updatedStructures[0].type, 'iron_wall');
  assert.ok(upToIron.updatedStructures[0].maxHealth >= 850);

  // 9. 32-Bit Default Resolution & Multi-Style Graphics (32-Bit, Chibi, Anime, Watercolor, Style 3D)
  const bit32Meta = getPixelResolutionMeta('PIXEL_32BIT');
  assert.equal(bit32Meta.targetHeight, 540);
  assert.equal(bit32Meta.scanlines, false);
  assert.equal(bit32Meta.isPixel2D, false);
  assert.equal(bit32Meta.shortLabel, '32-BIT (DEFAULT)');
  const bit32Dims = calculatePixelBufferDimensions(1280, 720, 'PIXEL_32BIT');
  assert.equal(bit32Dims.bufferHeight, 540);
  assert.equal(bit32Dims.bufferWidth, 960);
  assert.equal(bit32Dims.isPixel2D, false);
  // Legacy alias remains compatible
  const wcDims = calculatePixelBufferDimensions(1280, 720, 'PIXEL_32BIT_WATERCOLOR');
  assert.equal(wcDims.bufferHeight, 540);
  assert.equal(wcDims.bufferWidth, 960);
  // Default art style is 32-Bit, with Chibi, Anime, Watercolor, Style 3D & Classic Pixel selectable separately
  assert.equal(getSpriteAtlasMode(), 'style_32bit');
  const styleIds = GRAPHICS_ART_STYLES.map((s) => s.id);
  for (const required of ['style_32bit', 'chibi', 'anime', 'watercolor', 'style_3d', 'custom_pixel'] as const) {
    assert.ok(styleIds.includes(required), `GRAPHICS_ART_STYLES must include ${required}`);
  }
});

test('Interactive Base Building placement validation rejects water, collisions, overlaps & distance', () => {
  const buildings = generateInitialBuildings();
  const base = buildings[0];
  const structures = [
    {
      id: 'st_existing',
      type: 'wooden_fence' as const,
      name: 'Wooden Fence',
      x: 5,
      z: 5,
      health: 240,
      maxHealth: 240,
      builderName: 'Raka',
    },
  ];
  const vehicles = generateInitialVehicles().slice(0, 1);
  if (vehicles[0]) {
    vehicles[0] = { ...vehicles[0], x: 12, z: 12 };
  }

  // Valid placement nearby open land
  const validRes = validateStructurePlacement({
    x: 2,
    z: 2,
    playerX: 0,
    playerZ: 0,
    buildings: [],
    structures,
    vehicles,
    checkWaterFn: () => false,
  });
  assert.equal(validRes.valid, true);

  // Rejects water placement
  const waterRes = validateStructurePlacement({
    x: 2,
    z: 2,
    playerX: 0,
    playerZ: 0,
    buildings: [],
    structures: [],
    vehicles: [],
    checkWaterFn: () => true,
  });
  assert.equal(waterRes.valid, false);
  assert.ok(waterRes.reason?.toLowerCase().includes('air'));

  // Rejects too far (>8.5m)
  const farRes = validateStructurePlacement({
    x: 20,
    z: 20,
    playerX: 0,
    playerZ: 0,
    buildings: [],
    structures: [],
    vehicles: [],
    checkWaterFn: () => false,
  });
  assert.equal(farRes.valid, false);

  // Rejects building collision
  const bldgRes = validateStructurePlacement({
    x: base.x - base.width / 2 + 0.1,
    z: base.z,
    playerX: base.x - base.width / 2 - 1,
    playerZ: base.z,
    buildings,
    structures: [],
    vehicles: [],
    checkWaterFn: () => false,
  });
  assert.equal(bldgRes.valid, false);

  // Rejects overlapping structure
  const overlapRes = validateStructurePlacement({
    x: 5.2,
    z: 5.2,
    playerX: 3,
    playerZ: 3,
    buildings: [],
    structures,
    vehicles: [],
    checkWaterFn: () => false,
  });
  assert.equal(overlapRes.valid, false);

  // Rejects vehicle overlap
  const vehRes = validateStructurePlacement({
    x: 12.1,
    z: 12.1,
    playerX: 10,
    playerZ: 10,
    buildings: [],
    structures: [],
    vehicles,
    checkWaterFn: () => false,
  });
  assert.equal(vehRes.valid, false);
});

test('Outbreak opening starts zombie-free (PEACEFUL_PREP) -> OUTBREAK_WARNING -> OUTBREAK_ACTIVE horde arrival', async () => {
  const { createInitialOutbreakState, stepOutbreakPhase } = await import('./baseRaidSystem');
  const initial = createInitialOutbreakState(180, 30, -14, -6.8);
  assert.equal(initial.phase, 'PEACEFUL_PREP');
  assert.equal(initial.remainingSeconds, 180);
  assert.equal(initial.firstWaveSpawned, false);

  // During peaceful exploration, 0 zombies spawn
  const step1 = stepOutbreakPhase({
    state: initial,
    anchorX: -14,
    anchorZ: -6.8,
    difficultyMult: 1,
    dt: 60,
  });
  assert.equal(step1.nextState.phase, 'PEACEFUL_PREP');
  assert.equal(step1.warningStartedNow, false);
  assert.equal(step1.outbreakStartedNow, false);
  assert.equal(step1.spawnedHorde.length, 0);
  assert.equal(step1.ambientZombies.length, 0);

  // Entering T-30s triggers OUTBREAK_WARNING with valid approach vector
  const stepWarn = stepOutbreakPhase({
    state: step1.nextState,
    anchorX: -14,
    anchorZ: -6.8,
    difficultyMult: 1,
    dt: 95,
  });
  assert.equal(stepWarn.nextState.phase, 'OUTBREAK_WARNING');
  assert.equal(stepWarn.warningStartedNow, true);
  assert.equal(stepWarn.outbreakStartedNow, false);
  assert.ok(stepWarn.nextState.approachDir);

  // Reaching 0 transitions to OUTBREAK_ACTIVE and spawns horde + outer ambient zombies safely away
  const stepActive = stepOutbreakPhase({
    state: stepWarn.nextState,
    anchorX: -14,
    anchorZ: -6.8,
    difficultyMult: 1,
    dt: 30,
  });
  assert.equal(stepActive.nextState.phase, 'OUTBREAK_ACTIVE');
  assert.equal(stepActive.outbreakStartedNow, true);
  assert.equal(stepActive.nextState.firstWaveSpawned, true);
  assert.ok(stepActive.spawnedHorde.length >= 8);
  assert.ok(stepActive.ambientZombies.length > 0);
  for (const z of [...stepActive.spawnedHorde, ...stepActive.ambientZombies]) {
    const d = Math.hypot(z.x - -14, z.z - -6.8);
    assert.ok(d >= 24, `Zombie should not spawn directly on top of player (${d.toFixed(1)}m)`);
  }
});

test('Daily Reward merge prevents stale world or cloud snapshot overwrite on refresh', () => {
  const initial = createInitialDailyRewardState();
  const claimedToday = claimDailyRewardState(initial, '2026-11-29');
  assert.equal(claimedToday.ok, true);
  assert.equal(canClaimDailyReward(claimedToday.next, '2026-11-29'), false);

  // Stale cloud/world snapshot from yesterday or never claimed must never overwrite today's claim
  const mergedWithInitial = mergeDailyRewardStates(initial, claimedToday.next);
  assert.equal(mergedWithInitial.lastClaimedDate, '2026-11-29');
  assert.equal(mergedWithInitial.streakDays, 1);
  assert.equal(canClaimDailyReward(mergedWithInitial, '2026-11-29'), false);

  const staleYesterday = claimDailyRewardState(initial, '2026-11-28').next;
  const mergedWithYesterday = mergeDailyRewardStates(claimedToday.next, staleYesterday);
  assert.equal(mergedWithYesterday.lastClaimedDate, '2026-11-29');
  assert.equal(canClaimDailyReward(mergedWithYesterday, '2026-11-29'), false);
});





