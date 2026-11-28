import { CHUNK_SIZE_METERS } from './worldGen';
import {
  getLocationAt,
  isPointInFarmlandField,
  isPointInWater,
  isPointOnBridge,
  isPointOnDirtPath,
  WORLD_BOUND_MAX,
  WORLD_BOUND_MIN,
} from './worldEnvironment';
import {
  ChunkDeltaRecord,
  ChunkProceduralProp,
  ChunkPropKind,
  ResourceNodeKind,
  WorldBuilding,
  WorldContainer,
  WorldLocationId,
  WorldResourceNode,
} from './types';

export const DEFAULT_WORLD_SEED = 20260717;
export const ACTIVE_CHUNK_RADIUS = 2; // 5x5 = 25 active chunks around player
export const UNLOAD_CHUNK_RADIUS = 3; // Unload procedural entities beyond 3 chunks away

export interface ChunkCoord {
  cx: number;
  cz: number;
  key: string;
}

export function getChunkCoords(x: number, z: number): ChunkCoord {
  const cx = Math.floor(x / CHUNK_SIZE_METERS);
  const cz = Math.floor(z / CHUNK_SIZE_METERS);
  return { cx, cz, key: `${cx},${cz}` };
}

export function getChunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function parseWorldSeed(input: string | number | undefined | null): number {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return Math.abs(Math.floor(input)) || DEFAULT_WORLD_SEED;
  }
  const raw = String(input ?? '').trim();
  if (!raw) return DEFAULT_WORLD_SEED;
  if (/^\d+$/.test(raw)) {
    return (parseInt(raw, 10) >>> 0) || DEFAULT_WORLD_SEED;
  }
  // FNV-1a string hash for human-readable seeds like "AFTERFALL-2026"
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || DEFAULT_WORLD_SEED;
}

/**
 * Deterministic Mulberry32 PRNG keyed by (worldSeed, cx, cz).
 */
