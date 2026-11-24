# DATABASE DESIGN & ERD
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Mengapa Cloud SQL for PostgreSQL + Drizzle ORM Dipilih?
1. **Integritas Transaksional (ACID)**: Operasi pemindahan item antara kontainer dunia dan inventaris pemain (`container_items` <-> `inventory_items`) wajib bersifat atomik agar tidak terjadi *item duplication exploit* saat dua pemain mengambil barang secara bersamaan di multiplayer.
2. **Chunk-Based Persistence**: Dunia tidak disimpan sebagai satu blob raksasa, melainkan dipartisi per baris di `world_chunks` dengan composite index `(world_id, chunk_x, chunk_y)`.
3. **Kueri Relasional & Audit**: Memudahkan manajemen role admin, pencatatan *audit logs*, statistik karakter, dan filter server multiplayer.

### 2. Daftar 23 Tabel Entitas PostgreSQL (`src/db/schema.ts`)
1. `users`: Identitas utama akun (`id`, `uid` Firebase Auth unik, `email`, `role`, `status`, `created_at`).
2. `player_profiles`: Profil publik pemain (`user_id`, `username`, `avatar_url`, `total_survival_seconds`, `total_zombie_kills`, `level`, `last_world_id`).
3. `characters`: Data karakter (`id`, `user_id`, `world_id`, `name`, `gender`, `appearance_json`, `pos_x`, `pos_y`, `direction`, `is_alive`).
4. `character_stats`: 10 atribut survival (`character_id`, `health`, `hunger`, `thirst`, `fatigue`, `stamina`, `stress`, `panic`, `body_temp`, `infection`, `pain`, `skills_json`).
5. `items`: Katalog master item (`id`, `code`, `name`, `category`, `description`, `weight`, `stack_limit`, `max_durability`, `rarity`, `effects_json`, `spoil_hours`).
6. `inventories`: Kontainer inventaris milik karakter (`id`, `character_id`, `max_weight`, `grid_cols`, `grid_rows`).
7. `inventory_items`: Instance item di dalam inventaris (`id`, `inventory_id`, `item_code`, `quantity`, `slot_index`, `durability`, `is_equipped`, `expires_at`).
8. `worlds`: Instance dunia survival (`id`, `name`, `seed`, `difficulty`, `day_count`, `time_of_day`, `weather`, `zombie_density`, `loot_abundance`, `status`).
9. `world_chunks`: Data chunk 16x16 (`id`, `world_id`, `chunk_x`, `chunk_y`, `zone_type`, `tiles_json`, `explored_by_json`, `updated_at`).
10. `structures`: Struktur statis peta (`id`, `world_id`, `chunk_x`, `chunk_y`, `type`, `name`, `bounds_json`).
11. `buildings`: Bangunan/barikade yang dibangun pemain (`id`, `world_id`, `builder_character_id`, `type`, `tile_x`, `tile_y`, `health`, `max_health`, `metadata_json`).
12. `containers`: Kontainer loot dunia (`id`, `world_id`, `chunk_x`, `chunk_y`, `type`, `name`, `tile_x`, `tile_y`, `is_locked`).
13. `container_items`: Isi item di dalam kontainer dunia (`id`, `container_id`, `item_code`, `quantity`, `durability`).
14. `zombies`: Status zombie persisten di chunk aktif (`id`, `world_id`, `chunk_x`, `chunk_y`, `archetype`, `pos_x`, `pos_y`, `health`, `state`).
15. `vehicles`: Kendaraan di dunia (`id`, `world_id`, `type`, `name`, `pos_x`, `pos_y`, `fuel`, `battery`, `engine_health`, `tire_condition`, `is_locked`, `trunk_json`).
16. `multiplayer_servers`: Daftar ruang server (`id`, `name`, `description`, `host_user_id`, `world_id`, `max_players`, `current_players`, `is_private`, `password_hash`, `difficulty`, `pvp_enabled`, `status`).
17. `player_sessions`: Sesi koneksi aktif (`id`, `user_id`, `character_id`, `server_id`, `connected_at`, `last_ping_ms`, `ip_hash`).
18. `crafting_recipes`: Daftar resep crafting (`id`, `code`, `name`, `category`, `ingredients_json`, `result_item_code`, `result_qty`, `required_skill`, `craft_time_sec`).
19. `crafting_progress`: Antrean proses crafting (`id`, `character_id`, `recipe_code`, `started_at`, `completed_at`, `status`).
20. `farming_plots`: Petak pertanian pemain (`id`, `world_id`, `character_id`, `tile_x`, `tile_y`, `crop_type`, `growth_stage`, `water_level`, `health`, `planted_at`).
21. `achievements`: Pencapaian pemain (`id`, `user_id`, `code`, `title`, `unlocked_at`).
22. `game_settings`: Pengaturan grafis, audio, dan keybind pengguna (`id`, `user_id`, `graphics_preset`, `master_volume`, `sfx_volume`, `ambient_volume`, `keybinds_json`).
23. `audit_logs`: Catatan keamanan & aksi admin (`id`, `actor_user_id`, `action`, `target_type`, `target_id`, `details_json`, `created_at`).

### 3. Strategi Migrasi & Backup
- **Migrasi Skema**: Dikelola menggunakan `drizzle-kit` (`src/db/drizzle.config.ts`) melalui pengguna admin `SQL_ADMIN_USER` dan diverifikasi terhadap `information_schema.columns`.
- **Strategi Backup**: Snapshot otomatis Cloud SQL harian ditambah fitur *World Snapshot Export/Checkpoint* pada panel Admin yang mencatat status dunia ke tabel dan log audit secara berkala.
