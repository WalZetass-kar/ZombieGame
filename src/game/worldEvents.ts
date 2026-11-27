import {
  DistrictId,
  DynamicWorldEvent,
  NPCInstance,
  WorldBuilding,
  WorldContainer,
  WorldEventType,
  ZombieInstance,
} from './types';
import { BOSS_ROTATION_ORDER, spawnUniqueBossZombie } from './bossAndEndingSystem';

export interface WorldEventBlueprint {
  type: Extract<
    WorldEventType,
    | 'supply_drop'
    | 'zombie_horde'
    | 'survivor_distress'
    | 'military_convoy'
    | 'abandoned_convoy'
    | 'military_patrol_remains'
    | 'loot_stash'
    | 'dangerous_weather'
    | 'special_zombie_encounter'
    | 'distant_gunshot'
    | 'traveling_horde'
    | 'special_loot_location'
    | 'sudden_weather_change'
  >;
  title: string;
  description: string;
  difficulty: 'Low' | 'Medium' | 'High' | 'Extreme';
  durationSeconds: number;
  spawnChance: number; // 0..1 per spawn roll
  isHarmful: boolean;
  rewardCurrency: number;
  rewardItems: { itemCode: string; quantity: number }[];
  consequenceText: string;
}

export const WORLD_EVENT_BLUEPRINTS: WorldEventBlueprint[] = [
  {
    type: 'supply_drop',
    title: 'BNPB Supply Drop',
    description: 'Emergency crate landed nearby with food, medicine, and materials.',
    difficulty: 'Low',
    durationSeconds: 180,
    spawnChance: 0.34,
    isHarmful: false,
    rewardCurrency: 45,
    rewardItems: [
      { itemCode: 'sarden_kaleng', quantity: 2 },
      { itemCode: 'perban_steril', quantity: 2 },
      { itemCode: 'besi_logam', quantity: 2 },
    ],
    consequenceText: 'Crate expires if not looted in time.',
  },
  {
    type: 'zombie_horde',
    title: 'Wandering Zombie Horde',
    description: 'A pack of infected is marching across the sector toward Base.',
    difficulty: 'High',
    durationSeconds: 150,
    spawnChance: 0.28,
    isHarmful: true,
    rewardCurrency: 75,
    rewardItems: [
      { itemCode: 'amunisi_9mm', quantity: 15 },
      { itemCode: 'batu_bata', quantity: 4 },
    ],
    consequenceText: 'If ignored, horde strikes Main Base walls (-180 HP).',
  },
  {
    type: 'survivor_distress',
    title: 'Survivor Distress Call',
    description: 'A stranded survivor is cornered by zombies and calling for help.',
    difficulty: 'Medium',
    durationSeconds: 170,
    spawnChance: 0.25,
    isHarmful: true,
    rewardCurrency: 60,
    rewardItems: [{ itemCode: 'obat_antibiotik', quantity: 1 }],
    consequenceText: 'If ignored, survivor perishes (-10 Reputation).',
  },
  {
    type: 'military_convoy',
    title: 'Abandoned Military Convoy',
    description: 'High-tier tactical crate guarded by armored infected. Alarm active.',
    difficulty: 'Extreme',
    durationSeconds: 200,
    spawnChance: 0.16,
    isHarmful: true,
    rewardCurrency: 100,
    rewardItems: [
      { itemCode: 'amunisi_9mm', quantity: 25 },
      { itemCode: 'inti_baja', quantity: 1 },
    ],
    consequenceText: 'Convoy alarm draws infected across 28m radius.',
  },
  {
    type: 'special_zombie_encounter',
    title: 'Special Infected Sighting',
    description: 'A dangerous Brute/Toxic pack has entered the district.',
    difficulty: 'High',
    durationSeconds: 180,
    spawnChance: 0.2,
    isHarmful: true,
    rewardCurrency: 110,
    rewardItems: [{ itemCode: 'inti_mutagen_boss', quantity: 1 }],
    consequenceText: 'Special infected remain hostile and ambush nearby explorers.',
  },
  {
    type: 'distant_gunshot',
    title: 'Suara Tembakan di Kejauhan',
    description: 'Rentetan tembakan terdengar di sektor sekitar — menarik zombie namun meninggalkan peti amunisi.',
    difficulty: 'Medium',
    durationSeconds: 165,
    spawnChance: 0.26,
    isHarmful: true,
    rewardCurrency: 65,
    rewardItems: [
      { itemCode: 'amunisi_9mm', quantity: 20 },
      { itemCode: 'perban_steril', quantity: 2 },
    ],
    consequenceText: 'Suara tembakan memancing zombie dalam radius 32m.',
  },
  {
    type: 'traveling_horde',
    title: 'Kawanan Zombie Bermigrasi',
    description: 'Kelompok zombie melintasi jalan penghubung & perbatasan desa. Cegat atau hindari jalur mereka!',
    difficulty: 'High',
    durationSeconds: 160,
    spawnChance: 0.24,
    isHarmful: true,
    rewardCurrency: 85,
    rewardItems: [
      { itemCode: 'besi_logam', quantity: 4 },
      { itemCode: 'medkit_taktis', quantity: 1 },
    ],
    consequenceText: 'Kawanan yang dibiarkan akan memukul dinding markas (-120 HP).',
  },
  {
    type: 'special_loot_location',
    title: 'Lokasi Loot Langka Terdeteksi',
    description: 'Peti ekspedisi tersembunyi berisi perlengkapan survival, bibit, dan material langka ditemukan!',
    difficulty: 'Low',
    durationSeconds: 210,
    spawnChance: 0.32,
    isHarmful: false,
    rewardCurrency: 70,
    rewardItems: [
      { itemCode: 'inti_baja', quantity: 1 },
      { itemCode: 'pancingan_bambu', quantity: 1 },
      { itemCode: 'sarden_kaleng', quantity: 3 },
    ],
    consequenceText: 'Lokasi loot akan dijarah penyintas lain jika terlambat.',
  },
  {
    type: 'sudden_weather_change',
    title: 'Perubahan Cuaca Mendadak',
    description: 'Badai hujan tropis / kabut tebal mendadak menyelimuti seluruh wilayah — segera cari tempat berlindung!',
    difficulty: 'Medium',
    durationSeconds: 120,
    spawnChance: 0.22,
    isHarmful: false,
    rewardCurrency: 35,
    rewardItems: [{ itemCode: 'air_mineral', quantity: 2 }],
    consequenceText: 'Hujan lebat mengisi Tandon Air & kebun secara otomatis.',
  },
  {
    type: 'abandoned_convoy',
    title: 'Abandoned Convoy',
    description: 'Iring-iringan kendaraan logistik terbengkalai dengan suku cadang mobil, BBM & komponen logam.',
    difficulty: 'High',
    durationSeconds: 195,
    spawnChance: 0.24,
    isHarmful: true,
    rewardCurrency: 90,
    rewardItems: [
      { itemCode: 'komponen_logam', quantity: 4 },
      { itemCode: 'jeriken_bensin', quantity: 1 },
      { itemCode: 'kit_perbaikan_kendaraan', quantity: 1 },
    ],
    consequenceText: 'Konvoi akan dipenuhi zombie jika dibiarkan terlalu lama.',
  },
  {
    type: 'military_patrol_remains',
    title: 'Military Patrol Remains',
    description: 'Sisa regu patroli militer yang gugur — menyimpan bubuk mesiu, amunisi, dan armor taktis.',
    difficulty: 'High',
    durationSeconds: 185,
    spawnChance: 0.22,
    isHarmful: true,
    rewardCurrency: 95,
    rewardItems: [
      { itemCode: 'bubuk_mesiu', quantity: 4 },
      { itemCode: 'amunisi_9mm', quantity: 24 },
      { itemCode: 'kit_perbaikan', quantity: 1 },
    ],
    consequenceText: 'Zombie bersenjata & armored berkeliaran di lokasi patroli.',
  },
  {
    type: 'loot_stash',
    title: 'Hidden Survivor Loot Stash',
    description: 'Gudang kecil tersembunyi milik penyintas lama berisi peralatan crafting, filter air & perbekalan.',
    difficulty: 'Low',
    durationSeconds: 200,
    spawnChance: 0.3,
    isHarmful: false,
    rewardCurrency: 55,
    rewardItems: [
      { itemCode: 'filter_air', quantity: 1 },
      { itemCode: 'kain_perca', quantity: 4 },
      { itemCode: 'komponen_logam', quantity: 3 },
    ],
    consequenceText: 'Peti rahasia akan hilang jika tidak diklaim tepat waktu.',
  },
  {
    type: 'dangerous_weather',
    title: 'Dangerous Tropical Storm',
    description: 'Badai petir ekstrem melanda sektor! Jarak pandang turun, bahaya hipotermia/sakit meningkat di ruang terbuka.',
    difficulty: 'High',
    durationSeconds: 135,
    spawnChance: 0.2,
    isHarmful: true,
    rewardCurrency: 60,
    rewardItems: [
      { itemCode: 'obat_antibiotik', quantity: 1 },
      { itemCode: 'baterai_aa', quantity: 2 },
    ],
    consequenceText: 'Berlindung di markas — petir & hujan memicu penyakit jika tetap di luar.',
  },
];

