# MULTIPLAYER ARCHITECTURE
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Prinsip Server-Authoritative
Server memegang kendali tunggal atas kebenaran state permainan (*Single Source of Truth*):
- Client hanya mengirimkan **intent/input** (`player:move_intent`, `combat:attack_intent`, `loot:transfer_intent`, `build:place_intent`, `chat:send`).
- Server memvalidasi kecepatan maksimum per detik, jarak interaksi (`<= 3.5m`), cooldown senjata, dan ketersediaan item di database sebelum menyiarkan pembaruan ke seluruh pemain di dalam ruang server yang sama.

### 2. Protokol Sinkronisasi WebSocket (`/ws`)
1. **Handshake & Autentikasi**:
   - Saat terkoneksi, client mengirimkan pesan `auth:join` dengan `serverId`, `characterId`, dan Firebase ID Token (atau sesi penyintas terverifikasi).
   - Server mengirimkan `world:init` yang berisi daftar pemain aktif, struktur bangunan, kontainer di chunk sekitar, kendaraan, dan posisi zombie.
2. **Delta Broadcast (20Hz Server Tick)**:
   - Server hanya menyiarkan perubahan (*delta updates*) untuk posisi pemain, animasi, perubahan status zombie, dan pembangunan barikade.
3. **Idempotency & Reconnection**:
   - Setiap objek memiliki `id` unik (`string`). Handler di sisi client memeriksa keberadaan ID sebelum menambah objek baru untuk mencegah duplikasi saat *auto-reconnect*.

### 3. Anti-Duplication & Co-op Containers
- Ketika Pemain A mengambil *Mi Instan* dari kontainer Warung, server memproses pemindahan item secara atomik menggunakan lock memori server + transaksi PostgreSQL, lalu menyiarkan event `container:updated` ke Pemain B yang sedang membuka kontainer yang sama.
