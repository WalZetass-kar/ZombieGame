import { CRAFTING_RECIPES, INDONESIAN_ITEMS } from './itemsData';
import { calculateItemListWeight } from './tradingStorage';
import {
  CharacterSkills,
  CraftingCategory,
  CraftingQueueItem,
  CraftingRecipeDefinition,
  CraftingWorkbenchState,
  InventoryItemInstance,
  WorkbenchTier,
} from './types';

export interface WorkbenchTierSpec {
  tier: WorkbenchTier;
  name: string;
  subtitle: string;
  craftSpeedMult: number;
  maxQueueLength: number;
  requiresPower: boolean;
  upgradeCost: { itemCode: string; quantity: number }[];
}

export const WORKBENCH_TIERS: Record<WorkbenchTier, WorkbenchTierSpec> = {
  1: {
    tier: 1,
    name: 'Basic Workbench',
    subtitle: 'Peralatan dasar, senjata kayu/batu, perban, jebakan & masakan darurat',
    craftSpeedMult: 1.0,
    maxQueueLength: 4,
    requiresPower: false,
    upgradeCost: [],
  },
  2: {
    tier: 2,
    name: 'Advanced Workbench',
    subtitle: 'Membuka amunisi, armor taktis, medkit, filter air, repair kit & pagar besi',
    craftSpeedMult: 1.25,
    maxQueueLength: 6,
    requiresPower: false,
    upgradeCost: [
      { itemCode: 'kayu_papan', quantity: 6 },
      { itemCode: 'batu_bata', quantity: 5 },
      { itemCode: 'besi_logam', quantity: 4 },
    ],
  },
  3: {
    tier: 3,
    name: 'Industrial Workbench',
    subtitle: 'Komponen kendaraan, elektronik presisi, senjata berat & blueprint Boss (bonus listrik generator)',
    craftSpeedMult: 1.6,
    maxQueueLength: 8,
    requiresPower: true,
    upgradeCost: [
      { itemCode: 'besi_logam', quantity: 8 },
      { itemCode: 'komponen_logam', quantity: 6 },
      { itemCode: 'komponen_elektronik', quantity: 4 },
      { itemCode: 'inti_baja', quantity: 1 },
    ],
  },
};

export const CRAFTING_CATEGORIES: CraftingCategory[] = [
  'Weapons',
  'Ammunition',
  'Medical Supplies',
  'Tools',
  'Armor & Equipment',
  'Building Materials',
  'Electronics',
  'Vehicle Parts',
  'Food & Cooking',
  'Traps & Defense',
];

export function createInitialCraftingWorkbenchState(): CraftingWorkbenchState {
  return {
    tier: 1,
    queue: [],
    outputStorage: [],
    unlockedBlueprints: [],
    totalCrafted: 0,
  };
}

/**
 * Resolves a recipe's canonical 10-category bucket (with graceful fallback for legacy recipes).
 */
export function getRecipeCraftingCategory(recipe: CraftingRecipeDefinition): CraftingCategory {
  if (recipe.craftingCategory) return recipe.craftingCategory;
  if (recipe.resultItemCode.includes('amunisi')) return 'Ammunition';
  if (recipe.resultItemCode.includes('kendaraan') || recipe.resultItemCode.startsWith('ban_') || recipe.resultItemCode.includes('mesin')) return 'Vehicle Parts';
  if (recipe.resultItemCode.includes('helm') || recipe.resultItemCode.includes('rompi') || recipe.resultItemCode.includes('ransel')) {
    return 'Armor & Equipment';
  }
  if (recipe.resultItemCode.includes('perangkap') || recipe.resultItemCode.includes('pertahanan') || recipe.resultItemCode.includes('jebakan')) {
    return 'Traps & Defense';
  }
  if (recipe.resultItemCode.includes('barikade') || recipe.resultItemCode.includes('pagar_')) {
    return 'Building Materials';
  }
  if (recipe.resultItemCode.includes('radio') || recipe.resultItemCode.includes('elektronik') || recipe.resultItemCode.includes('baterai')) {
    return 'Electronics';
  }
  if (recipe.category === 'Medis') return 'Medical Supplies';
  if (recipe.category === 'Masakan') return 'Food & Cooking';
  if (recipe.category === 'Senjata') return 'Weapons';
  if (recipe.resultItemCode.includes('kapak') || recipe.resultItemCode.includes('perkakas') || recipe.resultItemCode.includes('pancing') || recipe.resultItemCode.includes('kit_perbaikan')) {
    return 'Tools';
  }
  return 'Building Materials';
}

