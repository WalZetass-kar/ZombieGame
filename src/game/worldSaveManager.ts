import { DEFAULT_WORLD_SEED, parseWorldSeed } from './openWorldChunks';
import {
  GameDifficulty,
  GameModeType,
  WorldConfiguration,
  WorldContainer,
  WorldDayLengthMinutes,
  WorldDifficultyLevel,
  WorldLootFrequencyOption,
  WorldPopulationOption,
  WorldSaveSlotMeta,
  WorldSizeOption,
  ZombieInstance,
} from './types';

export const WORLD_SAVE_VERSION = 3;

export const DEFAULT_WORLD_CONFIG: WorldConfiguration = {
  worldName: 'Wanasurya Outbreak',
  gameMode: 'survival',
  difficulty: 'Normal',
  worldSize: 'Medium',
  worldSeedInput: String(DEFAULT_WORLD_SEED),
  worldSeed: DEFAULT_WORLD_SEED,
  zombiePopulation: 'Normal',
  lootFrequency: 'Normal',
  dayLengthMinutes: 30,
  permadeath: false,
  zombieRespawn: true,
  resourceRespawn: true,
  baseDamage: true,
};

export interface WorldGameplayModifiers {
  legacyDifficulty: GameDifficulty;
  boundMin: number;
  boundMax: number;
  zombieCountMult: number;
  zombieDamageMult: number;
  lootQtyMult: number;
  vitalsDrainMult: number;
  dayHoursPerSec: number; // In-game hours advanced per real second
  permadeath: boolean;
  zombieRespawn: boolean;
  resourceRespawn: boolean;
  baseDamage: boolean;
}

export function getWorldSizeBounds(size: WorldSizeOption): { min: number; max: number; chunksSpan: number } {
  if (size === 'Small') return { min: -96, max: 96, chunksSpan: 6 };
  if (size === 'Large') return { min: -224, max: 224, chunksSpan: 14 };
  return { min: -156, max: 156, chunksSpan: 10 };
}

export function mapDifficultyToLegacy(diff: WorldDifficultyLevel): GameDifficulty {
  if (diff === 'Easy') return 'Survival';
  if (diff === 'Hard' || diff === 'Nightmare') return 'Hardcore';
  return 'Normal';
}

export function getWorldGameplayModifiers(config?: Partial<WorldConfiguration> | null): WorldGameplayModifiers {
  const cfg: WorldConfiguration = {
    ...DEFAULT_WORLD_CONFIG,
    ...(config || {}),
  };
  const bounds = getWorldSizeBounds(cfg.worldSize);

  const diffDmg =
    cfg.difficulty === 'Easy'
      ? 0.72
      : cfg.difficulty === 'Hard'
      ? 1.32
      : cfg.difficulty === 'Nightmare'
      ? 1.65
      : 1.0;

  const diffVitals =
    cfg.difficulty === 'Easy'
      ? 0.75
      : cfg.difficulty === 'Hard'
      ? 1.25
      : cfg.difficulty === 'Nightmare'
      ? 1.48
      : 1.0;

  const zombieCountMult =
    cfg.zombiePopulation === 'Low' ? 0.65 : cfg.zombiePopulation === 'High' ? 1.5 : 1.0;

  const lootQtyMult =
    cfg.lootFrequency === 'Rare' ? 0.65 : cfg.lootFrequency === 'Abundant' ? 1.45 : 1.0;

  // 24 in-game hours spread across chosen Day Length (15 / 30 / 45 real minutes)
  const dayLenSec = Math.max(60, (cfg.dayLengthMinutes || 30) * 60);
  const dayHoursPerSec = 24 / dayLenSec;

  return {
    legacyDifficulty: mapDifficultyToLegacy(cfg.difficulty),
    boundMin: bounds.min,
    boundMax: bounds.max,
    zombieCountMult,
    zombieDamageMult: diffDmg,
    lootQtyMult,
    vitalsDrainMult: diffVitals,
    dayHoursPerSec,
    permadeath: Boolean(cfg.permadeath || cfg.difficulty === 'Nightmare'),
    zombieRespawn: cfg.zombieRespawn !== false,
    resourceRespawn: cfg.resourceRespawn !== false,
    baseDamage: cfg.baseDamage !== false,
  };
}

