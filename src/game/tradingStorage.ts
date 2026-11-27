import { getItemBaseValue, INDONESIAN_ITEMS } from './itemsData';
import {
  InventoryItemInstance,
  NPCShopStockItem,
  NPCTradeOffer,
  StorageContainerState,
  WorldBuilding,
} from './types';

export function calculateItemListWeight(items: InventoryItemInstance[]): number {
  let total = 0;
  for (const slot of items) {
    const def = INDONESIAN_ITEMS[slot.itemCode];
    if (def) {
      total += def.weight * slot.quantity;
    }
  }
  return Math.round(total * 100) / 100;
}

export function calculatePersonalStorageCapacity(mainBase?: WorldBuilding | null): number {
  const storageRoom = mainBase?.rooms?.storage;
  const bonus = storageRoom?.unlocked ? storageRoom.level * 40 : 0;
  return 100 + bonus;
}

export function createInitialPersonalStorage(mainBase?: WorldBuilding | null): StorageContainerState {
  return {
    id: 'personal_base_storage',
    name: 'Personal Locker',
    scope: 'personal',
    maxWeightKg: calculatePersonalStorageCapacity(mainBase),
    items: [
      { id: 'ps_init_1', itemCode: 'kayu_papan', quantity: 6, slotIndex: 0, durability: 100, isEquipped: false },
      { id: 'ps_init_2', itemCode: 'air_mineral', quantity: 2, slotIndex: 1, durability: 100, isEquipped: false },
    ],
  };
}

export function createInitialSharedStorage(): StorageContainerState {
  return {
    id: 'shared_coop_storage',
    name: 'Shared Base Locker',
    scope: 'shared',
    maxWeightKg: 200,
    items: [],
  };
}

export function getNpcBuyPrice(
  itemCode: string,
  relationship = 50,
  priceMultiplier = 1.0
): number {
  const base = getItemBaseValue(itemCode);
  // Higher relationship reduces buy price by up to 20%
  const trustFactor = 1.08 - Math.min(100, Math.max(0, relationship)) * 0.0028;
  return Math.max(2, Math.round(base * trustFactor * priceMultiplier));
}

export function getNpcSellPrice(itemCode: string, relationship = 50): number {
  const base = getItemBaseValue(itemCode);
  // Higher relationship raises sell price from 55% up to 72%
  const sellFactor = 0.55 + Math.min(100, Math.max(0, relationship)) * 0.0017;
  return Math.max(1, Math.round(base * sellFactor));
}

