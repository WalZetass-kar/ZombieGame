import { INDONESIAN_ITEMS } from './itemsData';
import { worldToIsoPixel } from './pixel2dRenderer';
import { BASE_UPGRADE_TIERS } from './rules';
import {
  ContextualHintId,
  InventoryItemInstance,
  TutorialActionEvent,
  TutorialModuleId,
  TutorialProgressState,
  WorldBuilding,
} from './types';

export const TUTORIAL_STORAGE_KEY = 'pz_tutorial_progress';

export interface TutorialModuleMeta {
  id: TutorialModuleId;
  number: number;
  chapter: 1 | 2 | 3 | 4;
  chapterTitle: string;
  shortTitle: string;
  title: string;
  summary: string;
}

export interface TutorialSpotlightTarget {
  kind: 'ui' | 'world' | 'none';
  desktopSelector?: string;
  mobileSelector?: string;
  worldEntity?:
    | 'player'
    | 'main_base'
    | 'nearest_container'
    | 'nearest_tree'
    | 'tutorial_zombie';
  padPx?: number;
}

export interface TutorialStepDef {
  id: string;
  moduleId: TutorialModuleId;
  moduleNumber: number;
  chapter: 1 | 2 | 3 | 4;
  title: string;
  instructionDesktop: string;
  instructionMobile: string;
  actionGoalDesktop: string;
  actionGoalMobile: string;
  keycapsDesktop?: string[];
  target: TutorialSpotlightTarget;
  requiredActions: TutorialActionEvent[];
  cameraPanToWorld?: boolean;
  highlightWorldBeacon?: boolean;
  /** Optional modal requirement so we spotlight the opener if the modal isn't open yet */
  fallbackOpenerDesktop?: string;
  fallbackOpenerMobile?: string;
  fallbackPromptDesktop?: string;
  fallbackPromptMobile?: string;
}

export interface ContextualHintDef {
  id: ContextualHintId;
  title: string;
  textDesktop: string;
  textMobile: string;
}

export interface BaseUpgradeReadiness {
  currentLevel: number;
  nextLevel: number | null;
  nextTier: string | null;
  canUpgrade: boolean;
  missingMaterials: Array<{
    itemCode: string;
    name: string;
    have: number;
    need: number;
  }>;
  hintText: string;
}

export const TUTORIAL_CHAPTERS: Record<1 | 2 | 3 | 4, { title: string; subtitle: string }> = {
  1: { title: 'Bab 1 · Dasar Bertahan Hidup', subtitle: 'Gerakan, Kamera & Interaksi Dunia' },
  2: { title: 'Bab 2 · Perlengkapan & Combat', subtitle: 'Inventory, Quick Slot & Pertarungan' },
  3: { title: 'Bab 3 · Resource & Markas', subtitle: 'Gathering, Crafting, Build & Upgrade Rumah' },
  4: { title: 'Bab 4 · Misi & Kondisi Tubuh', subtitle: 'Objective Misi & Status Survival' },
};