const EVENT_SPAWN_SECTORS: Array<{ x: number; z: number; district: DistrictId }> = [
  { x: 12, z: 16, district: 'DISTRIK_2_PUSAT_KOTA' },
  { x: -24, z: 8, district: 'DISTRIK_2_PUSAT_KOTA' },
  { x: 24, z: -2, district: 'DISTRIK_3_INDUSTRI' },
  { x: -6, z: -26, district: 'DISTRIK_1_PERMUKIMAN' },
  { x: -32, z: -6, district: 'DISTRIK_4_PEDESAAN' },
  { x: 10, z: 28, district: 'DISTRIK_3_INDUSTRI' },
  { x: -28, z: -26, district: 'DISTRIK_5_HUTAN' },
  { x: 76, z: 12, district: 'DISTRIK_4_PEDESAAN' },
  { x: 96, z: -4, district: 'DISTRIK_4_PEDESAAN' },
];

export function createInitialWorldEvents(): DynamicWorldEvent[] {
  const bp = WORLD_EVENT_BLUEPRINTS[0];
  return [
    {
      id: 'evt_init_supply',
      code: 'EVT-SUPPLY-1',
      title: bp.title,
      description: bp.description,
      district: 'DISTRIK_2_PUSAT_KOTA',
      x: 10,
      z: 8,
      type: 'supply_drop',
      difficulty: bp.difficulty,
      durationSeconds: bp.durationSeconds,
      remainingSeconds: bp.durationSeconds,
      spawnChance: bp.spawnChance,
      isHarmful: false,
      rewardCurrency: bp.rewardCurrency,
      rewardItems: bp.rewardItems,
      linkedEntityIds: ['c_evt_init_supply'],
      active: true,
      resolved: false,
      failed: false,
      consequenceText: bp.consequenceText,
      createdAt: Date.now(),
    },
  ];
}

