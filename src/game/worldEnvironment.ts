import { addMaterialToInventory } from './rules';
import {
  CharacterPresetSkin,
  HudSettings,
  InventoryItemInstance,
  QuickSlotBinding,
  WorldBuilding,
  WorldLocationId,
  WorldLocationRegion,
  WorldResourceNode,
} from './types';

export const WORLD_BOUND_MIN = -192;
export const WORLD_BOUND_MAX = 192;

/**
 * Seamless Toroidal World Wrap-Around ("Mengelilingi Dunia"):
 * Crossing one outer horizon wraps the player smoothly onto the opposite hemisphere.
 */
export function wrapWorldCoordinate(
  val: number,
  min = WORLD_BOUND_MIN,
  max = WORLD_BOUND_MAX
): { value: number; wrappedDelta: number } {
  const span = max - min;
  if (val > max) {
    const next = val - span;
    return { value: next, wrappedDelta: next - val };
  }
  if (val < min) {
    const next = val + span;
    return { value: next, wrappedDelta: next - val };
  }
  return { value: val, wrappedDelta: 0 };
}

export const WORLD_LOCATIONS: WorldLocationRegion[] = [
  {
    id: 'residential',
    name: 'Residential',
    subtitle: 'Permukiman Wanasurya & Markas',
    minX: -44,
    maxX: 2,
    minZ: -44,
    maxZ: 24,
    centerX: -18,
    centerZ: -14,
    dangerLevel: 'Low',
    recommendedLevel: 1,
    groundTint: '#2f4222',
    accentColor: '#4ade80',
    resourcesLabel: 'Wood, Food, Basic Supplies',
    zombiesLabel: 'Walkers, occasional Runners',
  },
  {
    id: 'city',
    name: 'City',
    subtitle: 'Pusat Kota, Supermarket & Ruko',
    minX: 2,
    maxX: 56,
    minZ: -24,
    maxZ: 22,
    centerX: 28,
    centerZ: 10,
    dangerLevel: 'Medium',
    recommendedLevel: 3,
    groundTint: '#2d3b27',
    accentColor: '#fde047',
    resourcesLabel: 'Supermarket Food, Electronics, Tools',
    zombiesLabel: 'Runners, Screamers, Walkers',
  },
  {
    id: 'hospital',
    name: 'Hospital & Quarantine Zone',
    subtitle: 'Area Karantina Medis RSUD & Klinik Biohazard',
    minX: 6,
    maxX: 66,
    minZ: 22,
    maxZ: 74,
    centerX: 38,
    centerZ: 34,
    dangerLevel: 'High',
    recommendedLevel: 4,
    groundTint: '#2b3e34',
    accentColor: '#34d399',
    resourcesLabel: 'Medkits, Antibiotics, Bandages, Quarantine Supplies',
    zombiesLabel: 'Toxic Infected, Runners, Screamers, Boss',
  },
  {
    id: 'riverside_farmland',
    name: 'Riverside & Farmland',
    subtitle: 'Lembah Sungai Tirta, Sawah & Dermaga Pancing',
    minX: 56,
    maxX: 156,
    minZ: -24,
    maxZ: 156,
    centerX: 94,
    centerZ: 16,
    dangerLevel: 'Low',
    recommendedLevel: 2,
    groundTint: '#314924',
    accentColor: '#38bdf8',
    resourcesLabel: 'Fresh Fish, Crops, Seeds, Clean Water, Timber',
    zombiesLabel: 'Sparse Walkers, Field Lurkers',
  },
  {
    id: 'industrial',
    name: 'Industrial & Supply Warehouse',
    subtitle: 'Kawasan Pabrik, Gudang Persediaan & Bengkel',
    minX: 8,
    maxX: 156,
    minZ: -156,
    maxZ: -24,
    centerX: 46,
    centerZ: -42,
    dangerLevel: 'High',
    recommendedLevel: 5,
    groundTint: '#363b2d',
    accentColor: '#fb923c',
    resourcesLabel: 'Iron, Steel Core, Supply Crates, Repair Kits, Fuel',
    zombiesLabel: 'Tanks, Brutes, Heavy Workers',
  },
  {
    id: 'forest',
    name: 'Forest',
    subtitle: 'Hutan Tropis Luas, Sungai Ikan & Satwa Liar',
    minX: -192,
    maxX: -38,
    minZ: -192,
    maxZ: 48,
    centerX: -76,
    centerZ: -20,
    dangerLevel: 'Low',
    recommendedLevel: 2,
    groundTint: '#22381c',
    accentColor: '#22c55e',
    resourcesLabel: 'Kayu, Bambu, Rusa, Ayam Hutan, Ikan Sungai, Herbal',
    zombiesLabel: 'Sparse Walkers, Forest Ambushers',
  },
  {
    id: 'military_base',
    name: 'Military Base',
    subtitle: 'Pangkalan Militer Benteng Garuda',
    minX: -156,
    maxX: -18,
    minZ: 38,
    maxZ: 156,
    centerX: -58,
    centerZ: 64,
    dangerLevel: 'Extreme',
    recommendedLevel: 6,
    groundTint: '#2f362b',
    accentColor: '#ef4444',
    resourcesLabel: 'Rifles, Grenades, Tactical Armor, Ammo',
    zombiesLabel: 'Armored Tanks, Brutes, Screamers, Commander Boss',
  },
];