export function getRecipeWorkbenchTier(recipe: CraftingRecipeDefinition): WorkbenchTier {
  if (recipe.requiredWorkbenchTier) return recipe.requiredWorkbenchTier;
  if (recipe.requiresBlueprint) return 3;
  if (recipe.workstation === 'Engineering Station') return 2;
  return 1;
}

export function getRecipeCraftDurationSeconds(recipe: CraftingRecipeDefinition): number {
  if (typeof recipe.craftTimeSeconds === 'number' && recipe.craftTimeSeconds > 0) {
    return recipe.craftTimeSeconds;
  }
  const tier = getRecipeWorkbenchTier(recipe);
  return tier === 3 ? 6.5 : tier === 2 ? 4.2 : 2.6;
}

/**
 * Counts only NON-EQUIPPED available items so equipped weapons/armor/tools can never be consumed as materials.
 */
export function getAvailableMaterialCount(
  inventory: InventoryItemInstance[],
  itemCode: string
): number {
  return inventory
    .filter((i) => i.itemCode === itemCode && !i.isEquipped && i.quantity > 0)
    .reduce((sum, i) => sum + i.quantity, 0);
}

export function checkCanQueueRecipe(params: {
  recipe: CraftingRecipeDefinition;
  inventory: InventoryItemInstance[];
  workbench: CraftingWorkbenchState;
  generatorPowered?: boolean;
}): { ok: boolean; reason?: string; missing: { itemCode: string; have: number; need: number }[] } {
  const { recipe, inventory, workbench, generatorPowered = true } = params;
  const reqTier = getRecipeWorkbenchTier(recipe);
  const tierSpec = WORKBENCH_TIERS[workbench.tier];

  if (workbench.tier < reqTier) {
    return {
      ok: false,
      reason: `Butuh ${WORKBENCH_TIERS[reqTier].name} (Tier ${reqTier})`,
      missing: [],
    };
  }
  if (recipe.requiresGeneratorPower && !generatorPowered) {
    return {
      ok: false,
      reason: 'Membutuhkan listrik Generator Markas aktif',
      missing: [],
    };
  }
  if (recipe.requiresBlueprint) {
    const bpId = recipe.blueprintId || recipe.code;
    const hasBpItem = inventory.some(
      (i) => i.itemCode === 'blueprint_senjata_militer' && i.quantity > 0
    );
    if (!workbench.unlockedBlueprints.includes(bpId) && !hasBpItem) {
      return {
        ok: false,
        reason: 'Blueprint belum terbuka (kalahkan Boss atau jarah Zona Militer)',
        missing: [],
      };
    }
  }
  if (workbench.queue.length >= tierSpec.maxQueueLength) {
    return {
      ok: false,
      reason: `Antrean crafting penuh (${tierSpec.maxQueueLength}/${tierSpec.maxQueueLength})`,
      missing: [],
    };
  }

  const missing: { itemCode: string; have: number; need: number }[] = [];
  for (const ing of recipe.ingredients) {
    const have = getAvailableMaterialCount(inventory, ing.itemCode);
    if (have < ing.quantity) {
      missing.push({ itemCode: ing.itemCode, have, need: ing.quantity });
    }
  }

  if (missing.length > 0) {
    return {
      ok: false,
      reason: 'Material tidak mencukupi',
      missing,
    };
  }

  return { ok: true, missing: [] };
}

