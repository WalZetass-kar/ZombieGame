export type GameShellState = 'title' | 'loading' | 'playing' | 'paused' | 'gameover';

export type GameDifficulty = 'Survival' | 'Normal' | 'Hardcore';

export type GameModeType = 'survival' | 'story' | 'horde';

export type WorldDifficultyLevel = 'Easy' | 'Normal' | 'Hard' | 'Nightmare';
export type WorldSizeOption = 'Small' | 'Medium' | 'Large';
export type WorldPopulationOption = 'Low' | 'Normal' | 'High';
export type WorldLootFrequencyOption = 'Rare' | 'Normal' | 'Abundant';
export type WorldDayLengthMinutes = 15 | 30 | 45;

export interface WorldConfiguration {
  worldName: string;
  gameMode: GameModeType;
  difficulty: WorldDifficultyLevel;
  worldSize: WorldSizeOption;
  worldSeedInput: string;
  worldSeed: number;
  zombiePopulation: WorldPopulationOption;
  lootFrequency: WorldLootFrequencyOption;
  dayLengthMinutes: WorldDayLengthMinutes;
  permadeath: boolean;
  zombieRespawn: boolean;
  resourceRespawn: boolean;
  baseDamage: boolean;
}

export interface WorldSaveSlotMeta {
  worldId: string;
  worldName: string;
  gameMode: GameModeType;
  difficulty: WorldDifficultyLevel;
  worldSize: WorldSizeOption;
  worldSeed: number;
  worldConfig: WorldConfiguration;
  totalPlaytimeSeconds: number;
  lastPlayedAt: number;
  createdAt: number;
  currentDay: number;
  playerLevel: number;
  characterName: string;
  profession: string;
  markasLevel: number;
  markasTier: string;
  zombieKills: number;
  thumbnailTheme: 'residential' | 'forest' | 'city' | 'riverside' | 'horde';
  saveVersion: number;
  corrupted?: boolean;
  corruptionReason?: string;
}

export type WeatherType = 'Cerah' | 'Mendung' | 'Hujan' | 'Kabut' | 'Badai';

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'AUTO';

export type PixelResolutionMode =
  | 'PIXEL_32BIT'            // 540p (32-Bit High-Color Default)
  | 'PIXEL_32BIT_WATERCOLOR' // Alias -> 540p 32-Bit
  | 'PIXEL_2D_RETRO'         // 200p (16-bit Retro Pixel 2D)
  | 'PIXEL_2D_STD'           // 270p (Standar Pixel 2D Isometric)
  | 'PIXEL_2D_HD'            // 360p (Tajam Pixel 2D HD)
  | 'NATIVE_HD';             // Native Smooth HD

export interface PixelResolutionMeta {
  mode: PixelResolutionMode;
  label: string;
  shortLabel: string;
  targetHeight: number;
  isPixel2D: boolean;
  scanlines: boolean;
  description: string;
}

export type CompassDirection8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type ZombieAIState =
  | 'Idle'
  | 'Wandering'
  | 'Hearing'
  | 'Investigating'
  | 'Detecting'
  | 'Chasing'
  | 'Attacking'
  | 'BreakingDoor'
  | 'BreakingWall'
  | 'Knockback'
  | 'Falling'
  | 'Searching'
  | 'Returning'
  | 'Dead';

export type ZombieArchetype =
  | 'shambler'
  | 'sprinter'
  | 'tanker'
  | 'walker'
  | 'runner'
  | 'tank'
  | 'screamer'
  | 'toxic'
  | 'brute'
  | 'boss';

export type DayNightPhase = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

export type ExplorationBiomeType =
  | 'Forest'
  | 'Residential Area'
  | 'Supermarket'
  | 'Hospital'
  | 'Workshop'
  | 'Military Base';

export type CoopPlayerRole = 'Builder' | 'Fighter' | 'Medic' | 'Scavenger';

export type EquipmentSlotType =
  | 'helmet'
  | 'body_armor'
  | 'backpack'
  | 'main_weapon'
  | 'secondary_weapon';

export type WorkstationType =
  | 'Basic Workbench'
  | 'Weapon Workbench'
  | 'Medical Station'
  | 'Engineering Station'
  | 'Cooking Station';

export type ZombieVisualVariant =
  | 'sipil'
  | 'pekerja'
  | 'keamanan'
  | 'medis'
  | 'formal'
  | 'rusak';

export type ItemCategory =
  | 'Food'
  | 'Drink'
  | 'Medical'
  | 'Weapons'
  | 'Ammunition'
  | 'Tools'
  | 'Clothing'
  | 'Materials'
  | 'Electronics'
  | 'Miscellaneous';

export type ContainerType =
  | 'Backpack'
  | 'Cabinet'
  | 'Refrigerator'
  | 'Drawer'
  | 'Storage box'
  | 'Vehicle trunk'
  | 'Ground loot'
  | 'Warehouse storage'
  | 'Kitchen cupboard'
  | 'Medical box';

export type DistrictId =
  | 'DISTRIK_1_PERMUKIMAN'
  | 'DISTRIK_2_PUSAT_KOTA'
  | 'DISTRIK_3_INDUSTRI'
  | 'DISTRIK_4_PEDESAAN'
  | 'DISTRIK_5_HUTAN';

export type IndonesianZoneType =
  | 'Kota Kecil'
  | 'Perumahan Warga'
  | 'Gang Sempit'
  | 'Pasar Tradisional'
  | 'Warung Kelontong'
  | 'Minimarket'
  | 'Puskesmas'
  | 'Rumah Sakit'
  | 'Sekolah'
  | 'Kantor Pemerintahan'
  | 'SPBU'
  | 'Terminal'
  | 'Bengkel'
  | 'Perkebunan'
  | 'Persawahan'
  | 'Hutan Tropis'
  | 'Area Industri'
  | 'Pos Keamanan'
  | 'Gudang Logistik'
  | 'Jalan Penghubung';

