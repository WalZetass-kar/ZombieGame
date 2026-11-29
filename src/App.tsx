import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Save,
  Settings as SettingsIcon,
  Home,
  Volume2,
  Backpack,
  Map as MapIcon,
  ScrollText,
  User as UserIcon,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import {
  CloudSyncState,
  completeFirebaseRedirectSignIn,
  getFirebaseIdToken,
  loadCoopSharedStorageFromCloud,
  loadPlayerCloudSnapshot,
  loginWithFirebaseGoogle,
  logoutFromFirebase,
  saveCoopSharedStorageToCloud,
  savePlayerCloudSnapshot,
  submitGlobalLeaderboardScore,
  subscribeFirebaseAuth,
} from './lib/firebaseSync';
import {
  FriendRequestRecord,
  LobbyInviteRecord,
  SocialUserProfile,
  SquadLobbyState,
  computePlayerFriendCode,
  createOrUpdateSquadLobby,
  dismissLobbyInvite,
  joinSquadLobbyByCode,
  launchSquadLobbyMatch,
  leaveSquadLobby,
  publishSocialProfile,
  publishSquadInGamePosition,
  setSquadMemberReady,
  subscribeSocialRealtime,
  subscribeSquadInGamePositions,
  subscribeSquadLobbyRealtime,
} from './lib/socialSquadService';
import { SquadLobbyPanel } from './components/SquadLobbyPanel';
import { getApiUrl, getWsUrl } from './lib/endpoints';
import { auth } from './lib/firebase';
import {
  CloudMpSelfProfile,
  buildLocalMatchSession,
  createCloudMpParty,
  createLocalPracticeMpParty,
  joinCloudMpPartyByCode,
  kickCloudMpMember,
  leaveCloudMpParty,
  respondCloudMpInvite,
  searchCloudMpPlayers,
  sendCloudMpInvite,
  startCloudMpMatch,
  subscribeCloudMpFriendsAndInvites,
  subscribeCloudMpParty,
  toggleCloudMpReady,
  updateCloudMpPartyConfig,
  updateLocalPracticePartyConfig,
} from './lib/mpFirestoreTransport';
import { getSpriteAtlasMode, setSpriteAtlasMode, SpriteAtlasMode } from './game/spriteAtlasLoader';
import {
  IsometricEngine,
  SimulationSharedState,
  awardSurvivorXpToSim,
  checkAndUnlockAchievements,
  pushLootNotification,
  pushToast,
  recordSurvivalLog,
  triggerCharacterSkillGain,
  triggerQuestAction,
} from './game/IsometricEngine';
import {
  AudioSettings,
  AutoAimMode,
  BuildingPartType,
  BuildingPlacementPreview,
  CharacterAppearance,
  ContextualHintId,
  ControlSettings,
  CoopPlayerRole,
  DailyRewardState,
  EquipmentSlotType,
  FarmingPlotState,
  GameDifficulty,
  GameModeType,
  GameShellState,
  GraphicsPreset,
  HudElementKey,
  HudSettings,
  InventoryItemInstance,
  MarkasRoomId,
  NPCJobType,
  NPCTradeOffer,
  PixelResolutionMode,
  PlayerStructure,
  QuestStatus,
  QuickSlotBinding,
  RemotePlayerState,
  TacticalPingKind,
  TargetPriorityMode,
  TutorialActionEvent,
  TutorialModuleId,
  TutorialProgressState,
  WorldConfiguration,
  WorldSaveSlotMeta,
} from './game/types';
import {
  generateChunkLootContainer,
  generateInitialBuildings,
  generateInitialContainers,
  generateInitialInventory,
  generateInitialVehicles,
  generateInitialZombies,
} from './game/worldGen';
import { createInitialQuests, rotateDailyChallenges } from './game/questsData';
import { BUILDING_BLUEPRINTS, CRAFTING_RECIPES, INDONESIAN_ITEMS } from './game/itemsData';
import {
  addMaterialToInventory,
  barricadeBuildingWindow,
  calculateEquipmentBonuses,
  clamp,
  consumeItemEffects,
  cycleNextPixelResolution,
  cycleNextWeather,
  demolishPlayerStructure,
  executeCraftRecipe,
  getChunkCoords,
  getPixelResolutionMeta,
  repairBuildingHealth,
  repairBuildingPart,
  repairPlayerStructure,
  upgradePlayerStructureTier,
  spawnSiegeZombieWave,
  transferContainerItemToInventory,
  unlockOrUpgradeMarkasRoom,
  upgradeBuildingLevel,
  upgradeBuildingPart,
  upgradeWeaponTier,
  validateStructurePlacement,
} from './game/rules';
import {
  DEFAULT_WORLD_SEED,
  parseWorldSeed,
  syncActiveWorldChunks,
} from './game/openWorldChunks';
import {
  DEFAULT_WORLD_CONFIG,
  applyLootFrequencyToContainers,
  applyZombiePopulationToZombies,
  createNewWorldSlot,
  deleteWorldSlot,
  getWorldGameplayModifiers,
  listWorldSlots,
  loadWorldSlotSnapshot,
  saveWorldSlotSnapshot,
  validateWorldConfiguration,
} from './game/worldSaveManager';
import { SplashScreen } from './components/SplashScreen';
import {
  assignNPCJob,
  createExpandedNPCs,
  feedOrHealNPC,
  rescueAndRecruitNPC,
} from './game/npcSystem';
import {
  buyItemFromNPC,
  calculatePersonalStorageCapacity,
  createInitialPersonalStorage,
  createInitialSharedStorage,
  exchangeItemWithNPC,
  sellItemToNPC,
  transferInventoryToStorage,
  transferStorageToInventory,
} from './game/tradingStorage';
import { createInitialWorldEvents } from './game/worldEvents';
import { createInitialAchievements, createInitialStatistics } from './game/achievementsData';
import {
  DIFFICULTY_CONFIGS,
  createInitialVitalLifecycle,
  getBaseRespawnPosition,
  recoverDeathDropBag,
} from './game/deathRevival';
import {
  canDriveVehicle,
  refuelVehicleFromInventory,
  repairVehicleFromInventory,
  transferFromVehicleTrunk,
  transferToVehicleTrunk,
} from './game/vehicleSystem';
import {
  CHARACTER_PRESET_SKINS,
  DEFAULT_HUD_SETTINGS,
  DEFAULT_QUICK_SLOTS,
  generateWorldResourceNodes,
  getLocationAt,
} from './game/worldEnvironment';
import { soundEngine } from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { InventoryModal, InventoryRightTab } from './components/InventoryModal';
import { CraftingBuildingModal, CraftingModalTab } from './components/CraftingBuildingModal';
import { WorldMapModal, WorldBookmark } from './components/WorldMapModal';
import { MultiplayerModal, MultiplayerServerRecord } from './components/MultiplayerModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { JournalModal, JournalTab } from './components/JournalModal';
import { NPCModal } from './components/NPCModal';
import { VehicleModal } from './components/VehicleModal';
import { DeathReviveOverlay } from './components/DeathReviveOverlay';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import { MobileLandscapeGuard } from './components/MobileLandscapeGuard';
import { MultiplayerLobbyScreen } from './components/MultiplayerLobbyScreen';
import {
  getInitialMpUsername,
  getOrCreateLocalMpPlayerId,
} from './lib/multiplayerLobbyClient';
import {
  getMpGameMode,
  getMpMap,
  MP_GAME_MODES,
  MpFriendRecord,
  MpInvitationStatus,
  MpMatchSession,
  MpPartyInvitation,
  MpPartyState,
} from './game/multiplayerLobbyTypes';
import { CharacterModal } from './components/CharacterModal';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { TutorialSpotlightOverlay } from './components/TutorialSpotlightOverlay';
import { ProgressionPerkModal } from './components/ProgressionPerkModal';
import { LeaderboardDailyModal } from './components/LeaderboardDailyModal';
import { VictoryModal } from './components/VictoryModal';
import { StoryIntroCinematic } from './components/StoryIntroCinematic';
import { LevelSelectionModal, MainMenuShopModal } from './components/MainMenuShopModal';
import { FullScreenSettingsPage } from './components/FullScreenSettingsPage';
import { MainMenuTabId } from './components/MainMenuTabBar';
import { executeMinecraftGridCraft } from './game/craftingGridSystem';
import {
  CAMPAIGN_LEVELS,
  PermanentUpgradesState,
  PersistentMetaProfile,
  getCampaignLevelSpec,
  loadPersistentMetaProfile,
  savePersistentMetaProfile,
  unlockNextCampaignLevel,
} from './game/campaignShopSystem';
import { GameButton, GameModal } from './components/ui/GameUI';
import { ConfirmActionModal, ConfirmActionRequest } from './components/ui/ConfirmActionModal';
import type { MpLobbyTransportMode } from './components/MultiplayerLobbyScreen';
import {
  canClaimDailyReward,
  claimDailyRewardState,
  computePerkModifiers,
  createInitialDailyRewardState,
  createInitialStageModeState,
  createInitialSurvivorProgression,
  mergeDailyRewardStates,
  unlockSurvivorPerk,
} from './game/progressionSystem';
import {
  createInitialBossEventState,
  createInitialEvacuationState,
  startEvacuationHoldout,
} from './game/bossAndEndingSystem';
import {
  computeRaidProfile,
  createInitialOutbreakState,
  pickRaidApproachVector,
  spawnDirectionalRaidWave,
} from './game/baseRaidSystem';

function resolveOutbreakPrepSeconds(defaultSec = 180): number {
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search).get('prepSec');
      if (q !== null && q.trim() !== '') {
        const parsed = Number(q);
        if (Number.isFinite(parsed)) {
          return Math.max(4, Math.min(600, Math.round(parsed)));
        }
      }
    } catch {
      // ignore invalid query params
    }
  }
  return defaultSec;
}

function getDailyRewardStorageKey(acctKey?: string | null): string {
  const clean = (acctKey || 'offline_local').trim().toLowerCase() || 'offline_local';
  return `pz_daily_reward_${clean}`;
}

function readMergedDailyReward(acctKey?: string | null): DailyRewardState {
  let merged = createInitialDailyRewardState();
  if (typeof window === 'undefined') return merged;
  for (const key of ['pz_daily_reward', getDailyRewardStorageKey(acctKey)]) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = { ...createInitialDailyRewardState(), ...JSON.parse(raw) } as DailyRewardState;
        merged = mergeDailyRewardStates(merged, parsed);
      }
    } catch {
      // ignore corrupted storage entry
    }
  }
  return merged;
}
import {
  cancelCraftQueueItem,
  claimCraftingOutputItem,
  createInitialCraftingWorkbenchState,
  enqueueCraftRecipe,
  repairInventoryItemWithKit,
  upgradeCraftingWorkbenchTier,
} from './game/craftingSystem';
import {
  applyOrRefreshFoodBuff,
  canSleepAtBase,
  createInitialBaseFarmingPlots,
  createInitialGeneratorState,
  executeSleepAtBase,
  interactWithFarmingPlot,
  refuelGeneratorFromInventory,
  repairGeneratorFromInventory,
} from './game/baseLifeSystem';
import {
  advanceTutorialOnAction,
  getActiveTutorialStep,
  loadStoredTutorialProgress,
  markContextualHintSeen,
  pauseTutorial,
  replayTutorialModule,
  resetTutorialProgress,
  resolveTutorialStateOnEnterGameplay,
  resumeTutorial,
  saveStoredTutorialProgress,
  skipTutorialAll,
  stepTutorialBack,
  stepTutorialNext,
  TUTORIAL_MODULES,
} from './game/tutorialSystem';

