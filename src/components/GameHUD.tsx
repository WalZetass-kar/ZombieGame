import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Hammer,
  Home,
  Map as MapIcon,
  ScrollText,
  Users,
  Globe,
  Settings,
  Save,
  Pause,
  Menu,
  X,
  Flashlight,
  Volume2,
  VolumeX,
  Swords,
  ShieldAlert,
  Wrench,
  Heart,
  Zap,
  Archive,
  Trophy,
  Wind,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  User,
  Sliders,
  Utensils,
  Droplets,
  Skull,
  Sun,
  Moon,
  Sunset,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  AlertTriangle,
  Repeat2,
  Move,
  Crosshair,
  Award,
  Gift,
  Radio,
  Flame,
  Flag,
  Crown,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { getCampaignLevelSpec } from '../game/campaignShopSystem';
import { getStageLevelSpec, getXpRequiredForLevel } from '../game/progressionSystem';
import {
  BASE_UPGRADE_TIERS,
  calculateEquipmentBonuses,
  calculateInventoryWeight,
  getDayNightPhaseMeta,
  getPixelResolutionMeta,
  getWeatherIndicatorMeta,
} from '../game/rules';
import { SimulationSharedState } from '../game/IsometricEngine';
import { soundEngine } from '../game/sound';
import {
  getSpriteAtlasMode,
  GRAPHICS_ART_STYLES,
  setSpriteAtlasMode,
  SpriteAtlasMode,
} from '../game/spriteAtlasLoader';
import {
  BuildingPlacementPreview,
  HudElementKey,
  HudSettings,
  QuickSlotBinding,
  TacticalPingKind,
} from '../game/types';
import { DEFAULT_HUD_SETTINGS, DEFAULT_QUICK_SLOTS } from '../game/worldEnvironment';
import { CloudSyncState } from '../lib/firebaseSync';
import { getHudElementTransform, patchHudElement } from './HudEditorOverlay';
import { MobileLandscapeHUD, useMobileDeviceState } from './MobileLandscapeHUD';
import { PixelMinimap } from './PixelMinimap';
import { ToastOverlay } from './ui/GameUI';
import { PixelItemIcon } from './ui/PixelItemIcon';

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
  onAttackStart?: () => void;
  onAttackEnd?: () => void;
  onInteract: () => void;
  onDodge?: () => void;
  onToggleLockTarget?: () => void;
  onReload?: () => void;
  onZoomChange?: (delta: number) => void;
  onToggleFlashlight: () => void;
  onCycleWeather?: () => void;
  onCyclePixelResolution?: () => void;
  trackedQuestId?: string;
  onOpenModal: (
    modal:
      | 'inventory'
      | 'storage'
      | 'crafting'
      | 'map'
      | 'multiplayer'
      | 'admin'
      | 'pause'
      | 'journal'
      | 'achievements'
      | 'npc'
      | 'settings'
      | 'character'
      | 'perks'
      | 'leaderboard'
      | 'daily'
      | 'vehicle'
  ) => void;
  onOpenMarkasUpgrade?: () => void;
  onSendTacticalPing?: (kind: TacticalPingKind) => void;
  onStartNextStage?: () => void;
  onStartStageNow?: () => void;
  onToggleStageMode?: () => void;
  onTriggerZombieSiegeNow?: () => void;
  onConfirmBuildPlacement?: (preview: BuildingPlacementPreview) => void;
  onCancelBuildPlacement?: () => void;
  onEquipNextWeapon: () => void;
  onQuickUseHotbarItem?: (category: 'Food' | 'Medical') => void;
  quickSlots?: QuickSlotBinding[];
  hudSettings?: HudSettings;
  isEditingHud?: boolean;
  selectedHudElement?: HudElementKey;
  onSelectHudElement?: (key: HudElementKey) => void;
  onUpdateHudSettings?: (next: HudSettings) => void;
  onActivateQuickSlot?: (slotIndex: number) => void;
  onOpenHudEditor?: () => void;
  onSaveProgress: () => void;
  saveStatusText: string | null;
  cloudSyncState?: CloudSyncState;
}

interface DraggableHudModuleProps {
  elementKey: HudElementKey;
  label: string;
  hud: HudSettings;
  isEditingHud: boolean;
  isSelected: boolean;
  originClass?: string;
  className?: string;
  extraTransform?: string;
  onSelect?: (key: HudElementKey) => void;
  onUpdateHud?: (next: HudSettings) => void;
  children: React.ReactNode;
}

/**
 * Wraps any HUD module to support live mouse/touch dragging, per-element scale,
 * and per-element opacity in AFTERFALL's Custom HUD Editor mode.
 */
