import React, { useState } from 'react';
import { getPixelResolutionMeta } from '../game/rules';
import { CharacterAppearance, GraphicsPreset, PixelResolutionMode } from '../game/types';

interface TitleScreenProps {
  characterName: string;
  setCharacterName: (name: string) => void;
  profession: string;
  setProfession: (prof: string) => void;
  appearance: CharacterAppearance;
  setAppearance: React.Dispatch<React.SetStateAction<CharacterAppearance>>;
  graphicsPreset: GraphicsPreset;
  setGraphicsPreset: (preset: GraphicsPreset) => void;
  pixelResolutionMode?: PixelResolutionMode;
  setPixelResolutionMode?: (mode: PixelResolutionMode) => void;
  isAuthenticated: boolean;
  userEmail: string;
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
  }) => void;
  onLogout?: () => void;
  onGoogleLogin: () => void;
  onContinueGame: () => void;
  onStartNewGame: () => void;
  onOpenMultiplayer: () => void;
}

const PROFESSIONS = [
  {
    name: 'Mekanik Bengkel',
    bonus: 'Mechanics +2 · Melee +1 · Mulai dengan Kunci Pas & Parang',
  },
  {
    name: 'Perawat Puskesmas',
    bonus: 'First Aid +3 · Mulai dengan ekstra Perban & Antiseptik',
  },
  {
    name: 'Petani Desa',
    bonus: 'Farming +3 · Survival +2 · Pertumbuhan tanaman +25% lebih cepat',
  },
  {
    name: 'Aparat Keamanan',
    bonus: 'Firearms +2 · Fitness +2 · Akurasi tembakan tinggi di bawah tekanan',
  },
  {
    name: 'Tukang Kayu',
    bonus: 'Carpentry +3 · Strength +2 · Barikade & bangunan +30% lebih kokoh',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  characterName,
  setCharacterName,
  profession,
  setProfession,
  appearance,
  setAppearance,
  graphicsPreset,
  setGraphicsPreset,
  pixelResolutionMode = 'PIXEL_2D_STD',
  setPixelResolutionMode,
  isAuthenticated,
  userEmail,
  totalZombieKills,
  totalSurvivalSeconds,
  lastWorldName,
  markasLevel = 1,
  markasTier = 'Kayu',
  unlockedRoomCount = 2,
  hasSavedProgress = true,
  siegeCycleMinutes = 10,
  onSetSiegeCycleMinutes,
  onEmailAuthSuccess,
  onLogout,
  onGoogleLogin,
  onContinueGame,
  onStartNewGame,
  onOpenMultiplayer,
}) => {
  // PC Game Screen State: 'landing' | 'auth' | 'main_menu' | 'single_player'
  const [screen, setScreen] = useState<'landing' | 'auth' | 'main_menu' | 'single_player'>(
    'landing'
  );
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('raka@nusantara.id');
  const [usernameInput, setUsernameInput] = useState(characterName || 'Raka Pratama');
  const [passwordInput, setPasswordInput] = useState('survival123');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Single Player sub-mode ('select' vs 'new_game_setup')
  const [spSubMode, setSpSubMode] = useState<'select' | 'new_game_setup'>('select');

  // Settings & Character Creator modal
  const [activeSubModal, setActiveSubModal] = useState<'none' | 'creator' | 'settings'>('none');

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          username: usernameInput.trim() || characterName,
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Autentikasi gagal. Periksa kembali data akun Anda.');
        setAuthLoading(false);
        return;
      }
      if (data.user) {
        onEmailAuthSuccess?.(data.user);
      }
      setAuthLoading(false);
      setScreen('main_menu');
    } catch {
      const fallbackUser = {
        uid: `usr_${Date.now()}`,
        email: emailInput.trim() || 'penyintas@nusantara.id',
        displayName: usernameInput.trim() || characterName || 'Raka Pratama',
        role: 'survivor',
      };
      onEmailAuthSuccess?.(fallbackUser);
      setAuthLoading(false);
      setScreen('main_menu');
    }
  };

  const renderGameEmblem = () => (
    <div className="mb-5">
      <svg
        viewBox="0 0 620 135"
        className="w-full max-w-[540px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
        role="img"
        aria-label="PROJECT ZOMBIED: INDONESIA SURVIVAL"
      >
        <g transform="translate(4, 12)">
          <polygon
            points="42,0 84,14 84,58 42,96 0,58 0,14"
            fill="#141815"
            stroke="#991b1b"
            strokeWidth="3"
          />
          <polygon
            points="42,8 76,19 76,54 42,86 8,54 8,19"
            fill="#7f1d1d"
            fillOpacity="0.28"
          />
          <path
            d="M22,68 L62,22 M60,20 L66,26 M22,22 L62,68"
            stroke="#e7e5df"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="42" cy="45" r="9" fill="#991b1b" stroke="#fca5a5" strokeWidth="2" />
        </g>
        <text
          x="104"
          y="56"
          fill="#f5f5f4"
          fontFamily="'Big Shoulders Display', sans-serif"
          fontWeight="900"
          fontSize="56"
          letterSpacing="3"
        >
          PROJECT ZOMBIED
        </text>
        <rect x="104" y="68" width="495" height="3" fill="#991b1b" />
        <text
          x="104"
          y="95"
          fill="#ef4444"
          fontFamily="'Big Shoulders Display', sans-serif"
          fontWeight="800"
          fontSize="20"
          letterSpacing="3.5"
        >
          INDONESIA SURVIVAL
        </text>
        <text
          x="104"
          y="118"
          fill="#a8a29e"
          fontFamily="'IBM Plex Mono', monospace"
          fontWeight="500"
          fontSize="11"
          letterSpacing="1.1"
        >
          2D ISOMETRIC PIXEL ART · SURVIVAL · CRAFTING · BASE DEFENSE
        </text>
      </svg>
    </div>
  );

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none select-none overflow-hidden">
      {/* Atmospheric Dark Scrim over Live 2D Isometric Pixel Art Zombie World */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#090c0a]/95 via-[#090c0a]/75 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090c0a]/90 via-transparent to-[#090c0a]/35 pointer-events-none" />

      {/* Top Spacer (No Breadcrumbs, No Prominent Email, No Admin Button) */}
      <div className="relative z-10 h-6" />

      {/* ===================================================================== */}
      {/* 1. LANDING PAGE */}
      {/* ===================================================================== */}
      {screen === 'landing' && (
        <div
          data-testid="stage-landing"
          className="relative z-10 max-w-xl px-10 my-auto pointer-events-auto"
        >
          {renderGameEmblem()}

          <p className="text-sm text-[#d6d3cd] leading-relaxed mb-7 max-w-lg">
            Bertahan hidup di tengah wabah zombie yang melumpuhkan wilayah Nusantara. Jelajahi kota yang ditinggalkan, kumpulkan sumber daya langka, bangun markas pertahanan tanpa atap, dan hadapi serangan zombie bersama penyintas lainnya.
          </p>

          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              data-testid="landing-play-now-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                if (isAuthenticated) {
                  setScreen('main_menu');
                } else {
                  setAuthMode('login');
                  setScreen('auth');
                }
              }}
              className="px-8 py-3.5 text-base font-bold tracking-wider uppercase bg-[#991b1b] hover:bg-[#b91c1c] text-white rounded border border-[#f87171]/40 shadow-[0_0_25px_rgba(153,27,27,0.5)] transition-all duration-150 hover:translate-x-0.5 active:scale-95 cursor-pointer"
            >
              PLAY NOW
            </button>

            <button
              type="button"
              data-testid="landing-login-btn"
              onClick={() => {
                setAuthMode('login');
                setScreen('auth');
              }}
              className="px-6 py-3.5 text-sm font-semibold uppercase tracking-wide bg-[#141915]/90 hover:bg-[#222a24] text-[#e7e5df] border border-[#333f36] rounded transition-all duration-150 cursor-pointer"
            >
              LOGIN
            </button>

            <button
              type="button"
              data-testid="landing-register-btn"
              onClick={() => {
                setAuthMode('register');
                setScreen('auth');
              }}
              className="px-6 py-3.5 text-sm font-semibold uppercase tracking-wide bg-[#141915]/90 hover:bg-[#222a24] text-[#86efac] border border-[#2f4f38] rounded transition-all duration-150 cursor-pointer"
            >
              REGISTER
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* AUTHENTICATION SCREEN (LOGIN / REGISTER -> MAIN MENU) */}
      {/* ===================================================================== */}
      {screen === 'auth' && (
        <div
          data-testid="stage-auth"
          className="relative z-10 w-full max-w-md mx-10 my-auto bg-[#101411]/95 border border-[#2c362e] rounded-lg p-6 text-[#e7e5df] shadow-2xl pointer-events-auto"
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#222a24]">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#ef4444]">
                PROJECT ZOMBIED · AUTENTIKASI
              </div>
              <h2 className="text-2xl font-bold uppercase font-['Big_Shoulders_Display'] tracking-wide text-white">
                {authMode === 'login' ? 'LOGIN PENYINTAS' : 'REGISTER AKUN BARU'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setScreen('landing')}
              className="px-2.5 py-1 text-xs font-mono bg-[#181f1a] hover:bg-[#252f28] border border-[#2e3830] rounded text-[#a8a29e] hover:text-white cursor-pointer"
            >
              ← Kembali
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4 font-mono text-xs">
            <button
              type="button"
              data-testid="auth-tab-login"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-2 rounded border font-bold cursor-pointer transition-colors ${
                authMode === 'login'
                  ? 'bg-[#991b1b] border-[#f87171] text-white'
                  : 'bg-[#161c18] border-[#2c362e] text-[#a8a29e]'
              }`}
            >
              LOGIN
            </button>
            <button
              type="button"
              data-testid="auth-tab-register"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-2 rounded border font-bold cursor-pointer transition-colors ${
                authMode === 'register'
                  ? 'bg-[#14532d] border-[#4ade80] text-white'
                  : 'bg-[#161c18] border-[#2c362e] text-[#a8a29e]'
              }`}
            >
              REGISTER
            </button>
          </div>

          {authError && (
            <div
              data-testid="auth-error-msg"
              className="mb-3 p-2.5 bg-[#7f1d1d]/40 border border-[#ef4444] rounded text-xs font-mono text-[#fecaca]"
            >
              ⚠️ {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs font-mono">
            {authMode === 'register' && (
              <div>
                <label className="block text-[#a8a29e] mb-1">Username / Nama Penyintas</label>
                <input
                  type="text"
                  required
                  data-testid="auth-input-username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full px-3 py-2 bg-[#161c18] border border-[#2d372f] rounded text-white focus:outline-none focus:border-[#ef4444]"
                />
              </div>
            )}

            <div>
              <label className="block text-[#a8a29e] mb-1">Email</label>
              <input
                type="email"
                required
                data-testid="auth-input-email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="penyintas@nusantara.id"
                className="w-full px-3 py-2 bg-[#161c18] border border-[#2d372f] rounded text-white focus:outline-none focus:border-[#ef4444]"
              />
            </div>

            <div>
              <label className="block text-[#a8a29e] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={4}
                data-testid="auth-input-password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full px-3 py-2 bg-[#161c18] border border-[#2d372f] rounded text-white focus:outline-none focus:border-[#ef4444]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              data-testid="auth-submit-btn"
              className="w-full py-2.5 mt-2 bg-[#991b1b] hover:bg-[#b91c1c] text-white font-bold uppercase tracking-wider rounded border border-[#f87171]/40 cursor-pointer transition-colors"
            >
              {authLoading
                ? 'Memproses...'
                : authMode === 'login'
                ? 'Masuk ke Main Menu'
                : 'Daftar & Buka Main Menu'}
            </button>
          </form>

          <div className="my-3 flex items-center gap-2 text-[10px] font-mono text-[#78827a]">
            <div className="flex-1 h-px bg-[#242e27]" />
            <span>ATAU</span>
            <div className="flex-1 h-px bg-[#242e27]" />
          </div>

          <button
            type="button"
            onClick={async () => {
              await onGoogleLogin();
              setScreen('main_menu');
            }}
            className="w-full py-2 text-xs font-mono bg-[#161c18] hover:bg-[#222b25] border border-[#333f36] rounded text-[#e7e5df] cursor-pointer transition-colors"
          >
            Masuk dengan Google
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MAIN MENU GAME (Authentic PC Video Game Main Menu) */}
      {/* ===================================================================== */}
      {screen === 'main_menu' && (
        <div
          data-testid="screen-main-menu"
          className="relative z-10 max-w-xl px-10 my-auto pointer-events-auto"
        >
          {renderGameEmblem()}

          {/* PC Game Vertical Main Menu Stack */}
          <nav
            aria-label="Main Menu"
            className="w-80 space-y-2.5 font-['Big_Shoulders_Display']"
          >
            {/* 1. Continue Game */}
            <button
              type="button"
              data-testid="menu-continue-game"
              onClick={onContinueGame}
              className="group w-full flex items-center justify-between px-5 py-3 bg-[#991b1b]/90 hover:bg-[#b91c1c] border-l-4 border-[#fca5a5] text-white rounded-r shadow-lg transition-all duration-150 hover:translate-x-1.5 cursor-pointer"
            >
              <span className="text-xl font-extrabold tracking-widest uppercase">
                CONTINUE GAME
              </span>
              <span className="text-xs font-mono text-[#fecaca] opacity-90 group-hover:translate-x-0.5 transition-transform">
                LV.{markasLevel} {markasTier} →
              </span>
            </button>

            {/* 2. Single Player */}
            <button
              type="button"
              data-testid="menu-single-player"
              onClick={() => {
                setSpSubMode('select');
                setScreen('single_player');
              }}
              className="group w-full flex items-center justify-between px-5 py-3 bg-[#121714]/90 hover:bg-[#1d2620] border-l-4 border-[#4ade80] hover:border-[#86efac] text-[#e7e5df] hover:text-white rounded-r shadow-md transition-all duration-150 hover:translate-x-1.5 cursor-pointer"
            >
              <span className="text-xl font-bold tracking-widest uppercase">
                SINGLE PLAYER
              </span>
              <span className="text-xs font-mono text-[#86efac] opacity-80">
                NEW / CONTINUE
              </span>
            </button>

            {/* 3. Multiplayer */}
            <button
              type="button"
              data-testid="menu-multiplayer"
              onClick={onOpenMultiplayer}
              className="group w-full flex items-center justify-between px-5 py-3 bg-[#121714]/90 hover:bg-[#1d2620] border-l-4 border-[#38bdf8] hover:border-[#7dd3fc] text-[#e7e5df] hover:text-white rounded-r shadow-md transition-all duration-150 hover:translate-x-1.5 cursor-pointer"
            >
              <span className="text-xl font-bold tracking-widest uppercase">
                MULTIPLAYER
              </span>
              <span className="text-xs font-mono text-[#7dd3fc] opacity-80">
                CO-OP ROOMS
              </span>
            </button>

            {/* 4. Settings */}
            <button
              type="button"
              data-testid="menu-settings"
              onClick={() => setActiveSubModal('settings')}
              className="group w-full flex items-center justify-between px-5 py-3 bg-[#121714]/90 hover:bg-[#1d2620] border-l-4 border-[#a8a29e] hover:border-white text-[#e7e5df] hover:text-white rounded-r shadow-md transition-all duration-150 hover:translate-x-1.5 cursor-pointer"
            >
              <span className="text-xl font-bold tracking-widest uppercase">
                SETTINGS
              </span>
              <span className="text-xs font-mono text-[#a8a29e]">
                GRAFIS & AKUN
              </span>
            </button>

            {/* 5. Exit Game */}
            <button
              type="button"
              data-testid="menu-exit-game"
              onClick={() => setScreen('landing')}
              className="group w-full flex items-center justify-between px-5 py-3 bg-[#121714]/80 hover:bg-[#261616] border-l-4 border-[#57534e] hover:border-[#ef4444] text-[#a8a29e] hover:text-[#fca5a5] rounded-r shadow-md transition-all duration-150 hover:translate-x-1.5 cursor-pointer"
            >
              <span className="text-xl font-bold tracking-widest uppercase">
                EXIT GAME
              </span>
              <span className="text-xs font-mono opacity-75">
                KELUAR
              </span>
            </button>
          </nav>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. SINGLE PLAYER SCREEN (New Game & Continue Game) */}
      {/* ===================================================================== */}
      {screen === 'single_player' && (
        <div
          data-testid="screen-single-player"
          className="relative z-10 w-full max-w-2xl mx-10 my-auto bg-[#101411]/95 border border-[#2c362e] rounded-lg p-6 text-[#e7e5df] shadow-2xl pointer-events-auto"
        >
          <div className="flex items-center justify-between pb-3 mb-5 border-b border-[#222a24]">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#86efac]">
                MODE SINGLE PLAYER · SURVIVAL SANDBOX
              </div>
              <h2 className="text-2xl font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                PILIH SESI PERMAINAN SINGLE PLAYER
              </h2>
            </div>
            <button
              type="button"
              data-testid="sp-back-to-menu-btn"
              onClick={() => setScreen('main_menu')}
              className="px-3 py-1.5 text-xs font-mono bg-[#181f1a] hover:bg-[#252f28] border border-[#2e3830] rounded text-[#a8a29e] hover:text-white cursor-pointer"
            >
              ← Main Menu
            </button>
          </div>

          {spSubMode === 'select' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option A: Continue Game */}
              <div className="p-4 bg-[#151b17] border border-[#2e3b31] rounded flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold uppercase font-['Big_Shoulders_Display'] tracking-wide text-[#86efac]">
                      CONTINUE GAME
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-[#112618] border border-[#4ade80]/50 rounded text-[#86efac]">
                      TERSINKRONISASI
                    </span>
                  </div>
                  <p className="text-xs text-[#a8a29e] leading-relaxed">
                    Lanjutkan penyimpanan survival terakhir pada akun Anda lengkap dengan inventaris, 6 ruangan markas, dan level bangunan.
                  </p>

                  <div className="p-2.5 bg-[#0d110e] border border-[#232c25] rounded text-xs font-mono space-y-1">
                    <div className="text-white font-bold">
                      {characterName} ({profession})
                    </div>
                    <div className="text-[#fde047]">
                      Markas: LV.{markasLevel} ({markasTier}) · {unlockedRoomCount}/6 Ruangan
                    </div>
                    <div className="text-[#949e95] text-[11px]">
                      {lastWorldName} · 💀 {totalZombieKills} Zombie · ⏱️{' '}
                      {Math.floor(totalSurvivalSeconds / 60)}m
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-start="true"
                  data-testid="sp-continue-game-btn"
                  disabled={!hasSavedProgress}
                  onClick={onContinueGame}
                  className="w-full py-3 bg-[#14532d] hover:bg-[#166534] border border-[#4ade80] text-white text-xs font-mono font-bold uppercase tracking-wider rounded cursor-pointer transition-colors"
                >
                  LANJUTKAN PERMAINAN (CONTINUE GAME) →
                </button>
              </div>

              {/* Option B: New Game */}
              <div className="p-4 bg-[#151b17] border border-[#2e3b31] rounded flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold uppercase font-['Big_Shoulders_Display'] tracking-wide text-[#fca5a5]">
                      NEW GAME
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-[#2a1215] border border-[#ef4444]/50 rounded text-[#fca5a5]">
                      SURVIVAL BARU
                    </span>
                  </div>
                  <p className="text-xs text-[#a8a29e] leading-relaxed">
                    Mulai petualangan survival baru dari Hari Ke-1 di Kabupaten Banyuasin. Pilih profesi, kustomisasi penyintas, dan bangun markas dari awal.
                  </p>

                  <div className="p-2.5 bg-[#0d110e] border border-[#232c25] rounded text-xs font-mono space-y-1 text-[#a8a29e]">
                    <div>• Hari Ke-1 · Pukul 08:30 WIB</div>
                    <div>• Markas Awal: Lv.1 Kayu (2/6 Ruangan Terbuka)</div>
                    <div>• Penyimpanan otomatis terikat akun pemain</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    data-testid="sp-new-game-btn"
                    onClick={() => setSpSubMode('new_game_setup')}
                    className="w-full py-3 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#f87171]/60 text-white text-xs font-mono font-bold uppercase tracking-wider rounded cursor-pointer transition-colors"
                  >
                    KONFIGURASI & MULAI NEW GAME →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* NEW GAME CHARACTER & DIFFICULTY SETUP */
            <div data-testid="sp-new-game-setup" className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-[#151b17] border border-[#28332b] rounded space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[#fde047] font-bold uppercase">
                      IDENTITAS & PROFESI PENYINTAS
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSubModal('creator')}
                      className="text-[11px] text-[#7dd3fc] underline cursor-pointer"
                    >
                      Kustomisasi Fisik
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#a8a29e] mb-1">Nama Karakter</label>
                    <input
                      type="text"
                      value={characterName}
                      onChange={(e) => setCharacterName(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#0d110e] border border-[#2c362e] rounded text-white"
                    />
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {PROFESSIONS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setProfession(p.name)}
                        className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                          profession === p.name
                            ? 'bg-[#7f1d1d]/40 border-[#ef4444] text-white'
                            : 'bg-[#0e120f] border-[#252e27] text-[#a8a29e] hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-[11px]">{p.name}</div>
                        <div className="text-[10px] opacity-85">{p.bonus}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 bg-[#151b17] border border-[#28332b] rounded flex flex-col justify-between space-y-3">
                  <div className="space-y-2.5">
                    <div className="text-[#fca5a5] font-bold uppercase">
                      SIKLUS SERANGAN ZOMBIE
                    </div>
                    <button
                      type="button"
                      onClick={() => onSetSiegeCycleMinutes?.(10)}
                      className={`w-full p-2.5 rounded border text-left cursor-pointer ${
                        siegeCycleMinutes === 10
                          ? 'bg-[#7f1d1d] border-[#ef4444] text-white font-bold'
                          : 'bg-[#0e120f] border-[#252e27] text-[#a8a29e]'
                      }`}
                    >
                      <div>⏱️ Siklus Normal (10 Menit)</div>
                      <div className="text-[10px] opacity-80">
                        Menit 00–09 Eksplorasi · Menit 10 Serangan Zombie ke Markas
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetSiegeCycleMinutes?.(15)}
                      className={`w-full p-2.5 rounded border text-left cursor-pointer ${
                        siegeCycleMinutes === 15
                          ? 'bg-[#7f1d1d] border-[#ef4444] text-white font-bold'
                          : 'bg-[#0e120f] border-[#252e27] text-[#a8a29e]'
                      }`}
                    >
                      <div>⏱️ Siklus Persiapan Panjang (15 Menit)</div>
                      <div className="text-[10px] opacity-80">
                        Waktu eksplorasi & pembangunan markas lebih leluasa
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#232c25]">
                    <button
                      type="button"
                      onClick={() => setSpSubMode('select')}
                      className="px-3.5 py-2.5 bg-[#181f1a] border border-[#2e3830] rounded text-[#a8a29e] cursor-pointer"
                    >
                      ← Kembali
                    </button>
                    <button
                      type="button"
                      data-testid="sp-launch-new-game-btn"
                      onClick={onStartNewGame}
                      className="flex-1 py-2.5 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#f87171]/60 rounded text-white font-bold uppercase tracking-wider cursor-pointer"
                    >
                      MULAI SURVIVAL BARU SEKARANG →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Safe Margin: Subtle Game Control Hint Line */}
      <div className="relative z-10 px-10 pb-5 text-xs font-mono text-[#a8a29e]/80 pointer-events-none">
        WASD Bergerak · Shift Lari · Klik Kiri Serang · E Interaksi & Upgrade Markas · Menu ☰ Sidebar
      </div>

      {/* SUB-MODAL 1: CHARACTER CREATOR */}
      {activeSubModal === 'creator' && (
        <div
          role="dialog"
          aria-label="Pembuat Karakter Penyintas"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-2xl bg-[#121613] border border-[#2e3830] rounded-lg p-6 text-[#e7e5df] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#262e28]">
              <h2 className="text-xl font-bold tracking-wide uppercase font-['Big_Shoulders_Display']">
                Kustomisasi Karakter Penyintas
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubModal('none')}
                className="px-3 py-1 text-xs bg-[#1f2621] hover:bg-[#2c352e] rounded cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs text-[#a8a29e] mb-1.5">Nama Penyintas</label>
                <input
                  type="text"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#1a201c] border border-[#2e3830] rounded text-white mb-4"
                />

                <label className="block text-xs text-[#a8a29e] mb-1.5">Jenis Kelamin</label>
                <div className="flex gap-2 mb-4">
                  {(['Pria', 'Wanita'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, gender: g }))}
                      className={`flex-1 py-2 text-xs font-semibold rounded border cursor-pointer ${
                        appearance.gender === g
                          ? 'bg-[#991b1b] border-[#f87171] text-white'
                          : 'bg-[#1a201c] border-[#2e3830] text-[#a8a29e]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <label className="block text-xs text-[#a8a29e] mb-1.5">Gaya Rambut & Aksesori</label>
                <select
                  value={appearance.hairStyle}
                  onChange={(e) =>
                    setAppearance((prev) => ({
                      ...prev,
                      hairStyle: e.target.value as CharacterAppearance['hairStyle'],
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#1a201c] border border-[#2e3830] rounded text-white mb-3"
                >
                  <option value="Pendek Rapi">Pendek Rapi</option>
                  <option value="Cepak Taktis">Cepak Taktis</option>
                  <option value="Ikal Tropis">Ikal Tropis</option>
                  <option value="Kuncir Lapangan">Kuncir Lapangan</option>
                </select>

                <select
                  value={appearance.accessory}
                  onChange={(e) =>
                    setAppearance((prev) => ({
                      ...prev,
                      accessory: e.target.value as CharacterAppearance['accessory'],
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#1a201c] border border-[#2e3830] rounded text-white mb-4"
                >
                  <option value="Tanpa Aksesori">Tanpa Aksesori</option>
                  <option value="Topi Rimba">Topi Rimba</option>
                  <option value="Masker Medis">Masker Medis</option>
                  <option value="Slayer Merah">Slayer Merah</option>
                  <option value="Kacamata Taktis">Kacamata Taktis</option>
                </select>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#a8a29e] mb-1">Warna Baju</label>
                    <input
                      type="color"
                      value={appearance.shirtColor}
                      onChange={(e) => setAppearance((p) => ({ ...p, shirtColor: e.target.value }))}
                      className="w-full h-8 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#a8a29e] mb-1">Warna Celana</label>
                    <input
                      type="color"
                      value={appearance.pantsColor}
                      onChange={(e) => setAppearance((p) => ({ ...p, pantsColor: e.target.value }))}
                      className="w-full h-8 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#a8a29e] mb-1">Warna Kulit</label>
                    <input
                      type="color"
                      value={appearance.skinColor}
                      onChange={(e) => setAppearance((p) => ({ ...p, skinColor: e.target.value }))}
                      className="w-full h-8 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#a8a29e] mb-2">Pilih Latar Belakang Profesi</label>
                <div className="space-y-2">
                  {PROFESSIONS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setProfession(p.name)}
                      className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                        profession === p.name
                          ? 'bg-[#7f1d1d]/30 border-[#ef4444] text-white'
                          : 'bg-[#1a201c] border-[#2e3830] text-[#d6d3cd] hover:bg-[#222924]'
                      }`}
                    >
                      <div className="text-sm font-semibold">{p.name}</div>
                      <div className="text-xs text-[#a8a29e] mt-0.5">{p.bonus}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-[#262e28]">
              <button
                type="button"
                onClick={() => setActiveSubModal('none')}
                className="px-4 py-2 text-xs font-medium bg-[#1f2621] hover:bg-[#2c352e] rounded cursor-pointer"
              >
                Simpan Profil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODAL 2: SETTINGS & ACCOUNT PROFILE (Discrete Profile Info Here, Not on Top Bar) */}
      {activeSubModal === 'settings' && (
        <div
          role="dialog"
          aria-label="Pengaturan Game dan Akun"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-[#121613] border border-[#2e3830] rounded-lg p-6 text-[#e7e5df] max-h-[88vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-[#242e27] pb-3">
              <h2 className="text-lg font-bold uppercase font-['Big_Shoulders_Display'] tracking-wide">
                SETTINGS — GRAFIS & AKUN PENYINTAS
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubModal('none')}
                className="px-2.5 py-1 text-xs bg-[#1f2621] hover:bg-[#2c352e] rounded cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Discrete Account Profile Section inside Settings */}
            <div className="p-3.5 bg-[#171d19] border border-[#2c362e] rounded text-xs font-mono space-y-2">
              <div className="text-[#fde047] font-bold uppercase">PROFIL AKUN AKTIF</div>
              <div className="text-[#d6d3cd]">
                Penyintas: <strong className="text-white">{characterName}</strong>
              </div>
              {isAuthenticated && (
                <div className="text-[#949e95] text-[11px]">
                  Terhubung sebagai: {userEmail}
                </div>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveSubModal('creator')}
                  className="px-3 py-1.5 bg-[#1f2722] hover:bg-[#2a352e] border border-[#38453c] rounded text-[#86efac] cursor-pointer"
                >
                  Ubah Karakter
                </button>
                {isAuthenticated && (
                  <button
                    type="button"
                    data-testid="settings-logout-btn"
                    onClick={() => {
                      setActiveSubModal('none');
                      onLogout?.();
                      setScreen('landing');
                    }}
                    className="px-3 py-1.5 bg-[#2a1414] hover:bg-[#3d1a1a] border border-[#7f1d1d] rounded text-[#fca5a5] cursor-pointer"
                  >
                    Logout Akun
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-mono text-[#86efac] mb-2">
                MODE RESOLUSI LAYAR (PIXEL 2D ISOMETRIC):
              </div>
              <div className="space-y-2">
                {(
                  ['PIXEL_2D_STD', 'PIXEL_2D_RETRO', 'PIXEL_2D_HD', 'NATIVE_HD'] as PixelResolutionMode[]
                ).map((pMode) => {
                  const meta = getPixelResolutionMeta(pMode);
                  return (
                    <button
                      key={pMode}
                      type="button"
                      onClick={() => setPixelResolutionMode?.(pMode)}
                      className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer ${
                        pixelResolutionMode === pMode
                          ? 'bg-[#14532d] border-[#4ade80] text-white'
                          : 'bg-[#1a201c] border-[#2e3830] text-[#d6d3cd]'
                      }`}
                    >
                      <div className="font-bold font-mono">{meta.label}</div>
                      <div className="opacity-80 mt-0.5 text-[11px]">{meta.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-mono text-[#a8a29e] mb-2">
                PRESET PERFORMA ENGINE:
              </div>
              <div className="space-y-2">
                {(
                  [
                    ['LOW', 'LOW — Efek minimal, optimal untuk perangkat lama'],
                    ['MEDIUM', 'MEDIUM — Bayangan standar, 60 FPS stabil'],
                    ['HIGH', 'HIGH — Pencahayaan penuh & partikel cuaca tropis'],
                    ['AUTO', 'AUTO — Menyesuaikan otomatis berdasarkan perangkat'],
                  ] as const
                ).map(([preset, desc]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGraphicsPreset(preset)}
                    className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer ${
                      graphicsPreset === preset
                        ? 'bg-[#991b1b] border-[#f87171] text-white'
                        : 'bg-[#1a201c] border-[#2e3830] text-[#d6d3cd]'
                    }`}
                  >
                    <div className="font-bold">{preset}</div>
                    <div className="opacity-80 mt-0.5 text-[11px]">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveSubModal('none')}
              className="w-full py-2.5 text-xs font-bold uppercase bg-[#1f2621] hover:bg-[#2c352e] rounded cursor-pointer"
            >
              Simpan & Kembali
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
