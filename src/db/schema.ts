import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('survivor'), // 'super_admin' | 'game_admin' | 'moderator' | 'survivor'
  status: text('status').notNull().default('active'), // 'active' | 'suspended' | 'banned'
  createdAt: timestamp('created_at').defaultNow(),
});

// 2. player_profiles
export const playerProfiles = pgTable('player_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  username: text('username').notNull(),
  avatarUrl: text('avatar_url').notNull().default('survivor_id_01'),
  totalSurvivalSeconds: integer('total_survival_seconds').notNull().default(0),
  totalZombieKills: integer('total_zombie_kills').notNull().default(0),
  level: integer('level').notNull().default(1),
  lastWorldId: integer('last_world_id'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 3. worlds
export const worlds = pgTable('worlds', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  seed: text('seed').notNull(),
  difficulty: text('difficulty').notNull().default('Survival Nusantara'),
  dayCount: integer('day_count').notNull().default(1),
  timeOfDay: doublePrecision('time_of_day').notNull().default(8.5), // 0.0 to 24.0
  weather: text('weather').notNull().default('Cerah'), // 'Cerah' | 'Mendung' | 'Hujan' | 'Kabut' | 'Badai'
  zombieDensity: text('zombie_density').notNull().default('Normal'),
  lootAbundance: text('loot_abundance').notNull().default('Normal'),
  status: text('status').notNull().default('online'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 4. characters
export const characters = pgTable('characters', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  worldId: integer('world_id').references(() => worlds.id),
  name: text('name').notNull(),
  gender: text('gender').notNull().default('Pria'),
  profession: text('profession').notNull().default('Mekanik Bengkel'),
  appearanceJson: text('appearance_json').notNull(),
  posX: doublePrecision('pos_x').notNull().default(0),
  posY: doublePrecision('pos_y').notNull().default(0),
  direction: doublePrecision('direction').notNull().default(0),
  isAlive: boolean('is_alive').notNull().default(true),
  survivalSeconds: integer('survival_seconds').notNull().default(0),
  zombieKills: integer('zombie_kills').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

// 5. character_stats
export const characterStats = pgTable('character_stats', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id')
    .references(() => characters.id)
    .notNull()
    .unique(),
  health: doublePrecision('health').notNull().default(100),
  hunger: doublePrecision('hunger').notNull().default(88),
  thirst: doublePrecision('thirst').notNull().default(90),
  fatigue: doublePrecision('fatigue').notNull().default(12),
  stamina: doublePrecision('stamina').notNull().default(100),
  stress: doublePrecision('stress').notNull().default(10),
  panic: doublePrecision('panic').notNull().default(0),
  bodyTemp: doublePrecision('body_temp').notNull().default(36.8),
  infection: doublePrecision('infection').notNull().default(0),
  pain: doublePrecision('pain').notNull().default(0),
  skillsJson: text('skills_json').notNull(),
});

// 6. items
export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  weight: doublePrecision('weight').notNull().default(0.5),
  stackLimit: integer('stack_limit').notNull().default(10),
  maxDurability: integer('max_durability').notNull().default(100),
  rarity: text('rarity').notNull().default('Common'),
  effectsJson: text('effects_json').notNull().default('{}'),
  spoilHours: integer('spoil_hours').notNull().default(0),
});

// 7. inventories
export const inventories = pgTable('inventories', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id')
    .references(() => characters.id)
    .notNull()
    .unique(),
  maxWeight: doublePrecision('max_weight').notNull().default(25.0),
  gridCols: integer('grid_cols').notNull().default(6),
  gridRows: integer('grid_rows').notNull().default(5),
});

// 8. inventory_items
export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  inventoryId: integer('inventory_id')
    .references(() => inventories.id)
    .notNull(),
  itemCode: text('item_code').notNull(),
  quantity: integer('quantity').notNull().default(1),
  slotIndex: integer('slot_index').notNull().default(0),
  durability: integer('durability').notNull().default(100),
  isEquipped: boolean('is_equipped').notNull().default(false),
  expiresAt: text('expires_at'),
});

