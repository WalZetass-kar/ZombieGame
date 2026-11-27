import {
  DistrictId,
  DynamicWorldEvent,
  NPCInstance,
  QuestActionTriggerType,
  QuestDefinition,
} from './types';

export const DISTRICT_METADATA: Record<
  DistrictId,
  {
    id: DistrictId;
    name: string;
    subtitle: string;
    center: { x: number; z: number };
    dangerLevel: 'Rendah' | 'Sedang' | 'Tinggi' | 'Ekstrem';
    lootProfile: string;
    zombieProfile: string;
  }
> = {
  DISTRIK_1_PERMUKIMAN: {
    id: 'DISTRIK_1_PERMUKIMAN',
    name: 'DISTRIK 1 — PERMUKIMAN WANASURYA',
    subtitle: 'Rumah Warga, Warung Kelontong, Gang Sempit & Sekolah',
    center: { x: -16, z: -22 },
    dangerLevel: 'Rendah',
    lootProfile: 'Mi Instan, Air Mineral, Pakaian, Peralatan Dapur',
    zombieProfile: 'Zombie Warga Sipil & Anak Sekolah',
  },
  DISTRIK_2_PUSAT_KOTA: {
    id: 'DISTRIK_2_PUSAT_KOTA',
    name: 'DISTRIK 2 — PUSAT KOTA WANASURYA',
    subtitle: 'Alun-Alun, Pasar Tradisional, Minimarket, Puskesmas & Kantor Kecamatan',
    center: { x: 4, z: -6 },
    dangerLevel: 'Tinggi',
    lootProfile: 'Obat Puskesmas, Radio HT, Makanan Kaleng, Dokumen Riset',
    zombieProfile: 'Zombie Tenaga Medis, Pegawai Formal & Petugas Keamanan',
  },
  DISTRIK_3_INDUSTRI: {
    id: 'DISTRIK_3_INDUSTRI',
    name: 'DISTRIK 3 — KAWASAN INDUSTRI & LOGISTIK',
    subtitle: 'Gudang Bulog, Bengkel Jaya, SPBU Pertamina & Pabrik Kayu',
    center: { x: 26, z: 18 },
    dangerLevel: 'Tinggi',
    lootProfile: 'Jeriken Bensin, Palu Besi, Obeng Mekanik, Papan Kayu, Aki',
    zombieProfile: 'Zombie Pekerja Proyek & Tanker Industri',
  },
  DISTRIK_4_PEDESAAN: {
    id: 'DISTRIK_4_PEDESAAN',
    name: 'DISTRIK 4 — PEDESAAN & PERSAWAHAN',
    subtitle: 'Hamparan Sawah Irigasi, Kebun Singkong & Lumbung Desa',
    center: { x: -38, z: 18 },
    dangerLevel: 'Rendah',
    lootProfile: 'Benih Tanaman, Beras 5kg, Hasil Panen Segar, Pupuk',
    zombieProfile: 'Zombie Warga Desa (Populasi Jarang)',
  },
  DISTRIK_5_HUTAN: {
    id: 'DISTRIK_5_HUTAN',
    name: 'DISTRIK 5 — HUTAN TROPIS & POS PENGAMATAN',
    subtitle: 'Hutan Bambu, Kelapa, Pos Pengamatan & Laboratorium Tersembunyi',
    center: { x: -40, z: -38 },
    dangerLevel: 'Sedang',
    lootProfile: 'Kayu Papan, Bambu, Senapan Berburu, Dokumen Rahasia Wanasurya',
    zombieProfile: 'Zombie Sprinter Hutan & Penjaga Lab',
  },
};