export type CharacterHairStyle =
  | 'Pendek Rapi'
  | 'Cepak Taktis'
  | 'Ikal Tropis'
  | 'Kuncir Lapangan'
  | 'Gondrong Liar'
  | 'Mohawk';

export type CharacterFaceStyle =
  | 'Tegas'
  | 'Berewok'
  | 'Bekas Luka'
  | 'Ramah'
  | 'Tenang';

export type CharacterTopStyle =
  | 'Kaos Lapangan'
  | 'Kemeja Flanel'
  | 'Tank Top'
  | 'Seragam Medis';

export type CharacterJacketStyle =
  | 'Tanpa Jaket'
  | 'Jaket Denim'
  | 'Jaket Parka'
  | 'Rompi Utilitas'
  | 'Jaket Kulit';

export type CharacterPantsStyle =
  | 'Celana Kargo'
  | 'Jeans Sobek'
  | 'Celana Taktis'
  | 'Celana Lapangan';

export type CharacterShoesStyle =
  | 'Boots Tempur'
  | 'Sneakers'
  | 'Sepatu Kerja';

export type CharacterBackpackStyle =
  | 'Tanpa Tas'
  | 'Tas Harian'
  | 'Ransel Taktis'
  | 'Tas Medis';

export type CharacterAccessoryStyle =
  | 'Tanpa Aksesori'
  | 'Topi Rimba'
  | 'Masker Medis'
  | 'Slayer Merah'
  | 'Kacamata Taktis'
  | 'Topeng Gas';

export type CharacterArmorCosmetic =
  | 'Otomatis'
  | 'Pelindung Bahu'
  | 'Rompi Taktis'
  | 'Tanpa Visual Armor';

export interface CharacterAppearance {
  gender: 'Pria' | 'Wanita';
  hairStyle: CharacterHairStyle;
  hairColor: string;
  faceStyle?: CharacterFaceStyle;
  skinColor: string;
  topStyle?: CharacterTopStyle;
  shirtColor: string;
  jacketStyle?: CharacterJacketStyle;
  jacketColor?: string;
  pantsStyle?: CharacterPantsStyle;
  pantsColor: string;
  shoesStyle?: CharacterShoesStyle;
  shoesColor: string;
  backpackStyle?: CharacterBackpackStyle;
  backpackColor?: string;
  accessory: CharacterAccessoryStyle;
  armorStyle?: CharacterArmorCosmetic;
}

export interface CharacterAttributes {
  health: number; // 0..100
  hunger: number; // 0..100 (100 = full, 0 = starving)
  thirst: number; // 0..100 (100 = hydrated, 0 = dehydrated)
  fatigue: number; // 0..100 (0 = rested, 100 = exhausted)
  stamina: number; // 0..100
  stress: number; // 0..100
  panic: number; // 0..100
  bodyTemp: number; // 35.0..41.0 Celsius
  infection: number; // 0..100%
  pain: number; // 0..100
  bleeding: boolean;
  defense?: number; // Total armor/defense rating from equipped Helmet + Body Armor
  isSakit?: boolean; // Fever/Illness status effect from prolonged unsheltered rain exposure
  rainExposureSeconds?: number; // Accumulated seconds in rain/storm without shelter
}

export interface CharacterSkills {
  Strength: number;
  Fitness: number;
  Melee: number;
  Firearms: number;
  Cooking: number;
  Farming: number;
  Carpentry: number;
  Mechanics: number;
  FirstAid: number;
  Sneaking: number;
  Survival: number;
}

export type PlayerAnimationState =
  | 'Idle'
  | 'Stopping'
  | 'TurningLeft'
  | 'TurningRight'
  | 'Walking'
  | 'BackwardWalking'
  | 'Strafing'
  | 'Running'
  | 'Sprinting'
  | 'Crouching'
  | 'Crouch walking'
  | 'Aiming'
  | 'Attacking'
  | 'Shooting'
  | 'Reloading'
  | 'Dodging'
  | 'Taking damage'
  | 'Falling'
  | 'Death'
  | 'Looting'
  | 'Opening door'
  | 'Picking up item'
  | 'Interaction'
  | 'Gathering'
  | 'Chopping'
  | 'Mining'
  | 'Building'
  | 'Repairing'
  | 'Cooking'
  | 'Fishing'
  | 'Healing'
  | 'Eating'
  | 'Drinking'
  | 'Entering vehicle'
  | 'Exiting vehicle'
  | 'Carrying items'
  | 'Weapon switching';

export interface ItemDefinition {
  code: string;
  name: string;
  category: ItemCategory;
  description: string;
  weight: number; // kg
  stackLimit: number;
  maxDurability?: number;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  icon: string;
  baseValue?: number; // Value in Kupon (KPN) for NPC trading
  spoilHours?: number;
  equipmentStats?: {
    slot: EquipmentSlotType;
    defenseBonus?: number;
    capacityBonusKg?: number;
  };
  weaponStats?: {
    type: 'melee' | 'ranged';
    damage: number;
    attackSpeed: number; // attacks per sec
    range: number; // meters
    accuracy: number; // 0..1
    reloadTime?: number;
    ammoCapacity?: number;
    ammoCode?: string;
    soundRadius: number; // meters
  };
  consumableEffects?: {
    health?: number;
    stamina?: number;
    hunger?: number;
    thirst?: number;
    fatigue?: number;
    stress?: number;
    pain?: number;
    infection?: number;
    stopBleeding?: boolean;
    curesSakit?: boolean;
  };
}

export type UpgradeMaterialTier = 'Kayu' | 'Batu' | 'Besi' | 'Baja';

