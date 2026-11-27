import {
  ActiveFoodBuff,
  BaseGeneratorState,
  CharacterAttributes,
  FarmingPlotState,
  InventoryItemInstance,
  WeatherType,
  ZombieInstance,
} from './types';
import { addMaterialToInventory } from './rules';

export const GENERATOR_POS = { x: -13.5, z: -13.2 };
export const BASE_BED_POS = { x: -14.8, z: -10.4 };

export function createInitialGeneratorState(): BaseGeneratorState {
  return {
    x: GENERATOR_POS.x,
    z: GENERATOR_POS.z,
    fuel: 65,
    condition: 100,
    isRunning: true,
    powerRadius: 19,
  };
}

export function stepBaseGenerator(
  gen: BaseGeneratorState,
  dt: number,
  fuelBurnMult = 1.0
): { next: BaseGeneratorState; ranOutOfFuel: boolean; needsMaintenance?: boolean } {
  const curCond = gen.condition ?? 100;
  if (!gen.isRunning) return { next: { ...gen, condition: curCond }, ranOutOfFuel: false };
  // ~0.18% fuel per second (~9 minutes per full tank; even longer with generator_tech perk)
  const burn = 0.18 * fuelBurnMult * dt;
  const nextFuel = Math.max(0, gen.fuel - burn);
  // Gentle mechanical wear (~0.025% / sec) so generator maintenance matters over multi-day play
  const nextCond = Math.max(0, curCond - 0.025 * dt);
  if (nextFuel <= 0 || nextCond <= 5) {
    return {
      next: { ...gen, fuel: nextFuel, condition: nextCond, isRunning: false },
      ranOutOfFuel: nextFuel <= 0,
      needsMaintenance: nextCond <= 5,
    };
  }
  return {
    next: { ...gen, fuel: nextFuel, condition: nextCond },
    ranOutOfFuel: false,
    needsMaintenance: false,
  };
}

export function repairGeneratorFromInventory(
  gen: BaseGeneratorState,
  inventory: InventoryItemInstance[]
): {
  ok: boolean;
  reason?: string;
  nextGenerator: BaseGeneratorState;
  nextInventory: InventoryItemInstance[];
} {
  const curCond = gen.condition ?? 100;
  if (curCond >= 99) {
    return {
      ok: false,
      reason: 'Kondisi Generator sudah 100%.',
      nextGenerator: gen,
      nextInventory: inventory,
    };
  }
  const idx = inventory.findIndex(
    (i) =>
      !i.isEquipped &&
      (i.itemCode === 'kit_perbaikan' || i.itemCode === 'komponen_elektronik' || i.itemCode === 'besi_logam') &&
      i.quantity > 0
  );
  if (idx < 0) {
    return {
      ok: false,
      reason: 'Butuh Repair Kit, Komponen Elektronik, atau Besi untuk servis Generator.',
      nextGenerator: gen,
      nextInventory: inventory,
    };
  }
  const gain = inventory[idx].itemCode === 'kit_perbaikan' ? 65 : 40;
  const nextInventory = inventory
    .map((item, i) => (i === idx ? { ...item, quantity: item.quantity - 1 } : item))
    .filter((item) => item.quantity > 0);
  return {
    ok: true,
    nextGenerator: {
      ...gen,
      condition: Math.min(100, Math.round(curCond + gain)),
      isRunning: gen.fuel > 0 ? true : gen.isRunning,
    },
    nextInventory,
  };
}

/**
 * Purifies Dirty Water (`air_kotor`) into Clean Water (`air_mineral`) at a Water Purifier or with a Water Filter.
 */
export function purifyDirtyWaterFromInventory(
  inventory: InventoryItemInstance[],
  nearPurifierStructure: boolean
): {
  ok: boolean;
  message: string;
  nextInventory: InventoryItemInstance[];
} {
  const dirtyIdx = inventory.findIndex((i) => i.itemCode === 'air_kotor' && i.quantity > 0);
  if (dirtyIdx < 0) {
    return {
      ok: false,
      message: 'Tidak ada Air Kotor untuk dijernihkan (kumpulkan dari Rain Collector / Sungai).',
      nextInventory: inventory,
    };
  }
  const hasFilter = inventory.some((i) => i.itemCode === 'filter_air' && i.quantity > 0);
  if (!nearPurifierStructure && !hasFilter) {
    return {
      ok: false,
      message: 'Butuh Water Purifier di markas atau Water Filter di tas untuk menjernihkan air.',
      nextInventory: inventory,
    };
  }
  const batch = Math.min(2, inventory[dirtyIdx].quantity);
  const reduced = inventory
    .map((item, i) => (i === dirtyIdx ? { ...item, quantity: item.quantity - batch } : item))
    .filter((item) => item.quantity > 0);
  const nextInventory = addMaterialToInventory(reduced, 'air_mineral', batch);
  return {
    ok: true,
    message: `Air dijernihkan! +${batch} Air Mineral Steril siap minum.`,
    nextInventory,
  };
}