/**
 * Deducts ONLY non-equipped materials safely (atomic, anti-duplication) and pushes job to crafting queue.
 */
export function enqueueCraftRecipe(params: {
  recipe: CraftingRecipeDefinition;
  inventory: InventoryItemInstance[];
  workbench: CraftingWorkbenchState;
  skills: CharacterSkills;
  generatorPowered?: boolean;
  crafterNpcCount?: number;
}): {
  ok: boolean;
  message: string;
  updatedInventory: InventoryItemInstance[];
  updatedWorkbench: CraftingWorkbenchState;
  queuedItem?: CraftingQueueItem;
} {
  const { recipe, inventory, workbench, skills, generatorPowered = true, crafterNpcCount = 0 } = params;
  const check = checkCanQueueRecipe({ recipe, inventory, workbench, generatorPowered });
  if (!check.ok) {
    return {
      ok: false,
      message: check.reason || 'Tidak bisa memulai crafting.',
      updatedInventory: inventory,
      updatedWorkbench: workbench,
    };
  }

  // Clone and deduct strictly from non-equipped stacks
  const updatedInv = inventory.map((slot) => ({ ...slot }));
  for (const ing of recipe.ingredients) {
    let remaining = ing.quantity;
    for (const slot of updatedInv) {
      if (slot.itemCode === ing.itemCode && !slot.isEquipped && slot.quantity > 0 && remaining > 0) {
        const take = Math.min(slot.quantity, remaining);
        slot.quantity -= take;
        remaining -= take;
      }
    }
    if (remaining > 0) {
      // Defensive rollback safeguard (should never happen because checkCanQueueRecipe validated)
      return {
        ok: false,
        message: 'Material tidak mencukupi (item terpasang tidak bisa dipakai).',
        updatedInventory: inventory,
        updatedWorkbench: workbench,
      };
    }
  }

  const cleanedInventory = updatedInv.filter((s) => s.quantity > 0);
  const tierSpec = WORKBENCH_TIERS[workbench.tier];
  const skillLv = Math.max(1, skills[recipe.requiredSkill] || 1);
  const npcBoost = 1 + Math.min(2, crafterNpcCount) * 0.22;
  const speedFactor = tierSpec.craftSpeedMult * (1 + (skillLv - 1) * 0.06) * npcBoost;
  const baseDur = getRecipeCraftDurationSeconds(recipe);
  const totalSeconds = Math.max(0.9, Math.round((baseDur / speedFactor) * 10) / 10);

  // Determine Food Quality for Cooking recipes
  let foodQuality: 'Standar' | 'Lezat' | 'Prima' | undefined;
  if (getRecipeCraftingCategory(recipe) === 'Food & Cooking') {
    const cookLv = skills.Cooking || 1;
    foodQuality = cookLv >= 5 ? 'Prima' : cookLv >= 3 ? 'Lezat' : 'Standar';
  }

  const queuedItem: CraftingQueueItem = {
    id: `cq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    recipeCode: recipe.code,
    name: INDONESIAN_ITEMS[recipe.resultItemCode]?.name || recipe.name,
    resultItemCode: recipe.resultItemCode,
    resultQuantity: recipe.resultQuantity,
    totalSeconds,
    elapsedSeconds: 0,
    consumedIngredients: recipe.ingredients.map((i) => ({ ...i })),
    foodQuality,
    xpGain: recipe.xpGain,
    requiredSkill: recipe.requiredSkill,
  };

  const nextBpList =
    recipe.requiresBlueprint && recipe.blueprintId && !workbench.unlockedBlueprints.includes(recipe.blueprintId)
      ? [...workbench.unlockedBlueprints, recipe.blueprintId]
      : workbench.unlockedBlueprints;

  return {
    ok: true,
    message: `Memulai crafting ${queuedItem.name} (${totalSeconds.toFixed(1)}d)`,
    updatedInventory: cleanedInventory,
    updatedWorkbench: {
      ...workbench,
      unlockedBlueprints: nextBpList,
      queue: [...workbench.queue, queuedItem],
    },
    queuedItem,
  };
}

/**
 * Cancels a queued craft job and refunds exact consumed materials cleanly into inventory.
 */
export function cancelCraftQueueItem(params: {
  queueItemId: string;
  inventory: InventoryItemInstance[];
  workbench: CraftingWorkbenchState;
}): {
  ok: boolean;
  message: string;
  updatedInventory: InventoryItemInstance[];
  updatedWorkbench: CraftingWorkbenchState;
} {
  const target = params.workbench.queue.find((q) => q.id === params.queueItemId);
  if (!target) {
    return {
      ok: false,
      message: 'Antrean tidak ditemukan.',
      updatedInventory: params.inventory,
      updatedWorkbench: params.workbench,
    };
  }

  let nextInv = params.inventory.map((i) => ({ ...i }));
  for (const ing of target.consumedIngredients) {
    nextInv = addCraftedStackToList(nextInv, ing.itemCode, ing.quantity);
  }

  return {
    ok: true,
    message: `Crafting ${target.name} dibatalkan · bahan dikembalikan.`,
    updatedInventory: nextInv,
    updatedWorkbench: {
      ...params.workbench,
      queue: params.workbench.queue.filter((q) => q.id !== params.queueItemId),
    },
  };
}

function addCraftedStackToList(
  list: InventoryItemInstance[],
  itemCode: string,
  quantity: number,
  foodQuality?: 'Standar' | 'Lezat' | 'Prima'
): InventoryItemInstance[] {
  const def = INDONESIAN_ITEMS[itemCode];
  const stackLimit = def?.stackLimit || 20;
  const maxDur = def?.maxDurability || 100;
  const next = list.map((s) => ({ ...s }));
  let remaining = quantity;

  for (const slot of next) {
    if (
      slot.itemCode === itemCode &&
      !slot.isEquipped &&
      slot.foodQuality === foodQuality &&
      slot.quantity < stackLimit &&
      remaining > 0
    ) {
      const space = stackLimit - slot.quantity;
      const add = Math.min(space, remaining);
      slot.quantity += add;
      remaining -= add;
    }
  }

  while (remaining > 0) {
    const chunk = Math.min(stackLimit, remaining);
    next.push({
      id: `craft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      itemCode,
      quantity: chunk,
      slotIndex: next.length,
      durability: maxDur,
      maxDurability: maxDur,
      isEquipped: false,
      freshness: def?.spoilHours ? 100 : undefined,
      foodQuality,
      ammoLoaded: def?.weaponStats?.ammoCapacity ? 0 : undefined,
    });
    remaining -= chunk;
  }

  return next;
}