function createInitialSupplyEventCrate() {
  return {
    id: 'c_evt_init_supply',
    name: 'BNPB Supply Drop Crate',
    type: 'Storage box' as const,
    zone: 'Kota Kecil' as const,
    x: 10,
    z: 8,
    isSearched: false,
    items: [
      { id: 'ev_init_1', itemCode: 'sarden_kaleng', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
      { id: 'ev_init_2', itemCode: 'perban_steril', quantity: 2, slotIndex: 1, durability: 100, isEquipped: false },
      { id: 'ev_init_3', itemCode: 'besi_logam', quantity: 2, slotIndex: 2, durability: 100, isEquipped: false },
    ],
  };
}

function loadStoredAppearance(): CharacterAppearance {
  const fallback: CharacterAppearance = { ...CHARACTER_PRESET_SKINS[0].appearance };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem('pz_character_appearance');
    if (raw) {
      return { ...fallback, ...(JSON.parse(raw) as Partial<CharacterAppearance>) };
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function loadStoredHudSettings(): HudSettings {
  const fallback: HudSettings = {
    ...DEFAULT_HUD_SETTINGS,
    elements: { ...(DEFAULT_HUD_SETTINGS.elements || {}) },
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem('pz_hud_settings');
    if (raw) {
      const incoming = JSON.parse(raw) as Partial<HudSettings>;
      return {
        ...fallback,
        ...incoming,
        elements: {
          ...(DEFAULT_HUD_SETTINGS.elements || {}),
          ...(incoming.elements || {}),
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function loadStoredQuickSlots(): QuickSlotBinding[] {
  const fallback = DEFAULT_QUICK_SLOTS.map((s) => ({ ...s }));
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem('pz_quick_slots');
    if (raw) {
      const parsed = JSON.parse(raw) as QuickSlotBinding[];
      if (Array.isArray(parsed) && parsed.length === 6) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  joystickSensitivity: 1.0,
  defaultCameraZoom: 1.18,
  cameraSensitivity: 1.0,
  autoTargetAssist: true,
  autoAimMode: 'high',
  targetLockEnabled: true,
  aimSensitivity: 1.0,
  targetPriority: 'facing',
};

function loadStoredControlSettings(): ControlSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_CONTROL_SETTINGS };
  try {
    const raw = window.localStorage.getItem('pz_control_settings');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ControlSettings>;
      // Migrate old far default zoom (0.72) smoothly toward closer AFTERFALL default (1.18)
      const zoom =
        typeof parsed.defaultCameraZoom === 'number'
          ? parsed.defaultCameraZoom <= 0.75
            ? 1.18
            : clamp(parsed.defaultCameraZoom, 0.62, 2.85)
          : DEFAULT_CONTROL_SETTINGS.defaultCameraZoom;
      return {
        ...DEFAULT_CONTROL_SETTINGS,
        ...parsed,
        defaultCameraZoom: zoom,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_CONTROL_SETTINGS };
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const initialShellState: GameShellState =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1'
      ? 'playing'
      : 'title';

  const [gameState, setGameState] = useState<GameShellState>(initialShellState);
  const [, setHudTickCounter] = useState(0);

  // Profile, Difficulty, Game Mode, World Configuration, Multi-World Slots & Splash State
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [titleInitialScreen, setTitleInitialScreen] = useState<'landing' | 'main_menu'>('landing');
  const [characterName, setCharacterName] = useState(() => getInitialMpUsername('Raka Pratama'));
  const [profession, setProfession] = useState('Mekanik Bengkel');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Normal');
  const [gameMode, setGameMode] = useState<GameModeType>('survival');
  const [worldSeedInput, setWorldSeedInput] = useState<string>(String(DEFAULT_WORLD_SEED));
  const [worldConfig, setWorldConfig] = useState<WorldConfiguration>(DEFAULT_WORLD_CONFIG);
  const [savedWorlds, setSavedWorlds] = useState<WorldSaveSlotMeta[]>([]);
  const [activeWorldId, setActiveWorldId] = useState<string | null>(null);
  const [worldLoadError, setWorldLoadError] = useState<string | null>(null);
  const [exitNoSaveConfirm, setExitNoSaveConfirm] = useState(false);
  const [saveExitConfirm, setSaveExitConfirm] = useState(false);
  const [squadLobbyOpen, setSquadLobbyOpen] = useState(false);
  const [activeSquadLobby, setActiveSquadLobby] = useState<SquadLobbyState | null>(null);
  const [mpLobbyOpen, setMpLobbyOpen] = useState(false);
  const [mpParty, setMpParty] = useState<MpPartyState | null>(null);
  const [mpFriends, setMpFriends] = useState<{ online: MpFriendRecord[]; offline: MpFriendRecord[] }>({
    online: [],
    offline: [],
  });
  const [mpSearchResults, setMpSearchResults] = useState<MpFriendRecord[] | null>(null);
  const [mpPendingInvites, setMpPendingInvites] = useState<MpPartyInvitation[]>([]);
  const [mpSentInviteStatus, setMpSentInviteStatus] = useState<Record<string, MpInvitationStatus>>({});
  const [mpStartError, setMpStartError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [mpLobbyNotice, setMpLobbyNotice] = useState<string | null>(null);
  const [mpTransportMode, setMpTransportMode] = useState<MpLobbyTransportMode>('connecting');
  const mpTransportModeRef = useRef<MpLobbyTransportMode>('connecting');
  const [appConfirmRequest, setAppConfirmRequest] = useState<ConfirmActionRequest | null>(null);
  const [openAuthSignal, setOpenAuthSignal] = useState(0);
  const [mpInviteCountdownTick, setMpInviteCountdownTick] = useState(Date.now());
  const mpPartyRef = useRef<MpPartyState | null>(null);
  const [friendsList, setFriendsList] = useState<SocialUserProfile[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [lobbyInvites, setLobbyInvites] = useState<LobbyInviteRecord[]>([]);
  const lastSquadStartNonceRef = useRef<number>(0);
  const [appearance, setAppearance] = useState<CharacterAppearance>(loadStoredAppearance);
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>('HIGH');
  const [pixelResolutionMode, setPixelResolutionMode] =
    useState<PixelResolutionMode>('PIXEL_32BIT');
  const [spriteAtlasMode, setSpriteAtlasModeState] = useState<SpriteAtlasMode>(() =>
    getSpriteAtlasMode()
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(soundEngine.getSettings());
  const [controlSettings, setControlSettings] = useState<ControlSettings>(loadStoredControlSettings);
  const [quickSlots, setQuickSlots] = useState<QuickSlotBinding[]>(loadStoredQuickSlots);
  const [hudSettings, setHudSettings] = useState<HudSettings>(loadStoredHudSettings);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [selectedHudElement, setSelectedHudElement] = useState<HudElementKey>('vitals');
  const hudBackupRef = useRef<HudSettings>(loadStoredHudSettings());
  const [tutorialProgress, setTutorialProgress] = useState<TutorialProgressState>(
    loadStoredTutorialProgress
  );
  const tutorialProgressRef = useRef<TutorialProgressState>(tutorialProgress);
  const [activeContextualHint, setActiveContextualHint] = useState<ContextualHintId | null>(null);
  const [justCompletedLabel, setJustCompletedLabel] = useState<string | null>(null);
  const tutorialFlashTimerRef = useRef<number | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingStage, setLoadingStage] = useState('Loading World');
  const [loadingDetail, setLoadingDetail] = useState('');

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>('idle');
  const [userEmail, setUserEmail] = useState('');
  const firebaseUidRef = useRef<string | null>(null);
  const mpPlayerIdRef = useRef<string>(getOrCreateLocalMpPlayerId(null));
  const userEmailRef = useRef<string>('');
  const characterNameRef = useRef<string>(characterName);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const [characterId, setCharacterId] = useState<string>('default-char-id');
  const [worldId, setWorldId] = useState<string>('default-world-id');
  const [lastWorldName, setLastWorldName] = useState('Wanasurya Sector');
  const [hasSavedProgress, setHasSavedProgress] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith('pz_save_v2_') || k.startsWith('pz_world_saves_v3_'))) return true;
      }
    } catch {
      // ignore
    }
    return false;
  });

  const initialAdminRoute =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('admin') === '1' ||
      window.location.pathname === '/admin');

  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'inventory'
    | 'crafting'
    | 'map'
    | 'multiplayer'
    | 'admin'
    | 'journal'
    | 'npc'
    | 'vehicle'
    | 'settings'
    | 'character'
    | 'perks'
    | 'leaderboard'
    | 'daily'
  >(initialAdminRoute ? 'admin' : 'none');

  const [leaderboardInitialTab, setLeaderboardInitialTab] = useState<'leaderboard' | 'daily'>('leaderboard');
  const [metaProfile, setMetaProfile] = useState<PersistentMetaProfile>(loadPersistentMetaProfile);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [levelSelectOpen, setLevelSelectOpen] = useState(false);
  const [campaignClearModal, setCampaignClearModal] = useState<{
    level: number;
    nextLevel: number;
    rewardCoins: number;
    rewardItemName: string;
  } | null>(null);
  const [victoryModalOpen, setVictoryModalOpen] = useState(false);
  const [storyIntroOpen, setStoryIntroOpen] = useState(false);
  const pendingAfterIntroRef = useRef<(() => void) | null>(null);
  const [celebrationBanner, setCelebrationBanner] = useState<{
    id: number;
    title: string;
    subtitle: string;
    tone: 'amber' | 'green';
  } | null>(null);
  const triggerCelebrationBanner = useCallback(
    (title: string, subtitle: string, tone: 'amber' | 'green' = 'amber') => {
      const id = Date.now();
      setCelebrationBanner({ id, title, subtitle, tone });
      window.setTimeout(() => {
        setCelebrationBanner((prev) => (prev && prev.id === id ? null : prev));
      }, 2700);
    },
    []
  );
  const [dailyReward, setDailyReward] = useState<DailyRewardState>(() => readMergedDailyReward());
  const dailyRewardRef = useRef<DailyRewardState>(dailyReward);
  useEffect(() => {
    dailyRewardRef.current = dailyReward;
  }, [dailyReward]);

  const [craftingInitialTab, setCraftingInitialTab] = useState<CraftingModalTab>('crafting');
  const [inventoryInitialTab, setInventoryInitialTab] = useState<InventoryRightTab>('loot');
  const [journalInitialTab, setJournalInitialTab] = useState<JournalTab>('main');
  const [activeContainerId, setActiveContainerId] = useState<string | null>(null);
  const [activeVehicleId, setActiveVehicleId] = useState<string | null>(null);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>('npc_hendra');
  const [trackedQuestId, setTrackedQuestId] = useState<string>('main_01');
  const [saveStatusText, setSaveStatusText] = useState<string | null>(null);

  // Multiplayer State (Zero dummy rooms, zero dummy chat — 100% live rooms & real messages)
  const initialRoomParam =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('room') : null;
  const [connectedServerId, setConnectedServerId] = useState(
    initialRoomParam ? initialRoomParam.toUpperCase() : ''
  );
  const [activeRoomCode, setActiveRoomCode] = useState(
    initialRoomParam ? initialRoomParam.toUpperCase() : ''
  );
  const activeRoomCodeRef = useRef<string>(initialRoomParam ? initialRoomParam.toUpperCase() : '');
  const [wsRooms, setWsRooms] = useState<MultiplayerServerRecord[]>([]);
  const [selectedCoopRole, setSelectedCoopRole] = useState<CoopPlayerRole>('Fighter');
  const [activeServerName, setActiveServerName] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [chatMessages, setChatMessages] = useState<
    Array<{ sender: string; text: string; time: string }>
  >([]);

  const [bookmarks, setBookmarks] = useState<WorldBookmark[]>([
    { id: 'bm_1', label: 'Main Base (Warung)', x: -14, z: -12 },
    { id: 'bm_2', label: 'Puskesmas Mekarsari', x: 16, z: -12 },
    { id: 'bm_3', label: 'Alun-Alun', x: 0, z: 0 },
  ]);

  const initialBuildings = generateInitialBuildings();
  const initialMainBase = initialBuildings.find((b) => b.isMainBase) || initialBuildings[0];

  const simRef = useRef<SimulationSharedState>({
    gameState: initialShellState,
    difficulty: 'Normal',
    playerX: -14,
    playerZ: -6.8,
    playerRotation: Math.PI,
    compassDir: 'N',
    animState: 'Idle',
    flashlightOn: false,
    isSprinting: false,
    isCrouching: false,
    drivingVehicleId: null,
    cameraZoom: loadStoredControlSettings().defaultCameraZoom,
    timeOfDay: 8.5,
    dayCount: 1,
    weather: 'Cerah',
    graphicsPreset: 'HIGH',
    pixelResolutionMode: 'PIXEL_32BIT',
    appearance: loadStoredAppearance(),
    attributes: {
      health: 100,
      hunger: 88,
      thirst: 90,
      fatigue: 10,
      stamina: 100,
      stress: 8,
      panic: 0,
      bodyTemp: 36.8,
      infection: 0,
      pain: 0,
      bleeding: false,
    },
    skills: {
      Strength: 3,
      Fitness: 3,
      Melee: 2,
      Firearms: 2,
      Cooking: 2,
      Farming: 2,
      Carpentry: 2,
      Mechanics: 3,
      FirstAid: 2,
      Sneaking: 2,
      Survival: 3,
    },
    skillNotifications: [],
    survivalLog: [],
    toasts: [],
    quests: createInitialQuests(),
    dynamicEvents: createInitialWorldEvents(),
    npcs: createExpandedNPCs(),
    reputation: 50,
    npcRescuedCount: 3,
    currency: 120,
    inventory: generateInitialInventory(),
    personalStorage: createInitialPersonalStorage(initialMainBase),
    sharedStorage: createInitialSharedStorage(),
    vitalLifecycle: createInitialVitalLifecycle('Normal'),
    deathDropMarkers: [],
    squadWiped: false,
    statistics: createInitialStatistics(),
    achievements: createInitialAchievements(),
    buildings: initialBuildings,
    containers: [
      ...generateInitialContainers(),
      generateChunkLootContainer(0, 0),
      createInitialSupplyEventCrate(),
    ],
    structures: [
      {
        id: 'str_init_campfire',
        type: 'api_unggun',
        name: 'Campfire',
        x: 3.5,
        z: -3.5,
        health: 120,
        maxHealth: 120,
        builderName: 'Raka Pratama',
      },
      {
        id: 'str_init_barricade',
        type: 'barikade_kayu',
        name: 'Wood Barricade',
        x: -4.5,
        z: 3.5,
        health: 220,
        maxHealth: 220,
        builderName: 'Raka Pratama',
      },
      {
        id: 'str_init_workbench',
        type: 'workbench_station',
        name: 'Crafting Workbench',
        x: -16.2,
        z: -13.2,
        health: 450,
        maxHealth: 450,
        builderName: 'Raka Pratama',
      },
    ],
    farmingPlots: createInitialBaseFarmingPlots(),
    vehicles: generateInitialVehicles(),
    zombies: [],
    outbreakState: createInitialOutbreakState(resolveOutbreakPrepSeconds(180)),
    remotePlayers: {},
    discoveredChunks: new Set(['0,0']),
    survivalSeconds: 0,
    zombieKills: 0,
    itemsLootedCount: 0,
    nearbyContainerId: null,
    nearbyVehicleId: null,
    nearbyBuildingDoorId: null,
    nearbyNpcId: null,
    nearbyDeathBagId: null,
    nearbyDownedPlayerId: null,
    interactionPrompt: null,
    activeMarkasRoom: null,
    activeMarkasRoomId: null,
    selectedBuildingId: null,
    baseSiegeState: {
      phase: 'EXPLORATION',
      waveNumber: 1,
      countdownSeconds: 600,
      cycleDurationSeconds: 600,
      zombiesRemainingInWave: 0,
      totalWaveZombies: 0,
      baseId: 'b_warung',
      raidHistory: [],
    },
    craftingWorkbench: createInitialCraftingWorkbenchState(),
    tireTracks: [],
    bossEventState: createInitialBossEventState(),
    flashlightBattery: 100,
    mobileInput: { dx: 0, dz: 0, sprinting: false },
    joystickSensitivity: loadStoredControlSettings().joystickSensitivity,
    cameraSensitivity: loadStoredControlSettings().cameraSensitivity ?? 1.0,
    autoTargetAssist: loadStoredControlSettings().autoTargetAssist,
    autoAimMode: loadStoredControlSettings().autoAimMode ?? 'high',
    targetLockEnabled: loadStoredControlSettings().targetLockEnabled ?? true,
    aimSensitivity: loadStoredControlSettings().aimSensitivity ?? 1.0,
    targetPriority: loadStoredControlSettings().targetPriority ?? 'facing',
    lockedTargetZombieId: null,
    autoAimTargetZombieId: null,
    attackCooldownRatio: 0,
    dodgeCooldownRatio: 0,
    isDodging: false,
    isAiming: false,
    resourceNodes: generateWorldResourceNodes(initialBuildings),
    nearbyResourceNodeId: null,
    nearWaterLabel: null,
    currentLocationId: 'residential',
    currentLocationName: 'Residential',
    visitedLocations: ['residential'],
    quickSlots: loadStoredQuickSlots(),
    hudSettings: loadStoredHudSettings(),
    isEditingHud: false,
    animProgress: 0,
    lootNotifications: [],
    quickSlotCooldowns: {},
    nearbyThreatCount: 0,
    progression: createInitialSurvivorProgression(),
    perkModifiers: computePerkModifiers([]),
    stageMode: createInitialStageModeState(false, 1),
    activeBossId: null,
    bossTelegraphs: [],
    evacuation: createInitialEvacuationState(),
    baseGenerator: createInitialGeneratorState(),
    activeFoodBuffs: [],
    worldPings: [],
    dailyReward: readMergedDailyReward(),
    worldSeed: DEFAULT_WORLD_SEED,
    gameMode: 'survival',
    worldConfig: DEFAULT_WORLD_CONFIG,
    activeWorldId: undefined,
    loadedChunkKeys: [],
    chunkDeltas: {},
    chunkProps: [],
    fallingTrees: [],
    activeTimedActivity: null,
  });

  const actionTriggerRef = useRef({
    attack: false,
    attackHeld: false,
    interact: false,
    toggleFlashlight: false,
    reload: false,
    dodge: false,
    toggleLockTarget: false,
    zoomDelta: 0,
    throwItemCode: null as string | null,
  });
  const wsRef = useRef<WebSocket | null>(null);

  const getPlayerMaxWeight = () => {
    const sim = simRef.current;
    const equipBonuses = calculateEquipmentBonuses(sim.inventory);
    const roleBonus = selectedCoopRole === 'Scavenger' ? 6 : 0;
    const perkKg = sim.perkModifiers?.extraCarryKg || 0;
    return 18 + sim.skills.Strength * 2 + equipBonuses.backpackBonusKg + roleBonus + perkKg;
  };

  // Build Unified Extended Save Snapshot
  const buildUnifiedSaveSnapshot = useCallback(() => {
    const sim = simRef.current;
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    return {
      version: 2,
      difficulty: sim.difficulty,
      playerX: sim.playerX,
      playerZ: sim.playerZ,
      dayCount: sim.dayCount,
      timeOfDay: sim.timeOfDay,
      weather: sim.weather,
      currency: sim.currency,
      reputation: sim.reputation,
      zombieKills: sim.zombieKills,
      survivalSeconds: Math.round(sim.survivalSeconds),
      attributes: sim.attributes,
      skills: sim.skills,
      inventory: sim.inventory,
      personalStorage: sim.personalStorage,
      npcs: sim.npcs,
      vehicles: sim.vehicles,
      structures: sim.structures,
      farmingPlots: sim.farmingPlots,
      quests: sim.quests,
      dynamicEvents: sim.dynamicEvents,
      deathDropMarkers: sim.deathDropMarkers,
      vitalLifecycle: sim.vitalLifecycle,
      statistics: sim.statistics,
      achievements: sim.achievements,
      unlockedAchievements: sim.achievements
        .filter((a) => a.unlocked)
        .map((a) => ({ id: a.id, title: a.title })),
      discoveredChunks: Array.from(sim.discoveredChunks),
      visitedLocations: sim.visitedLocations || ['residential'],
      resourceNodes: (sim.resourceNodes || []).filter((n) => !n.chunkKey),
      worldSeed: sim.worldSeed ?? DEFAULT_WORLD_SEED,
      gameMode: sim.gameMode || gameMode,
      worldConfig: sim.worldConfig || worldConfig,
      activeWorldId: sim.activeWorldId || activeWorldId || undefined,
      chunkDeltas: sim.chunkDeltas || {},
      characterName,
      profession,
      appearance,
      quickSlots,
      hudSettings,
      audioSettings,
      controlSettings,
      tutorialProgress,
      progression: sim.progression || createInitialSurvivorProgression(),
      evacuation: sim.evacuation || createInitialEvacuationState(),
      baseGenerator: sim.baseGenerator || createInitialGeneratorState(),
      craftingWorkbench: sim.craftingWorkbench || createInitialCraftingWorkbenchState(),
      baseSiegeState: sim.baseSiegeState || null,
      outbreakState: sim.outbreakState || null,
      bossEventState: sim.bossEventState || createInitialBossEventState(),
      flashlightBattery: sim.flashlightBattery ?? 100,
      activeFoodBuffs: sim.activeFoodBuffs || [],
      dailyReward: mergeDailyRewardStates(
        sim.dailyReward || createInitialDailyRewardState(),
        dailyRewardRef.current
      ),
      containers: (sim.containers || []).filter((c) => !c.id.startsWith('chk_')),
      buildingsState: sim.buildings.map((b) => ({
        id: b.id,
        level: b.level,
        materialTier: b.materialTier,
        health: b.health,
        maxHealth: b.maxHealth,
        windowBarricadeLevel: b.windowBarricadeLevel ?? 0,
        turretLevel: b.turretLevel ?? 0,
        doorOpen: b.doorOpen,
        destructionPercent: b.destructionPercent ?? 0,
        burnMarks: Boolean(b.burnMarks),
        rooms: b.rooms,
        parts: b.parts,
      })),
      markasState: mainBase
        ? {
            level: mainBase.level,
            materialTier: mainBase.materialTier,
            health: mainBase.health,
            maxHealth: mainBase.maxHealth,
            windowBarricadeLevel: mainBase.windowBarricadeLevel ?? 0,
            turretLevel: mainBase.turretLevel ?? 0,
            rooms: mainBase.rooms,
            parts: mainBase.parts,
          }
        : null,
      updatedAt: Date.now(),
    };
  }, [
    audioSettings,
    appearance,
    characterName,
    controlSettings,
    profession,
    quickSlots,
      hudSettings,
      tutorialProgress,
      dailyReward,
    ]
  );

  const applySavedSnapshot = useCallback(
    (sp: Record<string, unknown>, options?: { forceCloudAppearance?: boolean }) => {
    const sim = simRef.current;
    if (typeof sp.playerX === 'number') sim.playerX = sp.playerX;
    if (typeof sp.playerZ === 'number') sim.playerZ = sp.playerZ;
    if (typeof sp.dayCount === 'number') sim.dayCount = sp.dayCount;
    if (typeof sp.timeOfDay === 'number') sim.timeOfDay = sp.timeOfDay;
    if (typeof sp.weather === 'string') sim.weather = sp.weather as SimulationSharedState['weather'];
    if (sp.difficulty === 'Survival' || sp.difficulty === 'Normal' || sp.difficulty === 'Hardcore') {
      sim.difficulty = sp.difficulty;
      setDifficulty(sp.difficulty);
    }
    if (typeof sp.currency === 'number') sim.currency = sp.currency;
    if (typeof sp.reputation === 'number') sim.reputation = sp.reputation;
    if (typeof sp.zombieKills === 'number') sim.zombieKills = sp.zombieKills;
    if (typeof sp.survivalSeconds === 'number') sim.survivalSeconds = sp.survivalSeconds;
    if (sp.attributes && typeof sp.attributes === 'object') {
      sim.attributes = { ...sim.attributes, ...(sp.attributes as SimulationSharedState['attributes']) };
    }
    if (sp.skills && typeof sp.skills === 'object') {
      sim.skills = { ...sim.skills, ...(sp.skills as SimulationSharedState['skills']) };
    }
    if (Array.isArray(sp.inventory) && sp.inventory.length > 0) sim.inventory = sp.inventory;
    if (sp.personalStorage && typeof sp.personalStorage === 'object') {
      sim.personalStorage = sp.personalStorage as SimulationSharedState['personalStorage'];
    }
    if (Array.isArray(sp.npcs) && sp.npcs.length > 0) sim.npcs = sp.npcs;
    if (Array.isArray(sp.vehicles) && sp.vehicles.length > 0) sim.vehicles = sp.vehicles;
    if (Array.isArray(sp.containers) && sp.containers.length > 0) {
      const savedMap = new Map(
        (sp.containers as SimulationSharedState['containers']).map((c) => [c.id, c])
      );
      const baseContainers = sim.containers
        .filter((c) => !c.id.startsWith('chk_'))
        .map((c) => savedMap.get(c.id) || c);
      for (const c of savedMap.values()) {
        if (!c.id.startsWith('chk_') && !baseContainers.some((b) => b.id === c.id)) {
          baseContainers.push(c);
        }
      }
      sim.containers = baseContainers;
    }
    if (Array.isArray(sp.buildingsState)) {
      const bMap = new Map<string, Record<string, unknown>>(
        (sp.buildingsState as Array<Record<string, unknown>>).map((b) => [String(b.id), b])
      );
      sim.buildings = sim.buildings.map((b) => {
        const sb = bMap.get(b.id);
        if (!sb) return b;
        return {
          ...b,
          level: typeof sb.level === 'number' ? sb.level : b.level,
          materialTier: (typeof sb.materialTier === 'string'
            ? sb.materialTier
            : b.materialTier) as typeof b.materialTier,
          health: typeof sb.health === 'number' ? sb.health : b.health,
          maxHealth: typeof sb.maxHealth === 'number' ? sb.maxHealth : b.maxHealth,
          windowBarricadeLevel:
            typeof sb.windowBarricadeLevel === 'number'
              ? sb.windowBarricadeLevel
              : b.windowBarricadeLevel,
          turretLevel: typeof sb.turretLevel === 'number' ? sb.turretLevel : b.turretLevel,
          doorOpen: typeof sb.doorOpen === 'boolean' ? sb.doorOpen : b.doorOpen,
          destructionPercent:
            typeof sb.destructionPercent === 'number'
              ? sb.destructionPercent
              : b.destructionPercent,
          burnMarks: typeof sb.burnMarks === 'boolean' ? sb.burnMarks : b.burnMarks,
          rooms: (sb.rooms as typeof b.rooms) || b.rooms,
          parts: (sb.parts as typeof b.parts) || b.parts,
        };
      });
    }
    if (Array.isArray(sp.structures)) sim.structures = sp.structures;
    if (Array.isArray(sp.farmingPlots)) sim.farmingPlots = sp.farmingPlots;
    if (Array.isArray(sp.quests) && sp.quests.length >= 9) sim.quests = sp.quests;
    if (Array.isArray(sp.dynamicEvents)) sim.dynamicEvents = sp.dynamicEvents;
    if (Array.isArray(sp.deathDropMarkers)) sim.deathDropMarkers = sp.deathDropMarkers;
    if (sp.vitalLifecycle && typeof sp.vitalLifecycle === 'object') {
      sim.vitalLifecycle = sp.vitalLifecycle as SimulationSharedState['vitalLifecycle'];
    }
    if (sp.statistics && typeof sp.statistics === 'object') {
      sim.statistics = { ...sim.statistics, ...(sp.statistics as SimulationSharedState['statistics']) };
    }
    if (Array.isArray(sp.achievements) && sp.achievements.length > 0) {
      sim.achievements = sp.achievements;
    }
    if (Array.isArray(sp.discoveredChunks)) {
      sim.discoveredChunks = new Set(sp.discoveredChunks as string[]);
    }
    if (Array.isArray(sp.visitedLocations)) {
      sim.visitedLocations = sp.visitedLocations as string[];
    }
    if (Array.isArray(sp.resourceNodes) && sp.resourceNodes.length > 0) {
      sim.resourceNodes = sp.resourceNodes as SimulationSharedState['resourceNodes'];
    }
    if (typeof sp.worldSeed === 'number' && Number.isFinite(sp.worldSeed)) {
      sim.worldSeed = sp.worldSeed;
      setWorldSeedInput(String(sp.worldSeed));
    }
    if (sp.gameMode === 'survival' || sp.gameMode === 'story' || sp.gameMode === 'horde') {
      sim.gameMode = sp.gameMode;
      setGameMode(sp.gameMode);
    }
    if (sp.worldConfig && typeof sp.worldConfig === 'object') {
      const val = validateWorldConfiguration(sp.worldConfig as Partial<WorldConfiguration>);
      sim.worldConfig = val.sanitized;
      setWorldConfig(val.sanitized);
      setWorldSeedInput(val.sanitized.worldSeedInput);
    }
    if (typeof sp.activeWorldId === 'string' && sp.activeWorldId) {
      sim.activeWorldId = sp.activeWorldId;
      setActiveWorldId(sp.activeWorldId);
    } else if (typeof sp.worldId === 'string' && sp.worldId) {
      sim.activeWorldId = sp.worldId;
      setActiveWorldId(sp.worldId);
    }
    if (sp.chunkDeltas && typeof sp.chunkDeltas === 'object') {
      sim.chunkDeltas = sp.chunkDeltas as SimulationSharedState['chunkDeltas'];
    }
    // Reset loaded chunks so engine streams deterministic chunk entities with saved deltas applied
    sim.loadedChunkKeys = [];
    sim.chunkProps = [];
    const ms = sp.markasState as { windowBarricadeLevel?: number; turretLevel?: number } | null | undefined;
    if (ms) {
      const mb = sim.buildings.find((b) => b.isMainBase);
      if (mb) {
        if (typeof ms.windowBarricadeLevel === 'number') mb.windowBarricadeLevel = ms.windowBarricadeLevel;
        if (typeof ms.turretLevel === 'number') mb.turretLevel = ms.turretLevel;
      }
    }
    if (typeof sp.characterName === 'string' && sp.characterName.trim()) {
      setCharacterName(sp.characterName);
    }
    if (typeof sp.profession === 'string' && sp.profession.trim()) {
      setProfession(sp.profession);
    }
    if (sp.appearance && typeof sp.appearance === 'object') {
      const hasLocalCustom = Boolean(window.localStorage.getItem('pz_character_appearance'));
      if (options?.forceCloudAppearance || !hasLocalCustom) {
        const app = { ...sim.appearance, ...(sp.appearance as Partial<CharacterAppearance>) };
        setAppearance(app);
        sim.appearance = app;
        try {
          window.localStorage.setItem('pz_character_appearance', JSON.stringify(app));
        } catch {
          // ignore
        }
      }
    }
    if (Array.isArray(sp.quickSlots) && sp.quickSlots.length === 6) {
      const qs = sp.quickSlots as QuickSlotBinding[];
      setQuickSlots(qs);
      sim.quickSlots = qs;
      try {
        window.localStorage.setItem('pz_quick_slots', JSON.stringify(qs));
      } catch {
        // ignore
      }
    }
    if (sp.hudSettings && typeof sp.hudSettings === 'object') {
      const incoming = sp.hudSettings as Partial<HudSettings>;
      const hs: HudSettings = {
        ...DEFAULT_HUD_SETTINGS,
        ...incoming,
        elements: {
          ...(DEFAULT_HUD_SETTINGS.elements || {}),
          ...(incoming.elements || {}),
        },
      };
      setHudSettings(hs);
      sim.hudSettings = hs;
      try {
        window.localStorage.setItem('pz_hud_settings', JSON.stringify(hs));
      } catch {
        // ignore
      }
    }
    if (sp.controlSettings && typeof sp.controlSettings === 'object') {
      const incomingCtrl = sp.controlSettings as Partial<ControlSettings>;
      const mergedCtrl: ControlSettings = {
        ...DEFAULT_CONTROL_SETTINGS,
        ...incomingCtrl,
        defaultCameraZoom: clamp(
          typeof incomingCtrl.defaultCameraZoom === 'number'
            ? incomingCtrl.defaultCameraZoom
            : DEFAULT_CONTROL_SETTINGS.defaultCameraZoom,
          0.62,
          2.85
        ),
      };
      setControlSettings(mergedCtrl);
      sim.cameraZoom = mergedCtrl.defaultCameraZoom;
      sim.cameraSensitivity = mergedCtrl.cameraSensitivity ?? 1.0;
      sim.joystickSensitivity = mergedCtrl.joystickSensitivity;
      sim.autoTargetAssist = mergedCtrl.autoTargetAssist;
      sim.autoAimMode = mergedCtrl.autoAimMode ?? 'high';
      sim.targetLockEnabled = mergedCtrl.targetLockEnabled ?? true;
      sim.aimSensitivity = mergedCtrl.aimSensitivity ?? 1.0;
      sim.targetPriority = mergedCtrl.targetPriority ?? 'facing';
      try {
        window.localStorage.setItem('pz_control_settings', JSON.stringify(mergedCtrl));
      } catch {
        // ignore
      }
    }
    if (sp.audioSettings && typeof sp.audioSettings === 'object') {
      const aud = sp.audioSettings as AudioSettings;
      setAudioSettings(aud);
      soundEngine.applySettings(aud);
    }
    if (sp.tutorialProgress && typeof sp.tutorialProgress === 'object') {
      const tp = sp.tutorialProgress as Partial<TutorialProgressState>;
      setTutorialProgress((prev) => {
        const prevUpdated = Number(prev.updatedAt || 0);
        const incomingUpdated = Number(tp.updatedAt || 0);
        if (prev.started && prevUpdated > incomingUpdated && incomingUpdated > 0) {
          return prev;
        }
        const merged: TutorialProgressState = {
          ...prev,
          ...tp,
          completedModules: Array.isArray(tp.completedModules)
            ? tp.completedModules
            : prev.completedModules,
          skippedModules: Array.isArray(tp.skippedModules)
            ? tp.skippedModules
            : prev.skippedModules,
          replayedModules: Array.isArray(tp.replayedModules)
            ? tp.replayedModules
            : prev.replayedModules,
          seenContextualHints: Array.isArray(tp.seenContextualHints)
            ? tp.seenContextualHints
            : prev.seenContextualHints,
        };
        tutorialProgressRef.current = merged;
        saveStoredTutorialProgress(merged);
        return merged;
      });
    }
    if (sp.progression && typeof sp.progression === 'object') {
      const mergedProg = {
        ...createInitialSurvivorProgression(),
        ...(sp.progression as Partial<ReturnType<typeof createInitialSurvivorProgression>>),
      };
      sim.progression = mergedProg;
      sim.perkModifiers = computePerkModifiers(mergedProg.unlockedPerks);
    }
    if (sp.evacuation && typeof sp.evacuation === 'object') {
      sim.evacuation = {
        ...createInitialEvacuationState(),
        ...(sp.evacuation as Partial<ReturnType<typeof createInitialEvacuationState>>),
      };
    }
    if (sp.baseGenerator && typeof sp.baseGenerator === 'object') {
      sim.baseGenerator = {
        ...createInitialGeneratorState(),
        ...(sp.baseGenerator as Partial<ReturnType<typeof createInitialGeneratorState>>),
      };
    }
    if ((sp as { outbreakState?: unknown }).outbreakState && typeof (sp as { outbreakState?: unknown }).outbreakState === 'object') {
      sim.outbreakState = (sp as { outbreakState: SimulationSharedState['outbreakState'] }).outbreakState;
    } else if ((sim.zombies || []).length > 0) {
      // Preserve loaded pre-overhaul saves as already in active outbreak
      sim.outbreakState = {
        phase: 'OUTBREAK_ACTIVE',
        prepTotalSeconds: 180,
        remainingSeconds: 0,
        warningLeadSeconds: 30,
        firstWaveSpawned: true,
      };
    }
    if (sp.craftingWorkbench && typeof sp.craftingWorkbench === 'object') {
      const cw = sp.craftingWorkbench as Partial<ReturnType<typeof createInitialCraftingWorkbenchState>>;
      sim.craftingWorkbench = {
        ...createInitialCraftingWorkbenchState(),
        ...cw,
        queue: Array.isArray(cw.queue) ? cw.queue : [],
        outputStorage: Array.isArray(cw.outputStorage) ? cw.outputStorage : [],
        unlockedBlueprints: Array.isArray(cw.unlockedBlueprints) ? cw.unlockedBlueprints : [],
      };
    }
    if (sp.baseSiegeState && typeof sp.baseSiegeState === 'object') {
      sim.baseSiegeState = {
        ...(sim.baseSiegeState || {
          phase: 'EXPLORATION',
          waveNumber: 1,
          countdownSeconds: 600,
          cycleDurationSeconds: 600,
          zombiesRemainingInWave: 0,
          totalWaveZombies: 0,
          baseId: 'b_warung',
        }),
        ...(sp.baseSiegeState as Partial<NonNullable<SimulationSharedState['baseSiegeState']>>),
      };
    }
    if (sp.bossEventState && typeof sp.bossEventState === 'object') {
      const be = sp.bossEventState as Partial<ReturnType<typeof createInitialBossEventState>>;
      sim.bossEventState = {
        ...createInitialBossEventState(),
        ...be,
        defeatedBossKinds: Array.isArray(be.defeatedBossKinds) ? be.defeatedBossKinds : [],
      };
    }
    if (typeof sp.flashlightBattery === 'number') {
      sim.flashlightBattery = clamp(sp.flashlightBattery, 0, 100);
    }
    if (Array.isArray(sp.activeFoodBuffs)) {
      sim.activeFoodBuffs = sp.activeFoodBuffs as SimulationSharedState['activeFoodBuffs'];
    }
    if (sp.dailyReward && typeof sp.dailyReward === 'object') {
      const incomingDr = {
        ...createInitialDailyRewardState(),
        ...(sp.dailyReward as Partial<DailyRewardState>),
      };
      const mergedDr = mergeDailyRewardStates(
        mergeDailyRewardStates(readMergedDailyReward(userEmailRef.current), dailyRewardRef.current),
        incomingDr
      );
      sim.dailyReward = mergedDr;
      dailyRewardRef.current = mergedDr;
      setDailyReward(mergedDr);
      try {
        const serialized = JSON.stringify(mergedDr);
        window.localStorage.setItem('pz_daily_reward', serialized);
        window.localStorage.setItem(getDailyRewardStorageKey(userEmailRef.current), serialized);
      } catch {
        // ignore
      }
    }
    if (sp.markasState && typeof sp.markasState === 'object') {
      const ms = sp.markasState as Record<string, unknown>;
      const mainBase = sim.buildings.find((b) => b.isMainBase);
      if (mainBase) {
        if (typeof ms.level === 'number') mainBase.level = ms.level;
        if (typeof ms.materialTier === 'string') {
          mainBase.materialTier = ms.materialTier as typeof mainBase.materialTier;
        }
        if (typeof ms.health === 'number') mainBase.health = ms.health;
        if (typeof ms.maxHealth === 'number') mainBase.maxHealth = ms.maxHealth;
        if (ms.rooms) mainBase.rooms = ms.rooms as typeof mainBase.rooms;
        if (ms.parts) mainBase.parts = ms.parts as typeof mainBase.parts;
        sim.personalStorage.maxWeightKg = calculatePersonalStorageCapacity(mainBase);
      }
    }
  }, []);

  const buildSnapshotRef = useRef(buildUnifiedSaveSnapshot);
  useEffect(() => {
    buildSnapshotRef.current = buildUnifiedSaveSnapshot;
  }, [buildUnifiedSaveSnapshot]);

  useEffect(() => {
    userEmailRef.current = userEmail;
  }, [userEmail]);

  useEffect(() => {
    characterNameRef.current = characterName;
  }, [characterName]);

  const scheduleCloudSave = useCallback((snapshot: Record<string, unknown>) => {
    const uid = firebaseUidRef.current;
    if (!uid) return;
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }
    setCloudSyncState('syncing');
    cloudSaveTimerRef.current = window.setTimeout(() => {
      cloudSaveTimerRef.current = null;
      const activeUid = firebaseUidRef.current;
      if (!activeUid) return;
      void savePlayerCloudSnapshot({
        uid: activeUid,
        email: userEmailRef.current,
        displayName: characterNameRef.current,
        snapshot,
      }).then((res) => {
        setCloudSyncState(res.ok ? 'synced' : 'local_fallback');
      });
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (cloudSaveTimerRef.current !== null) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, []);

  const refreshSavedWorlds = useCallback((acctEmail?: string) => {
    const key = acctEmail ?? (userEmailRef.current || 'offline_local');
    const list = listWorldSlots(key);
    setSavedWorlds(list);
    setHasSavedProgress(list.some((w) => !w.corrupted));
    return list;
  }, []);

  useEffect(() => {
    refreshSavedWorlds(userEmail || 'offline_local');
  }, [userEmail, refreshSavedWorlds]);

  const persistLocalSave = useCallback(() => {
    const sim = simRef.current;
    const snapshot = buildUnifiedSaveSnapshot();
    const acctKey = userEmail || 'offline_local';
    try {
      window.localStorage.setItem(`pz_save_v2_${acctKey}`, JSON.stringify(snapshot));
    } catch {
      // ignore quota error
    }
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    const metaPatch: Partial<WorldSaveSlotMeta> = {
      worldName: sim.worldConfig?.worldName || worldConfig.worldName,
      gameMode: sim.gameMode || worldConfig.gameMode,
      difficulty: sim.worldConfig?.difficulty || worldConfig.difficulty,
      worldSize: sim.worldConfig?.worldSize || worldConfig.worldSize,
      worldSeed: sim.worldSeed ?? worldConfig.worldSeed,
      worldConfig: sim.worldConfig || worldConfig,
      totalPlaytimeSeconds: Math.round(sim.survivalSeconds),
      currentDay: sim.dayCount,
      playerLevel: sim.progression?.level || 1,
      characterName,
      profession,
      markasLevel: mainBase?.level || 1,
      markasTier: mainBase?.materialTier || 'Kayu',
      zombieKills: sim.zombieKills,
    };
    const slotId = sim.activeWorldId || activeWorldId;
    if (slotId) {
      saveWorldSlotSnapshot(acctKey, slotId, snapshot, metaPatch);
    } else {
      const created = createNewWorldSlot(
        acctKey,
        sim.worldConfig || worldConfig,
        { characterName, profession },
        snapshot
      );
      if (created.ok && created.slot) {
        sim.activeWorldId = created.slot.worldId;
        setActiveWorldId(created.slot.worldId);
      }
    }
      refreshSavedWorlds(acctKey);
      setHasSavedProgress(true);
      scheduleCloudSave(snapshot);
    },
    [
      activeWorldId,
    buildUnifiedSaveSnapshot,
    characterName,
    profession,
    refreshSavedWorlds,
    scheduleCloudSave,
    userEmail,
    worldConfig,
  ]);

  useEffect(() => {
    tutorialProgressRef.current = tutorialProgress;
    saveStoredTutorialProgress(tutorialProgress);
  }, [tutorialProgress]);

  useEffect(() => {
    return () => {
      if (tutorialFlashTimerRef.current !== null) {
        window.clearTimeout(tutorialFlashTimerRef.current);
      }
    };
  }, []);

  const triggerContextualHint = useCallback((hintId: ContextualHintId) => {
    const tp = tutorialProgressRef.current;
    if (!tp.contextualEnabled) return;
    if (tp.seenContextualHints.includes(hintId)) return;
    // Never overlap contextual hint with active spotlight tutorial
    if (tp.active && !tp.paused && !tp.chapterBreakPending) return;
    setActiveContextualHint(hintId);
  }, []);

  const emitTutorialAction = useCallback(
    (action: TutorialActionEvent) => {
      const cur = tutorialProgressRef.current;
      const activeStep = getActiveTutorialStep(cur);
      if (!activeStep) return;
      const res = advanceTutorialOnAction(cur, action);
      if (!res.matched) return;

      soundEngine.playSkillLevelUp(Boolean(res.finishedAll || res.finishedModule));
      if (tutorialFlashTimerRef.current !== null) {
        window.clearTimeout(tutorialFlashTimerRef.current);
      }
      setJustCompletedLabel(`${activeStep.title} selesai!`);
      tutorialFlashTimerRef.current = window.setTimeout(() => {
        setJustCompletedLabel(null);
      }, 900);

      if (res.finishedAll) {
        pushToast(simRef.current, 'Tutorial AFTERFALL Selesai! Selamat bertahan hidup.', 'success');
      }
      tutorialProgressRef.current = res.next;
      setTutorialProgress(res.next);
      saveStoredTutorialProgress(res.next);
      if (firebaseUidRef.current) {
        scheduleCloudSave({
          ...buildSnapshotRef.current(),
          tutorialProgress: res.next,
          updatedAt: Date.now(),
        });
      }
    },
    [scheduleCloudSave]
  );

  // Auto-start tutorial for new players & auto-resume for mid-tutorial returning players on entering gameplay
  const prevGameStateRef = useRef<GameShellState | null>(null);
  useEffect(() => {
    const prev = prevGameStateRef.current;
    prevGameStateRef.current = gameState;
    if (gameState === 'playing' && prev !== 'playing') {
      const resolved = resolveTutorialStateOnEnterGameplay(
        tutorialProgressRef.current,
        simRef.current.survivalSeconds,
        simRef.current.zombieKills
      );
      if (resolved !== tutorialProgressRef.current) {
        tutorialProgressRef.current = resolved;
        setTutorialProgress(resolved);
        saveStoredTutorialProgress(resolved);
      }
    }
  }, [gameState]);

  // Ensure real tutorial world targets exist cleanly on Interaction, Combat & Resource Gathering steps
  const activeTutorialStepId =
    gameState === 'playing' ? getActiveTutorialStep(tutorialProgress)?.id || null : null;
  useEffect(() => {
    if (!activeTutorialStepId) return;
    const sim = simRef.current;

    if (activeTutorialStepId === 'step_interaction') {
      const hasNearCrate = sim.containers.some(
        (c) =>
          c.items.length > 0 &&
          Math.hypot(c.x - sim.playerX, c.z - sim.playerZ) <= 8.5
      );
      if (!hasNearCrate) {
        sim.containers.push({
          id: 'c_tutorial_supply',
          name: 'Peti Logistik Pemula',
          type: 'Storage box',
          zone: 'Perumahan Warga',
          x: Math.round((sim.playerX + 2.6) * 10) / 10,
          z: Math.round((sim.playerZ + 1.2) * 10) / 10,
          isSearched: false,
          items: [
            { id: 'tut_it_1', itemCode: 'kain_perca', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
            { id: 'tut_it_2', itemCode: 'kayu_papan', quantity: 3, slotIndex: 1, durability: 100, isEquipped: false },
            { id: 'tut_it_3', itemCode: 'mi_instan', quantity: 1, slotIndex: 2, durability: 100, isEquipped: false },
          ],
        });
      }
    } else if (
      activeTutorialStepId === 'step_combat_lock' ||
      activeTutorialStepId === 'step_combat_attack'
    ) {
      const hasTutorialDummy = sim.zombies.some(
        (z) => z.id === 'z_tutorial_dummy' && z.state !== 'Dead' && z.health > 0
      );
      if (!hasTutorialDummy) {
        const zx = Math.round((sim.playerX + 4.2) * 10) / 10;
        const zz = Math.round((sim.playerZ + 0.8) * 10) / 10;
        sim.zombies = [
          ...sim.zombies.filter((z) => z.id !== 'z_tutorial_dummy'),
          {
            id: 'z_tutorial_dummy',
            archetype: 'shambler',
            variant: 'sipil',
            x: zx,
            z: zz,
            spawnX: zx,
            spawnZ: zz,
            rotation: Math.PI,
            health: 45,
            maxHealth: 45,
            state: 'Idle',
            targetX: zx,
            targetZ: zz,
            attackCooldown: 1.2,
            windupTimer: 0,
            hitFlashTimer: 0,
            koTimer: 0,
            stateTimer: 1.5,
            shirtColor: '#64748b',
          },
        ];
      }
    } else if (activeTutorialStepId === 'step_resource_gathering') {
      const nodes = sim.resourceNodes || [];
      const hasNearTree = nodes.some(
        (n) =>
          !n.depleted &&
          n.kind.startsWith('tree_') &&
          Math.hypot(n.x - sim.playerX, n.z - sim.playerZ) <= 10.5
      );
      if (!hasNearTree) {
        sim.resourceNodes = [
          ...nodes,
          {
            id: 'rn_tutorial_tree',
            kind: 'tree_wood',
            name: 'Pohon Akasia',
            x: Math.round((sim.playerX + 3.2) * 10) / 10,
            z: Math.round((sim.playerZ + 2.4) * 10) / 10,
            health: 30,
            maxHealth: 30,
            yieldItemCode: 'kayu_papan',
            yieldQuantity: 4,
            depleted: false,
          },
        ];
      }
    }
  }, [activeTutorialStepId]);

  // Modal & HUD Editor Tutorial / Contextual Hint Triggers
  useEffect(() => {
    if (gameState !== 'playing') return;
    if (activeModal === 'inventory') {
      emitTutorialAction('opened_inventory');
      triggerContextualHint('first_inventory');
    } else if (activeModal === 'crafting') {
      emitTutorialAction('opened_crafting');
      if (craftingInitialTab === 'markas_upgrade') {
        emitTutorialAction('opened_markas_upgrade');
      } else if (craftingInitialTab === 'building') {
        emitTutorialAction('opened_building_tab');
      }
      triggerContextualHint('first_crafting');
    } else if (activeModal === 'journal') {
      emitTutorialAction('opened_journal');
    } else if (activeModal === 'vehicle') {
      triggerContextualHint('first_vehicle');
    } else if (activeModal === 'npc') {
      triggerContextualHint('first_npc');
    } else if (activeModal === 'character') {
      triggerContextualHint('first_character_custom');
    }
  }, [activeModal, craftingInitialTab, emitTutorialAction, gameState, triggerContextualHint]);

  useEffect(() => {
    if (hudEditorOpen && gameState === 'playing') {
      triggerContextualHint('first_hud_editor');
    }
  }, [hudEditorOpen, gameState, triggerContextualHint]);

  const handleHudTick = useCallback(() => {
    const activeQ = simRef.current.quests.find((q) => q.id === trackedQuestId);
    if (activeQ && activeQ.status === 'completed') {
      const nextActive = simRef.current.quests.find(
        (q) => q.type === 'main' && q.status === 'active'
      );
      if (nextActive && nextActive.id !== trackedQuestId) {
        setTrackedQuestId(nextActive.id);
      }
    }
    if (simRef.current.gameState === 'playing' && simRef.current.activeMarkasRoom) {
      triggerContextualHint('first_workstation');
    }
    setHudTickCounter((c) => (c + 1) % 100000);
  }, [trackedQuestId, triggerContextualHint]);

  const handleUpdateAudioSettings = useCallback(
    (patch: Partial<AudioSettings>) => {
      soundEngine.applySettings(patch);
      const nextAudio = soundEngine.getSettings();
      setAudioSettings(nextAudio);
      if (firebaseUidRef.current) {
        scheduleCloudSave({
          ...buildSnapshotRef.current(),
          audioSettings: nextAudio,
          updatedAt: Date.now(),
        });
      }
    },
    [scheduleCloudSave]
  );

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    document.body.dataset.state = gameState;
    simRef.current.gameState = gameState;
  }, [gameState]);

  useEffect(() => {
    simRef.current.appearance = appearance;
    simRef.current.graphicsPreset = graphicsPreset;
    simRef.current.pixelResolutionMode = pixelResolutionMode;
    simRef.current.difficulty = difficulty;
    simRef.current.quickSlots = quickSlots;
    simRef.current.hudSettings = hudSettings;
    simRef.current.isEditingHud = hudEditorOpen;
    try {
      window.localStorage.setItem('pz_character_appearance', JSON.stringify(appearance));
    } catch {
      // ignore quota error
    }
  }, [appearance, graphicsPreset, pixelResolutionMode, difficulty, quickSlots, hudSettings, hudEditorOpen]);

  // Restore saved session & Unified Save V2
  useEffect(() => {
    try {
      const savedSession = window.localStorage.getItem('pz_auth_session');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed?.email) {
          setIsAuthenticated(true);
          setUserEmail(parsed.email);
          if (parsed.displayName) setCharacterName(parsed.displayName);
          const rawSave = window.localStorage.getItem(`pz_save_v2_${parsed.email}`);
          if (rawSave) {
            applySavedSnapshot(JSON.parse(rawSave));
            setHasSavedProgress(true);
          }
        }
      }
    } catch {
      // ignore
    }
  }, [applySavedSnapshot]);

  // Firebase Auth Session Listener, Mobile Google Redirect Completion & Automatic Cloud Firestore Save Hydration
  useEffect(() => {
    void completeFirebaseRedirectSignIn().then((redirRes) => {
      if (redirRes?.ok && redirRes.user) {
        setTitleInitialScreen('main_menu');
      }
    });
    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      if (!fbUser) {
        firebaseUidRef.current = null;
        setFirebaseUid(null);
        setCloudSyncState((prev) => (prev === 'synced' || prev === 'syncing' ? 'idle' : prev));
        return;
      }

      const email = fbUser.email || 'survivor@afterfall.id';
      const displayName = fbUser.displayName || email.split('@')[0] || 'Survivor';
      firebaseUidRef.current = fbUser.uid;
      userEmailRef.current = email;
      characterNameRef.current = displayName;
      setFirebaseUid(fbUser.uid);
      setIsAuthenticated(true);
      setUserEmail(email);
      setCharacterName(displayName);
      setCloudSyncState('syncing');

      try {
        window.localStorage.setItem(
          'pz_auth_session',
          JSON.stringify({
            uid: fbUser.uid,
            email,
            displayName,
            role: email.includes('admin') ? 'super_admin' : 'survivor',
            provider: 'firebase',
          })
        );
      } catch {
        // ignore storage errors
      }

      void (async () => {
        const idToken = await getFirebaseIdToken();
        if (idToken) {
          fetch(getApiUrl('/api/auth/sync'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              uid: fbUser.uid,
              email,
              displayName,
            }),
          }).catch(() => {});
        }

        const cloudRes = await loadPlayerCloudSnapshot(fbUser.uid);
        let localUpdatedAt = 0;
        let localSnapshot: Record<string, unknown> | null = null;
        try {
          const rawLocal = window.localStorage.getItem(`pz_save_v2_${email}`);
          if (rawLocal) {
            localSnapshot = JSON.parse(rawLocal) as Record<string, unknown>;
            localUpdatedAt = Number(localSnapshot.updatedAt || 0);
          }
        } catch {
          // ignore
        }

        if (cloudRes.found && cloudRes.snapshot) {
          const cloudUpdatedAt = Number(cloudRes.snapshot.updatedAt || 0);
          if (cloudUpdatedAt >= localUpdatedAt) {
            applySavedSnapshot(cloudRes.snapshot, { forceCloudAppearance: true });
            try {
              window.localStorage.setItem(`pz_save_v2_${email}`, JSON.stringify(cloudRes.snapshot));
            } catch {
              // ignore
            }
            setHasSavedProgress(true);
            setCloudSyncState('synced');
            handleHudTick();
          } else if (localSnapshot) {
            const up = await savePlayerCloudSnapshot({
              uid: fbUser.uid,
              email,
              displayName,
              snapshot: localSnapshot,
            });
            setCloudSyncState(up.ok ? 'synced' : 'local_fallback');
          } else {
            setCloudSyncState('synced');
          }
        } else if (cloudRes.error) {
          setCloudSyncState('local_fallback');
        } else {
          // First-time Firebase user: upload initial snapshot to Firestore
          const initialSnap = localSnapshot || buildSnapshotRef.current();
          const up = await savePlayerCloudSnapshot({
            uid: fbUser.uid,
            email,
            displayName,
            snapshot: initialSnap,
          });
          setCloudSyncState(up.ok ? 'synced' : 'local_fallback');
        }
      })();
    });

    return () => unsubscribe();
  }, [applySavedSnapshot, handleHudTick]);

  // Hydrate Co-op Shared Base Locker from Cloud Firestore when signed in to Firebase
  useEffect(() => {
    if (!firebaseUid || !activeRoomCode) return;
    let cancelled = false;
    void loadCoopSharedStorageFromCloud(activeRoomCode).then((cloudLocker) => {
      if (cancelled || !cloudLocker || cloudLocker.items.length === 0) return;
      const sim = simRef.current;
      if (sim.sharedStorage.items.length <= 3) {
        sim.sharedStorage = {
          id: 'shared_coop_storage',
          name: 'Shared Base Locker',
          scope: 'shared',
          maxWeightKg: cloudLocker.maxWeightKg || 200,
          items: cloudLocker.items as InventoryItemInstance[],
        };
        handleHudTick();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseUid, activeRoomCode, handleHudTick]);

  // Bootstrap from Server / PostgreSQL
  useEffect(() => {
    let mounted = true;
    async function bootstrapWorld() {
      try {
        const res = await fetch(getApiUrl('/api/bootstrap'));
        if (!res.ok || !mounted) return;
        const data = await res.json();
        if (Array.isArray(data.servers)) {
          setWsRooms(data.servers);
        }
        // Only hydrate server-side character/save when an authenticated online session is active.
        // Offline profiles & fresh single-player sessions remain strictly isolated in localStorage v3.
        let hasOnlineAuth = Boolean(firebaseUidRef.current);
        if (!hasOnlineAuth) {
          try {
            const rawAuth = window.localStorage.getItem('pz_auth_session');
            if (rawAuth) {
              const parsed = JSON.parse(rawAuth) as { email?: string };
              if (parsed?.email && parsed.email !== 'offline_local') {
                hasOnlineAuth = true;
              }
            }
          } catch {
            hasOnlineAuth = false;
          }
        }
        if (hasOnlineAuth) {
          if (data.savedCharacter?.character) {
            setCharacterId(String(data.savedCharacter.character.id || 'default-char-id'));
            setCharacterName(data.savedCharacter.character.name || 'Raka Pratama');
            setProfession(data.savedCharacter.character.profession || 'Mekanik Bengkel');
            setHasSavedProgress(true);
          }
          if (data.savedExtended) {
            applySavedSnapshot(data.savedExtended);
            setHasSavedProgress(true);
          }
        }
        if (data.world) {
          setWorldId(String(data.world.id || 'default-world-id'));
          setLastWorldName(data.world.name || 'Wanasurya Sector');
        }
        if (data.announcement) setAnnouncement(data.announcement);
      } catch {
        // local simulation fallback
      }
    }
    bootstrapWorld();
    return () => {
      mounted = false;
    };
  }, [applySavedSnapshot]);

  const handleHudTickRef = useRef(handleHudTick);
  useEffect(() => {
    handleHudTickRef.current = handleHudTick;
  }, [handleHudTick]);

  const shirtColorRef = useRef(appearance.shirtColor);
  useEffect(() => {
    shirtColorRef.current = appearance.shirtColor;
  }, [appearance.shirtColor]);

  const appearanceRef = useRef(appearance);
  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  const professionRef = useRef(profession);
  useEffect(() => {
    professionRef.current = profession;
  }, [profession]);

  const controlSettingsRef = useRef(controlSettings);
  useEffect(() => {
    controlSettingsRef.current = controlSettings;
  }, [controlSettings]);

  useEffect(() => {
    mpPartyRef.current = mpParty;
  }, [mpParty]);

  useEffect(() => {
    activeRoomCodeRef.current = activeRoomCode;
  }, [activeRoomCode]);

  useEffect(() => {
    if (mpPendingInvites.length === 0) return;
    const t = window.setInterval(() => {
      const nowMs = Date.now();
      setMpInviteCountdownTick(nowMs);
      setMpPendingInvites((prev) => prev.filter((inv) => nowMs <= inv.expiresAt + 1500));
    }, 1000);
    return () => window.clearInterval(t);
  }, [mpPendingInvites.length]);

  const sendMpWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const buildMpIdentifyPayload = useCallback(() => {
    const sim = simRef.current;
    const wep =
      sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
        ?.itemCode || 'parang_baja';
    const hasArm = sim.inventory.some(
      (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
    );
    const hasHelm = sim.inventory.some(
      (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
    );
    const hasPack = sim.inventory.some(
      (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
    );
    const pid = getOrCreateLocalMpPlayerId(firebaseUidRef.current);
    mpPlayerIdRef.current = pid;
    return {
      type: 'mp:identify',
      playerId: pid,
      username: characterNameRef.current || 'Survivor',
      survivorName: characterNameRef.current || 'Survivor',
      profession: professionRef.current,
      level: sim.progression?.level || 1,
      appearance: appearanceRef.current,
      equippedWeaponCode: wep,
      hasArmor: hasArm,
      hasHelmet: hasHelm,
      hasBackpack: hasPack,
    };
  }, []);

  const buildSelfCloudProfile = useCallback((): CloudMpSelfProfile => {
    const base = buildMpIdentifyPayload();
    return {
      playerId: String(firebaseUidRef.current || base.playerId),
      username: base.username,
      survivorName: base.survivorName,
      profession: base.profession,
      level: base.level,
      appearance: base.appearance,
      equippedWeaponCode: base.equippedWeaponCode,
      hasArmor: base.hasArmor,
      hasHelmet: base.hasHelmet,
      hasBackpack: base.hasBackpack,
    };
  }, [buildMpIdentifyPayload]);

  const launchMpMatchSession = useCallback(
    (sess: MpMatchSession, nextParty?: MpPartyState | null, activeWsSocket?: WebSocket | null) => {
      const sim = simRef.current;
      const modeDef = getMpGameMode(sess.modeId);
      const mapDef = getMpMap(sess.mapId);
      const selfId = String(firebaseUidRef.current || mpPlayerIdRef.current);
      const myPart =
        sess.participants.find((p) => p.playerId === selfId || p.playerId === mpPlayerIdRef.current) ||
        sess.participants[0];
      const mods = getWorldGameplayModifiers(DEFAULT_WORLD_CONFIG);
      const freshBuildings = generateInitialBuildings();
      const freshContainers = applyLootFrequencyToContainers(
        generateInitialContainers(),
        DEFAULT_WORLD_CONFIG.lootFrequency
      );
      sim.buildings = freshBuildings;
      sim.containers = freshContainers;
      sim.vehicles = generateInitialVehicles();
      sim.resourceNodes = generateWorldResourceNodes(freshBuildings);
      const stream = syncActiveWorldChunks({
        worldSeed: sess.seed,
        playerX: myPart.spawnX,
        playerZ: myPart.spawnZ,
        loadedChunkKeys: [],
        chunkDeltas: {},
        buildings: freshBuildings,
        resourceNodes: sim.resourceNodes,
        containers: freshContainers,
        chunkProps: [],
        boundMin: mods.boundMin,
        boundMax: mods.boundMax,
        lootQtyMult: mods.lootQtyMult,
      });
      sim.loadedChunkKeys = stream.loadedChunkKeys;
      sim.resourceNodes = stream.resourceNodes;
      sim.containers = stream.containers;
      sim.chunkProps = stream.chunkProps;
      sim.worldSeed = sess.seed;
      sim.gameMode = sess.modeId === 'horde_mode' ? 'horde' : 'survival';
      setGameMode(sim.gameMode);
      sim.playerX = myPart.spawnX;
      sim.playerZ = myPart.spawnZ;
      sim.currentLocationId = mapDef.locationId;
      sim.currentLocationName = mapDef.name;
      sim.visitedLocations = [mapDef.locationId];
      sim.dayCount = 1;
      sim.timeOfDay = 8.5;
      sim.weather = sess.mapId === 'dark_forest' ? 'Kabut' : 'Cerah';
      sim.zombies = [];
      sim.outbreakState = createInitialOutbreakState(
        sess.prepSeconds,
        sess.warningLeadSeconds,
        myPart.spawnX,
        myPart.spawnZ
      );
      sim.npcs = createExpandedNPCs();
      sim.quests = createInitialQuests();
      sim.dynamicEvents = createInitialWorldEvents();
      sim.remotePlayers = {};
      sim.deathDropMarkers = [];
      sim.squadWiped = false;
      sim.attributes = {
        health: 100,
        hunger: 94,
        thirst: 95,
        fatigue: 6,
        stamina: 100,
        stress: 4,
        panic: 0,
        bodyTemp: 36.8,
        infection: 0,
        pain: 0,
        bleeding: false,
        isSakit: false,
        rainExposureSeconds: 0,
      };
      sim.inventory = generateInitialInventory();
      sim.vitalLifecycle = createInitialVitalLifecycle(sim.difficulty);
      sim.cameraZoom = clamp(controlSettingsRef.current.defaultCameraZoom || 1.18, 0.62, 2.85);

      activeRoomCodeRef.current = sess.roomId;
      setActiveRoomCode(sess.roomCode);
      setConnectedServerId(sess.roomId);
      setActiveServerName(`${mapDef.name} · ${modeDef.name}`);
      if (nextParty) setMpParty(nextParty);

      const hasArm = sim.inventory.some(
        (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
      );
      const hasHelm = sim.inventory.some(
        (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
      );
      const hasPack = sim.inventory.some(
        (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
      );
      const sock = activeWsSocket || wsRef.current;
      if (sock && sock.readyState === WebSocket.OPEN) {
        sock.send(
          JSON.stringify({
            type: 'player:join',
            username: characterNameRef.current || myPart.username,
            roomId: sess.roomId,
            roomCode: sess.roomCode,
            x: myPart.spawnX,
            z: myPart.spawnZ,
            shirtColor: appearanceRef.current.shirtColor,
            appearance: appearanceRef.current,
            hasArmor: hasArm,
            hasHelmet: hasHelm,
            hasBackpack: hasPack,
            partyRole: myPart.role,
          })
        );
      }

      setMpLobbyOpen(false);
      setShowSplash(false);
      setLoadingProgress(100);
      setGameState('playing');
      pushToast(sim, `Sektor ${mapDef.name} siap. Zona Tenang (${sess.prepSeconds}s sebelum wabah)!`, 'success');
      handleHudTickRef.current();
    },
    []
  );

  const openMultiplayerLobby = useCallback(() => {
    setMpStartError(null);
    setMpLobbyNotice(null);
    setActiveModal('none');
    setShopModalOpen(false);
    setLevelSelectOpen(false);
    setSquadLobbyOpen(false);
    setMpLobbyOpen(true);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      mpTransportModeRef.current = 'ws';
      setMpTransportMode('ws');
      sendMpWs(buildMpIdentifyPayload());
      sendMpWs({
        type: 'mp:lobby_enter',
        playerId: mpPlayerIdRef.current,
        username: characterNameRef.current || 'Survivor',
      });
    } else if (firebaseUidRef.current && auth.currentUser) {
      mpTransportModeRef.current = 'firestore';
      setMpTransportMode('firestore');
      if (!mpPartyRef.current) {
        void createCloudMpParty(buildSelfCloudProfile())
          .then((created) => {
            if (created) {
              setMpParty(created);
            } else {
              mpTransportModeRef.current = 'local';
              setMpTransportMode('local');
            }
          })
          .catch(() => {
            mpTransportModeRef.current = 'local';
            setMpTransportMode('local');
          });
      }
    } else {
      mpTransportModeRef.current = 'connecting';
      setMpTransportMode('connecting');
    }
  }, [buildMpIdentifyPayload, buildSelfCloudProfile, sendMpWs]);

  // Dual-Transport Watchdog: if WS unavailable on Vercel static deploy, switch out of Connecting cleanly
  useEffect(() => {
    if (!mpLobbyOpen) return;
    if (wsConnected) {
      mpTransportModeRef.current = 'ws';
      setMpTransportMode('ws');
      return;
    }
    const timer = window.setTimeout(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
      if (firebaseUidRef.current && auth.currentUser) {
        mpTransportModeRef.current = 'firestore';
        setMpTransportMode('firestore');
        if (!mpPartyRef.current) {
          void createCloudMpParty(buildSelfCloudProfile())
            .then((created) => {
              if (created) setMpParty(created);
              else {
                mpTransportModeRef.current = 'local';
                setMpTransportMode('local');
              }
            })
            .catch(() => {
              mpTransportModeRef.current = 'local';
              setMpTransportMode('local');
            });
        }
      } else {
        mpTransportModeRef.current = 'local';
        setMpTransportMode('local');
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [mpLobbyOpen, wsConnected, firebaseUid, buildSelfCloudProfile]);

  // Cloud Firestore Lobby & Invites realtime listeners (active whenever WS is unavailable)
  useEffect(() => {
    if (wsConnected || !firebaseUid || !auth.currentUser) return;
    const unsubSocial = subscribeCloudMpFriendsAndInvites(firebaseUid, {
      onFriends: setMpFriends,
      onInvites: setMpPendingInvites,
    });
    return unsubSocial;
  }, [wsConnected, firebaseUid]);

  useEffect(() => {
    if (mpTransportMode !== 'firestore' || !mpParty?.code || !firebaseUid) return;
    return subscribeCloudMpParty(mpParty.code, firebaseUid, {
      onParty: (nextParty) => {
        if (nextParty) setMpParty(nextParty);
      },
      onMatchSpawn: (sess, nextParty) => {
        launchMpMatchSession(sess, nextParty, null);
      },
      onKicked: () => {
        setMpParty(null);
        setMpLobbyOpen(false);
        pushToast(simRef.current, 'Kamu dikeluarkan dari lobby.', 'warning');
      },
    });
  }, [mpTransportMode, mpParty?.code, firebaseUid, launchMpMatchSession]);

  // In-game Cloud Firestore remote player positions when using Firestore MP party
  useEffect(() => {
    if (gameState !== 'playing' || mpTransportMode !== 'firestore' || !activeRoomCode || !firebaseUid) {
      return;
    }
    return subscribeSquadInGamePositions(activeRoomCode, firebaseUid, (remotes) => {
      simRef.current.remotePlayers = {
        ...simRef.current.remotePlayers,
        ...remotes,
      };
    });
  }, [gameState, mpTransportMode, activeRoomCode, firebaseUid]);

  // Stable Persistent WebSocket Co-op & Lobby Connection (auto-reconnect on drop)
  useEffect(() => {
    const wsUrl = getWsUrl();
    let socket: WebSocket | null = null;
    let disposed = false;
    let reconnectTimer: number | null = null;
    let reconnectDelay = 600;

    const connect = () => {
      if (disposed) return;
      try {
        socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          if (disposed) {
            socket?.close();
            return;
          }
          reconnectDelay = 600;
          setWsConnected(true);
          mpTransportModeRef.current = 'ws';
          setMpTransportMode('ws');
          socket?.send(JSON.stringify(buildMpIdentifyPayload()));
          if (activeRoomCodeRef.current) {
            const sim = simRef.current;
            const myRole = mpPartyRef.current?.members.find(
              (m) => m.playerId === mpPlayerIdRef.current
            )?.role;
            socket?.send(
              JSON.stringify({
                type: 'player:join',
                username: characterNameRef.current,
                roomId: activeRoomCodeRef.current,
                roomCode: activeRoomCodeRef.current,
                x: sim.playerX,
                z: sim.playerZ,
                shirtColor: shirtColorRef.current,
                appearance: appearanceRef.current,
                partyRole: myRole,
              })
            );
          }
        };

        socket.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            const sim = simRef.current;
            if (msg.type === 'rooms:updated' && Array.isArray(msg.rooms)) {
              setWsRooms(msg.rooms);
            } else if ((msg.type === 'world:init' || msg.type === 'server:joined') && Array.isArray(msg.players)) {
              if (Array.isArray(msg.rooms)) {
                setWsRooms(msg.rooms);
              }
              const map: Record<string, RemotePlayerState> = {};
              for (const p of msg.players) {
                if (p.id !== msg.selfId) map[p.id] = p;
              }
              sim.remotePlayers = map;
              if (msg.sharedStorage && Array.isArray(msg.sharedStorage.items)) {
                sim.sharedStorage = {
                  id: 'shared_coop_storage',
                  name: 'Shared Base Locker',
                  scope: 'shared',
                  maxWeightKg: msg.sharedStorage.maxWeightKg || 200,
                  items: msg.sharedStorage.items,
                };
              }
              if (msg.announcement) setAnnouncement(msg.announcement);
            } else if (msg.type === 'mp:state_sync') {
              if (msg.party !== undefined) setMpParty(msg.party);
              if (msg.friends) setMpFriends(msg.friends);
              if (Array.isArray(msg.pendingInvites)) setMpPendingInvites(msg.pendingInvites);
            } else if (msg.type === 'mp:party_updated') {
              setMpParty(msg.party || null);
              setMpStartError(null);
              if (msg.reason) setMpLobbyNotice(String(msg.reason));
            } else if (msg.type === 'mp:friends_updated' && msg.friends) {
              setMpFriends(msg.friends);
            } else if (msg.type === 'mp:friends_search_result' && Array.isArray(msg.results)) {
              setMpSearchResults(msg.results);
            } else if (msg.type === 'mp:invite_received' && msg.invitation) {
              const inv = msg.invitation as MpPartyInvitation;
              setMpPendingInvites((prev) => [inv, ...prev.filter((p) => p.id !== inv.id)]);
              soundEngine.playButtonClick();
            } else if (msg.type === 'mp:invite_updated' && msg.invitation) {
              const inv = msg.invitation as MpPartyInvitation;
              if (inv.senderId === mpPlayerIdRef.current) {
                setMpSentInviteStatus((prev) => ({ ...prev, [inv.receiverId]: inv.status }));
              }
              if (inv.status !== 'pending') {
                setMpPendingInvites((prev) => prev.filter((p) => p.id !== inv.id));
              }
            } else if (msg.type === 'mp:invite_result' && msg.ok === false) {
              if (msg.receiverId) {
                setMpSentInviteStatus((prev) => {
                  const next = { ...prev };
                  delete next[String(msg.receiverId)];
                  return next;
                });
              }
              if (msg.message) setMpLobbyNotice(String(msg.message));
            } else if (msg.type === 'mp:host_migrated') {
              if (msg.party) setMpParty(msg.party);
              setMpLobbyNotice('Host sebelumnya keluar. Host Lobby berpindah otomatis.');
            } else if (msg.type === 'mp:kicked') {
              setMpParty(null);
              setMpLobbyOpen(false);
              pushToast(sim, String(msg.message || 'Kamu dikeluarkan dari lobby.'), 'warning');
            } else if (msg.type === 'mp:error' && msg.message) {
              setMpLobbyNotice(String(msg.message));
              if (msg.inviteId) {
                setMpPendingInvites((prev) => prev.filter((p) => p.id !== msg.inviteId));
              }
            } else if (msg.type === 'mp:match_start_error') {
              if (msg.party) setMpParty(msg.party);
              setMpStartError({
                message: String(msg.message || 'Gagal memulai pertandingan.'),
                retryable: Boolean(msg.retryable),
              });
            } else if (msg.type === 'mp:match_loading' && msg.matchSession) {
              const sess = msg.matchSession as MpMatchSession;
              const modeDef = getMpGameMode(sess.modeId);
              const mapDef = getMpMap(sess.mapId);
              setMpStartError(null);
              if (msg.party) setMpParty(msg.party);
              setLoadingProgress(58);
              setLoadingStage(`Memasuki ${mapDef.name}`);
              setLoadingDetail(
                `${modeDef.name} · ${sess.participants.length} Survivor Sinkron · Mempersiapkan Sektor...`
              );
              setGameState('loading');
            } else if (msg.type === 'mp:match_spawn' && msg.matchSession) {
              launchMpMatchSession(msg.matchSession as MpMatchSession, msg.party || null, socket);
            } else if (msg.type === 'outbreak:synced' && msg.outbreakState) {
              sim.outbreakState = msg.outbreakState;
            } else if (msg.type === 'player:joined' && msg.player) {
              sim.remotePlayers[msg.player.id] = msg.player;
            } else if (msg.type === 'player:moved' && msg.id) {
              const existing = sim.remotePlayers[msg.id];
              sim.remotePlayers[msg.id] = {
                id: msg.id,
                username: msg.username || existing?.username || 'Survivor',
                x: msg.x,
                z: msg.z,
                rotation: msg.rotation || 0,
                animState: msg.animState || 'Idle',
                health: msg.health ?? 100,
                equippedItemCode: msg.equippedItemCode || 'parang_baja',
                shirtColor: msg.shirtColor || existing?.shirtColor || '#1e3a8a',
                appearance: msg.appearance || existing?.appearance,
                hasArmor: typeof msg.hasArmor === 'boolean' ? msg.hasArmor : existing?.hasArmor,
                hasHelmet: typeof msg.hasHelmet === 'boolean' ? msg.hasHelmet : existing?.hasHelmet,
                hasBackpack: typeof msg.hasBackpack === 'boolean' ? msg.hasBackpack : existing?.hasBackpack,
                partyRole: msg.partyRole || existing?.partyRole,
                vitalStatus: msg.vitalStatus || 'alive',
                bleedoutSeconds: msg.bleedoutSeconds || 0,
              };
          } else if (msg.type === 'player:downed' && msg.id) {
            if (sim.remotePlayers[msg.id]) {
              sim.remotePlayers[msg.id].vitalStatus = 'downed';
              sim.remotePlayers[msg.id].bleedoutSeconds = msg.bleedoutSeconds || 30;
            }
            pushToast(sim, `${msg.username || 'Teammate'} Down: Revive!`, 'critical');
          } else if (msg.type === 'player:revived') {
            if (msg.targetPlayerId && sim.remotePlayers[msg.targetPlayerId]) {
              sim.remotePlayers[msg.targetPlayerId].vitalStatus = 'alive';
              sim.remotePlayers[msg.targetPlayerId].health = msg.health || 45;
            } else if (sim.vitalLifecycle.status === 'downed') {
              sim.vitalLifecycle.status = 'alive';
              sim.vitalLifecycle.bleedoutSeconds = 0;
              sim.attributes.health = msg.health || 45;
              sim.attributes.bleeding = false;
              pushToast(sim, `Revived by ${msg.reviverName || 'Teammate'}`, 'success');
            }
          } else if (msg.type === 'squad:wiped') {
            sim.squadWiped = true;
            pushToast(sim, 'All Survivors Down', 'critical');
          } else if (msg.type === 'squad:respawned') {
            sim.squadWiped = false;
            sim.vitalLifecycle.status = 'alive';
            sim.vitalLifecycle.bleedoutSeconds = 0;
            sim.attributes.health = 70;
            sim.attributes.bleeding = false;
            sim.playerX = msg.spawnX ?? -14;
            sim.playerZ = msg.spawnZ ?? -6.8;
            setGameState('playing');
            pushToast(sim, 'Squad Respawned at Base', 'info');
          } else if (msg.type === 'player:left' && msg.id) {
            delete sim.remotePlayers[msg.id];
          } else if (msg.type === 'container:item_removed' && msg.containerId) {
            const targetId = msg.itemInstanceId || msg.itemId;
            const container = sim.containers.find((c) => c.id === msg.containerId);
            if (container && targetId) {
              container.items = container.items.filter((i) => i.id !== targetId);
            }
          } else if (msg.type === 'storage:updated' && msg.sharedStorage) {
            sim.sharedStorage = {
              id: 'shared_coop_storage',
              name: 'Shared Base Locker',
              scope: 'shared',
              maxWeightKg: msg.sharedStorage.maxWeightKg || 200,
              items: msg.sharedStorage.items || [],
            };
            if (firebaseUidRef.current && activeRoomCodeRef.current) {
              void saveCoopSharedStorageToCloud(
                activeRoomCodeRef.current,
                {
                  maxWeightKg: sim.sharedStorage.maxWeightKg,
                  items: sim.sharedStorage.items,
                },
                characterNameRef.current
              );
            }
          } else if (msg.type === 'storage:withdrawn' && msg.itemCode) {
            const def = INDONESIAN_ITEMS[msg.itemCode];
            sim.inventory.push({
              id: `sh_take_${Date.now()}`,
              itemCode: msg.itemCode,
              quantity: msg.quantity || 1,
              slotIndex: sim.inventory.length,
              durability: msg.durability || 100,
              isEquipped: false,
            });
            pushToast(sim, `Took ${msg.quantity || 1}x ${def?.name.split(' ')[0] || msg.itemCode}`, 'info');
          } else if (msg.type === 'storage:rejected' && msg.reason) {
            pushToast(sim, msg.reason, 'warning');
          } else if (msg.type === 'zombie:updated' && msg.zombieId) {
            const z = sim.zombies.find((zm) => zm.id === msg.zombieId);
            if (z) {
              z.health = msg.health;
              if (msg.state) z.state = msg.state;
            }
          } else if (msg.type === 'building:updated' && msg.buildingId) {
            const b = sim.buildings.find((bl) => bl.id === msg.buildingId);
            const st = msg.buildingState || msg;
            if (b && st) {
              if (typeof st.level === 'number') b.level = st.level;
              if (st.materialTier) b.materialTier = st.materialTier;
              if (typeof st.health === 'number') b.health = st.health;
              if (typeof st.maxHealth === 'number') b.maxHealth = st.maxHealth;
              if (st.rooms) b.rooms = st.rooms;
              if (st.parts) b.parts = st.parts;
            }
          } else if (msg.type === 'structure:created' && msg.structure) {
            if (!sim.structures.some((s) => s.id === msg.structure.id)) {
              sim.structures.push(msg.structure);
            }
          } else if (msg.type === 'room:created' && msg.roomCode) {
            const newCode = String(msg.roomCode).toUpperCase();
            activeRoomCodeRef.current = newCode;
            setActiveRoomCode(newCode);
            if (msg.roomId) setConnectedServerId(String(msg.roomId));
            if (msg.roomName) setActiveServerName(msg.roomName);
            if (msg.sharedStorage) {
              sim.sharedStorage = {
                id: 'shared_coop_storage',
                name: 'Shared Base Locker',
                scope: 'shared',
                maxWeightKg: msg.sharedStorage.maxWeightKg || 200,
                items: msg.sharedStorage.items || [],
              };
            }
          } else if (msg.type === 'activity:broadcast') {
            const text = msg.text || msg.entry?.text;
            if (text) pushToast(sim, text, 'info');
          } else if (msg.type === 'chat:message' && msg.sender && msg.text) {
            const time = msg.timestamp || '08:30';
            setChatMessages((prev) => [...prev.slice(-30), { sender: msg.sender, text: msg.text, time }]);
          } else if (msg.type === 'world:synced') {
            if (typeof msg.timeOfDay === 'number') {
              const drift = Math.abs(sim.timeOfDay - msg.timeOfDay);
              if (drift > 0.25) sim.timeOfDay = msg.timeOfDay;
            }
            if (typeof msg.dayCount === 'number' && msg.dayCount > sim.dayCount) {
              sim.dayCount = msg.dayCount;
            }
            if (typeof msg.weather === 'string' && msg.weather !== sim.weather) {
              sim.weather = msg.weather as SimulationSharedState['weather'];
            }
            if (Array.isArray(msg.zombies)) {
              for (const rz of msg.zombies as Array<Record<string, unknown>>) {
                const zId = String(rz.id || '');
                if (!zId) continue;
                const localZ = sim.zombies.find((z) => z.id === zId);
                if (localZ) {
                  localZ.health = Math.min(localZ.health, Number(rz.health) || localZ.health);
                  localZ.x = localZ.x + ((Number(rz.x) || localZ.x) - localZ.x) * 0.45;
                  localZ.z = localZ.z + ((Number(rz.z) || localZ.z) - localZ.z) * 0.45;
                  if (rz.state === 'Dead') localZ.state = 'Dead';
                }
              }
            }
          } else if (msg.type === 'world:ping' && msg.id) {
            const marker = {
              id: String(msg.id),
              senderName: String(msg.senderName || 'Squad'),
              kind: (msg.kind || 'rally') as TacticalPingKind,
              label: String(msg.label || 'Ping'),
              x: Number(msg.x) || 0,
              z: Number(msg.z) || 0,
              createdAt: Number(msg.createdAt) || Date.now(),
              durationMs: Number(msg.durationMs) || 12000,
            };
            sim.worldPings = [
              ...(sim.worldPings || []).filter((p) => p.id !== marker.id).slice(-6),
              marker,
            ];
            pushToast(sim, `[PING] ${marker.senderName}: ${marker.label}`, 'info');
          } else if (msg.type === 'system:announcement' && msg.text) {
            setAnnouncement(msg.text);
          }
          handleHudTickRef.current();
        } catch {
          // ignore malformed packet
        }
        };

        socket.onclose = () => {
          setWsConnected(false);
          if (!disposed) {
            reconnectTimer = window.setTimeout(() => {
              reconnectDelay = Math.min(5000, Math.round(reconnectDelay * 1.5));
              connect();
            }, reconnectDelay);
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [buildMpIdentifyPayload, launchMpMatchSession]);

  // Keep server identity & appearance synchronized when user customizes character
  useEffect(() => {
    if (!wsConnected) return;
    sendMpWs(buildMpIdentifyPayload());
  }, [wsConnected, characterName, profession, appearance, firebaseUid, buildMpIdentifyPayload, sendMpWs]);

  // Join selected Co-op room cleanly without reconnecting WebSocket
  useEffect(() => {
    if (!wsConnected || !activeRoomCode || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    const sim = simRef.current;
    const myRole = mpPartyRef.current?.members.find(
      (m) => m.playerId === mpPlayerIdRef.current
    )?.role;
    wsRef.current.send(
      JSON.stringify({
        type: 'player:join',
        username: characterName,
        roomId: activeRoomCode,
        roomCode: activeRoomCode,
        x: sim.playerX,
        z: sim.playerZ,
        shirtColor: appearance.shirtColor,
        appearance,
        partyRole: myRole,
      })
    );
  }, [wsConnected, activeRoomCode, characterName, appearance]);

  // Quick Hotbar Consume
  const handleUseItem = useCallback(
    (item: InventoryItemInstance) => {
      const def = INDONESIAN_ITEMS[item.itemCode];
      if (!def?.consumableEffects) return;
      const sim = simRef.current;
      const res = consumeItemEffects(sim.attributes, item.itemCode);
      if (!res.consumed) return;
      sim.animState =
        def.category === 'Medical'
          ? 'Healing'
          : def.category === 'Drink'
          ? 'Drinking'
          : 'Eating';
      const healMult = sim.perkModifiers?.healingPowerMult || 1.0;
      if (healMult > 1 && res.updated.health > sim.attributes.health) {
        const bonusHp = (res.updated.health - sim.attributes.health) * (healMult - 1);
        res.updated.health = clamp(res.updated.health + bonusHp, 0, 100);
      }
      sim.attributes = res.updated;
      const prevBuffLen = (sim.activeFoodBuffs || []).length;
      sim.activeFoodBuffs = applyOrRefreshFoodBuff(sim.activeFoodBuffs || [], item.itemCode);
      const buffAdded = sim.activeFoodBuffs.length > prevBuffLen || Boolean(sim.activeFoodBuffs.find((b) => b.remainingSeconds >= b.maxSeconds - 1));
      soundEngine.playEatOrHeal();

      if (def.category === 'Medical') {
        triggerCharacterSkillGain(sim, 'FirstAid', 0.25, def.name);
        pushToast(sim, `Used ${def.name.split(' ')[0]}`, 'success');
      } else {
        triggerCharacterSkillGain(sim, 'Cooking', 0.15, def.name);
        pushToast(
          sim,
          buffAdded ? `Consumed ${def.name} (+Buff Aktif!)` : `Consumed ${def.name.split(' ')[0]}`,
          buffAdded ? 'success' : 'info'
        );
      }
      triggerQuestAction(sim, 'use_item', item.itemCode, 1);

      sim.inventory = sim.inventory
        .map((slot) => (slot.id === item.id ? { ...slot, quantity: slot.quantity - 1 } : slot))
        .filter((slot) => slot.quantity > 0);
      emitTutorialAction('used_or_equipped_item');
      emitTutorialAction('used_consumable');
      persistLocalSave();
      handleHudTick();
    },
    [emitTutorialAction, handleHudTick, persistLocalSave]
  );

  const handleEquipItem = useCallback(
    (item: InventoryItemInstance) => {
      const sim = simRef.current;
      sim.animState = 'Weapon switching';
      const def = INDONESIAN_ITEMS[item.itemCode];
      const targetSlot: EquipmentSlotType =
        def?.equipmentStats?.slot ||
        item.equippedSlot ||
        (def?.weaponStats?.type === 'ranged' ? 'secondary_weapon' : 'main_weapon');

      const isWeaponEquip = Boolean(def?.weaponStats);
      sim.inventory = sim.inventory.map((slot) => {
        if (slot.id === item.id) {
          return { ...slot, isEquipped: true, equippedSlot: targetSlot };
        }
        const slotDef = INDONESIAN_ITEMS[slot.itemCode];
        const existingSlotType: EquipmentSlotType =
          slot.equippedSlot ||
          slotDef?.equipmentStats?.slot ||
          (slotDef?.weaponStats?.type === 'ranged' ? 'secondary_weapon' : 'main_weapon');
        if (
          slot.isEquipped &&
          (existingSlotType === targetSlot || (isWeaponEquip && Boolean(slotDef?.weaponStats)))
        ) {
          return { ...slot, isEquipped: false };
        }
        return slot;
      });
      sim.attributes.defense = calculateEquipmentBonuses(sim.inventory).defense;
      soundEngine.playInventoryClick();
      if (def) pushToast(sim, `Equipped ${def.name.split(' ')[0]}`, 'info');
      emitTutorialAction('used_or_equipped_item');
      handleHudTick();
    },
    [emitTutorialAction, handleHudTick]
  );

  const handleEquipNextWeapon = useCallback(() => {
    const weapons = simRef.current.inventory.filter((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
    if (weapons.length <= 1) return;
    const currentIdx = weapons.findIndex((w) => w.isEquipped);
    handleEquipItem(weapons[(currentIdx + 1) % weapons.length]);
  }, [handleEquipItem]);

  const handleQuickUseHotbarItem = useCallback(
    (category: 'Food' | 'Medical') => {
      const sim = simRef.current;
      if (category === 'Food') {
        const preferDrink = (sim.attributes.thirst ?? 100) < (sim.attributes.hunger ?? 100);
        const drinkCand = sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Drink');
        const foodCand = sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Food');
        const candidate = preferDrink ? (drinkCand || foodCand) : (foodCand || drinkCand);
        if (candidate) handleUseItem(candidate);
        return;
      }
      const medCand = sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Medical');
      if (medCand) handleUseItem(medCand);
    },
    [handleUseItem]
  );

  const handleAssignQuickSlot = useCallback(
    (slotIndex: number, itemCode: string | null) => {
      setQuickSlots((prev) => {
        const next = prev.map((s) => {
          if (s.slotIndex === slotIndex) return { ...s, itemCode };
          if (itemCode && s.itemCode === itemCode) return { ...s, itemCode: null };
          return s;
        });
        simRef.current.quickSlots = next;
        try {
          window.localStorage.setItem('pz_quick_slots', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      emitTutorialAction('assigned_quick_slot');
      persistLocalSave();
      handleHudTick();
    },
    [emitTutorialAction, handleHudTick, persistLocalSave]
  );

  const handleActivateQuickSlot = useCallback(
    (slotIndex: number) => {
      const binding = quickSlots.find((s) => s.slotIndex === slotIndex);
      if (!binding?.itemCode) {
        pushToast(simRef.current, `Slot ${slotIndex + 1} Empty`, 'info');
        return;
      }
      const def = INDONESIAN_ITEMS[binding.itemCode];
      const invItem = simRef.current.inventory.find(
        (i) => i.itemCode === binding.itemCode && i.quantity > 0
      );
      if (!invItem) {
        soundEngine.playButtonClick();
        pushToast(simRef.current, `Out of ${def?.name.split(' ')[0] || binding.itemCode}`, 'warning');
        return;
      }
      const now = Date.now();
      const cds = simRef.current.quickSlotCooldowns || {};
      if ((cds[slotIndex] || 0) > now) {
        return;
      }
      simRef.current.quickSlotCooldowns = { ...cds, [slotIndex]: now + 700 };
      emitTutorialAction('activated_quick_slot');
      if (binding.itemCode === 'granat_tangan' || binding.itemCode === 'molotov_rakitan') {
        actionTriggerRef.current.throwItemCode = binding.itemCode;
        handleHudTick();
        return;
      }
      if (def?.weaponStats || def?.equipmentStats) {
        handleEquipItem(invItem);
        return;
      }
      if (def?.consumableEffects) {
        handleUseItem(invItem);
        return;
      }
      pushToast(simRef.current, `${def?.name || binding.itemCode} ready`, 'info');
      handleHudTick();
    },
    [emitTutorialAction, quickSlots, handleEquipItem, handleUseItem, handleHudTick]
  );

  const handleSaveHudSettings = useCallback(
    (next: HudSettings) => {
      setHudSettings(next);
      simRef.current.hudSettings = next;
      try {
        window.localStorage.setItem('pz_hud_settings', JSON.stringify(next));
      } catch {
        // ignore
      }
      setHudEditorOpen(false);
      pushToast(simRef.current, 'Custom HUD Saved', 'success');
      persistLocalSave();
      handleHudTick();
    },
    [handleHudTick, persistLocalSave]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (gameState === 'title') {
        if (e.code === 'Escape' && activeModal !== 'none') {
          e.preventDefault();
          setActiveModal('none');
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (hudEditorOpen) {
          setHudSettings(hudBackupRef.current);
          simRef.current.hudSettings = hudBackupRef.current;
          setHudEditorOpen(false);
          return;
        }
        if (activeModal !== 'none') setActiveModal('none');
        else if (gameState === 'playing') setGameState('paused');
        else if (gameState === 'paused') setGameState('playing');
        return;
      }

      if (gameState !== 'playing' || hudEditorOpen) return;

      if (e.code === 'Tab') {
        e.preventDefault();
        setInventoryInitialTab('loot');
        setActiveModal((prev) => (prev === 'inventory' ? 'none' : 'inventory'));
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        setCraftingInitialTab('crafting');
        setActiveModal((prev) => (prev === 'crafting' ? 'none' : 'crafting'));
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        setCraftingInitialTab('markas_upgrade');
        setActiveModal((prev) => (prev === 'crafting' ? 'none' : 'crafting'));
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setActiveModal((prev) => {
          const next = prev === 'map' ? 'none' : 'map';
          if (next === 'map') emitTutorialAction('opened_map');
          return next;
        });
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        setJournalInitialTab('main');
        setActiveModal((prev) => (prev === 'journal' ? 'none' : 'journal'));
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'npc' ? 'none' : 'npc'));
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        handleEquipNextWeapon();
      } else if (e.code === 'Digit1') {
        handleActivateQuickSlot(0);
      } else if (e.code === 'Digit2') {
        handleActivateQuickSlot(1);
      } else if (e.code === 'Digit3') {
        handleActivateQuickSlot(2);
      } else if (e.code === 'Digit4') {
        handleActivateQuickSlot(3);
      } else if (e.code === 'Digit5') {
        handleActivateQuickSlot(4);
      } else if (e.code === 'Digit6') {
        handleActivateQuickSlot(5);
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        const nextMode = cycleNextPixelResolution(simRef.current.pixelResolutionMode || 'PIXEL_32BIT');
        simRef.current.pixelResolutionMode = nextMode;
        setPixelResolutionMode(nextMode);
        pushToast(simRef.current, `Display: ${getPixelResolutionMeta(nextMode).shortLabel}`, 'info');
        handleHudTick();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, activeModal, hudEditorOpen, handleActivateQuickSlot, handleEquipNextWeapon, handleHudTick]);

  const handleUpdateControlSettings = useCallback(
    (next: Partial<ControlSettings>) => {
      let mergedForCloud: ControlSettings | null = null;
      setControlSettings((prev) => {
        const merged: ControlSettings = { ...prev, ...next };
        if (next.autoAimMode) {
          merged.autoTargetAssist = next.autoAimMode !== 'off';
        } else if (typeof next.autoTargetAssist === 'boolean' && !next.autoAimMode) {
          merged.autoAimMode = next.autoTargetAssist ? 'high' : 'off';
        }
        simRef.current.joystickSensitivity = merged.joystickSensitivity;
        simRef.current.cameraSensitivity = merged.cameraSensitivity ?? 1.0;
        simRef.current.autoTargetAssist = merged.autoTargetAssist;
        simRef.current.autoAimMode = merged.autoAimMode ?? 'high';
        simRef.current.targetLockEnabled = merged.targetLockEnabled ?? true;
        simRef.current.aimSensitivity = merged.aimSensitivity ?? 1.0;
        simRef.current.targetPriority = merged.targetPriority ?? 'facing';
        if (merged.targetLockEnabled === false) {
          simRef.current.lockedTargetZombieId = null;
        }
        if (typeof next.defaultCameraZoom === 'number') {
          simRef.current.cameraZoom = clamp(next.defaultCameraZoom, 0.62, 2.85);
        }
        try {
          window.localStorage.setItem('pz_control_settings', JSON.stringify(merged));
        } catch {
          // ignore
        }
        mergedForCloud = merged;
        return merged;
      });
      if (firebaseUidRef.current) {
        queueMicrotask(() => {
          if (mergedForCloud) {
            scheduleCloudSave({
              ...buildSnapshotRef.current(),
              controlSettings: mergedForCloud,
              updatedAt: Date.now(),
            });
          }
        });
      }
    },
    [scheduleCloudSave]
  );

  // Load saved control, quick-slot & custom HUD settings on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('pz_control_settings');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ControlSettings>;
        handleUpdateControlSettings(parsed);
      }
      const rawQs = window.localStorage.getItem('pz_quick_slots');
      if (rawQs) {
        const parsedQs = JSON.parse(rawQs) as QuickSlotBinding[];
        if (Array.isArray(parsedQs) && parsedQs.length === 6) {
          setQuickSlots(parsedQs);
          simRef.current.quickSlots = parsedQs;
        }
      }
      const rawHud = window.localStorage.getItem('pz_hud_settings');
      if (rawHud) {
        const incomingHud = JSON.parse(rawHud) as Partial<HudSettings>;
        const parsedHud: HudSettings = {
          ...DEFAULT_HUD_SETTINGS,
          ...incomingHud,
          elements: {
            ...(DEFAULT_HUD_SETTINGS.elements || {}),
            ...(incomingHud.elements || {}),
          },
        };
        setHudSettings(parsedHud);
        simRef.current.hudSettings = parsedHud;
      }
      const rawApp = window.localStorage.getItem('pz_character_appearance');
      if (rawApp) {
        const parsedApp = {
          ...CHARACTER_PRESET_SKINS[0].appearance,
          ...(JSON.parse(rawApp) as Partial<CharacterAppearance>),
        };
        setAppearance(parsedApp);
        simRef.current.appearance = parsedApp;
      }
    } catch {
      // ignore
    }
  }, [handleUpdateControlSettings]);

  const yieldToFrame = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

  // Real Multi-Stage Loading Pipeline connected to actual world/environment/audio/player init
  const runRealLoadingSequence = useCallback(
    async (
      stages: {
        loadWorld: () => string;
        prepareEnv: () => string;
        loadPlayer: () => string;
      }
    ) => {
      setActiveModal('none');
      setLoadingProgress(8);
      setLoadingStage('Loading World');
      setLoadingDetail('Reading sector geometry & structures...');
      setGameState('loading');
      await yieldToFrame();

      const worldDetail = stages.loadWorld();
      setLoadingProgress(36);
      setLoadingStage('Preparing Environment');
      setLoadingDetail(worldDetail);
      await yieldToFrame();

      const envDetail = stages.prepareEnv();
      setLoadingProgress(64);
      setLoadingStage('Initializing Audio');
      setLoadingDetail(envDetail);
      await yieldToFrame();

      soundEngine.unlockAudio();
      soundEngine.updateAtmosphere(simRef.current.weather, simRef.current.timeOfDay, 'explore', true);
      setLoadingProgress(84);
      setLoadingStage('Loading Player');
      setLoadingDetail('Syncing equipment, vitals & camera viewport...');
      await yieldToFrame();

      const playerDetail = stages.loadPlayer();
      setLoadingProgress(100);
      setLoadingStage('Ready');
      setLoadingDetail(playerDetail);
      await yieldToFrame();
      await yieldToFrame();

      setGameState('playing');
      handleHudTick();
    },
    [handleHudTick]
  );

  const handleSelectSavedWorld = useCallback(
    (targetWorldId: string) => {
      setWorldLoadError(null);
      const acctKey = userEmail || 'offline_local';
      const loaded = loadWorldSlotSnapshot(acctKey, targetWorldId);
      if (!loaded.ok || !loaded.snapshot) {
        setWorldLoadError(loaded.error || 'Save dunia gagal dimuat.');
        refreshSavedWorlds(acctKey);
        return;
      }
      void runRealLoadingSequence({
        loadWorld: () => {
          const sim = simRef.current;
          sim.activeWorldId = targetWorldId;
          setActiveWorldId(targetWorldId);
          applySavedSnapshot(loaded.snapshot!);
          const mods = getWorldGameplayModifiers(sim.worldConfig);
          const stream = syncActiveWorldChunks({
            worldSeed: sim.worldSeed ?? DEFAULT_WORLD_SEED,
            playerX: sim.playerX,
            playerZ: sim.playerZ,
            loadedChunkKeys: [],
            chunkDeltas: sim.chunkDeltas || {},
            buildings: sim.buildings,
            resourceNodes: sim.resourceNodes || [],
            containers: sim.containers,
            chunkProps: [],
            boundMin: mods.boundMin,
            boundMax: mods.boundMax,
            lootQtyMult: mods.lootQtyMult,
          });
          sim.loadedChunkKeys = stream.loadedChunkKeys;
          sim.resourceNodes = stream.resourceNodes;
          sim.containers = stream.containers;
          sim.chunkProps = stream.chunkProps;
          return `${sim.worldConfig?.worldName || 'World'} · Day ${sim.dayCount} · ${stream.loadedChunkKeys.length} chunks`;
        },
        prepareEnv: () => {
          const sim = simRef.current;
          sim.cameraZoom = clamp(controlSettings.defaultCameraZoom || 1.18, 0.62, 2.85);
          sim.cameraSensitivity = controlSettings.cameraSensitivity ?? 1.0;
          return `${sim.weather} · ${sim.zombies.length} infected · Seed #${sim.worldSeed ?? DEFAULT_WORLD_SEED}`;
        },
        loadPlayer: () => {
          const sim = simRef.current;
          if (sim.attributes.health <= 0 || sim.vitalLifecycle.status === 'dead') {
            sim.attributes.health = DIFFICULTY_CONFIGS[sim.difficulty].respawnHealth;
            sim.vitalLifecycle = createInitialVitalLifecycle(sim.difficulty);
          }
          setLastWorldName(sim.worldConfig?.worldName || 'Wanasurya Sector');
          setTitleInitialScreen('main_menu');
          return `${characterName} siap melanjutkan survival`;
        },
      });
    },
    [applySavedSnapshot, characterName, controlSettings, refreshSavedWorlds, runRealLoadingSequence, userEmail]
  );

  const handleDeleteSavedWorld = useCallback(
    (targetWorldId: string) => {
      const acctKey = userEmail || 'offline_local';
      const remaining = deleteWorldSlot(acctKey, targetWorldId);
      setSavedWorlds(remaining);
      setHasSavedProgress(remaining.some((w) => !w.corrupted));
      if (activeWorldId === targetWorldId) {
        setActiveWorldId(null);
        simRef.current.activeWorldId = undefined;
      }
      setWorldLoadError(null);
    },
    [activeWorldId, userEmail]
  );

  const handleStartConfiguredWorld = useCallback(
    (incomingCfg: WorldConfiguration) => {
      const val = validateWorldConfiguration(incomingCfg);
      if (!val.valid) {
        setWorldLoadError(val.errors.join(' '));
        return;
      }
      const cfg = val.sanitized;
      setWorldConfig(cfg);
      setGameMode(cfg.gameMode);
      setWorldSeedInput(cfg.worldSeedInput);
      const mods = getWorldGameplayModifiers(cfg);
      setDifficulty(mods.legacyDifficulty);
      setLastWorldName(cfg.worldName);
      setTitleInitialScreen('main_menu');

      const launchPipeline = () => {
        void runRealLoadingSequence({
          loadWorld: () => {
            const sim = simRef.current;
            const freshBuildings = generateInitialBuildings();
            const freshBase = freshBuildings.find((b) => b.isMainBase) || freshBuildings[0];
            sim.difficulty = mods.legacyDifficulty;
            sim.gameMode = cfg.gameMode;
            sim.worldConfig = cfg;
            sim.worldSeed = cfg.worldSeed;
            sim.chunkDeltas = {};
            sim.loadedChunkKeys = [];
            sim.chunkProps = [];
            sim.fallingTrees = [];
            sim.activeTimedActivity = null;
            sim.buildings = freshBuildings;
            sim.personalStorage = createInitialPersonalStorage(freshBase);
            const rawContainers = [
              ...generateInitialContainers(),
              generateChunkLootContainer(0, 0),
              createInitialSupplyEventCrate(),
            ];
            sim.containers = applyLootFrequencyToContainers(rawContainers, cfg.lootFrequency);
            sim.vehicles = generateInitialVehicles();
            sim.resourceNodes = generateWorldResourceNodes(freshBuildings);
            const initialStream = syncActiveWorldChunks({
              worldSeed: cfg.worldSeed,
              playerX: -14,
              playerZ: -6.8,
              loadedChunkKeys: [],
              chunkDeltas: {},
              buildings: freshBuildings,
              resourceNodes: sim.resourceNodes,
              containers: sim.containers,
              chunkProps: [],
              boundMin: mods.boundMin,
              boundMax: mods.boundMax,
              lootQtyMult: mods.lootQtyMult,
            });
            sim.loadedChunkKeys = initialStream.loadedChunkKeys;
            sim.resourceNodes = initialStream.resourceNodes;
            sim.containers = initialStream.containers;
            sim.chunkProps = initialStream.chunkProps;
            sim.currentLocationId = 'residential';
            sim.currentLocationName = 'Residential';
            sim.visitedLocations = ['residential'];
            return `${cfg.worldName} (${cfg.worldSize}) · ${freshBuildings.length} POIs · ${initialStream.loadedChunkKeys.length} chunks`;
          },
          prepareEnv: () => {
            const sim = simRef.current;
            sim.dayCount = 1;
            sim.timeOfDay = 8.5;
            sim.weather = 'Cerah';
            const prepSec = resolveOutbreakPrepSeconds(cfg.gameMode === 'horde' ? 45 : 180);
            const warnLead = Math.min(30, Math.max(2, Math.round(prepSec * 0.25)));
            sim.zombies = [];
            sim.outbreakState = createInitialOutbreakState(prepSec, warnLead, -14, -6.8);
            sim.npcs = createExpandedNPCs();
            sim.quests = createInitialQuests();
            sim.dynamicEvents = createInitialWorldEvents();
            sim.discoveredChunks = new Set(['0,0']);
            sim.stageMode = createInitialStageModeState(cfg.gameMode === 'horde', 1);
            sim.cameraZoom = clamp(controlSettings.defaultCameraZoom || 1.18, 0.62, 2.85);
            sim.cameraSensitivity = controlSettings.cameraSensitivity ?? 1.0;
            sim.joystickSensitivity = controlSettings.joystickSensitivity;
            sim.autoTargetAssist = controlSettings.autoTargetAssist;
            sim.autoAimMode = controlSettings.autoAimMode ?? 'high';
            sim.targetLockEnabled = controlSettings.targetLockEnabled ?? true;
            sim.aimSensitivity = controlSettings.aimSensitivity ?? 1.0;
            sim.targetPriority = controlSettings.targetPriority ?? 'facing';
            return `${sim.npcs.length} NPCs · ${sim.zombies.length} infected (${cfg.zombiePopulation}) · Seed #${cfg.worldSeed}`;
          },
          loadPlayer: () => {
            const sim = simRef.current;
            sim.playerX = -14;
            sim.playerZ = -6.8;
            sim.currency = cfg.difficulty === 'Easy' ? 180 : cfg.difficulty === 'Nightmare' ? 60 : 120;
            sim.reputation = 50;
            sim.attributes = {
              health: 100,
              hunger: 92,
              thirst: 95,
              fatigue: 8,
              stamina: 100,
              stress: 5,
              panic: 0,
              bodyTemp: 36.8,
              infection: 0,
              pain: 0,
              bleeding: false,
              isSakit: false,
              rainExposureSeconds: 0,
            };
            sim.inventory = generateInitialInventory();
            sim.attributes.defense = calculateEquipmentBonuses(sim.inventory).defense;
            const life = createInitialVitalLifecycle(mods.legacyDifficulty);
            if (!mods.permadeath) {
              life.permadeathTriggered = false;
            }
            sim.vitalLifecycle = life;
            sim.deathDropMarkers = [];
            sim.squadWiped = false;
            sim.statistics = createInitialStatistics();
            sim.achievements = createInitialAchievements();
            sim.survivalSeconds = 0;
            sim.zombieKills = 0;
            sim.itemsLootedCount = 0;
            sim.toasts = [];

            // Create brand new isolated Multi-World Save Slot v3
            const acctKey = userEmail || 'offline_local';
            const snap = buildUnifiedSaveSnapshot();
            const slotRes = createNewWorldSlot(
              acctKey,
              cfg,
              { characterName, profession },
              snap
            );
            if (slotRes.ok && slotRes.slot) {
              sim.activeWorldId = slotRes.slot.worldId;
              setActiveWorldId(slotRes.slot.worldId);
              refreshSavedWorlds(acctKey);
            }
            pushToast(
              sim,
              `${cfg.worldName} (${cfg.gameMode.toUpperCase()} · ${cfg.difficulty}) dimulai!`,
              'success'
            );
            return `${characterName} (${profession}) siap memasuki ${cfg.worldName}`;
          },
        });
      };

      const seenIntro =
        typeof window !== 'undefined' && window.localStorage.getItem('pz_story_intro_seen') === '1';
      if (cfg.gameMode === 'story' || (!seenIntro && cfg.gameMode === 'survival')) {
        pendingAfterIntroRef.current = launchPipeline;
        setStoryIntroOpen(true);
      } else {
        launchPipeline();
      }
    },
    [
      buildUnifiedSaveSnapshot,
      characterName,
      controlSettings,
      profession,
      refreshSavedWorlds,
      runRealLoadingSequence,
      userEmail,
    ]
  );

  // Game Start / Continue / Save
  const handleContinueGame = useCallback(() => {
    const acctKey = userEmail || 'offline_local';
    const slots = refreshSavedWorlds(acctKey);
    const validLatest = slots.find((w) => !w.corrupted);
    if (validLatest) {
      handleSelectSavedWorld(validLatest.worldId);
      return;
    }
    void runRealLoadingSequence({
      loadWorld: () => {
        try {
          const acctKey = userEmail || 'offline_local';
          const raw =
            window.localStorage.getItem(`pz_save_v2_${acctKey}`) ||
            window.localStorage.getItem(`pz_save_v2_${userEmail}`);
          if (raw) applySavedSnapshot(JSON.parse(raw));
        } catch {
          // ignore
        }
        return `${simRef.current.buildings.length} buildings & ${simRef.current.containers.length} containers restored`;
      },
      prepareEnv: () => {
        const sim = simRef.current;
        sim.cameraZoom = clamp(controlSettings.defaultCameraZoom || 1.18, 0.62, 2.85);
        sim.cameraSensitivity = controlSettings.cameraSensitivity ?? 1.0;
        sim.joystickSensitivity = controlSettings.joystickSensitivity;
        sim.autoTargetAssist = controlSettings.autoTargetAssist;
        sim.autoAimMode = controlSettings.autoAimMode ?? 'high';
        sim.targetLockEnabled = controlSettings.targetLockEnabled ?? true;
        sim.aimSensitivity = controlSettings.aimSensitivity ?? 1.0;
        sim.targetPriority = controlSettings.targetPriority ?? 'facing';
        return `${sim.npcs.length} survivors · ${sim.zombies.length} infected · Weather: ${sim.weather}`;
      },
      loadPlayer: () => {
        const sim = simRef.current;
        if (gameState === 'gameover' || sim.attributes.health <= 0) {
          sim.attributes.health = DIFFICULTY_CONFIGS[sim.difficulty].respawnHealth;
          sim.attributes.bleeding = false;
          sim.attributes.infection = 0;
          sim.vitalLifecycle.status = 'alive';
        }
        sim.attributes.defense = calculateEquipmentBonuses(sim.inventory).defense;
        return `Entering Wanasurya · Day ${sim.dayCount}`;
      },
    });
  }, [applySavedSnapshot, controlSettings, gameState, handleSelectSavedWorld, refreshSavedWorlds, runRealLoadingSequence, userEmail]);

  const handleStartNewGame = useCallback(() => {
    void runRealLoadingSequence({
      loadWorld: () => {
        const sim = simRef.current;
        const freshBuildings = generateInitialBuildings();
        const freshBase = freshBuildings.find((b) => b.isMainBase) || freshBuildings[0];
        const parsedSeed = parseWorldSeed(worldSeedInput);
        sim.difficulty = difficulty;
        sim.gameMode = gameMode;
        sim.worldSeed = parsedSeed;
        sim.chunkDeltas = {};
        sim.loadedChunkKeys = [];
        sim.chunkProps = [];
        sim.fallingTrees = [];
        sim.activeTimedActivity = null;
        sim.buildings = freshBuildings;
        sim.personalStorage = createInitialPersonalStorage(freshBase);
        sim.containers = [
          ...generateInitialContainers(),
          generateChunkLootContainer(0, 0),
          createInitialSupplyEventCrate(),
        ];
        sim.vehicles = generateInitialVehicles();
        sim.resourceNodes = generateWorldResourceNodes(freshBuildings);
        // Pre-stream starter open-world chunks around base so world is immediately populated
        const initialStream = syncActiveWorldChunks({
          worldSeed: parsedSeed,
          playerX: -14,
          playerZ: -6.8,
          loadedChunkKeys: [],
          chunkDeltas: {},
          buildings: freshBuildings,
          resourceNodes: sim.resourceNodes,
          containers: sim.containers,
          chunkProps: [],
        });
        sim.loadedChunkKeys = initialStream.loadedChunkKeys;
        sim.resourceNodes = initialStream.resourceNodes;
        sim.containers = initialStream.containers;
        sim.chunkProps = initialStream.chunkProps;
        sim.currentLocationId = 'residential';
        sim.currentLocationName = 'Residential';
        sim.visitedLocations = ['residential'];
        return `${freshBuildings.length} POIs · ${sim.loadedChunkKeys.length} chunks (Seed #${parsedSeed})`;
      },
      prepareEnv: () => {
        const sim = simRef.current;
        sim.dayCount = 1;
        sim.timeOfDay = 8.5;
        sim.weather = 'Cerah';
        const prepSec = resolveOutbreakPrepSeconds(180);
        const warnLead = Math.min(30, Math.max(2, Math.round(prepSec * 0.25)));
        sim.zombies = [];
        sim.outbreakState = createInitialOutbreakState(prepSec, warnLead, -14, -6.8);
        sim.npcs = createExpandedNPCs();
        sim.quests = createInitialQuests();
        sim.dynamicEvents = createInitialWorldEvents();
        sim.discoveredChunks = new Set(['0,0']);
        sim.cameraZoom = clamp(controlSettings.defaultCameraZoom || 1.18, 0.62, 2.85);
        sim.cameraSensitivity = controlSettings.cameraSensitivity ?? 1.0;
        sim.joystickSensitivity = controlSettings.joystickSensitivity;
        sim.autoTargetAssist = controlSettings.autoTargetAssist;
        sim.autoAimMode = controlSettings.autoAimMode ?? 'high';
        sim.targetLockEnabled = controlSettings.targetLockEnabled ?? true;
        sim.aimSensitivity = controlSettings.aimSensitivity ?? 1.0;
        sim.targetPriority = controlSettings.targetPriority ?? 'facing';
        if (sim.baseSiegeState) {
          sim.baseSiegeState.phase = 'EXPLORATION';
          sim.baseSiegeState.waveNumber = 1;
          sim.baseSiegeState.countdownSeconds = sim.baseSiegeState.cycleDurationSeconds || 600;
          sim.baseSiegeState.zombiesRemainingInWave = 0;
        }
        return `${sim.npcs.length} survivors · ${sim.zombies.length} infected spawned`;
      },
      loadPlayer: () => {
        const sim = simRef.current;
        sim.playerX = -14;
        sim.playerZ = -6.8;
        sim.currency = 120;
        sim.reputation = 50;
        sim.attributes = {
          health: 100,
          hunger: 92,
          thirst: 95,
          fatigue: 8,
          stamina: 100,
          stress: 5,
          panic: 0,
          bodyTemp: 36.8,
          infection: 0,
          pain: 0,
          bleeding: false,
          isSakit: false,
          rainExposureSeconds: 0,
        };
        sim.inventory = generateInitialInventory();
        sim.attributes.defense = calculateEquipmentBonuses(sim.inventory).defense;
        sim.vitalLifecycle = createInitialVitalLifecycle(difficulty);
        sim.deathDropMarkers = [];
        sim.squadWiped = false;
        sim.statistics = createInitialStatistics();
        sim.achievements = createInitialAchievements();
        sim.survivalSeconds = 0;
        sim.zombieKills = 0;
        sim.itemsLootedCount = 0;
        sim.toasts = [];
        pushToast(sim, `New Run (${difficulty})`, 'info');
        setHasSavedProgress(true);
        persistLocalSave();
        return `Survivor ${characterName} ready (${difficulty})`;
      },
    });
  }, [characterName, controlSettings, difficulty, persistLocalSave, runRealLoadingSequence]);

  const handleSaveProgress = async () => {
    setSaveStatusText('Saving...');
    const sim = simRef.current;
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    const snapshot = buildUnifiedSaveSnapshot();
    const acctKey = userEmail || 'offline_local';
    try {
      window.localStorage.setItem(`pz_save_v2_${acctKey}`, JSON.stringify(snapshot));
    } catch {
      // ignore quota error
    }
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    const slotId = sim.activeWorldId || activeWorldId;
    if (slotId) {
      saveWorldSlotSnapshot(acctKey, slotId, snapshot, {
        worldName: sim.worldConfig?.worldName || worldConfig.worldName,
        gameMode: sim.gameMode || worldConfig.gameMode,
        difficulty: sim.worldConfig?.difficulty || worldConfig.difficulty,
        worldSize: sim.worldConfig?.worldSize || worldConfig.worldSize,
        worldSeed: sim.worldSeed ?? worldConfig.worldSeed,
        worldConfig: sim.worldConfig || worldConfig,
        totalPlaytimeSeconds: Math.round(sim.survivalSeconds),
        currentDay: sim.dayCount,
        playerLevel: sim.progression?.level || 1,
        characterName,
        profession,
        markasLevel: mainBase?.level || 1,
        markasTier: mainBase?.materialTier || 'Kayu',
        zombieKills: sim.zombieKills,
      });
    } else {
      const created = createNewWorldSlot(
        acctKey,
        sim.worldConfig || worldConfig,
        { characterName, profession },
        snapshot
      );
      if (created.ok && created.slot) {
        sim.activeWorldId = created.slot.worldId;
        setActiveWorldId(created.slot.worldId);
      }
    }
    refreshSavedWorlds(acctKey);
    setHasSavedProgress(true);

    let cloudSaved = false;
    const activeUid = firebaseUidRef.current;
    if (activeUid) {
      setCloudSyncState('syncing');
      const cloudRes = await savePlayerCloudSnapshot({
        uid: activeUid,
        email: userEmail,
        displayName: characterName,
        snapshot,
      });
      cloudSaved = cloudRes.ok;
      setCloudSyncState(cloudRes.ok ? 'synced' : 'local_fallback');
    }

    const isOnlineAccount = Boolean(activeUid || (userEmail && userEmail !== 'offline_local'));
    if (isOnlineAccount) {
      try {
        const idToken = await getFirebaseIdToken();
        await fetch(getApiUrl('/api/character/save'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            uid: activeUid || undefined,
            email: userEmail,
            characterId,
            worldId,
            characterName,
            gender: appearance.gender,
            profession,
            appearance,
            posX: sim.playerX,
            posY: sim.playerZ,
            direction: sim.playerRotation,
            zombieKills: sim.zombieKills,
            survivalSeconds: Math.round(sim.survivalSeconds),
            attributes: sim.attributes,
            skills: sim.skills,
            inventoryList: sim.inventory,
            markasState: snapshot.markasState,
            extendedSave: snapshot,
          }),
        });
      } catch {
        // already saved locally / firestore
      }
    }
    pushToast(sim, cloudSaved ? 'Saved to AFTERFALL Cloud' : 'Game Saved Locally', 'success');
    setSaveStatusText(cloudSaved ? 'Cloud Saved' : 'Saved');
    handleHudTick();
    setTimeout(() => setSaveStatusText(null), 2200);
  };

  // Death, Respawn & Revive Handlers
  const handleRespawnAtBase = () => {
    const sim = simRef.current;
    const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
    const spawn = getBaseRespawnPosition(mainBase);
    const cfg = DIFFICULTY_CONFIGS[sim.difficulty || 'Normal'];
    sim.playerX = spawn.x;
    sim.playerZ = spawn.z;
    sim.attributes.health = cfg.respawnHealth;
    sim.attributes.hunger = Math.max(55, sim.attributes.hunger);
    sim.attributes.thirst = Math.max(55, sim.attributes.thirst);
    sim.attributes.bleeding = false;
    sim.attributes.infection = 0;
    sim.attributes.isSakit = false;
    sim.vitalLifecycle.status = 'alive';
    sim.vitalLifecycle.bleedoutSeconds = 0;
    sim.animState = 'Idle';
    setGameState('playing');
    pushToast(sim, 'Respawned: Recover Death Bag', 'warning');
    persistLocalSave();
    handleHudTick();
  };

  const handleSquadRespawn = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'squad:respawn' }));
    }
    simRef.current.squadWiped = false;
    handleRespawnAtBase();
  };

  const handleRecoverDeathBag = useCallback(
    (bagId: string) => {
      const sim = simRef.current;
      const bag = sim.deathDropMarkers.find((b) => b.id === bagId);
      if (!bag) return;
      const res = recoverDeathDropBag(bag, sim.inventory, sim.currency, getPlayerMaxWeight());
      sim.inventory = res.updatedInventory;
      sim.currency = res.updatedCurrency;
      sim.deathDropMarkers = res.remainingMarker
        ? sim.deathDropMarkers.map((b) => (b.id === bagId ? res.remainingMarker! : b))
        : sim.deathDropMarkers.filter((b) => b.id !== bagId);
      pushToast(sim, res.message, res.remainingMarker ? 'warning' : 'success');
      persistLocalSave();
      handleHudTick();
    },
    [handleHudTick, persistLocalSave]
  );

  const handleReviveTeammate = useCallback(
    (targetPlayerId: string) => {
      const sim = simRef.current;
      const isMedic = selectedCoopRole === 'Medic';
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'player:revive',
            targetPlayerId,
            reviveHealth: isMedic ? 60 : 40,
          })
        );
      }
      if (sim.remotePlayers[targetPlayerId]) {
        sim.remotePlayers[targetPlayerId].vitalStatus = 'alive';
        sim.remotePlayers[targetPlayerId].health = isMedic ? 60 : 40;
      }
      sim.statistics.revivesPerformed += 1;
      pushToast(sim, 'Teammate Revived', 'success');
      handleHudTick();
    },
    [handleHudTick, selectedCoopRole]
  );

  // Inventory, Container & Storage Handlers
  const handleDropItem = (item: InventoryItemInstance) => {
    simRef.current.inventory = simRef.current.inventory.filter((slot) => slot.id !== item.id);
    handleHudTick();
  };

  const handleLootContainerItem = (containerId: string, itemInstanceId: string) => {
    const sim = simRef.current;
    const container = sim.containers.find((c) => c.id === containerId);
    if (!container) return;

    const lootedSlot = container.items.find((i) => i.id === itemInstanceId);
    const res = transferContainerItemToInventory(
      container.items,
      sim.inventory,
      itemInstanceId,
      getPlayerMaxWeight()
    );
    if (!res.success) {
      pushToast(sim, 'Inventory Full', 'warning');
      handleHudTick();
      return;
    }

    container.items = res.updatedContainerItems;
    container.isSearched = true;
    sim.inventory = res.updatedInventory;
    sim.itemsLootedCount += 1;
    const qty = lootedSlot?.quantity || 1;
    sim.statistics.resourcesCollected += qty;
    soundEngine.playLootPickup();

    const itemCode = lootedSlot?.itemCode || 'kayu_papan';
    const def = INDONESIAN_ITEMS[itemCode];
    pushLootNotification(sim, itemCode, def?.name || itemCode, qty);
    pushToast(sim, `+${qty} ${def?.name.split(' ')[0] || itemCode}`, 'info');
    triggerQuestAction(sim, 'loot_item', itemCode, qty);
    triggerCharacterSkillGain(sim, 'Survival', 0.15, 'Loot');
    checkAndUnlockAchievements(sim);
    emitTutorialAction('looted_item');

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'container:loot',
          containerId,
          itemId: itemInstanceId,
          itemInstanceId,
          itemCode,
          quantity: qty,
        })
      );
    }
    persistLocalSave();
    handleHudTick();
  };

  const handleStoreToContainer = (containerId: string, itemInstanceId: string) => {
    const sim = simRef.current;
    const container = sim.containers.find((c) => c.id === containerId);
    const item = sim.inventory.find((i) => i.id === itemInstanceId);
    if (!container || !item) return;
    sim.inventory = sim.inventory.filter((i) => i.id !== itemInstanceId);
    container.items.push({ ...item, isEquipped: false });
    handleHudTick();
  };

  const handleDepositStorage = (scope: 'personal' | 'shared', itemInstanceId: string) => {
    const sim = simRef.current;
    const item = sim.inventory.find((i) => i.id === itemInstanceId);
    if (!item) return;

    if (scope === 'shared' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      sim.inventory = sim.inventory.filter((i) => i.id !== itemInstanceId);
      wsRef.current.send(
        JSON.stringify({
          type: 'storage:deposit',
          itemCode: item.itemCode,
          quantity: item.quantity,
          durability: item.durability,
        })
      );
      pushToast(sim, 'Deposited to Shared Storage', 'info');
      persistLocalSave();
      handleHudTick();
      return;
    }

    const target = scope === 'shared' ? sim.sharedStorage : sim.personalStorage;
    const res = transferInventoryToStorage(sim.inventory, target, itemInstanceId);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
    } else {
      sim.inventory = res.updatedInventory;
      if (scope === 'shared') {
        sim.sharedStorage = res.updatedStorage;
        if (firebaseUidRef.current) {
          void saveCoopSharedStorageToCloud(
            activeRoomCode,
            {
              maxWeightKg: sim.sharedStorage.maxWeightKg,
              items: sim.sharedStorage.items,
            },
            characterNameRef.current
          );
        }
      } else sim.personalStorage = res.updatedStorage;
      pushToast(sim, res.message, 'info');
    }
    persistLocalSave();
    handleHudTick();
  };

  const handleWithdrawStorage = (scope: 'personal' | 'shared', storageItemId: string) => {
    const sim = simRef.current;
    if (scope === 'shared' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const target = sim.sharedStorage.items.find((i) => i.id === storageItemId);
      if (!target) return;
      wsRef.current.send(
        JSON.stringify({
          type: 'storage:withdraw',
          itemId: storageItemId,
          quantity: target.quantity,
        })
      );
      handleHudTick();
      return;
    }

    const source = scope === 'shared' ? sim.sharedStorage : sim.personalStorage;
    const res = transferStorageToInventory(
      source,
      sim.inventory,
      storageItemId,
      undefined,
      getPlayerMaxWeight()
    );
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
    } else {
      if (scope === 'shared') {
        sim.sharedStorage = res.updatedStorage;
        if (firebaseUidRef.current) {
          void saveCoopSharedStorageToCloud(
            activeRoomCode,
            {
              maxWeightKg: sim.sharedStorage.maxWeightKg,
              items: sim.sharedStorage.items,
            },
            characterNameRef.current
          );
        }
      } else sim.personalStorage = res.updatedStorage;
      sim.inventory = res.updatedInventory;
      pushToast(sim, res.message, 'info');
    }
    persistLocalSave();
    handleHudTick();
  };

  // Crafting, Building, Farming & Base Upgrades (3-Tier Workbench, Queue, Cancel, Output Buffer & Gear Repair)
  const handleCraftRecipe = (recipeCode: string) => {
    const sim = simRef.current;
    const recipe = CRAFTING_RECIPES.find((r) => r.code === recipeCode);
    if (!recipe) return;
    if (!sim.craftingWorkbench) {
      sim.craftingWorkbench = createInitialCraftingWorkbenchState();
    }
    const crafterCount = (sim.npcs || []).filter(
      (n) => n.status === 'base_member' && n.job === 'Crafter' && n.health > 0
    ).length;
    const res = enqueueCraftRecipe({
      recipe,
      inventory: sim.inventory,
      workbench: sim.craftingWorkbench,
      skills: sim.skills,
      generatorPowered: Boolean(sim.baseGenerator?.isRunning),
      crafterNpcCount: crafterCount,
    });
    if (!res.ok) {
      pushToast(sim, res.message || 'Missing Materials', 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.craftingWorkbench = res.updatedWorkbench;
    sim.statistics.itemsCrafted += 1;
    if (recipe.category === 'Masakan') {
      sim.animState = 'Cooking';
    } else {
      sim.animState = 'Building';
    }
    soundEngine.playCraftingSound(recipe.category === 'Masakan' ? 'cook' : 'craft');
    pushToast(sim, res.message, 'info');
    triggerQuestAction(sim, 'craft_item', recipe.resultItemCode, 1);
    checkAndUnlockAchievements(sim);
    emitTutorialAction('crafted_item');
    persistLocalSave();
    handleHudTick();
  };

  const handleCancelCraftQueue = (queueItemId: string) => {
    const sim = simRef.current;
    if (!sim.craftingWorkbench) return;
    const res = cancelCraftQueueItem({
      queueItemId,
      inventory: sim.inventory,
      workbench: sim.craftingWorkbench,
    });
    if (!res.ok) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.craftingWorkbench = res.updatedWorkbench;
    soundEngine.playButtonClick();
    pushToast(sim, res.message, 'info');
    persistLocalSave();
    handleHudTick();
  };

  const handleClaimCraftOutput = (outputItemId: string) => {
    const sim = simRef.current;
    if (!sim.craftingWorkbench) return;
    const res = claimCraftingOutputItem({
      outputItemId,
      workbench: sim.craftingWorkbench,
      inventory: sim.inventory,
      maxCarryWeightKg: getPlayerMaxWeight(),
    });
    if (!res.ok) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.craftingWorkbench = res.updatedWorkbench;
    soundEngine.playLootPickup();
    pushToast(sim, res.message, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleUpgradeWorkbench = () => {
    const sim = simRef.current;
    if (!sim.craftingWorkbench) {
      sim.craftingWorkbench = createInitialCraftingWorkbenchState();
    }
    const res = upgradeCraftingWorkbenchTier({
      workbench: sim.craftingWorkbench,
      inventory: sim.inventory,
    });
    if (!res.ok) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.craftingWorkbench = res.updatedWorkbench;
    soundEngine.playSkillLevelUp(true);
    pushToast(sim, res.message, 'success');
    recordSurvivalLog(sim, res.message, 'build');
    persistLocalSave();
    handleHudTick();
  };

  const handleRepairInventoryItem = (itemId: string) => {
    const sim = simRef.current;
    const res = repairInventoryItemWithKit({
      targetItemId: itemId,
      inventory: sim.inventory,
      mechanicsSkill: sim.skills.Mechanics,
    });
    if (!res.ok) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    pushToast(sim, res.message, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleBuildStructure = async (
    type: PlayerStructure['type'],
    name: string,
    woodCost: number,
    maxHealth: number,
    coords?: { x: number; z: number }
  ) => {
    const sim = simRef.current;
    const bp = BUILDING_BLUEPRINTS.find((b) => b.type === type);
    const reqList: { itemCode: string; quantity: number }[] = [
      ...(woodCost > 0 ? [{ itemCode: 'kayu_papan', quantity: woodCost }] : []),
      ...(bp?.extraIngredients || []),
    ];
    for (const req of reqList) {
      const owned = sim.inventory
        .filter((s) => s.itemCode === req.itemCode && !s.isEquipped)
        .reduce((acc, s) => acc + s.quantity, 0);
      if (owned < req.quantity) {
        pushToast(sim, `Material kurang untuk membangun ${name}.`, 'warning');
        return;
      }
    }
    const rawPlaceX =
      coords?.x ?? Math.round((sim.playerX + Math.sin(sim.playerRotation) * 2.2) * 10) / 10;
    const rawPlaceZ =
      coords?.z ?? Math.round((sim.playerZ + Math.cos(sim.playerRotation) * 2.2) * 10) / 10;
    if (coords) {
      const validRes = validateStructurePlacement({
        x: rawPlaceX,
        z: rawPlaceZ,
        playerX: sim.playerX,
        playerZ: sim.playerZ,
        buildings: sim.buildings,
        structures: sim.structures,
        vehicles: sim.vehicles,
      });
      if (!validRes.valid) {
        pushToast(sim, validRes.reason || 'Lokasi bangunan terhalang.', 'warning');
        return;
      }
    }
    let nextInv = sim.inventory.map((s) => ({ ...s }));
    for (const req of reqList) {
      let rem = req.quantity;
      for (const slot of nextInv) {
        if (slot.itemCode === req.itemCode && !slot.isEquipped && rem > 0) {
          const take = Math.min(slot.quantity, rem);
          slot.quantity -= take;
          rem -= take;
        }
      }
    }
    sim.inventory = nextInv.filter((s) => s.quantity > 0);

    const placeX = rawPlaceX;
    const placeZ = rawPlaceZ;
    const newStruct: PlayerStructure = {
      id: `struct_${Date.now()}`,
      type,
      name,
      x: placeX,
      z: placeZ,
      health: maxHealth,
      maxHealth,
      builderName: characterName,
      materialTier:
        bp?.materialLabel ||
        (type === 'iron_wall' || type === 'reinforced_door' || type === 'reinforced_gate'
          ? 'Besi'
          : type === 'stone_wall' || type === 'dinding_bata' || type === 'watchtower' || type === 'water_storage'
          ? 'Batu'
          : 'Kayu'),
      damageResistance:
        bp?.damageResistance ??
        (type === 'iron_wall' ? 0.5 : type === 'reinforced_gate' ? 0.45 : type === 'reinforced_door' ? 0.4 : type === 'stone_wall' ? 0.3 : 0.15),
      damage: bp?.damage,
      range: bp?.range,
      isOpen: type === 'reinforced_gate' || type === 'reinforced_door' ? false : undefined,
      waterStored: type === 'water_storage' ? 65 : type === 'rain_collector' ? 35 : undefined,
    };

    sim.structures.push(newStruct);
    sim.statistics.buildingsConstructed += 1;
    // Live hammering construction animation (skippable with [Space])
    sim.activeTimedActivity = {
      kind: 'building',
      label: `🔨 Membangun ${name}...`,
      x: placeX,
      z: placeZ,
      elapsed: 0,
      duration: 1.35,
      canSkip: true,
      targetId: newStruct.id,
    };
    soundEngine.playBuildHammer();
    pushToast(sim, `Membangun ${name} (Tekan [Space] untuk percepat)`, 'success');
    triggerQuestAction(sim, 'build_structure', type, 1);
    triggerCharacterSkillGain(sim, 'Carpentry', 0.35, name);
    checkAndUnlockAchievements(sim);
    emitTutorialAction('built_structure');

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'structure:placed', structure: newStruct }));
    }
    persistLocalSave();
    handleHudTick();
  };

  const handleStartBuildPlacement = (
    type: PlayerStructure['type'],
    name: string,
    woodCost: number,
    maxHealth: number
  ) => {
    const sim = simRef.current;
    const bp = BUILDING_BLUEPRINTS.find((b) => b.type === type);
    const reqList: { itemCode: string; quantity: number }[] = [
      ...(woodCost > 0 ? [{ itemCode: 'kayu_papan', quantity: woodCost }] : []),
      ...(bp?.extraIngredients || []),
    ];
    for (const req of reqList) {
      const owned = sim.inventory
        .filter((s) => s.itemCode === req.itemCode && !s.isEquipped)
        .reduce((acc, s) => acc + s.quantity, 0);
      if (owned < req.quantity) {
        pushToast(sim, `Material kurang untuk membangun ${name}.`, 'warning');
        return;
      }
    }
    const initX = Math.round((sim.playerX + Math.sin(sim.playerRotation) * 2.5) * 2) / 2;
    const initZ = Math.round((sim.playerZ + Math.cos(sim.playerRotation) * 2.5) * 2) / 2;
    const check = validateStructurePlacement({
      x: initX,
      z: initZ,
      playerX: sim.playerX,
      playerZ: sim.playerZ,
      buildings: sim.buildings,
      structures: sim.structures,
      vehicles: sim.vehicles,
    });
    sim.pendingBuildPlacement = {
      type,
      name,
      woodCost,
      extraIngredients: bp?.extraIngredients,
      maxHealth,
      x: initX,
      z: initZ,
      isValid: check.valid,
      invalidReason: check.reason,
    };
    setActiveModal('none');
    soundEngine.playButtonClick();
    pushToast(sim, `Mode Penempatan ${name}: Arahkan kursor lalu klik / tekan [E] untuk pasang`, 'info');
    handleHudTick();
  };

  const handleConfirmBuildPlacement = (preview: BuildingPlacementPreview) => {
    const sim = simRef.current;
    sim.pendingBuildPlacement = null;
    void handleBuildStructure(
      preview.type,
      preview.name,
      preview.woodCost,
      preview.maxHealth,
      { x: preview.x, z: preview.z }
    );
  };

  const handleCancelBuildPlacement = () => {
    const sim = simRef.current;
    sim.pendingBuildPlacement = null;
    soundEngine.playButtonClick();
    pushToast(sim, 'Penempatan bangunan dibatalkan.', 'info');
    handleHudTick();
  };

  const handleBarricadeWindows = (buildingId: string) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = barricadeBuildingWindow(sim.buildings[bIdx], sim.inventory);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    sim.activeTimedActivity = {
      kind: 'building',
      label: `🪵 Memasang Barikade Jendela Lv.${res.barricadeLevel}...`,
      x: sim.buildings[bIdx].x,
      z: sim.buildings[bIdx].z,
      elapsed: 0,
      duration: 1.3,
      canSkip: true,
    };
    soundEngine.playBuildHammer();
    pushToast(sim, res.message, 'success');
    triggerCharacterSkillGain(sim, 'Carpentry', 0.28, 'Barikade Jendela');
    persistLocalSave();
    handleHudTick();
  };

  const handleRepairStructure = (structureId: string) => {
    const sim = simRef.current;
    const res = repairPlayerStructure(structureId, sim.structures, sim.inventory);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    const target = sim.structures.find((s) => s.id === structureId);
    sim.structures = res.updatedStructures;
    sim.inventory = res.updatedInventory;
    if (target) {
      sim.activeTimedActivity = {
        kind: 'repairing',
        label: `🔧 Memperbaiki ${target.name}...`,
        x: target.x,
        z: target.z,
        elapsed: 0,
        duration: 1.2,
        canSkip: true,
      };
    }
    soundEngine.playBuildHammer();
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'repair_structure', 'any', 1);
    persistLocalSave();
    handleHudTick();
  };

  const handleUpgradeStructure = (structureId: string) => {
    const sim = simRef.current;
    const res = upgradePlayerStructureTier(structureId, sim.structures, sim.inventory);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    const target = res.updatedStructures.find((s) => s.id === structureId);
    sim.structures = res.updatedStructures;
    sim.inventory = res.updatedInventory;
    sim.statistics.baseUpgrades += 1;
    if (target) {
      sim.activeTimedActivity = {
        kind: 'upgrading',
        label: `⚒️ Upgrade ${target.name} (${res.newTier})...`,
        x: target.x,
        z: target.z,
        elapsed: 0,
        duration: 1.3,
        canSkip: true,
        targetId: target.id,
      };
    }
    soundEngine.playBuildHammer();
    soundEngine.playSkillLevelUp(true);
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'upgrade_base', 'structure', 1);
    triggerCharacterSkillGain(sim, 'Carpentry', 0.4, `Upgrade ${res.newTier}`);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleDemolishStructure = (structureId: string) => {
    const sim = simRef.current;
    const res = demolishPlayerStructure(structureId, sim.structures, sim.inventory);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.structures = res.updatedStructures;
    sim.inventory = res.updatedInventory;
    soundEngine.playChopOrMine('wood');
    pushToast(sim, res.message, 'info');
    persistLocalSave();
    handleHudTick();
  };

  const handleMoveStructure = (structureId: string) => {
    const sim = simRef.current;
    const target = sim.structures.find((s) => s.id === structureId);
    if (!target) return;
    target.x = Math.round((sim.playerX + Math.sin(sim.playerRotation) * 2.2) * 10) / 10;
    target.z = Math.round((sim.playerZ + Math.cos(sim.playerRotation) * 2.2) * 10) / 10;
    soundEngine.playHammerStrike();
    pushToast(sim, `${target.name} dipindahkan ke depan posisimu.`, 'info');
    persistLocalSave();
    handleHudTick();
  };

  const handlePlantCrop = (cropType: FarmingPlotState['cropType']) => {
    const sim = simRef.current;
    sim.inventory = sim.inventory
      .map((slot) =>
        slot.itemCode === 'benih_tanaman' ? { ...slot, quantity: slot.quantity - 1 } : slot
      )
      .filter((s) => s.quantity > 0);

    sim.farmingPlots.push({
      id: `plot_${Date.now()}`,
      cropType,
      x: Math.round((sim.playerX + (Math.random() - 0.5) * 3) * 10) / 10,
      z: Math.round((sim.playerZ + (Math.random() - 0.5) * 3) * 10) / 10,
      stage: 1,
      growthProgress: 20,
      waterLevel: 90,
      health: 100,
    });
    soundEngine.playLootPickup();
    pushToast(sim, `Planted ${cropType}`, 'info');
    triggerQuestAction(sim, 'plant_crop', cropType, 1);
    triggerCharacterSkillGain(sim, 'Farming', 0.25, cropType);
    persistLocalSave();
    handleHudTick();
  };

  const handleWaterPlot = (plotId: string) => {
    const sim = simRef.current;
    const plot = sim.farmingPlots.find((p) => p.id === plotId);
    if (!plot) return;
    plot.waterLevel = 100;
    plot.growthProgress = clamp(plot.growthProgress + 35, 0, 100);
    plot.stage = plot.growthProgress >= 95 ? 4 : plot.growthProgress >= 65 ? 3 : 2;
    pushToast(sim, `Watered ${plot.cropType}`, 'info');
    handleHudTick();
  };

  const handleHarvestPlot = (plotId: string) => {
    const sim = simRef.current;
    const plot = sim.farmingPlots.find((p) => p.id === plotId);
    if (!plot) return;
    sim.farmingPlots = sim.farmingPlots.filter((p) => p.id !== plotId);
    const existing = sim.inventory.find((i) => i.itemCode === 'hasil_panen_segar');
    if (existing) existing.quantity += 3;
    else {
      sim.inventory.push({
        id: `harvest_${Date.now()}`,
        itemCode: 'hasil_panen_segar',
        quantity: 3,
        slotIndex: sim.inventory.length,
        durability: 100,
        isEquipped: false,
      });
    }
    sim.statistics.resourcesCollected += 3;
    soundEngine.playLootPickup();
    pushToast(sim, `Harvested +3 ${plot.cropType}`, 'success');
    triggerQuestAction(sim, 'harvest_crop', plot.cropType, 1);
    triggerCharacterSkillGain(sim, 'Farming', 0.35, plot.cropType);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleUpgradeBuildingLevel = (buildingId: string) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = upgradeBuildingLevel(sim.buildings[bIdx], sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    sim.statistics.baseUpgrades += 1;
    sim.baseUpgradeEffectTimer = 2.2;
    awardSurvivorXpToSim(sim, 45, `Upgrade Rumah Lv.${res.newLevel}`);
    soundEngine.playBuildHammer();
    soundEngine.playSkillLevelUp(true);
    pushToast(sim, `Rumah Markas berubah ke Lv.${res.newLevel} (${res.newTier})!`, 'success');
    triggerCelebrationBanner(
      `RUMAH MARKAS LV.${res.newLevel}: ${res.newTier.toUpperCase()}!`,
      `Max HP ${res.updatedBuilding.maxHealth} · ${res.updatedBuilding.turretLevel || 0} Auto-Turret · +45 XP`,
      'amber'
    );
    // Close modal so player immediately watches the live 2.2s house transformation animation on the map!
    setActiveModal('none');
    triggerQuestAction(sim, 'upgrade_base', 'any', 1);
    checkAndUnlockAchievements(sim);
    emitTutorialAction('upgraded_building');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'building:upgrade',
          buildingId,
          buildingState: {
            level: res.updatedBuilding.level,
            materialTier: res.updatedBuilding.materialTier,
            health: res.updatedBuilding.health,
            maxHealth: res.updatedBuilding.maxHealth,
            rooms: res.updatedBuilding.rooms,
            parts: res.updatedBuilding.parts,
          },
        })
      );
    }
    persistLocalSave();
    handleHudTick();
  };

  const handleRepairBuildingHealth = (buildingId: string) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = repairBuildingHealth(sim.buildings[bIdx], sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    triggerQuestAction(sim, 'repair_building', 'any', 1);
    pushToast(sim, `Base Repaired (+${res.healedAmount} HP)`, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleUnlockOrUpgradeRoom = (buildingId: string, roomId: MarkasRoomId) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = unlockOrUpgradeMarkasRoom(sim.buildings[bIdx], roomId, sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    sim.statistics.baseUpgrades += 1;
    if (roomId === 'storage') {
      sim.personalStorage.maxWeightKg = calculatePersonalStorageCapacity(res.updatedBuilding);
    }
    soundEngine.playBuildHammer();
    pushToast(sim, `Room Upgraded (Lv.${res.newLevel})`, 'success');
    triggerQuestAction(sim, 'upgrade_base', roomId, 1);
    checkAndUnlockAchievements(sim);
    emitTutorialAction('upgraded_building');
    persistLocalSave();
    handleHudTick();
  };

  const handleUpgradeBuildingPart = (buildingId: string, partType: BuildingPartType) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = upgradeBuildingPart(sim.buildings[bIdx], partType, sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    sim.statistics.baseUpgrades += 1;
    soundEngine.playBuildHammer();
    pushToast(sim, `${partType.toUpperCase()} Lv.${res.newLevel}`, 'success');
    checkAndUnlockAchievements(sim);
    emitTutorialAction('upgraded_building');
    persistLocalSave();
    handleHudTick();
  };

  const handleRepairBuildingPart = (buildingId: string, partType: BuildingPartType) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = repairBuildingPart(sim.buildings[bIdx], partType, sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    triggerQuestAction(sim, 'repair_building', partType, 1);
    pushToast(sim, `Repaired (+${res.healedAmount} HP)`, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleUpgradeWeaponTier = (weaponInstanceId: string) => {
    const sim = simRef.current;
    const res = upgradeWeaponTier(weaponInstanceId, sim.inventory);
    if (!res.success) return;
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    pushToast(sim, `Weapon Lv.${res.newLevel} (${res.newTier})`, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleTriggerZombieSiegeNow = () => {
    const sim = simRef.current;
    const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
    if (!mainBase) return;
    const currentWave = sim.baseSiegeState?.waveNumber || 1;
    const profile = computeRaidProfile({
      waveNumber: currentWave,
      dayCount: sim.dayCount,
      playerLevel: sim.progression?.level || 1,
      baseLevel: mainBase.level || 1,
      difficultyMult: getWorldGameplayModifiers(sim.worldConfig).zombieDamageMult || 1.0,
    });
    const vec = pickRaidApproachVector(mainBase.x, mainBase.z, currentWave);
    const spawned = spawnDirectionalRaidWave({
      markas: mainBase,
      waveNumber: currentWave,
      zombieCount: profile.zombieCount,
      includeSpecial: profile.includeSpecial,
      approachX: vec.approachX,
      approachZ: vec.approachZ,
      difficultyMult: getWorldGameplayModifiers(sim.worldConfig).zombieDamageMult || 1.0,
    });
    sim.zombies = [...sim.zombies, ...spawned];
    sim.baseSiegeState = {
      ...(sim.baseSiegeState || {}),
      phase: 'SIEGE_ACTIVE',
      waveNumber: currentWave,
      countdownSeconds: 0,
      siegeDurationSeconds: 240,
      cycleDurationSeconds: sim.baseSiegeState?.cycleDurationSeconds || 600,
      raidType: profile.raidType,
      threatLevel: profile.threatLevel,
      approachDir: vec.approachDir,
      approachX: vec.approachX,
      approachZ: vec.approachZ,
      zombiesRemainingInWave: spawned.length,
      totalWaveZombies: spawned.length,
      waveDamageTaken: 0,
      waveStructuresDestroyed: 0,
      waveZombiesKilled: 0,
      baseId: mainBase.id,
    };
    soundEngine.playRaidAlarm();
    soundEngine.playZombieAlert('boss');
    pushToast(sim, 'Base Under Attack', 'critical');
    handleHudTick();
  };

  // Vehicle Handlers
  const handleDriveVehicle = (vehicleId: string) => {
    const sim = simRef.current;
    const veh = sim.vehicles.find((v) => v.id === vehicleId);
    if (!veh) return;
    const check = canDriveVehicle(veh);
    if (!check.ok) {
      pushToast(sim, check.reason || 'Vehicle Disabled', 'warning');
      return;
    }
    sim.drivingVehicleId = veh.id;
    soundEngine.playVehicleEngine(veh.type === 'bicycle');
    triggerQuestAction(sim, 'drive_vehicle', veh.type, 1);
    pushToast(sim, `Driving ${veh.name}`, 'info');
    handleHudTick();
  };

  const handleRefuelVehicle = (vehicleId: string) => {
    const sim = simRef.current;
    const idx = sim.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx < 0) return;
    const res = refuelVehicleFromInventory(sim.vehicles[idx], sim.inventory);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.vehicles[idx] = res.updatedVehicle;
    sim.inventory = res.updatedInventory;
    soundEngine.playPickupOrCraft();
    pushToast(sim, res.message, 'success');
    persistLocalSave();
    handleHudTick();
  };

  const handleRepairVehicle = (vehicleId: string) => {
    const sim = simRef.current;
    const idx = sim.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx < 0) return;
    const res = repairVehicleFromInventory(sim.vehicles[idx], sim.inventory, sim.skills.Mechanics);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.vehicles[idx] = res.updatedVehicle;
    sim.inventory = res.updatedInventory;
    sim.statistics.vehiclesRepaired += 1;
    soundEngine.playBuildHammer();
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'repair_vehicle', sim.vehicles[idx].type, 1);
    triggerCharacterSkillGain(sim, 'Mechanics', 0.3, 'Vehicle Repair');
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleLoadToTrunk = (vehicleId: string, itemInstanceId: string) => {
    const sim = simRef.current;
    const idx = sim.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx < 0) return;
    const res = transferToVehicleTrunk(sim.vehicles[idx], sim.inventory, itemInstanceId);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
    } else {
      sim.vehicles[idx] = res.updatedVehicle;
      sim.inventory = res.updatedInventory;
      pushToast(sim, res.message, 'info');
    }
    persistLocalSave();
    handleHudTick();
  };

  const handleTakeFromTrunk = (vehicleId: string, trunkItemId: string) => {
    const sim = simRef.current;
    const idx = sim.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx < 0) return;
    const res = transferFromVehicleTrunk(
      sim.vehicles[idx],
      sim.inventory,
      trunkItemId,
      getPlayerMaxWeight()
    );
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
    } else {
      sim.vehicles[idx] = res.updatedVehicle;
      sim.inventory = res.updatedInventory;
      pushToast(sim, res.message, 'info');
    }
    persistLocalSave();
    handleHudTick();
  };

  // NPC Survivor & Trade Handlers
  const handleRescueNpc = (npcId: string) => {
    const sim = simRef.current;
    const idx = sim.npcs.findIndex((n) => n.id === npcId);
    if (idx < 0) return;
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    const res = rescueAndRecruitNPC(sim.npcs[idx], mainBase, sim.zombies);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.npcs[idx] = res.updatedNpc;
    sim.npcRescuedCount += 1;
    sim.reputation += 15;
    sim.statistics.npcsRescued += 1;
    soundEngine.playSkillLevelUp(true);
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'rescue_npc', npcId, 1);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleAssignNpcJob = (npcId: string, job: NPCJobType) => {
    const sim = simRef.current;
    const idx = sim.npcs.findIndex((n) => n.id === npcId);
    if (idx < 0) return;
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    const res = assignNPCJob(sim.npcs[idx], job, mainBase);
    if (res.success) {
      sim.npcs[idx] = res.updatedNpc;
      pushToast(sim, res.message, 'info');
      persistLocalSave();
      handleHudTick();
    }
  };

  const handleFeedOrHealNpc = (npcId: string, itemCode: string) => {
    const sim = simRef.current;
    const idx = sim.npcs.findIndex((n) => n.id === npcId);
    if (idx < 0) return;
    const res = feedOrHealNPC(sim.npcs[idx], itemCode, sim.inventory);
    if (res.success) {
      sim.npcs[idx] = res.updatedNpc;
      sim.inventory = res.updatedInventory;
      soundEngine.playEatOrHeal();
      pushToast(sim, res.message, 'success');
      persistLocalSave();
      handleHudTick();
    }
  };

  const handleBuyFromNpc = (npcId: string, itemCode: string) => {
    const sim = simRef.current;
    const idx = sim.npcs.findIndex((n) => n.id === npcId);
    if (idx < 0) return;
    const npc = sim.npcs[idx];
    const res = buyItemFromNPC(
      sim.inventory,
      sim.currency,
      itemCode,
      1,
      npc.relationship,
      getPlayerMaxWeight(),
      npc.shopStock
    );
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.currency = res.updatedCurrency;
    if (res.updatedStock) sim.npcs[idx] = { ...npc, shopStock: res.updatedStock };
    sim.statistics.tradesCompleted += 1;
    soundEngine.playLootPickup();
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'trade_item', itemCode, 1);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleSellToNpc = (npcId: string, itemInstanceId: string) => {
    const sim = simRef.current;
    const npc = sim.npcs.find((n) => n.id === npcId);
    if (!npc) return;
    const res = sellItemToNPC(sim.inventory, sim.currency, itemInstanceId, 1, npc.relationship);
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.currency = res.updatedCurrency;
    sim.statistics.tradesCompleted += 1;
    soundEngine.playPickupOrCraft();
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'trade_item', 'any', 1);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleTradeWithNpc = (_npcId: string, offer: NPCTradeOffer) => {
    const sim = simRef.current;
    const res = exchangeItemWithNPC(sim.inventory, offer, getPlayerMaxWeight());
    if (!res.success) {
      pushToast(sim, res.message, 'warning');
      return;
    }
    sim.inventory = res.updatedInventory;
    sim.statistics.tradesCompleted += 1;
    soundEngine.playLootPickup();
    pushToast(sim, res.message, 'success');
    triggerQuestAction(sim, 'trade_item', offer.giveItemCode, 1);
    checkAndUnlockAchievements(sim);
    persistLocalSave();
    handleHudTick();
  };

  const handleGoogleLogin = async (): Promise<{ ok: boolean; error?: string }> => {
    const res = await loginWithFirebaseGoogle();
    if (res.ok && res.redirected) {
      return { ok: true };
    }
    if (res.ok && res.user) {
      firebaseUidRef.current = res.user.uid;
      setFirebaseUid(res.user.uid);
      setIsAuthenticated(true);
      setUserEmail(res.user.email);
      if (res.user.displayName) setCharacterName(res.user.displayName);
      try {
        window.localStorage.setItem('pz_auth_session', JSON.stringify(res.user));
      } catch {
        // ignore
      }
      return { ok: true };
    }
    if (!res.fallbackToLocal) {
      return { ok: false, error: res.error || 'Google Sign-In gagal.' };
    }
    setIsAuthenticated(true);
    setCloudSyncState('local_fallback');
    pushToast(
      simRef.current,
      'Google Sign-In menggunakan sesi lokal AFTERFALL.',
      'info'
    );
    return { ok: true };
  };

  const handleSyncMyLeaderboardScore = useCallback(async () => {
    const sim = simRef.current;
    const uid =
      firebaseUidRef.current ||
      (userEmail ? `local_${userEmail.toLowerCase()}` : `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`);
    const payload = {
      uid,
      displayName: characterName || 'Survivor',
      profession,
      survivorLevel: sim.progression?.level || 1,
      zombieKills: sim.zombieKills || 0,
      bossesDefeated: sim.statistics?.bossesDefeated || 0,
      survivalDays: sim.dayCount || 1,
      stageClearedLevel: sim.progression?.stageClearedLevel || 0,
      evacuated: sim.evacuation?.status === 'evacuated',
      updatedAt: Date.now(),
    };
    const idToken = await getFirebaseIdToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
    await Promise.all([
      Promise.race([
        submitGlobalLeaderboardScore(payload).catch(() => false),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)),
      ]),
      fetch(getApiUrl('/api/leaderboard'), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }).catch(() => null),
    ]);
    pushToast(sim, 'Skor Peringkat Global diperbarui!', 'success');
    handleHudTick();
  }, [characterName, profession, userEmail, handleHudTick]);

  const handleUnlockPerk = useCallback(
    (perkId: string) => {
      const sim = simRef.current;
      const cur = sim.progression || createInitialSurvivorProgression();
      const res = unlockSurvivorPerk(cur, perkId);
      if (!res.ok) {
        pushToast(sim, res.reason || 'Tidak bisa membuka perk', 'warning');
        return;
      }
      sim.progression = res.next;
      sim.perkModifiers = computePerkModifiers(res.next.unlockedPerks);
      soundEngine.playSkillLevelUp(true);
      pushToast(sim, 'Perk baru dibuka & langsung aktif!', 'success');
      persistLocalSave();
      handleHudTick();
    },
    [persistLocalSave, handleHudTick]
  );

  const handleSleepAtBase = useCallback(() => {
    const sim = simRef.current;
    const check = canSleepAtBase({
      playerX: sim.playerX,
      playerZ: sim.playerZ,
      zombies: sim.zombies,
    });
    if (!check.ok) {
      pushToast(sim, check.reason || 'Belum bisa tidur di sini', 'warning');
      return;
    }
    const slept = executeSleepAtBase({
      timeOfDay: sim.timeOfDay,
      dayCount: sim.dayCount,
      attributes: sim.attributes,
      farmingPlots: sim.farmingPlots,
      cropGrowthMult: sim.perkModifiers?.cropGrowthMult || 1.0,
    });
    sim.timeOfDay = slept.timeOfDay;
    sim.dayCount = slept.dayCount;
    sim.attributes = slept.attributes;
    sim.farmingPlots = slept.farmingPlots;
    if (slept.dayAdvanced) {
      sim.quests = rotateDailyChallenges(sim.quests, sim.dayCount);
      if (sim.statistics) sim.statistics.survivalDays = Math.max(sim.statistics.survivalDays, sim.dayCount);
    }
    soundEngine.playEatOrHeal();
    pushToast(
      sim,
      `Istirahat selesai! Bangun Hari ${sim.dayCount} (06:30) · Fatigue 0% · +38 HP`,
      'success'
    );
    persistLocalSave();
    handleHudTick();
  }, [persistLocalSave, handleHudTick]);

  const handleToggleGenerator = useCallback(() => {
    const sim = simRef.current;
    const gen = sim.baseGenerator || createInitialGeneratorState();
    if (!gen.isRunning && gen.fuel <= 0) {
      pushToast(sim, 'BBM Generator habis! Isi dulu dengan Jeriken Bensin.', 'warning');
      return;
    }
    sim.baseGenerator = { ...gen, isRunning: !gen.isRunning };
    soundEngine.playButtonClick();
    pushToast(
      sim,
      sim.baseGenerator.isRunning
        ? 'Generator Markas MENYALA (Lampu & Turret aktif)'
        : 'Generator Markas dimatikan (Hemat BBM)',
      'info'
    );
    persistLocalSave();
    handleHudTick();
  }, [persistLocalSave, handleHudTick]);

  const handleRefuelGenerator = useCallback(() => {
    const sim = simRef.current;
    const gen = sim.baseGenerator || createInitialGeneratorState();
    // If generator needs mechanical maintenance first, repair using Repair Kit / Electronics / Iron
    if ((gen.condition ?? 100) < 60) {
      const rep = repairGeneratorFromInventory(gen, sim.inventory);
      if (rep.ok) {
        sim.baseGenerator = rep.nextGenerator;
        sim.inventory = rep.nextInventory;
        soundEngine.playBuildHammer();
        pushToast(sim, `Generator diservis (Kondisi ${Math.round(rep.nextGenerator.condition ?? 100)}%)`, 'success');
        persistLocalSave();
        handleHudTick();
        return;
      }
    }
    const res = refuelGeneratorFromInventory(gen, sim.inventory);
    if (!res.ok) {
      pushToast(sim, res.reason || 'Gagal mengisi BBM generator', 'warning');
      return;
    }
    sim.baseGenerator = res.nextGenerator;
    sim.inventory = res.nextInventory;
    soundEngine.playPickupOrCraft();
    pushToast(sim, `Generator diisi BBM (${Math.round(res.nextGenerator.fuel)}%)`, 'success');
    persistLocalSave();
    handleHudTick();
  }, [persistLocalSave, handleHudTick]);

  const handleInteractFarmPlot = useCallback(
    (plotId: string) => {
      const sim = simRef.current;
      const plot = sim.farmingPlots.find((p) => p.id === plotId);
      if (!plot) return;
      const res = interactWithFarmingPlot({
        plot,
        inventory: sim.inventory,
        cropYieldBonus: sim.perkModifiers?.cropYieldBonus || 0,
      });
      sim.farmingPlots = sim.farmingPlots.map((p) => (p.id === plotId ? res.nextPlot : p));
      sim.inventory = res.nextInventory;
      if (res.xpGain > 0) {
        awardSurvivorXpToSim(sim, res.xpGain, 'Kebun Markas');
      }
      if (res.action === 'harvested') {
        if (sim.statistics) sim.statistics.resourcesCollected += res.yieldQty;
        triggerCharacterSkillGain(sim, 'Farming', 0.25, 'Panen Kebun');
        pushLootNotification(sim, 'hasil_panen_segar', 'Hasil Panen Segar', res.yieldQty);
      }
      soundEngine.playPickupOrCraft();
      pushToast(sim, res.message, res.action === 'harvested' ? 'success' : 'info');
      persistLocalSave();
      handleHudTick();
    },
    [persistLocalSave, handleHudTick]
  );

  const handleStartEvacuation = useCallback(() => {
    const sim = simRef.current;
    const cur = sim.evacuation || createInitialEvacuationState();
    if (cur.status !== 'idle') return;
    sim.evacuation = startEvacuationHoldout(cur);
    soundEngine.playSkillLevelUp(true);
    pushToast(
      sim,
      'SINYAL EVAKUASI DIKIRIM! Bertahan di Menara Radio Benteng Garuda sampai helikopter tiba!',
      'critical'
    );
    handleHudTick();
  }, [handleHudTick]);

  const handleEvacuationVictory = useCallback(() => {
    setVictoryModalOpen(true);
    persistLocalSave();
    void handleSyncMyLeaderboardScore();
    handleHudTick();
  }, [persistLocalSave, handleSyncMyLeaderboardScore, handleHudTick]);

  const handleStartStageDefenseMode = useCallback(
    (startLevel?: number) => {
      const sim = simRef.current;
      const lv = Math.max(1, startLevel || (sim.progression?.stageClearedLevel || 0) + 1);
      sim.stageMode = createInitialStageModeState(true, lv);
      sim.playerX = -14;
      sim.playerZ = -6.8;
      setActiveModal('none');
      setGameState('playing');
      pushToast(sim, `MODE STAGE DEFENSE: LEVEL ${lv} SIAP!`, 'warning');
      handleHudTick();
    },
    [handleHudTick]
  );

  const handleStartNextStage = useCallback(() => {
    const sim = simRef.current;
    const nextLv = (sim.stageMode?.stageLevel || 1) + 1;
    sim.stageMode = createInitialStageModeState(true, nextLv);
    sim.stageMode.prepSecondsLeft = 8;
    pushToast(sim, `Bersiap untuk STAGE LEVEL ${nextLv}!`, 'info');
    handleHudTick();
  }, [handleHudTick]);

  // Minecraft-style 3x3 Crafting Table Grid handler
  const handleGridCraft = useCallback(
    (cells: (string | null)[]) => {
      const sim = simRef.current;
      const res = executeMinecraftGridCraft(cells, sim.inventory);
      if (!res.ok) {
        pushToast(sim, res.message, 'warning');
        return;
      }
      sim.inventory = res.updatedInventory;
      if (res.pattern) {
        const def = INDONESIAN_ITEMS[res.pattern.resultItemCode];
        pushLootNotification(
          sim,
          res.pattern.resultItemCode,
          def?.name || res.pattern.resultItemCode,
          res.pattern.resultQuantity || 1
        );
      }
      soundEngine.playPickupOrCraft();
      awardSurvivorXpToSim(sim, 22, 'Meja Craft 3×3');
      triggerCharacterSkillGain(sim, 'Carpentry', 0.25, 'Grid 3×3');
      pushToast(sim, res.message, 'success');
      persistLocalSave();
      handleHudTick();
    },
    [persistLocalSave, handleHudTick]
  );

  // Main Menu Armory Shop & Permanent Upgrades handlers
  const handleEquipShopWeapon = useCallback(
    (itemCode: string) => {
      const sim = simRef.current;
      const def = INDONESIAN_ITEMS[itemCode];
      if (!def?.weaponStats) return;
      let existing = sim.inventory.find((i) => i.itemCode === itemCode);
      if (!existing) {
        sim.inventory = addMaterialToInventory(sim.inventory, itemCode, 1);
        existing = sim.inventory.find((i) => i.itemCode === itemCode);
      }
      if (existing) {
        handleEquipItem(existing);
      }
      persistLocalSave();
      handleHudTick();
    },
    [handleEquipItem, persistLocalSave, handleHudTick]
  );

  const handleBuyShopWeapon = useCallback(
    (itemCode: string, price: number) => {
      let bought = false;
      setMetaProfile((prev) => {
        if (prev.coins < price || prev.ownedShopWeapons.includes(itemCode)) return prev;
        bought = true;
        return savePersistentMetaProfile({
          ...prev,
          coins: prev.coins - price,
          ownedShopWeapons: [...prev.ownedShopWeapons, itemCode],
        });
      });
      const sim = simRef.current;
      const def = INDONESIAN_ITEMS[itemCode];
      if (def) {
        if (!sim.inventory.some((i) => i.itemCode === itemCode)) {
          sim.inventory = addMaterialToInventory(sim.inventory, itemCode, 1);
        }
        const newlyAdded = sim.inventory.find((i) => i.itemCode === itemCode);
        if (newlyAdded && (def.weaponStats || def.equipmentStats)) {
          handleEquipItem(newlyAdded);
        }
        if (bought) {
          pushToast(sim, `Berhasil membeli & memakai ${def.name}!`, 'success');
        }
      }
      persistLocalSave();
      handleHudTick();
    },
    [handleEquipItem, persistLocalSave, handleHudTick]
  );

  const handleBuyShopOutfit = useCallback(
    (outfitId: string, price: number, patch: Partial<CharacterAppearance>) => {
      setMetaProfile((prev) => {
        if (prev.coins < price || prev.ownedOutfits.includes(outfitId)) return prev;
        return savePersistentMetaProfile({
          ...prev,
          coins: prev.coins - price,
          ownedOutfits: [...prev.ownedOutfits, outfitId],
        });
      });
      setAppearance((prev) => {
        const next = { ...prev, ...patch };
        try {
          window.localStorage.setItem('pz_appearance', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const handleApplyShopOutfit = useCallback((patch: Partial<CharacterAppearance>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem('pz_appearance', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleBuyPermanentUpgrade = useCallback((key: keyof PermanentUpgradesState, price: number) => {
    setMetaProfile((prev) => {
      const curLv = prev.upgrades[key] || 0;
      if (prev.coins < price || curLv >= 5) return prev;
      return savePersistentMetaProfile({
        ...prev,
        coins: prev.coins - price,
        upgrades: {
          ...prev.upgrades,
          [key]: curLv + 1,
        },
      });
    });
  }, []);

  const handleStartCampaignLevel = useCallback(
    (level: number) => {
      const spec = getCampaignLevelSpec(level);
      setLevelSelectOpen(false);
      setCampaignClearModal(null);
      setActiveModal('none');
      void runRealLoadingSequence({
        loadWorld: () => {
          const sim = simRef.current;
          const freshBuildings = generateInitialBuildings();
          const freshBase = freshBuildings.find((b) => b.isMainBase) || freshBuildings[0];
          const parsedSeed = parseWorldSeed(String(20260700 + level * 17));
          sim.difficulty = difficulty;
          sim.gameMode = 'survival';
          sim.worldSeed = parsedSeed;
          sim.chunkDeltas = {};
          sim.loadedChunkKeys = [];
          sim.chunkProps = [];
          sim.fallingTrees = [];
          sim.activeTimedActivity = null;
          sim.buildings = freshBuildings;
          sim.personalStorage = createInitialPersonalStorage(freshBase);
          sim.containers = [
            ...generateInitialContainers(),
            generateChunkLootContainer(0, 0),
            createInitialSupplyEventCrate(),
          ];
          sim.vehicles = generateInitialVehicles();
          sim.resourceNodes = generateWorldResourceNodes(freshBuildings);
          const initialStream = syncActiveWorldChunks({
            worldSeed: parsedSeed,
            playerX: -14,
            playerZ: -6.8,
            loadedChunkKeys: [],
            chunkDeltas: {},
            buildings: freshBuildings,
            resourceNodes: sim.resourceNodes,
            containers: sim.containers,
            chunkProps: [],
          });
          sim.loadedChunkKeys = initialStream.loadedChunkKeys;
          sim.resourceNodes = initialStream.resourceNodes;
          sim.containers = initialStream.containers;
          sim.chunkProps = initialStream.chunkProps;
          sim.currentLocationId = 'residential';
          sim.currentLocationName = spec.regionHint;
          sim.visitedLocations = ['residential'];
          return `${spec.title} · Target ${spec.zombieTarget} Zombie + Boss`;
        },
        prepareEnv: () => {
          const sim = simRef.current;
          sim.dayCount = 1;
          sim.timeOfDay = 8.5;
          sim.weather = level >= 7 ? 'Kabut' : level % 3 === 0 ? 'Hujan' : 'Cerah';
          const campPrep = resolveOutbreakPrepSeconds(12);
          sim.zombies = [];
          sim.outbreakState = createInitialOutbreakState(campPrep, Math.min(5, Math.max(2, Math.round(campPrep * 0.35))), -14, -6.8);
          sim.npcs = createExpandedNPCs();
          sim.quests = createInitialQuests();
          sim.dynamicEvents = createInitialWorldEvents();
          sim.discoveredChunks = new Set(['0,0']);
          sim.stageMode = createInitialStageModeState(false, level);
          sim.campaignLevel = level;
          sim.campaignKills = 0;
          sim.campaignBossSpawned = false;
          sim.campaignBossDefeated = false;
          sim.cameraZoom = clamp(controlSettings.defaultCameraZoom || 1.18, 0.62, 2.85);
          if (sim.baseSiegeState) {
            sim.baseSiegeState.phase = 'EXPLORATION';
            sim.baseSiegeState.waveNumber = 1;
            sim.baseSiegeState.cycleDurationSeconds = spec.raidIntervalSeconds;
            sim.baseSiegeState.countdownSeconds = spec.raidIntervalSeconds;
            sim.baseSiegeState.zombiesRemainingInWave = 0;
          }
          return `Raid Markas tiap ${Math.round(spec.raidIntervalSeconds / 60)}m · Boss: ${spec.bossName}`;
        },
        loadPlayer: () => {
          const sim = simRef.current;
          sim.playerX = -14;
          sim.playerZ = -6.8;
          sim.currency = metaProfile.coins;
          sim.metaUpgradeBonuses = {
            maxHpBonus: metaProfile.upgrades.hpLv * 20,
            carryKgBonus: metaProfile.upgrades.carryLv * 5,
            damageMult: 1 + metaProfile.upgrades.damageLv * 0.12,
            speedMult: 1 + metaProfile.upgrades.speedLv * 0.06,
            staminaRegenBonus: metaProfile.upgrades.staminaLv * 0.15,
          };
          sim.attributes = {
            health: 100,
            hunger: 95,
            thirst: 95,
            fatigue: 5,
            stamina: 100,
            stress: 5,
            panic: 0,
            bodyTemp: 36.8,
            infection: 0,
            pain: 0,
            bleeding: false,
            isSakit: false,
            rainExposureSeconds: 0,
          };
          let inv = generateInitialInventory();
          for (const ownedCode of metaProfile.ownedShopWeapons) {
            if (!INDONESIAN_ITEMS[ownedCode]) continue;
            if (!inv.some((it) => it.itemCode === ownedCode)) {
              inv = addMaterialToInventory(inv, ownedCode, 1);
            }
          }
          sim.inventory = inv;
          sim.attributes.defense = calculateEquipmentBonuses(sim.inventory).defense;
          sim.vitalLifecycle = createInitialVitalLifecycle(difficulty);
          sim.zombieKills = 0;
          sim.survivalSeconds = 0;
          pushToast(
            sim,
            `👑 ${spec.title} DIMULAI! Kalahkan ${spec.zombieTarget} zombie lalu tumbangkan ${spec.bossName}!`,
            'warning'
          );
          return `${characterName} siap bertempur di Level ${level}`;
        },
      });
    },
    [characterName, controlSettings, difficulty, metaProfile, runRealLoadingSequence]
  );

  // Browser tab-close / refresh guard while actively playing
  useEffect(() => {
    if (gameState !== 'playing') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [gameState]);

  // Real-Time Social Presence, Friend Requests & Squad Invites (Firestore)
  useEffect(() => {
    if (!firebaseUid) return;
    const activeWep =
      simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
        ?.itemCode || 'parang_baja';
    const syncPresence = () => {
      void publishSocialProfile({
        uid: firebaseUid,
        displayName: characterName || 'Survivor',
        profession,
        level: simRef.current.progression?.level || 1,
        status: gameState === 'playing' ? 'in_game' : squadLobbyOpen ? 'in_lobby' : 'online',
        lobbyCode: activeSquadLobby?.code || null,
        equippedWeaponCode: activeWep,
        appearance,
      });
    };
    syncPresence();
    const hb = window.setInterval(syncPresence, 45_000);
    const unsubSocial = subscribeSocialRealtime(firebaseUid, {
      onRequests: setFriendRequests,
      onFriends: setFriendsList,
      onInvites: setLobbyInvites,
    });
    return () => {
      window.clearInterval(hb);
      unsubSocial();
    };
  }, [firebaseUid, characterName, profession, appearance, gameState, squadLobbyOpen, activeSquadLobby?.code]);

  // Real-Time 4-Player Squad Lobby Listener + Auto-Launch Match for Squadmates
  useEffect(() => {
    if (!activeSquadLobby?.code || !firebaseUid) return;
    const unsub = subscribeSquadLobbyRealtime(activeSquadLobby.code, (nextLobby) => {
      setActiveSquadLobby(nextLobby);
      if (
        nextLobby &&
        nextLobby.status === 'in_game' &&
        nextLobby.matchStartNonce > lastSquadStartNonceRef.current &&
        nextLobby.hostUid !== firebaseUid
      ) {
        lastSquadStartNonceRef.current = nextLobby.matchStartNonce;
        setSquadLobbyOpen(false);
        if (nextLobby.gameMode === 'campaign') {
          handleStartCampaignLevel(nextLobby.campaignLevel || 1);
        } else {
          handleStartNewGame();
        }
      }
    });
    return unsub;
  }, [activeSquadLobby?.code, firebaseUid, handleStartCampaignLevel, handleStartNewGame]);

  // Firestore Real-Time In-Game Squad Co-op Sync (Works 100% on Vercel without separate WS server!)
  useEffect(() => {
    if (gameState !== 'playing' || !activeSquadLobby?.code || !firebaseUid) return;
    return subscribeSquadInGamePositions(activeSquadLobby.code, firebaseUid, (remotes) => {
      simRef.current.remotePlayers = {
        ...simRef.current.remotePlayers,
        ...remotes,
      };
    });
  }, [gameState, activeSquadLobby?.code, firebaseUid]);

  const handleCampaignLevelCleared = useCallback(
    (clearedLevel: number) => {
      const sim = simRef.current;
      const spec = getCampaignLevelSpec(clearedLevel);
      const rewardDef = INDONESIAN_ITEMS[spec.rewardItemCode];
      setMetaProfile((prev) => unlockNextCampaignLevel(prev, clearedLevel));
      sim.currency = (sim.currency || 0) + spec.rewardCoins;
      if (rewardDef) {
        sim.inventory = addMaterialToInventory(sim.inventory, spec.rewardItemCode, 1);
      }
      const nextLv = Math.min(CAMPAIGN_LEVELS.length, clearedLevel + 1);
      triggerCelebrationBanner(
        `LEVEL ${clearedLevel} SELESAI!`,
        `+${spec.rewardCoins} KPN · Level ${nextLv} Terbuka!`,
        'green'
      );
      setCampaignClearModal({
        level: clearedLevel,
        nextLevel: nextLv,
        rewardCoins: spec.rewardCoins,
        rewardItemName: rewardDef?.name || spec.rewardItemCode,
      });
      persistLocalSave();
      void handleSyncMyLeaderboardScore();
      handleHudTick();
    },
    [handleHudTick, handleSyncMyLeaderboardScore, persistLocalSave, triggerCelebrationBanner]
  );

  const handleSendTacticalPing = useCallback(
    (kind: TacticalPingKind) => {
      const sim = simRef.current;
      const labels: Record<TacticalPingKind, string> = {
        help: 'Butuh Bantuan / Medkit!',
        boss: 'AWAS ADA BOSS DI SINI!',
        rally: 'Kumpul di Lokasi Ini!',
        loot: 'Ada Loot Bagus di Sini!',
      };
      const label = labels[kind];
      const localPing = {
        id: `ping_${Date.now()}`,
        senderName: characterName || 'Survivor',
        kind,
        label,
        x: Math.round(sim.playerX * 10) / 10,
        z: Math.round(sim.playerZ * 10) / 10,
        createdAt: Date.now(),
        durationMs: 12000,
      };
      sim.worldPings = [...(sim.worldPings || []).slice(-6), localPing];
      soundEngine.playButtonClick();
      pushToast(sim, `[PING] ${localPing.senderName}: ${label}`, 'info');
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'player:ping',
            kind,
            label,
            x: localPing.x,
            z: localPing.z,
          })
        );
      }
      handleHudTick();
    },
    [characterName, handleHudTick]
  );

  useEffect(() => {
    const merged = mergeDailyRewardStates(
      readMergedDailyReward(userEmail),
      dailyRewardRef.current
    );
    dailyRewardRef.current = merged;
    simRef.current.dailyReward = merged;
    setDailyReward(merged);
  }, [userEmail]);

  const handleClaimDailyReward = useCallback(() => {
    const sim = simRef.current;
    const latestCurrent = mergeDailyRewardStates(
      readMergedDailyReward(userEmailRef.current),
      dailyRewardRef.current
    );
    const res = claimDailyRewardState(latestCurrent);
    if (!res.ok || !res.tier) {
      dailyRewardRef.current = latestCurrent;
      sim.dailyReward = latestCurrent;
      setDailyReward(latestCurrent);
      pushToast(sim, 'Hadiah harian hari ini sudah diklaim!', 'info');
      return;
    }
    const tier = res.tier;
    sim.currency = (sim.currency || 0) + tier.currency;
    sim.inventory = addMaterialToInventory(sim.inventory, tier.itemCode, tier.itemQty);
    const unlockedWeapons: string[] = [];
    if (INDONESIAN_ITEMS[tier.itemCode]?.weaponStats || INDONESIAN_ITEMS[tier.itemCode]?.equipmentStats) {
      unlockedWeapons.push(tier.itemCode);
    }
    for (const bonus of tier.bonusItems || []) {
      sim.inventory = addMaterialToInventory(sim.inventory, bonus.itemCode, bonus.qty);
      if (INDONESIAN_ITEMS[bonus.itemCode]?.weaponStats || INDONESIAN_ITEMS[bonus.itemCode]?.equipmentStats) {
        unlockedWeapons.push(bonus.itemCode);
      }
    }
    // Credit Daily KPN coins & unlocked weapon/gear rewards to Main Menu Meta Profile immediately
    setMetaProfile((prev) =>
      savePersistentMetaProfile({
        ...prev,
        coins: prev.coins + tier.currency,
        ownedShopWeapons: Array.from(new Set([...prev.ownedShopWeapons, ...unlockedWeapons])),
      })
    );
    awardSurvivorXpToSim(sim, tier.xp, `Hadiah Harian Hari ${tier.day}`);
    // Synchronously update refs + storage BEFORE persistLocalSave / cloud upload so refresh never reverts claim
    dailyRewardRef.current = res.next;
    sim.dailyReward = res.next;
    setDailyReward(res.next);
    try {
      const serialized = JSON.stringify(res.next);
      window.localStorage.setItem('pz_daily_reward', serialized);
      window.localStorage.setItem(getDailyRewardStorageKey(userEmailRef.current), serialized);
    } catch {
      // ignore
    }
    const itemDef = INDONESIAN_ITEMS[tier.itemCode];
    pushLootNotification(sim, tier.itemCode, itemDef?.name || tier.itemCode, tier.itemQty);
    soundEngine.playSkillLevelUp(true);
    pushToast(
      sim,
      `Hadiah Hari ${tier.day} Diklaim! +${tier.currency} KPN · +${tier.xp} XP · +${1 + (tier.bonusItems?.length || 0)} Paket Item!`,
      'success'
    );
    persistLocalSave();
    if (firebaseUidRef.current) {
      const freshSnap = buildUnifiedSaveSnapshot();
      void savePlayerCloudSnapshot({
        uid: firebaseUidRef.current,
        email: userEmailRef.current || 'survivor@afterfall.id',
        displayName: characterNameRef.current || 'Survivor',
        snapshot: { ...freshSnap, dailyReward: res.next },
      });
    }
    handleHudTick();
  }, [buildUnifiedSaveSnapshot, persistLocalSave, handleHudTick]);

  const handleSwitchMainTab = useCallback((tab: MainMenuTabId) => {
    setShopModalOpen(false);
    setLevelSelectOpen(false);
    setSquadLobbyOpen(false);
    setMpLobbyOpen(false);
    setActiveModal('none');
    if (tab === 'character') {
      setActiveModal('character');
    } else if (tab === 'campaign') {
      setLevelSelectOpen(true);
    } else if (tab === 'squad') {
      openMultiplayerLobby();
    } else if (tab === 'shop') {
      setShopModalOpen(true);
    } else if (tab === 'daily') {
      setLeaderboardInitialTab('daily');
      setActiveModal('daily');
    } else if (tab === 'settings') {
      setActiveModal('settings');
    }
  }, [openMultiplayerLobby]);

  const nearbyContainers = simRef.current.containers.filter(
    (c) => Math.hypot(c.x - simRef.current.playerX, c.z - simRef.current.playerZ) <= 18
  );
  const inspectedVehicle =
    simRef.current.vehicles.find((v) => v.id === activeVehicleId) || null;
  const latestDeathBag =
    simRef.current.deathDropMarkers[simRef.current.deathDropMarkers.length - 1] || null;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090c0a] text-[#e7e5df] select-none">
      {quotaExceeded && (
        <div
          role="alert"
          className="fixed top-0 inset-x-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-4 py-2 text-xs flex items-center justify-between gap-4"
        >
          <span>Google Maps quota reached. Switch to Tactical Map.</span>
        </div>
      )}

      {/* 2D Isometric Pixel Art World Engine */}
      <IsometricEngine
        simRef={simRef}
        actionTriggerRef={actionTriggerRef}
        onHudTick={handleHudTick}
        onOpenContainer={(id) => {
          setActiveContainerId(id);
          setInventoryInitialTab('loot');
          setActiveModal('inventory');
        }}
        onOpenNpc={(id) => {
          setSelectedNpcId(id);
          setActiveModal('npc');
        }}
        onOpenVehicle={(id) => {
          setActiveVehicleId(id);
          setActiveModal('vehicle');
        }}
        onOpenMarkasUpgrade={() => {
          setCraftingInitialTab('markas_upgrade');
          setActiveModal('crafting');
        }}
        onOpenWorkshopCraft={() => {
          setCraftingInitialTab('crafting');
          setActiveModal('crafting');
        }}
        onCampaignLevelCleared={handleCampaignLevelCleared}
        onRecoverDeathBag={handleRecoverDeathBag}
        onReviveTeammate={handleReviveTeammate}
        onPlayerDowned={(bleedoutSec) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({ type: 'player:downed', bleedoutSeconds: bleedoutSec })
            );
          }
        }}
        onPlayerDied={() => {
          persistLocalSave();
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'player:died' }));
          }
        }}
        onGameOver={() => {
          setActiveModal('none');
          setGameState('gameover');
        }}
        onTutorialAction={emitTutorialAction}
        onSleepAtBase={handleSleepAtBase}
        onToggleGenerator={handleToggleGenerator}
        onInteractFarmPlot={handleInteractFarmPlot}
        onStartEvacuation={handleStartEvacuation}
        onEvacuationVictory={handleEvacuationVictory}
        onConfirmBuildPlacement={handleConfirmBuildPlacement}
        onCancelBuildPlacement={handleCancelBuildPlacement}
        onStageCleared={(clearedStageLv) => {
          setMetaProfile((prev) => unlockNextCampaignLevel(prev, clearedStageLv, 60));
          persistLocalSave();
          void handleSyncMyLeaderboardScore();
        }}
        onBroadcastWorldSync={(payload) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'world:sync',
                ...payload,
              })
            );
          }
        }}
        onBroadcastMove={(payload) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            const myRole = mpPartyRef.current?.members.find(
              (m) => m.playerId === mpPlayerIdRef.current
            )?.role;
            wsRef.current.send(
              JSON.stringify({
                type: 'player:move',
                username: characterName,
                shirtColor: appearance.shirtColor,
                appearance,
                partyRole: myRole,
                ...payload,
              })
            );
          }
          const broadcastCode = activeSquadLobby?.code || (mpTransportMode === 'firestore' ? activeRoomCode : '');
          if (broadcastCode && firebaseUidRef.current) {
            publishSquadInGamePosition(broadcastCode, firebaseUidRef.current, {
              username: characterName || 'Survivor',
              shirtColor: appearance.shirtColor,
              ...payload,
            });
          }
        }}
      />

      {/* MOBILE LANDSCAPE ORIENTATION LOCK & GUARD (Active from Splash through Gameplay) */}
      <MobileLandscapeGuard />

      {/* REAL-LOADING CINEMATIC SPLASH SCREEN */}
      {showSplash && gameState === 'title' && (
        <SplashScreen
          onComplete={(summary) => {
            if (summary.restoredEmail) {
              setTitleInitialScreen('landing');
              refreshSavedWorlds(summary.restoredEmail);
            } else {
              refreshSavedWorlds('offline_local');
            }
            setShowSplash(false);
          }}
        />
      )}

      {/* TITLE SCREEN */}
      {gameState === 'title' && (
        <TitleScreen
          key={titleInitialScreen}
          initialMenuScreen={titleInitialScreen}
          forceOpenAuthSignal={openAuthSignal}
          characterName={characterName}
          setCharacterName={setCharacterName}
          profession={profession}
          setProfession={setProfession}
          appearance={appearance}
          setAppearance={setAppearance}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          gameMode={gameMode}
          setGameMode={setGameMode}
          worldSeedInput={worldSeedInput}
          setWorldSeedInput={setWorldSeedInput}
          worldConfig={worldConfig}
          setWorldConfig={setWorldConfig}
          savedWorlds={savedWorlds}
          worldLoadError={worldLoadError}
          onSelectSavedWorld={handleSelectSavedWorld}
          onDeleteSavedWorld={handleDeleteSavedWorld}
          onStartConfiguredWorld={handleStartConfiguredWorld}
          onOfflineProfileLogin={(displayName, remember) => {
            const cleanName = displayName.trim() || 'Raka Pratama';
            const offlineEmail = 'offline@afterfall.local';
            setIsAuthenticated(true);
            setUserEmail(offlineEmail);
            setCharacterName(cleanName);
            setCloudSyncState('local_fallback');
            if (remember) {
              try {
                window.localStorage.setItem(
                  'pz_auth_session',
                  JSON.stringify({
                    uid: 'offline_local_uid',
                    email: offlineEmail,
                    displayName: cleanName,
                    role: 'USER',
                    provider: 'offline',
                  })
                );
              } catch {
                // ignore
              }
            }
            refreshSavedWorlds(offlineEmail);
          }}
          graphicsPreset={graphicsPreset}
          setGraphicsPreset={setGraphicsPreset}
          pixelResolutionMode={pixelResolutionMode}
          setPixelResolutionMode={setPixelResolutionMode}
          audioSettings={audioSettings}
          onUpdateAudioSettings={handleUpdateAudioSettings}
          controlSettings={controlSettings}
          onUpdateControlSettings={handleUpdateControlSettings}
          isAuthenticated={isAuthenticated}
          userEmail={userEmail}
          cloudSyncState={cloudSyncState}
          totalZombieKills={simRef.current.zombieKills}
          totalSurvivalSeconds={simRef.current.survivalSeconds}
          lastWorldName={lastWorldName}
          hasSavedProgress={hasSavedProgress}
          markasLevel={
            (simRef.current.buildings.find((b) => b.isMainBase) || simRef.current.buildings[0])
              ?.level || 1
          }
          markasTier={
            (simRef.current.buildings.find((b) => b.isMainBase) || simRef.current.buildings[0])
              ?.materialTier || 'Kayu'
          }
          siegeCycleMinutes={Math.round(
            (simRef.current.baseSiegeState?.cycleDurationSeconds || 600) / 60
          )}
          onSetSiegeCycleMinutes={(mins) => {
            if (simRef.current.baseSiegeState) {
              simRef.current.baseSiegeState.cycleDurationSeconds = mins * 60;
              simRef.current.baseSiegeState.countdownSeconds = mins * 60;
            }
            handleHudTick();
          }}
          onEmailAuthSuccess={(user) => {
            setIsAuthenticated(true);
            setUserEmail(user.email || 'survivor@nusantara.id');
            if (user.displayName) setCharacterName(user.displayName);
            if (user.provider?.startsWith('firebase')) {
              firebaseUidRef.current = user.uid;
              setFirebaseUid(user.uid);
            } else {
              setCloudSyncState('local_fallback');
            }
            try {
              window.localStorage.setItem('pz_auth_session', JSON.stringify(user));
            } catch {
              // ignore
            }
            if (user.isNewRegistration) {
              pendingAfterIntroRef.current = null;
              setStoryIntroOpen(true);
            }
          }}
          onLogout={() => {
            void logoutFromFirebase();
            firebaseUidRef.current = null;
            setFirebaseUid(null);
            setCloudSyncState('idle');
            setIsAuthenticated(false);
            try {
              window.localStorage.removeItem('pz_auth_session');
            } catch {
              // ignore
            }
          }}
          onGoogleLogin={handleGoogleLogin}
          onContinueGame={handleContinueGame}
          onStartNewGame={() => {
            if (gameMode === 'horde') {
              handleStartStageDefenseMode(1);
              return;
            }
            const seen =
              typeof window !== 'undefined' &&
              window.localStorage.getItem('pz_story_intro_seen') === '1';
            if (gameMode === 'story' || !seen) {
              pendingAfterIntroRef.current = () => handleStartNewGame();
              setStoryIntroOpen(true);
            } else {
              handleStartNewGame();
            }
          }}
          onOpenMultiplayer={openMultiplayerLobby}
          onOpenCharacterPanel={() => setActiveModal('character')}
          onPlayStoryIntro={() => {
            pendingAfterIntroRef.current = null;
            setStoryIntroOpen(true);
          }}
          survivorLevel={simRef.current.progression?.level || 1}
          stageClearedLevel={simRef.current.progression?.stageClearedLevel || 0}
          dailyRewardClaimable={canClaimDailyReward(dailyReward)}
          onStartStageDefenseMode={handleStartStageDefenseMode}
          onOpenLeaderboard={() => {
            setLeaderboardInitialTab('leaderboard');
            setActiveModal('leaderboard');
          }}
          onOpenDailyReward={() => {
            setLeaderboardInitialTab('daily');
            setActiveModal('daily');
          }}
          metaProfile={metaProfile}
          onOpenShop={() => setShopModalOpen(true)}
          onOpenLevelSelect={() => setLevelSelectOpen(true)}
          onOpenSquadLobby={openMultiplayerLobby}
          onOpenSettings={() => setActiveModal('settings')}
          squadMemberCount={
            mpParty
              ? mpParty.members.length
              : activeSquadLobby
              ? Object.keys(activeSquadLobby.members || {}).length
              : 1
          }
          pendingSocialNotifCount={friendRequests.length + lobbyInvites.length + mpPendingInvites.length}
          tutorialProgress={tutorialProgress}
          onReplayTutorialFromMenu={(moduleId) => {
            const next = replayTutorialModule(tutorialProgressRef.current, moduleId, true);
            tutorialProgressRef.current = next;
            setTutorialProgress(next);
            saveStoredTutorialProgress(next);
            handleContinueGame();
          }}
          onToggleContextualHints={() => {
            setTutorialProgress((prev) => ({
              ...prev,
              contextualEnabled: !prev.contextualEnabled,
              updatedAt: Date.now(),
            }));
          }}
          onResetTutorialProgress={() => {
            const fresh = resetTutorialProgress();
            tutorialProgressRef.current = fresh;
            setTutorialProgress(fresh);
            saveStoredTutorialProgress(fresh);
            setActiveContextualHint(null);
          }}
          equippedWeaponCode={
            simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
              ?.itemCode || 'parang_baja'
          }
          hasArmor={simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
          )}
          hasHelmet={simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
          )}
          hasBackpack={simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
          )}
        />
      )}

      {/* REAL LOADING SCREEN (Connected to actual world/environment/audio/player init) */}
      <GameLoadingScreen
        visible={gameState === 'loading'}
        progress={loadingProgress}
        stageLabel={loadingStage}
        detailText={loadingDetail}
        difficultyLabel={simRef.current.difficulty}
      />

      {/* ULTRA-CLEAN GAMEPLAY HUD (Auto-adapts Desktop vs Mobile Landscape Dual-Thumb) */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <GameHUD
          sim={simRef.current}
          characterName={characterName}
          profession={profession}
          activeServerName={activeServerName || 'Solo Sector'}
          onlineCount={activeRoomCode && wsConnected ? Object.keys(simRef.current.remotePlayers).length + 1 : 0}
          announcement={announcement}
          isMuted={audioSettings.isMuted}
          onToggleMute={() => handleUpdateAudioSettings({ isMuted: !audioSettings.isMuted })}
          onAttack={() => {
            actionTriggerRef.current.attack = true;
          }}
          onAttackStart={() => {
            actionTriggerRef.current.attack = true;
            actionTriggerRef.current.attackHeld = true;
          }}
          onAttackEnd={() => {
            actionTriggerRef.current.attackHeld = false;
          }}
          onInteract={() => {
            actionTriggerRef.current.interact = true;
          }}
          onDodge={() => {
            actionTriggerRef.current.dodge = true;
          }}
          onToggleLockTarget={() => {
            actionTriggerRef.current.toggleLockTarget = true;
          }}
          onReload={() => {
            actionTriggerRef.current.reload = true;
          }}
          onZoomChange={(delta) => {
            actionTriggerRef.current.zoomDelta = (actionTriggerRef.current.zoomDelta || 0) + delta;
            handleHudTick();
          }}
          onToggleFlashlight={() => {
            actionTriggerRef.current.toggleFlashlight = true;
          }}
          onCycleWeather={() => {
            simRef.current.weather = cycleNextWeather(simRef.current.weather);
            pushToast(simRef.current, `Weather: ${simRef.current.weather}`, 'info');
            handleHudTick();
          }}
          onCyclePixelResolution={() => {
            const nextMode = cycleNextPixelResolution(
              simRef.current.pixelResolutionMode || 'PIXEL_32BIT'
            );
            simRef.current.pixelResolutionMode = nextMode;
            setPixelResolutionMode(nextMode);
            pushToast(simRef.current, getPixelResolutionMeta(nextMode).shortLabel, 'info');
            handleHudTick();
          }}
          trackedQuestId={trackedQuestId}
          onOpenModal={(modal) => {
            if (modal === 'pause') setGameState('paused');
            else if (modal === 'storage') {
              setInventoryInitialTab('personal');
              setActiveModal('inventory');
            } else if (modal === 'achievements') {
              setJournalInitialTab('achievements');
              setActiveModal('journal');
            } else if (modal === 'crafting') {
              setCraftingInitialTab('crafting');
              setActiveModal('crafting');
            } else if (modal === 'journal') {
              setJournalInitialTab('main');
              setActiveModal('journal');
            } else if (modal === 'leaderboard') {
              setLeaderboardInitialTab('leaderboard');
              setActiveModal('leaderboard');
            } else if (modal === 'daily') {
              setLeaderboardInitialTab('daily');
              setActiveModal('daily');
            } else if (modal === 'vehicle') {
              if (simRef.current.drivingVehicleId) {
                setActiveVehicleId(simRef.current.drivingVehicleId);
              }
              setActiveModal('vehicle');
            } else {
              setActiveModal(modal);
            }
          }}
          onOpenMarkasUpgrade={() => {
            setCraftingInitialTab('markas_upgrade');
            setActiveModal('crafting');
          }}
          onSendTacticalPing={handleSendTacticalPing}
          onStartNextStage={handleStartNextStage}
          onStartStageNow={() => {
            if (simRef.current.stageMode?.enabled) {
              simRef.current.stageMode.prepSecondsLeft = 0;
              handleHudTick();
            }
          }}
          onToggleStageMode={() => {
            const sim = simRef.current;
            if (sim.stageMode?.enabled) {
              sim.stageMode = { ...sim.stageMode, enabled: false };
              pushToast(sim, 'Mode Stage Defense dihentikan (kembali ke Open World)', 'info');
            } else {
              const lv = (sim.progression?.stageClearedLevel || 0) + 1;
              sim.stageMode = createInitialStageModeState(true, lv);
              pushToast(sim, `Stage Defense Level ${lv} aktif!`, 'warning');
            }
            handleHudTick();
          }}
          onTriggerZombieSiegeNow={handleTriggerZombieSiegeNow}
          onConfirmBuildPlacement={handleConfirmBuildPlacement}
          onCancelBuildPlacement={handleCancelBuildPlacement}
          onEquipNextWeapon={handleEquipNextWeapon}
          onQuickUseHotbarItem={handleQuickUseHotbarItem}
          quickSlots={quickSlots}
          hudSettings={hudSettings}
          isEditingHud={hudEditorOpen && gameState === 'playing'}
          selectedHudElement={selectedHudElement}
          onSelectHudElement={setSelectedHudElement}
          onUpdateHudSettings={(next) => {
            setHudSettings(next);
            simRef.current.hudSettings = next;
            handleHudTick();
          }}
          onActivateQuickSlot={handleActivateQuickSlot}
          onOpenHudEditor={() => {
            hudBackupRef.current = {
              ...hudSettings,
              elements: { ...(hudSettings.elements || {}) },
            };
            setHudEditorOpen(true);
          }}
          onSaveProgress={handleSaveProgress}
          saveStatusText={saveStatusText}
          cloudSyncState={cloudSyncState}
        />
      )}

      {/* LIVE EDIT HUD OVERLAY (Real-Time Custom HUD Editor with Drag & Drop) */}
      <HudEditorOverlay
        isOpen={hudEditorOpen && gameState === 'playing'}
        settings={hudSettings}
        selectedElement={selectedHudElement}
        onSelectElement={setSelectedHudElement}
        onChange={(next) => {
          setHudSettings(next);
          simRef.current.hudSettings = next;
          handleHudTick();
        }}
        onSave={() => handleSaveHudSettings(hudSettings)}
        onCancel={() => {
          setHudSettings(hudBackupRef.current);
          simRef.current.hudSettings = hudBackupRef.current;
          setHudEditorOpen(false);
          handleHudTick();
        }}
      />

      {/* FULL PAUSE MENU (Freezes Single-Player Simulation + Shortcuts + Safe Save & Exit Flow) */}
      {gameState === 'paused' && (
        <div
          role="dialog"
          aria-label="Paused"
          data-testid="pause-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0a]/85 p-4"
        >
          <div className="w-full max-w-sm bg-[#101412] border border-[#2d3630] rounded-md p-5 space-y-2.5 shadow-2xl">
            <div className="text-center pb-2 border-b border-[#242d26]">
              <h2 className="text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.14em] text-white">
                AFTERFALL · PAUSED
              </h2>
              <div className="text-[10px] font-mono text-[#8a948c] mt-0.5">
                {simRef.current.worldConfig?.worldName || lastWorldName} · Day {simRef.current.dayCount} ·{' '}
                {simRef.current.worldConfig?.difficulty || difficulty}
              </div>
            </div>

            <GameButton
              variant="primary"
              fullWidth
              icon={<Play className="w-4 h-4" />}
              data-testid="pause-resume-btn"
              onClick={() => {
                setExitNoSaveConfirm(false);
                setGameState('playing');
              }}
            >
              Resume
            </GameButton>

            <div className="grid grid-cols-2 gap-2">
              <GameButton
                variant="secondary"
                size="sm"
                fullWidth
                icon={<Backpack className="w-3.5 h-3.5 text-[#fde047]" />}
                data-testid="pause-inventory-btn"
                onClick={() => {
                  setGameState('playing');
                  setInventoryInitialTab('loot');
                  setActiveModal('inventory');
                }}
              >
                Inventory
              </GameButton>
              <GameButton
                variant="secondary"
                size="sm"
                fullWidth
                icon={<MapIcon className="w-3.5 h-3.5 text-[#38bdf8]" />}
                data-testid="pause-map-btn"
                onClick={() => {
                  setGameState('playing');
                  emitTutorialAction('opened_map');
                  setActiveModal('map');
                }}
              >
                Map
              </GameButton>
              <GameButton
                variant="secondary"
                size="sm"
                fullWidth
                icon={<ScrollText className="w-3.5 h-3.5 text-[#4ade80]" />}
                data-testid="pause-missions-btn"
                onClick={() => {
                  setGameState('playing');
                  setJournalInitialTab('main');
                  setActiveModal('journal');
                }}
              >
                Missions
              </GameButton>
              <GameButton
                variant="secondary"
                size="sm"
                fullWidth
                icon={<UserIcon className="w-3.5 h-3.5 text-[#fb923c]" />}
                data-testid="pause-character-btn"
                onClick={() => {
                  setGameState('playing');
                  setActiveModal('character');
                }}
              >
                Character
              </GameButton>
            </div>

            <GameButton
              variant="secondary"
              fullWidth
              icon={<SettingsIcon className="w-4 h-4" />}
              data-testid="pause-settings-btn"
              onClick={() => {
                setGameState('playing');
                setActiveModal('settings');
              }}
            >
              Settings
            </GameButton>

            <GameButton
              variant="success"
              fullWidth
              icon={<Save className="w-4 h-4" />}
              data-testid="pause-save-btn"
              onClick={handleSaveProgress}
            >
              {saveStatusText || 'Save Game'}
            </GameButton>

            <GameButton
              variant="amber"
              fullWidth
              icon={<Home className="w-4 h-4" />}
              data-testid="pause-save-exit-btn"
              onClick={() => {
                setAppConfirmRequest({
                  title: 'Simpan & Keluar ke Main Menu?',
                  message: 'Seluruh progres permainan akan disimpan sebelum kembali ke Menu Utama.',
                  confirmLabel: 'Simpan & Keluar',
                  variant: 'amber',
                  onConfirm: async () => {
                    await handleSaveProgress();
                    if (mpTransportMode === 'firestore' && mpPartyRef.current?.code && firebaseUidRef.current) {
                      void leaveCloudMpParty(mpPartyRef.current.code, firebaseUidRef.current);
                    } else {
                      sendMpWs({ type: 'mp:match_leave' });
                    }
                    setSaveExitConfirm(false);
                    setExitNoSaveConfirm(false);
                    setActiveModal('none');
                    setTitleInitialScreen('main_menu');
                    setGameState('title');
                  },
                });
              }}
            >
              Save & Exit to Main Menu
            </GameButton>

            <button
              type="button"
              data-testid="pause-exit-nosave-btn"
              onClick={() => {
                setAppConfirmRequest({
                  title: 'Keluar Tanpa Menyimpan?',
                  message: 'Progres sejak save terakhir dapat hilang bila keluar tanpa menyimpan.',
                  confirmLabel: 'Keluar Saja',
                  variant: 'danger',
                  onConfirm: () => {
                    if (mpTransportMode === 'firestore' && mpPartyRef.current?.code && firebaseUidRef.current) {
                      void leaveCloudMpParty(mpPartyRef.current.code, firebaseUidRef.current);
                    } else {
                      sendMpWs({ type: 'mp:match_leave' });
                    }
                    setExitNoSaveConfirm(false);
                    setActiveModal('none');
                    setTitleInitialScreen('main_menu');
                    setGameState('title');
                  },
                });
              }}
              className="w-full py-2 text-[11px] font-mono text-[#a3aba5] hover:text-[#fca5a5] underline cursor-pointer flex items-center justify-center gap-1"
            >
              <LogOut className="w-3 h-3" /> Keluar Tanpa Menyimpan
            </button>
          </div>
        </div>
      )}

      {/* DEATH, DOWNED REVIVE & SQUAD WIPE OVERLAYS */}
      <DeathReviveOverlay
        lifecycle={simRef.current.vitalLifecycle}
        difficulty={simRef.current.difficulty}
        squadWiped={simRef.current.squadWiped}
        latestDeathBag={latestDeathBag}
        survivalSeconds={simRef.current.survivalSeconds}
        zombieKills={simRef.current.zombieKills}
        isGameOver={gameState === 'gameover'}
        onRespawnAtBase={handleRespawnAtBase}
        onSquadRespawn={handleSquadRespawn}
        onStartNewRun={handleStartNewGame}
        onBackToTitle={() => {
          simRef.current.squadWiped = false;
          setGameState('title');
        }}
      />

      {/* FULL-SCREEN CATEGORIZED SETTINGS PAGE (MAIN MENU & IN-GAME) */}
      <FullScreenSettingsPage
        isOpen={activeModal === 'settings'}
        onClose={() => setActiveModal('none')}
        isInGame={gameState === 'playing'}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        coins={metaProfile.coins}
        dailyClaimable={canClaimDailyReward(dailyReward)}
        squadMemberCount={activeSquadLobby ? Object.keys(activeSquadLobby.members || {}).length : 1}
        pendingSocialCount={friendRequests.length + lobbyInvites.length}
        audioSettings={audioSettings}
        onUpdateAudioSettings={handleUpdateAudioSettings}
        controlSettings={{
          ...controlSettings,
          defaultCameraZoom: simRef.current.cameraZoom || controlSettings.defaultCameraZoom,
        }}
        onUpdateControlSettings={(next) => {
          handleUpdateControlSettings(next);
          handleHudTick();
        }}
        graphicsPreset={graphicsPreset}
        setGraphicsPreset={setGraphicsPreset}
        pixelResolutionMode={pixelResolutionMode}
        setPixelResolutionMode={(m) => {
          setPixelResolutionMode(m);
          simRef.current.pixelResolutionMode = m;
        }}
        siegeCycleMinutes={Math.round((simRef.current.baseSiegeState?.cycleDurationSeconds || 600) / 60)}
        onSetSiegeCycleMinutes={(mins) => {
          if (simRef.current.baseSiegeState) {
            simRef.current.baseSiegeState.cycleDurationSeconds = mins * 60;
            simRef.current.baseSiegeState.countdownSeconds = mins * 60;
          }
          handleHudTick();
        }}
        tutorialProgress={tutorialProgress}
        onReplayTutorial={(modId) => {
          const next = replayTutorialModule(tutorialProgressRef.current, modId, true);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
          setActiveModal('none');
          if (gameState !== 'playing') {
            handleContinueGame();
          }
        }}
        onToggleContextualHints={() => {
          setTutorialProgress((prev) => {
            const next = { ...prev, contextualEnabled: !prev.contextualEnabled, updatedAt: Date.now() };
            tutorialProgressRef.current = next;
            saveStoredTutorialProgress(next);
            return next;
          });
        }}
        onResetTutorialProgress={() => {
          const fresh = resetTutorialProgress();
          tutorialProgressRef.current = fresh;
          setTutorialProgress(fresh);
          saveStoredTutorialProgress(fresh);
          setActiveContextualHint(null);
          pushToast(simRef.current, 'Tutorial Progress Reset', 'info');
        }}
        onPlayStoryIntro={() => {
          pendingAfterIntroRef.current = null;
          setStoryIntroOpen(true);
        }}
        characterName={characterName}
        profession={profession}
        isAuthenticated={isAuthenticated}
        userEmail={userEmail}
        cloudSyncState={cloudSyncState}
        onEditCharacter={() => setActiveModal('character')}
        onLogout={() => {
          void logoutFromFirebase();
          firebaseUidRef.current = null;
          setFirebaseUid(null);
          setCloudSyncState('idle');
          setIsAuthenticated(false);
          setGameState('title');
          try {
            window.localStorage.removeItem('pz_auth_session');
          } catch {
            // ignore
          }
        }}
        onOpenHudEditor={gameState === 'playing' ? () => setHudEditorOpen(true) : undefined}
      />

      {/* INVENTORY & STORAGE MODAL */}
      <InventoryModal
        isOpen={activeModal === 'inventory'}
        onClose={() => setActiveModal('none')}
        initialRightTab={inventoryInitialTab}
        currency={simRef.current.currency}
        inventory={simRef.current.inventory}
        maxWeight={getPlayerMaxWeight()}
        nearbyContainers={
          nearbyContainers.length > 0 ? nearbyContainers : simRef.current.containers.slice(0, 3)
        }
        activeContainerId={activeContainerId}
        personalStorage={simRef.current.personalStorage}
        sharedStorage={simRef.current.sharedStorage}
        onSelectContainer={(id) => setActiveContainerId(id)}
        onUseItem={handleUseItem}
        onEquipItem={handleEquipItem}
        onDropItem={handleDropItem}
        onLootContainerItem={handleLootContainerItem}
        onStoreToContainer={handleStoreToContainer}
        onDepositStorage={handleDepositStorage}
        onWithdrawStorage={handleWithdrawStorage}
        quickSlots={quickSlots}
        onAssignQuickSlot={handleAssignQuickSlot}
      />

      {/* CHARACTER PREVIEW & STUDIO TAB (Main Menu & In-Game) */}
      <CharacterModal
        isOpen={activeModal === 'character'}
        onClose={() => {
          setActiveModal('none');
          persistLocalSave();
          handleHudTick();
        }}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        coins={metaProfile.coins}
        dailyClaimable={canClaimDailyReward(dailyReward)}
        squadMemberCount={activeSquadLobby ? Object.keys(activeSquadLobby.members || {}).length : 1}
        pendingSocialCount={friendRequests.length + lobbyInvites.length}
        characterName={characterName}
        setCharacterName={setCharacterName}
        profession={profession}
        setProfession={setProfession}
        appearance={appearance}
        setAppearance={setAppearance}
        attributes={simRef.current.attributes}
        skills={simRef.current.skills}
        inventory={simRef.current.inventory}
        zombieKills={simRef.current.zombieKills}
        dayCount={simRef.current.dayCount}
        onEquipItem={handleEquipItem}
      />

      {/* CRAFTING, BASE BUILDING, UPGRADE & FARMING MODAL */}
      <CraftingBuildingModal
        isOpen={activeModal === 'crafting'}
        onClose={() => setActiveModal('none')}
        initialTab={craftingInitialTab}
        activeMarkasRoom={simRef.current.activeMarkasRoom}
        buildings={simRef.current.buildings}
        baseSiegeState={simRef.current.baseSiegeState}
        workbenchState={simRef.current.craftingWorkbench}
        generatorPowered={Boolean(simRef.current.baseGenerator?.isRunning)}
        crafterNpcCount={(simRef.current.npcs || []).filter((n) => n.status === 'base_member' && n.job === 'Crafter' && n.health > 0).length}
        inventory={simRef.current.inventory}
        attributes={simRef.current.attributes}
        skills={simRef.current.skills}
        structures={simRef.current.structures}
        farmingPlots={simRef.current.farmingPlots}
        vehicles={simRef.current.vehicles}
        playerPos={{ x: simRef.current.playerX, z: simRef.current.playerZ }}
        onCraftRecipe={handleCraftRecipe}
        onGridCraft={handleGridCraft}
        onCancelCraftQueue={handleCancelCraftQueue}
        onClaimCraftOutput={handleClaimCraftOutput}
        onUpgradeWorkbench={handleUpgradeWorkbench}
        onRepairInventoryItem={handleRepairInventoryItem}
        onBuildStructure={handleBuildStructure}
        onStartBuildPlacement={handleStartBuildPlacement}
        onPlantCrop={handlePlantCrop}
        onWaterPlot={handleWaterPlot}
        onHarvestPlot={handleHarvestPlot}
        onRepairVehicle={handleRepairVehicle}
        onUpgradeBuildingLevel={handleUpgradeBuildingLevel}
        onRepairBuildingHealth={handleRepairBuildingHealth}
        onBarricadeWindows={handleBarricadeWindows}
        onRepairStructure={handleRepairStructure}
        onUpgradeStructure={handleUpgradeStructure}
        onDemolishStructure={handleDemolishStructure}
        onMoveStructure={handleMoveStructure}
        onUpgradeWeaponTier={handleUpgradeWeaponTier}
        onTriggerZombieSiegeNow={handleTriggerZombieSiegeNow}
        onSetSiegeCycleMinutes={(mins) => {
          if (simRef.current.baseSiegeState) {
            simRef.current.baseSiegeState.cycleDurationSeconds = mins * 60;
            if (simRef.current.baseSiegeState.phase === 'EXPLORATION') {
              simRef.current.baseSiegeState.countdownSeconds = mins * 60;
            }
          }
          pushToast(simRef.current, `Interval Base Raid disetel ke ${mins} menit`, 'info');
          persistLocalSave();
          handleHudTick();
        }}
        onUnlockOrUpgradeRoom={handleUnlockOrUpgradeRoom}
        onUpgradeBuildingPart={handleUpgradeBuildingPart}
        onRepairBuildingPart={handleRepairBuildingPart}
        onTabChange={(nextTab) => {
          if (nextTab === 'building') emitTutorialAction('opened_building_tab');
          if (nextTab === 'markas_upgrade') emitTutorialAction('opened_markas_upgrade');
        }}
      />

      {/* VEHICLE CONSOLE MODAL */}
      <VehicleModal
        isOpen={activeModal === 'vehicle'}
        onClose={() => setActiveModal('none')}
        vehicle={inspectedVehicle}
        inventory={simRef.current.inventory}
        onDrive={handleDriveVehicle}
        onRefuel={handleRefuelVehicle}
        onRepair={handleRepairVehicle}
        onLoadToTrunk={handleLoadToTrunk}
        onTakeFromTrunk={handleTakeFromTrunk}
      />

      {/* WORLD MAP MODAL */}
      <WorldMapModal
        isOpen={activeModal === 'map'}
        onClose={() => setActiveModal('none')}
        playerPos={{ x: simRef.current.playerX, z: simRef.current.playerZ }}
        discoveredChunks={Array.from(simRef.current.discoveredChunks)}
        worldSeed={simRef.current.worldSeed ?? DEFAULT_WORLD_SEED}
        loadedChunksCount={simRef.current.loadedChunkKeys?.length ?? 0}
        bookmarks={bookmarks}
        buildings={simRef.current.buildings}
        vehicles={simRef.current.vehicles}
        deathDropMarkers={simRef.current.deathDropMarkers}
        dynamicEvents={simRef.current.dynamicEvents}
        npcs={simRef.current.npcs}
        onFastTravelWaypoint={(x, z, label) => {
          const sim = simRef.current;
          sim.playerX = x;
          sim.playerZ = z;
          const destLoc = getLocationAt(x, z);
          sim.currentLocationId = destLoc.id;
          sim.currentLocationName = destLoc.name;
          if (!sim.visitedLocations) sim.visitedLocations = [];
          if (!sim.visitedLocations.includes(destLoc.id)) {
            sim.visitedLocations.push(destLoc.id);
          }
          triggerQuestAction(sim, 'visit_location', destLoc.id, 1);
          const chunkInfo = getChunkCoords(x, z);
          if (!sim.discoveredChunks.has(chunkInfo.key)) {
            sim.discoveredChunks.add(chunkInfo.key);
            sim.statistics.chunksExplored = sim.discoveredChunks.size;
            const spawnedCrate = generateChunkLootContainer(chunkInfo.cx, chunkInfo.cz);
            if (!sim.containers.some((e) => e.id === spawnedCrate.id)) {
              sim.containers.push(spawnedCrate);
            }
            triggerQuestAction(sim, 'discover_chunk', 'any', 1);
            pushToast(sim, 'New Area Unlocked', 'info');
            checkAndUnlockAchievements(sim);
          }
          recordSurvivalLog(sim, `Traveled to ${label}`, 'explore');
          persistLocalSave();
          handleHudTick();
        }}
        onAddBookmark={(label, x, z) => {
          setBookmarks((prev) => [...prev, { id: `bm_${Date.now()}`, label, x, z }]);
        }}
      />

      {/* MULTIPLAYER MODAL */}
      <MultiplayerModal
        isOpen={activeModal === 'multiplayer'}
        onClose={() => setActiveModal('none')}
        connectedServerId={connectedServerId}
        activeRoomCode={activeRoomCode}
        onUpdateActiveRoomCode={(code) => setActiveRoomCode(code.toUpperCase())}
        onRegisterRoomViaWs={(payload) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'room:create', ...payload }));
          }
        }}
        selectedRole={selectedCoopRole}
        onSelectRole={setSelectedCoopRole}
        hostUsername={characterName}
        onJoinServer={(srv: MultiplayerServerRecord) => {
          setConnectedServerId(srv.id);
          setActiveRoomCode((srv.code || srv.id).toUpperCase());
          setActiveServerName(srv.name);
        }}
        onEnterMultiplayerWorld={(srv: MultiplayerServerRecord) => {
          setConnectedServerId(srv.id);
          setActiveRoomCode((srv.code || srv.id).toUpperCase());
          setActiveServerName(srv.name);
          if (srv.difficulty === 'Survival' || srv.difficulty === 'Normal' || srv.difficulty === 'Hardcore') {
            setDifficulty(srv.difficulty);
          }
          void runRealLoadingSequence({
            loadWorld: () => `Connecting to room [${(srv.code || srv.id).toUpperCase()}]...`,
            prepareEnv: () => `Syncing ${srv.name} (${srv.difficulty})`,
            loadPlayer: () => `Joined as ${characterName} (${selectedCoopRole})`,
          });
        }}
        wsRooms={wsRooms}
        remotePlayers={Object.values(simRef.current.remotePlayers)}
        chatMessages={chatMessages}
        onSendChat={(text) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'chat:send', sender: characterName, text }));
          } else {
            const now = new Date();
            const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            setChatMessages((prev) => [...prev.slice(-30), { sender: characterName, text, time }]);
          }
        }}
        wsConnected={wsConnected}
      />

      {/* ADMIN DASHBOARD MODAL */}
      <AdminDashboardModal
        isOpen={activeModal === 'admin'}
        onClose={() => setActiveModal('none')}
        quests={simRef.current.quests}
        npcs={simRef.current.npcs}
        onUpdateQuestStatus={(questId, status: QuestStatus) => {
          simRef.current.quests = simRef.current.quests.map((q) =>
            q.id === questId ? { ...q, status } : q
          );
          handleHudTick();
        }}
        onHealAllNpcs={() => {
          simRef.current.npcs = simRef.current.npcs.map((n) => ({
            ...n,
            health: n.maxHealth,
            status: n.status === 'dead' ? 'base_member' : n.status,
          }));
          handleHudTick();
        }}
        onBroadcastAnnouncement={(msg) => setAnnouncement(msg)}
        onUpdateWorldMultiplier={(mult) => pushToast(simRef.current, `Zombie Density ${mult}x`, 'info')}
      />

      {/* QUESTS, EVENTS, ACHIEVEMENTS & STATS MODAL */}
      <JournalModal
        isOpen={activeModal === 'journal'}
        onClose={() => setActiveModal('none')}
        initialTab={journalInitialTab}
        quests={simRef.current.quests}
        dynamicEvents={simRef.current.dynamicEvents}
        achievements={simRef.current.achievements}
        statistics={simRef.current.statistics}
        trackedQuestId={trackedQuestId}
        reputation={simRef.current.reputation}
        npcRescuedCount={simRef.current.npcRescuedCount}
        onSelectTrackedQuest={(qId) => {
          setTrackedQuestId(qId);
          emitTutorialAction('tracked_quest');
          handleHudTick();
        }}
        onActivateQuest={(qId) => {
          simRef.current.quests = simRef.current.quests.map((q) =>
            q.id === qId ? { ...q, status: 'active' } : q
          );
          setTrackedQuestId(qId);
          emitTutorialAction('tracked_quest');
          persistLocalSave();
          handleHudTick();
        }}
        onOpenMapAt={() => setActiveModal('map')}
      />

      {/* NPC SURVIVORS, CREW JOBS & TRADER MODAL */}
      <NPCModal
        isOpen={activeModal === 'npc'}
        onClose={() => setActiveModal('none')}
        npcs={simRef.current.npcs}
        activeNpcId={selectedNpcId || simRef.current.nearbyNpcId}
        inventory={simRef.current.inventory}
        currency={simRef.current.currency}
        onSelectNpc={(id) => setSelectedNpcId(id)}
        onSelectDialogueChoice={(npcId, choice) => {
          const sim = simRef.current;
          if (choice.reputationGain) {
            sim.reputation += choice.reputationGain;
            sim.npcs = sim.npcs.map((n) =>
              n.id === npcId
                ? { ...n, relationship: Math.min(100, n.relationship + (choice.reputationGain || 5)) }
                : n
            );
          }
          if (choice.action === 'heal_player') {
            sim.attributes.health = 100;
            sim.attributes.bleeding = false;
            sim.attributes.infection = 0;
            sim.attributes.isSakit = false;
            soundEngine.playEatOrHeal();
            pushToast(sim, 'Healed (100 HP)', 'success');
          } else {
            triggerQuestAction(sim, 'talk_npc', npcId, 1);
            if (choice.questId) {
              sim.quests = sim.quests.map((q) =>
                q.id === choice.questId && q.status !== 'completed' ? { ...q, status: 'active' } : q
              );
              setTrackedQuestId(choice.questId);
            }
          }
          persistLocalSave();
          handleHudTick();
        }}
        onRescueNpc={handleRescueNpc}
        onAssignJob={handleAssignNpcJob}
        onFeedOrHealNpc={handleFeedOrHealNpc}
        onBuyItem={handleBuyFromNpc}
        onSellItem={handleSellToNpc}
        onExecuteTrade={handleTradeWithNpc}
      />

      {/* SURVIVOR LEVEL, 12-PERK TREE & BASE LIFE (GENERATOR, SLEEP, FARMING) MODAL */}
      <ProgressionPerkModal
        isOpen={activeModal === 'perks'}
        onClose={() => setActiveModal('none')}
        progression={simRef.current.progression || createInitialSurvivorProgression()}
        generator={simRef.current.baseGenerator || createInitialGeneratorState()}
        farmingPlots={simRef.current.farmingPlots || []}
        activeBuffs={simRef.current.activeFoodBuffs || []}
        onUnlockPerk={handleUnlockPerk}
        onSleepAtBase={handleSleepAtBase}
        onToggleGenerator={handleToggleGenerator}
        onRefuelGenerator={handleRefuelGenerator}
        onInteractFarmPlot={handleInteractFarmPlot}
      />

      {/* FULL-SCREEN DAILY REWARDS & GLOBAL LEADERBOARD TAB */}
      <LeaderboardDailyModal
        isOpen={activeModal === 'leaderboard' || activeModal === 'daily'}
        initialTab={leaderboardInitialTab}
        onClose={() => setActiveModal('none')}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        coins={metaProfile.coins}
        squadMemberCount={activeSquadLobby ? Object.keys(activeSquadLobby.members || {}).length : 1}
        pendingSocialCount={friendRequests.length + lobbyInvites.length}
        currentUid={firebaseUid || ''}
        currentDisplayName={characterName}
        dailyReward={dailyReward}
        onClaimDailyReward={handleClaimDailyReward}
        onSyncMyScore={handleSyncMyLeaderboardScore}
      />

      {/* AFTERFALL FREE FIRE-STYLE MULTIPLAYER LOBBY & PARTY SYSTEM (WS + Cloud Firestore + Local Fallback) */}
      <MultiplayerLobbyScreen
        isOpen={mpLobbyOpen}
        selfPlayerId={mpTransportMode === 'firestore' && firebaseUid ? firebaseUid : mpPlayerIdRef.current}
        party={mpParty}
        wsConnected={wsConnected}
        transportMode={mpTransportMode}
        isAuthenticated={Boolean(firebaseUid)}
        onOpenAuthLogin={() => {
          setMpLobbyOpen(false);
          setGameState('title');
          setTitleInitialScreen('landing');
          setOpenAuthSignal((s) => s + 1);
        }}
        onCreateLocalRoom={() => {
          const localParty = createLocalPracticeMpParty(buildSelfCloudProfile());
          mpTransportModeRef.current = 'local';
          setMpTransportMode('local');
          setMpParty(localParty);
          setMpStartError(null);
          setMpLobbyNotice(null);
        }}
        friends={mpFriends}
        searchResults={mpSearchResults}
        pendingInvites={mpPendingInvites}
        sentInviteStatus={mpSentInviteStatus}
        lobbyNotice={mpLobbyNotice}
        startMatchError={mpStartError}
        onDismissNotice={() => {
          setMpLobbyNotice(null);
          setMpStartError(null);
        }}
        onLeaveLobby={() => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:lobby_leave' });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code && firebaseUidRef.current) {
            void leaveCloudMpParty(mpPartyRef.current.code, firebaseUidRef.current);
          }
          setMpParty(null);
          setMpLobbyOpen(false);
          setMpLobbyNotice(null);
          setMpStartError(null);
          setTitleInitialScreen('main_menu');
        }}
        onJoinByCode={(code) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:lobby_join_code', code });
          } else if (mpTransportMode === 'firestore') {
            void joinCloudMpPartyByCode(code, buildSelfCloudProfile()).then((r) => {
              if (r.ok && r.party) setMpParty(r.party);
              else if (r.message) setMpLobbyNotice(r.message);
            });
          } else {
            setMpLobbyNotice('Login Akun Online terlebih dahulu untuk bergabung ke room pemain lain.');
          }
        }}
        onSelectMode={(modeId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:mode_select', modeId });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code) {
            void updateCloudMpPartyConfig(
              mpPartyRef.current.code,
              String(firebaseUidRef.current || mpPlayerIdRef.current),
              { modeId }
            ).then((r) => {
              if (!r.ok && r.message) setMpLobbyNotice(r.message);
            });
          } else if (mpPartyRef.current) {
            setMpParty(updateLocalPracticePartyConfig(mpPartyRef.current, { modeId }));
          }
        }}
        onSelectMap={(mapId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:map_select', mapId });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code) {
            void updateCloudMpPartyConfig(
              mpPartyRef.current.code,
              String(firebaseUidRef.current || mpPlayerIdRef.current),
              { mapId }
            ).then((r) => {
              if (!r.ok && r.message) setMpLobbyNotice(r.message);
            });
          } else if (mpPartyRef.current) {
            setMpParty(updateLocalPracticePartyConfig(mpPartyRef.current, { mapId }));
          }
        }}
        onToggleReady={() => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:ready_toggle' });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code) {
            void toggleCloudMpReady(
              mpPartyRef.current.code,
              String(firebaseUidRef.current || mpPlayerIdRef.current)
            );
          }
        }}
        onStartMatch={() => {
          const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('prepSec') : null;
          const prepOverride = q !== null && q.trim() !== '' && Number.isFinite(Number(q)) ? Number(q) : undefined;
          setMpStartError(null);
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:match_start', prepSecondsOverride: prepOverride });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code) {
            void startCloudMpMatch(
              mpPartyRef.current.code,
              String(firebaseUidRef.current || mpPlayerIdRef.current),
              prepOverride
            ).then((r) => {
              if (!r.ok && r.message) {
                setMpStartError({ message: r.message, retryable: Boolean(r.retryable) });
              }
            });
          } else if (mpPartyRef.current) {
            const p = mpPartyRef.current;
            if (p.members.length < p.minPlayers) {
              setMpStartError({
                message: `Mode ${getMpGameMode(p.modeId).name} butuh minimal ${p.minPlayers} pemain. Pilih Solo Survival atau Horde Mode untuk latihan.`,
                retryable: false,
              });
              return;
            }
            const sess = buildLocalMatchSession(p, prepOverride);
            launchMpMatchSession(sess, { ...p, status: 'in_match', activeMatchId: sess.id }, null);
          }
        }}
        onKickMember={(targetPlayerId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:kick_member', targetPlayerId });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current?.code) {
            void kickCloudMpMember(
              mpPartyRef.current.code,
              String(firebaseUidRef.current || mpPlayerIdRef.current),
              targetPlayerId
            );
          }
        }}
        onSendInvite={(targetPlayerId) => {
          setMpSentInviteStatus((prev) => ({ ...prev, [targetPlayerId]: 'sending' }));
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:invite_send', targetPlayerId });
          } else if (mpTransportMode === 'firestore' && mpPartyRef.current) {
            const target = [...mpFriends.online, ...(mpSearchResults || [])].find(
              (f) => f.playerId === targetPlayerId
            );
            void sendCloudMpInvite(
              mpPartyRef.current,
              buildSelfCloudProfile(),
              targetPlayerId,
              target?.username || 'Survivor'
            ).then((r) => {
              setMpSentInviteStatus((prev) => ({
                ...prev,
                [targetPlayerId]: r.ok ? 'pending' : 'declined',
              }));
              if (!r.ok && r.message) setMpLobbyNotice(r.message);
            });
          } else {
            setMpLobbyNotice('Login Akun Online untuk mengundang teman lewat Cloud.');
          }
        }}
        onAddFriend={(targetPlayerId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:friend_add', targetPlayerId });
          }
        }}
        onSearchPlayers={(query) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:friends_search', query });
          } else if (mpTransportMode === 'firestore') {
            void searchCloudMpPlayers(query, String(firebaseUidRef.current || '')).then(setMpSearchResults);
          } else {
            setMpSearchResults([]);
          }
        }}
        onJoinFriendLobby={(friendPlayerId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:friend_join', friendPlayerId });
          } else if (mpTransportMode === 'firestore') {
            const friend = [...mpFriends.online, ...(mpSearchResults || [])].find(
              (f) => f.playerId === friendPlayerId
            );
            if (friend?.currentPartyCode) {
              void joinCloudMpPartyByCode(friend.currentPartyCode, buildSelfCloudProfile()).then((r) => {
                if (r.ok && r.party) setMpParty(r.party);
                else if (r.message) setMpLobbyNotice(r.message);
              });
            }
          }
        }}
        onAcceptInvite={(inviteId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:invite_respond', inviteId, action: 'accept' });
            setMpLobbyOpen(true);
          } else {
            const inv = mpPendingInvites.find((i) => i.id === inviteId);
            if (inv) {
              void respondCloudMpInvite(inv, 'accept', buildSelfCloudProfile()).then((r) => {
                if (r.ok && r.party) {
                  setMpParty(r.party);
                  setMpLobbyOpen(true);
                } else if (r.message) {
                  setMpLobbyNotice(r.message);
                }
              });
            }
          }
        }}
        onDeclineInvite={(inviteId) => {
          if (mpTransportMode === 'ws') {
            sendMpWs({ type: 'mp:invite_respond', inviteId, action: 'decline' });
          } else {
            const inv = mpPendingInvites.find((i) => i.id === inviteId);
            if (inv) {
              void respondCloudMpInvite(inv, 'decline', buildSelfCloudProfile());
              setMpPendingInvites((prev) => prev.filter((p) => p.id !== inviteId));
            }
          }
        }}
      />

      {/* REAL-TIME GLOBAL INCOMING PARTY INVITE NOTIFICATION TOAST */}
      {mpPendingInvites.length > 0 && gameState !== 'playing' && (
        <div
          data-testid="mp-incoming-invite-toast"
          className="fixed top-3 right-3 z-[85] w-80 max-w-[calc(100vw-24px)] bg-[#0d1511] border-2 border-[#38bdf8] rounded-xl p-3 shadow-2xl space-y-2"
        >
          {(() => {
            const topInv = mpPendingInvites[0];
            const secLeft = Math.max(0, Math.ceil((topInv.expiresAt - mpInviteCountdownTick) / 1000));
            const modeDef = getMpGameMode(topInv.modeId);
            const mapDef = getMpMap(topInv.mapId);
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#38bdf8]">
                    Undangan Party Masuk
                  </span>
                  <span className="text-[10px] font-mono text-[#fde047] tabular-nums">
                    {secLeft}s
                  </span>
                </div>
                <div className="text-xs font-bold text-white">
                  {topInv.senderName} mengundangmu ke lobby [{topInv.partyCode}]
                </div>
                <div className="text-[10px] font-mono text-[#94a39b]">
                  Mode: {modeDef.name} · Map: {mapDef.name}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    data-testid="mp-invite-accept-btn"
                    onClick={() => {
                      setAppConfirmRequest({
                        title: `Gabung Lobby ${topInv.senderName}?`,
                        message: `Terima undangan ke room [${topInv.partyCode}] (${modeDef.name} · ${mapDef.name}).`,
                        confirmLabel: 'Terima & Masuk',
                        variant: 'primary',
                        onConfirm: () => {
                          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                            sendMpWs({ type: 'mp:invite_respond', inviteId: topInv.id, action: 'accept' });
                            setMpLobbyOpen(true);
                          } else {
                            void respondCloudMpInvite(topInv, 'accept', buildSelfCloudProfile()).then((r) => {
                              if (r.ok && r.party) {
                                setMpParty(r.party);
                                mpTransportModeRef.current = 'firestore';
                                setMpTransportMode('firestore');
                                setMpLobbyOpen(true);
                              } else if (r.message) {
                                pushToast(simRef.current, r.message, 'warning');
                              }
                            });
                          }
                        },
                      });
                    }}
                    className="flex-1 min-h-9 py-1.5 rounded bg-[#15803d] hover:bg-[#16a34a] text-white text-xs font-mono font-bold cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    data-testid="mp-invite-decline-btn"
                    onClick={() => {
                      setAppConfirmRequest({
                        title: 'Tolak Undangan Party?',
                        message: `Undangan dari ${topInv.senderName} ke [${topInv.partyCode}] akan ditolak.`,
                        confirmLabel: 'Tolak Undangan',
                        variant: 'danger',
                        onConfirm: () => {
                          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                            sendMpWs({ type: 'mp:invite_respond', inviteId: topInv.id, action: 'decline' });
                          } else {
                            void respondCloudMpInvite(topInv, 'decline', buildSelfCloudProfile());
                            setMpPendingInvites((prev) => prev.filter((p) => p.id !== topInv.id));
                          }
                        },
                      });
                    }}
                    className="flex-1 min-h-9 py-1.5 rounded bg-[#3b1515] hover:bg-[#521e1e] text-[#fecaca] text-xs font-mono font-bold cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* FREE FIRE-STYLE 4-PLAYER SQUAD LOBBY & FRIEND SEARCH (Legacy Cloud Squad fallback) */}
      <SquadLobbyPanel
        isOpen={squadLobbyOpen}
        onClose={() => setSquadLobbyOpen(false)}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        coins={metaProfile.coins}
        dailyClaimable={canClaimDailyReward(dailyReward)}
        selfUid={firebaseUid || `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`}
        isCloudAuth={Boolean(firebaseUid)}
        selfMember={{
          uid: firebaseUid || `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`,
          displayName: characterName || 'Raka Pratama',
          friendCode: computePlayerFriendCode(firebaseUid || characterName || 'guest'),
          profession,
          level: simRef.current.progression?.level || 1,
          ready: true,
          isHost: !activeSquadLobby || activeSquadLobby.hostUid === (firebaseUid || ''),
          equippedWeaponCode:
            simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
              ?.itemCode || 'parang_baja',
          hasArmor: simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
          ),
          hasHelmet: simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
          ),
          hasBackpack: simRef.current.inventory.some(
            (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
          ),
          appearance,
          joinedAt: Date.now(),
        }}
        unlockedCampaignLevel={metaProfile.unlockedLevel}
        lobby={activeSquadLobby}
        friends={friendsList}
        friendRequests={friendRequests}
        lobbyInvites={lobbyInvites}
        onCreateLobby={async (campLv) => {
          const selfId = firebaseUid || `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`;
          const created = await createOrUpdateSquadLobby(
            {
              uid: selfId,
              displayName: characterName || 'Raka Pratama',
              friendCode: computePlayerFriendCode(selfId),
              profession,
              level: simRef.current.progression?.level || 1,
              ready: true,
              isHost: true,
              equippedWeaponCode:
                simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
                  ?.itemCode || 'parang_baja',
              hasArmor: simRef.current.inventory.some(
                (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
              ),
              hasHelmet: simRef.current.inventory.some(
                (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
              ),
              hasBackpack: simRef.current.inventory.some(
                (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
              ),
              appearance,
              joinedAt: Date.now(),
            },
            campLv
          );
          if (created) setActiveSquadLobby(created);
        }}
        onJoinLobbyCode={async (code) => {
          const selfId = firebaseUid || `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`;
          const res = await joinSquadLobbyByCode(code, {
            uid: selfId,
            displayName: characterName || 'Raka Pratama',
            friendCode: computePlayerFriendCode(selfId),
            profession,
            level: simRef.current.progression?.level || 1,
            ready: false,
            isHost: false,
            equippedWeaponCode:
              simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
                ?.itemCode || 'parang_baja',
            hasArmor: false,
            hasHelmet: false,
            hasBackpack: false,
            appearance,
            joinedAt: Date.now(),
          });
          if (res.ok && res.lobby) setActiveSquadLobby(res.lobby);
          return { ok: res.ok, message: res.message };
        }}
        onAcceptInvite={async (inv) => {
          await dismissLobbyInvite(inv.id, 'accepted');
          const selfId = firebaseUid || `local_${characterName.toLowerCase().replace(/\s+/g, '_')}`;
          const res = await joinSquadLobbyByCode(inv.lobbyCode, {
            uid: selfId,
            displayName: characterName || 'Raka Pratama',
            friendCode: computePlayerFriendCode(selfId),
            profession,
            level: simRef.current.progression?.level || 1,
            ready: false,
            isHost: false,
            equippedWeaponCode: 'parang_baja',
            hasArmor: false,
            hasHelmet: false,
            hasBackpack: false,
            appearance,
            joinedAt: Date.now(),
          });
          if (res.ok && res.lobby) setActiveSquadLobby(res.lobby);
        }}
        onDeclineInvite={async (invId) => {
          await dismissLobbyInvite(invId, 'declined');
        }}
        onLeaveLobby={async () => {
          if (activeSquadLobby && firebaseUid) {
            await leaveSquadLobby(activeSquadLobby.code, firebaseUid, characterName || 'Survivor');
          }
          setActiveSquadLobby(null);
        }}
        onToggleReady={async () => {
          if (!activeSquadLobby || !firebaseUid) return;
          const curReady = Boolean(activeSquadLobby.members?.[firebaseUid]?.ready);
          await setSquadMemberReady(activeSquadLobby.code, firebaseUid, !curReady);
        }}
        onStartSquadMatch={async (mode, campLv) => {
          if (activeSquadLobby?.code && firebaseUid) {
            lastSquadStartNonceRef.current = Date.now();
            await launchSquadLobbyMatch(activeSquadLobby.code, mode, campLv);
          }
          setSquadLobbyOpen(false);
          if (mode === 'campaign') {
            handleStartCampaignLevel(campLv);
          } else {
            handleStartNewGame();
          }
        }}
      />

      {/* MAIN MENU ARMORY & SHOP FULL-SCREEN TAB WITH LIVE ITEM PREVIEW */}
      <MainMenuShopModal
        isOpen={shopModalOpen}
        onClose={() => setShopModalOpen(false)}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        dailyClaimable={canClaimDailyReward(dailyReward)}
        squadMemberCount={activeSquadLobby ? Object.keys(activeSquadLobby.members || {}).length : 1}
        pendingSocialCount={friendRequests.length + lobbyInvites.length}
        profile={metaProfile}
        appearance={appearance}
        equippedWeaponCode={
          simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
            ?.itemCode || 'parang_baja'
        }
        hasArmor={simRef.current.inventory.some(
          (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'body_armor'
        )}
        hasHelmet={simRef.current.inventory.some(
          (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'helmet'
        )}
        hasBackpack={simRef.current.inventory.some(
          (i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.equipmentStats?.slot === 'backpack'
        )}
        onBuyWeapon={handleBuyShopWeapon}
        onEquipWeapon={handleEquipShopWeapon}
        onBuyOutfit={handleBuyShopOutfit}
        onApplyOutfit={handleApplyShopOutfit}
        onBuyUpgrade={handleBuyPermanentUpgrade}
      />

      {/* CAMPAIGN LEVEL 1-30 FULL-SCREEN TAB (5 CHAPTERS · BOSS UNLOCK PROGRESSION) */}
      <LevelSelectionModal
        isOpen={levelSelectOpen}
        onClose={() => setLevelSelectOpen(false)}
        onBack={() => setLevelSelectOpen(false)}
        onSwitchMainTab={gameState === 'title' ? handleSwitchMainTab : undefined}
        dailyClaimable={canClaimDailyReward(dailyReward)}
        squadMemberCount={activeSquadLobby ? Object.keys(activeSquadLobby.members || {}).length : 1}
        pendingSocialCount={friendRequests.length + lobbyInvites.length}
        profile={metaProfile}
        onSelectLevel={handleStartCampaignLevel}
      />

      {/* CAMPAIGN LEVEL CLEAR & NEXT LEVEL UNLOCK MODAL */}
      {campaignClearModal && (
        <GameModal
          isOpen
          onClose={() => setCampaignClearModal(null)}
          title={`🏆 LEVEL ${campaignClearModal.level} SELESAI!`}
          maxWidthClass="max-w-md"
          testId="campaign-level-clear-modal"
        >
          <div className="p-5 space-y-4 font-mono text-xs text-[#e7e5df]">
            <p className="text-sm text-[#86efac] font-bold">
              Boss Zombie berhasil ditumbangkan! Level {campaignClearModal.nextLevel} kini TERBUKA!
            </p>
            <div className="p-3 bg-[#141a16] border border-[#2d3830] rounded space-y-1.5">
              <div>🪙 Hadiah Koin: <strong className="text-[#fde047]">+{campaignClearModal.rewardCoins} KPN</strong></div>
              <div>🎁 Hadiah Senjata: <strong className="text-white">{campaignClearModal.rewardItemName}</strong></div>
              <div>🔓 Progres Kampanye: <strong className="text-[#4ade80]">Lv.1–{metaProfile.unlockedLevel} / {CAMPAIGN_LEVELS.length}</strong></div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <GameButton
                size="sm"
                variant="secondary"
                onClick={() => setCampaignClearModal(null)}
              >
                Lanjut Eksplorasi
              </GameButton>
              <GameButton
                size="sm"
                variant="amber"
                onClick={() => {
                  setCampaignClearModal(null);
                  setShopModalOpen(true);
                }}
              >
                Buka Shop ({metaProfile.coins} KPN)
              </GameButton>
              {campaignClearModal.nextLevel > campaignClearModal.level && (
                <GameButton
                  size="sm"
                  variant="success"
                  data-testid="campaign-next-level-btn"
                  onClick={() => handleStartCampaignLevel(campaignClearModal.nextLevel)}
                >
                  Lanjut Level {campaignClearModal.nextLevel} →
                </GameButton>
              )}
            </div>
          </div>
        </GameModal>
      )}

      {/* AFTERFALL EVACUATION VICTORY MODAL */}
      <VictoryModal
        isOpen={victoryModalOpen}
        characterName={characterName}
        survivorLevel={simRef.current.progression?.level || 1}
        dayCount={simRef.current.dayCount}
        zombieKills={simRef.current.zombieKills}
        bossesDefeated={simRef.current.statistics?.bossesDefeated || 0}
        stageClearedLevel={simRef.current.progression?.stageClearedLevel || 0}
        deaths={simRef.current.statistics?.deaths || 0}
        onContinueEndless={() => {
          if (simRef.current.evacuation) {
            simRef.current.evacuation.victoryAcknowledged = true;
          }
          setVictoryModalOpen(false);
          pushToast(simRef.current, 'Endless Survival Mode dilanjutkan!', 'success');
        }}
        onReturnMainMenu={() => {
          setVictoryModalOpen(false);
          persistLocalSave();
          setGameState('title');
        }}
      />

      {/* ANIMATED CELEBRATION BANNER (House Upgrade / Level Up / Milestone) */}
      {celebrationBanner && (
        <div
          key={celebrationBanner.id}
          data-testid="afterfall-celebration-banner"
          className={`fixed top-16 left-1/2 z-[75] pointer-events-none px-5 py-2.5 rounded-lg border-2 shadow-2xl text-center font-mono afterfall-banner-pop ${
            celebrationBanner.tone === 'amber'
              ? 'bg-[#1c1406]/95 border-[#fde047] text-[#fef3c7]'
              : 'bg-[#0b1f13]/95 border-[#4ade80] text-[#dcfce7]'
          }`}
        >
          <div className="text-sm sm:text-base font-black tracking-wider uppercase text-[#fde047]">
            {celebrationBanner.title}
          </div>
          <div className="text-[10px] sm:text-xs text-[#e2e8f0] mt-0.5">
            {celebrationBanner.subtitle}
          </div>
        </div>
      )}

      {/* 4-SCENE ANIMATED PIXEL-ART STORY INTRO ("AFTERFALL PROLOGUE") */}
      <StoryIntroCinematic
        isOpen={storyIntroOpen}
        characterName={characterName}
        appearance={appearance}
        equippedWeaponCode={
          simRef.current.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats)
            ?.itemCode || 'parang_baja'
        }
        onComplete={() => {
          setStoryIntroOpen(false);
          try {
            window.localStorage.setItem('pz_story_intro_seen', '1');
          } catch {
            // ignore
          }
          const cb = pendingAfterIntroRef.current;
          pendingAfterIntroRef.current = null;
          if (cb) cb();
        }}
      />

      {/* INTERACTIVE TUTORIAL SPOTLIGHT & CONTEXTUAL ONBOARDING OVERLAY */}
      <TutorialSpotlightOverlay
        sim={simRef.current}
        progress={tutorialProgress}
        isPlaying={gameState === 'playing'}
        isHiddenByOverlay={
          hudEditorOpen ||
          storyIntroOpen ||
          activeModal === 'settings' ||
          activeModal === 'perks' ||
          activeModal === 'leaderboard' ||
          activeModal === 'daily' ||
          victoryModalOpen
        }
        activeContextualHint={activeContextualHint}
        justCompletedLabel={justCompletedLabel}
        onNextStep={() => {
          const next = stepTutorialNext(tutorialProgressRef.current, true);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
          persistLocalSave();
        }}
        onBackStep={() => {
          const next = stepTutorialBack(tutorialProgressRef.current);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
        }}
        onPause={() => {
          const next = pauseTutorial(tutorialProgressRef.current);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
          pushToast(simRef.current, 'Tutorial Dijeda: Lanjutkan kapan saja', 'info');
        }}
        onResume={() => {
          const next = resumeTutorial(tutorialProgressRef.current);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
        }}
        onSkipAll={() => {
          const next = skipTutorialAll(tutorialProgressRef.current);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
          setActiveContextualHint(null);
          pushToast(simRef.current, 'Tutorial Dilewati: Ulangi kapan saja di Settings', 'info');
          persistLocalSave();
        }}
        onContinueNextChapter={() => {
          const next = stepTutorialNext(tutorialProgressRef.current, false);
          tutorialProgressRef.current = next;
          setTutorialProgress(next);
          saveStoredTutorialProgress(next);
        }}
        onDismissContextualHint={(hintId, disableAll) => {
          setActiveContextualHint(null);
          setTutorialProgress((prev) => {
            const seen = markContextualHintSeen(prev, hintId);
            const next = disableAll ? { ...seen, contextualEnabled: false } : seen;
            tutorialProgressRef.current = next;
            saveStoredTutorialProgress(next);
            return next;
          });
        }}
      />

      <ConfirmActionModal request={appConfirmRequest} onClose={() => setAppConfirmRequest(null)} />
    </div>
  );
}
