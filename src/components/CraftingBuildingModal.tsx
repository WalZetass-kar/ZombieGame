import React, { useEffect, useState } from 'react';
import { X, Hammer, Sprout, Home, Activity, Droplets, Sparkles, Wrench, Shield, Swords, Flame } from 'lucide-react';
import {
  BaseSiegeState,
  BuildingPartType,
  InventoryItemInstance,
  CharacterAttributes,
  CharacterSkills,
  MarkasRoomId,
  MarkasRoomType,
  PlayerStructure,
  FarmingPlotState,
  VehicleInstance,
  WorldBuilding,
  WorkstationType,
} from '../game/types';
import {
  CRAFTING_RECIPES,
  INDONESIAN_ITEMS,
  BUILDING_BLUEPRINTS,
  INDONESIAN_CROPS,
} from '../game/itemsData';
import {
  BASE_UPGRADE_TIERS,
  BUILDING_PART_UPGRADE_CONFIGS,
  canCraftRecipe,
  MARKAS_ROOM_UPGRADE_CONFIGS,
  WEAPON_UPGRADE_TIERS,
} from '../game/rules';
import { createInitialBuildingParts, createInitialMarkasRooms } from '../game/worldGen';

export type CraftingModalTab = 'markas_upgrade' | 'crafting' | 'building' | 'farming' | 'skills';

interface CraftingBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: CraftingModalTab;
  activeMarkasRoom?: MarkasRoomType | null;
  buildings?: WorldBuilding[];
  baseSiegeState?: BaseSiegeState;
  inventory: InventoryItemInstance[];
  attributes: CharacterAttributes;
  skills: CharacterSkills;
  structures: PlayerStructure[];
  farmingPlots: FarmingPlotState[];
  vehicles: VehicleInstance[];
  playerPos: { x: number; z: number };
  onCraftRecipe: (recipeCode: string) => void;
  onBuildStructure: (type: PlayerStructure['type'], name: string, woodCost: number, maxHealth: number) => void;
  onPlantCrop: (cropType: FarmingPlotState['cropType']) => void;
  onWaterPlot: (plotId: string) => void;
  onHarvestPlot: (plotId: string) => void;
  onRepairVehicle: (vehicleId: string) => void;
  onUpgradeBuildingLevel?: (buildingId: string) => void;
  onRepairBuildingHealth?: (buildingId: string) => void;
  onUnlockOrUpgradeRoom?: (buildingId: string, roomId: MarkasRoomId) => void;
  onUpgradeBuildingPart?: (buildingId: string, partType: BuildingPartType) => void;
  onRepairBuildingPart?: (buildingId: string, partType: BuildingPartType) => void;
  onUpgradeWeaponTier?: (weaponInstanceId: string) => void;
  onTriggerZombieSiegeNow?: () => void;
  onSetSiegeCycleMinutes?: (minutes: 10 | 15) => void;
}

