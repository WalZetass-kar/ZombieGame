import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  buildings,
  characters,
  characterStats,
  craftingRecipes,
  farmingPlots,
  inventories,
  inventoryItems,
  items,
  multiplayerServers,
  playerProfiles,
  users,
  vehicles,
  worlds,
} from './schema.ts';
import { CRAFTING_RECIPES, INDONESIAN_ITEMS } from '../game/itemsData.ts';
import { generateInitialVehicles } from '../game/worldGen.ts';

let isSeeded = false;

export async function ensureInitialWorldSeeded() {
  if (isSeeded) return;
  try {
    const existingWorlds = await db.select().from(worlds).limit(1);
    if (existingWorlds.length === 0) {
      const [createdWorld] = await db
        .insert(worlds)
        .values({
          name: 'Kabupaten Banyuasin — Sektor Nusantara 01',
          seed: 'NUSANTARA-2026-BANYUASIN',
          difficulty: 'Survival Nusantara',
          dayCount: 14,
          timeOfDay: 9.0,
          weather: 'Cerah',
          zombieDensity: 'Tinggi',
          lootAbundance: 'Normal',
          status: 'online',
        })
        .returning();

      // Seed default multiplayer servers
      await db.insert(multiplayerServers).values([
        {
          name: 'ID-OFFICIAL #01 — Banyuasin Co-op Survival',
          description: 'Server publik resmi Indonesia. Co-op Base Building, Pasar & Puskesmas aktif.',
          worldId: createdWorld.id,
          maxPlayers: 16,
          currentPlayers: 1,
          isPrivate: false,
          difficulty: 'Survival Nusantara',
          zombiePopulation: 'Tinggi',
          dayLengthMinutes: 24,
          lootAbundance: 'Normal',
          pvpEnabled: false,
          saveIntervalSec: 60,
          status: 'online',
        },
        {
          name: 'ID-HARDCORE #02 — Zona Merah RSUD (PvP)',
          description: 'Populasi zombie ekstrem, logistik langka, cuaca hujan badai tropis.',
          worldId: createdWorld.id,
          maxPlayers: 24,
          currentPlayers: 3,
          isPrivate: false,
          difficulty: 'Hardcore Zona Merah',
          zombiePopulation: 'Ekstrem',
          dayLengthMinutes: 18,
          lootAbundance: 'Langka',
          pvpEnabled: true,
          saveIntervalSec: 45,
          status: 'online',
        },
      ]);

      // Seed initial vehicles in database
      const initVehicles = generateInitialVehicles();
      for (const v of initVehicles) {
        await db.insert(vehicles).values({
          worldId: createdWorld.id,
          type: v.type,
          name: v.name,
          posX: v.x,
          posY: v.z,
          fuel: v.fuel,
          battery: v.battery,
          engineHealth: v.engineHealth,
          tireCondition: v.tireCondition,
          isLocked: v.isLocked,
          trunkJson: JSON.stringify(v.trunkItems),
        });
      }
    }

    // Seed items catalog
    const existingItems = await db.select().from(items).limit(1);
    if (existingItems.length === 0) {
      for (const def of Object.values(INDONESIAN_ITEMS)) {
        await db
          .insert(items)
          .values({
            code: def.code,
            name: def.name,
            category: def.category,
            description: def.description,
            weight: def.weight,
            stackLimit: def.stackLimit,
            maxDurability: def.maxDurability || 100,
            rarity: def.rarity,
            effectsJson: JSON.stringify(def.consumableEffects || def.weaponStats || {}),
            spoilHours: def.spoilHours || 0,
          })
          .onConflictDoNothing();
      }
    }

    // Seed crafting recipes
    const existingRecipes = await db.select().from(craftingRecipes).limit(1);
    if (existingRecipes.length === 0) {
      for (const r of CRAFTING_RECIPES) {
        await db
          .insert(craftingRecipes)
          .values({
            code: r.code,
            name: r.name,
            category: r.category,
            ingredientsJson: JSON.stringify(r.ingredients),
            resultItemCode: r.resultItemCode,
            resultQty: r.resultQuantity,
            requiredSkill: r.requiredSkill,
            craftTimeSec: 2,
          })
          .onConflictDoNothing();
      }
    }

    isSeeded = true;
  } catch (error) {
    console.error('Database seed error:', error);
    throw new Error('Failed to initialize world data in database.', { cause: error });
  }
}