export const TUTORIAL_MODULES: TutorialModuleMeta[] = [
  {
    id: 'movement',
    number: 1,
    chapter: 1,
    chapterTitle: 'Dasar Bertahan Hidup',
    shortTitle: 'Movement',
    title: '1. Gerakan Karakter',
    summary: 'Berjalan, sprint, dan mengendalikan arah karakter.',
  },
  {
    id: 'camera',
    number: 2,
    chapter: 1,
    chapterTitle: 'Dasar Bertahan Hidup',
    shortTitle: 'Camera',
    title: '2. Kontrol Kamera & Zoom',
    summary: 'Mengatur zoom dekat/jauh untuk memantau area sekitar.',
  },
  {
    id: 'interaction',
    number: 3,
    chapter: 1,
    chapterTitle: 'Dasar Bertahan Hidup',
    shortTitle: 'Interaksi',
    title: '3. Interaksi & Loot',
    summary: 'Mendekati peti, pintu, atau objek lalu mengambil item.',
  },
  {
    id: 'inventory',
    number: 4,
    chapter: 2,
    chapterTitle: 'Perlengkapan & Combat',
    shortTitle: 'Inventory',
    title: '4. Inventory & Item',
    summary: 'Membuka tas, memeriksa gear, dan memakai/equip item.',
  },
  {
    id: 'quick_access',
    number: 5,
    chapter: 2,
    chapterTitle: 'Perlengkapan & Combat',
    shortTitle: 'Quick Slot',
    title: '5. Quick Access (1–6)',
    summary: 'Menggunakan shortcut cepat untuk senjata, medkit & makanan.',
  },
  {
    id: 'combat',
    number: 6,
    chapter: 2,
    chapterTitle: 'Perlengkapan & Combat',
    shortTitle: 'Combat',
    title: '6. Combat, Auto Aim & Dodge',
    summary: 'Target Lock, serangan melee/ranged, dodge roll & reload.',
  },
  {
    id: 'resource_gathering',
    number: 7,
    chapter: 3,
    chapterTitle: 'Resource & Markas',
    shortTitle: 'Gathering',
    title: '7. Mengumpulkan Resource',
    summary: 'Menebang pohon atau menambang material konstruksi.',
  },
  {
    id: 'crafting',
    number: 8,
    chapter: 3,
    chapterTitle: 'Resource & Markas',
    shortTitle: 'Crafting',
    title: '8. Sistem Crafting',
    summary: 'Membuka resep workstation dan merakit item bertahan hidup.',
  },
  {
    id: 'base_building',
    number: 9,
    chapter: 3,
    chapterTitle: 'Resource & Markas',
    shortTitle: 'Building',
    title: '9. Pembangunan Markas',
    summary: 'Memilih blueprint pertahanan dan memasangnya di sekitar base.',
  },
  {
    id: 'house_upgrade',
    number: 10,
    chapter: 3,
    chapterTitle: 'Resource & Markas',
    shortTitle: 'Upgrade Rumah',
    title: '10. Upgrade Rumah & Markas',
    summary: 'Memilih rumah, memeriksa material, dan meningkatkan durability.',
  },
  {
    id: 'map_navigation',
    number: 11,
    chapter: 4,
    chapterTitle: 'Peta, Misi & Kondisi Tubuh',
    shortTitle: 'Peta Dunia',
    title: '11. Navigasi Peta & Wilayah',
    summary: 'Membuka World Map [M] untuk memantau 7 region, fog of war, dan fast travel.',
  },
  {
    id: 'missions',
    number: 12,
    chapter: 4,
    chapterTitle: 'Peta, Misi & Kondisi Tubuh',
    shortTitle: 'Misi',
    title: '12. Sistem Misi',
    summary: 'Melihat objective, progres, dan hadiah misi bertahan hidup.',
  },
  {
    id: 'survival_status',
    number: 13,
    chapter: 4,
    chapterTitle: 'Peta, Misi & Kondisi Tubuh',
    shortTitle: 'Status',
    title: '13. Status Survival',
    summary: 'Menjaga HP, Stamina, Hunger, Thirst, dan infeksi karakter.',
  },
];

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  // 1. Movement
  {
    id: 'step_movement',
    moduleId: 'movement',
    moduleNumber: 1,
    chapter: 1,
    title: 'Gerakan Karakter',
    instructionDesktop: 'Gunakan WASD untuk bergerak. Tahan Shift untuk berlari.',
    instructionMobile: 'Geser Virtual Joystick di kiri bawah untuk bergerak.',
    actionGoalDesktop: 'Berjalanlah beberapa langkah ke arah mana saja.',
    actionGoalMobile: 'Geser joystick hingga karakter melangkah.',
    keycapsDesktop: ['W', 'A', 'S', 'D'],
    target: {
      kind: 'world',
      worldEntity: 'player',
      mobileSelector: '[data-testid="mobile-virtual-joystick"]',
      padPx: 14,
    },
    requiredActions: ['player_moved'],
  },

  // 2. Camera
  {
    id: 'step_camera',
    moduleId: 'camera',
    moduleNumber: 2,
    chapter: 1,
    title: 'Kontrol Kamera & Zoom',
    instructionDesktop: 'Scroll mouse atau tekan tombol - / + untuk Zoom In & Zoom Out.',
    instructionMobile: 'Cubit layar (pinch) atau tekan tombol Zoom +/- di atas.',
    actionGoalDesktop: 'Coba ubah jarak pandang kamera sekarang.',
    actionGoalMobile: 'Tekan tombol Zoom In atau Zoom Out.',
    keycapsDesktop: ['Scroll', '-', '+'],
    target: {
      kind: 'world',
      worldEntity: 'player',
      mobileSelector: '[aria-label="Zoom in"], [aria-label="Zoom out"]',
      padPx: 16,
    },
    requiredActions: ['camera_zoomed'],
  },

  // 3. Interaction & Loot
  {
    id: 'step_interaction',
    moduleId: 'interaction',
    moduleNumber: 3,
    chapter: 1,
    title: 'Interaksi & Mengambil Loot',
    instructionDesktop: 'Dekati peti logistik yang disorot lalu tekan [E] untuk membuka & mengambil item.',
    instructionMobile: 'Dekati peti yang disorot lalu ketuk tombol USE untuk mengambil item.',
    actionGoalDesktop: 'Dekati peti dan tekan [E] atau ambil 1 item.',
    actionGoalMobile: 'Dekati peti lalu ketuk USE.',
    keycapsDesktop: ['E'],
    target: {
      kind: 'world',
      worldEntity: 'nearest_container',
      desktopSelector: '[data-testid="hud-interact-btn"]',
      mobileSelector: '[data-testid="mobile-interact-btn"]',
      padPx: 12,
    },
    cameraPanToWorld: true,
    highlightWorldBeacon: true,
    requiredActions: ['interacted_world', 'looted_item'],
  },

  // 4. Inventory (open -> inspect/use)
  {
    id: 'step_inventory_open',
    moduleId: 'inventory',
    moduleNumber: 4,
    chapter: 2,
    title: 'Membuka Inventory',
    instructionDesktop: 'Tekan [Tab] atau klik tombol tas Inventory untuk melihat barang bawaanmu.',
    instructionMobile: 'Ketuk ikon tas Inventory di bagian atas layar.',
    actionGoalDesktop: 'Buka jendela Inventory.',
    actionGoalMobile: 'Ketuk tombol Inventory.',
    keycapsDesktop: ['Tab'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-inventory-btn"]',
      mobileSelector: '[data-testid="mobile-inventory-btn"]',
      padPx: 8,
    },
    requiredActions: ['opened_inventory'],
  },
  {
    id: 'step_inventory_use',
    moduleId: 'inventory',
    moduleNumber: 4,
    chapter: 2,
    title: 'Memakai & Mengatur Item',
    instructionDesktop: 'Pilih salah satu item di tas lalu tekan Use / Equip, atau pasang ke Quick Shortcut.',
    instructionMobile: 'Ketuk item di daftar lalu tekan Use atau Equip.',
    actionGoalDesktop: 'Klik item lalu tekan Use / Equip (atau lanjut).',
    actionGoalMobile: 'Pilih item dan tekan Use / Equip.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="inventory-item-inspector"], [data-testid="inventory-item-grid"]',
      mobileSelector: '[data-testid="inventory-item-inspector"], [data-testid="inventory-item-grid"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-inventory-btn"]',
    fallbackOpenerMobile: '[data-testid="mobile-inventory-btn"]',
    fallbackPromptDesktop: 'Buka Inventory [Tab] terlebih dahulu.',
    fallbackPromptMobile: 'Ketuk ikon Inventory terlebih dahulu.',
    requiredActions: ['used_or_equipped_item', 'assigned_quick_slot'],
  },

  // 5. Quick Access
  {
    id: 'step_quick_access',
    moduleId: 'quick_access',
    moduleNumber: 5,
    chapter: 2,
    title: 'Quick Access Slot (1–6)',
    instructionDesktop: 'Tekan angka 1–6 atau klik Quick Slot untuk cepat memakai senjata, medkit, atau makanan.',
    instructionMobile: 'Ketuk salah satu tombol Quick Slot untuk ganti senjata / pakai item cepat.',
    actionGoalDesktop: 'Aktifkan 1 Quick Slot (coba tekan [6] untuk Pistol atau [1] untuk Parang).',
    actionGoalMobile: 'Ketuk salah satu Quick Slot di bar bawah.',
    keycapsDesktop: ['1', '2', '3', '6'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="quickslot-btn-6"], [data-testid="hud-hotbar"]',
      mobileSelector: '[data-testid="mobile-quick-slots-bar"]',
      padPx: 8,
    },
    requiredActions: ['activated_quick_slot'],
  },

  // 6. Combat Tutorial (Target Lock + Auto Aim -> Attack -> Dodge & Reload)
  {
    id: 'step_combat_lock',
    moduleId: 'combat',
    moduleNumber: 6,
    chapter: 2,
    title: 'Combat · Auto Aim & Target Lock',
    instructionDesktop: 'Zombie latihan muncul di dekatmu! Auto Aim aktif otomatis. Tekan [T] untuk mengunci target.',
    instructionMobile: 'Zombie latihan muncul di dekatmu! Ketuk tombol LOCK untuk mengunci target.',
    actionGoalDesktop: 'Tekan [T] untuk mengunci zombie (atau langsung serang).',
    actionGoalMobile: 'Ketuk tombol LOCK (atau langsung serang).',
    keycapsDesktop: ['T', 'G'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-lock-target-btn"]',
      mobileSelector: '[data-testid="mobile-aim-btn"]',
      worldEntity: 'tutorial_zombie',
      padPx: 10,
    },
    cameraPanToWorld: true,
    highlightWorldBeacon: true,
    requiredActions: ['locked_target', 'attacked_zombie', 'killed_zombie'],
  },
  {
    id: 'step_combat_attack',
    moduleId: 'combat',
    moduleNumber: 6,
    chapter: 2,
    title: 'Combat · Serang Zombie',
    instructionDesktop: 'Tekan Space atau Klik Kiri untuk menyerang zombie dengan senjata aktifmu.',
    instructionMobile: 'Tekan tombol ATTACK merah di kanan bawah untuk menyerang zombie.',
    actionGoalDesktop: 'Serang atau kalahkan zombie latihan!',
    actionGoalMobile: 'Tekan ATTACK untuk menyerang zombie!',
    keycapsDesktop: ['Space', 'Klik'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-attack-btn"]',
      mobileSelector: '[data-testid="mobile-attack-btn"]',
      worldEntity: 'tutorial_zombie',
      padPx: 10,
    },
    highlightWorldBeacon: true,
    requiredActions: ['attacked_zombie', 'killed_zombie'],
  },
  {
    id: 'step_combat_dodge',
    moduleId: 'combat',
    moduleNumber: 6,
    chapter: 2,
    title: 'Combat · Dodge & Reload',
    instructionDesktop: 'Tekan [Q] untuk Dodge menghindar dari serangan. Tekan [R] saat memakai senjata api untuk Reload.',
    instructionMobile: 'Ketuk tombol ROLL untuk Dodge menghindar. Gunakan tombol Reload saat peluru habis.',
    actionGoalDesktop: 'Lakukan 1x Dodge [Q] atau Reload [R].',
    actionGoalMobile: 'Ketuk tombol ROLL (atau Reload).',
    keycapsDesktop: ['Q', 'R'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-dodge-btn"]',
      mobileSelector: '[data-testid="mobile-dodge-btn"]',
      padPx: 10,
    },
    requiredActions: ['dodged', 'reloaded_weapon'],
  },

  // 7. Resource Gathering
  {
    id: 'step_resource_gathering',
    moduleId: 'resource_gathering',
    moduleNumber: 7,
    chapter: 3,
    title: 'Mengumpulkan Resource',
    instructionDesktop: 'Dekati pohon yang disorot lalu tekan [E] untuk menebang dan mengumpulkan Kayu.',
    instructionMobile: 'Dekati pohon yang disorot lalu ketuk tombol USE untuk menebang Kayu.',
    actionGoalDesktop: 'Tebang pohon atau kumpulkan 1 resource alam.',
    actionGoalMobile: 'Dekati pohon lalu ketuk USE untuk panen Kayu.',
    keycapsDesktop: ['E'],
    target: {
      kind: 'world',
      worldEntity: 'nearest_tree',
      desktopSelector: '[data-testid="hud-interact-btn"]',
      mobileSelector: '[data-testid="mobile-interact-btn"]',
      padPx: 14,
    },
    cameraPanToWorld: true,
    highlightWorldBeacon: true,
    requiredActions: ['harvested_resource'],
  },

  // 8. Crafting
  {
    id: 'step_crafting_open',
    moduleId: 'crafting',
    moduleNumber: 8,
    chapter: 3,
    title: 'Membuka Menu Crafting',
    instructionDesktop: 'Tekan [I] atau klik ikon Craft & Build untuk merakit perlengkapan bertahan hidup.',
    instructionMobile: 'Buka Menu kanan atas lalu pilih tombol Craft.',
    actionGoalDesktop: 'Buka menu Crafting [I].',
    actionGoalMobile: 'Buka Menu -> Craft.',
    keycapsDesktop: ['I'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-markas-upgrade-btn"]',
      mobileSelector: '[data-testid="sidebar-item-crafting"], [data-testid="hud-hamburger-btn"]',
      padPx: 8,
    },
    requiredActions: ['opened_crafting'],
  },
  {
    id: 'step_crafting_make',
    moduleId: 'crafting',
    moduleNumber: 8,
    chapter: 3,
    title: 'Merakit Item Pertama',
    instructionDesktop: 'Lihat bahan yang dibutuhkan pada resep lalu tekan tombol Craft pada item yang tersedia.',
    instructionMobile: 'Pilih resep dengan bahan cukup lalu ketuk Craft.',
    actionGoalDesktop: 'Buat 1 item sederhana di menu Craft.',
    actionGoalMobile: 'Ketuk Craft pada salah satu resep.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="crafting-recipes-list"]',
      mobileSelector: '[data-testid="crafting-recipes-list"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-markas-upgrade-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-hamburger-btn"]',
    fallbackPromptDesktop: 'Buka menu Crafting [I] terlebih dahulu.',
    fallbackPromptMobile: 'Buka Menu -> Craft terlebih dahulu.',
    requiredActions: ['crafted_item'],
  },

  // 9. Base Building
  {
    id: 'step_building_tab',
    moduleId: 'base_building',
    moduleNumber: 9,
    chapter: 3,
    title: 'Pembangunan Markas',
    instructionDesktop: 'Buka tab Build untuk memilih struktur pertahanan seperti Barikade Kayu atau Api Unggun.',
    instructionMobile: 'Ketuk tab Build untuk melihat daftar bangunan pertahanan.',
    actionGoalDesktop: 'Pilih tab Build di menu Craft & Base.',
    actionGoalMobile: 'Ketuk tab Build.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="tab-building"]',
      mobileSelector: '[data-testid="tab-building"]',
      padPx: 6,
    },
    fallbackOpenerDesktop: '[data-testid="hud-markas-upgrade-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-hamburger-btn"]',
    fallbackPromptDesktop: 'Buka menu Craft & Base [I] lalu pilih tab Build.',
    fallbackPromptMobile: 'Buka Menu -> Craft lalu pilih tab Build.',
    requiredActions: ['opened_building_tab', 'built_structure'],
  },
  {
    id: 'step_building_place',
    moduleId: 'base_building',
    moduleNumber: 9,
    chapter: 3,
    title: 'Pasang Struktur Pertahanan',
    instructionDesktop: 'Periksa kebutuhan Kayu lalu tekan Build untuk menempatkan Barikade di depan karakter.',
    instructionMobile: 'Ketuk Build pada struktur pertahanan untuk memasangnya di markas.',
    actionGoalDesktop: 'Bangun 1 struktur pertahanan markas.',
    actionGoalMobile: 'Ketuk Build pada blueprint bangunan.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="defense-blueprint-barikade_kayu"], [data-testid="crafting-building-modal"]',
      mobileSelector: '[data-testid="defense-blueprint-barikade_kayu"], [data-testid="crafting-building-modal"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-markas-upgrade-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-hamburger-btn"]',
    requiredActions: ['built_structure'],
  },

  // 10. House Upgrade Tutorial (Dedicated Section 4 Flow!)
  {
    id: 'step_upgrade_select_house',
    moduleId: 'house_upgrade',
    moduleNumber: 10,
    chapter: 3,
    title: 'Upgrade Rumah · Pilih Bangunan',
    instructionDesktop: 'Pilih rumah (Markas Utama) dengan klik langsung bangunan untuk melihat informasi bangunan.',
    instructionMobile: 'Ketuk bangunan rumah (Markas Utama) di layar untuk melihat informasi bangunan.',
    actionGoalDesktop: 'Klik bangunan Markas Utama yang disorot.',
    actionGoalMobile: 'Ketuk bangunan Markas Utama yang disorot.',
    target: {
      kind: 'world',
      worldEntity: 'main_base',
      padPx: 14,
    },
    cameraPanToWorld: true,
    highlightWorldBeacon: true,
    requiredActions: ['selected_building', 'opened_markas_upgrade', 'upgraded_building'],
  },
  {
    id: 'step_upgrade_open_menu',
    moduleId: 'house_upgrade',
    moduleNumber: 10,
    chapter: 3,
    title: 'Upgrade Rumah · Buka Menu Upgrade',
    instructionDesktop: 'Tekan tombol Upgrade pada info bangunan (atau Menu -> Base) untuk membuka peningkatan rumah.',
    instructionMobile: 'Ketuk tombol Upgrade di info bangunan untuk membuka menu peningkatan.',
    actionGoalDesktop: 'Buka menu Base Upgrade.',
    actionGoalMobile: 'Ketuk tombol Upgrade.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-markas-upgrade-open-btn"], [data-testid="hud-markas-status"]',
      mobileSelector: '[data-testid="hud-markas-upgrade-open-btn"], [data-testid="hud-markas-status"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-hamburger-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-hamburger-btn"]',
    requiredActions: ['opened_markas_upgrade', 'upgraded_building'],
  },
  {
    id: 'step_upgrade_execute',
    moduleId: 'house_upgrade',
    moduleNumber: 10,
    chapter: 3,
    title: 'Upgrade Rumah · Material & Level',
    instructionDesktop: 'Upgrade meningkatkan HP bangunan, mengubah material Kayu -> Batu -> Besi, dan membuka Turret pertahanan.',
    instructionMobile: 'Upgrade memperkuat HP bangunan & membuka Turret pertahanan otomatis.',
    actionGoalDesktop: 'Tekan Upgrade jika material cukup, atau cek bahan yang kurang.',
    actionGoalMobile: 'Ketuk Upgrade jika bahan cukup.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="upgrade-markas-btn"], [data-testid="markas-upgrade-panel"]',
      mobileSelector: '[data-testid="upgrade-markas-btn"], [data-testid="markas-upgrade-panel"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-markas-upgrade-open-btn"], [data-testid="hud-hamburger-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-markas-upgrade-open-btn"], [data-testid="hud-hamburger-btn"]',
    requiredActions: ['upgraded_building'],
  },

  // 11. Mission System
  {
    id: 'step_missions_open',
    moduleId: 'missions',
    moduleNumber: 11,
    chapter: 4,
    title: 'Sistem Misi & Objective',
    instructionDesktop: 'Tekan [J] atau buka Menu -> Quests untuk melihat misi utama, progres, dan hadiah.',
    instructionMobile: 'Buka Menu kanan atas lalu pilih Quests untuk melihat misi.',
    actionGoalDesktop: 'Buka jendela Misi [J].',
    actionGoalMobile: 'Buka Menu -> Quests.',
    keycapsDesktop: ['J'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="open-journal-btn"], [data-testid="hud-hamburger-btn"]',
      mobileSelector: '[data-testid="open-journal-btn"], [data-testid="hud-hamburger-btn"]',
      padPx: 8,
    },
    requiredActions: ['opened_journal'],
  },
  {
    id: 'step_missions_track',
    moduleId: 'missions',
    moduleNumber: 11,
    chapter: 4,
    title: 'Lacak Objective & Reward',
    instructionDesktop: 'Periksa daftar objective & hadiah KPN/XP. Pilih Track pada misi untuk melihat petunjuk lokasi.',
    instructionMobile: 'Lihat objective & reward misi, lalu ketuk Track untuk melacak tujuan.',
    actionGoalDesktop: 'Tekan Track pada salah satu misi (atau lanjut).',
    actionGoalMobile: 'Ketuk Track pada misi (atau lanjut).',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="journal-quest-list"]',
      mobileSelector: '[data-testid="journal-quest-list"]',
      padPx: 8,
    },
    fallbackOpenerDesktop: '[data-testid="hud-hamburger-btn"]',
    fallbackOpenerMobile: '[data-testid="hud-hamburger-btn"]',
    requiredActions: ['tracked_quest', 'progressed_quest'],
  },

  // 12. Survival Status
  {
    id: 'step_survival_status',
    moduleId: 'survival_status',
    moduleNumber: 12,
    chapter: 4,
    title: 'Status Survival (HP, Stamina, Hunger, Thirst)',
    instructionDesktop: 'Pantau HP, Stamina, Hunger, Thirst & Infection di kiri atas. Gunakan makanan atau medkit untuk memulihkan kondisi.',
    instructionMobile: 'Pantau HP, Stamina, Hunger, Thirst & Infection di kiri atas. Gunakan makanan/medkit bila menurun.',
    actionGoalDesktop: 'Gunakan 1 makanan/medkit dari Quick Slot / Inventory, atau klik Selesai.',
    actionGoalMobile: 'Pakai makanan/medkit atau ketuk Selesai.',
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-vitals-bar"]',
      mobileSelector: '[data-testid="hud-vitals-bar"]',
      padPx: 8,
    },
    requiredActions: ['used_consumable', 'used_or_equipped_item'],
  },

  // 13. Map Navigation & World Exploration
  {
    id: 'step_map_navigation',
    moduleId: 'map_navigation',
    moduleNumber: 11,
    chapter: 4,
    title: 'Navigasi Peta & 7 Wilayah',
    instructionDesktop: 'Tekan [M] untuk membuka World Map. Pantau 7 wilayah open-world, World Seed, event aktif & fast travel.',
    instructionMobile: 'Ketuk tombol Menu → Map untuk membuka Peta Dunia dan memantau 7 wilayah.',
    actionGoalDesktop: 'Tekan [M] untuk membuka Peta Dunia.',
    actionGoalMobile: 'Buka World Map dari tombol Menu.',
    keycapsDesktop: ['M'],
    target: {
      kind: 'ui',
      desktopSelector: '[data-testid="hud-minimap"]',
      mobileSelector: '[data-testid="hud-hamburger-btn"]',
      padPx: 8,
    },
    requiredActions: ['opened_map'],
  },
];

