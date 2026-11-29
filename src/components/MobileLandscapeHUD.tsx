import React, { useEffect, useRef, useState } from 'react';
import {
  Swords,
  Crosshair,
  Hand,
  Wind,
  RefreshCw,
  Backpack,
  Hammer,
  Repeat2,
  Heart,
  Utensils,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { SimulationSharedState } from '../game/IsometricEngine';
import { calculateInventoryWeight } from '../game/rules';
import { soundEngine } from '../game/sound';
import { HudSettings, QuickSlotBinding } from '../game/types';
import { DEFAULT_HUD_SETTINGS } from '../game/worldEnvironment';
import { PixelItemIcon } from './ui/PixelItemIcon';

export function useMobileDeviceState(): {
  isTouchDevice: boolean;
  isPortrait: boolean;
  viewportW: number;
  viewportH: number;
} {
  const compute = () => {
    if (typeof window === 'undefined') {
      return { isTouchDevice: false, isPortrait: false, viewportW: 1280, viewportH: 800 };
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const hasTouch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
    const isSmallDevice = Math.min(w, h) <= 540 && Math.max(w, h) <= 1024;
    const isTouchDevice = coarse || (hasTouch && Math.max(w, h) <= 1180) || isSmallDevice;
    return {
      isTouchDevice,
      isPortrait: h > w,
      viewportW: w,
      viewportH: h,
    };
  };

  const [state, setState] = useState(compute);

  useEffect(() => {
    const onResize = () => setState(compute());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return state;
}

interface MobileLandscapeHUDProps {
  sim: SimulationSharedState;
  isPortrait: boolean;
  viewportW?: number;
  viewportH?: number;
  quickSlots?: QuickSlotBinding[];
  hudSettings?: HudSettings;
  isEditingHud?: boolean;
  selectedHudElement?: import('../game/types').HudElementKey;
  onSelectHudElement?: (key: import('../game/types').HudElementKey) => void;
  onUpdateHudSettings?: (next: HudSettings) => void;
  onActivateQuickSlot?: (slotIndex: number) => void;
  onAttackStart: () => void;
  onAttackEnd: () => void;
  onInteract: () => void;
  onDodge: () => void;
  onToggleLockTarget: () => void;
  onSwitchWeapon: () => void;
  onReload: () => void;
  onQuickUseItem: (category: 'Food' | 'Medical') => void;
  onOpenInventory: () => void;
  onOpenMarkasUpgrade?: () => void;
  onZoomChange: (delta: number) => void;
}

/**
 * Clean Free Fire-style Mobile Touch HUD (adapts seamlessly to Portrait & Landscape):
 * - Bottom-Center: SINGLE compact HP + Stamina vital box ("darah hanya 1 kotak")
 * - Bottom-Left: 360deg Analog Joystick + 1-tap Tas (Backpack), Perban (Heal), & Craft/Build
 * - Bottom-Right: Senjata Card (Switch/Ammo) + Reload + Roll + Aim + Interact + Main Attack
 */
export const MobileLandscapeHUD: React.FC<MobileLandscapeHUDProps> = ({
  sim,
  isPortrait,
  viewportW = 844,
  viewportH = 390,
  hudSettings = DEFAULT_HUD_SETTINGS,
  isEditingHud = false,
  selectedHudElement,
  onSelectHudElement,
  onUpdateHudSettings,
  onAttackStart,
  onAttackEnd,
  onInteract,
  onDodge,
  onToggleLockTarget,
  onSwitchWeapon,
  onReload,
  onQuickUseItem,
  onOpenInventory,
  onOpenMarkasUpgrade,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);
  const joystickPointerId = useRef<number | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const attackPointerId = useRef<number | null>(null);
  const padDragRef = useRef<{
    kind: 'joystick' | 'action';
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      sim.mobileInput.dx = 0;
      sim.mobileInput.dz = 0;
      sim.mobileInput.sprinting = false;
    };
  }, [sim]);

  const equippedWeapon =
    sim.inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
    sim.inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
  const equippedDef = equippedWeapon
    ? INDONESIAN_ITEMS[equippedWeapon.itemCode]
    : INDONESIAN_ITEMS.parang_baja;
  const isRanged = equippedDef?.weaponStats?.type === 'ranged';
  const ammoCode = equippedDef?.weaponStats?.ammoCode || 'amunisi_9mm';
  const reserveAmmo = isRanged
    ? sim.inventory.filter((i) => i.itemCode === ammoCode).reduce((s, i) => s + i.quantity, 0)
    : 0;
  const magAmmo = equippedWeapon?.ammoLoaded ?? equippedDef?.weaponStats?.ammoCapacity ?? 0;

  // Live stock counts for instant Bandage / Medkit & Food buttons
  const medItems = sim.inventory.filter(
    (i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Medical' && i.quantity > 0
  );
  const totalMedQty = medItems.reduce((s, i) => s + i.quantity, 0);
  const primaryMedCode = medItems[0]?.itemCode || 'perban_steril';

  const foodItems = sim.inventory.filter(
    (i) =>
      (INDONESIAN_ITEMS[i.itemCode]?.category === 'Food' ||
        INDONESIAN_ITEMS[i.itemCode]?.category === 'Drink') &&
      i.quantity > 0
  );
  const totalFoodQty = foodItems.reduce((s, i) => s + i.quantity, 0);
  const totalWeight = calculateInventoryWeight(sim.inventory);

  const attrs = sim.attributes;
  const hpPct = Math.max(0, Math.min(100, Math.round(attrs.health)));
  const stmPct = Math.max(0, Math.min(100, Math.round(attrs.stamina)));
  const hungerPct = Math.max(0, Math.min(100, Math.round(attrs.hunger)));
  const thirstPct = Math.max(0, Math.min(100, Math.round(attrs.thirst)));
  const infPct = Math.max(0, Math.min(100, Math.round(attrs.infection || 0)));

  const MAX_JOYSTICK_RADIUS = isPortrait && viewportW < 520 ? 36 : 42;

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const base = joystickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let vx = clientX - cx;
    let vy = clientY - cy;
    const dist = Math.hypot(vx, vy);
    if (dist > MAX_JOYSTICK_RADIUS) {
      vx = (vx / dist) * MAX_JOYSTICK_RADIUS;
      vy = (vy / dist) * MAX_JOYSTICK_RADIUS;
    }
    setKnobOffset({ x: vx, y: vy });

    const normMag = Math.min(1, dist / MAX_JOYSTICK_RADIUS);
    if (normMag < 0.14) {
      sim.mobileInput.dx = 0;
      sim.mobileInput.dz = 0;
      sim.mobileInput.sprinting = false;
      return;
    }

    const sx = vx / MAX_JOYSTICK_RADIUS;
    const sy = vy / MAX_JOYSTICK_RADIUS;
    const isoDx = sx + sy;
    const isoDz = sy - sx;
    const isoLen = Math.max(0.001, Math.hypot(isoDx, isoDz));
    sim.mobileInput.dx = (isoDx / isoLen) * normMag;
    sim.mobileInput.dz = (isoDz / isoLen) * normMag;
    sim.mobileInput.sprinting = normMag > 0.82;
  };

  const resetJoystick = () => {
    joystickPointerId.current = null;
    setJoystickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    sim.mobileInput.dx = 0;
    sim.mobileInput.dz = 0;
    sim.mobileInput.sprinting = false;
  };

  const cleanInteractLabel = sim.interactionPrompt
    ? sim.interactionPrompt.replace(/^\[E\]\s*/i, '').split(':')[0].slice(0, 12)
    : null;

  const atkCd = sim.attackCooldownRatio || 0;
  const dodgeCd = sim.dodgeCooldownRatio || 0;

  const isNarrowPortrait = isPortrait && viewportW < 520;
  const autoScale = isNarrowPortrait ? 0.86 : viewportW < 720 || viewportH <= 380 ? 0.88 : 1.0;
  const effectiveBtnScale = (hudSettings.buttonScale || 1) * autoScale;

  return (
    <div
      data-testid="mobile-landscape-controls"
      style={{ opacity: hudSettings.hudOpacity }}
      className="fixed inset-0 z-20 pointer-events-none select-none touch-none"
    >
      {/* BOTTOM-CENTER: SINGLE FREE-FIRE HP / VITAL BOX ("darah hanya 1 kotak") */}
      <div
        data-testid="hud-vitals-bar"
        onPointerDown={(e) => {
          if (!isEditingHud) return;
          e.stopPropagation();
          onSelectHudElement?.('vitals');
        }}
        className={`fixed bottom-[max(8px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto ${
          isNarrowPortrait ? 'w-[132px] px-2 py-1' : 'w-[196px] px-2.5 py-1.5'
        } bg-[#090d0b]/88 border ${
          attrs.bleeding || hpPct <= 25 ? 'border-[#ef4444]' : 'border-[#2f3d33]'
        } rounded shadow-xl ${
          isEditingHud && selectedHudElement === 'vitals' ? 'ring-2 ring-[#f59e0b]' : ''
        }`}
      >
        {/* Top Row: Unified Health Bar + Exact HP Number */}
        <div className="flex items-center gap-1.5">
          <Heart
            className={`w-3 h-3 shrink-0 ${
              hpPct <= 25 ? 'text-[#ef4444] animate-pulse' : 'text-[#dc2626]'
            }`}
          />
          <div className="flex-1 h-2.5 bg-[#171d19] border border-[#2d3830] rounded-xs overflow-hidden">
            <div
              className={`h-full transition-all ${
                hpPct > 55 ? 'bg-[#e5e7eb]' : hpPct > 25 ? 'bg-[#f59e0b]' : 'bg-[#ef4444] animate-pulse'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <span className="text-[10px] font-mono font-black text-white tabular-nums leading-none">
            {hpPct}
          </span>
        </div>

        {/* Hairline Stamina Bar inside same single box */}
        <div className="mt-1 h-1 w-full bg-[#141915] rounded-xs overflow-hidden">
          <div
            className="h-full bg-[#eab308] transition-all"
            style={{ width: `${stmPct}%` }}
          />
        </div>

        {/* Tiny compact survival counters ONLY on same 1 box (Hunger / Thirst / Infection if >0) */}
        <div className="mt-1 flex items-center justify-between text-[8px] font-mono text-[#94a3b8] leading-none">
          <span>🍗 {hungerPct}%</span>
          <span>💧 {thirstPct}%</span>
          {infPct > 0 ? (
            <span className="text-[#bef264] font-bold">☣ {infPct}%</span>
          ) : (
            <span className="text-[#fde047] font-bold">LV.{sim.progression?.level || 1}</span>
          )}
        </div>
      </div>

      {/* BOTTOM-LEFT: TAS + PERBAN + CRAFT ROW ABOVE VIRTUAL JOYSTICK (Thumb-friendly Free Fire style!) */}
      <div
        style={{
          left: `calc(max(6px, env(safe-area-inset-left)) + ${hudSettings.joystickOffsetX || 0}px)`,
          bottom: `calc(max(8px, env(safe-area-inset-bottom)) + ${hudSettings.joystickOffsetY || 0}px)`,
          transform: `scale(${effectiveBtnScale})`,
        }}
        onPointerDown={(e) => {
          if (!isEditingHud) return;
          e.stopPropagation();
          e.preventDefault();
          onSelectHudElement?.('mobilePad');
          e.currentTarget.setPointerCapture(e.pointerId);
          padDragRef.current = {
            kind: 'joystick',
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origX: hudSettings.joystickOffsetX || 0,
            origY: hudSettings.joystickOffsetY || 0,
          };
        }}
        onPointerMove={(e) => {
          if (!isEditingHud || !padDragRef.current || padDragRef.current.kind !== 'joystick' || padDragRef.current.pointerId !== e.pointerId) return;
          e.stopPropagation();
          const dx = e.clientX - padDragRef.current.startX;
          const dy = padDragRef.current.startY - e.clientY;
          onUpdateHudSettings?.({
            ...hudSettings,
            joystickOffsetX: Math.max(-24, Math.min(72, Math.round(padDragRef.current.origX + dx))),
            joystickOffsetY: Math.max(-24, Math.min(72, Math.round(padDragRef.current.origY + dy))),
          });
        }}
        onPointerUp={() => {
          if (padDragRef.current?.kind === 'joystick') padDragRef.current = null;
        }}
        className={`fixed origin-bottom-left pointer-events-auto flex flex-col items-start gap-2 ${
          isEditingHud ? 'ring-2 ring-dashed ring-[#4ade80] rounded-xl p-1 cursor-move' : ''
        }`}
      >
        {/* Free Fire Instant Action Pills right above Joystick: Tas · Perban · Makan · Bangun */}
        <div className="flex items-center gap-1.5">
          {/* Buka Tas (Backpack) */}
          <button
            type="button"
            data-testid="mobile-inventory-btn"
            onClick={() => !isEditingHud && onOpenInventory()}
            className="h-9 px-2.5 rounded-md bg-[#0e1410]/90 active:bg-[#1e2c22] border border-[#3a4b3e] text-white flex items-center gap-1 shadow-md"
            aria-label="Buka Tas"
          >
            <Backpack className="w-4 h-4 text-[#fde047]" />
            <div className="flex flex-col items-start leading-none font-mono">
              <span className="text-[9px] font-bold">TAS</span>
              <span className="text-[8px] text-[#94a3b8] tabular-nums">{totalWeight.toFixed(0)}kg</span>
            </div>
          </button>

          {/* 1-Tap Pakai Perban / Medkit */}
          <button
            type="button"
            data-testid="mobile-bandage-btn"
            disabled={totalMedQty <= 0}
            onClick={() => {
              if (isEditingHud) return;
              soundEngine.playInventoryClick();
              onQuickUseItem('Medical');
            }}
            className={`h-9 px-2 rounded-md border flex items-center gap-1 shadow-md transition-colors ${
              totalMedQty > 0
                ? 'bg-[#0e1c14]/92 active:bg-[#166534] border-[#22c55e]/75 text-white'
                : 'bg-[#101311]/70 border-[#28302a] text-[#64748b]'
            }`}
            aria-label="Pakai Perban / Medkit"
          >
            <PixelItemIcon itemCode={primaryMedCode} category="Medical" size={16} />
            <div className="flex flex-col items-start leading-none font-mono">
              <span className="text-[9px] font-bold">OBAT</span>
              <span className="text-[8px] text-[#86efac] tabular-nums">x{totalMedQty}</span>
            </div>
          </button>

          {/* 1-Tap Makan / Minum when Hungry (< 75%) or Compact Food Shortcut */}
          {(hungerPct < 80 || thirstPct < 80 || !isNarrowPortrait) && (
            <button
              type="button"
              data-testid="mobile-food-btn"
              disabled={totalFoodQty <= 0}
              onClick={() => {
                if (isEditingHud) return;
                soundEngine.playInventoryClick();
                onQuickUseItem('Food');
              }}
              className={`h-9 w-9 rounded-md border flex flex-col items-center justify-center shadow-md ${
                totalFoodQty > 0
                  ? 'bg-[#1a180d]/90 active:bg-[#854d0e] border-[#eab308]/60 text-[#fde047]'
                  : 'bg-[#101311]/65 border-[#28302a] text-[#52525b]'
              }`}
              aria-label="Makan / Minum Cepat"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span className="text-[8px] font-mono leading-none mt-0.5 tabular-nums">{totalFoodQty}</span>
            </button>
          )}

          {onOpenMarkasUpgrade && (
            <button
              type="button"
              data-testid="mobile-base-house-btn"
              onClick={() => !isEditingHud && onOpenMarkasUpgrade()}
              className="h-9 w-9 rounded-md bg-[#1f170c]/90 active:bg-[#b45309] border border-[#d97706]/70 text-[#fde047] flex flex-col items-center justify-center shadow-md"
              aria-label="Craft & Bangun"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span className="text-[7px] font-mono font-bold leading-none mt-0.5">BUILD</span>
            </button>
          )}
        </div>

        {/* 360deg Virtual Analog Joystick */}
        <div
          ref={joystickBaseRef}
          data-testid="mobile-virtual-joystick"
          onPointerDown={(e) => {
            if (isEditingHud) return;
            e.stopPropagation();
            joystickPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            setJoystickActive(true);
            updateJoystickFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (isEditingHud || joystickPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoystickFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (isEditingHud || joystickPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            resetJoystick();
          }}
          onPointerCancel={(e) => {
            if (joystickPointerId.current !== e.pointerId) return;
            resetJoystick();
          }}
          className={`relative ${isNarrowPortrait ? 'w-24 h-24' : 'w-28 h-28'} rounded-full border-2 flex items-center justify-center transition-colors ${
            joystickActive
              ? 'bg-[#101512]/70 border-[#eab308]/80'
              : 'bg-[#0c100d]/55 border-[#38463b]/80'
          }`}
        >
          <div className="absolute top-2 w-1 h-2 bg-[#4c5b4f]/60 rounded-full" />
          <div className="absolute bottom-2 w-1 h-2 bg-[#4c5b4f]/60 rounded-full" />
          <div className="absolute left-2 w-2 h-1 bg-[#4c5b4f]/60 rounded-full" />
          <div className="absolute right-2 w-2 h-1 bg-[#4c5b4f]/60 rounded-full" />

          <div
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center transition-colors ${
              sim.mobileInput.sprinting
                ? 'bg-[#991b1b]/90 border-[#fca5a5]'
                : joystickActive
                ? 'bg-[#2a362d]/95 border-[#fde047]'
                : 'bg-[#1b231d]/90 border-[#516154]'
            }`}
          >
            <span className="text-[9px] font-mono font-bold text-white/90">
              {sim.mobileInput.sprinting ? 'RUN' : 'MOVE'}
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM-RIGHT: FREE-FIRE SENJATA BOX + COMBAT ARC */}
      <div
        style={{
          right: `calc(max(6px, env(safe-area-inset-right)) + ${hudSettings.actionOffsetX || 0}px)`,
          bottom: `calc(max(8px, env(safe-area-inset-bottom)) + ${hudSettings.actionOffsetY || 0}px)`,
          transform: `scale(${effectiveBtnScale})`,
        }}
        onPointerDown={(e) => {
          if (!isEditingHud) return;
          e.stopPropagation();
          e.preventDefault();
          onSelectHudElement?.('mobilePad');
          e.currentTarget.setPointerCapture(e.pointerId);
          padDragRef.current = {
            kind: 'action',
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origX: hudSettings.actionOffsetX || 0,
            origY: hudSettings.actionOffsetY || 0,
          };
        }}
        onPointerMove={(e) => {
          if (!isEditingHud || !padDragRef.current || padDragRef.current.kind !== 'action' || padDragRef.current.pointerId !== e.pointerId) return;
          e.stopPropagation();
          const dx = padDragRef.current.startX - e.clientX;
          const dy = padDragRef.current.startY - e.clientY;
          onUpdateHudSettings?.({
            ...hudSettings,
            actionOffsetX: Math.max(-24, Math.min(72, Math.round(padDragRef.current.origX + dx))),
            actionOffsetY: Math.max(-24, Math.min(72, Math.round(padDragRef.current.origY + dy))),
          });
        }}
        onPointerUp={() => {
          if (padDragRef.current?.kind === 'action') padDragRef.current = null;
        }}
        className={`fixed origin-bottom-right pointer-events-auto flex flex-col items-end gap-1.5 ${
          isEditingHud ? 'ring-2 ring-dashed ring-[#f59e0b] rounded-xl p-1 cursor-move' : ''
        }`}
      >
        <div className={`flex flex-col items-end gap-1.5 ${isEditingHud ? 'pointer-events-none' : ''}`}>
          {/* Free Fire Active Senjata Box + Reload */}
          <div className="flex items-center gap-1.5">
            {isRanged && (
              <button
                type="button"
                data-testid="mobile-reload-btn"
                onClick={onReload}
                className="h-9 px-2.5 rounded-md bg-[#11191e]/92 active:bg-[#1e313d] border border-[#38bdf8]/60 flex items-center gap-1 text-[10px] font-mono font-bold text-[#7dd3fc] shadow"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{magAmmo}/{reserveAmmo}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="mobile-weapon-btn"
              onClick={onSwitchWeapon}
              className="h-9 px-2.5 rounded-md bg-[#0e1410]/92 active:bg-[#1d2a21] border border-[#3a4b3e] flex items-center gap-1.5 text-[10px] font-mono font-bold text-white shadow"
            >
              <PixelItemIcon
                itemCode={equippedWeapon?.itemCode || 'parang_baja'}
                category={equippedDef?.category}
                size={18}
              />
              <div className="flex flex-col items-start leading-none">
                <span className="max-w-[70px] truncate">{equippedDef?.name.split(' ')[0] || 'Parang'}</span>
                <span className="text-[8px] text-[#94a3b8]">
                  {isRanged ? `${magAmmo}/${reserveAmmo}` : 'MELEE'}
                </span>
              </div>
              <Repeat2 className="w-3.5 h-3.5 text-[#fde047]" />
            </button>
          </div>

          {/* Ergonomic Free Fire Combat Arc around Right Thumb */}
          <div className={`relative ${isNarrowPortrait ? 'w-32 h-24' : 'w-36 h-28'}`}>
            {/* AIM / TARGET LOCK */}
            <button
              type="button"
              data-testid="mobile-aim-btn"
              onClick={onToggleLockTarget}
              className={`absolute top-0 right-1 w-9 h-9 rounded-full border flex items-center justify-center transition-colors shadow ${
                sim.lockedTargetZombieId
                  ? 'bg-[#ca8a04] border-[#fef08a] text-[#090c0a]'
                  : 'bg-[#121714]/78 active:bg-[#222d26] border-[#3c4a3f]/85 text-[#e7e5df]'
              }`}
              aria-label="Lock Target"
            >
              <Crosshair className="w-4 h-4" />
            </button>

            {/* CONTEXTUAL INTERACT — Pops cleanly near thumb ONLY when near loot/door/car/tree */}
            <button
              type="button"
              data-testid="mobile-interact-btn"
              disabled={!cleanInteractLabel}
              onClick={onInteract}
              className={`absolute top-1 left-2 w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-all ${
                cleanInteractLabel
                  ? 'bg-[#ca8a04] active:bg-[#eab308] border-[#fef08a] text-[#090c0a] scale-105 opacity-100 shadow-lg'
                  : 'opacity-0 pointer-events-none scale-90'
              }`}
              aria-label="Interact"
            >
              <Hand className="w-4 h-4" />
              <span className="text-[7px] font-mono font-bold leading-tight max-w-[40px] truncate">
                {cleanInteractLabel || 'USE'}
              </span>
            </button>

            {/* DODGE / ROLL */}
            <button
              type="button"
              data-testid="mobile-dodge-btn"
              disabled={dodgeCd > 0}
              onClick={onDodge}
              className={`absolute bottom-0 left-1 w-11 h-11 rounded-full border flex flex-col items-center justify-center transition-colors shadow ${
                dodgeCd > 0
                  ? 'bg-[#111512]/55 border-[#2a332c] text-[#606a62]'
                  : 'bg-[#152028]/82 active:bg-[#0284c7] border-[#38bdf8]/75 text-[#bae6fd]'
              }`}
              aria-label="Dodge Roll"
            >
              <Wind className="w-4 h-4" />
              <span className="text-[7px] font-mono font-bold leading-none mt-0.5">ROLL</span>
            </button>

            {/* MAIN ATTACK / SHOOT BUTTON */}
            <button
              type="button"
              data-testid="mobile-attack-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                attackPointerId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                onAttackStart();
              }}
              onPointerUp={(e) => {
                if (attackPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                attackPointerId.current = null;
                onAttackEnd();
              }}
              onPointerCancel={() => {
                attackPointerId.current = null;
                onAttackEnd();
              }}
              className="absolute bottom-0 right-0 w-[64px] h-[64px] rounded-full bg-[#991b1b]/92 active:bg-[#dc2626] border-2 border-[#fca5a5] text-white flex flex-col items-center justify-center shadow-lg overflow-hidden"
              aria-label="Attack"
            >
              {atkCd > 0.05 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/45 pointer-events-none"
                  style={{ height: `${Math.round(atkCd * 100)}%` }}
                />
              )}
              <Swords className="w-5 h-5 relative z-10" />
              <span className="text-[8px] font-mono font-bold relative z-10 mt-0.5">ATTACK</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
