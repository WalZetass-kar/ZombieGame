import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Monitor,
  Gamepad2,
  Shield,
  User,
  Cloud,
  CloudOff,
  Loader2,
  BookOpen,
  Film,
  RotateCcw,
  CheckCircle2,
  Sliders,
  Info,
  Globe,
  Maximize2,
} from 'lucide-react';
import { getPixelResolutionMeta } from '../game/rules';
import {
  getSpriteAtlasMode,
  GRAPHICS_ART_STYLES,
  setSpriteAtlasMode,
  SpriteAtlasMode,
} from '../game/spriteAtlasLoader';
import { soundEngine } from '../game/sound';
import { TUTORIAL_MODULES } from '../game/tutorialSystem';
import {
  AudioSettings,
  AutoAimMode,
  ControlSettings,
  GraphicsPreset,
  PixelResolutionMode,
  TargetPriorityMode,
  TutorialModuleId,
  TutorialProgressState,
} from '../game/types';
import { CloudSyncState } from '../lib/firebaseSync';
import { MainMenuTabBar, MainMenuTabId } from './MainMenuTabBar';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton } from './ui/GameUI';

type SettingsSectionId = 'audio' | 'graphics' | 'controls' | 'gameplay' | 'language' | 'account';

interface FullScreenSettingsPageProps {
  isOpen: boolean;
  onClose: () => void;
  isInGame?: boolean;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  coins?: number;
  dailyClaimable?: boolean;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (next: Partial<AudioSettings>) => void;
  controlSettings: ControlSettings;
  onUpdateControlSettings: (next: Partial<ControlSettings>) => void;
  graphicsPreset: GraphicsPreset;
  setGraphicsPreset: (preset: GraphicsPreset) => void;
  pixelResolutionMode: PixelResolutionMode;
  setPixelResolutionMode: (mode: PixelResolutionMode) => void;
  siegeCycleMinutes?: number;
  onSetSiegeCycleMinutes?: (minutes: 10 | 15) => void;
  tutorialProgress?: TutorialProgressState;
  onReplayTutorial?: (moduleId: TutorialModuleId) => void;
  onToggleContextualHints?: () => void;
  onResetTutorialProgress?: () => void;
  onPlayStoryIntro?: () => void;
  characterName: string;
  profession?: string;
  isAuthenticated: boolean;
  userEmail: string;
  cloudSyncState?: CloudSyncState;
  onEditCharacter?: () => void;
  onLogout?: () => void;
  onOpenHudEditor?: () => void;
}

const SECTIONS: Array<{
  id: SettingsSectionId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'audio', label: 'Audio & Suara', desc: 'Volume, SFX, Musik & Preset', icon: Volume2 },
  { id: 'graphics', label: 'Grafis & Kamera', desc: 'Resolusi, Fullscreen, Sprite', icon: Monitor },
  { id: 'controls', label: 'Kontrol & Combat', desc: 'Auto-Aim, Sensitivitas, Tombol', icon: Gamepad2 },
  { id: 'gameplay', label: 'Gameplay & Panduan', desc: 'Interval Raid, Tutorial, Reset', icon: Shield },
  { id: 'language', label: 'Bahasa / Language', desc: 'Bahasa Indonesia & English', icon: Globe },
  { id: 'account', label: 'Akun & Tentang', desc: 'Cloud Sync, Privasi & Credits', icon: User },
];