export const CONTEXTUAL_HINTS: Record<ContextualHintId, ContextualHintDef> = {
  first_inventory: {
    id: 'first_inventory',
    title: 'Tips Inventory',
    textDesktop: 'Klik item untuk Use, Equip, Deposit ke loker markas, atau pasang ke Quick Shortcut [1–6].',
    textMobile: 'Ketuk item untuk Use, Equip, simpan ke loker, atau pasang ke Quick Slot.',
  },
  first_crafting: {
    id: 'first_crafting',
    title: 'Tips Crafting & Base',
    textDesktop: 'Gunakan tab Craft untuk merakit item, Build untuk memasang barikade, dan Base Upgrade untuk memperkuat markas.',
    textMobile: 'Geser tab Craft, Build, Base Upgrade & Farm untuk mengelola markasmu.',
  },
  first_vehicle: {
    id: 'first_vehicle',
    title: 'Tips Kendaraan',
    textDesktop: 'Periksa bahan bakar & kondisi mesin sebelum berkendara. Bagasi kendaraan bisa menyimpan loot berat!',
    textMobile: 'Cek bensin & mesin sebelum mengemudi. Gunakan bagasi untuk menyimpan barang tambahan.',
  },
  first_npc: {
    id: 'first_npc',
    title: 'Tips Survivor NPC',
    textDesktop: 'Selamatkan penyintas untuk direkrut ke markas, tukar item, dan tugaskan mereka sebagai Guard/Medic/Woodcutter.',
    textMobile: 'Rekrut penyintas agar bisa ditugaskan menjaga markas, berobat, atau mengumpulkan kayu.',
  },
  first_workstation: {
    id: 'first_workstation',
    title: 'Tips Workstation Markas',
    textDesktop: 'Kamu berada di dalam ruangan Markas! Tekan [E] untuk membuka upgrade ruangan, senjata, dan fasilitas.',
    textMobile: 'Kamu berada di ruangan Markas! Ketuk USE untuk membuka upgrade ruangan & senjata.',
  },
  first_character_custom: {
    id: 'first_character_custom',
    title: 'Tips Kustomisasi Karakter',
    textDesktop: 'Ubah gaya rambut, wajah, jaket, ransel, dan aksesori — semua perubahan langsung tampil di game & tersimpan.',
    textMobile: 'Atur tampilan karakter & outfit sesuai gayamu. Perubahan otomatis tersimpan.',
  },
  first_hud_editor: {
    id: 'first_hud_editor',
    title: 'Tips Custom HUD Editor',
    textDesktop: 'Seret modul HUD langsung di layar, atur skala/transparansi, lalu klik Save HUD untuk menyimpan tata letak.',
    textMobile: 'Seret tombol & modul HUD agar nyaman di genggamanmu, lalu ketuk Save HUD.',
  },
};