export function validateWorldConfiguration(input: Partial<WorldConfiguration>): {
  valid: boolean;
  errors: string[];
  sanitized: WorldConfiguration;
} {
  const errors: string[] = [];
  const rawName = (input.worldName ?? '').trim();
  if (rawName.length < 2) {
    errors.push('Nama dunia minimal 2 karakter.');
  } else if (rawName.length > 40) {
    errors.push('Nama dunia maksimal 40 karakter.');
  }

  const validModes: GameModeType[] = ['survival', 'story', 'horde'];
  const gameMode: GameModeType = validModes.includes(input.gameMode as GameModeType)
    ? (input.gameMode as GameModeType)
    : 'survival';

  const validDiffs: WorldDifficultyLevel[] = ['Easy', 'Normal', 'Hard', 'Nightmare'];
  const difficulty: WorldDifficultyLevel = validDiffs.includes(input.difficulty as WorldDifficultyLevel)
    ? (input.difficulty as WorldDifficultyLevel)
    : 'Normal';

  const validSizes: WorldSizeOption[] = ['Small', 'Medium', 'Large'];
  const worldSize: WorldSizeOption = validSizes.includes(input.worldSize as WorldSizeOption)
    ? (input.worldSize as WorldSizeOption)
    : 'Medium';

  const validPop: WorldPopulationOption[] = ['Low', 'Normal', 'High'];
  const zombiePopulation: WorldPopulationOption = validPop.includes(
    input.zombiePopulation as WorldPopulationOption
  )
    ? (input.zombiePopulation as WorldPopulationOption)
    : 'Normal';

  const validLoot: WorldLootFrequencyOption[] = ['Rare', 'Normal', 'Abundant'];
  const lootFrequency: WorldLootFrequencyOption = validLoot.includes(
    input.lootFrequency as WorldLootFrequencyOption
  )
    ? (input.lootFrequency as WorldLootFrequencyOption)
    : 'Normal';

  const validDays: WorldDayLengthMinutes[] = [15, 30, 45];
  const dayLengthMinutes: WorldDayLengthMinutes = validDays.includes(
    input.dayLengthMinutes as WorldDayLengthMinutes
  )
    ? (input.dayLengthMinutes as WorldDayLengthMinutes)
    : 30;

  const seedInput = String(input.worldSeedInput ?? DEFAULT_WORLD_SEED).trim() || String(DEFAULT_WORLD_SEED);
  const worldSeed = parseWorldSeed(seedInput);

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      worldName: rawName || DEFAULT_WORLD_CONFIG.worldName,
      gameMode,
      difficulty,
      worldSize,
      worldSeedInput: seedInput,
      worldSeed,
      zombiePopulation,
      lootFrequency,
      dayLengthMinutes,
      permadeath: Boolean(input.permadeath),
      zombieRespawn: input.zombieRespawn !== false,
      resourceRespawn: input.resourceRespawn !== false,
      baseDamage: input.baseDamage !== false,
    },
  };
}

/**
 * Scales initial container loot quantities realistically according to World Loot Frequency.
 */
export function applyLootFrequencyToContainers(
  containers: WorldContainer[],
  lootFrequency: WorldLootFrequencyOption
): WorldContainer[] {
  if (lootFrequency === 'Normal') return containers;
  const mult = lootFrequency === 'Rare' ? 0.65 : 1.45;
  return containers.map((c) => ({
    ...c,
    items: c.items.map((item) => ({
      ...item,
      quantity: Math.max(1, Math.round(item.quantity * mult)),
    })),
  }));
}