function addStackedItem(
  list: InventoryItemInstance[],
  itemCode: string,
  quantity: number,
  durability?: number,
  prefix = 'item'
): InventoryItemInstance[] {
  const def = INDONESIAN_ITEMS[itemCode];
  const stackLimit = def?.stackLimit || 10;
  const maxDur = durability ?? def?.maxDurability ?? 100;
  const next = list.map((s) => ({ ...s }));
  let remaining = quantity;

  for (const slot of next) {
    if (slot.itemCode === itemCode && slot.quantity < stackLimit && !slot.isEquipped) {
      const add = Math.min(stackLimit - slot.quantity, remaining);
      slot.quantity += add;
      remaining -= add;
      if (remaining <= 0) break;
    }
  }

  while (remaining > 0) {
    const add = Math.min(stackLimit, remaining);
    next.push({
      id: `${prefix}_${itemCode}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemCode,
      quantity: add,
      slotIndex: next.length,
      durability: maxDur,
      isEquipped: false,
      ammoLoaded: def?.weaponStats?.ammoCapacity,
    });
    remaining -= add;
  }

  return next;
}

export function addItemsToStorage(
  storage: StorageContainerState,
  itemCode: string,
  quantity: number
): { added: boolean; updatedStorage: StorageContainerState; reason?: string } {
  const def = INDONESIAN_ITEMS[itemCode];
  if (!def || quantity <= 0) {
    return { added: false, updatedStorage: storage, reason: 'Invalid item' };
  }
  const currentWeight = calculateItemListWeight(storage.items);
  const addedWeight = def.weight * quantity;
  if (currentWeight + addedWeight > storage.maxWeightKg) {
    return { added: false, updatedStorage: storage, reason: 'Storage Full' };
  }
  return {
    added: true,
    updatedStorage: {
      ...storage,
      items: addStackedItem(storage.items, itemCode, quantity, def.maxDurability ?? 100, 'st'),
    },
  };
}

export function transferInventoryToStorage(
  inventory: InventoryItemInstance[],
  storage: StorageContainerState,
  itemInstanceId: string,
  quantity?: number
): {
  success: boolean;
  updatedInventory: InventoryItemInstance[];
  updatedStorage: StorageContainerState;
  message: string;
} {
  const sourceIdx = inventory.findIndex((i) => i.id === itemInstanceId);
  if (sourceIdx < 0) {
    return { success: false, updatedInventory: inventory, updatedStorage: storage, message: 'Item not found' };
  }
  const source = inventory[sourceIdx];
  const def = INDONESIAN_ITEMS[source.itemCode];
  if (!def) {
    return { success: false, updatedInventory: inventory, updatedStorage: storage, message: 'Unknown item' };
  }
  const moveQty = Math.max(1, Math.min(source.quantity, quantity ?? source.quantity));
  const storageWeight = calculateItemListWeight(storage.items);
  if (storageWeight + def.weight * moveQty > storage.maxWeightKg) {
    return { success: false, updatedInventory: inventory, updatedStorage: storage, message: 'Storage Full' };
  }

  const nextInv = inventory
    .map((slot) =>
      slot.id === itemInstanceId
        ? { ...slot, quantity: slot.quantity - moveQty, isEquipped: slot.quantity - moveQty > 0 ? slot.isEquipped : false }
        : slot
    )
    .filter((slot) => slot.quantity > 0);

  const nextStorage: StorageContainerState = {
    ...storage,
    items: addStackedItem(storage.items, source.itemCode, moveQty, source.durability, 'st'),
  };

  return {
    success: true,
    updatedInventory: nextInv,
    updatedStorage: nextStorage,
    message: `Stored ${moveQty}x ${def.name}`,
  };
}

export function transferStorageToInventory(
  storage: StorageContainerState,
  inventory: InventoryItemInstance[],
  storageItemId: string,
  quantity: number | undefined,
  playerMaxWeightKg: number
): {
  success: boolean;
  updatedStorage: StorageContainerState;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const sourceIdx = storage.items.findIndex((i) => i.id === storageItemId);
  if (sourceIdx < 0) {
    return { success: false, updatedStorage: storage, updatedInventory: inventory, message: 'Item not found' };
  }
  const source = storage.items[sourceIdx];
  const def = INDONESIAN_ITEMS[source.itemCode];
  if (!def) {
    return { success: false, updatedStorage: storage, updatedInventory: inventory, message: 'Unknown item' };
  }
  const moveQty = Math.max(1, Math.min(source.quantity, quantity ?? source.quantity));
  const invWeight = calculateItemListWeight(inventory);
  if (invWeight + def.weight * moveQty > playerMaxWeightKg) {
    return { success: false, updatedStorage: storage, updatedInventory: inventory, message: 'Inventory Full' };
  }

  const nextStorageItems = storage.items
    .map((slot) => (slot.id === storageItemId ? { ...slot, quantity: slot.quantity - moveQty } : slot))
    .filter((slot) => slot.quantity > 0);

  return {
    success: true,
    updatedStorage: { ...storage, items: nextStorageItems },
    updatedInventory: addStackedItem(inventory, source.itemCode, moveQty, source.durability, 'inv'),
    message: `Took ${moveQty}x ${def.name}`,
  };
}

export function buyItemFromNPC(
  inventory: InventoryItemInstance[],
  currency: number,
  itemCode: string,
  quantity: number,
  relationship: number,
  playerMaxWeightKg: number,
  shopStock?: NPCShopStockItem[]
): {
  success: boolean;
  updatedInventory: InventoryItemInstance[];
  updatedCurrency: number;
  updatedStock?: NPCShopStockItem[];
  totalCost: number;
  message: string;
} {
  const def = INDONESIAN_ITEMS[itemCode];
  const qty = Math.max(1, Math.floor(quantity));
  if (!def) {
    return { success: false, updatedInventory: inventory, updatedCurrency: currency, updatedStock: shopStock, totalCost: 0, message: 'Invalid item' };
  }

  let priceMultiplier = 1.0;
  let nextStock = shopStock;
  if (shopStock) {
    const stockEntry = shopStock.find((s) => s.itemCode === itemCode);
    if (!stockEntry || stockEntry.quantity < qty) {
      return { success: false, updatedInventory: inventory, updatedCurrency: currency, updatedStock: shopStock, totalCost: 0, message: 'Out of stock' };
    }
    priceMultiplier = stockEntry.priceMultiplier ?? 1.0;
    nextStock = shopStock
      .map((s) => (s.itemCode === itemCode ? { ...s, quantity: s.quantity - qty } : s))
      .filter((s) => s.quantity > 0);
  }

  const unitPrice = getNpcBuyPrice(itemCode, relationship, priceMultiplier);
  const totalCost = unitPrice * qty;
  if (currency < totalCost) {
    return { success: false, updatedInventory: inventory, updatedCurrency: currency, updatedStock: shopStock, totalCost, message: 'Not enough KPN' };
  }

  const currentWeight = calculateItemListWeight(inventory);
  if (currentWeight + def.weight * qty > playerMaxWeightKg) {
    return { success: false, updatedInventory: inventory, updatedCurrency: currency, updatedStock: shopStock, totalCost, message: 'Inventory Full' };
  }

  return {
    success: true,
    updatedInventory: addStackedItem(inventory, itemCode, qty, def.maxDurability ?? 100, 'buy'),
    updatedCurrency: currency - totalCost,
    updatedStock: nextStock,
    totalCost,
    message: `Bought ${qty}x ${def.name} (-${totalCost} KPN)`,
  };
}

export function sellItemToNPC(
  inventory: InventoryItemInstance[],
  currency: number,
  itemInstanceId: string,
  quantity: number,
  relationship: number
): {
  success: boolean;
  updatedInventory: InventoryItemInstance[];
  updatedCurrency: number;
  earnedCurrency: number;
  message: string;
} {
  const slot = inventory.find((i) => i.id === itemInstanceId);
  if (!slot) {
    return { success: false, updatedInventory: inventory, updatedCurrency: currency, earnedCurrency: 0, message: 'Item not found' };
  }
  const def = INDONESIAN_ITEMS[slot.itemCode];
  if (!def) {
    return { success: false, updatedInventory: inventory, updatedCurrency: currency, earnedCurrency: 0, message: 'Unknown item' };
  }
  const sellQty = Math.max(1, Math.min(slot.quantity, Math.floor(quantity)));
  const earned = getNpcSellPrice(slot.itemCode, relationship) * sellQty;

  const updatedInventory = inventory
    .map((s) =>
      s.id === itemInstanceId
        ? { ...s, quantity: s.quantity - sellQty, isEquipped: s.quantity - sellQty > 0 ? s.isEquipped : false }
        : s
    )
    .filter((s) => s.quantity > 0);

  return {
    success: true,
    updatedInventory,
    updatedCurrency: currency + earned,
    earnedCurrency: earned,
    message: `Sold ${sellQty}x ${def.name} (+${earned} KPN)`,
  };
}

export function exchangeItemWithNPC(
  inventory: InventoryItemInstance[],
  offer: NPCTradeOffer,
  playerMaxWeightKg: number
): {
  success: boolean;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const ownedCost = inventory
    .filter((i) => i.itemCode === offer.costItemCode)
    .reduce((sum, i) => sum + i.quantity, 0);
  if (ownedCost < offer.costQuantity) {
    return { success: false, updatedInventory: inventory, message: 'Missing required items' };
  }

  const giveDef = INDONESIAN_ITEMS[offer.giveItemCode];
  const costDef = INDONESIAN_ITEMS[offer.costItemCode];
  if (!giveDef || !costDef) {
    return { success: false, updatedInventory: inventory, message: 'Invalid trade offer' };
  }

  const projectedWeight =
    calculateItemListWeight(inventory) - costDef.weight * offer.costQuantity + giveDef.weight * offer.giveQuantity;
  if (projectedWeight > playerMaxWeightKg) {
    return { success: false, updatedInventory: inventory, message: 'Inventory Full' };
  }

  let remainingCost = offer.costQuantity;
  const deducted = inventory
    .map((slot) => {
      if (slot.itemCode === offer.costItemCode && remainingCost > 0) {
        const take = Math.min(slot.quantity, remainingCost);
        remainingCost -= take;
        return { ...slot, quantity: slot.quantity - take };
      }
      return slot;
    })
    .filter((s) => s.quantity > 0);

  const updatedInventory = addStackedItem(
    deducted,
    offer.giveItemCode,
    offer.giveQuantity,
    giveDef.maxDurability ?? 100,
    'barter'
  );

  return {
    success: true,
    updatedInventory,
    message: `Exchanged for ${offer.giveQuantity}x ${giveDef.name}`,
  };
}