export const FullScreenSettingsPage: React.FC<FullScreenSettingsPageProps> = ({
  isOpen,
  onClose,
  isInGame = false,
  onSwitchMainTab,
  coins,
  dailyClaimable,
  squadMemberCount,
  pendingSocialCount,
  audioSettings,
  onUpdateAudioSettings,
  controlSettings,
  onUpdateControlSettings,
  graphicsPreset,
  setGraphicsPreset,
  pixelResolutionMode,
  setPixelResolutionMode,
  siegeCycleMinutes = 10,
  onSetSiegeCycleMinutes,
  tutorialProgress,
  onReplayTutorial,
  onToggleContextualHints,
  onResetTutorialProgress,
  onPlayStoryIntro,
  characterName,
  profession = 'Survivor',
  isAuthenticated,
  userEmail,
  cloudSyncState = 'idle',
  onEditCharacter,
  onLogout,
  onOpenHudEditor,
}) => {
  const [section, setSection] = useState<SettingsSectionId>('audio');
  const [spriteStyleMode, setSpriteStyleModeState] = useState<SpriteAtlasMode>(() => getSpriteAtlasMode());
  const [gameLang, setGameLang] = useState<'ID' | 'EN'>(() => {
    try {
      return window.localStorage.getItem('pz_game_language') === 'EN' ? 'EN' : 'ID';
    } catch {
      return 'ID';
    }
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSpriteStyleModeState(getSpriteAtlasMode());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleFullscreen = async () => {
    soundEngine.playButtonClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
  };

  const handleSelectLanguage = (lang: 'ID' | 'EN') => {
    setGameLang(lang);
    try {
      window.localStorage.setItem('pz_game_language', lang);
    } catch {
      // ignore storage errors
    }
    soundEngine.playButtonClick();
  };

  const handleResetAllSettings = () => {
    soundEngine.playButtonClick();
    onUpdateAudioSettings({
      isMuted: false,
      masterVolume: 0.78,
      sfxVolume: 0.85,
      ambientVolume: 0.55,
      musicVolume: 0.48,
    });
    onUpdateControlSettings({
      defaultCameraZoom: 1.18,
      cameraSensitivity: 1.0,
      aimSensitivity: 1.0,
      joystickSensitivity: 1.0,
      autoAimMode: 'high',
      autoTargetAssist: true,
      targetLockEnabled: true,
      targetPriority: 'facing',
    });
    setGraphicsPreset('HIGH');
    setPixelResolutionMode('PIXEL_32BIT');
    handleSelectSpriteMode('style_32bit');
    setResetNotice(
      gameLang === 'EN'
        ? 'All Graphics, Audio, Camera & Control settings have been restored to default.'
        : 'Seluruh pengaturan Grafis, Audio, Kamera & Kontrol berhasil dikembalikan ke standar default.'
    );
  };

  const handleSelectSpriteMode = (next: SpriteAtlasMode) => {
    setSpriteAtlasMode(next);
    setSpriteStyleModeState(next);
    soundEngine.playButtonClick();
  };

  const applyAudioPreset = (preset: 'normal' | 'stealth' | 'action') => {
    soundEngine.unlockAudio();
    if (preset === 'normal') {
      onUpdateAudioSettings({ isMuted: false, masterVolume: 0.78, sfxVolume: 0.85, ambientVolume: 0.55, musicVolume: 0.48 });
    } else if (preset === 'stealth') {
      onUpdateAudioSettings({ isMuted: false, masterVolume: 0.55, sfxVolume: 0.72, ambientVolume: 0.3, musicVolume: 0.15 });
    } else {
      onUpdateAudioSettings({ isMuted: false, masterVolume: 0.95, sfxVolume: 1.0, ambientVolume: 0.7, musicVolume: 0.65 });
    }
    soundEngine.playPickupOrCraft();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AFTERFALL Settings"
      data-testid={isInGame ? 'ingame-settings-modal' : 'fullscreen-settings-page'}
      className="fixed inset-0 z-50 bg-[#080b09] flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      <MainMenuTabBar
        activeTab="settings"
        onSelectTab={isInGame ? undefined : onSwitchMainTab}
        onBack={onClose}
        title="PENGATURAN SISTEM"
        subtitle={isInGame ? 'IN-GAME CONFIGURATION' : 'AFTERFALL · SETTINGS HUB'}
        coins={coins}
        dailyClaimable={dailyClaimable}
        squadMemberCount={squadMemberCount}
        pendingSocialCount={pendingSocialCount}
        rightSlot={
          <GameButton
            size="sm"
            variant="success"
            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
            data-testid="settings-done-btn"
            onClick={onClose}
          >
            Selesai
          </GameButton>
        }
      />

      <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
        <aside
          data-testid="settings-sidebar"
          className="w-[132px] sm:w-[176px] lg:w-[228px] shrink-0 bg-[#0b0f0d] border-r border-[#242f28] p-2 sm:p-3 flex flex-col gap-1 overflow-y-auto"
        >
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                data-testid={`settings-section-${sec.id}`}
                onClick={() => {
                  soundEngine.playButtonClick();
                  setSection(sec.id);
                }}
                className={`w-full min-h-[44px] px-2.5 sm:px-3 py-2 rounded-r border border-l-2 text-left transition-colors cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  active
                    ? 'border-[#2f3b33] border-l-[#dc2626] bg-[#181212] text-[#ebe6dc]'
                    : 'border-transparent border-l-transparent bg-[#101512] text-[#94a3b8] hover:text-white hover:bg-[#141a16]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#dc2626]' : 'text-[#64748b]'}`} />
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-mono font-bold uppercase truncate">{sec.label}</div>
                  <div className="text-[10px] font-mono text-[#7c8a80] hidden lg:block truncate">
                    {sec.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        <main data-testid="settings-content" className="flex-1 min-w-0 p-3 sm:p-5 overflow-y-auto min-h-0">
          <div className="max-w-3xl mx-auto space-y-5 font-mono text-xs">
            {section === 'audio' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243028] pb-3">
                  <div>
                    <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#ebe6dc]">
                      Audio, Efek Suara & Musik
                    </h2>
                    <p className="text-[11px] text-[#94a3b8]">
                      Atur keseimbangan suara tembakan, suasana malam Wanasurya, dan musik latar.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <GameButton
                      size="sm"
                      variant="secondary"
                      icon={<Volume2 className="w-3.5 h-3.5" />}
                      onClick={() => {
                        soundEngine.unlockAudio();
                        soundEngine.playPickupOrCraft();
                      }}
                    >
                      Tes SFX
                    </GameButton>
                    <GameButton
                      size="sm"
                      variant={audioSettings.isMuted ? 'danger' : 'success'}
                      icon={audioSettings.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      onClick={() => onUpdateAudioSettings({ isMuted: !audioSettings.isMuted })}
                    >
                      {audioSettings.isMuted ? 'Dibisukan' : 'Suara Aktif'}
                    </GameButton>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <GameButton size="sm" variant="secondary" onClick={() => applyAudioPreset('normal')}>
                    Preset Normal
                  </GameButton>
                  <GameButton size="sm" variant="secondary" onClick={() => applyAudioPreset('stealth')}>
                    Malam Senyap
                  </GameButton>
                  <GameButton size="sm" variant="amber" onClick={() => applyAudioPreset('action')}>
                    Full Action
                  </GameButton>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-4">
                  {(
                    [
                      ['Master Volume', 'Volume utama seluruh suara game', 'masterVolume', audioSettings.masterVolume],
                      ['SFX Tempur & UI', 'Tembakan, tebasan parang, langkah & zombie', 'sfxVolume', audioSettings.sfxVolume],
                      ['Ambien Alam', 'Hujan, angin malam, burung & api unggun', 'ambientVolume', audioSettings.ambientVolume],
                      ['Musik Latar', 'Musik tegang survival & pertarungan boss', 'musicVolume', audioSettings.musicVolume],
                    ] as const
                  ).map(([label, hint, key, val]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-white">{label}</div>
                          <div className="text-[10px] text-[#7c8a80]">{hint}</div>
                        </div>
                        <span className="text-sm font-bold text-[#fde047] tabular-nums w-12 text-right">
                          {Math.round(val * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(val * 100)}
                        onChange={(e) => onUpdateAudioSettings({ [key]: Number(e.target.value) / 100 })}
                        className="w-full accent-[#eab308]"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            {section === 'graphics' && (
              <>
                <div className="border-b border-[#243028] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#7dd3fc]">
                      Grafis Pixel, Resolusi & Kamera
                    </h2>
                    <p className="text-[11px] text-[#94a3b8]">
                      Sesuaikan ketajaman pixel-art, jarak pandang kamera hingga 285%, mode layar penuh, dan performa perangkat.
                    </p>
                  </div>
                  <GameButton
                    size="sm"
                    variant={isFullscreen ? 'success' : 'secondary'}
                    icon={<Maximize2 className="w-3.5 h-3.5" />}
                    data-testid="settings-fullscreen-toggle"
                    onClick={() => void handleToggleFullscreen()}
                  >
                    {isFullscreen ? 'Fullscreen: ON' : 'Layar Penuh (Fullscreen)'}
                  </GameButton>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#7dd3fc]">ZOOM KAMERA (62% – 285%)</span>
                    <span className="text-sm font-bold text-white tabular-nums">
                      {Math.round((controlSettings.defaultCameraZoom || 1.18) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="settings-camera-zoom"
                    min={62}
                    max={285}
                    value={Math.round((controlSettings.defaultCameraZoom || 1.18) * 100)}
                    onChange={(e) => onUpdateControlSettings({ defaultCameraZoom: Number(e.target.value) / 100 })}
                    className="w-full accent-[#38bdf8]"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: 'Luas (85%)', v: 0.85 },
                      { label: 'Normal (118%)', v: 1.18 },
                      { label: 'Dekat (165%)', v: 1.65 },
                      { label: 'Close-Up (240%)', v: 2.4 },
                    ].map((p) => (
                      <GameButton
                        key={p.label}
                        size="sm"
                        variant={Math.abs((controlSettings.defaultCameraZoom || 1.18) - p.v) < 0.08 ? 'amber' : 'secondary'}
                        onClick={() => onUpdateControlSettings({ defaultCameraZoom: p.v })}
                      >
                        {p.label}
                      </GameButton>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#1e2922] flex items-center justify-between gap-3">
                    <span className="text-[#a8a29e]">Sensitivitas Geser Kamera</span>
                    <input
                      type="range"
                      data-testid="settings-camera-sens"
                      min={50}
                      max={200}
                      value={Math.round((controlSettings.cameraSensitivity ?? 1.0) * 100)}
                      onChange={(e) => onUpdateControlSettings({ cameraSensitivity: Number(e.target.value) / 100 })}
                      className="flex-1 max-w-xs accent-[#38bdf8]"
                    />
                    <span className="w-10 text-right tabular-nums text-white font-bold">
                      {(controlSettings.cameraSensitivity ?? 1.0).toFixed(1)}x
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-2.5">
                  <div className="font-bold text-[#86efac]">RESOLUSI & BUFFER GRAFIS (DEFAULT 32-BIT)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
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
                          data-testid={`settings-res-${mode.toLowerCase()}`}
                          variant={pixelResolutionMode === mode ? 'success' : 'secondary'}
                          onClick={() => setPixelResolutionMode(mode)}
                        >
                          {meta.shortLabel}
                        </GameButton>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-2.5">
                  <div>
                    <div className="font-bold text-[#fde047]">
                      GAYA GRAFIS / ART STYLE (32-BIT DEFAULT · CHIBI · ANIME · WATERCOLOR · STYLE 3D)
                    </div>
                    <div className="text-[10px] text-[#8a948c] mt-0.5">
                      Pilih gaya visual karakter, zombie, pepohonan, dan lingkungan secara terpisah kapan saja.
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {GRAPHICS_ART_STYLES.map((style) => {
                      const active =
                        spriteStyleMode === style.id ||
                        (style.id === 'style_32bit' && spriteStyleMode === 'atlas_hd');
                      return (
                        <button
                          key={style.id}
                          type="button"
                          data-testid={`settings-artstyle-${style.id}`}
                          onClick={() => handleSelectSpriteMode(style.id)}
                          className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#13291b] border-[#22c55e] text-white shadow-[0_0_0_1px_rgba(34,197,94,0.35)]'
                              : 'bg-[#151c17] border-[#2a362e] text-[#cbd5e1] hover:border-[#4ade80]/60 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs">{style.label}</span>
                            {active && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#16a34a] text-white font-bold uppercase">
                                Aktif
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] mt-1 leading-snug">
                            {style.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-2.5">
                  <div className="font-bold text-white">KUALITAS EFEK & KABUT</div>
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
              </>
            )}

            {section === 'controls' && (
              <>
                <div className="border-b border-[#243028] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#fde047]">
                      Kontrol, Auto-Aim & Tata Letak
                    </h2>
                    <p className="text-[11px] text-[#94a3b8]">
                      Optimalkan akurasi bidikan otomatis dan sensitivitas kontrol desktop maupun layar sentuh.
                    </p>
                  </div>
                  {onOpenHudEditor && (
                    <GameButton
                      size="sm"
                      variant="amber"
                      icon={<Sliders className="w-3.5 h-3.5" />}
                      onClick={() => {
                        onClose();
                        onOpenHudEditor();
                      }}
                    >
                      Atur Posisi Tombol Mobile
                    </GameButton>
                  )}
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-white">Auto-Aim Assist</div>
                      <div className="text-[10px] text-[#7c8a80]">Membantu membidik zombie terdekat saat menembak/menebas</div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['off', 'low', 'high'] as AutoAimMode[]).map((m) => (
                        <GameButton
                          key={m}
                          size="sm"
                          data-testid={`settings-autoaim-${m}`}
                          variant={(controlSettings.autoAimMode ?? 'high') === m ? 'amber' : 'secondary'}
                          onClick={() => onUpdateControlSettings({ autoAimMode: m })}
                        >
                          {m.toUpperCase()}
                        </GameButton>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1e2922]">
                    <div>
                      <div className="font-bold text-white">Target Lock [T]</div>
                      <div className="text-[10px] text-[#7c8a80]">Kunci satu target Boss atau Zombie prioritas</div>
                    </div>
                    <GameButton
                      size="sm"
                      data-testid="settings-targetlock-toggle"
                      variant={(controlSettings.targetLockEnabled ?? true) ? 'success' : 'secondary'}
                      onClick={() =>
                        onUpdateControlSettings({
                          targetLockEnabled: !(controlSettings.targetLockEnabled ?? true),
                        })
                      }
                    >
                      {(controlSettings.targetLockEnabled ?? true) ? 'AKTIF' : 'MATI'}
                    </GameButton>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1e2922]">
                    <div>
                      <div className="font-bold text-white">Prioritas Target</div>
                      <div className="text-[10px] text-[#7c8a80]">Pilih urutan target otomatis (Terdekat / Arah Hadap / Bahaya)</div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['nearest', 'facing', 'threat'] as TargetPriorityMode[]).map((p) => (
                        <GameButton
                          key={p}
                          size="sm"
                          data-testid={`settings-priority-${p}`}
                          variant={(controlSettings.targetPriority ?? 'facing') === p ? 'primary' : 'secondary'}
                          onClick={() => onUpdateControlSettings({ targetPriority: p })}
                        >
                          {p}
                        </GameButton>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#1e2922] space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="w-36 text-[#cbd5e1]">Sensitivitas Bidik</span>
                      <input
                        type="range"
                        data-testid="settings-aim-sens"
                        min={50}
                        max={200}
                        value={Math.round((controlSettings.aimSensitivity ?? 1.0) * 100)}
                        onChange={(e) => onUpdateControlSettings({ aimSensitivity: Number(e.target.value) / 100 })}
                        className="flex-1 accent-[#eab308]"
                      />
                      <span className="w-10 text-right tabular-nums text-white font-bold">
                        {(controlSettings.aimSensitivity ?? 1.0).toFixed(1)}x
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="w-36 text-[#cbd5e1]">Sensitivitas Joystick</span>
                      <input
                        type="range"
                        min={50}
                        max={200}
                        value={Math.round((controlSettings.joystickSensitivity ?? 1.0) * 100)}
                        onChange={(e) => onUpdateControlSettings({ joystickSensitivity: Number(e.target.value) / 100 })}
                        className="flex-1 accent-[#38bdf8]"
                      />
                      <span className="w-10 text-right tabular-nums text-white font-bold">
                        {(controlSettings.joystickSensitivity ?? 1.0).toFixed(1)}x
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-2">
                  <div className="font-bold text-[#86efac]">PANDUAN TOMBOL CEPAT (KEYBOARD)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    {[
                      ['WASD / Panah', 'Bergerak'],
                      ['Shift', 'Lari Cepat (Sprint)'],
                      ['Spasi / Klik', 'Serang / Tembak'],
                      ['Q', 'Roll / Hindar (Dodge)'],
                      ['X', 'Ganti Senjata Cepat'],
                      ['E', 'Interaksi / Loot / Pintu'],
                      ['R', 'Isi Ulang Peluru (Reload)'],
                      ['1 – 6', 'Slot Cepat Hotbar'],
                      ['I / C / M', 'Tas · Crafting · Peta'],
                    ].map(([k, d]) => (
                      <div key={k} className="px-2.5 py-1.5 bg-[#0c100d] border border-[#222d26] rounded flex items-center justify-between gap-2">
                        <span className="text-[#fde047] font-bold">{k}</span>
                        <span className="text-[#94a3b8] truncate">{d}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {section === 'gameplay' && (
              <>
                <div className="border-b border-[#243028] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#4ade80]">
                      Gameplay, Raid & Panduan Survival
                    </h2>
                    <p className="text-[11px] text-[#94a3b8]">
                      Atur tempo serangan gelombang zombie, ulangi tutorial, atau kembalikan seluruh pengaturan ke default.
                    </p>
                  </div>
                  <GameButton
                    size="sm"
                    variant="danger"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    data-testid="settings-reset-all-btn"
                    onClick={() => {
                      setConfirmRequest({
                        title: 'Reset Semua Pengaturan?',
                        message:
                          'Volume audio, zoom kamera, mode grafis 32-bit default, dan sensitivitas kontrol akan dikembalikan ke standar awal.',
                        confirmLabel: 'Ya, Reset Semua',
                        variant: 'danger',
                        onConfirm: handleResetAllSettings,
                      });
                    }}
                  >
                    Reset Semua Pengaturan
                  </GameButton>
                </div>

                {resetNotice && (
                  <div
                    data-testid="settings-reset-notice"
                    className="p-3 bg-[#102418] border border-[#22c55e] rounded text-xs text-[#bbf7d0] flex items-center justify-between gap-2"
                  >
                    <span>✓ {resetNotice}</span>
                    <button
                      type="button"
                      onClick={() => setResetNotice(null)}
                      className="text-[10px] underline cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                )}

                {onSetSiegeCycleMinutes && (
                  <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-white">Interval Gelombang Raid Markas</div>
                      <div className="text-[10px] text-[#7c8a80]">
                        Waktu persiapan sebelum gelombang zombie menyerang markas utama
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {([10, 15] as const).map((mins) => (
                        <GameButton
                          key={mins}
                          size="sm"
                          variant={siegeCycleMinutes === mins ? 'amber' : 'secondary'}
                          onClick={() => onSetSiegeCycleMinutes(mins)}
                        >
                          {mins} Menit
                        </GameButton>
                      ))}
                    </div>
                  </div>
                )}

                {onPlayStoryIntro && (
                  <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Film className="w-5 h-5 text-[#f97316]" />
                      <div>
                        <div className="font-bold text-white">Prolog Sinematik AFTERFALL</div>
                        <div className="text-[10px] text-[#7c8a80]">Putar ulang kisah awal kehancuran Nusantara</div>
                      </div>
                    </div>
                    <GameButton
                      size="sm"
                      variant="amber"
                      onClick={() => {
                        setConfirmRequest({
                          title: 'Putar Ulang Prolog Cerita?',
                          message: 'Pengaturan akan ditutup dan adegan prolog sinematik AFTERFALL akan dimulai.',
                          confirmLabel: 'Putar Prolog',
                          variant: 'amber',
                          onConfirm: () => {
                            onClose();
                            onPlayStoryIntro();
                          },
                        });
                      }}
                    >
                      Putar Prolog
                    </GameButton>
                  </div>
                )}

                {tutorialProgress && (
                  <div
                    data-testid="title-settings-tutorial-section"
                    className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[#fde047] font-bold">
                        <BookOpen className="w-4 h-4" />
                        <span>
                          MODUL TUTORIAL ({tutorialProgress.completedModules.length}/{TUTORIAL_MODULES.length})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <GameButton
                          size="sm"
                          variant={tutorialProgress.contextualEnabled ? 'success' : 'secondary'}
                          onClick={() => onToggleContextualHints?.()}
                        >
                          Tips Kontekstual: {tutorialProgress.contextualEnabled ? 'ON' : 'OFF'}
                        </GameButton>
                        <GameButton
                          size="sm"
                          variant="danger"
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setConfirmRequest({
                              title: 'Reset Progres Tutorial?',
                              message: 'Semua checklist modul panduan awal akan di-reset agar dapat diikuti ulang.',
                              confirmLabel: 'Reset Tutorial',
                              variant: 'danger',
                              onConfirm: () => onResetTutorialProgress?.(),
                            });
                          }}
                        >
                          Reset
                        </GameButton>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {TUTORIAL_MODULES.map((m) => {
                        const done = tutorialProgress.completedModules.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onReplayTutorial?.(m.id);
                            }}
                            className={`px-2.5 py-2 rounded border text-[11px] text-left cursor-pointer transition-colors ${
                              done
                                ? 'bg-[#112116] border-[#265430] text-[#86efac]'
                                : 'bg-[#0c100d] border-[#252e27] text-[#cbd5e1] hover:border-[#eab308]'
                            }`}
                          >
                            <div className="font-bold truncate">
                              {done ? '✓ ' : `${m.number}. `}
                              {m.shortTitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {section === 'language' && (
              <>
                <div className="border-b border-[#243028] pb-3">
                  <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#fde047]">
                    {gameLang === 'EN' ? 'Language & Regional Preferences' : 'Bahasa & Preferensi Regional'}
                  </h2>
                  <p className="text-[11px] text-[#94a3b8]">
                    {gameLang === 'EN'
                      ? 'Choose your preferred interface language for AFTERFALL.'
                      : 'Pilih bahasa antarmuka utama untuk AFTERFALL.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="settings-lang-id"
                    onClick={() => handleSelectLanguage('ID')}
                    className={`p-4 rounded-md border text-left transition-colors cursor-pointer space-y-1.5 ${
                      gameLang === 'ID'
                        ? 'bg-[#1a261d] border-[#4ade80] text-white'
                        : 'bg-[#111714] border-[#26322a] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">Bahasa Indonesia (ID)</span>
                      {gameLang === 'ID' && (
                        <span className="px-2 py-0.5 rounded bg-[#15803d] text-[10px] font-bold text-white">
                          AKTIF
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#94a3b8]">
                      Bahasa bawaan Nusantara lengkap dengan istilah lokal Wanasurya, Puskesmas, dan logistik markas.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="settings-lang-en"
                    onClick={() => handleSelectLanguage('EN')}
                    className={`p-4 rounded-md border text-left transition-colors cursor-pointer space-y-1.5 ${
                      gameLang === 'EN'
                        ? 'bg-[#1a261d] border-[#4ade80] text-white'
                        : 'bg-[#111714] border-[#26322a] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">English (EN)</span>
                      {gameLang === 'EN' && (
                        <span className="px-2 py-0.5 rounded bg-[#15803d] text-[10px] font-bold text-white">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#94a3b8]">
                      International English survival terminology for menus, HUD indicators, and combat actions.
                    </p>
                  </button>
                </div>
              </>
            )}

            {section === 'account' && (
              <>
                <div className="border-b border-[#243028] pb-3">
                  <h2 className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                    Akun Penyintas, Cloud Sync & Tentang
                  </h2>
                  <p className="text-[11px] text-[#94a3b8]">
                    Kelola profil penyintas, status sinkronisasi awan, kebijakan privasi, dan informasi game.
                  </p>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-base font-bold text-white truncate">
                      {characterName} <span className="text-[#fde047] text-xs">· {profession}</span>
                    </div>
                    {isAuthenticated && <div className="text-[11px] text-[#94a3b8] truncate">{userEmail}</div>}
                    <div
                      data-testid="settings-cloud-sync-badge"
                      className={`inline-flex items-center gap-1.5 text-[11px] ${
                        cloudSyncState === 'synced'
                          ? 'text-[#4ade80]'
                          : cloudSyncState === 'syncing'
                          ? 'text-[#fde047]'
                          : 'text-[#949e95]'
                      }`}
                    >
                      {cloudSyncState === 'synced' ? (
                        <>
                          <Cloud className="w-3.5 h-3.5 shrink-0" />
                          <span>AFTERFALL Cloud Tersinkronisasi</span>
                        </>
                      ) : cloudSyncState === 'syncing' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>Menyinkronkan Cloud Save...</span>
                        </>
                      ) : cloudSyncState === 'local_fallback' ? (
                        <>
                          <CloudOff className="w-3.5 h-3.5 shrink-0 text-[#f59e0b]" />
                          <span className="text-[#fbbf24]">Mode Penyimpanan Lokal</span>
                        </>
                      ) : (
                        <>
                          <Cloud className="w-3.5 h-3.5 shrink-0 opacity-70" />
                          <span>Sesi Lokal</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onEditCharacter && (
                      <GameButton
                        size="sm"
                        variant="amber"
                        onClick={() => {
                          onClose();
                          onEditCharacter();
                        }}
                      >
                        Edit Karakter
                      </GameButton>
                    )}
                    {isAuthenticated && onLogout && (
                      <GameButton
                        size="sm"
                        variant="danger"
                        data-testid="settings-logout-btn"
                        onClick={() => {
                          setConfirmRequest({
                            title: 'Keluar dari Akun?',
                            message: `Sesi akun ${userEmail || characterName} akan diakhiri pada perangkat ini.`,
                            confirmLabel: 'Logout Akun',
                            variant: 'danger',
                            onConfirm: () => {
                              onClose();
                              onLogout();
                            },
                          });
                        }}
                      >
                        Logout
                      </GameButton>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-[#111714] border border-[#26322a] rounded-md space-y-3">
                  <div className="flex items-center gap-2 text-[#ebe6dc] font-bold">
                    <Shield className="w-4 h-4 text-[#dc2626]" />
                    <span>TENTANG AFTERFALL</span>
                  </div>
                  <p className="text-[#cbd5e1] leading-relaxed">
                    <strong className="text-white">AFTERFALL</strong> adalah game 2D Isometric Pixel-Art Zombie Survival berlatar Nusantara dengan dunia terbuka luas, 30 Level Kampanye 5 Chapter, markas yang dapat di-upgrade, crafting, kendaraan, serta mode Co-op Squad real-time hingga 4 penyintas.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 bg-[#0c100d] border border-[#222d26] rounded">
                      <div className="text-[#7c8a80] text-[10px]">Versi</div>
                      <div className="text-white font-bold">AFTERFALL v3.2</div>
                    </div>
                    <div className="p-2 bg-[#0c100d] border border-[#222d26] rounded">
                      <div className="text-[#7c8a80] text-[10px]">Domain Resmi</div>
                      <div className="text-[#4ade80] font-bold">afterfall.my.id</div>
                    </div>
                    <div className="p-2 bg-[#0c100d] border border-[#222d26] rounded">
                      <div className="text-[#7c8a80] text-[10px]">Legal</div>
                      <div className="flex items-center gap-2">
                        <a href="/privacy" target="_blank" rel="noreferrer" className="text-[#38bdf8] hover:underline">
                          Privacy
                        </a>
                        <span>·</span>
                        <a href="/terms" target="_blank" rel="noreferrer" className="text-[#38bdf8] hover:underline">
                          Terms
                        </a>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#7c8a80]">
                    <Info className="w-3.5 h-3.5" />
                    <span>Semua progres dunia, koin KPN, karakter & kampanye disimpan aman di perangkat & cloud akunmu.</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};
