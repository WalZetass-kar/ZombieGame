import React, { useState } from 'react';
import { X, Package, ArrowRightLeft, Trash2, Utensils, Shield, Wrench, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { InventoryItemInstance, WorldContainer, EquipmentSlotType } from '../game/types';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { calculateInventoryWeight, calculateEquipmentBonuses } from '../game/rules';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: InventoryItemInstance[];
  maxWeight: number;
  nearbyContainers: WorldContainer[];
  activeContainerId: string | null;
  onSelectContainer: (id: string | null) => void;
  onUseItem: (item: InventoryItemInstance) => void;
  onEquipItem: (item: InventoryItemInstance) => void;
  onDropItem: (item: InventoryItemInstance) => void;
  onLootContainerItem: (containerId: string, itemInstanceId: string) => void;
  onStoreToContainer: (containerId: string, itemInstanceId: string) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  inventory,
  maxWeight,
  nearbyContainers,
  activeContainerId,
  onSelectContainer,
  onUseItem,
  onEquipItem,
  onDropItem,
  onLootContainerItem,
  onStoreToContainer,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  if (!isOpen) return null;

  const totalWeight = calculateInventoryWeight(inventory);
  const weightPercent = Math.min(100, Math.round((totalWeight / maxWeight) * 100));
  const activeContainer = nearbyContainers.find((c) => c.id === activeContainerId) || nearbyContainers[0] || null;
  const selectedItem = inventory.find((i) => i.id === selectedItemId) || null;
  const selectedCatalog = selectedItem ? INDONESIAN_ITEMS[selectedItem.itemCode] : null;

  const filteredInventory = inventory.filter((item) => {
    if (filterCategory === 'ALL') return true;
    const cat = INDONESIAN_ITEMS[item.itemCode]?.category;
    return cat === filterCategory;
  });

  const equipBonuses = calculateEquipmentBonuses(inventory);

  const equipmentSlots: Array<{ slot: EquipmentSlotType; label: string; icon: string }> = [
    { slot: 'helmet', label: 'Helmet', icon: '🪖' },
    { slot: 'body_armor', label: 'Body Armor', icon: '🦺' },
    { slot: 'backpack', label: 'Backpack', icon: '🎒' },
    { slot: 'main_weapon', label: 'Main Weapon', icon: '🔪' },
    { slot: 'secondary_weapon', label: 'Secondary', icon: '🔫' },
  ];

  const categories = [
    { id: 'ALL', label: 'Semua' },
    { id: 'Weapons', label: 'Senjata' },
    { id: 'Clothing', label: 'Equipment' },
    { id: 'Ammunition', label: 'Amunisi' },
    { id: 'Food', label: 'Makanan' },
    { id: 'Drink', label: 'Minuman' },
    { id: 'Medical', label: 'Medis' },
    { id: 'Materials', label: 'Material' },
    { id: 'Tools', label: 'Perkakas' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B0A]/85 p-4 font-sans text-[#E8E4D9]">
      <div className="w-full max-w-5xl bg-[#111412] border border-[#2D352E] shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161A17] border-b border-[#2D352E]">
          <div className="flex items-center gap-3">
            <Package className="w-5 h-5 text-[#D96B27]" />
            <div>
              <h2 className="text-base font-bold tracking-wider uppercase text-[#E8E4D9]">
                Ransel Taktis & Looting Kontainer
              </h2>
              <p className="text-[11px] font-mono text-[#949E95]">
                GRID INVENTORY 6x5 • ANTI-DUPLICATION TRANSACTION LOCK ACTIVE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              data-testid="inv-defense-badge"
              className="flex items-center gap-1.5 bg-[#0D100E] border border-[#2D352E] px-2.5 py-1.5 text-xs font-mono"
            >
              <Shield className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span className="text-[#949E95]">DEF:</span>
              <span className="font-bold text-[#7dd3fc]">+{equipBonuses.defense}</span>
            </div>
            <div className="flex items-center gap-2 bg-[#0D100E] border border-[#2D352E] px-3 py-1.5">
              <span className="text-xs font-mono text-[#949E95]">BEBAN:</span>
              <span
                className={`text-sm font-mono font-bold ${
                  totalWeight > maxWeight ? 'text-[#C82829]' : 'text-[#E5A93C]'
                }`}
              >
                {totalWeight.toFixed(1)} / {maxWeight.toFixed(1)} KG ({weightPercent}%)
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-[#1A201C] hover:bg-[#28312A] border border-[#2D352E] text-[#949E95] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 5-Slot Equipment Bar (Helmet, Body Armor, Backpack, Main Weapon, Secondary Weapon) */}
        <div
          data-testid="equipment-slots-bar"
          className="px-5 py-2.5 bg-[#131714] border-b border-[#262E28] grid grid-cols-2 sm:grid-cols-5 gap-2"
        >
          {equipmentSlots.map(({ slot, label, icon }) => {
            const equippedInst = equipBonuses.equippedBySlot[slot] || null;
            const equippedDef = equippedInst ? INDONESIAN_ITEMS[equippedInst.itemCode] : null;
            return (
              <div
                key={slot}
                data-testid={`equip-slot-${slot}`}
                className={`px-2.5 py-1.5 border text-xs font-mono flex items-center justify-between ${
                  equippedDef
                    ? 'bg-[#17231b] border-[#3B8246] text-[#E8E4D9]'
                    : 'bg-[#0D100E] border-[#242B25] text-[#68736A]'
                }`}
              >
                <div className="truncate">
                  <div className="text-[10px] uppercase text-[#949E95]">
                    {icon} {label}
                  </div>
                  <div className="font-bold text-[11px] truncate">
                    {equippedDef ? equippedDef.name : 'Kosong'}
                  </div>
                </div>
                {equippedDef?.equipmentStats?.defenseBonus && (
                  <span className="text-[10px] px-1 bg-[#0D100E] border border-[#38bdf8]/40 text-[#7dd3fc]">
                    +{equippedDef.equipmentStats.defenseBonus} DEF
                  </span>
                )}
                {equippedDef?.equipmentStats?.capacityBonusKg && (
                  <span className="text-[10px] px-1 bg-[#0D100E] border border-[#facc15]/40 text-[#fde047]">
                    +{equippedDef.equipmentStats.capacityBonusKg} KG
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[#0D100E] border-b border-[#242B25] overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCategory(cat.id)}
              className={`px-3 py-1 text-xs font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                filterCategory === cat.id
                  ? 'bg-[#D96B27] text-[#0D0F0E] border-[#E87A35] font-bold'
                  : 'bg-[#161A17] text-[#949E95] border-[#262E28] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Main Dual Grid */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Column: Player Inventory Grid (7 cols) */}
          <div className="lg:col-span-7 p-5 flex flex-col border-b lg:border-b-0 lg:border-r border-[#2D352E] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono uppercase tracking-widest text-[#949E95]">
                SLOT RANSEL SURVIVOR ({inventory.length}/30 SLOT)
              </span>
              {totalWeight > maxWeight && (
                <span className="flex items-center gap-1 text-xs font-mono text-[#C82829]">
                  <AlertTriangle className="w-3.5 h-3.5" /> KELEBIHAN BEBAN (GERAK LAMBAT)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredInventory.map((item) => {
                const def = INDONESIAN_ITEMS[item.itemCode];
                if (!def) return null;
                const isSelected = selectedItemId === item.id;
                const isConsumable = Boolean(def.consumableEffects);
                const isEquippable = Boolean(def.weaponStats || def.equipmentStats);

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItemId(item.id)}
                    className={`p-3 border cursor-pointer transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#212823] border-[#D96B27]'
                        : 'bg-[#151916] border-[#262E28] hover:border-[#3D4A40]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-bold text-[#E8E4D9] leading-tight">
                          {def.icon} {def.name}
                        </span>
                        <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 bg-[#0D100E] border border-[#2D352E] text-[#E5A93C]">
                          x{item.quantity}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-[#949E95] mt-1">
                        {(def.weight * item.quantity).toFixed(2)} kg • {def.category.toUpperCase()}
                        {def.rarity ? ` • ${def.rarity.toUpperCase()}` : ''}
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#222823] flex items-center justify-between">
                      {item.isEquipped ? (
                        <span className="text-[10px] font-mono font-bold text-[#3B8246] flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> DIPAKAI
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-[#68736A]">
                          DUR: {item.durability}%
                        </span>
                      )}

                      <div className="flex items-center gap-1">
                        {isConsumable && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUseItem(item);
                            }}
                            className="px-2 py-0.5 bg-[#3B8246] hover:bg-[#489955] text-[10px] font-mono font-bold text-white cursor-pointer"
                          >
                            PAKAI
                          </button>
                        )}
                        {isEquippable && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEquipItem(item);
                            }}
                            className="px-2 py-0.5 bg-[#D96B27] hover:bg-[#E87A35] text-[10px] font-mono font-bold text-[#0D0F0E] cursor-pointer"
                          >
                            EQUIP
                          </button>
                        )}
                        {activeContainer && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onStoreToContainer(activeContainer.id, item.id);
                            }}
                            title="Simpan ke Kontainer"
                            className="p-1 bg-[#1D241F] hover:bg-[#2D3730] text-[#949E95] hover:text-white border border-[#2D352E] cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Item Detail Inspector */}
            {selectedItem && selectedCatalog && (
              <div className="mt-auto pt-4">
                <div className="p-3.5 bg-[#161B18] border border-[#2D352E] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#E8E4D9]">
                        {selectedCatalog.icon} {selectedCatalog.name}
                      </span>
                      <span className="text-xs font-mono text-[#E5A93C]">
                        ({selectedCatalog.weight} kg / unit)
                      </span>
                    </div>
                    <p className="text-xs text-[#949E95] mt-1">{selectedCatalog.description}</p>
                    <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] font-mono text-[#A6B3A8]">
                      {selectedCatalog.weaponStats && (
                        <span>DAMAGE: {selectedCatalog.weaponStats.damage}</span>
                      )}
                      {selectedCatalog.consumableEffects?.hunger && (
                        <span>LAPAR: +{selectedCatalog.consumableEffects.hunger}</span>
                      )}
                      {selectedCatalog.consumableEffects?.thirst && (
                        <span>HAUS: +{selectedCatalog.consumableEffects.thirst}</span>
                      )}
                      {selectedCatalog.consumableEffects?.health && (
                        <span>DARAH: +{selectedCatalog.consumableEffects.health}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedCatalog.consumableEffects && (
                      <button
                        type="button"
                        onClick={() => onUseItem(selectedItem)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3B8246] hover:bg-[#479953] text-xs font-mono font-bold text-white cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" /> KONSUMSI / OBATI
                      </button>
                    )}
                    {selectedCatalog.weaponStats && (
                      <button
                        type="button"
                        onClick={() => onEquipItem(selectedItem)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#D96B27] hover:bg-[#E87A35] text-xs font-mono font-bold text-[#0D0F0E] cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" /> PASANG SENJATA
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onDropItem(selectedItem);
                        setSelectedItemId(null);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-[#261616] hover:bg-[#3B1E1E] border border-[#5A2727] text-xs font-mono text-[#E06C6D] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> BUANG
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Nearby Containers & Looting (5 cols) */}
          <div className="lg:col-span-5 p-5 bg-[#0E110F] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono uppercase tracking-widest text-[#D96B27]">
                KONTAINER SEKITAR ({nearbyContainers.length})
              </span>
              <span className="text-[11px] font-mono text-[#949E95]">RADIUS LOOT: 4.5M</span>
            </div>

            {/* Container Selector Tabs */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {nearbyContainers.map((cont) => (
                <button
                  key={cont.id}
                  type="button"
                  onClick={() => onSelectContainer(cont.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono border transition-colors cursor-pointer ${
                    activeContainer?.id === cont.id
                      ? 'bg-[#212823] border-[#D96B27] text-[#E8E4D9] font-bold'
                      : 'bg-[#151916] border-[#262E28] text-[#949E95] hover:text-white'
                  }`}
                >
                  {cont.name} ({cont.items.length})
                </button>
              ))}
            </div>

            {activeContainer ? (
              <div className="flex-1 flex flex-col">
                <div className="p-3 bg-[#151916] border border-[#262E28] mb-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#E8E4D9]">{activeContainer.name}</div>
                    <div className="text-[10px] font-mono text-[#949E95] uppercase">
                      TIPE: {activeContainer.type} • ZONA: {activeContainer.zone}
                    </div>
                  </div>
                  {activeContainer.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        activeContainer.items.forEach((it) =>
                          onLootContainerItem(activeContainer.id, it.id)
                        );
                      }}
                      className="px-2.5 py-1 bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] text-xs font-mono font-bold cursor-pointer"
                    >
                      AMBIL SEMUA
                    </button>
                  )}
                </div>

                {activeContainer.items.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-[#262E28] p-8 text-center">
                    <Wrench className="w-7 h-7 text-[#48524A] mb-2" />
                    <p className="text-xs font-mono text-[#949E95]">
                      Kontainer ini sudah kosong. Cari bangunan atau warung lain di sekitar zona.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeContainer.items.map((cItem) => {
                      const def = INDONESIAN_ITEMS[cItem.itemCode];
                      if (!def) return null;
                      return (
                        <div
                          key={cItem.id}
                          className="p-2.5 bg-[#151916] border border-[#262E28] hover:border-[#3D4A40] flex items-center justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#E8E4D9]">
                                {def.icon} {def.name}
                              </span>
                              <span className="text-[11px] font-mono px-1.5 py-0.5 bg-[#0D100E] border border-[#2D352E] text-[#E5A93C]">
                                x{cItem.quantity}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-[#949E95] mt-0.5">
                              {(def.weight * cItem.quantity).toFixed(2)} kg • {def.description}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onLootContainerItem(activeContainer.id, cItem.id)}
                            className="px-3 py-1.5 bg-[#212823] hover:bg-[#D96B27] text-[#E8E4D9] hover:text-[#0D0F0E] border border-[#38433B] text-xs font-mono font-bold transition-colors cursor-pointer"
                          >
                            AMBIL
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center border border-dashed border-[#262E28] p-8 text-center">
                <p className="text-xs font-mono text-[#949E95]">
                  Dekati bangunan, warung, Puskesmas, atau kendaraan untuk memeriksa kontainer logistik.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