export type MarkasRoomType = 'RUANG_SENJATA' | 'RUANG_KONSTRUKSI' | 'RUANG_UTAMA_MEDIS';

export type MarkasRoomId =
  | 'workshop'
  | 'storage'
  | 'kitchen'
  | 'medical'
  | 'defense'
  | 'living';

export type BuildingPartType =
  | 'dinding'
  | 'pintu'
  | 'jendela'
  | 'lantai'
  | 'ruangan'
  | 'fasilitas';

export interface MarkasRoomState {
  id: MarkasRoomId;
  name: string;
  unlocked: boolean;
  level: number; // 0 = Terkunci, 1 = Kayu, 2 = Batu, 3 = Besi
  tier: UpgradeMaterialTier;
  health: number;
  maxHealth: number;
  description: string;
  facilityLabel: string;
}

export interface BuildingPartState {
  part: BuildingPartType;
  name: string;
  level: number; // 1 = Kayu, 2 = Batu, 3 = Besi
  tier: UpgradeMaterialTier;
  health: number;
  maxHealth: number;
  breached?: boolean;
}

export interface BaseRaidSummary {
  waveNumber: number;
  raidType: 'Small Horde' | 'Medium Horde' | 'Large Horde' | 'Special Horde';
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  zombiesDefeated: number;
  baseDamageTaken: number;
  structuresDestroyed: number;
  timestamp: number;
  survived: boolean;
}

export interface BaseSiegeState {
  phase: 'EXPLORATION' | 'SIEGE_WARNING' | 'SIEGE_ACTIVE' | 'REPAIR_PHASE';
  waveNumber: number;
  countdownSeconds: number; // Default 600s (10 minutes) exploration countdown
  cycleDurationSeconds: number; // 900s (Mudah 15m), 600s (Normal 10m), 300s (Sulit 5m)
  siegeDurationSeconds?: number; // Active siege timer (e.g. 300s / 5m)
  difficulty?: 'Mudah' | 'Normal' | 'Sulit';
  zombiesRemainingInWave: number;
  totalWaveZombies: number;
  baseId: string;
  raidType?: 'Small Horde' | 'Medium Horde' | 'Large Horde' | 'Special Horde';
  threatLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  approachDir?: CompassDirection8;
  approachX?: number;
  approachZ?: number;
  warningLeadSeconds?: number;
  recoverySecondsLeft?: number;
  waveDamageTaken?: number;
  waveStructuresDestroyed?: number;
  waveZombiesKilled?: number;
  lastRaidSummary?: BaseRaidSummary | null;
  raidHistory?: BaseRaidSummary[];
}

export interface InventoryItemInstance {
  id: string;
  itemCode: string;
  quantity: number;
  slotIndex: number;
  durability: number;
  maxDurability?: number;
  isEquipped: boolean;
  equippedSlot?: EquipmentSlotType;
  ammoLoaded?: number;
  freshness?: number; // 0..100%
  foodQuality?: 'Standar' | 'Lezat' | 'Prima';
  upgradeLevel?: number; // 1 (Kayu), 2 (Batu), 3 (Besi), 4 (Baja Taktis)
  upgradeTier?: UpgradeMaterialTier;
}

export interface WorldContainer {
  id: string;
  name: string;
  type: ContainerType;
  zone: IndonesianZoneType;
  x: number;
  z: number;
  items: InventoryItemInstance[];
  isSearched: boolean;
}

export type BuildingArchitecturalStyle =
  | 'safehouse'
  | 'residential'
  | 'shop'
  | 'city_office'
  | 'hospital'
  | 'industrial'
  | 'military'
  | 'farmhouse';

export interface WorldBuilding {
  id: string;
  name: string;
  zone: IndonesianZoneType;
  district?: DistrictId;
  buildingStyle?: BuildingArchitecturalStyle;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  floors?: number;
  wallColor: string;
  roofColor: string;
  roofType: 'genteng' | 'seng' | 'beton' | 'kanopi';
  doorOpen: boolean;
  doorLocked?: boolean;
  windowBroken?: boolean;
  windowBarricadeLevel?: number; // 0 = open/none, 1 = wood planks, 2 = reinforced iron bars
  hasBalcony?: boolean;
  hasAC?: boolean;
  hasAntenna?: boolean;
  hasWaterTank?: boolean;
  burnMarks?: boolean;
  generatorActive?: boolean;
  radioActive?: boolean;
  doorX: number;
  doorZ: number;
  isMainBase?: boolean;
  roofless?: boolean; // Permanent open-top cutaway so interior rooms are always visible
  level?: number; // 1..4 (CoC-style building upgrade level)
  materialTier?: UpgradeMaterialTier; // 'Kayu' | 'Batu' | 'Besi' | 'Baja'
  health?: number; // Current building HP
  maxHealth?: number; // Max building HP based on level
  destructionPercent?: number; // 0..100% CoC-style destruction scale
  turretLevel?: number; // 0..3 automated defense turret
  rooms?: Record<MarkasRoomId, MarkasRoomState>;
  parts?: Record<BuildingPartType, BuildingPartState>;
  lastDamagedAt?: number;
  breached?: boolean;
  proceduralChunkKey?: string;
}