export function createInitialQuests(): QuestDefinition[] {
  return [
    // ========================================================================
    // MAIN STORY CAMPAIGN: "HARI-HARI TERAKHIR" (MISSION 01 - MISSION 09)
    // ========================================================================
    {
      id: 'main_01',
      code: 'MISSION_01',
      chapterNumber: 1,
      title: 'MISSION 01 — AWAL KEKACAUAN',
      type: 'main',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Safehouse Alun-Alun & Warung Bu Sari (-14m, -12m)',
      targetX: -14,
      targetZ: -12,
      giverNpcId: 'npc_hendra',
      description:
        'Wabah zombie menyebar cepat di Wanasurya. Bangun dari tempat persembunyian, periksa kondisi fisikmu, ambil logistik makanan dari Warung Bu Sari, dan masuk memeriksa bangunan sekitar.',
      loreNote:
        'CATATAN HARI KE-1: "Sirene BNPB berhenti berbunyi pukul 04:00 pagi. Jalanan Wanasurya penuh kendaraan ditinggalkan. Aku harus memeriksa kondisiku dan mencari persediaan makanan."',
      status: 'active',
      nextQuestId: 'main_02',
      objectives: [
        {
          id: 'm1_obj1',
          description: 'Bangun dari tempat persembunyian & periksa kondisi karakter',
          triggerType: 'inspect_condition',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 1,
          completed: true,
        },
        {
          id: 'm1_obj2',
          description: 'Ambil perlengkapan awal di tas ransel',
          triggerType: 'inspect_condition',
          targetCode: 'starter_kit',
          requiredCount: 1,
          currentCount: 1,
          completed: true,
        },
        {
          id: 'm1_obj3',
          description: 'Masuk atau periksa bangunan Warung / Permukiman',
          triggerType: 'enter_building',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm1_obj4',
          description: 'Temukan & ambil sumber makanan dari kontainer (2 item)',
          triggerType: 'loot_item',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 0.45,
        reputationDelta: 10,
        items: [
          { itemCode: 'air_mineral', quantity: 2 },
          { itemCode: 'perban_steril', quantity: 1 },
        ],
      },
    },
    {
      id: 'main_02',
      code: 'MISSION_02',
      chapterNumber: 2,
      title: 'MISSION 02 — BERTAHAN HIDUP',
      type: 'main',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Sektor Permukiman & Pos Safehouse (0m, 0m)',
      targetX: -12,
      targetZ: -9,
      giverNpcId: 'npc_hendra',
      description:
        'Rasa lapar dan haus mulai mengancam. Konsumsi makanan atau air minum, gunakan senjata melee untuk mengalahkan zombie pengintai, dan amankan tempat berlindung.',
      loreNote:
        'CATATAN HARI KE-2: "Mereka yang terinfeksi bereaksi agresif terhadap suara langkah dan cahaya. Tanpa makanan dan senjata yang layak, tak ada yang bertahan lebih dari sehari."',
      status: 'available',
      nextQuestId: 'main_03',
      objectives: [
        {
          id: 'm2_obj1',
          description: 'Konsumsi makanan atau air minum untuk menjaga stamina',
          triggerType: 'consume_item',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm2_obj2',
          description: 'Kalahkan zombie yang mengancam di sekitar sektor (2 Zombie)',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Melee',
        xpAmount: 0.5,
        reputationDelta: 12,
        items: [{ itemCode: 'nasi_goreng_darurat', quantity: 2 }],
      },
    },
    {
      id: 'main_03',
      code: 'MISSION_03',
      chapterNumber: 3,
      title: 'MISSION 03 — SINYAL DARURAT',
      type: 'main',
      scope: 'personal',
      difficulty: 'Sedang',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Kantor Kecamatan & Posko BNPB (14m, -25m)',
      targetX: 14,
      targetZ: -25,
      giverNpcId: 'npc_yudha',
      description:
        'Temukan perangkat Radio HT, aktifkan pemancar frekuensi darurat 142.850 MHz di Kantor Kecamatan, dan dengarkan siaran penyintas Wanasurya.',
      loreNote:
        'TRANSKRIP RADIO 142.85 MHz: "...Di sini Komandan Hendra di Posko Alun-Alun. Jika ada yang mendengar, Puskesmas Mekarsari masih menyimpan stok antibiotik..."',
      status: 'available',
      nextQuestId: 'main_04',
      objectives: [
        {
          id: 'm3_obj1',
          description: 'Aktifkan pemancar Radio Darurat atau bicara dengan Sersan Yudha',
          triggerType: 'activate_radio',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm3_obj2',
          description: 'Berdialog dengan penyintas untuk koordinasi sinyal',
          triggerType: 'talk_npc',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 0.55,
        reputationDelta: 15,
        items: [{ itemCode: 'radio_ht', quantity: 1 }],
      },
    },
    {
      id: 'main_04',
      code: 'MISSION_04',
      chapterNumber: 4,
      title: 'MISSION 04 — PUSKESMAS MEKARSARI',
      type: 'main',
      scope: 'personal',
      difficulty: 'Sedang',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Puskesmas Kecamatan Mekarsari (16m, -12m)',
      targetX: 16,
      targetZ: -12,
      giverNpcId: 'npc_citra',
      description:
        'Datangi Puskesmas Mekarsari, temui dr. Citra, ambil perlengkapan medis (Perban Steril / Antiseptik / Antibiotik), dan bantu penyintas yang terluka.',
      loreNote:
        'LAPORAN MEDIS PUSKESMAS: "Pasien gigitan menunjukkan demam 39.8°C dalam 3 jam. Antiseptik dan antibiotik dosis tinggi mampu menahan laju infeksi awal."',
      status: 'available',
      nextQuestId: 'main_05',
      objectives: [
        {
          id: 'm4_obj1',
          description: 'Temui dr. Citra atau masuk ke Puskesmas Mekarsari',
          triggerType: 'enter_building',
          targetCode: 'Puskesmas',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm4_obj2',
          description: 'Ambil perlengkapan medis dari lemari obat Puskesmas',
          triggerType: 'loot_item',
          targetCode: 'medical',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'FirstAid',
        xpAmount: 0.65,
        reputationDelta: 18,
        items: [
          { itemCode: 'obat_antibiotik', quantity: 2 },
          { itemCode: 'perban_steril', quantity: 3 },
        ],
      },
    },
    {
      id: 'main_05',
      code: 'MISSION_05',
      chapterNumber: 5,
      title: 'MISSION 05 — MENCARI PENYINTAS',
      type: 'main',
      scope: 'group',
      difficulty: 'Sedang',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Posko Kelompok Penyintas Alun-Alun (4m, -4m)',
      targetX: 4,
      targetZ: -4,
      giverNpcId: 'npc_hendra',
      description:
        'Temukan lokasi kelompok penyintas pimpinan Pak Hendra, bantu amankan wilayah sekitar mereka dari zombie, dan bangun kepercayaan dengan NPC.',
      loreNote:
        'CATATAN KOMANDAN HENDRA: "Kami kehilangan kontak dengan tim pencari logistik di Pasar Inpres. Siapa pun yang membantu mengamankan barikade kami adalah saudara."',
      status: 'available',
      nextQuestId: 'main_06',
      objectives: [
        {
          id: 'm5_obj1',
          description: 'Bicara dengan Pemimpin Kelompok Pak Hendra atau NPC Penyintas',
          triggerType: 'talk_npc',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm5_obj2',
          description: 'Amankan wilayah sekitar kelompok penyintas (Kalahkan 3 Zombie)',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 3,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Firearms',
        xpAmount: 0.6,
        reputationDelta: 20,
        items: [
          { itemCode: 'pistol_g2', quantity: 1 },
          { itemCode: 'amunisi_9mm', quantity: 24 },
        ],
      },
    },
    {
      id: 'main_06',
      code: 'MISSION_06',
      chapterNumber: 6,
      title: 'MISSION 06 — TEMPAT PERLINDUNGAN',
      type: 'main',
      scope: 'group',
      difficulty: 'Sedang',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Safehouse Alun-Alun Wanasurya (0m, 0m)',
      targetX: 0,
      targetZ: 0,
      giverNpcId: 'npc_hendra',
      description:
        'Perkuat safehouse sebelum gelombang malam tiba. Kumpulkan Kayu Papan, rakit perlengkapan, dan bangun Barikade Kayu atau Kotak Logistik.',
      loreNote:
        'PANDUAN PERTAHANAN SAFEHOUSE: "Jendela kaca dan pintu kayu rapuh tidak akan menahan Tanker. Pasang barikade papan berlapis dan nyalakan api unggun."',
      status: 'available',
      nextQuestId: 'main_07',
      objectives: [
        {
          id: 'm6_obj1',
          description: 'Bangun Barikade Kayu, Pagar Bambu, atau Kotak Logistik di Safehouse',
          triggerType: 'build_structure',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm6_obj2',
          description: 'Rakit item survival atau masakan melalui menu Crafting',
          triggerType: 'craft_item',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Carpentry',
        xpAmount: 0.75,
        reputationDelta: 20,
        items: [{ itemCode: 'kayu_papan', quantity: 8 }],
      },
    },
    {
      id: 'main_07',
      code: 'MISSION_07',
      chapterNumber: 7,
      title: 'MISSION 07 — PERSIAPAN PERJALANAN',
      type: 'main',
      scope: 'personal',
      difficulty: 'Sulit',
      district: 'DISTRIK_3_INDUSTRI',
      locationLabel: 'Bengkel Jaya (-34m, -16m) & SPBU (38m, -18m)',
      targetX: -34,
      targetZ: -16,
      giverNpcId: 'npc_bima',
      description:
        'Untuk menembus zona karantina dalam, kamu membutuhkan kendaraan yang berfungsi. Cari bahan bakar di SPBU dan perbaiki mesin kendaraan bersama Mekanik Bang Bima.',
      loreNote:
        'CATATAN MEKANIK BIMA: "Pickup L300 di dekat simpang alun-alun masih sehat sasisnya. Isi Pertalite dan servis akinya, mobil itu sanggup menerobos kerumunan."',
      status: 'available',
      nextQuestId: 'main_08',
      objectives: [
        {
          id: 'm7_obj1',
          description: 'Perbaiki mesin atau isi BBM kendaraan taktis',
          triggerType: 'repair_vehicle',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Mechanics',
        xpAmount: 0.8,
        reputationDelta: 22,
        items: [{ itemCode: 'jeriken_bensin', quantity: 2 }],
      },
    },
    {
      id: 'main_08',
      code: 'MISSION_08',
      chapterNumber: 8,
      title: 'MISSION 08 — RAHASIA WANASURYA',
      type: 'main',
      scope: 'personal',
      difficulty: 'Sulit',
      district: 'DISTRIK_5_HUTAN',
      locationLabel: 'Fasilitas Penelitian & Gudang Logistik (18m, 32m)',
      targetX: 18,
      targetZ: 32,
      giverNpcId: 'npc_citra',
      description:
        'Selidiki asal-usul patogen Nusantara-7. Aktifkan generator listrik darurat di fasilitas logistik/penelitian dan temukan dokumen rahasia Wanasurya.',
      loreNote:
        'DOKUMEN RAHASIA LAB WANASURYA-04: "Sampel spora mutasi tidak berasal dari pasar, melainkan kebocoran kontainer bio-logistik di Sektor Industri Timur."',
      status: 'available',
      nextQuestId: 'main_09',
      objectives: [
        {
          id: 'm8_obj1',
          description: 'Aktifkan generator listrik atau periksa fasilitas Gudang/Kantor',
          triggerType: 'activate_generator',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm8_obj2',
          description: 'Temukan logistik/dokumen di dalam kontainer fasilitas',
          triggerType: 'loot_item',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 0.9,
        reputationDelta: 25,
        items: [
          { itemCode: 'senapan_berburu', quantity: 1 },
          { itemCode: 'amunisi_9mm', quantity: 30 },
        ],
      },
    },
    {
      id: 'main_09',
      code: 'MISSION_09',
      chapterNumber: 9,
      title: 'MISSION 09 — EVAKUASI ATAU BERTAHAN',
      type: 'main',
      scope: 'server_wide',
      difficulty: 'Ekstrem',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Titik Evakuasi Helipad Alun-Alun Wanasurya (0m, 0m)',
      targetX: 0,
      targetZ: 0,
      giverNpcId: 'npc_hendra',
      description:
        'Konvoi evakuasi terakhir BNPB mendekati perbatasan Wanasurya. Bertahan dari gelombang serangan besar dan tentukan pilihanmu: ikut evakuasi atau tetap tinggal menjaga Safehouse Wanasurya.',
      loreNote:
        'TRANSMISI AKHIR KOMANDO BNPB: "Helikopter angkut terakhir tiba pukul 18:00 WIB. Hanya penyintas bebas infeksi yang diizinkan naik. Keputusan ada di tangan Anda."',
      status: 'available',
      objectives: [
        {
          id: 'm9_obj1',
          description: 'Pertahankan Safehouse dari gelombang zombie (Kalahkan 5 Zombie)',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 5,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'm9_obj2',
          description: 'Konfirmasi keputusan akhir bersama Komandan Hendra',
          triggerType: 'talk_npc',
          targetCode: 'npc_hendra',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 1.5,
        reputationDelta: 50,
        items: [
          { itemCode: 'obat_antibiotik', quantity: 3 },
          { itemCode: 'nasi_goreng_darurat', quantity: 4 },
        ],
      },
    },

    // ========================================================================
    // SIDE QUESTS (NPC, RADIO, NOTES, BUILDINGS)
    // ========================================================================
    {
      id: 'side_01',
      code: 'SIDE_FAMILY_SEARCH',
      title: 'Mencari Anggota Keluarga yang Hilang',
      type: 'side',
      scope: 'personal',
      difficulty: 'Sedang',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Perumahan Warga Griya Asri (-16m, -32m)',
      targetX: -16,
      targetZ: -32,
      giverNpcId: 'npc_rina',
      description:
        'Rina kehilangan kontak dengan adiknya di Kompleks Perumahan Griya Asri. Periksa rumah warga di blok utara dan bersihkan zombie di sekitarnya.',
      loreNote: 'Surat di meja Rina: "Kak, kalau listrik mati aku mengunci diri di kamar belakang Blok A-4."',
      status: 'active',
      objectives: [
        {
          id: 's1_obj1',
          description: 'Masuk & periksa Rumah Warga Griya Asri',
          triggerType: 'enter_building',
          targetCode: 'Perumahan Warga',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 's1_obj2',
          description: 'Kalahkan zombie di sekitar perumahan (2 Zombie)',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Melee',
        xpAmount: 0.4,
        reputationDelta: 15,
        items: [{ itemCode: 'mi_instan', quantity: 3 }],
      },
    },
    {
      id: 'side_02',
      code: 'SIDE_DELIVER_MEDICINE',
      title: 'Mengantarkan Obat Darurat Puskesmas',
      type: 'side',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Puskesmas Mekarsari -> Posko Alun-Alun',
      targetX: 16,
      targetZ: -12,
      giverNpcId: 'npc_citra',
      description:
        'dr. Citra membutuhkan bantuan mengambil stok perban & antiseptik lalu menyerahkannya kepada penyintas di posko.',
      loreNote: 'Daftar Inventaris UKS: "Prioritaskan distribusi antiseptik ke regu penjaga malam."',
      status: 'available',
      objectives: [
        {
          id: 's2_obj1',
          description: 'Ambil item medis dari kontainer',
          triggerType: 'loot_item',
          targetCode: 'medical',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 's2_obj2',
          description: 'Serahkan kepada dr. Citra atau Pak Hendra',
          triggerType: 'talk_npc',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'FirstAid',
        xpAmount: 0.45,
        reputationDelta: 15,
        items: [{ itemCode: 'obat_antibiotik', quantity: 1 }],
      },
    },
    {
      id: 'side_03',
      code: 'SIDE_GENERATOR_REPAIR',
      title: 'Memperbaiki Generator Listrik Sektor',
      type: 'side',
      scope: 'group',
      difficulty: 'Sedang',
      district: 'DISTRIK_3_INDUSTRI',
      locationLabel: 'Bengkel Motor & Las Jaya (-34m, -16m)',
      targetX: -34,
      targetZ: -16,
      giverNpcId: 'npc_bima',
      description:
        'Generator cadangan di Bengkel Jaya padam. Nyalakan kembali generator agar lampu penerangan jalan dan radio pemancar berfungsi.',
      loreNote: 'Catatan Teknis: "Pastikan katup bensin terbuka sebelum menarik tuas starter generator."',
      status: 'available',
      objectives: [
        {
          id: 's3_obj1',
          description: 'Interaksi & aktifkan Generator Listrik di dekat bangunan',
          triggerType: 'activate_generator',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Mechanics',
        xpAmount: 0.5,
        reputationDelta: 15,
        items: [{ itemCode: 'palu_besi', quantity: 1 }],
      },
    },
    {
      id: 'side_04',
      code: 'SIDE_CLEAR_MARKET',
      title: 'Membersihkan Pasar Tradisional dari Zombie',
      type: 'side',
      scope: 'group',
      difficulty: 'Sulit',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Los Pasar Tradisional Inpres (-26m, 14m)',
      targetX: -26,
      targetZ: 14,
      giverNpcId: 'npc_dedi',
      description:
        'Kang Dedi ingin membuka kembali jalur logistik beras di Pasar Inpres, tetapi area tersebut dikuasai gerombolan zombie.',
      loreNote: 'Pesan Pedagang Pasar: "Masih ada berkarung-karung beras 5kg di kios tengah!"',
      status: 'available',
      objectives: [
        {
          id: 's4_obj1',
          description: 'Eliminasi 3 Zombie di sekitar Pasar Tradisional',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 3,
          currentCount: 0,
          completed: false,
        },
        {
          id: 's4_obj2',
          description: 'Ambil logistik pangan dari Kios Pasar',
          triggerType: 'loot_item',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Cooking',
        xpAmount: 0.55,
        reputationDelta: 18,
        currency: 45,
        items: [{ itemCode: 'beras_5kg', quantity: 1 }],
      },
    },
    {
      id: 'side_forest_timber',
      code: 'SIDE_FOREST_TIMBER',
      title: 'Ekspedisi Kayu & Air Hutan Rimba',
      type: 'side',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_5_HUTAN',
      locationLabel: 'Forest — Hutan Tropis & Sungai (-68m, -18m)',
      targetX: -68,
      targetZ: -18,
      description:
        'Jelajahi kawasan Forest di sisi barat sungai dan tebang pohon atau kumpulkan sumber daya alam (3 kali).',
      loreNote: 'Jembatan kayu barat membuka jalur menuju Hutan Rimba yang kaya kayu dan air bersih.',
      status: 'active',
      objectives: [
        {
          id: 'sf_obj1',
          description: 'Kunjungi lokasi Forest (Hutan Tropis)',
          triggerType: 'visit_location',
          targetCode: 'forest',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'sf_obj2',
          description: 'Kumpulkan resource alam (tebang pohon / tambang batu / berburu)',
          triggerType: 'gather_resource',
          targetCode: 'any',
          requiredCount: 3,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Carpentry',
        xpAmount: 0.65,
        reputationDelta: 14,
        currency: 55,
        items: [
          { itemCode: 'kapak_kayu', quantity: 1 },
          { itemCode: 'air_mineral', quantity: 2 },
        ],
      },
    },
    {
      id: 'side_industrial_iron',
      code: 'SIDE_INDUSTRIAL_IRON',
      title: 'Suplai Baja Kawasan Industri',
      type: 'side',
      scope: 'personal',
      difficulty: 'Sedang',
      district: 'DISTRIK_3_INDUSTRI',
      locationLabel: 'Industrial Area — Pabrik & Bengkel (46m, -42m)',
      targetX: 46,
      targetZ: -42,
      description:
        'Masuki Industrial Area di timur laut, tambang bijih besi / batu quarry, dan amankan bahan crafting berat.',
      loreNote: 'Gudang logistik pabrik menyimpan inti baja dan perkakas bengkel langka.',
      status: 'active',
      objectives: [
        {
          id: 'si_obj1',
          description: 'Kunjungi lokasi Industrial Area',
          triggerType: 'visit_location',
          targetCode: 'industrial',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'si_obj2',
          description: 'Kumpulkan bijih besi atau batu di dunia (2 kali)',
          triggerType: 'gather_resource',
          targetCode: 'any',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Mechanics',
        xpAmount: 0.7,
        reputationDelta: 16,
        currency: 75,
        items: [
          { itemCode: 'besi_logam', quantity: 5 },
          { itemCode: 'inti_baja', quantity: 1 },
        ],
      },
    },
    {
      id: 'side_hospital_medkit',
      code: 'SIDE_HOSPITAL_MEDKIT',
      title: 'Pasokan Medis Rumah Sakit Selatan',
      type: 'side',
      scope: 'personal',
      difficulty: 'Sulit',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Hospital — RSUD & Klinik Bedah (38m, 34m)',
      targetX: 38,
      targetZ: 34,
      description:
        'Kunjungi zona Hospital dan temukan perlengkapan medis dari lemari obat RSUD atau Klinik Bedah.',
      loreNote: 'Medkit taktis di ruang bedah mampu menyelamatkan nyawa saat terjadi infeksi parah.',
      status: 'available',
      objectives: [
        {
          id: 'sh_obj1',
          description: 'Kunjungi lokasi Hospital',
          triggerType: 'visit_location',
          targetCode: 'hospital',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'sh_obj2',
          description: 'Temukan & ambil 2 item medis',
          triggerType: 'loot_item',
          targetCode: 'medical',
          requiredCount: 2,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'FirstAid',
        xpAmount: 0.85,
        reputationDelta: 20,
        currency: 90,
        items: [{ itemCode: 'medkit_taktis', quantity: 2 }],
      },
    },
    {
      id: 'side_military_assault',
      code: 'SIDE_MILITARY_ASSAULT',
      title: 'Operasi Pengamanan Pangkalan Militer',
      type: 'side',
      scope: 'group',
      difficulty: 'Ekstrem',
      district: 'DISTRIK_5_HUTAN',
      locationLabel: 'Military Base — Benteng Garuda (-58m, 64m)',
      targetX: -58,
      targetZ: 64,
      description:
        'Terobos Pangkalan Militer di barat daya, kalahkan zombie lapis baja, dan amankan sektor Benteng Garuda.',
      loreNote: 'Gudang senjata militer menyimpan senapan taktis, rompi baja, dan granat fragmentasi.',
      status: 'available',
      objectives: [
        {
          id: 'sm_obj1',
          description: 'Kunjungi lokasi Military Base',
          triggerType: 'visit_location',
          targetCode: 'military_base',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'sm_obj2',
          description: 'Kalahkan 5 Zombie di lapangan',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 5,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'sm_obj3',
          description: 'Amankan area sektor berbahaya (Secure Area)',
          triggerType: 'secure_area',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Firearms',
        xpAmount: 1.0,
        reputationDelta: 30,
        currency: 150,
        items: [
          { itemCode: 'granat_tangan', quantity: 3 },
          { itemCode: 'amunisi_9mm', quantity: 36 },
        ],
      },
    },
    {
      id: 'side_repair_outpost',
      code: 'SIDE_REPAIR_OUTPOST',
      title: 'Perbaikan & Penguatan Markas',
      type: 'side',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Main Base Markas (-14m, -12m)',
      targetX: -14,
      targetZ: -12,
      description:
        'Perbaiki atau tingkatkan bagian bangunan markas / bangun struktur pertahanan agar tahan serangan gelombang zombie.',
      loreNote: 'Dinding batu dan pintu baja menggandakan daya tahan markas dari serbuan malam.',
      status: 'active',
      objectives: [
        {
          id: 'sr_obj1',
          description: 'Perbaiki, bangun, atau upgrade bangunan / struktur markas',
          triggerType: 'repair_building',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Carpentry',
        xpAmount: 0.6,
        reputationDelta: 12,
        currency: 60,
        items: [
          { itemCode: 'batu_bata', quantity: 6 },
          { itemCode: 'kayu_papan', quantity: 6 },
        ],
      },
    },
    {
      id: 'side_rescue_specialists',
      code: 'SIDE_RESCUE_CREW',
      title: 'Selamatkan Penyintas Terjebak',
      type: 'side',
      scope: 'group',
      difficulty: 'Sedang',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: 'Sekitar Wanasurya & City',
      targetX: 18,
      targetZ: 8,
      description:
        'Temukan dan selamatkan penyintas yang terjebak agar bergabung membantu pekerjaan di markas.',
      loreNote: 'Semakin banyak kru penyintas, semakin kuat produksi sumber daya dan pertahanan markas.',
      status: 'active',
      objectives: [
        {
          id: 'sn_obj1',
          description: 'Selamatkan 1 Penyintas terjebak (Rescue Survivor)',
          triggerType: 'rescue_npc',
          targetCode: 'any',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 0.7,
        reputationDelta: 22,
        currency: 80,
        items: [{ itemCode: 'molotov_rakitan', quantity: 2 }],
      },
    },
    ...generateDailyChallenges(1),
  ];
}

export function generateDailyChallenges(dayCount: number): QuestDefinition[] {
  const d = Math.max(1, Math.floor(dayCount));
  return [
    {
      id: `daily_${d}_combat`,
      code: `DAILY-${d}A`,
      dailyDay: d,
      title: 'Daily: Perimeter Sweep',
      type: 'daily',
      scope: 'personal',
      difficulty: 'Mudah',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Wanasurya Sector',
      targetX: -14,
      targetZ: -12,
      description: 'Defeat 4 zombies around Wanasurya.',
      loreNote: 'Keep the perimeter clear before nightfall.',
      status: 'active',
      objectives: [
        {
          id: `obj_d${d}_kill`,
          description: 'Defeat 4 Zombies',
          triggerType: 'kill_zombie',
          targetCode: 'any',
          requiredCount: 4,
          currentCount: 0,
          completed: false,
        },
      ],
      reward: {
        xpSkill: 'Melee',
        xpAmount: 0.6,
        reputationDelta: 8,
        currency: 35,
        items: [{ itemCode: 'perban_steril', quantity: 2 }],
      },
    },
    {
      id: `daily_${d}_scavenge`,
      code: `DAILY-${d}B`,
      dailyDay: d,
      title: d % 2 === 1 ? 'Daily: Natural Harvest' : 'Daily: Supply Run',
      type: 'daily',
      scope: 'personal',
      difficulty: 'Mudah',
      district: d % 2 === 1 ? 'DISTRIK_5_HUTAN' : 'DISTRIK_2_PUSAT_KOTA',
      locationLabel: d % 2 === 1 ? 'Forest / Outskirts' : 'Nearby Containers',
      targetX: d % 2 === 1 ? -64 : 16,
      targetZ: d % 2 === 1 ? -16 : -12,
      description:
        d % 2 === 1
          ? 'Gather 2 natural resources (trees, rocks, berries) or loot supplies.'
          : 'Loot 3 supply items.',
      loreNote: 'Fresh supplies keep the base crew going.',
      status: 'active',
      objectives: [
        d % 2 === 1
          ? {
              id: `obj_d${d}_gather`,
              description: 'Gather 2 natural resources',
              triggerType: 'gather_resource',
              targetCode: 'any',
              requiredCount: 2,
              currentCount: 0,
              completed: false,
            }
          : {
              id: `obj_d${d}_loot`,
              description: 'Loot 3 items',
              triggerType: 'loot_item',
              targetCode: 'any',
              requiredCount: 3,
              currentCount: 0,
              completed: false,
            },
      ],
      reward: {
        xpSkill: 'Survival',
        xpAmount: 0.6,
        reputationDelta: 8,
        currency: 40,
        items: [{ itemCode: 'kayu_papan', quantity: 4 }],
      },
    },
    {
      id: `daily_${d}_base`,
      code: `DAILY-${d}C`,
      dailyDay: d,
      title: d % 2 === 1 ? 'Daily: Fortify Base' : 'Daily: Workshop Duty',
      type: 'daily',
      scope: 'personal',
      difficulty: 'Sedang',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationLabel: 'Main Base',
      targetX: -14,
      targetZ: -12,
      description:
        d % 2 === 1
          ? 'Build a structure or upgrade Base.'
          : 'Craft 1 item at a workstation.',
      loreNote: 'Preparation beats panic.',
      status: 'active',
      objectives: [
        d % 2 === 1
          ? {
              id: `obj_d${d}_build`,
              description: 'Build or upgrade Base',
              triggerType: 'build_structure',
              targetCode: 'any',
              requiredCount: 1,
              currentCount: 0,
              completed: false,
            }
          : {
              id: `obj_d${d}_craft`,
              description: 'Craft 1 item',
              triggerType: 'craft_item',
              targetCode: 'any',
              requiredCount: 1,
              currentCount: 0,
              completed: false,
            },
      ],
      reward: {
        xpSkill: 'Carpentry',
        xpAmount: 0.8,
        reputationDelta: 10,
        currency: 50,
        items: [{ itemCode: 'besi_logam', quantity: 2 }],
      },
    },
  ];
}

export function rotateDailyChallenges(
  quests: QuestDefinition[],
  newDay: number
): QuestDefinition[] {
  const nonDaily = quests.filter((q) => q.type !== 'daily');
  return [...nonDaily, ...generateDailyChallenges(newDay)];
}

export function createInitialDynamicEvents(): DynamicWorldEvent[] {
  return [
    {
      id: 'evt_horde_01',
      code: 'EVENT_ZOMBIE_HORDE',
      title: 'Gerombolan Zombie Berpindah Wilayah',
      description:
        'Kelompok zombie dari RSUD bergerak melintasi jalur timur menuju Pasar Tradisional. Tingkatkan kewaspadaan dan perkuat barikade.',
      district: 'DISTRIK_2_PUSAT_KOTA',
      x: -20,
      z: 14,
      type: 'zombie_horde',
      active: true,
      resolved: false,
      consequenceText: 'Kepadatan zombie di sektor Pasar meningkat sementara.',
      createdAt: Date.now() - 120000,
    },
    {
      id: 'evt_radio_02',
      code: 'EVENT_RADIO_SIGNAL',
      title: 'Sinyal Radio Darurat 142.850 MHz',
      description:
        'Pemancar di Kantor Kecamatan memancarkan koordinat peti logistik medis dan pangan yang belum dijarah.',
      district: 'DISTRIK_2_PUSAT_KOTA',
      x: 0,
      z: -24,
      type: 'radio_signal',
      active: true,
      resolved: false,
      consequenceText: 'Membuka petunjuk lokasi Misi Sinyal Darurat & Puskesmas.',
      createdAt: Date.now() - 60000,
    },
    {
      id: 'evt_alarm_03',
      code: 'EVENT_VEHICLE_ALARM',
      title: 'Alarm Kendaraan Berbunyi di Simpang Jalan',
      description:
        'Sensor alarm mobil di dekat Alun-Alun sempat memicu perhatian zombie dalam radius 22 meter.',
      district: 'DISTRIK_1_PERMUKIMAN',
      x: 7,
      z: 3,
      type: 'vehicle_alarm',
      active: false,
      resolved: true,
      consequenceText: 'Sumber suara telah diredam oleh tim patroli.',
      createdAt: Date.now() - 240000,
    },
    {
      id: 'evt_supply_04',
      code: 'EVENT_SUPPLY_DROP',
      title: 'Persediaan Logistik Darurat Ditemukan',
      description:
        'Peti sembako Warung dan peti medis Puskesmas terdeteksi di sektor eksplorasi baru.',
      district: 'DISTRIK_3_INDUSTRI',
      x: 18,
      z: 27,
      type: 'supply_cache',
      active: true,
      resolved: false,
      consequenceText: 'Kontainer baru tersedia untuk digeledah penyintas.',
      createdAt: Date.now() - 30000,
    },
  ];
}

export function createInitialNPCs(): NPCInstance[] {
  return [
    {
      id: 'npc_hendra',
      name: 'Komandan Hendra Wijaya',
      role: 'Pemimpin Kelompok',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationName: 'Posko Safehouse Alun-Alun',
      x: 4.5,
      z: -2.5,
      spawnX: 4.5,
      spawnZ: -2.5,
      rotation: -0.6,
      health: 100,
      maxHealth: 100,
      state: 'Idle',
      personality: 'Tegas, Taktis & Melindungi Penyintas',
      relationship: 65,
      shirtColor: '#1e3a8a',
      pantsColor: '#1e293b',
      skinColor: '#c68642',
      hairColor: '#1c1917',
      greetingText:
        'Syukurlah kamu masih hidup! Wanasurya sudah dikarantina penuh. Kita harus mengamankan makanan dari Warung Bu Sari, mengaktifkan radio kecamatan, dan memperkuat barikade posko ini.',
      questId: 'main_01',
      dialogueChoices: [
        {
          id: 'dlg_hendra_1',
          label: 'Tanyakan tugas prioritas (Misi Utama Hari-Hari Terakhir)',
          responseText:
            'Prioritas pertama kita: periksa bangunan Warung Bu Sari di barat laut (-14m, -12m), kumpulkan makanan, lalu perkuat barikade safehouse kita.',
          action: 'accept_quest',
          questId: 'main_01',
          reputationGain: 5,
        },
        {
          id: 'dlg_hendra_2',
          label: 'Laporkan situasi keamanan sektor & klaim dukungan',
          responseText:
            'Kerja bagus! Setiap zombie yang kau tumbangkan dan logistik yang kau bawa memperpanjang napas kelompok kita di Wanasurya.',
          action: 'complete_quest',
          reputationGain: 10,
        },
        {
          id: 'dlg_hendra_3',
          label: 'Berdagang logistik darurat posko',
          responseText: 'Ambil amunisi atau ransum yang kau perlukan, tukarkan dengan material kayu.',
          action: 'open_trade',
        },
      ],
      tradeOffers: [
        {
          id: 'tr_hendra_1',
          giveItemCode: 'nasi_goreng_darurat',
          giveQuantity: 2,
          costItemCode: 'kayu_papan',
          costQuantity: 2,
        },
        {
          id: 'tr_hendra_2',
          giveItemCode: 'amunisi_9mm',
          giveQuantity: 15,
          costItemCode: 'sarden_kaleng',
          costQuantity: 1,
        },
      ],
    },
    {
      id: 'npc_citra',
      name: 'dr. Citra Maharani',
      role: 'Dokter',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationName: 'Puskesmas Kecamatan Mekarsari',
      x: 13.5,
      z: -6.5,
      spawnX: 13.5,
      spawnZ: -6.5,
      rotation: 0.4,
      health: 95,
      maxHealth: 100,
      state: 'Idle',
      personality: 'Tenang, Empatik & Ahli Medis',
      relationship: 70,
      shirtColor: '#f8fafc',
      pantsColor: '#0f172a',
      skinColor: '#e0ac69',
      hairColor: '#1c1917',
      greetingText:
        'Hati-hati dengan luka gigitan atau cakaran! Patogen Nusantara-7 memicu demam tinggi. Jika kau terluka, aku bisa mengobati lukamu atau menukar obat antibiotik.',
      questId: 'main_04',
      dialogueChoices: [
        {
          id: 'dlg_citra_1',
          label: 'Minta perawatan medis darurat (+30 HP & Hentikan Pendarahan)',
          responseText:
            'Tahan sebentar, kubersihkan lukamu dengan antiseptik dan perban steril. Kondisimu sekarang jauh lebih stabil.',
          action: 'heal_player',
          reputationGain: 5,
        },
        {
          id: 'dlg_citra_2',
          label: 'Terima Misi Puskesmas & Pengantaran Obat',
          responseText:
            'Tolong ambil persediaan medis dari lemari dalam Puskesmas Mekarsari agar kita bisa menyelamatkan penyintas lain.',
          action: 'accept_quest',
          questId: 'main_04',
          reputationGain: 8,
        },
        {
          id: 'dlg_citra_3',
          label: 'Tukar logistik medis Puskesmas',
          responseText: 'Aku punya stok Perban Steril dan Antibiotik untuk ditukar dengan bahan makanan.',
          action: 'open_trade',
        },
      ],
      tradeOffers: [
        {
          id: 'tr_citra_1',
          giveItemCode: 'obat_antibiotik',
          giveQuantity: 1,
          costItemCode: 'mi_instan',
          costQuantity: 2,
        },
        {
          id: 'tr_citra_2',
          giveItemCode: 'perban_steril',
          giveQuantity: 3,
          costItemCode: 'air_mineral',
          costQuantity: 1,
        },
      ],
    },
    {
      id: 'npc_dedi',
      name: 'Kang Dedi Suryadi',
      role: 'Pedagang',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationName: 'Depan Warung Kelontong Bu Sari',
      x: -10.5,
      z: -7.5,
      spawnX: -10.5,
      spawnZ: -7.5,
      rotation: 0.8,
      health: 92,
      maxHealth: 100,
      state: 'Patrolling',
      personality: 'Ramah, Cerdik & Paham Jalur Logistik',
      relationship: 60,
      shirtColor: '#b45309',
      pantsColor: '#1e293b',
      skinColor: '#c68642',
      hairColor: '#1c1917',
      greetingText:
        'Hei Kawan! Warung Bu Sari dan Pasar Inpres masih menyimpan banyak sembako. Kalau kau butuh beras, mi instan, atau benih tanaman, mari barter!',
      questId: 'side_04',
      dialogueChoices: [
        {
          id: 'dlg_dedi_1',
          label: 'Buka Barter Sembako & Logistik Warung',
          responseText: 'Silakan pilih! Semua stok makanan ini masih layak konsumsi.',
          action: 'open_trade',
        },
        {
          id: 'dlg_dedi_2',
          label: 'Ambil Misi Sampingan: Membersihkan Pasar Tradisional',
          responseText:
            'Kios beras di Pasar Inpres dikepung zombie. Bersihkan minimal 3 zombie di sana dan ambil logistiknya!',
          action: 'accept_quest',
          questId: 'side_04',
          reputationGain: 8,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_dedi_1',
          giveItemCode: 'mi_instan',
          giveQuantity: 3,
          costItemCode: 'kain_perca',
          costQuantity: 1,
        },
        {
          id: 'tr_dedi_2',
          giveItemCode: 'beras_5kg',
          giveQuantity: 1,
          costItemCode: 'kayu_papan',
          costQuantity: 2,
        },
      ],
    },
    {
      id: 'npc_bima',
      name: 'Bang Bima Prakoso',
      role: 'Mekanik',
      district: 'DISTRIK_3_INDUSTRI',
      locationName: 'Bengkel Motor & Las Jaya',
      x: -26.5,
      z: -14.5,
      spawnX: -26.5,
      spawnZ: -14.5,
      rotation: 1.2,
      health: 100,
      maxHealth: 100,
      state: 'Idle',
      personality: 'Pekerja Keras & Ahli Mesin',
      relationship: 58,
      shirtColor: '#374151',
      pantsColor: '#111827',
      skinColor: '#8d5524',
      hairColor: '#1c1917',
      greetingText:
        'Mesin kendaraan atau generator mati? Bawa kemari! Kalau kita bisa menyalakan generator dan memperbaiki Pickup L300, jalan keluar dari Wanasurya terbuka lebar.',
      questId: 'side_03',
      dialogueChoices: [
        {
          id: 'dlg_bima_1',
          label: 'Ambil Misi Memperbaiki Generator & Kendaraan',
          responseText:
            'Nyalakan generator darurat di dekat bengkel/posko dan servis kendaraanmu menggunakan menu Mekanik!',
          action: 'accept_quest',
          questId: 'side_03',
          reputationGain: 8,
        },
        {
          id: 'dlg_bima_2',
          label: 'Barter Perkakas Bengkel & BBM Pertalite',
          responseText: 'Aku punya Jeriken Bensin Pertalite dan Palu Besi kualitas baja.',
          action: 'open_trade',
        },
      ],
      tradeOffers: [
        {
          id: 'tr_bima_1',
          giveItemCode: 'jeriken_bensin',
          giveQuantity: 1,
          costItemCode: 'mi_instan',
          costQuantity: 2,
        },
        {
          id: 'tr_bima_2',
          giveItemCode: 'palu_besi',
          giveQuantity: 1,
          costItemCode: 'kayu_papan',
          costQuantity: 3,
        },
      ],
    },
    {
      id: 'npc_yudha',
      name: 'Sersan Yudha Pratama',
      role: 'Petugas Keamanan',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationName: 'Pos Keamanan & Kamling Terpadu',
      x: -6.5,
      z: 14.5,
      spawnX: -6.5,
      spawnZ: 14.5,
      rotation: 3.1,
      health: 100,
      maxHealth: 100,
      state: 'Patrolling',
      personality: 'Disiplin & Siaga Pertahanan',
      relationship: 62,
      shirtColor: '#365314',
      pantsColor: '#1a2e05',
      skinColor: '#c68642',
      hairColor: '#1c1917',
      greetingText:
        'Pos Keamanan Sektor Selatan siap siaga! Aku memantau frekuensi radio 142.85 MHz. Aktifkan radio di Kantor Kecamatan agar kita terhubung dengan regu evakuasi.',
      questId: 'main_03',
      dialogueChoices: [
        {
          id: 'dlg_yudha_1',
          label: 'Terima Misi Sinyal Darurat Radio 142.850 MHz',
          responseText:
            'Pergilah ke Kantor Kecamatan di utara (0m, -28m) atau gunakan Radio HT untuk mengaktifkan sinyal darurat.',
          action: 'accept_quest',
          questId: 'main_03',
          reputationGain: 10,
        },
        {
          id: 'dlg_yudha_2',
          label: 'Tukar Amunisi 9mm & Senjata Taktis',
          responseText: 'Gunakan amunisi ini dengan bijak, suara tembakan menarik perhatian Sprinter.',
          action: 'open_trade',
        },
      ],
      tradeOffers: [
        {
          id: 'tr_yudha_1',
          giveItemCode: 'amunisi_9mm',
          giveQuantity: 20,
          costItemCode: 'kayu_papan',
          costQuantity: 2,
        },
      ],
    },
    {
      id: 'npc_tono',
      name: 'Pak Tono Sutrisno',
      role: 'Petani',
      district: 'DISTRIK_4_PEDESAAN',
      locationName: 'Kebun & Persawahan Desa',
      x: 6.5,
      z: -6.5,
      spawnX: 6.5,
      spawnZ: -6.5,
      rotation: -1.1,
      health: 90,
      maxHealth: 100,
      state: 'Idle',
      personality: 'Sabar & Ahli Pertanian Tropis',
      relationship: 68,
      shirtColor: '#78350f',
      pantsColor: '#27272a',
      skinColor: '#8d5524',
      hairColor: '#57534e',
      greetingText:
        'Makanan kaleng di toko lama-lama akan habis, Nak. Tanamlah singkong, cabai, dan jagung di petak tanah subur ini agar kita tak pernah kelaparan.',
      dialogueChoices: [
        {
          id: 'dlg_tono_1',
          label: 'Barter Benih Tanaman & Hasil Panen Segar',
          responseText: 'Ini bibit unggul dari lumbung desa. Siram rutin atau biarkan hujan tropis menyiramnya.',
          action: 'open_trade',
        },
      ],
      tradeOffers: [
        {
          id: 'tr_tono_1',
          giveItemCode: 'benih_tanaman',
          giveQuantity: 4,
          costItemCode: 'air_mineral',
          costQuantity: 1,
        },
        {
          id: 'tr_tono_2',
          giveItemCode: 'hasil_panen_segar',
          giveQuantity: 3,
          costItemCode: 'kain_perca',
          costQuantity: 1,
        },
      ],
    },
    {
      id: 'npc_rina',
      name: 'Rina Kusuma',
      role: 'Penyintas Biasa',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationName: 'Teras Perumahan Warga',
      x: -13.5,
      z: -24.5,
      spawnX: -13.5,
      spawnZ: -24.5,
      rotation: 0.2,
      health: 82,
      maxHealth: 100,
      state: 'Idle',
      personality: 'Waspada & Berharap Menemukan Keluarga',
      relationship: 55,
      shirtColor: '#991b1b',
      pantsColor: '#1e293b',
      skinColor: '#e0ac69',
      hairColor: '#1c1917',
      greetingText:
        'Tolong aku... rumah keluargaku di Blok A-4 Griya Asri dikelilingi zombie sejak kemarin malam. Aku tak berani masuk sendirian.',
      questId: 'side_01',
      dialogueChoices: [
        {
          id: 'dlg_rina_1',
          label: 'Bantu Rina memeriksa Rumah Griya Asri (Misi Sampingan)',
          responseText: 'Terima kasih banyak! Rumahnya ada tepat di belakangku (-16m, -32m). Hati-hati saat membuka pintu.',
          action: 'accept_quest',
          questId: 'side_01',
          reputationGain: 10,
        },
      ],
      tradeOffers: [],
    },
  ];
}

/**
 * Pure real-time Quest Progression Engine.
 * Evaluates a player gameplay action against all active quests, updates objective progress,
 * unlocks the next main mission in the chain upon completion, and returns completed quest rewards.
 */
export function evaluateQuestAction(
  quests: QuestDefinition[],
  triggerType: QuestActionTriggerType,
  targetCode = 'any',
  amount = 1
): {
  updatedQuests: QuestDefinition[];
  progressedTitles: string[];
  completedQuests: QuestDefinition[];
} {
  const progressedTitles: string[] = [];
  const completedQuests: QuestDefinition[] = [];

  const nextQuests = quests.map((q) => ({
    ...q,
    objectives: q.objectives.map((o) => ({ ...o })),
  }));

  for (const q of nextQuests) {
    if (q.status !== 'active') continue;

    let questChanged = false;
    for (const obj of q.objectives) {
      if (obj.completed) continue;
      const triggerMatches =
        obj.triggerType === triggerType ||
        (obj.triggerType === 'consume_item' && triggerType === 'use_item') ||
        (obj.triggerType === 'reach_zone' && (triggerType === 'discover_chunk' || triggerType === 'visit_location')) ||
        (obj.triggerType === 'repair_vehicle' && triggerType === 'drive_vehicle') ||
        (obj.triggerType === 'build_structure' && triggerType === 'upgrade_base') ||
        (obj.triggerType === 'repair_building' &&
          (triggerType === 'repair_structure' ||
            triggerType === 'upgrade_base' ||
            triggerType === 'build_structure')) ||
        (obj.triggerType === 'kill_zombie' && triggerType === 'kill_boss');
      if (!triggerMatches) continue;

      const targetMatches =
        !obj.targetCode ||
        obj.targetCode === 'any' ||
        targetCode === 'any' ||
        obj.targetCode.toLowerCase() === targetCode.toLowerCase() ||
        (obj.targetCode === 'medical' &&
          ['perban_steril', 'antiseptik', 'obat_antibiotik', 'medkit_taktis', 'medical'].includes(targetCode));

      if (targetMatches) {
        obj.currentCount = Math.min(obj.requiredCount, obj.currentCount + amount);
        if (obj.currentCount >= obj.requiredCount) {
          obj.completed = true;
        }
        questChanged = true;
      }
    }

    if (questChanged) {
      const allDone = q.objectives.every((o) => o.completed);
      if (allDone) {
        q.status = 'completed';
        completedQuests.push(q);
        // Automatically activate next main story mission in "HARI-HARI TERAKHIR"
        if (q.nextQuestId) {
          const nextMain = nextQuests.find((cand) => cand.id === q.nextQuestId);
          if (nextMain && (nextMain.status === 'available' || nextMain.status === 'locked')) {
            nextMain.status = 'active';
          }
        }
      } else {
        progressedTitles.push(q.title);
      }
    }
  }

  return {
    updatedQuests: nextQuests,
    progressedTitles,
    completedQuests,
  };
}