const DraggableHudModule: React.FC<DraggableHudModuleProps> = ({
  elementKey,
  label,
  hud,
  isEditingHud,
  isSelected,
  originClass = 'origin-top-left',
  className = '',
  extraTransform = '',
  onSelect,
  onUpdateHud,
  children,
}) => {
  const tr = getHudElementTransform(hud, elementKey);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!tr.visible && !isEditingHud) return null;

  const combinedScale = Math.max(0.55, Math.min(1.6, (hud.hudScale || 1) * tr.scale));
  const combinedOpacity = tr.visible
    ? Math.max(0.25, Math.min(1, (hud.hudOpacity || 1) * tr.opacity))
    : 0.35;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditingHud) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect?.(elementKey);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: tr.x,
      origY: tr.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditingHud || !dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-260, Math.min(260, Math.round(dragRef.current.origX + dx)));
    const nextY = Math.max(-240, Math.min(240, Math.round(dragRef.current.origY + dy)));
    onUpdateHud?.(patchHudElement(hud, elementKey, { x: nextX, y: nextY }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current = null;
  };

  const transformStr = `${extraTransform ? `${extraTransform} ` : ''}translate(${tr.x}px, ${tr.y}px) scale(${combinedScale})`;

  return (
    <div
      data-testid={`hud-module-${elementKey}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        opacity: combinedOpacity,
        transform: transformStr,
      }}
      className={`relative ${originClass} ${className} ${
        isEditingHud
          ? `pointer-events-auto cursor-move touch-none rounded p-0.5 ${
              isSelected
                ? 'ring-2 ring-[#f59e0b] bg-[#f59e0b]/10'
                : 'ring-1 ring-dashed ring-[#64748b]/80 hover:ring-[#fde047]'
            }`
          : ''
      }`}
    >
      {isEditingHud && (
        <div
          className={`absolute -top-4 left-0 z-30 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase flex items-center gap-1 whitespace-nowrap pointer-events-none ${
            isSelected ? 'bg-[#d97706] text-[#090c0a]' : 'bg-[#1b221e] text-[#cbd5e1] border border-[#334036]'
          }`}
        >
          <Move className="w-2.5 h-2.5" />
          <span>{label}{!tr.visible ? ' (Hidden)' : ''}</span>
        </div>
      )}
      <div className={isEditingHud ? 'pointer-events-none' : ''}>{children}</div>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  sim,
  characterName,
  onlineCount,
  isMuted,
  onToggleMute,
  onAttack,
  onAttackStart,
  onAttackEnd,
  onInteract,
  onDodge,
  onToggleLockTarget,
  onReload,
  onZoomChange,
  onToggleFlashlight,
  onCycleWeather,
  onCyclePixelResolution,
  onOpenModal,
  onOpenMarkasUpgrade,
  onSendTacticalPing,
  onStartNextStage,
  onStartStageNow,
  onToggleStageMode,
  onConfirmBuildPlacement,
  onCancelBuildPlacement,
  onEquipNextWeapon,
  onQuickUseHotbarItem,
  quickSlots,
  hudSettings,
  isEditingHud = false,
  selectedHudElement = 'vitals',
  onSelectHudElement,
  onUpdateHudSettings,
  onActivateQuickSlot,
  onOpenHudEditor,
  onSaveProgress,
  saveStatusText,
  cloudSyncState,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isTouchDevice, isPortrait, viewportW, viewportH } = useMobileDeviceState();
  const hud: HudSettings = hudSettings || sim.hudSettings || DEFAULT_HUD_SETTINGS;
  const activeQuickSlots: QuickSlotBinding[] = quickSlots || sim.quickSlots || DEFAULT_QUICK_SLOTS;

  useEffect(() => {
    sim.isTouchDevice = isTouchDevice;
  }, [sim, isTouchDevice]);

  useEffect(() => {
    if (isEditingHud) setMenuOpen(false);
  }, [isEditingHud]);

  useEffect(() => {
    if (menuOpen) setArtStyle(getSpriteAtlasMode());
  }, [menuOpen]);

  const attrs = sim.attributes;
  const equippedWeapon =
    sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
    sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
  const equippedDef = equippedWeapon
    ? INDONESIAN_ITEMS[equippedWeapon.itemCode]
    : INDONESIAN_ITEMS.parang_baja;
  const isRangedWeapon = equippedDef?.weaponStats?.type === 'ranged';
  const ammoCode = equippedDef?.weaponStats?.ammoCode || 'amunisi_9mm';
  const reserveAmmoCount = isRangedWeapon
    ? sim.inventory.filter((i) => i.itemCode === ammoCode).reduce((s, i) => s + i.quantity, 0)
    : 0;
  const loadedMagCount = equippedWeapon?.ammoLoaded ?? equippedDef?.weaponStats?.ammoCapacity ?? 0;
  const maxMagCount = equippedDef?.weaponStats?.ammoCapacity ?? 15;
  const wepDurabilityPct = equippedWeapon
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round((equippedWeapon.durability / (equippedDef?.maxDurability || 100)) * 100)
        )
      )
    : 100;

  const [artStyle, setArtStyle] = useState<SpriteAtlasMode>(() => getSpriteAtlasMode());
  const weatherMeta = getWeatherIndicatorMeta(sim.weather);
  const dayPhaseMeta = getDayNightPhaseMeta(sim.timeOfDay);
  const pixelMeta = getPixelResolutionMeta(sim.pixelResolutionMode || 'PIXEL_32BIT');

  const mainBase = (sim.buildings || []).find((b) => b.isMainBase) || (sim.buildings || [])[0];
  const selectedBuilding =
    (sim.selectedBuildingId && (sim.buildings || []).find((b) => b.id === sim.selectedBuildingId)) ||
    null;
  const siege = sim.baseSiegeState;

  const playerHpPct = Math.max(0, Math.min(100, Math.round(attrs.health)));
  const playerStmPct = Math.max(0, Math.min(100, Math.round(attrs.stamina)));
  const playerHungerPct = Math.max(0, Math.min(100, Math.round(attrs.hunger)));
  const playerThirstPct = Math.max(0, Math.min(100, Math.round(attrs.thirst)));
  const playerInfectionPct = Math.max(0, Math.min(100, Math.round(attrs.infection || 0)));

  const hours = Math.floor(sim.timeOfDay);
  const mins = Math.floor((sim.timeOfDay - hours) * 60);
  const timeFormatted = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  // Show Building Status ONLY contextually (clicked building OR base actively attacked)
  const inspectedBuilding =
    selectedBuilding ||
    (siege?.phase === 'SIEGE_ACTIVE' ||
    (mainBase?.lastDamagedAt && Date.now() - mainBase.lastDamagedAt < 5000)
      ? mainBase
      : null);

  const baseHp = Math.round(inspectedBuilding?.health ?? 1000);
  const baseMaxHp = Math.round(inspectedBuilding?.maxHealth ?? 1000);
  const baseHpPct = Math.max(0, Math.min(100, Math.round((baseHp / Math.max(1, baseMaxHp)) * 100)));

  const downedTeammate = Object.values(sim.remotePlayers || {}).find(
    (rp) => rp.vitalStatus === 'downed'
  );
  const activeEvent = (sim.dynamicEvents || []).find((e) => e.active && !e.resolved && !e.failed);
  const nearThreats = sim.nearbyThreatCount || 0;
  const isNight = dayPhaseMeta.phase === 'Malam';
  const lockedZombie = sim.lockedTargetZombieId
    ? sim.zombies.find((z) => z.id === sim.lockedTargetZombieId && z.state !== 'Dead' && z.health > 0) || null
    : null;

  // Active status effects (shown ONLY when triggered!)
  const statusEffects: Array<{ id: string; label: string; tone: string; testId?: string }> = [];
  if (attrs.bleeding) statusEffects.push({ id: 'bleed', label: 'BLEEDING', tone: 'bg-[#7f1d1d] border-[#ef4444] text-white' });
  if (playerInfectionPct > 0) {
    statusEffects.push({
      id: 'infected',
      label: `INFECT ${playerInfectionPct}%`,
      tone: playerInfectionPct > 40 ? 'bg-[#7f1d1d] border-[#ef4444] text-[#fecaca]' : 'bg-[#2c3a14] border-[#84cc16] text-[#d9f99d]',
    });
  }
  if (attrs.isSakit) statusEffects.push({ id: 'sakit', label: 'FEVER', tone: 'bg-[#7c2d12] border-[#f97316] text-[#fed7aa]', testId: 'status-sakit-badge' });
  if (playerHungerPct < 25) statusEffects.push({ id: 'hungry', label: 'STARVING', tone: 'bg-[#713f12] border-[#eab308] text-[#fef08a]' });
  if (playerThirstPct < 25) statusEffects.push({ id: 'thirst', label: 'DEHYDRATED', tone: 'bg-[#0c4a6e] border-[#38bdf8] text-[#bae6fd]' });
  if (attrs.fatigue > 75) statusEffects.push({ id: 'fatigue', label: 'EXHAUSTED', tone: 'bg-[#27272a] border-[#71717a] text-[#e4e4e7]' });
  if (sim.isCrouching) statusEffects.push({ id: 'stealth', label: 'STEALTH', tone: 'bg-[#17211a] border-[#4ade80]/60 text-[#bbf7d0]' });

  // Live Loot Feed (auto-dismisses after durationMs — keep ultra slim on mobile)
  const nowMs = Date.now();
  const visibleLootFeed =
    (hud.showLootFeed ?? true)
      ? (sim.lootNotifications || [])
          .filter((n) => nowMs - n.createdAt < n.durationMs)
          .slice(0, isTouchDevice ? 2 : 4)
      : [];

  const WeatherIcon =
    sim.weather === 'Badai'
      ? CloudLightning
      : sim.weather === 'Hujan'
      ? CloudRain
      : sim.weather === 'Kabut'
      ? CloudFog
      : sim.weather === 'Mendung'
      ? Cloud
      : Sun;

  const PhaseIcon =
    dayPhaseMeta.phase === 'Malam'
      ? Moon
      : dayPhaseMeta.phase === 'Sore'
      ? Sunset
      : Sun;

  const openAndCloseMenu = (
    modal:
      | 'inventory'
      | 'storage'
      | 'crafting'
      | 'map'
      | 'multiplayer'
      | 'journal'
      | 'achievements'
      | 'npc'
      | 'settings'
      | 'character'
      | 'perks'
      | 'leaderboard'
      | 'daily'
  ) => {
    setMenuOpen(false);
    onOpenModal(modal);
  };

  const renderQuickSlotButton = (qs: QuickSlotBinding, compactMode = false) => {
    const def = qs.itemCode ? INDONESIAN_ITEMS[qs.itemCode] : null;
    const liveQty = qs.itemCode
      ? sim.inventory.filter((i) => i.itemCode === qs.itemCode).reduce((s, i) => s + i.quantity, 0)
      : 0;
    const isEq = Boolean(
      qs.itemCode && sim.inventory.some((i) => i.itemCode === qs.itemCode && i.isEquipped)
    );
    const cdEnds = sim.quickSlotCooldowns?.[qs.slotIndex] || 0;
    const cdRemainMs = Math.max(0, cdEnds - nowMs);
    const cdPct = cdRemainMs > 0 ? Math.min(100, Math.round((cdRemainMs / 900) * 100)) : 0;

    return (
      <button
        key={qs.slotIndex}
        type="button"
        tabIndex={-1}
        data-testid={`quickslot-btn-${qs.slotIndex + 1}`}
        onClick={(e) => {
          e.currentTarget.blur();
          if (!isEditingHud) onActivateQuickSlot?.(qs.slotIndex);
        }}
        title={
          def
            ? `[${qs.slotIndex + 1}] ${def.name} (x${liveQty})`
            : `[${qs.slotIndex + 1}] Empty — Bind in Inventory`
        }
        className={`relative overflow-hidden ${
          compactMode ? 'h-9 min-w-[40px] px-1.5' : 'h-10 min-w-[44px] px-2'
        } flex flex-col items-center justify-center border rounded text-xs font-mono cursor-pointer transition-colors ${
          isEq
            ? 'bg-[#1c281f] border-[#d97706] text-white'
            : liveQty > 0
            ? 'bg-[#131815] hover:bg-[#1e2621] border-[#2d3630] text-[#ebe7df]'
            : 'bg-[#0d100e] border-[#1f2621] text-[#555e57]'
        }`}
      >
        {cdPct > 0 && (
          <div
            className="absolute inset-x-0 bottom-0 bg-[#d97706]/35 pointer-events-none"
            style={{ height: `${cdPct}%` }}
          />
        )}
        <span className="absolute top-0.5 left-1 text-[8px] text-[#78827a] font-bold">
          {qs.slotIndex + 1}
        </span>
        <span className="text-sm leading-none relative z-10 flex items-center justify-center">
          {def ? <PixelItemIcon itemCode={qs.itemCode} category={def.category} size={15} /> : '·'}
        </span>
        {def && (
          <span className="text-[9px] tabular-nums leading-none mt-0.5 text-[#cbd5e1] relative z-10">
            {liveQty}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Critical Low-HP / High-Infection Vignette */}
      {((attrs.health < 30 && attrs.health > 0) || playerInfectionPct >= 65) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow:
              attrs.health < 30
                ? 'inset 0 0 90px rgba(153, 27, 27, 0.72)'
                : 'inset 0 0 70px rgba(77, 124, 15, 0.45)',
          }}
        />
      )}

      {/* Auto-Dismiss Concise System Toast Notifications */}
      <ToastOverlay toasts={sim.toasts || []} />

      {/* INTERACTIVE BASE BUILDING PLACEMENT CONFIRMATION BAR */}
      {sim.pendingBuildPlacement && (
        <div
          data-testid="hud-build-placement-bar"
          className={`fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-md border shadow-2xl font-mono text-xs max-w-[92vw] ${
            sim.pendingBuildPlacement.isValid
              ? 'bg-[#0d1f14]/95 border-[#4ade80] text-[#dcfce7]'
              : 'bg-[#280e10]/95 border-[#f87171] text-[#fee2e2]'
          }`}
        >
          <Hammer className="w-4 h-4 shrink-0 text-[#fde047]" />
          <div className="flex flex-col leading-tight">
            <span className="font-bold text-white">
              Preview: {sim.pendingBuildPlacement.name}
            </span>
            <span className="text-[10px] opacity-90">
              {sim.pendingBuildPlacement.isValid
                ? 'Lokasi valid · Arahkan kursor, Klik / [E] untuk pasang'
                : sim.pendingBuildPlacement.invalidReason || 'Lokasi terhalang'}
            </span>
          </div>
          <button
            type="button"
            data-testid="hud-build-confirm-btn"
            disabled={!sim.pendingBuildPlacement.isValid}
            onClick={() => {
              if (sim.pendingBuildPlacement && sim.pendingBuildPlacement.isValid) {
                onConfirmBuildPlacement?.(sim.pendingBuildPlacement);
              }
            }}
            className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
              sim.pendingBuildPlacement.isValid
                ? 'bg-[#16a34a] hover:bg-[#22c55e] border-[#86efac] text-white'
                : 'bg-[#27272a] border-[#3f3f46] text-[#71717a] cursor-not-allowed'
            }`}
          >
            Pasang [E]
          </button>
          <button
            type="button"
            data-testid="hud-build-cancel-btn"
            onClick={() => {
              sim.pendingBuildPlacement = null;
              onCancelBuildPlacement?.();
            }}
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/70 text-white cursor-pointer"
          >
            Batal [Esc]
          </button>
        </div>
      )}

      {/* TOP BAR: Vitals + Minimap (Left), Clock/Weather + Threat + Pause/Menu (Right) */}
      <div className="flex items-start justify-between safe-pt safe-px sm:px-3 sm:pt-2.5 gap-1.5 sm:gap-2">
        {/* TOP-LEFT COLUMN: Desktop Vitals + Minimap, OR Clean Free Fire Mobile Minimap-Only Corner */}
        <div className="flex flex-col items-start gap-1.5 min-w-0">
          {/* 1. DESKTOP VITALS MODULE (Hidden on touch devices — Free Fire mobile uses 1 single compact HP box at bottom!) */}
          {!isTouchDevice && (
          <DraggableHudModule
            elementKey="vitals"
            label="Vitals"
            hud={hud}
            isEditingHud={isEditingHud}
            isSelected={selectedHudElement === 'vitals'}
            originClass="origin-top-left"
            className="pointer-events-auto"
            onSelect={onSelectHudElement}
            onUpdateHud={onUpdateHudSettings}
          >
            <div
              data-testid="hud-vitals-bar"
              className="bg-[#0c0f0d]/92 border border-[#2a332d] rounded px-2 sm:px-2.5 py-1.5 space-y-1 shadow-md"
            >
              {/* Primary Row: HP & Stamina */}
              <div className="flex items-center gap-2 sm:gap-2.5">
                {/* HP */}
                <div className="flex items-center gap-1.5" title="Health">
                  <Heart
                    className={`w-3.5 h-3.5 shrink-0 ${
                      playerHpPct <= 25 ? 'text-[#ef4444] animate-pulse' : 'text-[#dc2626]'
                    }`}
                  />
                  <div
                    className={`${
                      isTouchDevice ? 'w-12' : 'w-20 lg:w-28'
                    } h-2.5 bg-[#171c19] border border-[#2d3630] rounded-xs overflow-hidden`}
                  >
                    <div
                      className={`h-full transition-all ${
                        playerHpPct > 50
                          ? 'bg-[#b91c1c]'
                          : playerHpPct > 25
                          ? 'bg-[#d97706]'
                          : 'bg-[#ef4444] animate-pulse'
                      }`}
                      style={{ width: `${playerHpPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#fca5a5] tabular-nums w-6">
                    {playerHpPct}
                  </span>
                </div>

                {/* Stamina */}
                <div className="flex items-center gap-1.5 border-l border-[#252e28] pl-2" title="Stamina">
                  <Zap className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
                  <div
                    className={`${
                      isTouchDevice ? 'w-10' : 'w-14 lg:w-20'
                    } h-2 bg-[#171c19] border border-[#2d3630] rounded-xs overflow-hidden`}
                  >
                    <div
                      className="h-full bg-[#ca8a04] transition-all"
                      style={{ width: `${playerStmPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#fde047] tabular-nums">
                    {playerStmPct}%
                  </span>
                </div>
              </div>

              {/* Secondary Survival Row: Hunger, Thirst & Infection */}
              <div
                data-testid="hud-survival-needs"
                className="flex items-center gap-2 sm:gap-3 pt-0.5 border-t border-[#1e2621] text-[10px] font-mono"
              >
                <div className="flex items-center gap-1" title="Hunger">
                  <Utensils
                    className={`w-3 h-3 shrink-0 ${
                      playerHungerPct < 25 ? 'text-[#ef4444]' : 'text-[#86efac]'
                    }`}
                  />
                  {!isTouchDevice && (
                    <div className="w-10 h-1.5 bg-[#171c19] rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${playerHungerPct < 25 ? 'bg-[#ef4444]' : 'bg-[#22c55e]'}`}
                        style={{ width: `${playerHungerPct}%` }}
                      />
                    </div>
                  )}
                  <span
                    className={`tabular-nums font-semibold ${
                      playerHungerPct < 25 ? 'text-[#fca5a5]' : 'text-[#cbd5e1]'
                    }`}
                  >
                    {playerHungerPct}%
                  </span>
                </div>

                <div className="flex items-center gap-1" title="Thirst">
                  <Droplets
                    className={`w-3 h-3 shrink-0 ${
                      playerThirstPct < 25 ? 'text-[#ef4444]' : 'text-[#38bdf8]'
                    }`}
                  />
                  {!isTouchDevice && (
                    <div className="w-10 h-1.5 bg-[#171c19] rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${playerThirstPct < 25 ? 'bg-[#ef4444]' : 'bg-[#0284c7]'}`}
                        style={{ width: `${playerThirstPct}%` }}
                      />
                    </div>
                  )}
                  <span
                    className={`tabular-nums font-semibold ${
                      playerThirstPct < 25 ? 'text-[#fca5a5]' : 'text-[#cbd5e1]'
                    }`}
                  >
                    {playerThirstPct}%
                  </span>
                </div>

                <div className="flex items-center gap-1" title="Infection Level">
                  <Skull
                    className={`w-3 h-3 shrink-0 ${
                      playerInfectionPct > 40
                        ? 'text-[#ef4444] animate-pulse'
                        : playerInfectionPct > 0
                        ? 'text-[#a3e635]'
                        : 'text-[#64748b]'
                    }`}
                  />
                  <span
                    data-testid="hud-infection-value"
                    className={`tabular-nums font-semibold ${
                      playerInfectionPct > 40
                        ? 'text-[#fca5a5]'
                        : playerInfectionPct > 0
                        ? 'text-[#bef264]'
                        : 'text-[#8a948c]'
                    }`}
                  >
                    {playerInfectionPct}%
                  </span>
                </div>
              </div>

              {/* Active Status Effects & Survivor Level XP Mini-Row */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 border-t border-[#1e2621]">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-level-badge"
                  disabled={isEditingHud}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) onOpenModal('perks');
                  }}
                  title="Buka Survivor Level & Perk Tree"
                  className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[#2a1d08] hover:bg-[#3f2c0d] border border-[#d97706]/80 text-[9px] font-mono font-bold text-[#fde047] cursor-pointer"
                >
                  <span>LV.{sim.progression?.level || 1}</span>
                  <div className="w-12 h-1.5 bg-[#121714] rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-[#facc15]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            ((sim.progression?.xp || 0) /
                              Math.max(1, getXpRequiredForLevel(sim.progression?.level || 1))) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  {(sim.progression?.perkPoints || 0) > 0 && (
                    <span className="text-[#4ade80]">+{sim.progression?.perkPoints}P</span>
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-1">
                  {(sim.activeFoodBuffs || []).map((buff) => (
                    <span
                      key={buff.id}
                      data-testid={`hud-buff-${buff.id}`}
                      title={`${buff.label} (${Math.ceil(buff.remainingSeconds)}d)`}
                      className="px-1 py-0.5 rounded bg-[#102619] border border-[#22c55e]/60 text-[9px] font-mono text-[#bbf7d0] leading-none"
                    >
                      {buff.icon} {Math.ceil(buff.remainingSeconds)}s
                    </span>
                  ))}
                  {statusEffects.map((st) => (
                    <span
                      key={st.id}
                      data-testid={st.testId}
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold leading-none ${st.tone}`}
                    >
                      {st.label}
                    </span>
                  ))}
                  {(() => {
                    const carryKg = calculateInventoryWeight(sim.inventory);
                    const eqBonuses = calculateEquipmentBonuses(sim.inventory);
                    const maxKg =
                      15 +
                      ((sim.skills?.Strength || 1) - 1) * 2 +
                      eqBonuses.backpackBonusKg +
                      (sim.perkModifiers?.extraCarryKg || 0) +
                      (sim.metaUpgradeBonuses?.carryKgBonus || 0);
                    const ratio = carryKg / Math.max(1, maxKg);
                    if (ratio < 0.85) return null;
                    const overload = ratio >= 1.0;
                    return (
                      <span
                        data-testid="hud-overweight-badge"
                        title={`Tas Berat: ${carryKg.toFixed(1)}/${maxKg.toFixed(0)}kg — Kecepatan lari melambat!`}
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold leading-none ${
                          overload
                            ? 'bg-[#450a0a] border-[#ef4444] text-[#fecaca]'
                            : 'bg-[#422006] border-[#f59e0b] text-[#fde68a]'
                        }`}
                      >
                        🎒 {overload ? 'OVERLOAD' : 'TAS BERAT'} {Math.round(ratio * 100)}%
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
          </DraggableHudModule>
          )}

          {/* 2. MINIMAP MODULE (Always visible top-left Free Fire radar — tap to open World Map) */}
          <DraggableHudModule
            elementKey="minimap"
            label="Minimap"
            hud={hud}
            isEditingHud={isEditingHud}
            isSelected={selectedHudElement === 'minimap'}
            originClass="origin-top-left"
            className="pointer-events-auto"
            onSelect={onSelectHudElement}
            onUpdateHud={onUpdateHudSettings}
          >
            <PixelMinimap
              sim={sim}
              compact={isTouchDevice}
              onClickMap={() => {
                if (!isEditingHud) onOpenModal('map');
              }}
            />
          </DraggableHudModule>

          {/* CONTEXTUAL BUILDING INSPECTOR (Hidden on mobile unless actively under siege!) */}
          {inspectedBuilding && !isEditingHud && (!isTouchDevice || siege?.phase === 'SIEGE_ACTIVE') && (
            <div
              data-testid="hud-markas-status"
              className="pointer-events-auto flex items-center gap-2 bg-[#0c0f0d]/95 border border-[#d97706]/80 rounded px-2.5 py-1 text-[11px] font-mono"
            >
              <span className="font-bold text-[#fde047] truncate max-w-[140px]">
                {inspectedBuilding.isMainBase ? 'Main Base' : inspectedBuilding.name}
              </span>
              <span className="text-[#a8a29e]">Lv.{inspectedBuilding.level || 1}</span>
              <div className="w-14 h-2 bg-[#171c19] border border-[#2d3630] overflow-hidden">
                <div
                  className={`h-full ${
                    baseHpPct > 55 ? 'bg-[#22c55e]' : baseHpPct > 25 ? 'bg-[#f59e0b]' : 'bg-[#ef4444]'
                  }`}
                  style={{ width: `${baseHpPct}%` }}
                />
              </div>
              <span className="text-[#86efac] tabular-nums">
                {baseHp}/{baseMaxHp}
              </span>
              {inspectedBuilding.isMainBase && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-markas-upgrade-open-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (onOpenMarkasUpgrade) onOpenMarkasUpgrade();
                    else onOpenModal('crafting');
                  }}
                  className="px-2 py-0.5 bg-[#ca8a04] hover:bg-[#eab308] text-[#090c0a] font-bold rounded cursor-pointer"
                >
                  Upgrade
                </button>
              )}
              {sim.selectedBuildingId && (
                <button
                  type="button"
                  onClick={() => {
                    sim.selectedBuildingId = null;
                  }}
                  className="text-[#949e95] hover:text-white cursor-pointer"
                  aria-label="Close building info"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* TOP-RIGHT COLUMN: Day/Night + Weather Module, Urgent Threat Alerts, Pause & Menu */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            {/* 3. ENVIRONMENT MODULE (Day/Night Clock + Weather — Compact & Draggable) */}
            <DraggableHudModule
              elementKey="environment"
              label="Clock & Weather"
              hud={hud}
              isEditingHud={isEditingHud}
              isSelected={selectedHudElement === 'environment'}
              originClass="origin-top-right"
              className="pointer-events-auto"
              onSelect={onSelectHudElement}
              onUpdateHud={onUpdateHudSettings}
            >
              <div
                data-testid="hud-environment-bar"
                className="flex items-center gap-2 h-9 px-2 sm:px-2.5 bg-[#0c0f0d]/92 border border-[#2a332d] rounded text-[10px] sm:text-[11px] font-mono text-[#ebe7df]"
              >
                <div className="flex items-center gap-1" title={`${dayPhaseMeta.phase} · Day ${sim.dayCount}`}>
                  <PhaseIcon className={`w-3.5 h-3.5 shrink-0 ${isNight ? 'text-[#93c5fd]' : 'text-[#f59e0b]'}`} />
                  <span className="font-bold text-white hidden sm:inline">D{sim.dayCount}</span>
                  <span className="tabular-nums font-semibold">{timeFormatted}</span>
                  <span
                    data-testid="hud-daily-loop-phase"
                    className="hidden lg:inline text-[9px] px-1.5 py-0.5 rounded bg-[#161e18] border border-[#28352c] text-[#94a398]"
                  >
                    {dayPhaseMeta.phase === 'Pagi'
                      ? 'Pagi · Persiapan'
                      : dayPhaseMeta.phase === 'Siang'
                      ? 'Siang · Eksplorasi'
                      : dayPhaseMeta.phase === 'Sore'
                      ? 'Sore · Markas'
                      : 'Malam · Bertahan'}
                  </span>
                </div>
                <div className="hidden xs:flex sm:flex items-center gap-1 border-l border-[#252e28] pl-2" title={`Weather: ${weatherMeta.label}`}>
                  <WeatherIcon className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                  {!isTouchDevice && <span className="hidden md:inline text-[#cbd5e1]">{weatherMeta.label}</span>}
                </div>
              </div>
            </DraggableHudModule>

            {/* Pause & Menu Controls */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-pause-btn"
                disabled={isEditingHud}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!isEditingHud) onOpenModal('pause');
                }}
                title="Pause [Esc]"
                className="h-9 px-2.5 sm:px-3 flex items-center gap-1.5 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#ef4444]/50 rounded text-xs font-mono font-bold text-white cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-hamburger-btn"
                disabled={isEditingHud}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!isEditingHud) setMenuOpen((prev) => !prev);
                }}
                title="Game Menu"
                className={`h-9 px-2.5 sm:px-3 flex items-center gap-1.5 rounded border text-xs font-mono font-bold cursor-pointer transition-colors shrink-0 disabled:opacity-50 ${
                  menuOpen
                    ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a]'
                    : 'bg-[#101412]/92 hover:bg-[#1b221e] border-[#2d3630] text-[#ebe7df]'
                }`}
              >
                {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span className="hidden sm:inline">Menu</span>
              </button>
            </div>
          </div>

          {/* CONTEXTUAL ZOMBIE / WAVE / EVENT THREAT ALERTS (Only when urgent or in peaceful prep!) */}
          {!isEditingHud && (
            <div className="pointer-events-auto flex flex-col items-end gap-1">
              {sim.outbreakState && sim.outbreakState.phase !== 'OUTBREAK_ACTIVE' && (
                <div
                  data-testid="outbreak-phase-pill"
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[10px] font-mono font-bold shadow ${
                    sim.outbreakState.phase === 'OUTBREAK_WARNING'
                      ? 'bg-[#7f1d1d]/95 border-[#ef4444] text-[#fecaca] animate-pulse'
                      : 'bg-[#0e2618]/92 border-[#22c55e]/70 text-[#bbf7d0]'
                  }`}
                >
                  <span>
                    {sim.outbreakState.phase === 'OUTBREAK_WARNING'
                      ? `⚠️ ROMBONGAN ZOMBIE MENDEKAT`
                      : `🕊️ ZONA TENANG · Persiapan`}
                  </span>
                  <span className="tabular-nums text-white">
                    {String(Math.floor(Math.max(0, sim.outbreakState.remainingSeconds) / 60)).padStart(2, '0')}:
                    {String(Math.floor(Math.max(0, sim.outbreakState.remainingSeconds) % 60)).padStart(2, '0')}
                  </span>
                </div>
              )}
              {siege?.phase === 'SIEGE_ACTIVE' && (
                <div
                  data-testid="hud-siege-alert"
                  className="flex flex-col items-end px-2.5 py-1.5 bg-[#7f1d1d]/95 border border-[#ef4444] rounded text-[10px] font-mono text-white shadow-lg animate-pulse"
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {(siege.raidType || 'RAID').toUpperCase()} #{siege.waveNumber} · {siege.zombiesRemainingInWave} HOSTILES
                    </span>
                  </div>
                  <div className="text-[9px] text-[#fecaca]">
                    Threat: {siege.threatLevel || 'HIGH'} · Arah: {siege.approachDir || 'N'}
                  </div>
                </div>
              )}

              {siege?.phase === 'SIEGE_WARNING' && (
                <div
                  data-testid="hud-siege-alert"
                  className="flex flex-col items-end px-2.5 py-1.5 bg-[#7c2d12]/95 border border-[#f97316] rounded text-[10px] font-mono text-[#fed7aa] shadow-lg"
                >
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                    <span>WARNING: ZOMBIE HORDE APPROACHING</span>
                  </div>
                  <div className="text-[9px] text-[#fde047] tabular-nums">
                    ETA {String(Math.floor(siege.countdownSeconds / 60)).padStart(2, '0')}:
                    {String(Math.floor(siege.countdownSeconds % 60)).padStart(2, '0')} · Threat:{' '}
                    {siege.threatLevel || 'HIGH'} · Arah: {siege.approachDir || 'N'}
                  </div>
                </div>
              )}

              {siege?.phase === 'REPAIR_PHASE' && siege.lastRaidSummary && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-raid-summary"
                  onClick={() => (onOpenMarkasUpgrade ? onOpenMarkasUpgrade() : onOpenModal('crafting'))}
                  className="flex flex-col items-end px-2.5 py-1.5 bg-[#122619]/95 hover:bg-[#193523] border border-[#22c55e] rounded text-[10px] font-mono text-[#dcfce7] cursor-pointer shadow-lg"
                >
                  <span className="font-bold text-[#4ade80]">
                    ✓ RAID #{siege.lastRaidSummary.waveNumber} SELESAI · {siege.lastRaidSummary.zombiesDefeated} KILLS
                  </span>
                  <span className="text-[9px] text-[#bbf7d0]">
                    Kerusakan Markas: -{siege.lastRaidSummary.baseDamageTaken} HP · Klik Perbaiki
                  </span>
                </button>
              )}

              {/* Contextual Active Crafting Queue / Output Buffer Pill */}
              {((sim.craftingWorkbench?.queue?.length || 0) > 0 ||
                (sim.craftingWorkbench?.outputStorage?.length || 0) > 0) && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-crafting-queue-pill"
                  onClick={() => onOpenModal('crafting')}
                  className="flex flex-col items-end gap-0.5 px-2.5 py-1 bg-[#141a16]/95 hover:bg-[#1e2721] border border-[#eab308]/80 rounded text-[10px] font-mono text-[#fef08a] cursor-pointer shadow"
                >
                  {sim.craftingWorkbench && sim.craftingWorkbench.queue.length > 0 ? (
                    <>
                      <span className="font-bold truncate max-w-[200px]">
                        ⚒️ {sim.craftingWorkbench.queue[0].name} (
                        {Math.max(
                          0,
                          sim.craftingWorkbench.queue[0].totalSeconds -
                            sim.craftingWorkbench.queue[0].elapsedSeconds
                        ).toFixed(1)}
                        d)
                      </span>
                      <div className="w-28 h-1 bg-[#0b0f0c] rounded overflow-hidden">
                        <div
                          className="h-full bg-[#eab308]"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (sim.craftingWorkbench.queue[0].elapsedSeconds /
                                  Math.max(0.1, sim.craftingWorkbench.queue[0].totalSeconds)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </>
                  ) : (
                    <span className="font-bold text-[#86efac]">
                      📦 Output Workbench Siap ({sim.craftingWorkbench?.outputStorage.length})
                    </span>
                  )}
                </button>
              )}

              {!siege?.phase?.startsWith('SIEGE') && nearThreats >= 3 && (
                <div
                  data-testid="hud-threat-warning"
                  className="flex items-center gap-1.5 px-2 py-1 bg-[#3f1414]/92 border border-[#dc2626]/80 rounded text-[10px] font-mono font-bold text-[#fca5a5]"
                >
                  <AlertTriangle className="w-3 h-3 text-[#ef4444] shrink-0" />
                  <span>HOSTILES NEARBY ({nearThreats})</span>
                </div>
              )}

              {downedTeammate && (
                <div className="px-2.5 py-1 bg-[#7f1d1d] border border-[#ef4444] rounded text-[11px] font-mono font-bold text-white animate-pulse">
                  {downedTeammate.username} DOWN — REVIVE!
                </div>
              )}

              {!isTouchDevice && !siege?.phase?.startsWith('SIEGE') && !downedTeammate && activeEvent && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onOpenModal('journal')}
                  className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-[#141916]/92 hover:bg-[#1e2621] border border-[#d97706]/65 rounded text-[10px] font-mono text-[#fde047] cursor-pointer"
                  title="View active world event"
                >
                  <span>EVENT: {activeEvent.title}</span>
                </button>
              )}
            </div>
          )}

          {/* NON-INTRUSIVE LOOT NOTIFICATION FEED */}
          {visibleLootFeed.length > 0 && !isEditingHud && (
            <div
              data-testid="hud-loot-feed"
              className="flex flex-col items-end gap-1 mt-1 pointer-events-none"
            >
              {visibleLootFeed.map((ln) => (
                <div
                  key={ln.id}
                  className="flex items-center gap-1.5 px-2 py-1 bg-[#0c0f0d]/90 border border-[#2d3630] border-r-2 border-r-[#4ade80] rounded text-[10px] font-mono text-[#ebe7df]"
                >
                  <span>{ln.icon}</span>
                  <span className="text-[#4ade80] font-bold">+{ln.quantity}</span>
                  <span className="max-w-[140px] truncate">{ln.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TOP-CENTER CONTEXTUAL BOSS HP BAR, STAGE DEFENSE LEVEL BAR & EVACUATION COUNTDOWN */}
      {!isEditingHud && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none w-[min(86vw,290px)]">
          {(() => {
            const activeBoss = sim.activeBossId
              ? sim.zombies.find(
                  (z) => z.id === sim.activeBossId && z.state !== 'Dead' && z.health > 0
                )
              : null;
            if (!activeBoss) return null;
            const bossPct = Math.max(
              0,
              Math.min(100, Math.round((activeBoss.health / Math.max(1, activeBoss.maxHealth)) * 100))
            );
            const bossPhase = activeBoss.bossPhase || 1;
            const isEnraged = bossPhase >= 2;
            const bossKind = activeBoss.bossKind || 'brute';
            const barGrad =
              bossKind === 'abomination'
                ? 'from-[#16a34a] to-[#84cc16]'
                : bossKind === 'screamer'
                ? 'from-[#7e22ce] to-[#c084fc]'
                : bossKind === 'stalker'
                ? 'from-[#0284c7] to-[#38bdf8]'
                : isEnraged
                ? 'from-[#dc2626] to-[#f97316]'
                : 'from-[#b91c1c] to-[#ef4444]';
            return (
              <div
                data-testid="hud-boss-bar"
                className={`w-full px-3 py-1.5 rounded border shadow-xl ${
                  isEnraged
                    ? 'bg-[#2a0a0a]/95 border-[#ef4444]'
                    : 'bg-[#121614]/95 border-[#d97706]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold gap-2">
                  <span className="text-[#fecaca] uppercase truncate">
                    💀 {activeBoss.bossName || 'THE BRUTE'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] shrink-0 ${
                      bossPhase === 3
                        ? 'bg-[#9333ea] text-white animate-pulse'
                        : isEnraged
                        ? 'bg-[#dc2626] text-white animate-pulse'
                        : 'bg-[#78350f] text-[#fde047]'
                    }`}
                  >
                    {bossPhase === 3 ? 'PHASE 3 · APEX' : isEnraged ? 'PHASE 2 · ENRAGED' : 'PHASE 1'}
                  </span>
                </div>
                <div className="mt-1 h-2.5 bg-[#1c1917] border border-[#44403c] rounded-xs overflow-hidden">
                  <div
                    className={`h-full transition-all bg-gradient-to-r ${barGrad}`}
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
                <div className="text-[9px] font-mono text-[#cbd5e1] text-right mt-0.5 tabular-nums">
                  {Math.ceil(activeBoss.health)} / {activeBoss.maxHealth} HP
                </div>
              </div>
            );
          })()}

          {sim.campaignLevel && !sim.stageMode?.enabled && (() => {
            const cSpec = getCampaignLevelSpec(sim.campaignLevel);
            const kills = Math.min(cSpec.zombieTarget, sim.campaignKills || 0);
            const pct = Math.min(100, Math.round((kills / Math.max(1, cSpec.zombieTarget)) * 100));
            return (
              <div
                data-testid="hud-campaign-level-bar"
                className="w-full px-3 py-1.5 rounded bg-[#111613]/95 border border-[#eab308]/85 shadow-lg font-mono"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-bold text-[#fde047] flex items-center gap-1 truncate">
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>{cSpec.title}</span>
                  </span>
                  <span className="text-[#cbd5e1] tabular-nums shrink-0">
                    {sim.campaignBossDefeated
                      ? '✓ CLEAR'
                      : sim.campaignBossSpawned
                      ? '💀 KALAHKAN BOSS!'
                      : `Zombie ${kills}/${cSpec.zombieTarget}`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 bg-[#1b221e] rounded overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      sim.campaignBossDefeated
                        ? 'bg-[#22c55e]'
                        : sim.campaignBossSpawned
                        ? 'bg-[#ef4444]'
                        : 'bg-[#eab308]'
                    }`}
                    style={{ width: `${sim.campaignBossSpawned ? 100 : pct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {sim.stageMode?.enabled && (
            <div
              data-testid="hud-stage-bar"
              className="pointer-events-auto w-full px-3 py-1.5 rounded bg-[#111613]/95 border border-[#f59e0b]/85 shadow-lg flex items-center justify-between gap-2 font-mono"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#fde047] uppercase truncate">
                  STAGE LEVEL {sim.stageMode.stageLevel} ·{' '}
                  {getStageLevelSpec(sim.stageMode.stageLevel).title.split('—')[1]?.trim() ||
                    'Defense'}
                </div>
                <div className="text-[10px] text-[#cbd5e1]">
                  {sim.stageMode.phase === 'prep'
                    ? `Persiapan: ${Math.ceil(sim.stageMode.prepSecondsLeft)} dtk`
                    : sim.stageMode.phase === 'combat'
                    ? `Zombie Tersisa: ${sim.stageMode.zombiesRemaining} / ${sim.stageMode.zombiesTotal}`
                    : `STAGE CLEAR! ${sim.stageMode.lastRewardText || ''}`}
                </div>
              </div>
              {sim.stageMode.phase === 'prep' && (
                <button
                  type="button"
                  data-testid="stage-start-now-btn"
                  onClick={() => onStartStageNow?.()}
                  className="px-2 py-1 rounded bg-[#d97706] hover:bg-[#f59e0b] text-[#090c0a] text-[10px] font-bold uppercase cursor-pointer shrink-0"
                >
                  Mulai
                </button>
              )}
              {sim.stageMode.phase === 'stage_clear' && (
                <button
                  type="button"
                  data-testid="stage-next-level-btn"
                  onClick={() => onStartNextStage?.()}
                  className="px-2.5 py-1 rounded bg-[#16a34a] hover:bg-[#22c55e] text-white text-[10px] font-bold uppercase cursor-pointer shrink-0"
                >
                  Lanjut Lv.{sim.stageMode.stageLevel + 1}
                </button>
              )}
            </div>
          )}

          {sim.evacuation?.status === 'holding' && (
            <div
              data-testid="hud-evacuation-bar"
              className="w-full px-3 py-1.5 rounded bg-[#0c1e2a]/95 border border-[#38bdf8] shadow-lg flex items-center justify-between font-mono text-[11px] text-[#e0f2fe]"
            >
              <span className="flex items-center gap-1.5 font-bold">
                <Radio className="w-3.5 h-3.5 text-[#38bdf8] animate-pulse" />
                HELIKOPTER EVAKUASI
              </span>
              <span className="font-black text-[#fde047] tabular-nums">
                {String(Math.floor(sim.evacuation.remainingSeconds / 60)).padStart(2, '0')}:
                {String(Math.ceil(sim.evacuation.remainingSeconds % 60)).padStart(2, '0')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* CLEAN SLIDE-OUT MENU DRAWER (Secondary Menus & Tools) */}
      <div
        data-testid="hud-sidebar-drawer"
        data-open={menuOpen ? 'true' : 'false'}
        className={`fixed top-12 sm:top-14 right-2 sm:right-3 bottom-2 sm:bottom-3 w-[min(86vw,320px)] bg-[#0e1210]/96 border border-[#2a332d] rounded z-30 flex flex-col transition-transform duration-150 pointer-events-auto ${
          menuOpen ? 'translate-x-0' : 'translate-x-[120%]'
        }`}
      >
        <div className="px-3.5 py-2.5 bg-[#141916] border-b border-[#252e28] flex items-center justify-between">
          <div>
            <div className="text-sm font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
              {characterName}
            </div>
            <div className="text-[11px] font-mono text-[#8a948c]">
              AFTERFALL · Day {sim.dayCount} · {timeFormatted} · {sim.difficulty || 'Normal'}
            </div>
          </div>
          <div className="px-2 py-1 bg-[#0b0e0c] border border-[#2d3630] rounded text-xs font-mono font-bold text-[#fde047]">
            {sim.currency || 0} KPN
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="sidebar-item-inventory"
              onClick={() => openAndCloseMenu('inventory')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <Backpack className="w-4 h-4 text-[#d97706]" />
              <span>Inventory</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-storage"
              onClick={() => openAndCloseMenu('storage')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <Archive className="w-4 h-4 text-[#38bdf8]" />
              <span>Storage</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-crafting"
              onClick={() => openAndCloseMenu('crafting')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <Hammer className="w-4 h-4 text-[#f97316]" />
              <span>Craft</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-upgrade"
              onClick={() => {
                setMenuOpen(false);
                if (onOpenMarkasUpgrade) onOpenMarkasUpgrade();
                else onOpenModal('crafting');
              }}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#1b1810] hover:bg-[#282315] border border-[#ca8a04] rounded text-[#fde047] font-bold cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Base Lv.{mainBase?.level || 1}</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-map"
              onClick={() => openAndCloseMenu('map')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-[#4ade80]" />
              <span>Map</span>
            </button>

            <button
              type="button"
              data-testid="open-journal-btn"
              onClick={() => openAndCloseMenu('journal')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <ScrollText className="w-4 h-4 text-[#fde047]" />
              <span>Quests</span>
            </button>

            <button
              type="button"
              onClick={() => openAndCloseMenu('multiplayer')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#93c5fd] cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>Co-op ({onlineCount})</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-edit-hud"
              onClick={() => {
                setMenuOpen(false);
                onOpenHudEditor?.();
              }}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#1d190f] hover:bg-[#2b2414] border border-[#d97706] rounded text-[#fde047] font-bold cursor-pointer"
            >
              <Sliders className="w-4 h-4" />
              <span>Edit HUD</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-perks"
              onClick={() => openAndCloseMenu('perks')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#231a0b] hover:bg-[#332510] border border-[#d97706] rounded text-[#fde047] font-bold cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Lv.{sim.progression?.level || 1} Perks</span>
            </button>

            <button
              type="button"
              data-testid="sidebar-item-settings"
              onClick={() => openAndCloseMenu('settings')}
              className="h-9 px-2.5 flex items-center gap-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[#ebe7df] cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#a8a29e]" />
              <span>Settings</span>
            </button>
          </div>

          {/* Co-op Tactical Quick-Ping Strip */}
          {onSendTacticalPing && (
            <div className="p-2 bg-[#111613] border border-[#242e27] rounded space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#94a3b8]">
                <Flag className="w-3 h-3 text-[#38bdf8]" />
                <span>Tactical Quick-Ping (Squad)</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { kind: 'help', label: '🆘 Help' },
                    { kind: 'boss', label: '💀 Boss' },
                    { kind: 'rally', label: '🚩 Rally' },
                    { kind: 'loot', label: '📦 Loot' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.kind}
                    type="button"
                    data-testid={`quick-ping-${p.kind}`}
                    onClick={() => {
                      onSendTacticalPing(p.kind);
                      setMenuOpen(false);
                    }}
                    className="h-7 px-1 bg-[#18201b] hover:bg-[#243028] border border-[#2f3c33] rounded text-[10px] text-[#e2e8f0] cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Survival Summary */}
          <div className="p-2.5 bg-[#121714] border border-[#242c27] rounded space-y-1.5 text-[11px]">
            <div className="flex justify-between text-[#a8a29e]">
              <span>Hunger / Thirst</span>
              <span className="text-[#ebe7df] font-bold">
                {playerHungerPct}% · {playerThirstPct}%
              </span>
            </div>
            <div className="flex justify-between text-[#a8a29e]">
              <span>Fatigue / Temp</span>
              <span className="text-[#ebe7df]">
                {Math.round(attrs.fatigue)}% · {attrs.bodyTemp.toFixed(1)}°C
              </span>
            </div>
            <div className="flex justify-between text-[#a8a29e]">
              <span>Infection</span>
              <span className={playerInfectionPct > 0 ? 'text-[#fca5a5] font-bold' : 'text-[#86efac]'}>
                {playerInfectionPct}%
              </span>
            </div>
          </div>

          {/* Quick Controls */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="dynamic-weather-indicator"
              onClick={() => onCycleWeather?.()}
              className="h-8 px-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[11px] text-[#ebe7df] truncate cursor-pointer"
              title="Cycle weather"
            >
              Weather: {weatherMeta.label}
            </button>
            <button
              type="button"
              data-testid="pixel-resolution-switcher"
              onClick={() => onCyclePixelResolution?.()}
              className="h-8 px-2 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[11px] text-[#86efac] truncate cursor-pointer"
              title="Switch pixel resolution [V]"
            >
              {pixelMeta.shortLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonClick();
                onToggleMute();
              }}
              className="h-8 px-2 flex items-center justify-center gap-1.5 bg-[#141916] hover:bg-[#1e2621] border border-[#2b342e] rounded text-[11px] text-[#ebe7df] cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{isMuted ? 'Muted' : 'Audio'}</span>
            </button>
            <div className="h-8 px-1.5 flex items-center justify-between bg-[#141916] border border-[#2b342e] rounded text-[11px] text-[#ebe7df]">
              <button
                type="button"
                onClick={() => onZoomChange?.(-0.1)}
                className="px-1.5 hover:text-[#fde047] cursor-pointer"
                title="Zoom Out [-]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-[#a8a29e] tabular-nums">
                {Math.round((sim.cameraZoom || 1.18) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => onZoomChange?.(0.1)}
                className="px-1.5 hover:text-[#fde047] cursor-pointer"
                title="Zoom In [+]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Graphics Art Style Switcher (32-Bit Default, Chibi, Anime, Watercolor, Style 3D, Pixel) */}
          <div className="p-2 bg-[#111613] border border-[#242e27] rounded space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-[#fde047]">
              Gaya Grafik (32-Bit / Chibi / Anime / 3D)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {GRAPHICS_ART_STYLES.map((st) => {
                const active =
                  artStyle === st.id || (st.id === 'style_32bit' && artStyle === 'atlas_hd');
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`hud-artstyle-${st.id}`}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSpriteAtlasMode(st.id);
                      setArtStyle(st.id);
                    }}
                    className={`h-7 px-1 rounded border text-[10px] font-bold truncate cursor-pointer ${
                      active
                        ? 'bg-[#14532d] border-[#22c55e] text-white'
                        : 'bg-[#161d18] border-[#2b362e] text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              onSaveProgress();
            }}
            className="w-full h-9 flex items-center justify-center gap-2 bg-[#14532d] hover:bg-[#166534] border border-[#4ade80]/50 rounded text-xs font-bold text-white cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveStatusText || 'Save Game'}</span>
          </button>
          {cloudSyncState && cloudSyncState !== 'idle' && (
            <div
              data-testid="hud-cloud-sync-status"
              className={`text-center text-[10px] font-mono ${
                cloudSyncState === 'synced'
                  ? 'text-[#4ade80]'
                  : cloudSyncState === 'syncing'
                  ? 'text-[#fde047]'
                  : 'text-[#fbbf24]'
              }`}
            >
              {cloudSyncState === 'synced'
                ? 'AFTERFALL Cloud Synced'
                : cloudSyncState === 'syncing'
                ? 'Syncing Cloud Save...'
                : 'Local Save Mode'}
            </div>
          )}
        </div>
      </div>

      {/* MOBILE VS DESKTOP CONTROL SEPARATION */}
      {isTouchDevice ? (
        hud.showMobileControls || isEditingHud ? (
          <MobileLandscapeHUD
            sim={sim}
            isPortrait={isPortrait}
            viewportW={viewportW}
            viewportH={viewportH}
            quickSlots={activeQuickSlots}
            hudSettings={hud}
            isEditingHud={isEditingHud}
            selectedHudElement={selectedHudElement}
            onSelectHudElement={onSelectHudElement}
            onUpdateHudSettings={onUpdateHudSettings}
            onActivateQuickSlot={onActivateQuickSlot}
            onAttackStart={() => (onAttackStart ? onAttackStart() : onAttack())}
            onAttackEnd={() => onAttackEnd?.()}
            onInteract={onInteract}
            onDodge={() => onDodge?.()}
            onToggleLockTarget={() => onToggleLockTarget?.()}
            onSwitchWeapon={onEquipNextWeapon}
            onReload={() => onReload?.()}
            onQuickUseItem={(cat) => onQuickUseHotbarItem?.(cat)}
            onOpenInventory={() => onOpenModal('inventory')}
            onOpenMarkasUpgrade={() => {
              if (onOpenMarkasUpgrade) onOpenMarkasUpgrade();
              else onOpenModal('crafting');
            }}
            onZoomChange={(delta) => onZoomChange?.(delta)}
          />
        ) : null
      ) : (
        <>
          {/* CONTEXTUAL LOCKED TARGET STATUS BAR (Only when Target Lock is active) */}
          {lockedZombie && !isEditingHud && (
            <div
              data-testid="hud-locked-target-pill"
              className="fixed left-1/2 top-14 sm:top-3 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-2 px-2.5 py-1 bg-[#140e0e]/94 border border-[#eab308] rounded font-mono text-[10px] sm:text-[11px] text-white shadow-md"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span className="uppercase font-bold text-[#fde047]">{lockedZombie.archetype}</span>
              <div className="w-16 h-2 bg-[#1c1917] border border-[#3f3f46] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#dc2626] transition-all"
                  style={{
                    width: `${Math.max(
                      2,
                      Math.min(100, Math.round((lockedZombie.health / Math.max(1, lockedZombie.maxHealth)) * 100))
                    )}%`,
                  }}
                />
              </div>
              <span className="tabular-nums text-[#fca5a5] font-bold">
                {Math.ceil(lockedZombie.health)}/{lockedZombie.maxHealth}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleLockTarget?.();
                }}
                className="px-1.5 py-0.5 bg-[#241f18] hover:bg-[#3a3022] border border-[#a16207] rounded text-[9px] text-[#fde047] cursor-pointer"
                title="Cycle Target [T]"
              >
                [T] Next
              </button>
            </div>
          )}

          {/* DESKTOP CONTEXTUAL INTERACTION PROMPT (hidden while Vehicle Dashboard or Build Placement is active to prevent overlap) */}
          {sim.interactionPrompt && !isEditingHud && !sim.drivingVehicleId && !sim.pendingBuildPlacement && (
            <div className="fixed left-1/2 bottom-20 -translate-x-1/2 pointer-events-auto">
              <button
                type="button"
                data-testid="hud-interact-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onInteract();
                }}
                className="h-9 px-4 bg-[#0f1310]/96 hover:bg-[#1b231d] border border-[#d97706] rounded text-xs font-mono font-bold text-[#fde047] shadow-lg cursor-pointer"
              >
                {sim.interactionPrompt}
              </button>
            </div>
          )}

          {/* 4. QUICK SLOTS MODULE (Floating when docked Top / Left / Right) */}
          {hud.quickSlotPosition !== 'bottom' && (
            <div
              className={`fixed z-20 ${
                hud.quickSlotPosition === 'top'
                  ? 'top-2.5 left-1/2 -translate-x-1/2'
                  : hud.quickSlotPosition === 'left'
                  ? 'left-2.5 top-1/2 -translate-y-1/2'
                  : 'right-2.5 top-1/2 -translate-y-1/2'
              }`}
            >
              <DraggableHudModule
                elementKey="quickSlots"
                label="Quick Slots"
                hud={hud}
                isEditingHud={isEditingHud}
                isSelected={selectedHudElement === 'quickSlots'}
                originClass="origin-center"
                className="pointer-events-auto"
                onSelect={onSelectHudElement}
                onUpdateHud={onUpdateHudSettings}
              >
                <div
                  data-testid="hud-quick-slots-floating"
                  className={`bg-[#0c0f0d]/92 border border-[#2a332d] rounded p-1.5 flex gap-1 ${
                    hud.quickSlotPosition === 'top' ? 'flex-row' : 'flex-col'
                  }`}
                >
                  {activeQuickSlots.map((qs) => renderQuickSlotButton(qs, true))}
                </div>
              </DraggableHudModule>
            </div>
          )}

          {/* 5. DESKTOP BOTTOM SURVIVAL DOCK: Active Weapon & Ammo Card + Quick Slots (1-6) + Combat Actions */}
          <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-end gap-2">
            {/* Active Weapon & Ammo Info Module */}
            <DraggableHudModule
              elementKey="weapon"
              label="Active Weapon"
              hud={hud}
              isEditingHud={isEditingHud}
              isSelected={selectedHudElement === 'weapon'}
              originClass="origin-bottom-left"
              className="pointer-events-auto"
              onSelect={onSelectHudElement}
              onUpdateHud={onUpdateHudSettings}
            >
              <div
                data-testid="hud-weapon-card"
                className="flex items-center gap-1.5 bg-[#0c0f0d]/94 border border-[#2a332d] rounded px-2 py-1.5 shadow-md"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) {
                      soundEngine.playInventoryClick();
                      onEquipNextWeapon();
                    }
                  }}
                  title="Switch Weapon [X]"
                  className="flex items-center gap-2 pr-1 text-left cursor-pointer group"
                >
                  <span className="w-8 h-8 rounded bg-[#161c18] border border-[#2d3630] flex items-center justify-center text-base shrink-0">
                    <PixelItemIcon itemCode={equippedWeapon?.itemCode || 'parang_baja'} category={equippedDef?.category} size={18} />
                  </span>
                  <div className="min-w-0 font-mono">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-white leading-tight">
                      <span className="max-w-[92px] truncate">
                        {equippedDef?.name.split(' ')[0] || 'Parang'}
                      </span>
                      <Repeat2 className="w-3 h-3 text-[#78827a] group-hover:text-[#fde047]" />
                    </div>
                    {isRangedWeapon ? (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          data-testid="hud-ammo-counter"
                          className={`text-[11px] font-bold tabular-nums leading-none ${
                            loadedMagCount === 0
                              ? 'text-[#ef4444]'
                              : loadedMagCount <= Math.ceil(maxMagCount * 0.25)
                              ? 'text-[#f59e0b]'
                              : 'text-[#7dd3fc]'
                          }`}
                        >
                          {loadedMagCount} / {reserveAmmoCount}
                        </span>
                        <span className="text-[9px] text-[#78827a]">9MM</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 mt-1">
                        <div className="w-12 h-1.5 bg-[#171c19] border border-[#2a332d] rounded-xs overflow-hidden">
                          <div
                            className={`h-full ${
                              wepDurabilityPct > 35 ? 'bg-[#d97706]' : 'bg-[#ef4444]'
                            }`}
                            style={{ width: `${wepDurabilityPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-[#8a948c]">MELEE</span>
                      </div>
                    )}
                  </div>
                </button>

                {isRangedWeapon && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (!isEditingHud) onReload?.();
                    }}
                    title="Reload [R]"
                    className="h-8 px-2 flex items-center gap-1 bg-[#141a17] hover:bg-[#1f2923] border border-[#2d3630] rounded text-[10px] font-mono text-[#7dd3fc] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>R</span>
                  </button>
                )}
              </div>
            </DraggableHudModule>

            {/* Quick Access Slots (1-6) & Tactical Action Strip */}
            <DraggableHudModule
              elementKey="quickSlots"
              label="Quick Slots"
              hud={hud}
              isEditingHud={isEditingHud}
              isSelected={selectedHudElement === 'quickSlots'}
              originClass="origin-bottom"
              className="pointer-events-auto"
              onSelect={onSelectHudElement}
              onUpdateHud={onUpdateHudSettings}
            >
              <div
                data-testid="hud-hotbar"
                className="flex items-center gap-1.5 bg-[#0c0f0d]/94 border border-[#2a332d] rounded px-2 py-1.5 shadow-md"
              >
                {hud.quickSlotPosition === 'bottom' && (
                  <div className="flex items-center gap-1 pr-1.5 border-r border-[#252e28]">
                    {activeQuickSlots.map((qs) => renderQuickSlotButton(qs, false))}
                  </div>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) onToggleFlashlight();
                  }}
                  title={`Flashlight [F] (${Math.round(sim.flashlightBattery ?? 100)}% Battery)`}
                  className={`relative h-10 w-9 flex items-center justify-center border rounded cursor-pointer ${
                    sim.flashlightOn
                      ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a]'
                      : 'bg-[#141916] hover:bg-[#1f2722] border-[#2d3630] text-[#a8a29e]'
                  }`}
                >
                  <Flashlight className="w-4 h-4" />
                  <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono font-bold leading-none tabular-nums">
                    {Math.round(sim.flashlightBattery ?? 100)}
                  </span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-lock-target-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) onToggleLockTarget?.();
                  }}
                  title="Lock / Cycle Target [T] · Unlock [G]"
                  className={`h-10 px-2.5 flex items-center gap-1 border rounded text-xs font-mono cursor-pointer ${
                    sim.lockedTargetZombieId
                      ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a] font-bold'
                      : 'bg-[#141916] hover:bg-[#1f2722] border-[#2d3630] text-[#d6d3cd]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span className="text-[10px]">T</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-dodge-btn"
                  disabled={(sim.dodgeCooldownRatio || 0) > 0}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) onDodge?.();
                  }}
                  title="Dodge Roll [Q]"
                  className={`h-10 px-2.5 flex items-center gap-1 border rounded text-xs font-mono ${
                    (sim.dodgeCooldownRatio || 0) > 0
                      ? 'bg-[#0f1310] border-[#222924] text-[#4b524c] cursor-not-allowed'
                      : 'bg-[#131d24] hover:bg-[#1c2c38] border-[#38bdf8]/40 text-[#bae6fd] cursor-pointer'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Q</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-attack-btn"
                  onMouseDown={(e) => {
                    e.currentTarget.blur();
                    if (isEditingHud) return;
                    if (onAttackStart) onAttackStart();
                    else onAttack();
                  }}
                  onMouseUp={() => onAttackEnd?.()}
                  onMouseLeave={() => onAttackEnd?.()}
                  title="Attack [Space / Hold Left Click]"
                  className="relative h-10 px-3 flex items-center gap-1.5 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#ef4444]/50 rounded text-xs font-mono font-bold text-white cursor-pointer overflow-hidden"
                >
                  <Swords className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Attack</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-inventory-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) {
                      soundEngine.playButtonClick();
                      onOpenModal('inventory');
                    }
                  }}
                  title="Inventory [Tab]"
                  className="h-10 w-9 flex items-center justify-center bg-[#141916] hover:bg-[#1f2722] border border-[#2d3630] rounded text-[#ebe7df] cursor-pointer"
                >
                  <Backpack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-markas-upgrade-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!isEditingHud) {
                      soundEngine.playButtonClick();
                      onOpenModal('crafting');
                    }
                  }}
                  title="Craft & Build [I]"
                  className="h-10 w-9 flex items-center justify-center bg-[#141916] hover:bg-[#1f2722] border border-[#2d3630] rounded text-[#fde047] cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                </button>

                {(() => {
                  const baseLvl = mainBase?.level || 1;
                  const nextTier = BASE_UPGRADE_TIERS[baseLvl + 1];
                  const canUpBase =
                    Boolean(nextTier) &&
                    nextTier!.cost.every(
                      (c) =>
                        sim.inventory
                          .filter((it) => it.itemCode === c.itemCode)
                          .reduce((s, it) => s + it.quantity, 0) >= c.quantity
                    );
                  return (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-base-house-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (!isEditingHud) {
                          soundEngine.playButtonClick();
                          if (onOpenMarkasUpgrade) onOpenMarkasUpgrade();
                          else onOpenModal('crafting');
                        }
                      }}
                      title="Upgrade Rumah & Bangun Markas [B]"
                      className={`relative h-10 px-2.5 flex items-center gap-1.5 rounded border text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                        canUpBase
                          ? 'bg-[#b45309] hover:bg-[#d97706] border-[#fde047] text-white afterfall-glow-pulse'
                          : 'bg-[#1f190d] hover:bg-[#2c2312] border-[#d97706]/80 text-[#fde047]'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden lg:inline">Rumah Lv.{baseLvl}</span>
                      <span className="lg:hidden">Lv.{baseLvl}</span>
                      {canUpBase && (
                        <span className="px-1 py-0.5 rounded bg-[#16a34a] text-white text-[8px] leading-none font-black">
                          UP!
                        </span>
                      )}
                    </button>
                  );
                })()}
              </div>
            </DraggableHudModule>
          </div>

          {/* CONTEXTUAL VEHICLE DASHBOARD HUD (Visible ONLY while driving!) */}
          {sim.drivingVehicleId && !isEditingHud && (() => {
            const drv = sim.vehicles.find((v) => v.id === sim.drivingVehicleId);
            if (!drv) return null;
            const kmh = Math.round(Math.abs(drv.speed || 0) * 3.6);
            const gear = drv.isBraking ? 'BRAKE' : drv.isReversing ? 'R' : kmh > 0 ? 'D' : 'P';
            const hpPct = Math.round(((drv.health ?? 200) / Math.max(1, drv.maxHealth ?? 200)) * 100);
            return (
              <div
                data-testid="hud-vehicle-dashboard"
                className="fixed bottom-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-2 bg-[#0c100e]/94 border border-[#38bdf8]/75 rounded-md shadow-2xl font-mono text-[10px] text-[#e7e5df] flex items-center gap-3.5"
              >
                <div className="flex flex-col items-center pr-3 border-r border-[#243029]">
                  <span className="text-xl font-black text-[#38bdf8] leading-none tabular-nums">
                    {kmh}
                  </span>
                  <span className="text-[8px] text-[#94a3b8]">KM/H · {gear}</span>
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span>🚗 {drv.name}</span>
                    <span
                      className={`px-1 rounded text-[8px] ${
                        drv.engineOn !== false
                          ? 'bg-[#15803d] text-white'
                          : 'bg-[#3f3f46] text-[#d4d4d8]'
                      }`}
                    >
                      {drv.engineOn !== false ? 'ENGINE ON' : 'OFF'}
                    </span>
                    <span className="text-[8px] uppercase text-[#94a3b8]">
                      {(drv.terrainSurface || 'asphalt').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[9px]">
                    <span className={drv.fuel > 20 ? 'text-[#fde047]' : 'text-[#ef4444]'}>
                      ⛽ {Math.round(drv.fuel)}%
                    </span>
                    <span className={drv.engineHealth > 35 ? 'text-[#7dd3fc]' : 'text-[#f97316]'}>
                      ⚙️ {Math.round(drv.engineHealth)}%
                    </span>
                    <span className={hpPct > 40 ? 'text-[#86efac]' : 'text-[#ef4444]'}>
                      🛡️ {hpPct}%
                    </span>
                    <span className={(drv.tireCondition ?? 100) > 35 ? 'text-[#bef264]' : 'text-[#ef4444]'}>
                      🛞 {Math.round(drv.tireCondition ?? 100)}%
                    </span>
                  </div>
                  <div className="text-[8px] text-[#8a948c]">
                    [W/S] Gas/Rem · [A/D] Stir · [Space] Handbrake · [H] Klakson · [K] Mesin · [L] Lampu · [G] Bagasi · [E] Keluar
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="hud-vehicle-manage-btn"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onOpenModal('vehicle');
                  }}
                  className="pointer-events-auto px-2 py-1.5 bg-[#162026] hover:bg-[#1e2e38] border border-[#38bdf8]/60 rounded text-[9px] font-bold text-[#bae6fd] cursor-pointer shrink-0"
                  title="Buka Bagasi & Servis Kendaraan [G]"
                >
                  ⚙ [G] Bagasi
                </button>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
};