export interface PlayerStructure {
  id: string;
  type:
    | 'barikade_kayu'
    | 'dinding_bata'
    | 'pagar_bambu'
    | 'kotak_logistik'
    | 'api_unggun'
    | 'tempat_tidur'
    | 'pintu_kayu'
    | 'lantai_papan'
    | 'wooden_fence'
    | 'stone_wall'
    | 'iron_wall'
    | 'reinforced_door'
    | 'reinforced_gate'
    | 'water_storage'
    | 'rain_collector'
    | 'water_purifier'
    | 'workbench_station'
    | 'spike_trap'
    | 'metal_spike_trap'
    | 'bear_trap'
    | 'watchtower'
    | 'alarm'
    | 'defensive_lighting'
    | 'searchlight'
    | 'auto_turret';
  name: string;
  x: number;
  z: number;
  health: number;
  maxHealth: number;
  builderName: string;
  materialTier?: UpgradeMaterialTier;
  upgradeLevel?: number;
  damageResistance?: number; // 0..0.75
  isOpen?: boolean; // Toggleable gate/door open state
  waterStored?: number; // 0..100 for water_storage / rain_collector
  dirtyWaterStored?: number; // 0..100 for water_purifier
  purifiedWaterStored?: number; // 0..100 for water_purifier
  purifyProgress?: number; // 0..100
  cooldownTimer?: number; // Trap/Turret/Alarm cooldown
  isTriggered?: boolean; // Bear trap / alarm visual trigger
  damage?: number; // Trap/Turret damage
  range?: number; // Watchtower/Searchlight/Turret/Alarm range
}

export interface BuildingPlacementPreview {
  type: PlayerStructure['type'];
  name: string;
  woodCost: number;
  extraIngredients?: { itemCode: string; quantity: number }[];
  maxHealth: number;
  x: number;
  z: number;
  isValid: boolean;
  invalidReason?: string;
}

export interface FarmingPlotState {
  id: string;
  cropType: 'Cabai' | 'Kangkung' | 'Bayam' | 'Jagung' | 'Singkong' | 'Pisang' | 'Ubi' | 'Tomat';
  x: number;
  z: number;
  stage: number; // 1: Benih, 2: Tunas, 3: Remaja, 4: Siap Panen
  growthProgress: number; // 0..100
  waterLevel: number; // 0..100
  health: number; // 0..100
}

export type VehicleSurfaceType = 'asphalt' | 'dirt' | 'mud' | 'sand' | 'grass' | 'puddle';

export interface TireTrackMark {
  x: number;
  z: number;
  angle: number;
  surface: VehicleSurfaceType;
  life: number;
  maxLife: number;
  width: number;
}

export interface VehicleInstance {
  id: string;
  type: 'bicycle' | 'motor' | 'mobil' | 'pickup' | 'van' | 'truk';
  name: string;
  x: number;
  z: number;
  rotation: number;
  speed: number;
  maxSpeed: number;
  vx?: number;
  vz?: number;
  steerAngle?: number; // -0.65..0.65 rad front wheel steer
  wheelSpin?: number; // Accumulated wheel rotation angle in radians
  suspensionOffset?: number; // Vertical pixel bounce (-0.12..0.12)
  suspensionVel?: number;
  engineOn?: boolean;
  headlightsOn?: boolean;
  isBraking?: boolean;
  isReversing?: boolean;
  hornCooldown?: number;
  terrainSurface?: VehicleSurfaceType;
  fuel: number; // 0..100
  battery: number; // 0..100
  engineHealth: number; // 0..100 (Engine Condition)
  tireCondition: number; // 0..100
  health?: number; // Vehicle chassis HP
  maxHealth?: number;
  storageCapacityKg?: number;
  requiresFuel?: boolean;
  soundRadius?: number;
  isLocked: boolean;
  alarmActive?: boolean;
  color: string;
  driverId: string | null;
  trunkItems: InventoryItemInstance[];
}

export type BossKind = 'brute' | 'screamer' | 'abomination' | 'stalker';

export interface BossEventState {
  nextScheduledDay: number;
  lastBossDay: number;
  activeBossKind: BossKind | null;
  activeBossId: string | null;
  defeatedBossKinds: BossKind[];
  totalBossesDefeated: number;
  activeEventTitle?: string | null;
}

export interface ZombieInstance {
  id: string;
  archetype: ZombieArchetype;
  variant?: ZombieVisualVariant;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  rotation: number;
  health: number;
  maxHealth: number;
  state: ZombieAIState;
  targetX: number;
  targetZ: number;
  attackCooldown: number;
  windupTimer: number; // > 0 when telegraphing attack
  hitFlashTimer: number;
  koTimer: number; // > 0 during KO topple animation
  stateTimer: number;
  shirtColor: string;
  knockbackVx?: number;
  knockbackVz?: number;
  staggerTimer?: number;
  screamTimer?: number;
  lastDamageKind?: 'melee' | 'ranged' | 'headshot' | 'explosive' | 'fire' | 'toxic';
  deathProgress?: number; // 0..1 gradual death fall animation
  bossKind?: BossKind;
  bossPhase?: 1 | 2 | 3;
  bossName?: string;
  bossAbilityCooldown?: number;
  bossSummonCooldown?: number;
  bossLungeCooldown?: number;
  bossDashTimer?: number;
  bossDashVx?: number;
  bossDashVz?: number;
  raidSpawned?: boolean;
  stageSpawned?: boolean;
}

export interface SoundWaveEvent {
  id: string;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  source: string;
  createdAt: number;
}

export type WorkbenchTier = 1 | 2 | 3;

export type CraftingCategory =
  | 'Weapons'
  | 'Ammunition'
  | 'Medical Supplies'
  | 'Tools'
  | 'Armor & Equipment'
  | 'Building Materials'
  | 'Electronics'
  | 'Vehicle Parts'
  | 'Food & Cooking'
  | 'Traps & Defense';

export interface CraftingQueueItem {
  id: string;
  recipeCode: string;
  name: string;
  resultItemCode: string;
  resultQuantity: number;
  totalSeconds: number;
  elapsedSeconds: number;
  consumedIngredients: { itemCode: string; quantity: number }[];
  foodQuality?: 'Standar' | 'Lezat' | 'Prima';
  xpGain: number;
  requiredSkill: keyof CharacterSkills;
}