export function getLocationAt(x: number, z: number): WorldLocationRegion {
  for (const loc of WORLD_LOCATIONS) {
    if (x >= loc.minX && x <= loc.maxX && z >= loc.minZ && z <= loc.maxZ) {
      return loc;
    }
  }
  // Nearest region center fallback
  let nearest = WORLD_LOCATIONS[0];
  let bestD = Infinity;
  for (const loc of WORLD_LOCATIONS) {
    const d = Math.hypot(x - loc.centerX, z - loc.centerZ);
    if (d < bestD) {
      bestD = d;
      nearest = loc;
    }
  }
  return nearest;
}

// ============================================================================
// NATURAL ENVIRONMENT GEOMETRY (River, Lake, Ponds, Bridges, Dirt Paths, Hills)
// ============================================================================

export interface RiverBridge {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

export const WORLD_BRIDGES: RiverBridge[] = [
  { id: 'bridge_west_main', name: 'Jembatan Sungai Barat', x: -50, z: 0, width: 9, depth: 7 },
  { id: 'bridge_forest_north', name: 'Jembatan Kayu Hutan', x: -53, z: -38, width: 8, depth: 5 },
  { id: 'bridge_military_south', name: 'Jembatan Taktis Selatan', x: -46, z: 48, width: 9, depth: 6 },
  { id: 'bridge_farmland_main', name: 'Jembatan Sungai Tirta Timur', x: 86, z: 0, width: 10, depth: 7 },
  { id: 'bridge_farmland_south', name: 'Jembatan Sawah Selatan', x: 89, z: 40, width: 9, depth: 6 },
];

export interface WaterPond {
  id: string;
  name: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export const WORLD_LAKES: WaterPond[] = [
  { id: 'lake_forest', name: 'Danau Rimba Wanasurya', x: -74, z: -18, rx: 9.5, rz: 7.5 },
  { id: 'pond_north', name: 'Telaga Mata Air Utara', x: -26, z: -64, rx: 6.5, rz: 5.0 },
  { id: 'pond_south_east', name: 'Kolam Irigasi Selatan', x: 58, z: 54, rx: 6.0, rz: 5.0 },
  { id: 'lake_farmland', name: 'Danau Sawah Tirta', x: 114, z: 28, rx: 11.0, rz: 8.5 },
];

export interface FishingPierSpot {
  id: string;
  name: string;
  x: number;
  z: number;
  waterDirX: number;
  waterDirZ: number;
  regionId: WorldLocationId;
}

export const WORLD_FISHING_PIERS: FishingPierSpot[] = [
  {
    id: 'pier_west_river',
    name: 'Dermaga Pancing Sungai Barat',
    x: -46.5,
    z: -12,
    waterDirX: -1,
    waterDirZ: 0,
    regionId: 'forest',
  },
  {
    id: 'pier_forest_lake',
    name: 'Dermaga Danau Rimba',
    x: -64.2,
    z: -18,
    waterDirX: -1,
    waterDirZ: 0,
    regionId: 'forest',
  },
  {
    id: 'pier_tirta_river',
    name: 'Dermaga Sungai Tirta',
    x: 82.5,
    z: 14,
    waterDirX: 1,
    waterDirZ: 0,
    regionId: 'riverside_farmland',
  },
  {
    id: 'pier_tirta_lake',
    name: 'Dermaga Pancing Danau Tirta',
    x: 102.6,
    z: 28,
    waterDirX: 1,
    waterDirZ: 0,
    regionId: 'riverside_farmland',
  },
];

export interface FarmlandFieldPatch {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cropTone: 'paddy' | 'corn' | 'vegetable';
}

export const WORLD_FARMLAND_FIELDS: FarmlandFieldPatch[] = [
  { id: 'farm_field_1', name: 'Petak Sawah Irigasi Barat', minX: 66, maxX: 80, minZ: 10, maxZ: 26, cropTone: 'paddy' },
  { id: 'farm_field_2', name: 'Kebun Jagung & Sayur Tirta', minX: 96, maxX: 118, minZ: -23, maxZ: -17, cropTone: 'corn' },
  { id: 'farm_field_3', name: 'Sawah Terasering Selatan', minX: 96, maxX: 116, minZ: 42, maxZ: 58, cropTone: 'vegetable' },
];

export interface HillArea {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export const WORLD_HILLS: HillArea[] = [
  { x: -82, z: -56, rx: 14, rz: 11 },
  { x: -16, z: -78, rx: 16, rz: 10 },
  { x: 74, z: -66, rx: 13, rz: 10 },
  { x: 132, z: 6, rx: 14, rz: 12 },
];

/**
 * River centerline X as a smooth meandering function of world Z along the western forest border.
 */
export function getRiverCenterX(z: number): number {
  return -50 + Math.sin(z * 0.065) * 4.2;
}

/**
 * Eastern Riverside & Farmland river centerline X as a gentle meandering river for z in [-26, 148].
 */
export function getEastRiverCenterX(z: number): number {
  return 86 + Math.sin(z * 0.055) * 4.6;
}

export function isPointInFarmlandField(x: number, z: number): FarmlandFieldPatch | null {
  for (const f of WORLD_FARMLAND_FIELDS) {
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      return f;
    }
  }
  return null;
}

export function isPointOnBridge(x: number, z: number): boolean {
  for (const br of WORLD_BRIDGES) {
    if (Math.abs(x - br.x) <= br.width / 2 && Math.abs(z - br.z) <= br.depth / 2) {
      return true;
    }
  }
  return false;
}

export function isPointInWater(x: number, z: number): boolean {
  if (isPointOnBridge(x, z)) return false;

  // Meandering western river channel (width ~5.4m)
  const riverX = getRiverCenterX(z);
  if (Math.abs(x - riverX) <= 2.7 && z >= -148 && z <= 148) {
    return true;
  }

  // Eastern Riverside & Farmland river channel (width ~5.8m)
  const eastRiverX = getEastRiverCenterX(z);
  if (Math.abs(x - eastRiverX) <= 2.9 && z >= -26 && z <= 148) {
    return true;
  }

  // Lakes & natural ponds
  for (const lake of WORLD_LAKES) {
    const nx = (x - lake.x) / lake.rx;
    const nz = (z - lake.z) / lake.rz;
    if (nx * nx + nz * nz <= 1.0) return true;
  }

  return false;
}

export function isNearWaterSource(
  x: number,
  z: number,
  reach = 3.6
): { near: boolean; label: string; isFishingPier?: boolean; pier?: FishingPierSpot } {
  // Check dedicated fishing piers first
  for (const pier of WORLD_FISHING_PIERS) {
    if (Math.hypot(x - pier.x, z - pier.z) <= reach + 1.4) {
      return { near: true, label: pier.name, isFishingPier: true, pier };
    }
  }
  // Check western riverbanks
  const riverX = getRiverCenterX(z);
  if (Math.abs(x - riverX) <= 2.7 + reach && z >= -146 && z <= 146) {
    return { near: true, label: 'Sungai Barat', isFishingPier: false };
  }
  // Check eastern farmland riverbanks
  const eastRiverX = getEastRiverCenterX(z);
  if (Math.abs(x - eastRiverX) <= 2.9 + reach && z >= -26 && z <= 146) {
    return { near: true, label: 'Sungai Tirta', isFishingPier: false };
  }
  for (const lake of WORLD_LAKES) {
    const nx = (x - lake.x) / (lake.rx + reach);
    const nz = (z - lake.z) / (lake.rz + reach);
    if (nx * nx + nz * nz <= 1.0) {
      return { near: true, label: lake.name, isFishingPier: false };
    }
  }
  return { near: false, label: '', isFishingPier: false };
}

export function isPointOnDirtPath(x: number, z: number): boolean {
  // Forest north-south dirt trail at x ~ -62
  if (Math.abs(x - (-62 + Math.sin(z * 0.09) * 2.5)) <= 1.6 && z >= -136 && z <= 36) {
    return true;
  }
  // Trail from Residential west toward Forest Lake (z ~ -38)
  if (Math.abs(z - -38) <= 1.6 && x >= -120 && x <= -12) {
    return true;
  }
  // Trail from South Road into Military Base (z ~ 48, x: -120..0)
  if (Math.abs(z - 48) <= 1.9 && x >= -120 && x <= -4) {
    return true;
  }
  // Industrial dirt spur road (x ~ 46, z: -136..-10)
  if (Math.abs(x - 46) <= 1.8 && z >= -136 && z <= -10) {
    return true;
  }
  // Riverside & Farmland village dirt road (x ~ 72, z: -20..42) and (z ~ 16, x: 56..118)
  if (Math.abs(x - 72) <= 1.7 && z >= -20 && z <= 42) {
    return true;
  }
  if (Math.abs(z - 16) <= 1.6 && x >= 56 && x <= 104) {
    return true;
  }
  if (Math.abs(z - 40) <= 1.7 && x >= 58 && x <= 122) {
    return true;
  }
  return false;
}

export function isPointOnHill(x: number, z: number): number {
  // Returns elevation level 0, 1, or 2 for subtle hill visual terracing
  for (const h of WORLD_HILLS) {
    const nx = (x - h.x) / h.rx;
    const nz = (z - h.z) / h.rz;
    const r2 = nx * nx + nz * nz;
    if (r2 <= 0.42) return 2;
    if (r2 <= 1.0) return 1;
  }
  return 0;
}

// ============================================================================
// INTERACTIVE NATURAL RESOURCE NODES (Choppable Trees, Mineable Rocks, Bushes, Wildlife)
// ============================================================================

export function generateWorldResourceNodes(buildings: WorldBuilding[]): WorldResourceNode[] {
  const nodes: WorldResourceNode[] = [];
  let seq = 1;

  const isClearSpot = (x: number, z: number): boolean => {
    // Keep central road corridors clear
    if (Math.abs(x) <= 5.5 || Math.abs(z) <= 5.5) return false;
    if (isPointInWater(x, z) || isPointOnBridge(x, z) || isPointOnDirtPath(x, z)) return false;
    for (const b of buildings) {
      if (Math.abs(x - b.x) <= b.width / 2 + 2.2 && Math.abs(z - b.z) <= b.depth / 2 + 2.2) {
        return false;
      }
    }
    for (const existing of nodes) {
      if (Math.hypot(x - existing.x, z - existing.z) < 3.6) return false;
    }
    return true;
  };

  const pushNode = (
    kind: WorldResourceNode['kind'],
    name: string,
    x: number,
    z: number,
    maxHealth: number,
    yieldItemCode: string,
    yieldQuantity: number
  ) => {
    if (!isClearSpot(x, z)) return;
    nodes.push({
      id: `res_${kind}_${seq++}`,
      kind,
      name,
      x: Math.round(x * 10) / 10,
      z: Math.round(z * 10) / 10,
      health: maxHealth,
      maxHealth,
      yieldItemCode,
      yieldQuantity,
      depleted: false,
    });
  };

  // Curated starter resources close to Main Base & Wanasurya outskirts so players can immediately chop/mine/forage
  pushNode('tree_wood', 'Pohon Jati Tropis', -22, -6, 3, 'kayu_papan', 3);
  pushNode('tree_bamboo', 'Rumpun Bambu Hijau', -9, -19, 2, 'bambu_batang', 3);
  pushNode('rock_stone', 'Batu Kali Besar', -20, -18, 3, 'batu_bata', 3);
  pushNode('bush_berry', 'Semak Buah Liar', -7.5, -14.5, 1, 'hasil_panen_segar', 2);
  pushNode('rock_iron', 'Bongkahan Bijih Besi', -30, -20, 4, 'besi_logam', 2);

  // Dense Expanded Forest Biome (West & Deep Wilderness: x = -148..-38, z = -132..44)
  for (let i = 0; i < 104; i++) {
    const h1 = ((i * 73 + 19) % 100) / 100;
    const h2 = ((i * 137 + 41) % 100) / 100;
    const x = -148 + h1 * 108;
    const z = -128 + h2 * 168;
    const mod = i % 11;
    if (mod < 4) pushNode('tree_wood', 'Pohon Rimba', x, z, 3, 'kayu_papan', 4);
    else if (mod < 6) pushNode('tree_bamboo', 'Rumpun Bambu', x, z, 2, 'bambu_batang', 4);
    else if (mod === 6) pushNode('tree_coconut', 'Pohon Kelapa', x, z, 3, 'buah_kelapa', 2);
    else if (mod === 7) pushNode('rock_stone', 'Batu Bukit', x, z, 3, 'batu_bata', 3);
    else if (mod === 8) pushNode('bush_herb', 'Semak Herbal', x, z, 1, 'perban_steril', 1);
    else if (mod === 9) pushNode('bush_berry', 'Semak Pisang & Berry Hutan', x, z, 1, 'buah_hutan', 2);
    else pushNode('tree_wood', 'Pohon Jati Tua', x, z, 3, 'kayu_papan', 5);
  }

  // Diverse Huntable Wild Animals across Forest, Compound Outskirts & Riverside (Chicken, Rabbit, Deer, Boar!)
  pushNode('wildlife_chicken', 'Ayam Hutan Liar', -28, -22, 1, 'daging_ayam_mentah', 2);
  pushNode('wildlife_chicken', 'Ayam Hutan Liar', -34, -6, 1, 'daging_ayam_mentah', 2);
  pushNode('wildlife_chicken', 'Ayam Kampung Liar', 10, -26, 1, 'daging_ayam_mentah', 2);
  pushNode('wildlife_chicken', 'Ayam Hutan Liar', 72, 24, 1, 'daging_ayam_mentah', 2);
  pushNode('wildlife_rabbit', 'Kelinci Liar', -36, -34, 1, 'daging_kelinci_mentah', 2);
  pushNode('wildlife_rabbit', 'Kelinci Padang', -24, 14, 1, 'daging_kelinci_mentah', 2);
  pushNode('wildlife_rabbit', 'Kelinci Sawah', 76, -8, 1, 'daging_kelinci_mentah', 2);
  pushNode('wildlife_deer', 'Rusa Rimba', -64, -26, 2, 'daging_rusa_mentah', 3);
  pushNode('wildlife_deer', 'Rusa Rimba', -82, -12, 2, 'daging_rusa_mentah', 3);
  pushNode('wildlife_deer', 'Rusa Rimba', -96, 14, 2, 'daging_rusa_mentah', 3);
  pushNode('wildlife_deer', 'Rusa Lembah', 102, 12, 2, 'daging_rusa_mentah', 3);
  pushNode('wildlife_boar', 'Babi Hutan Liar', -66, -42, 3, 'daging_babi_mentah', 3);
  pushNode('wildlife_boar', 'Babi Hutan Liar', -78, 8, 3, 'daging_babi_mentah', 3);
  pushNode('wildlife_boar', 'Babi Hutan Liar', -108, -28, 3, 'daging_babi_mentah', 3);
  pushNode('wildlife_boar', 'Babi Hutan Liar', -84, -64, 3, 'daging_babi_mentah', 3);

  // Interactive River Food & Fish Foraging Spots directly along accessible riverbanks (Sungai Barat & Sungai Tirta)
  const riverSpots: Array<[number, number, string, string, number]> = [
    [-45.8, -8, 'Lubuk Ikan Sungai Barat', 'ikan_sungai_segar', 2],
    [-45.5, -24, 'Sarang Udang Sungai Barat', 'udang_sungai', 2],
    [-46.2, 14, 'Lubuk Ikan Lele Sungai', 'ikan_sungai_segar', 2],
    [-46.0, 32, 'Lubuk Kepiting Sungai', 'udang_sungai', 2],
    [81.8, 8, 'Lubuk Ikan Sungai Tirta', 'ikan_sungai_segar', 3],
    [82.2, 22, 'Sarang Udang Sungai Tirta', 'udang_sungai', 3],
    [82.0, -10, 'Lubuk Gurame Sungai Tirta', 'ikan_sungai_segar', 2],
  ];
  for (const [rx, rz, rName, rItem, rQty] of riverSpots) {
    nodes.push({
      id: `res_river_fish_${seq++}`,
      kind: 'river_fish_spot',
      name: rName,
      x: rx,
      z: rz,
      health: 1,
      maxHealth: 1,
      yieldItemCode: rItem,
      yieldQuantity: rQty,
      depleted: false,
    });
  }

  // Industrial Quarry Rocks & Scrap Iron (North-East: x = 14..88, z = -86..-26)
  for (let i = 0; i < 24; i++) {
    const h1 = ((i * 89 + 11) % 100) / 100;
    const h2 = ((i * 53 + 29) % 100) / 100;
    const x = 16 + h1 * 70;
    const z = -84 + h2 * 56;
    if (i % 3 === 0) pushNode('rock_iron', 'Bongkahan Besi Industri', x, z, 4, 'besi_logam', 3);
    else if (i % 3 === 1) pushNode('rock_stone', 'Beton & Batu Quarry', x, z, 3, 'batu_bata', 4);
    else pushNode('tree_wood', 'Pohon Pinggir Pabrik', x, z, 3, 'kayu_papan', 3);
  }

  // Southern Hospital & Military Perimeter Foliage/Rocks
  for (let i = 0; i < 22; i++) {
    const h1 = ((i * 67 + 23) % 100) / 100;
    const h2 = ((i * 113 + 7) % 100) / 100;
    const x = -88 + h1 * 165;
    const z = 42 + h2 * 48;
    if (i % 4 === 0) pushNode('rock_iron', 'Scrap Baja Militer', x, z, 4, 'besi_logam', 2);
    else if (i % 4 === 1) pushNode('rock_stone', 'Batu Besar', x, z, 3, 'batu_bata', 3);
    else if (i % 4 === 2) pushNode('tree_coconut', 'Pohon Kelapa Selatan', x, z, 3, 'kayu_papan', 3);
    else pushNode('bush_berry', 'Semak Tropis', x, z, 1, 'hasil_panen_segar', 2);
  }

  return nodes;
}

export function harvestResourceNode(params: {
  node: WorldResourceNode;
  inventory: InventoryItemInstance[];
  equippedItemCode?: string;
  currentDay: number;
}): {
  updatedNode: WorldResourceNode;
  updatedInventory: InventoryItemInstance[];
  harvested: boolean;
  yieldedQty: number;
  yieldItemCode: string;
  message: string;
} {
  if (params.node.depleted) {
    return {
      updatedNode: params.node,
      updatedInventory: params.inventory,
      harvested: false,
      yieldedQty: 0,
      yieldItemCode: params.node.yieldItemCode,
      message: 'Already depleted',
    };
  }

  // Tool bonus: Axe/Parang chops trees faster, Hammer/Pickaxe mines rocks faster
  const isTree = params.node.kind.startsWith('tree_');
  const isRock = params.node.kind.startsWith('rock_');
  const toolCode = params.equippedItemCode || '';
  const hasBonusTool =
    (isTree && (toolCode === 'kapak_sederhana' || toolCode === 'kapak_kayu' || toolCode === 'parang_baja')) ||
    (isRock && (toolCode === 'palu_besi' || toolCode === 'perkakas_bengkel' || toolCode === 'kapak_sederhana'));

  const dmg = hasBonusTool ? 2 : 1;
  const nextHp = Math.max(0, params.node.health - dmg);
  const finished = nextHp === 0;

  if (!finished) {
    return {
      updatedNode: { ...params.node, health: nextHp, hitFlash: 0.22 },
      updatedInventory: params.inventory,
      harvested: false,
      yieldedQty: 0,
      yieldItemCode: params.node.yieldItemCode,
      message: `${params.node.name} (${nextHp}/${params.node.maxHealth})`,
    };
  }

  const bonusQty = hasBonusTool ? 1 : 0;
  const totalYield = params.node.yieldQuantity + bonusQty;
  const updatedInventory = addMaterialToInventory(
    params.inventory,
    params.node.yieldItemCode,
    totalYield
  );

  return {
    updatedNode: {
      ...params.node,
      health: 0,
      depleted: true,
      respawnDay: params.currentDay + 2,
      hitFlash: 0.2,
    },
    updatedInventory,
    harvested: true,
    yieldedQty: totalYield,
    yieldItemCode: params.node.yieldItemCode,
    message: `+${totalYield} ${params.node.name.split(' ')[0]}`,
  };
}

// ============================================================================
// DEFAULT SETTINGS: CUSTOM HUD, QUICK SLOTS & CHARACTER PRESET SKINS
// ============================================================================

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  showVitals: true,
  showMinimap: true,
  showEnvironment: true,
  showWeaponInfo: true,
  showQuickSlots: true,
  showLootFeed: true,
  showMobileControls: true,
  hudScale: 1.0,
  buttonScale: 1.0,
  hudOpacity: 0.94,
  quickSlotPosition: 'bottom',
  joystickOffsetX: 0,
  joystickOffsetY: 0,
  actionOffsetX: 0,
  actionOffsetY: 0,
  elements: {
    vitals: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
    minimap: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
    environment: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
    weapon: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
    quickSlots: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
    mobilePad: { x: 0, y: 0, scale: 1.0, opacity: 1.0, visible: true },
  },
};

export const DEFAULT_QUICK_SLOTS: QuickSlotBinding[] = [
  { slotIndex: 0, itemCode: 'parang_baja', label: 'Weapon' },
  { slotIndex: 1, itemCode: 'perban_steril', label: 'Med' },
  { slotIndex: 2, itemCode: 'mi_instan', label: 'Food' },
  { slotIndex: 3, itemCode: 'air_mineral', label: 'Drink' },
  { slotIndex: 4, itemCode: 'granat_tangan', label: 'Throw' },
  { slotIndex: 5, itemCode: 'pistol_g2', label: 'Sidearm' },
];

export const CHARACTER_PRESET_SKINS: CharacterPresetSkin[] = [
  {
    id: 'skin_maya',
    name: 'Maya Kusuma',
    roleLabel: 'Survivor Biasa (Urban Scavenger)',
    profession: 'Tukang Kayu',
    starterWeapon: 'parang_baja',
    appearance: {
      gender: 'Wanita',
      hairStyle: 'Gondrong Liar',
      hairColor: '#3f2718',
      faceStyle: 'Tenang',
      skinColor: '#c68642',
      topStyle: 'Tank Top',
      shirtColor: '#3f3f46',
      jacketStyle: 'Jaket Kulit',
      jacketColor: '#27201e',
      pantsStyle: 'Celana Kargo',
      pantsColor: '#27272a',
      shoesStyle: 'Boots Tempur',
      shoesColor: '#18181b',
      backpackStyle: 'Tas Harian',
      backpackColor: '#3f352c',
      accessory: 'Kacamata Taktis',
      armorStyle: 'Otomatis',
    },
  },
  {
    id: 'skin_bima',
    name: 'Sertu Bima',
    roleLabel: 'Survivor Perlengkapan Militer',
    profession: 'Aparat Keamanan',
    starterWeapon: 'pistol_g2',
    appearance: {
      gender: 'Pria',
      hairStyle: 'Cepak Taktis',
      hairColor: '#111827',
      faceStyle: 'Berewok',
      skinColor: '#a66b3a',
      topStyle: 'Kaos Lapangan',
      shirtColor: '#365314',
      jacketStyle: 'Rompi Utilitas',
      jacketColor: '#1f2922',
      pantsStyle: 'Celana Taktis',
      pantsColor: '#1c2419',
      shoesStyle: 'Boots Tempur',
      shoesColor: '#141311',
      backpackStyle: 'Ransel Taktis',
      backpackColor: '#2e3829',
      accessory: 'Slayer Merah',
      armorStyle: 'Pelindung Bahu',
    },
  },
  {
    id: 'skin_raka',
    name: 'Raka Pratama',
    roleLabel: 'Survivor Pakaian Pekerja (Mekanik)',
    profession: 'Mekanik Bengkel',
    starterWeapon: 'parang_baja',
    appearance: {
      gender: 'Pria',
      hairStyle: 'Cepak Taktis',
      hairColor: '#1c1917',
      faceStyle: 'Tegas',
      skinColor: '#c68642',
      topStyle: 'Kaos Lapangan',
      shirtColor: '#8c2d23',
      jacketStyle: 'Jaket Parka',
      jacketColor: '#3a4236',
      pantsStyle: 'Celana Kargo',
      pantsColor: '#252d36',
      shoesStyle: 'Boots Tempur',
      shoesColor: '#1c1917',
      backpackStyle: 'Ransel Taktis',
      backpackColor: '#4c3e2c',
      accessory: 'Tanpa Aksesori',
      armorStyle: 'Otomatis',
    },
  },
  {
    id: 'skin_budi',
    name: 'Budi Rimba',
    roleLabel: 'Survivor Perlengkapan Outdoor (Ranger)',
    profession: 'Petani Desa',
    starterWeapon: 'tombak_bambu',
    appearance: {
      gender: 'Pria',
      hairStyle: 'Ikal Tropis',
      hairColor: '#292524',
      faceStyle: 'Bekas Luka',
      skinColor: '#8d5524',
      topStyle: 'Kemeja Flanel',
      shirtColor: '#92400e',
      jacketStyle: 'Jaket Denim',
      jacketColor: '#334155',
      pantsStyle: 'Jeans Sobek',
      pantsColor: '#2c3a4b',
      shoesStyle: 'Sepatu Kerja',
      shoesColor: '#3b2416',
      backpackStyle: 'Tas Harian',
      backpackColor: '#5c4028',
      accessory: 'Topi Rimba',
      armorStyle: 'Otomatis',
    },
  },
  {
    id: 'skin_siti',
    name: 'Siti Rahayu',
    roleLabel: 'Paramedis Area Karantina',
    profession: 'Perawat Puskesmas',
    starterWeapon: 'pisau_dapur',
    appearance: {
      gender: 'Wanita',
      hairStyle: 'Kuncir Lapangan',
      hairColor: '#18181b',
      faceStyle: 'Ramah',
      skinColor: '#d99b66',
      topStyle: 'Seragam Medis',
      shirtColor: '#0f766e',
      jacketStyle: 'Rompi Utilitas',
      jacketColor: '#27302c',
      pantsStyle: 'Celana Lapangan',
      pantsColor: '#1f2937',
      shoesStyle: 'Sneakers',
      shoesColor: '#262626',
      backpackStyle: 'Tas Medis',
      backpackColor: '#991b1b',
      accessory: 'Masker Medis',
      armorStyle: 'Otomatis',
    },
  },
];

export function getLocationIdAt(x: number, z: number): WorldLocationId {
  return getLocationAt(x, z).id;
}