export const CraftingBuildingModal: React.FC<CraftingBuildingModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'markas_upgrade',
  activeMarkasRoom,
  buildings = [],
  baseSiegeState,
  inventory,
  attributes,
  skills,
  structures,
  farmingPlots,
  vehicles,
  playerPos,
  onCraftRecipe,
  onBuildStructure,
  onPlantCrop,
  onWaterPlot,
  onHarvestPlot,
  onRepairVehicle,
  onUpgradeBuildingLevel,
  onRepairBuildingHealth,
  onUnlockOrUpgradeRoom,
  onUpgradeBuildingPart,
  onRepairBuildingPart,
  onUpgradeWeaponTier,
  onTriggerZombieSiegeNow,
  onSetSiegeCycleMinutes,
}) => {
  const [activeTab, setActiveTab] = useState<CraftingModalTab>(initialTab);
  const [selectedWorkstation, setSelectedWorkstation] = useState<'ALL' | WorkstationType>('ALL');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const workstations: Array<'ALL' | WorkstationType> = [
    'ALL',
    'Basic Workbench',
    'Weapon Workbench',
    'Medical Station',
    'Engineering Station',
    'Cooking Station',
  ];

  const filteredRecipes = CRAFTING_RECIPES.filter((r) => {
    if (selectedWorkstation === 'ALL') return true;
    return (r.workstation || 'Basic Workbench') === selectedWorkstation;
  });

  const getItemCount = (itemCode: string) =>
    inventory.filter((i) => i.itemCode === itemCode).reduce((acc, s) => acc + s.quantity, 0);

  const mainBase = buildings.find((b) => b.isMainBase) || buildings[0];
  const mainBaseLvl = mainBase?.level || 1;
  const mainBaseTierSpec =
    BASE_UPGRADE_TIERS[mainBaseLvl] || BASE_UPGRADE_TIERS[1];
  const nextBaseTierSpec = BASE_UPGRADE_TIERS[mainBaseLvl + 1] || null;
  const mainBaseHp = Math.round(mainBase?.health ?? mainBaseTierSpec.maxHealth);
  const mainBaseMaxHp = Math.round(mainBase?.maxHealth ?? mainBaseTierSpec.maxHealth);
  const mainBaseDestruction = Math.round(mainBase?.destructionPercent ?? 0);

  const canUpgradeMainBase =
    nextBaseTierSpec !== null &&
    nextBaseTierSpec.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);

  const canRepairMainBase =
    mainBaseHp < mainBaseMaxHp &&
    (getItemCount('kayu_papan') >= 1 || getItemCount('batu_bata') >= 1);

  const weaponInventoryItems = inventory.filter(
    (item) => Boolean(INDONESIAN_ITEMS[item.itemCode]?.weaponStats)
  );

  const mainBaseRooms = mainBase?.rooms || createInitialMarkasRooms();
  const mainBaseParts = mainBase?.parts || createInitialBuildingParts();

  const roomOrder: MarkasRoomId[] = [
    'workshop',
    'storage',
    'kitchen',
    'medical',
    'defense',
    'living',
  ];
  const partOrder: BuildingPartType[] = [
    'dinding',
    'pintu',
    'jendela',
    'lantai',
    'ruangan',
    'fasilitas',
  ];

  const siegeMins = Math.floor((baseSiegeState?.countdownSeconds || 0) / 60);
  const siegeSecs = Math.floor((baseSiegeState?.countdownSeconds || 0) % 60);
  const siegeTimerFormatted = `${String(siegeMins).padStart(2, '0')}:${String(siegeSecs).padStart(2, '0')}`;

  return (
    <div
      data-testid="crafting-building-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B0A]/85 p-4 font-sans text-[#E8E4D9]"
    >
      <div className="w-full max-w-6xl bg-[#111412] border border-[#2D352E] shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161A17] border-b border-[#2D352E]">
          <div className="flex items-center gap-3">
            <Hammer className="w-5 h-5 text-[#D96B27]" />
            <div>
              <h2 className="text-base font-bold tracking-wider uppercase">
                Markas Cutaway (6 Ruangan & 6 Bagian Bangunan: Kayu → Batu → Besi)
              </h2>
              <p className="text-[11px] font-mono text-[#949E95]">
                KOORDINAT ({Math.round(playerPos.x)}, {Math.round(playerPos.z)}) •{' '}
                {activeMarkasRoom
                  ? `DI DALAM RUANGAN: ${activeMarkasRoom}`
                  : 'BERPETUALANG DI LUAR MARKAS'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-crafting-modal-btn"
            onClick={onClose}
            className="p-1.5 bg-[#1A201C] hover:bg-[#28312A] border border-[#2D352E] text-[#949E95] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 border-b border-[#2D352E] bg-[#0D100E] overflow-x-auto">
          <button
            type="button"
            data-testid="tab-markas-upgrade"
            onClick={() => setActiveTab('markas_upgrade')}
            className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'markas_upgrade'
                ? 'border-[#facc15] text-[#fef08a] bg-[#161A17] font-bold'
                : 'border-transparent text-[#949E95] hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0 text-[#facc15]" /> Building Upgrade (6 Ruangan & Bagian)
          </button>
          <button
            type="button"
            data-testid="tab-crafting"
            onClick={() => setActiveTab('crafting')}
            className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'crafting'
                ? 'border-[#D96B27] text-[#E8E4D9] bg-[#161A17] font-bold'
                : 'border-transparent text-[#949E95] hover:text-white'
            }`}
          >
            <Hammer className="w-4 h-4 shrink-0 text-[#D96B27]" /> Merakit & Memasak ({CRAFTING_RECIPES.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('building')}
            className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'building'
                ? 'border-[#D96B27] text-[#E8E4D9] bg-[#161A17] font-bold'
                : 'border-transparent text-[#949E95] hover:text-white'
            }`}
          >
            <Home className="w-4 h-4 shrink-0 text-[#E5A93C]" /> Barikade & Fasilitas ({structures.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('farming')}
            className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'farming'
                ? 'border-[#D96B27] text-[#E8E4D9] bg-[#161A17] font-bold'
                : 'border-transparent text-[#949E95] hover:text-white'
            }`}
          >
            <Sprout className="w-4 h-4 shrink-0 text-[#3B8246]" /> Pertanian Nusantara ({farmingPlots.length})
          </button>
          <button
            type="button"
            data-testid="tab-character-status"
            onClick={() => setActiveTab('skills')}
            className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'skills'
                ? 'border-[#D96B27] text-[#E8E4D9] bg-[#161A17] font-bold'
                : 'border-transparent text-[#949E95] hover:text-white'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0 text-[#38BDF8]" /> Character Status & 11 Skill
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-5 overflow-y-auto">
          {activeTab === 'markas_upgrade' && (
            <div className="space-y-5">
              {/* Top 8-Resource Material Stock Bar */}
              <div className="p-3.5 bg-[#151A17] border border-[#2D352E] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono font-bold uppercase text-[#facc15]">
                    STOK 8 SUMBER DAYA EKSPLORASI & CRAFTING MARKAS
                  </div>
                  <div className="text-[11px] text-[#949E95] mt-0.5">
                    Buka 6 Ruangan (Workshop, Storage, Kitchen, Medical Room, Defense Room, Living Room) & Tingkatkan 6 Bagian Bangunan (Level 1 Kayu → Level 2 Batu → Level 3 Besi).
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  <span className="px-2 py-1 bg-[#1e1610] border border-[#a16207] text-[#fde047]">
                    🪵 Kayu: <strong>{getItemCount('kayu_papan')}</strong>
                  </span>
                  <span className="px-2 py-1 bg-[#181b20] border border-[#64748b] text-[#e2e8f0]">
                    🪨 Batu: <strong>{getItemCount('batu_bata')}</strong>
                  </span>
                  <span className="px-2 py-1 bg-[#111827] border border-[#38bdf8] text-[#7dd3fc]">
                    ⚙️ Besi: <strong>{getItemCount('besi_logam')}</strong>
                  </span>
                  <span className="px-2 py-1 bg-[#161f18] border border-[#22c55e] text-[#86efac]">
                    🧶 Kain: <strong>{getItemCount('kain_perca')}</strong>
                  </span>
                  <span className="px-2 py-1 bg-[#142029] border border-[#0ea5e9] text-[#bae6fd]">
                    🔌 Elektronik: <strong>{getItemCount('komponen_elektronik')}</strong>
                  </span>
                  <span className="px-2 py-1 bg-[#1f1625] border border-[#c084fc] text-[#e9d5ff]">
                    🔩 Material Langka: <strong>{getItemCount('inti_baja')}</strong>
                  </span>
                </div>
              </div>

              {/* SECTION 1: 6 CUTAWAY ROOMS INSIDE THE MARKAS (Unlock & Upgrade Lv.1 Kayu -> Lv.2 Batu -> Lv.3 Besi) */}
              <div className="p-4 bg-[#141916] border border-[#2F3B32] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#0e2216] border border-[#22c55e] text-[#86efac]">
                      🏠 6 RUANGAN CUTAWAY MARKAS (WORKSHOP, STORAGE, KITCHEN, MEDICAL, DEFENSE, LIVING)
                    </span>
                    <h3 className="text-sm font-bold text-[#E8E4D9] mt-1">
                      Buka & Tingkatkan Fasilitas Ruangan Dalam Rumah Tanpa Atap
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-[#fde047]">
                    Terbuka:{' '}
                    <strong>
                      {roomOrder.filter((r) => mainBaseRooms[r]?.unlocked).length} / 6 Ruangan
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {roomOrder.map((roomId) => {
                    const room = mainBaseRooms[roomId];
                    const curLevel = room.unlocked ? room.level : 0;
                    const nextLevel = curLevel + 1;
                    const nextStepCfg =
                      nextLevel <= 3 ? MARKAS_ROOM_UPGRADE_CONFIGS[roomId][nextLevel] : null;
                    const canAffordRoom =
                      nextStepCfg !== null &&
                      nextStepCfg.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);

                    return (
                      <div
                        key={roomId}
                        data-testid={`markas-room-card-${roomId}`}
                        className={`p-3 border flex flex-col justify-between gap-2 ${
                          room.unlocked
                            ? 'bg-[#101412] border-[#38453B]'
                            : 'bg-[#0c0f0d] border-[#222823] opacity-90'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#E8E4D9]">{room.name}</span>
                            <span
                              data-testid={`markas-room-badge-${roomId}`}
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 border ${
                                room.unlocked
                                  ? 'bg-[#172b1c] border-[#22c55e] text-[#86efac]'
                                  : 'bg-[#261616] border-[#ef4444] text-[#fca5a5]'
                              }`}
                            >
                              {room.unlocked ? `LV.${room.level} ${room.tier.toUpperCase()}` : '🔒 TERKUNCI'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#949E95] mt-1">{room.description}</p>
                        </div>

                        {nextStepCfg ? (
                          <div className="space-y-1.5 pt-1.5 border-t border-[#1D221E]">
                            <div className="flex flex-wrap gap-1">
                              {nextStepCfg.cost.map((c) => {
                                const have = getItemCount(c.itemCode);
                                const ok = have >= c.quantity;
                                return (
                                  <span
                                    key={c.itemCode}
                                    className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                                      ok
                                        ? 'bg-[#132217] border-[#2C5234] text-[#68D37A]'
                                        : 'bg-[#241414] border-[#522828] text-[#E06C6D]'
                                    }`}
                                  >
                                    {INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0] || c.itemCode}:{' '}
                                    {have}/{c.quantity}
                                  </span>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              data-testid={`room-upgrade-btn-${roomId}`}
                              disabled={!canAffordRoom || !mainBase}
                              onClick={() => mainBase && onUnlockOrUpgradeRoom?.(mainBase.id, roomId)}
                              className={`w-full py-1.5 px-2 text-[11px] font-mono font-bold uppercase transition-colors ${
                                canAffordRoom
                                  ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#090c0a] cursor-pointer'
                                  : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                              }`}
                            >
                              {curLevel === 0
                                ? `🔓 BANGUN RUANGAN (LV.1 KAYU)`
                                : `⬆️ UPGRADE KE LV.${nextStepCfg.level} (${nextStepCfg.tier.toUpperCase()})`}
                            </button>
                          </div>
                        ) : (
                          <div className="text-[10px] font-mono text-[#86efac] pt-1 border-t border-[#1D221E]">
                            ★ Ruangan Level Maksimal (LV.3 Besi)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 2: 6 MODULAR BUILDING PARTS (Dinding, Pintu, Jendela, Lantai, Ruangan, Fasilitas) */}
              <div className="p-4 bg-[#141916] border border-[#2F3B32] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#1e1b10] border border-[#facc15] text-[#fde08a]">
                      🧱 6 BAGIAN BANGUNAN TERPISAH (DINDING • PINTU • JENDELA • LANTAI • RUANGAN • FASILITAS)
                    </span>
                    <h3 className="text-sm font-bold text-[#E8E4D9] mt-1">
                      Upgrade Material (Lv.1 Kayu → Lv.2 Batu → Lv.3 Besi) & Perbaiki Kerusakan Bagian Rumah
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {partOrder.map((partKey) => {
                    const part = mainBaseParts[partKey];
                    const nextLevel = part.level + 1;
                    const nextCfg =
                      nextLevel <= 3 ? BUILDING_PART_UPGRADE_CONFIGS[partKey][nextLevel] : null;
                    const canUpgradePart =
                      nextCfg !== null &&
                      nextCfg.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);
                    const isDamaged = part.health < part.maxHealth;
                    const canRepairPart =
                      isDamaged &&
                      (getItemCount('kayu_papan') >= 1 ||
                        getItemCount('batu_bata') >= 1 ||
                        getItemCount('besi_logam') >= 1);
                    const hpPct = Math.max(
                      0,
                      Math.min(100, Math.round((part.health / Math.max(1, part.maxHealth)) * 100))
                    );

                    return (
                      <div
                        key={partKey}
                        data-testid={`building-part-card-${partKey}`}
                        className="p-3 bg-[#101412] border border-[#2F3B32] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#E8E4D9]">{part.name}</span>
                            <span
                              data-testid={`building-part-badge-${partKey}`}
                              className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-[#1c1910] border border-[#facc15] text-[#fde08a]"
                            >
                              LV.{part.level} {part.tier.toUpperCase()}
                            </span>
                          </div>
                          <div className="mt-1.5 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="text-[#86efac]">
                                HP: {part.health} / {part.maxHealth}
                              </span>
                              <span
                                className={
                                  part.health <= 0
                                    ? 'text-[#ef4444] font-bold'
                                    : 'text-[#949E95]'
                                }
                              >
                                {part.health <= 0 ? 'HANCUR / JEBOL!' : `${hpPct}% UTUH`}
                              </span>
                            </div>
                            <div className="w-full h-2 bg-[#090c0a] border border-[#263028] overflow-hidden">
                              <div
                                className={`h-full ${
                                  hpPct > 55
                                    ? 'bg-[#22c55e]'
                                    : hpPct > 25
                                    ? 'bg-[#eab308]'
                                    : 'bg-[#ef4444]'
                                }`}
                                style={{ width: `${hpPct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1.5 border-t border-[#1D221E]">
                          {nextCfg && (
                            <div className="flex flex-wrap gap-1">
                              {nextCfg.cost.map((c) => {
                                const have = getItemCount(c.itemCode);
                                const ok = have >= c.quantity;
                                return (
                                  <span
                                    key={c.itemCode}
                                    className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                                      ok
                                        ? 'bg-[#132217] border-[#2C5234] text-[#68D37A]'
                                        : 'bg-[#241414] border-[#522828] text-[#E06C6D]'
                                    }`}
                                  >
                                    {INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0] || c.itemCode}:{' '}
                                    {have}/{c.quantity}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            {nextCfg ? (
                              <button
                                type="button"
                                data-testid={`part-upgrade-btn-${partKey}`}
                                disabled={!canUpgradePart || !mainBase}
                                onClick={() =>
                                  mainBase && onUpgradeBuildingPart?.(mainBase.id, partKey)
                                }
                                className={`flex-1 py-1.5 px-2 text-[10px] font-mono font-bold uppercase transition-colors ${
                                  canUpgradePart
                                    ? 'bg-[#facc15] hover:bg-[#fde047] text-[#090c0a] cursor-pointer'
                                    : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                                }`}
                              >
                                ⬆️ LV.{nextCfg.level} {nextCfg.tier.toUpperCase()} ({nextCfg.maxHealth} HP)
                              </button>
                            ) : (
                              <span className="flex-1 text-[10px] font-mono text-[#86efac]">
                                ★ LV.3 BESI MAKS
                              </span>
                            )}

                            <button
                              type="button"
                              data-testid={`part-repair-btn-${partKey}`}
                              disabled={!canRepairPart || !mainBase}
                              onClick={() =>
                                mainBase && onRepairBuildingPart?.(mainBase.id, partKey)
                              }
                              className={`py-1.5 px-2 text-[10px] font-mono font-bold uppercase transition-colors ${
                                canRepairPart
                                  ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#090c0a] cursor-pointer'
                                  : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                              }`}
                            >
                              🔧 Perbaiki
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* LEFT COLUMN: RUANG KONSTRUKSI MARKAS (CoC Building Level, HP Bar & Scaled Destruction) */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="p-4 bg-[#151916] border border-[#38453B] space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#0e2216] border border-[#22c55e] text-[#86efac]">
                          🏰 STRUKTUR UTAMA MARKAS (SISTEM COC)
                        </span>
                        <h3 className="text-sm font-bold text-[#E8E4D9] mt-1.5">
                          {mainBase?.name || 'Markas Utama Wanasurya'} — LV.{mainBaseLvl}{' '}
                          {mainBaseTierSpec.tier.toUpperCase()}
                        </h3>
                      </div>
                      <span
                        data-testid="markas-level-badge"
                        className="px-2.5 py-1 bg-[#1c1910] border border-[#facc15] text-xs font-mono font-bold text-[#fde08a]"
                      >
                        LV.{mainBaseLvl} {mainBaseTierSpec.tier.toUpperCase()}
                      </span>
                    </div>

                    {/* CoC Health & Scaled Destruction Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#86efac] font-bold">
                          DARAH MARKAS: {mainBaseHp} / {mainBaseMaxHp} HP
                        </span>
                        <span
                          data-testid="markas-destruction-label"
                          className={
                            mainBaseDestruction > 50 ? 'text-[#ef4444] font-bold' : 'text-[#fde047]'
                          }
                        >
                          KERUSAKAN SKALA COC: {mainBaseDestruction}% HANCUR
                        </span>
                      </div>
                      <div className="w-full h-3 bg-[#090c0a] border border-[#2D352E] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            mainBaseHp / Math.max(1, mainBaseMaxHp) > 0.55
                              ? 'bg-[#22c55e]'
                              : mainBaseHp / Math.max(1, mainBaseMaxHp) > 0.25
                              ? 'bg-[#eab308]'
                              : 'bg-[#ef4444]'
                          }`}
                          style={{
                            width: `${Math.max(0, Math.min(100, (mainBaseHp / Math.max(1, mainBaseMaxHp)) * 100))}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#949E95]">
                        <span>Armor Tembok: {Math.round(mainBaseTierSpec.armorReduction * 100)}% Reduksi DMG</span>
                        <span>Turret Otomatis: {mainBase?.turretLevel ?? mainBaseTierSpec.turretLevel} Unit Aktif</span>
                      </div>
                    </div>

                    {/* Next Markas Upgrade Tier Requirements */}
                    {nextBaseTierSpec ? (
                      <div className="p-3 bg-[#101311] border border-[#262E28] space-y-2">
                        <div className="text-xs font-mono font-bold text-[#fde047]">
                          UPGRADE KESELURUHAN MARKAS KE LV.{nextBaseTierSpec.level} ({nextBaseTierSpec.name}):
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {nextBaseTierSpec.cost.map((c) => {
                            const have = getItemCount(c.itemCode);
                            const ok = have >= c.quantity;
                            return (
                              <span
                                key={c.itemCode}
                                className={`text-xs font-mono px-2 py-0.5 border ${
                                  ok
                                    ? 'bg-[#132217] border-[#2C5234] text-[#68D37A]'
                                    : 'bg-[#241414] border-[#522828] text-[#E06C6D]'
                                }`}
                              >
                                {INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0] || c.itemCode}: {have}/{c.quantity}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-[#132217] border border-[#2C5234] text-xs font-mono text-[#86efac]">
                        ★ Markas Utama telah mencapai Level Maksimal (LV.4 Benteng Baja Taktis · 10.000 HP)!
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {nextBaseTierSpec && mainBase && (
                        <button
                          type="button"
                          data-testid="upgrade-markas-btn"
                          disabled={!canUpgradeMainBase}
                          onClick={() => onUpgradeBuildingLevel?.(mainBase.id)}
                          className={`flex-1 py-2 px-3 text-xs font-mono font-bold uppercase transition-colors ${
                            canUpgradeMainBase
                              ? 'bg-[#facc15] hover:bg-[#fde047] text-[#090c0a] cursor-pointer'
                              : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                          }`}
                        >
                          {canUpgradeMainBase
                            ? `⬆️ UPGRADE MARKAS KE LV.${nextBaseTierSpec.level} (${nextBaseTierSpec.tier.toUpperCase()})`
                            : `MATERIAL UPGRADE LV.${nextBaseTierSpec.level} KURANG`}
                        </button>
                      )}

                      {mainBase && (
                        <button
                          type="button"
                          data-testid="repair-markas-btn"
                          disabled={!canRepairMainBase}
                          onClick={() => onRepairBuildingHealth?.(mainBase.id)}
                          className={`py-2 px-3 text-xs font-mono font-bold uppercase transition-colors ${
                            canRepairMainBase
                              ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#090c0a] cursor-pointer'
                              : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                          }`}
                        >
                          🔧 PERBAIKI DARAH MARKAS (+450 HP)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Zombie Siege Wave Control Card (10/15 Min Cycle + Instant Siege Test Trigger) */}
                  <div className="p-4 bg-[#191313] border border-[#7f1d1d] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold uppercase text-[#fca5a5] flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-[#ef4444]" /> SIKLUS SERANGAN ZOMBIE (00–09M EKSPLORASI • 10M PERINGATAN • 10–15M SERANGAN)
                      </span>
                      <span
                        data-testid="modal-siege-phase-badge"
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 border ${
                          baseSiegeState?.phase === 'SIEGE_ACTIVE'
                            ? 'bg-[#7f1d1d] border-[#ef4444] text-white animate-pulse'
                            : 'bg-[#1e2620] border-[#38453B] text-[#fde047]'
                        }`}
                      >
                        {baseSiegeState?.phase === 'SIEGE_ACTIVE'
                          ? `🚨 SERANGAN AKTIF (${baseSiegeState.zombiesRemainingInWave} ZOMBIE)`
                          : `⏱️ HITUNG MUNDUR: ${siegeTimerFormatted}`}
                      </span>
                    </div>
                    <p className="text-xs text-[#d6d3cd]">
                      Zombie mencari jalur menuju markas, menghancurkan Pintu, Jendela, dan Dinding, lalu masuk ke dalam rumah jika pertahanan jebol!
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="trigger-siege-now-btn"
                        onClick={() => onTriggerZombieSiegeNow?.()}
                        className="px-3 py-1.5 bg-[#dc2626] hover:bg-[#ef4444] text-white text-xs font-mono font-bold uppercase cursor-pointer"
                      >
                        ⚡ Panggil Serangan Zombie Sekarang (Gelombang #{baseSiegeState?.waveNumber || 1})
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetSiegeCycleMinutes?.(10)}
                        className={`px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                          (baseSiegeState?.cycleDurationSeconds || 600) === 600
                            ? 'bg-[#263028] border-[#86efac] text-[#86efac] font-bold'
                            : 'bg-[#141815] border-[#2D352E] text-[#949E95]'
                        }`}
                      >
                        Normal (10 Menit)
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetSiegeCycleMinutes?.(15)}
                        className={`px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                          baseSiegeState?.cycleDurationSeconds === 900
                            ? 'bg-[#263028] border-[#86efac] text-[#86efac] font-bold'
                            : 'bg-[#141815] border-[#2D352E] text-[#949E95]'
                        }`}
                      >
                        Santai (15 Menit)
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: WORKSHOP TEMPA & UPGRADE SENJATA (Kayu -> Batu -> Besi -> Baja) */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="p-4 bg-[#151916] border border-[#38453B] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#2a1414] border border-[#f87171] text-[#fca5a5]">
                          ⚔️ WORKSHOP SENJATA (KAYU → BATU → BESI → BAJA)
                        </span>
                        <h3 className="text-sm font-bold text-[#E8E4D9] mt-1.5">
                          Tempa & Tingkatkan Daya Hancur Senjata ({weaponInventoryItems.length} Senjata)
                        </h3>
                      </div>
                      <Swords className="w-5 h-5 text-[#f87171]" />
                    </div>

                    <div className="space-y-2.5">
                      {weaponInventoryItems.map((wepItem) => {
                        const def = INDONESIAN_ITEMS[wepItem.itemCode];
                        const curLvl = wepItem.upgradeLevel || 1;
                        const curSpec =
                          WEAPON_UPGRADE_TIERS[curLvl] ||
                          WEAPON_UPGRADE_TIERS[1];
                        const nextSpec =
                          WEAPON_UPGRADE_TIERS[curLvl + 1] || null;
                        const baseDmg = def?.weaponStats?.damage || 35;
                        const currentScaledDmg = Math.round(baseDmg * curSpec.damageMultiplier);
                        const nextScaledDmg = nextSpec
                          ? Math.round(baseDmg * nextSpec.damageMultiplier)
                          : currentScaledDmg;
                        const canUpgradeWep =
                          nextSpec !== null &&
                          nextSpec.cost.every((c) => getItemCount(c.itemCode) >= c.quantity);

                        return (
                          <div
                            key={wepItem.id}
                            data-testid={`weapon-upgrade-card-${wepItem.itemCode}`}
                            className="p-3 bg-[#101311] border border-[#262E28] flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-base">{def?.icon || '🔪'}</span>
                                <div>
                                  <div className="text-xs font-bold text-[#E8E4D9]">
                                    {def?.name || wepItem.itemCode}{' '}
                                    {wepItem.isEquipped && (
                                      <span className="text-[10px] font-mono text-[#86efac]">
                                        [DIPAKAI]
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-mono text-[#facc15]">
                                    Level Saat Ini: LV.{curLvl} {curSpec.tier.toUpperCase()} • DMG:{' '}
                                    <strong>{currentScaledDmg}</strong>
                                  </div>
                                </div>
                              </div>
                              {nextSpec && (
                                <span className="text-[11px] font-mono text-[#86efac]">
                                  → LV.{nextSpec.level} ({nextScaledDmg} DMG)
                                </span>
                              )}
                            </div>

                            {nextSpec ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1D221E]">
                                <div className="flex flex-wrap gap-1.5">
                                  {nextSpec.cost.map((c) => {
                                    const have = getItemCount(c.itemCode);
                                    const ok = have >= c.quantity;
                                    return (
                                      <span
                                        key={c.itemCode}
                                        className={`text-[11px] font-mono px-1.5 py-0.5 border ${
                                          ok
                                            ? 'bg-[#132217] border-[#2C5234] text-[#68D37A]'
                                            : 'bg-[#241414] border-[#522828] text-[#E06C6D]'
                                        }`}
                                      >
                                        {INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0] ||
                                          c.itemCode}
                                        : {have}/{c.quantity}
                                      </span>
                                    );
                                  })}
                                </div>
                                <button
                                  type="button"
                                  data-testid={`upgrade-weapon-btn-${wepItem.itemCode}`}
                                  disabled={!canUpgradeWep}
                                  onClick={() => onUpgradeWeaponTier?.(wepItem.id)}
                                  className={`px-3 py-1 text-xs font-mono font-bold uppercase transition-colors ${
                                    canUpgradeWep
                                      ? 'bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] cursor-pointer'
                                      : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                                  }`}
                                >
                                  {canUpgradeWep
                                    ? `UPGRADE KE LV.${nextSpec.level} ${nextSpec.tier.toUpperCase()}`
                                    : 'MATERIAL KURANG'}
                                </button>
                              </div>
                            ) : (
                              <div className="text-[11px] font-mono text-[#86efac]">
                                ★ Senjata Mencapai Tier Maksimal (LV.4 Baja Taktis)
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'crafting' && (
            <div className="space-y-4">
              {/* 5 Workstation Filter Tabs */}
              <div
                data-testid="workstation-filter-bar"
                className="flex flex-wrap items-center gap-1.5 p-2.5 bg-[#141916] border border-[#2D352E]"
              >
                {workstations.map((ws) => (
                  <button
                    key={ws}
                    type="button"
                    data-testid={`ws-tab-${ws.replace(/\s+/g, '-').toLowerCase()}`}
                    onClick={() => setSelectedWorkstation(ws)}
                    className={`px-3 py-1.5 text-xs font-mono uppercase border transition-colors cursor-pointer ${
                      selectedWorkstation === ws
                        ? 'bg-[#D96B27] text-[#0D0F0E] border-[#E87A35] font-bold'
                        : 'bg-[#101311] text-[#949E95] border-[#262E28] hover:text-white'
                    }`}
                  >
                    {ws === 'ALL' ? `Semua Workstation (${CRAFTING_RECIPES.length})` : ws}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredRecipes.map((recipe) => {
                const craftable = canCraftRecipe(recipe, inventory);
                const resultDef = INDONESIAN_ITEMS[recipe.resultItemCode];
                return (
                  <div
                    key={recipe.code}
                    data-testid={`recipe-card-${recipe.code}`}
                    className={`p-4 border flex flex-col justify-between ${
                      craftable
                        ? 'bg-[#161B18] border-[#38453B]'
                        : 'bg-[#121513] border-[#222823] opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-[#E8E4D9]">{recipe.name}</span>
                          <span className="ml-2 text-xs font-mono text-[#E5A93C]">
                            x{recipe.resultQuantity}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#0D100E] border border-[#2D352E] text-[#fde047]">
                          {recipe.workstation || recipe.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#949E95] mt-1">{recipe.description}</p>

                      <div className="mt-3 pt-2.5 border-t border-[#222823] space-y-1">
                        <div className="text-[10px] font-mono text-[#949E95] uppercase">
                          KOMPONEN YANG DIBUTUHKAN:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {recipe.ingredients.map((ing) => {
                            const have = getItemCount(ing.itemCode);
                            const enough = have >= ing.quantity;
                            const ingName = INDONESIAN_ITEMS[ing.itemCode]?.name || ing.itemCode;
                            return (
                              <span
                                key={ing.itemCode}
                                className={`text-xs font-mono px-2 py-0.5 border ${
                                  enough
                                    ? 'bg-[#132217] border-[#2C5234] text-[#68D37A]'
                                    : 'bg-[#241414] border-[#522828] text-[#E06C6D]'
                                }`}
                              >
                                {ingName}: {have}/{ing.quantity}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-[#949E95]">
                        Output: {resultDef?.icon} {resultDef?.name}
                      </span>
                      <button
                        type="button"
                        disabled={!craftable}
                        onClick={() => onCraftRecipe(recipe.code)}
                        className={`px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-wider transition-colors ${
                          craftable
                            ? 'bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] cursor-pointer'
                            : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                        }`}
                      >
                        {craftable ? 'RAKIT SEKARANG' : 'BAHAN KURANG'}
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {activeTab === 'building' && (
            <div className="space-y-5">
              <div className="p-3.5 bg-[#161B18] border border-[#2D352E] flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase text-[#E5A93C]">
                    SISTEM PERTAHANAN MARKAS (WOODEN FENCE, STONE WALL, IRON WALL, REINFORCED DOOR, SPIKE TRAP, WATCHTOWER, ALARM, LIGHTING)
                  </h3>
                  <p className="text-xs text-[#949E95] mt-0.5">
                    Setiap struktur pertahanan memiliki HP, Material Tier, Damage Resistance, dan Spike Trap melukai zombie secara otomatis.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#949E95]">
                  Papan Kayu Tersedia: <strong className="text-[#E8E4D9]">{getItemCount('kayu_papan')}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {BUILDING_BLUEPRINTS.map((bp) => {
                  const have = getItemCount('kayu_papan');
                  const canBuild = have >= bp.woodCost;
                  return (
                    <div
                      key={bp.type}
                      data-testid={`defense-blueprint-${bp.type}`}
                      className="p-4 bg-[#151916] border border-[#262E28] flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[#E8E4D9]">
                            {bp.icon} {bp.name}
                          </span>
                          <span className="text-[11px] font-mono text-[#3B8246]">HP {bp.maxHealth}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-mono">
                          <span className="px-1.5 py-0.5 bg-[#0D100E] border border-[#2D352E] text-[#fde047]">
                            MATERIAL: {(bp.materialLabel || 'Kayu').toUpperCase()}
                          </span>
                          <span className="px-1.5 py-0.5 bg-[#0D100E] border border-[#2D352E] text-[#7dd3fc]">
                            RESIST: {Math.round((bp.damageResistance || 0.1) * 100)}%
                          </span>
                        </div>
                        <p className="text-xs text-[#949E95] mt-1.5">{bp.description}</p>
                        <div className="mt-3 text-xs font-mono text-[#E5A93C]">
                          Biaya: {bp.woodCost}x Papan Kayu (Tersedia: {have})
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canBuild}
                        onClick={() => onBuildStructure(bp.type, bp.name, bp.woodCost, bp.maxHealth)}
                        className={`mt-4 w-full py-2 text-xs font-mono font-bold uppercase transition-colors ${
                          canBuild
                            ? 'bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] cursor-pointer'
                            : 'bg-[#1D221E] text-[#5C665E] border border-[#2A302B] cursor-not-allowed'
                        }`}
                      >
                        {canBuild ? 'BANGUN DI POSISI INI' : 'MATERIAL KURANG'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'farming' && (
            <div className="space-y-5">
              {/* Plant New Crop */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#949E95]">
                    TANAM KOMODITAS PANGAN NUSANTARA (8 VARIETAS TROPIS)
                  </h3>
                  <span className="text-xs font-mono text-[#E5A93C]">
                    Benih Tersedia: {getItemCount('benih_tanaman')}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {INDONESIAN_CROPS.map((crop) => {
                    const seedCount = getItemCount('benih_tanaman');
                    return (
                      <div
                        key={crop.type}
                        className="p-3 bg-[#151916] border border-[#262E28] flex flex-col justify-between"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#E8E4D9]">{crop.name}</div>
                          <div className="text-[10px] font-mono text-[#949E95] mt-0.5">
                            Siklus: {crop.growSeconds}d • Hasil: +{crop.yieldQty} Panen
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPlantCrop(crop.type)}
                          className="mt-2.5 w-full py-1.5 bg-[#3B8246] hover:bg-[#489955] text-white text-[11px] font-mono font-bold cursor-pointer"
                        >
                          {seedCount > 0 ? 'TANAM PETAK BARU' : 'TANAM (DARURAT)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Farming Plots */}
              <div>
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#949E95] mb-2.5">
                  PETAK PERTANIAN AKTIF ({farmingPlots.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {farmingPlots.map((plot) => {
                    const isReady = plot.stage >= 4 || plot.growthProgress >= 95;
                    return (
                      <div
                        key={plot.id}
                        className="p-3.5 bg-[#151916] border border-[#2D352E] flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase text-[#E8E4D9]">
                              Petak {plot.cropType.toUpperCase()}
                            </span>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 ${
                                isReady
                                  ? 'bg-[#17331C] text-[#68D37A] border border-[#2F663A]'
                                  : 'bg-[#1E2420] text-[#E5A93C]'
                              }`}
                            >
                              {isReady ? 'SIAP PANEN' : `TAHAP ${plot.stage}/4`}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#949E95] mt-1.5">
                            Air Tanah: {Math.round(plot.waterLevel)}% • Tumbuh: {Math.round(plot.growthProgress)}%
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onWaterPlot(plot.id)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-[#1A2E3B] hover:bg-[#233E50] border border-[#2E5266] text-[#38BDF8] text-xs font-mono cursor-pointer"
                          >
                            <Droplets className="w-3.5 h-3.5" /> SIRAM
                          </button>
                          <button
                            type="button"
                            onClick={() => onHarvestPlot(plot.id)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-[#3B8246] hover:bg-[#489955] text-white text-xs font-mono font-bold cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> PANEN
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 10 Physiological & Psychological Vitals */}
              <div className="lg:col-span-5 space-y-2.5">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#D96B27] mb-2">
                  10 ATRIBUT FISIOLOGIS & PSIKOLOGIS
                </h3>
                {[
                  { label: 'Kesehatan Fisik (Health)', val: `${Math.round(attributes.health)} / 100`, color: 'text-[#C82829]' },
                  { label: 'Tingkat Rasa Lapar (Hunger)', val: `${Math.round(attributes.hunger)}%`, color: 'text-[#E5A93C]' },
                  { label: 'Tingkat Rasa Haus (Thirst)', val: `${Math.round(attributes.thirst)}%`, color: 'text-[#38BDF8]' },
                  { label: 'Stamina & Napas', val: `${Math.round(attributes.stamina)}%`, color: 'text-[#3B8246]' },
                  { label: 'Kelelahan (Fatigue)', val: `${Math.round(attributes.fatigue)}%`, color: 'text-[#949E95]' },
                  { label: 'Stres Mental', val: `${Math.round(attributes.stress)}%`, color: 'text-[#E5A93C]' },
                  { label: 'Kepanikan Akut (Panic)', val: `${Math.round(attributes.panic)}%`, color: 'text-[#D96B27]' },
                  { label: 'Suhu Tubuh Tropis', val: `${attributes.bodyTemp.toFixed(1)} °C`, color: 'text-[#E8E4D9]' },
                  { label: 'Paparan Infeksi Virus', val: `${attributes.infection.toFixed(1)}%`, color: 'text-[#C82829]' },
                  { label: 'Tingkat Nyeri & Pendarahan', val: `${Math.round(attributes.pain)}% (${attributes.bleeding ? 'BERDARAH' : 'AMAN'})`, color: 'text-[#C82829]' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="px-3 py-2 bg-[#151916] border border-[#262E28] flex items-center justify-between"
                  >
                    <span className="text-xs text-[#949E95]">{stat.label}</span>
                    <span className={`text-xs font-mono font-bold ${stat.color}`}>{stat.val}</span>
                  </div>
                ))}
              </div>

              {/* 11 Survival Skills & Vehicle Maintenance */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#E5A93C] mb-2">
                    11 KEAHLIAN SURVIVOR NUSANTARA
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {Object.entries(skills).map(([k, lvl]) => (
                      <div key={k} className="p-2.5 bg-[#151916] border border-[#262E28]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase text-[#E8E4D9]">{k}</span>
                          <span className="text-xs font-mono font-bold text-[#D96B27]">LVL {lvl}</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#0D100E] mt-1.5 overflow-hidden">
                          <div
                            className="h-full bg-[#D96B27]"
                            style={{ width: `${Math.min(100, Number(lvl) * 15)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#3B8246] mb-2">
                    ARMADA KENDARAAN EVAKUASI ({vehicles.length})
                  </h3>
                  <div className="space-y-2">
                    {vehicles.map((veh) => (
                      <div
                        key={veh.id}
                        className="p-3 bg-[#151916] border border-[#262E28] flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#E8E4D9]">{veh.name}</div>
                          <div className="text-[11px] font-mono text-[#949E95]">
                            BBM Pertalite: {Math.round(veh.fuel)}% • Mesin: {Math.round(veh.engineHealth)}% • Aki: {Math.round(veh.battery)}%
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRepairVehicle(veh.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#212823] hover:bg-[#D96B27] text-[#E8E4D9] hover:text-[#0D0F0E] border border-[#38433B] text-xs font-mono font-bold cursor-pointer"
                        >
                          <Wrench className="w-3.5 h-3.5" /> SERVIS / ISI BBM
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
