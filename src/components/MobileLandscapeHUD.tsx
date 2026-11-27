import React, { useEffect, useRef, useState } from 'react';
import {
  Swords,
  Crosshair,
  Hand,
  Wind,
  RotateCw,
  RefreshCw,
  Maximize2,
  Backpack,
  Home,
  ZoomIn,
  ZoomOut,
  Repeat2,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { SimulationSharedState } from '../game/IsometricEngine';
import { soundEngine } from '../game/sound';
import { HudSettings, QuickSlotBinding } from '../game/types';
import { DEFAULT_HUD_SETTINGS, DEFAULT_QUICK_SLOTS } from '../game/worldEnvironment';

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
    // Detect real phones/tablets AND mobile viewports (e.g., <= 920px wide & <= 520px tall in landscape, or <= 768px portrait)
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

export const MobileLandscapeHUD: React.FC<MobileLandscapeHUDProps> = ({
  sim,
  isPortrait,
  viewportW = 844,
  viewportH = 390,
  quickSlots = DEFAULT_QUICK_SLOTS,
  hudSettings = DEFAULT_HUD_SETTINGS,
  isEditingHud = false,
  selectedHudElement,
  onSelectHudElement,
  onUpdateHudSettings,
  onActivateQuickSlot,
  onAttackStart,
  onAttackEnd,
  onInteract,
  onDodge,
  onToggleLockTarget,
  onSwitchWeapon,
  onReload,
  onOpenInventory,
  onOpenMarkasUpgrade,
  onZoomChange,
}) => {
  const [dismissedPortrait, setDismissedPortrait] = useState(false);
  const [quickTrayOpen, setQuickTrayOpen] = useState(false);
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

  // Reset dismissed flag whenever device rotates back to landscape
  useEffect(() => {
    if (!isPortrait) setDismissedPortrait(false);
  }, [isPortrait]);

  // Clear joystick movement on unmount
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

  const MAX_JOYSTICK_RADIUS = 44;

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

    // Screen-space (sx = right, sy = down) -> 2D Isometric world axes:
    // Up on screen (sy = -1) -> dx = -1, dz = -1
    // Right on screen (sx = +1) -> dx = +1, dz = -1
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

  const handleLockLandscape = async () => {
    soundEngine.playButtonClick();
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
      }
    } catch {
      // Browser/iOS may restrict orientation lock API; user can rotate device physically
    }
  };

  // Extract concise mobile action label from prompt (strip desktop "[E] " prefix)
  const cleanInteractLabel = sim.interactionPrompt
    ? sim.interactionPrompt.replace(/^\[E\]\s*/i, '').split(':')[0].slice(0, 12)
    : null;

  const atkCd = sim.attackCooldownRatio || 0;
  const dodgeCd = sim.dodgeCooldownRatio || 0;

  // Auto-adapt touch control scale & bar placement across Compact Landscape (667x375), Phone Landscape (844x390), and Portrait (375x812 / 390x844)
  const isCompactWidth = viewportW < 720;
  const isVeryNarrowPortrait = isPortrait && viewportW < 520;
  const autoTouchScale = isVeryNarrowPortrait ? 0.88 : isCompactWidth || viewportH <= 380 ? 0.88 : 1.0;
  const effectiveBtnScale = (hudSettings.buttonScale || 1) * autoTouchScale;

  const quickBarPositionClass = isVeryNarrowPortrait
    ? hudSettings.quickSlotPosition === 'top'
      ? 'top-[132px] left-1/2 -translate-x-1/2 flex-row'
      : hudSettings.quickSlotPosition === 'left'
      ? 'left-2 top-1/2 -translate-y-1/2 flex-col'
      : hudSettings.quickSlotPosition === 'right'
      ? 'right-2 top-1/2 -translate-y-1/2 flex-col'
      : 'bottom-[192px] left-1/2 -translate-x-1/2 flex-row'
    : hudSettings.quickSlotPosition === 'top'
    ? 'top-12 left-1/2 -translate-x-1/2 flex-row'
    : hudSettings.quickSlotPosition === 'left'
    ? 'left-2 top-1/2 -translate-y-1/2 flex-col'
    : hudSettings.quickSlotPosition === 'right'
    ? 'right-2 top-1/2 -translate-y-1/2 flex-col'
    : 'bottom-2.5 left-1/2 -translate-x-1/2 flex-row';

  return (
    <>
      {/* PORTRAIT ORIENTATION GUARD OVERLAY (Hidden while editing HUD) */}
      {isPortrait && !dismissedPortrait && !isEditingHud && (
        <div
          data-testid="mobile-rotate-overlay"
          className="fixed inset-0 z-50 bg-[#090c0a]/96 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center pointer-events-auto"
        >
          <div className="w-16 h-16 rounded-xl bg-[#151c17] border border-[#eab308]/60 flex items-center justify-center mb-4">
            <RotateCw className="w-8 h-8 text-[#fde047] animate-spin" style={{ animationDuration: '4s' }} />
          </div>
          <h2 className="text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white mb-1">
            Rotate to Landscape
          </h2>
          <p className="text-xs font-mono text-[#a8a29e] max-w-xs mb-5">
            Turn your phone sideways for full survival field-of-view and dual-thumb controls.
          </p>
          <div className="flex flex-col gap-2 w-56">
            <button
              type="button"
              onClick={handleLockLandscape}
              className="h-11 px-4 bg-[#991b1b] active:bg-[#b91c1c] border border-[#ef4444]/60 rounded text-xs font-mono font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Fullscreen Landscape</span>
            </button>
            <button
              type="button"
              data-testid="mobile-continue-portrait-btn"
              onClick={() => {
                soundEngine.playButtonClick();
                setDismissedPortrait(true);
              }}
              className="h-10 px-4 bg-[#171d19] active:bg-[#242e27] border border-[#2f3b32] rounded text-[11px] font-mono text-[#a8a29e] cursor-pointer"
            >
              Continue Portrait
            </button>
          </div>
        </div>
      )}

      {/* MOBILE DUAL-THUMB GAMEPLAY HUD (Adapts to Landscape & Portrait safely) */}
      <div
        data-testid="mobile-landscape-controls"
        style={{ opacity: hudSettings.hudOpacity }}
        className="fixed inset-0 z-20 pointer-events-none select-none touch-none"
      >
        {/* CLEAN COMPACT BOTTOM-CENTER UTILITY DOCK (Zero top-screen clutter — pinch-to-zoom replaces +/- buttons!) */}
        <div
          className={`fixed bottom-[max(10px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto ${
            isEditingHud ? 'opacity-40 pointer-events-none' : ''
          }`}
        >
          {/* Collapsible 6-Slot Quick Bar (Opens ONLY when player taps Quick-Tray so ~80% of phone screen stays completely open!) */}
          {hudSettings.showQuickSlots && (quickTrayOpen || isEditingHud) && (
            <div
              data-testid="mobile-quick-slots-bar"
              onPointerDown={(e) => {
                if (!isEditingHud) return;
                e.stopPropagation();
                onSelectHudElement?.('quickSlots');
              }}
              className={`flex gap-1 bg-[#0c0f0d]/92 border border-[#2a332d] rounded-md p-1 max-w-[calc(100vw-24px)] shadow-xl ${
                isEditingHud
                  ? selectedHudElement === 'quickSlots'
                    ? 'ring-2 ring-[#f59e0b]'
                    : 'ring-1 ring-dashed ring-[#64748b]'
                  : ''
              }`}
            >
              {quickSlots.map((qs) => {
                const def = qs.itemCode ? INDONESIAN_ITEMS[qs.itemCode] : null;
                const liveQty = qs.itemCode
                  ? sim.inventory.filter((i) => i.itemCode === qs.itemCode).reduce((s, i) => s + i.quantity, 0)
                  : 0;
                const isEq = Boolean(
                  qs.itemCode && sim.inventory.some((i) => i.itemCode === qs.itemCode && i.isEquipped)
                );
                const cdEnds = sim.quickSlotCooldowns?.[qs.slotIndex] || 0;
                const cdPct = cdEnds > Date.now() ? Math.min(100, Math.round(((cdEnds - Date.now()) / 900) * 100)) : 0;
                return (
                  <button
                    key={qs.slotIndex}
                    type="button"
                    data-testid={`mobile-quickslot-${qs.slotIndex + 1}`}
                    onClick={() => !isEditingHud && onActivateQuickSlot?.(qs.slotIndex)}
                    className={`relative overflow-hidden h-8 ${isCompactWidth ? 'min-w-[32px] px-1' : 'min-w-[36px] px-1.5'} rounded border flex items-center justify-center gap-0.5 text-[10px] font-mono ${
                      isEq
                        ? 'bg-[#1c281f] border-[#d97706] text-white'
                        : liveQty > 0
                        ? 'bg-[#131815]/95 active:bg-[#243128] border-[#334036] text-white'
                        : 'bg-[#0d100e]/70 border-[#212923] text-[#555e57]'
                    }`}
                  >
                    {cdPct > 0 && (
                      <div
                        className="absolute inset-x-0 bottom-0 bg-[#d97706]/35 pointer-events-none"
                        style={{ height: `${cdPct}%` }}
                      />
                    )}
                    <span className="relative z-10">{def?.icon || `${qs.slotIndex + 1}`}</span>
                    {def && <span className="relative z-10 tabular-nums font-bold">{liveQty}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Slim 3-Button Mini Pill: Quick-Slots Toggle · Inventory · Base Upgrade */}
          <div className="flex items-center gap-1 bg-[#0b0f0d]/78 border border-[#2a342d]/80 rounded-full px-1.5 py-1 backdrop-blur-[2px]">
            {hudSettings.showQuickSlots && (
              <button
                type="button"
                data-testid="mobile-quicktray-toggle"
                onClick={() => {
                  soundEngine.playButtonClick();
                  setQuickTrayOpen((v) => !v);
                }}
                className={`h-7 px-2.5 rounded-full text-[10px] font-mono font-bold transition-colors ${
                  quickTrayOpen
                    ? 'bg-[#ca8a04] text-[#090c0a]'
                    : 'bg-[#151c17]/90 text-[#d6d3cd]'
                }`}
              >
                {quickTrayOpen ? 'Tutup Slot' : 'Slot 1-6'}
              </button>
            )}
            <button
              type="button"
              data-testid="mobile-inventory-btn"
              onClick={() => !isEditingHud && onOpenInventory()}
              className="h-7 w-7 flex items-center justify-center rounded-full bg-[#151c17]/90 active:bg-[#1e2821] text-[#fde047]"
              aria-label="Inventory"
            >
              <Backpack className="w-3.5 h-3.5" />
            </button>
            {onOpenMarkasUpgrade && (
              <button
                type="button"
                data-testid="mobile-base-house-btn"
                onClick={() => !isEditingHud && onOpenMarkasUpgrade()}
                className="h-7 w-7 flex items-center justify-center rounded-full bg-[#291f0c]/90 active:bg-[#3f2f12] text-[#fde047]"
                aria-label="Upgrade Rumah Markas"
              >
                <Home className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* BOTTOM-LEFT: 360° VIRTUAL ANALOG JOYSTICK (Draggable in Edit HUD Mode!) */}
        <div
          style={{
            left: `calc(max(12px, env(safe-area-inset-left)) + ${hudSettings.joystickOffsetX || 0}px)`,
            bottom: `calc(max(12px, env(safe-area-inset-bottom)) + ${hudSettings.joystickOffsetY || 0}px)`,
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
          className={`fixed origin-bottom-left pointer-events-auto ${
            isEditingHud ? 'ring-2 ring-dashed ring-[#4ade80] rounded-full p-1 cursor-move' : ''
          }`}
        >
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
            className={`relative w-28 h-28 rounded-full border-2 flex items-center justify-center transition-colors ${
              joystickActive
                ? 'bg-[#101512]/70 border-[#eab308]/80'
                : 'bg-[#0c100d]/55 border-[#38463b]/80'
            }`}
          >
            {/* Cardinal Guide Ticks */}
            <div className="absolute top-2 w-1 h-2 bg-[#4c5b4f]/60 rounded-full" />
            <div className="absolute bottom-2 w-1 h-2 bg-[#4c5b4f]/60 rounded-full" />
            <div className="absolute left-2 w-2 h-1 bg-[#4c5b4f]/60 rounded-full" />
            <div className="absolute right-2 w-2 h-1 bg-[#4c5b4f]/60 rounded-full" />

            {/* Thumb Knob */}
            <div
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-colors ${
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

        {/* BOTTOM-RIGHT: DUAL-THUMB ACTION CLUSTER (Draggable in Edit HUD Mode!) */}
        <div
          style={{
            right: `calc(max(12px, env(safe-area-inset-right)) + ${hudSettings.actionOffsetX || 0}px)`,
            bottom: `calc(max(12px, env(safe-area-inset-bottom)) + ${hudSettings.actionOffsetY || 0}px)`,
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
          className={`fixed origin-bottom-right pointer-events-auto flex flex-col items-end gap-2 ${
            isEditingHud ? 'ring-2 ring-dashed ring-[#f59e0b] rounded-xl p-1 cursor-move' : ''
          }`}
        >
          <div className={`flex flex-col items-end gap-2 ${isEditingHud ? 'pointer-events-none' : ''}`}>
          {/* Active Weapon Pill + Reload */}
          {hudSettings.showWeaponInfo && (
          <div className="flex items-center gap-1.5">
            {isRanged && (
              <button
                type="button"
                data-testid="mobile-reload-btn"
                onClick={onReload}
                className="h-9 px-2.5 rounded-full bg-[#131915]/92 active:bg-[#232f26] border border-[#3a473d] flex items-center gap-1 text-[11px] font-mono font-bold text-[#7dd3fc]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{magAmmo}/{reserveAmmo}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="mobile-weapon-btn"
              onClick={onSwitchWeapon}
              className="h-9 px-3 rounded-full bg-[#131915]/92 active:bg-[#232f26] border border-[#3a473d] flex items-center gap-1.5 text-[11px] font-mono font-bold text-white"
            >
              <span>{equippedDef?.icon || '🔪'}</span>
              <span className="max-w-[78px] truncate">{equippedDef?.name.split(' ')[0] || 'Parang'}</span>
              <Repeat2 className="w-3 h-3 text-[#949e95]" />
            </button>
          </div>
          )}

          {/* Ergonomic Arc Cluster around Main Attack Button — clean & minimal! */}
          <div className="relative w-40 h-32">
            {/* AIM / TARGET LOCK (Compact Top-Right) */}
            <button
              type="button"
              data-testid="mobile-aim-btn"
              onClick={onToggleLockTarget}
              className={`absolute top-0 right-1 w-10 h-10 rounded-full border flex flex-col items-center justify-center transition-colors ${
                sim.lockedTargetZombieId
                  ? 'bg-[#ca8a04] border-[#fef08a] text-[#090c0a]'
                  : 'bg-[#121714]/70 active:bg-[#222d26] border-[#3c4a3f]/80 text-[#e7e5df]'
              }`}
              aria-label="Lock Target"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>

            {/* CONTEXTUAL INTERACT — Visible ONLY when near an interactable object (car, loot, door, NPC, base!) */}
            <button
              type="button"
              data-testid="mobile-interact-btn"
              disabled={!cleanInteractLabel}
              onClick={onInteract}
              className={`absolute top-2 left-3 w-13 h-13 rounded-full border-2 flex flex-col items-center justify-center transition-all ${
                cleanInteractLabel
                  ? 'bg-[#ca8a04] active:bg-[#eab308] border-[#fef08a] text-[#090c0a] scale-105 opacity-100 shadow-lg'
                  : 'opacity-0 pointer-events-none scale-90'
              }`}
              aria-label="Interact"
            >
              <Hand className="w-4 h-4" />
              <span className="text-[8px] font-mono font-bold leading-tight max-w-[44px] truncate mt-0.5">
                {cleanInteractLabel || 'USE'}
              </span>
            </button>

            {/* DODGE / ROLL (Bottom-Left) */}
            <button
              type="button"
              data-testid="mobile-dodge-btn"
              disabled={dodgeCd > 0}
              onClick={onDodge}
              className={`absolute bottom-0 left-1 w-12 h-12 rounded-full border flex flex-col items-center justify-center transition-colors ${
                dodgeCd > 0
                  ? 'bg-[#111512]/55 border-[#2a332c] text-[#606a62]'
                  : 'bg-[#152028]/78 active:bg-[#0284c7] border-[#38bdf8]/70 text-[#bae6fd]'
              }`}
              aria-label="Dodge Roll"
            >
              <Wind className="w-4 h-4" />
              <span className="text-[7px] font-mono font-bold leading-none mt-0.5">ROLL</span>
            </button>

            {/* MAIN ATTACK BUTTON (Bottom-Right, Large & Holdable) */}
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
              className="absolute bottom-0 right-0 w-[68px] h-[68px] rounded-full bg-[#991b1b]/90 active:bg-[#dc2626] border-2 border-[#fca5a5] text-white flex flex-col items-center justify-center shadow-lg overflow-hidden"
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
    </>
  );
};