export interface CraftingWorkbenchState {
  tier: WorkbenchTier; // 1: Basic, 2: Advanced, 3: Industrial
  queue: CraftingQueueItem[];
  outputStorage: InventoryItemInstance[];
  unlockedBlueprints: string[];
  totalCrafted: number;
}

export interface CraftingRecipeDefinition {
  code: string;
  name: string;
  category: 'Survival' | 'Medis' | 'Senjata' | 'Konstruksi' | 'Masakan';
  craftingCategory?: CraftingCategory;
  requiredWorkbenchTier?: WorkbenchTier;
  craftTimeSeconds?: number;
  requiresGeneratorPower?: boolean;
  blueprintId?: string;
  workstation?: WorkstationType;
  description: string;
  ingredients: { itemCode: string; quantity: number }[];
  resultItemCode: string;
  resultQuantity: number;
  requiredSkill: keyof CharacterSkills;
  minSkillLevel: number;
  xpGain: number;
  requiresBlueprint?: boolean;
}

export type OutbreakPhase = 'PEACEFUL_PREP' | 'OUTBREAK_WARNING' | 'OUTBREAK_ACTIVE';

export interface OutbreakPhaseState {
  phase: OutbreakPhase;
  prepTotalSeconds: number;
  remainingSeconds: number;
  warningLeadSeconds: number;
  firstWaveSpawned: boolean;
  approachDir?: CompassDirection8;
  approachX?: number;
  approachZ?: number;
  originX?: number;
  originZ?: number;
}

export interface RemotePlayerState {
  id: string;
  username: string;
  role?: CoopPlayerRole;
  partyRole?: 'host' | 'member';
  x: number;
  z: number;
  rotation: number;
  animState: PlayerAnimationState;
  health: number;
  equippedItemCode: string;
  shirtColor: string;
  appearance?: CharacterAppearance;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  hasBackpack?: boolean;
  vitalStatus?: PlayerVitalStatus;
  bleedoutSeconds?: number;
  reviveProgress?: number;
}

export interface SkillNotificationEvent {
  id: string;
  skillName: keyof CharacterSkills;
  newValue: number;
  delta: number;
  isWholeLevelUp: boolean;
  actionLabel: string;
  timestamp: number;
}

export type SurvivalLogCategory =
  | 'loot'
  | 'combat'
  | 'cooking'
  | 'cook'
  | 'crafting'
  | 'craft'
  | 'build'
  | 'farm'
  | 'weather'
  | 'skill'
  | 'exploration'
  | 'explore'
  | 'quest'
  | 'npc'
  | 'event'
  | 'trade'
  | 'achievement'
  | 'vehicle'
  | 'death'
  | 'system';

export interface SurvivalLogEntry {
  id: string;
  text: string;
  category: SurvivalLogCategory;
  gameTime: string;
  timestamp: number;
}

export interface WeatherIndicatorMeta {
  weather: WeatherType;
  label: string;
  englishLabel: string;
  iconCode: 'sunny' | 'cloudy' | 'rain' | 'fog' | 'storm';
  effectSummary: string;
  accentColor: string;
  bgColor: string;
}

// ============================================================================
// QUEST SYSTEM ("HARI-HARI TERAKHIR") & DYNAMIC WORLD EVENTS
// ============================================================================
export type QuestType = 'main' | 'side' | 'daily';
export type QuestStatus = 'locked' | 'available' | 'active' | 'completed' | 'failed';
export type QuestScope = 'personal' | 'group' | 'server_wide';

export type QuestActionTriggerType =
  | 'inspect_condition'
  | 'loot_item'
  | 'consume_item'
  | 'use_item'
  | 'enter_building'
  | 'exit_building'
  | 'reach_zone'
  | 'discover_chunk'
  | 'kill_zombie'
  | 'kill_boss'
  | 'talk_npc'
  | 'rescue_npc'
  | 'trade_item'
  | 'resolve_event'
  | 'activate_radio'
  | 'activate_generator'
  | 'build_structure'
  | 'upgrade_base'
  | 'repair_structure'
  | 'repair_building'
  | 'gather_resource'
  | 'visit_location'
  | 'secure_area'
  | 'repair_vehicle'
  | 'drive_vehicle'
  | 'craft_item'
  | 'plant_crop'
  | 'harvest_crop'
  | 'evacuate_decision';

export type QuestObjectiveTrigger = QuestActionTriggerType;

export interface QuestObjectiveState {
  id: string;
  description: string;
  triggerType: QuestActionTriggerType;
  targetCode?: string; // itemCode, building zone, npcId, or 'any'
  requiredCount: number;
  currentCount: number;
  completed: boolean;
}

export interface QuestReward {
  xpSkill: keyof CharacterSkills;
  xpAmount: number;
  reputationDelta: number;
  currency?: number;
  items: { itemCode: string; quantity: number }[];
}

export interface QuestDefinition {
  id: string;
  code: string;
  chapterNumber?: number;
  dailyDay?: number;
  title: string;
  type: QuestType;
  scope: QuestScope;
  difficulty: 'Mudah' | 'Sedang' | 'Sulit' | 'Ekstrem';
  district: DistrictId;
  locationLabel: string;
  targetX: number;
  targetZ: number;
  giverNpcId?: string;
  description: string;
  loreNote: string;
  status: QuestStatus;
  nextQuestId?: string;
  objectives: QuestObjectiveState[];
  reward: QuestReward;
}

export type WorldEventType =
  | 'supply_drop'
  | 'zombie_horde'
  | 'survivor_distress'
  | 'military_convoy'
  | 'abandoned_convoy'
  | 'military_patrol_remains'
  | 'loot_stash'
  | 'dangerous_weather'
  | 'special_zombie_encounter'
  | 'distant_gunshot'
  | 'traveling_horde'
  | 'special_loot_location'
  | 'sudden_weather_change'
  | 'vehicle_alarm'
  | 'radio_signal'
  | 'npc_distress'
  | 'building_fire'
  | 'supply_cache'
  | 'safehouse_siege';

