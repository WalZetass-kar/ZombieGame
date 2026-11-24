# SECURITY PLAN
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Autentikasi & Manajemen Sesi
- Menggunakan **Firebase Authentication (Google Sign-In via Popup)** di sisi client dan **Firebase Admin SDK (`adminAuth.verifyIdToken`)** di sisi server.
- Token autentikasi disimpan di memori aplikasi (tidak pernah mengekspos secret key atau credential database di `localStorage` atau bundle frontend).

### 2. Role-Based Access Control (RBAC)
- Setiap akun memiliki kolom `role` di tabel PostgreSQL `users` (`survivor`, `moderator`, `game_admin`, `super_admin`).
- Seluruh endpoint `/api/admin/*` dilindungi oleh middleware server yang memverifikasi token dan peran pengguna serta mencatat setiap aksi ke tabel `audit_logs`.

### 3. Validasi Anti-Cheat & Input Sanitization
1. **Movement Speed Validation**: Server menolak perubahan koordinat yang melebihi batas kecepatan lari/kendaraan (`maxDeltaPos = maxSpeed * dt * 1.25`).
2. **Anti-Item Duplication**: Client tidak dapat menambahkan item secara langsung; penambahan item ke inventaris hanya terjadi melalui validasi loot kontainer atau resep crafting di server.
3. **SQL Injection & XSS Protection**: Seluruh query database menggunakan parameterisasi **Drizzle ORM** (tanpa string interpolation SQL mentah), dan seluruh pesan chat/nama karakter disanitasi dari tag HTML berbahaya.
4. **Rate Limiting**: Pembatasan frekuensi request per koneksi WebSocket dan REST API untuk mencegah *flooding*.
