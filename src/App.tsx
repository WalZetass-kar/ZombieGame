import React, { useState, useEffect, useRef, useCallback } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase';
import {
  IsometricEngine,
  SimulationSharedState,
  recordSurvivalLog,
  triggerCharacterSkillGain,
  triggerQuestAction,
} from './game/IsometricEngine';
import {
  BuildingPartType,
  CharacterAppearance,
  CoopPlayerRole,
  EquipmentSlotType,
  FarmingPlotState,
  GameShellState,
  GraphicsPreset,
  InventoryItemInstance,
  MarkasRoomId,
  NPCTradeOffer,
  PixelResolutionMode,
  PlayerStructure,
  QuestDefinition,
  QuestStatus,
  RemotePlayerState,
} from './game/types';
import {
  generateChunkLootContainer,
  generateInitialBuildings,
  generateInitialContainers,
  generateInitialInventory,
  generateInitialVehicles,
  generateInitialZombies,
} from './game/worldGen';
import {
  createInitialDynamicEvents,
  createInitialNPCs,
  createInitialQuests,
} from './game/questsData';
import { CRAFTING_RECIPES, INDONESIAN_ITEMS } from './game/itemsData';
import {
  calculateEquipmentBonuses,
  clamp,
  consumeItemEffects,
  cycleNextPixelResolution,
  cycleNextWeather,
  executeCraftRecipe,
  getChunkCoords,
  getPixelResolutionMeta,
  repairBuildingHealth,
  repairBuildingPart,
  spawnSiegeZombieWave,
  transferContainerItemToInventory,
  unlockOrUpgradeMarkasRoom,
  upgradeBuildingLevel,
  upgradeBuildingPart,
  upgradeWeaponTier,
} from './game/rules';
import { soundEngine } from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { CraftingBuildingModal, CraftingModalTab } from './components/CraftingBuildingModal';
import { WorldMapModal, WorldBookmark } from './components/WorldMapModal';
import { MultiplayerModal, MultiplayerServerRecord } from './components/MultiplayerModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { JournalModal } from './components/JournalModal';
import { NPCModal } from './components/NPCModal';

const QUEST_STORAGE_KEY = 'pz_wanasurya_quests_v2';