/**
 * Advances the active head item of the crafting queue.
 * Delivers finished output to player inventory, OR safely to workbench outputStorage if inventory is full!
 */
export function stepCraftingQueue(params: {
  workbench: CraftingWorkbenchState;
  inventory: InventoryItemInstance[];
  dt: number;
  maxCarryWeightKg: number;
  generatorPowered?: boolean;
  crafterNpcCount?: number;
}): {
  updatedWorkbench: CraftingWorkbenchState;
  updatedInventory: InventoryItemInstance[];
  completedItems: Array<{
    recipeCode: string;
    itemCode: string;
    name: string;
    quantity: number;
    storedInOutputBuffer: boolean;
    xpGain: number;
    requiredSkill: keyof CharacterSkills;
  }>;
} {
  const { workbench, inventory, dt, maxCarryWeightKg, generatorPowered = true, crafterNpcCount = 0 } = params;
  if (workbench.queue.length === 0 || dt <= 0) {
    return {
      updatedWorkbench: workbench,
      updatedInventory: inventory,
      completedItems: [],
    };
  }

  const powerBonus = workbench.tier === 3 && generatorPowered ? 1.25 : 1.0;
  const npcMult = 1 + Math.min(2, crafterNpcCount) * 0.18;
  const effectiveDt = dt * powerBonus * npcMult;

  const nextQueue = workbench.queue.map((q) => ({ ...q }));
  let nextInv = inventory.map((i) => ({ ...i }));
  let nextOutput = workbench.outputStorage.map((i) => ({ ...i }));
  let totalCrafted = workbench.totalCrafted;
  const completedItems: Array<{
    recipeCode: string;
    itemCode: string;
    name: string;
    quantity: number;
    storedInOutputBuffer: boolean;
    xpGain: number;
    requiredSkill: keyof CharacterSkills;
  }> = [];

  let budget = effectiveDt;
  while (nextQueue.length > 0 && budget > 0) {
    const head = nextQueue[0];
    const needed = Math.max(0, head.totalSeconds - head.elapsedSeconds);
    if (budget >= needed) {
      budget -= needed;
      nextQueue.shift();
      totalCrafted += 1;

      const def = INDONESIAN_ITEMS[head.resultItemCode];
      const itemWeight = (def?.weight || 0.4) * head.resultQuantity;
      const curWeight = calculateItemListWeight(nextInv);
      const fitsInInventory = curWeight + itemWeight <= maxCarryWeightKg && nextInv.length < 48;

      if (fitsInInventory) {
        nextInv = addCraftedStackToList(nextInv, head.resultItemCode, head.resultQuantity, head.foodQuality);
      } else {
        nextOutput = addCraftedStackToList(
          nextOutput,
          head.resultItemCode,
          head.resultQuantity,
          head.foodQuality
        );
      }

      completedItems.push({
        recipeCode: head.recipeCode,
        itemCode: head.resultItemCode,
        name: head.name,
        quantity: head.resultQuantity,
        storedInOutputBuffer: !fitsInInventory,
        xpGain: head.xpGain,
        requiredSkill: head.requiredSkill,
      });
    } else {
      head.elapsedSeconds = Math.min(head.totalSeconds, head.elapsedSeconds + budget);
      budget = 0;
    }
  }

  return {
    updatedWorkbench: {
      ...workbench,
      queue: nextQueue,
      outputStorage: nextOutput,
      totalCrafted,
    },
    updatedInventory: nextInv,
    completedItems,
  };
}