export function spawnRandomWorldEvent(params: {
  existingEvents: DynamicWorldEvent[];
  playerX: number;
  playerZ: number;
  dayCount: number;
  seed: number;
  forcedType?: WorldEventBlueprint['type'];
}): {
  event: DynamicWorldEvent | null;
  spawnedContainers: WorldContainer[];
  spawnedZombies: ZombieInstance[];
  spawnedNpc: NPCInstance | null;
  soundAlert: { x: number; z: number; radius: number } | null;
} {
  const activeCount = params.existingEvents.filter((e) => e.active && !e.resolved && !e.failed).length;
  if (activeCount >= 3 && !params.forcedType) {
    return { event: null, spawnedContainers: [], spawnedZombies: [], spawnedNpc: null, soundAlert: null };
  }

  const bp = params.forcedType
    ? WORLD_EVENT_BLUEPRINTS.find((b) => b.type === params.forcedType) || WORLD_EVENT_BLUEPRINTS[0]
    : WORLD_EVENT_BLUEPRINTS[Math.abs(params.seed) % WORLD_EVENT_BLUEPRINTS.length];

  // Respect spawnChance unless forced
  if (!params.forcedType) {
    const roll = (Math.abs(params.seed * 7919 + params.dayCount * 31) % 100) / 100;
    if (roll > bp.spawnChance) {
      return { event: null, spawnedContainers: [], spawnedZombies: [], spawnedNpc: null, soundAlert: null };
    }
  }

  // Pick a sector at a comfortable exploration distance from player
  const sortedSectors = [...EVENT_SPAWN_SECTORS].sort((a, b) => {
    const da = Math.abs(Math.hypot(a.x - params.playerX, a.z - params.playerZ) - 24);
    const db = Math.abs(Math.hypot(b.x - params.playerX, b.z - params.playerZ) - 24);
    return da - db;
  });
  const chosen = sortedSectors[Math.abs(params.seed) % Math.min(3, sortedSectors.length)];
  const now = Date.now();
  const evtId = `evt_${bp.type}_${now}_${Math.abs(params.seed % 999)}`;

  const spawnedContainers: WorldContainer[] = [];
  const spawnedZombies: ZombieInstance[] = [];
  let spawnedNpc: NPCInstance | null = null;
  let soundAlert: { x: number; z: number; radius: number } | null = null;
  const linkedEntityIds: string[] = [];

  const makeZombie = (
    idx: number,
    archetype: ZombieInstance['archetype'],
    hp: number,
    ox: number,
    oz: number
  ): ZombieInstance => {
    const zId = `zevt_${evtId}_${idx}`;
    linkedEntityIds.push(zId);
    return {
      id: zId,
      archetype,
      variant: archetype === 'tank' || archetype === 'brute' ? 'keamanan' : 'sipil',
      x: chosen.x + ox,
      z: chosen.z + oz,
      spawnX: chosen.x + ox,
      spawnZ: chosen.z + oz,
      rotation: 0,
      health: hp,
      maxHealth: hp,
      state: 'Wandering',
      targetX: chosen.x,
      targetZ: chosen.z,
      attackCooldown: 0,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      stateTimer: 2,
      shirtColor: archetype === 'brute' ? '#ea580c' : archetype === 'toxic' ? '#65a30d' : '#7f1d1d',
    };
  };

  if (bp.type === 'supply_drop') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'BNPB Supply Drop Crate',
      type: 'Storage box',
      zone: 'Kota Kecil',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'sarden_kaleng', quantity: 2, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'perban_steril', quantity: 3, slotIndex: 1, durability: 100, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'besi_logam', quantity: 3, slotIndex: 2, durability: 100, isEquipped: false },
        { id: `${cId}_4`, itemCode: 'air_mineral', quantity: 2, slotIndex: 3, durability: 100, isEquipped: false },
      ],
    });
    spawnedZombies.push(makeZombie(1, 'walker', 85, 2.5, 1.5));
    spawnedZombies.push(makeZombie(2, 'runner', 65, -2.5, -1.5));
  } else if (bp.type === 'zombie_horde') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      spawnedZombies.push(
        makeZombie(i, i === 0 ? 'tank' : i % 2 === 0 ? 'runner' : 'walker', i === 0 ? 150 : 85, Math.cos(a) * 3, Math.sin(a) * 3)
      );
    }
  } else if (bp.type === 'survivor_distress') {
    const npcId = `npc_evt_${now}`;
    linkedEntityIds.push(npcId);
    spawnedNpc = {
      id: npcId,
      name: `Penyintas #${(Math.abs(params.seed) % 89) + 10}`,
      role: 'Penyintas Biasa',
      district: chosen.district,
      locationName: 'Distress Signal Site',
      x: chosen.x,
      z: chosen.z,
      spawnX: chosen.x,
      spawnZ: chosen.z,
      rotation: 0,
      health: 75,
      maxHealth: 100,
      state: 'Fleeing',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 55, morale: 45, stamina: 65 },
      jobProgress: 0,
      actionLabel: 'In Distress!',
      personality: 'Terjebak & Butuh Evakuasi',
      relationship: 55,
      shirtColor: '#0284c7',
      pantsColor: '#1e293b',
      skinColor: '#c68642',
      hairColor: '#1c1917',
      greetingText: 'Tolong! Zombie mengepungku! Selamatkan aku dan bawa ke markasmu!',
      dialogueChoices: [
        {
          id: `dlg_${npcId}_rescue`,
          label: 'Rescue & recruit to Base',
          responseText: 'Terima kasih! Aku ikut ke markasmu sekarang.',
          action: 'rescue_recruit',
          reputationGain: 15,
        },
      ],
      tradeOffers: [],
      shopStock: [{ itemCode: 'perban_steril', quantity: 2 }],
    };
    spawnedZombies.push(makeZombie(1, 'walker', 80, 3.2, 2.0));
    spawnedZombies.push(makeZombie(2, 'runner', 60, -3.0, 2.2));
  } else if (bp.type === 'military_convoy') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Military Convoy Crate',
      type: 'Storage box',
      zone: 'Pos Keamanan',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'amunisi_9mm', quantity: 30, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'helm_taktis', quantity: 1, slotIndex: 1, durability: 150, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'inti_baja', quantity: 2, slotIndex: 2, durability: 100, isEquipped: false },
        { id: `${cId}_4`, itemCode: 'jeriken_bensin', quantity: 1, slotIndex: 3, durability: 100, isEquipped: false },
      ],
    });
    spawnedZombies.push(makeZombie(1, 'tank', 175, 2.5, 2.2));
    spawnedZombies.push(makeZombie(2, 'screamer', 75, -2.5, -2.0));
    spawnedZombies.push(makeZombie(3, 'runner', 65, 2.8, -2.0));
    soundAlert = { x: chosen.x, z: chosen.z, radius: 28 };
  } else if (bp.type === 'special_zombie_encounter') {
    const isBossDay = params.dayCount >= 3;
    if (isBossDay) {
      const kind = BOSS_ROTATION_ORDER[Math.abs(params.seed + params.dayCount) % BOSS_ROTATION_ORDER.length];
      const bossZ = spawnUniqueBossZombie(kind, chosen.x, chosen.z, 1.0);
      linkedEntityIds.push(bossZ.id);
      spawnedZombies.push(bossZ);
    } else {
      spawnedZombies.push(makeZombie(1, 'brute', 210, 0, 0));
    }
    spawnedZombies.push(makeZombie(2, 'toxic', 110, 2.8, 1.8));
  } else if (bp.type === 'abandoned_convoy') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Peti Konvoi Logistik Terbengkalai',
      type: 'Vehicle trunk',
      zone: 'Jalan Penghubung',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'komponen_logam', quantity: 5, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'jeriken_bensin', quantity: 1, slotIndex: 1, durability: 100, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'kit_perbaikan_kendaraan', quantity: 1, slotIndex: 2, durability: 100, isEquipped: false },
        { id: `${cId}_4`, itemCode: 'ban_cadangan', quantity: 1, slotIndex: 3, durability: 100, isEquipped: false },
      ],
    });
    spawnedZombies.push(makeZombie(1, 'brute', 180, 3.0, 1.8));
    spawnedZombies.push(makeZombie(2, 'runner', 70, -2.5, 2.0));
  } else if (bp.type === 'military_patrol_remains') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Tas Patroli Militer Gugur',
      type: 'Backpack',
      zone: 'Pos Keamanan',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'bubuk_mesiu', quantity: 4, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'amunisi_9mm', quantity: 25, slotIndex: 1, durability: 100, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'kit_perbaikan', quantity: 1, slotIndex: 2, durability: 100, isEquipped: false },
      ],
    });
    spawnedZombies.push(makeZombie(1, 'tank', 165, 2.4, -1.8));
    spawnedZombies.push(makeZombie(2, 'sprinter', 70, -2.4, 2.0));
  } else if (bp.type === 'loot_stash') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Stash Rahasia Penyintas',
      type: 'Storage box',
      zone: 'Perumahan Warga',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'filter_air', quantity: 1, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'kain_perca', quantity: 4, slotIndex: 1, durability: 100, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'komponen_logam', quantity: 3, slotIndex: 2, durability: 100, isEquipped: false },
        { id: `${cId}_4`, itemCode: 'baterai_aa', quantity: 2, slotIndex: 3, durability: 100, isEquipped: false },
      ],
    });
  } else if (bp.type === 'dangerous_weather') {
    // Atmospheric storm event with hazard awareness
  } else if (bp.type === 'distant_gunshot') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Tas Amunisi Penembak Misterius',
      type: 'Backpack',
      zone: 'Kota Kecil',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'amunisi_9mm', quantity: 24, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'perban_steril', quantity: 2, slotIndex: 1, durability: 100, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'sarden_kaleng', quantity: 2, slotIndex: 2, durability: 100, isEquipped: false },
      ],
    });
    spawnedZombies.push(makeZombie(1, 'runner', 70, 2.8, 1.5));
    spawnedZombies.push(makeZombie(2, 'walker', 85, -2.5, -1.8));
    soundAlert = { x: chosen.x, z: chosen.z, radius: 32 };
  } else if (bp.type === 'traveling_horde') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      spawnedZombies.push(
        makeZombie(i, i % 3 === 0 ? 'runner' : 'walker', i % 3 === 0 ? 75 : 90, Math.cos(a) * 3.4, Math.sin(a) * 3.4)
      );
    }
  } else if (bp.type === 'special_loot_location') {
    const cId = `c_${evtId}`;
    linkedEntityIds.push(cId);
    spawnedContainers.push({
      id: cId,
      name: 'Peti Ekspedisi Langka',
      type: 'Storage box',
      zone: 'Persawahan',
      x: chosen.x,
      z: chosen.z,
      isSearched: false,
      items: [
        { id: `${cId}_1`, itemCode: 'inti_baja', quantity: 1, slotIndex: 0, durability: 100, isEquipped: false },
        { id: `${cId}_2`, itemCode: 'pancingan_bambu', quantity: 1, slotIndex: 1, durability: 120, isEquipped: false },
        { id: `${cId}_3`, itemCode: 'benih_tanaman', quantity: 6, slotIndex: 2, durability: 100, isEquipped: false },
        { id: `${cId}_4`, itemCode: 'medkit_taktis', quantity: 1, slotIndex: 3, durability: 100, isEquipped: false },
      ],
    });
  } else if (bp.type === 'sudden_weather_change') {
    // Pure atmospheric event — resolves automatically after surviving the storm window
    soundAlert = { x: chosen.x, z: chosen.z, radius: 20 };
  }

  const event: DynamicWorldEvent = {
    id: evtId,
    code: `EVT-${bp.type.slice(0, 4).toUpperCase()}`,
    title: bp.title,
    description: bp.description,
    district: chosen.district,
    x: chosen.x,
    z: chosen.z,
    type: bp.type,
    difficulty: bp.difficulty,
    durationSeconds: bp.durationSeconds,
    remainingSeconds: bp.durationSeconds,
    spawnChance: bp.spawnChance,
    isHarmful: bp.isHarmful,
    rewardCurrency: bp.rewardCurrency,
    rewardItems: bp.rewardItems,
    linkedEntityIds,
    active: true,
    resolved: false,
    failed: false,
    consequenceText: bp.consequenceText,
    createdAt: now,
  };

  return { event, spawnedContainers, spawnedZombies, spawnedNpc, soundAlert };
}

