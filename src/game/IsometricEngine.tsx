import React, { useEffect, useRef } from 'react';
import { evaluateAchievements } from './achievementsData';
import {
  applyAimAssistAngle,
  CombatHitResult,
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
  DIFFICULTY_CONFIGS,
  stepDownedBleedout,
  triggerPlayerDownOrDeath,
} from './deathRevival';
import { INDONESIAN_ITEMS } from './itemsData';
import { stepNPCSystem } from './npcSystem';
import {
  createAnimationControllerState,
  mapPlayerLegacyAnimState,
  resolveLocomotionState,
  stepAnimationController,
} from './animationController';
import { PixelParticlePool } from './particlePool';
import {
  FloatingCombatText2D,
  getEffectiveRenderZoom,
  isoPixelToWorld,
  renderPixel2DWorld,
} from './pixel2dRenderer';
import { evaluateQuestAction, rotateDailyChallenges } from './questsData';
import {
  addMaterialToInventory,
  appendSurvivalLog,
  applySkillGain,
  applyZombieBuildingDamage,
  calculateInventoryWeight,
  calculatePixelBufferDimensions,
  calculatePlayerMovementSpeed,
  checkBuildingCollision,
  clamp,
  detectActiveMarkasRoom,
  detectActiveMarkasRoomId,
  getChunkCoords,
  getCompassDirection8,
  isPlayerSheltered,
  rollRandomScavengeMaterials,
  spawnSiegeZombieWave,
  stepCharacterAttributes,
  stepZombieAI,
  validateStructurePlacement,
} from './rules';
import { computeSpatialAudio, MusicIntensity, soundEngine } from './sound';
import { getSpriteAtlasMode } from './spriteAtlasLoader';
import {
  AchievementDefinition,
  ActiveFoodBuff,
  ActiveTimedActivity,
  AttackSwingEffect,
  AutoAimMode,
  BaseGeneratorState,
  BaseSiegeState,
  BossEventState,
  BossTelegraphZone,
  BuildingPlacementPreview,
  CharacterAppearance,
  CharacterAttributes,
  CharacterSkills,
  ChunkDeltaRecord,
  ChunkProceduralProp,
  CompassDirection8,
  CraftingWorkbenchState,
  DailyRewardState,
  DeathDropMarker,
  DynamicWorldEvent,
  EvacuationState,
  FallingTreeEffect,
  FarmingPlotState,
  GameDifficulty,
  GameModeType,
  GameShellState,
  GraphicsPreset,
  GroundDecal2D,
  HudSettings,
  ImpactFlash2D,
  InventoryItemInstance,
  LootNotification,
  MarkasRoomId,
  MarkasRoomType,
  NPCInstance,
  OutbreakPhaseState,
  PerkModifierSummary,
  PixelResolutionMode,
  PlayerAnimationState,
  PlayerStatistics,
  PlayerStructure,
  PlayerVitalLifecycle,
  Projectile2D,
  QuestDefinition,
  QuestObjectiveTrigger,
  QuickSlotBinding,
  RemotePlayerState,
  SkillNotificationEvent,
  StageModeState,
  StorageContainerState,
  SurvivalLogCategory,
  SurvivalLogEntry,
  SurvivorProgressionState,
  TargetPriorityMode,
  ThrownExplosionEffect,
  TireTrackMark,
  ToastLevel,
  ToastNotification,
  TutorialActionEvent,
  VehicleInstance,
  VehicleSurfaceType,
  WeatherType,
  WorldBuilding,
  WorldConfiguration,
  WorldContainer,
  WorldLocationId,
  WorldPingMarker,
  WorldResourceNode,
  ZombieInstance,
} from './types';
import {
  BASE_BED_POS,
  GENERATOR_POS,
  computeActiveBuffBonuses,
  purifyDirtyWaterFromInventory,
  stepActiveFoodBuffs,
  stepBaseGenerator,
  stepFarmingPlots,
} from './baseLifeSystem';
import {
  EVAC_TOWER_POS,
  createInitialBossEventState,
  recordBossDefeat,
  spawnEvacuationHordeWave,
  stepBossAbilities,
  stepBossEventScheduler,
  stepEvacuationHoldout,
} from './bossAndEndingSystem';
import {
  stepBaseDefenseStructures,
  stepBaseRaidScheduler,
  stepOutbreakPhase,
} from './baseRaidSystem';
import {
  createInitialCraftingWorkbenchState,
  stepCraftingQueue,
} from './craftingSystem';
import {
  computePerkModifiers,
  createInitialSurvivorProgression,
  getStageLevelSpec,
  getXpForZombieArchetype,
  grantSurvivorXp,
  spawnStageWaveZombies,
} from './progressionSystem';
import { getCampaignLevelSpec } from './campaignShopSystem';
import {
  appendVehicleTireTracks,
  applyVehicleDamage,
  calculateVehicleEffectiveSpeed,
  canDriveVehicle,
  getVehicleSpec,
  stepTireTracks,
  stepVehiclePhysics,
  toggleVehicleEngine,
  toggleVehicleHeadlights,
} from './vehicleSystem';
import {
  WORLD_BOUND_MAX,
  WORLD_BOUND_MIN,
  WORLD_LOCATIONS,
  isPointInFarmlandField,
  isPointOnDirtPath,
  getLocationAt,
  harvestResourceNode,
  isNearWaterSource,
  isPointInWater,
  wrapWorldCoordinate,
} from './worldEnvironment';
import { spawnRandomWorldEvent, stepWorldEvents } from './worldEvents';
import { generateChunkLootContainer } from './worldGen';
import {
  DEFAULT_WORLD_SEED,
  recordChunkDelta,
  syncActiveWorldChunks,
} from './openWorldChunks';
import { getWorldGameplayModifiers } from './worldSaveManager';

export interface SimulationSharedState {
  gameState: GameShellState;
  difficulty: GameDifficulty;
  playerX: number;
  playerZ: number;
  playerRotation: number;
  compassDir: CompassDirection8;
  animState: PlayerAnimationState;
  flashlightOn: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  drivingVehicleId: string | null;
  cameraZoom: number;
  timeOfDay: number; // 0..24
  dayCount: number;
  weather: WeatherType;
  graphicsPreset: GraphicsPreset;
  pixelResolutionMode: PixelResolutionMode;
  appearance: CharacterAppearance;
  attributes: CharacterAttributes;
  skills: CharacterSkills;
  skillNotifications: SkillNotificationEvent[];
  survivalLog: SurvivalLogEntry[];
  toasts: ToastNotification[];
  quests: QuestDefinition[];
  dynamicEvents: DynamicWorldEvent[];
  npcs: NPCInstance[];
  reputation: number;
  npcRescuedCount: number;
  currency: number;
  inventory: InventoryItemInstance[];
  personalStorage: StorageContainerState;
  sharedStorage: StorageContainerState;
  vitalLifecycle: PlayerVitalLifecycle;
  deathDropMarkers: DeathDropMarker[];
  squadWiped: boolean;
  statistics: PlayerStatistics;
  achievements: AchievementDefinition[];
  buildings: WorldBuilding[];
  containers: WorldContainer[];
  structures: PlayerStructure[];
  farmingPlots: FarmingPlotState[];
  vehicles: VehicleInstance[];
  zombies: ZombieInstance[];
  remotePlayers: Record<string, RemotePlayerState>;
  discoveredChunks: Set<string>;
  survivalSeconds: number;
  zombieKills: number;
  itemsLootedCount: number;
  nearbyContainerId: string | null;
  nearbyVehicleId: string | null;
  nearbyBuildingDoorId: string | null;
  nearbyNpcId: string | null;
  nearbyDeathBagId: string | null;
  nearbyDownedPlayerId: string | null;
  interactionPrompt: string | null;
  activeMarkasRoom?: MarkasRoomType | null;
  activeMarkasRoomId?: MarkasRoomId | null;
  selectedBuildingId?: string | null;
  pendingBuildPlacement?: BuildingPlacementPreview | null;
  outbreakState?: OutbreakPhaseState;
  baseSiegeState?: BaseSiegeState;
  mobileInput: { dx: number; dz: number; sprinting: boolean };
  isTouchDevice?: boolean;
  joystickSensitivity?: number;
  cameraSensitivity?: number;
  autoTargetAssist?: boolean;
  autoAimMode?: AutoAimMode;
  targetLockEnabled?: boolean;
  aimSensitivity?: number;
  targetPriority?: TargetPriorityMode;
  lockedTargetZombieId?: string | null;
  autoAimTargetZombieId?: string | null;
  attackCooldownRatio?: number;
  dodgeCooldownRatio?: number;
  isDodging?: boolean;
  isAiming?: boolean;
  resourceNodes?: WorldResourceNode[];
  nearbyResourceNodeId?: string | null;
  nearWaterLabel?: string | null;
  currentLocationId?: WorldLocationId;
  currentLocationName?: string;
  visitedLocations?: string[];
  quickSlots?: QuickSlotBinding[];
  hudSettings?: HudSettings;
  isEditingHud?: boolean;
  animProgress?: number;
  lootNotifications?: LootNotification[];
  quickSlotCooldowns?: Record<number, number>;
  nearbyThreatCount?: number;
  cameraView?: {
    camX: number;
    camZ: number;
    zoom: number;
    bufferW: number;
    bufferH: number;
  };
  tutorialFocusWorld?: { x: number; z: number } | null;
  tutorialSpotlightWorld?: { x: number; z: number; label?: string } | null;
  progression?: SurvivorProgressionState;
  perkModifiers?: PerkModifierSummary;
  stageMode?: StageModeState;
  activeBossId?: string | null;
  bossTelegraphs?: BossTelegraphZone[];
  evacuation?: EvacuationState;
  baseGenerator?: BaseGeneratorState;
  activeFoodBuffs?: ActiveFoodBuff[];
  worldPings?: WorldPingMarker[];
  dailyReward?: DailyRewardState;
  baseUpgradeEffectTimer?: number;
  worldSeed?: number;
  gameMode?: GameModeType;
  worldConfig?: WorldConfiguration;
  activeWorldId?: string;
  loadedChunkKeys?: string[];
  chunkDeltas?: Record<string, ChunkDeltaRecord>;
  chunkProps?: ChunkProceduralProp[];
  fallingTrees?: FallingTreeEffect[];
  activeTimedActivity?: ActiveTimedActivity | null;
  craftingWorkbench?: CraftingWorkbenchState;
  tireTracks?: TireTrackMark[];
  bossEventState?: BossEventState;
  flashlightBattery?: number;
  campaignLevel?: number;
  campaignKills?: number;
  campaignBossSpawned?: boolean;
  campaignBossDefeated?: boolean;
  metaUpgradeBonuses?: {
    maxHpBonus: number;
    carryKgBonus: number;
    damageMult: number;
    speedMult: number;
    staminaRegenBonus: number;
  };
}

export function awardSurvivorXpToSim(
  sim: SimulationSharedState,
  amount: number,
  reason?: string
): { leveledUp: boolean; newLevel: number } {
  const cur = sim.progression || createInitialSurvivorProgression();
  const res = grantSurvivorXp(cur, amount);
  sim.progression = res.next;
  sim.perkModifiers = computePerkModifiers(res.next.unlockedPerks);
  if (res.leveledUp) {
    soundEngine.playSkillLevelUp(true);
    pushToast(
      sim,
      `LEVEL UP! Survivor Lv.${res.newLevel} (+${res.levelsGained} Poin Perk)`,
      'success'
    );
    recordSurvivalLog(
      sim,
      `Naik ke Survivor Level ${res.newLevel}${reason ? ` (${reason})` : ''}! Buka Perk Tree di menu.`,
      'skill'
    );
  }
  return { leveledUp: res.leveledUp, newLevel: res.newLevel };
}

export function pushLootNotification(
  sim: SimulationSharedState,
  itemCode: string | undefined,
  label: string,
  quantity: number
): void {
  const now = Date.now();
  const def = itemCode ? INDONESIAN_ITEMS[itemCode] : undefined;
  const entry: LootNotification = {
    id: `loot_${now}_${Math.random().toString(36).slice(2, 6)}`,
    itemCode,
    icon: def?.icon || '📦',
    label: label || def?.name || 'Item',
    quantity,
    rarity: def?.rarity || 'Common',
    createdAt: now,
    durationMs: 3400,
  };
  const active = (sim.lootNotifications || []).filter((n) => now - n.createdAt < n.durationMs);
  sim.lootNotifications = [entry, ...active].slice(0, 5);
}

