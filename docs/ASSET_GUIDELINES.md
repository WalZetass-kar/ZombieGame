# ASSET GUIDELINES
## PROJECT ZOMBIED: INDONESIA SURVIVAL

### 1. Prinsip Zero-404 Procedural 3D & Texture Pipeline
Untuk menjamin kecepatan muat instan, ketahanan terhadap kegagalan jaringan (Zero-404), dan performa tinggi di seluruh perangkat:
1. **Composite 3–12 Part Procedural Models (`THREE.Group`)**:
   - Setiap bangunan (Warung Kelontong, Puskesmas, Ruko, SPBU, Rumah Bata), pohon tropis (Kelapa, Pisang, Bambu), kendaraan (Motor Bebek, Mobil Pickup, Ambulans), karakter penyintas, dan zombie dirakit dari 3 hingga 12 komponen geometri terpisah dengan variasi `roughness` dan `metalness`.
2. **Procedural `CanvasTexture` PBR Maps**:
   - Tekstur aspal jalan, genteng tanah liat, dinding bata merah, kayu tropis, dan rumput sawah dibuat secara prosedural menggunakan HTML5 2D Canvas dengan `SRGBColorSpace` dan `anisotropy` maksimum.
3. **Procedural Web Audio Synthesizer (`src/game/sound.ts`)**:
   - Seluruh efek suara (langkah kaki, ayunan parang, tembakan pistol/senapan, reload, geraman zombie, hujan tropis, petir, mesin kendaraan, dan interaksi looting) disintesis secara real-time menggunakan Web Audio API tanpa ketergantungan file `.mp3`/`.wav` eksternal.
