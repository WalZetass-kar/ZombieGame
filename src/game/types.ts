export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';

export type WeatherType = 'Cerah' | 'Mendung' | 'Hujan' | 'Kabut' | 'Badai';

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'AUTO';

export type PixelResolutionMode =
  | 'PIXEL_2D_RETRO' // 200p (16-bit Retro Pixel 2D)
  | 'PIXEL_2D_STD'   // 270p (Standar Pixel 2D Isometric - Default)
  | 'PIXEL_2D_HD'    // 360p (Tajam Pixel 2D HD)
  | 'NATIVE_HD';     // Native Smooth HD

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

export interface CharacterAppearance {
  gender: 'Pria' | 'Wanita';
  hairStyle: 'Pendek Rapi' | 'Cepak Taktis' | 'Ikal Tropis' | 'Kuncir Lapangan';
  hairColor: string;
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
  accessory: 'Tanpa Aksesori' | 'Topi Rimba' | 'Masker Medis' | 'Slayer Merah' | 'Kacamata Taktis';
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
  | 'Walking'
  | 'Running'
  | 'Sprinting'
  | 'Crouching'
  | 'Crouch walking'
  | 'Attacking'
  | 'Shooting'
  | 'Reloading'
  | 'Taking damage'
  | 'Falling'
  | 'Death'
  | 'Looting'
  | 'Opening door'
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
    hunger?: number;
    thirst?: number;
    fatigue?: number;
    stress?: number;
    pain?: number;
    infection?: number;
    stopBleeding?: boolean;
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
}

export interface InventoryItemInstance {
  id: string;
  itemCode: string;
  quantity: number;
  slotIndex: number;
  durability: number;
  isEquipped: boolean;
  equippedSlot?: EquipmentSlotType;
  ammoLoaded?: number;
  freshness?: number; // 0..100%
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

export interface WorldBuilding {
  id: string;
  name: string;
  zone: IndonesianZoneType;
  district?: DistrictId;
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
    | 'spike_trap'
    | 'watchtower'
    | 'alarm'
    | 'defensive_lighting';
  name: string;
  x: number;
  z: number;
  health: number;
  maxHealth: number;
  builderName: string;
  materialTier?: UpgradeMaterialTier;
  upgradeLevel?: number;
  damageResistance?: number; // 0..0.75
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

export interface VehicleInstance {
  id: string;
  type: 'motor' | 'mobil' | 'pickup' | 'van' | 'truk';
  name: string;
  x: number;
  z: number;
  rotation: number;
  speed: number;
  maxSpeed: number;
  fuel: number; // 0..100
  battery: number; // 0..100
  engineHealth: number; // 0..100
  tireCondition: number; // 0..100
  isLocked: boolean;
  alarmActive?: boolean;
  color: string;
  driverId: string | null;
  trunkItems: InventoryItemInstance[];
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

export interface CraftingRecipeDefinition {
  code: string;
  name: string;
  category: 'Survival' | 'Medis' | 'Senjata' | 'Konstruksi' | 'Masakan';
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

export interface RemotePlayerState {
  id: string;
  username: string;
  role?: CoopPlayerRole;
  x: number;
  z: number;
  rotation: number;
  animState: PlayerAnimationState;
  health: number;
  equippedItemCode: string;
  shirtColor: string;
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
export type QuestType = 'main' | 'side';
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
  | 'talk_npc'
  | 'activate_radio'
  | 'activate_generator'
  | 'build_structure'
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
  items: { itemCode: string; quantity: number }[];
}

export interface QuestDefinition {
  id: string;
  code: string;
  chapterNumber?: number;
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

export interface DynamicWorldEvent {
  id: string;
  code: string;
  title: string;
  description: string;
  district: DistrictId;
  x: number;
  z: number;
  type:
    | 'zombie_horde'
    | 'vehicle_alarm'
    | 'radio_signal'
    | 'npc_distress'
    | 'building_fire'
    | 'supply_cache'
    | 'safehouse_siege';
  active: boolean;
  resolved: boolean;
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

export type NPCAIState = 'Idle' | 'Patrolling' | 'Talking' | 'Combat' | 'Fleeing';

export interface NPCDialogueChoice {
  id: string;
  label: string;
  responseText: string;
  action?: 'accept_quest' | 'complete_quest' | 'open_trade' | 'heal_player' | 'give_intel';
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
}
