import React, { useState } from 'react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { getChunkCoords, getPixelResolutionMeta, getWeatherIndicatorMeta } from '../game/rules';
import { SimulationSharedState } from '../game/IsometricEngine';
import { SurvivalLog } from './SurvivalLog';

interface GameHUDProps {
  sim: SimulationSharedState;
  characterName: string;
  profession: string;
  activeServerName: string;
  onlineCount: number;
  announcement: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onAttack: () => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
  onCycleWeather?: () => void;
  onCyclePixelResolution?: () => void;
  trackedQuestId?: string;
  onOpenModal: (modal: 'inventory' | 'crafting' | 'map' | 'multiplayer' | 'admin' | 'pause' | 'journal' | 'npc') => void;
  onOpenMarkasUpgrade?: () => void;
  onTriggerZombieSiegeNow?: () => void;
  onEquipNextWeapon: () => void;
  onSaveProgress: () => void;
  saveStatusText: string | null;
}

function renderDynamicWeatherSvg(iconCode: 'sunny' | 'cloudy' | 'rain' | 'fog' | 'storm', accentColor: string) {
  switch (iconCode) {
    case 'sunny':
      return (
        <svg
          data-testid="weather-icon-sunny"
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
        >
          <circle cx="12" cy="12" r="4.5" fill={accentColor} stroke="#090c0a" strokeWidth="1.2" />
          <path
            d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
            stroke={accentColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'cloudy':
      return (
        <svg
          data-testid="weather-icon-cloudy"
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
        >
          <path
            d="M7 18h10a4 4 0 0 0 .7-7.94A5.5 5.5 0 0 0 7.2 8.6 3.5 3.5 0 0 0 7 18Z"
            fill="#475569"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rain':
      return (
        <svg
          data-testid="weather-icon-rain"
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
        >
          <path
            d="M6.8 15.2h10.2a3.6 3.6 0 0 0 .6-7.15A5 5 0 0 0 7.1 6.7a3.2 3.2 0 0 0-.3 8.5Z"
            fill="#1e3a5f"
            stroke={accentColor}
            strokeWidth="1.5"
          />
          <path
            d="M8.5 17.5l-1.2 3M12.5 17.5l-1.2 3M16.5 17.5l-1.2 3"
            stroke={accentColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'fog':
      return (
        <svg
          data-testid="weather-icon-fog"
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
        >
          <path
            d="M4 9h16M6 13h14M3 17h15"
            stroke={accentColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'storm':
      return (
        <svg
          data-testid="weather-icon-storm"
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
        >
          <path
            d="M6.8 14.5h10.2a3.5 3.5 0 0 0 .6-6.95A4.9 4.9 0 0 0 7.1 6.2a3.1 3.1 0 0 0-.3 8.3Z"
            fill="#2e1065"
            stroke={accentColor}
            strokeWidth="1.5"
          />
          <path
            d="M12.5 13.5L9.8 17.5h2.6l-.9 4 3.5-4.5h-2.5l1-3.5Z"
            fill="#facc15"
            stroke="#facc15"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export const GameHUD: React.FC<GameHUDProps> = ({
  sim,
  characterName,
  profession,
  onlineCount,
  isMuted,
  onToggleMute,
  onAttack,
  onInteract,
  onToggleFlashlight,
  onCycleWeather,
  onCyclePixelResolution,
  trackedQuestId,
  onOpenModal,
  onOpenMarkasUpgrade,
  onTriggerZombieSiegeNow,
  onEquipNextWeapon,
  onSaveProgress,
  saveStatusText,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'none' | 'character' | 'resources' | 'settings'>('none');
  const [touchMode, setTouchMode] = useState(false);

  const attrs = sim.attributes;
  const equipped = sim.inventory.find((i) => i.isEquipped) || sim.inventory[0];
  const equippedDef = equipped ? INDONESIAN_ITEMS[equipped.itemCode] : INDONESIAN_ITEMS.parang_baja;
  const chunk = getChunkCoords(sim.playerX, sim.playerZ);
  const weatherMeta = getWeatherIndicatorMeta(sim.weather);
  const pixelMeta = getPixelResolutionMeta(sim.pixelResolutionMode || 'PIXEL_2D_STD');
  const trackedQuest =
    (sim.quests || []).find((q) => q.id === trackedQuestId) ||
    (sim.quests || []).find((q) => q.status === 'active') ||
    (sim.quests || [])[0];

  const activeObjective =
    trackedQuest?.objectives.find((o) => !o.completed) || trackedQuest?.objectives[0];

  const mainBase = (sim.buildings || []).find((b) => b.isMainBase) || (sim.buildings || [])[0];
  const selectedBuilding =
    (sim.selectedBuildingId && (sim.buildings || []).find((b) => b.id === sim.selectedBuildingId)) ||
    mainBase;
  const baseLvl = selectedBuilding?.level || 1;
  const baseTier = selectedBuilding?.materialTier || 'Kayu';
  const baseHp = Math.round(selectedBuilding?.health ?? 1000);
  const baseMaxHp = Math.round(selectedBuilding?.maxHealth ?? 1000);
  const baseDestruction = Math.round(selectedBuilding?.destructionPercent ?? 0);
  const siege = sim.baseSiegeState;
  const siegeMins = Math.floor((siege?.countdownSeconds ?? 600) / 60);
  const siegeSecs = Math.floor((siege?.countdownSeconds ?? 600) % 60);
  const siegeTimeStr = `${String(siegeMins).padStart(2, '0')}:${String(siegeSecs).padStart(2, '0')}`;

  const hours = Math.floor(sim.timeOfDay);
  const mins = Math.floor((sim.timeOfDay - hours) * 60);
  const timeFormatted = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  const playerHpPct = Math.max(0, Math.min(100, Math.round(attrs.health)));
  const playerStmPct = Math.max(0, Math.min(100, Math.round(attrs.stamina)));
  const baseHpPct = Math.max(0, Math.min(100, Math.round((baseHp / Math.max(1, baseMaxHp)) * 100)));

  const isContextualBuildingVisible =
    Boolean(sim.selectedBuildingId) ||
    Boolean(sim.activeMarkasRoomId) ||
    siege?.phase === 'SIEGE_ACTIVE' ||
    siege?.phase === 'SIEGE_WARNING' ||
    Boolean(selectedBuilding?.lastDamagedAt && Date.now() - selectedBuilding.lastDamagedAt < 5000);

  const countMat = (code: string) =>
    sim.inventory.filter((i) => i.itemCode === code).reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Low-HP Peripheral Critical Vignette */}
      {attrs.health < 35 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(153, 27, 27, 0.75)',
          }}
        />
      )}

      {/* ULTRA-CLEAN TOP HUD: Permanent Player HP + Stamina + Siege Timer on Left, Pause + Hamburger Menu on Right */}
      <div className="flex items-start justify-between px-3 pt-2.5 gap-2">
        {/* TOP-LEFT: Player HP, Stamina & Contextual Building Status */}
        <div className="pointer-events-auto flex flex-col gap-1">
          <div className="flex items-center gap-2.5 bg-[#0d110e]/90 border border-[#263028] rounded px-2.5 py-1.5 shadow-md">
            {/* Player HP Bar */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-[#f5f5f4] uppercase font-['Big_Shoulders_Display']">
                {characterName}
              </span>
              <div className="w-20 h-2.5 bg-[#1c221e] border border-[#333f36] rounded-xs overflow-hidden" title="HP Pemain">
                <div
                  className={`h-full transition-all ${
                    playerHpPct > 50
                      ? 'bg-[#dc2626]'
                      : playerHpPct > 25
                      ? 'bg-[#f59e0b]'
                      : 'bg-[#991b1b] animate-pulse'
                  }`}
                  style={{ width: `${playerHpPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold text-[#fca5a5] tabular-nums">
                {playerHpPct} HP
              </span>
            </div>

            {/* Player Stamina Bar */}
            <div className="flex items-center gap-1.5 border-l border-[#263028] pl-2">
              <div className="w-14 h-2 bg-[#1c221e] border border-[#333f36] rounded-xs overflow-hidden" title="Stamina">
                <div
                  className="h-full bg-[#eab308] transition-all"
                  style={{ width: `${playerStmPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-[#fde047] tabular-nums">
                STM {playerStmPct}%
              </span>
            </div>

            {/* Compact Vitals & Siege Countdown */}
            <div className="flex items-center gap-1.5 text-[10px] font-mono border-l border-[#263028] pl-2">
              <span className="text-[#86efac] tabular-nums" title="Lapar">
                LPR {Math.round(attrs.hunger)}%
              </span>
              <span className="text-[#7dd3fc] tabular-nums" title="Haus">
                HUS {Math.round(attrs.thirst)}%
              </span>
              {attrs.infection > 0 && (
                <span
                  data-testid="status-infection-meter"
                  className="text-[#fca5a5] tabular-nums font-bold"
                >
                  INF {Math.round(attrs.infection)}%
                </span>
              )}
              {attrs.isSakit && (
                <span
                  data-testid="status-sakit-badge"
                  className="px-1.5 py-0.5 rounded bg-[#7c2d12]/90 border border-[#f97316] text-[#fed7aa] font-bold uppercase animate-pulse"
                >
                  🤒 SAKIT
                </span>
              )}
              {!attrs.isSakit && (attrs.rainExposureSeconds || 0) > 1 && (
                <span
                  data-testid="status-rain-exposure"
                  className="text-[#38bdf8] tabular-nums"
                >
                  🌧️ {Math.min(100, Math.round(((attrs.rainExposureSeconds || 0) / 8) * 100))}%
                </span>
              )}
            </div>

            {/* Compact Siege Countdown Pill */}
            <div
              data-testid="hud-siege-timer"
              className="flex items-center gap-1.5 border-l border-[#263028] pl-2 text-[10px] font-mono"
            >
              {siege?.phase === 'SIEGE_ACTIVE' ? (
                <span className="px-1.5 py-0.5 rounded bg-[#7f1d1d] border border-[#ef4444] text-white font-bold animate-pulse">
                  🚨 GELOMBANG #{siege.waveNumber} ({siege.zombiesRemainingInWave} ZOMBIE)
                </span>
              ) : siege?.phase === 'SIEGE_WARNING' ? (
                <span className="px-1.5 py-0.5 rounded bg-[#7c2d12] border border-[#f97316] text-[#fed7aa] font-bold animate-pulse">
                  ⚠️ PERINGATAN SERANGAN: {siegeTimeStr}
                </span>
              ) : (
                <span className="text-[#fca5a5] tabular-nums">
                  ⏱️ SERANGAN #{siege?.waveNumber || 1}: <strong>{siegeTimeStr}</strong>
                </span>
              )}
            </div>
          </div>

          {/* CONTEXTUAL BUILDING STATUS: Appears ONLY when building is clicked/inspected, player is inside Markas, or under zombie attack */}
          {isContextualBuildingVisible && selectedBuilding && (
            <div className="flex items-center gap-2 bg-[#0d110e]/92 border border-[#facc15]/60 rounded px-2.5 py-1 shadow-sm text-[10px] font-mono">
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-markas-status"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (onOpenMarkasUpgrade) {
                    onOpenMarkasUpgrade();
                  } else {
                    onOpenModal('crafting');
                  }
                }}
                className="flex items-center gap-1.5 text-left cursor-pointer hover:underline"
                title="Klik untuk Upgrade Ruangan & Komponen Bangunan"
              >
                <span className="font-bold text-[#fde047]">
                  🏰 {selectedBuilding.name.toUpperCase()} · LV.{baseLvl} {baseTier.toUpperCase()}
                </span>
                <div className="w-16 h-2 bg-[#1c221e] border border-[#333f36] overflow-hidden">
                  <div
                    className={`h-full ${
                      baseHpPct > 55 ? 'bg-[#22c55e]' : baseHpPct > 25 ? 'bg-[#f59e0b]' : 'bg-[#ef4444]'
                    }`}
                    style={{ width: `${baseHpPct}%` }}
                  />
                </div>
                <span className="text-[#86efac] font-bold tabular-nums">
                  HP {baseHp}/{baseMaxHp}
                </span>
                <span className="text-[#a8a29e] tabular-nums">({baseDestruction}% RUSAK)</span>
                {selectedBuilding.breached && (
                  <span className="px-1 py-0.2 rounded bg-[#991b1b] text-white font-bold">
                    JEBOl!
                  </span>
                )}
              </button>
              {sim.selectedBuildingId && (
                <button
                  type="button"
                  onClick={() => {
                    sim.selectedBuildingId = null;
                  }}
                  className="text-[#a8a29e] hover:text-white px-1 cursor-pointer"
                  title="Tutup inspeksi bangunan"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Weather Badge, Pause Button & Hamburger Sidebar Menu Button */}
        <div className="pointer-events-auto flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5 bg-[#0d110e]/90 border border-[#263028] rounded px-2 py-1 shadow-md">
            {/* Compact Dynamic Weather Indicator */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="dynamic-weather-indicator"
              data-weather={sim.weather}
              data-weather-icon={weatherMeta.iconCode}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleWeather?.();
              }}
              className="flex items-center gap-1 px-1.5 py-1 rounded border text-left transition-colors cursor-pointer"
              style={{
                backgroundColor: weatherMeta.bgColor,
                borderColor: weatherMeta.accentColor,
              }}
              title={`Cuaca: ${weatherMeta.label} — Klik untuk ubah`}
            >
              {renderDynamicWeatherSvg(weatherMeta.iconCode, weatherMeta.accentColor)}
              <span
                className="text-[10px] font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider"
                style={{ color: weatherMeta.accentColor }}
              >
                {weatherMeta.label}
              </span>
            </button>

            {/* Pause Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pause-btn"
              aria-label="Jeda Permainan"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenModal('pause');
              }}
              className="px-2.5 py-1 bg-[#991b1b] hover:bg-[#b91c1c] rounded text-[11px] font-mono font-bold text-white cursor-pointer"
            >
              ⏸ Pause
            </button>

            {/* Hamburger Menu Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-hamburger-btn"
              aria-label="Buka Menu Sidebar"
              onClick={(e) => {
                e.currentTarget.blur();
                setSidebarOpen((prev) => !prev);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                sidebarOpen
                  ? 'bg-[#facc15] border-[#fef08a] text-[#090c0a]'
                  : 'bg-[#171d19] hover:bg-[#232c26] border-[#333f36] text-[#e7e5df]'
              }`}
            >
              <span>{sidebarOpen ? '✕' : '☰'}</span>
              <span>Menu</span>
            </button>
          </div>

          {/* Slim Skill Attribute Level-Up Toast */}
          {sim.skillNotifications && sim.skillNotifications.length > 0 && (
            <div data-testid="skill-notifications-hud" className="flex flex-col items-end gap-1">
              {sim.skillNotifications
                .filter((ev) => Date.now() - ev.timestamp < 4500)
                .slice(0, 1)
                .map((ev) => (
                  <div
                    key={ev.id}
                    className="pointer-events-auto flex items-center gap-2 px-2 py-0.5 rounded border bg-[#111914]/92 border-[#22c55e]/70 text-[#dcfce7] text-[10px] font-mono shadow-md"
                  >
                    <span className="font-bold uppercase">▲ {ev.skillName}</span>
                    <span className="text-[#86efac] tabular-nums">LVL {ev.newValue.toFixed(1)}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* HAMBURGER SIDEBAR DRAWER (8 Dedicated Menu Items: Inventory, Character Status, Resources, Crafting, Building Upgrade, Map, Quest, Settings) */}
      <div
        data-testid="hud-sidebar-drawer"
        data-open={sidebarOpen ? 'true' : 'false'}
        className={`fixed top-14 right-3 bottom-3 w-80 bg-[#0d110e]/95 border border-[#2b362e] rounded-lg shadow-2xl z-30 flex flex-col transition-transform duration-200 pointer-events-auto ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-[110%]'
        }`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#222b24] bg-[#131815] rounded-t-lg">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#f5f5f4]">
              ☰ MENU UTAMA PENYINTAS
            </div>
            <div className="text-[10px] font-mono text-[#949e95]">
              H{sim.dayCount} {timeFormatted} · Sektor ({chunk.key}) · 💀 {sim.zombieKills} Zombie
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="px-2 py-0.5 bg-[#1b221d] hover:bg-[#28322b] border border-[#2f3b32] rounded text-xs text-[#a8a29e] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Sidebar Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs font-mono">
          {/* Active Mission Tracker Card inside Sidebar */}
          {trackedQuest && (
            <div
              data-testid="hud-mission-tracker"
              className="p-2.5 bg-[#141a16] border border-[#2a342c] rounded space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#facc15] uppercase">
                  🎯 {trackedQuest.code} — {trackedQuest.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    onOpenModal('journal');
                  }}
                  className="text-[10px] text-[#fde047] underline cursor-pointer"
                >
                  Jurnal [J]
                </button>
              </div>
              <div className="text-[11px] text-[#e7e5df]">
                {activeObjective
                  ? `${activeObjective.description} (${activeObjective.currentCount}/${activeObjective.requiredCount})`
                  : trackedQuest.locationLabel}
              </div>
            </div>
          )}

          {/* 8 REQUIRED HAMBURGER SIDEBAR MENU ITEMS */}
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase text-[#949e95] font-bold">
              8 MENU NAVIGASI UTAMA
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {/* 1. Inventory */}
              <button
                type="button"
                data-testid="sidebar-item-inventory"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenModal('inventory');
                }}
                className="py-2 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-left text-[#e7e5df] cursor-pointer"
              >
                🎒 1. Inventory ({sim.inventory.length})
              </button>

              {/* 2. Character Status */}
              <button
                type="button"
                data-testid="sidebar-item-character"
                onClick={() =>
                  setSidebarTab((prev) => (prev === 'character' ? 'none' : 'character'))
                }
                className={`py-2 px-2.5 border rounded text-left cursor-pointer ${
                  sidebarTab === 'character'
                    ? 'bg-[#14532d] border-[#4ade80] text-white font-bold'
                    : 'bg-[#161c18] hover:bg-[#222b25] border-[#2c362f] text-[#e7e5df]'
                }`}
              >
                🧬 2. Character Status
              </button>

              {/* 3. Resources */}
              <button
                type="button"
                data-testid="sidebar-item-resources"
                onClick={() =>
                  setSidebarTab((prev) => (prev === 'resources' ? 'none' : 'resources'))
                }
                className={`py-2 px-2.5 border rounded text-left cursor-pointer ${
                  sidebarTab === 'resources'
                    ? 'bg-[#14532d] border-[#4ade80] text-white font-bold'
                    : 'bg-[#161c18] hover:bg-[#222b25] border-[#2c362f] text-[#e7e5df]'
                }`}
              >
                🪵 3. Resources
              </button>

              {/* 4. Crafting */}
              <button
                type="button"
                data-testid="sidebar-item-crafting"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenModal('crafting');
                }}
                className="py-2 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-left text-[#e7e5df] cursor-pointer"
              >
                🔨 4. Crafting [I]
              </button>

              {/* 5. Building Upgrade */}
              <button
                type="button"
                data-testid="sidebar-item-upgrade"
                onClick={() => {
                  setSidebarOpen(false);
                  if (onOpenMarkasUpgrade) {
                    onOpenMarkasUpgrade();
                  } else {
                    onOpenModal('crafting');
                  }
                }}
                className="col-span-2 py-2 px-2.5 bg-[#1c1910] hover:bg-[#292416] border border-[#facc15] rounded text-left text-[#fde08a] font-bold cursor-pointer flex items-center justify-between"
              >
                <span>🏰 5. Building Upgrade (6 Ruangan & Komponen)</span>
                <span className="text-[10px] bg-[#090c0a] px-1.5 py-0.5 rounded">LV.{mainBase?.level || 1}</span>
              </button>

              {/* 6. Map */}
              <button
                type="button"
                data-testid="sidebar-item-map"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenModal('map');
                }}
                className="py-2 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-left text-[#e7e5df] cursor-pointer"
              >
                🗺️ 6. Map [M]
              </button>

              {/* 7. Quest */}
              <button
                type="button"
                data-testid="open-journal-btn"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenModal('journal');
                }}
                className="py-2 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#facc15]/50 rounded text-left text-[#fde047] cursor-pointer"
              >
                📜 7. Quest [J]
              </button>

              {/* 8. Settings */}
              <button
                type="button"
                data-testid="sidebar-item-settings"
                onClick={() =>
                  setSidebarTab((prev) => (prev === 'settings' ? 'none' : 'settings'))
                }
                className={`col-span-2 py-2 px-2.5 border rounded text-left cursor-pointer flex items-center justify-between ${
                  sidebarTab === 'settings'
                    ? 'bg-[#14532d] border-[#4ade80] text-white font-bold'
                    : 'bg-[#161c18] hover:bg-[#222b25] border-[#2c362f] text-[#e7e5df]'
                }`}
              >
                <span>⚙️ 8. Settings & Peralatan</span>
                <span className="text-[10px] text-[#86efac]">{pixelMeta.shortLabel}</span>
              </button>
            </div>
          </div>

          {/* EXPANDABLE PANEL: 3. RESOURCES (8 Resource Categories Stock) */}
          {sidebarTab === 'resources' && (
            <div
              data-testid="sidebar-resources-panel"
              className="p-2.5 bg-[#131815] border border-[#4ade80]/50 rounded space-y-1.5"
            >
              <div className="text-[10px] font-bold uppercase text-[#86efac]">
                STOK 8 SUMBER DAYA & MATERIAL MARKAS
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🪵 Kayu:</span>
                  <strong className="text-white">{countMat('kayu_papan')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🧱 Batu:</span>
                  <strong className="text-white">{countMat('batu_bata')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🔩 Besi:</span>
                  <strong className="text-white">{countMat('besi_logam')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🧶 Kain:</span>
                  <strong className="text-white">{countMat('kain_perca')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🔌 Elektronik:</span>
                  <strong className="text-white">{countMat('komponen_elektronik')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🛡️ Inti Baja:</span>
                  <strong className="text-white">{countMat('inti_baja')}</strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🍜 Makanan:</span>
                  <strong className="text-white">
                    {countMat('mi_instan') + countMat('sarden_kaleng') + countMat('beras_karung')}
                  </strong>
                </div>
                <div className="px-2 py-1 bg-[#0b0e0c] border border-[#253027] rounded flex justify-between">
                  <span>🩹 Obat Medis:</span>
                  <strong className="text-white">
                    {countMat('perban_steril') + countMat('obat_antibiotik')}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* EXPANDABLE PANEL: 2. CHARACTER STATUS */}
          {(sidebarTab === 'character' || sidebarTab === 'none') && (
            <div
              data-testid="sidebar-character-panel"
              className="p-2.5 bg-[#131815] border border-[#222a24] rounded text-[10px] text-[#a8a29e] space-y-1"
            >
              <div className="text-[#fde047] font-bold uppercase">
                STATUS KARAKTER — {characterName} ({profession})
              </div>
              <div>
                HP: <strong className="text-white">{Math.round(attrs.health)}/100</strong> · Stamina:{' '}
                <strong className="text-[#fde047]">{Math.round(attrs.stamina)}%</strong> · Suhu:{' '}
                {attrs.bodyTemp.toFixed(1)}°C
              </div>
              <div>
                Lapar: {Math.round(attrs.hunger)}% · Haus: {Math.round(attrs.thirst)}% · Kelelahan:{' '}
                {Math.round(attrs.fatigue)}%
              </div>
              <div>
                Panik: {Math.round(attrs.panic)}% · Infeksi: {Math.round(attrs.infection)}% · Sakit:{' '}
                {attrs.isSakit ? 'YA (Butuh Obat)' : 'Sehat'}
              </div>
            </div>
          )}

          {/* EXPANDABLE PANEL: 8. SETTINGS & AUXILIARY TOOLS */}
          {(sidebarTab === 'settings' || sidebarTab === 'none') && (
            <div
              data-testid="sidebar-settings-panel"
              className="space-y-1.5 pt-1 border-t border-[#1e2620]"
            >
              <div className="text-[10px] uppercase text-[#949e95] font-bold">
                PENGATURAN, CO-OP & PERALATAN
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {onTriggerZombieSiegeNow && (
                  <button
                    type="button"
                    data-testid="hud-trigger-siege-btn"
                    onClick={() => {
                      setSidebarOpen(false);
                      onTriggerZombieSiegeNow();
                    }}
                    className="col-span-2 py-1.5 px-2.5 bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#ef4444] rounded text-center text-white font-bold cursor-pointer"
                  >
                    ⚡ Panggil Serangan Zombie Sekarang
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleFlashlight}
                  className={`py-1.5 px-2.5 border rounded text-left cursor-pointer ${
                    sim.flashlightOn
                      ? 'bg-[#ca8a04] border-[#fef08a] text-black font-bold'
                      : 'bg-[#161c18] border-[#2c362f] text-[#a8a29e]'
                  }`}
                >
                  🔦 Senter [F]: {sim.flashlightOn ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => setTouchMode((prev) => !prev)}
                  className={`py-1.5 px-2.5 border rounded text-left cursor-pointer ${
                    touchMode
                      ? 'bg-[#166534] border-[#86efac] text-white font-bold'
                      : 'bg-[#161c18] border-[#2c362f] text-[#a8a29e]'
                  }`}
                >
                  🎮 D-Pad: {touchMode ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="pixel-resolution-switcher"
                  data-pixel-mode={pixelMeta.mode}
                  onClick={() => onCyclePixelResolution?.()}
                  className="py-1.5 px-2.5 bg-[#0e1b13] hover:bg-[#14281c] border border-[#22c55e]/60 rounded text-left text-[#86efac] cursor-pointer"
                >
                  🖼️ {pixelMeta.shortLabel}
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="py-1.5 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-left text-[#e7e5df] cursor-pointer"
                >
                  {isMuted ? '🔇 Audio: MUTE' : '🔊 Audio: ON'}
                </button>

                <button
                  type="button"
                  data-testid="open-npc-btn"
                  onClick={() => {
                    setSidebarOpen(false);
                    onOpenModal('npc');
                  }}
                  className="py-1.5 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#38bdf8]/50 rounded text-left text-[#7dd3fc] cursor-pointer"
                >
                  🗣️ NPC ({sim.npcs?.length || 7}) [N]
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    onOpenModal('multiplayer');
                  }}
                  className="py-1.5 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-left text-[#93c5fd] cursor-pointer"
                >
                  🌐 Co-op ({onlineCount})
                </button>

                <button
                  type="button"
                  onClick={onSaveProgress}
                  className="col-span-2 py-1.5 px-2.5 bg-[#161c18] hover:bg-[#222b25] border border-[#2c362f] rounded text-center text-[#86efac] font-bold cursor-pointer"
                >
                  💾 {saveStatusText || 'Simpan Progres Permainan'}
                </button>
              </div>
            </div>
          )}

          {/* Survival Log inside Hamburger Sidebar */}
          <div className="pt-1 border-t border-[#1e2620]">
            <div className="text-[10px] uppercase text-[#949e95] font-bold mb-1">
              📋 RIWAYAT SURVIVAL LOG
            </div>
            <div className="relative">
              <SurvivalLog entries={sim.survivalLog || []} embedded />
            </div>
          </div>
        </div>
      </div>

      {/* GAZE-ROUTED INTERACTION PROMPT NEAR CENTER PLAYFIELD */}
      {sim.interactionPrompt && (
        <div className="fixed left-1/2 top-[62%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="px-3 py-1 bg-[#0d110e]/92 hover:bg-[#1e2620] border border-[#eab308] rounded text-[11px] font-mono font-semibold text-[#fef08a] shadow-lg cursor-pointer"
          >
            {sim.interactionPrompt}
          </button>
        </div>
      )}

      {/* MOBILE VIRTUAL JOYSTICK & TOUCH ACTION BUTTONS */}
      {touchMode && (
        <div className="fixed inset-x-4 bottom-14 flex items-end justify-between pointer-events-none">
          <div className="pointer-events-auto grid grid-cols-3 gap-1 w-28 h-28 bg-[#111512]/85 p-1.5 rounded-lg border border-[#2e3830]">
            <div />
            <button
              type="button"
              onPointerDown={() => {
                sim.mobileInput.dx = -1;
                sim.mobileInput.dz = -1;
              }}
              onPointerUp={() => {
                sim.mobileInput.dx = 0;
                sim.mobileInput.dz = 0;
              }}
              className="bg-[#1f2621] active:bg-[#991b1b] rounded text-white font-bold text-xs"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => {
                sim.mobileInput.dx = -1;
                sim.mobileInput.dz = 1;
              }}
              onPointerUp={() => {
                sim.mobileInput.dx = 0;
                sim.mobileInput.dz = 0;
              }}
              className="bg-[#1f2621] active:bg-[#991b1b] rounded text-white font-bold text-xs"
            >
              ◀
            </button>
            <button
              type="button"
              onClick={() => {
                sim.mobileInput.sprinting = !sim.mobileInput.sprinting;
              }}
              className={`rounded font-mono text-[10px] ${
                sim.mobileInput.sprinting ? 'bg-[#991b1b] text-white' : 'bg-[#1a201c] text-[#a8a29e]'
              }`}
            >
              LARI
            </button>
            <button
              type="button"
              onPointerDown={() => {
                sim.mobileInput.dx = 1;
                sim.mobileInput.dz = -1;
              }}
              onPointerUp={() => {
                sim.mobileInput.dx = 0;
                sim.mobileInput.dz = 0;
              }}
              className="bg-[#1f2621] active:bg-[#991b1b] rounded text-white font-bold text-xs"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => {
                sim.mobileInput.dx = 1;
                sim.mobileInput.dz = 1;
              }}
              onPointerUp={() => {
                sim.mobileInput.dx = 0;
                sim.mobileInput.dz = 0;
              }}
              className="bg-[#1f2621] active:bg-[#991b1b] rounded text-white font-bold text-xs"
            >
              ▼
            </button>
            <div />
          </div>
        </div>
      )}

      {/* MINIMAL BOTTOM TACTICAL PILL: Only Weapon, Attack & Upgrade Markas */}
      <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-[#0d110e]/90 border border-[#263028] rounded-full px-3 py-1 shadow-lg pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onEquipNextWeapon();
          }}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-[#171d19] hover:bg-[#232b25] border border-[#333f36] rounded-full text-left cursor-pointer"
          title="Klik untuk ganti senjata"
        >
          <span className="text-xs">{equippedDef?.icon || '🔪'}</span>
          <span className="text-[11px] font-bold text-white whitespace-nowrap">
            {equippedDef?.name || 'Parang Baja'}
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onAttack();
          }}
          className="px-3 py-1 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-[11px] font-bold rounded-full whitespace-nowrap cursor-pointer"
        >
          ⚔️ Serang
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-markas-upgrade-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            if (onOpenMarkasUpgrade) {
              onOpenMarkasUpgrade();
            } else {
              onOpenModal('crafting');
            }
          }}
          className="px-3 py-1 bg-[#1c1910] hover:bg-[#292416] border border-[#facc15] text-[#fde08a] text-[11px] font-mono font-bold rounded-full whitespace-nowrap cursor-pointer"
        >
          🏰 Markas
        </button>
      </div>
    </div>
  );
};