// 9. world_chunks
export const worldChunks = pgTable('world_chunks', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  chunkX: integer('chunk_x').notNull(),
  chunkY: integer('chunk_y').notNull(),
  zoneType: text('zone_type').notNull(),
  tilesJson: text('tiles_json').notNull(),
  exploredByJson: text('explored_by_json').notNull().default('[]'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 10. structures
export const structures = pgTable('structures', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  chunkX: integer('chunk_x').notNull(),
  chunkY: integer('chunk_y').notNull(),
  type: text('type').notNull(),
  name: text('name').notNull(),
  boundsJson: text('bounds_json').notNull(),
});

// 11. buildings
export const buildings = pgTable('buildings', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  builderCharacterId: integer('builder_character_id'),
  type: text('type').notNull(),
  tileX: integer('tile_x').notNull(),
  tileY: integer('tile_y').notNull(),
  health: integer('health').notNull().default(150),
  maxHealth: integer('max_health').notNull().default(150),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 12. containers
export const containers = pgTable('containers', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  chunkX: integer('chunk_x').notNull(),
  chunkY: integer('chunk_y').notNull(),
  type: text('type').notNull(),
  name: text('name').notNull(),
  tileX: integer('tile_x').notNull(),
  tileY: integer('tile_y').notNull(),
  isLocked: boolean('is_locked').notNull().default(false),
});

// 13. container_items
export const containerItems = pgTable('container_items', {
  id: serial('id').primaryKey(),
  containerId: integer('container_id')
    .references(() => containers.id)
    .notNull(),
  itemCode: text('item_code').notNull(),
  quantity: integer('quantity').notNull().default(1),
  durability: integer('durability').notNull().default(100),
});

// 14. zombies
export const zombies = pgTable('zombies', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  chunkX: integer('chunk_x').notNull(),
  chunkY: integer('chunk_y').notNull(),
  archetype: text('archetype').notNull().default('shambler'),
  posX: doublePrecision('pos_x').notNull(),
  posY: doublePrecision('pos_y').notNull(),
  health: integer('health').notNull().default(80),
  state: text('state').notNull().default('Wandering'),
});

// 15. vehicles
export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id)
    .notNull(),
  type: text('type').notNull(), // 'motor' | 'mobil' | 'pickup' | 'van' | 'truk'
  name: text('name').notNull(),
  posX: doublePrecision('pos_x').notNull(),
  posY: doublePrecision('pos_y').notNull(),
  fuel: doublePrecision('fuel').notNull().default(65),
  battery: doublePrecision('battery').notNull().default(80),
  engineHealth: doublePrecision('engine_health').notNull().default(85),
  tireCondition: doublePrecision('tire_condition').notNull().default(90),
  isLocked: boolean('is_locked').notNull().default(false),
  trunkJson: text('trunk_json').notNull().default('[]'),
});

// 16. multiplayer_servers
export const multiplayerServers = pgTable('multiplayer_servers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  hostUserId: integer('host_user_id'),
  worldId: integer('world_id').references(() => worlds.id),
  maxPlayers: integer('max_players').notNull().default(16),
  currentPlayers: integer('current_players').notNull().default(1),
  isPrivate: boolean('is_private').notNull().default(false),
  passwordHash: text('password_hash'),
  difficulty: text('difficulty').notNull().default('Survival Nusantara'),
  zombiePopulation: text('zombie_population').notNull().default('Tinggi'),
  dayLengthMinutes: integer('day_length_minutes').notNull().default(24),
  lootAbundance: text('loot_abundance').notNull().default('Normal'),
  pvpEnabled: boolean('pvp_enabled').notNull().default(false),
  saveIntervalSec: integer('save_interval_sec').notNull().default(60),
  status: text('status').notNull().default('online'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 17. player_sessions
export const playerSessions = pgTable('player_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  characterId: integer('character_id').references(() => characters.id),
  serverId: integer('server_id').references(() => multiplayerServers.id),
  connectedAt: timestamp('connected_at').defaultNow(),
  lastPingMs: integer('last_ping_ms').notNull().default(24),
  ipHash: text('ip_hash').notNull().default('local'),
});

// 18. crafting_recipes
export const craftingRecipes = pgTable('crafting_recipes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  ingredientsJson: text('ingredients_json').notNull(),
  resultItemCode: text('result_item_code').notNull(),
  resultQty: integer('result_qty').notNull().default(1),
  requiredSkill: text('required_skill').notNull().default('Survival'),
  craftTimeSec: integer('craft_time_sec').notNull().default(3),
});

// 19. crafting_progress
export const craftingProgress = pgTable('crafting_progress', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id').references(() => characters.id),
  recipeCode: text('recipe_code').notNull(),
  startedAt: timestamp('started_at').defaultNow(),
  completedAt: timestamp('completed_at'),
  status: text('status').notNull().default('completed'),
});

// 20. farming_plots
export const farmingPlots = pgTable('farming_plots', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id').references(() => worlds.id),
  characterId: integer('character_id').references(() => characters.id),
  tileX: integer('tile_x').notNull(),
  tileY: integer('tile_y').notNull(),
  cropType: text('crop_type').notNull(), // 'Cabai' | 'Kangkung' | 'Bayam' | 'Jagung' | 'Singkong' | 'Pisang' | 'Ubi' | 'Tomat'
  growthStage: integer('growth_stage').notNull().default(1), // 1..4
  waterLevel: integer('water_level').notNull().default(80),
  health: integer('health').notNull().default(100),
  plantedAt: timestamp('planted_at').defaultNow(),
});