/**
 * Claims an item from the Workbench Output Storage into player inventory (prevents item loss & duplication).
 */
export function claimCraftingOutputItem(params: {
  outputItemId: string;
  workbench: CraftingWorkbenchState;
  inventory: InventoryItemInstance[];
  maxCarryWeightKg: number;
}): {
  ok: boolean;
  message: string;
  updatedWorkbench: CraftingWorkbenchState;
  updatedInventory: InventoryItemInstance[];
} {
  const slot = params.workbench.outputStorage.find((i) => i.id === params.outputItemId);
  if (!slot) {
    return {
      ok: false,
      message: 'Item output tidak ditemukan.',
      updatedWorkbench: params.workbench,
      updatedInventory: params.inventory,
    };
  }
  const def = INDONESIAN_ITEMS[slot.itemCode];
  const itemWeight = (def?.weight || 0.4) * slot.quantity;
  if (calculateItemListWeight(params.inventory) + itemWeight > params.maxCarryWeightKg) {
    return {
      ok: false,
      message: 'Tas masih penuh — kosongkan beberapa slot dulu.',
      updatedWorkbench: params.workbench,
      updatedInventory: params.inventory,
    };
  }

  const nextInv = addCraftedStackToList(
    params.inventory,
    slot.itemCode,
    slot.quantity,
    slot.foodQuality
  );
  return {
    ok: true,
    message: `Mengambil ${def?.name || slot.itemCode} x${slot.quantity} dari Output Workbench.`,
    updatedWorkbench: {
      ...params.workbench,
      outputStorage: params.workbench.outputStorage.filter((i) => i.id !== params.outputItemId),
    },
    updatedInventory: nextInv,
  };
}

