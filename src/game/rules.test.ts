import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMaterialToInventory,
  appendSurvivalLog,
  applySkillGain,
  applyZombieBuildingDamage,
  calculateEquipmentBonuses,
  calculateInventoryWeight,
  calculatePixelBufferDimensions,
  calculatePlayerMovementSpeed,
  canCraftRecipe,
  checkBuildingCollision,
  consumeItemEffects,
  cycleNextPixelResolution,
  cycleNextWeather,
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
} from './rules';
import { CRAFTING_RECIPES, INDONESIAN_ITEMS } from './itemsData';
import { isoPixelToWorld, worldToIsoPixel } from './pixel2dRenderer';
import { createInitialNPCs, createInitialQuests, evaluateQuestAction } from './questsData';
import { generateChunkLootContainer, generateInitialBuildings } from './worldGen';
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

