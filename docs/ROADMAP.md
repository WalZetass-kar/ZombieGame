# IMPLEMENTATION ROADMAP
## PROJECT ZOMBIED: INDONESIA SURVIVAL

- **PHASE 1 — FOUNDATION**: Setup project, Three.js Isometric Engine, kamera isometric dengan smooth damping & zoom, karakter kustom, pergerakan 8-arah, collision bangunan, dan peta Kabupaten Banyuasin (20 zona khas Indonesia).
- **PHASE 2 — CORE GAMEPLAY**: 10-state Zombie AI dengan 3 archetype berbeda, sistem combat melee & senjata api dengan propagasi suara, 10 atribut survival karakter, grid inventory, dan sistem looting kontainer.
- **PHASE 3 — WORLD SYSTEM**: Bangunan dengan interior & kontainer spesifik (Warung, Puskesmas, Bengkel, SPBU, Pasar, Gudang), siklus waktu Pagi-Siang-Sore-Malam, cuaca tropis Indonesia, Fog-of-War Chunk Map, dan integrasi Google Maps Regional Outbreak Recon.
- **PHASE 4 — SURVIVAL SYSTEM**: Sistem Crafting, Base Building (Barikade, Dinding, Kotak Penyimpanan, Api Unggun), Pertanian Tanaman Lokal (Cabai, Kangkung, Singkong, Jagung), Memasak, 11 Skill Progression, dan Kendaraan fungsional.
- **PHASE 5 — BACKEND & DATABASE**: Skema Cloud SQL PostgreSQL (23 tabel) dengan Drizzle ORM, Firebase Auth, penyimpanan persisten karakter, inventaris, dan chunk dunia.
- **PHASE 6 — MULTIPLAYER**: Server-authoritative WebSocket server, Server Browser, Create/Join Server, sinkronisasi pemain/zombie/bangunan, chat co-op, dan validasi anti-cheat.
- **PHASE 7 — WEBSITE & ADMIN DASHBOARD**: Title Screen dengan Live Isometric World Camera Tour, Character Creator, Main Menu, dan RBAC Admin Dashboard.
- **PHASE 8 & 9 — OPTIMIZATION & QA**: Deteksi `isSoftwareGl`, Adaptive Graphics Settings (LOW/MEDIUM/HIGH/AUTO), kontrol layar sentuh Mobile, unit testing (`node:test`), dan verifikasi browser nyata dengan Playwright.
