# GAME DESIGN DOCUMENT (GDD)
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Latar Belakang Dunia: "Kabupaten Banyuasin — Hari ke-14 Wabah"
Wabah patogen neuro-tropis *Nusantara-7* menyebar cepat melalui jalur logistik dan pasar tradisional. Dalam 72 jam, jaringan komunikasi terputus, gardu listrik PLN padam secara bertahap, dan pasokan air bersih PDAM berhenti mengalir. Pemain adalah salah satu penyintas di wilayah fiktif **Kabupaten Banyuasin**, sebuah kawasan yang memadukan pusat kota kecil, gang permukiman padat, pasar tradisional, puskesmas, SPBU, persawahan, hingga hutan tropis.

### 2. Zona & Landmark Dunia (20 Lokasi Khas Indonesia)
1. **Kota Kecil (Alun-Alun & Jalan Raya Provinsi)**: Poros utama penghubung antarwilayah dengan kendaraan terlantar.
2. **Perumahan Warga**: Rumah bata merah beratap genteng tanah liat dengan teras dan pagar besi.
3. **Gang Sempit Permukiman**: Jalur sempit berisiko tinggi untuk penyergapan zombie namun kaya jalan pintas.
4. **Pasar Tradisional**: Kios-kios sayur, beras, dan bumbu dengan stok bahan pangan segar yang cepat membusuk.
5. **Warung Kelontong**: Etalase kaca berisi Mi Instan, Air Mineral, Sarden Kaleng, Korek Api, dan makanan ringan.
6. **Minimarket Modern**: Rak logistik dengan makanan kemasan, baterai, dan minuman isotonik.
7. **Puskesmas Kecamatan**: Sumber utama Perban Steril, Antiseptik, Antibiotik, dan Obat Pereda Nyeri.
8. **Rumah Sakit Umum Daerah (RSUD)**: Bangunan besar dengan stok medis langka namun kepadatan zombie sangat tinggi.
9. **Sekolah Negeri**: Ruang kelas dan perpustakaan berisi buku keahlian (*Skill Books*) dan tas ransel.
10. **Kantor Pemerintahan (Kantor Camat)**: Dokumen evakuasi, radio komunikasi frekuensi darurat, dan peta wilayah.
11. **SPBU Pertamina**: Pompa bahan bakar, Jeriken Bensin, oli mesin, dan ruang penyimpanan.
12. **Terminal Bus**: Area terbuka luas dengan kendaraan bus, van, dan bengkel darurat.
13. **Bengkel Motor & Mobil**: Kunci Inggris, Obeng, Palu, Dongkrak, Aki Kendaraan, dan Suku Cadang.
14. **Perkebunan Warga**: Kebun pisang, kelapa, dan singkong di pinggiran kota.
15. **Persawahan**: Hamparan sawah terbuka dengan visibilitas jauh dan irigasi air.
16. **Hutan Tropis**: Pepohonan bambu, kelapa, dan kayu keras untuk sumber *logging* dan *foraging*.
17. **Area Industri**: Pabrik pengolahan dengan material logam, generator, dan kawat berduri.
18. **Pos Keamanan (Pos Kamling & Polsek)**: Tongkat keamanan, senter taktis, pistol dinas, dan amunisi 9mm.
19. **Gudang Logistik Bulog**: Karung Beras 5kg, kotak kayu, paku, dan peralatan konstruksi.
20. **Jalan Penghubung Antardaerah**: Jalan aspal dua lajur yang menghubungkan seluruh sektor chunk.

### 3. Sistem Atribut Karakter (10 Atribut)
| Atribut | Rentang | Dampak Gameplay |
| :--- | :--- | :--- |
| **Health** | 0 - 100 | Jika mencapai 0, karakter tewas (Game Over). Berkurang akibat serangan, pendarahan, kelaparan ekstrem, atau infeksi. |
| **Hunger** | 0 - 100 | Nilai tinggi (100 = kenyang, 0 = kelaparan). Di bawah 30 mengurangi regenerasi Stamina & kekuatan pukul. |
| **Thirst** | 0 - 100 | Nilai tinggi (100 = terhidrasi, 0 = dehidrasi). Di bawah 25 mempercepat kelelahan dan menurunkan Health perlahan. |
| **Fatigue** | 0 - 100 | Nilai tinggi = semakin lelah. Di atas 70 menurunkan kecepatan gerak dan jarak pandang. |
| **Stamina** | 0 - 100 | Terkuras saat berlari (*sprint*) dan mengayunkan senjata melee. Pulih saat diam atau berjalan. |
| **Stress** | 0 - 100 | Meningkat saat berada di dekat banyak zombie atau terluka. Menurunkan efisiensi crafting. |
| **Panic** | 0 - 100 | Meningkat drastis saat dikejar gerombolan zombie. Mengurangi akurasi tembakan dan peluang *critical hit*. |
| **Body Temp** | 35.0°C - 41.0°C | Normal 36.8°C. Hujan badai malam menurunkan suhu; infeksi atau lari di siang terik menaikkan suhu. |
| **Infection** | 0 - 100% | Gigitan/cakaran zombie memiliki risiko infeksi. Jika mencapai 100%, menyebabkan kematian dan reanimasi. |
| **Pain** | 0 - 100 | Akibat luka fisik. Mengurangi kecepatan serangan dan akurasi hingga diobati dengan analgesik/perban. |

### 4. Sistem Zombie AI & Archetypes
Sesuai standar gameplay:
1. **Pejalan Biasa (Shambler)**: Kecepatan sedang, bereaksi terhadap visual (kerucut pandang) dan suara.
2. **Pelari Terinfeksi (Sprinter / Brutal)**: Cepat, agresif, memiliki *windup telegraph* merah sebelum menerjang.
3. **Penyerbu Barikade (Hulk / Tanker)**: Lambat namun memiliki damage tinggi terhadap pintu, barikade kayu, dan kendaraan.

### 5. Sistem Waktu & Cuaca Tropis
- **Siklus Waktu**: 1 jam dunia game = 60 detik waktu nyata (dapat dikonfigurasi di server). Fase: Pagi (06:00-11:00), Siang (11:00-15:00), Sore (15:00-18:00), Malam (18:00-06:00).
- **Cuaca Tropis**: Cerah, Mendung, Hujan Deras, Kabut Pagi, dan Badai Petir. Hujan mengisi plot pertanian namun mengurangi jarak pandang dan meredam suara langkah kaki.
