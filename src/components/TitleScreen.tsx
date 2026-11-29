import React, { useState } from 'react';
import {
  Play,
  LogIn,
  UserPlus,
  Users,
  Settings,
  LogOut,
  ChevronLeft,
  Sliders,
  Volume2,
  Eye,
  EyeOff,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Compass,
  Swords,
  Home,
  Globe,
  Shield,
  Camera,
  User,
  ChevronRight,
  Cloud,
  CloudOff,
  Trophy,
  Gift,
  Flame,
  Film,
  ShoppingBag,
  Crown,
  Coins,
} from 'lucide-react';
import { PersistentMetaProfile } from '../game/campaignShopSystem';
import { DIFFICULTY_CONFIGS } from '../game/deathRevival';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { getPixelResolutionMeta } from '../game/rules';
import {
  getSpriteAtlasMode,
  GRAPHICS_ART_STYLES,
  setSpriteAtlasMode,
  SpriteAtlasMode,
} from '../game/spriteAtlasLoader';
import { soundEngine } from '../game/sound';
import {
  AudioSettings,
  AutoAimMode,
  CharacterAppearance,
  ControlSettings,
  GameDifficulty,
  GameModeType,
  GraphicsPreset,
  PixelResolutionMode,
  TargetPriorityMode,
  TutorialModuleId,
  TutorialProgressState,
  WorldConfiguration,
  WorldSaveSlotMeta,
} from '../game/types';
import { DEFAULT_WORLD_CONFIG } from '../game/worldSaveManager';
import {
  CharacterSetupScreen,
  CreditsModal,
  GameModeSelectScreen,
  WorldConfigScreen,
  WorldSelectionScreen,
} from './WorldFlowModals';
import { TUTORIAL_MODULES } from '../game/tutorialSystem';
import { CHARACTER_PRESET_SKINS } from '../game/worldEnvironment';
import {
  CloudSyncState,
  loginWithFirebaseEmail,
  registerWithFirebaseEmail,
} from '../lib/firebaseSync';
import { getApiUrl } from '../lib/endpoints';
import { PixelCharacterPreview } from './PixelCharacterPreview';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton } from './ui/GameUI';

interface TitleScreenProps {
  characterName: string;
  setCharacterName: (name: string) => void;
  profession: string;
  setProfession: (prof: string) => void;
  appearance: CharacterAppearance;
  setAppearance: React.Dispatch<React.SetStateAction<CharacterAppearance>>;
  difficulty: GameDifficulty;
  setDifficulty: (diff: GameDifficulty) => void;
  gameMode?: GameModeType;
  setGameMode?: (mode: GameModeType) => void;
  worldSeedInput?: string;
  setWorldSeedInput?: (seed: string) => void;
  worldConfig?: WorldConfiguration;
  setWorldConfig?: (cfg: WorldConfiguration) => void;
  savedWorlds?: WorldSaveSlotMeta[];
  worldLoadError?: string | null;
  onSelectSavedWorld?: (worldId: string) => void;
  onDeleteSavedWorld?: (worldId: string) => void;
  onStartConfiguredWorld?: (cfg: WorldConfiguration) => void;
  onOfflineProfileLogin?: (displayName: string, rememberSession: boolean) => void;
  initialMenuScreen?: 'landing' | 'main_menu';
  graphicsPreset: GraphicsPreset;
  setGraphicsPreset: (preset: GraphicsPreset) => void;
  pixelResolutionMode?: PixelResolutionMode;
  setPixelResolutionMode?: (mode: PixelResolutionMode) => void;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (next: Partial<AudioSettings>) => void;
  controlSettings?: ControlSettings;
  onUpdateControlSettings?: (next: Partial<ControlSettings>) => void;
  isAuthenticated: boolean;
  userEmail: string;
  cloudSyncState?: CloudSyncState;
  totalZombieKills: number;
  totalSurvivalSeconds: number;
  lastWorldName: string;
  markasLevel?: number;
  markasTier?: string;
  unlockedRoomCount?: number;
  hasSavedProgress?: boolean;
  siegeCycleMinutes?: number;
  onSetSiegeCycleMinutes?: (minutes: 10 | 15) => void;
  onEmailAuthSuccess?: (user: {
    uid: string;
    email: string;
    displayName: string;
    role: string;
    provider?: string;
    isNewRegistration?: boolean;
  }) => void;
  onLogout?: () => void;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }> | void;
  onContinueGame: () => void;
  onStartNewGame: () => void;
  onOpenMultiplayer: () => void;
  onOpenCharacterPanel?: () => void;
  equippedWeaponCode?: string;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  hasBackpack?: boolean;
  tutorialProgress?: TutorialProgressState;
  onReplayTutorialFromMenu?: (moduleId: TutorialModuleId) => void;
  onToggleContextualHints?: () => void;
  onResetTutorialProgress?: () => void;
  survivorLevel?: number;
  stageClearedLevel?: number;
  dailyRewardClaimable?: boolean;
  onStartStageDefenseMode?: (stageLevel?: number) => void;
  onOpenLeaderboard?: () => void;
  onOpenDailyReward?: () => void;
  onPlayStoryIntro?: () => void;
  metaProfile?: PersistentMetaProfile;
  onOpenShop?: () => void;
  onOpenLevelSelect?: () => void;
  onOpenSquadLobby?: () => void;
  onOpenSettings?: () => void;
  squadMemberCount?: number;
  pendingSocialNotifCount?: number;
  forceOpenAuthSignal?: number;
}

const PROFESSIONS = [
  { name: 'Mekanik Bengkel', bonus: 'Mechanics +2 · Melee +1' },
  { name: 'Perawat Puskesmas', bonus: 'First Aid +3 · Extra Meds' },
  { name: 'Petani Desa', bonus: 'Farming +3 · Survival +2' },
  { name: 'Aparat Keamanan', bonus: 'Firearms +2 · Fitness +2' },
  { name: 'Tukang Kayu', bonus: 'Carpentry +3 · Strength +2' },
];