/**
 * Adjusts initial zombie population count and HP/difficulty scaling based on WorldConfiguration.
 */
export function applyZombiePopulationToZombies(
  zombies: ZombieInstance[],
  zombiePopulation: WorldPopulationOption,
  difficulty: WorldDifficultyLevel
): ZombieInstance[] {
  const hpMult =
    difficulty === 'Easy' ? 0.8 : difficulty === 'Hard' ? 1.2 : difficulty === 'Nightmare' ? 1.45 : 1.0;

  let base = zombies.map((z) => ({
    ...z,
    health: Math.round(z.health * hpMult),
    maxHealth: Math.round(z.maxHealth * hpMult),
  }));

  if (zombiePopulation === 'Low') {
    base = base.filter((_, idx) => idx % 3 !== 2);
  } else if (zombiePopulation === 'High') {
    const extras: ZombieInstance[] = [];
    for (let i = 0; i < base.length; i += 2) {
      const src = base[i];
      extras.push({
        ...src,
        id: `${src.id}_extra_${i}`,
        x: Math.round((src.x + 2.4) * 10) / 10,
        z: Math.round((src.z - 2.2) * 10) / 10,
        spawnX: Math.round((src.spawnX + 2.4) * 10) / 10,
        spawnZ: Math.round((src.spawnZ - 2.2) * 10) / 10,
      });
    }
    base = [...base, ...extras];
  }

  return base;
}

// ============================================================================
// MULTI-WORLD SAVE SLOT STORAGE WITH SAFE MIGRATION & CORRUPTION DETECTION
// ============================================================================

export function getAccountSaveKey(emailOrId?: string | null): string {
  const clean = (emailOrId || 'offline_local').trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
  return clean || 'offline_local';
}

function getWorldIndexStorageKey(accountKey: string): string {
  return `pz_worlds_index_v3_${getAccountSaveKey(accountKey)}`;
}

export function getWorldSnapshotStorageKey(accountKey: string, worldId: string): string {
  return `pz_world_save_v3_${getAccountSaveKey(accountKey)}_${worldId}`;
}

export function validateWorldSnapshot(raw: unknown): {
  ok: boolean;
  reason?: string;
  snapshot?: Record<string, unknown>;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'Format save tidak valid (bukan objek JSON).' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.playerX !== 'number' || !Number.isFinite(obj.playerX)) {
    return { ok: false, reason: 'Koordinat pemain (playerX) korup atau hilang.' };
  }
  if (typeof obj.playerZ !== 'number' || !Number.isFinite(obj.playerZ)) {
    return { ok: false, reason: 'Koordinat pemain (playerZ) korup atau hilang.' };
  }
  if (obj.inventory !== undefined && !Array.isArray(obj.inventory)) {
    return { ok: false, reason: 'Struktur data inventory rusak.' };
  }
  return { ok: true, snapshot: obj };
}

function pickThumbnailTheme(cfg: WorldConfiguration): WorldSaveSlotMeta['thumbnailTheme'] {
  if (cfg.gameMode === 'horde') return 'horde';
  const mod = Math.abs(cfg.worldSeed) % 4;
  return mod === 0 ? 'residential' : mod === 1 ? 'riverside' : mod === 2 ? 'forest' : 'city';
}