export function createChunkPrng(worldSeed: number, cx: number, cz: number): () => number {
  let state = (worldSeed ^ Math.imul(cx + 4099, 374761393) ^ Math.imul(cz + 8191, 668265263)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GeneratedChunkContent {
  key: string;
  cx: number;
  cz: number;
  regionId: WorldLocationId;
  props: ChunkProceduralProp[];
  resourceNodes: WorldResourceNode[];
  containers: WorldContainer[];
}

function isClearOfRoadsAndPOIs(
  x: number,
  z: number,
  buildings: WorldBuilding[],
  existingCoords: Array<{ x: number; z: number }>,
  minSpacing: number,
  allowNearFarmland = false,
  boundMin = WORLD_BOUND_MIN,
  boundMax = WORLD_BOUND_MAX
): boolean {
  if (x < boundMin + 3 || x > boundMax - 3 || z < boundMin + 3 || z > boundMax - 3) {
    return false;
  }
  // Keep main paved crossroads (x=0, z=0) & sidewalks completely clear
  if (Math.abs(x) <= 6.2 || Math.abs(z) <= 6.2) return false;
  if (isPointInWater(x, z) || isPointOnBridge(x, z) || isPointOnDirtPath(x, z)) return false;
  if (!allowNearFarmland && isPointInFarmlandField(x, z)) return false;

  for (const b of buildings) {
    if (Math.abs(x - b.x) <= b.width / 2 + 3.2 && Math.abs(z - b.z) <= b.depth / 2 + 3.2) {
      return false;
    }
  }
  for (const p of existingCoords) {
    if (Math.hypot(x - p.x, z - p.z) < minSpacing) return false;
  }
  return true;
}

interface RegionProceduralProfile {
  treeCount: number;
  rockCount: number;
  bushCount: number;
  propCount: number;
  crateChance: number;
  treeKinds: ResourceNodeKind[];
  rockKinds: ResourceNodeKind[];
  propKinds: ChunkPropKind[];
}

const REGION_PROFILES: Record<WorldLocationId, RegionProceduralProfile> = {
  forest: {
    treeCount: 7,
    rockCount: 2,
    bushCount: 3,
    propCount: 11,
    crateChance: 0.25,
    treeKinds: ['tree_wood', 'tree_wood', 'tree_bamboo', 'tree_coconut'],
    rockKinds: ['rock_stone', 'rock_stone', 'rock_iron'],
    propKinds: ['grass_tuft', 'wildflower', 'puddle', 'dead_tree', 'broken_fence', 'ruin_wall', 'signpost'],
  },
  residential: {
    treeCount: 2,
    rockCount: 1,
    bushCount: 2,
    propCount: 9,
    crateChance: 0.3,
    treeKinds: ['tree_wood', 'tree_coconut'],
    rockKinds: ['rock_stone'],
    propKinds: ['grass_tuft', 'wildflower', 'puddle', 'broken_fence', 'trash_scatter', 'abandoned_car', 'cracked_crate', 'barrel'],
  },
  city: {
    treeCount: 1,
    rockCount: 1,
    bushCount: 1,
    propCount: 10,
    crateChance: 0.45,
    treeKinds: ['tree_wood'],
    rockKinds: ['rock_stone', 'rock_iron'],
    propKinds: ['abandoned_car', 'rubble_pile', 'trash_scatter', 'road_cone', 'barrel', 'cracked_crate', 'puddle', 'ruin_wall'],
  },
  industrial: {
    treeCount: 1,
    rockCount: 4,
    bushCount: 1,
    propCount: 11,
    crateChance: 0.5,
    treeKinds: ['tree_wood'],
    rockKinds: ['rock_iron', 'rock_iron', 'rock_stone'],
    propKinds: ['supply_pile', 'rubble_pile', 'abandoned_car', 'barrel', 'cracked_crate', 'road_cone', 'ruin_wall', 'puddle'],
  },
  hospital: {
    treeCount: 2,
    rockCount: 1,
    bushCount: 2,
    propCount: 10,
    crateChance: 0.4,
    treeKinds: ['tree_wood', 'tree_coconut'],
    rockKinds: ['rock_stone'],
    propKinds: ['supply_pile', 'abandoned_car', 'trash_scatter', 'broken_fence', 'road_cone', 'puddle', 'cracked_crate', 'signpost'],
  },
  military_base: {
    treeCount: 2,
    rockCount: 3,
    bushCount: 1,
    propCount: 11,
    crateChance: 0.55,
    treeKinds: ['tree_wood'],
    rockKinds: ['rock_iron', 'rock_stone'],
    propKinds: ['supply_pile', 'rubble_pile', 'broken_fence', 'barrel', 'road_cone', 'ruin_wall', 'cracked_crate', 'signpost'],
  },
  riverside_farmland: {
    treeCount: 4,
    rockCount: 2,
    bushCount: 4,
    propCount: 12,
    crateChance: 0.4,
    treeKinds: ['tree_coconut', 'tree_bamboo', 'tree_wood'],
    rockKinds: ['rock_stone'],
    propKinds: ['wildflower', 'grass_tuft', 'hay_bale', 'scarecrow', 'broken_fence', 'dead_tree', 'puddle', 'signpost'],
  },
};

function makeNodeMeta(kind: ResourceNodeKind): {
  name: string;
  maxHealth: number;
  yieldItemCode: string;
  yieldQuantity: number;
} {
  switch (kind) {
    case 'tree_bamboo':
      return { name: 'Rumpun Bambu Liar', maxHealth: 2, yieldItemCode: 'bambu_batang', yieldQuantity: 4 };
    case 'tree_coconut':
      return { name: 'Pohon Kelapa Tropis', maxHealth: 3, yieldItemCode: 'kayu_papan', yieldQuantity: 3 };
    case 'rock_iron':
      return { name: 'Bongkahan Bijih Besi', maxHealth: 4, yieldItemCode: 'besi_logam', yieldQuantity: 3 };
    case 'rock_stone':
      return { name: 'Bongkahan Batu Alam', maxHealth: 3, yieldItemCode: 'batu_bata', yieldQuantity: 3 };
    case 'bush_herb':
      return { name: 'Tanaman Herbal Liar', maxHealth: 1, yieldItemCode: 'perban_steril', yieldQuantity: 1 };
    case 'bush_berry':
      return { name: 'Semak Berry & Sayur Liar', maxHealth: 1, yieldItemCode: 'hasil_panen_segar', yieldQuantity: 2 };
    case 'wildlife_boar':
      return { name: 'Babi Hutan Liar', maxHealth: 2, yieldItemCode: 'hasil_panen_segar', yieldQuantity: 3 };
    default:
      return { name: 'Pohon Kayu Tropis', maxHealth: 3, yieldItemCode: 'kayu_papan', yieldQuantity: 4 };
  }
}

function getPropColor(kind: ChunkPropKind, rand: () => number): string {
  switch (kind) {
    case 'wildflower': {
      const palette = ['#facc15', '#f472b6', '#fb923c', '#e0f2fe', '#a78bfa'];
      return palette[Math.floor(rand() * palette.length)];
    }
    case 'grass_tuft':
      return rand() > 0.5 ? '#4d7c2c' : '#3f6a24';
    case 'puddle':
      return '#2563eb';
    case 'hay_bale':
      return '#ca8a04';
    case 'scarecrow':
      return '#a16207';
    case 'barrel':
      return rand() > 0.5 ? '#991b1b' : '#334155';
    case 'road_cone':
      return '#f97316';
    case 'ruin_wall':
      return '#78716c';
    case 'cracked_crate':
      return '#92400e';
    case 'signpost':
      return '#78350f';
    case 'dead_tree':
      return '#574131';
    case 'broken_fence':
      return '#78350f';
    case 'abandoned_car':
      return rand() > 0.5 ? '#475569' : '#7f1d1d';
    case 'rubble_pile':
      return '#78716c';
    case 'trash_scatter':
      return '#94a3b8';
    case 'supply_pile':
      return '#15803d';
  }
}

/**
 * Generates deterministic, region-aware procedural resources, props, and scavenging crates for a chunk.
 * Respects all handcrafted POIs, roads, rivers, lakes, bridges, and previously saved chunkDeltas.
 */
export function generateChunkContent(params: {
  worldSeed: number;
  cx: number;
  cz: number;
  buildings: WorldBuilding[];
  existingStaticCoords: Array<{ x: number; z: number }>;
  delta?: ChunkDeltaRecord;
  boundMin?: number;
  boundMax?: number;
  lootQtyMult?: number;
}): GeneratedChunkContent {
  const { worldSeed, cx, cz, buildings, existingStaticCoords, delta } = params;
  const boundMin = params.boundMin ?? WORLD_BOUND_MIN;
  const boundMax = params.boundMax ?? WORLD_BOUND_MAX;
  const lootQtyMult = params.lootQtyMult ?? 1.0;
  const key = getChunkKey(cx, cz);
  const rand = createChunkPrng(worldSeed, cx, cz);

  const minX = cx * CHUNK_SIZE_METERS;
  const minZ = cz * CHUNK_SIZE_METERS;
  const centerX = minX + CHUNK_SIZE_METERS / 2;
  const centerZ = minZ + CHUNK_SIZE_METERS / 2;
  const region = getLocationAt(centerX, centerZ);
  const profile = REGION_PROFILES[region.id];

  const depletedSet = new Set(delta?.depletedNodeIds || []);
  const lootedSet = new Set(delta?.lootedContainerIds || []);
  const destroyedPropSet = new Set(delta?.destroyedPropIds || []);

  const placedCoords: Array<{ x: number; z: number }> = [...existingStaticCoords];
  const resourceNodes: WorldResourceNode[] = [];
  const props: ChunkProceduralProp[] = [];
  const containers: WorldContainer[] = [];

  // Keep inner core chunk (0,0) and main base (-1,-1) lighter on procedural clutter so starter town feels clean
  const isStarterCore = Math.abs(cx) <= 1 && Math.abs(cz) <= 1;
  const densityScale = isStarterCore ? 0.45 : 1.0;

  const tryPlaceResource = (idx: number, kind: ResourceNodeKind) => {
    const id = `chk_${key}_res_${kind}_${idx}`;
    const rx = Math.round((minX + 2 + rand() * (CHUNK_SIZE_METERS - 4)) * 10) / 10;
    const rz = Math.round((minZ + 2 + rand() * (CHUNK_SIZE_METERS - 4)) * 10) / 10;
    const sizeScale = Math.round((0.8 + rand() * 0.5) * 100) / 100;
    const variant = Math.floor(rand() * 3);

    if (!isClearOfRoadsAndPOIs(rx, rz, buildings, placedCoords, 4.0, false, boundMin, boundMax)) return;
    placedCoords.push({ x: rx, z: rz });

    const meta = makeNodeMeta(kind);
    const isDepleted = depletedSet.has(id);
    resourceNodes.push({
      id,
      kind,
      name: meta.name,
      x: rx,
      z: rz,
      health: isDepleted ? 0 : meta.maxHealth,
      maxHealth: meta.maxHealth,
      yieldItemCode: meta.yieldItemCode,
      yieldQuantity: meta.yieldQuantity,
      depleted: isDepleted,
      chunkKey: key,
      sizeScale,
      variant,
    });
  };

  const treeTotal = Math.max(1, Math.round(profile.treeCount * densityScale));
  for (let i = 0; i < treeTotal; i++) {
    const kind = profile.treeKinds[Math.floor(rand() * profile.treeKinds.length)];
    tryPlaceResource(i, kind);
  }

  const rockTotal = Math.max(0, Math.round(profile.rockCount * densityScale));
  for (let i = 0; i < rockTotal; i++) {
    const kind = profile.rockKinds[Math.floor(rand() * profile.rockKinds.length)];
    tryPlaceResource(100 + i, kind);
  }

  const bushTotal = Math.max(1, Math.round(profile.bushCount * densityScale));
  for (let i = 0; i < bushTotal; i++) {
    const kind: ResourceNodeKind = rand() > 0.72 ? 'bush_herb' : 'bush_berry';
    tryPlaceResource(200 + i, kind);
  }

  // Procedural ground decor & destructible environmental props
  const propTotal = Math.max(3, Math.round(profile.propCount * densityScale));
  for (let i = 0; i < propTotal; i++) {
    const id = `chk_${key}_prop_${i}`;
    const kind = profile.propKinds[Math.floor(rand() * profile.propKinds.length)];
    const px = Math.round((minX + 1.5 + rand() * (CHUNK_SIZE_METERS - 3)) * 10) / 10;
    const pz = Math.round((minZ + 1.5 + rand() * (CHUNK_SIZE_METERS - 3)) * 10) / 10;
    const scale = Math.round((0.82 + rand() * 0.42) * 100) / 100;
    const color = getPropColor(kind, rand);
    const variant = Math.floor(rand() * 4);

    if (destroyedPropSet.has(id)) continue;
    const isSolid =
      kind === 'ruin_wall' ||
      kind === 'hay_bale' ||
      kind === 'barrel' ||
      kind === 'cracked_crate' ||
      kind === 'dead_tree' ||
      kind === 'abandoned_car' ||
      kind === 'rubble_pile' ||
      kind === 'supply_pile';
    const allowFarm = kind === 'hay_bale' || kind === 'scarecrow' || kind === 'wildflower' || kind === 'broken_fence';
    if (!isClearOfRoadsAndPOIs(px, pz, buildings, placedCoords, isSolid ? 3.2 : 1.6, allowFarm, boundMin, boundMax)) continue;

    if (isSolid) placedCoords.push({ x: px, z: pz });
    props.push({
      id,
      chunkKey: key,
      kind,
      x: px,
      z: pz,
      scale,
      color,
      variant,
      solid: isSolid,
      destructible:
        kind === 'cracked_crate' ||
        kind === 'barrel' ||
        kind === 'ruin_wall' ||
        kind === 'broken_fence' ||
        kind === 'rubble_pile' ||
        kind === 'supply_pile',
      health: isSolid ? 80 : undefined,
      maxHealth: isSolid ? 80 : undefined,
    });
  }

  // Procedural scavenging cache crate (respects looted delta so loot never respawns unfairly)
  if (!isStarterCore && rand() < profile.crateChance) {
    const cId = `chk_${key}_crate_0`;
    const cxPos = Math.round((minX + 5 + rand() * (CHUNK_SIZE_METERS - 10)) * 10) / 10;
    const czPos = Math.round((minZ + 5 + rand() * (CHUNK_SIZE_METERS - 10)) * 10) / 10;
    if (isClearOfRoadsAndPOIs(cxPos, czPos, buildings, placedCoords, 3.6, false, boundMin, boundMax)) {
      const wasLooted = lootedSet.has(cId);
      const lootByRegion: Record<WorldLocationId, Array<{ code: string; qty: number }>> = {
        forest: [
          { code: 'kayu_papan', qty: 3 },
          { code: 'hasil_panen_segar', qty: 2 },
          { code: 'perban_steril', qty: 1 },
        ],
        residential: [
          { code: 'mi_instan', qty: 2 },
          { code: 'air_mineral', qty: 2 },
          { code: 'kain_perca', qty: 2 },
        ],
        city: [
          { code: 'sarden_kaleng', qty: 2 },
          { code: 'komponen_elektronik', qty: 2 },
          { code: 'komponen_logam', qty: 2 },
          { code: 'baterai_aa', qty: 1 },
        ],
        industrial: [
          { code: 'besi_logam', qty: 3 },
          { code: 'komponen_logam', qty: 4 },
          { code: 'jeriken_bensin', qty: 1 },
          { code: 'komponen_elektronik', qty: 2 },
        ],
        hospital: [
          { code: 'perban_steril', qty: 3 },
          { code: 'antiseptik', qty: 2 },
          { code: 'obat_antibiotik', qty: 1 },
        ],
        military_base: [
          { code: 'amunisi_9mm', qty: 18 },
          { code: 'bubuk_mesiu', qty: 3 },
          { code: 'besi_logam', qty: 3 },
          { code: 'komponen_logam', qty: 2 },
          { code: 'medkit_taktis', qty: 1 },
        ],
        riverside_farmland: [
          { code: 'benih_tanaman', qty: 4 },
          { code: 'ikan_segar', qty: 2 },
          { code: 'air_kotor', qty: 2 },
          { code: 'air_mineral', qty: 1 },
        ],
      };

      const bundle = lootByRegion[region.id];
      containers.push({
        id: cId,
        name: `Peti Terbengkalai (${region.name})`,
        type: 'Storage box',
        zone: region.id === 'riverside_farmland' ? 'Persawahan' : 'Kota Kecil',
        x: cxPos,
        z: czPos,
        isSearched: wasLooted,
        items: wasLooted
          ? []
          : bundle.map((b, idx) => ({
              id: `${cId}_it_${idx}`,
              itemCode: b.code,
              quantity: Math.max(1, Math.round(b.qty * lootQtyMult)),
              slotIndex: idx,
              durability: 100,
              isEquipped: false,
            })),
      });
    }
  }

  return {
    key,
    cx,
    cz,
    regionId: region.id,
    props,
    resourceNodes,
    containers,
  };
}

export function recordChunkDelta(
  deltas: Record<string, ChunkDeltaRecord>,
  chunkKey: string,
  entry: { depletedNodeId?: string; lootedContainerId?: string; destroyedPropId?: string }
): Record<string, ChunkDeltaRecord> {
  const prev = deltas[chunkKey] || {
    depletedNodeIds: [],
    lootedContainerIds: [],
    destroyedPropIds: [],
    visitedAt: Date.now(),
  };
  const next: ChunkDeltaRecord = {
    depletedNodeIds:
      entry.depletedNodeId && !prev.depletedNodeIds.includes(entry.depletedNodeId)
        ? [...prev.depletedNodeIds, entry.depletedNodeId]
        : prev.depletedNodeIds,
    lootedContainerIds:
      entry.lootedContainerId && !prev.lootedContainerIds.includes(entry.lootedContainerId)
        ? [...prev.lootedContainerIds, entry.lootedContainerId]
        : prev.lootedContainerIds,
    destroyedPropIds:
      entry.destroyedPropId && !prev.destroyedPropIds.includes(entry.destroyedPropId)
        ? [...prev.destroyedPropIds, entry.destroyedPropId]
        : prev.destroyedPropIds,
    visitedAt: Date.now(),
  };
  return { ...deltas, [chunkKey]: next };
}

export interface SyncActiveChunksResult {
  loadedChunkKeys: string[];
  newlyLoadedKeys: string[];
  unloadedKeys: string[];
  resourceNodes: WorldResourceNode[];
  containers: WorldContainer[];
  chunkProps: ChunkProceduralProp[];
}

/**
 * Dynamically loads chunks inside ACTIVE_CHUNK_RADIUS and unloads procedural entities
 * beyond UNLOAD_CHUNK_RADIUS while leaving all handcrafted starter entities untouched.
 */
export function syncActiveWorldChunks(params: {
  worldSeed: number;
  playerX: number;
  playerZ: number;
  loadedChunkKeys: string[];
  chunkDeltas: Record<string, ChunkDeltaRecord>;
  buildings: WorldBuilding[];
  resourceNodes: WorldResourceNode[];
  containers: WorldContainer[];
  chunkProps: ChunkProceduralProp[];
  loadRadius?: number;
  unloadRadius?: number;
  boundMin?: number;
  boundMax?: number;
  lootQtyMult?: number;
}): SyncActiveChunksResult {
  const loadRadius = params.loadRadius ?? ACTIVE_CHUNK_RADIUS;
  const unloadRadius = params.unloadRadius ?? UNLOAD_CHUNK_RADIUS;
  const boundMin = params.boundMin ?? WORLD_BOUND_MIN;
  const boundMax = params.boundMax ?? WORLD_BOUND_MAX;
  const lootQtyMult = params.lootQtyMult ?? 1.0;

  const center = getChunkCoords(params.playerX, params.playerZ);
  const loadedSet = new Set(params.loadedChunkKeys);
  const newlyLoadedKeys: string[] = [];
  const unloadedKeys: string[] = [];

  const minChunkIdx = Math.floor(boundMin / CHUNK_SIZE_METERS);
  const maxChunkIdx = Math.floor((boundMax - 1) / CHUNK_SIZE_METERS);

  // Determine chunks to unload first (procedural entities only — handcrafted IDs never start with 'chk_')
  const unloadSet = new Set<string>();
  for (const key of loadedSet) {
    const [cxStr, czStr] = key.split(',');
    const cx = Number(cxStr);
    const cz = Number(czStr);
    if (Math.max(Math.abs(cx - center.cx), Math.abs(cz - center.cz)) > unloadRadius) {
      unloadSet.add(key);
      unloadedKeys.push(key);
    }
  }

  let nextNodes = unloadSet.size > 0
    ? params.resourceNodes.filter((n) => !n.chunkKey || !unloadSet.has(n.chunkKey))
    : params.resourceNodes;
  let nextContainers = unloadSet.size > 0
    ? params.containers.filter((c) => {
        if (!c.id.startsWith('chk_')) return true;
        const parts = c.id.split('_');
        const cKey = parts[1];
        return !unloadSet.has(cKey);
      })
    : params.containers;
  let nextProps = unloadSet.size > 0
    ? params.chunkProps.filter((p) => !unloadSet.has(p.chunkKey))
    : params.chunkProps;

  for (const k of unloadSet) {
    loadedSet.delete(k);
  }

  // Determine new chunks entering the active window
  const staticNodeCoords = nextNodes
    .filter((n) => !n.chunkKey)
    .map((n) => ({ x: n.x, z: n.z }));

  const addedNodes: WorldResourceNode[] = [];
  const addedContainers: WorldContainer[] = [];
  const addedProps: ChunkProceduralProp[] = [];

  for (let dz = -loadRadius; dz <= loadRadius; dz++) {
    for (let dx = -loadRadius; dx <= loadRadius; dx++) {
      const cx = center.cx + dx;
      const cz = center.cz + dz;
      if (cx < minChunkIdx || cx > maxChunkIdx || cz < minChunkIdx || cz > maxChunkIdx) continue;
      const key = getChunkKey(cx, cz);
      if (loadedSet.has(key)) continue;

      loadedSet.add(key);
      newlyLoadedKeys.push(key);
      const generated = generateChunkContent({
        worldSeed: params.worldSeed,
        cx,
        cz,
        buildings: params.buildings,
        existingStaticCoords: staticNodeCoords,
        delta: params.chunkDeltas[key],
        boundMin,
        boundMax,
        lootQtyMult,
      });
      addedNodes.push(...generated.resourceNodes);
      addedContainers.push(...generated.containers);
      addedProps.push(...generated.props);
    }
  }

  if (addedNodes.length > 0) nextNodes = [...nextNodes, ...addedNodes];
  if (addedContainers.length > 0) nextContainers = [...nextContainers, ...addedContainers];
  if (addedProps.length > 0) nextProps = [...nextProps, ...addedProps];

  return {
    loadedChunkKeys: Array.from(loadedSet),
    newlyLoadedKeys,
    unloadedKeys,
    resourceNodes: nextNodes,
    containers: nextContainers,
    chunkProps: nextProps,
  };
}