const FEATURE_CARDS = [
  {
    icon: Compass,
    title: 'Wide Isometric World',
    desc: 'Wanasurya towns, markets & forests',
    accent: 'text-[#4ade80]',
  },
  {
    icon: Swords,
    title: 'Action Survival Combat',
    desc: 'Directional melee, firearms & dodge',
    accent: 'text-[#f87171]',
  },
  {
    icon: Home,
    title: 'Base & Survivor Crew',
    desc: '6 jobs, defense waves & vehicles',
    accent: 'text-[#fde047]',
  },
  {
    icon: Globe,
    title: 'Real-Time Co-op',
    desc: 'Shared locker, revive & 4-char rooms',
    accent: 'text-[#38bdf8]',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  characterName,
  setCharacterName,
  profession,
  setProfession,
  appearance,
  setAppearance,
  difficulty,
  setDifficulty,
  gameMode = 'survival',
  setGameMode,
  worldSeedInput = '20260717',
  setWorldSeedInput,
  worldConfig,
  setWorldConfig,
  savedWorlds = [],
  worldLoadError = null,
  onSelectSavedWorld,
  onDeleteSavedWorld,
  onStartConfiguredWorld,
  onOfflineProfileLogin,
  initialMenuScreen = 'landing',
  graphicsPreset,
  setGraphicsPreset,
  pixelResolutionMode = 'PIXEL_2D_HD',
  setPixelResolutionMode,
  audioSettings,
  onUpdateAudioSettings,
  controlSettings = {
    joystickSensitivity: 1.0,
    defaultCameraZoom: 1.18,
    cameraSensitivity: 1.0,
    autoTargetAssist: true,
    autoAimMode: 'high',
    targetLockEnabled: true,
    aimSensitivity: 1.0,
    targetPriority: 'facing',
  },
  onUpdateControlSettings,
  isAuthenticated,
  userEmail,
  cloudSyncState = 'idle',
  totalZombieKills,
  markasLevel = 1,
  markasTier = 'Kayu',
  hasSavedProgress = true,
  siegeCycleMinutes = 10,
  onSetSiegeCycleMinutes,
  onEmailAuthSuccess,
  onLogout,
  onGoogleLogin,
  onContinueGame,
  onStartNewGame,
  onOpenMultiplayer,
  onOpenCharacterPanel,
  equippedWeaponCode = 'parang_baja',
  hasArmor = false,
  hasHelmet = false,
  hasBackpack = false,
  tutorialProgress,
  onReplayTutorialFromMenu,
  onToggleContextualHints,
  onResetTutorialProgress,
  survivorLevel = 1,
  stageClearedLevel = 0,
  dailyRewardClaimable = false,
  onStartStageDefenseMode,
  onOpenLeaderboard,
  onOpenDailyReward,
  onPlayStoryIntro,
  metaProfile,
  onOpenShop,
  onOpenLevelSelect,
  onOpenSquadLobby,
  onOpenSettings,
  squadMemberCount = 1,
  pendingSocialNotifCount = 0,
  forceOpenAuthSignal = 0,
}) => {
  const [screen, setScreen] = useState<
    'landing' | 'main_menu' | 'game_mode' | 'world_select' | 'world_config' | 'character_setup'
  >(initialMenuScreen);

  React.useEffect(() => {
    if (forceOpenAuthSignal > 0) {
      setScreen('landing');
      setAuthMode('login');
      setAuthError(null);
      setAuthSuccess(null);
      setAuthModalOpen(true);
    }
  }, [forceOpenAuthSignal]);
  const [previewWorldOnly, setPreviewWorldOnly] = useState(false);
  const [skinIndex, setSkinIndex] = useState(0);
  const [menuPreviewDirIdx, setMenuPreviewDirIdx] = useState(1); // SE
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);
  const [spriteStyleMode, setSpriteStyleModeState] = useState<SpriteAtlasMode>(() => getSpriteAtlasMode());
  const handleSelectSpriteMode = (next: SpriteAtlasMode) => {
    setSpriteAtlasMode(next);
    setSpriteStyleModeState(next);
  };
  const [rememberSession, setRememberSession] = useState(true);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [localWorldConfig, setLocalWorldConfig] = useState<WorldConfiguration>(() => ({
    ...DEFAULT_WORLD_CONFIG,
    gameMode,
    worldSeedInput,
    ...(worldConfig || {}),
  }));
  const activeWorldConfig = worldConfig || localWorldConfig;
  const updateWorldConfig = (next: WorldConfiguration) => {
    setLocalWorldConfig(next);
    setWorldConfig?.(next);
    setGameMode?.(next.gameMode);
    setWorldSeedInput?.(next.worldSeedInput);
  };

  // Centered Auth Popup Modal State (Clean empty inputs, zero dummy credentials)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [identifierInput, setIdentifierInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeSubModal, setActiveSubModal] = useState<'none' | 'creator' | 'settings'>('none');

  const openAuthModal = (mode: 'login' | 'register') => {
    soundEngine.unlockAudio();
    setAuthMode(mode);
    setAuthError(null);
    setAuthSuccess(null);
    setAuthModalOpen(true);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlockAudio();
    setAuthError(null);
    setAuthSuccess(null);

    if (authMode === 'register') {
      const uname = usernameInput.trim();
      const mail = emailInput.trim();
      if (uname.length < 2) {
        setAuthError('Username must be at least 2 characters.');
        return;
      }
      if (!mail.includes('@') || !mail.includes('.')) {
        setAuthError('Enter a valid email address.');
        return;
      }
      if (passwordInput.length < 6) {
        setAuthError('Password must be at least 6 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
    } else {
      if (!identifierInput.trim() || !passwordInput) {
        setAuthError('Enter email/username and password.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      // 1. Primary path: Firebase Authentication (Email & Password + Firestore user profile)
      if (authMode === 'register') {
        const fbRes = await registerWithFirebaseEmail(
          emailInput.trim(),
          passwordInput,
          usernameInput.trim()
        );
        if (fbRes.ok && fbRes.user) {
          onEmailAuthSuccess?.({ ...fbRes.user, isNewRegistration: true });
          setAuthSuccess('Account created on AFTERFALL Cloud!');
          setAuthLoading(false);
          window.setTimeout(() => {
            setAuthModalOpen(false);
            setAuthSuccess(null);
            setScreen('main_menu');
          }, 420);
          return;
        }
        if (!fbRes.fallbackToLocal) {
          setAuthError(fbRes.error || 'Registration failed.');
          setAuthLoading(false);
          return;
        }
      } else if (identifierInput.trim().includes('@')) {
        const fbRes = await loginWithFirebaseEmail(identifierInput.trim(), passwordInput);
        if (fbRes.ok && fbRes.user) {
          onEmailAuthSuccess?.(fbRes.user);
          setAuthSuccess('Signed in with AFTERFALL Cloud!');
          setAuthLoading(false);
          window.setTimeout(() => {
            setAuthModalOpen(false);
            setAuthSuccess(null);
            setScreen('main_menu');
          }, 420);
          return;
        }
        if (!fbRes.fallbackToLocal) {
          setAuthError(fbRes.error || 'Invalid email or password.');
          setAuthLoading(false);
          return;
        }
      }

      // 2. Resilient local/server fallback (username login or before Firebase Console Email/Password is enabled)
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        authMode === 'register'
          ? {
              email: emailInput.trim(),
              username: usernameInput.trim(),
              password: passwordInput,
            }
          : {
              email: identifierInput.trim(),
              identifier: identifierInput.trim(),
              password: passwordInput,
            };

      const res = await fetch(getApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Authentication failed.');
        setAuthLoading(false);
        return;
      }

      if (data.user) {
        onEmailAuthSuccess?.({
          ...data.user,
          provider: 'local',
          isNewRegistration: authMode === 'register',
        });
      }
      setAuthSuccess(authMode === 'register' ? 'Account created! Entering menu...' : 'Welcome back, survivor!');
      setAuthLoading(false);
      window.setTimeout(() => {
        setAuthModalOpen(false);
        setAuthSuccess(null);
        setScreen('main_menu');
      }, 450);
    } catch {
      setAuthError('Tidak dapat terhubung ke server autentikasi. Periksa koneksi internet Anda.');
      setAuthLoading(false);
    }
  };

  return (
    <div
      onPointerDown={() => soundEngine.unlockAudio()}
      className="fixed inset-0 h-[100dvh] z-30 flex flex-col justify-between pointer-events-none select-none overflow-hidden"
    >
      {/* Atmospheric Dark Vignette over Live 2D Isometric Pixel World */}
      {!previewWorldOnly && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              screen === 'landing'
                ? 'linear-gradient(105deg, rgba(8,10,9,0.92) 0%, rgba(10,13,11,0.72) 52%, rgba(8,10,9,0.45) 100%)'
                : 'rgba(9, 12, 10, 0.72)',
          }}
        />
      )}

      {/* PREVIEW LIVE WORLD EXIT PILL */}
      {previewWorldOnly && (
        <div className="relative z-20 p-4 flex justify-end pointer-events-auto">
          <GameButton
            variant="amber"
            size="sm"
            icon={<X className="w-3.5 h-3.5" />}
            onClick={() => setPreviewWorldOnly(false)}
          >
            Back to Title
          </GameButton>
        </div>
      )}

      {/* TOP NAVIGATION HEADER (Landing Only) */}
      {screen === 'landing' && !previewWorldOnly && (
        <header className="relative z-10 flex items-center justify-between safe-pt safe-px sm:px-8 sm:pt-4 pb-1 shrink-0 pointer-events-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-[#991b1b] border border-[#dc2626]/70 flex items-center justify-center font-['Big_Shoulders_Display'] font-black text-xl text-white shrink-0">
              A
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.14em] text-white truncate">
                AFTERFALL
              </div>
              <div className="text-[10px] font-mono text-[#8a948c] truncate">
                2D ISOMETRIC SURVIVAL
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAuthenticated ? (
              <>
                <span className="hidden sm:inline text-xs font-mono text-[#a8a29e] px-2">
                  {characterName}
                </span>
                <GameButton
                  variant="secondary"
                  size="sm"
                  icon={<Play className="w-3.5 h-3.5 text-[#4ade80]" />}
                  onClick={() => setScreen('main_menu')}
                >
                  Menu
                </GameButton>
              </>
            ) : (
              <>
                <GameButton
                  variant="ghost"
                  size="sm"
                  icon={<LogIn className="w-3.5 h-3.5" />}
                  data-testid="landing-login-btn"
                  onClick={() => openAuthModal('login')}
                >
                  Login
                </GameButton>
                <GameButton
                  variant="secondary"
                  size="sm"
                  icon={<UserPlus className="w-3.5 h-3.5 text-[#fde047]" />}
                  data-testid="landing-register-btn"
                  onClick={() => openAuthModal('register')}
                >
                  Register
                </GameButton>
              </>
            )}
          </div>
        </header>
      )}

      {screen !== 'landing' && <div className="relative z-10 h-1 sm:h-3 shrink-0" />}

      {/* 1. REDESIGNED LANDING HERO SECTION (Locked 1-Screen Responsive) */}
      {screen === 'landing' && !previewWorldOnly && (
        <main
          data-testid="stage-landing"
          className="relative z-10 flex-1 min-h-0 flex items-center w-full max-w-6xl mx-auto safe-px sm:px-8 py-1.5 sm:py-2 pointer-events-auto overflow-hidden"
        >
          <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-3 lg:gap-6 items-center">
            {/* Left Hero Column */}
            <div className="md:col-span-7 space-y-2 sm:space-y-3.5">
              <div>
                <h1 className="text-[clamp(2.25rem,9vw,5rem)] font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.12em] text-white leading-[0.88]">
                  AFTERFALL
                </h1>
                <div className="flex items-center gap-2.5 mt-1.5">
                  <div className="h-1 w-20 sm:w-36 bg-[#b91c1c]" />
                  <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.2em] text-[#a8a29e] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                    <span>2D Pixel Art Survival</span>
                  </span>
                </div>
              </div>

              <p className="text-[11px] sm:text-sm font-mono text-[#d6d3cd] max-w-xl leading-snug sm:leading-relaxed line-clamp-3 sm:line-clamp-none">
                Survive the collapse across ruined cities, hospitals, industrial zones, and wild forests. Scavenge gear, fortify your base, lead rescued survivors, and fight the infected solo or in real-time co-op.
              </p>

              {/* Primary Hero CTAs */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
                <GameButton
                  variant="primary"
                  size="lg"
                  icon={<Play className="w-4 h-4" />}
                  data-testid="landing-play-now-btn"
                  onClick={() => {
                    if (isAuthenticated) setScreen('main_menu');
                    else openAuthModal('login');
                  }}
                >
                  Play Now
                </GameButton>

                {!isAuthenticated && onOfflineProfileLogin && (
                  <GameButton
                    variant="success"
                    size="lg"
                    icon={<User className="w-4 h-4" />}
                    data-testid="landing-offline-btn"
                    onClick={() => {
                      soundEngine.unlockAudio();
                      onOfflineProfileLogin(characterName || 'Raka Pratama', true);
                      setScreen('main_menu');
                    }}
                  >
                    Offline Profile
                  </GameButton>
                )}

                <GameButton
                  variant="secondary"
                  size="lg"
                  icon={<Users className="w-4 h-4 text-[#38bdf8]" />}
                  data-testid="landing-multiplayer-btn"
                  onClick={() => {
                    onOpenMultiplayer();
                  }}
                >
                  Multiplayer
                </GameButton>

                <GameButton
                  variant="ghost"
                  size="md"
                  icon={<Camera className="w-4 h-4 text-[#fde047]" />}
                  onClick={() => setPreviewWorldOnly(true)}
                >
                  Preview World
                </GameButton>

                {onPlayStoryIntro && (
                  <GameButton
                    variant="ghost"
                    size="md"
                    icon={<Film className="w-4 h-4 text-[#f97316]" />}
                    data-testid="landing-story-intro-btn"
                    onClick={onPlayStoryIntro}
                  >
                    Prolog Cerita
                  </GameButton>
                )}
              </div>
            </div>

            {/* Right Feature Strip (Clean Compact Cards, Always fits 1 viewport) */}
            <div className="md:col-span-5 grid grid-cols-2 gap-1.5 sm:gap-2.5 [@media(max-height:460px)]:hidden">
              {FEATURE_CARDS.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="p-2 sm:p-3 bg-[#101512]/88 border border-[#28332a] rounded space-y-0.5 sm:space-y-1"
                  >
                    <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${feat.accent}`} />
                    <div className="text-[11px] sm:text-sm font-bold uppercase font-['Big_Shoulders_Display'] tracking-wide text-white leading-tight truncate">
                      {feat.title}
                    </div>
                    <div className="text-[9px] sm:text-[11px] font-mono text-[#949e95] leading-tight line-clamp-2">
                      {feat.desc}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* 2. MAIN MENU - VERSI A: TACTICAL CENTER STAGE (Locked 100dvh, Zero Scroll) */}
      {screen === 'main_menu' && (
        <div
          data-testid="screen-main-menu"
          className="relative z-10 flex-1 min-h-0 flex flex-col w-full max-w-6xl mx-auto safe-px sm:px-6 lg:px-8 pb-1.5 sm:pb-3 pointer-events-auto overflow-hidden"
        >
          {/* Compact Top Status & Utility Strip */}
          <header className="shrink-0 flex items-center justify-between gap-2 py-1.5 border-b border-[#222c25]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-[#b91c1c] flex items-center justify-center font-['Big_Shoulders_Display'] font-black text-lg sm:text-xl text-white shrink-0">
                A
              </div>
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-lg sm:text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.12em] text-[#ebe6dc] leading-none">
                  AFTERFALL
                </span>
                <span className="hidden sm:inline text-[10px] font-mono text-[#a3aba5] truncate">
                  v3.2 · {savedWorlds[0]?.worldName || activeWorldConfig.worldName || 'Wanasurya'} · Day{' '}
                  {savedWorlds[0]?.currentDay || 1}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {onOpenShop && (
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 h-8 rounded bg-[#121714] border border-[#26312a] font-mono text-[11px] font-bold text-[#ebe6dc]">
                  <Coins className="w-3.5 h-3.5 text-[#eab308]" />
                  <span>{metaProfile?.coins ?? 250} KPN</span>
                </div>
              )}
              <GameButton
                variant={dailyRewardClaimable ? 'primary' : 'ghost'}
                size="sm"
                icon={<Gift className="w-3.5 h-3.5" />}
                data-testid="menu-daily-reward"
                onClick={() => onOpenDailyReward?.()}
                className="min-h-9 sm:min-h-8 text-[10px]"
              >
                {dailyRewardClaimable ? 'Daily Siap' : 'Daily'}
              </GameButton>
              <GameButton
                variant="ghost"
                size="sm"
                icon={<Trophy className="w-3.5 h-3.5" />}
                data-testid="menu-leaderboard"
                onClick={() => onOpenLeaderboard?.()}
                className="min-h-9 sm:min-h-8 text-[10px]"
              >
                Rank
              </GameButton>
              {onPlayStoryIntro && (
                <GameButton
                  variant="ghost"
                  size="sm"
                  icon={<Film className="w-3.5 h-3.5" />}
                  data-testid="menu-story-intro-btn"
                  onClick={() => {
                    setConfirmRequest({
                      title: 'Putar Prolog Cerita?',
                      message: 'Tonton kembali adegan pembuka kehancuran Wanasurya.',
                      confirmLabel: 'Putar Prolog',
                      variant: 'amber',
                      onConfirm: onPlayStoryIntro,
                    });
                  }}
                  className="hidden md:inline-flex min-h-8 text-[10px]"
                >
                  Prolog
                </GameButton>
              )}
              <GameButton
                variant="ghost"
                size="sm"
                icon={<LogOut className="w-3.5 h-3.5" />}
                data-testid="menu-logout-btn"
                onClick={() => {
                  setConfirmRequest({
                    title: 'Keluar ke Layar Awal?',
                    message: 'Kamu akan kembali ke layar masuk untuk berganti akun atau profil.',
                    confirmLabel: 'Logout',
                    variant: 'danger',
                    onConfirm: () => {
                      onLogout?.();
                      setScreen('landing');
                    },
                  });
                }}
                className="min-h-9 sm:min-h-8 text-[10px]"
              >
                Logout
              </GameButton>
            </div>
          </header>

          {/* Tactical Center Stage: Command Rail + Open Character Showcase */}
          <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5 sm:gap-5 pt-2 sm:pt-3 items-stretch">
            {/* Left Tactical Command Rail */}
            <aside className="col-span-5 sm:col-span-4 flex flex-col justify-between min-h-0 gap-2">
              <div className="hidden lg:block pb-1 border-l-2 border-[#b91c1c] pl-3">
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a3aba5]">
                  OPERASI SURVIVAL
                </div>
                <div className="text-sm font-bold text-[#ebe6dc] truncate">
                  {savedWorlds[0] && !savedWorlds[0].corrupted
                    ? `${savedWorlds[0].worldName} · Hari ${savedWorlds[0].currentDay}`
                    : 'Siap Memulai Dunia Baru'}
                </div>
              </div>

              <nav
                aria-label="Main Menu"
                className="flex-1 min-h-0 grid grid-cols-1 [@media(max-height:460px)]:grid-cols-2 gap-1.5 content-center"
              >
                <GameButton
                  variant="primary"
                  size="md"
                  fullWidth
                  icon={<Play className="w-4 h-4" />}
                  data-testid="menu-continue-game"
                  disabled={!hasSavedProgress && savedWorlds.filter((w) => !w.corrupted).length === 0}
                  onClick={() => {
                    const topWorld = savedWorlds.find((w) => !w.corrupted);
                    setConfirmRequest({
                      title: `Lanjutkan ${topWorld?.worldName || 'World Terakhir'}?`,
                      message: 'Masuk kembali ke sesi survival terakhir dengan progres markas & tas tersimpan.',
                      details: topWorld
                        ? [
                            `Hari ke-${topWorld.currentDay} · Mode ${topWorld.gameMode}`,
                            `Kesulitan: ${topWorld.difficulty} · Kills: ${topWorld.zombieKills}`,
                          ]
                        : undefined,
                      confirmLabel: 'Lanjutkan',
                      variant: 'primary',
                      onConfirm: onContinueGame,
                    });
                  }}
                  className="justify-start px-3 [@media(max-height:460px)]:px-2 min-h-9 sm:min-h-11 [@media(max-height:460px)]:col-span-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  <span className="inline-flex w-full items-center justify-between gap-2">
                    <span className="text-left truncate">Continue</span>
                    {savedWorlds[0] && !savedWorlds[0].corrupted && (
                      <span className="ml-2 text-[10px] font-mono opacity-85 shrink-0">
                        D{savedWorlds[0].currentDay}
                      </span>
                    )}
                  </span>
                </GameButton>

                <GameButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  icon={<Compass className="w-4 h-4 text-[#ebe6dc]" />}
                  data-testid="menu-play-btn"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setScreen('game_mode');
                  }}
                  className="justify-start px-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[11px] min-h-9 sm:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  New Game
                </GameButton>

                {onOpenLevelSelect && (
                  <GameButton
                    variant="secondary"
                    size="md"
                    fullWidth
                    icon={<Crown className="w-4 h-4 text-[#a3aba5]" />}
                    data-testid="menu-level-select-btn"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onOpenLevelSelect();
                    }}
                    className="justify-start px-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[11px] min-h-9 sm:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span>Kampanye</span>
                      <span className="hidden sm:inline [@media(max-height:460px)]:hidden px-1.5 py-0.5 rounded bg-[#0f1411] border border-[#263129] text-[10px] font-mono text-[#a3aba5] shrink-0">
                        Lv.1-{metaProfile?.unlockedLevel || 1}
                      </span>
                    </span>
                  </GameButton>
                )}

                {onOpenSquadLobby && (
                  <GameButton
                    variant="secondary"
                    size="md"
                    fullWidth
                    icon={<Users className="w-4 h-4 text-[#ebe6dc]" />}
                    data-testid="menu-squad-lobby-btn"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onOpenSquadLobby();
                    }}
                    className="justify-start px-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[10.5px] min-h-9 sm:min-h-11 border-[#3a473e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span>Multiplayer</span>
                      <span className="hidden sm:inline [@media(max-height:460px)]:hidden px-1.5 py-0.5 rounded bg-[#0f1411] border border-[#263129] text-[10px] font-mono text-[#a3aba5] shrink-0">
                        {squadMemberCount}/4
                      </span>
                      {pendingSocialNotifCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#b91c1c] text-white text-[9px] font-mono font-bold">
                          +{pendingSocialNotifCount}
                        </span>
                      )}
                    </span>
                  </GameButton>
                )}

                {onOpenShop && (
                  <GameButton
                    variant="secondary"
                    size="md"
                    fullWidth
                    icon={<ShoppingBag className="w-4 h-4 text-[#a3aba5]" />}
                    data-testid="menu-shop-btn"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onOpenShop();
                    }}
                    className="justify-start px-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[11px] min-h-9 sm:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    Shop
                  </GameButton>
                )}

                <GameButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  icon={<Settings className="w-4 h-4 text-[#a3aba5]" />}
                  data-testid="menu-settings"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    if (onOpenSettings) onOpenSettings();
                    else setActiveSubModal('settings');
                  }}
                  className="justify-start px-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[11px] min-h-9 sm:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  Settings
                </GameButton>

                <GameButton
                  variant="danger"
                  size="md"
                  fullWidth
                  icon={<LogOut className="w-4 h-4" />}
                  data-testid="menu-exit-game"
                  onClick={() => {
                    setConfirmRequest({
                      title: 'Keluar dari AFTERFALL?',
                      message:
                        'Progres tersimpan di perangkat & cloud. Audio game akan dibisukan dan kamu kembali ke layar pembuka.',
                      confirmLabel: 'Keluar Game',
                      variant: 'danger',
                      onConfirm: () => {
                        soundEngine.applySettings({ isMuted: true });
                        setScreen('landing');
                      },
                    });
                  }}
                  className="justify-start px-3 min-h-9 sm:min-h-11 [@media(max-height:460px)]:col-span-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  <span className="flex-1 text-left truncate">Exit Game</span>
                </GameButton>
              </nav>

              <div
                data-testid="main-menu-world-info-panel"
                className="hidden sm:flex [@media(max-height:460px)]:hidden items-center justify-between gap-2 pt-2 border-t border-[#222c25] font-mono text-[10px] text-[#a3aba5]"
              >
                <span className="truncate">
                  {savedWorlds[0]?.difficulty || difficulty || 'Normal'} · Base Lv.{markasLevel} ({markasTier})
                </span>
                <span className="shrink-0">{totalZombieKills} Kills</span>
              </div>
            </aside>

            {/* Right Tactical Center Stage: Open 32-Bit Survivor Diorama Showcase */}
            <section
              data-testid="main-menu-character-panel"
              className="col-span-7 sm:col-span-8 relative bg-[#0c100e]/92 border border-[#242e27] rounded-lg p-2.5 sm:p-4 flex flex-col justify-between min-h-0 overflow-hidden shadow-2xl"
            >
              {/* Single focused floor spotlight accent behind survivor */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-8 h-32 opacity-35"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 80%, rgba(185, 28, 28, 0.28) 0%, rgba(12, 16, 14, 0) 70%)',
                }}
              />

              {/* Stage Top Dossier Header & Angle / Skin Controls */}
              <div className="relative z-10 flex items-start justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.18em] text-[#a3aba5]">
                    ACTIVE SURVIVOR · LV.{survivorLevel}
                  </div>
                  <div className="text-base sm:text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#ebe6dc] leading-tight truncate">
                    {characterName || 'Raka Pratama'}{' '}
                    <span className="text-[#a3aba5] font-semibold">· {profession}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Putar Karakter"
                    title="Putar arah karakter"
                    data-testid="menu-rotate-char"
                    onClick={() => {
                      setMenuPreviewDirIdx((idx) => (idx + 1) % 8);
                      soundEngine.playButtonClick();
                    }}
                    className="h-9 px-2.5 flex items-center gap-1 rounded bg-[#141a16] hover:bg-[#1e2721] border border-[#2b372e] text-[10px] font-mono text-[#ebe6dc] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <span>Putar</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Previous survivor skin"
                    data-testid="menu-skin-prev"
                    onClick={() => {
                      const nextIdx =
                        (skinIndex + CHARACTER_PRESET_SKINS.length - 1) % CHARACTER_PRESET_SKINS.length;
                      setSkinIndex(nextIdx);
                      const skin = CHARACTER_PRESET_SKINS[nextIdx];
                      setAppearance({ ...skin.appearance });
                      setProfession(skin.profession);
                      setCharacterName(skin.name);
                      soundEngine.playInventoryClick();
                    }}
                    className="w-9 h-9 flex items-center justify-center rounded bg-[#141a16] hover:bg-[#1e2721] border border-[#2b372e] text-[#ebe6dc] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next survivor skin"
                    data-testid="menu-skin-next"
                    onClick={() => {
                      const nextIdx = (skinIndex + 1) % CHARACTER_PRESET_SKINS.length;
                      setSkinIndex(nextIdx);
                      const skin = CHARACTER_PRESET_SKINS[nextIdx];
                      setAppearance({ ...skin.appearance });
                      setProfession(skin.profession);
                      setCharacterName(skin.name);
                      soundEngine.playInventoryClick();
                    }}
                    className="w-9 h-9 flex items-center justify-center rounded bg-[#141a16] hover:bg-[#1e2721] border border-[#2b372e] text-[#ebe6dc] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Generous Open Center Stage Canvas */}
              <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center py-1">
                <PixelCharacterPreview
                  appearance={appearance}
                  equippedWeaponCode={
                    equippedWeaponCode || CHARACTER_PRESET_SKINS[skinIndex]?.starterWeapon || 'parang_baja'
                  }
                  hasArmor={hasArmor}
                  hasHelmet={hasHelmet}
                  hasBackpack={hasBackpack}
                  compassDir={(['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const)[menuPreviewDirIdx]}
                  pose="idle"
                  variant="diorama"
                  width={540}
                  height={360}
                  className="w-full h-full max-h-full object-contain rounded"
                />
              </div>

              {/* Stage Bottom Equipment Summary & Customize CTA */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#1e2721] shrink-0">
                <div className="flex items-center gap-3 font-mono text-[10px] sm:text-[11px] text-[#a3aba5] truncate">
                  <span>
                    Senjata:{' '}
                    <strong className="text-[#ebe6dc]">
                      {INDONESIAN_ITEMS[
                        equippedWeaponCode || CHARACTER_PRESET_SKINS[skinIndex]?.starterWeapon || 'parang_baja'
                      ]?.name.split(' ')[0] || 'Parang'}
                    </strong>
                  </span>
                  <span className="hidden sm:inline">
                    Preset {skinIndex + 1}/{CHARACTER_PRESET_SKINS.length}
                  </span>
                </div>

                <GameButton
                  size="sm"
                  variant="secondary"
                  icon={<User className="w-3.5 h-3.5" />}
                  data-testid="menu-customize-character-btn"
                  onClick={() => {
                    if (onOpenCharacterPanel) onOpenCharacterPanel();
                    else setActiveSubModal('creator');
                  }}
                  className="min-h-9 sm:min-h-10 border-[#38473c] hover:border-[#b91c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  Kustomisasi Karakter
                </GameButton>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* 3. GAME MODE SELECTION */}
      {screen === 'game_mode' && (
        <GameModeSelectScreen
          onOpenCampaignLevels={onOpenLevelSelect}
          unlockedCampaignLevel={metaProfile?.unlockedLevel || 1}
          onSelectMode={(mode) => {
            setGameMode?.(mode);
            updateWorldConfig({
              ...activeWorldConfig,
              gameMode: mode,
              worldName:
                mode === 'story'
                  ? 'Wanasurya Story'
                  : mode === 'horde'
                  ? 'Benteng Horde Defense'
                  : 'Wanasurya Survival',
            });
            setScreen('world_select');
          }}
          onOpenMultiplayer={() => onOpenMultiplayer()}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* 4. WORLD SELECTION (MULTI-WORLD SAVE SLOTS) */}
      {screen === 'world_select' && (
        <WorldSelectionScreen
          selectedMode={activeWorldConfig.gameMode}
          worlds={savedWorlds}
          loadError={worldLoadError}
          onCreateNewWorld={() => setScreen('world_config')}
          onSelectWorld={(worldId) => {
            if (onSelectSavedWorld) onSelectSavedWorld(worldId);
            else onContinueGame();
          }}
          onDeleteWorld={(worldId) => onDeleteSavedWorld?.(worldId)}
          onBack={() => setScreen('game_mode')}
        />
      )}

      {/* 5. WORLD CONFIGURATION */}
      {screen === 'world_config' && (
        <WorldConfigScreen
          config={activeWorldConfig}
          onChange={updateWorldConfig}
          onNext={() => setScreen('character_setup')}
          onBack={() => setScreen('world_select')}
        />
      )}

      {/* 6. CHARACTER SETUP (FULL-BODY PREVIEW + 8-DIR ROTATION -> START GAME) */}
      {screen === 'character_setup' && (
        <CharacterSetupScreen
          worldConfig={activeWorldConfig}
          characterName={characterName}
          setCharacterName={setCharacterName}
          profession={profession}
          setProfession={setProfession}
          appearance={appearance}
          setAppearance={setAppearance}
          onStartGame={() => {
            if (onStartConfiguredWorld) onStartConfiguredWorld(activeWorldConfig);
            else onStartNewGame();
          }}
          onBack={() => setScreen('world_config')}
        />
      )}

      {/* CREDITS MODAL */}
      <CreditsModal isOpen={creditsOpen} onClose={() => setCreditsOpen(false)} />

      {/* UNIFIED CONFIRMATION MODAL (Continue, Logout, Prolog, Exit) */}
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />

      {/* MINIMALIST FOOTER */}
      {!previewWorldOnly && (
        <footer className="relative z-10 flex [@media(max-height:430px)]:hidden items-center justify-between safe-px safe-pb sm:px-8 text-[10px] sm:text-[11px] font-mono text-[#a8a29e]/80 shrink-0 pointer-events-none">
          <span className="flex items-center gap-2 pointer-events-auto">
            <span>AFTERFALL · 2D ISOMETRIC SURVIVAL</span>
            <span className="opacity-40">·</span>
            <a href="/privacy" className="hover:text-white underline-offset-2 hover:underline">
              Privacy
            </a>
            <span className="opacity-40">·</span>
            <a href="/terms" className="hover:text-white underline-offset-2 hover:underline">
              Terms
            </a>
          </span>
          <span className="hidden md:inline">
            WASD Move · Space/Click Attack · Q Dodge · X Switch Weapon · E Interact
          </span>
          <span className="hidden sm:inline md:hidden">Touch &amp; Landscape Ready</span>
        </footer>
      )}

      {/* CENTERED LOGIN & REGISTER POPUP MODAL */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={authMode === 'login' ? 'Login' : 'Register'}
          data-testid="stage-auth"
          onClick={() => setAuthModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060807]/82 backdrop-blur-xs safe-modal-pad sm:p-3 pointer-events-auto"
        >
          <div
            data-testid="auth-modal-card"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] max-h-[94dvh] overflow-y-auto bg-[#101412] border border-[#2d3630] rounded-md p-4 sm:p-5 text-[#ebe7df] shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#242e27]">
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white leading-none">
                  {authMode === 'login' ? 'Survivor Login' : 'Create Account'}
                </h2>
                <div className="text-[10px] font-mono text-[#8a948c] mt-0.5 flex items-center gap-1.5">
                  <span>AFTERFALL · Account & Cloud Sync</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAuthModalOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded bg-[#181f1a] hover:bg-[#991b1b] border border-[#2d3830] text-[#a8a29e] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 mb-4">
              <GameButton
                variant={authMode === 'login' ? 'primary' : 'secondary'}
                size="sm"
                data-testid="auth-tab-login"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
              >
                Login
              </GameButton>
              <GameButton
                variant={authMode === 'register' ? 'success' : 'secondary'}
                size="sm"
                data-testid="auth-tab-register"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
              >
                Register
              </GameButton>
            </div>

            {/* Error & Success Feedback */}
            {authError && (
              <div
                data-testid="auth-error-msg"
                className="mb-3 px-3 py-2 bg-[#3b1212] border border-[#ef4444]/70 rounded text-xs font-mono text-[#fecaca] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-[#ef4444]" />
                <span>{authError}</span>
              </div>
            )}
            {authSuccess && (
              <div
                data-testid="auth-success-msg"
                className="mb-3 px-3 py-2 bg-[#0f2918] border border-[#22c55e]/70 rounded text-xs font-mono text-[#bbf7d0] flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4ade80]" />
                <span>{authSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs font-mono">
              {authMode === 'login' ? (
                <div>
                  <label className="block text-[#a8a29e] mb-1">Email or Username</label>
                  <input
                    type="text"
                    required
                    data-testid="auth-input-email"
                    value={identifierInput}
                    onChange={(e) => setIdentifierInput(e.target.value)}
                    placeholder="email@domain.com"
                    className="w-full h-10 sm:h-9 px-3 bg-[#161c18] border border-[#2d372f] rounded text-white text-base sm:text-xs focus:outline-none focus:border-[#eab308]"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[#a8a29e] mb-1">Username</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      data-testid="auth-input-username"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="Nama Survivor"
                      className="w-full h-10 sm:h-9 px-3 bg-[#161c18] border border-[#2d372f] rounded text-white text-base sm:text-xs focus:outline-none focus:border-[#eab308]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a8a29e] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      data-testid="auth-input-email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="email@domain.com"
                      className="w-full h-10 sm:h-9 px-3 bg-[#161c18] border border-[#2d372f] rounded text-white text-base sm:text-xs focus:outline-none focus:border-[#eab308]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[#a8a29e] mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    data-testid="auth-input-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full h-9 pl-3 pr-9 bg-[#161c18] border border-[#2d372f] rounded text-white focus:outline-none focus:border-[#eab308]"
                  />
                  <button
                    type="button"
                    data-testid="toggle-password-visibility"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#949e95] hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authMode === 'register' && (
                <div>
                  <label className="block text-[#a8a29e] mb-1">Confirm Password</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      data-testid="auth-input-confirm-password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      className="w-full h-10 sm:h-9 pl-3 pr-10 bg-[#161c18] border border-[#2d372f] rounded text-white text-base sm:text-xs focus:outline-none focus:border-[#eab308]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#949e95] hover:text-white cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-[11px] text-[#a8a29e] cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="auth-remember-session"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="accent-[#4ade80]"
                />
                <span>Ingat sesi login di perangkat ini</span>
              </label>

              <GameButton
                type="submit"
                variant={authMode === 'login' ? 'primary' : 'success'}
                fullWidth
                size="md"
                disabled={authLoading}
                data-testid="auth-submit-btn"
                icon={authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : undefined}
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                  ? 'Login'
                  : 'Register'}
              </GameButton>
            </form>

            {authMode === 'login' && (
              <>
                <div className="my-3 text-center text-[10px] font-mono text-[#78827a]">OR</div>
                <div className="space-y-2">
                  <GameButton
                    variant="secondary"
                    fullWidth
                    size="sm"
                    disabled={authLoading}
                    data-testid="auth-google-btn"
                    onClick={async () => {
                      setAuthError(null);
                      setAuthLoading(true);
                      const result = await onGoogleLogin();
                      setAuthLoading(false);
                      if (result && !result.ok) {
                        setAuthError(result.error || 'Google Sign-In cancelled.');
                        return;
                      }
                      setAuthModalOpen(false);
                      setScreen('main_menu');
                    }}
                  >
                    Google Sign-In
                  </GameButton>

                  {onOfflineProfileLogin && (
                    <GameButton
                      variant="success"
                      fullWidth
                      size="sm"
                      disabled={authLoading}
                      data-testid="auth-offline-profile-btn"
                      onClick={() => {
                        onOfflineProfileLogin(
                          identifierInput.trim() || characterName || 'Raka Pratama',
                          rememberSession
                        );
                        setAuthModalOpen(false);
                        setScreen('main_menu');
                      }}
                    >
                      Main Offline (Local Profile - Tanpa Internet)
                    </GameButton>
                  )}
                </div>
              </>
            )}

            <div className="mt-4 pt-3 border-t border-[#222b24] text-center text-[11px] font-mono text-[#949e95]">
              {authMode === 'login' ? (
                <>
                  No account yet?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError(null);
                    }}
                    className="text-[#fde047] hover:underline font-bold cursor-pointer"
                  >
                    Register
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError(null);
                    }}
                    className="text-[#fde047] hover:underline font-bold cursor-pointer"
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODAL: CHARACTER CREATOR */}
      {activeSubModal === 'creator' && (
        <div
          role="dialog"
          aria-label="Appearance"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-[#111512] border border-[#2e3830] rounded p-5 text-[#e7e5df] space-y-4">
            <div className="flex items-center justify-between border-b border-[#242e27] pb-2.5">
              <h2 className="text-lg font-bold uppercase font-['Big_Shoulders_Display']">
                Appearance
              </h2>
              <GameButton size="sm" onClick={() => setActiveSubModal('none')}>
                Done
              </GameButton>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="grid grid-cols-2 gap-2">
                {(['Pria', 'Wanita'] as const).map((g) => (
                  <GameButton
                    key={g}
                    variant={appearance.gender === g ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setAppearance((p) => ({ ...p, gender: g }))}
                  >
                    {g}
                  </GameButton>
                ))}
              </div>

              <select
                value={appearance.hairStyle}
                onChange={(e) =>
                  setAppearance((p) => ({
                    ...p,
                    hairStyle: e.target.value as CharacterAppearance['hairStyle'],
                  }))
                }
                className="w-full h-9 px-2.5 bg-[#161c18] border border-[#2e3830] rounded text-white"
              >
                <option value="Pendek Rapi">Pendek Rapi</option>
                <option value="Cepak Taktis">Cepak Taktis</option>
                <option value="Ikal Tropis">Ikal Tropis</option>
                <option value="Kuncir Lapangan">Kuncir Lapangan</option>
              </select>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-[#949e95] mb-1">Shirt</label>
                  <input
                    type="color"
                    value={appearance.shirtColor}
                    onChange={(e) => setAppearance((p) => ({ ...p, shirtColor: e.target.value }))}
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#949e95] mb-1">Pants</label>
                  <input
                    type="color"
                    value={appearance.pantsColor}
                    onChange={(e) => setAppearance((p) => ({ ...p, pantsColor: e.target.value }))}
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#949e95] mb-1">Skin</label>
                  <input
                    type="color"
                    value={appearance.skinColor}
                    onChange={(e) => setAppearance((p) => ({ ...p, skinColor: e.target.value }))}
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODAL: SETTINGS */}
      {activeSubModal === 'settings' && (
        <div
          role="dialog"
          aria-label="Settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-[#111512] border border-[#2e3830] rounded p-4 sm:p-5 text-[#e7e5df] max-h-[92dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[#242e27] pb-2.5">
              <h2 className="text-lg font-bold uppercase font-['Big_Shoulders_Display']">Settings</h2>
              <GameButton size="sm" onClick={() => setActiveSubModal('none')}>
                Close
              </GameButton>
            </div>

            {/* Audio Volumes */}
            <div className="p-3 bg-[#151b17] border border-[#263028] rounded space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between text-[#fde047] font-bold">
                <span className="flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" /> AUDIO
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateAudioSettings({ isMuted: !audioSettings.isMuted })}
                  className="text-[11px] underline cursor-pointer"
                >
                  {audioSettings.isMuted ? 'Unmute' : 'Mute'}
                </button>
              </div>
              {(
                [
                  ['Master', 'masterVolume', audioSettings.masterVolume],
                  ['SFX', 'sfxVolume', audioSettings.sfxVolume],
                  ['Ambient', 'ambientVolume', audioSettings.ambientVolume],
                  ['Music', 'musicVolume', audioSettings.musicVolume],
                ] as const
              ).map(([label, key, val]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <span className="w-16 text-[#a8a29e]">{label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(val * 100)}
                    onChange={(e) => onUpdateAudioSettings({ [key]: Number(e.target.value) / 100 })}
                    className="flex-1 accent-[#eab308]"
                  />
                  <span className="w-9 text-right tabular-nums">{Math.round(val * 100)}%</span>
                </div>
              ))}
            </div>

            {/* Camera & Auto Aim Controls */}
            <div className="p-3 bg-[#151b17] border border-[#263028] rounded space-y-2.5 text-xs font-mono">
              <div className="text-[#7dd3fc] font-bold">CAMERA & AUTO AIM</div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-[#a8a29e]">Camera Zoom</span>
                <input
                  type="range"
                  min={62}
                  max={285}
                  value={Math.round((controlSettings.defaultCameraZoom || 1.18) * 100)}
                  onChange={(e) =>
                    onUpdateControlSettings?.({ defaultCameraZoom: Number(e.target.value) / 100 })
                  }
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="w-10 text-right tabular-nums">
                  {Math.round((controlSettings.defaultCameraZoom || 1.18) * 100)}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-[#a8a29e]">Cam Sens</span>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={Math.round((controlSettings.cameraSensitivity ?? 1.0) * 100)}
                  onChange={(e) =>
                    onUpdateControlSettings?.({ cameraSensitivity: Number(e.target.value) / 100 })
                  }
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="w-10 text-right tabular-nums">
                  {(controlSettings.cameraSensitivity ?? 1.0).toFixed(1)}x
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#a8a29e]">Auto Aim</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['off', 'low', 'high'] as AutoAimMode[]).map((m) => (
                    <GameButton
                      key={m}
                      size="sm"
                      variant={(controlSettings.autoAimMode ?? 'high') === m ? 'amber' : 'secondary'}
                      onClick={() => onUpdateControlSettings?.({ autoAimMode: m })}
                    >
                      {m.toUpperCase()}
                    </GameButton>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#a8a29e]">Target Lock [T]</span>
                <GameButton
                  size="sm"
                  variant={(controlSettings.targetLockEnabled ?? true) ? 'success' : 'secondary'}
                  onClick={() =>
                    onUpdateControlSettings?.({
                      targetLockEnabled: !(controlSettings.targetLockEnabled ?? true),
                    })
                  }
                >
                  {(controlSettings.targetLockEnabled ?? true) ? 'ON' : 'OFF'}
                </GameButton>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#a8a29e]">Target Priority</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['nearest', 'facing', 'threat'] as TargetPriorityMode[]).map((p) => (
                    <GameButton
                      key={p}
                      size="sm"
                      variant={(controlSettings.targetPriority ?? 'facing') === p ? 'primary' : 'secondary'}
                      onClick={() => onUpdateControlSettings?.({ targetPriority: p })}
                    >
                      {p}
                    </GameButton>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-[#a8a29e]">Aim Sens</span>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={Math.round((controlSettings.aimSensitivity ?? 1.0) * 100)}
                  onChange={(e) =>
                    onUpdateControlSettings?.({ aimSensitivity: Number(e.target.value) / 100 })
                  }
                  className="flex-1 accent-[#eab308]"
                />
                <span className="w-10 text-right tabular-nums">
                  {(controlSettings.aimSensitivity ?? 1.0).toFixed(1)}x
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-[#a8a29e]">Joystick</span>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={Math.round((controlSettings.joystickSensitivity || 1.0) * 100)}
                  onChange={(e) =>
                    onUpdateControlSettings?.({ joystickSensitivity: Number(e.target.value) / 100 })
                  }
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="w-10 text-right tabular-nums">
                  {(controlSettings.joystickSensitivity || 1.0).toFixed(1)}x
                </span>
              </div>
            </div>

            {/* Pixel Resolution */}
            <div className="space-y-1.5 text-xs font-mono">
              <div className="text-[#86efac] font-bold">RESOLUTION & 32-BIT GRAPHICS</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    'PIXEL_32BIT',
                    'PIXEL_2D_RETRO',
                    'PIXEL_2D_STD',
                    'PIXEL_2D_HD',
                    'NATIVE_HD',
                  ] as PixelResolutionMode[]
                ).map((mode) => {
                  const meta = getPixelResolutionMeta(mode);
                  return (
                    <GameButton
                      key={mode}
                      size="sm"
                      variant={pixelResolutionMode === mode ? 'success' : 'secondary'}
                      onClick={() => setPixelResolutionMode?.(mode)}
                    >
                      {meta.shortLabel}
                    </GameButton>
                  );
                })}
              </div>
            </div>

            {/* Art Style Selector (32-Bit Default, Chibi, Anime, Watercolor, Style 3D, Pixel) */}
            <div className="space-y-1.5 text-xs font-mono">
              <div className="text-[#fde047] font-bold">GAYA GRAFIS / ART STYLE</div>
              <div className="grid grid-cols-2 gap-1.5">
                {GRAPHICS_ART_STYLES.map((style) => {
                  const active =
                    spriteStyleMode === style.id ||
                    (style.id === 'style_32bit' && spriteStyleMode === 'atlas_hd');
                  return (
                    <GameButton
                      key={style.id}
                      size="sm"
                      data-testid={`title-artstyle-${style.id}`}
                      variant={active ? 'success' : 'secondary'}
                      onClick={() => handleSelectSpriteMode(style.id)}
                    >
                      {style.label}
                    </GameButton>
                  );
                })}
              </div>
            </div>

            {/* Graphics Preset */}
            <div className="space-y-1.5 text-xs font-mono">
              <div className="text-[#a8a29e] font-bold">QUALITY</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['LOW', 'MEDIUM', 'HIGH', 'AUTO'] as GraphicsPreset[]).map((preset) => (
                  <GameButton
                    key={preset}
                    size="sm"
                    variant={graphicsPreset === preset ? 'primary' : 'secondary'}
                    onClick={() => setGraphicsPreset(preset)}
                  >
                    {preset}
                  </GameButton>
                ))}
              </div>
            </div>

            {/* Tutorial Guide */}
            {tutorialProgress && (
              <div
                data-testid="title-settings-tutorial-section"
                className="p-3 bg-[#151b17] border border-[#263028] rounded space-y-2 text-xs font-mono"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#fde047] font-bold">
                    TUTORIAL GUIDE ({tutorialProgress.completedModules.length}/{TUTORIAL_MODULES.length})
                  </span>
                  <GameButton
                    size="sm"
                    variant={tutorialProgress.contextualEnabled ? 'success' : 'secondary'}
                    onClick={() => onToggleContextualHints?.()}
                  >
                    Tips: {tutorialProgress.contextualEnabled ? 'ON' : 'OFF'}
                  </GameButton>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {TUTORIAL_MODULES.map((m) => {
                    const done = tutorialProgress.completedModules.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setActiveSubModal('none');
                          onReplayTutorialFromMenu?.(m.id);
                        }}
                        className={`px-1.5 py-1 rounded border text-[10px] truncate text-left cursor-pointer ${
                          done
                            ? 'bg-[#122016] border-[#265430] text-[#86efac]'
                            : 'bg-[#0e120f] border-[#252e27] text-[#cbd5e1] hover:border-[#eab308]'
                        }`}
                      >
                        {done ? '✓ ' : `${m.number}. `}
                        {m.shortTitle}
                      </button>
                    );
                  })}
                </div>
                <GameButton
                  size="sm"
                  variant="danger"
                  fullWidth
                  onClick={() => onResetTutorialProgress?.()}
                >
                  Reset Tutorial Progress
                </GameButton>
              </div>
            )}

            {/* Account */}
            <div className="p-3 bg-[#151b17] border border-[#263028] rounded flex items-center justify-between gap-2 text-xs font-mono">
              <div className="truncate space-y-0.5">
                <div className="text-white font-bold truncate">{characterName}</div>
                {isAuthenticated && <div className="text-[10px] text-[#949e95] truncate">{userEmail}</div>}
                <div
                  data-testid="settings-cloud-sync-badge"
                  className={`inline-flex items-center gap-1 text-[10px] ${
                    cloudSyncState === 'synced'
                      ? 'text-[#4ade80]'
                      : cloudSyncState === 'syncing'
                      ? 'text-[#fde047]'
                      : 'text-[#949e95]'
                  }`}
                >
                  {cloudSyncState === 'synced' ? (
                    <>
                      <Cloud className="w-3 h-3 shrink-0" />
                      <span>AFTERFALL Cloud Synced</span>
                    </>
                  ) : cloudSyncState === 'syncing' ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span>Syncing Cloud Save...</span>
                    </>
                  ) : cloudSyncState === 'local_fallback' ? (
                    <>
                      <CloudOff className="w-3 h-3 shrink-0 text-[#f59e0b]" />
                      <span className="text-[#fbbf24]">Local Save Mode</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3 h-3 shrink-0 opacity-70" />
                      <span>Local Session</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <GameButton size="sm" onClick={() => setActiveSubModal('creator')}>
                  Edit
                </GameButton>
                {isAuthenticated && (
                  <GameButton
                    size="sm"
                    variant="danger"
                    data-testid="settings-logout-btn"
                    onClick={() => {
                      setActiveSubModal('none');
                      onLogout?.();
                      setScreen('landing');
                    }}
                  >
                    Logout
                  </GameButton>
                )}
              </div>
            </div>

            {/* Tentang & Credits (Relocated cleanly inside Settings!) */}
            <div className="p-3 bg-[#151b17] border border-[#263028] rounded flex items-center justify-between gap-2 text-xs font-mono">
              <div>
                <div className="text-[#fde047] font-bold">TENTANG & CREDITS</div>
                <div className="text-[10px] text-[#949e95]">AFTERFALL v3 · Tim Pengembang & Teknologi</div>
              </div>
              <GameButton
                size="sm"
                variant="secondary"
                data-testid="settings-credits-btn"
                onClick={() => {
                  setActiveSubModal('none');
                  setCreditsOpen(true);
                }}
              >
                Lihat Credits
              </GameButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