export function listWorldSlots(
  accountKey: string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null
): WorldSaveSlotMeta[] {
  if (!storage) return [];
  const acct = getAccountSaveKey(accountKey);
  const idxKey = getWorldIndexStorageKey(acct);

  let slots: WorldSaveSlotMeta[] = [];
  try {
    const rawIdx = storage.getItem(idxKey);
    if (rawIdx) {
      const parsed = JSON.parse(rawIdx);
      if (Array.isArray(parsed)) {
        slots = parsed;
      }
    }
  } catch {
    slots = [];
  }

  // Safe non-destructive migration of legacy single-slot `pz_save_v2_${email}` into v3 World Slot
  if (slots.length === 0) {
    const legacyKeys = [`pz_save_v2_${accountKey}`, `pz_save_v2_${acct}`];
    for (const lk of legacyKeys) {
      try {
        const legacyRaw = storage.getItem(lk);
        if (!legacyRaw) continue;
        const parsed = JSON.parse(legacyRaw);
        const check = validateWorldSnapshot(parsed);
        if (!check.ok || !check.snapshot) continue;
        const sp = check.snapshot;
        const migratedId = `world_legacy_${acct.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'main'}`;
        const legacyDiff: WorldDifficultyLevel =
          sp.difficulty === 'Survival'
            ? 'Easy'
            : sp.difficulty === 'Hardcore'
            ? 'Hard'
            : 'Normal';
        const mode: GameModeType =
          sp.gameMode === 'story' || sp.gameMode === 'horde' ? sp.gameMode : 'survival';
        const seed = typeof sp.worldSeed === 'number' ? sp.worldSeed : DEFAULT_WORLD_SEED;
        const cfg: WorldConfiguration = {
          ...DEFAULT_WORLD_CONFIG,
          worldName: 'Wanasurya Legacy Save',
          gameMode: mode,
          difficulty: legacyDiff,
          worldSeed: seed,
          worldSeedInput: String(seed),
        };
        const prog = sp.progression as { level?: number } | undefined;
        const ms = sp.markasState as { level?: number; materialTier?: string } | undefined;
        const migratedMeta: WorldSaveSlotMeta = {
          worldId: migratedId,
          worldName: cfg.worldName,
          gameMode: mode,
          difficulty: legacyDiff,
          worldSize: cfg.worldSize,
          worldSeed: seed,
          worldConfig: cfg,
          totalPlaytimeSeconds: typeof sp.survivalSeconds === 'number' ? sp.survivalSeconds : 0,
          lastPlayedAt: typeof sp.updatedAt === 'number' ? sp.updatedAt : Date.now(),
          createdAt: typeof sp.updatedAt === 'number' ? sp.updatedAt : Date.now(),
          currentDay: typeof sp.dayCount === 'number' ? sp.dayCount : 1,
          playerLevel: prog?.level || 1,
          characterName: typeof sp.characterName === 'string' ? sp.characterName : 'Raka Pratama',
          profession: typeof sp.profession === 'string' ? sp.profession : 'Mekanik Bengkel',
          markasLevel: ms?.level || 1,
          markasTier: ms?.materialTier || 'Kayu',
          zombieKills: typeof sp.zombieKills === 'number' ? sp.zombieKills : 0,
          thumbnailTheme: pickThumbnailTheme(cfg),
          saveVersion: WORLD_SAVE_VERSION,
        };
        storage.setItem(getWorldSnapshotStorageKey(acct, migratedId), legacyRaw);
        slots = [migratedMeta];
        storage.setItem(idxKey, JSON.stringify(slots));
        break;
      } catch {
        // Ignore corrupt legacy key without crashing
      }
    }
  }

  // Verify every slot's backing snapshot to flag corruption safely without crashing UI
  const verified = slots.map((slot) => {
    const snapKey = getWorldSnapshotStorageKey(acct, slot.worldId);
    const rawSnap = storage.getItem(snapKey);
    if (!rawSnap) {
      return {
        ...slot,
        corrupted: true,
        corruptionReason: 'File snapshot dunia tidak ditemukan.',
      };
    }
    try {
      const parsed = JSON.parse(rawSnap);
      const check = validateWorldSnapshot(parsed);
      if (!check.ok) {
        return {
          ...slot,
          corrupted: true,
          corruptionReason: check.reason || 'Data save korup.',
        };
      }
      return { ...slot, corrupted: false, corruptionReason: undefined };
    } catch {
      return {
        ...slot,
        corrupted: true,
        corruptionReason: 'JSON save rusak dan tidak dapat dibaca.',
      };
    }
  });

  return verified.sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
}

