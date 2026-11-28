import React, { useEffect, useState } from 'react';
import {
  Package,
  Trash2,
  Shield,
  Archive,
  Users,
  Coins,
  ArrowRightLeft,
  Check,
} from 'lucide-react';
import {
  EquipmentSlotType,
  InventoryItemInstance,
  QuickSlotBinding,
  StorageContainerState,
  WorldContainer,
} from '../game/types';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { calculateEquipmentBonuses, calculateInventoryWeight } from '../game/rules';
import { soundEngine } from '../game/sound';
import { calculateItemListWeight } from '../game/tradingStorage';
import { GameButton, GameModal, GameTabs, StatBar } from './ui/GameUI';
import { PixelItemIcon } from './ui/PixelItemIcon';

export type InventoryRightTab = 'loot' | 'personal' | 'shared';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRightTab?: InventoryRightTab;
  currency: number;
  inventory: InventoryItemInstance[];
  maxWeight: number;
  nearbyContainers: WorldContainer[];
  activeContainerId: string | null;
  personalStorage: StorageContainerState;
  sharedStorage: StorageContainerState;
  onSelectContainer: (id: string | null) => void;
  onUseItem: (item: InventoryItemInstance) => void;
  onEquipItem: (item: InventoryItemInstance) => void;
  onDropItem: (item: InventoryItemInstance) => void;
  onLootContainerItem: (containerId: string, itemInstanceId: string) => void;
  onStoreToContainer: (containerId: string, itemInstanceId: string) => void;
  onDepositStorage: (scope: 'personal' | 'shared', itemInstanceId: string) => void;
  onWithdrawStorage: (scope: 'personal' | 'shared', storageItemId: string) => void;
  quickSlots?: QuickSlotBinding[];
  onAssignQuickSlot?: (slotIndex: number, itemCode: string | null) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  initialRightTab = 'loot',
  currency,
  inventory,
  maxWeight,
  nearbyContainers,
  activeContainerId,
  personalStorage,
  sharedStorage,
  onSelectContainer,
  onUseItem,
  onEquipItem,
  onDropItem,
  onLootContainerItem,
  onStoreToContainer,
  onDepositStorage,
  onWithdrawStorage,
  quickSlots = [],
  onAssignQuickSlot,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [rightTab, setRightTab] = useState<InventoryRightTab>(initialRightTab);

  useEffect(() => {
    if (isOpen) {
      setRightTab(initialRightTab);
    }
  }, [isOpen, initialRightTab]);

  if (!isOpen) return null;

  const totalWeight = calculateInventoryWeight(inventory);
  const equipBonuses = calculateEquipmentBonuses(inventory);
  const activeContainer =
    nearbyContainers.find((c) => c.id === activeContainerId) || nearbyContainers[0] || null;
  const selectedItem = inventory.find((i) => i.id === selectedItemId) || null;
  const selectedDef = selectedItem ? INDONESIAN_ITEMS[selectedItem.itemCode] : null;

  const filteredInventory = inventory.filter((item) => {
    if (filterCategory === 'ALL') return true;
    const cat = INDONESIAN_ITEMS[item.itemCode]?.category;
    if (!cat) return false;
    if (filterCategory === 'Weapons') return cat === 'Weapons' || cat === 'Ammunition';
    if (filterCategory === 'Materials') return cat === 'Materials' || cat === 'Electronics';
    if (filterCategory === 'Medical') return cat === 'Medical';
    if (filterCategory === 'Drink') return cat === 'Drink';
    if (filterCategory === 'Equipment') return cat === 'Clothing' || Boolean(INDONESIAN_ITEMS[item.itemCode]?.equipmentStats);
    if (filterCategory === 'Misc') return cat === 'Tools' || cat === 'Miscellaneous';
    return cat === filterCategory;
  });

  const activeStorage = rightTab === 'shared' ? sharedStorage : personalStorage;
  const activeStorageWeight = calculateItemListWeight(activeStorage.items);

  const equipmentSlots: Array<{ slot: EquipmentSlotType; label: string }> = [
    { slot: 'helmet', label: 'Helmet' },
    { slot: 'body_armor', label: 'Armor' },
    { slot: 'backpack', label: 'Pack' },
    { slot: 'main_weapon', label: 'Main' },
    { slot: 'secondary_weapon', label: 'Sidearm' },
  ];

  const categories = ['ALL', 'Food', 'Drink', 'Materials', 'Weapons', 'Medical', 'Equipment', 'Misc'];

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Inventory & Storage"
      icon={<Package className="w-5 h-5" />}
      testId="inventory-modal"
      headerRight={
        <div className="flex items-center gap-2 text-xs font-mono">
          <span
            data-testid="inv-currency-badge"
            className="flex items-center gap-1 px-2 py-1 bg-[#0d100e] border border-[#2d372f] rounded text-[#fde047] font-bold"
          >
            <Coins className="w-3.5 h-3.5" /> {currency} KPN
          </span>
          <span
            data-testid="inv-defense-badge"
            className="hidden sm:flex items-center gap-1 px-2 py-1 bg-[#0d100e] border border-[#2d372f] rounded text-[#7dd3fc]"
          >
            <Shield className="w-3.5 h-3.5" /> +{equipBonuses.defense}
          </span>
          <span
            className={`px-2 py-1 bg-[#0d100e] border border-[#2d372f] rounded font-bold tabular-nums ${
              totalWeight > maxWeight ? 'text-[#ef4444]' : 'text-[#e7e5df]'
            }`}
          >
            {totalWeight.toFixed(1)}/{maxWeight.toFixed(0)}kg
          </span>
        </div>
      }
    >
      {/* 5-Slot Equipment Strip (Single horizontal scrollable strip on mobile Portrait so it never wastes 3 rows) */}
      <div
        data-testid="equipment-slots-bar"
        className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#141916] border-b border-[#242d26] flex sm:grid sm:grid-cols-5 gap-1.5 overflow-x-auto touch-pan-x shrink-0"
      >
        {equipmentSlots.map(({ slot, label }) => {
          const inst = equipBonuses.equippedBySlot[slot] || null;
          const def = inst ? INDONESIAN_ITEMS[inst.itemCode] : null;
          return (
            <div
              key={slot}
              data-testid={`equip-slot-${slot}`}
              className={`min-w-[104px] sm:min-w-0 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded border text-xs font-mono truncate shrink-0 sm:shrink ${
                def
                  ? 'bg-[#17231b] border-[#2f663a] text-white'
                  : 'bg-[#0d100e] border-[#232b25] text-[#667068]'
              }`}
            >
              <div className="text-[9px] sm:text-[10px] uppercase text-[#949e95]">{label}</div>
              <div className="font-bold text-[11px] sm:text-xs truncate flex items-center gap-1">
                {def ? (
                  <>
                    <PixelItemIcon itemCode={inst?.itemCode} category={def.category} size={13} />
                    <span className="truncate">{def.name}</span>
                  </>
                ) : (
                  'Empty'
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split Grid: Single smooth scroll on Portrait (<640px), independent side-by-side 2-pane on Landscape/Tablet/Desktop (>=640px) */}
      <div className="flex-1 flex flex-col sm:grid sm:grid-cols-12 overflow-y-auto sm:overflow-hidden min-h-0">
        {/* Left: Backpack Grid */}
        <div className="sm:col-span-7 p-3 sm:p-4 flex flex-col border-b sm:border-b-0 sm:border-r border-[#263028] sm:overflow-y-auto gap-2.5 sm:gap-3 shrink-0 sm:shrink sm:min-h-0">
          {/* Category Filters */}
          <div className="flex items-center gap-1 overflow-x-auto touch-pan-x pb-1 shrink-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  soundEngine.playButtonClick();
                  setFilterCategory(cat);
                }}
                className={`px-2.5 py-1 text-[11px] font-mono uppercase rounded border cursor-pointer shrink-0 ${
                  filterCategory === cat
                    ? 'bg-[#eab308] text-[#090c0a] border-[#fef08a] font-bold'
                    : 'bg-[#151a17] text-[#949e95] border-[#252f27] hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>

          {/* Item Cards */}
          <div data-testid="inventory-item-grid" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {filteredInventory.map((item) => {
              const def = INDONESIAN_ITEMS[item.itemCode];
              if (!def) return null;
              const isSelected = selectedItemId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playInventoryClick();
                    setSelectedItemId(isSelected ? null : item.id);
                  }}
                  className={`p-2.5 rounded border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-[#1e2721] border-[#eab308]'
                      : 'bg-[#151a17] border-[#252f27] hover:border-[#3c4b40]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-xs font-bold text-[#f5f5f4] leading-snug line-clamp-2 flex items-center gap-1.5">
                      <PixelItemIcon itemCode={item.itemCode} category={def.category} size={16} />
                      <span>{def.name}</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-[#0d100e] border border-[#28322a] rounded text-[#fde047] shrink-0">
                      x{item.quantity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#949e95]">
                    <span>{(def.weight * item.quantity).toFixed(1)}kg</span>
                    {item.isEquipped && (
                      <span className="text-[#4ade80] font-bold flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Equipped
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Contextual Item Inspector (Appears ONLY when an item is selected) */}
          {selectedItem && selectedDef && (
            <div
              data-testid="inventory-item-inspector"
              className="mt-auto p-3 bg-[#161c18] border border-[#eab308]/60 rounded space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                    <PixelItemIcon itemCode={selectedItem.itemCode} category={selectedDef.category} size={18} />
                    <span className="truncate">{selectedDef.name}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#a8a29e] mt-0.5">
                    {selectedDef.weight}kg · {selectedDef.category}
                    {selectedDef.weaponStats ? ` · DMG ${selectedDef.weaponStats.damage}` : ''}
                    {selectedDef.consumableEffects?.health ? ` · +${selectedDef.consumableEffects.health} HP` : ''}
                    {selectedDef.consumableEffects?.hunger ? ` · +${selectedDef.consumableEffects.hunger} Food` : ''}
                    {selectedDef.consumableEffects?.thirst ? ` · +${selectedDef.consumableEffects.thirst} Water` : ''}
                  </div>
                  <div className="text-[10px] font-mono text-[#7c8a80] mt-0.5 line-clamp-1">
                    {selectedDef.description}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {selectedDef.consumableEffects && (
                    <GameButton size="sm" variant="success" onClick={() => onUseItem(selectedItem)}>
                      Use
                    </GameButton>
                  )}
                  {(selectedDef.weaponStats || selectedDef.equipmentStats) && (
                    <GameButton size="sm" variant="amber" onClick={() => onEquipItem(selectedItem)}>
                      Equip
                    </GameButton>
                  )}
                  {rightTab === 'loot' && activeContainer && (
                    <GameButton
                      size="sm"
                      variant="secondary"
                      icon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                      onClick={() => {
                        onStoreToContainer(activeContainer.id, selectedItem.id);
                        setSelectedItemId(null);
                      }}
                    >
                      Store
                    </GameButton>
                  )}
                  {(rightTab === 'personal' || rightTab === 'shared') && (
                    <GameButton
                      size="sm"
                      variant="secondary"
                      icon={<Archive className="w-3.5 h-3.5" />}
                      onClick={() => {
                        onDepositStorage(rightTab, selectedItem.id);
                        setSelectedItemId(null);
                      }}
                    >
                      Deposit
                    </GameButton>
                  )}
                  <GameButton
                    size="sm"
                    variant="danger"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => {
                      onDropItem(selectedItem);
                      setSelectedItemId(null);
                    }}
                  >
                    Drop
                  </GameButton>
                </div>
              </div>

              {/* Custom Item Shortcut Binding Row (Slots 1-6, Zero Duplication) */}
              {onAssignQuickSlot && (
                <div className="pt-2 border-t border-[#263028] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-[#949e95]">Quick Shortcut (Keys 1-6):</span>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                      const bound = quickSlots.find((s) => s.slotIndex === slotIdx);
                      const isThisItem = bound?.itemCode === selectedItem.itemCode;
                      const boundIcon = bound?.itemCode ? INDONESIAN_ITEMS[bound.itemCode]?.icon : null;
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          data-testid={`assign-quickslot-${slotIdx + 1}`}
                          onClick={() => {
                            soundEngine.playInventoryClick();
                            onAssignQuickSlot(slotIdx, isThisItem ? null : selectedItem.itemCode);
                          }}
                          title={
                            isThisItem
                              ? `Remove from Slot ${slotIdx + 1}`
                              : `Bind ${selectedDef.name} to Slot ${slotIdx + 1}`
                          }
                          className={`h-7 px-2 rounded border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                            isThisItem
                              ? 'bg-[#eab308] border-[#fef08a] text-[#090c0a]'
                              : 'bg-[#101411] hover:bg-[#1e2620] border-[#2e3a31] text-[#d6d3cd]'
                          }`}
                        >
                          <span>{slotIdx + 1}</span>
                          {bound?.itemCode && <PixelItemIcon itemCode={bound.itemCode} size={11} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Loot / Personal Storage / Shared Storage */}
        <div className="sm:col-span-5 bg-[#0e120f] flex flex-col sm:overflow-hidden shrink-0 sm:shrink sm:min-h-0">
          <GameTabs<InventoryRightTab>
            active={rightTab}
            onChange={setRightTab}
            tabs={[
              { id: 'loot', label: 'Loot', badge: nearbyContainers.length },
              { id: 'personal', label: 'Personal', icon: <Archive className="w-3.5 h-3.5" />, badge: personalStorage.items.length },
              { id: 'shared', label: 'Shared', icon: <Users className="w-3.5 h-3.5" />, badge: sharedStorage.items.length },
            ]}
          />

          <div className="flex-1 p-3 sm:p-4 sm:overflow-y-auto space-y-2.5 sm:space-y-3">
            {rightTab === 'loot' ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {nearbyContainers.map((cont) => (
                    <button
                      key={cont.id}
                      type="button"
                      onClick={() => onSelectContainer(cont.id)}
                      className={`px-2.5 py-1 text-xs font-mono rounded border cursor-pointer ${
                        activeContainer?.id === cont.id
                          ? 'bg-[#1e2721] border-[#eab308] text-white font-bold'
                          : 'bg-[#151a17] border-[#252f27] text-[#949e95] hover:text-white'
                      }`}
                    >
                      {cont.name} ({cont.items.length})
                    </button>
                  ))}
                </div>

                {activeContainer ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#fde047] truncate">
                        {activeContainer.name}
                      </span>
                      {activeContainer.items.length > 0 && (
                        <GameButton
                          size="sm"
                          variant="amber"
                          onClick={() =>
                            activeContainer.items.forEach((it) =>
                              onLootContainerItem(activeContainer.id, it.id)
                            )
                          }
                        >
                          Take All
                        </GameButton>
                      )}
                    </div>

                    {activeContainer.items.length === 0 ? (
                      <div className="py-8 text-center text-xs font-mono text-[#6e7870] border border-dashed border-[#263028] rounded">
                        Empty
                      </div>
                    ) : (
                      activeContainer.items.map((cItem) => {
                        const def = INDONESIAN_ITEMS[cItem.itemCode];
                        if (!def) return null;
                        return (
                          <div
                            key={cItem.id}
                            className="px-3 py-2 bg-[#151a17] border border-[#252f27] rounded flex items-center justify-between gap-2 text-xs font-mono"
                          >
                            <span className="truncate text-[#e7e5df] flex items-center gap-1.5">
                              <PixelItemIcon itemCode={cItem.itemCode} category={def.category} size={15} />
                              <span className="truncate">{def.name} x{cItem.quantity}</span>
                            </span>
                            <GameButton
                              size="sm"
                              variant="secondary"
                              onClick={() => onLootContainerItem(activeContainer.id, cItem.id)}
                            >
                              Take
                            </GameButton>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs font-mono text-[#6e7870]">
                    No containers nearby.
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <StatBar
                  label={rightTab === 'shared' ? 'Shared Co-op Storage' : 'Personal Base Storage'}
                  value={activeStorageWeight}
                  max={activeStorage.maxWeightKg}
                  valueLabel={`${activeStorageWeight.toFixed(1)}/${activeStorage.maxWeightKg}kg`}
                  colorClass="bg-[#38bdf8]"
                />
                {activeStorage.items.length === 0 ? (
                  <div className="py-8 text-center text-xs font-mono text-[#6e7870] border border-dashed border-[#263028] rounded">
                    Empty — Select an item on the left to Deposit.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {activeStorage.items.map((sItem) => {
                      const def = INDONESIAN_ITEMS[sItem.itemCode];
                      if (!def) return null;
                      return (
                        <div
                          key={sItem.id}
                          className="px-3 py-2 bg-[#151a17] border border-[#252f27] rounded flex items-center justify-between gap-2 text-xs font-mono"
                        >
                          <span className="truncate text-[#e7e5df] flex items-center gap-1.5">
                            <PixelItemIcon itemCode={sItem.itemCode} category={def.category} size={15} />
                            <span className="truncate">{def.name} x{sItem.quantity}</span>
                          </span>
                          <GameButton
                            size="sm"
                            variant="secondary"
                            onClick={() => onWithdrawStorage(rightTab, sItem.id)}
                          >
                            Take
                          </GameButton>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </GameModal>
  );
};