export function refuelGeneratorFromInventory(
  gen: BaseGeneratorState,
  inventory: InventoryItemInstance[]
): {
  ok: boolean;
  reason?: string;
  nextGenerator: BaseGeneratorState;
  nextInventory: InventoryItemInstance[];
} {
  if (gen.fuel >= 99) {
    return {
      ok: false,
      reason: 'Tangki generator sudah penuh.',
      nextGenerator: gen,
      nextInventory: inventory,
    };
  }
  const idx = inventory.findIndex((i) => i.itemCode === 'jeriken_bensin' && i.quantity > 0);
  if (idx < 0) {
    return {
      ok: false,
      reason: 'Butuh Jeriken Bensin untuk mengisi generator.',
      nextGenerator: gen,
      nextInventory: inventory,
    };
  }

  const nextInventory = inventory
    .map((item, i) => (i === idx ? { ...item, quantity: item.quantity - 1 } : item))
    .filter((item) => item.quantity > 0);

  return {
    ok: true,
    nextGenerator: {
      ...gen,
      fuel: Math.min(100, gen.fuel + 45),
      isRunning: true,
    },
    nextInventory,
  };
}

// ============================================================================
// SLEEP / REST AT MARKAS BED (FAST-FORWARD NIGHT & RECOVER FATIGUE)
// ============================================================================
export function canSleepAtBase(params: {
  playerX: number;
  playerZ: number;
  zombies: ZombieInstance[];
}): { ok: boolean; reason?: string } {
  const distToBase = Math.hypot(params.playerX - BASE_BED_POS.x, params.playerZ - BASE_BED_POS.z);
  if (distToBase > 11.5) {
    return { ok: false, reason: 'Dekati kasur di Markas Utama untuk tidur.' };
  }
  const nearbyThreat = params.zombies.some(
    (z) => z.state !== 'Dead' && z.health > 0 && Math.hypot(z.x - params.playerX, z.z - params.playerZ) <= 9.0
  );
  if (nearbyThreat) {
    return { ok: false, reason: 'Tidak bisa tidur — ada zombie terlalu dekat dengan Markas!' };
  }
  return { ok: true };
}

export function executeSleepAtBase(params: {
  timeOfDay: number;
  dayCount: number;
  attributes: CharacterAttributes;
  farmingPlots: FarmingPlotState[];
  cropGrowthMult?: number;
}): {
  timeOfDay: number;
  dayCount: number;
  attributes: CharacterAttributes;
  farmingPlots: FarmingPlotState[];
  dayAdvanced: boolean;
} {
  // Always wake up refreshed at 06:30 next morning if afternoon/night, or +6h nap if morning
  const isNightOrEvening = params.timeOfDay >= 16 || params.timeOfDay < 5.5;
  const dayAdvanced = params.timeOfDay >= 16;
  const nextDay = dayAdvanced ? params.dayCount + 1 : params.dayCount;
  const nextTime = isNightOrEvening ? 6.5 : Math.min(18, params.timeOfDay + 5.5);

  const nextAttributes: CharacterAttributes = {
    ...params.attributes,
    health: Math.min(100, params.attributes.health + 38),
    stamina: 100,
    fatigue: 0,
    stress: Math.max(0, params.attributes.stress - 35),
    hunger: Math.max(10, params.attributes.hunger - 14),
    thirst: Math.max(10, params.attributes.thirst - 14),
  };

  // Sleeping advances planted crops significantly
  const growthBoost = 38 * (params.cropGrowthMult || 1.0);
  const nextPlots = params.farmingPlots.map((p) => {
    if (p.stage === 0) return p;
    const waterFactor = p.waterLevel > 15 ? 1.0 : 0.45;
    const progress = Math.min(100, p.growthProgress + growthBoost * waterFactor);
    const stage = progress >= 100 ? 4 : progress >= 65 ? 3 : progress >= 30 ? 2 : 1;
    return {
      ...p,
      growthProgress: progress,
      stage,
      waterLevel: Math.max(0, p.waterLevel - 22),
    };
  });

  return {
    timeOfDay: nextTime,
    dayCount: nextDay,
    attributes: nextAttributes,
    farmingPlots: nextPlots,
    dayAdvanced,
  };
}

