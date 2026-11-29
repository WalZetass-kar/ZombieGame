import React, { useEffect, useState } from 'react';
import { Hammer, Home, Shield, Sprout, Wrench, Flame, Droplets, Sparkles, Swords, Clock, X, PackageCheck, Zap, ArrowUpCircle, Lock } from 'lucide-react';
import {
  BaseSiegeState,
  BuildingPartType,
  CharacterAttributes,
  CharacterSkills,
  CraftingCategory,
  CraftingWorkbenchState,
  FarmingPlotState,
  InventoryItemInstance,
  MarkasRoomId,
  MarkasRoomType,
  PlayerStructure,
  VehicleInstance,
  WorkstationType,
  WorldBuilding,
} from '../game/types';
import {
  BUILDING_BLUEPRINTS,
  CRAFTING_RECIPES,
  INDONESIAN_CROPS,
  INDONESIAN_ITEMS,
} from '../game/itemsData';
import {
  CRAFTING_CATEGORIES,
  WORKBENCH_TIERS,
  checkCanQueueRecipe,
  createInitialCraftingWorkbenchState,
  getAvailableMaterialCount,
  getRecipeCraftDurationSeconds,
  getRecipeCraftingCategory,
  getRecipeWorkbenchTier,
} from '../game/craftingSystem';
import {
  MINECRAFT_GRID_PATTERNS,
  countGridIngredients,
  matchMinecraftGridPattern,
} from '../game/craftingGridSystem';
import {
  BASE_UPGRADE_TIERS,
  BUILDING_PART_UPGRADE_CONFIGS,
  MARKAS_ROOM_UPGRADE_CONFIGS,
  WEAPON_UPGRADE_TIERS,
} from '../game/rules';
import { createInitialBuildingParts, createInitialMarkasRooms } from '../game/worldGen';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton, GameModal, GameTabs, StatBar } from './ui/GameUI';
import { PixelItemIcon } from './ui/PixelItemIcon';

export type CraftingModalTab = 'crafting' | 'building' | 'markas_upgrade' | 'farming';

interface CraftingBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: CraftingModalTab;
  activeMarkasRoom?: MarkasRoomType | null;
  buildings?: WorldBuilding[];
  baseSiegeState?: BaseSiegeState;
  workbenchState?: CraftingWorkbenchState;
  generatorPowered?: boolean;
  crafterNpcCount?: number;
  inventory: InventoryItemInstance[];
  attributes: CharacterAttributes;
  skills: CharacterSkills;
  structures: PlayerStructure[];
  farmingPlots: FarmingPlotState[];
  vehicles: VehicleInstance[];
  playerPos: { x: number; z: number };
  onCraftRecipe: (recipeCode: string) => void;
  onGridCraft?: (slots: (string | null)[]) => void;
  onCancelCraftQueue?: (queueItemId: string) => void;
  onClaimCraftOutput?: (outputItemId: string) => void;
  onUpgradeWorkbench?: () => void;
  onRepairInventoryItem?: (itemId: string) => void;
  onBuildStructure: (type: PlayerStructure['type'], name: string, woodCost: number, maxHealth: number) => void;
  onStartBuildPlacement?: (type: PlayerStructure['type'], name: string, woodCost: number, maxHealth: number) => void;
  onPlantCrop: (cropType: FarmingPlotState['cropType']) => void;
  onWaterPlot: (plotId: string) => void;
  onHarvestPlot: (plotId: string) => void;
  onRepairVehicle: (vehicleId: string) => void;
  onUpgradeBuildingLevel?: (buildingId: string) => void;
  onRepairBuildingHealth?: (buildingId: string) => void;
  onBarricadeWindows?: (buildingId: string) => void;
  onRepairStructure?: (structureId: string) => void;
  onUpgradeStructure?: (structureId: string) => void;
  onDemolishStructure?: (structureId: string) => void;
  onMoveStructure?: (structureId: string) => void;
  onUnlockOrUpgradeRoom?: (buildingId: string, roomId: MarkasRoomId) => void;
  onUpgradeBuildingPart?: (buildingId: string, partType: BuildingPartType) => void;
  onRepairBuildingPart?: (buildingId: string, partType: BuildingPartType) => void;
  onUpgradeWeaponTier?: (weaponInstanceId: string) => void;
  onTriggerZombieSiegeNow?: () => void;
  onSetSiegeCycleMinutes?: (minutes: 5 | 10 | 15) => void;
  onTabChange?: (tab: CraftingModalTab) => void;
}