export function createNewWorldSlot(
  accountKey: string,
  configInput: Partial<WorldConfiguration>,
  characterMeta: { characterName: string; profession: string },
  initialSnapshot: Record<string, unknown>,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null
): { ok: boolean; errors: string[]; slot?: WorldSaveSlotMeta } {
  const val = validateWorldConfiguration(configInput);
  if (!val.valid) {
    return { ok: false, errors: val.errors };
  }
  const cfg = val.sanitized;
  const acct = getAccountSaveKey(accountKey);
  const existing = listWorldSlots(acct, storage);

  // Deduplicate display name suffix if same name exists, never overwrite existing world!
  let finalName = cfg.worldName;
  const lowerNames = new Set(existing.map((s) => s.worldName.toLowerCase()));
  if (lowerNames.has(finalName.toLowerCase())) {
    let n = 2;
    while (lowerNames.has(`${cfg.worldName} #${n}`.toLowerCase())) n++;
    finalName = `${cfg.worldName} #${n}`;
  }

  const worldId = `world_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();
  const slot: WorldSaveSlotMeta = {
    worldId,
    worldName: finalName,
    gameMode: cfg.gameMode,
    difficulty: cfg.difficulty,
    worldSize: cfg.worldSize,
    worldSeed: cfg.worldSeed,
    worldConfig: { ...cfg, worldName: finalName },
    totalPlaytimeSeconds: 0,
    lastPlayedAt: now,
    createdAt: now,
    currentDay: 1,
    playerLevel: 1,
    characterName: characterMeta.characterName || 'Raka Pratama',
    profession: characterMeta.profession || 'Mekanik Bengkel',
    markasLevel: 1,
    markasTier: 'Kayu',
    zombieKills: 0,
    thumbnailTheme: pickThumbnailTheme(cfg),
    saveVersion: WORLD_SAVE_VERSION,
    corrupted: false,
  };

  if (storage) {
    const snapPayload = {
      ...initialSnapshot,
      version: WORLD_SAVE_VERSION,
      worldId,
      worldName: finalName,
      worldConfig: slot.worldConfig,
      worldSeed: cfg.worldSeed,
      gameMode: cfg.gameMode,
      updatedAt: now,
    };
    storage.setItem(getWorldSnapshotStorageKey(acct, worldId), JSON.stringify(snapPayload));
    const nextIndex = [slot, ...existing.filter((s) => s.worldId !== worldId)];
    storage.setItem(getWorldIndexStorageKey(acct), JSON.stringify(nextIndex));
  }

  return { ok: true, errors: [], slot };
}

export function saveWorldSlotSnapshot(
  accountKey: string,
  worldId: string,
  snapshot: Record<string, unknown>,
  metaUpdate: Partial<WorldSaveSlotMeta>,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null
): { ok: boolean; reason?: string; updatedSlot?: WorldSaveSlotMeta } {
  const check = validateWorldSnapshot(snapshot);
  if (!check.ok) {
    return { ok: false, reason: check.reason };
  }
  if (!storage || !worldId) {
    return { ok: false, reason: 'Storage atau World ID tidak tersedia.' };
  }

  const acct = getAccountSaveKey(accountKey);
  const existing = listWorldSlots(acct, storage);
  const prev = existing.find((s) => s.worldId === worldId);
  const now = Date.now();
  const cfg: WorldConfiguration =
    (metaUpdate.worldConfig as WorldConfiguration) ||
    prev?.worldConfig || {
      ...DEFAULT_WORLD_CONFIG,
      worldName: metaUpdate.worldName || 'Wanasurya Sector',
      worldSeed: typeof snapshot.worldSeed === 'number' ? snapshot.worldSeed : DEFAULT_WORLD_SEED,
    };

  const updatedSlot: WorldSaveSlotMeta = {
    worldId,
    worldName: metaUpdate.worldName || prev?.worldName || cfg.worldName,
    gameMode: metaUpdate.gameMode || prev?.gameMode || cfg.gameMode,
    difficulty: metaUpdate.difficulty || prev?.difficulty || cfg.difficulty,
    worldSize: metaUpdate.worldSize || prev?.worldSize || cfg.worldSize,
    worldSeed: metaUpdate.worldSeed ?? prev?.worldSeed ?? cfg.worldSeed,
    worldConfig: cfg,
    totalPlaytimeSeconds:
      metaUpdate.totalPlaytimeSeconds ?? prev?.totalPlaytimeSeconds ?? Number(snapshot.survivalSeconds || 0),
    lastPlayedAt: now,
    createdAt: prev?.createdAt || now,
    currentDay: metaUpdate.currentDay ?? prev?.currentDay ?? Number(snapshot.dayCount || 1),
    playerLevel: metaUpdate.playerLevel ?? prev?.playerLevel ?? 1,
    characterName: metaUpdate.characterName || prev?.characterName || 'Raka Pratama',
    profession: metaUpdate.profession || prev?.profession || 'Mekanik Bengkel',
    markasLevel: metaUpdate.markasLevel ?? prev?.markasLevel ?? 1,
    markasTier: metaUpdate.markasTier || prev?.markasTier || 'Kayu',
    zombieKills: metaUpdate.zombieKills ?? prev?.zombieKills ?? Number(snapshot.zombieKills || 0),
    thumbnailTheme: prev?.thumbnailTheme || pickThumbnailTheme(cfg),
    saveVersion: WORLD_SAVE_VERSION,
    corrupted: false,
  };

  try {
    storage.setItem(
      getWorldSnapshotStorageKey(acct, worldId),
      JSON.stringify({
        ...snapshot,
        version: WORLD_SAVE_VERSION,
        worldId,
        worldName: updatedSlot.worldName,
        worldConfig: updatedSlot.worldConfig,
        updatedAt: now,
      })
    );
    // Replace existing slot entry cleanly — never creates duplicate slot rows
    const nextIndex = [updatedSlot, ...existing.filter((s) => s.worldId !== worldId)];
    storage.setItem(getWorldIndexStorageKey(acct), JSON.stringify(nextIndex));
    return { ok: true, updatedSlot };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Gagal menulis ke localStorage.',
    };
  }
}

export function loadWorldSlotSnapshot(
  accountKey: string,
  worldId: string,
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): { ok: boolean; snapshot?: Record<string, unknown>; error?: string } {
  if (!storage) return { ok: false, error: 'Storage tidak tersedia.' };
  const acct = getAccountSaveKey(accountKey);
  const raw = storage.getItem(getWorldSnapshotStorageKey(acct, worldId));
  if (!raw) {
    return { ok: false, error: 'Data save dunia tidak ditemukan atau telah dihapus.' };
  }
  try {
    const parsed = JSON.parse(raw);
    const check = validateWorldSnapshot(parsed);
    if (!check.ok || !check.snapshot) {
      return { ok: false, error: check.reason || 'Save dunia korup.' };
    }
    return { ok: true, snapshot: check.snapshot };
  } catch {
    return { ok: false, error: 'Save dunia rusak (JSON tidak valid) dan tidak bisa dimuat.' };
  }
}

export function deleteWorldSlot(
  accountKey: string,
  worldId: string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null
): WorldSaveSlotMeta[] {
  if (!storage) return [];
  const acct = getAccountSaveKey(accountKey);
  const existing = listWorldSlots(acct, storage);
  const next = existing.filter((s) => s.worldId !== worldId);
  try {
    storage.removeItem(getWorldSnapshotStorageKey(acct, worldId));
    storage.setItem(getWorldIndexStorageKey(acct), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
