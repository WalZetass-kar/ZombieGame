# TECHNICAL ARCHITECTURE
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Keputusan & Alasan Pemilihan Teknologi

| Lapisan | Teknologi Pilihan | Alasan Teknis |
| :--- | :--- | :--- |
| **Game Engine & Isometric Renderer** | **Three.js (Orthographic Isometric 3D/2.5D Engine)** + **TypeScript** | Memberikan pencahayaan *day-night cycle* dinamis, bayangan real-time, *InstancedMesh* untuk ratusan pohon/objek/zombie dalam 1 draw call, serta deteksi otomatis `isSoftwareGl` untuk menjaga frame rate tinggi di perangkat tanpa GPU diskrit. |
| **Frontend UI & HUD** | **React 19 + Tailwind CSS v4** | Memisahkan state UI (Inventory, Crafting, Map, Admin Dashboard) dari *60Hz game loop* menggunakan `useRef` dan DOM mutasi langsung sehingga tidak terjadi re-render React saat frame simulasi berjalan. |
| **Geospatial Recon Map** | **Google Maps Platform (`@vis.gl/react-google-maps`)** + **In-Game Chunk Fog-of-War Canvas Map** | Menggabungkan peta taktis satelit Indonesia (dengan `AdvancedMarkerElement`) untuk pemantauan zona wabah regional serta peta *chunk-based Fog of War* untuk navigasi jalan/bangunan lokal. |
| **Backend Server** | **Node.js + Express 4 (`server.ts`)** | Menjalankan REST API terautentikasi dan server WebSocket pada port 3000 yang sama dengan aplikasi frontend. |
| **Multiplayer Engine** | **Native WebSocket (`ws`) Server-Authoritative Engine** | Protokol paket ringan berbasis event (`player:input`, `world:snapshot`, `combat:hit`, `container:loot`, `structure:build`, `chat:message`) dengan validasi server penuh dan *rate-limiting*. |
| **Database Utama** | **Google Cloud SQL for PostgreSQL + Drizzle ORM** | Menyediakan transaksi ACID untuk mencegah duplikasi item (*anti-duplication*), penyimpanan *world chunk* terindeks, relasi akun-karakter-inventaris yang kuat, serta migrasi skema yang terkelola melalui `drizzle-kit`. |
| **Autentikasi** | **Firebase Authentication (Google OAuth) + Firebase Admin SDK** | Verifikasi token JWT (`verifyIdToken`) secara kriptografis di sisi server tanpa pernah menyimpan password mentah. |

### 2. Arsitektur Chunk & Optimasi Performa
- **Ukuran Dunia & Chunk**: Dunia dibagi ke dalam grid *chunk* berukuran `16 x 16` tile (setiap tile = `2m x 2m`).
- **Active Chunk Window**: Hanya `3 x 3` chunk di sekitar posisi pemain yang dirender secara aktif. Chunk di luar radius segera di-*unload* ke pool memori.
- **Zero-GC Game Loop**: Seluruh perhitungan vektor (`Vector3`, `Matrix4`, `Color`) dan partikel menggunakan *pre-allocated ring buffer* di luar `requestAnimationFrame`.
- **Zombie AI Throttling**:
  - Jarak `< 20m`: Update AI penuh setiap frame.
  - Jarak `20m - 45m`: Update AI setiap 4 frame.
  - Jarak `> 45m`: Mode *hibernation/spatial summary*.

### 3. Struktur Direktori Modular
```text
/
├── server.ts                         # Express HTTP + WebSocket Server-Authoritative Host
├── firebase-applet-config.json       # Konfigurasi Firebase Auth OAuth
├── docs/                             # Dokumentasi PRD, GDD, Architecture, Database, Security
├── src/
│   ├── db/
│   │   ├── schema.ts                 # Skema PostgreSQL (23 tabel entitas) dengan Drizzle ORM
│   │   ├── drizzle.config.ts         # Konfigurasi migrasi Drizzle Kit
│   │   ├── index.ts                  # Connection Pool PostgreSQL (Object Method)
│   │   └── repository.ts             # Transaksi database & query layer terproteksi
│   ├── lib/
│   │   ├── firebase.ts               # Inisialisasi Firebase Client Auth (Google Popup)
│   │   └── firebase-admin.ts         # Inisialisasi Firebase Admin SDK
│   ├── middleware/
│   │   └── auth.ts                   # Middleware verifikasi JWT & Role-Based Access Control
│   ├── game/
│   │   ├── types.ts                  # Definisi tipe karakter, item, zombie, bangunan, kendaraan
│   │   ├── itemsData.ts              # Katalog item khas Indonesia, senjata, tanaman, resep crafting
│   │   ├── worldGen.ts               # Generator deterministik 20 zona Indonesia berbasis chunk
│   │   ├── rules.ts                  # Logika murni survival, AI state machine, combat, crafting
│   │   ├── rules.test.ts             # Unit test deterministik (node:test)
│   │   ├── sound.ts                  # Procedural Web Audio API synthesizer (hujan, langkah, senjata)
│   │   └── IsometricEngine.tsx       # Three.js Isometric WebGL Renderer dengan software-GL pacing
│   └── components/
│       ├── TitleScreen.tsx           # Title Screen & Landing Overview + Character Creator
│       ├── GameHUD.tsx               # Perimeter HUD & Collapsible Bottom Tactical Dock
│       ├── InventoryModal.tsx        # Grid Inventory, Container Looting & Split/Equip
│       ├── CraftingBuildingModal.tsx # Resep Crafting, Base Building & Farming
│       ├── WorldMapModal.tsx         # Fog-of-War Chunk Map + Google Maps Regional Recon
│       ├── MultiplayerModal.tsx      # Server Browser, Create/Join Server & Co-op Trading/Chat
│       └── AdminDashboardModal.tsx   # Panel Admin RBAC (Players, Worlds, Zombies, Items, Audit Logs)
```