export const CraftingBuildingModal: React.FC<CraftingBuildingModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'crafting',
  buildings = [],
  baseSiegeState,
  workbenchState,
  generatorPowered = true,
  crafterNpcCount = 0,
  inventory,
  structures,
  farmingPlots,
  onCraftRecipe,
  onGridCraft,
  onCancelCraftQueue,
  onClaimCraftOutput,
  onUpgradeWorkbench,
  onRepairInventoryItem,
  onBuildStructure,
  onStartBuildPlacement,
  onPlantCrop,
  onWaterPlot,
  onHarvestPlot,
  onUpgradeBuildingLevel,
  onRepairBuildingHealth,
  onBarricadeWindows,
  onRepairStructure,
  onUpgradeStructure,
  onDemolishStructure,
  onMoveStructure,
  onUnlockOrUpgradeRoom,
  onUpgradeBuildingPart,
  onRepairBuildingPart,
  onUpgradeWeaponTier,
  onTriggerZombieSiegeNow,
  onSetSiegeCycleMinutes,
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<CraftingModalTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | CraftingCategory>('ALL');
  const [craftMode, setCraftMode] = useState<'recipes' | 'grid3x3'>('recipes');
  const [gridSlots, setGridSlots] = useState<(string | null)[]>(Array(9).fill(null));
  const [selectedBrushItem, setSelectedBrushItem] = useState<string>('kayu_papan');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const wb = workbenchState || createInitialCraftingWorkbenchState();
  const wbSpec = WORKBENCH_TIERS[wb.tier];
  const nextWbSpec = wb.tier < 3 ? WORKBENCH_TIERS[(wb.tier + 1) as 2 | 3] : null;
  const canUpgradeWb =
    nextWbSpec !== null &&
    nextWbSpec.upgradeCost.every((c) => getAvailableMaterialCount(inventory, c.itemCode) >= c.quantity);

  const getItemCount = (itemCode: string) => getAvailableMaterialCount(inventory, itemCode);

  const mainBase = buildings.find((b) => b.isMainBase) || buildings[0];
  const mainBaseLvl = mainBase?.level || 1;
  const mainBaseTierSpec = BASE_UPGRADE_TIERS[mainBaseLvl] || BASE_UPGRADE_TIERS[1];
  const nextBaseTierSpec = BASE_UPGRADE_TIERS[mainBaseLvl + 1] || null;
  const mainBaseHp = Math.round(mainBase?.health ?? mainBaseTierSpec.maxHealth);
  const mainBaseMaxHp = Math.round(mainBase?.maxHealth ?? mainBaseTierSpec.maxHealth);

  const canUpgradeMainBase =
    nextBaseTierSpec !== null &&
    nextBaseTierSpec.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);
  const canRepairMainBase =
    mainBaseHp < mainBaseMaxHp &&
    (getItemCount('kayu_papan') >= 1 || getItemCount('batu_bata') >= 1);

  const mainBaseRooms = mainBase?.rooms || createInitialMarkasRooms();
  const mainBaseParts = mainBase?.parts || createInitialBuildingParts();
  const roomOrder: MarkasRoomId[] = ['workshop', 'storage', 'kitchen', 'medical', 'defense', 'living'];
  const partOrder: BuildingPartType[] = ['dinding', 'pintu', 'jendela', 'lantai', 'ruangan', 'fasilitas'];
  const weaponItems = inventory.filter((item) => Boolean(INDONESIAN_ITEMS[item.itemCode]?.weaponStats));
  const repairableGear = inventory.filter((item) => {
    const def = INDONESIAN_ITEMS[item.itemCode];
    const maxDur = item.maxDurability || def?.maxDurability;
    return typeof maxDur === 'number' && item.durability < maxDur;
  });

  const filteredRecipes = CRAFTING_RECIPES.filter((r) =>
    selectedCategory === 'ALL' ? true : getRecipeCraftingCategory(r) === selectedCategory
  );

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Craft & Base"
      icon={<Hammer className="w-5 h-5" />}
      testId="crafting-building-modal"
      headerRight={
        <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-mono text-[#a8a29e]">
          <span className="flex items-center gap-1"><PixelItemIcon itemCode="kayu_papan" size={13} /> {getItemCount('kayu_papan')}</span>
          <span className="flex items-center gap-1"><PixelItemIcon itemCode="batu_bata" size={13} /> {getItemCount('batu_bata')}</span>
          <span className="flex items-center gap-1"><PixelItemIcon itemCode="besi_logam" size={13} /> {getItemCount('besi_logam')}</span>
          <span className="flex items-center gap-1"><PixelItemIcon itemCode="komponen_elektronik" size={13} /> {getItemCount('komponen_elektronik')}</span>
        </div>
      }
    >
      <GameTabs<CraftingModalTab>
        active={activeTab}
        onChange={(nextTab) => {
          setActiveTab(nextTab);
          onTabChange?.(nextTab);
        }}
        tabs={[
          { id: 'crafting', label: 'Craft', icon: <Hammer className="w-3.5 h-3.5" />, badge: CRAFTING_RECIPES.length },
          { id: 'building', label: 'Build', icon: <Home className="w-3.5 h-3.5" />, badge: structures.length },
          { id: 'markas_upgrade', label: 'Base Upgrade', icon: <Shield className="w-3.5 h-3.5" />, badge: `Lv.${mainBaseLvl}` },
          { id: 'farming', label: 'Farm', icon: <Sprout className="w-3.5 h-3.5" />, badge: farmingPlots.length },
        ]}
      />

      <div className="flex-1 p-3 sm:p-4 overflow-y-auto min-h-0">
        {/* TAB 1: ADVANCED CRAFTING WORKBENCH (RECIPE LIST + MINECRAFT-STYLE 3x3 CRAFTING TABLE GRID!) */}
        {activeTab === 'crafting' && (
          <div className="space-y-3">
            {/* Mode Switcher: Daftar Resep vs Meja Craft 3x3 Ala Minecraft */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-[#101512] border border-[#2a372d] rounded">
              <div className="text-[11px] font-mono text-[#a8a29e]">
                <span className="text-[#fde047] font-bold">RUANG CRAFT SENJATA & PERALATAN</span> · Susun pola 3×3 atau pilih resep cepat
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="craft-mode-recipes"
                  onClick={() => setCraftMode('recipes')}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                    craftMode === 'recipes'
                      ? 'bg-[#b91c1c] border-[#ef4444] text-white'
                      : 'bg-[#161d18] border-[#2d3a31] text-[#a8a29e] hover:text-white'
                  }`}
                >
                  📋 Daftar Resep ({CRAFTING_RECIPES.length})
                </button>
                <button
                  type="button"
                  data-testid="craft-mode-grid3x3"
                  onClick={() => setCraftMode('grid3x3')}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                    craftMode === 'grid3x3'
                      ? 'bg-[#b45309] border-[#f59e0b] text-white'
                      : 'bg-[#161d18] border-[#2d3a31] text-[#fde047] hover:text-white'
                  }`}
                >
                  🧱 Meja Grid 3×3 (Minecraft)
                </button>
              </div>
            </div>

            {craftMode === 'grid3x3' && (() => {
              const matchedPattern = matchMinecraftGridPattern(gridSlots);
              const gridCounts = countGridIngredients(gridSlots);
              const hasAllGridMats =
                matchedPattern !== null &&
                Object.entries(gridCounts).every(([code, qty]) => getItemCount(code) >= qty);
              const paletteItems = Array.from(
                new Set([
                  'kayu_papan',
                  'batu_bata',
                  'besi_logam',
                  'inti_baja',
                  'komponen_elektronik',
                  'bambu_batang',
                  'kain_perca',
                  'antiseptik',
                  'buah_kelapa',
                  'daging_ayam_mentah',
                  'daging_rusa_mentah',
                  'daging_babi_mentah',
                  'ikan_sungai_segar',
                  ...inventory.filter((it) => !it.isEquipped && it.quantity > 0).map((it) => it.itemCode),
                ])
              ).filter((code) => Boolean(INDONESIAN_ITEMS[code]));

              return (
                <div
                  data-testid="minecraft-grid-crafting-panel"
                  className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 bg-[#121714] border border-[#3a3122] rounded"
                >
                  {/* Left: 3x3 Interactive Crafting Table + Output Slot */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 p-3 bg-[#0c100d] border border-[#2a332b] rounded">
                      {/* 3x3 Grid */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {gridSlots.map((slotCode, idx) => {
                          const def = slotCode ? INDONESIAN_ITEMS[slotCode] : null;
                          return (
                            <button
                              key={idx}
                              type="button"
                              data-testid={`craft-grid-slot-${idx}`}
                              onClick={() => {
                                setGridSlots((prev) => {
                                  const next = [...prev];
                                  next[idx] = next[idx] === selectedBrushItem ? null : selectedBrushItem;
                                  return next;
                                });
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                setGridSlots((prev) => {
                                  const next = [...prev];
                                  next[idx] = null;
                                  return next;
                                });
                              }}
                              title={def ? `${def.name} (klik untuk hapus/ganti)` : 'Klik untuk menaruh bahan terpilih'}
                              className={`w-16 h-16 rounded border-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                def
                                  ? 'bg-[#1c241e] border-[#d97706] text-white'
                                  : 'bg-[#111512] border-[#28322a] hover:border-[#4ade80]/60 text-[#525e55]'
                              }`}
                            >
                              {def ? (
                                <>
                                  <PixelItemIcon itemCode={slotCode} category={def.category} size={22} />
                                  <span className="text-[8px] font-mono truncate max-w-[56px] text-[#d6d3cd]">
                                    {def.name.split(' ')[0]}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] font-mono opacity-40">+</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="text-2xl font-black text-[#f59e0b]">→</div>

                      {/* Output Result Slot */}
                      <div className="flex flex-col items-center gap-2 min-w-[140px]">
                        <div
                          data-testid="craft-grid-output"
                          className={`w-24 h-24 rounded-md border-2 flex flex-col items-center justify-center p-2 text-center ${
                            matchedPattern
                              ? hasAllGridMats
                                ? 'bg-[#17281a] border-[#4ade80] shadow-lg'
                                : 'bg-[#261b12] border-[#f59e0b]'
                              : 'bg-[#111512] border-[#262f28]'
                          }`}
                        >
                          {matchedPattern ? (
                            <>
                              <PixelItemIcon itemCode={matchedPattern.resultItemCode} size={30} />
                              <span className="text-[10px] font-mono font-bold text-white mt-1 leading-tight">
                                {matchedPattern.resultQuantity}× {INDONESIAN_ITEMS[matchedPattern.resultItemCode]?.name.split(' ').slice(0, 2).join(' ')}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-[#647066]">Susun Pola 3×3</span>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <GameButton
                            size="sm"
                            variant={hasAllGridMats ? 'amber' : 'secondary'}
                            disabled={!hasAllGridMats}
                            data-testid="craft-grid-execute-btn"
                            onClick={() => {
                              if (matchedPattern && hasAllGridMats) {
                                onGridCraft?.(gridSlots);
                              }
                            }}
                          >
                            ⚒️ Tempa!
                          </GameButton>
                          <GameButton
                            size="sm"
                            variant="ghost"
                            onClick={() => setGridSlots(Array(9).fill(null))}
                          >
                            Reset
                          </GameButton>
                        </div>
                      </div>
                    </div>

                    {/* Selectable Material Brush Palette */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase text-[#949e95]">
                        1. Pilih Bahan (lalu klik petak 3×3 di atas):
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {paletteItems.map((code) => {
                          const def = INDONESIAN_ITEMS[code];
                          const count = getItemCount(code);
                          const active = selectedBrushItem === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              onClick={() => setSelectedBrushItem(code)}
                              className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                                active
                                  ? 'bg-[#b45309] border-[#fde047] text-white font-bold'
                                  : count > 0
                                  ? 'bg-[#161e18] border-[#2c3a30] text-[#ebe7df] hover:border-[#4ade80]'
                                  : 'bg-[#111512] border-[#222824] text-[#647066]'
                              }`}
                            >
                              <PixelItemIcon itemCode={code} category={def.category} size={13} />
                              <span className="truncate max-w-[90px]">{def.name.split(' ')[0]}</span>
                              <span className={count > 0 ? 'text-[#86efac]' : 'text-[#f87171]'}>({count})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right: Buku Pola 3x3 (1-Click Auto-Arrange Pattern Helper) */}
                  <div className="lg:col-span-5 bg-[#0c100d] border border-[#28322a] rounded p-2.5 space-y-2 max-h-[340px] overflow-y-auto">
                    <div className="text-[11px] font-mono font-bold uppercase text-[#fde047]">
                      📖 Buku Pola Grid 3×3 (Klik untuk Susun)
                    </div>
                    <div className="space-y-1.5">
                      {MINECRAFT_GRID_PATTERNS.map((pat) => {
                        const needed = countGridIngredients(pat.pattern);
                        const ready = Object.entries(needed).every(([c, q]) => getItemCount(c) >= q);
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            data-testid={`grid-pattern-fill-${pat.id}`}
                            onClick={() => setGridSlots([...pat.pattern])}
                            className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                              ready
                                ? 'bg-[#142217] border-[#2f5b39] hover:border-[#4ade80]'
                                : 'bg-[#131715] border-[#242c27] hover:border-[#57534e]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="font-bold text-white flex items-center gap-1.5">
                                <PixelItemIcon itemCode={pat.resultItemCode} size={14} />
                                <span>{pat.name}</span>
                              </span>
                              <span className={ready ? 'text-[#4ade80] text-[9px]' : 'text-[#949e95] text-[9px]'}>
                                {ready ? 'SIAP' : 'Pola'}
                              </span>
                            </div>
                            <div className="text-[9px] font-mono text-[#949e95] mt-0.5">{pat.hint}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {craftMode === 'recipes' && (
            <>
            {/* Workbench Tier Banner + Upgrade Bar */}
            <div
              data-testid="workbench-tier-banner"
              className="p-3 bg-[#131915] border border-[#2a372d] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                    {wbSpec.name} (Tier {wb.tier}/3)
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1a281d] border border-[#2f5236] text-[#86efac]">
                    Speed {wbSpec.craftSpeedMult}×
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                      generatorPowered
                        ? 'bg-[#12242c] border-[#1e4b5f] text-[#7dd3fc]'
                        : 'bg-[#281b12] border-[#5f3b1e] text-[#fdba74]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    {generatorPowered ? 'Generator ON' : 'Generator OFF'}
                  </span>
                  {crafterNpcCount > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#272013] border border-[#614a1e] text-[#fde047]">
                      +{crafterNpcCount} NPC Crafter
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-mono text-[#949e95]">{wbSpec.subtitle}</p>
              </div>
              {nextWbSpec && onUpgradeWorkbench ? (
                <div className="flex flex-col sm:items-end gap-1 shrink-0">
                  <div className="flex flex-wrap gap-1">
                    {nextWbSpec.upgradeCost.map((c) => {
                      const have = getItemCount(c.itemCode);
                      const ok = have >= c.quantity;
                      return (
                        <span
                          key={c.itemCode}
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                            ok
                              ? 'bg-[#112416] border-[#265430] text-[#86efac]'
                              : 'bg-[#241313] border-[#522424] text-[#fca5a5]'
                          }`}
                        >
                          <PixelItemIcon itemCode={c.itemCode} size={12} className="inline-block mr-1 align-middle" />
                          {have}/{c.quantity}
                        </span>
                      );
                    })}
                  </div>
                  <GameButton
                    size="sm"
                    variant={canUpgradeWb ? 'amber' : 'secondary'}
                    disabled={!canUpgradeWb}
                    icon={<ArrowUpCircle className="w-3.5 h-3.5" />}
                    data-testid="upgrade-workbench-btn"
                    onClick={() => {
                      setConfirmRequest({
                        title: `Upgrade ke ${nextWbSpec.name}?`,
                        message: `Material upgrade meja kerja akan dikonsumsi secara permanen.`,
                        details: nextWbSpec.upgradeCost.map((c) => {
                          const name = INDONESIAN_ITEMS[c.itemCode]?.name || c.itemCode;
                          return `${c.quantity}x ${name}`;
                        }),
                        confirmLabel: `Upgrade ke ${nextWbSpec.name}`,
                        variant: 'amber',
                        onConfirm: () => onUpgradeWorkbench?.(),
                      });
                    }}
                  >
                    Upgrade ke {nextWbSpec.name}
                  </GameButton>
                </div>
              ) : (
                <span className="text-[10px] font-mono font-bold text-[#fde047] uppercase shrink-0">
                  MAX TIER · INDUSTRIAL
                </span>
              )}
            </div>

            {/* Active Crafting Queue + Output Buffer Storage */}
            {(wb.queue.length > 0 || wb.outputStorage.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {/* Active Queue */}
                <div
                  data-testid="crafting-queue-panel"
                  className="p-2.5 bg-[#111613] border border-[#2a342c] rounded space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-[#fde047] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Antrean Crafting ({wb.queue.length}/{wbSpec.maxQueueLength})
                    </span>
                    <span className="text-[#8a948c]">Berjalan otomatis</span>
                  </div>
                  {wb.queue.length === 0 ? (
                    <div className="text-[10px] font-mono text-[#6e7870]">Tidak ada proses aktif.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {wb.queue.map((job, idx) => {
                        const pct = Math.min(100, Math.round((job.elapsedSeconds / Math.max(0.1, job.totalSeconds)) * 100));
                        const remSec = Math.max(0, job.totalSeconds - job.elapsedSeconds);
                        return (
                          <div
                            key={job.id}
                            data-testid={`craft-queue-job-${idx}`}
                            className="p-2 bg-[#161c18] border border-[#28332b] rounded space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="text-white font-bold truncate">
                                {idx === 0 ? '⚒️ ' : '⏳ '}
                                {job.name} x{job.resultQuantity}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[#fde047] tabular-nums">
                                  {idx === 0 ? `${remSec.toFixed(1)}d` : 'Antre'}
                                </span>
                                {onCancelCraftQueue && (
                                  <button
                                    type="button"
                                    data-testid={`cancel-queue-btn-${idx}`}
                                    onClick={() => onCancelCraftQueue(job.id)}
                                    title="Batalkan & kembalikan bahan"
                                    className="px-1.5 py-0.5 text-[10px] bg-[#2a1515] hover:bg-[#7f1d1d] border border-[#612727] rounded text-[#fca5a5] cursor-pointer flex items-center gap-0.5"
                                  >
                                    <X className="w-3 h-3" /> Batal
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="w-full h-1.5 bg-[#0c100d] rounded overflow-hidden">
                              <div
                                className="h-full bg-[#eab308] transition-all duration-100"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Output Storage Buffer (when backpack full) */}
                <div
                  data-testid="crafting-output-storage"
                  className="p-2.5 bg-[#111613] border border-[#2a342c] rounded space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-[#86efac] flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5" /> Output Workbench ({wb.outputStorage.length})
                    </span>
                    <span className="text-[#8a948c]">Aman jika tas penuh</span>
                  </div>
                  {wb.outputStorage.length === 0 ? (
                    <div className="text-[10px] font-mono text-[#6e7870]">
                      Hasil craft langsung masuk tas jika ruang tersedia.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-28 overflow-y-auto">
                      {wb.outputStorage.map((out) => {
                        const def = INDONESIAN_ITEMS[out.itemCode];
                        return (
                          <div
                            key={out.id}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#161e18] border border-[#2a4230] rounded text-[11px] font-mono"
                          >
                            <span className="truncate text-white inline-flex items-center gap-1">
                              <PixelItemIcon itemCode={out.itemCode} category={def?.category} size={13} />
                              <span>{def?.name || out.itemCode} x{out.quantity}</span>
                            </span>
                            {onClaimCraftOutput && (
                              <GameButton
                                size="sm"
                                variant="success"
                                data-testid={`claim-output-${out.itemCode}`}
                                onClick={() => onClaimCraftOutput(out.id)}
                              >
                                Ambil
                              </GameButton>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick Gear Repair Strip using Repair Kit */}
            {repairableGear.length > 0 && onRepairInventoryItem && (
              <div className="p-2.5 bg-[#141916] border border-[#2c382f] rounded flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-mono text-[#e7e5df]">
                  <span className="font-bold text-[#38bdf8]">🧰 Perbaiki Gear Rusak:</span>{' '}
                  Repair Kit dimiliki: <span className="text-[#fde047] font-bold">{getItemCount('kit_perbaikan')}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {repairableGear.slice(0, 4).map((gear) => {
                    const def = INDONESIAN_ITEMS[gear.itemCode];
                    const maxD = gear.maxDurability || def?.maxDurability || 100;
                    return (
                      <GameButton
                        key={gear.id}
                        size="sm"
                        variant={getItemCount('kit_perbaikan') > 0 ? 'secondary' : 'secondary'}
                        disabled={getItemCount('kit_perbaikan') <= 0}
                        onClick={() => onRepairInventoryItem(gear.id)}
                      >
                        <PixelItemIcon itemCode={gear.itemCode} category={def?.category} size={13} className="inline-block mr-1" />
                        {def?.name.split(' ')[0]} ({Math.round((gear.durability / maxD) * 100)}%)
                      </GameButton>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 10 Crafting Category Filter Tabs */}
            <div
              data-testid="crafting-category-filters"
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
            >
              {(['ALL', ...CRAFTING_CATEGORIES] as Array<'ALL' | CraftingCategory>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`craft-cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 text-[10px] sm:text-[11px] font-mono rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#eab308] text-[#090c0a] border-[#fef08a] font-bold'
                      : 'bg-[#151a17] text-[#949e95] border-[#252f27] hover:text-white'
                  }`}
                >
                  {cat === 'ALL' ? `Semua (${CRAFTING_RECIPES.length})` : cat}
                </button>
              ))}
            </div>

            <div
              data-testid="crafting-recipes-list"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {filteredRecipes.map((recipe) => {
                const check = checkCanQueueRecipe({
                  recipe,
                  inventory,
                  workbench: wb,
                  generatorPowered,
                });
                const reqTier = getRecipeWorkbenchTier(recipe);
                const craftDur = getRecipeCraftDurationSeconds(recipe);
                const resultDef = INDONESIAN_ITEMS[recipe.resultItemCode];
                const catLabel = getRecipeCraftingCategory(recipe);
                return (
                  <div
                    key={recipe.code}
                    data-testid={`recipe-card-${recipe.code}`}
                    className={`p-3 bg-[#151a17] border rounded flex flex-col justify-between gap-2 ${
                      wb.tier < reqTier
                        ? 'border-[#332727] opacity-80'
                        : check.ok
                        ? 'border-[#2f4533]'
                        : 'border-[#263028]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <PixelItemIcon itemCode={recipe.resultItemCode} category={resultDef?.category} size={16} />
                          <span className="truncate">{resultDef?.name || recipe.name}</span>
                        </span>
                        <span className="text-[11px] font-mono text-[#fde047] shrink-0">
                          x{recipe.resultQuantity}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[9px] font-mono text-[#8a948c]">
                        <span className="px-1.5 py-0.5 rounded bg-[#0e1310] border border-[#222c24]">
                          {catLabel}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border ${
                            wb.tier >= reqTier
                              ? 'bg-[#121f16] border-[#27472f] text-[#86efac]'
                              : 'bg-[#2a1616] border-[#5c2626] text-[#fca5a5]'
                          }`}
                        >
                          Tier {reqTier}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" /> {craftDur.toFixed(1)}d
                        </span>
                        {recipe.requiresBlueprint && (
                          <span className="text-[#c084fc] flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" /> Blueprint
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {recipe.ingredients.map((ing) => {
                          const have = getItemCount(ing.itemCode);
                          const ok = have >= ing.quantity;
                          const shortName =
                            INDONESIAN_ITEMS[ing.itemCode]?.name.split(' ')[0] || ing.itemCode;
                          return (
                            <span
                              key={ing.itemCode}
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                ok
                                  ? 'bg-[#112416] border-[#265430] text-[#86efac]'
                                  : 'bg-[#241313] border-[#522424] text-[#fca5a5]'
                              }`}
                            >
                              {shortName} {have}/{ing.quantity}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <GameButton
                      size="sm"
                      variant={check.ok ? 'amber' : 'secondary'}
                      fullWidth
                      disabled={!check.ok}
                      data-testid={`craft-btn-${recipe.code}`}
                      onClick={() => onCraftRecipe(recipe.code)}
                      title={check.reason || 'Tambahkan ke antrean crafting'}
                    >
                      {check.ok ? 'Craft' : check.reason || 'Material Kurang'}
                    </GameButton>
                  </div>
                );
              })}
            </div>
            </>
            )}
          </div>
        )}

        {/* TAB 2: BASE STRUCTURES */}
        {activeTab === 'building' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {BUILDING_BLUEPRINTS.map((bp) => {
                const haveWood = getItemCount('kayu_papan');
                const extrasOk = (bp.extraIngredients || []).every(
                  (ex) => getItemCount(ex.itemCode) >= ex.quantity
                );
                const canBuild = haveWood >= bp.woodCost && extrasOk;
                return (
                  <div
                    key={bp.type}
                    data-testid={`defense-blueprint-${bp.type}`}
                    className="p-3 bg-[#151a17] border border-[#263028] rounded flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <PixelItemIcon structureType={bp.type} size={16} />
                          <span className="truncate">{bp.name.split(' (')[0]}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#86efac]">
                          HP {bp.maxHealth}
                          {bp.damage ? ` · ${bp.damage} DMG` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-[#949e95] leading-snug line-clamp-2">
                        {bp.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-mono">
                        <span
                          className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${
                            haveWood >= bp.woodCost
                              ? 'bg-[#112416] border-[#265430] text-[#86efac]'
                              : 'bg-[#241313] border-[#522424] text-[#fca5a5]'
                          }`}
                        >
                          <PixelItemIcon itemCode="kayu_papan" size={11} /> {haveWood}/{bp.woodCost}
                        </span>
                        {(bp.extraIngredients || []).map((ex) => {
                          const haveEx = getItemCount(ex.itemCode);
                          const okEx = haveEx >= ex.quantity;
                          return (
                            <span
                              key={ex.itemCode}
                              className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${
                                okEx
                                  ? 'bg-[#112416] border-[#265430] text-[#86efac]'
                                  : 'bg-[#241313] border-[#522424] text-[#fca5a5]'
                              }`}
                            >
                              <PixelItemIcon itemCode={ex.itemCode} size={11} /> {haveEx}/{ex.quantity}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <GameButton
                        size="sm"
                        variant={canBuild ? 'primary' : 'secondary'}
                        fullWidth
                        disabled={!canBuild}
                        data-testid={`preview-build-${bp.type}`}
                        onClick={() => {
                          if (onStartBuildPlacement) {
                            onStartBuildPlacement(
                              bp.type,
                              bp.name.split(' (')[0],
                              bp.woodCost,
                              bp.maxHealth
                            );
                          } else {
                            onBuildStructure(bp.type, bp.name.split(' (')[0], bp.woodCost, bp.maxHealth);
                          }
                        }}
                      >
                        Pilih Lokasi
                      </GameButton>
                      <GameButton
                        size="sm"
                        variant={canBuild ? 'amber' : 'secondary'}
                        fullWidth
                        disabled={!canBuild}
                        data-testid={`build-blueprint-${bp.type}`}
                        onClick={() => onBuildStructure(bp.type, bp.name.split(' (')[0], bp.woodCost, bp.maxHealth)}
                      >
                        Build
                      </GameButton>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Placed Structures Management: Repair / Move / Demolish with Refund */}
            {structures.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#263028]">
                <div className="text-xs font-mono font-bold uppercase text-[#86efac]">
                  Struktur Markas Terbangun ({structures.length}): Perbaiki / Pindah / Bongkar
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {structures.map((st) => {
                    const isDamaged = st.health < st.maxHealth;
                    const curTier =
                      st.materialTier ||
                      (st.type === 'iron_wall' || st.type === 'reinforced_door' || st.type === 'reinforced_gate'
                        ? 'Besi'
                        : st.type === 'stone_wall' || st.type === 'dinding_bata'
                        ? 'Batu'
                        : 'Kayu');
                    const isUpgradeableWall =
                      (st.type === 'barikade_kayu' ||
                        st.type === 'wooden_fence' ||
                        st.type === 'pagar_bambu' ||
                        st.type === 'dinding_bata' ||
                        st.type === 'stone_wall' ||
                        st.type === 'pintu_kayu') &&
                      curTier !== 'Besi' &&
                      curTier !== 'Baja';
                    const nextTierLabel = curTier === 'Kayu' ? 'Batu' : 'Besi';
                    const reqMatCode = curTier === 'Kayu' ? 'batu_bata' : 'besi_logam';
                    const canUpgradeStruct = isUpgradeableWall && getItemCount(reqMatCode) >= 2;
                    return (
                      <div
                        key={st.id}
                        data-testid={`built-structure-${st.type}`}
                        className="p-2.5 bg-[#121714] border border-[#253028] rounded flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                            <PixelItemIcon structureType={st.type} size={14} />
                            <span className="truncate">{st.name}</span>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#18211b] border border-[#2d3b31] text-[#fde047]">
                              {curTier}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-[#949e95]">
                            HP {Math.round(st.health)}/{st.maxHealth} · ({Math.round(st.x)}, {Math.round(st.z)})
                            {st.type === 'water_storage' ? ` · Air ${Math.round(st.waterStored ?? 65)}%` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isUpgradeableWall && onUpgradeStructure && (
                            <GameButton
                              size="sm"
                              variant={canUpgradeStruct ? 'amber' : 'secondary'}
                              disabled={!canUpgradeStruct}
                              data-testid={`upgrade-structure-${st.id}`}
                              onClick={() => onUpgradeStructure(st.id)}
                              title={`Upgrade ke ${nextTierLabel} (Butuh 2x ${INDONESIAN_ITEMS[reqMatCode]?.name || reqMatCode})`}
                            >
                              ↑ {nextTierLabel}
                            </GameButton>
                          )}
                          {isDamaged && onRepairStructure && (
                            <GameButton size="sm" variant="success" onClick={() => onRepairStructure(st.id)}>
                              Repair
                            </GameButton>
                          )}
                          {onMoveStructure && (
                            <GameButton size="sm" variant="secondary" onClick={() => onMoveStructure(st.id)}>
                              Pindah
                            </GameButton>
                          )}
                          {onDemolishStructure && (
                            <GameButton
                              size="sm"
                              variant="danger"
                              data-testid={`demolish-structure-${st.id}`}
                              onClick={() => onDemolishStructure(st.id)}
                            >
                              Bongkar
                            </GameButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BASE UPGRADE (Main Base, 6 Rooms, 6 Parts, Weapon Forge) */}
        {activeTab === 'markas_upgrade' && (
          <div className="space-y-4">
            {/* Visual 4-Tier House Evolution Roadmap */}
            <div
              data-testid="markas-tier-roadmap"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#0f1411] border border-[#28342b] rounded p-2.5 font-mono"
            >
              {[1, 2, 3, 4].map((lv) => {
                const tier = BASE_UPGRADE_TIERS[lv];
                const isDone = mainBaseLvl > lv;
                const isCurrent = mainBaseLvl === lv;
                const isNext = mainBaseLvl + 1 === lv;
                return (
                  <div
                    key={lv}
                    className={`p-2 rounded border text-[10px] transition-all ${
                      isCurrent
                        ? 'bg-[#2a1f0a] border-[#fde047] text-[#fef3c7]'
                        : isDone
                        ? 'bg-[#102418] border-[#22c55e]/60 text-[#bbf7d0]'
                        : isNext
                        ? 'bg-[#171d19] border-[#d97706]/60 text-[#e2e8f0]'
                        : 'bg-[#111513] border-[#222c25] text-[#64748b]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        🏠 Lv.{lv} {tier.tier}
                      </span>
                      {isDone && <span className="text-[#4ade80]">✓</span>}
                      {isCurrent && <span className="text-[#fde047]">SAAT INI</span>}
                      {isNext && <span className="text-[#fb923c]">NEXT</span>}
                    </div>
                    <div className="text-[9px] opacity-85 mt-1">
                      HP {tier.maxHealth} · {tier.turretLevel} Turret
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Main Base Core + Siege */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <div
                data-testid="markas-upgrade-panel"
                className="lg:col-span-7 p-3.5 bg-[#151a17] border border-[#2f3c32] rounded space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-white">
                    🏠 Rumah Markas · Lv.{mainBaseLvl} ({mainBaseTierSpec.tier})
                  </div>
                  <span className="text-xs font-mono text-[#fde047]">
                    Turrets: {mainBase?.turretLevel ?? mainBaseTierSpec.turretLevel}
                  </span>
                </div>

                <StatBar
                  label="Base Health"
                  value={mainBaseHp}
                  max={mainBaseMaxHp}
                  valueLabel={`${mainBaseHp}/${mainBaseMaxHp}`}
                  colorClass={mainBaseHp / Math.max(1, mainBaseMaxHp) > 0.45 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}
                />

                {nextBaseTierSpec && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-[#fde047] font-bold">
                      Syarat Upgrade ke Lv.{nextBaseTierSpec.level} ({nextBaseTierSpec.tier} · {nextBaseTierSpec.maxHealth} HP · +{nextBaseTierSpec.turretLevel} Turret):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {nextBaseTierSpec.cost.map((c) => {
                        const have = getItemCount(c.itemCode);
                        const ok = have >= c.quantity;
                        return (
                          <span
                            key={c.itemCode}
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              ok
                                ? 'bg-[#112416] border-[#265430] text-[#86efac]'
                                : 'bg-[#241313] border-[#522424] text-[#fca5a5]'
                            }`}
                          >
                            <PixelItemIcon itemCode={c.itemCode} size={12} className="inline-block mr-1 align-middle" />
                            {INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0]} {have}/{c.quantity}
                          </span>
                        );
                      })}
                    </div>
                    {!canUpgradeMainBase && (
                      <div className="text-[10px] font-mono text-[#fbbf24] bg-[#22190a] border border-[#78350f] rounded px-2.5 py-1.5">
                        💡 Material merah masih kurang. Dekati pohon / batu di luar rumah lalu tekan <strong>[E]</strong> untuk menebang/menambang, atau loot peti di sekitar!
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {nextBaseTierSpec && mainBase && (
                    <GameButton
                      size="sm"
                      variant="amber"
                      data-testid="upgrade-markas-btn"
                      disabled={!canUpgradeMainBase}
                      onClick={() => {
                        setConfirmRequest({
                          title: `Upgrade Markas ke Lv.${nextBaseTierSpec.level} (${nextBaseTierSpec.tier})?`,
                          message: `Material markas akan digunakan dan kapasitas ketahanan rumah meningkat.`,
                          details: [
                            ...nextBaseTierSpec.cost.map((c) => {
                              const name = INDONESIAN_ITEMS[c.itemCode]?.name || c.itemCode;
                              return `${c.quantity}x ${name}`;
                            }),
                            `HP Maks Baru: ${nextBaseTierSpec.maxHealth}`,
                          ],
                          confirmLabel: `Upgrade Lv.${nextBaseTierSpec.level}`,
                          variant: 'amber',
                          onConfirm: () => onUpgradeBuildingLevel?.(mainBase.id),
                        });
                      }}
                    >
                      Upgrade Rumah ke Lv.{nextBaseTierSpec.level} ({nextBaseTierSpec.tier})
                    </GameButton>
                  )}
                  {mainBase && (
                    <GameButton
                      size="sm"
                      variant="success"
                      icon={<Wrench className="w-3.5 h-3.5" />}
                      data-testid="repair-markas-btn"
                      disabled={!canRepairMainBase}
                      onClick={() => onRepairBuildingHealth?.(mainBase.id)}
                    >
                      Repair
                    </GameButton>
                  )}
                  {mainBase && onBarricadeWindows && (
                    <GameButton
                      size="sm"
                      variant="secondary"
                      icon={<Shield className="w-3.5 h-3.5 text-[#fde047]" />}
                      data-testid="barricade-windows-btn"
                      disabled={(mainBase.windowBarricadeLevel ?? 0) >= 2}
                      onClick={() => onBarricadeWindows(mainBase.id)}
                    >
                      {(mainBase.windowBarricadeLevel ?? 0) >= 2
                        ? 'Jendela Terbarikade (MAX)'
                        : `Barikade Jendela Lv.${(mainBase.windowBarricadeLevel ?? 0) + 1}`}
                    </GameButton>
                  )}
                  <GameButton
                    size="sm"
                    variant="secondary"
                    icon={<Home className="w-3.5 h-3.5 text-[#4ade80]" />}
                    onClick={() => {
                      setActiveTab('building');
                      onTabChange?.('building');
                    }}
                  >
                    Bangun Pagar / Barikade →
                  </GameButton>
                  <GameButton
                    size="sm"
                    variant="danger"
                    icon={<Flame className="w-3.5 h-3.5" />}
                    data-testid="trigger-siege-now-btn"
                    onClick={() => onTriggerZombieSiegeNow?.()}
                  >
                    Start Raid #{baseSiegeState?.waveNumber || 1}
                  </GameButton>
                </div>

                {/* Configurable Base Raid Interval & Last Raid Report */}
                {baseSiegeState && (
                  <div className="pt-2 border-t border-[#263229] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#949e95]">Interval Raid:</span>
                      {([5, 10, 15] as const).map((m) => {
                        const active = Math.round((baseSiegeState.cycleDurationSeconds || 600) / 60) === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            data-testid={`raid-interval-${m}m`}
                            onClick={() => onSetSiegeCycleMinutes?.(m)}
                            className={`px-2 py-0.5 rounded border cursor-pointer ${
                              active
                                ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a] font-bold'
                                : 'bg-[#101512] border-[#28332b] text-[#a8a29e] hover:text-white'
                            }`}
                          >
                            {m}m
                          </button>
                        );
                      })}
                    </div>
                    {baseSiegeState.lastRaidSummary && (
                      <span className="text-[#86efac]">
                        Terakhir: Wave #{baseSiegeState.lastRaidSummary.waveNumber} · {baseSiegeState.lastRaidSummary.zombiesDefeated} Kills · -{baseSiegeState.lastRaidSummary.baseDamageTaken} HP
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Weapon Forge */}
              <div className="lg:col-span-5 p-3.5 bg-[#151a17] border border-[#2f3c32] rounded space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#fca5a5] uppercase">
                  <Swords className="w-3.5 h-3.5" /> Weapon Upgrade
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {weaponItems.map((wep) => {
                    const def = INDONESIAN_ITEMS[wep.itemCode];
                    const curLvl = wep.upgradeLevel || 1;
                    const nextSpec = WEAPON_UPGRADE_TIERS[curLvl + 1] || null;
                    const canUp =
                      nextSpec !== null &&
                      nextSpec.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);
                    return (
                      <div
                        key={wep.id}
                        className="p-2 bg-[#0e120f] border border-[#252f27] rounded flex items-center justify-between gap-2 text-xs font-mono"
                      >
                        <div className="min-w-0">
                          <div className="text-white font-bold truncate inline-flex items-center gap-1">
                            <PixelItemIcon itemCode={wep.itemCode} category={def?.category} size={13} />
                            <span>{def?.name.split(' ')[0]} Lv.{curLvl}</span>
                          </div>
                          {nextSpec && (
                            <div className="text-[10px] text-[#949e95]">
                              {nextSpec.cost.map((c) => `${c.quantity} ${INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0]}`).join(' · ')}
                            </div>
                          )}
                        </div>
                        {nextSpec ? (
                          <GameButton
                            size="sm"
                            variant="amber"
                            disabled={!canUp}
                            onClick={() => onUpgradeWeaponTier?.(wep.id)}
                          >
                            Upgrade
                          </GameButton>
                        ) : (
                          <span className="text-[10px] text-[#86efac]">MAX</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 6 Base Rooms */}
            <div>
              <div className="text-xs font-mono font-bold uppercase text-[#86efac] mb-2">
                Base Rooms
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {roomOrder.map((roomId) => {
                  const room = mainBaseRooms[roomId];
                  const curLevel = room.unlocked ? room.level : 0;
                  const nextCfg = curLevel < 3 ? MARKAS_ROOM_UPGRADE_CONFIGS[roomId][curLevel + 1] : null;
                  const canAfford =
                    nextCfg !== null &&
                    nextCfg.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);
                  return (
                    <div
                      key={roomId}
                      data-testid={`markas-room-card-${roomId}`}
                      className="p-3 bg-[#141916] border border-[#263028] rounded flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {room.name.split(' (')[0]}
                        </span>
                        <span className="text-[10px] font-mono text-[#fde047]">
                          {room.unlocked ? `Lv.${room.level}` : 'Locked'}
                        </span>
                      </div>
                      {nextCfg ? (
                        <>
                          <div className="text-[10px] font-mono text-[#949e95]">
                            {nextCfg.cost
                              .map((c) => `${INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0]} ${getItemCount(c.itemCode)}/${c.quantity}`)
                              .join(' · ')}
                          </div>
                          <GameButton
                            size="sm"
                            variant={canAfford ? 'success' : 'secondary'}
                            fullWidth
                            disabled={!canAfford || !mainBase}
                            data-testid={`room-upgrade-btn-${roomId}`}
                            onClick={() => mainBase && onUnlockOrUpgradeRoom?.(mainBase.id, roomId)}
                          >
                            {curLevel === 0 ? 'Unlock' : 'Upgrade'}
                          </GameButton>
                        </>
                      ) : (
                        <div className="text-[10px] font-mono text-[#86efac]">Max Level</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 6 Building Parts */}
            <div>
              <div className="text-xs font-mono font-bold uppercase text-[#fde047] mb-2">
                Structure Parts
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {partOrder.map((partKey) => {
                  const part = mainBaseParts[partKey];
                  const nextCfg =
                    part.level < 3 ? BUILDING_PART_UPGRADE_CONFIGS[partKey][part.level + 1] : null;
                  const canUp =
                    nextCfg !== null &&
                    nextCfg.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);
                  const canRep =
                    part.health < part.maxHealth &&
                    (getItemCount('kayu_papan') >= 1 ||
                      getItemCount('batu_bata') >= 1 ||
                      getItemCount('besi_logam') >= 1);

                  return (
                    <div
                      key={partKey}
                      className="p-3 bg-[#141916] border border-[#263028] rounded space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="font-bold text-white">{part.name}</span>
                        <span className="text-[#fde047]">Lv.{part.level}</span>
                      </div>
                      <StatBar
                        value={part.health}
                        max={part.maxHealth}
                        valueLabel={`${part.health}/${part.maxHealth}`}
                        colorClass={part.health > part.maxHealth * 0.45 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}
                      />
                      <div className="flex gap-1.5">
                        {nextCfg && (
                          <GameButton
                            size="sm"
                            variant="amber"
                            fullWidth
                            disabled={!canUp || !mainBase}
                            onClick={() => mainBase && onUpgradeBuildingPart?.(mainBase.id, partKey)}
                          >
                            Upgrade
                          </GameButton>
                        )}
                        <GameButton
                          size="sm"
                          variant="success"
                          disabled={!canRep || !mainBase}
                          onClick={() => mainBase && onRepairBuildingPart?.(mainBase.id, partKey)}
                        >
                          Repair
                        </GameButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: FARMING */}
        {activeTab === 'farming' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {INDONESIAN_CROPS.map((crop) => (
                <div
                  key={crop.type}
                  className="p-2.5 bg-[#151a17] border border-[#263028] rounded flex flex-col justify-between gap-2"
                >
                  <div className="text-xs font-bold text-white">{crop.type}</div>
                  <GameButton size="sm" variant="success" fullWidth onClick={() => onPlantCrop(crop.type)}>
                    Plant
                  </GameButton>
                </div>
              ))}
            </div>

            <div
              data-testid="crafting-recipes-list"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {farmingPlots.map((plot) => {
                const isReady = plot.stage >= 4 || plot.growthProgress >= 95;
                return (
                  <div
                    key={plot.id}
                    className="p-3 bg-[#151a17] border border-[#263028] rounded space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-white">{plot.cropType}</span>
                      <span className={isReady ? 'text-[#4ade80] font-bold' : 'text-[#fde047]'}>
                        {isReady ? 'Ready' : `Stage ${plot.stage}/4`}
                      </span>
                    </div>
                    <StatBar
                      label="Water"
                      value={plot.waterLevel}
                      max={100}
                      valueLabel={`${Math.round(plot.waterLevel)}%`}
                      colorClass="bg-[#38bdf8]"
                    />
                    <div className="flex gap-1.5">
                      <GameButton
                        size="sm"
                        variant="secondary"
                        fullWidth
                        icon={<Droplets className="w-3.5 h-3.5" />}
                        onClick={() => onWaterPlot(plot.id)}
                      >
                        Water
                      </GameButton>
                      <GameButton
                        size="sm"
                        variant="success"
                        fullWidth
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => onHarvestPlot(plot.id)}
                      >
                        Harvest
                      </GameButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </GameModal>
  );
};