export interface DynamicWorldEvent {
  id: string;
  code: string;
  title: string;
  description: string;
  district: DistrictId;
  x: number;
  z: number;
  type: WorldEventType;
  difficulty?: 'Low' | 'Medium' | 'High' | 'Extreme';
  durationSeconds?: number;
  remainingSeconds?: number;
  spawnChance?: number;
  isHarmful?: boolean;
  rewardCurrency?: number;
  rewardItems?: { itemCode: string; quantity: number }[];
  linkedEntityIds?: string[];
  active: boolean;
  resolved: boolean;
  failed?: boolean;
  consequenceText: string;
  createdAt: number;
}

// ============================================================================
// NPC & SURVIVOR FACTION SYSTEM
// ============================================================================
export type NPCRole =
  | 'Penyintas Biasa'
  | 'Pedagang'
  | 'Dokter'
  | 'Mekanik'
  | 'Petani'
  | 'Petugas Keamanan'
  | 'Pemimpin Kelompok';

export type NPCJobType =
  | 'Idle'
  | 'Woodcutter'
  | 'Miner'
  | 'Guard'
  | 'Medic'
  | 'Technician'
  | 'Scavenger'
  | 'Crafter';

export type NPCSurvivorStatus = 'stranded' | 'rescued' | 'base_member' | 'dead';

export interface NPCNeeds {
  hunger: number; // 0..100 (100 = well fed)
  morale: number; // 0..100
  stamina: number; // 0..100
}

export type NPCAIState = 'Idle' | 'Patrolling' | 'Talking' | 'Combat' | 'Fleeing' | 'Working';

export interface NPCDialogueChoice {
  id: string;
  label: string;
  responseText: string;
  action?: 'accept_quest' | 'complete_quest' | 'open_trade' | 'heal_player' | 'give_intel' | 'rescue_recruit';
  questId?: string;
  reputationGain?: number;
}

export interface NPCTradeOffer {
  id: string;
  giveItemCode: string;
  giveQuantity: number;
  costItemCode: string;
  costQuantity: number;
}

export interface NPCShopStockItem {
  itemCode: string;
  quantity: number;
  priceMultiplier?: number;
}

export interface NPCInstance {
  id: string;
  name: string;
  role: NPCRole;
  district: DistrictId;
  locationName: string;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  rotation: number;
  health: number;
  maxHealth: number;
  state: NPCAIState;
  status?: NPCSurvivorStatus;
  job?: NPCJobType;
  needs?: NPCNeeds;
  jobProgress?: number; // 0..100 cycle progress
  actionLabel?: string;
  rescuedAt?: number;
  personality: string;
  relationship: number; // 0..100
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  greetingText: string;
  questId?: string;
  dialogueChoices: NPCDialogueChoice[];
  tradeOffers: NPCTradeOffer[];
  shopStock?: NPCShopStockItem[];
}

// ============================================================================
// DEATH, REVIVAL, STORAGE, STATISTICS, ACHIEVEMENTS & NOTIFICATIONS
// ============================================================================
export type PlayerVitalStatus = 'alive' | 'downed' | 'dead';

export interface PlayerVitalLifecycle {
  status: PlayerVitalStatus;
  bleedoutSeconds: number;
  maxBleedoutSeconds: number;
  reviveProgress: number; // 0..100
  reviverName: string | null;
  deathCount: number;
  permadeathTriggered: boolean;
}

export interface DeathDropMarker {
  id: string;
  ownerName: string;
  x: number;
  z: number;
  items: InventoryItemInstance[];
  currencyDropped: number;
  difficulty: GameDifficulty;
  createdAt: number;
}

export interface StorageContainerState {
  id: string;
  name: string;
  scope: 'personal' | 'shared';
  maxWeightKg: number;
  items: InventoryItemInstance[];
}

export interface PlayerStatistics {
  zombieKills: number;
  bossesDefeated: number;
  survivalDays: number;
  survivalSeconds: number;
  resourcesCollected: number;
  itemsCrafted: number;
  buildingsConstructed: number;
  baseUpgrades: number;
  chunksExplored: number;
  npcsRescued: number;
  tradesCompleted: number;
  eventsResolved: number;
  vehiclesRepaired: number;
  deaths: number;
  revivesPerformed: number;
}

export type AchievementCategory =
  | 'Combat'
  | 'Survival'
  | 'Resources'
  | 'Base'
  | 'Exploration'
  | 'Social';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  statKey: keyof PlayerStatistics;
  targetValue: number;
  rewardCurrency: number;
  rewardItemCode?: string;
  rewardItemQty?: number;
  rewardSkill?: keyof CharacterSkills;
  rewardSkillXp?: number;
  unlocked: boolean;
  unlockedAt?: number;
  claimed?: boolean;
}

export type ToastLevel = 'info' | 'success' | 'warning' | 'critical';

export interface ToastNotification {
  id: string;
  text: string;
  level: ToastLevel;
  durationMs: number;
  createdAt: number;
}

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambientVolume: number; // 0..1
  musicVolume: number; // 0..1
  isMuted: boolean;
}

export type WeaponSwingStyle = 'slash' | 'heavy' | 'thrust' | 'stab' | 'ranged';

export interface AttackSwingEffect {
  id: string;
  x: number;
  z: number;
  angle: number;
  range: number;
  arcHalfAngle: number;
  style: WeaponSwingStyle;
  color: string;
  life: number;
  maxLife: number;
}

export interface Projectile2D {
  id: string;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  vz: number;
  damage: number;
  isCrit: boolean;
  weaponCode: string;
  rangeRemaining: number;
  color: string;
  life: number;
}

