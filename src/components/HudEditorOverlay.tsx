import React, { useState } from 'react';
import {
  Sliders,
  RotateCcw,
  Check,
  X,
  Eye,
  EyeOff,
  Move,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { soundEngine } from '../game/sound';
import { HudElementKey, HudElementTransform, HudSettings } from '../game/types';
import { DEFAULT_HUD_SETTINGS } from '../game/worldEnvironment';
import { GameButton } from './ui/GameUI';

export const HUD_ELEMENT_META: Array<{ key: HudElementKey; label: string; short: string }> = [
  { key: 'vitals', label: 'Vitals & Status', short: 'Vitals' },
  { key: 'minimap', label: 'Minimap', short: 'Map' },
  { key: 'environment', label: 'Clock & Weather', short: 'Env' },
  { key: 'weapon', label: 'Active Weapon', short: 'Weapon' },
  { key: 'quickSlots', label: 'Quick Slots', short: 'Slots' },
  { key: 'mobilePad', label: 'Mobile Pad', short: 'Touch' },
];

export function getHudElementTransform(
  hud: HudSettings,
  key: HudElementKey
): HudElementTransform {
  const def = DEFAULT_HUD_SETTINGS.elements?.[key] || {
    x: 0,
    y: 0,
    scale: 1,
    opacity: 1,
    visible: true,
  };
  const custom = hud.elements?.[key];
  const legacyVisible =
    key === 'vitals'
      ? hud.showVitals
      : key === 'minimap'
      ? hud.showMinimap
      : key === 'environment'
      ? hud.showEnvironment ?? true
      : key === 'weapon'
      ? hud.showWeaponInfo
      : key === 'quickSlots'
      ? hud.showQuickSlots
      : hud.showMobileControls;

  return {
    x: custom?.x ?? def.x,
    y: custom?.y ?? def.y,
    scale: custom?.scale ?? def.scale,
    opacity: custom?.opacity ?? def.opacity,
    visible: custom?.visible ?? legacyVisible,
  };
}

export function patchHudElement(
  hud: HudSettings,
  key: HudElementKey,
  patch: Partial<HudElementTransform>
): HudSettings {
  const current = getHudElementTransform(hud, key);
  const nextEl: HudElementTransform = { ...current, ...patch };
  const nextHud: HudSettings = {
    ...hud,
    elements: {
      ...(hud.elements || {}),
      [key]: nextEl,
    },
  };
  if (typeof patch.visible === 'boolean') {
    if (key === 'vitals') nextHud.showVitals = patch.visible;
    else if (key === 'minimap') nextHud.showMinimap = patch.visible;
    else if (key === 'environment') nextHud.showEnvironment = patch.visible;
    else if (key === 'weapon') nextHud.showWeaponInfo = patch.visible;
    else if (key === 'quickSlots') nextHud.showQuickSlots = patch.visible;
    else if (key === 'mobilePad') nextHud.showMobileControls = patch.visible;
  }
  return nextHud;
}

interface HudEditorOverlayProps {
  isOpen: boolean;
  settings: HudSettings;
  selectedElement: HudElementKey;
  onSelectElement: (key: HudElementKey) => void;
  onChange: (next: HudSettings) => void;
  onSave: () => void;
  onCancel: () => void;
}

/**
 * Full Interactive AFTERFALL Custom HUD Editor.
 * While active, gameplay controls are strictly locked so players can click & drag
 * any HUD module directly on screen, fine-tune per-element scale/opacity/visibility,
 * adjust quick-slot docking & mobile button sizes, and preview changes live.
 */
export const HudEditorOverlay: React.FC<HudEditorOverlayProps> = ({
  isOpen,
  settings,
  selectedElement,
  onSelectElement,
  onChange,
  onSave,
  onCancel,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!isOpen) return null;

  const update = (patch: Partial<HudSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const sel = getHudElementTransform(settings, selectedElement);
  const selMeta = HUD_ELEMENT_META.find((m) => m.key === selectedElement) || HUD_ELEMENT_META[0];
  const positions: Array<HudSettings['quickSlotPosition']> = ['bottom', 'top', 'left', 'right'];

  return (
    <div
      data-testid="hud-editor-overlay"
      className="fixed top-2 sm:top-12 left-1/2 -translate-x-1/2 z-50 w-[min(95vw,456px)] max-h-[calc(100dvh-16px)] sm:max-h-[82dvh] overflow-y-auto bg-[#0c0f0d]/96 border-2 border-[#d97706] rounded-md shadow-2xl p-3 text-[#ebe7df] font-mono text-xs pointer-events-auto"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#252e28]">
        <div className="flex items-center gap-2 min-w-0">
          <Sliders className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <div className="min-w-0">
            <div className="text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white leading-none">
              AFTERFALL · Edit HUD Mode
            </div>
            <div className="text-[10px] text-[#949e95] flex items-center gap-1 mt-0.5">
              <Move className="w-3 h-3 text-[#f59e0b]" />
              <span className="truncate">Drag HUD panels on screen · Gameplay locked</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand Editor' : 'Minimize to Drag Panels'}
          className="h-7 px-2 rounded bg-[#161b18] hover:bg-[#222a25] border border-[#2d3630] text-[#d6d3cd] flex items-center gap-1 text-[10px] cursor-pointer shrink-0"
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Expand' : 'Hide'}</span>
        </button>
      </div>

      {!collapsed && (
        <div className="pt-2.5 space-y-3">
          {/* 1. Select & Show/Hide HUD Elements */}
          <div>
            <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">
              Select Module (Click to Edit / Drag on Screen)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {HUD_ELEMENT_META.map(({ key, short }) => {
                const tr = getHudElementTransform(settings, key);
                const isSel = selectedElement === key;
                return (
                  <div
                    key={key}
                    className={`rounded border flex items-center justify-between overflow-hidden ${
                      isSel
                        ? 'bg-[#211b10] border-[#f59e0b]'
                        : tr.visible
                        ? 'bg-[#141916] border-[#28312b]'
                        : 'bg-[#0f1210] border-[#1f2621] opacity-65'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`hud-select-${key}`}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        onSelectElement(key);
                      }}
                      className="flex-1 h-8 px-2 text-left text-[11px] font-semibold truncate cursor-pointer text-white"
                    >
                      {short}
                    </button>
                    <button
                      type="button"
                      data-testid={`hud-toggle-${key}`}
                      aria-label={`Toggle ${short}`}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        onChange(patchHudElement(settings, key, { visible: !tr.visible }));
                      }}
                      className="h-8 w-8 flex items-center justify-center border-l border-[#252e28] hover:bg-[#202823] cursor-pointer shrink-0"
                    >
                      {tr.visible ? (
                        <Eye className="w-3.5 h-3.5 text-[#4ade80]" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-[#737c75]" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Selected Element Fine-Tuning (Position, Scale, Opacity) */}
          <div className="p-2.5 bg-[#121714] border border-[#2d3630] rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#fde047] uppercase">
                Selected: {selMeta.label}
              </span>
              <button
                type="button"
                data-testid="hud-reset-selected-pos"
                onClick={() => {
                  soundEngine.playButtonClick();
                  onChange(
                    patchHudElement(settings, selectedElement, { x: 0, y: 0, scale: 1, opacity: 1 })
                  );
                }}
                className="text-[10px] text-[#949e95] hover:text-white underline cursor-pointer"
              >
                Reset Panel ({Math.round(sel.x)}, {Math.round(sel.y)})
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#a8a29e]">Panel Scale</span>
                  <span className="text-[#fde047] font-bold">{Math.round(sel.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  data-testid="hud-selected-scale"
                  min={0.7}
                  max={1.35}
                  step={0.05}
                  value={sel.scale}
                  onChange={(e) =>
                    onChange(patchHudElement(settings, selectedElement, { scale: Number(e.target.value) }))
                  }
                  className="w-full accent-[#d97706]"
                />
              </label>

              <label className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#a8a29e]">Panel Opacity</span>
                  <span className="text-[#7dd3fc] font-bold">{Math.round(sel.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  data-testid="hud-selected-opacity"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={sel.opacity}
                  onChange={(e) =>
                    onChange(patchHudElement(settings, selectedElement, { opacity: Number(e.target.value) }))
                  }
                  className="w-full accent-[#38bdf8]"
                />
              </label>
            </div>
          </div>

          {/* 3. Quick Slot Dock Position + Loot Feed Toggle */}
          <div className="flex items-end justify-between gap-2">
            <div className="flex-1">
              <div className="text-[10px] uppercase text-[#8a948c] mb-1">Quick Slots Dock</div>
              <div className="grid grid-cols-4 gap-1">
                {positions.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    data-testid={`hud-quickpos-${pos}`}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      update({ quickSlotPosition: pos });
                    }}
                    className={`h-8 rounded border uppercase text-[10px] cursor-pointer ${
                      settings.quickSlotPosition === pos
                        ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a] font-bold'
                        : 'bg-[#141916] border-[#273129] text-[#a8a29e]'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonClick();
                update({ showLootFeed: !(settings.showLootFeed ?? true) });
              }}
              className={`h-8 px-2.5 rounded border text-[10px] uppercase cursor-pointer shrink-0 ${
                (settings.showLootFeed ?? true)
                  ? 'bg-[#17241c] border-[#4ade80] text-[#bbf7d0] font-bold'
                  : 'bg-[#121614] border-[#263028] text-[#737c75]'
              }`}
            >
              Loot Feed {(settings.showLootFeed ?? true) ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* 4. Global Scale, Mobile Button Size & Global Transparency */}
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#a8a29e]">HUD Size</span>
                <span className="text-white font-bold">{Math.round(settings.hudScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.3}
                step={0.05}
                value={settings.hudScale}
                onChange={(e) => update({ hudScale: Number(e.target.value) })}
                className="w-full accent-[#d97706]"
              />
            </label>

            <label className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#a8a29e]">Mobile Btn</span>
                <span className="text-[#fde047] font-bold">{Math.round(settings.buttonScale * 100)}%</span>
              </div>
              <input
                type="range"
                data-testid="hud-mobile-btn-scale"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.buttonScale}
                onChange={(e) => update({ buttonScale: Number(e.target.value) })}
                className="w-full accent-[#d97706]"
              />
            </label>

            <label className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#a8a29e]">Opacity</span>
                <span className="text-[#7dd3fc] font-bold">{Math.round(settings.hudOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.05}
                value={settings.hudOpacity}
                onChange={(e) => update({ hudOpacity: Number(e.target.value) })}
                className="w-full accent-[#38bdf8]"
              />
            </label>
          </div>

          {/* 5. Mobile Pad Fine Position Sliders */}
          <div className="p-2 bg-[#121714] border border-[#242c27] rounded grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
            <label className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-[#8a948c]">Stick X</span>
                <span className="text-[#86efac]">{settings.joystickOffsetX}</span>
              </div>
              <input
                type="range"
                min={-24}
                max={72}
                step={4}
                value={settings.joystickOffsetX}
                onChange={(e) => update({ joystickOffsetX: Number(e.target.value) })}
                className="w-full accent-[#4ade80]"
              />
            </label>
            <label className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-[#8a948c]">Stick Y</span>
                <span className="text-[#86efac]">{settings.joystickOffsetY}</span>
              </div>
              <input
                type="range"
                min={-24}
                max={72}
                step={4}
                value={settings.joystickOffsetY}
                onChange={(e) => update({ joystickOffsetY: Number(e.target.value) })}
                className="w-full accent-[#4ade80]"
              />
            </label>
            <label className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-[#8a948c]">Pad X</span>
                <span className="text-[#fca5a5]">{settings.actionOffsetX}</span>
              </div>
              <input
                type="range"
                min={-24}
                max={72}
                step={4}
                value={settings.actionOffsetX}
                onChange={(e) => update({ actionOffsetX: Number(e.target.value) })}
                className="w-full accent-[#ef4444]"
              />
            </label>
            <label className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-[#8a948c]">Pad Y</span>
                <span className="text-[#fca5a5]">{settings.actionOffsetY}</span>
              </div>
              <input
                type="range"
                min={-24}
                max={72}
                step={4}
                value={settings.actionOffsetY}
                onChange={(e) => update({ actionOffsetY: Number(e.target.value) })}
                className="w-full accent-[#ef4444]"
              />
            </label>
          </div>
        </div>
      )}

      {/* Action Footer (Always visible even when collapsed!) */}
      <div className="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-[#252e28]">
        <GameButton
          size="sm"
          variant="ghost"
          icon={<RotateCcw className="w-3.5 h-3.5" />}
          data-testid="hud-editor-reset-btn"
          onClick={() => {
            soundEngine.playButtonClick();
            onChange({
              ...DEFAULT_HUD_SETTINGS,
              elements: { ...(DEFAULT_HUD_SETTINGS.elements || {}) },
            });
          }}
        >
          Reset Default
        </GameButton>
        <div className="flex items-center gap-1.5">
          <GameButton
            size="sm"
            variant="secondary"
            icon={<X className="w-3.5 h-3.5" />}
            data-testid="hud-editor-cancel-btn"
            onClick={onCancel}
          >
            Cancel
          </GameButton>
          <GameButton
            size="sm"
            variant="success"
            icon={<Check className="w-3.5 h-3.5" />}
            data-testid="hud-editor-save-btn"
            onClick={onSave}
          >
            Save HUD
          </GameButton>
        </div>
      </div>
    </div>
  );
};