// ============================================================================
// INTERACTIVE BASE FARMING PLOTS
// ============================================================================
export function createInitialBaseFarmingPlots(): FarmingPlotState[] {
  return [
    {
      id: 'farm_plot_1',
      cropType: 'Kangkung',
      x: -17.5,
      z: -5.0,
      stage: 3,
      growthProgress: 74,
      waterLevel: 65,
      health: 100,
    },
    {
      id: 'farm_plot_2',
      cropType: 'Cabai',
      x: -15.5,
      z: -5.0,
      stage: 2,
      growthProgress: 38,
      waterLevel: 42,
      health: 100,
    },
    {
      id: 'farm_plot_3',
      cropType: 'Jagung',
      x: -13.5,
      z: -5.0,
      stage: 0,
      growthProgress: 0,
      waterLevel: 30,
      health: 100,
    },
    {
      id: 'farm_plot_4',
      cropType: 'Tomat',
      x: -11.5,
      z: -5.0,
      stage: 0,
      growthProgress: 0,
      waterLevel: 30,
      health: 100,
    },
  ];
}

export function stepFarmingPlots(
  plots: FarmingPlotState[],
  dt: number,
  weather: WeatherType,
  cropGrowthMult = 1.0
): FarmingPlotState[] {
  const isRaining = weather === 'Hujan' || weather === 'Badai';
  return plots.map((plot) => {
    if (plot.stage === 0) {
      return isRaining ? { ...plot, waterLevel: Math.min(100, plot.waterLevel + dt * 6) } : plot;
    }
    const nextWater = isRaining
      ? Math.min(100, plot.waterLevel + dt * 7)
      : Math.max(0, plot.waterLevel - dt * 0.45);
    const waterBoost = nextWater >= 40 ? 1.85 : nextWater > 0 ? 1.0 : 0.3;
    // Reaches 100% in ~55s when watered
    const nextProgress = Math.min(100, plot.growthProgress + dt * 1.0 * waterBoost * cropGrowthMult);
    const nextStage =
      nextProgress >= 100 ? 4 : nextProgress >= 65 ? 3 : nextProgress >= 30 ? 2 : 1;
    return {
      ...plot,
      waterLevel: nextWater,
      growthProgress: nextProgress,
      stage: nextStage,
    };
  });
}

export function interactWithFarmingPlot(params: {
  plot: FarmingPlotState;
  inventory: InventoryItemInstance[];
  cropYieldBonus?: number;
}): {
  action: 'planted' | 'watered' | 'harvested' | 'noop';
  message: string;
  xpGain: number;
  yieldQty: number;
  nextPlot: FarmingPlotState;
  nextInventory: InventoryItemInstance[];
} {
  const { plot, inventory, cropYieldBonus = 0 } = params;

  // Harvest ready crop
  if (plot.stage >= 4 || plot.growthProgress >= 100) {
    const qty = 2 + cropYieldBonus;
    const nextInventory = addMaterialToInventory(inventory, 'hasil_panen_segar', qty);
    return {
      action: 'harvested',
      message: `Panen ${plot.cropType}! +${qty} Hasil Panen Segar`,
      xpGain: 22,
      yieldQty: qty,
      nextPlot: {
        ...plot,
        stage: 0,
        growthProgress: 0,
        waterLevel: Math.max(20, plot.waterLevel - 20),
      },
      nextInventory,
    };
  }

  // Empty plot -> plant crop (uses benih_tanaman if owned, otherwise wild cuttings so never softlocks)
  if (plot.stage === 0) {
    const seedIdx = inventory.findIndex((i) => i.itemCode === 'benih_tanaman' && i.quantity > 0);
    const nextInventory =
      seedIdx >= 0
        ? inventory
            .map((item, i) => (i === seedIdx ? { ...item, quantity: item.quantity - 1 } : item))
            .filter((item) => item.quantity > 0)
        : inventory;
    const crops: FarmingPlotState['cropType'][] = ['Kangkung', 'Cabai', 'Jagung', 'Tomat', 'Bayam'];
    const nextCrop = crops[(crops.indexOf(plot.cropType) + 1) % crops.length];
    return {
      action: 'planted',
      message: `Menanam bibit ${nextCrop} di kebun markas.`,
      xpGain: 12,
      yieldQty: 0,
      nextPlot: {
        ...plot,
        cropType: nextCrop,
        stage: 1,
        growthProgress: 8,
        waterLevel: Math.max(plot.waterLevel, 65),
      },
      nextInventory,
    };
  }

  // Growing plot -> water it
  return {
    action: 'watered',
    message: `Menyiram ${plot.cropType} (Pertumbuhan 2x lebih cepat).`,
    xpGain: 6,
    yieldQty: 0,
    nextPlot: {
      ...plot,
      waterLevel: 100,
    },
    nextInventory: inventory,
  };
}