export type AutoAimMode = 'off' | 'low' | 'high';
export type TargetPriorityMode = 'nearest' | 'facing' | 'threat';

export interface ControlSettings {
  joystickSensitivity: number; // 0.5 .. 2.0
  defaultCameraZoom: number; // 0.62 .. 1.95 (closer default: 1.18)
  cameraSensitivity?: number; // 0.5 .. 2.0 (smooth follow responsiveness)
  autoTargetAssist: boolean; // backward compat mirror of autoAimMode !== 'off'
  autoAimMode?: AutoAimMode; // 'off' | 'low' | 'high'
  targetLockEnabled?: boolean; // On / Off
  aimSensitivity?: number; // 0.5 .. 2.0
  targetPriority?: TargetPriorityMode; // 'nearest' | 'facing' | 'threat'
}

export type WorldLocationId =
  | 'residential'
  | 'city'
  | 'hospital'
  | 'industrial'
  | 'forest'
  | 'military_base'
  | 'riverside_farmland';

export interface WorldLocationRegion {
  id: WorldLocationId;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  dangerLevel: 'Low' | 'Medium' | 'High' | 'Extreme';
  recommendedLevel?: number; // 1..6 Sector Progression Tier
  groundTint: string;
  accentColor: string;
  resourcesLabel: string;
  zombiesLabel: string;
}

export type ResourceNodeKind =
  | 'tree_wood'
  | 'tree_bamboo'
  | 'tree_coconut'
  | 'rock_stone'
  | 'rock_iron'
  | 'bush_berry'
  | 'bush_herb'
  | 'wildlife_boar'
  | 'wildlife_chicken'
  | 'wildlife_deer'
  | 'wildlife_rabbit'
  | 'river_fish_spot';

export interface WorldResourceNode {
  id: string;
  kind: ResourceNodeKind;
  name: string;
  x: number;
  z: number;
  health: number;
  maxHealth: number;
  yieldItemCode: string;
  yieldQuantity: number;
  depleted: boolean;
  respawnDay?: number;
  hitFlash?: number;
  chunkKey?: string;
  sizeScale?: number; // 0.78..1.35 procedural tree/rock size variety
  variant?: number;
}

export type ChunkPropKind =
  | 'wildflower'
  | 'grass_tuft'
  | 'puddle'
  | 'cracked_crate'
  | 'ruin_wall'
  | 'hay_bale'
  | 'scarecrow'
  | 'barrel'
  | 'road_cone'
  | 'signpost'
  | 'dead_tree'
  | 'broken_fence'
  | 'abandoned_car'
  | 'rubble_pile'
  | 'trash_scatter'
  | 'supply_pile';

export interface ChunkProceduralProp {
  id: string;
  chunkKey: string;
  kind: ChunkPropKind;
  x: number;
  z: number;
  scale: number;
  color: string;
  variant: number;
  solid?: boolean;
  destructible?: boolean;
  health?: number;
  maxHealth?: number;
}

export interface ChunkDeltaRecord {
  depletedNodeIds: string[];
  lootedContainerIds: string[];
  destroyedPropIds: string[];
  visitedAt: number;
}

export interface FallingTreeEffect {
  id: string;
  kind: ResourceNodeKind;
  x: number;
  z: number;
  fallDir: number; // -1 left or +1 right
  elapsed: number;
  duration: number;
  sizeScale: number;
}

export interface ActiveTimedActivity {
  kind: 'building' | 'repairing' | 'upgrading' | 'fishing' | 'chopping' | 'mining';
  label: string;
  x: number;
  z: number;
  elapsed: number;
  duration: number;
  canSkip: boolean;
  targetId?: string;
}

export interface ThrownExplosionEffect {
  id: string;
  x: number;
  z: number;
  radius: number;
  kind: 'grenade' | 'molotov';
  life: number;
  maxLife: number;
}

export interface GroundDecal2D {
  x: number;
  z: number;
  kind: 'blood' | 'acid' | 'scorch' | 'shell';
  radius: number;
  seed: number;
  life: number;
  maxLife: number;
}

export interface ImpactFlash2D {
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind: 'slash' | 'bullet' | 'crit' | 'sonic' | 'acid';
}

export interface QuickSlotBinding {
  slotIndex: number; // 0..5 (keys 1..6)
  itemCode: string | null;
  label?: string;
}

export interface LootNotification {
  id: string;
  itemCode?: string;
  icon: string;
  label: string;
  quantity: number;
  rarity?: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  createdAt: number;
  durationMs: number;
}

export type HudElementKey =
  | 'vitals'
  | 'minimap'
  | 'environment'
  | 'weapon'
  | 'quickSlots'
  | 'mobilePad';

export interface HudElementTransform {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  visible: boolean;
}

export interface HudSettings {
  showVitals: boolean;
  showMinimap: boolean;
  showEnvironment?: boolean;
  showWeaponInfo: boolean;
  showQuickSlots: boolean;
  showLootFeed?: boolean;
  showMobileControls: boolean;
  hudScale: number; // 0.75 .. 1.35
  buttonScale: number; // 0.75 .. 1.35
  hudOpacity: number; // 0.35 .. 1.0
  quickSlotPosition: 'bottom' | 'top' | 'left' | 'right';
  joystickOffsetX: number; // px offset -60..120
  joystickOffsetY: number; // px offset -40..100
  actionOffsetX: number; // px offset -60..120
  actionOffsetY: number; // px offset -40..100
  elements?: Partial<Record<HudElementKey, HudElementTransform>>;
}

export interface CharacterPresetSkin {
  id: string;
  name: string;
  roleLabel: string;
  profession: string;
  appearance: CharacterAppearance;
  starterWeapon: string;
}