export function pushToast(
  sim: SimulationSharedState,
  text: string,
  level: ToastLevel = 'info'
): void {
  const durationMs =
    level === 'critical' ? 5200 : level === 'warning' ? 3800 : level === 'success' ? 3000 : 2400;
  const now = Date.now();
  const next: ToastNotification = {
    id: `toast_${now}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    level,
    durationMs,
    createdAt: now,
  };
  const active = (sim.toasts || []).filter((t) => now - t.createdAt < t.durationMs);
  // Prevent identical toast spam within 1.2s
  if (active.some((t) => t.text === text && now - t.createdAt < 1200)) return;
  sim.toasts = [next, ...active].slice(0, 4);
}

export function checkAndUnlockAchievements(sim: SimulationSharedState): void {
  if (!sim.achievements || !sim.statistics) return;
  const { updatedAchievements, newlyUnlocked } = evaluateAchievements(
    sim.statistics,
    sim.achievements
  );
  if (newlyUnlocked.length === 0) return;
  sim.achievements = updatedAchievements;
  for (const ach of newlyUnlocked) {
    sim.currency = (sim.currency || 0) + ach.rewardCurrency;
    if (ach.rewardItemCode && ach.rewardItemQty) {
      sim.inventory = addMaterialToInventory(sim.inventory, ach.rewardItemCode, ach.rewardItemQty);
    }
    if (ach.rewardSkill && ach.rewardSkillXp) {
      triggerCharacterSkillGain(sim, ach.rewardSkill, ach.rewardSkillXp, ach.title);
    }
    soundEngine.playSkillLevelUp(true);
    pushToast(sim, `Achievement: ${ach.title} (+${ach.rewardCurrency} KPN)`, 'success');
    recordSurvivalLog(sim, `Achievement Unlocked: ${ach.title} (+${ach.rewardCurrency} KPN)`, 'achievement');
  }
}

export function recordSurvivalLog(
  sim: SimulationSharedState,
  text: string,
  category: SurvivalLogCategory
): void {
  sim.survivalLog = appendSurvivalLog(
    sim.survivalLog || [],
    text,
    category,
    sim.timeOfDay,
    sim.dayCount
  );
}

export function triggerCharacterSkillGain(
  sim: SimulationSharedState,
  skillName: keyof CharacterSkills,
  delta: number,
  actionLabel: string
): SkillNotificationEvent {
  const { updatedSkills, event } = applySkillGain(sim.skills, skillName, delta, actionLabel);
  sim.skills = updatedSkills;
  sim.skillNotifications = [event, ...(sim.skillNotifications || [])].slice(0, 6);
  soundEngine.playSkillLevelUp(event.isWholeLevelUp);
  if (event.isWholeLevelUp) {
    recordSurvivalLog(
      sim,
      `Level Up Skill ${skillName} mencapai LVL ${Math.floor(event.newValue)} (${actionLabel})`,
      'skill'
    );
  }
  return event;
}

export function triggerQuestAction(
  sim: SimulationSharedState,
  trigger: QuestObjectiveTrigger,
  targetKey: string,
  amount = 1
): void {
  if (!sim.quests || sim.quests.length === 0) return;
  const res = evaluateQuestAction(sim.quests, trigger, targetKey, amount);
  if (res.progressedTitles.length === 0 && res.completedQuests.length === 0) return;
  sim.quests = res.updatedQuests;

  for (const title of res.progressedTitles) {
    recordSurvivalLog(sim, `Progres Misi Diperbarui: ${title}`, 'quest');
  }

  for (const q of res.completedQuests) {
    const kpnReward = q.reward.currency ?? (q.type === 'main' ? 50 : q.type === 'daily' ? 40 : 30);
    sim.currency = (sim.currency || 0) + kpnReward;
    recordSurvivalLog(sim, `Quest Complete: ${q.title} (+${kpnReward} KPN)`, 'quest');
    pushToast(sim, `Quest Complete (+${kpnReward} KPN)`, 'success');
    soundEngine.playSkillLevelUp(true);
    sim.reputation = (sim.reputation || 50) + q.reward.reputationDelta;
    triggerCharacterSkillGain(
      sim,
      q.reward.xpSkill,
      q.reward.xpAmount,
      `Reward ${q.code}`
    );
    for (const rewardItem of q.reward.items) {
      const existing = sim.inventory.find((i) => i.itemCode === rewardItem.itemCode);
      if (existing) {
        existing.quantity += rewardItem.quantity;
      } else {
        sim.inventory.push({
          id: `reward_${q.id}_${rewardItem.itemCode}_${Date.now()}`,
          itemCode: rewardItem.itemCode,
          quantity: rewardItem.quantity,
          slotIndex: sim.inventory.length,
          durability: 100,
          isEquipped: false,
        });
      }
    }
  }
}

interface IsometricEngineProps {
  simRef: React.MutableRefObject<SimulationSharedState>;
  onHudTick: () => void;
  onOpenContainer: (containerId: string) => void;
  onOpenNpc?: (npcId: string) => void;
  onOpenVehicle?: (vehicleId: string) => void;
  onOpenMarkasUpgrade?: (room: MarkasRoomType) => void;
  onOpenWorkshopCraft?: () => void;
  onCampaignLevelCleared?: (level: number) => void;
  onRecoverDeathBag?: (bagId: string) => void;
  onReviveTeammate?: (playerId: string) => void;
  onPlayerDowned?: (bleedoutSeconds: number) => void;
  onPlayerDied?: () => void;
  onGameOver: () => void;
  onTutorialAction?: (action: TutorialActionEvent) => void;
  onSleepAtBase?: () => void;
  onToggleGenerator?: () => void;
  onInteractFarmPlot?: (plotId: string) => void;
  onStartEvacuation?: () => void;
  onEvacuationVictory?: () => void;
  onStageCleared?: (stageLevel: number) => void;
  onConfirmBuildPlacement?: (preview: BuildingPlacementPreview) => void;
  onCancelBuildPlacement?: () => void;
  onBroadcastWorldSync?: (payload: {
    timeOfDay: number;
    dayCount: number;
    weather: WeatherType;
    stageLevel?: number;
    zombies: Array<{
      id: string;
      archetype: string;
      x: number;
      z: number;
      health: number;
      maxHealth: number;
      state: string;
      bossName?: string;
      bossPhase?: 1 | 2 | 3;
    }>;
  }) => void;
  onBroadcastMove?: (payload: {
    x: number;
    z: number;
    rotation: number;
    animState: PlayerAnimationState;
    health: number;
    equippedItemCode: string;
    vitalStatus?: 'alive' | 'downed' | 'dead';
    bleedoutSeconds?: number;
  }) => void;
  actionTriggerRef: React.MutableRefObject<{
    attack: boolean;
    attackHeld?: boolean;
    interact: boolean;
    toggleFlashlight: boolean;
    reload: boolean;
    dodge?: boolean;
    toggleLockTarget?: boolean;
    zoomDelta?: number;
    throwItemCode?: string | null;
  }>;
}

export const IsometricEngine: React.FC<IsometricEngineProps> = ({
  simRef,
  onHudTick,
  onOpenContainer,
  onOpenNpc,
  onOpenVehicle,
  onOpenMarkasUpgrade,
  onOpenWorkshopCraft,
  onCampaignLevelCleared,
  onRecoverDeathBag,
  onReviveTeammate,
  onPlayerDowned,
  onPlayerDied,
  onGameOver,
  onTutorialAction,
  onSleepAtBase,
  onToggleGenerator,
  onInteractFarmPlot,
  onStartEvacuation,
  onEvacuationVictory,
  onStageCleared,
  onConfirmBuildPlacement,
  onCancelBuildPlacement,
  onBroadcastWorldSync,
  onBroadcastMove,
  actionTriggerRef,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const callbacksRef = useRef({
    onHudTick,
    onOpenContainer,
    onOpenNpc,
    onOpenVehicle,
    onOpenMarkasUpgrade,
    onOpenWorkshopCraft,
    onCampaignLevelCleared,
    onRecoverDeathBag,
    onReviveTeammate,
    onPlayerDowned,
    onPlayerDied,
    onGameOver,
    onTutorialAction,
    onSleepAtBase,
    onToggleGenerator,
    onInteractFarmPlot,
    onStartEvacuation,
    onEvacuationVictory,
    onStageCleared,
    onConfirmBuildPlacement,
    onCancelBuildPlacement,
    onBroadcastWorldSync,
    onBroadcastMove,
  });
  callbacksRef.current = {
    onHudTick,
    onOpenContainer,
    onOpenNpc,
    onOpenVehicle,
    onOpenMarkasUpgrade,
    onOpenWorkshopCraft,
    onCampaignLevelCleared,
    onRecoverDeathBag,
    onReviveTeammate,
    onPlayerDowned,
    onPlayerDied,
    onGameOver,
    onTutorialAction,
    onSleepAtBase,
    onToggleGenerator,
    onInteractFarmPlot,
    onStartEvacuation,
    onEvacuationVictory,
    onStageCleared,
    onConfirmBuildPlacement,
    onCancelBuildPlacement,
    onBroadcastWorldSync,
    onBroadcastMove,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialW = container.clientWidth || window.innerWidth;
    const initialH = container.clientHeight || window.innerHeight;
    let currentPixelMode: PixelResolutionMode =
      simRef.current.pixelResolutionMode || 'PIXEL_32BIT';
    let currentArtStyle = getSpriteAtlasMode();
    const initialBuffer = calculatePixelBufferDimensions(initialW, initialH, currentPixelMode);
    let currentBufferW = initialBuffer.bufferWidth;
    let currentBufferH = initialBuffer.bufferHeight;

    // Pure 2D Isometric 32-Bit / Multi-Style / Pixel Art Canvas
    const pixel2dCanvas = document.createElement('canvas');
    pixel2dCanvas.width = currentBufferW;
    pixel2dCanvas.height = currentBufferH;
    pixel2dCanvas.dataset.testid = 'pixel-2d-canvas';
    pixel2dCanvas.dataset.pixelMode = currentPixelMode;
    pixel2dCanvas.dataset.artStyle = currentArtStyle;
    pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
    pixel2dCanvas.style.width = '100%';
    pixel2dCanvas.style.height = '100%';
    pixel2dCanvas.style.display = 'block';
    pixel2dCanvas.style.imageRendering = initialBuffer.isPixel2D ? 'pixelated' : 'auto';
    container.innerHTML = '';
    container.appendChild(pixel2dCanvas);

    const ctx = pixel2dCanvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const canvasCtx: CanvasRenderingContext2D = ctx;
    canvasCtx.imageSmoothingEnabled = !initialBuffer.isPixel2D;

    // Zero-GC Fixed-Capacity Particle Pool + Structured Player Animation Controller
    const particlePool = new PixelParticlePool(240);
    const playerAnimCtrl = createAnimationControllerState('Idle', simRef.current.compassDir || 'S');
    const floatingTexts: FloatingCombatText2D[] = [];
    const swingEffects: AttackSwingEffect[] = [];
    let projectiles: Projectile2D[] = [];
    const explosions: ThrownExplosionEffect[] = [];
    const groundDecals: GroundDecal2D[] = [];
    const impactFlashes: ImpactFlash2D[] = [];
    const MAX_GROUND_DECALS = 64;
    const MAX_IMPACT_FLASHES = 36;
    let waterDrinkCooldown = 0;
    const securedRegions = new Set<string>();

    function spawnGroundDecal(
      x: number,
      z: number,
      kind: GroundDecal2D['kind'],
      radius = 0.45,
      maxLife = 24
    ): void {
      if (groundDecals.length >= MAX_GROUND_DECALS) {
        groundDecals.shift();
      }
      groundDecals.push({
        x,
        z,
        kind,
        radius,
        seed: (Math.abs(Math.round(x * 31 + z * 17)) + frameCounter) & 255,
        life: maxLife,
        maxLife,
      });
    }

    function spawnImpactFlash(
      x: number,
      y: number,
      z: number,
      color: string,
      size: number,
      kind: ImpactFlash2D['kind'],
      duration = 0.14
    ): void {
      if (impactFlashes.length >= MAX_IMPACT_FLASHES) {
        impactFlashes.shift();
      }
      impactFlashes.push({ x, y, z, color, size, kind, life: duration, maxLife: duration });
    }

    // Rolling real-time performance telemetry exposed on window.__AFTERFALL_PERF__
    let perfFrameAccumMs = 0;
    let perfSimAccumMs = 0;
    let perfRenderAccumMs = 0;
    let perfFrameCount = 0;
    let perfWindowStart = performance.now();
    let prevPlayerHealth = simRef.current.attributes.health;
    let camVelX = 0;
    let camVelZ = 0;
    let prevPlayerXForCam = simRef.current.playerX;
    let prevPlayerZForCam = simRef.current.playerZ;

    function spawnPixelBurst(
      x: number,
      y: number,
      z: number,
      color: string,
      count: number
    ): void {
      particlePool.spawnBurst(x, y, z, color, count);
    }

    function spawnFloatingText(x: number, y: number, z: number, text: string, color: string): void {
      floatingTexts.push({ x, y, z, text, color, life: 0.8 });
      if (floatingTexts.length > 26) {
        floatingTexts.shift();
      }
    }

    // Input Tracking
    const keysHeld = new Set<string>();
    let pointerWorldX = simRef.current.playerX;
    let pointerWorldZ = simRef.current.playerZ + 2;
    let camX = simRef.current.playerX;
    let camZ = simRef.current.playerZ;
    let smoothZoom = simRef.current.cameraZoom || 1.18;
    let lastMouseAimAt = 0;
    let mouseAttackHeld = false;
    let pinchPrevDist: number | null = null;

    const isTextInputFocused = () => {
      const el = document.activeElement;
      return (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTextInputFocused()) return;
      const sim = simRef.current;
      if (sim.isEditingHud) {
        keysHeld.clear();
        return;
      }
      keysHeld.add(e.code);

      if (sim.gameState !== 'playing') return;

      if (e.code === 'KeyC') {
        sim.isCrouching = !sim.isCrouching;
      } else if (e.code === 'Escape' && sim.pendingBuildPlacement) {
        e.preventDefault();
        sim.pendingBuildPlacement = null;
        callbacksRef.current.onCancelBuildPlacement?.();
        return;
      } else if (e.code === 'Enter' && sim.pendingBuildPlacement) {
        e.preventDefault();
        if (sim.pendingBuildPlacement.isValid) {
          callbacksRef.current.onConfirmBuildPlacement?.(sim.pendingBuildPlacement);
        } else {
          spawnFloatingText(
            sim.pendingBuildPlacement.x,
            1.4,
            sim.pendingBuildPlacement.z,
            sim.pendingBuildPlacement.invalidReason || 'Lokasi terhalang!',
            '#ef4444'
          );
        }
        return;
      } else if (e.code === 'KeyF') {
        actionTriggerRef.current.toggleFlashlight = true;
      } else if (e.code === 'KeyE') {
        if (sim.pendingBuildPlacement) {
          e.preventDefault();
          if (sim.pendingBuildPlacement.isValid) {
            callbacksRef.current.onConfirmBuildPlacement?.(sim.pendingBuildPlacement);
          } else {
            spawnFloatingText(
              sim.pendingBuildPlacement.x,
              1.4,
              sim.pendingBuildPlacement.z,
              sim.pendingBuildPlacement.invalidReason || 'Lokasi terhalang!',
              '#ef4444'
            );
          }
          return;
        }
        actionTriggerRef.current.interact = true;
      } else if (e.code === 'KeyR') {
        actionTriggerRef.current.reload = true;
      } else if (e.code === 'KeyQ') {
        actionTriggerRef.current.dodge = true;
      } else if (e.code === 'KeyT') {
        actionTriggerRef.current.toggleLockTarget = true;
      } else if (e.code === 'KeyG') {
        sim.lockedTargetZombieId = null;
        sim.isAiming = false;
        soundEngine.playButtonClick();
      } else if (e.code === 'KeyH' && sim.drivingVehicleId) {
        const vIdx = sim.vehicles.findIndex((v) => v.id === sim.drivingVehicleId);
        if (vIdx >= 0 && (sim.vehicles[vIdx].hornCooldown || 0) <= 0) {
          sim.vehicles[vIdx].hornCooldown = 1.4;
          soundEngine.playVehicleHorn();
          emitSoundWave(sim.vehicles[vIdx].x, sim.vehicles[vIdx].z, 34, sim.weather);
          spawnFloatingText(sim.vehicles[vIdx].x, 1.8, sim.vehicles[vIdx].z, 'BEEP! BEEP!', '#fde047');
        }
      } else if (e.code === 'KeyK' && sim.drivingVehicleId) {
        const vIdx = sim.vehicles.findIndex((v) => v.id === sim.drivingVehicleId);
        if (vIdx >= 0) {
          const res = toggleVehicleEngine(sim.vehicles[vIdx]);
          sim.vehicles[vIdx] = res.updatedVehicle;
          if (res.updatedVehicle.engineOn) soundEngine.playVehicleStart();
          pushToast(sim, res.message, 'info');
          callbacksRef.current.onHudTick();
        }
      } else if (e.code === 'KeyL' && sim.drivingVehicleId) {
        const vIdx = sim.vehicles.findIndex((v) => v.id === sim.drivingVehicleId);
        if (vIdx >= 0) {
          sim.vehicles[vIdx] = toggleVehicleHeadlights(sim.vehicles[vIdx]);
          soundEngine.playButtonClick();
          pushToast(
            sim,
            `Lampu Depan ${sim.vehicles[vIdx].headlightsOn !== false ? 'NYALA' : 'MATI'}`,
            'info'
          );
          callbacksRef.current.onHudTick();
        }
      } else if (e.code === 'KeyG' && (sim.drivingVehicleId || sim.nearbyVehicleId)) {
        const targetVehId = sim.drivingVehicleId || sim.nearbyVehicleId;
        if (targetVehId && callbacksRef.current.onOpenVehicle) {
          soundEngine.playButtonClick();
          callbacksRef.current.onOpenVehicle(targetVehId);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        actionTriggerRef.current.attack = true;
        actionTriggerRef.current.attackHeld = true;
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        const maxZ =
          sim.pixelResolutionMode === 'PIXEL_32BIT' ||
          sim.pixelResolutionMode === 'PIXEL_32BIT_WATERCOLOR' ||
          sim.pixelResolutionMode === 'PIXEL_2D_HD' ||
          sim.pixelResolutionMode === 'NATIVE_HD'
            ? 2.85
            : 2.15;
        sim.cameraZoom = clamp((sim.cameraZoom || 1.18) - 0.14, 0.62, maxZ);
        callbacksRef.current.onTutorialAction?.('camera_zoomed');
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        const maxZ =
          sim.pixelResolutionMode === 'PIXEL_32BIT' ||
          sim.pixelResolutionMode === 'PIXEL_32BIT_WATERCOLOR' ||
          sim.pixelResolutionMode === 'PIXEL_2D_HD' ||
          sim.pixelResolutionMode === 'NATIVE_HD'
            ? 2.85
            : 2.15;
        sim.cameraZoom = clamp((sim.cameraZoom || 1.18) + 0.14, 0.62, maxZ);
        callbacksRef.current.onTutorialAction?.('camera_zoomed');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
      if (e.code === 'Space') {
        actionTriggerRef.current.attackHeld = false;
      }
    };

    const handleBlur = () => {
      keysHeld.clear();
      mouseAttackHeld = false;
      actionTriggerRef.current.attackHeld = false;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = pixel2dCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = ((e.clientX - rect.left) / rect.width) * currentBufferW;
      const py = ((e.clientY - rect.top) / rect.height) * currentBufferH;
      const effZoom = getEffectiveRenderZoom(smoothZoom, currentBufferH, currentPixelMode);
      const worldPt = isoPixelToWorld(
        px,
        py,
        camX,
        camZ,
        currentBufferW,
        currentBufferH,
        effZoom
      );
      pointerWorldX = worldPt.wx;
      pointerWorldZ = worldPt.wz;
      lastMouseAimAt = performance.now();

      if (
        simRef.current.gameState === 'playing' &&
        !simRef.current.drivingVehicleId &&
        keysHeld.size === 0
      ) {
        const aimAngle = Math.atan2(
          pointerWorldX - simRef.current.playerX,
          pointerWorldZ - simRef.current.playerZ
        );
        simRef.current.playerRotation = aimAngle;
        simRef.current.compassDir = getCompassDirection8(aimAngle);
      }

      // Live snap & validate base building placement preview under cursor
      const activePreview = simRef.current.pendingBuildPlacement;
      if (activePreview && simRef.current.gameState === 'playing') {
        const snapX = Math.round(pointerWorldX * 2) / 2;
        const snapZ = Math.round(pointerWorldZ * 2) / 2;
        const check = validateStructurePlacement({
          x: snapX,
          z: snapZ,
          playerX: simRef.current.playerX,
          playerZ: simRef.current.playerZ,
          buildings: simRef.current.buildings,
          structures: simRef.current.structures,
          vehicles: simRef.current.vehicles,
        });
        activePreview.x = snapX;
        activePreview.z = snapZ;
        activePreview.isValid = check.valid;
        activePreview.invalidReason = check.reason;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (simRef.current.gameState !== 'playing' || simRef.current.isEditingHud) return;
      if (e.button === 2 && simRef.current.pendingBuildPlacement) {
        e.preventDefault();
        simRef.current.pendingBuildPlacement = null;
        callbacksRef.current.onCancelBuildPlacement?.();
        return;
      }
      if (e.pointerType === 'touch') {
        // Touch devices inspect buildings on tap without misfiring attacks (dedicated Attack button handles combat)
        const rect = pixel2dCanvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const px = ((e.clientX - rect.left) / rect.width) * currentBufferW;
          const py = ((e.clientY - rect.top) / rect.height) * currentBufferH;
          const effZoom = getEffectiveRenderZoom(smoothZoom, currentBufferH, currentPixelMode);
          const pt = isoPixelToWorld(px, py, camX, camZ, currentBufferW, currentBufferH, effZoom);
          const sim = simRef.current;
          const tappedBuilding = sim.buildings.find(
            (b) =>
              Math.abs(pt.wx - b.x) <= b.width / 2 + 0.45 &&
              Math.abs(pt.wz - b.z) <= b.depth / 2 + 0.45
          );
          if (tappedBuilding) {
            sim.selectedBuildingId =
              sim.selectedBuildingId === tappedBuilding.id ? null : tappedBuilding.id;
            if (sim.selectedBuildingId) {
              callbacksRef.current.onTutorialAction?.('selected_building');
            }
            callbacksRef.current.onHudTick();
          }
        }
        return;
      }

      if (e.button === 0) {
        handlePointerMove(e);
        const sim = simRef.current;
        if (sim.pendingBuildPlacement) {
          if (sim.pendingBuildPlacement.isValid) {
            callbacksRef.current.onConfirmBuildPlacement?.(sim.pendingBuildPlacement);
          } else {
            soundEngine.playButtonClick();
            spawnFloatingText(
              sim.pendingBuildPlacement.x,
              1.4,
              sim.pendingBuildPlacement.z,
              sim.pendingBuildPlacement.invalidReason || 'Lokasi terhalang!',
              '#ef4444'
            );
          }
          return;
        }
        const clickedBuilding = sim.buildings.find(
          (b) =>
            Math.abs(pointerWorldX - b.x) <= b.width / 2 + 0.45 &&
            Math.abs(pointerWorldZ - b.z) <= b.depth / 2 + 0.45
        );
        if (clickedBuilding) {
          sim.selectedBuildingId =
            sim.selectedBuildingId === clickedBuilding.id ? null : clickedBuilding.id;
          if (sim.selectedBuildingId) {
            callbacksRef.current.onTutorialAction?.('selected_building');
          }
          callbacksRef.current.onHudTick();
        }
        mouseAttackHeld = true;
        actionTriggerRef.current.attack = true;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button === 0) {
        mouseAttackHeld = false;
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (simRef.current.gameState !== 'playing' || simRef.current.isEditingHud) return;
      const zoomSens = clamp(simRef.current.cameraSensitivity ?? 1.0, 0.5, 2.0);
      const maxZ =
        simRef.current.pixelResolutionMode === 'PIXEL_32BIT' ||
        simRef.current.pixelResolutionMode === 'PIXEL_32BIT_WATERCOLOR' ||
        simRef.current.pixelResolutionMode === 'PIXEL_2D_HD' ||
        simRef.current.pixelResolutionMode === 'NATIVE_HD'
          ? 2.85
          : 2.15;
      simRef.current.cameraZoom = clamp(
        (simRef.current.cameraZoom || 1.18) - e.deltaY * 0.0011 * zoomSens,
        0.62,
        maxZ
      );
      callbacksRef.current.onTutorialAction?.('camera_zoomed');
    };

    // Mobile 2-Finger Pinch-to-Zoom Gesture on Canvas
    const handleTouchStart = (e: TouchEvent) => {
      if (simRef.current.gameState !== 'playing' || simRef.current.isEditingHud) return;
      if (e.touches.length === 2) {
        pinchPrevDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (simRef.current.gameState !== 'playing' || simRef.current.isEditingHud) return;
      if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (pinchPrevDist !== null && Math.abs(dist - pinchPrevDist) > 1.5) {
          const zoomSens = clamp(simRef.current.cameraSensitivity ?? 1.0, 0.5, 2.0);
          const maxZ =
            simRef.current.pixelResolutionMode === 'PIXEL_32BIT' ||
            simRef.current.pixelResolutionMode === 'PIXEL_32BIT_WATERCOLOR' ||
            simRef.current.pixelResolutionMode === 'PIXEL_2D_HD' ||
            simRef.current.pixelResolutionMode === 'NATIVE_HD'
              ? 2.85
              : 2.15;
          const delta = (dist - pinchPrevDist) * 0.0042 * zoomSens;
          simRef.current.cameraZoom = clamp((simRef.current.cameraZoom || 1.18) + delta, 0.62, maxZ);
          pinchPrevDist = dist;
          callbacksRef.current.onTutorialAction?.('camera_zoomed');
        }
      }
    };
    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchPrevDist = null;
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const activeMode = simRef.current.pixelResolutionMode || 'PIXEL_32BIT';
      const dims = calculatePixelBufferDimensions(w, h, activeMode);
      currentPixelMode = activeMode;
      currentBufferW = dims.bufferWidth;
      currentBufferH = dims.bufferHeight;
      pixel2dCanvas.width = currentBufferW;
      pixel2dCanvas.height = currentBufferH;
      pixel2dCanvas.style.imageRendering = dims.isPixel2D ? 'pixelated' : 'auto';
      pixel2dCanvas.dataset.pixelMode = currentPixelMode;
      pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (simRef.current.pendingBuildPlacement) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointerup', handlePointerUp);
    pixel2dCanvas.addEventListener('contextmenu', handleContextMenu);
    pixel2dCanvas.addEventListener('pointermove', handlePointerMove);
    pixel2dCanvas.addEventListener('pointerdown', handlePointerDown);
    pixel2dCanvas.addEventListener('wheel', handleWheel, { passive: true });
    pixel2dCanvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    pixel2dCanvas.addEventListener('touchmove', handleTouchMove, { passive: true });
    pixel2dCanvas.addEventListener('touchend', handleTouchEnd, { passive: true });

    let frameId = 0;
    let isDisposed = false;
    let lastSyncedChunkKey = '';
    let hammerSoundAccum = 0;

    // Keyboard fast-forward [Space] for optional skippable construction/repair/fishing animations
    const handleSkipActivityKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' && simRef.current.activeTimedActivity?.canSkip) {
        const act = simRef.current.activeTimedActivity;
        act.elapsed = act.duration;
      }
    };
    window.addEventListener('keydown', handleSkipActivityKey);

    let lastTime = performance.now();
    let hudSyncAccumulator = 0;
    let mpBroadcastAccumulator = 0;
    let attackCooldownTimer = 0;
    let attackMaxCooldown = 0.55;
    let meleeComboStep = 0;
    let meleeComboResetTimer = 0;
    let recoilBloom = 0;
    let animLockTimer = 0;
    let animLockDuration = 0.3;
    let animLockedState: PlayerAnimationState | null = null;
    const triggerTimedAnim = (state: PlayerAnimationState, durationSec: number) => {
      animLockedState = state;
      animLockDuration = Math.max(0.12, durationSec);
      animLockTimer = animLockDuration;
      simRef.current.animState = state;
      simRef.current.animProgress = 0;
    };
    let dodgeTimer = 0;
    let dodgeCooldownTimer = 0;
    let dodgeDirX = 0;
    let dodgeDirZ = 1;
    let hitstopTimer = 0;
    let cameraTrauma = 0;
    let footstepAccumulator = 0;
    let walkCycleDistance = 0;
    let playerMoveVx = 0;
    let playerMoveVz = 0;
    let stopDustEmitted = false;
    let sprintSkillAccum = 0;

    const lerpAngleShortest = (current: number, target: number, maxStep: number): number => {
      let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= maxStep) return target;
      return current + Math.sign(diff) * maxStep;
    };
    let sneakSkillAccum = 0;
    let frameCounter = 0;
    let turretCooldownTimer = 0;
    let slowSimAccumulator = 0;
    let eventSpawnAccumulator = 0;
    let vehicleBumpCooldown = 0;
    let vehicleEngineSoundAccum = 0;
    let lowHealthToastCooldown = 0;
    let ambientZombieGrowlTimer = 2.5;
    let latestSoundEvent: { x: number; z: number; radius: number; ttl: number } | null = null;
    const enteredBuildings = new Set<string>();

    const emitSoundWave = (x: number, z: number, baseRadius: number, weather: WeatherType) => {
      const rainDampener = weather === 'Hujan' || weather === 'Badai' ? 0.78 : 1.0;
      const effectiveRadius = baseRadius * rainDampener;
      if (!latestSoundEvent || effectiveRadius >= latestSoundEvent.radius) {
        latestSoundEvent = { x, z, radius: effectiveRadius, ttl: 0.55 };
      }
    };

    // Visual Weather Overlay System particle pools (driven by simRef.current.weather)
    interface WeatherRainParticle {
      x: number;
      y: number;
      len: number;
      speed: number;
      thickness: number;
      alpha: number;
    }
    interface WeatherSplashParticle {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      life: number;
      maxLife: number;
    }
    interface WeatherFogCloud {
      x: number;
      y: number;
      w: number;
      h: number;
      speed: number;
      alpha: number;
      phase: number;
    }

    const rainDrops: WeatherRainParticle[] = Array.from({ length: 180 }, (_, idx) => ({
      x: ((idx * 97) % 1000) / 1000,
      y: ((idx * 173) % 1000) / 1000,
      len: 10 + (idx % 12),
      speed: 0.75 + (idx % 7) * 0.14,
      thickness: idx % 4 === 0 ? 2 : 1,
      alpha: 0.28 + (idx % 5) * 0.08,
    }));

    const rainSplashes: WeatherSplashParticle[] = [];

    const fogClouds: WeatherFogCloud[] = Array.from({ length: 18 }, (_, idx) => ({
      x: ((idx * 137) % 1000) / 1000,
      y: ((idx * 61) % 1000) / 1000,
      w: 0.35 + (idx % 5) * 0.12,
      h: 0.16 + (idx % 4) * 0.06,
      speed: (idx % 2 === 0 ? 1 : -1) * (0.015 + (idx % 4) * 0.008),
      alpha: 0.14 + (idx % 4) * 0.05,
      phase: idx * 0.7,
    }));

    let lightningFlashAlpha = 0;
    let lightningCooldown = 3.5;

    // Pre-baked tiny radial glow stamps (eliminates costly per-frame full-screen createRadialGradient!)
    function makeRadialGlowStamp(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = c.getContext('2d');
      if (gctx) {
        const half = size * 0.5;
        const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
        for (const [stop, col] of stops) grad.addColorStop(stop, col);
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, size, size);
      }
      return c;
    }

    const sunGlowStamp = makeRadialGlowStamp(96, [
      [0, 'rgba(253, 224, 71, 0.11)'],
      [0.6, 'rgba(253, 224, 71, 0.04)'],
      [1, 'rgba(253, 224, 71, 0)'],
    ]);
    const fogPuffStamp = makeRadialGlowStamp(64, [
      [0, 'rgba(220, 232, 242, 0.24)'],
      [0.55, 'rgba(196, 212, 226, 0.11)'],
      [1, 'rgba(196, 212, 226, 0)'],
    ]);
    const overcastPuffStamp = makeRadialGlowStamp(64, [
      [0, 'rgba(15, 23, 42, 0.15)'],
      [1, 'rgba(15, 23, 42, 0)'],
    ]);
    let cachedFogVignetteW = 0;
    let cachedFogVignetteH = 0;
    let cachedFogVignette: HTMLCanvasElement | null = null;

    function getFogVignetteStamp(bufW: number, bufH: number): HTMLCanvasElement {
      if (cachedFogVignette && cachedFogVignetteW === bufW && cachedFogVignetteH === bufH) {
        return cachedFogVignette;
      }
      cachedFogVignetteW = bufW;
      cachedFogVignetteH = bufH;
      const c = document.createElement('canvas');
      c.width = Math.max(1, bufW);
      c.height = Math.max(1, bufH);
      const gctx = c.getContext('2d');
      if (gctx) {
        const edgeGrad = gctx.createRadialGradient(
          bufW * 0.5,
          bufH * 0.5,
          Math.min(bufW, bufH) * 0.28,
          bufW * 0.5,
          bufH * 0.5,
          Math.max(bufW, bufH) * 0.72
        );
        edgeGrad.addColorStop(0, 'rgba(218, 228, 238, 0)');
        edgeGrad.addColorStop(0.58, 'rgba(182, 198, 214, 0.22)');
        edgeGrad.addColorStop(1, 'rgba(148, 166, 184, 0.54)');
        gctx.fillStyle = edgeGrad;
        gctx.fillRect(0, 0, bufW, bufH);
      }
      cachedFogVignette = c;
      return c;
    }

    function renderWeatherOverlaySystem(
      ctx2d: CanvasRenderingContext2D,
      weatherState: WeatherType,
      dtSec: number,
      bufW: number,
      bufH: number,
      nowMs: number
    ) {
      pixel2dCanvas.dataset.weatherOverlay = weatherState;

      if (weatherState === 'Cerah') {
        // Lightweight corner sunbeam glow (clamped to 160px so low-spec software GPUs pay <0.2ms!)
        const span = Math.min(180, Math.round(Math.max(bufW, bufH) * 0.34));
        ctx2d.drawImage(sunGlowStamp, Math.round(bufW * 0.08 - span * 0.4), Math.round(bufH * 0.06 - span * 0.4), span, span);
        return;
      }

      ctx2d.save();

      if (weatherState === 'Hujan' || weatherState === 'Badai') {
        const isStorm = weatherState === 'Badai';
        const activeDrops = isStorm ? 120 : 72;
        const windX = isStorm ? -0.36 : -0.16;
        const speedMult = isStorm ? 1.55 : 1.05;

        ctx2d.fillStyle = isStorm ? 'rgba(10, 16, 28, 0.25)' : 'rgba(18, 28, 42, 0.14)';
        ctx2d.fillRect(0, 0, bufW, bufH);

        // Step drops & batch ALL rain streaks into just 2 stroke() calls (thin + heavy)!
        ctx2d.lineWidth = 1;
        ctx2d.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.52)' : 'rgba(148, 210, 248, 0.42)';
        ctx2d.beginPath();
        for (let i = 0; i < activeDrops; i++) {
          const drop = rainDrops[i];
          drop.y += drop.speed * speedMult * dtSec;
          drop.x += windX * drop.speed * dtSec;

          if (drop.y > 1.05) {
            drop.y = -0.05;
            drop.x = ((i * 73 + Math.floor(nowMs * 0.13)) % 1000) / 1000;
            if (rainSplashes.length < (isStorm ? 36 : 22)) {
              rainSplashes.push({
                x: (((i * 197 + Math.floor(nowMs * 0.37)) % 1000) / 1000) * bufW,
                y: (0.16 + (((i * 89 + Math.floor(nowMs * 0.21)) % 800) / 1000)) * bufH,
                radius: 1,
                maxRadius: isStorm ? 5 : 3.5,
                life: 0.22,
                maxLife: 0.22,
              });
            }
          }
          if (drop.x < -0.05) drop.x += 1.1;
          if (drop.x > 1.05) drop.x -= 1.1;

          if (drop.thickness === 1) {
            const sx = Math.round(drop.x * bufW);
            const sy = Math.round(drop.y * bufH);
            const len = isStorm ? Math.round(drop.len * 1.3) : drop.len;
            const dx = Math.round(len * windX);
            ctx2d.moveTo(sx, sy);
            ctx2d.lineTo(sx + dx, sy + len);
          }
        }
        ctx2d.stroke();

        // Batch heavy foreground raindrops in 1 single stroke call
        ctx2d.lineWidth = 1.5;
        ctx2d.strokeStyle = isStorm ? 'rgba(224, 242, 254, 0.62)' : 'rgba(186, 230, 253, 0.48)';
        ctx2d.beginPath();
        for (let i = 0; i < activeDrops; i += 4) {
          const drop = rainDrops[i];
          const sx = Math.round(drop.x * bufW);
          const sy = Math.round(drop.y * bufH);
          const len = isStorm ? Math.round(drop.len * 1.45) : Math.round(drop.len * 1.15);
          const dx = Math.round(len * windX);
          ctx2d.moveTo(sx, sy);
          ctx2d.lineTo(sx + dx, sy + len);
        }
        ctx2d.stroke();

        // Batch ground raindrop splash ripples into 1 single stroke call!
        if (rainSplashes.length > 0) {
          ctx2d.lineWidth = 1;
          ctx2d.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.42)' : 'rgba(186, 230, 253, 0.30)';
          ctx2d.beginPath();
          for (let i = rainSplashes.length - 1; i >= 0; i--) {
            const sp = rainSplashes[i];
            sp.life -= dtSec;
            if (sp.life <= 0) {
              rainSplashes.splice(i, 1);
              continue;
            }
            const progress = 1 - sp.life / sp.maxLife;
            const r = 1 + progress * sp.maxRadius;
            const cx = Math.round(sp.x);
            const cy = Math.round(sp.y);
            ctx2d.moveTo(cx + r, cy);
            ctx2d.ellipse(cx, cy, r, r * 0.45, 0, 0, Math.PI * 2);
          }
          ctx2d.stroke();
        }

        // Storm mist (cached stamps) & lightning flashes during 'Badai'
        if (isStorm) {
          for (let i = 0; i < 5; i++) {
            const fc = fogClouds[i];
            fc.x += fc.speed * 2.4 * dtSec;
            if (fc.x > 1.3) fc.x = -0.4;
            if (fc.x < -0.4) fc.x = 1.3;
            const cx = fc.x * bufW;
            const cy = fc.y * bufH;
            const rw = fc.w * bufW;
            const rh = fc.h * bufH;
            ctx2d.drawImage(overcastPuffStamp, Math.round(cx - rw), Math.round(cy - rh), Math.round(rw * 2), Math.round(rh * 2));
          }

          lightningCooldown -= dtSec;
          if (lightningCooldown <= 0) {
            lightningFlashAlpha = 0.65;
            lightningCooldown = 4.5 + Math.random() * 6.5;
            soundEngine.playThunder();
          }
          if (lightningFlashAlpha > 0) {
            ctx2d.fillStyle = `rgba(224, 242, 254, ${lightningFlashAlpha.toFixed(2)})`;
            ctx2d.fillRect(0, 0, bufW, bufH);
            lightningFlashAlpha = Math.max(0, lightningFlashAlpha - dtSec * 2.8);
          }
        }
      } else if (weatherState === 'Kabut') {
        ctx2d.fillStyle = 'rgba(176, 194, 210, 0.08)';
        ctx2d.fillRect(0, 0, bufW, bufH);

        // Drifting volumetric fog puffs via cached stamp (zero per-frame gradient allocations!)
        for (let i = 0; i < 6; i++) {
          const fc = fogClouds[i];
          fc.x += fc.speed * 1.4 * dtSec;
          if (fc.x > 1.35) fc.x = -0.45;
          if (fc.x < -0.45) fc.x = 1.35;
          const cx = fc.x * bufW;
          const cy = (fc.y + Math.sin(nowMs * 0.0009 + fc.phase) * 0.045) * bufH;
          const rw = fc.w * bufW * 1.1;
          const rh = fc.h * bufH * 0.95;
          ctx2d.drawImage(fogPuffStamp, Math.round(cx - rw), Math.round(cy - rh), Math.round(rw * 2), Math.round(rh * 2));
        }

        // Batched pixel mist wisps
        ctx2d.fillStyle = 'rgba(236, 242, 248, 0.2)';
        ctx2d.beginPath();
        for (let w = 0; w < 12; w++) {
          const wx = ((w * 67 + nowMs * (0.02 + (w % 3) * 0.008)) % (bufW + 40)) - 20;
          const wy = ((w * 43 + Math.sin(nowMs * 0.001 + w) * 14) % bufH + bufH) % bufH;
          ctx2d.rect(Math.round(wx), Math.round(wy), 18 + (w % 4) * 8, 2);
        }
        ctx2d.fill();

        // Cached perimeter fog bank
        ctx2d.drawImage(getFogVignetteStamp(bufW, bufH), 0, 0);
      } else if (weatherState === 'Mendung') {
        ctx2d.fillStyle = 'rgba(30, 41, 59, 0.13)';
        ctx2d.fillRect(0, 0, bufW, bufH);
        for (let i = 0; i < 4; i++) {
          const fc = fogClouds[i];
          fc.x += fc.speed * 0.7 * dtSec;
          if (fc.x > 1.3) fc.x = -0.4;
          if (fc.x < -0.4) fc.x = 1.3;
          const cx = fc.x * bufW;
          const cy = fc.y * bufH;
          const rw = fc.w * bufW;
          ctx2d.drawImage(overcastPuffStamp, Math.round(cx - rw), Math.round(cy - rw * 0.65), Math.round(rw * 2), Math.round(rw * 1.3));
        }
      }

      ctx2d.restore();
    }

    function tick(now: number) {
      const tickStartMs = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      frameCounter++;

      const sim = simRef.current;

      // Check for live resolution preset or art style changes
      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;
      const activeMode = sim.pixelResolutionMode || 'PIXEL_32BIT';
      const activeArtStyle = getSpriteAtlasMode();
      if (activeArtStyle !== currentArtStyle) {
        currentArtStyle = activeArtStyle;
        pixel2dCanvas.dataset.artStyle = currentArtStyle;
      }
      const targetDims = calculatePixelBufferDimensions(w, h, activeMode);
      if (
        activeMode !== currentPixelMode ||
        targetDims.bufferWidth !== currentBufferW ||
        targetDims.bufferHeight !== currentBufferH
      ) {
        currentPixelMode = activeMode;
        currentBufferW = targetDims.bufferWidth;
        currentBufferH = targetDims.bufferHeight;
        pixel2dCanvas.width = currentBufferW;
        pixel2dCanvas.height = currentBufferH;
        pixel2dCanvas.style.imageRendering = targetDims.isPixel2D ? 'pixelated' : 'auto';
        canvasCtx.imageSmoothingEnabled = !targetDims.isPixel2D;
        pixel2dCanvas.dataset.pixelMode = currentPixelMode;
        pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
      }

      if (sim.gameState === 'title' || sim.gameState === 'loading') {
        const tourAngle = now * 0.00022;
        camX = Math.cos(tourAngle) * 12;
        camZ = Math.sin(tourAngle) * 12;
        smoothZoom += ((0.76) - smoothZoom) * (1 - Math.exp(-5 * dt));
        soundEngine.updateAtmosphere(sim.weather, sim.timeOfDay, 'menu', false);
      } else if (sim.gameState === 'playing') {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else {
          sim.survivalSeconds += dt;
          if (sim.statistics) {
            sim.statistics.survivalSeconds = Math.round(sim.survivalSeconds);
            sim.statistics.survivalDays = sim.dayCount;
          }
          const worldMods = getWorldGameplayModifiers(sim.worldConfig);
          sim.timeOfDay += dt * worldMods.dayHoursPerSec;
          if (sim.timeOfDay >= 24) {
            sim.timeOfDay -= 24;
            sim.dayCount += 1;
            const weathers: WeatherType[] = ['Cerah', 'Mendung', 'Hujan', 'Kabut', 'Badai'];
            sim.weather = weathers[sim.dayCount % weathers.length];
            sim.quests = rotateDailyChallenges(sim.quests, sim.dayCount);
            // Respawn depleted natural resources only if Resource Respawn rule is enabled
            if (worldMods.resourceRespawn && sim.resourceNodes) {
              for (const rn of sim.resourceNodes) {
                if (rn.depleted && rn.respawnDay && sim.dayCount >= rn.respawnDay) {
                  rn.depleted = false;
                  rn.health = rn.maxHealth;
                  rn.respawnDay = undefined;
                }
              }
            }
            // Spawn wandering new-day zombies only if Zombie Respawn rule is enabled and outbreak is active
            const outbreakAllowsZombies = !sim.outbreakState || sim.outbreakState.phase === 'OUTBREAK_ACTIVE';
            if (outbreakAllowsZombies && worldMods.zombieRespawn && sim.zombies.filter((z) => z.state !== 'Dead').length < 48) {
              const count = Math.max(1, Math.round(3 * worldMods.zombieCountMult));
              for (let zi = 0; zi < count; zi++) {
                const ang = (zi / count) * Math.PI * 2 + sim.dayCount;
                const sx = clamp(Math.round((sim.playerX + Math.cos(ang) * 26) * 10) / 10, worldMods.boundMin + 8, worldMods.boundMax - 8);
                const sz = clamp(Math.round((sim.playerZ + Math.sin(ang) * 26) * 10) / 10, worldMods.boundMin + 8, worldMods.boundMax - 8);
                sim.zombies.push({
                  id: `z_day_${sim.dayCount}_${zi}_${Date.now()}`,
                  archetype: zi === 0 ? 'runner' : 'walker',
                  variant: 'sipil',
                  x: sx,
                  z: sz,
                  spawnX: sx,
                  spawnZ: sz,
                  rotation: 0,
                  health: Math.round(80 * worldMods.zombieDamageMult),
                  maxHealth: Math.round(80 * worldMods.zombieDamageMult),
                  state: 'Wandering',
                  targetX: sx,
                  targetZ: sz,
                  attackCooldown: 0,
                  windupTimer: 0,
                  hitFlashTimer: 0,
                  koTimer: 0,
                  stateTimer: 2,
                  shirtColor: '#4b5563',
                });
              }
            }
            if (sim.statistics) {
              sim.statistics.survivalDays = sim.dayCount;
            }
            pushToast(sim, `Day ${sim.dayCount} — New Daily Challenges`, 'info');
            recordSurvivalLog(sim, `Day ${sim.dayCount} started. Weather: ${sim.weather}.`, 'weather');
            checkAndUnlockAchievements(sim);
          }

          const isRaining = sim.weather === 'Hujan' || sim.weather === 'Badai';

          // Handle Multiplayer Downed Bleedout State
          if (sim.vitalLifecycle?.status === 'downed') {
            const bleedRes = stepDownedBleedout(sim.vitalLifecycle, dt, false, false, null);
            sim.vitalLifecycle = bleedRes.updatedLifecycle;
            sim.animState = 'Death';
            if (bleedRes.bledOut) {
              const deathRes = triggerPlayerDownOrDeath({
                isMultiplayerWithAliveTeammate: false,
                difficulty: sim.difficulty || 'Normal',
                lifecycle: sim.vitalLifecycle,
                inventory: sim.inventory,
                currency: sim.currency || 0,
                playerX: sim.playerX,
                playerZ: sim.playerZ,
                ownerName: 'Survivor',
              });
              sim.vitalLifecycle = deathRes.updatedLifecycle;
              sim.inventory = deathRes.updatedInventory;
              sim.currency = deathRes.updatedCurrency;
              if (deathRes.createdDeathBag) {
                sim.deathDropMarkers = [...(sim.deathDropMarkers || []), deathRes.createdDeathBag];
              }
              if (sim.statistics) sim.statistics.deaths += 1;
              sim.gameState = 'gameover';
              document.body.dataset.state = 'gameover';
              callbacksRef.current.onPlayerDied?.();
              callbacksRef.current.onGameOver();
            }
          }

          if (actionTriggerRef.current.zoomDelta) {
            sim.cameraZoom = clamp((sim.cameraZoom || 1.18) + actionTriggerRef.current.zoomDelta, 0.62, 2.85);
            actionTriggerRef.current.zoomDelta = 0;
            callbacksRef.current.onTutorialAction?.('camera_zoomed');
          }

          if (actionTriggerRef.current.toggleFlashlight) {
            actionTriggerRef.current.toggleFlashlight = false;
            sim.flashlightOn = !sim.flashlightOn;
            soundEngine.playButtonClick();
          }

          if (actionTriggerRef.current.reload) {
            actionTriggerRef.current.reload = false;
            const equippedWep =
              sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
              sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
            const relRes = reloadActiveWeapon(sim.inventory, equippedWep?.id);
            if (relRes.reloaded) {
              sim.inventory = relRes.updatedInventory;
              triggerTimedAnim('Reloading', 0.65);
              soundEngine.playReload();
              pushToast(sim, relRes.message, 'info');
              callbacksRef.current.onTutorialAction?.('reloaded_weapon');
            } else {
              pushToast(sim, relRes.message, 'warning');
            }
          }

          if (actionTriggerRef.current.toggleLockTarget) {
            actionTriggerRef.current.toggleLockTarget = false;
            if (sim.targetLockEnabled === false) {
              sim.lockedTargetZombieId = null;
              sim.isAiming = false;
              pushToast(sim, 'Target Lock disabled in Settings', 'info');
            } else {
              const lockable = getLockableZombiesInRange(
                sim.playerX,
                sim.playerZ,
                sim.zombies,
                20,
                sim.buildings,
                sim.structures
              );
              if (lockable.length === 0) {
                sim.lockedTargetZombieId = null;
                sim.isAiming = false;
                pushToast(sim, 'No visible hostile in sight', 'info');
              } else {
                const curIdx = lockable.findIndex((z) => z.id === sim.lockedTargetZombieId);
                // Cycle through targets, and if cycling past last single target, toggle off cleanly
                if (lockable.length === 1 && curIdx === 0) {
                  sim.lockedTargetZombieId = null;
                  sim.isAiming = false;
                } else {
                  const nextTarget = lockable[(curIdx + 1) % lockable.length];
                  sim.lockedTargetZombieId = nextTarget.id;
                  sim.isAiming = true;
                  const aimA = Math.atan2(nextTarget.x - sim.playerX, nextTarget.z - sim.playerZ);
                  sim.playerRotation = aimA;
                  sim.compassDir = getCompassDirection8(aimA);
                  callbacksRef.current.onTutorialAction?.('locked_target');
                }
                soundEngine.playButtonClick();
              }
            }
          }

          const isPlayerIncapacitated = sim.vitalLifecycle?.status !== 'alive';
          const inputLocked = isPlayerIncapacitated || Boolean(sim.isEditingHud);

          if (sim.isEditingHud) {
            keysHeld.clear();
            mouseAttackHeld = false;
            actionTriggerRef.current.attack = false;
            actionTriggerRef.current.attackHeld = false;
            actionTriggerRef.current.interact = false;
            actionTriggerRef.current.dodge = false;
            sim.mobileInput.dx = 0;
            sim.mobileInput.dz = 0;
            sim.mobileInput.sprinting = false;
          }

          if (animLockTimer > 0) {
            animLockTimer = Math.max(0, animLockTimer - dt);
            sim.animProgress = clamp(1 - animLockTimer / Math.max(0.05, animLockDuration), 0, 1);
            if (animLockTimer <= 0) {
              animLockedState = null;
            }
          } else {
            sim.animProgress = 0;
          }

          if (dodgeCooldownTimer > 0) dodgeCooldownTimer = Math.max(0, dodgeCooldownTimer - dt);
          if (dodgeTimer > 0) dodgeTimer = Math.max(0, dodgeTimer - dt);
          sim.dodgeCooldownRatio = dodgeCooldownTimer / 1.15;

          const sens = clamp(sim.joystickSensitivity ?? 1.0, 0.5, 2.0);
          let moveX = inputLocked ? 0 : sim.mobileInput.dx * sens;
          let moveZ = inputLocked ? 0 : sim.mobileInput.dz * sens;
          if (!inputLocked) {
            if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) {
              moveX -= 1;
              moveZ -= 1;
            }
            if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) {
              moveX += 1;
              moveZ += 1;
            }
            if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) {
              moveX -= 1;
              moveZ += 1;
            }
            if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) {
              moveX += 1;
              moveZ -= 1;
            }
          }

          // Trigger Dodge / Roll Dash (with brief invulnerability frames)
          if (
            actionTriggerRef.current.dodge &&
            dodgeCooldownTimer <= 0 &&
            dodgeTimer <= 0 &&
            !sim.drivingVehicleId &&
            !isPlayerIncapacitated &&
            sim.attributes.stamina >= 14
          ) {
            actionTriggerRef.current.dodge = false;
            const mLen = Math.hypot(moveX, moveZ);
            if (mLen > 0.1) {
              dodgeDirX = moveX / mLen;
              dodgeDirZ = moveZ / mLen;
            } else {
              dodgeDirX = Math.sin(sim.playerRotation);
              dodgeDirZ = Math.cos(sim.playerRotation);
            }
            dodgeTimer = 0.28;
            dodgeCooldownTimer = 1.15;
            sim.attributes.stamina = Math.max(0, sim.attributes.stamina - 15);
            soundEngine.playDodgeRoll();
            spawnPixelBurst(sim.playerX, 0.2, sim.playerZ, '#a8a29e', 8);
            callbacksRef.current.onTutorialAction?.('dodged');
          } else {
            actionTriggerRef.current.dodge = false;
          }
          sim.isDodging = dodgeTimer > 0;

          const moveLen = Math.hypot(moveX, moveZ);
          const isMoving = moveLen > 0.05;
          sim.isSprinting =
            !isPlayerIncapacitated &&
            (keysHeld.has('ShiftLeft') || keysHeld.has('ShiftRight') || sim.mobileInput.sprinting) &&
            !sim.isCrouching &&
            sim.attributes.stamina > 8;

          if (vehicleBumpCooldown > 0) vehicleBumpCooldown = Math.max(0, vehicleBumpCooldown - dt);

          // Decay pooled ground tire tracks smoothly every frame
          if (sim.tireTracks && sim.tireTracks.length > 0) {
            sim.tireTracks = stepTireTracks(sim.tireTracks, dt);
          }

          if (sim.drivingVehicleId && !isPlayerIncapacitated) {
            const vehIdx = sim.vehicles.findIndex((v) => v.id === sim.drivingVehicleId);
            const veh = vehIdx >= 0 ? sim.vehicles[vehIdx] : null;
            if (veh) {
              const spec = getVehicleSpec(veh);
              const driveCheck = canDriveVehicle(veh);

              // Compute real vehicle throttle (-1..+1), steering (-1..+1), and handbrake
              let throttle = 0;
              let steerInput = 0;
              const gasKey = keysHeld.has('KeyW') || keysHeld.has('ArrowUp');
              const revKey = keysHeld.has('KeyS') || keysHeld.has('ArrowDown');
              const leftKey = keysHeld.has('KeyA') || keysHeld.has('ArrowLeft');
              const rightKey = keysHeld.has('KeyD') || keysHeld.has('ArrowRight');
              if (gasKey) throttle += 1;
              if (revKey) throttle -= 1;
              if (leftKey) steerInput += 1;
              if (rightKey) steerInput -= 1;

              // Mobile joystick translates smoothly into throttle & steering relative to vehicle heading
              if (throttle === 0 && steerInput === 0 && Math.hypot(sim.mobileInput.dx, sim.mobileInput.dz) > 0.15) {
                const targetAng = Math.atan2(sim.mobileInput.dx, sim.mobileInput.dz);
                let diff = targetAng - veh.rotation;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                throttle = Math.abs(diff) > Math.PI * 0.72 ? -0.75 : 1;
                steerInput = clamp(diff * 1.4, -1, 1);
              }
              const handbrake = keysHeld.has('Space');

              // Detect real terrain surface beneath vehicle wheels
              const onAsphaltRoad =
                Math.abs(veh.x) < 4.8 ||
                Math.abs(veh.z) < 4.8 ||
                (Math.abs(veh.x) > 48 && Math.abs(veh.x) < 55);
              const isWet = sim.weather === 'Hujan' || sim.weather === 'Badai';
              const nearPuddle = (sim.chunkProps || []).some(
                (p) => p.kind === 'puddle' && Math.hypot(p.x - veh.x, p.z - veh.z) < 2.2
              );
              let surface: VehicleSurfaceType = 'grass';
              if (nearPuddle) surface = 'puddle';
              else if (onAsphaltRoad) surface = isWet ? 'puddle' : 'asphalt';
              else if (isPointInFarmlandField(veh.x, veh.z)) surface = isWet ? 'mud' : 'dirt';
              else if (isPointOnDirtPath(veh.x, veh.z)) surface = isWet ? 'mud' : 'dirt';
              else if (isNearWaterSource(veh.x, veh.z, 5.2).near) surface = 'sand';
              else if (isWet) surface = 'mud';

              const phys = stepVehiclePhysics({
                vehicle: veh,
                throttle,
                steerInput,
                handbrake,
                boost: sim.isSprinting,
                surface,
                dt,
                canMoveTo: (nx, nz, rad) =>
                  !isPointInWater(nx, nz) &&
                  !checkBuildingCollision(nx, nz, rad, sim.buildings, sim.structures),
              });
              // Seamless Toroidal World Wrap-Around while driving ("Mengelilingi Dunia")
              const wvX = wrapWorldCoordinate(phys.updatedVehicle.x, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              const wvZ = wrapWorldCoordinate(phys.updatedVehicle.z, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              if (wvX.wrappedDelta !== 0 || wvZ.wrappedDelta !== 0) {
                phys.updatedVehicle.x = wvX.value;
                phys.updatedVehicle.z = wvZ.value;
                camX += wvX.wrappedDelta;
                camZ += wvZ.wrappedDelta;
                pushToast(sim, '🌍 Mengelilingi Dunia — Memasuki belahan peta seberang!', 'info');
              }
              sim.vehicles[vehIdx] = phys.updatedVehicle;
              const curVeh = sim.vehicles[vehIdx];
              sim.compassDir = getCompassDirection8(curVeh.rotation);

              // Stamina burn on human-powered bicycle
              if (!spec.requiresFuel && Math.abs(curVeh.speed) > 1.2) {
                sim.attributes.stamina = Math.max(0, sim.attributes.stamina - dt * 2.8);
              }

              // Emit pooled curved tire tracks & terrain/skid particle FX
              if (phys.emitTracks && frameCounter % 2 === 0) {
                sim.tireTracks = appendVehicleTireTracks(
                  sim.tireTracks || [],
                  curVeh,
                  surface,
                  phys.emitSkid
                );
              }
              if (phys.emitDust && frameCounter % 3 === 0) {
                spawnPixelBurst(curVeh.x, 0.2, curVeh.z, surface === 'sand' ? '#d6c192' : '#9c8c74', 2);
              }
              if (phys.emitSplash && frameCounter % 3 === 0) {
                spawnPixelBurst(curVeh.x, 0.25, curVeh.z, surface === 'mud' ? '#5c4028' : '#7dd3fc', 3);
              }
              if (phys.emitSkid) {
                soundEngine.playVehicleBrakeScreech();
                if (frameCounter % 3 === 0) {
                  spawnPixelBurst(curVeh.x, 0.18, curVeh.z, '#cbd5e1', 2);
                }
              }

              // Collision impact damage (scales with real impact speed!)
              if (phys.collided && vehicleBumpCooldown <= 0) {
                vehicleBumpCooldown = 0.55;
                const impactScale = clamp(phys.impactSpeed / 8, 0.5, 2.2);
                const dmg = applyVehicleDamage(
                  curVeh,
                  Math.round(8 * impactScale),
                  Math.round(4 * impactScale),
                  Math.round(3 * impactScale)
                );
                sim.vehicles[vehIdx] = dmg.updatedVehicle;
                cameraTrauma = Math.min(1, cameraTrauma + 0.35 * impactScale);
                spawnPixelBurst(curVeh.x, 0.6, curVeh.z, '#f97316', 10);
                soundEngine.playBuildingDamage(false);
                if (dmg.wrecked) {
                  pushToast(sim, 'Vehicle Wrecked — Butuh Perbaikan!', 'critical');
                }
              }

              // Vehicle Damage Engine Smoke & Running Exhaust Puffs
              const vehHp = curVeh.health ?? 100;
              const vehMaxHp = curVeh.maxHealth ?? 100;
              const vehHpRatio = vehHp / Math.max(1, vehMaxHp);
              if (vehHpRatio < 0.55 && frameCounter % (vehHpRatio < 0.25 ? 4 : 9) === 0) {
                const hoodX = curVeh.x + Math.sin(curVeh.rotation) * 1.1;
                const hoodZ = curVeh.z + Math.cos(curVeh.rotation) * 1.1;
                particlePool.spawnSmokePuff(hoodX, 0.72, hoodZ, vehHpRatio < 0.3);
              }
              if (curVeh.engineOn !== false && curVeh.type !== 'bicycle' && Math.abs(curVeh.speed) > 0.8 && frameCounter % 10 === 0) {
                const tailX = curVeh.x - Math.sin(curVeh.rotation) * 1.3;
                const tailZ = curVeh.z - Math.cos(curVeh.rotation) * 1.3;
                particlePool.spawnSmokePuff(tailX, 0.26, tailZ, false);
              }

              // Engine sound pitched dynamically by vehicle speed
              const absSpd = Math.abs(curVeh.speed);
              if (curVeh.engineOn !== false && (absSpd > 0.4 || Math.abs(throttle) > 0.1)) {
                emitSoundWave(
                  curVeh.x,
                  curVeh.z,
                  (curVeh.soundRadius ?? spec.soundRadius) * clamp(0.45 + absSpd / Math.max(1, spec.maxSpeed), 0.45, 1.2),
                  sim.weather
                );
                vehicleEngineSoundAccum += dt;
                if (vehicleEngineSoundAccum >= (absSpd > 6 ? 0.26 : 0.42)) {
                  vehicleEngineSoundAccum = 0;
                  soundEngine.playVehicleEngine(
                    curVeh.type === 'bicycle',
                    absSpd / Math.max(1, spec.maxSpeed)
                  );
                }
              }

              // Zombie Ramming (only deals heavy ram damage when moving fast enough!)
              if (absSpd > 2.6) {
                for (const z of sim.zombies) {
                  if (z.state !== 'Dead' && Math.hypot(z.x - curVeh.x, z.z - curVeh.z) < 2.15) {
                    const isBoss = z.archetype === 'boss';
                    const ramDmgToZ = Math.round(absSpd * (isBoss ? 7.5 : 16));
                    z.health = Math.max(0, z.health - ramDmgToZ);
                    if (z.health <= 0) {
                      z.state = 'Dead';
                      z.koTimer = 0.45;
                      z.deathProgress = 0.05;
                      sim.zombieKills += 1;
                      if (sim.statistics) {
                        sim.statistics.zombieKills += 1;
                        if (isBoss) sim.statistics.bossesDefeated += 1;
                      }
                      triggerQuestAction(sim, isBoss ? 'kill_boss' : 'kill_zombie', 'any', 1);
                    }
                    const ramDmg = applyVehicleDamage(sim.vehicles[vehIdx], spec.ramDamageToSelf, 2, 1.5);
                    sim.vehicles[vehIdx] = ramDmg.updatedVehicle;
                    cameraTrauma = Math.min(1, cameraTrauma + 0.38);
                    spawnPixelBurst(z.x, 0.8, z.z, '#dc2626', 12);
                    spawnFloatingText(z.x, 1.5, z.z, `RAM -${ramDmgToZ}!`, '#facc15');
                    soundEngine.playHitImpact(z.health <= 0);
                    triggerCharacterSkillGain(sim, 'Mechanics', 0.12, 'Vehicle Ram');
                    recordSurvivalLog(sim, `Tabrak Zombie (${z.archetype}) dengan ${curVeh.name}`, 'combat');
                    checkAndUnlockAchievements(sim);
                  }
                }
              }

              if (!driveCheck.ok && Math.abs(throttle) > 0.1 && vehicleBumpCooldown <= 0) {
                vehicleBumpCooldown = 2.0;
                pushToast(sim, driveCheck.reason || 'Vehicle Disabled', 'warning');
              }
              sim.playerX = sim.vehicles[vehIdx].x;
              sim.playerZ = sim.vehicles[vehIdx].z;
              sim.playerRotation = sim.vehicles[vehIdx].rotation;
            }
          } else if (dodgeTimer > 0 && !isPlayerIncapacitated) {
            const dodgeSpeed = 11.2;
            const nx = clamp(sim.playerX + dodgeDirX * dodgeSpeed * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
            const nz = clamp(sim.playerZ + dodgeDirZ * dodgeSpeed * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
            if (!isPointInWater(nx, sim.playerZ) && !checkBuildingCollision(nx, sim.playerZ, 0.45, sim.buildings, sim.structures)) {
              sim.playerX = nx;
            }
            if (!isPointInWater(sim.playerX, nz) && !checkBuildingCollision(sim.playerX, nz, 0.45, sim.buildings, sim.structures)) {
              sim.playerZ = nz;
            }
            sim.playerRotation = Math.atan2(dodgeDirX, dodgeDirZ);
            sim.compassDir = getCompassDirection8(sim.playerRotation);
            sim.animState = 'Dodging';
            sim.animProgress = clamp(1 - dodgeTimer / 0.28, 0, 1);
            if (frameCounter % 3 === 0) {
              spawnPixelBurst(sim.playerX, 0.12, sim.playerZ, '#a8a29e', 2);
            }
            walkCycleDistance += dodgeSpeed * dt;
          } else if (isMoving) {
            const dirX = moveX / moveLen;
            const dirZ = moveZ / moveLen;
            const invWeight = calculateInventoryWeight(sim.inventory);
            const perkMods = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
            const buffMods = computeActiveBuffBonuses(sim.activeFoodBuffs);
            const targetSpeed =
              calculatePlayerMovementSpeed(
                5.4,
                sim.attributes,
                sim.skills,
                sim.isSprinting,
                sim.isCrouching,
                invWeight,
                25.0 + perkMods.extraCarryKg
              ) *
              (perkMods.moveSpeedMult + buffMods.moveSpeedBonus);

            // Snappy organic acceleration with real weight & momentum (eliminates robotic instant-velocity snapping!)
            const accelBlend = 1 - Math.exp(-24 * dt);
            playerMoveVx += (dirX * targetSpeed - playerMoveVx) * accelBlend;
            playerMoveVz += (dirZ * targetSpeed - playerMoveVz) * accelBlend;
            const speed = Math.hypot(playerMoveVx, playerMoveVz);
            stopDustEmitted = false;

            const rawNx = sim.playerX + playerMoveVx * dt;
            const rawNz = sim.playerZ + playerMoveVz * dt;
            const wpX = wrapWorldCoordinate(rawNx, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
            const wpZ = wrapWorldCoordinate(rawNz, WORLD_BOUND_MIN, WORLD_BOUND_MAX);

            if (!isPointInWater(wpX.value, sim.playerZ) && !checkBuildingCollision(wpX.value, sim.playerZ, 0.45, sim.buildings, sim.structures)) {
              sim.playerX = wpX.value;
              if (wpX.wrappedDelta !== 0) {
                camX += wpX.wrappedDelta;
                pushToast(sim, '🌍 Mengelilingi Dunia — Kamu tiba di sisi seberang peta!', 'info');
              }
            } else {
              playerMoveVx = 0;
            }
            if (!isPointInWater(sim.playerX, wpZ.value) && !checkBuildingCollision(sim.playerX, wpZ.value, 0.45, sim.buildings, sim.structures)) {
              sim.playerZ = wpZ.value;
              if (wpZ.wrappedDelta !== 0) {
                camZ += wpZ.wrappedDelta;
                pushToast(sim, '🌍 Mengelilingi Dunia — Kamu tiba di sisi seberang peta!', 'info');
              }
            } else {
              playerMoveVz = 0;
            }

            // Smooth shortest-arc turning through intermediate 8-way directions (zero abrupt sprite popping!)
            const targetRot = Math.atan2(dirX, dirZ);
            sim.playerRotation = lerpAngleShortest(sim.playerRotation, targetRot, 18.5 * dt);
            sim.compassDir = getCompassDirection8(sim.playerRotation);
            const stepDistance = speed * dt;
            walkCycleDistance += stepDistance;
            footstepAccumulator += stepDistance;
            if (walkCycleDistance >= 1.8) {
              callbacksRef.current.onTutorialAction?.('player_moved');
            }
            if (footstepAccumulator >= (sim.isSprinting ? 1.85 : 2.15)) {
              footstepAccumulator = 0;
              soundEngine.playFootstep(isRaining, sim.isSprinting, sim.isCrouching);
              // Ground footstep dust puff or rain splash particle for fluid movement feel!
              spawnPixelBurst(
                sim.playerX - dirX * 0.25,
                0.08,
                sim.playerZ - dirZ * 0.25,
                isRaining ? '#bae6fd' : sim.isSprinting ? '#d6d3d1' : '#a8a29e',
                sim.isSprinting ? 4 : 2
              );
              if (sim.isSprinting) {
                emitSoundWave(sim.playerX, sim.playerZ, 10.5, sim.weather);
              }
            }

            if (sim.isSprinting) {
              sprintSkillAccum += stepDistance;
              if (sprintSkillAccum >= 18) {
                sprintSkillAccum = 0;
                triggerCharacterSkillGain(sim, 'Fitness', 0.12, 'Sprint');
              }
            } else if (sim.isCrouching) {
              sneakSkillAccum += stepDistance;
              if (sneakSkillAccum >= 11) {
                sneakSkillAccum = 0;
                triggerCharacterSkillGain(sim, 'Sneaking', 0.14, 'Stealth');
              }
            }

            if (!animLockedState) {
              const loco = resolveLocomotionState({
                speed,
                moveDirX: dirX,
                moveDirZ: dirZ,
                facingRad: sim.playerRotation,
                prevFacingRad: playerAnimCtrl.lastFacingRad,
                isSprinting: sim.isSprinting,
                isCrouching: sim.isCrouching,
                wasMoving: playerAnimCtrl.lastSpeed > 0.12,
                stopSettleTimer: playerAnimCtrl.stopSettleTimer,
                dt,
              });
              playerAnimCtrl.lastFacingRad = sim.playerRotation;
              playerAnimCtrl.lastSpeed = speed;
              playerAnimCtrl.stopSettleTimer = sim.isSprinting ? 0.18 : 0.14;
              const ctrlStep = stepAnimationController(
                playerAnimCtrl,
                loco.state,
                dt,
                loco.speedScale,
                sim.compassDir
              );
              sim.animState =
                ctrlStep.state === 'CrouchWalking'
                  ? 'Crouch walking'
                  : ctrlStep.state === 'Sprinting'
                  ? 'Sprinting'
                  : ctrlStep.state === 'Running'
                  ? 'Running'
                  : ctrlStep.state === 'BackwardWalking'
                  ? 'BackwardWalking'
                  : ctrlStep.state === 'Strafing'
                  ? 'Strafing'
                  : invWeight > 18 && ctrlStep.state === 'Walking'
                  ? 'Carrying items'
                  : 'Walking';
            }

            // Interactive Bush/Grass Rustle Particles & Water Splash when walking through foliage or wet terrain
            if (frameCounter % 14 === 0) {
              const nearFoliage = (sim.chunkProps || []).some(
                (p) =>
                  (p.kind === 'grass_tuft' || p.kind === 'wildflower') &&
                  Math.abs(p.x - sim.playerX) < 1.1 &&
                  Math.abs(p.z - sim.playerZ) < 1.1
              );
              if (nearFoliage) {
                particlePool.spawnBurst(sim.playerX, 0.22, sim.playerZ, '#4ade80', 3, {
                  spreadSpeed: 1.6,
                  upwardBias: 1.2,
                  sizeMin: 1.2,
                  sizeMax: 2.0,
                  lifeMin: 0.22,
                  lifeMax: 0.45,
                });
              }
            }
          } else if (!isPlayerIncapacitated) {
            // Smooth run-to-stop deceleration inertia: player finishes their stride instead of freezing mid-air!
            const prevStopSpeed = Math.hypot(playerMoveVx, playerMoveVz);
            if (prevStopSpeed > 0.22) {
              const brakeDecay = Math.exp(-18.5 * dt);
              playerMoveVx *= brakeDecay;
              playerMoveVz *= brakeDecay;
              const slideSpeed = Math.hypot(playerMoveVx, playerMoveVz);
              if (!stopDustEmitted && prevStopSpeed > 4.2) {
                stopDustEmitted = true;
                spawnPixelBurst(sim.playerX, 0.08, sim.playerZ, '#d6d3d1', 4);
              }
              const sWpX = wrapWorldCoordinate(sim.playerX + playerMoveVx * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              const sWpZ = wrapWorldCoordinate(sim.playerZ + playerMoveVz * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              if (!isPointInWater(sWpX.value, sim.playerZ) && !checkBuildingCollision(sWpX.value, sim.playerZ, 0.45, sim.buildings, sim.structures)) {
                sim.playerX = sWpX.value;
              } else {
                playerMoveVx = 0;
              }
              if (!isPointInWater(sim.playerX, sWpZ.value) && !checkBuildingCollision(sim.playerX, sWpZ.value, 0.45, sim.buildings, sim.structures)) {
                sim.playerZ = sWpZ.value;
              } else {
                playerMoveVz = 0;
              }
              walkCycleDistance += slideSpeed * dt * 0.65;
            } else {
              playerMoveVx = 0;
              playerMoveVz = 0;
            }
            playerAnimCtrl.stopSettleTimer = Math.max(0, playerAnimCtrl.stopSettleTimer - dt);
            if (animLockedState) {
              const mapped = mapPlayerLegacyAnimState(animLockedState, false);
              stepAnimationController(playerAnimCtrl, mapped, dt, 1.0, sim.compassDir);
              sim.animState = animLockedState;
            } else {
              const idleLoco = resolveLocomotionState({
                speed: Math.hypot(playerMoveVx, playerMoveVz),
                moveDirX: 0,
                moveDirZ: 0,
                facingRad: sim.playerRotation,
                prevFacingRad: playerAnimCtrl.lastFacingRad,
                isSprinting: false,
                isCrouching: sim.isCrouching,
                wasMoving: playerAnimCtrl.lastSpeed > 0.12,
                stopSettleTimer: playerAnimCtrl.stopSettleTimer,
                dt,
              });
              playerAnimCtrl.lastFacingRad = sim.playerRotation;
              playerAnimCtrl.lastSpeed = Math.hypot(playerMoveVx, playerMoveVz);
              const idleCtrl = stepAnimationController(playerAnimCtrl, idleLoco.state, dt, 1.0, sim.compassDir);
              const eqIdleWep = sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
              const holdingFirearm = eqIdleWep && INDONESIAN_ITEMS[eqIdleWep.itemCode]?.weaponStats?.type === 'ranged';
              if (sim.isCrouching) {
                sim.animState = 'Crouching';
              } else if (sim.isAiming && sim.lockedTargetZombieId && holdingFirearm) {
                sim.animState = 'Aiming';
              } else if (idleCtrl.state === 'TurningLeft') {
                sim.animState = 'TurningLeft';
              } else if (idleCtrl.state === 'TurningRight') {
                sim.animState = 'TurningRight';
              } else if (idleCtrl.state === 'Stopping') {
                sim.animState = 'Stopping';
                sim.animProgress = clamp(1 - playerAnimCtrl.stopSettleTimer / 0.18, 0, 1);
              } else {
                sim.animState = 'Idle';
              }
            }
          }

          // Track 6-Biome Location Discovery & Mission Triggers
          const activeLoc = getLocationAt(sim.playerX, sim.playerZ);
          if (sim.currentLocationId !== activeLoc.id) {
            sim.currentLocationId = activeLoc.id;
            sim.currentLocationName = activeLoc.name;
            if (!sim.visitedLocations) sim.visitedLocations = [];
            if (!sim.visitedLocations.includes(activeLoc.id)) {
              sim.visitedLocations.push(activeLoc.id);
              pushToast(sim, `Entered ${activeLoc.name} (${activeLoc.dangerLevel})`, activeLoc.dangerLevel === 'Extreme' ? 'warning' : 'info');
              recordSurvivalLog(sim, `Explored ${activeLoc.name} — ${activeLoc.subtitle}`, 'explore');
            }
            triggerQuestAction(sim, 'visit_location', activeLoc.id, 1);
          }

          // Dynamic Seeded Open-World Chunk Streaming (Load within ±2 chunks, Unload procedural entities beyond ±3 chunks)
          const chunkInfo = getChunkCoords(sim.playerX, sim.playerZ);
          if (
            chunkInfo.key !== lastSyncedChunkKey ||
            !sim.loadedChunkKeys ||
            sim.loadedChunkKeys.length === 0
          ) {
            lastSyncedChunkKey = chunkInfo.key;
            const streamRes = syncActiveWorldChunks({
              worldSeed: sim.worldSeed ?? DEFAULT_WORLD_SEED,
              playerX: sim.playerX,
              playerZ: sim.playerZ,
              loadedChunkKeys: sim.loadedChunkKeys || [],
              chunkDeltas: sim.chunkDeltas || {},
              buildings: sim.buildings,
              resourceNodes: sim.resourceNodes || [],
              containers: sim.containers,
              chunkProps: sim.chunkProps || [],
              boundMin: worldMods.boundMin,
              boundMax: worldMods.boundMax,
              lootQtyMult: worldMods.lootQtyMult,
            });
            sim.loadedChunkKeys = streamRes.loadedChunkKeys;
            sim.resourceNodes = streamRes.resourceNodes;
            sim.containers = streamRes.containers;
            sim.chunkProps = streamRes.chunkProps;
          }

          // Step Falling Tree Animations & Timed Construction/Repair/Fishing Activities
          if (sim.fallingTrees && sim.fallingTrees.length > 0) {
            sim.fallingTrees = sim.fallingTrees
              .map((ft) => ({ ...ft, elapsed: ft.elapsed + dt }))
              .filter((ft) => ft.elapsed < ft.duration);
          }

          // Water Storage (Tandon Air Hujan) passive rainwater refill & automatic crop irrigation
          if (sim.structures.some((s) => s.type === 'water_storage' && s.health > 0)) {
            const rainRate = sim.weather === 'Hujan' || sim.weather === 'Badai' ? 3.2 : 0.45;
            for (const st of sim.structures) {
              if (st.type === 'water_storage' && st.health > 0) {
                st.waterStored = clamp((st.waterStored ?? 65) + dt * rainRate, 0, 100);
                // Gently irrigate nearby base crops
                for (const fp of sim.farmingPlots || []) {
                  if (Math.hypot(fp.x - st.x, fp.z - st.z) <= 14) {
                    fp.waterLevel = Math.min(100, fp.waterLevel + dt * 1.4);
                  }
                }
              }
            }
          }

          if (sim.activeTimedActivity) {
            const act = sim.activeTimedActivity;
            act.elapsed += dt;
            hammerSoundAccum += dt;
            if (act.kind === 'building' || act.kind === 'upgrading') {
              sim.animState = 'Building';
              sim.animProgress = (act.elapsed * 2.2) % 1;
              if (hammerSoundAccum >= 0.36) {
                hammerSoundAccum = 0;
                soundEngine.playHammerStrike();
                spawnPixelBurst(act.x, 0.7, act.z, '#d97706', 5);
              }
            } else if (act.kind === 'repairing') {
              sim.animState = 'Repairing';
              sim.animProgress = (act.elapsed * 2.0) % 1;
              if (hammerSoundAccum >= 0.4) {
                hammerSoundAccum = 0;
                soundEngine.playHammerStrike();
                spawnPixelBurst(act.x, 0.7, act.z, '#4ade80', 5);
              }
            } else if (act.kind === 'fishing') {
              sim.animState = 'Fishing';
              sim.animProgress = (act.elapsed * 1.2) % 1;
            }
            if (act.elapsed >= act.duration) {
              if (act.kind === 'fishing') {
                const hasRod = sim.inventory.some((i) => i.itemCode === 'pancingan_bambu' && i.quantity > 0);
                const fishQty = hasRod ? 2 : 1;
                sim.inventory = addMaterialToInventory(sim.inventory, 'ikan_segar', fishQty);
                sim.attributes.thirst = clamp(sim.attributes.thirst + 22, 0, 100);
                if (sim.statistics) sim.statistics.resourcesCollected += fishQty;
                soundEngine.playFishingSplash(true);
                spawnPixelBurst(act.x, 0.3, act.z, '#38bdf8', 14);
                spawnFloatingText(sim.playerX, 1.85, sim.playerZ, `+${fishQty} Ikan Segar!`, '#38bdf8');
                awardSurvivorXpToSim(sim, 16, 'Memancing Ikan');
                triggerCharacterSkillGain(sim, 'Survival', 0.25, 'Fishing');
                triggerQuestAction(sim, 'gather_resource', 'ikan_segar', fishQty);
                pushLootNotification(sim, 'ikan_segar', 'Ikan Sungai Segar', fishQty);
                pushToast(sim, `Berhasil memancing +${fishQty} Ikan Sungai Segar (+16 XP)!`, 'success');
              } else if (act.kind === 'building' || act.kind === 'repairing' || act.kind === 'upgrading') {
                spawnPixelBurst(act.x, 0.85, act.z, '#facc15', 12);
              }
              sim.activeTimedActivity = null;
              hammerSoundAccum = 0;
            }
          }

          // Dynamic Chunk Discovery: Place loot crate + drop random materials + roll Random World Event
          if (!sim.discoveredChunks.has(chunkInfo.key)) {
            sim.discoveredChunks.add(chunkInfo.key);
            if (sim.statistics) {
              sim.statistics.chunksExplored = sim.discoveredChunks.size;
            }
            const spawnedCrate = generateChunkLootContainer(chunkInfo.cx, chunkInfo.cz);
            if (!sim.containers.some((existing) => existing.id === spawnedCrate.id)) {
              sim.containers.push(spawnedCrate);
            }
            const bonusMat = rollRandomScavengeMaterials(chunkInfo.cx * 31 + chunkInfo.cz * 17);
            sim.inventory = addMaterialToInventory(sim.inventory, bonusMat.itemCode, bonusMat.quantity);
            if (sim.statistics) {
              sim.statistics.resourcesCollected += bonusMat.quantity;
            }
            spawnFloatingText(sim.playerX, 1.8, sim.playerZ, `+${bonusMat.quantity} ${bonusMat.label}`, '#38bdf8');
            pushToast(sim, 'New Area Unlocked', 'info');
            recordSurvivalLog(
              sim,
              `Discovered sector (${chunkInfo.cx},${chunkInfo.cz}): +${bonusMat.quantity} ${bonusMat.label}`,
              'explore'
            );
            triggerQuestAction(sim, 'discover_chunk', 'any', 1);
            triggerCharacterSkillGain(sim, 'Survival', 0.2, `Explore (${chunkInfo.cx},${chunkInfo.cz})`);

            // Roll random world event on exploration
            const evSpawn = spawnRandomWorldEvent({
              existingEvents: sim.dynamicEvents || [],
              playerX: sim.playerX,
              playerZ: sim.playerZ,
              dayCount: sim.dayCount,
              seed: chunkInfo.cx * 97 + chunkInfo.cz * 53 + Math.floor(sim.survivalSeconds),
            });
            if (evSpawn.event) {
              sim.dynamicEvents = [evSpawn.event, ...(sim.dynamicEvents || [])].slice(0, 10);
              if (evSpawn.spawnedContainers.length > 0) sim.containers.push(...evSpawn.spawnedContainers);
              if (evSpawn.spawnedZombies.length > 0 && (!sim.outbreakState || sim.outbreakState.phase === 'OUTBREAK_ACTIVE')) {
                sim.zombies.push(...evSpawn.spawnedZombies);
              }
              if (evSpawn.spawnedNpc) sim.npcs.push(evSpawn.spawnedNpc);
              if (evSpawn.soundAlert) {
                emitSoundWave(evSpawn.soundAlert.x, evSpawn.soundAlert.z, evSpawn.soundAlert.radius, sim.weather);
              }
              if (evSpawn.event.type === 'sudden_weather_change') {
                sim.weather = sim.weather === 'Hujan' ? 'Badai' : sim.weather === 'Badai' ? 'Kabut' : 'Hujan';
                soundEngine.updateAtmosphere(sim.weather, sim.timeOfDay, 'explore', true);
              }
              pushToast(sim, `World Event: ${evSpawn.event.title}`, evSpawn.event.isHarmful ? 'warning' : 'info');
            }
            checkAndUnlockAchievements(sim);
          }

          // Building Interior Entry Quest Trigger + Roof-less 6-Room Markas Detection
          const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
          sim.activeMarkasRoom = mainBase
            ? detectActiveMarkasRoom(sim.playerX, sim.playerZ, mainBase)
            : null;
          sim.activeMarkasRoomId = mainBase
            ? detectActiveMarkasRoomId(sim.playerX, sim.playerZ, mainBase)
            : null;

          // Living Room Rest Bonus: standing inside unlocked Living Room reduces Fatigue & Stress
          if (
            sim.activeMarkasRoomId === 'living' &&
            (mainBase?.rooms?.living?.unlocked ?? true)
          ) {
            sim.attributes.fatigue = Math.max(0, sim.attributes.fatigue - dt * 1.2);
            sim.attributes.stress = Math.max(0, sim.attributes.stress - dt * 1.5);
          }

          for (const b of sim.buildings) {
            const inside =
              Math.abs(sim.playerX - b.x) < b.width / 2 + 1.15 &&
              Math.abs(sim.playerZ - b.z) < b.depth / 2 + 1.15;
            if (inside && !enteredBuildings.has(b.id)) {
              enteredBuildings.add(b.id);
              triggerQuestAction(sim, 'enter_building', b.zone, 1);
              recordSurvivalLog(sim, `Entered ${b.name}`, 'explore');
            }
          }

          // Re-validate pending build placement smoothly while moving or if touch input adjusts aim
          if (sim.pendingBuildPlacement) {
            const staleMouse = performance.now() - lastMouseAimAt > 4000 || sim.isTouchDevice;
            if (staleMouse) {
              sim.pendingBuildPlacement.x =
                Math.round((sim.playerX + Math.sin(sim.playerRotation) * 2.2) * 2) / 2;
              sim.pendingBuildPlacement.z =
                Math.round((sim.playerZ + Math.cos(sim.playerRotation) * 2.2) * 2) / 2;
            }
            const buildCheck = validateStructurePlacement({
              x: sim.pendingBuildPlacement.x,
              z: sim.pendingBuildPlacement.z,
              playerX: sim.playerX,
              playerZ: sim.playerZ,
              buildings: sim.buildings,
              structures: sim.structures,
              vehicles: sim.vehicles,
            });
            sim.pendingBuildPlacement.isValid = buildCheck.valid;
            sim.pendingBuildPlacement.invalidReason = buildCheck.reason;
          }

          // Coarse 1-Second System Tick (Spatially Throttled NPC Jobs/Needs, World Events, Atmosphere)
          slowSimAccumulator += dt;
          eventSpawnAccumulator += dt;
          if (slowSimAccumulator >= 1.0) {
            const stepSec = slowSimAccumulator;
            slowSimAccumulator = 0;

            if (sim.npcs && sim.personalStorage) {
              const npcRes = stepNPCSystem({
                npcs: sim.npcs,
                zombies: sim.zombies,
                storage: sim.personalStorage,
                buildings: sim.buildings,
                structures: sim.structures,
                vehicles: sim.vehicles,
                playerX: sim.playerX,
                playerZ: sim.playerZ,
                playerHealth: sim.attributes.health,
                dt: stepSec,
                tickSeed: frameCounter,
              });
              sim.npcs = npcRes.updatedNpcs;
              sim.zombies = npcRes.updatedZombies;
              sim.personalStorage = npcRes.updatedStorage;
              sim.buildings = npcRes.updatedBuildings;
              sim.structures = npcRes.updatedStructures;
              sim.vehicles = npcRes.updatedVehicles;
              if (npcRes.playerHealDelta > 0 && sim.attributes.health > 0) {
                sim.attributes.health = Math.min(100, sim.attributes.health + npcRes.playerHealDelta);
                if (npcRes.playerCureSakit) {
                  sim.attributes.isSakit = false;
                  sim.attributes.infection = Math.max(0, sim.attributes.infection - 8);
                }
              }
              if (npcRes.currencyEarned > 0) {
                sim.currency = (sim.currency || 0) + npcRes.currencyEarned;
              }
              if (npcRes.resourcesProduced > 0 && sim.statistics) {
                sim.statistics.resourcesCollected += npcRes.resourcesProduced;
              }
              if (npcRes.zombiesKilledByGuards > 0) {
                sim.zombieKills += npcRes.zombiesKilledByGuards;
                if (sim.statistics) sim.statistics.zombieKills += npcRes.zombiesKilledByGuards;
              }
              for (const note of npcRes.notifications) {
                pushToast(sim, note, 'info');
              }
            }

            if (sim.dynamicEvents && sim.dynamicEvents.length > 0) {
              const evStep = stepWorldEvents({
                events: sim.dynamicEvents,
                containers: sim.containers,
                zombies: sim.zombies,
                npcs: sim.npcs || [],
                mainBase,
                dt: stepSec,
              });
              sim.dynamicEvents = evStep.updatedEvents;
              for (const rEv of evStep.resolvedEvents) {
                const kpn = rEv.rewardCurrency || 40;
                sim.currency = (sim.currency || 0) + kpn;
                sim.reputation += 12;
                if (sim.statistics) sim.statistics.eventsResolved += 1;
                for (const ri of rEv.rewardItems || []) {
                  sim.inventory = addMaterialToInventory(sim.inventory, ri.itemCode, ri.quantity);
                }
                triggerQuestAction(sim, 'resolve_event', rEv.type, 1);
                soundEngine.playSkillLevelUp(true);
              }
              if (evStep.baseDamageFromIgnoredHorde > 0 && mainBase) {
                const mbIdx = sim.buildings.findIndex((b) => b.id === mainBase.id);
                if (mbIdx >= 0) {
                  const dmg = applyZombieBuildingDamage(sim.buildings[mbIdx], evStep.baseDamageFromIgnoredHorde);
                  sim.buildings[mbIdx] = dmg.updatedBuilding;
                  soundEngine.playBuildingDamage(dmg.isDestroyed);
                }
              }
              if (evStep.reputationPenalty > 0) {
                sim.reputation = Math.max(0, sim.reputation - evStep.reputationPenalty);
              }
              for (const n of evStep.notifications) {
                pushToast(sim, n.text, n.level);
              }
            }

            // Periodic Random World Event roll during gameplay (~55s)
            if (eventSpawnAccumulator >= 55) {
              eventSpawnAccumulator = 0;
              const evSpawn = spawnRandomWorldEvent({
                existingEvents: sim.dynamicEvents || [],
                playerX: sim.playerX,
                playerZ: sim.playerZ,
                dayCount: sim.dayCount,
                seed: Math.floor(sim.survivalSeconds * 13) + frameCounter,
              });
              if (evSpawn.event) {
                sim.dynamicEvents = [evSpawn.event, ...(sim.dynamicEvents || [])].slice(0, 10);
                if (evSpawn.spawnedContainers.length > 0) sim.containers.push(...evSpawn.spawnedContainers);
                if (evSpawn.spawnedZombies.length > 0 && (!sim.outbreakState || sim.outbreakState.phase === 'OUTBREAK_ACTIVE')) {
                sim.zombies.push(...evSpawn.spawnedZombies);
              }
                if (evSpawn.spawnedNpc) sim.npcs.push(evSpawn.spawnedNpc);
                if (evSpawn.soundAlert) {
                  emitSoundWave(evSpawn.soundAlert.x, evSpawn.soundAlert.z, evSpawn.soundAlert.radius, sim.weather);
                }
                pushToast(sim, `Event: ${evSpawn.event.title}`, evSpawn.event.isHarmful ? 'warning' : 'info');
              }
            }

            // Update Procedural Ambient, Weather & 5-State Dynamic Music Intensity (menu/explore/tense/siege/boss)
            const bossNearby = sim.zombies.some(
              (z) =>
                z.state !== 'Dead' &&
                z.archetype === 'boss' &&
                Math.hypot(z.x - sim.playerX, z.z - sim.playerZ) < 28
            );
            const nearThreatCount = sim.zombies.filter(
              (z) => z.state !== 'Dead' && Math.hypot(z.x - sim.playerX, z.z - sim.playerZ) < 16
            ).length;
            sim.nearbyThreatCount = nearThreatCount;
            const musicIntensity: MusicIntensity = bossNearby
              ? 'boss'
              : sim.baseSiegeState?.phase === 'SIEGE_ACTIVE' || nearThreatCount >= 4
              ? 'siege'
              : nearThreatCount >= 1 || sim.timeOfDay < 5.5 || sim.timeOfDay > 18.5
              ? 'tense'
              : 'explore';
            soundEngine.updateAtmosphere(sim.weather, sim.timeOfDay, musicIntensity, true);

            // Periodic spatial ambient zombie growl from nearest live zombie
            ambientZombieGrowlTimer -= stepSec;
            if (ambientZombieGrowlTimer <= 0) {
              ambientZombieGrowlTimer = 3.2 + Math.random() * 3.5;
              let closestZ: ZombieInstance | null = null;
              let closestD = 24;
              for (const z of sim.zombies) {
                if (z.state === 'Dead') continue;
                const d = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
                if (d < closestD) {
                  closestD = d;
                  closestZ = z;
                }
              }
              if (closestZ) {
                const sp = computeSpatialAudio(closestZ.x, closestZ.z, sim.playerX, sim.playerZ, 26);
                soundEngine.playZombieGrowl(closestZ.archetype, sp);
              }
            }

            // Low health concise alert
            if (lowHealthToastCooldown > 0) lowHealthToastCooldown = Math.max(0, lowHealthToastCooldown - stepSec);
            if (sim.attributes.health > 0 && sim.attributes.health < 30 && lowHealthToastCooldown <= 0) {
              lowHealthToastCooldown = 14;
              pushToast(sim, 'Low Health', 'critical');
            }

            checkAndUnlockAchievements(sim);
          }

          // Closest Interactive Entities (Downed Teammate, Death Bag, NPC, Container, Vehicle, Door)
          let closestDownedPlayer: RemotePlayerState | null = null;
          let minDownedDist = 3.2;
          for (const rp of Object.values(sim.remotePlayers || {})) {
            if (rp.vitalStatus !== 'downed') continue;
            const d = Math.hypot(rp.x - sim.playerX, rp.z - sim.playerZ);
            if (d < minDownedDist) {
              minDownedDist = d;
              closestDownedPlayer = rp;
            }
          }
          sim.nearbyDownedPlayerId = closestDownedPlayer ? closestDownedPlayer.id : null;

          let closestDeathBag: DeathDropMarker | null = null;
          let minBagDist = 3.2;
          for (const bag of sim.deathDropMarkers || []) {
            const d = Math.hypot(bag.x - sim.playerX, bag.z - sim.playerZ);
            if (d < minBagDist) {
              minBagDist = d;
              closestDeathBag = bag;
            }
          }
          sim.nearbyDeathBagId = closestDeathBag ? closestDeathBag.id : null;

          let closestNpc: NPCInstance | null = null;
          let minNpcDist = 3.5;
          for (const npc of sim.npcs || []) {
            if (npc.status === 'dead') continue;
            const d = Math.hypot(npc.x - sim.playerX, npc.z - sim.playerZ);
            if (d < minNpcDist) {
              minNpcDist = d;
              closestNpc = npc;
            }
          }
          sim.nearbyNpcId = closestNpc ? closestNpc.id : null;

          let closestContainer: WorldContainer | null = null;
          let minContainerDist = 3.6;
          for (const c of sim.containers) {
            const d = Math.hypot(c.x - sim.playerX, c.z - sim.playerZ);
            if (d < minContainerDist) {
              minContainerDist = d;
              closestContainer = c;
            }
          }
          sim.nearbyContainerId = closestContainer ? closestContainer.id : null;

          let closestVehicle: VehicleInstance | null = null;
          let minVehDist = 3.4;
          for (const v of sim.vehicles) {
            const d = Math.hypot(v.x - sim.playerX, v.z - sim.playerZ);
            if (d < minVehDist) {
              minVehDist = d;
              closestVehicle = v;
            }
          }
          sim.nearbyVehicleId = closestVehicle ? closestVehicle.id : null;

          let closestBuildingDoor: WorldBuilding | null = null;
          let minDoorDist = 2.8;
          for (const b of sim.buildings) {
            const d = Math.hypot(b.doorX - sim.playerX, b.doorZ - sim.playerZ);
            if (d < minDoorDist) {
              minDoorDist = d;
              closestBuildingDoor = b;
            }
          }
          sim.nearbyBuildingDoorId = closestBuildingDoor ? closestBuildingDoor.id : null;

          let closestMissionQuest: QuestDefinition | null = null;
          let minQuestDist = 3.6;
          if (sim.quests) {
            for (const q of sim.quests) {
              if (q.status !== 'active') continue;
              const d = Math.hypot(q.targetX - sim.playerX, q.targetZ - sim.playerZ);
              if (d < minQuestDist) {
                minQuestDist = d;
                closestMissionQuest = q;
              }
            }
          }

          // Closest interactive natural resource node (Trees, Rocks, Bushes, Wildlife)
          let closestResourceNode: WorldResourceNode | null = null;
          let minResDist = 2.85;
          if (sim.resourceNodes) {
            for (const rn of sim.resourceNodes) {
              if (rn.hitFlash && rn.hitFlash > 0) rn.hitFlash = Math.max(0, rn.hitFlash - dt);
              if (rn.depleted) continue;
              const d = Math.hypot(rn.x - sim.playerX, rn.z - sim.playerZ);
              if (d < minResDist) {
                minResDist = d;
                closestResourceNode = rn;
              }
            }
          }
          sim.nearbyResourceNodeId = closestResourceNode ? closestResourceNode.id : null;

          if (waterDrinkCooldown > 0) waterDrinkCooldown = Math.max(0, waterDrinkCooldown - dt);
          const waterCheck = isNearWaterSource(sim.playerX, sim.playerZ, 2.8);
          sim.nearWaterLabel = waterCheck.near ? waterCheck.label : null;

          const resActionVerb = (node: WorldResourceNode): string =>
            node.kind.startsWith('tree_')
              ? 'Tebang'
              : node.kind.startsWith('rock_')
              ? 'Tambang'
              : node.kind.startsWith('wildlife_')
              ? 'Buru'
              : node.kind === 'river_fish_spot'
              ? 'Tangkap'
              : 'Ambil';

          // Detect nearby Evacuation Radio Tower, Base Farming Plot, Base Generator & Bed
          const nearEvacTower =
            sim.evacuation &&
            sim.evacuation.status === 'idle' &&
            Math.hypot(EVAC_TOWER_POS.x - sim.playerX, EVAC_TOWER_POS.z - sim.playerZ) <= 4.8;
          let closestFarmPlot: FarmingPlotState | null = null;
          let minFarmDist = 2.3;
          for (const fp of sim.farmingPlots || []) {
            const d = Math.hypot(fp.x - sim.playerX, fp.z - sim.playerZ);
            if (d < minFarmDist) {
              minFarmDist = d;
              closestFarmPlot = fp;
            }
          }
          const nearGenerator =
            sim.baseGenerator &&
            Math.hypot(GENERATOR_POS.x - sim.playerX, GENERATOR_POS.z - sim.playerZ) <= 2.35;
          const nearBaseBed =
            Math.hypot(BASE_BED_POS.x - sim.playerX, BASE_BED_POS.z - sim.playerZ) <= 2.35;
          const mainBaseRef = sim.buildings.find((b) => b.isMainBase);
          const nearMainBaseFront = Boolean(
            mainBaseRef &&
              Math.hypot(mainBaseRef.x - sim.playerX, mainBaseRef.z + 2.5 - sim.playerZ) <= 4.4
          );

          // Detect nearby Reinforced Gate/Door, Water Tank, Rain Collector, Water Purifier & Workbench
          let closestGateStruct: PlayerStructure | null = null;
          let closestWaterTank: PlayerStructure | null = null;
          let closestRainCollector: PlayerStructure | null = null;
          let closestWaterPurifier: PlayerStructure | null = null;
          let closestWorkbench: PlayerStructure | null = null;
          for (const st of sim.structures) {
            if (st.health <= 0) continue;
            const d = Math.hypot(st.x - sim.playerX, st.z - sim.playerZ);
            if (
              (st.type === 'reinforced_gate' || st.type === 'reinforced_door' || st.type === 'pintu_kayu') &&
              d <= 2.4 &&
              !closestGateStruct
            ) {
              closestGateStruct = st;
            } else if (st.type === 'water_storage' && d <= 2.5 && !closestWaterTank) {
              closestWaterTank = st;
            } else if (st.type === 'rain_collector' && d <= 2.5 && !closestRainCollector) {
              closestRainCollector = st;
            } else if (st.type === 'water_purifier' && d <= 2.5 && !closestWaterPurifier) {
              closestWaterPurifier = st;
            } else if (st.type === 'workbench_station' && d <= 2.6 && !closestWorkbench) {
              closestWorkbench = st;
            }
          }

          if (isPlayerIncapacitated) {
            sim.interactionPrompt = null;
          } else if (sim.activeTimedActivity) {
            sim.interactionPrompt = `[Space] Percepat: ${sim.activeTimedActivity.label}`;
          } else if (sim.drivingVehicleId) {
            sim.interactionPrompt = '[E] Keluar Kendaraan · [G] Bagasi/Servis · [H] Klakson';
          } else if (closestDownedPlayer) {
            sim.interactionPrompt = `[E] Revive ${closestDownedPlayer.username}`;
          } else if (closestDeathBag) {
            sim.interactionPrompt = `[E] Recover Bag (${closestDeathBag.items.length})`;
          } else if (nearEvacTower) {
            sim.interactionPrompt = '[E] Aktifkan Menara Radio Evakuasi';
          } else if (closestNpc) {
            sim.interactionPrompt =
              closestNpc.status === 'stranded'
                ? `[E] Rescue ${closestNpc.name}`
                : `[E] Talk: ${closestNpc.name}`;
          } else if (closestContainer) {
            sim.interactionPrompt = `[E] Loot ${closestContainer.name}`;
          } else if (closestVehicle) {
            sim.interactionPrompt = `[E] Kendarai ${closestVehicle.name} · [G] Kelola/Bagasi`;
          } else if (closestGateStruct) {
            sim.interactionPrompt = `[E] ${closestGateStruct.isOpen ? 'Tutup' : 'Buka'} ${closestGateStruct.name}`;
          } else if (closestWorkbench) {
            sim.interactionPrompt = `[E] Buka Crafting Workbench (Tier ${sim.craftingWorkbench?.tier || 1})`;
          } else if (closestWaterPurifier) {
            sim.interactionPrompt = '[E] Jernihkan Air Kotor (Water Purifier)';
          } else if (closestRainCollector) {
            sim.interactionPrompt = `[E] Ambil Air Hujan Mentah (${Math.round(closestRainCollector.waterStored ?? 35)}%)`;
          } else if (closestWaterTank) {
            sim.interactionPrompt = `[E] Ambil Air Tandon (${Math.round(closestWaterTank.waterStored ?? 65)}%)`;
          } else if (closestFarmPlot) {
            const fpVerb =
              closestFarmPlot.stage === 0
                ? 'Tanam'
                : closestFarmPlot.stage >= 4
                ? 'Panen'
                : 'Siram';
            sim.interactionPrompt = `[E] ${fpVerb} Kebun (${closestFarmPlot.cropType})`;
          } else if (nearGenerator && sim.baseGenerator) {
            sim.interactionPrompt = `[E] Generator (${sim.baseGenerator.isRunning ? 'ON' : 'OFF'} · ${Math.round(sim.baseGenerator.fuel)}%)`;
          } else if (nearBaseBed) {
            sim.interactionPrompt = '[E] Tidur di Kasur Markas (Pulihkan Fatigue & HP)';
          } else if (sim.activeMarkasRoom === 'RUANG_KONSTRUKSI') {
            sim.interactionPrompt = '[E] Ruang Craft Senjata & Meja Grid 3×3';
          } else if (sim.activeMarkasRoom) {
            sim.interactionPrompt = `[E] Meja Arsitek: Upgrade Markas (Lv.${mainBaseRef?.level || 1})`;
          } else if (nearMainBaseFront) {
            sim.interactionPrompt = `[E] Meja Arsitek: Upgrade Markas (Lv.${mainBaseRef?.level || 1})`;
          } else if (closestResourceNode) {
            sim.interactionPrompt = `[E] ${resActionVerb(closestResourceNode)} ${closestResourceNode.name.split(' ')[0]}`;
          } else if (waterCheck.near) {
            sim.interactionPrompt = waterCheck.isFishingPier
              ? `[E] Pancing Ikan (${waterCheck.label})`
              : `[E] Pancing Ikan / Ambil Air (${waterCheck.label})`;
          } else if (closestMissionQuest) {
            sim.interactionPrompt = `[E] Quest: ${closestMissionQuest.code}`;
          } else if (closestBuildingDoor) {
            sim.interactionPrompt = `[E] ${closestBuildingDoor.doorOpen ? 'Close' : 'Open'} Door`;
          } else {
            sim.interactionPrompt = null;
          }

          if (actionTriggerRef.current.interact && !isPlayerIncapacitated) {
            actionTriggerRef.current.interact = false;
            if (sim.activeTimedActivity?.canSkip) {
              sim.activeTimedActivity.elapsed = sim.activeTimedActivity.duration;
            } else if (sim.drivingVehicleId) {
              sim.drivingVehicleId = null;
              sim.playerX += 1.8;
              triggerTimedAnim('Exiting vehicle', 0.32);
              soundEngine.playPickupOrCraft();
            } else if (closestDownedPlayer) {
              soundEngine.playSkillLevelUp(true);
              callbacksRef.current.onReviveTeammate?.(closestDownedPlayer.id);
            } else if (closestDeathBag) {
              triggerTimedAnim('Picking up item', 0.38);
              soundEngine.playLootPickup();
              callbacksRef.current.onRecoverDeathBag?.(closestDeathBag.id);
            } else if (nearEvacTower) {
              soundEngine.playSkillLevelUp(true);
              callbacksRef.current.onStartEvacuation?.();
            } else if (closestNpc) {
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onOpenNpc?.(closestNpc.id);
            } else if (closestContainer) {
              triggerTimedAnim('Looting', 0.42);
              soundEngine.playChestOpen();
              if (closestContainer.id.startsWith('chk_')) {
                const cKey = closestContainer.id.split('_')[1];
                sim.chunkDeltas = recordChunkDelta(sim.chunkDeltas || {}, cKey, {
                  lootedContainerId: closestContainer.id,
                });
              }
              callbacksRef.current.onTutorialAction?.('interacted_world');
              callbacksRef.current.onOpenContainer(closestContainer.id);
            } else if (closestVehicle) {
              // INSTANT vehicle entry — zero blocking modal when chased by zombies! Press [G] for trunk/repair panel.
              triggerTimedAnim('Entering vehicle', 0.22);
              soundEngine.playVehicleEngine(closestVehicle.type === 'bicycle', 0.45);
              sim.drivingVehicleId = closestVehicle.id;
              sim.playerX = closestVehicle.x;
              sim.playerZ = closestVehicle.z;
              pushToast(sim, `Mengendarai ${closestVehicle.name} · [G] Bagasi/Servis · [E] Keluar`, 'info');
              callbacksRef.current.onHudTick();
            } else if (closestGateStruct) {
              closestGateStruct.isOpen = !closestGateStruct.isOpen;
              triggerTimedAnim('Opening door', 0.3);
              soundEngine.playPickupOrCraft();
              pushToast(
                sim,
                `${closestGateStruct.name} ${closestGateStruct.isOpen ? 'Dibuka' : 'Ditutup'}`,
                'info'
              );
            } else if (closestWorkbench) {
              triggerTimedAnim('Interaction', 0.25);
              soundEngine.playButtonClick();
              callbacksRef.current.onOpenMarkasUpgrade?.('RUANG_KONSTRUKSI');
            } else if (closestWaterPurifier) {
              const purRes = purifyDirtyWaterFromInventory(sim.inventory, true);
              sim.inventory = purRes.nextInventory;
              triggerTimedAnim('Interaction', 0.45);
              soundEngine.playWaterDrink();
              pushToast(sim, purRes.message, purRes.ok ? 'success' : 'warning');
              if (purRes.ok) {
                spawnPixelBurst(closestWaterPurifier.x, 1.0, closestWaterPurifier.z, '#38bdf8', 10);
                spawnFloatingText(sim.playerX, 1.7, sim.playerZ, '+Air Steril!', '#38bdf8');
              }
              callbacksRef.current.onHudTick();
            } else if (closestRainCollector) {
              const stored = closestRainCollector.waterStored ?? 35;
              if (stored < 15) {
                pushToast(sim, 'Rain Collector masih kosong — tunggu hujan turun.', 'warning');
              } else {
                closestRainCollector.waterStored = Math.max(0, stored - 25);
                sim.inventory = addMaterialToInventory(sim.inventory, 'air_kotor', 2);
                triggerTimedAnim('Gathering', 0.35);
                soundEngine.playWaterDrink();
                spawnFloatingText(sim.playerX, 1.7, sim.playerZ, '+2 Air Mentah', '#7dd3fc');
                pushToast(sim, 'Mengambil +2 Air Mentah — jernihkan di Water Purifier!', 'info');
                callbacksRef.current.onHudTick();
              }
            } else if (closestWaterTank) {
              const stored = closestWaterTank.waterStored ?? 65;
              if (stored < 15) {
                pushToast(sim, 'Air di Tandon masih terlalu sedikit — tunggu hujan atau isi ulang.', 'warning');
              } else {
                closestWaterTank.waterStored = Math.max(0, stored - 25);
                sim.attributes.thirst = clamp(sim.attributes.thirst + 42, 0, 100);
                sim.inventory = addMaterialToInventory(sim.inventory, 'air_mineral', 1);
                triggerTimedAnim('Drinking', 0.48);
                soundEngine.playWaterDrink();
                spawnPixelBurst(closestWaterTank.x, 1.0, closestWaterTank.z, '#38bdf8', 10);
                spawnFloatingText(sim.playerX, 1.7, sim.playerZ, '+Air Bersih Tandon!', '#38bdf8');
                pushToast(sim, 'Mengambil Air Bersih dari Tandon (+1 Air Mineral, +42 Thirst)!', 'success');
              }
            } else if (closestFarmPlot) {
              triggerTimedAnim('Gathering', 0.35);
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onInteractFarmPlot?.(closestFarmPlot.id);
            } else if (nearGenerator) {
              triggerTimedAnim('Interaction', 0.3);
              soundEngine.playButtonClick();
              callbacksRef.current.onToggleGenerator?.();
            } else if (nearBaseBed) {
              callbacksRef.current.onSleepAtBase?.();
            } else if (sim.activeMarkasRoom === 'RUANG_KONSTRUKSI') {
              triggerTimedAnim('Interaction', 0.25);
              soundEngine.playPickupOrCraft();
              if (callbacksRef.current.onOpenWorkshopCraft) {
                callbacksRef.current.onOpenWorkshopCraft();
              } else {
                callbacksRef.current.onOpenMarkasUpgrade?.('RUANG_KONSTRUKSI');
              }
            } else if (sim.activeMarkasRoom || nearMainBaseFront) {
              triggerTimedAnim('Interaction', 0.35);
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onOpenMarkasUpgrade?.(sim.activeMarkasRoom || 'RUANG_UTAMA_MEDIS');
            } else if (closestResourceNode && sim.resourceNodes) {
              const eqItem = sim.inventory.find((i) => i.isEquipped);
              const harv = harvestResourceNode({
                node: closestResourceNode,
                inventory: sim.inventory,
                equippedItemCode: eqItem?.itemCode,
                currentDay: sim.dayCount,
              });
              sim.resourceNodes = sim.resourceNodes.map((n) =>
                n.id === closestResourceNode!.id ? harv.updatedNode : n
              );
              sim.inventory = harv.updatedInventory;
              const isTreeNode = closestResourceNode.kind.startsWith('tree_');
              const isRockNode = closestResourceNode.kind.startsWith('rock_');
              const sKind = isRockNode
                ? 'rock'
                : closestResourceNode.kind.startsWith('bush_')
                ? 'bush'
                : 'wood';
              soundEngine.playChopOrMine(sKind);
              triggerTimedAnim(isTreeNode ? 'Chopping' : isRockNode ? 'Mining' : 'Gathering', 0.42);
              const burstCol = sKind === 'rock' ? '#94a3b8' : sKind === 'bush' ? '#4ade80' : '#a16207';
              spawnPixelBurst(closestResourceNode.x, 0.7, closestResourceNode.z, burstCol, harv.harvested ? 16 : 7);
              if (isTreeNode) {
                spawnPixelBurst(closestResourceNode.x, 1.4, closestResourceNode.z, '#22c55e', harv.harvested ? 14 : 5);
              }
              spawnFloatingText(
                closestResourceNode.x,
                1.5,
                closestResourceNode.z,
                harv.harvested ? `+${harv.yieldedQty} ${INDONESIAN_ITEMS[harv.yieldItemCode]?.name.split(' ')[0] || 'Mat'}` : harv.message,
                harv.harvested ? '#4ade80' : '#fde047'
              );
              if (harv.harvested) {
                // Real Tree Topple Falling Animation + Chunk Delta Persistence!
                if (isTreeNode) {
                  soundEngine.playTreeFall();
                  if (!sim.fallingTrees) sim.fallingTrees = [];
                  sim.fallingTrees.push({
                    id: `ft_${closestResourceNode.id}_${Date.now()}`,
                    kind: closestResourceNode.kind,
                    x: closestResourceNode.x,
                    z: closestResourceNode.z,
                    fallDir: sim.playerX <= closestResourceNode.x ? 1 : -1,
                    elapsed: 0,
                    duration: 0.68,
                    sizeScale: closestResourceNode.sizeScale ?? 1.0,
                  });
                }
                if (closestResourceNode.chunkKey) {
                  sim.chunkDeltas = recordChunkDelta(sim.chunkDeltas || {}, closestResourceNode.chunkKey, {
                    depletedNodeId: closestResourceNode.id,
                  });
                }
                const perkModsH = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
                let totalYield = harv.yieldedQty;
                if (perkModsH.harvestBonusQty > 0) {
                  sim.inventory = addMaterialToInventory(
                    sim.inventory,
                    harv.yieldItemCode,
                    perkModsH.harvestBonusQty
                  );
                  totalYield += perkModsH.harvestBonusQty;
                }
                const xpH = awardSurvivorXpToSim(sim, 12, 'Panen Resource');
                if (xpH.leveledUp) {
                  spawnFloatingText(sim.playerX, 2.3, sim.playerZ, `LEVEL UP! LV.${xpH.newLevel}`, '#fde047');
                }
                if (sim.statistics) sim.statistics.resourcesCollected += totalYield;
                triggerQuestAction(sim, 'gather_resource', harv.yieldItemCode, 1);
                callbacksRef.current.onTutorialAction?.('harvested_resource');
                callbacksRef.current.onTutorialAction?.('interacted_world');
                triggerCharacterSkillGain(sim, sKind === 'wood' ? 'Carpentry' : 'Survival', 0.16, 'Resource Harvest');
                pushLootNotification(
                  sim,
                  harv.yieldItemCode,
                  INDONESIAN_ITEMS[harv.yieldItemCode]?.name || harv.yieldItemCode,
                  totalYield
                );
                pushToast(sim, `Harvested +${totalYield} ${INDONESIAN_ITEMS[harv.yieldItemCode]?.name || harv.yieldItemCode} (+12 XP)`, 'success');
                checkAndUnlockAchievements(sim);
              }
            } else if (waterCheck.near) {
              const hasRod = sim.inventory.some((i) => i.itemCode === 'pancingan_bambu' && i.quantity > 0);
              const doFishing = Boolean(waterCheck.isFishingPier || hasRod || sim.attributes.thirst >= 72);
              if (doFishing) {
                if (waterCheck.pier) {
                  sim.playerRotation = Math.atan2(waterCheck.pier.waterDirX, waterCheck.pier.waterDirZ);
                }
                soundEngine.playFishingSplash(false);
                spawnPixelBurst(
                  sim.playerX + Math.sin(sim.playerRotation) * 2.4,
                  0.15,
                  sim.playerZ + Math.cos(sim.playerRotation) * 2.4,
                  '#38bdf8',
                  8
                );
                sim.activeTimedActivity = {
                  kind: 'fishing',
                  label: hasRod ? '🎣 Memancing (Joran Bambu)...' : '🎣 Memancing Ikan...',
                  x: sim.playerX + Math.sin(sim.playerRotation) * 2.4,
                  z: sim.playerZ + Math.cos(sim.playerRotation) * 2.4,
                  elapsed: 0,
                  duration: hasRod ? 1.8 : 2.5,
                  canSkip: true,
                };
                sim.animState = 'Fishing';
                pushToast(sim, 'Melempar kail pancing... (Tekan [Space] untuk percepat)', 'info');
              } else {
                triggerTimedAnim('Drinking', 0.45);
                sim.attributes.thirst = clamp(sim.attributes.thirst + 36, 0, 100);
                soundEngine.playWaterDrink();
                spawnPixelBurst(sim.playerX, 0.4, sim.playerZ, '#38bdf8', 10);
                if (waterDrinkCooldown <= 0) {
                  waterDrinkCooldown = 6;
                  sim.inventory = addMaterialToInventory(sim.inventory, 'air_mineral', 1);
                  if (sim.statistics) sim.statistics.resourcesCollected += 1;
                  triggerQuestAction(sim, 'gather_resource', 'air_mineral', 1);
                  pushLootNotification(sim, 'air_mineral', 'Air Mineral 600ml', 1);
                  spawnFloatingText(sim.playerX, 1.6, sim.playerZ, '+Water & Bottle', '#38bdf8');
                  pushToast(sim, 'Minum & Mengambil Air Bersih (+1 Air Mineral)', 'success');
                } else {
                  spawnFloatingText(sim.playerX, 1.6, sim.playerZ, '+Thirst', '#38bdf8');
                }
              }
            } else if (closestMissionQuest) {
              triggerTimedAnim('Interaction', 0.35);
              soundEngine.playPickupOrCraft();
              spawnPixelBurst(closestMissionQuest.targetX, 0.8, closestMissionQuest.targetZ, '#facc15', 14);
              spawnFloatingText(
                closestMissionQuest.targetX,
                1.4,
                closestMissionQuest.targetZ,
                `${closestMissionQuest.code}!`,
                '#fde047'
              );
              for (const obj of closestMissionQuest.objectives) {
                if (!obj.completed) {
                  triggerQuestAction(sim, obj.triggerType, obj.targetCode || 'any', 1);
                  break;
                }
              }
            } else if (closestBuildingDoor) {
              closestBuildingDoor.doorOpen = !closestBuildingDoor.doorOpen;
              triggerTimedAnim('Opening door', 0.32);
              soundEngine.playPickupOrCraft();
              triggerQuestAction(sim, 'enter_building', closestBuildingDoor.zone, 1);
            }
          } else if (actionTriggerRef.current.interact) {
            actionTriggerRef.current.interact = false;
          }

          const processCombatHits = (hits: CombatHitResult[], isRanged: boolean) => {
            if (hits.length === 0) return;
            callbacksRef.current.onTutorialAction?.('attacked_zombie');
            let kills = 0;
            let killedBoss = false;
            let anyCrit = false;

            for (const h of hits) {
              const sp = computeSpatialAudio(h.x, h.z, sim.playerX, sim.playerZ, 26);
              if (h.isCrit) anyCrit = true;
              const isToxicTarget = h.archetype === 'toxic' || (h.isBoss && sim.zombies.find((zb) => zb.id === h.zombieId)?.bossKind === 'abomination');
              const bloodCol = isToxicTarget ? '#4ade80' : '#b91c1c';
              const flashKind: ImpactFlash2D['kind'] =
                isToxicTarget
                  ? 'acid'
                  : h.isHeadshot || h.isCrit
                  ? 'crit'
                  : isRanged
                  ? 'bullet'
                  : 'slash';
              spawnImpactFlash(
                h.x,
                h.isHeadshot ? 1.15 : 0.85,
                h.z,
                isToxicTarget ? '#86efac' : h.isCrit || h.isHeadshot ? '#fef08a' : '#f8fafc',
                h.killed ? 1.35 : h.isCrit ? 1.15 : 0.85,
                flashKind,
                h.killed ? 0.19 : 0.13
              );
              // Proportional directional blood/acid burst (never obscures characters!)
              particlePool.spawnBurst(h.x, 0.85, h.z, bloodCol, h.killed ? 11 : 6, {
                spreadSpeed: h.killed ? 3.4 : 2.2,
                upwardBias: 1.8,
                sizeMin: 1.0,
                sizeMax: 1.9,
                lifeMin: 0.22,
                lifeMax: 0.45,
              });
              if (h.isCrit || h.isHeadshot) {
                particlePool.spawnBurst(h.x, 1.05, h.z, '#fde047', 4, {
                  spreadSpeed: 2.8,
                  upwardBias: 2.2,
                  sizeMin: 1.0,
                  sizeMax: 1.6,
                  lifeMin: 0.14,
                  lifeMax: 0.26,
                });
              }
              spawnGroundDecal(
                h.x + (Math.random() - 0.5) * 0.35,
                h.z + (Math.random() - 0.5) * 0.35,
                isToxicTarget ? 'acid' : 'blood',
                h.killed ? 0.58 : 0.32,
                h.killed ? 28 : 16
              );
              // Varied death feedback by attack type (headshot / fire / explosive / toxic)
              if (h.killed) {
                if (h.damageKind === 'fire' || h.damageKind === 'explosive') {
                  spawnGroundDecal(h.x, h.z, 'scorch', 0.72, 32);
                  particlePool.spawnBurst(h.x, 0.7, h.z, '#f97316', 9, {
                    spreadSpeed: 3.6,
                    upwardBias: 2.6,
                    sizeMin: 1.2,
                    sizeMax: 2.2,
                    lifeMin: 0.25,
                    lifeMax: 0.5,
                  });
                  particlePool.spawnSmokePuff(h.x, 0.8, h.z, true);
                } else if (isToxicTarget) {
                  spawnGroundDecal(h.x, h.z, 'acid', 0.85, 30);
                  particlePool.spawnBurst(h.x, 0.8, h.z, '#22c55e', 12, {
                    spreadSpeed: 3.5,
                    upwardBias: 2.1,
                    sizeMin: 1.3,
                    sizeMax: 2.2,
                    lifeMin: 0.3,
                    lifeMax: 0.65,
                  });
                } else if (h.damageKind === 'headshot') {
                  particlePool.spawnBurst(h.x, 1.15, h.z, '#7f1d1d', 8, {
                    spreadSpeed: 3.8,
                    upwardBias: 2.4,
                    sizeMin: 1.1,
                    sizeMax: 2.0,
                    lifeMin: 0.25,
                    lifeMax: 0.5,
                  });
                }
              }
              spawnFloatingText(
                h.x,
                1.55,
                h.z,
                h.killed
                  ? h.isHeadshot
                    ? `HEADSHOT -${h.damage}!`
                    : h.isCrit
                    ? `CRIT -${h.damage}!`
                    : `KILL -${h.damage}`
                  : h.isHeadshot
                  ? `HEADSHOT -${h.damage}`
                  : h.isCrit
                  ? `CRIT -${h.damage}`
                  : `-${h.damage}`,
                h.killed || h.isCrit || h.isHeadshot ? '#facc15' : '#fca5a5'
              );
              if (h.killed) {
                kills += 1;
                if (h.isBoss) killedBoss = true;
                soundEngine.playZombieDeath(h.archetype, sp);
                const droppedMat = rollRandomScavengeMaterials(sim.zombieKills * 29 + frameCounter + kills);
                sim.inventory = addMaterialToInventory(sim.inventory, droppedMat.itemCode, droppedMat.quantity);
                if (sim.statistics) sim.statistics.resourcesCollected += droppedMat.quantity;
                const kpnDrop = h.isBoss ? 120 : 6;
                sim.currency = (sim.currency || 0) + kpnDrop;
                spawnFloatingText(h.x, 2.05, h.z, `+${droppedMat.quantity} ${droppedMat.label}`, '#4ade80');
                pushLootNotification(sim, droppedMat.itemCode, droppedMat.label, droppedMat.quantity);
                if (h.isBoss) {
                  const bossEntity = sim.zombies.find((zb) => zb.id === h.zombieId);
                  const bKind = bossEntity?.bossKind || 'brute';
                  const bEv = sim.bossEventState || createInitialBossEventState();
                  const defRes = recordBossDefeat(bEv, bKind);
                  sim.bossEventState = defRes.nextBossEvent;
                  sim.currency = (sim.currency || 0) + defRes.rewards.currency;
                  for (const rewItem of defRes.rewards.items) {
                    sim.inventory = addMaterialToInventory(sim.inventory, rewItem.itemCode, rewItem.quantity);
                    const rDef = INDONESIAN_ITEMS[rewItem.itemCode];
                    pushLootNotification(sim, rewItem.itemCode, rDef?.name || rewItem.itemCode, rewItem.quantity);
                  }
                  if (!sim.craftingWorkbench) sim.craftingWorkbench = createInitialCraftingWorkbenchState();
                  if (!sim.craftingWorkbench.unlockedBlueprints.includes(defRes.rewards.blueprintId)) {
                    sim.craftingWorkbench = {
                      ...sim.craftingWorkbench,
                      unlockedBlueprints: [...sim.craftingWorkbench.unlockedBlueprints, defRes.rewards.blueprintId],
                    };
                  }
                  soundEngine.playSkillLevelUp(true);
                  pushToast(
                    sim,
                    `🏆 ${defRes.rewards.bossTitle} DIKALAHKAN! +${defRes.rewards.xp} XP · +${defRes.rewards.currency} KPN · Blueprint Boss Terbuka!`,
                    'success'
                  );
                }
                const xpReward = getXpForZombieArchetype(h.archetype);
                const xpRes = awardSurvivorXpToSim(sim, xpReward, h.isBoss ? 'Eliminasi Boss' : 'Eliminasi Zombie');
                if (xpRes.leveledUp) {
                  spawnFloatingText(sim.playerX, 2.35, sim.playerZ, `LEVEL UP! LV.${xpRes.newLevel}`, '#fde047');
                }
                const pModsKill = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
                if (pModsKill.healOnKill > 0 || pModsKill.staminaOnKill > 0) {
                  sim.attributes.health = clamp(sim.attributes.health + pModsKill.healOnKill, 0, 100);
                  sim.attributes.stamina = clamp(sim.attributes.stamina + pModsKill.staminaOnKill, 0, 100);
                }
                if (sim.stageMode?.enabled) {
                  sim.stageMode.totalStageKills += 1;
                }
                if (sim.campaignLevel && !sim.campaignBossDefeated) {
                  sim.campaignKills = (sim.campaignKills || 0) + 1;
                  if (h.isBoss && sim.campaignBossSpawned) {
                    sim.campaignBossDefeated = true;
                    soundEngine.playSkillLevelUp(true);
                    callbacksRef.current.onCampaignLevelCleared?.(sim.campaignLevel);
                  }
                }
                recordSurvivalLog(sim, `Defeated Zombie (+${xpReward} XP, +${droppedMat.quantity} ${droppedMat.label})`, 'combat');
              }
            }

            const firstHit = hits[0];
            const firstSpatial = computeSpatialAudio(firstHit.x, firstHit.z, sim.playerX, sim.playerZ, 26);
            soundEngine.playHitImpact(kills > 0, anyCrit, firstSpatial);
            hitstopTimer = kills > 0 ? 0.045 : 0.025;
            cameraTrauma = Math.min(1, cameraTrauma + (kills > 0 ? 0.36 : 0.18));

            if (kills > 0) {
              sim.zombieKills += kills;
              callbacksRef.current.onTutorialAction?.('killed_zombie');
              if (sim.statistics) {
                sim.statistics.zombieKills += kills;
                if (killedBoss) sim.statistics.bossesDefeated += 1;
              }
              triggerQuestAction(sim, killedBoss ? 'kill_boss' : 'kill_zombie', 'any', kills);
              // Check if current dangerous location sector is now secured (<= 1 live zombie within 26m of center)
              const curReg = getLocationAt(sim.playerX, sim.playerZ);
              if (
                !securedRegions.has(curReg.id) &&
                (curReg.id === 'military_base' || curReg.id === 'hospital' || curReg.id === 'industrial' || curReg.id === 'city')
              ) {
                const remain = sim.zombies.filter(
                  (z) =>
                    z.state !== 'Dead' &&
                    z.health > 0 &&
                    Math.hypot(z.x - curReg.centerX, z.z - curReg.centerZ) <= 28
                ).length;
                if (remain <= 1) {
                  securedRegions.add(curReg.id);
                  triggerQuestAction(sim, 'secure_area', curReg.id, 1);
                  pushToast(sim, `Area Secured: ${curReg.name}!`, 'success');
                }
              }
              checkAndUnlockAchievements(sim);
            }

            if (isRanged) {
              triggerCharacterSkillGain(
                sim,
                'Firearms',
                kills > 0 ? 0.18 : 0.1,
                kills > 0 ? 'Eliminasi Zombie (Senjata Api)' : 'Akurasi Tembakan'
              );
            } else {
              triggerCharacterSkillGain(
                sim,
                'Melee',
                kills > 0 ? 0.18 : 0.1,
                kills > 0 ? 'Eliminasi Zombie (Melee)' : 'Serangan Melee'
              );
              if (kills > 0) {
                triggerCharacterSkillGain(sim, 'Strength', 0.12, 'Kekuatan Fisik');
              }
            }
          };

          // Handle Thrown Explosives (Granat Fragmentasi / Bom Molotov via Quick Shortcuts 1-6)
          if (actionTriggerRef.current.throwItemCode && !isPlayerIncapacitated) {
            const throwCode = actionTriggerRef.current.throwItemCode;
            actionTriggerRef.current.throwItemCode = null;
            const slotIdx = sim.inventory.findIndex((i) => i.itemCode === throwCode && i.quantity > 0);
            if (slotIdx >= 0) {
              // Deduct 1 real item (anti-duplication)
              const nextInv = sim.inventory
                .map((it, idx) => (idx === slotIdx ? { ...it, quantity: it.quantity - 1 } : it))
                .filter((it) => it.quantity > 0);
              sim.inventory = nextInv;

              const kind: 'grenade' | 'molotov' = throwCode === 'molotov_rakitan' ? 'molotov' : 'grenade';
              const lockedZ = sim.lockedTargetZombieId
                ? sim.zombies.find((z) => z.id === sim.lockedTargetZombieId && z.state !== 'Dead')
                : null;
              const throwX = clamp(
                lockedZ ? lockedZ.x : sim.playerX + Math.sin(sim.playerRotation) * 4.5,
                WORLD_BOUND_MIN,
                WORLD_BOUND_MAX
              );
              const throwZ = clamp(
                lockedZ ? lockedZ.z : sim.playerZ + Math.cos(sim.playerRotation) * 4.5,
                WORLD_BOUND_MIN,
                WORLD_BOUND_MAX
              );
              const expRes = executeThrowableExplosion({
                throwX,
                throwZ,
                kind,
                zombies: sim.zombies,
                seed: frameCounter,
              });
              sim.zombies = expRes.updatedZombies;
              explosions.push(expRes.explosionEffect);
              spawnGroundDecal(throwX, throwZ, 'scorch', kind === 'molotov' ? 1.45 : 1.3, 35);
              particlePool.spawnSmokePuff(throwX, 0.9, throwZ, true);
              particlePool.spawnSmokePuff(throwX + 0.4, 0.7, throwZ - 0.3, true);
              soundEngine.playExplosion(kind);
              spawnPixelBurst(throwX, 0.8, throwZ, kind === 'molotov' ? '#f97316' : '#fef08a', 20);
              spawnFloatingText(throwX, 1.8, throwZ, kind === 'molotov' ? 'BURN!' : 'BOOM!', '#facc15');
              emitSoundWave(throwX, throwZ, expRes.soundRadius, sim.weather);
              cameraTrauma = Math.min(1, cameraTrauma + 0.55);
              processCombatHits(expRes.hits, true);
              callbacksRef.current.onHudTick();
            } else {
              pushToast(sim, 'Out of throwables', 'warning');
            }
          }

          if (attackCooldownTimer > 0) {
            attackCooldownTimer = Math.max(0, attackCooldownTimer - dt);
          }
          sim.attackCooldownRatio = clamp(attackCooldownTimer / Math.max(0.1, attackMaxCooldown), 0, 1);

          // Step Active Ranged Projectiles every frame
          if (projectiles.length > 0) {
            const projStep = stepProjectiles({
              projectiles,
              zombies: sim.zombies,
              buildings: sim.buildings,
              structures: sim.structures,
              dt,
            });
            projectiles = projStep.remainingProjectiles;
            sim.zombies = projStep.updatedZombies;
            for (const imp of projStep.wallImpacts) {
              spawnImpactFlash(imp.x, 0.85, imp.z, '#fef08a', 0.75, 'bullet', 0.11);
              particlePool.spawnBurst(imp.x, 0.85, imp.z, '#fbbf24', 5, {
                spreadSpeed: 2.8,
                upwardBias: 1.6,
                sizeMin: 1.0,
                sizeMax: 1.6,
                lifeMin: 0.14,
                lifeMax: 0.28,
              });
            }
            if (projStep.hits.length > 0) {
              processCombatHits(projStep.hits, true);
            }
          }

          // Decay melee combo window & ranged recoil bloom smoothly
          if (meleeComboResetTimer > 0) {
            meleeComboResetTimer = Math.max(0, meleeComboResetTimer - dt);
            if (meleeComboResetTimer <= 0) meleeComboStep = 0;
          }
          if (recoilBloom > 0) {
            recoilBloom = Math.max(0, recoilBloom - dt * 0.28);
          }

          // Maintain valid LOS-checked Target Lock & live passive Auto-Aim target indicator
          const equippedWep =
            sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
            sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
            sim.inventory[0];
          const activeWepCode = equippedWep?.itemCode || 'parang_baja';
          const activeProfile = getWeaponCombatProfile(activeWepCode);
          const effectiveAutoAimMode: AutoAimMode =
            sim.autoAimMode || (sim.autoTargetAssist === false ? 'off' : 'high');
          const lockAllowed = sim.targetLockEnabled !== false;
          const targetPriority: TargetPriorityMode = sim.targetPriority || 'facing';
          const aimSens = clamp(sim.aimSensitivity ?? 1.0, 0.5, 2.0);
          const effectiveTargetRange = activeProfile.isRanged
            ? activeProfile.range
            : Math.max(activeProfile.range + 2.2, 5.2);

          if (!lockAllowed) {
            sim.lockedTargetZombieId = null;
            sim.isAiming = false;
          } else if (sim.lockedTargetZombieId) {
            const lockedAlive = sim.zombies.find(
              (z) =>
                z.id === sim.lockedTargetZombieId &&
                z.state !== 'Dead' &&
                z.health > 0 &&
                Math.hypot(z.x - sim.playerX, z.z - sim.playerZ) <= Math.max(activeProfile.range * 1.3, 16) &&
                hasLineOfSight(sim.playerX, sim.playerZ, z.x, z.z, sim.buildings, sim.structures)
            );
            if (!lockedAlive) {
              // Target died, moved out of range, or ducked behind a wall -> smoothly switch or release
              const replacement =
                effectiveAutoAimMode !== 'off'
                  ? findAutoTargetZombie(
                      sim.playerX,
                      sim.playerZ,
                      sim.playerRotation,
                      sim.zombies,
                      effectiveTargetRange,
                      null,
                      {
                        autoAimMode: effectiveAutoAimMode,
                        targetPriority,
                        targetLockEnabled: false,
                        buildings: sim.buildings,
                        structures: sim.structures,
                      }
                    )
                  : null;
              sim.lockedTargetZombieId = replacement ? replacement.id : null;
              sim.isAiming = Boolean(replacement);
            }
          }

          // Continuous passive Auto-Aim target indicator (so reticle highlights valid LOS zombie!)
          const passiveTarget =
            effectiveAutoAimMode !== 'off' && !sim.drivingVehicleId && !isPlayerIncapacitated
              ? findAutoTargetZombie(
                  sim.playerX,
                  sim.playerZ,
                  sim.playerRotation,
                  sim.zombies,
                  effectiveTargetRange,
                  sim.lockedTargetZombieId,
                  {
                    autoAimMode: effectiveAutoAimMode,
                    targetPriority,
                    targetLockEnabled: lockAllowed,
                    buildings: sim.buildings,
                    structures: sim.structures,
                  }
                )
              : null;
          sim.autoAimTargetZombieId = passiveTarget ? passiveTarget.id : null;

          const wantsAttack = Boolean(
            actionTriggerRef.current.attack ||
            actionTriggerRef.current.attackHeld ||
            (mouseAttackHeld && !sim.isTouchDevice)
          );

          if (wantsAttack && attackCooldownTimer <= 0 && !sim.drivingVehicleId && !isPlayerIncapacitated && dodgeTimer <= 0) {
            actionTriggerRef.current.attack = false;
            const wepUpgradeLevel = equippedWep?.upgradeLevel || 1;
            const recentDesktopMouse =
              !sim.isTouchDevice &&
              now - lastMouseAimAt < 2200 &&
              Math.hypot(pointerWorldX - sim.playerX, pointerWorldZ - sim.playerZ) > 0.45;

            const rawAimAngle = recentDesktopMouse
              ? Math.atan2(pointerWorldX - sim.playerX, pointerWorldZ - sim.playerZ)
              : sim.playerRotation;

            const combatRange = activeProfile.isRanged ? activeProfile.range : activeProfile.range + 1.5;
            const autoTarget = findAutoTargetZombie(
              sim.playerX,
              sim.playerZ,
              rawAimAngle,
              sim.zombies,
              combatRange,
              sim.lockedTargetZombieId,
              {
                autoAimMode: effectiveAutoAimMode,
                targetPriority,
                targetLockEnabled: lockAllowed,
                buildings: sim.buildings,
                structures: sim.structures,
              }
            );

            let aimAngle = rawAimAngle;
            if (autoTarget) {
              const targetAngle = Math.atan2(autoTarget.x - sim.playerX, autoTarget.z - sim.playerZ);
              const isHardLocked = Boolean(lockAllowed && sim.lockedTargetZombieId === autoTarget.id);
              aimAngle = applyAimAssistAngle(
                rawAimAngle,
                targetAngle,
                effectiveAutoAimMode,
                aimSens,
                isHardLocked
              );
              sim.autoAimTargetZombieId = autoTarget.id;
            }

            sim.playerRotation = aimAngle;
            sim.compassDir = getCompassDirection8(aimAngle);
            const atkPerkMods = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
            const effectiveCooldown = activeProfile.isRanged
              ? activeProfile.cooldownSec / Math.max(0.5, atkPerkMods.fireRateMult)
              : activeProfile.cooldownSec;
            attackMaxCooldown = effectiveCooldown;
            attackCooldownTimer = effectiveCooldown;
            sim.attributes.stamina = Math.max(
              0,
              sim.attributes.stamina - activeProfile.staminaCost * 0.6 * atkPerkMods.staminaDrainMult
            );

            if (activeProfile.isRanged && equippedWep) {
              const fireRes = spawnRangedProjectiles({
                playerX: sim.playerX,
                playerZ: sim.playerZ,
                aimAngle,
                weaponSlot: equippedWep,
                inventory: sim.inventory,
                attrs: sim.attributes,
                skills: sim.skills,
                recoilBloom,
                seed: frameCounter + Math.floor(now),
              });
              sim.inventory = fireRes.updatedInventory;
              if (fireRes.fired) {
                triggerTimedAnim('Shooting', 0.28);
                soundEngine.playGunshot(activeWepCode === 'senapan_berburu' || activeWepCode === 'shotgun_taktis');
                projectiles.push(...fireRes.projectiles);
                if (fireRes.muzzleEffect) swingEffects.push(fireRes.muzzleEffect);
                // Eject tiny brass shell casing sideways from chamber
                const ejectX = sim.playerX + Math.cos(aimAngle) * 0.32;
                const ejectZ = sim.playerZ - Math.sin(aimAngle) * 0.32;
                particlePool.spawnBurst(ejectX, 0.95, ejectZ, '#eab308', 1, {
                  spreadSpeed: 1.4,
                  upwardBias: 1.8,
                  sizeMin: 1.0,
                  sizeMax: 1.2,
                  lifeMin: 0.25,
                  lifeMax: 0.38,
                });
                spawnGroundDecal(ejectX + (Math.random() - 0.5) * 0.3, ejectZ + (Math.random() - 0.5) * 0.3, 'shell', 0.18, 12);
                emitSoundWave(sim.playerX, sim.playerZ, fireRes.profile.soundRadius, sim.weather);
                recoilBloom = Math.min(0.24, recoilBloom + fireRes.profile.recoilKick * 0.16);
                cameraTrauma = Math.min(1, cameraTrauma + fireRes.profile.recoilKick);
              } else if (fireRes.outOfAmmo) {
                soundEngine.playButtonClick();
                pushToast(sim, 'Out of Ammo — Press R / Switch Weapon', 'warning');
              }
            } else {
              triggerTimedAnim('Attacking', Math.min(0.38, activeProfile.cooldownSec * 0.72));
              soundEngine.playWeaponSwing(activeProfile.style);
              const meleeRes = executeMeleeAttack({
                playerX: sim.playerX,
                playerZ: sim.playerZ,
                aimAngle,
                weaponCode: activeWepCode,
                weaponUpgradeLevel: wepUpgradeLevel,
                comboStep: meleeComboStep,
                attrs: sim.attributes,
                skills: sim.skills,
                zombies: sim.zombies,
                buildings: sim.buildings,
                structures: sim.structures,
                seed: frameCounter + Math.floor(now),
              });
              meleeComboStep = (meleeComboStep + 1) % 3;
              meleeComboResetTimer = 1.15;
              sim.zombies = meleeRes.updatedZombies;
              swingEffects.push(meleeRes.swingEffect);
              emitSoundWave(sim.playerX, sim.playerZ, meleeRes.profile.soundRadius, sim.weather);
              // Gentle real weapon durability degradation on hit
              if (equippedWep && meleeRes.hits.length > 0) {
                const maxDur = equippedWep.maxDurability || INDONESIAN_ITEMS[equippedWep.itemCode]?.maxDurability || 100;
                const nextDur = Math.max(1, equippedWep.durability - 0.65 * meleeRes.hits.length);
                equippedWep.durability = Math.round(nextDur * 10) / 10;
                if (nextDur / maxDur < 0.18 && frameCounter % 8 === 0) {
                  pushToast(sim, '⚠️ Senjata hampir rusak — gunakan Repair Kit di Workbench!', 'warning');
                }
              }
              processCombatHits(meleeRes.hits, false);
            }
          } else {
            actionTriggerRef.current.attack = false;
          }

          // Step Peaceful-Prep -> Outbreak Warning -> Outbreak Active Wave Scheduler
          if (sim.outbreakState && sim.outbreakState.phase !== 'OUTBREAK_ACTIVE') {
            const outbreakRes = stepOutbreakPhase({
              state: sim.outbreakState,
              anchorX: sim.playerX,
              anchorZ: sim.playerZ,
              difficultyMult: worldMods.zombieDamageMult || 1.0,
              isHordeMode: sim.gameMode === 'horde',
              dt,
            });
            sim.outbreakState = outbreakRes.nextState;

            if (outbreakRes.warningStartedNow) {
              soundEngine.playRaidAlarm();
              const mins = Math.floor(outbreakRes.nextState.remainingSeconds / 60);
              const secs = Math.floor(outbreakRes.nextState.remainingSeconds % 60);
              const eta = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
              pushToast(
                sim,
                `📡 SINYAL DARURAT: Rombongan zombie mendekat dari arah ${outbreakRes.nextState.approachDir || 'TIMUR'}! (${eta})`,
                'critical'
              );
              recordSurvivalLog(
                sim,
                `📡 SINYAL DARURAT: Rombongan zombie pertama terdeteksi di arah ${outbreakRes.nextState.approachDir || 'TIMUR'} (ETA ${eta})!`,
                'combat'
              );
              callbacksRef.current.onHudTick();
            }

            if (outbreakRes.outbreakStartedNow) {
              const incoming = [...outbreakRes.spawnedHorde, ...outbreakRes.ambientZombies];
              sim.zombies = [...sim.zombies, ...incoming];
              soundEngine.playRaidAlarm();
              soundEngine.playZombieGrowl('brute');
              spawnFloatingText(
                sim.playerX,
                2.5,
                sim.playerZ,
                '🚨 ROMBONGAN ZOMBIE PERTAMA MENYERBU!',
                '#ef4444'
              );
              recordSurvivalLog(
                sim,
                `🚨 WABAH DIMULAI: ${outbreakRes.spawnedHorde.length} rombongan zombie menyerang dari arah ${outbreakRes.nextState.approachDir || 'TIMUR'}!`,
                'combat'
              );
              callbacksRef.current.onHudTick();
            }
          }

          // Step Dynamic Base Raid Scheduler ONLY after the initial outbreak is active
          if ((!sim.outbreakState || sim.outbreakState.phase === 'OUTBREAK_ACTIVE') && sim.baseSiegeState && mainBase) {
            const raidRes = stepBaseRaidScheduler({
              state: sim.baseSiegeState,
              markas: mainBase,
              zombies: sim.zombies,
              dayCount: sim.dayCount,
              playerLevel: sim.progression?.level || 1,
              difficultyMult: worldMods.zombieDamageMult || 1.0,
              dt,
            });
            sim.baseSiegeState = raidRes.nextState;

            if (raidRes.warningStartedNow) {
              soundEngine.playRaidAlarm();
              const mins = Math.floor(raidRes.nextState.countdownSeconds / 60);
              const secs = Math.floor(raidRes.nextState.countdownSeconds % 60);
              const eta = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
              pushToast(
                sim,
                `⚠️ WARNING: ${raidRes.nextState.raidType} mendekat dari arah ${raidRes.nextState.approachDir}! ETA ${eta} (${raidRes.nextState.threatLevel})`,
                'critical'
              );
              recordSurvivalLog(
                sim,
                `⚠️ WARNING: ZOMBIE HORDE APPROACHING (${raidRes.nextState.raidType} · Threat ${raidRes.nextState.threatLevel} · Arah ${raidRes.nextState.approachDir} · ETA ${eta})!`,
                'combat'
              );
              callbacksRef.current.onHudTick();
            }

            if (raidRes.raidStartedNow && raidRes.spawnedZombies.length > 0) {
              sim.zombies = [...sim.zombies, ...raidRes.spawnedZombies];
              soundEngine.playRaidAlarm();
              soundEngine.playZombieGrowl('brute');
              spawnFloatingText(
                mainBase.x,
                2.6,
                mainBase.z,
                `🚨 ${raidRes.nextState.raidType?.toUpperCase() || 'RAID'} #${raidRes.nextState.waveNumber} MENYERANG!`,
                '#ef4444'
              );
              recordSurvivalLog(
                sim,
                `🚨 BASE RAID #${raidRes.nextState.waveNumber} (${raidRes.nextState.raidType}): ${raidRes.spawnedZombies.length} zombie menyerbu dari arah ${raidRes.nextState.approachDir}!`,
                'combat'
              );
              callbacksRef.current.onHudTick();
            }

            // Automated Main Base Roof Turret Defense (Lv.2 Batu / Lv.3 Besi / Lv.4 Baja Taktis)
            if (
              sim.baseSiegeState.phase === 'SIEGE_ACTIVE' &&
              (mainBase.turretLevel || 0) > 0 &&
              (mainBase.health || 0) > 0
            ) {
              const aliveNearBase = sim.zombies.filter(
                (z) =>
                  z.state !== 'Dead' &&
                  z.health > 0 &&
                  Math.hypot(z.x - mainBase.x, z.z - mainBase.z) < 22
              );
              turretCooldownTimer = Math.max(0, turretCooldownTimer - dt);
              if (turretCooldownTimer <= 0 && aliveNearBase.length > 0) {
                const pModsT = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
                turretCooldownTimer = Math.max(0.45, 1.35 - (mainBase.turretLevel || 1) * 0.25);
                const targetZ = aliveNearBase[0];
                const turretDmg = Math.round(
                  (28 + (mainBase.turretLevel || 1) * 18) * (pModsT.turretDamageMult || 1)
                );
                targetZ.health = Math.max(0, targetZ.health - turretDmg);
                soundEngine.playTurretShot();
                spawnPixelBurst(targetZ.x, 1.0, targetZ.z, '#38bdf8', 8);
                spawnFloatingText(targetZ.x, 1.7, targetZ.z, `TURRET -${turretDmg}`, '#38bdf8');
                if (targetZ.health <= 0) {
                  targetZ.state = 'Dead';
                  targetZ.koTimer = 0.45;
                  targetZ.deathProgress = 0.05;
                  sim.zombieKills += 1;
                }
              }
            }

            if (raidRes.raidFinishedNow && raidRes.completedSummary) {
              const sum = raidRes.completedSummary;
              sim.inventory = addMaterialToInventory(sim.inventory, 'batu_bata', 4);
              sim.inventory = addMaterialToInventory(sim.inventory, 'besi_logam', 3);
              sim.inventory = addMaterialToInventory(sim.inventory, 'komponen_logam', 2);
              sim.inventory = addMaterialToInventory(sim.inventory, 'inti_baja', 1);
              awardSurvivorXpToSim(sim, 90 + sum.waveNumber * 25, `Bertahan dari Raid #${sum.waveNumber}`);
              soundEngine.playSkillLevelUp(true);
              spawnFloatingText(
                mainBase.x,
                2.5,
                mainBase.z,
                `RAID #${sum.waveNumber} SELESAI! (${sum.zombiesDefeated} KILLS · -${sum.baseDamageTaken} BASE HP)`,
                '#4ade80'
              );
              pushToast(
                sim,
                `Raid #${sum.waveNumber} berhasil ditahan! ${sum.zombiesDefeated} zombie gugur · Kerusakan markas ${sum.baseDamageTaken} HP. Perbaiki struktur sebelum gelombang berikutnya!`,
                'success'
              );
              recordSurvivalLog(
                sim,
                `🏆 RAID #${sum.waveNumber} (${sum.raidType}) SELESAI: ${sum.zombiesDefeated} zombie dikalahkan, kerusakan markas ${sum.baseDamageTaken} HP, ${sum.structuresDestroyed} struktur rusak. Hadiah material ditambahkan.`,
                'combat'
              );
              callbacksRef.current.onHudTick();
            }
          }

          // Step Active Base Defense & Survival Structures (Spike Traps, Bear Traps, Auto-Turrets, Alarms, Rain Collectors)
          if (sim.structures.length > 0) {
            const pModsDef = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
            const defRes = stepBaseDefenseStructures({
              structures: sim.structures,
              zombies: sim.zombies,
              weather: sim.weather,
              generatorPowered: Boolean(sim.baseGenerator?.isRunning),
              turretDamageMult: pModsDef.turretDamageMult || 1.0,
              dt,
            });
            sim.structures = defRes.updatedStructures;
            if (defRes.alarmTriggered) {
              soundEngine.playRaidAlarm();
              pushToast(sim, '🚨 Alarm Perimeter Markas berbunyi — zombie mendekat!', 'warning');
            }
            for (const shot of defRes.turretShots) {
              soundEngine.playTurretShot();
              projectiles.push({
                id: `turret_${frameCounter}_${Math.random().toString(36).slice(2, 5)}`,
                x: shot.sx,
                z: shot.sz,
                prevX: shot.sx,
                prevZ: shot.sz,
                vx: (shot.tx - shot.sx) * 14,
                vz: (shot.tz - shot.sz) * 14,
                damage: 0,
                rangeRemaining: Math.hypot(shot.tx - shot.sx, shot.tz - shot.sz),
                weaponCode: 'pistol_g2',
                color: '#38bdf8',
                isCrit: false,
                life: 0.25,
              });
            }
            for (const hit of defRes.damagedZombies) {
              const targetZ = sim.zombies.find((z) => z.id === hit.zombieId);
              if (!targetZ || targetZ.state === 'Dead') continue;
              targetZ.health = Math.max(0, targetZ.health - hit.damage);
              targetZ.hitFlashTimer = 0.16;
              if (hit.staggerSec) {
                targetZ.staggerTimer = Math.max(targetZ.staggerTimer || 0, hit.staggerSec);
              }
              if (hit.sourceType === 'bear_trap') {
                soundEngine.playTrapSnap();
                spawnFloatingText(hit.zx, 1.5, hit.zz, `SNAP! -${hit.damage}`, '#f97316');
              } else if (hit.sourceType === 'auto_turret') {
                spawnPixelBurst(hit.zx, 0.9, hit.zz, '#38bdf8', 5);
              } else {
                spawnPixelBurst(hit.zx, 0.5, hit.zz, '#dc2626', 4);
              }
              if (targetZ.health <= 0) {
                targetZ.state = 'Dead';
                targetZ.koTimer = 0.45;
                targetZ.deathProgress = 0.05;
                sim.zombieKills += 1;
                if (sim.statistics) sim.statistics.zombieKills += 1;
                triggerQuestAction(sim, 'kill_zombie', 'any', 1);
              }
            }
          }

          let activeAttackers = 0;
          let nearbyZombiesCount = 0;
          let nearbyBossAlive = false;
          for (const z of sim.zombies) {
            if (z.state === 'Dead' || z.health <= 0) continue;
            if (z.state === 'Attacking') activeAttackers++;
            const d = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
            if (d < 14) nearbyZombiesCount++;
            if (z.archetype === 'boss' && d < 32) nearbyBossAlive = true;
          }
          // Dynamic Danger Tension Audio Pulse during Boss, Base Raid, or Zombie Assault!
          if (nearbyBossAlive) {
            soundEngine.playDangerPulse('boss');
          } else if (sim.baseSiegeState?.phase === 'SIEGE_ACTIVE') {
            soundEngine.playDangerPulse('raid');
          } else if (activeAttackers > 0 || nearbyZombiesCount >= 3) {
            soundEngine.playDangerPulse('zombie');
          }

          const diffCfg = DIFFICULTY_CONFIGS[sim.difficulty || 'Normal'];
          const siegeTargetBuilding =
            sim.baseSiegeState?.phase === 'SIEGE_ACTIVE' && mainBase ? mainBase : null;

          for (let i = 0; i < sim.zombies.length; i++) {
            const z = sim.zombies[i];
            // Hard Guard: Dead or collapsing zombies NEVER move, chase, or deal damage!
            if (z.state === 'Dead' || z.health <= 0 || (z.deathProgress ?? 0) > 0) {
              z.state = 'Dead';
              z.health = 0;
              z.windupTimer = 0;
              z.attackCooldown = 0;
              if (typeof z.deathProgress === 'number' && z.deathProgress < 1) {
                z.deathProgress = Math.min(1, z.deathProgress + dt * 2.8);
              } else if (typeof z.deathProgress !== 'number') {
                z.deathProgress = 1;
              }
              if (z.knockbackVx || z.knockbackVz) {
                const kNx = clamp(z.x + (z.knockbackVx || 0) * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
                const kNz = clamp(z.z + (z.knockbackVz || 0) * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
                if (!isPointInWater(kNx, kNz) && !checkBuildingCollision(kNx, kNz, 0.42, sim.buildings, sim.structures)) {
                  z.x = kNx;
                  z.z = kNz;
                }
                const damp = Math.exp(-9 * dt);
                z.knockbackVx = (z.knockbackVx || 0) * damp;
                z.knockbackVz = (z.knockbackVz || 0) * damp;
                if (Math.hypot(z.knockbackVx, z.knockbackVz) < 0.15) {
                  z.knockbackVx = 0;
                  z.knockbackVz = 0;
                }
              }
              continue;
            }

            if (z.knockbackVx || z.knockbackVz) {
              const kNx = clamp(z.x + (z.knockbackVx || 0) * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              const kNz = clamp(z.z + (z.knockbackVz || 0) * dt, WORLD_BOUND_MIN, WORLD_BOUND_MAX);
              if (!isPointInWater(kNx, kNz) && !checkBuildingCollision(kNx, kNz, 0.42, sim.buildings, sim.structures)) {
                z.x = kNx;
                z.z = kNz;
              }
              const damp = Math.exp(-8.5 * dt);
              z.knockbackVx = (z.knockbackVx || 0) * damp;
              z.knockbackVz = (z.knockbackVz || 0) * damp;
              if (Math.hypot(z.knockbackVx, z.knockbackVz) < 0.15) {
                z.knockbackVx = 0;
                z.knockbackVz = 0;
              }
            }

            if (z.staggerTimer && z.staggerTimer > 0) {
              z.staggerTimer = Math.max(0, z.staggerTimer - dt);
              z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);
              continue;
            }

            // Distance-based AI throttling optimization: distant offscreen zombies update 1/3 frames
            const distToPlayerZ = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
            if (!z.raidSpawned && z.archetype !== 'boss' && distToPlayerZ > 44 && (frameCounter + i) % 3 !== 0) {
              continue;
            }

            const dist = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
            if (!siegeTargetBuilding && dist > 56 && frameCounter % 16 !== i % 16) {
              continue;
            }
            if (!siegeTargetBuilding && dist > 30 && dist <= 56 && frameCounter % 4 !== i % 4) {
              continue;
            }
            const stepDt = !siegeTargetBuilding && dist > 56 ? dt * 16 : !siegeTargetBuilding && dist > 30 ? dt * 4 : dt;
            const prevState = z.state;

            // Zombies can also spot, chase & attack roaming outdoor NPCs if an NPC is closer than the player!
            let targetNpc: NPCInstance | null = null;
            let chaseTargetX = sim.playerX;
            let chaseTargetZ = sim.playerZ;
            if (!siegeTargetBuilding && z.archetype !== 'boss' && sim.npcs && sim.npcs.length > 0) {
              let bestNpcDist = Math.min(dist, 14.5);
              for (const candNpc of sim.npcs) {
                if (candNpc.status === 'dead' || candNpc.health <= 0) continue;
                const dNpc = Math.hypot(z.x - candNpc.x, z.z - candNpc.z);
                if (dNpc < bestNpcDist) {
                  bestNpcDist = dNpc;
                  targetNpc = candNpc;
                }
              }
              if (targetNpc) {
                chaseTargetX = targetNpc.x;
                chaseTargetZ = targetNpc.z;
              }
            }

            const aiOut = stepZombieAI(
              z,
              chaseTargetX,
              chaseTargetZ,
              targetNpc ? false : sim.isCrouching,
              latestSoundEvent,
              sim.structures,
              stepDt,
              activeAttackers,
              4,
              sim.buildings,
              sim.zombies,
              siegeTargetBuilding
            );
            const nextScreamTimer = Math.max(0, (z.screamTimer || 0) - stepDt);
            sim.zombies[i] = {
              ...aiOut.zombie,
              knockbackVx: z.knockbackVx,
              knockbackVz: z.knockbackVz,
              staggerTimer: z.staggerTimer,
              screamTimer: nextScreamTimer,
              lastDamageKind: z.lastDamageKind,
              deathProgress: z.deathProgress,
            };

            // Spatial Zombie detection vocalization, Screamer sonic rally & Toxic acid trail
            if (prevState !== 'Chasing' && aiOut.zombie.state === 'Chasing' && dist < 24) {
              const sp = computeSpatialAudio(aiOut.zombie.x, aiOut.zombie.z, sim.playerX, sim.playerZ, 26);
              soundEngine.playZombieGrowl(aiOut.zombie.archetype, sp);
              if (aiOut.zombie.archetype === 'screamer') {
                sim.zombies[i].screamTimer = 1.05;
                emitSoundWave(aiOut.zombie.x, aiOut.zombie.z, 26, sim.weather);
                spawnImpactFlash(aiOut.zombie.x, 1.25, aiOut.zombie.z, '#c084fc', 1.65, 'sonic', 0.35);
                spawnFloatingText(aiOut.zombie.x, 1.9, aiOut.zombie.z, 'SHRIEK!', '#d8b4fe');
                // Alert nearby wandering/idle zombies to rally!
                for (let j = 0; j < sim.zombies.length; j++) {
                  if (j === i) continue;
                  const ally = sim.zombies[j];
                  if (
                    ally.state !== 'Dead' &&
                    ally.health > 0 &&
                    (ally.state === 'Idle' || ally.state === 'Wandering') &&
                    Math.hypot(ally.x - aiOut.zombie.x, ally.z - aiOut.zombie.z) < 18
                  ) {
                    ally.state = 'Investigating';
                    ally.targetX = sim.playerX;
                    ally.targetZ = sim.playerZ;
                  }
                }
              }
            }
            if (
              aiOut.zombie.archetype === 'screamer' &&
              aiOut.zombie.state === 'Attacking' &&
              (sim.zombies[i].screamTimer || 0) <= 0
            ) {
              sim.zombies[i].screamTimer = 0.85;
              spawnImpactFlash(aiOut.zombie.x, 1.2, aiOut.zombie.z, '#c084fc', 1.4, 'sonic', 0.28);
            }
            if (
              aiOut.zombie.archetype === 'toxic' &&
              dist < 20 &&
              (frameCounter + i * 7) % 28 === 0
            ) {
              particlePool.spawnBurst(aiOut.zombie.x, 0.72, aiOut.zombie.z, '#4ade80', 1, {
                spreadSpeed: 0.7,
                upwardBias: 0.8,
                sizeMin: 1.0,
                sizeMax: 1.6,
                lifeMin: 0.25,
                lifeMax: 0.5,
              });
            }

            if (aiOut.playerDamageDealt > 0 && targetNpc && targetNpc.status !== 'dead' && targetNpc.health > 0) {
              const npcDmg = Math.max(4, Math.round(aiOut.playerDamageDealt * 0.72));
              targetNpc.health = Math.max(0, targetNpc.health - npcDmg);
              targetNpc.actionLabel = 'Diserang Zombie!';
              spawnPixelBurst(targetNpc.x, 0.9, targetNpc.z, '#991b1b', 8);
              spawnFloatingText(targetNpc.x, 1.65, targetNpc.z, `-${npcDmg} HP`, '#f97316');
              if (dist < 26) {
                soundEngine.playZombieAttack(computeSpatialAudio(z.x, z.z, sim.playerX, sim.playerZ, 24));
              }
              if (targetNpc.health <= 0) {
                targetNpc.status = 'dead';
                targetNpc.state = 'Idle';
                targetNpc.actionLabel = 'Tumbang';
                spawnFloatingText(targetNpc.x, 2.0, targetNpc.z, '💀 TUMBANG', '#ef4444');
                pushToast(sim, `💀 ${targetNpc.name} tumbang diserang zombie!`, 'critical');
              } else if (dist < 24 && frameCounter % 90 === 0) {
                pushToast(sim, `⚠️ ${targetNpc.name} sedang diserang zombie!`, 'warning');
              }
            } else if (aiOut.playerDamageDealt > 0 && !sim.drivingVehicleId && !isPlayerIncapacitated && dodgeTimer <= 0) {
              const isTutorialDummy = z.id === 'z_tutorial_dummy';
              const armorRed = Math.min(0.45, ((sim.attributes.defense || 0) / 100));
              const scaledDamage = isTutorialDummy
                ? Math.min(3, Math.max(1, aiOut.playerDamageDealt * 0.2))
                : Math.max(
                    1,
                    aiOut.playerDamageDealt *
                      diffCfg.zombieDamageMultiplier *
                      worldMods.zombieDamageMult *
                      (1 - armorRed)
                  );
              sim.attributes.health = Math.max(isTutorialDummy ? 35 : 0, sim.attributes.health - scaledDamage);
              sim.attributes.pain = clamp(sim.attributes.pain + (isTutorialDummy ? 3 : 14), 0, 100);
              triggerTimedAnim('Taking damage', 0.32);
              if (!isTutorialDummy && Math.random() < 0.25) sim.attributes.bleeding = true;
              if (!isTutorialDummy && Math.random() < 0.15) {
                sim.attributes.infection = clamp(sim.attributes.infection + 8, 0, 100);
              }
              cameraTrauma = Math.min(1, cameraTrauma + 0.55);
              hitstopTimer = 0.04;
              spawnPixelBurst(sim.playerX, 0.9, sim.playerZ, '#991b1b', 12);
              spawnFloatingText(
                sim.playerX,
                1.7,
                sim.playerZ,
                `-${Math.round(scaledDamage)} HP`,
                '#ef4444'
              );
              soundEngine.playZombieAttack(computeSpatialAudio(z.x, z.z, sim.playerX, sim.playerZ, 20));
              soundEngine.playHitImpact(false);
            }

            if (worldMods.baseDamage && aiOut.damagedStructureId && aiOut.structureDamageDealt > 0) {
              const targetStruct = sim.structures.find((s) => s.id === aiOut.damagedStructureId);
              if (targetStruct) {
                const bruteBonus = z.archetype === 'boss' && z.bossKind === 'brute' ? 3.0 : 1.0;
                const finalStructDmg = Math.round(aiOut.structureDamageDealt * bruteBonus);
                targetStruct.health = Math.max(0, targetStruct.health - finalStructDmg);
                if (sim.baseSiegeState?.phase === 'SIEGE_ACTIVE') {
                  sim.baseSiegeState.waveDamageTaken = (sim.baseSiegeState.waveDamageTaken || 0) + finalStructDmg;
                  if (targetStruct.health <= 0) {
                    sim.baseSiegeState.waveStructuresDestroyed = (sim.baseSiegeState.waveStructuresDestroyed || 0) + 1;
                  }
                }
                spawnPixelBurst(targetStruct.x, 0.6, targetStruct.z, '#a16207', 6);
                soundEngine.playBuildingDamage(targetStruct.health <= 0);
                if (targetStruct.health <= 0) {
                  pushToast(sim, `${targetStruct.name} Destroyed`, 'critical');
                }
              }
            }

            if (worldMods.baseDamage && aiOut.damagedBuildingId && aiOut.buildingDamageDealt > 0) {
              const bIdx = sim.buildings.findIndex((b) => b.id === aiOut.damagedBuildingId);
              if (bIdx >= 0) {
                const wasBreached = Boolean(sim.buildings[bIdx].breached);
                const bruteBonus = z.archetype === 'boss' && z.bossKind === 'brute' ? 2.5 : 1.0;
                const dmgRes = applyZombieBuildingDamage(
                  sim.buildings[bIdx],
                  Math.round(aiOut.buildingDamageDealt * bruteBonus)
                );
                sim.buildings[bIdx] = dmgRes.updatedBuilding;
                if (sim.baseSiegeState?.phase === 'SIEGE_ACTIVE') {
                  sim.baseSiegeState.waveDamageTaken =
                    (sim.baseSiegeState.waveDamageTaken || 0) + dmgRes.actualDamage;
                }
                spawnPixelBurst(
                  sim.buildings[bIdx].x,
                  1.1,
                  sim.buildings[bIdx].z,
                  '#f97316',
                  8
                );
                soundEngine.playBuildingDamage(dmgRes.isDestroyed || (!wasBreached && Boolean(dmgRes.updatedBuilding.breached)));
                spawnFloatingText(
                  sim.buildings[bIdx].x,
                  2.1,
                  sim.buildings[bIdx].z,
                  `-${dmgRes.actualDamage} BASE`,
                  '#fb923c'
                );
                if (!wasBreached && dmgRes.updatedBuilding.breached) {
                  pushToast(sim, 'Door Destroyed', 'critical');
                } else {
                  pushToast(sim, 'Base Under Attack', 'critical');
                }
                if (dmgRes.isDestroyed) {
                  recordSurvivalLog(sim, `${dmgRes.updatedBuilding.name} heavily damaged!`, 'combat');
                }
              }
            }
          }

          if (latestSoundEvent) {
            latestSoundEvent.ttl -= dt;
            if (latestSoundEvent.ttl <= 0) latestSoundEvent = null;
          }

          // Step Interactive Base Farming Plots (perk-boosted)
          const perkModsLoop = sim.perkModifiers || computePerkModifiers(sim.progression?.unlockedPerks);
          sim.farmingPlots = stepFarmingPlots(
            sim.farmingPlots,
            dt,
            sim.weather,
            perkModsLoop.cropGrowthMult
          );

          // Step Base Generator fuel & condition wear
          if (sim.baseGenerator) {
            const genRes = stepBaseGenerator(sim.baseGenerator, dt, perkModsLoop.generatorFuelMult);
            sim.baseGenerator = genRes.next;
            if (genRes.ranOutOfFuel) {
              pushToast(sim, 'Generator Markas kehabisan BBM! Isi dengan Jeriken Bensin.', 'warning');
              callbacksRef.current.onHudTick();
            } else if (genRes.needsMaintenance) {
              pushToast(sim, 'Generator rusak — butuh Repair Kit / Komponen Elektronik!', 'warning');
              callbacksRef.current.onHudTick();
            }
          }

          // Step Flashlight Battery Drain & Auto-Recharge near Active Generator
          if (typeof sim.flashlightBattery !== 'number') sim.flashlightBattery = 100;
          if (sim.flashlightOn) {
            sim.flashlightBattery = Math.max(0, sim.flashlightBattery - dt * 0.45);
            if (sim.flashlightBattery <= 0) {
              const batIdx = sim.inventory.findIndex((i) => i.itemCode === 'baterai_aa' && i.quantity > 0);
              if (batIdx >= 0) {
                sim.inventory = sim.inventory
                  .map((it, idx) => (idx === batIdx ? { ...it, quantity: it.quantity - 1 } : it))
                  .filter((it) => it.quantity > 0);
                sim.flashlightBattery = 100;
                pushToast(sim, '🔋 Baterai Senter diganti otomatis (100%).', 'info');
              } else {
                sim.flashlightOn = false;
                pushToast(sim, '🔋 Baterai Senter habis! Isi di dekat Generator atau rakit Baterai.', 'warning');
              }
              callbacksRef.current.onHudTick();
            }
          } else if (
            sim.baseGenerator?.isRunning &&
            Math.hypot(sim.playerX - sim.baseGenerator.x, sim.playerZ - sim.baseGenerator.z) <= sim.baseGenerator.powerRadius
          ) {
            sim.flashlightBattery = Math.min(100, sim.flashlightBattery + dt * 6.0);
          }

          // Step Background Crafting Workbench Queue (keeps running cleanly while exploring or closing modals!)
          if (sim.craftingWorkbench && sim.craftingWorkbench.queue.length > 0) {
            const crafterCount = (sim.npcs || []).filter(
              (n) => n.status === 'base_member' && n.job === 'Crafter' && n.health > 0
            ).length;
            const maxCarry = 18 + (sim.skills.Strength || 1) * 2 + (perkModsLoop.extraCarryKg || 0) + 12;
            const craftStep = stepCraftingQueue({
              workbench: sim.craftingWorkbench,
              inventory: sim.inventory,
              dt,
              maxCarryWeightKg: maxCarry,
              generatorPowered: Boolean(sim.baseGenerator?.isRunning),
              crafterNpcCount: crafterCount,
            });
            sim.craftingWorkbench = craftStep.updatedWorkbench;
            sim.inventory = craftStep.updatedInventory;
            if (craftStep.completedItems.length > 0) {
              soundEngine.playCraftingSound('craft');
              for (const done of craftStep.completedItems) {
                triggerCharacterSkillGain(sim, done.requiredSkill, 0.25, `Craft ${done.name}`);
                awardSurvivorXpToSim(sim, done.xpGain, `Crafting ${done.name}`);
                pushLootNotification(sim, done.itemCode, done.name, done.quantity);
                pushToast(
                  sim,
                  done.storedInOutputBuffer
                    ? `⚒️ ${done.name} x${done.quantity} selesai → disimpan di Output Workbench (tas penuh).`
                    : `⚒️ Crafting Selesai: ${done.name} x${done.quantity}`,
                  'success'
                );
                recordSurvivalLog(sim, `Selesai merakit ${done.name} x${done.quantity}.`, 'craft');
                callbacksRef.current.onTutorialAction?.('crafted_item');
              }
              callbacksRef.current.onHudTick();
            }
          }

          // Step Active Food Buffs (HP Regen, Stamina Regen, Defense Bonus)
          if (sim.activeFoodBuffs && sim.activeFoodBuffs.length > 0) {
            sim.activeFoodBuffs = stepActiveFoodBuffs(sim.activeFoodBuffs, dt);
            const buffBonus = computeActiveBuffBonuses(sim.activeFoodBuffs);
            if (buffBonus.hpRegenPerSec > 0 && sim.attributes.health > 0 && sim.attributes.health < 100) {
              sim.attributes.health = clamp(sim.attributes.health + buffBonus.hpRegenPerSec * dt, 0, 100);
            }
            if (buffBonus.staminaRegenBonus > 0 && !sim.isSprinting) {
              sim.attributes.stamina = clamp(sim.attributes.stamina + buffBonus.staminaRegenBonus * 6 * dt, 0, 100);
            }
          }

          // Step Scheduled Zombie Boss Event System ONLY after initial outbreak is active
          if (!sim.bossEventState) sim.bossEventState = createInitialBossEventState();
          const bossSched =
            !sim.outbreakState || sim.outbreakState.phase === 'OUTBREAK_ACTIVE'
              ? stepBossEventScheduler({
                  bossEvent: sim.bossEventState,
                  dayCount: sim.dayCount,
                  playerX: sim.playerX,
                  playerZ: sim.playerZ,
                  zombies: sim.zombies,
                  difficultyMult: worldMods.zombieDamageMult || 1.0,
                })
              : { nextBossEvent: sim.bossEventState, spawnedBoss: null, announcement: null };
          sim.bossEventState = bossSched.nextBossEvent;
          if (bossSched.spawnedBoss) {
            sim.zombies = [...sim.zombies, bossSched.spawnedBoss];
            soundEngine.playBossIntro(bossSched.spawnedBoss.bossKind || 'brute');
            cameraTrauma = Math.min(1, cameraTrauma + 0.55);
            if (bossSched.announcement) {
              pushToast(sim, bossSched.announcement, 'critical');
              recordSurvivalLog(sim, bossSched.announcement, 'event');
            }
            callbacksRef.current.onHudTick();
          }

          // Step Multi-Phase 4-Boss Abilities, Screamer Rallies, Stalker Ambush Dash & AoE Telegraphs
          const bossRes = stepBossAbilities({
            zombies: sim.zombies,
            telegraphs: sim.bossTelegraphs || [],
            playerX: sim.playerX,
            playerZ: sim.playerZ,
            isPlayerDodging: dodgeTimer > 0,
            dt,
          });
          sim.activeBossId = bossRes.activeBoss ? bossRes.activeBoss.id : null;
          sim.bossTelegraphs = bossRes.telegraphs;
          if (bossRes.screamerAlertRadius > 0 && bossRes.activeBoss) {
            soundEngine.playBossIntro('screamer');
            emitSoundWave(bossRes.activeBoss.x, bossRes.activeBoss.z, bossRes.screamerAlertRadius, sim.weather);
            spawnFloatingText(bossRes.activeBoss.x, 2.6, bossRes.activeBoss.z, 'SONIC SHRIEK!', '#c084fc');
          }
          if (bossRes.phaseTwoTriggered && bossRes.activeBoss) {
            soundEngine.playBossIntro(bossRes.activeBoss.bossKind || 'brute');
            cameraTrauma = Math.min(1, cameraTrauma + 0.5);
            const pNum = bossRes.activeBoss.bossPhase || 2;
            spawnFloatingText(bossRes.activeBoss.x, 2.5, bossRes.activeBoss.z, `BOSS PHASE ${pNum} — ENRAGED!`, '#ef4444');
            pushToast(sim, `${bossRes.activeBoss.bossName || 'BOSS'} memasuki PHASE ${pNum} (ENRAGED)!`, 'critical');
          }
          if (bossRes.summonedMinions.length > 0) {
            sim.zombies = [...sim.zombies, ...bossRes.summonedMinions];
          }
          for (const det of bossRes.detonatedZones) {
            const burstCol =
              det.kind === 'toxic_nova' || det.kind === 'acid_pool'
                ? '#4ade80'
                : det.kind === 'sonic_scream'
                ? '#c084fc'
                : det.kind === 'ambush_lunge'
                ? '#38bdf8'
                : '#ef4444';
            spawnPixelBurst(det.x, 0.5, det.z, burstCol, 18);
            cameraTrauma = Math.min(1, cameraTrauma + 0.38);
          }
          if (bossRes.playerHitDamage > 0 && !isPlayerIncapacitated) {
            const buffDef = computeActiveBuffBonuses(sim.activeFoodBuffs).defenseBonus;
            const red = Math.min(0.55, ((sim.attributes.defense || 0) + buffDef) / 100);
            const finalBossDmg = Math.max(4, Math.round(bossRes.playerHitDamage * (1 - red)));
            sim.attributes.health = Math.max(0, sim.attributes.health - finalBossDmg);
            if (bossRes.playerHitKind === 'toxic_nova' || bossRes.playerHitKind === 'acid_pool') {
              sim.attributes.infection = clamp(sim.attributes.infection + 12, 0, 100);
            }
            if (bossRes.playerDisoriented) {
              sim.attributes.panic = clamp(sim.attributes.panic + 28, 0, 100);
              sim.attributes.stamina = Math.max(0, sim.attributes.stamina - 18);
              spawnFloatingText(sim.playerX, 2.3, sim.playerZ, 'DISORIENTED!', '#c084fc');
            }
            triggerTimedAnim('Taking damage', 0.35);
            spawnFloatingText(sim.playerX, 1.9, sim.playerZ, `BOSS -${finalBossDmg} HP`, '#ef4444');
            soundEngine.playHitImpact(false, true);
          }

          // Campaign Level Boss Spawner (Triggers when zombie kill target is reached!)
          if (sim.campaignLevel && !sim.campaignBossSpawned && !sim.campaignBossDefeated) {
            const cSpec = getCampaignLevelSpec(sim.campaignLevel);
            if ((sim.campaignKills || 0) >= cSpec.zombieTarget) {
              sim.campaignBossSpawned = true;
              const angle = Math.random() * Math.PI * 2;
              const bx = Math.round((sim.playerX + Math.cos(angle) * 18) * 10) / 10;
              const bz = Math.round((sim.playerZ + Math.sin(angle) * 18) * 10) / 10;
              const campaignBoss: ZombieInstance = {
                id: `campaign_boss_lv_${cSpec.level}_${Date.now()}`,
                archetype: 'boss',
                bossKind: cSpec.bossKind,
                variant: 'keamanan',
                bossName: cSpec.bossName,
                bossPhase: 1,
                bossAbilityCooldown: 4.0,
                bossSummonCooldown: 15,
                x: bx,
                z: bz,
                spawnX: bx,
                spawnZ: bz,
                rotation: Math.atan2(sim.playerX - bx, sim.playerZ - bz),
                health: cSpec.bossHp,
                maxHealth: cSpec.bossHp,
                state: 'Chasing',
                targetX: sim.playerX,
                targetZ: sim.playerZ,
                attackCooldown: 0.9,
                windupTimer: 0,
                hitFlashTimer: 0,
                koTimer: 0,
                stateTimer: 1.0,
                shirtColor:
                  cSpec.bossKind === 'abomination'
                    ? '#16a34a'
                    : cSpec.bossKind === 'screamer'
                    ? '#7e22ce'
                    : cSpec.bossKind === 'stalker'
                    ? '#0284c7'
                    : '#7f1d1d',
              };
              sim.zombies = [...sim.zombies, campaignBoss];
              sim.activeBossId = campaignBoss.id;
              soundEngine.playBossWarHorn();
              cameraTrauma = Math.min(1, cameraTrauma + 0.65);
              pushToast(
                sim,
                `💀 BOSS ${cSpec.bossName} MUNCUL! Kalahkan Boss untuk membuka Level ${Math.min(30, cSpec.level + 1)}!`,
                'critical'
              );
              callbacksRef.current.onHudTick();
            }
          }

          // Step Stage Defense Mode (Level 1, 2, 3, 4, 5...)
          if (sim.stageMode?.enabled) {
            const st = sim.stageMode;
            if (st.phase === 'prep') {
              st.prepSecondsLeft = Math.max(0, st.prepSecondsLeft - dt);
              if (st.prepSecondsLeft <= 0) {
                const waveZombies = spawnStageWaveZombies(st.stageLevel, sim.playerX, sim.playerZ);
                sim.zombies = [
                  ...sim.zombies.filter((z) => !z.stageSpawned || z.state !== 'Dead'),
                  ...waveZombies,
                ];
                st.phase = 'combat';
                st.zombiesTotal = waveZombies.length;
                st.zombiesRemaining = waveZombies.length;
                st.bossSpawned = waveZombies.some((z) => z.archetype === 'boss');
                spawnFloatingText(sim.playerX, 2.3, sim.playerZ, `STAGE LEVEL ${st.stageLevel} MULAI!`, '#fde047');
                pushToast(sim, `STAGE LEVEL ${st.stageLevel}: ${waveZombies.length} Zombie Menyerbu!`, 'warning');
                callbacksRef.current.onHudTick();
              }
            } else if (st.phase === 'combat') {
              const aliveStage = sim.zombies.filter(
                (z) => z.stageSpawned && z.state !== 'Dead' && z.health > 0
              ).length;
              st.zombiesRemaining = aliveStage;
              if (aliveStage === 0) {
                const spec = getStageLevelSpec(st.stageLevel);
                st.phase = 'stage_clear';
                sim.currency = (sim.currency || 0) + spec.rewardKpn;
                sim.inventory = addMaterialToInventory(
                  sim.inventory,
                  spec.rewardItemCode,
                  spec.rewardItemQty
                );
                const xpStage = awardSurvivorXpToSim(sim, spec.rewardXp, `Stage Level ${st.stageLevel}`);
                if (sim.progression) {
                  sim.progression.stageClearedLevel = Math.max(
                    sim.progression.stageClearedLevel || 0,
                    st.stageLevel
                  );
                }
                const rewardItemName = INDONESIAN_ITEMS[spec.rewardItemCode]?.name || spec.rewardItemCode;
                st.lastRewardText = `+${spec.rewardXp} XP · +${spec.rewardKpn} KPN · +${spec.rewardItemQty}x ${rewardItemName}`;
                spawnFloatingText(sim.playerX, 2.4, sim.playerZ, `STAGE LV.${st.stageLevel} CLEAR!`, '#4ade80');
                if (xpStage.leveledUp) {
                  spawnFloatingText(sim.playerX, 2.9, sim.playerZ, `LEVEL UP! LV.${xpStage.newLevel}`, '#fde047');
                }
                pushToast(sim, `STAGE LEVEL ${st.stageLevel} SELESAI! (${st.lastRewardText})`, 'success');
                soundEngine.playSkillLevelUp(true);
                callbacksRef.current.onStageCleared?.(st.stageLevel);
                callbacksRef.current.onHudTick();
              }
            }
          }

          // Step Evacuation Holdout Sequence (Military Base Radio Tower -> Victory Ending)
          if (sim.evacuation && sim.evacuation.status === 'holding') {
            const evRes = stepEvacuationHoldout(sim.evacuation, dt);
            sim.evacuation = evRes.next;
            if (evRes.shouldSpawnWave) {
              const evacWave = spawnEvacuationHordeWave(
                sim.evacuation.towerX,
                sim.evacuation.towerZ,
                sim.evacuation.wavesSpawned
              );
              sim.zombies = [...sim.zombies, ...evacWave];
              pushToast(sim, `GELOMBANG EVAKUASI #${sim.evacuation.wavesSpawned}! Pertahankan Menara Radio!`, 'critical');
            }
            if (evRes.completedNow) {
              awardSurvivorXpToSim(sim, 300, 'Evakuasi Helikopter Berhasil');
              soundEngine.playSkillLevelUp(true);
              pushToast(sim, 'HELIKOPTER EVAKUASI TIBA! KAMU BERHASIL SELAMAT!', 'success');
              callbacksRef.current.onEvacuationVictory?.();
              callbacksRef.current.onHudTick();
            }
          }

          // Decay Base Upgrade 2.2s multi-stage construction transformation & face base with hammering pose!
          if ((sim.baseUpgradeEffectTimer || 0) > 0) {
            const prevUpT = sim.baseUpgradeEffectTimer || 0;
            sim.baseUpgradeEffectTimer = Math.max(0, prevUpT - dt);
            const mb = sim.buildings.find((b) => b.isMainBase);
            if (mb) {
              const prog = 1 - clamp(sim.baseUpgradeEffectTimer / 2.2, 0, 1);
              // Face base & play hammering construction animation if player is standing nearby
              const distBase = Math.hypot(mb.x - sim.playerX, mb.z - sim.playerZ);
              if (distBase < 9.5 && !sim.drivingVehicleId && !animLockedState) {
                sim.playerRotation = Math.atan2(mb.x - sim.playerX, mb.z - sim.playerZ);
                sim.compassDir = getCompassDirection8(sim.playerRotation);
                sim.animState = 'Building';
                sim.animProgress = (prog * 5.0) % 1;
              }
              if (frameCounter % 3 === 0) {
                const edgeAngle = prog * Math.PI * 6 + frameCounter * 0.5;
                const sx = mb.x + Math.cos(edgeAngle) * (mb.width * 0.48);
                const sz = mb.z + Math.sin(edgeAngle) * (mb.depth * 0.48);
                if (prog < 0.3) {
                  // Stage 1: Material arrival, scaffolding & demolition dust clouds
                  spawnPixelBurst(sx, 0.7, sz, '#d6d3d1', 6);
                } else {
                  // Stage 2: Hammering & golden welding sparks along rising new tier walls
                  spawnPixelBurst(sx, 0.8 + prog * 1.4, sz, frameCounter % 6 === 0 ? '#fde047' : '#fb923c', 7);
                }
              }
              if (frameCounter % 22 === 0 && prog < 0.85) {
                soundEngine.playHammerStrike();
              }
              if (prevUpT > 0.35 && sim.baseUpgradeEffectTimer <= 0.35) {
                spawnPixelBurst(mb.x, 1.8, mb.z, '#fde047', 22);
                spawnFloatingText(
                  mb.x,
                  2.8,
                  mb.z,
                  `MARKAS LV.${mb.level || 2} ${(mb.materialTier || 'BATU').toUpperCase()}!`,
                  '#fde047'
                );
                cameraTrauma = Math.min(1, cameraTrauma + 0.32);
              }
            }
          }

          // Ambient Living Environment Particles: falling forest leaves, running generator exhaust, damaged parked vehicle smoke
          if (frameCounter % 28 === 0) {
            if (sim.currentLocationId === 'forest' || sim.currentLocationId === 'riverside_farmland') {
              particlePool.spawnFallingLeaf(
                sim.playerX + (Math.random() - 0.5) * 16,
                2.6 + Math.random() * 1.4,
                sim.playerZ + (Math.random() - 0.5) * 16,
                '#65a30d'
              );
            }
            if (sim.baseGenerator?.isRunning && Math.hypot(sim.baseGenerator.x - sim.playerX, sim.baseGenerator.z - sim.playerZ) < 22) {
              particlePool.spawnSmokePuff(sim.baseGenerator.x, 0.95, sim.baseGenerator.z, false);
            }
            for (const v of sim.vehicles) {
              const vHp = v.health ?? 100;
              const vMaxHp = v.maxHealth ?? 100;
              if (vHp < vMaxHp * 0.45 && Math.hypot(v.x - sim.playerX, v.z - sim.playerZ) < 22) {
                particlePool.spawnSmokePuff(v.x, 0.7, v.z, vHp < vMaxHp * 0.2);
              }
            }
          }

          // Live Animated Auto-Turret Defense Fire from Upgraded Main Base (Lv.2+)
          if (frameCounter % 55 === 0) {
            const mbTurret = sim.buildings.find((b) => b.isMainBase);
            const tLv = mbTurret?.turretLevel || 0;
            if (mbTurret && tLv > 0) {
              const targetZ = sim.zombies.find(
                (z) =>
                  z.state !== 'Dead' &&
                  z.health > 0 &&
                  Math.hypot(z.x - mbTurret.x, z.z - mbTurret.z) <= 15.5
              );
              if (targetZ) {
                const genBoost = sim.baseGenerator?.isRunning ? 1.25 : 1.0;
                const perkBoost = (sim.perkModifiers?.turretDamageMult || 1.0);
                const tDmg = Math.round((14 + tLv * 6) * genBoost * perkBoost);
                const dx = targetZ.x - mbTurret.x;
                const dz = targetZ.z - mbTurret.z;
                const len = Math.max(0.1, Math.hypot(dx, dz));
                projectiles.push({
                  id: `turret_p_${Date.now()}_${frameCounter}`,
                  x: mbTurret.x,
                  z: mbTurret.z,
                  prevX: mbTurret.x,
                  prevZ: mbTurret.z,
                  vx: (dx / len) * 28,
                  vz: (dz / len) * 28,
                  damage: tDmg,
                  isCrit: tLv >= 3,
                  weaponCode: 'turret_auto',
                  rangeRemaining: 18,
                  color: tLv >= 3 ? '#38bdf8' : '#fde047',
                  life: 0.9,
                });
                soundEngine.playGunshot(false);
              }
            }
          }

          // Clean expired Co-op Tactical Quick-Pings & Periodic Co-op World Sync (every ~1.5s)
          if (sim.worldPings && sim.worldPings.length > 0) {
            const wallMs = Date.now();
            sim.worldPings = sim.worldPings.filter((p) => wallMs - p.createdAt < p.durationMs);
          }
          if (
            frameCounter % 90 === 0 &&
            callbacksRef.current.onBroadcastWorldSync &&
            Object.keys(sim.remotePlayers || {}).length > 0
          ) {
            const syncZombies = sim.zombies
              .filter((z) => z.state !== 'Dead' && z.health > 0 && Math.hypot(z.x - sim.playerX, z.z - sim.playerZ) <= 34)
              .slice(0, 24)
              .map((z) => ({
                id: z.id,
                archetype: z.archetype,
                x: Math.round(z.x * 10) / 10,
                z: Math.round(z.z * 10) / 10,
                health: Math.round(z.health),
                maxHealth: Math.round(z.maxHealth),
                state: z.state,
                bossName: z.bossName,
                bossPhase: z.bossPhase,
              }));
            callbacksRef.current.onBroadcastWorldSync({
              timeOfDay: sim.timeOfDay,
              dayCount: sim.dayCount,
              weather: sim.weather,
              stageLevel: sim.stageMode?.enabled ? sim.stageMode.stageLevel : undefined,
              zombies: syncZombies,
            });
          }

          const nearCampfire = sim.structures.some(
            (s) => s.type === 'api_unggun' && Math.hypot(s.x - sim.playerX, s.z - sim.playerZ) < 4.5
          );
          const sheltered = isPlayerSheltered(
            sim.playerX,
            sim.playerZ,
            sim.buildings,
            sim.drivingVehicleId,
            nearCampfire
          );
          const wasSakit = Boolean(sim.attributes.isSakit);
          sim.attributes = stepCharacterAttributes(
            sim.attributes,
            dt,
            sim.isSprinting,
            isMoving,
            nearbyZombiesCount,
            sim.weather,
            nearCampfire,
            sheltered
          );
          if (!wasSakit && sim.attributes.isSakit) {
            spawnFloatingText(sim.playerX, 1.8, sim.playerZ, 'SAKIT (DEMAM)!', '#f97316');
            recordSurvivalLog(
              sim,
              'Sakit (Demam Tropis): Terlalu lama kehujanan tanpa berteduh! Infeksi meningkat & regenerasi stamina menurun. Gunakan obat medis.',
              'weather'
            );
            callbacksRef.current.onHudTick();
          }

          // Auto-trigger Healing animation + subtle medical cross burst when player heals via consumables/medkit
          if (!isPlayerIncapacitated && sim.attributes.health - prevPlayerHealth >= 4.5 && !animLockedState) {
            triggerTimedAnim('Healing', 0.52);
            particlePool.spawnBurst(sim.playerX, 0.95, sim.playerZ, '#4ade80', 6, {
              spreadSpeed: 1.2,
              upwardBias: 1.9,
              sizeMin: 1.0,
              sizeMax: 1.6,
              lifeMin: 0.28,
              lifeMax: 0.55,
            });
          }
          prevPlayerHealth = sim.attributes.health;

          if (sim.attributes.health <= 0 && sim.vitalLifecycle?.status === 'alive') {
            const hasAliveMpTeammate = Object.values(sim.remotePlayers || {}).some(
              (rp) => rp.vitalStatus !== 'downed' && rp.vitalStatus !== 'dead'
            );
            const fallRes = triggerPlayerDownOrDeath({
              isMultiplayerWithAliveTeammate: hasAliveMpTeammate,
              difficulty: sim.difficulty || 'Normal',
              lifecycle: sim.vitalLifecycle,
              inventory: sim.inventory,
              currency: sim.currency || 0,
              playerX: sim.playerX,
              playerZ: sim.playerZ,
              ownerName: 'Survivor',
            });
            sim.vitalLifecycle = fallRes.updatedLifecycle;
            sim.drivingVehicleId = null;
            soundEngine.playDownedAlert();

            if (fallRes.enteredDownedState) {
              sim.animState = 'Death';
              pushToast(sim, 'Downed — Waiting for Revive', 'critical');
              callbacksRef.current.onPlayerDowned?.(fallRes.updatedLifecycle.bleedoutSeconds);
              callbacksRef.current.onHudTick();
            } else {
              sim.inventory = fallRes.updatedInventory;
              sim.currency = fallRes.updatedCurrency;
              if (fallRes.createdDeathBag) {
                sim.deathDropMarkers = [...(sim.deathDropMarkers || []), fallRes.createdDeathBag];
              }
              if (sim.statistics) sim.statistics.deaths += 1;
              sim.animState = 'Death';
              sim.gameState = 'gameover';
              document.body.dataset.state = 'gameover';
              callbacksRef.current.onPlayerDied?.();
              callbacksRef.current.onGameOver();
            }
          }
        }

        // Smooth anti-nausea camera follow: velocity-driven look-ahead (zero whip-snap on rotation flips!)
        const camSens = clamp(sim.cameraSensitivity ?? 1.0, 0.5, 2.0);
        const maxCamZoom =
          sim.pixelResolutionMode === 'PIXEL_32BIT' ||
          sim.pixelResolutionMode === 'PIXEL_32BIT_WATERCOLOR' ||
          sim.pixelResolutionMode === 'PIXEL_2D_HD' ||
          sim.pixelResolutionMode === 'NATIVE_HD'
            ? 2.85
            : 2.15;
        const baseTargetZoom = clamp(sim.cameraZoom || 1.24, 0.62, maxCamZoom);
        const drivingZoomBias = sim.drivingVehicleId ? -0.12 : 0;
        const targetZoom = clamp(baseTargetZoom + drivingZoomBias, 0.62, maxCamZoom);
        smoothZoom += (targetZoom - smoothZoom) * (1 - Math.exp(-8.5 * camSens * dt));

        // Exponentially smoothed player velocity prevents jarring camera shifts when turning in place
        const rawVx = (sim.playerX - prevPlayerXForCam) / Math.max(0.008, dt);
        const rawVz = (sim.playerZ - prevPlayerZForCam) / Math.max(0.008, dt);
        prevPlayerXForCam = sim.playerX;
        prevPlayerZForCam = sim.playerZ;
        const clampedRawVx = Math.abs(rawVx) > 28 ? 0 : rawVx;
        const clampedRawVz = Math.abs(rawVz) > 28 ? 0 : rawVz;
        const velSmooth = 1 - Math.exp(-5.2 * dt);
        camVelX += (clampedRawVx - camVelX) * velSmooth;
        camVelZ += (clampedRawVz - camVelZ) * velSmooth;

        const maxLookAhead = sim.drivingVehicleId ? 2.4 : sim.isSprinting ? 1.35 : 0.9;
        const velMag = Math.hypot(camVelX, camVelZ);
        const lookScale = velMag > 0.15 ? Math.min(maxLookAhead, velMag * 0.22) / velMag : 0;
        let desiredCamX = sim.playerX + camVelX * lookScale;
        let desiredCamZ = sim.playerZ + camVelZ * lookScale;

        // Gentle combat framing bias ONLY when hard-locked on a target (no flickering auto-aim camera jumps!)
        if (sim.lockedTargetZombieId && !sim.drivingVehicleId) {
          const focusZ = sim.zombies.find((z) => z.id === sim.lockedTargetZombieId && z.state !== 'Dead');
          if (focusZ) {
            const dxT = focusZ.x - sim.playerX;
            const dzT = focusZ.z - sim.playerZ;
            const dT = Math.hypot(dxT, dzT);
            if (dT > 0.6 && dT < 16) {
              const pull = Math.min(1.65, dT * 0.16);
              desiredCamX = sim.playerX + (dxT / dT) * pull;
              desiredCamZ = sim.playerZ + (dzT / dT) * pull;
            }
          }
        }

        // Tutorial smooth camera focus pan toward highlighted world object (releases smoothly while player walks)
        const tutFocus = sim.tutorialFocusWorld;
        if (tutFocus && !sim.drivingVehicleId) {
          const dxF = tutFocus.x - sim.playerX;
          const dzF = tutFocus.z - sim.playerZ;
          const distF = Math.hypot(dxF, dzF);
          if (distF > 1.2) {
            const blend = keysHeld.size > 0 || Math.hypot(sim.mobileInput.dx, sim.mobileInput.dz) > 0.15 ? 0.28 : 0.72;
            desiredCamX = sim.playerX + dxF * blend;
            desiredCamZ = sim.playerZ + dzF * blend;
          }
        }

        // Respect actual map bounds smoothly
        desiredCamX = clamp(desiredCamX, WORLD_BOUND_MIN + 4, WORLD_BOUND_MAX - 4);
        desiredCamZ = clamp(desiredCamZ, WORLD_BOUND_MIN + 4, WORLD_BOUND_MAX - 4);

        const dampFactor = 1 - Math.exp(-6.6 * camSens * dt);
        camX += (desiredCamX - camX) * dampFactor;
        camZ += (desiredCamZ - camZ) * dampFactor;

        cameraTrauma = Math.max(0, cameraTrauma - dt * 2.5);
      }

      sim.cameraView = {
        camX,
        camZ,
        zoom: smoothZoom,
        bufferW: currentBufferW,
        bufferH: currentBufferH,
      };

      // Step Swing Arc, Explosion, Impact Flash & Ground Decal Visual Effects
      for (let i = swingEffects.length - 1; i >= 0; i--) {
        swingEffects[i].life -= dt;
        if (swingEffects[i].life <= 0) {
          swingEffects.splice(i, 1);
        }
      }
      for (let i = explosions.length - 1; i >= 0; i--) {
        explosions[i].life -= dt;
        if (explosions[i].life <= 0) {
          explosions.splice(i, 1);
        }
      }
      for (let i = impactFlashes.length - 1; i >= 0; i--) {
        impactFlashes[i].life -= dt;
        if (impactFlashes[i].life <= 0) {
          impactFlashes.splice(i, 1);
        }
      }
      for (let i = groundDecals.length - 1; i >= 0; i--) {
        groundDecals[i].life -= dt;
        if (groundDecals[i].life <= 0) {
          groundDecals.splice(i, 1);
        }
      }

      // Step Zero-GC Fixed-Capacity Particle Pool
      particlePool.step(dt);

      // Step Floating Combat Texts
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y += dt * 0.9;
        if (ft.life <= 0) {
          floatingTexts.splice(i, 1);
        }
      }

      // Smooth damped harmonic camera shake (zero nausea-inducing random white-noise jitter!)
      const shakeMag = cameraTrauma * cameraTrauma * 0.24;
      const shakeX = Math.sin(now * 0.048) * shakeMag;
      const shakeZ = Math.cos(now * 0.061) * shakeMag;

      const renderStartMs = performance.now();
      // Render Pure 2D Isometric Pixel Art Frame with smooth interpolated zoom
      const prevZoom = sim.cameraZoom;
      sim.cameraZoom = smoothZoom;
      renderPixel2DWorld(
        canvasCtx,
        sim,
        camX + shakeX,
        camZ + shakeZ,
        currentBufferW,
        currentBufferH,
        now,
        walkCycleDistance,
        pointerWorldX,
        pointerWorldZ,
        particlePool.slots,
        floatingTexts,
        swingEffects,
        projectiles,
        explosions,
        groundDecals,
        impactFlashes
      );
      sim.cameraZoom = prevZoom;

      // Visual Weather Overlay System triggered directly by simRef.current.weather
      renderWeatherOverlaySystem(
        canvasCtx,
        simRef.current.weather,
        dt,
        currentBufferW,
        currentBufferH,
        now
      );

      // Record lightweight rolling performance telemetry for profiling & QC benchmarks
      const frameEndMs = performance.now();
      const renderElapsedMs = frameEndMs - renderStartMs;
      const simElapsedMs = Math.max(0, renderStartMs - tickStartMs);
      perfFrameAccumMs += rawDt * 1000;
      perfSimAccumMs += simElapsedMs;
      perfRenderAccumMs += renderElapsedMs;
      perfFrameCount += 1;
      if (frameEndMs - perfWindowStart >= 500 && perfFrameCount > 0) {
        const avgFrameMs = perfFrameAccumMs / perfFrameCount;
        (window as unknown as Record<string, unknown>).__AFTERFALL_PERF__ = {
          fps: Number((1000 / Math.max(1, avgFrameMs)).toFixed(1)),
          avgFrameMs: Number(avgFrameMs.toFixed(2)),
          avgSimMs: Number((perfSimAccumMs / perfFrameCount).toFixed(2)),
          avgRenderMs: Number((perfRenderAccumMs / perfFrameCount).toFixed(2)),
          bufferW: currentBufferW,
          bufferH: currentBufferH,
          zombies: sim.zombies.length,
          decals: groundDecals.length,
          particles: particlePool.slots.reduce((acc, s) => acc + (s.life > 0 ? 1 : 0), 0),
        };
        perfFrameAccumMs = 0;
        perfSimAccumMs = 0;
        perfRenderAccumMs = 0;
        perfFrameCount = 0;
        perfWindowStart = frameEndMs;
      }

      hudSyncAccumulator += dt;
      if (hudSyncAccumulator >= 0.22) {
        hudSyncAccumulator = 0;
        callbacksRef.current.onHudTick();
      }

      mpBroadcastAccumulator += dt;
      if (
        mpBroadcastAccumulator >= 0.15 &&
        sim.gameState === 'playing' &&
        callbacksRef.current.onBroadcastMove
      ) {
        mpBroadcastAccumulator = 0;
        const equipped = sim.inventory.find((i) => i.isEquipped) || sim.inventory[0];
        callbacksRef.current.onBroadcastMove({
          x: Math.round(sim.playerX * 100) / 100,
          z: Math.round(sim.playerZ * 100) / 100,
          rotation: Math.round(sim.playerRotation * 100) / 100,
          animState: sim.animState,
          health: Math.round(sim.attributes.health),
          equippedItemCode: equipped?.itemCode || 'parang_baja',
          vitalStatus: sim.vitalLifecycle?.status || 'alive',
          bleedoutSeconds: Math.round(sim.vitalLifecycle?.bleedoutSeconds || 0),
        });
      }

      if (!isDisposed) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleSkipActivityKey);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerup', handlePointerUp);
      pixel2dCanvas.removeEventListener('contextmenu', handleContextMenu);
      pixel2dCanvas.removeEventListener('pointermove', handlePointerMove);
      pixel2dCanvas.removeEventListener('pointerdown', handlePointerDown);
      pixel2dCanvas.removeEventListener('wheel', handleWheel);
      pixel2dCanvas.removeEventListener('touchstart', handleTouchStart);
      pixel2dCanvas.removeEventListener('touchmove', handleTouchMove);
      pixel2dCanvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, [simRef, actionTriggerRef]);

  return (
    <div
      ref={mountRef}
      data-testid="isometric-canvas-container"
      className="fixed inset-0 w-full h-[100dvh] overflow-hidden select-none touch-none"
    />
  );
};