// 21. achievements
export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  code: text('code').notNull(),
  title: text('title').notNull(),
  unlockedAt: timestamp('unlocked_at').defaultNow(),
});

// 22. game_settings
export const gameSettings = pgTable('game_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .unique(),
  graphicsPreset: text('graphics_preset').notNull().default('AUTO'), // 'LOW' | 'MEDIUM' | 'HIGH' | 'AUTO'
  masterVolume: integer('master_volume').notNull().default(80),
  sfxVolume: integer('sfx_volume').notNull().default(85),
  ambientVolume: integer('ambient_volume').notNull().default(70),
  keybindsJson: text('keybinds_json').notNull().default('{}'),
});

// 23. audit_logs
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id'),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(playerProfiles, {
    fields: [users.id],
    references: [playerProfiles.userId],
  }),
  characters: many(characters),
}));

// ============================================================================
// AFTERFALL MULTIPLAYER LOBBY, FRIENDS & PARTY SYSTEM TABLES
// ============================================================================

// 24. mp_players
export const mpPlayers = pgTable('mp_players', {
  id: serial('id').primaryKey(),
  playerId: text('player_id').notNull().unique(),
  username: text('username').notNull(),
  friendCode: text('friend_code').notNull(),
  survivorName: text('survivor_name').notNull(),
  avatar: text('avatar').notNull().default('default'),
  appearanceJson: text('appearance_json').notNull().default('{}'),
  onlineStatus: text('online_status').notNull().default('online'), // 'online' | 'in_lobby' | 'in_match' | 'offline'
  currentPartyId: text('current_party_id'),
  currentMatchId: text('current_match_id'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 25. mp_friends
export const mpFriends = pgTable('mp_friends', {
  id: serial('id').primaryKey(),
  playerId: text('player_id').notNull(),
  friendPlayerId: text('friend_player_id').notNull(),
  status: text('status').notNull().default('accepted'), // 'pending' | 'accepted'
  createdAt: timestamp('created_at').defaultNow(),
});

// 26. mp_parties
export const mpParties = pgTable('mp_parties', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  hostId: text('host_id').notNull(),
  modeId: text('mode_id').notNull().default('squad_survival'),
  mapId: text('map_id').notNull().default('abandoned_city'),
  maxPlayers: integer('max_players').notNull().default(4),
  isPrivate: boolean('is_private').notNull().default(false),
  status: text('status').notNull().default('lobby'), // 'lobby' | 'loading' | 'in_match'
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 27. mp_party_members
export const mpPartyMembers = pgTable('mp_party_members', {
  id: serial('id').primaryKey(),
  partyId: text('party_id').notNull(),
  playerId: text('player_id').notNull(),
  slotIndex: integer('slot_index').notNull().default(0),
  role: text('role').notNull().default('member'), // 'host' | 'member'
  isReady: boolean('is_ready').notNull().default(false),
  joinedAt: timestamp('joined_at').defaultNow(),
});

// 28. mp_invitations
export const mpInvitations = pgTable('mp_invitations', {
  id: text('id').primaryKey(),
  partyId: text('party_id').notNull(),
  senderId: text('sender_id').notNull(),
  receiverId: text('receiver_id').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'declined' | 'expired'
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 29. mp_game_modes
export const mpGameModes = pgTable('mp_game_modes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  minPlayers: integer('min_players').notNull().default(1),
  maxPlayers: integer('max_players').notNull().default(4),
  prepSeconds: integer('prep_seconds').notNull().default(180),
  isPrivate: boolean('is_private').notNull().default(false),
});

// 30. mp_maps
export const mpMaps = pgTable('mp_maps', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  locationId: text('location_id').notNull(),
  spawnX: doublePrecision('spawn_x').notNull().default(26),
  spawnZ: doublePrecision('spawn_z').notNull().default(8),
  threatLabel: text('threat_label').notNull().default('Tinggi'),
});

// 31. mp_match_sessions
export const mpMatchSessions = pgTable('mp_match_sessions', {
  id: text('id').primaryKey(),
  partyId: text('party_id').notNull(),
  roomId: text('room_id').notNull(),
  modeId: text('mode_id').notNull(),
  mapId: text('map_id').notNull(),
  seed: integer('seed').notNull(),
  status: text('status').notNull().default('loading'), // 'loading' | 'active' | 'ended'
  participantsJson: text('participants_json').notNull().default('[]'),
  startedAt: timestamp('started_at').defaultNow(),
  endedAt: timestamp('ended_at'),
});