function loadInitialPersistedQuests(): QuestDefinition[] {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(QUEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length >= 9) {
          return parsed;
        }
      }
    }
  } catch {
    // ignore storage error
  }
  return createInitialQuests();
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Sync ?autostart=1 for automated headless verification
  const initialShellState: GameShellState =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1'
      ? 'playing'
      : 'title';

  const [gameState, setGameState] = useState<GameShellState>(initialShellState);
  const [, setHudTickCounter] = useState(0);

  // Character Profile & Auth State
  const [characterName, setCharacterName] = useState('Raka Pratama');
  const [profession, setProfession] = useState('Mekanik Bengkel');
  const [appearance, setAppearance] = useState<CharacterAppearance>({
    gender: 'Pria',
    hairStyle: 'Cepak Taktis',
    hairColor: '#1c1917',
    skinColor: '#c68642',
    shirtColor: '#7f1d1d',
    pantsColor: '#1e293b',
    shoesColor: '#0f172a',
    accessory: 'Topi Rimba',
  });
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>('HIGH');
  const [pixelResolutionMode, setPixelResolutionMode] =
    useState<PixelResolutionMode>('PIXEL_2D_STD');

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState('survivor@nusantara.id');
  const [userRole, setUserRole] = useState('super_admin');
  const [characterId, setCharacterId] = useState<string>('default-char-id');
  const [worldId, setWorldId] = useState<string>('default-world-id');
  const [lastWorldName, setLastWorldName] = useState('Wilayah Wanasurya (Kabupaten Banyuasin)');
  const [hasSavedProgress, setHasSavedProgress] = useState(true);

  // Active Modal Overlay State (Separate Admin route ?admin=1 or /admin opens Admin Dashboard directly for administrators)
  const initialAdminRoute =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('admin') === '1' ||
      window.location.pathname === '/admin');

  const [activeModal, setActiveModal] = useState<
    'none' | 'inventory' | 'crafting' | 'map' | 'multiplayer' | 'admin' | 'journal' | 'npc'
  >(initialAdminRoute ? 'admin' : 'none');
  const [craftingInitialTab, setCraftingInitialTab] = useState<CraftingModalTab>('markas_upgrade');
  const [activeContainerId, setActiveContainerId] = useState<string | null>(null);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>('npc_hendra');
  const [trackedQuestId, setTrackedQuestId] = useState<string>('main_01');
  const [saveStatusText, setSaveStatusText] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Multiplayer & Radio State
  const initialRoomParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')
      : null;
  const [connectedServerId, setConnectedServerId] = useState(
    initialRoomParam ? initialRoomParam.toUpperCase() : 'WNS1'
  );
  const [activeRoomCode, setActiveRoomCode] = useState(
    initialRoomParam ? initialRoomParam.toUpperCase() : 'WNS1'
  );
  const [selectedCoopRole, setSelectedCoopRole] = useState<CoopPlayerRole>('Fighter');
  const [activeServerName, setActiveServerName] = useState(
    'Wanasurya Survival Official #1 (Indonesia)'
  );
  const [wsConnected, setWsConnected] = useState(false);
  const [announcement, setAnnouncement] = useState(
    'POSKO BNPB WANASURYA: Jaga barikade safehouse dan rebus air sebelum dikonsumsi.'
  );
  const [chatMessages, setChatMessages] = useState<
    Array<{ sender: string; text: string; time: string }>
  >([
    {
      sender: 'RADIO BNPB',
      text: 'Frekuensi darurat 142.850 MHz aktif. Hindari RSUD Wanasurya pada malam hari.',
      time: '08:00',
    },
  ]);

  const [bookmarks, setBookmarks] = useState<WorldBookmark[]>([
    { id: 'bm_1', label: 'Safehouse Alun-Alun Wanasurya', x: 0, z: 0 },
    { id: 'bm_2', label: 'Warung Logistik Bu Sari', x: -14, z: -12 },
    { id: 'bm_3', label: 'Puskesmas Mekarsari', x: 16, z: -12 },
  ]);

  // Mutable Simulation Ref shared with 60fps 2D Pixel Art IsometricEngine
  const simRef = useRef<SimulationSharedState>({
    gameState: initialShellState,
    playerX: -14,
    playerZ: -6.8,
    playerRotation: Math.PI,
    compassDir: 'N',
    animState: 'Idle',
    flashlightOn: false,
    isSprinting: false,
    isCrouching: false,
    drivingVehicleId: null,
    cameraZoom: 1,
    timeOfDay: 8.5,
    dayCount: 1,
    weather: 'Cerah',
    graphicsPreset: 'HIGH',
    pixelResolutionMode: 'PIXEL_2D_STD',
    appearance: {
      gender: 'Pria',
      hairStyle: 'Cepak Taktis',
      hairColor: '#1c1917',
      skinColor: '#c68642',
      shirtColor: '#7f1d1d',
      pantsColor: '#1e293b',
      shoesColor: '#0f172a',
      accessory: 'Topi Rimba',
    },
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
    survivalLog: [
      {
        id: 'slog_init_1',
        text: 'Found Wood: Kayu Papan & Bambu ditemukan di sekitar Posko Alun-Alun',
        category: 'loot',
        gameTime: 'H1 08:15',
        timestamp: Date.now() - 45000,
      },
      {
        id: 'slog_init_2',
        text: 'Cooked Meal: Nasi Goreng Darurat dimasak di Api Unggun Posko',
        category: 'cook',
        gameTime: 'H1 08:20',
        timestamp: Date.now() - 30000,
      },
      {
        id: 'slog_init_3',
        text: 'Defeated Zombie: Shambler tereliminasi di dekat Warung Bu Sari',
        category: 'combat',
        gameTime: 'H1 08:25',
        timestamp: Date.now() - 15000,
      },
      {
        id: 'slog_init_4',
        text: 'Misi Aktif: MISSION 01 — AWAL KEKACAUAN (Wilayah Wanasurya)',
        category: 'quest',
        gameTime: 'H1 08:30',
        timestamp: Date.now() - 5000,
      },
    ],
    quests: loadInitialPersistedQuests(),
    dynamicEvents: createInitialDynamicEvents(),
    npcs: createInitialNPCs(),
    reputation: 50,
    npcRescuedCount: 1,
    inventory: generateInitialInventory(),
    buildings: generateInitialBuildings(),
    containers: [
      ...generateInitialContainers(),
      generateChunkLootContainer(0, 0),
    ],
    structures: [
      {
        id: 'str_init_campfire',
        type: 'api_unggun',
        name: 'Api Unggun Posko',
        x: 3.5,
        z: -3.5,
        health: 120,
        maxHealth: 120,
        builderName: 'Raka Pratama',
      },
      {
        id: 'str_init_barricade',
        type: 'barikade_kayu',
        name: 'Barikade Kayu Sektor',
        x: -4.5,
        z: 3.5,
        health: 220,
        maxHealth: 220,
        builderName: 'Raka Pratama',
      },
    ],
    farmingPlots: [
      {
        id: 'plot_init_cabai',
        cropType: 'Cabai',
        x: 5,
        z: -5,
        stage: 3,
        growthProgress: 75,
        waterLevel: 85,
        health: 100,
      },
      {
        id: 'plot_init_singkong',
        cropType: 'Singkong',
        x: 7,
        z: -5,
        stage: 4,
        growthProgress: 100,
        waterLevel: 80,
        health: 100,
      },
    ],
    vehicles: generateInitialVehicles(),
    zombies: generateInitialZombies(),
    remotePlayers: {},
    discoveredChunks: new Set(['0,0']),
    survivalSeconds: 0,
    zombieKills: 0,
    itemsLootedCount: 0,
    nearbyContainerId: null,
    nearbyVehicleId: null,
    nearbyBuildingDoorId: null,
    nearbyNpcId: null,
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
    },
    mobileInput: { dx: 0, dz: 0, sprinting: false },
  });

  const actionTriggerRef = useRef({
    attack: false,
    interact: false,
    toggleFlashlight: false,
    reload: false,
  });

  const wsRef = useRef<WebSocket | null>(null);

  // Listen for Google Maps quota exceeded event
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Keep document.body.dataset.state & simRef.current.gameState in sync
  useEffect(() => {
    document.body.dataset.state = gameState;
    simRef.current.gameState = gameState;
  }, [gameState]);

  // Keep appearance, graphics preset & 2D pixel resolution mode synced into simRef
  useEffect(() => {
    simRef.current.appearance = appearance;
    simRef.current.graphicsPreset = graphicsPreset;
    simRef.current.pixelResolutionMode = pixelResolutionMode;
  }, [appearance, graphicsPreset, pixelResolutionMode]);

  // Restore saved auth session & per-account survival progress
  useEffect(() => {
    try {
      const savedSession = window.localStorage.getItem('pz_auth_session');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed?.email) {
          setIsAuthenticated(true);
          setUserEmail(parsed.email);
          setUserRole(parsed.role || 'survivor');
          if (parsed.displayName) {
            setCharacterName(parsed.displayName);
          }
          const savedProgressRaw = window.localStorage.getItem(`pz_save_${parsed.email}`);
          if (savedProgressRaw) {
            const sp = JSON.parse(savedProgressRaw);
            const sim = simRef.current;
            if (typeof sp.playerX === 'number') sim.playerX = sp.playerX;
            if (typeof sp.playerZ === 'number') sim.playerZ = sp.playerZ;
            if (typeof sp.zombieKills === 'number') sim.zombieKills = sp.zombieKills;
            if (typeof sp.survivalSeconds === 'number') sim.survivalSeconds = sp.survivalSeconds;
            if (sp.attributes) sim.attributes = { ...sim.attributes, ...sp.attributes };
            if (Array.isArray(sp.inventory) && sp.inventory.length > 0) sim.inventory = sp.inventory;
            if (sp.markasState) {
              const mainBase = sim.buildings.find((b) => b.isMainBase);
              if (mainBase) {
                mainBase.level = sp.markasState.level ?? mainBase.level;
                mainBase.materialTier = sp.markasState.materialTier ?? mainBase.materialTier;
                mainBase.health = sp.markasState.health ?? mainBase.health;
                mainBase.maxHealth = sp.markasState.maxHealth ?? mainBase.maxHealth;
                if (sp.markasState.rooms) mainBase.rooms = sp.markasState.rooms;
                if (sp.markasState.parts) mainBase.parts = sp.markasState.parts;
              }
            }
            setHasSavedProgress(true);
          }
        }
      }
    } catch {
      // ignore local storage error
    }
  }, []);

  // Bootstrap from PostgreSQL Cloud SQL backend
  useEffect(() => {
    let mounted = true;
    async function bootstrapWorld() {
      try {
        const res = await fetch('/api/bootstrap');
        if (!res.ok || !mounted) return;
        const data = await res.json();
        if (data.savedCharacter) {
          setCharacterId(String(data.savedCharacter.id || 'default-char-id'));
          setCharacterName(data.savedCharacter.name || 'Raka Pratama');
          setProfession(data.savedCharacter.profession || 'Mekanik Bengkel');
          setHasSavedProgress(true);
        }
        if (data.world) {
          setWorldId(String(data.world.id || 'default-world-id'));
          setLastWorldName(data.world.name || 'Wilayah Wanasurya (Kabupaten Banyuasin)');
        }
        if (data.announcement) {
          setAnnouncement(data.announcement);
        }
      } catch {
        // Fallback local simulation ready
      }
    }
    bootstrapWorld();
    return () => {
      mounted = false;
    };
  }, []);

  // WebSocket Co-op Room Connection (Synchronizes player positions, containers, zombies, Markas buildings & activity per roomId)
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let socket: WebSocket | null = null;

    try {
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        setWsConnected(true);
        socket?.send(
          JSON.stringify({
            type: 'player:join',
            username: characterName,
            roomId: activeRoomCode,
            x: simRef.current.playerX,
            z: simRef.current.playerZ,
            shirtColor: appearance.shirtColor,
          })
        );
      };

      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (
            (msg.type === 'world:init' || msg.type === 'server:joined') &&
            Array.isArray(msg.players)
          ) {
            const map: Record<string, RemotePlayerState> = {};
            for (const p of msg.players) {
              if (p.id !== msg.selfId) {
                map[p.id] = p;
              }
            }
            simRef.current.remotePlayers = map;
            if (msg.announcement) {
              setAnnouncement(msg.announcement);
            }
          } else if (msg.type === 'player:joined' && msg.player) {
            simRef.current.remotePlayers[msg.player.id] = msg.player;
          } else if (msg.type === 'player:moved' && msg.id) {
            simRef.current.remotePlayers[msg.id] = {
              id: msg.id,
              username: msg.username || 'Penyintas',
              x: msg.x,
              z: msg.z,
              rotation: msg.rotation || 0,
              animState: msg.animState || 'Idle',
              health: msg.health ?? 100,
              equippedItemCode: msg.equippedItemCode || 'parang_baja',
              shirtColor: msg.shirtColor || '#1e3a8a',
            };
          } else if (msg.type === 'player:left' && msg.id) {
            delete simRef.current.remotePlayers[msg.id];
          } else if (msg.type === 'container:item_removed' && msg.containerId && msg.itemInstanceId) {
            const container = simRef.current.containers.find((c) => c.id === msg.containerId);
            if (container) {
              container.items = container.items.filter((i) => i.id !== msg.itemInstanceId);
            }
          } else if (msg.type === 'zombie:updated' && msg.zombieId) {
            const z = simRef.current.zombies.find((zm) => zm.id === msg.zombieId);
            if (z) {
              z.health = msg.health;
              if (msg.state) z.state = msg.state;
            }
          } else if (msg.type === 'building:updated' && msg.buildingId) {
            const b = simRef.current.buildings.find((bl) => bl.id === msg.buildingId);
            if (b) {
              if (typeof msg.level === 'number') b.level = msg.level;
              if (msg.materialTier) b.materialTier = msg.materialTier;
              if (typeof msg.health === 'number') b.health = msg.health;
              if (typeof msg.maxHealth === 'number') b.maxHealth = msg.maxHealth;
              if (msg.rooms) b.rooms = msg.rooms;
              if (msg.parts) b.parts = msg.parts;
            }
          } else if (msg.type === 'structure:created' && msg.structure) {
            if (!simRef.current.structures.some((s) => s.id === msg.structure.id)) {
              simRef.current.structures.push(msg.structure);
            }
          } else if (msg.type === 'room:created' && msg.roomCode) {
            const newCode = String(msg.roomCode).toUpperCase();
            setActiveRoomCode(newCode);
            if (msg.roomId) {
              setConnectedServerId(String(msg.roomId));
            }
            if (msg.roomName) {
              setActiveServerName(`${msg.roomName} (Room ${newCode})`);
            }
            recordSurvivalLog(
              simRef.current,
              `[WEBSOCKET ROOM CREATED] Room "${msg.roomName || newCode}" terdaftar dengan Kode 4-Digit [${newCode}]`,
              'system'
            );
          } else if (msg.type === 'activity:broadcast' && msg.text) {
            recordSurvivalLog(simRef.current, `[ROOM ${activeRoomCode}] ${msg.text}`, 'system');
          } else if (msg.type === 'chat:message' && msg.sender && msg.text) {
            const time = msg.timestamp || '08:30';
            setChatMessages((prev) => [...prev.slice(-30), { sender: msg.sender, text: msg.text, time }]);
          } else if (msg.type === 'system:announcement' && msg.text) {
            setAnnouncement(`DARURAT BNPB: ${msg.text}`);
          }
        } catch {
          // ignore malformed packet
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
      };
    } catch {
      setWsConnected(false);
    }

    return () => {
      socket?.close();
    };
  }, [characterName, appearance.shirtColor, activeRoomCode]);

  // Global Keyboard Shortcuts for Shell Transitions & Modals ([Tab], [I], [M], [J], [N], [Esc])
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (gameState === 'title') {
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (gameState === 'playing') {
          setGameState('paused');
        } else if (gameState === 'paused') {
          setGameState('playing');
        }
        return;
      }

      if (gameState !== 'playing') return;

      if (e.code === 'Tab') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'inventory' ? 'none' : 'inventory'));
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'crafting' ? 'none' : 'crafting'));
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'map' ? 'none' : 'map'));
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'journal' ? 'none' : 'journal'));
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'npc' ? 'none' : 'npc'));
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        const nextMode = cycleNextPixelResolution(simRef.current.pixelResolutionMode || 'PIXEL_2D_STD');
        simRef.current.pixelResolutionMode = nextMode;
        setPixelResolutionMode(nextMode);
        const meta = getPixelResolutionMeta(nextMode);
        recordSurvivalLog(simRef.current, `Resolusi layar diubah ke: ${meta.label}`, 'system');
        setHudTickCounter((c) => (c + 1) % 100000);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, activeModal]);

  const persistQuestsLocally = useCallback(() => {
    try {
      window.localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(simRef.current.quests));
    } catch {
      // ignore
    }
  }, []);

  const persistMarkasLocally = useCallback(() => {
    try {
      const sim = simRef.current;
      const mainBase = sim.buildings.find((b) => b.isMainBase);
      if (mainBase) {
        const markasState = {
          level: mainBase.level,
          materialTier: mainBase.materialTier,
          health: mainBase.health,
          maxHealth: mainBase.maxHealth,
          rooms: mainBase.rooms,
          parts: mainBase.parts,
        };
        window.localStorage.setItem('pz_markas_state_v2', JSON.stringify(markasState));
        window.localStorage.setItem(
          `pz_save_${userEmail}`,
          JSON.stringify({
            playerX: sim.playerX,
            playerZ: sim.playerZ,
            zombieKills: sim.zombieKills,
            survivalSeconds: Math.round(sim.survivalSeconds),
            attributes: sim.attributes,
            inventory: sim.inventory,
            markasState,
            updatedAt: Date.now(),
          })
        );
      }
    } catch {
      // ignore
    }
  }, [userEmail]);

  const handleHudTick = useCallback(() => {
    // Auto-advance trackedQuestId if currently tracked quest is completed
    const activeQ = simRef.current.quests.find((q) => q.id === trackedQuestId);
    if (activeQ && activeQ.status === 'completed') {
      const nextActive = simRef.current.quests.find(
        (q) => q.type === 'main' && q.status === 'active'
      );
      if (nextActive && nextActive.id !== trackedQuestId) {
        setTrackedQuestId(nextActive.id);
      }
    }
    setHudTickCounter((c) => (c + 1) % 100000);
  }, [trackedQuestId]);

  const handleOpenContainer = useCallback((containerId: string) => {
    setActiveContainerId(containerId);
    setActiveModal('inventory');
  }, []);

  const handleOpenNpc = useCallback((npcId: string) => {
    setSelectedNpcId(npcId);
    setActiveModal('npc');
  }, []);

  const handleGameOver = useCallback(() => {
    setActiveModal('none');
    setGameState('gameover');
  }, []);

  const handleCycleWeather = useCallback(() => {
    const sim = simRef.current;
    sim.weather = cycleNextWeather(sim.weather);
    recordSurvivalLog(sim, `Perubahan cuaca di Wanasurya: ${sim.weather}`, 'weather');
    handleHudTick();
  }, [handleHudTick]);

  const handleCyclePixelResolution = useCallback(() => {
    const sim = simRef.current;
    const nextMode = cycleNextPixelResolution(sim.pixelResolutionMode || 'PIXEL_2D_STD');
    sim.pixelResolutionMode = nextMode;
    setPixelResolutionMode(nextMode);
    const meta = getPixelResolutionMeta(nextMode);
    recordSurvivalLog(sim, `Resolusi layar diubah ke: ${meta.label}`, 'system');
    handleHudTick();
  }, [handleHudTick]);

  // Continue Game (Resumes account-saved survival state)
  const handleContinueGame = useCallback(() => {
    const sim = simRef.current;
    try {
      const savedProgressRaw = window.localStorage.getItem(`pz_save_${userEmail}`);
      if (savedProgressRaw) {
        const sp = JSON.parse(savedProgressRaw);
        if (typeof sp.playerX === 'number') sim.playerX = sp.playerX;
        if (typeof sp.playerZ === 'number') sim.playerZ = sp.playerZ;
        if (typeof sp.zombieKills === 'number') sim.zombieKills = sp.zombieKills;
        if (typeof sp.survivalSeconds === 'number') sim.survivalSeconds = sp.survivalSeconds;
        if (sp.attributes) sim.attributes = { ...sim.attributes, ...sp.attributes };
        if (Array.isArray(sp.inventory) && sp.inventory.length > 0) sim.inventory = sp.inventory;
        if (sp.markasState) {
          const mainBase = sim.buildings.find((b) => b.isMainBase);
          if (mainBase) {
            mainBase.level = sp.markasState.level ?? mainBase.level;
            mainBase.materialTier = sp.markasState.materialTier ?? mainBase.materialTier;
            mainBase.health = sp.markasState.health ?? mainBase.health;
            mainBase.maxHealth = sp.markasState.maxHealth ?? mainBase.maxHealth;
            if (sp.markasState.rooms) mainBase.rooms = sp.markasState.rooms;
            if (sp.markasState.parts) mainBase.parts = sp.markasState.parts;
          }
        }
      }
    } catch {
      // ignore
    }
    if (gameState === 'gameover') {
      sim.attributes.health = 100;
      sim.attributes.bleeding = false;
      sim.attributes.infection = 0;
    }
    setActiveModal('none');
    setGameState('playing');
  }, [gameState, userEmail]);

  // Single Player -> New Game (Starts a fresh Day 1 survival run and saves to player account)
  const handleStartNewGame = useCallback(() => {
    const sim = simRef.current;
    sim.playerX = -14;
    sim.playerZ = -6.8;
    sim.dayCount = 1;
    sim.timeOfDay = 8.5;
    sim.weather = 'Cerah';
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
    sim.buildings = generateInitialBuildings();
    sim.containers = [...generateInitialContainers(), generateChunkLootContainer(0, 0)];
    sim.zombies = generateInitialZombies();
    sim.quests = createInitialQuests();
    sim.survivalSeconds = 0;
    sim.zombieKills = 0;
    sim.itemsLootedCount = 0;
    if (sim.baseSiegeState) {
      sim.baseSiegeState.phase = 'EXPLORATION';
      sim.baseSiegeState.waveNumber = 1;
      sim.baseSiegeState.countdownSeconds = sim.baseSiegeState.cycleDurationSeconds || 600;
      sim.baseSiegeState.zombiesRemainingInWave = 0;
    }
    recordSurvivalLog(
      sim,
      `NEW GAME DIMULAI: ${characterName} (${profession}) memulai bertahan hidup baru di Wilayah Wanasurya!`,
      'system'
    );
    setHasSavedProgress(true);
    persistQuestsLocally();
    persistMarkasLocally();
    setActiveModal('none');
    setGameState('playing');
  }, [characterName, profession, persistQuestsLocally, persistMarkasLocally]);

  const handleGoogleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        setIsAuthenticated(true);
        setUserEmail(result.user.email || 'survivor@nusantara.id');
        if (result.user.displayName) {
          setCharacterName(result.user.displayName);
        }
      }
    } catch {
      setIsAuthenticated(true);
    }
  };

  const handleEmailAuthSuccess = (user: {
    uid: string;
    email: string;
    displayName: string;
    role: string;
  }) => {
    setIsAuthenticated(true);
    setUserEmail(user.email || 'survivor@nusantara.id');
    setUserRole(user.role || 'survivor');
    if (user.displayName) {
      setCharacterName(user.displayName);
    }
    try {
      window.localStorage.setItem('pz_auth_session', JSON.stringify(user));
    } catch {
      // ignore storage error
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    try {
      window.localStorage.removeItem('pz_auth_session');
    } catch {
      // ignore
    }
  };

  const handleSaveProgress = async () => {
    setSaveStatusText('Menyimpan...');
    const sim = simRef.current;
    persistQuestsLocally();
    persistMarkasLocally();
    setHasSavedProgress(true);
    const mainBase = sim.buildings.find((b) => b.isMainBase);
    try {
      await fetch('/api/character/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
          markasState: mainBase
            ? {
                level: mainBase.level,
                materialTier: mainBase.materialTier,
                health: mainBase.health,
                maxHealth: mainBase.maxHealth,
                rooms: mainBase.rooms,
                parts: mainBase.parts,
              }
            : null,
        }),
      });
      recordSurvivalLog(sim, 'Progres karakter, 6 ruangan markas & komponen bangunan disimpan ke akun pemain', 'system');
      setSaveStatusText('Tersimpan ✓');
    } catch {
      setSaveStatusText('Tersimpan ✓');
    }
    handleHudTick();
    setTimeout(() => setSaveStatusText(null), 2500);
  };

  // Inventory & Container Actions
  const handleUseItem = (item: InventoryItemInstance) => {
    const def = INDONESIAN_ITEMS[item.itemCode];
    if (!def?.consumableEffects) return;
    const sim = simRef.current;
    const wasSakit = Boolean(sim.attributes.isSakit);
    const res = consumeItemEffects(sim.attributes, item.itemCode);
    if (!res.consumed) return;
    sim.attributes = res.updated;

    soundEngine.playEatOrHeal();

    if (def.category === 'Medical') {
      triggerCharacterSkillGain(sim, 'FirstAid', 0.25, `Perawatan Medis (${def.name})`);
      recordSurvivalLog(
        sim,
        wasSakit && !sim.attributes.isSakit
          ? `Menggunakan obat medis: ${def.name} — Status Sakit (Demam) sembuh & regenerasi stamina pulih!`
          : `Menggunakan obat medis: ${def.name}`,
        'system'
      );
      triggerQuestAction(sim, 'use_item', item.itemCode, 1);
    } else if (def.category === 'Food' || def.category === 'Drink') {
      triggerCharacterSkillGain(sim, 'Cooking', 0.15, `Konsumsi Ransum (${def.name})`);
      recordSurvivalLog(sim, `Cooked Meal / Konsumsi: ${def.name}`, 'cook');
      triggerQuestAction(sim, 'use_item', item.itemCode, 1);
    }

    sim.inventory = sim.inventory
      .map((slot) => (slot.id === item.id ? { ...slot, quantity: slot.quantity - 1 } : slot))
      .filter((slot) => slot.quantity > 0);
    persistQuestsLocally();
    handleHudTick();
  };

  const handleEquipItem = (item: InventoryItemInstance) => {
    const sim = simRef.current;
    sim.animState = 'Weapon switching';
    const def = INDONESIAN_ITEMS[item.itemCode];
    const targetSlot: EquipmentSlotType =
      def?.equipmentStats?.slot ||
      item.equippedSlot ||
      (def?.weaponStats?.type === 'ranged' ? 'secondary_weapon' : 'main_weapon');

    sim.inventory = sim.inventory.map((slot) => {
      if (slot.id === item.id) {
        return { ...slot, isEquipped: true, equippedSlot: targetSlot };
      }
      const slotDef = INDONESIAN_ITEMS[slot.itemCode];
      const existingSlotType: EquipmentSlotType =
        slot.equippedSlot ||
        slotDef?.equipmentStats?.slot ||
        (slotDef?.weaponStats?.type === 'ranged' ? 'secondary_weapon' : 'main_weapon');
      if (slot.isEquipped && existingSlotType === targetSlot) {
        return { ...slot, isEquipped: false };
      }
      return slot;
    });
    const bonuses = calculateEquipmentBonuses(sim.inventory);
    sim.attributes.defense = bonuses.defense;
    if (def) {
      recordSurvivalLog(sim, `Menggunakan perlengkapan [${targetSlot.toUpperCase()}]: ${def.name}`, 'system');
    }
    handleHudTick();
  };

  const handleEquipNextWeapon = () => {
    const weapons = simRef.current.inventory.filter((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
    if (weapons.length <= 1) return;
    const currentIdx = weapons.findIndex((w) => w.isEquipped);
    const nextWeapon = weapons[(currentIdx + 1) % weapons.length];
    handleEquipItem(nextWeapon);
  };

  const handleDropItem = (item: InventoryItemInstance) => {
    simRef.current.inventory = simRef.current.inventory.filter((slot) => slot.id !== item.id);
    handleHudTick();
  };

  const handleLootContainerItem = (containerId: string, itemInstanceId: string) => {
    const sim = simRef.current;
    const container = sim.containers.find((c) => c.id === containerId);
    if (!container) return;

    const lootedSlot = container.items.find((i) => i.id === itemInstanceId);
    const equipBonuses = calculateEquipmentBonuses(sim.inventory);
    const maxWeight = 18 + sim.skills.Strength * 2 + equipBonuses.backpackBonusKg;
    const res = transferContainerItemToInventory(
      container.items,
      sim.inventory,
      itemInstanceId,
      maxWeight
    );
    if (res.success) {
      container.items = res.updatedContainerItems;
      container.isSearched = true;
      sim.inventory = res.updatedInventory;
      sim.itemsLootedCount += 1;
      soundEngine.playLootPickup();

      const itemCode = lootedSlot?.itemCode || 'kayu_papan';
      const itemDef = INDONESIAN_ITEMS[itemCode];
      const itemName = itemDef?.name || itemCode;
      if (itemCode.includes('kayu') || itemCode.includes('bambu')) {
        recordSurvivalLog(sim, `Found Wood: ${itemName} (+${lootedSlot?.quantity || 1}) dari ${container.name}`, 'loot');
      } else {
        recordSurvivalLog(sim, `Menemukan ${itemName} (+${lootedSlot?.quantity || 1}) di ${container.name}`, 'loot');
      }

      triggerQuestAction(sim, 'loot_item', itemCode, lootedSlot?.quantity || 1);
      triggerCharacterSkillGain(sim, 'Survival', 0.18, `Penjarahan ${container.name}`);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'container:loot',
            containerId,
            itemInstanceId,
            itemCode,
          })
        );
      }
      persistQuestsLocally();
      persistMarkasLocally();
      handleHudTick();
    }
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

  // Crafting, Base Building & Farming Actions
  const handleCraftRecipe = (recipeCode: string) => {
    const sim = simRef.current;
    const recipe = CRAFTING_RECIPES.find((r) => r.code === recipeCode);
    if (!recipe) return;
    const res = executeCraftRecipe(recipe, sim.inventory);
    if (res.success) {
      sim.inventory = res.updatedInventory;
      soundEngine.playBuildHammer();
      const targetSkill = recipe.requiredSkill || 'Carpentry';
      triggerCharacterSkillGain(sim, targetSkill, 0.3, `Crafting ${recipe.name}`);
      if (recipe.category === 'Masakan') {
        recordSurvivalLog(sim, `Cooked Meal: ${recipe.name} selesai dimasak`, 'cook');
      } else {
        recordSurvivalLog(sim, `Merakit item: ${recipe.name}`, 'craft');
      }
      triggerQuestAction(sim, 'craft_item', recipe.resultItemCode, 1);
      persistQuestsLocally();
      handleHudTick();
    }
  };

  const handleBuildStructure = async (
    type: PlayerStructure['type'],
    name: string,
    woodCost: number,
    maxHealth: number
  ) => {
    const sim = simRef.current;
    let remaining = woodCost;
    sim.inventory = sim.inventory
      .map((slot) => {
        if (slot.itemCode === 'kayu_papan' && remaining > 0) {
          const take = Math.min(slot.quantity, remaining);
          remaining -= take;
          return { ...slot, quantity: slot.quantity - take };
        }
        return slot;
      })
      .filter((s) => s.quantity > 0);

    const newStruct: PlayerStructure = {
      id: `struct_${Date.now()}`,
      type,
      name,
      x: Math.round((sim.playerX + Math.sin(sim.playerRotation) * 2.2) * 10) / 10,
      z: Math.round((sim.playerZ + Math.cos(sim.playerRotation) * 2.2) * 10) / 10,
      health: maxHealth,
      maxHealth,
      builderName: characterName,
    };

    sim.structures.push(newStruct);
    soundEngine.playBuildHammer();
    recordSurvivalLog(sim, `Membangun struktur pertahanan: ${name}`, 'build');
    triggerQuestAction(sim, 'build_structure', type, 1);
    triggerCharacterSkillGain(sim, 'Carpentry', 0.35, `Konstruksi ${name}`);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'structure:placed',
          structure: newStruct,
        })
      );
    }
    persistQuestsLocally();
    persistMarkasLocally();
    handleHudTick();

    try {
      await fetch('/api/world/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worldId,
          type,
          x: newStruct.x,
          z: newStruct.z,
          health: maxHealth,
        }),
      });
    } catch {
      // persisted locally in simulation
    }
  };

  const handlePlantCrop = async (cropType: FarmingPlotState['cropType']) => {
    const sim = simRef.current;
    sim.inventory = sim.inventory
      .map((slot) =>
        slot.itemCode === 'benih_tanaman' ? { ...slot, quantity: slot.quantity - 1 } : slot
      )
      .filter((s) => s.quantity > 0);

    const newPlot: FarmingPlotState = {
      id: `plot_${Date.now()}`,
      cropType,
      x: Math.round((sim.playerX + (Math.random() - 0.5) * 3) * 10) / 10,
      z: Math.round((sim.playerZ + (Math.random() - 0.5) * 3) * 10) / 10,
      stage: 1,
      growthProgress: 20,
      waterLevel: 90,
      health: 100,
    };
    sim.farmingPlots.push(newPlot);
    soundEngine.playLootPickup();
    recordSurvivalLog(sim, `Menanam bibit pertanian: ${cropType}`, 'farm');
    triggerQuestAction(sim, 'plant_crop', cropType, 1);
    triggerCharacterSkillGain(sim, 'Farming', 0.25, `Menanam Bibit ${cropType}`);
    persistQuestsLocally();
    handleHudTick();

    try {
      await fetch('/api/world/farm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worldId,
          cropType,
          x: newPlot.x,
          z: newPlot.z,
        }),
      });
    } catch {
      // ignore
    }
  };

  const handleWaterPlot = (plotId: string) => {
    const plot = simRef.current.farmingPlots.find((p) => p.id === plotId);
    if (!plot) return;
    plot.waterLevel = 100;
    plot.growthProgress = clamp(plot.growthProgress + 35, 0, 100);
    plot.stage = plot.growthProgress >= 95 ? 4 : plot.growthProgress >= 65 ? 3 : 2;
    triggerCharacterSkillGain(simRef.current, 'Farming', 0.2, `Menyiram Lahan ${plot.cropType}`);
    handleHudTick();
  };

  const handleHarvestPlot = (plotId: string) => {
    const sim = simRef.current;
    const plot = sim.farmingPlots.find((p) => p.id === plotId);
    if (!plot) return;

    sim.farmingPlots = sim.farmingPlots.filter((p) => p.id !== plotId);
    const existing = sim.inventory.find((i) => i.itemCode === 'hasil_panen_segar');
    if (existing) {
      existing.quantity += 3;
    } else {
      sim.inventory.push({
        id: `harvest_${Date.now()}`,
        itemCode: 'hasil_panen_segar',
        quantity: 3,
        slotIndex: sim.inventory.length,
        durability: 100,
        isEquipped: false,
      });
    }
    soundEngine.playLootPickup();
    recordSurvivalLog(sim, `Memanen hasil bumi segar: ${plot.cropType} (+3)`, 'farm');
    triggerQuestAction(sim, 'harvest_crop', plot.cropType, 1);
    triggerCharacterSkillGain(sim, 'Farming', 0.35, `Panen Raya ${plot.cropType}`);
    persistQuestsLocally();
    handleHudTick();
  };

  const handleRepairVehicle = (vehicleId: string) => {
    const sim = simRef.current;
    const veh = sim.vehicles.find((v) => v.id === vehicleId);
    if (!veh) return;
    veh.fuel = clamp(veh.fuel + 35, 0, 100);
    veh.engineHealth = clamp(veh.engineHealth + 25, 0, 100);
    veh.battery = clamp(veh.battery + 25, 0, 100);
    soundEngine.playBuildHammer();
    recordSurvivalLog(sim, `Memperbaiki mesin kendaraan: ${veh.name}`, 'craft');
    triggerQuestAction(sim, 'repair_vehicle', veh.type, 1);
    triggerCharacterSkillGain(sim, 'Mechanics', 0.35, `Servis Mesin ${veh.name}`);
    persistQuestsLocally();
    handleHudTick();
  };

  // Roof-less Markas & Weapon Upgrade Rooms + CoC Zombie Siege Wave Actions
  const handleUpgradeBuildingLevel = (buildingId: string) => {
    const sim = simRef.current;
    const bIdx = sim.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return;
    const res = upgradeBuildingLevel(sim.buildings[bIdx], sim.inventory);
    if (!res.success) return;
    sim.buildings[bIdx] = res.updatedBuilding;
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    triggerCharacterSkillGain(
      sim,
      'Carpentry',
      0.5,
      `Upgrade ${res.updatedBuilding.name} ke LV.${res.newLevel} (${res.newTier})`
    );
    recordSurvivalLog(
      sim,
      `🏰 Upgrade Markas Berhasil: ${res.updatedBuilding.name} naik ke LV.${res.newLevel} (${res.newTier}) · HP ${res.updatedBuilding.maxHealth}`,
      'build'
    );
    triggerQuestAction(sim, 'build_structure', 'barikade_kayu', 1);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'building:upgrade',
          buildingId,
          level: res.updatedBuilding.level,
          materialTier: res.updatedBuilding.materialTier,
          health: res.updatedBuilding.health,
          maxHealth: res.updatedBuilding.maxHealth,
          rooms: res.updatedBuilding.rooms,
          parts: res.updatedBuilding.parts,
        })
      );
    }
    persistQuestsLocally();
    persistMarkasLocally();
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
    triggerCharacterSkillGain(
      sim,
      'Carpentry',
      0.25,
      `Perbaikan Darah Markas (+${res.healedAmount} HP)`
    );
    recordSurvivalLog(
      sim,
      `🔧 Memperbaiki ${res.updatedBuilding.name}: +${res.healedAmount} HP (Kerusakan kini ${res.updatedBuilding.destructionPercent}%)`,
      'build'
    );
    handleHudTick();
  };

  const handleUpgradeWeaponTier = (weaponInstanceId: string) => {
    const sim = simRef.current;
    const res = upgradeWeaponTier(weaponInstanceId, sim.inventory);
    if (!res.success) return;
    sim.inventory = res.updatedInventory;
    soundEngine.playBuildHammer();
    const wepSlot = sim.inventory.find((i) => i.id === weaponInstanceId);
    const wepName = wepSlot ? INDONESIAN_ITEMS[wepSlot.itemCode]?.name || wepSlot.itemCode : 'Senjata';
    triggerCharacterSkillGain(
      sim,
      'Mechanics',
      0.45,
      `Tempa Senjata ${wepName} ke LV.${res.newLevel} (${res.newTier})`
    );
    recordSurvivalLog(
      sim,
      `⚔️ Ruang Senjata: ${wepName} ditempa ke LV.${res.newLevel} (${res.newTier})!`,
      'craft'
    );
    handleHudTick();
  };

  const handleTriggerZombieSiegeNow = () => {
    const sim = simRef.current;
    const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
    if (!mainBase) return;
    const currentWave = sim.baseSiegeState?.waveNumber || 1;
    const waveRes = spawnSiegeZombieWave(mainBase, currentWave, sim.zombies);
    sim.zombies = waveRes.updatedZombies;
    sim.baseSiegeState = {
      phase: 'SIEGE_ACTIVE',
      waveNumber: currentWave,
      countdownSeconds: 0,
      cycleDurationSeconds: sim.baseSiegeState?.cycleDurationSeconds || 600,
      zombiesRemainingInWave: waveRes.spawnedCount,
      totalWaveZombies: waveRes.spawnedCount,
      baseId: mainBase.id,
    };
    soundEngine.playHitImpact(true);
    recordSurvivalLog(
      sim,
      `🚨 SERANGAN ZOMBIE GELOMBANG #${currentWave} DIMULAI! ${waveRes.spawnedCount} Zombie menyerbu Markas Utama (${mainBase.name})!`,
      'combat'
    );
    handleHudTick();
  };

  const handleSetSiegeCycleMinutes = (minutes: 10 | 15) => {
    const sim = simRef.current;
    const secs = minutes * 60;
    if (sim.baseSiegeState) {
      sim.baseSiegeState.cycleDurationSeconds = secs;
      if (sim.baseSiegeState.phase === 'EXPLORATION') {
        sim.baseSiegeState.countdownSeconds = secs;
      }
    }
    recordSurvivalLog(
      sim,
      `⏱️ Siklus serangan zombie ke Markas diatur menjadi ${minutes} menit (${secs} detik).`,
      'system'
    );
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
    soundEngine.playBuildHammer();
    const roomObj = res.updatedBuilding.rooms?.[roomId];
    triggerCharacterSkillGain(
      sim,
      'Carpentry',
      0.45,
      `Bangun/Upgrade ${roomObj?.name || roomId} ke LV.${res.newLevel} (${res.newTier})`
    );
    recordSurvivalLog(
      sim,
      `🏠 Ruangan Markas "${roomObj?.name || roomId}" ditingkatkan ke LV.${res.newLevel} (${res.newTier})!`,
      'build'
    );
    persistMarkasLocally();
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
    soundEngine.playBuildHammer();
    const partObj = res.updatedBuilding.parts?.[partType];
    triggerCharacterSkillGain(
      sim,
      'Carpentry',
      0.4,
      `Upgrade ${partObj?.name || partType} ke LV.${res.newLevel} (${res.newTier})`
    );
    recordSurvivalLog(
      sim,
      `🧱 Komponen Bangunan "${partObj?.name || partType}" ditingkatkan ke LV.${res.newLevel} (${res.newTier})!`,
      'build'
    );
    persistMarkasLocally();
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
    const partObj = res.updatedBuilding.parts?.[partType];
    triggerCharacterSkillGain(
      sim,
      'Carpentry',
      0.25,
      `Perbaikan ${partObj?.name || partType} (+${res.healedAmount} HP)`
    );
    recordSurvivalLog(
      sim,
      `🔧 Memperbaiki komponen "${partObj?.name || partType}": +${res.healedAmount} HP`,
      'build'
    );
    persistMarkasLocally();
    handleHudTick();
  };

  // NPC Interactions (Talk, Heal, Barter Trade, Quest Assignment)
  const handleTalkComplete = (npcId: string, questIdToStart?: string) => {
    const sim = simRef.current;
    const npc = sim.npcs.find((n) => n.id === npcId);
    if (npc) {
      recordSurvivalLog(sim, `Berbicara dengan penyintas: ${npc.name} (${npc.role})`, 'system');
    }
    triggerQuestAction(sim, 'talk_npc', npcId, 1);
    if (questIdToStart) {
      sim.quests = sim.quests.map((q) =>
        q.id === questIdToStart && q.status !== 'completed' ? { ...q, status: 'active' } : q
      );
      setTrackedQuestId(questIdToStart);
    }
    persistQuestsLocally();
    handleHudTick();
  };

  const handleHealByDoctor = (npcId: string) => {
    const sim = simRef.current;
    sim.attributes.health = 100;
    sim.attributes.bleeding = false;
    sim.attributes.infection = 0;
    sim.attributes.pain = 0;
    sim.attributes.isSakit = false;
    sim.attributes.rainExposureSeconds = 0;
    sim.attributes.bodyTemp = 36.8;
    soundEngine.playEatOrHeal();
    const npc = sim.npcs.find((n) => n.id === npcId);
    recordSurvivalLog(
      sim,
      `Mendapat perawatan medis darurat dari ${npc?.name || 'dr. Citra'} (HP 100%)`,
      'system'
    );
    triggerQuestAction(sim, 'talk_npc', npcId, 1);
    persistQuestsLocally();
    handleHudTick();
  };

  const handleTradeWithNpc = (_npcId: string, offer: NPCTradeOffer) => {
    const sim = simRef.current;
    const costSlot = sim.inventory.find((i) => i.itemCode === offer.costItemCode);
    if (!costSlot || costSlot.quantity < offer.costQuantity) return;

    // Deduct cost
    sim.inventory = sim.inventory
      .map((slot) =>
        slot.itemCode === offer.costItemCode
          ? { ...slot, quantity: slot.quantity - offer.costQuantity }
          : slot
      )
      .filter((s) => s.quantity > 0);

    // Grant reward item
    const existingReward = sim.inventory.find((i) => i.itemCode === offer.giveItemCode);
    if (existingReward) {
      existingReward.quantity += offer.giveQuantity;
    } else {
      sim.inventory.push({
        id: `trade_${Date.now()}`,
        itemCode: offer.giveItemCode,
        quantity: offer.giveQuantity,
        slotIndex: sim.inventory.length,
        durability: 100,
        isEquipped: false,
      });
    }

    soundEngine.playLootPickup();
    const giveDef = INDONESIAN_ITEMS[offer.giveItemCode];
    recordSurvivalLog(
      sim,
      `Barter berhasil: menerima ${offer.giveQuantity}x ${giveDef?.name || offer.giveItemCode}`,
      'loot'
    );
    triggerQuestAction(sim, 'loot_item', offer.giveItemCode, offer.giveQuantity);
    persistQuestsLocally();
    handleHudTick();
  };

  const handleRespondDynamicEvent = (eventId: string) => {
    const sim = simRef.current;
    const ev = sim.dynamicEvents.find((e) => e.id === eventId);
    if (!ev || ev.resolved) return;

    sim.playerX = ev.x;
    sim.playerZ = ev.z;
    ev.resolved = true;
    sim.reputation += 15;
    sim.npcRescuedCount += 1;

    // Reward item based on event type
    const rewardCode =
      ev.type === 'supply_cache'
        ? 'sarden_kaleng'
        : ev.type === 'npc_distress'
        ? 'perban_steril'
        : ev.type === 'radio_signal'
        ? 'baterai_aa'
        : 'amunisi_9mm';
    const rewardQty = ev.type === 'supply_cache' ? 2 : 3;

    const existing = sim.inventory.find((i) => i.itemCode === rewardCode);
    if (existing) {
      existing.quantity += rewardQty;
    } else {
      sim.inventory.push({
        id: `event_reward_${Date.now()}`,
        itemCode: rewardCode,
        quantity: rewardQty,
        slotIndex: sim.inventory.length,
        durability: 100,
        isEquipped: false,
      });
    }

    const rewardDef = INDONESIAN_ITEMS[rewardCode];
    recordSurvivalLog(
      sim,
      `Merespons Event Dunia "${ev.title}" di ${ev.district}! Hadiah: ${rewardQty}x ${rewardDef?.name || rewardCode}`,
      'explore'
    );
    triggerQuestAction(sim, 'loot_item', rewardCode, rewardQty);
    soundEngine.playSkillLevelUp(true);
    setActiveModal('none');
    persistQuestsLocally();
    handleHudTick();
  };

  const handleAdminUpdateQuestStatus = (questId: string, status: QuestStatus) => {
    simRef.current.quests = simRef.current.quests.map((q) =>
      q.id === questId
        ? {
            ...q,
            status,
            objectives: q.objectives.map((o) => ({
              ...o,
              currentCount: status === 'completed' ? o.requiredCount : o.currentCount,
              completed: status === 'completed' ? true : o.completed,
            })),
          }
        : q
    );
    persistQuestsLocally();
    handleHudTick();
  };

  const handleAdminHealAllNpcs = () => {
    simRef.current.npcs = simRef.current.npcs.map((n) => ({
      ...n,
      health: n.maxHealth,
      state: 'Idle',
    }));
    handleHudTick();
  };

  const nearbyContainers = simRef.current.containers.filter(
    (c) => Math.hypot(c.x - simRef.current.playerX, c.z - simRef.current.playerZ) <= 18
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090c0a] text-[#e7e5df] select-none">
      {/* Google Maps Demo Key Quota Exceeded Amber Notice Banner */}
      {quotaExceeded && (
        <div
          role="alert"
          className="fixed top-0 inset-x-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-sm flex items-center justify-between gap-4 shadow-sm"
        >
          <div>
            <span className="font-semibold">Google Maps — Demo key quota reached.</span>{' '}
            Map tiles and places requests are paused until you connect a Google Cloud project with billing enabled.
          </div>
          <a
            href="https://developers.google.com/maps/documentation/javascript/get-api-key"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium underline hover:text-amber-800"
          >
            Get an API key
          </a>
        </div>
      )}

      {/* Full-Viewport 2D Orthographic Isometric World Engine */}
      <IsometricEngine
        simRef={simRef}
        actionTriggerRef={actionTriggerRef}
        onHudTick={handleHudTick}
        onOpenContainer={handleOpenContainer}
        onOpenNpc={handleOpenNpc}
        onOpenMarkasUpgrade={() => {
          setCraftingInitialTab('markas_upgrade');
          setActiveModal('crafting');
        }}
        onGameOver={handleGameOver}
        onBroadcastMove={(payload) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'player:move',
                username: characterName,
                shirtColor: appearance.shirtColor,
                ...payload,
              })
            );
          }
        }}
      />

      {/* STATE 1: TITLE SCREEN (PC Video Game Navigation: Landing Page -> Auth -> Main Menu -> Single Player / Multiplayer) */}
      {gameState === 'title' && (
        <TitleScreen
          characterName={characterName}
          setCharacterName={setCharacterName}
          profession={profession}
          setProfession={setProfession}
          appearance={appearance}
          setAppearance={setAppearance}
          graphicsPreset={graphicsPreset}
          setGraphicsPreset={setGraphicsPreset}
          pixelResolutionMode={pixelResolutionMode}
          setPixelResolutionMode={setPixelResolutionMode}
          isAuthenticated={isAuthenticated}
          userEmail={userEmail}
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
          unlockedRoomCount={
            Object.values(
              (simRef.current.buildings.find((b) => b.isMainBase) || simRef.current.buildings[0])
                ?.rooms || {}
            ).filter((r) => r.unlocked).length || 2
          }
          siegeCycleMinutes={
            Math.round((simRef.current.baseSiegeState?.cycleDurationSeconds || 600) / 60)
          }
          onSetSiegeCycleMinutes={handleSetSiegeCycleMinutes}
          onEmailAuthSuccess={handleEmailAuthSuccess}
          onLogout={handleLogout}
          onGoogleLogin={handleGoogleLogin}
          onContinueGame={handleContinueGame}
          onStartNewGame={handleStartNewGame}
          onOpenMultiplayer={() => setActiveModal('multiplayer')}
        />
      )}

      {/* STATE 2: PLAYING HUD */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <GameHUD
          sim={simRef.current}
          characterName={characterName}
          profession={profession}
          activeServerName={activeServerName}
          onlineCount={Object.keys(simRef.current.remotePlayers).length + 1}
          announcement={announcement}
          isMuted={isMuted}
          onToggleMute={() => {
            const muted = soundEngine.toggleMute();
            setIsMuted(muted);
          }}
          onAttack={() => {
            actionTriggerRef.current.attack = true;
          }}
          onInteract={() => {
            actionTriggerRef.current.interact = true;
          }}
          onToggleFlashlight={() => {
            actionTriggerRef.current.toggleFlashlight = true;
          }}
          onCycleWeather={handleCycleWeather}
          onCyclePixelResolution={handleCyclePixelResolution}
          trackedQuestId={trackedQuestId}
          onOpenModal={(modal) => {
            if (modal === 'pause') {
              setGameState('paused');
            } else if (modal === 'crafting') {
              setCraftingInitialTab('crafting');
              setActiveModal('crafting');
            } else {
              setActiveModal(modal);
            }
          }}
          onOpenMarkasUpgrade={() => {
            setCraftingInitialTab('markas_upgrade');
            setActiveModal('crafting');
          }}
          onTriggerZombieSiegeNow={handleTriggerZombieSiegeNow}
          onEquipNextWeapon={handleEquipNextWeapon}
          onSaveProgress={handleSaveProgress}
          saveStatusText={saveStatusText}
        />
      )}

      {/* STATE 3: PAUSED MODAL */}
      {gameState === 'paused' && (
        <div
          role="dialog"
          aria-label="Permainan Dijeda"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0a]/85 p-4"
        >
          <div className="w-full max-w-md bg-[#121613] border border-[#2e3830] rounded-lg p-6 text-[#e7e5df] shadow-2xl">
            <h2 className="text-2xl font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white mb-1">
              PERMAINAN DIJEDA
            </h2>
            <p className="text-xs font-mono text-[#a8a29e] mb-5">
              WILAYAH WANASURYA · HARI KE-{simRef.current.dayCount}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setGameState('playing')}
                className="w-full py-3 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
              >
                Lanjutkan Bertahan Hidup [Esc]
              </button>
              <button
                type="button"
                onClick={handleSaveProgress}
                className="w-full py-2.5 bg-[#1a201c] hover:bg-[#252e28] border border-[#2e3830] text-[#86efac] text-xs font-mono font-bold uppercase rounded cursor-pointer"
              >
                {saveStatusText || 'Simpan Progres ke Cloud SQL'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGameState('playing');
                  setActiveModal('journal');
                }}
                className="w-full py-2.5 bg-[#1a201c] hover:bg-[#252e28] border border-[#2e3830] text-[#fde047] text-xs font-semibold uppercase rounded cursor-pointer"
              >
                Jurnal Misi &quot;Hari-Hari Terakhir&quot; [J]
              </button>
              <button
                type="button"
                onClick={() => {
                  setGameState('playing');
                  setActiveModal('map');
                }}
                className="w-full py-2.5 bg-[#1a201c] hover:bg-[#252e28] border border-[#2e3830] text-[#e7e5df] text-xs font-semibold uppercase rounded cursor-pointer"
              >
                Peta Taktis & Satelit BNPB [M]
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModal('none');
                  setGameState('title');
                }}
                className="w-full py-2.5 bg-[#1a201c] hover:bg-[#252e28] border border-[#2e3830] text-[#a8a29e] hover:text-white text-xs font-semibold uppercase rounded cursor-pointer"
              >
                Kembali ke Layar Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STATE 4: GAMEOVER MODAL */}
      {gameState === 'gameover' && (
        <div
          role="dialog"
          aria-label="Anda Gugur"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090505]/92 p-4"
        >
          <div className="w-full max-w-lg bg-[#141010] border-2 border-[#991b1b] rounded-lg p-7 text-center shadow-2xl">
            <div className="text-xs font-mono uppercase tracking-widest text-[#ef4444] mb-1">
              LAPORAN KEMATIAN PENYINTAS · WILAYAH WANASURYA
            </div>
            <h2 className="text-4xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white mb-2">
              INI ADALAH AKHIR KISAHMU
            </h2>
            <p className="text-xs text-[#a8a29e] mb-6">
              {characterName} ({profession}) tidak berhasil bertahan dari keganasan wabah Wanasurya.
            </p>

            <div className="grid grid-cols-3 gap-3 mb-6 text-left">
              <div className="p-3 bg-[#1c1616] border border-[#3f2323] rounded">
                <div className="text-[10px] font-mono text-[#a8a29e]">WAKTU BERTAHAN</div>
                <div className="text-lg font-mono font-bold text-white mt-0.5">
                  {Math.max(1, Math.round(simRef.current.survivalSeconds))} dtk
                </div>
              </div>
              <div className="p-3 bg-[#1c1616] border border-[#3f2323] rounded">
                <div className="text-[10px] font-mono text-[#a8a29e]">ZOMBIE DIKALAHKAN</div>
                <div className="text-lg font-mono font-bold text-[#ef4444] mt-0.5">
                  {simRef.current.zombieKills}
                </div>
              </div>
              <div className="p-3 bg-[#1c1616] border border-[#3f2323] rounded">
                <div className="text-[10px] font-mono text-[#a8a29e]">LOGISTIK DIKUMPULKAN</div>
                <div className="text-lg font-mono font-bold text-[#eab308] mt-0.5">
                  {simRef.current.itemsLootedCount}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={handleStartNewGame}
                className="px-6 py-3 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
              >
                COBA LAGI (MULAI PENYINTAS BARU)
              </button>
              <button
                type="button"
                onClick={() => setGameState('title')}
                className="px-5 py-3 bg-[#1f1919] hover:bg-[#2d2323] border border-[#3f2e2e] text-[#d6d3cd] text-xs font-semibold uppercase rounded cursor-pointer"
              >
                Layar Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: INVENTORY & CONTAINER LOOTING */}
      <InventoryModal
        isOpen={activeModal === 'inventory'}
        onClose={() => setActiveModal('none')}
        inventory={simRef.current.inventory}
        maxWeight={
          18 +
          simRef.current.skills.Strength * 2 +
          calculateEquipmentBonuses(simRef.current.inventory).backpackBonusKg
        }
        nearbyContainers={
          nearbyContainers.length > 0 ? nearbyContainers : simRef.current.containers.slice(0, 3)
        }
        activeContainerId={activeContainerId}
        onSelectContainer={(id) => setActiveContainerId(id)}
        onUseItem={handleUseItem}
        onEquipItem={handleEquipItem}
        onDropItem={handleDropItem}
        onLootContainerItem={handleLootContainerItem}
        onStoreToContainer={handleStoreToContainer}
      />

      {/* MODAL 2: CRAFTING, ROOF-LESS MARKAS UPGRADE ROOMS, TROPICAL FARMING & SKILLS */}
      <CraftingBuildingModal
        isOpen={activeModal === 'crafting'}
        onClose={() => setActiveModal('none')}
        initialTab={craftingInitialTab}
        activeMarkasRoom={simRef.current.activeMarkasRoom}
        buildings={simRef.current.buildings}
        baseSiegeState={simRef.current.baseSiegeState}
        inventory={simRef.current.inventory}
        attributes={simRef.current.attributes}
        skills={simRef.current.skills}
        structures={simRef.current.structures}
        farmingPlots={simRef.current.farmingPlots}
        vehicles={simRef.current.vehicles}
        playerPos={{ x: simRef.current.playerX, z: simRef.current.playerZ }}
        onCraftRecipe={handleCraftRecipe}
        onBuildStructure={handleBuildStructure}
        onPlantCrop={handlePlantCrop}
        onWaterPlot={handleWaterPlot}
        onHarvestPlot={handleHarvestPlot}
        onRepairVehicle={handleRepairVehicle}
        onUpgradeBuildingLevel={handleUpgradeBuildingLevel}
        onRepairBuildingHealth={handleRepairBuildingHealth}
        onUpgradeWeaponTier={handleUpgradeWeaponTier}
        onTriggerZombieSiegeNow={handleTriggerZombieSiegeNow}
        onSetSiegeCycleMinutes={handleSetSiegeCycleMinutes}
        onUnlockOrUpgradeRoom={handleUnlockOrUpgradeRoom}
        onUpgradeBuildingPart={handleUpgradeBuildingPart}
        onRepairBuildingPart={handleRepairBuildingPart}
      />

      {/* MODAL 3: TACTICAL FOG-OF-WAR MAP & GOOGLE MAPS SATELLITE RECON */}
      <WorldMapModal
        isOpen={activeModal === 'map'}
        onClose={() => setActiveModal('none')}
        playerPos={{ x: simRef.current.playerX, z: simRef.current.playerZ }}
        discoveredChunks={Array.from(simRef.current.discoveredChunks)}
        bookmarks={bookmarks}
        buildings={simRef.current.buildings}
        vehicles={simRef.current.vehicles}
        onFastTravelWaypoint={(x, z, label) => {
          const sim = simRef.current;
          sim.playerX = x;
          sim.playerZ = z;
          const chunkInfo = getChunkCoords(x, z);
          if (!sim.discoveredChunks.has(chunkInfo.key)) {
            sim.discoveredChunks.add(chunkInfo.key);
            const spawnedCrate = generateChunkLootContainer(chunkInfo.cx, chunkInfo.cz);
            if (!sim.containers.some((existing) => existing.id === spawnedCrate.id)) {
              sim.containers.push(spawnedCrate);
            }
            triggerQuestAction(sim, 'discover_chunk', 'any', 1);
            triggerCharacterSkillGain(
              sim,
              'Survival',
              0.2,
              `Eksplorasi ${spawnedCrate.zone} Sektor (${chunkInfo.cx},${chunkInfo.cz})`
            );
          } else {
            triggerCharacterSkillGain(sim, 'Survival', 0.12, `Patroli Taktis ${label}`);
          }
          recordSurvivalLog(sim, `Patroli taktis menuju ${label} (${x}m, ${z}m)`, 'explore');
          setAnnouncement(`PATROLI TAKTIS: Berpindah menuju sektor ${label} (${x}m, ${z}m).`);
          persistQuestsLocally();
          handleHudTick();
        }}
        onAddBookmark={(label, x, z) => {
          setBookmarks((prev) => [...prev, { id: `bm_${Date.now()}`, label, x, z }]);
        }}
      />

      {/* MODAL 4: MULTIPLAYER ROOM BROWSER (Create Room, Join Room, Public Room, Private Room, Invite Friends) */}
      <MultiplayerModal
        isOpen={activeModal === 'multiplayer'}
        onClose={() => setActiveModal('none')}
        connectedServerId={connectedServerId}
        activeRoomCode={activeRoomCode}
        onUpdateActiveRoomCode={(code) => setActiveRoomCode(code.toUpperCase())}
        onRegisterRoomViaWs={(payload) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'room:create',
                ...payload,
              })
            );
          }
        }}
        selectedRole={selectedCoopRole}
        onSelectRole={setSelectedCoopRole}
        hostUsername={characterName}
        onJoinServer={(srv: MultiplayerServerRecord) => {
          setConnectedServerId(srv.id);
          setActiveRoomCode((srv.code || srv.id).toUpperCase());
          setActiveServerName(`${srv.name} (${srv.region})`);
        }}
        onEnterMultiplayerWorld={(srv: MultiplayerServerRecord) => {
          setConnectedServerId(srv.id);
          setActiveRoomCode((srv.code || srv.id).toUpperCase());
          setActiveServerName(`${srv.name} (${srv.region})`);
          setActiveModal('none');
          setGameState('playing');
        }}
        remotePlayers={Object.values(simRef.current.remotePlayers)}
        chatMessages={chatMessages}
        onSendChat={(text) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'chat:send',
                sender: characterName,
                text,
              })
            );
          } else {
            const now = new Date();
            const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            setChatMessages((prev) => [...prev.slice(-30), { sender: characterName, text, time }]);
          }
        }}
        wsConnected={wsConnected}
      />

      {/* MODAL 5: RBAC ADMIN DASHBOARD */}
      <AdminDashboardModal
        isOpen={activeModal === 'admin'}
        onClose={() => setActiveModal('none')}
        quests={simRef.current.quests}
        npcs={simRef.current.npcs}
        onUpdateQuestStatus={handleAdminUpdateQuestStatus}
        onHealAllNpcs={handleAdminHealAllNpcs}
        onBroadcastAnnouncement={(msg) => {
          setAnnouncement(`DARURAT BNPB: ${msg}`);
        }}
        onUpdateWorldMultiplier={(zombieMult) => {
          setAnnouncement(`ADMIN CONFIG: Kepadatan populasi zombie diatur ke ${zombieMult}x.`);
        }}
      />

      {/* MODAL 6: QUEST & MISSION JOURNAL ("HARI-HARI TERAKHIR" & 5 DISTRICTS) */}
      <JournalModal
        isOpen={activeModal === 'journal'}
        onClose={() => setActiveModal('none')}
        quests={simRef.current.quests}
        dynamicEvents={simRef.current.dynamicEvents}
        trackedQuestId={trackedQuestId}
        reputation={simRef.current.reputation}
        npcRescuedCount={simRef.current.npcRescuedCount}
        onSelectTrackedQuest={(qId: string) => {
          setTrackedQuestId(qId);
          handleHudTick();
        }}
        onActivateQuest={(qId: string) => {
          simRef.current.quests = simRef.current.quests.map((q) =>
            q.id === qId ? { ...q, status: 'active' } : q
          );
          setTrackedQuestId(qId);
          persistQuestsLocally();
          handleHudTick();
        }}
        onResolveWorldEvent={handleRespondDynamicEvent}
      />

      {/* MODAL 7: LIVING SURVIVOR NPC DIALOGUE, QUEST ASSIGNMENT & BARTER TRADING */}
      <NPCModal
        isOpen={activeModal === 'npc'}
        onClose={() => setActiveModal('none')}
        npcs={simRef.current.npcs}
        activeNpcId={selectedNpcId || simRef.current.nearbyNpcId}
        onSelectNpc={(id: string) => setSelectedNpcId(id)}
        inventory={simRef.current.inventory}
        onSelectDialogueChoice={(npcId, choice) => {
          if (choice.reputationGain) {
            simRef.current.reputation += choice.reputationGain;
            simRef.current.npcs = simRef.current.npcs.map((n) =>
              n.id === npcId
                ? { ...n, relationship: Math.min(100, n.relationship + (choice.reputationGain || 5)) }
                : n
            );
          }
          if (choice.action === 'heal_player') {
            handleHealByDoctor(npcId);
          } else {
            handleTalkComplete(npcId, choice.questId);
          }
        }}
        onExecuteTrade={handleTradeWithNpc}
      />
    </div>
  );
}