export async function getOrCreateUserAndProfile(uid: string, email: string, displayName?: string) {
  try {
    await ensureInitialWorldSeeded();

    const isFirstAdmin = email.includes('mihwalmaulana') || uid === 'local_commander_uid';
    const [userRecord] = await db
      .insert(users)
      .values({
        uid,
        email,
        role: isFirstAdmin ? 'super_admin' : 'survivor',
        status: 'active',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    const username = displayName || email.split('@')[0] || 'Penyintas_Nusantara';
    const [profileRecord] = await db
      .insert(playerProfiles)
      .values({
        userId: userRecord.id,
        username,
        avatarUrl: 'survivor_id_01',
      })
      .onConflictDoUpdate({
        target: playerProfiles.userId,
        set: { updatedAt: new Date() },
      })
      .returning();

    return { user: userRecord, profile: profileRecord };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Gagal menyinkronkan profil pengguna ke database.', { cause: error });
  }
}

export async function saveCharacterProgress(params: {
  uid: string;
  email: string;
  characterName: string;
  gender: string;
  profession: string;
  appearance: unknown;
  posX: number;
  posY: number;
  direction: number;
  survivalSeconds: number;
  zombieKills: number;
  attributes: {
    health: number;
    hunger: number;
    thirst: number;
    fatigue: number;
    stamina: number;
    stress: number;
    panic: number;
    bodyTemp: number;
    infection: number;
    pain: number;
  };
  skills: unknown;
  inventoryList: {
    itemCode: string;
    quantity: number;
    slotIndex: number;
    durability: number;
    isEquipped: boolean;
  }[];
}) {
  try {
    const { user, profile } = await getOrCreateUserAndProfile(params.uid, params.email, params.characterName);
    const allWorlds = await db.select().from(worlds).limit(1);
    const worldId = allWorlds[0]?.id || null;

    // Update profile aggregate stats
    await db
      .update(playerProfiles)
      .set({
        username: params.characterName,
        totalSurvivalSeconds: Math.max(profile.totalSurvivalSeconds, params.survivalSeconds),
        totalZombieKills: Math.max(profile.totalZombieKills, params.zombieKills),
        lastWorldId: worldId,
        updatedAt: new Date(),
      })
      .where(eq(playerProfiles.id, profile.id));

    const existingChars = await db
      .select()
      .from(characters)
      .where(eq(characters.userId, user.id))
      .limit(1);

    let charId: number;
    if (existingChars.length === 0) {
      const [createdChar] = await db
        .insert(characters)
        .values({
          userId: user.id,
          worldId,
          name: params.characterName,
          gender: params.gender,
          profession: params.profession,
          appearanceJson: JSON.stringify(params.appearance),
          posX: params.posX,
          posY: params.posY,
          direction: params.direction,
          isAlive: params.attributes.health > 0,
          survivalSeconds: params.survivalSeconds,
          zombieKills: params.zombieKills,
        })
        .returning();
      charId = createdChar.id;
    } else {
      charId = existingChars[0].id;
      await db
        .update(characters)
        .set({
          name: params.characterName,
          gender: params.gender,
          profession: params.profession,
          appearanceJson: JSON.stringify(params.appearance),
          posX: params.posX,
          posY: params.posY,
          direction: params.direction,
          isAlive: params.attributes.health > 0,
          survivalSeconds: params.survivalSeconds,
          zombieKills: params.zombieKills,
        })
        .where(eq(characters.id, charId));
    }

    // Upsert character_stats
    await db
      .insert(characterStats)
      .values({
        characterId: charId,
        health: params.attributes.health,
        hunger: params.attributes.hunger,
        thirst: params.attributes.thirst,
        fatigue: params.attributes.fatigue,
        stamina: params.attributes.stamina,
        stress: params.attributes.stress,
        panic: params.attributes.panic,
        bodyTemp: params.attributes.bodyTemp,
        infection: params.attributes.infection,
        pain: params.attributes.pain,
        skillsJson: JSON.stringify(params.skills),
      })
      .onConflictDoUpdate({
        target: characterStats.characterId,
        set: {
          health: params.attributes.health,
          hunger: params.attributes.hunger,
          thirst: params.attributes.thirst,
          fatigue: params.attributes.fatigue,
          stamina: params.attributes.stamina,
          stress: params.attributes.stress,
          panic: params.attributes.panic,
          bodyTemp: params.attributes.bodyTemp,
          infection: params.attributes.infection,
          pain: params.attributes.pain,
          skillsJson: JSON.stringify(params.skills),
        },
      });

    // Upsert inventory & replace inventory_items atomically
    const [invRecord] = await db
      .insert(inventories)
      .values({
        characterId: charId,
        maxWeight: 25.0,
        gridCols: 6,
        gridRows: 5,
      })
      .onConflictDoUpdate({
        target: inventories.characterId,
        set: { maxWeight: 25.0 },
      })
      .returning();

    await db.delete(inventoryItems).where(eq(inventoryItems.inventoryId, invRecord.id));
    if (params.inventoryList.length > 0) {
      await db.insert(inventoryItems).values(
        params.inventoryList.map((item, idx) => ({
          inventoryId: invRecord.id,
          itemCode: item.itemCode,
          quantity: item.quantity,
          slotIndex: item.slotIndex ?? idx,
          durability: item.durability ?? 100,
          isEquipped: Boolean(item.isEquipped),
        }))
      );
    }

    return { characterId: charId, savedAt: new Date().toISOString() };
  } catch (error) {
    console.error('Failed to save character progress:', error);
    throw new Error('Gagal menyimpan progres karakter ke database.', { cause: error });
  }
}

export async function loadCharacterProgress(uid: string) {
  try {
    await ensureInitialWorldSeeded();
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (userRows.length === 0) return null;

    const charRows = await db
      .select()
      .from(characters)
      .where(eq(characters.userId, userRows[0].id))
      .limit(1);
    if (charRows.length === 0) return null;

    const char = charRows[0];
    const statRows = await db
      .select()
      .from(characterStats)
      .where(eq(characterStats.characterId, char.id))
      .limit(1);
    const invRows = await db
      .select()
      .from(inventories)
      .where(eq(inventories.characterId, char.id))
      .limit(1);

    let invItems: typeof inventoryItems.$inferSelect[] = [];
    if (invRows.length > 0) {
      invItems = await db
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.inventoryId, invRows[0].id));
    }

    return {
      character: char,
      stats: statRows[0] || null,
      inventoryItems: invItems,
    };
  } catch (error) {
    console.error('Failed to load character progress:', error);
    throw new Error('Gagal memuat data karakter dari database.', { cause: error });
  }
}

