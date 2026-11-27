import { INDONESIAN_ITEMS } from './itemsData';
import { calculateItemListWeight } from './tradingStorage';
import {
  DeathDropMarker,
  GameDifficulty,
  InventoryItemInstance,
  PlayerVitalLifecycle,
  WorldBuilding,
} from './types';

export interface DifficultyConfig {
  difficulty: GameDifficulty;
  label: string;
  shortDesc: string;
  dropRatio: number; // Fraction of inventory slots/items dropped on death
  currencyDropRatio: number;
  respawnHealth: number;
  bleedoutSeconds: number;
  zombieDamageMultiplier: number;
  spPermadeath: boolean;
}

export const DIFFICULTY_CONFIGS: Record<GameDifficulty, DifficultyConfig> = {
  Survival: {
    difficulty: 'Survival',
    label: 'Survival',
    shortDesc: '30% drop, Base respawn, 45s revive',
    dropRatio: 0.3,
    currencyDropRatio: 0.15,
    respawnHealth: 75,
    bleedoutSeconds: 45,
    zombieDamageMultiplier: 0.85,
    spPermadeath: false,
  },
  Normal: {
    difficulty: 'Normal',
    label: 'Normal',
    shortDesc: '60% drop, Base respawn, 30s revive',
    dropRatio: 0.6,
    currencyDropRatio: 0.35,
    respawnHealth: 60,
    bleedoutSeconds: 30,
    zombieDamageMultiplier: 1.0,
    spPermadeath: false,
  },
  Hardcore: {
    difficulty: 'Hardcore',
    label: 'Hardcore',
    shortDesc: '100% drop, SP Permadeath, 15s revive',
    dropRatio: 1.0,
    currencyDropRatio: 1.0,
    respawnHealth: 40,
    bleedoutSeconds: 15,
    zombieDamageMultiplier: 1.35,
    spPermadeath: true,
  },
};

export function createInitialVitalLifecycle(difficulty: GameDifficulty = 'Normal'): PlayerVitalLifecycle {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  return {
    status: 'alive',
    bleedoutSeconds: 0,
    maxBleedoutSeconds: cfg.bleedoutSeconds,
    reviveProgress: 0,
    reviverName: null,
    deathCount: 0,
    permadeathTriggered: false,
  };
}

export function splitInventoryOnDeath(
  inventory: InventoryItemInstance[],
  currency: number,
  difficulty: GameDifficulty
): {
  keptInventory: InventoryItemInstance[];
  droppedItems: InventoryItemInstance[];
  keptCurrency: number;
  droppedCurrency: number;
} {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const droppedCurrency = Math.floor(currency * cfg.currencyDropRatio);
  const keptCurrency = Math.max(0, currency - droppedCurrency);

  if (cfg.dropRatio >= 1.0) {
    return {
      keptInventory: [],
      droppedItems: inventory.map((i) => ({ ...i, isEquipped: false })),
      keptCurrency: 0,
      droppedCurrency: currency,
    };
  }

  // Keep equipped primary weapon/armor in Survival/Normal; drop proportion of remaining items
  const keptInventory: InventoryItemInstance[] = [];
  const droppedItems: InventoryItemInstance[] = [];

  const nonEquipped = inventory.filter((i) => !i.isEquipped);
  const equipped = inventory.filter((i) => i.isEquipped);

  // Equipped items stay on Survival; on Normal non-weapon equipped or extra items may drop only if nonEquipped empty
  keptInventory.push(...equipped.map((i) => ({ ...i })));

  const targetDropSlots = Math.ceil(nonEquipped.length * cfg.dropRatio);
  nonEquipped.forEach((slot, idx) => {
    if (idx < targetDropSlots) {
      droppedItems.push({ ...slot, isEquipped: false });
    } else {
      keptInventory.push({ ...slot });
    }
  });

  return { keptInventory, droppedItems, keptCurrency, droppedCurrency };
}