// ============================================================================
// INTERACTIVE TUTORIAL & GUIDED ONBOARDING SYSTEM
// ============================================================================
export type TutorialModuleId =
  | 'movement'
  | 'camera'
  | 'interaction'
  | 'inventory'
  | 'quick_access'
  | 'combat'
  | 'resource_gathering'
  | 'crafting'
  | 'base_building'
  | 'house_upgrade'
  | 'map_navigation'
  | 'missions'
  | 'survival_status';

export type TutorialActionEvent =
  | 'player_moved'
  | 'camera_zoomed'
  | 'interacted_world'
  | 'looted_item'
  | 'opened_inventory'
  | 'used_or_equipped_item'
  | 'assigned_quick_slot'
  | 'activated_quick_slot'
  | 'locked_target'
  | 'attacked_zombie'
  | 'killed_zombie'
  | 'dodged'
  | 'reloaded_weapon'
  | 'harvested_resource'
  | 'opened_crafting'
  | 'crafted_item'
  | 'opened_building_tab'
  | 'built_structure'
  | 'selected_building'
  | 'opened_markas_upgrade'
  | 'upgraded_building'
  | 'opened_map'
  | 'opened_journal'
  | 'tracked_quest'
  | 'progressed_quest'
  | 'used_consumable';

export type ContextualHintId =
  | 'first_inventory'
  | 'first_crafting'
  | 'first_vehicle'
  | 'first_npc'
  | 'first_workstation'
  | 'first_character_custom'
  | 'first_hud_editor';

export interface TutorialProgressState {
  version: 1;
  started: boolean;
  active: boolean;
  paused: boolean;
  completedAll: boolean;
  skippedAll: boolean;
  currentStepIndex: number;
  lastStepId: string | null;
  completedModules: TutorialModuleId[];
  skippedModules: TutorialModuleId[];
  replayedModules: TutorialModuleId[];
  replaySingleModuleId: TutorialModuleId | null;
  contextualEnabled: boolean;
  seenContextualHints: ContextualHintId[];
  chapterBreakPending: number | null;
  updatedAt: number;
}

// ============================================================================
// SURVIVOR PROGRESSION (LEVEL 1-50, PERK TREE), STAGE DEFENSE, BOSS, ENDING,
// BASE LIFE (GENERATOR/SLEEP/FARMING/BUFFS), CO-OP PING, LEADERBOARD & DAILY
// ============================================================================
export type SurvivorPerkBranch = 'Combat' | 'Survival' | 'Engineering';

export interface SurvivorPerkDef {
  id: string;
  name: string;
  branch: SurvivorPerkBranch;
  requiredLevel: number;
  description: string;
  icon: string;
}

export interface SurvivorProgressionState {
  level: number; // 1..50
  xp: number; // XP toward next level
  totalXp: number;
  perkPoints: number;
  unlockedPerks: string[];
  stageClearedLevel: number; // Highest Stage Defense Level cleared (0, 1, 2, 3...)
}

export interface PerkModifierSummary {
  meleeDamageMult: number;
  reloadSpeedMult: number;
  fireRateMult: number;
  critChanceBonus: number;
  critDamageBonus: number;
  healOnKill: number;
  staminaOnKill: number;
  extraCarryKg: number;
  healingPowerMult: number;
  flashlightRangeMult: number;
  stealthDetectionMult: number;
  staminaDrainMult: number;
  moveSpeedMult: number;
  harvestBonusQty: number;
  structureHpMult: number;
  cropGrowthMult: number;
  cropYieldBonus: number;
  generatorFuelMult: number;
  turretDamageMult: number;
}

export interface StageModeState {
  enabled: boolean;
  stageLevel: number; // 1, 2, 3, 4, 5...
  phase: 'prep' | 'combat' | 'stage_clear';
  prepSecondsLeft: number;
  zombiesTotal: number;
  zombiesRemaining: number;
  bossSpawned: boolean;
  totalStageKills: number;
  lastRewardText?: string | null;
}

export interface BossTelegraphZone {
  id: string;
  sourceZombieId: string;
  x: number;
  z: number;
  radius: number;
  kind: 'slam' | 'toxic_nova' | 'charge' | 'sonic_scream' | 'ambush_lunge' | 'acid_pool';
  elapsed: number;
  duration: number;
  damage: number;
}

export interface EvacuationState {
  status: 'idle' | 'holding' | 'evacuated';
  remainingSeconds: number;
  totalSeconds: number;
  towerX: number;
  towerZ: number;
  wavesSpawned: number;
  victoryAcknowledged: boolean;
  evacuatedAt?: number;
}

export interface BaseGeneratorState {
  x: number;
  z: number;
  fuel: number; // 0..100
  condition?: number; // 0..100 maintenance condition
  isRunning: boolean;
  powerRadius: number;
}

export interface ActiveFoodBuff {
  id: 'well_fed' | 'caffeine_boost' | 'iron_stomach';
  label: string;
  icon: string;
  remainingSeconds: number;
  maxSeconds: number;
  staminaRegenBonus: number;
  hpRegenPerSec: number;
  moveSpeedBonus: number;
  defenseBonus: number;
}

export type TacticalPingKind = 'help' | 'boss' | 'rally' | 'loot';

export interface WorldPingMarker {
  id: string;
  senderName: string;
  kind: TacticalPingKind;
  label: string;
  x: number;
  z: number;
  createdAt: number;
  durationMs: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  profession: string;
  survivorLevel: number;
  zombieKills: number;
  bossesDefeated: number;
  survivalDays: number;
  stageClearedLevel: number;
  evacuated?: boolean;
  updatedAt: number;
}

export interface DailyRewardState {
  streakDays: number; // 0..7
  lastClaimedDate: string | null; // YYYY-MM-DD
  totalClaimedCount: number;
}