// ============================================================================
// COOKING BUFF SYSTEM
// ============================================================================
export function getFoodBuffForItem(itemCode: string): ActiveFoodBuff | null {
  switch (itemCode) {
    case 'nasi_goreng_darurat':
      return {
        id: 'well_fed',
        label: 'Kenyang Bertenaga',
        icon: '🍛',
        remainingSeconds: 120,
        maxSeconds: 120,
        staminaRegenBonus: 0.35,
        hpRegenPerSec: 0.45,
        moveSpeedBonus: 0.05,
        defenseBonus: 0,
      };
    case 'sup_hangat_markas':
      return {
        id: 'iron_stomach',
        label: 'Kebal & Hangat',
        icon: '🍲',
        remainingSeconds: 150,
        maxSeconds: 150,
        staminaRegenBonus: 0.25,
        hpRegenPerSec: 0.8,
        moveSpeedBonus: 0,
        defenseBonus: 8,
      };
    case 'kopi_tubruk_panas':
      return {
        id: 'caffeine_boost',
        label: 'Fokus Kafein',
        icon: '☕',
        remainingSeconds: 110,
        maxSeconds: 110,
        staminaRegenBonus: 0.55,
        hpRegenPerSec: 0,
        moveSpeedBonus: 0.14,
        defenseBonus: 0,
      };
    case 'ikan_bakar_markas':
      return {
        id: 'well_fed',
        label: 'Protein Ikan Bakar',
        icon: '🐠',
        remainingSeconds: 145,
        maxSeconds: 145,
        staminaRegenBonus: 0.45,
        hpRegenPerSec: 0.65,
        moveSpeedBonus: 0.08,
        defenseBonus: 4,
      };
    default:
      return null;
  }
}

export function applyOrRefreshFoodBuff(
  activeBuffs: ActiveFoodBuff[],
  itemCode: string
): ActiveFoodBuff[] {
  const buff = getFoodBuffForItem(itemCode);
  if (!buff) return activeBuffs;
  return [...activeBuffs.filter((b) => b.id !== buff.id), buff];
}

export function stepActiveFoodBuffs(
  activeBuffs: ActiveFoodBuff[],
  dt: number
): ActiveFoodBuff[] {
  if (!activeBuffs.length) return activeBuffs;
  return activeBuffs
    .map((b) => ({ ...b, remainingSeconds: b.remainingSeconds - dt }))
    .filter((b) => b.remainingSeconds > 0);
}

export function computeActiveBuffBonuses(activeBuffs: ActiveFoodBuff[] = []): {
  staminaRegenBonus: number;
  hpRegenPerSec: number;
  moveSpeedBonus: number;
  defenseBonus: number;
} {
  let staminaRegenBonus = 0;
  let hpRegenPerSec = 0;
  let moveSpeedBonus = 0;
  let defenseBonus = 0;
  for (const b of activeBuffs) {
    staminaRegenBonus += b.staminaRegenBonus;
    hpRegenPerSec += b.hpRegenPerSec;
    moveSpeedBonus += b.moveSpeedBonus;
    defenseBonus += b.defenseBonus;
  }
  return { staminaRegenBonus, hpRegenPerSec, moveSpeedBonus, defenseBonus };
}