export async function getWorldBootstrapData() {
  try {
    await ensureInitialWorldSeeded();
    const worldRows = await db.select().from(worlds).limit(1);
    const activeWorld = worldRows[0];
    const serverRows = await db.select().from(multiplayerServers).orderBy(desc(multiplayerServers.id));
    const buildingRows = activeWorld
      ? await db.select().from(buildings).where(eq(buildings.worldId, activeWorld.id))
      : [];
    const farmRows = activeWorld
      ? await db.select().from(farmingPlots).where(eq(farmingPlots.worldId, activeWorld.id))
      : [];

    return {
      world: activeWorld,
      servers: serverRows,
      buildings: buildingRows,
      farmingPlots: farmRows,
    };
  } catch (error) {
    console.error('Failed to fetch world bootstrap data:', error);
    throw new Error('Gagal mengambil data dunia dari database.', { cause: error });
  }
}

export async function recordPlayerBuilding(params: {
  type: string;
  tileX: number;
  tileY: number;
  health: number;
  maxHealth: number;
  builderName: string;
}) {
  try {
    await ensureInitialWorldSeeded();
    const worldRows = await db.select().from(worlds).limit(1);
    const worldId = worldRows[0]?.id || 1;

    const [created] = await db
      .insert(buildings)
      .values({
        worldId,
        type: params.type,
        tileX: Math.round(params.tileX),
        tileY: Math.round(params.tileY),
        health: params.health,
        maxHealth: params.maxHealth,
        metadataJson: JSON.stringify({ builderName: params.builderName }),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to persist building:', error);
    throw new Error('Gagal menyimpan bangunan ke database.', { cause: error });
  }
}

export async function recordFarmingPlot(params: {
  cropType: string;
  tileX: number;
  tileY: number;
}) {
  try {
    await ensureInitialWorldSeeded();
    const worldRows = await db.select().from(worlds).limit(1);
    const worldId = worldRows[0]?.id || 1;

    const [created] = await db
      .insert(farmingPlots)
      .values({
        worldId,
        tileX: Math.round(params.tileX),
        tileY: Math.round(params.tileY),
        cropType: params.cropType,
        growthStage: 1,
        waterLevel: 90,
        health: 100,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to persist farming plot:', error);
    throw new Error('Gagal menyimpan lahan pertanian ke database.', { cause: error });
  }
}

export async function createMultiplayerServerRecord(params: {
  name: string;
  description: string;
  maxPlayers: number;
  isPrivate: boolean;
  difficulty: string;
  zombiePopulation: string;
  lootAbundance: string;
  pvpEnabled: boolean;
}) {
  try {
    await ensureInitialWorldSeeded();
    const worldRows = await db.select().from(worlds).limit(1);
    const worldId = worldRows[0]?.id || 1;

    const [server] = await db
      .insert(multiplayerServers)
      .values({
        name: params.name,
        description: params.description,
        worldId,
        maxPlayers: params.maxPlayers,
        currentPlayers: 1,
        isPrivate: params.isPrivate,
        difficulty: params.difficulty,
        zombiePopulation: params.zombiePopulation,
        lootAbundance: params.lootAbundance,
        pvpEnabled: params.pvpEnabled,
        status: 'online',
      })
      .returning();
    return server;
  } catch (error) {
    console.error('Failed to create multiplayer server:', error);
    throw new Error('Gagal membuat server multiplayer baru.', { cause: error });
  }
}

export async function getAdminDashboardData() {
  try {
    await ensureInitialWorldSeeded();
    const allUsers = await db.select().from(users).orderBy(desc(users.id));
    const allProfiles = await db.select().from(playerProfiles);
    const allWorlds = await db.select().from(worlds).orderBy(desc(worlds.id));
    const allServers = await db.select().from(multiplayerServers).orderBy(desc(multiplayerServers.id));
    const allItems = await db.select().from(items).orderBy(items.id);
    const allCharacters = await db.select().from(characters);
    const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(25);

    return {
      users: allUsers,
      profiles: allProfiles,
      worlds: allWorlds,
      servers: allServers,
      items: allItems,
      charactersCount: allCharacters.length,
      auditLogs: logs,
    };
  } catch (error) {
    console.error('Failed to fetch admin dashboard data:', error);
    throw new Error('Gagal memuat data dashboard admin.', { cause: error });
  }
}

export async function updateUserStatusAdmin(targetUserId: number, status: string, role?: string) {
  try {
    const updateSet: { status: string; role?: string } = { status };
    if (role) updateSet.role = role;

    const [updated] = await db
      .update(users)
      .set(updateSet)
      .where(eq(users.id, targetUserId))
      .returning();

    await db.insert(auditLogs).values({
      action: `USER_STATUS_${status.toUpperCase()}`,
      targetType: 'users',
      targetId: String(targetUserId),
      detailsJson: JSON.stringify({ status, role }),
    });

    return updated;
  } catch (error) {
    console.error('Failed to update user status:', error);
    throw new Error('Gagal memperbarui status akun pemain.', { cause: error });
  }
}

export async function createOrUpdateWorldAdmin(params: {
  id?: number;
  name: string;
  difficulty: string;
  zombieDensity: string;
  lootAbundance: string;
  weather: string;
}) {
  try {
    if (params.id) {
      const [updated] = await db
        .update(worlds)
        .set({
          name: params.name,
          difficulty: params.difficulty,
          zombieDensity: params.zombieDensity,
          lootAbundance: params.lootAbundance,
          weather: params.weather,
        })
        .where(eq(worlds.id, params.id))
        .returning();

      await db.insert(auditLogs).values({
        action: 'WORLD_UPDATED',
        targetType: 'worlds',
        targetId: String(params.id),
        detailsJson: JSON.stringify(params),
      });
      return updated;
    } else {
      const [created] = await db
        .insert(worlds)
        .values({
          name: params.name,
          seed: `NUSANTARA-${Date.now()}`,
          difficulty: params.difficulty,
          zombieDensity: params.zombieDensity,
          lootAbundance: params.lootAbundance,
          weather: params.weather,
          status: 'online',
        })
        .returning();

      await db.insert(auditLogs).values({
        action: 'WORLD_CREATED',
        targetType: 'worlds',
        targetId: String(created.id),
        detailsJson: JSON.stringify(params),
      });
      return created;
    }
  } catch (error) {
    console.error('Failed to create/update world:', error);
    throw new Error('Gagal menyimpan konfigurasi world.', { cause: error });
  }
}

export async function deleteWorldAdmin(worldId: number) {
  try {
    await db.update(worlds).set({ status: 'archived' }).where(eq(worlds.id, worldId));
    await db.insert(auditLogs).values({
      action: 'WORLD_ARCHIVED',
      targetType: 'worlds',
      targetId: String(worldId),
      detailsJson: JSON.stringify({ archivedAt: new Date().toISOString() }),
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to archive world:', error);
    throw new Error('Gagal menghapus/mengarsipkan world.', { cause: error });
  }
}

export async function upsertItemCatalogAdmin(params: {
  code: string;
  name: string;
  category: string;
  description: string;
  weight: number;
  rarity: string;
}) {
  try {
    const [saved] = await db
      .insert(items)
      .values({
        code: params.code,
        name: params.name,
        category: params.category,
        description: params.description,
        weight: params.weight,
        stackLimit: 10,
        maxDurability: 100,
        rarity: params.rarity,
      })
      .onConflictDoUpdate({
        target: items.code,
        set: {
          name: params.name,
          category: params.category,
          description: params.description,
          weight: params.weight,
          rarity: params.rarity,
        },
      })
      .returning();

    await db.insert(auditLogs).values({
      action: 'ITEM_UPSERTED',
      targetType: 'items',
      targetId: params.code,
      detailsJson: JSON.stringify(params),
    });

    return saved;
  } catch (error) {
    console.error('Failed to upsert item:', error);
    throw new Error('Gagal menyimpan item ke katalog database.', { cause: error });
  }
}

export async function recordAdminAuditAction(action: string, targetType: string, targetId: string, details: unknown) {
  try {
    await db.insert(auditLogs).values({
      action,
      targetType,
      targetId,
      detailsJson: JSON.stringify(details || {}),
    });
  } catch (error) {
    console.error('Audit log insert failed:', error);
  }
}