export interface StepWorldEventsOutput {
  updatedEvents: DynamicWorldEvent[];
  resolvedEvents: DynamicWorldEvent[];
  failedEvents: DynamicWorldEvent[];
  baseDamageFromIgnoredHorde: number;
  reputationPenalty: number;
  notifications: Array<{ text: string; level: 'info' | 'success' | 'warning' | 'critical' }>;
}

export function stepWorldEvents(params: {
  events: DynamicWorldEvent[];
  containers: WorldContainer[];
  zombies: ZombieInstance[];
  npcs: NPCInstance[];
  mainBase?: WorldBuilding;
  dt: number;
}): StepWorldEventsOutput {
  const resolvedEvents: DynamicWorldEvent[] = [];
  const failedEvents: DynamicWorldEvent[] = [];
  let baseDamageFromIgnoredHorde = 0;
  let reputationPenalty = 0;
  const notifications: Array<{ text: string; level: 'info' | 'success' | 'warning' | 'critical' }> = [];

  const updatedEvents = params.events.map((ev) => {
    if (!ev.active || ev.resolved || ev.failed) return ev;

    const next = { ...ev };
    const linked = ev.linkedEntityIds || [];

    // Check real in-world completion conditions
    let isComplete = false;
    if (
      ev.type === 'supply_drop' ||
      ev.type === 'military_convoy' ||
      ev.type === 'supply_cache' ||
      ev.type === 'distant_gunshot' ||
      ev.type === 'special_loot_location'
    ) {
      const crate = params.containers.find((c) => linked.includes(c.id));
      if (crate && (crate.isSearched || crate.items.length === 0)) {
        isComplete = true;
      }
    } else if (
      ev.type === 'zombie_horde' ||
      ev.type === 'special_zombie_encounter' ||
      ev.type === 'traveling_horde'
    ) {
      const linkedZombies = params.zombies.filter((z) => linked.includes(z.id));
      if (linkedZombies.length > 0 && linkedZombies.every((z) => z.state === 'Dead' || z.health <= 0)) {
        isComplete = true;
      }
    } else if (ev.type === 'survivor_distress' || ev.type === 'npc_distress') {
      const npc = params.npcs.find((n) => linked.includes(n.id));
      if (npc && npc.status === 'base_member') {
        isComplete = true;
      }
    }

    if (isComplete) {
      next.resolved = true;
      next.active = false;
      resolvedEvents.push(next);
      notifications.push({ text: `Event Complete: ${ev.title}`, level: 'success' });
      return next;
    }

    // Countdown event timer
    if (typeof next.remainingSeconds === 'number') {
      next.remainingSeconds = Math.max(0, next.remainingSeconds - params.dt);
      if (next.remainingSeconds <= 0) {
        next.active = false;
        next.failed = true;
        failedEvents.push(next);

        if (ev.type === 'zombie_horde') {
          baseDamageFromIgnoredHorde += 180;
          notifications.push({ text: 'Horde Struck Base (-180 HP)', level: 'critical' });
        } else if (ev.type === 'survivor_distress') {
          reputationPenalty += 10;
          notifications.push({ text: 'Distressed Survivor Lost', level: 'warning' });
        } else {
          notifications.push({ text: `Event Expired: ${ev.title}`, level: 'warning' });
        }
      }
    }

    return next;
  });

  return {
    updatedEvents,
    resolvedEvents,
    failedEvents,
    baseDamageFromIgnoredHorde,
    reputationPenalty,
    notifications,
  };
}