export function triggerPlayerDownOrDeath(params: {
  isMultiplayerWithAliveTeammate: boolean;
  difficulty: GameDifficulty;
  lifecycle: PlayerVitalLifecycle;
  inventory: InventoryItemInstance[];
  currency: number;
  playerX: number;
  playerZ: number;
  ownerName: string;
}): {
  updatedLifecycle: PlayerVitalLifecycle;
  updatedInventory: InventoryItemInstance[];
  updatedCurrency: number;
  createdDeathBag: DeathDropMarker | null;
  enteredDownedState: boolean;
  isPermadeath: boolean;
} {
  const cfg = DIFFICULTY_CONFIGS[params.difficulty];

  // Multiplayer with living teammate -> Downed state (can be revived before bleedout hits 0)
  if (params.isMultiplayerWithAliveTeammate && params.lifecycle.status === 'alive') {
    return {
      updatedLifecycle: {
        ...params.lifecycle,
        status: 'downed',
        bleedoutSeconds: cfg.bleedoutSeconds,
        maxBleedoutSeconds: cfg.bleedoutSeconds,
        reviveProgress: 0,
        reviverName: null,
      },
      updatedInventory: params.inventory,
      updatedCurrency: params.currency,
      createdDeathBag: null,
      enteredDownedState: true,
      isPermadeath: false,
    };
  }

  // True death (Single Player or Multiplayer bleedout expired)
  const split = splitInventoryOnDeath(params.inventory, params.currency, params.difficulty);
  const bag: DeathDropMarker | null =
    split.droppedItems.length > 0 || split.droppedCurrency > 0
      ? {
          id: `death_bag_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          ownerName: params.ownerName,
          x: Math.round(params.playerX * 10) / 10,
          z: Math.round(params.playerZ * 10) / 10,
          items: split.droppedItems,
          currencyDropped: split.droppedCurrency,
          difficulty: params.difficulty,
          createdAt: Date.now(),
        }
      : null;

  const isPermadeath = !params.isMultiplayerWithAliveTeammate && cfg.spPermadeath;

  return {
    updatedLifecycle: {
      ...params.lifecycle,
      status: 'dead',
      bleedoutSeconds: 0,
      reviveProgress: 0,
      reviverName: null,
      deathCount: params.lifecycle.deathCount + 1,
      permadeathTriggered: isPermadeath,
    },
    updatedInventory: split.keptInventory,
    updatedCurrency: split.keptCurrency,
    createdDeathBag: bag,
    enteredDownedState: false,
    isPermadeath,
  };
}

export function stepDownedBleedout(
  lifecycle: PlayerVitalLifecycle,
  dt: number,
  isBeingRevived = false,
  reviverIsMedic = false,
  reviverName: string | null = null
): {
  updatedLifecycle: PlayerVitalLifecycle;
  bledOut: boolean;
  reviveCompleted: boolean;
} {
  if (lifecycle.status !== 'downed') {
    return { updatedLifecycle: lifecycle, bledOut: false, reviveCompleted: false };
  }

  const next = { ...lifecycle };
  if (isBeingRevived) {
    const rate = reviverIsMedic ? 42 : 26; // ~2.4s medic, ~3.8s normal
    next.reviveProgress = Math.min(100, next.reviveProgress + dt * rate);
    next.reviverName = reviverName;
    if (next.reviveProgress >= 100) {
      next.status = 'alive';
      next.bleedoutSeconds = 0;
      next.reviveProgress = 0;
      next.reviverName = null;
      return { updatedLifecycle: next, bledOut: false, reviveCompleted: true };
    }
    return { updatedLifecycle: next, bledOut: false, reviveCompleted: false };
  }

  next.reviverName = null;
  next.reviveProgress = Math.max(0, next.reviveProgress - dt * 15);
  next.bleedoutSeconds = Math.max(0, next.bleedoutSeconds - dt);
  return {
    updatedLifecycle: next,
    bledOut: next.bleedoutSeconds <= 0,
    reviveCompleted: false,
  };
}

export function recoverDeathDropBag(
  marker: DeathDropMarker,
  inventory: InventoryItemInstance[],
  currency: number,
  playerMaxWeightKg: number
): {
  recoveredCount: number;
  recoveredCurrency: number;
  updatedInventory: InventoryItemInstance[];
  updatedCurrency: number;
  remainingMarker: DeathDropMarker | null;
  message: string;
} {
  const nextInv = inventory.map((i) => ({ ...i }));
  const remainingItems: InventoryItemInstance[] = [];
  let recoveredCount = 0;
  let currentWeight = calculateItemListWeight(nextInv);

  for (const dropped of marker.items) {
    const def = INDONESIAN_ITEMS[dropped.itemCode];
    const itemWeight = (def?.weight ?? 0.5) * dropped.quantity;
    if (currentWeight + itemWeight <= playerMaxWeightKg) {
      const existing = nextInv.find(
        (s) => s.itemCode === dropped.itemCode && !s.isEquipped && s.quantity + dropped.quantity <= (def?.stackLimit ?? 10)
      );
      if (existing) {
        existing.quantity += dropped.quantity;
      } else {
        nextInv.push({ ...dropped, slotIndex: nextInv.length });
      }
      currentWeight += itemWeight;
      recoveredCount += dropped.quantity;
    } else {
      remainingItems.push({ ...dropped });
    }
  }

  const recoveredCurrency = marker.currencyDropped;
  const remainingMarker: DeathDropMarker | null =
    remainingItems.length > 0
      ? { ...marker, items: remainingItems, currencyDropped: 0 }
      : null;

  return {
    recoveredCount,
    recoveredCurrency,
    updatedInventory: nextInv,
    updatedCurrency: currency + recoveredCurrency,
    remainingMarker,
    message:
      remainingMarker === null
        ? `Recovered Bag (+${recoveredCount} items${recoveredCurrency > 0 ? `, +${recoveredCurrency} KPN` : ''})`
        : `Partial Recovery (${remainingItems.length} left — Inventory Full)`,
  };
}

export function getBaseRespawnPosition(mainBase?: WorldBuilding): { x: number; z: number } {
  if (!mainBase) return { x: -14, z: -6.8 };
  return {
    x: mainBase.doorX,
    z: mainBase.doorZ + 1.2,
  };
}
