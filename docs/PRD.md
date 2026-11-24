# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Ringkasan Eksekutif
**PROJECT ZOMBIED: INDONESIA SURVIVAL** adalah game *browser-based isometric zombie survival sandbox* yang menghadirkan kedalaman simulasi bertahan hidup ala *Project Zomboid* dengan latar belakang geografis, arsitektur, dan budaya lokal Indonesia. Pemain dapat langsung bermain melalui browser (Desktop maupun Mobile) tanpa instalasi klien tambahan, didukung penyimpanan persisten **Cloud SQL (PostgreSQL)**, autentikasi **Firebase Authentication (Google OAuth)**, serta arsitektur multiplayer **Server-Authoritative WebSocket**.

### 2. Tujuan Produk
1. **Aksesibilitas Instan**: Berjalan mulus di browser modern dengan target 60 FPS pada perangkat menengah dan >= 30 FPS pada perangkat low-end/software WebGL.
2. **Identitas Lokal Indonesia yang Kuat**: Menghadirkan 20 zona arsitektur khas Indonesia (Warung Kelontong, Pasar Tradisional, Puskesmas, RSUD, Ruko, SPBU, Persawahan, Hutan Tropis, Pos Kamling, Gudang Logistik, dll.) beserta item autentik (Mi Instan, Air Mineral, Beras, Parang, Bensin Pertalite, Jamu, dll.).
3. **Kedalaman Simulasi Survival**: 10 atribut fisiologis & psikologis karakter (Health, Hunger, Thirst, Fatigue, Stamina, Stress, Panic, Body Temperature, Infection, Pain) yang saling memengaruhi mekanik permainan.
4. **Persistensi Penuh & Anti-Cheat**: Seluruh data akun, karakter, inventaris, bangunan, dan *world chunk* disimpan secara transaksional di PostgreSQL.

### 3. Target Pengguna & Platform
- **Platform**: Browser Desktop/Laptop (Chrome, Edge, Firefox, Safari) & Browser Mobile (Android/iOS dengan Virtual Joystick dan tombol aksi layar sentuh).
- **Segmen Pemain**: Penggemar *hardcore survival sandbox*, *co-op base building*, dan eksplorasi dunia terbuka.

### 4. Fitur Utama
- **Character Creator**: Kustomisasi nama, jenis kelamin, gaya rambut, warna rambut, warna kulit, pakaian, dan profesi awal (Mekanik Bengkel, Perawat Puskesmas, Petani, Satpam, Pramuka).
- **Chunk-Based Isometric World Engine**: Streaming chunk 16x16 tile secara dinamis, *frustum culling*, *instanced meshes*, dan *adaptive render quality* (LOW, MEDIUM, HIGH, AUTO).
- **10-State Zombie AI**: State machine lengkap (`Idle`, `Wandering`, `Hearing`, `Investigating`, `Detecting`, `Chasing`, `Attacking`, `Searching`, `Returning`, `Dead`) dengan propagasi suara tembakan, kendaraan, dan aktivitas bangunan.
- **Grid Inventory & Container Looting**: Drag/transfer item, *split stack*, *equip/unequip*, kapasitas berat (kg), *durability*, dan *expiration* makanan.
- **Crafting, Base Building & Tropical Farming**: Pembuatan barikade, dinding, kotak penyimpanan, api unggun, serta bercocok tanam tanaman lokal (Cabai, Kangkung, Singkong, Jagung, Tomat).
- **Kendaraan fungsional**: Sepeda motor bebek, Mobil keluarga, Pickup logistik, Van ambulans, dan Truk dengan simulasi mesin, bahan bakar, aki, kondisi ban, bagasi, dan tabrakan.
- **Multiplayer Co-op & Server Browser**: Pembuatan server publik/privat, sinkronisasi posisi, zombie, kontainer bersama, chat realtime, dan *cooperative base building*.
- **RBAC Admin Dashboard**: Panel administrasi berbasis role (`super_admin`, `game_admin`, `moderator`) untuk mengelola pemain, server, dunia, populasi zombie, item, dan *audit logs*.