export function createInitialTutorialProgress(): TutorialProgressState {
  return {
    version: 1,
    started: false,
    active: false,
    paused: false,
    completedAll: false,
    skippedAll: false,
    currentStepIndex: 0,
    lastStepId: TUTORIAL_STEPS[0]?.id || null,
    completedModules: [],
    skippedModules: [],
    replayedModules: [],
    replaySingleModuleId: null,
    contextualEnabled: true,
    seenContextualHints: [],
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function loadStoredTutorialProgress(): TutorialProgressState {
  const base = createInitialTutorialProgress();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<TutorialProgressState>;
    const clampedIdx = Math.max(
      0,
      Math.min(
        TUTORIAL_STEPS.length - 1,
        typeof parsed.currentStepIndex === 'number' ? parsed.currentStepIndex : 0
      )
    );
    return {
      ...base,
      ...parsed,
      currentStepIndex: clampedIdx,
      completedModules: Array.isArray(parsed.completedModules) ? parsed.completedModules : [],
      skippedModules: Array.isArray(parsed.skippedModules) ? parsed.skippedModules : [],
      replayedModules: Array.isArray(parsed.replayedModules) ? parsed.replayedModules : [],
      seenContextualHints: Array.isArray(parsed.seenContextualHints) ? parsed.seenContextualHints : [],
      contextualEnabled: parsed.contextualEnabled !== false,
      replaySingleModuleId: parsed.replaySingleModuleId || null,
      chapterBreakPending: parsed.chapterBreakPending ?? null,
    };
  } catch {
    return base;
  }
}

export function saveStoredTutorialProgress(state: TutorialProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Determines whether a player entering gameplay should automatically start or resume the tutorial.
 * - First-time player (no progress yet, survivalSeconds < 12, zombieKills === 0): starts at Step 0.
 * - Mid-tutorial player who exited and came back: resumes right where they left off.
 * - Veteran/returning player who already played without tutorial OR completed/skipped it: stays unobtrusive.
 */
export function resolveTutorialStateOnEnterGameplay(
  current: TutorialProgressState,
  simSurvivalSeconds: number,
  zombieKills: number
): TutorialProgressState {
  if (current.completedAll || current.skippedAll) {
    return { ...current, active: false, replaySingleModuleId: null };
  }
  if (current.started) {
    // Resume unfinished tutorial exactly at last step (respecting paused flag if user manually paused)
    return {
      ...current,
      active: true,
      updatedAt: Date.now(),
    };
  }
  // Never started before: only auto-start for brand new survivors
  const isReturningVeteran = simSurvivalSeconds >= 20 || zombieKills >= 2;
  if (isReturningVeteran) {
    return {
      ...current,
      active: false,
      updatedAt: Date.now(),
    };
  }
  return {
    ...current,
    started: true,
    active: true,
    paused: false,
    currentStepIndex: 0,
    lastStepId: TUTORIAL_STEPS[0].id,
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function getActiveTutorialStep(state: TutorialProgressState): TutorialStepDef | null {
  if (!state.active || state.paused || state.chapterBreakPending) return null;
  return TUTORIAL_STEPS[state.currentStepIndex] || null;
}

function advanceStepInternal(
  state: TutorialProgressState,
  wasSkipped: boolean
): { next: TutorialProgressState; finishedModule?: TutorialModuleId; finishedAll?: boolean } {
  const curStep = TUTORIAL_STEPS[state.currentStepIndex];
  if (!curStep) {
    return {
      next: { ...state, active: false, completedAll: true, replaySingleModuleId: null, updatedAt: Date.now() },
      finishedAll: true,
    };
  }

  const nextIdx = state.currentStepIndex + 1;
  const nextStep = TUTORIAL_STEPS[nextIdx];
  const moduleFinished = !nextStep || nextStep.moduleId !== curStep.moduleId;

  const completedModules = new Set<TutorialModuleId>(state.completedModules);
  const skippedModules = new Set<TutorialModuleId>(state.skippedModules);

  if (moduleFinished) {
    if (wasSkipped && !completedModules.has(curStep.moduleId)) {
      skippedModules.add(curStep.moduleId);
    } else {
      completedModules.add(curStep.moduleId);
      skippedModules.delete(curStep.moduleId);
    }
  }

  // If replaying a single specific module from Settings, stop cleanly right after that module ends
  if (state.replaySingleModuleId && moduleFinished) {
    return {
      next: {
        ...state,
        active: false,
        paused: false,
        replaySingleModuleId: null,
        completedModules: Array.from(completedModules),
        skippedModules: Array.from(skippedModules),
        chapterBreakPending: null,
        updatedAt: Date.now(),
      },
      finishedModule: curStep.moduleId,
    };
  }

  if (!nextStep) {
    return {
      next: {
        ...state,
        active: false,
        paused: false,
        completedAll: true,
        replaySingleModuleId: null,
        completedModules: Array.from(completedModules),
        skippedModules: Array.from(skippedModules),
        chapterBreakPending: null,
        updatedAt: Date.now(),
      },
      finishedModule: curStep.moduleId,
      finishedAll: true,
    };
  }

  // Soft chapter break between chapters so players aren't forced to finish all 12 in one sitting
  const chapterChanged = nextStep.chapter !== curStep.chapter && !wasSkipped;

  return {
    next: {
      ...state,
      currentStepIndex: nextIdx,
      lastStepId: nextStep.id,
      completedModules: Array.from(completedModules),
      skippedModules: Array.from(skippedModules),
      chapterBreakPending: chapterChanged ? curStep.chapter : null,
      updatedAt: Date.now(),
    },
    finishedModule: moduleFinished ? curStep.moduleId : undefined,
  };
}

export function advanceTutorialOnAction(
  state: TutorialProgressState,
  action: TutorialActionEvent
): { next: TutorialProgressState; matched: boolean; finishedModule?: TutorialModuleId; finishedAll?: boolean } {
  const step = getActiveTutorialStep(state);
  if (!step) return { next: state, matched: false };
  if (!step.requiredActions.includes(action)) {
    return { next: state, matched: false };
  }
  const res = advanceStepInternal(state, false);
  return { ...res, matched: true };
}

export function stepTutorialNext(
  state: TutorialProgressState,
  asSkip = false
): TutorialProgressState {
  if (state.chapterBreakPending) {
    return {
      ...state,
      chapterBreakPending: null,
      paused: false,
      updatedAt: Date.now(),
    };
  }
  return advanceStepInternal(state, asSkip).next;
}

export function stepTutorialBack(state: TutorialProgressState): TutorialProgressState {
  const prevIdx = Math.max(0, state.currentStepIndex - 1);
  return {
    ...state,
    currentStepIndex: prevIdx,
    lastStepId: TUTORIAL_STEPS[prevIdx]?.id || state.lastStepId,
    chapterBreakPending: null,
    paused: false,
    updatedAt: Date.now(),
  };
}

export function pauseTutorial(state: TutorialProgressState): TutorialProgressState {
  return {
    ...state,
    paused: true,
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function resumeTutorial(state: TutorialProgressState): TutorialProgressState {
  return {
    ...state,
    started: true,
    active: true,
    paused: false,
    skippedAll: false,
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function skipTutorialAll(state: TutorialProgressState): TutorialProgressState {
  return {
    ...state,
    started: true,
    active: false,
    paused: false,
    skippedAll: true,
    replaySingleModuleId: null,
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function replayTutorialModule(
  state: TutorialProgressState,
  moduleId: TutorialModuleId,
  singleModuleOnly = true
): TutorialProgressState {
  const idx = TUTORIAL_STEPS.findIndex((s) => s.moduleId === moduleId);
  if (idx < 0) return state;
  const replayed = new Set<TutorialModuleId>(state.replayedModules);
  replayed.add(moduleId);
  return {
    ...state,
    started: true,
    active: true,
    paused: false,
    currentStepIndex: idx,
    lastStepId: TUTORIAL_STEPS[idx].id,
    replayedModules: Array.from(replayed),
    replaySingleModuleId: singleModuleOnly ? moduleId : null,
    chapterBreakPending: null,
    updatedAt: Date.now(),
  };
}

export function resetTutorialProgress(): TutorialProgressState {
  return {
    ...createInitialTutorialProgress(),
    started: true,
    active: true,
    updatedAt: Date.now(),
  };
}

export function markContextualHintSeen(
  state: TutorialProgressState,
  hintId: ContextualHintId
): TutorialProgressState {
  if (state.seenContextualHints.includes(hintId)) return state;
  return {
    ...state,
    seenContextualHints: [...state.seenContextualHints, hintId],
    updatedAt: Date.now(),
  };
}

export function evaluateBaseUpgradeReadiness(
  building: WorldBuilding | undefined,
  inventory: InventoryItemInstance[]
): BaseUpgradeReadiness {
  const currentLevel = building?.level || 1;
  const nextSpec = BASE_UPGRADE_TIERS[currentLevel + 1] || null;
  if (!nextSpec) {
    return {
      currentLevel,
      nextLevel: null,
      nextTier: null,
      canUpgrade: false,
      missingMaterials: [],
      hintText: 'Markas Utama sudah mencapai level maksimal (Baja Taktis)!',
    };
  }

  const getQty = (code: string) =>
    inventory.filter((i) => i.itemCode === code).reduce((acc, s) => acc + s.quantity, 0);

  const missingMaterials: BaseUpgradeReadiness['missingMaterials'] = [];
  for (const c of nextSpec.cost) {
    const have = getQty(c.itemCode);
    if (have < c.quantity) {
      missingMaterials.push({
        itemCode: c.itemCode,
        name: INDONESIAN_ITEMS[c.itemCode]?.name.split(' ')[0] || c.itemCode,
        have,
        need: c.quantity,
      });
    }
  }

  if (missingMaterials.length === 0) {
    return {
      currentLevel,
      nextLevel: nextSpec.level,
      nextTier: nextSpec.tier,
      canUpgrade: true,
      missingMaterials: [],
      hintText: `Material siap! Tekan Upgrade Lv.${nextSpec.level} (${nextSpec.tier}) untuk +HP & pertahanan Turret.`,
    };
  }

  const missingLabel = missingMaterials
    .map((m) => `${m.need - m.have} ${m.name}`)
    .join(', ');
  return {
    currentLevel,
    nextLevel: nextSpec.level,
    nextTier: nextSpec.tier,
    canUpgrade: false,
    missingMaterials,
    hintText: `Material kurang: ${missingLabel}. Tebang pohon di Forest, pecahkan batu, atau loot bangunan sekitar.`,
  };
}

export interface ProjectedViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
  offScreen: boolean;
}

/**
 * Projects a world-space entity (building, tree, crate, zombie, player) into exact CSS viewport pixels.
 */
export function projectWorldEntityToViewportRect(
  wx: number,
  wz: number,
  wyOffset: number,
  boxWidthPx: number,
  boxHeightPx: number,
  cameraView: {
    camX: number;
    camZ: number;
    zoom: number;
    bufferW: number;
    bufferH: number;
  },
  canvasRect: { left: number; top: number; width: number; height: number }
): ProjectedViewportRect {
  const iso = worldToIsoPixel(
    wx,
    wyOffset,
    wz,
    cameraView.camX,
    cameraView.camZ,
    cameraView.bufferW,
    cameraView.bufferH,
    cameraView.zoom
  );
  const scaleX = canvasRect.width / Math.max(1, cameraView.bufferW);
  const scaleY = canvasRect.height / Math.max(1, cameraView.bufferH);
  const cx = canvasRect.left + iso.px * scaleX;
  const cy = canvasRect.top + iso.py * scaleY;
  const w = Math.max(46, Math.round(boxWidthPx * cameraView.zoom));
  const h = Math.max(46, Math.round(boxHeightPx * cameraView.zoom));
  const offScreen =
    cx < canvasRect.left + 20 ||
    cx > canvasRect.left + canvasRect.width - 20 ||
    cy < canvasRect.top + 20 ||
    cy > canvasRect.top + canvasRect.height - 20;

  return {
    x: Math.max(10, Math.min(canvasRect.width - w - 10, Math.round(cx - w / 2))),
    y: Math.max(10, Math.min(canvasRect.height - h - 10, Math.round(cy - h / 2))),
    width: w,
    height: h,
    offScreen,
  };
}