/**
 * Upgrades the Base Crafting Workbench from Tier 1 (Basic) -> Tier 2 (Advanced) -> Tier 3 (Industrial).
 */
export function upgradeCraftingWorkbenchTier(params: {
  workbench: CraftingWorkbenchState;
  inventory: InventoryItemInstance[];
}): {
  ok: boolean;
  message: string;
  updatedWorkbench: CraftingWorkbenchState;
  updatedInventory: InventoryItemInstance[];
} {
  if (params.workbench.tier >= 3) {
    return {
      ok: false,
      message: 'Workbench sudah mencapai tingkat maksimal (Industrial Workbench).',
      updatedWorkbench: params.workbench,
      updatedInventory: params.inventory,
    };
  }
  const nextTier = (params.workbench.tier + 1) as WorkbenchTier;
  const spec = WORKBENCH_TIERS[nextTier];

  for (const cost of spec.upgradeCost) {
    if (getAvailableMaterialCount(params.inventory, cost.itemCode) < cost.quantity) {
      const matName = INDONESIAN_ITEMS[cost.itemCode]?.name || cost.itemCode;
      return {
        ok: false,
        message: `Bahan upgrade kurang: butuh ${cost.quantity}x ${matName}.`,
        updatedWorkbench: params.workbench,
        updatedInventory: params.inventory,
      };
    }
  }

  const nextInv = params.inventory.map((i) => ({ ...i }));
  for (const cost of spec.upgradeCost) {
    let rem = cost.quantity;
    for (const slot of nextInv) {
      if (slot.itemCode === cost.itemCode && !slot.isEquipped && slot.quantity > 0 && rem > 0) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
      }
    }
  }

  return {
    ok: true,
    message: `Workbench diupgrade menjadi ${spec.name} (Tier ${nextTier})!`,
    updatedWorkbench: {
      ...params.workbench,
      tier: nextTier,
    },
    updatedInventory: nextInv.filter((i) => i.quantity > 0),
  };
}

/**
 * Repairs an item (Weapon or Armor) using a Repair Kit (`kit_perbaikan`).
 */
export function repairInventoryItemWithKit(params: {
  targetItemId: string;
  inventory: InventoryItemInstance[];
  mechanicsSkill?: number;
}): {
  ok: boolean;
  message: string;
  updatedInventory: InventoryItemInstance[];
} {
  const target = params.inventory.find((i) => i.id === params.targetItemId);
  if (!target) {
    return { ok: false, message: 'Item tidak ditemukan.', updatedInventory: params.inventory };
  }
  const def = INDONESIAN_ITEMS[target.itemCode];
  const maxDur = target.maxDurability || def?.maxDurability || 100;
  if (target.durability >= maxDur) {
    return { ok: false, message: 'Kondisi item sudah 100%.', updatedInventory: params.inventory };
  }

  const kitSlot = params.inventory.find(
    (i) => i.itemCode === 'kit_perbaikan' && !i.isEquipped && i.quantity > 0
  );
  if (!kitSlot) {
    return {
      ok: false,
      message: 'Butuh Repair Kit (kit_perbaikan) untuk memperbaiki gear.',
      updatedInventory: params.inventory,
    };
  }

  const repairGain = Math.round(maxDur * (0.55 + Math.min(0.45, ((params.mechanicsSkill || 1) - 1) * 0.08)));
  const updatedInventory = params.inventory
    .map((item) => {
      if (item.id === kitSlot.id) return { ...item, quantity: item.quantity - 1 };
      if (item.id === target.id) {
        return { ...item, durability: Math.min(maxDur, item.durability + repairGain), maxDurability: maxDur };
      }
      return item;
    })
    .filter((i) => i.quantity > 0);

  return {
    ok: true,
    message: `${def?.name || target.itemCode} diperbaiki (+${repairGain} durability).`,
    updatedInventory,
  };
}

export function getCraftingRecipeByCode(code: string): CraftingRecipeDefinition | undefined {
  return CRAFTING_RECIPES.find((r) => r.code === code);
}
