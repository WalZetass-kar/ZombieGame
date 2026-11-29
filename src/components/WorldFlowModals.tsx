import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Dices,
  Flame,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CharacterAccessoryStyle,
  CharacterAppearance,
  CharacterBackpackStyle,
  CharacterFaceStyle,
  CharacterHairStyle,
  CharacterJacketStyle,
  CharacterPantsStyle,
  CharacterShoesStyle,
  CharacterTopStyle,
  CompassDirection8,
  GameModeType,
  WorldConfiguration,
  WorldDayLengthMinutes,
  WorldDifficultyLevel,
  WorldLootFrequencyOption,
  WorldPopulationOption,
  WorldSaveSlotMeta,
  WorldSizeOption,
} from '../game/types';
import { CHARACTER_PRESET_SKINS } from '../game/worldEnvironment';
import {
  getWorldSizeBounds,
  validateWorldConfiguration,
} from '../game/worldSaveManager';
import { PixelCharacterPreview } from './PixelCharacterPreview';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton, GameModal } from './ui/GameUI';
import { soundEngine } from '../game/sound';

const COMPASS_ORDER: CompassDirection8[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

const HAIR_STYLES: CharacterHairStyle[] = [
  'Pendek Rapi',
  'Cepak Taktis',
  'Ikal Tropis',
  'Kuncir Lapangan',
  'Gondrong Liar',
  'Mohawk',
];
const FACE_STYLES: CharacterFaceStyle[] = ['Tegas', 'Berewok', 'Bekas Luka', 'Ramah', 'Tenang'];
const TOP_STYLES: CharacterTopStyle[] = ['Kaos Lapangan', 'Kemeja Flanel', 'Tank Top', 'Seragam Medis'];
const JACKET_STYLES: CharacterJacketStyle[] = [
  'Tanpa Jaket',
  'Jaket Denim',
  'Jaket Parka',
  'Rompi Utilitas',
  'Jaket Kulit',
];
const PANTS_STYLES: CharacterPantsStyle[] = [
  'Celana Kargo',
  'Jeans Sobek',
  'Celana Taktis',
  'Celana Lapangan',
];
const SHOES_STYLES: CharacterShoesStyle[] = ['Boots Tempur', 'Sneakers', 'Sepatu Kerja'];
const BACKPACK_STYLES: CharacterBackpackStyle[] = [
  'Tanpa Tas',
  'Tas Harian',
  'Ransel Taktis',
  'Tas Medis',
];
const ACCESSORY_STYLES: CharacterAccessoryStyle[] = [
  'Tanpa Aksesori',
  'Topi Rimba',
  'Masker Medis',
  'Slayer Merah',
  'Kacamata Taktis',
  'Topeng Gas',
];

const SKIN_SWATCHES = ['#f1c27d', '#d99b66', '#c68642', '#a66b3a', '#8d5524', '#6b3e1b'];
const HAIR_SWATCHES = ['#18181b', '#292524', '#451a03', '#78350f', '#991b1b', '#64748b'];
const SHIRT_SWATCHES = ['#8c2d23', '#0f766e', '#365314', '#1d4ed8', '#92400e', '#3f3f46', '#7c2d12'];
const PANTS_SWATCHES = ['#252d36', '#1f2937', '#1c2419', '#2c3a4b', '#3f352c', '#18181b'];

const PROFESSIONS = [
  { name: 'Mekanik Bengkel', bonus: 'Mechanics +2 · Melee +1' },
  { name: 'Perawat Puskesmas', bonus: 'First Aid +3 · Extra Meds' },
  { name: 'Petani Desa', bonus: 'Farming +3 · Survival +2' },
  { name: 'Aparat Keamanan', bonus: 'Firearms +2 · Fitness +2' },
  { name: 'Tukang Kayu', bonus: 'Carpentry +3 · Strength +2' },
];

function formatPlaytime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs}j ${mins}m`;
  if (mins > 0) return `${mins}m ${s % 60}d`;
  return `${s}d`;
}

function formatLastPlayed(ts: number): string {
  if (!ts) return 'Baru dibuat';
  const d = new Date(ts);
  return `${d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

/** Crisp pixel-art SVG thumbnail representing each saved world's biome & seed */
const WorldPreviewThumbnail: React.FC<{ theme: WorldSaveSlotMeta['thumbnailTheme']; seed: number }> = ({
  theme,
  seed,
}) => {
  const sky =
    theme === 'horde'
      ? '#2a1010'
      : theme === 'riverside'
      ? '#122229'
      : theme === 'forest'
      ? '#111f16'
      : '#161b18';
  const ground =
    theme === 'horde'
      ? '#3a221d'
      : theme === 'riverside'
      ? '#2d4724'
      : theme === 'forest'
      ? '#1f361a'
      : '#2c3d23';
  const accent =
    theme === 'horde'
      ? '#ef4444'
      : theme === 'riverside'
      ? '#38bdf8'
      : theme === 'forest'
      ? '#22c55e'
      : '#f59e0b';
  const shift = Math.abs(seed) % 12;

  return (
    <svg
      viewBox="0 0 88 56"
      className="w-[88px] h-[56px] shrink-0 rounded border border-[#2a362d] bg-[#0b0e0c]"
      style={{ imageRendering: 'pixelated' }}
    >
      <rect width="88" height="30" fill={sky} />
      <rect y="28" width="88" height="28" fill={ground} />
      {theme === 'riverside' && <rect x="52" y="28" width="18" height="28" fill="#0e7490" />}
      {/* Isometric building silhouette */}
      <rect x={14 + (shift % 6)} y="18" width="24" height="16" fill="#57534e" />
      <rect x={12 + (shift % 6)} y="15" width="28" height="4" fill={accent} />
      <rect x={18 + (shift % 6)} y="23" width="5" height="5" fill="#fde047" />
      <rect x={28 + (shift % 6)} y="24" width="6" height="10" fill="#1c1917" />
      {/* Trees */}
      <rect x="6" y="26" width="3" height="10" fill="#5c3a21" />
      <rect x="2" y="19" width="11" height="8" fill="#22543d" />
      <rect x="74" y="25" width="3" height="10" fill="#5c3a21" />
      <rect x="70" y="18" width="11" height="8" fill="#166534" />
      {/* Road stripe */}
      <rect y="44" width="88" height="7" fill="#27272a" />
      <rect x="10" y="47" width="10" height="1.5" fill="#eab308" />
      <rect x="36" y="47" width="10" height="1.5" fill="#eab308" />
      <rect x="64" y="47" width="10" height="1.5" fill="#eab308" />
    </svg>
  );
};

// ============================================================================
// 1. GAME MODE SELECTION SCREEN
// ============================================================================
export const GameModeSelectScreen: React.FC<{
  onSelectMode: (mode: GameModeType) => void;
  onOpenCampaignLevels?: () => void;
  unlockedCampaignLevel?: number;
  onOpenMultiplayer: () => void;
  onBack: () => void;
}> = ({ onSelectMode, onOpenCampaignLevels, unlockedCampaignLevel = 1, onOpenMultiplayer, onBack }) => {
  const modes = [
    {
      id: 'survival' as const,
      title: 'Survival Mode',
      badge: 'MODE UTAMA',
      accent: 'border-[#22c55e]/60 hover:border-[#4ade80]',
      badgeColor: 'text-[#86efac] bg-[#102917] border-[#22c55e]/50',
      icon: <Compass className="w-5 h-5 text-[#4ade80]" />,
      summary: 'Jelajahi dunia terbuka tanpa batas, kumpulkan resource, bangun markas, upgrade rumah, crafting & bertahan dari serangan berkala.',
      bullets: ['Open-world 7 region + chunk seed', 'Base building, upgrade & farming', 'Event dunia acak & cuaca dinamis'],
    },
    {
      id: 'story' as const,
      title: 'Story Mode',
      badge: 'CHAPTER & MISI',
      accent: 'border-[#eab308]/60 hover:border-[#fde047]',
      badgeColor: 'text-[#fde047] bg-[#2a210a] border-[#eab308]/50',
      icon: <BookOpen className="w-5 h-5 text-[#fde047]" />,
      summary: 'Ikuti alur cerita jatuhnya peradaban, selamatkan penyintas NPC, selesaikan misi utama & hadapi Boss Kolosal hingga evakuasi.',
      bullets: ['Prolog cerita & dialog penyintas', 'Misi utama, sampingan & harian', 'Lokasi khusus & Boss multi-fase'],
    },
    {
      id: 'horde' as const,
      title: 'Horde Mode',
      badge: 'WAVE DEFENSE',
      accent: 'border-[#ef4444]/60 hover:border-[#f87171]',
      badgeColor: 'text-[#fca5a5] bg-[#2c1111] border-[#ef4444]/50',
      icon: <Flame className="w-5 h-5 text-[#f87171]" />,
      summary: 'Bertahan dari gelombang serangan zombie bertingkat (Stage Lv.1–5+) dengan resource terbatas, skor survival & hadiah progres.',
      bullets: ['Gelombang zombie makin kuat', 'Pertahanan markas & turret', 'Skor, waktu bertahan & reward'],
    },
  ];

  return (
    <div
      data-testid="screen-game-mode"
      className="relative z-10 w-[calc(100%-0.75rem)] max-w-4xl mx-auto my-auto bg-[#101412]/96 border border-[#2c372f] rounded-md p-3 sm:p-5 text-[#e7e5df] pointer-events-auto max-h-[95dvh] flex flex-col overflow-hidden shadow-2xl"
    >
      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#242e27] shrink-0">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#86efac]">
            STEP 1 · PLAY
          </div>
          <h2 className="text-xl sm:text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
            Pilih Mode Permainan
          </h2>
        </div>
        <GameButton
          variant="secondary"
          size="sm"
          icon={<ChevronLeft className="w-4 h-4" />}
          data-testid="gamemode-back-btn"
          onClick={onBack}
        >
          Main Menu
        </GameButton>
      </div>

      {onOpenCampaignLevels && (
        <button
          type="button"
          data-testid="mode-card-campaign-levels"
          onClick={() => {
            soundEngine.playButtonClick();
            onOpenCampaignLevels();
          }}
          className="w-full mb-2 sm:mb-3 text-left p-2.5 sm:p-3.5 bg-gradient-to-r from-[#221909] via-[#171c15] to-[#141a16] border-2 border-[#eab308]/80 hover:border-[#fde047] rounded-md transition-all cursor-pointer flex items-center justify-between gap-2 shadow-lg shrink-0"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base sm:text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wide text-[#fde047] truncate inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4 shrink-0" />
                <span>Kampanye 30 Level</span>
              </span>
              <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase rounded border text-[#fde047] bg-[#362608] border-[#eab308]/70">
                LV.1–{unlockedCampaignLevel}/30
              </span>
            </div>
            <p className="hidden sm:block text-[11px] font-mono text-[#d6d3cd] line-clamp-1">
              Pertahankan Markas dari horde, kalahkan Boss Zombie & kumpulkan Koin KPN.
            </p>
          </div>
          <div className="flex items-center gap-1 text-xs font-mono font-bold text-[#fde047] shrink-0">
            <span>Pilih</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1 min-h-0">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid={`mode-card-${m.id}`}
            onClick={() => {
              soundEngine.playButtonClick();
              onSelectMode(m.id);
            }}
            className={`text-left p-2.5 sm:p-3.5 bg-[#141a16] border rounded-md transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${m.accent}`}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {m.icon}
                  <span className="text-sm sm:text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wide text-white truncate">
                    {m.title}
                  </span>
                </div>
                <span className={`hidden sm:inline px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase rounded border shrink-0 ${m.badgeColor}`}>
                  {m.badge}
                </span>
              </div>
              <p className="text-[10px] sm:text-xs font-mono text-[#c5cac6] leading-snug line-clamp-2">{m.summary}</p>
              <ul className="hidden md:block space-y-0.5 text-[10px] font-mono text-[#8e9890]">
                {m.bullets.map((b) => (
                  <li key={b}>• {b}</li>
                ))}
              </ul>
            </div>
            <div className="flex items-center justify-end text-[10px] sm:text-xs font-mono font-bold text-[#fde047]">
              <span>Pilih</span>
              <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </div>
          </button>
        ))}

        {/* D. Multiplayer Co-op Card (Live WebSocket Room System!) */}
        <button
          type="button"
          data-testid="mode-card-multiplayer"
          onClick={() => {
            soundEngine.playButtonClick();
            onOpenMultiplayer();
          }}
          className="text-left p-4 bg-[#141a16] border border-[#38bdf8]/60 hover:border-[#7dd3fc] rounded-md transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#38bdf8]" />
                <span className="text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wide text-white">
                  Multiplayer Co-op
                </span>
              </div>
              <span className="px-2 py-0.5 text-[9px] font-mono font-bold uppercase rounded border text-[#7dd3fc] bg-[#0e2230] border-[#38bdf8]/50">
                CO-OP LIVE
              </span>
            </div>
            <p className="text-xs font-mono text-[#c5cac6] leading-relaxed">
              Bertahan hidup bersama teman secara real-time. Buat atau gabung room publik/privat dengan kode undangan 4 karakter.
            </p>
            <ul className="space-y-1 text-[11px] font-mono text-[#8e9890]">
              <li>• Create Room & Join Room (Public / Private)</li>
              <li>• Invite Friends via Kode Room 4-huruf</li>
              <li>• Shared Storage, Tactical Ping & Revive</li>
            </ul>
          </div>
          <div className="flex items-center justify-end text-xs font-mono font-bold text-[#38bdf8]">
            <span>Buka Lobby Multiplayer</span>
            <ChevronRight className="w-4 h-4 ml-1" />
          </div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 2. WORLD SELECTION SCREEN (MULTI-WORLD SAVE SLOTS)
// ============================================================================
export const WorldSelectionScreen: React.FC<{
  selectedMode: GameModeType;
  worlds: WorldSaveSlotMeta[];
  loadError: string | null;
  onCreateNewWorld: () => void;
  onSelectWorld: (worldId: string) => void;
  onDeleteWorld: (worldId: string) => void;
  onBack: () => void;
}> = ({
  selectedMode,
  worlds,
  loadError,
  onCreateNewWorld,
  onSelectWorld,
  onDeleteWorld,
  onBack,
}) => {
  const [filterMode, setFilterMode] = useState<'selected' | 'all'>('all');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  const visibleWorlds =
    filterMode === 'all' ? worlds : worlds.filter((w) => w.gameMode === selectedMode);
  const latestValidWorld = visibleWorlds.find((w) => !w.corrupted) || worlds.find((w) => !w.corrupted) || null;

  const modeLabel =
    selectedMode === 'story' ? 'Story Mode' : selectedMode === 'horde' ? 'Horde Mode' : 'Survival Mode';

  return (
    <div
      data-testid="screen-world-select"
      className="relative z-10 w-[calc(100%-0.75rem)] max-w-4xl mx-auto my-auto bg-[#101412]/96 border border-[#2c372f] rounded-md p-3 sm:p-5 text-[#e7e5df] pointer-events-auto max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#242e27]">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#fde047]">
            STEP 2 · WORLD SELECTION · {modeLabel.toUpperCase()}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
            Pilih atau Buat Dunia
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <GameButton
            variant="secondary"
            size="sm"
            icon={<ChevronLeft className="w-4 h-4" />}
            data-testid="ws-back-btn"
            onClick={onBack}
          >
            Back
          </GameButton>
          {latestValidWorld && (
            <GameButton
              variant="success"
              size="sm"
              icon={<Play className="w-3.5 h-3.5" />}
              data-testid="ws-continue-latest-btn"
              onClick={() => {
                setConfirmRequest({
                  title: `Lanjutkan ${latestValidWorld.worldName}?`,
                  message: `Muat dunia terakhir dan masuk kembali ke sesi bertahan hidup.`,
                  details: [
                    `Mode: ${latestValidWorld.gameMode} · Kesulitan: ${latestValidWorld.difficulty}`,
                    `Hari ke-${latestValidWorld.currentDay} · Penyintas: ${latestValidWorld.characterName}`,
                  ],
                  confirmLabel: 'Masuk Dunia',
                  variant: 'primary',
                  onConfirm: () => onSelectWorld(latestValidWorld.worldId),
                });
              }}
            >
              Continue World
            </GameButton>
          )}
          <GameButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            data-testid="ws-create-new-world-btn"
            onClick={onCreateNewWorld}
          >
            Create New World
          </GameButton>
        </div>
      </div>

      {loadError && (
        <div
          data-testid="ws-load-error"
          className="px-3 py-2 bg-[#3b1212] border border-[#ef4444]/70 rounded text-xs font-mono text-[#fecaca] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#ef4444]" />
          <span>{loadError}</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs font-mono">
        <span className="text-[#949e95]">
          Total Dunia Tersimpan: <strong className="text-white">{visibleWorlds.length}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-2.5 py-1 rounded border cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#1b291f] border-[#4ade80] text-[#bbf7d0] font-bold'
                : 'bg-[#121714] border-[#263028] text-[#949e95]'
            }`}
          >
            Semua Mode ({worlds.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('selected')}
            className={`px-2.5 py-1 rounded border cursor-pointer ${
              filterMode === 'selected'
                ? 'bg-[#1b291f] border-[#4ade80] text-[#bbf7d0] font-bold'
                : 'bg-[#121714] border-[#263028] text-[#949e95]'
            }`}
          >
            {modeLabel} ({worlds.filter((w) => w.gameMode === selectedMode).length})
          </button>
        </div>
      </div>

      {visibleWorlds.length === 0 ? (
        <div
          data-testid="ws-empty-state"
          className="p-8 bg-[#131815] border border-dashed border-[#2d3b31] rounded text-center space-y-3 font-mono"
        >
          <div className="text-sm font-bold text-white">Belum ada dunia tersimpan di slot ini.</div>
          <p className="text-xs text-[#8a948c] max-w-md mx-auto">
            Buat dunia baru dengan konfigurasi difficulty, ukuran map, seed prosedural, populasi zombie, dan aturan survival sesuai keinginanmu.
          </p>
          <GameButton
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={onCreateNewWorld}
          >
            Create New World ({modeLabel})
          </GameButton>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[52dvh] overflow-y-auto pr-1">
          {visibleWorlds.map((slot) => (
            <div
              key={slot.worldId}
              data-testid={`world-slot-card-${slot.worldId}`}
              className={`p-3 rounded border transition-colors ${
                slot.corrupted
                  ? 'bg-[#211212] border-[#7f1d1d]'
                  : 'bg-[#141a16] border-[#28332a] hover:border-[#4ade80]/70'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <WorldPreviewThumbnail theme={slot.thumbnailTheme} seed={slot.worldSeed} />
                  <div className="min-w-0 font-mono space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">{slot.worldName}</span>
                      <span className="px-1.5 py-0.5 text-[9px] uppercase rounded bg-[#18221c] border border-[#2f4234] text-[#86efac]">
                        {slot.gameMode}
                      </span>
                      <span className="px-1.5 py-0.5 text-[9px] uppercase rounded bg-[#261a10] border border-[#78350f] text-[#fde047]">
                        {slot.difficulty}
                      </span>
                      <span className="px-1.5 py-0.5 text-[9px] uppercase rounded bg-[#151c24] border border-[#2c3b4d] text-[#7dd3fc]">
                        {slot.worldSize}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#c5cac6] flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Day {slot.currentDay}</span>
                      <span>Lv.{slot.playerLevel} {slot.characterName}</span>
                      <span>Base Lv.{slot.markasLevel} ({slot.markasTier})</span>
                      <span>Seed #{slot.worldSeed}</span>
                    </div>
                    <div className="text-[10px] text-[#8a948c] flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Playtime: {formatPlaytime(slot.totalPlaytimeSeconds)}</span>
                      <span>Last Played: {formatLastPlayed(slot.lastPlayedAt)}</span>
                      <span>Kills: {slot.zombieKills}</span>
                    </div>
                    {slot.corrupted && (
                      <div className="text-[10px] text-[#fca5a5] flex items-center gap-1 font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Save Rusak: {slot.corruptionReason}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <GameButton
                    variant="success"
                    size="sm"
                    icon={<Play className="w-3.5 h-3.5" />}
                    disabled={Boolean(slot.corrupted)}
                    data-testid={`ws-load-${slot.worldId}`}
                    onClick={() => {
                      setConfirmRequest({
                        title: `Muat Dunia ${slot.worldName}?`,
                        message: `Masuk ke dunia tersimpan pada Hari ke-${slot.currentDay}.`,
                        details: [
                          `Mode: ${slot.gameMode} · Kesulitan: ${slot.difficulty}`,
                          `Base Lv.${slot.markasLevel} (${slot.markasTier}) · Seed #${slot.worldSeed}`,
                        ],
                        confirmLabel: 'Mainkan Dunia',
                        variant: 'primary',
                        onConfirm: () => onSelectWorld(slot.worldId),
                      });
                    }}
                  >
                    Play
                  </GameButton>
                  <GameButton
                    variant="danger"
                    size="sm"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    data-testid={`ws-delete-${slot.worldId}`}
                    onClick={() => {
                      setConfirmRequest({
                        title: `Hapus Permanen ${slot.worldName}?`,
                        message: `Semua bangunan markas, item, dan progres pada dunia ini akan hilang permanen.`,
                        details: [
                          `Hari ke-${slot.currentDay} · Kills: ${slot.zombieKills}`,
                          `Tindakan ini tidak dapat dibatalkan.`,
                        ],
                        confirmLabel: 'Hapus Permanen',
                        variant: 'danger',
                        onConfirm: () => onDeleteWorld(slot.worldId),
                      });
                    }}
                  >
                    Delete
                  </GameButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};

// ============================================================================
// 3. WORLD CONFIGURATION SCREEN
// ============================================================================
export const WorldConfigScreen: React.FC<{
  config: WorldConfiguration;
  onChange: (next: WorldConfiguration) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ config, onChange, onNext, onBack }) => {
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [mobileSection, setMobileSection] = useState<'basic' | 'advanced'>('basic');

  const update = (patch: Partial<WorldConfiguration>) => {
    const next = { ...config, ...patch };
    onChange(next);
    if (validationErrors.length > 0) setValidationErrors([]);
  };

  const handleContinue = () => {
    const res = validateWorldConfiguration(config);
    if (!res.valid) {
      setValidationErrors(res.errors);
      return;
    }
    onChange(res.sanitized);
    soundEngine.playButtonClick();
    onNext();
  };

  const sizeInfo = getWorldSizeBounds(config.worldSize);

  return (
    <div
      data-testid="screen-world-config"
      className="relative z-10 w-[calc(100%-0.75rem)] max-w-4xl mx-auto my-auto bg-[#101412]/96 border border-[#2c372f] rounded-md p-3 sm:p-5 text-[#e7e5df] pointer-events-auto max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl space-y-2.5 sm:space-y-3 font-mono text-xs"
    >
      <div className="flex items-center justify-between pb-2 border-b border-[#242e27] shrink-0">
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#fde047]">
            STEP 3 · WORLD CONFIGURATION · {config.gameMode.toUpperCase()}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
            Konfigurasi Dunia Baru
          </h2>
        </div>
        <GameButton
          variant="secondary"
          size="sm"
          icon={<ChevronLeft className="w-4 h-4" />}
          data-testid="wc-back-btn"
          onClick={onBack}
        >
          Back
        </GameButton>
      </div>

      {validationErrors.length > 0 && (
        <div
          data-testid="wc-validation-error"
          className="px-3 py-1.5 bg-[#3b1212] border border-[#ef4444]/70 rounded text-[#fecaca] shrink-0"
        >
          {validationErrors.join(' ')}
        </div>
      )}

      {/* Mobile Section Tabs so WorldConfig fits in 1 screen with zero vertical scrolling */}
      <div className="grid grid-cols-2 gap-1.5 md:hidden shrink-0">
        <button
          type="button"
          onClick={() => setMobileSection('basic')}
          className={`py-1.5 rounded border text-[11px] font-bold ${
            mobileSection === 'basic'
              ? 'bg-[#1a2c20] border-[#4ade80] text-white'
              : 'bg-[#0d110e] border-[#252e27] text-[#949e95]'
          }`}
        >
          1. Dasar & Kesulitan
        </button>
        <button
          type="button"
          onClick={() => setMobileSection('advanced')}
          className={`py-1.5 rounded border text-[11px] font-bold ${
            mobileSection === 'advanced'
              ? 'bg-[#1a2c20] border-[#4ade80] text-white'
              : 'bg-[#0d110e] border-[#252e27] text-[#949e95]'
          }`}
        >
          2. Populasi & Aturan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5 flex-1 min-h-0 overflow-hidden">
        {/* Left column: Name, Difficulty, World Size, Seed */}
        <div className={`${mobileSection === 'basic' ? 'flex' : 'hidden'} md:flex flex-col justify-between space-y-2.5 p-2.5 sm:p-3 bg-[#141a16] border border-[#263129] rounded`}>
          <div>
            <label className="block text-[#fde047] font-bold uppercase mb-1">World Name</label>
            <input
              type="text"
              data-testid="wc-world-name-input"
              value={config.worldName}
              onChange={(e) => update({ worldName: e.target.value })}
              placeholder="Contoh: Wanasurya Alpha"
              className="w-full h-9 px-2.5 bg-[#0c100e] border border-[#2e3a31] rounded text-white focus:outline-none focus:border-[#4ade80]"
            />
          </div>

          <div>
            <div className="text-[#fca5a5] font-bold uppercase mb-1">Difficulty</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'Easy', desc: 'Damage 0.7x · Hemat vitals' },
                  { id: 'Normal', desc: 'Seimbang · Standar AFTERFALL' },
                  { id: 'Hard', desc: 'Damage 1.3x · Drop berat' },
                  { id: 'Nightmare', desc: 'Damage 1.65x · Permadeath' },
                ] as Array<{ id: WorldDifficultyLevel; desc: string }>
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  data-testid={`wc-diff-${d.id.toLowerCase()}`}
                  onClick={() =>
                    update({
                      difficulty: d.id,
                      permadeath: d.id === 'Nightmare' ? true : config.permadeath,
                    })
                  }
                  className={`p-2 rounded border text-left cursor-pointer ${
                    config.difficulty === d.id
                      ? 'bg-[#7f1d1d]/55 border-[#ef4444] text-white'
                      : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e] hover:text-white'
                  }`}
                >
                  <div className="font-bold">{d.id}</div>
                  <div className="text-[10px] opacity-80">{d.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[#7dd3fc] font-bold uppercase">World Size (Chunk Streamed)</span>
              <span className="text-[10px] text-[#949e95]">
                {sizeInfo.chunksSpan}×{sizeInfo.chunksSpan} Chunks (±{sizeInfo.max}m)
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['Small', 'Medium', 'Large'] as WorldSizeOption[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  data-testid={`wc-size-${sz.toLowerCase()}`}
                  onClick={() => update({ worldSize: sz })}
                  className={`py-2 px-2 rounded border text-center cursor-pointer ${
                    config.worldSize === sz
                      ? 'bg-[#122633] border-[#38bdf8] text-[#bae6fd] font-bold'
                      : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <div className="text-[10px] text-[#8a948c] mt-1">
              Hanya 5×5 chunk aktif yang dimuat sekaligus agar performa selalu stabil.
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[#86efac] font-bold uppercase">World Seed</span>
              <button
                type="button"
                data-testid="wc-random-seed-btn"
                onClick={() =>
                  update({ worldSeedInput: String(Math.floor(100000 + Math.random() * 899999)) })
                }
                className="flex items-center gap-1 text-[10px] text-[#fde047] hover:underline cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" /> Random Seed
              </button>
            </div>
            <input
              type="text"
              data-testid="wc-seed-input"
              value={config.worldSeedInput}
              onChange={(e) => update({ worldSeedInput: e.target.value })}
              placeholder="20260717 atau teks kustom"
              className="w-full h-9 px-2.5 bg-[#0c100e] border border-[#2e3a31] rounded text-white focus:outline-none focus:border-[#4ade80]"
            />
          </div>
        </div>

        {/* Right column: Population, Loot, Day Length, Additional Rules */}
        <div className={`${mobileSection === 'advanced' ? 'flex' : 'hidden'} md:flex flex-col justify-between space-y-2.5 p-2.5 sm:p-3 bg-[#141a16] border border-[#263129] rounded min-h-0`}>
          <div className="space-y-2 overflow-y-auto md:overflow-visible pr-0.5">
            <div>
              <div className="text-[#e7e5df] font-bold uppercase mb-1">Zombie Population</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Low', 'Normal', 'High'] as WorldPopulationOption[]).map((pop) => (
                  <button
                    key={pop}
                    type="button"
                    data-testid={`wc-pop-${pop.toLowerCase()}`}
                    onClick={() => update({ zombiePopulation: pop })}
                    className={`py-1.5 rounded border cursor-pointer ${
                      config.zombiePopulation === pop
                        ? 'bg-[#2c1515] border-[#f87171] text-[#fecaca] font-bold'
                        : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
                    }`}
                  >
                    {pop}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-[#8a948c] mt-0.5">
                Low (0.65×), Normal (1.0×), High (1.5×) jumlah zombie awal & roaming.
              </div>
            </div>

            <div>
              <div className="text-[#e7e5df] font-bold uppercase mb-1">Loot Frequency</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Rare', 'Normal', 'Abundant'] as WorldLootFrequencyOption[]).map((lf) => (
                  <button
                    key={lf}
                    type="button"
                    data-testid={`wc-loot-${lf.toLowerCase()}`}
                    onClick={() => update({ lootFrequency: lf })}
                    className={`py-1.5 rounded border cursor-pointer ${
                      config.lootFrequency === lf
                        ? 'bg-[#2a210a] border-[#eab308] text-[#fef08a] font-bold'
                        : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
                    }`}
                  >
                    {lf}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-[#8a948c] mt-0.5">
                Memengaruhi jumlah item di dalam kontainer bangunan & peti chunk.
              </div>
            </div>

            <div>
              <div className="text-[#e7e5df] font-bold uppercase mb-1">Day Length (Siklus 24 Jam Game)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([15, 30, 45] as WorldDayLengthMinutes[]).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    data-testid={`wc-day-${mins}`}
                    onClick={() => update({ dayLengthMinutes: mins })}
                    className={`py-1.5 rounded border cursor-pointer ${
                      config.dayLengthMinutes === mins
                        ? 'bg-[#12261b] border-[#4ade80] text-[#bbf7d0] font-bold'
                        : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
                    }`}
                  >
                    {mins} Min
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 space-y-1.5">
              <div className="text-[#e7e5df] font-bold uppercase">Additional Rules</div>
              {(
                [
                  {
                    key: 'permadeath',
                    label: 'Permadeath',
                    desc: 'Kematian mengakhiri run secara permanen',
                    testId: 'wc-rule-permadeath',
                  },
                  {
                    key: 'zombieRespawn',
                    label: 'Zombie Respawn',
                    desc: 'Zombie baru bermigrasi saat pergantian hari',
                    testId: 'wc-rule-zombie-respawn',
                  },
                  {
                    key: 'resourceRespawn',
                    label: 'Resource Respawn',
                    desc: 'Pohon & batu tumbuh kembali setelah 2 hari',
                    testId: 'wc-rule-resource-respawn',
                  },
                  {
                    key: 'baseDamage',
                    label: 'Base Damage',
                    desc: 'Zombie dapat merusak dinding & struktur markas',
                    testId: 'wc-rule-base-damage',
                  },
                ] as const
              ).map((r) => {
                const active = Boolean(config[r.key]);
                return (
                  <button
                    key={r.key}
                    type="button"
                    data-testid={r.testId}
                    onClick={() => update({ [r.key]: !active })}
                    className="w-full px-2.5 py-1.5 bg-[#0d110e] border border-[#252e27] rounded flex items-center justify-between gap-2 text-left cursor-pointer hover:border-[#3c4d40]"
                  >
                    <div className="min-w-0">
                      <div className="text-white font-bold">{r.label}</div>
                      <div className="text-[10px] text-[#8a948c] truncate">{r.desc}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        active ? 'bg-[#14532d] text-[#86efac]' : 'bg-[#27272a] text-[#a1a1aa]'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-[#232c25] flex items-center gap-2 shrink-0">
        <GameButton variant="secondary" onClick={onBack}>
          Back
        </GameButton>
        <GameButton
          variant="primary"
          fullWidth
          data-testid="wc-next-character-btn"
          onClick={handleContinue}
        >
          Lanjut: Character Setup
        </GameButton>
      </div>
    </div>
  );
};

// ============================================================================
// 4. FULL-BODY CHARACTER SETUP SCREEN (BEFORE WORLD GENERATION)
// ============================================================================
export const CharacterSetupScreen: React.FC<{
  worldConfig: WorldConfiguration;
  characterName: string;
  setCharacterName: (name: string) => void;
  profession: string;
  setProfession: (p: string) => void;
  appearance: CharacterAppearance;
  setAppearance: React.Dispatch<React.SetStateAction<CharacterAppearance>>;
  onStartGame: () => void;
  onBack: () => void;
}> = ({
  worldConfig,
  characterName,
  setCharacterName,
  profession,
  setProfession,
  appearance,
  setAppearance,
  onStartGame,
  onBack,
}) => {
  const [dirIdx, setDirIdx] = useState(1); // SE default
  const [pose, setPose] = useState<'idle' | 'walk'>('idle');
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [mobileCharTab, setMobileCharTab] = useState<'identity' | 'style'>('identity');
  const [confirmStartRequest, setConfirmStartRequest] = useState<ConfirmActionRequest | null>(null);

  const patchApp = (patch: Partial<CharacterAppearance>) => {
    setAppearance((prev) => ({ ...prev, ...patch }));
  };

  const handleLaunch = () => {
    if (!characterName.trim() || characterName.trim().length < 2) {
      setNameErr('Nama karakter minimal 2 karakter.');
      return;
    }
    setNameErr(null);
    soundEngine.playButtonClick();
    setConfirmStartRequest({
      title: `Mulai Dunia ${worldConfig.worldName}?`,
      message: `Konfirmasi pembuatan dunia baru dengan penyintas ${characterName.trim()}.`,
      details: [
        `Mode: ${worldConfig.gameMode.toUpperCase()} · Kesulitan: ${worldConfig.difficulty}`,
        `Ukuran Map: ${worldConfig.worldSize} · Seed #${worldConfig.worldSeed}`,
        `Profesi: ${profession}`,
      ],
      confirmLabel: 'Mulai Permainan',
      variant: 'primary',
      onConfirm: onStartGame,
    });
  };

  return (
    <div
      data-testid="screen-character-setup"
      className="relative z-10 w-[calc(100%-0.75rem)] max-w-5xl mx-auto my-auto bg-[#101412]/96 border border-[#2c372f] rounded-md p-3 sm:p-4 text-[#e7e5df] pointer-events-auto max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl space-y-2.5 font-mono text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#242e27] shrink-0">
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#fde047]">
            STEP 4 · CHARACTER SETUP · {worldConfig.worldName.toUpperCase()}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
            Kustomisasi Penyintas
          </h2>
        </div>
        <GameButton
          variant="secondary"
          size="sm"
          icon={<ChevronLeft className="w-4 h-4" />}
          data-testid="char-setup-back-btn"
          onClick={onBack}
        >
          World Config
        </GameButton>
      </div>

      {/* Always-visible Character Name & Gender bar (zero tab switching needed to name survivor) */}
      {nameErr && (
        <div className="px-2.5 py-1 bg-[#3b1212] border border-[#ef4444]/70 rounded text-[#fecaca] shrink-0">
          {nameErr}
        </div>
      )}
      <div className="grid grid-cols-12 gap-2 items-end shrink-0">
        <div className="col-span-7 sm:col-span-8">
          <label className="block text-[10px] text-[#fde047] font-bold uppercase mb-0.5">Character Name</label>
          <input
            type="text"
            data-testid="char-setup-name-input"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            placeholder="Nama Penyintas"
            className="w-full h-8 px-2.5 bg-[#0c100e] border border-[#2e3a31] rounded text-white focus:outline-none focus:border-[#4ade80]"
          />
        </div>
        <div className="col-span-5 sm:col-span-4 grid grid-cols-2 gap-1">
          {(['Pria', 'Wanita'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => patchApp({ gender: g })}
              className={`h-8 rounded border cursor-pointer text-[11px] ${
                appearance.gender === g
                  ? 'bg-[#1a2c20] border-[#4ade80] text-white font-bold'
                  : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Tabs so Character Setup stays strictly 1 viewport with zero page scroll */}
      <div className="grid grid-cols-2 gap-1.5 lg:hidden shrink-0">
        <button
          type="button"
          onClick={() => setMobileCharTab('identity')}
          className={`py-1.5 rounded border text-[11px] font-bold ${
            mobileCharTab === 'identity'
              ? 'bg-[#1a2c20] border-[#4ade80] text-white'
              : 'bg-[#0d110e] border-[#252e27] text-[#949e95]'
          }`}
        >
          1. Preview & Nama
        </button>
        <button
          type="button"
          onClick={() => setMobileCharTab('style')}
          className={`py-1.5 rounded border text-[11px] font-bold ${
            mobileCharTab === 'style'
              ? 'bg-[#1a2c20] border-[#4ade80] text-white'
              : 'bg-[#0d110e] border-[#252e27] text-[#949e95]'
          }`}
        >
          2. Profesi & Kostum
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3.5 flex-1 min-h-0 overflow-hidden">
        {/* Left: Live Full-Body Isometric Preview + 8-Dir Rotation */}
        <div className={`${mobileCharTab === 'identity' ? 'flex' : 'hidden'} lg:flex lg:col-span-5 p-2.5 sm:p-3 bg-[#141a16] border border-[#28332a] rounded flex-col justify-between gap-2 min-h-0`}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase text-[#86efac] font-bold">
                Full-Body Preview · Arah {COMPASS_ORDER[dirIdx]}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="char-rotate-left"
                  onClick={() => setDirIdx((i) => (i + COMPASS_ORDER.length - 1) % COMPASS_ORDER.length)}
                  className="p-1.5 rounded bg-[#1a231d] border border-[#2f3c33] text-white hover:bg-[#243229] cursor-pointer"
                  title="Putar Kiri"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPose((p) => (p === 'idle' ? 'walk' : 'idle'))}
                  className="px-2 py-1 rounded bg-[#1a231d] border border-[#2f3c33] text-[10px] text-[#fde047] cursor-pointer"
                >
                  {pose === 'idle' ? 'Idle' : 'Walk'}
                </button>
                <button
                  type="button"
                  data-testid="char-rotate-right"
                  onClick={() => setDirIdx((i) => (i + 1) % COMPASS_ORDER.length)}
                  className="p-1.5 rounded bg-[#1a231d] border border-[#2f3c33] text-white hover:bg-[#243229] cursor-pointer"
                  title="Putar Kanan"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <PixelCharacterPreview
              appearance={appearance}
              equippedWeaponCode="parang_baja"
              compassDir={COMPASS_ORDER[dirIdx]}
              pose={pose}
              variant="diorama"
              width={440}
              height={320}
              className="w-full max-h-[145px] sm:max-h-[195px] lg:max-h-[245px] [@media(max-height:460px)]:max-h-[110px] object-contain rounded border border-[#2c3830] bg-[#090b0d]"
            />

            {/* Quick Preset Survivors */}
            <div className="space-y-1">
              <div className="text-[10px] text-[#949e95] uppercase">Preset Karakter</div>
              <div className="flex flex-wrap gap-1">
                {CHARACTER_PRESET_SKINS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAppearance({ ...preset.appearance });
                      setProfession(preset.profession);
                      setCharacterName(preset.name);
                      soundEngine.playInventoryClick();
                    }}
                    className="px-2 py-1 rounded bg-[#0e120f] hover:bg-[#1b241e] border border-[#29342b] text-[10px] text-[#e7e5df] cursor-pointer"
                  >
                    {preset.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-2.5 bg-[#0d110e] border border-[#242e27] rounded text-[10px] space-y-1 text-[#a8a29e]">
            <div className="text-[#86efac] font-bold">Ringkasan Dunia</div>
            <div>
              {worldConfig.worldName} · <strong className="text-white">{worldConfig.gameMode.toUpperCase()}</strong> ·{' '}
              <strong className="text-[#fde047]">{worldConfig.difficulty}</strong>
            </div>
            <div>
              Size: {worldConfig.worldSize} · Seed #{worldConfig.worldSeed} · Day {worldConfig.dayLengthMinutes}m
            </div>
          </div>
        </div>

        {/* Right: Detailed Appearance, Clothing, Backpack & Profession Controls */}
        <div className={`${mobileCharTab === 'style' ? 'flex' : 'hidden'} lg:flex lg:col-span-7 p-2.5 sm:p-3 bg-[#141a16] border border-[#28332a] rounded flex-col justify-between gap-2 min-h-0 overflow-y-auto lg:overflow-hidden`}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {PROFESSIONS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setProfession(p.name)}
                className={`p-1.5 rounded border text-left cursor-pointer ${
                  profession === p.name
                    ? 'bg-[#7f1d1d]/50 border-[#ef4444] text-white'
                    : 'bg-[#0d110e] border-[#252e27] text-[#a8a29e]'
                }`}
              >
                <div className="font-bold text-[11px] truncate">{p.name}</div>
                <div className="text-[9px] opacity-80 truncate">{p.bonus}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Hairstyle</label>
              <select
                data-testid="char-hairstyle-select"
                value={appearance.hairStyle}
                onChange={(e) => patchApp({ hairStyle: e.target.value as CharacterHairStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {HAIR_STYLES.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Face</label>
              <select
                value={appearance.faceStyle || 'Tegas'}
                onChange={(e) => patchApp({ faceStyle: e.target.value as CharacterFaceStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {FACE_STYLES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Clothing Top</label>
              <select
                value={appearance.topStyle || 'Kaos Lapangan'}
                onChange={(e) => patchApp({ topStyle: e.target.value as CharacterTopStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {TOP_STYLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Jacket / Outerwear</label>
              <select
                value={appearance.jacketStyle || 'Jaket Parka'}
                onChange={(e) => patchApp({ jacketStyle: e.target.value as CharacterJacketStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {JACKET_STYLES.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Pants</label>
              <select
                value={appearance.pantsStyle || 'Celana Kargo'}
                onChange={(e) => patchApp({ pantsStyle: e.target.value as CharacterPantsStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {PANTS_STYLES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Shoes</label>
              <select
                value={appearance.shoesStyle || 'Boots Tempur'}
                onChange={(e) => patchApp({ shoesStyle: e.target.value as CharacterShoesStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {SHOES_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#949e95] mb-1">Backpack</label>
              <select
                value={appearance.backpackStyle || 'Ransel Taktis'}
                onChange={(e) => patchApp({ backpackStyle: e.target.value as CharacterBackpackStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {BACKPACK_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-[10px] text-[#949e95] mb-1">Headgear / Accessory</label>
              <select
                value={appearance.accessory}
                onChange={(e) => patchApp({ accessory: e.target.value as CharacterAccessoryStyle })}
                className="w-full h-8 px-2 bg-[#0c100e] border border-[#2e3a31] rounded text-white text-[11px]"
              >
                {ACCESSORY_STYLES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Color Swatches */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {(
              [
                ['Skin Tone', SKIN_SWATCHES, 'skinColor'],
                ['Hair Color', HAIR_SWATCHES, 'hairColor'],
                ['Outfit Color', SHIRT_SWATCHES, 'shirtColor'],
                ['Pants Color', PANTS_SWATCHES, 'pantsColor'],
              ] as const
            ).map(([label, swatches, field]) => (
              <div key={field} className="space-y-1">
                <div className="text-[10px] text-[#949e95]">{label}</div>
                <div className="flex flex-wrap gap-1">
                  {swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchApp({ [field]: hex })}
                      className={`w-5 h-5 rounded-sm border cursor-pointer ${
                        appearance[field] === hex ? 'border-[#fde047] scale-110' : 'border-[#252e27]'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`${label} ${hex}`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-[#232c25] flex items-center gap-2 shrink-0">
        <GameButton variant="secondary" onClick={onBack}>
          Back
        </GameButton>
        <GameButton
          variant="primary"
          fullWidth
          size="md"
          icon={<Play className="w-4 h-4" />}
          data-testid="char-setup-start-game-btn"
          onClick={handleLaunch}
        >
          START GAME
        </GameButton>
      </div>
      <ConfirmActionModal
        request={confirmStartRequest}
        onClose={() => setConfirmStartRequest(null)}
      />
    </div>
  );
};

// ============================================================================
// 5. CREDITS MODAL
// ============================================================================
export const CreditsModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Credits"
      icon={<Shield className="w-5 h-5" />}
      maxWidthClass="max-w-lg"
      testId="credits-modal"
    >
      <div className="p-5 space-y-4 font-mono text-xs text-[#d6d3cd]">
        <div className="text-center space-y-1 pb-3 border-b border-[#242e27]">
          <div className="text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.16em] text-white">
            AFTERFALL
          </div>
          <div className="text-[11px] text-[#fca5a5]">
            2D Isometric Pixel Art Open-World Zombie Survival
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="p-3 bg-[#141a16] border border-[#263129] rounded">
            <div className="text-[#fde047] font-bold uppercase text-[11px]">Game Direction & Concept</div>
            <div className="text-white mt-0.5">AFTERFALL Indonesia Survival Project</div>
            <div className="text-[10px] text-[#8a948c]">
              Wanasurya Open World · 7 Regions · Modular Base Building & Survival Progression
            </div>
          </div>
          <div className="p-3 bg-[#141a16] border border-[#263129] rounded">
            <div className="text-[#86efac] font-bold uppercase text-[11px]">Engine & Systems Architecture</div>
            <div className="text-[11px] text-[#c5cac6] mt-0.5">
              Custom 2D Isometric Canvas Pixel Renderer · Seeded Chunk World Streaming · WebAudio Procedural Sound Engine · Real-Time WebSocket Co-op · AFTERFALL Cloud Auth & Multi-World Save v3
            </div>
          </div>
          <div className="p-3 bg-[#141a16] border border-[#263129] rounded">
            <div className="text-[#7dd3fc] font-bold uppercase text-[11px]">Special Thanks</div>
            <div className="text-[11px] text-[#c5cac6] mt-0.5">
              Seluruh penyintas yang menguji, memberi masukan, dan membangun markas di AFTERFALL.
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <GameButton variant="secondary" size="sm" icon={<X className="w-3.5 h-3.5" />} onClick={onClose}>
            Tutup
          </GameButton>
        </div>
      </div>
    </GameModal>
  );
};
