import { INDONESIAN_ITEMS } from './itemsData';
import { createInitialNPCs } from './questsData';
import { addItemsToStorage } from './tradingStorage';
import {
  InventoryItemInstance,
  NPCInstance,
  NPCJobType,
  NPCShopStockItem,
  PlayerStructure,
  StorageContainerState,
  VehicleInstance,
  WorldBuilding,
  ZombieInstance,
} from './types';

export interface NPCJobMeta {
  job: NPCJobType;
  label: string;
  summary: string;
  cycleSeconds: number;
  offsetX: number;
  offsetZ: number;
}

export const NPC_JOB_META: Record<NPCJobType, NPCJobMeta> = {
  Idle: {
    job: 'Idle',
    label: 'Idle',
    summary: 'Patrols outer courtyard',
    cycleSeconds: 60,
    offsetX: 0,
    offsetZ: 7.4,
  },
  Woodcutter: {
    job: 'Woodcutter',
    label: 'Woodcutter',
    summary: '+2 Wood / cycle',
    cycleSeconds: 26,
    offsetX: -9.0,
    offsetZ: -2.0,
  },
  Miner: {
    job: 'Miner',
    label: 'Miner',
    summary: '+2 Stone & Iron',
    cycleSeconds: 30,
    offsetX: -8.8,
    offsetZ: 5.5,
  },
  Guard: {
    job: 'Guard',
    label: 'Guard',
    summary: 'Patrols street & perimeter',
    cycleSeconds: 1.3,
    offsetX: 8.2,
    offsetZ: 5.5,
  },
  Medic: {
    job: 'Medic',
    label: 'Medic',
    summary: 'Tends yard & heals nearby survivors',
    cycleSeconds: 12,
    offsetX: 6.8,
    offsetZ: -1.8,
  },
  Technician: {
    job: 'Technician',
    label: 'Technician',
    summary: 'Repairs base & vehicles outside',
    cycleSeconds: 16,
    offsetX: -7.2,
    offsetZ: 6.4,
  },
  Scavenger: {
    job: 'Scavenger',
    label: 'Scavenger',
    summary: 'Roams street for loot & KPN',
    cycleSeconds: 34,
    offsetX: 11.5,
    offsetZ: -3.2,
  },
  Crafter: {
    job: 'Crafter',
    label: 'Assist Crafting',
    summary: '+22% Workbench speed & crafts parts',
    cycleSeconds: 28,
    offsetX: -6.8,
    offsetZ: -5.8,
  },
};

export const ALL_NPC_JOBS: NPCJobType[] = [
  'Woodcutter',
  'Miner',
  'Guard',
  'Medic',
  'Technician',
  'Scavenger',
  'Crafter',
  'Idle',
];

function defaultShopStockForRole(role: NPCInstance['role']): NPCShopStockItem[] {
  switch (role) {
    case 'Pedagang':
      return [
        { itemCode: 'mi_instan', quantity: 8 },
        { itemCode: 'air_mineral', quantity: 8 },
        { itemCode: 'sarden_kaleng', quantity: 5 },
        { itemCode: 'kayu_papan', quantity: 14 },
        { itemCode: 'batu_bata', quantity: 10 },
        { itemCode: 'kain_perca', quantity: 8 },
        { itemCode: 'benih_tanaman', quantity: 8 },
      ];
    case 'Dokter':
      return [
        { itemCode: 'perban_steril', quantity: 8 },
        { itemCode: 'antiseptik', quantity: 5 },
        { itemCode: 'obat_antibiotik', quantity: 4 },
      ];
    case 'Mekanik':
      return [
        { itemCode: 'jeriken_bensin', quantity: 4 },
        { itemCode: 'kit_perbaikan_kendaraan', quantity: 3 },
        { itemCode: 'kit_perbaikan', quantity: 3 },
        { itemCode: 'besi_logam', quantity: 10 },
        { itemCode: 'komponen_logam', quantity: 8 },
        { itemCode: 'komponen_elektronik', quantity: 6 },
        { itemCode: 'baterai_aa', quantity: 4 },
        { itemCode: 'obeng_mekanik', quantity: 2 },
      ];
    case 'Petugas Keamanan':
      return [
        { itemCode: 'amunisi_9mm', quantity: 60 },
        { itemCode: 'bubuk_mesiu', quantity: 8 },
        { itemCode: 'pistol_g2', quantity: 1 },
        { itemCode: 'helm_taktis', quantity: 2 },
        { itemCode: 'rompi_anti_peluru', quantity: 1 },
      ];
    case 'Petani':
      return [
        { itemCode: 'benih_tanaman', quantity: 10 },
        { itemCode: 'hasil_panen_segar', quantity: 6 },
        { itemCode: 'beras_5kg', quantity: 3 },
        { itemCode: 'kayu_papan', quantity: 10 },
      ];
    case 'Pemimpin Kelompok':
      return [
        { itemCode: 'nasi_goreng_darurat', quantity: 4 },
        { itemCode: 'perban_steril', quantity: 5 },
        { itemCode: 'amunisi_9mm', quantity: 30 },
        { itemCode: 'barikade_kit', quantity: 3 },
      ];
    default:
      return [
        { itemCode: 'kain_perca', quantity: 5 },
        { itemCode: 'air_mineral', quantity: 3 },
      ];
  }
}

function defaultJobForRole(role: NPCInstance['role']): NPCJobType {
  switch (role) {
    case 'Pemimpin Kelompok':
    case 'Petugas Keamanan':
      return 'Guard';
    case 'Dokter':
      return 'Medic';
    case 'Mekanik':
      return 'Technician';
    case 'Petani':
      return 'Woodcutter';
    case 'Pedagang':
    default:
      return 'Scavenger';
  }
}

export function createExpandedNPCs(): NPCInstance[] {
  const baseList = createInitialNPCs().map((npc) => {
    const startsAtBase =
      npc.id === 'npc_hendra' || npc.id === 'npc_dedi' || npc.id === 'npc_tono';
    const job = startsAtBase ? defaultJobForRole(npc.role) : 'Idle';
    // Spread crew outdoors on streets & perimeter yards — NEVER clumped inside the player's Markas!
    const basePos =
      npc.id === 'npc_hendra'
        ? { x: -4.2, z: -9.8 }
        : npc.id === 'npc_dedi'
        ? { x: 6.8, z: -7.5 }
        : npc.id === 'npc_tono'
        ? { x: -21.5, z: -5.2 }
        : { x: npc.x, z: npc.z };

    return {
      ...npc,
      x: basePos.x,
      z: basePos.z,
      spawnX: basePos.x,
      spawnZ: basePos.z,
      status: (startsAtBase ? 'base_member' : 'stranded') as NPCInstance['status'],
      job,
      needs: { hunger: 85, morale: 80, stamina: 90 },
      jobProgress: 0,
      actionLabel: startsAtBase ? `${job} Patrol` : 'Roaming Survivor',
      shopStock: defaultShopStockForRole(npc.role),
    };
  });

  // Discoverable roaming outdoor survivors patrolling streets, markets, hospitals & outer districts
  const extraSurvivors: NPCInstance[] = [
    {
      id: 'npc_agus',
      name: 'Pak Agus Santoso',
      role: 'Petani',
      district: 'DISTRIK_5_HUTAN',
      locationName: 'Pinggir Hutan Bambu',
      x: -31,
      z: -24,
      spawnX: -31,
      spawnZ: -24,
      rotation: 0.4,
      health: 88,
      maxHealth: 100,
      state: 'Patrolling',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 62, morale: 58, stamina: 75 },
      jobProgress: 0,
      actionLabel: 'Roaming Woodcutter',
      personality: 'Tangguh & Ahli Tebang Kayu',
      relationship: 50,
      shirtColor: '#15803d',
      pantsColor: '#292524',
      skinColor: '#8d5524',
      hairColor: '#1c1917',
      greetingText: 'Tolong bawa aku ke markas! Aku bisa menebang kayu & bambu setiap hari.',
      dialogueChoices: [
        {
          id: 'dlg_agus_rescue',
          label: 'Rescue & recruit to Base',
          responseText: 'Terima kasih! Aku langsung menuju Markas Utama dan siap kerja jadi Woodcutter.',
          action: 'rescue_recruit',
          reputationGain: 10,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_agus_1',
          giveItemCode: 'kayu_papan',
          giveQuantity: 5,
          costItemCode: 'mi_instan',
          costQuantity: 1,
        },
      ],
      shopStock: [
        { itemCode: 'kayu_papan', quantity: 12 },
        { itemCode: 'bambu_batang', quantity: 10 },
      ],
    },
    {
      id: 'npc_sari',
      name: 'Mbak Sari Lestari',
      role: 'Mekanik',
      district: 'DISTRIK_3_INDUSTRI',
      locationName: 'Gudang Material Timur',
      x: 26,
      z: -22,
      spawnX: 26,
      spawnZ: -22,
      rotation: -0.9,
      health: 92,
      maxHealth: 100,
      state: 'Patrolling',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 65, morale: 60, stamina: 82 },
      jobProgress: 0,
      actionLabel: 'Roaming Miner',
      personality: 'Teliti & Ahli Bongkar Beton/Besi',
      relationship: 52,
      shirtColor: '#ca8a04',
      pantsColor: '#1e293b',
      skinColor: '#c68642',
      hairColor: '#1c1917',
      greetingText: 'Aku terjebak di sektor industri. Bawa aku ke markas dan aku akan menambang batu serta besi.',
      dialogueChoices: [
        {
          id: 'dlg_sari_rescue',
          label: 'Rescue & recruit to Base',
          responseText: 'Siap! Tugaskan aku sebagai Miner atau Technician di markas.',
          action: 'rescue_recruit',
          reputationGain: 10,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_sari_1',
          giveItemCode: 'besi_logam',
          giveQuantity: 3,
          costItemCode: 'air_mineral',
          costQuantity: 2,
        },
      ],
      shopStock: [
        { itemCode: 'batu_bata', quantity: 12 },
        { itemCode: 'besi_logam', quantity: 8 },
        { itemCode: 'baterai_aa', quantity: 5 },
      ],
    },
    {
      id: 'npc_dimas',
      name: 'Mas Dimas Patroli',
      role: 'Petugas Keamanan',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationName: 'Jalan Raya Minimarket',
      x: 11.5,
      z: 7.5,
      spawnX: 11.5,
      spawnZ: 7.5,
      rotation: 1.2,
      health: 100,
      maxHealth: 100,
      state: 'Patrolling',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 75, morale: 72, stamina: 88 },
      jobProgress: 0,
      actionLabel: 'Patroli Jalanan',
      personality: 'Berani & Siap Menembak Zombie',
      relationship: 55,
      shirtColor: '#1e3a8a',
      pantsColor: '#0f172a',
      skinColor: '#c68642',
      hairColor: '#111827',
      greetingText: 'Hati-hati bos, zombie mulai ramai di jalan raya! Ajak aku gabung biar kita bersihkan area ini bareng.',
      dialogueChoices: [
        {
          id: 'dlg_dimas_rescue',
          label: 'Rekrut sebagai Penjaga Patroli',
          responseText: 'Siap komandan! Aku akan terus berpatroli di sekitar jalan dan melindungi markas.',
          action: 'rescue_recruit',
          reputationGain: 10,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_dimas_1',
          giveItemCode: 'amunisi_9mm',
          giveQuantity: 15,
          costItemCode: 'air_mineral',
          costQuantity: 1,
        },
      ],
      shopStock: defaultShopStockForRole('Petugas Keamanan'),
    },
    {
      id: 'npc_rina',
      name: 'Mbak Rina Pengintai',
      role: 'Pedagang',
      district: 'DISTRIK_1_PERMUKIMAN',
      locationName: 'Simpang Pasar Selatan',
      x: -5.5,
      z: 14.5,
      spawnX: -5.5,
      spawnZ: 14.5,
      rotation: -0.6,
      health: 90,
      maxHealth: 100,
      state: 'Patrolling',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 70, morale: 68, stamina: 85 },
      jobProgress: 0,
      actionLabel: 'Mencari Logistik',
      personality: 'Gesit & Ahli Scavenge Kota',
      relationship: 54,
      shirtColor: '#9f1239',
      pantsColor: '#27272a',
      skinColor: '#d99b66',
      hairColor: '#261c15',
      greetingText: 'Aku lagi keliling cari perbekalan di minimarket dan rumah warga. Hati-hati kalau zombie datang!',
      dialogueChoices: [
        {
          id: 'dlg_rina_rescue',
          label: 'Ajak Gabung Tim Scavenger',
          responseText: 'Sip! Aku akan bantu cari logistik & koin KPN dari sektor sekitar.',
          action: 'rescue_recruit',
          reputationGain: 10,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_rina_1',
          giveItemCode: 'perban_steril',
          giveQuantity: 2,
          costItemCode: 'mi_instan',
          costQuantity: 1,
        },
      ],
      shopStock: defaultShopStockForRole('Pedagang'),
    },
    {
      id: 'npc_dewi',
      name: 'Suster Dewi Medis',
      role: 'Dokter',
      district: 'DISTRIK_2_PUSAT_KOTA',
      locationName: 'Halaman Klinik & RSUD',
      x: 22.0,
      z: -3.5,
      spawnX: 22.0,
      spawnZ: -3.5,
      rotation: 2.1,
      health: 86,
      maxHealth: 100,
      state: 'Patrolling',
      status: 'stranded',
      job: 'Idle',
      needs: { hunger: 68, morale: 65, stamina: 80 },
      jobProgress: 0,
      actionLabel: 'Mencari Obat Medis',
      personality: 'Tenang & Dokter Darurat',
      relationship: 56,
      shirtColor: '#0f766e',
      pantsColor: '#f1f5f9',
      skinColor: '#e8ba8b',
      hairColor: '#1c1917',
      greetingText: 'Banyak penyintas terluka di luar sana! Rekrut aku supaya aku bisa merawat lukamu di luar markas.',
      dialogueChoices: [
        {
          id: 'dlg_dewi_rescue',
          label: 'Selamatkan & Rekrut Dokter',
          responseText: 'Terima kasih banyak! Aku siap menyembuhkanmu dan tim kapan pun dibutuhkan.',
          action: 'rescue_recruit',
          reputationGain: 12,
        },
      ],
      tradeOffers: [
        {
          id: 'tr_dewi_1',
          giveItemCode: 'medkit_taktis',
          giveQuantity: 1,
          costItemCode: 'sarden_kaleng',
          costQuantity: 2,
        },
      ],
      shopStock: defaultShopStockForRole('Dokter'),
    },
  ];

  return [...baseList, ...extraSurvivors];
}

export function rescueAndRecruitNPC(
  npc: NPCInstance,
  mainBase: WorldBuilding | undefined,
  zombies: ZombieInstance[]
): {
  success: boolean;
  updatedNpc: NPCInstance;
  message: string;
} {
  if (npc.status === 'dead' || npc.health <= 0) {
    return { success: false, updatedNpc: npc, message: 'Survivor is down' };
  }
  if (npc.status === 'base_member') {
    return { success: false, updatedNpc: npc, message: 'Already in Base crew' };
  }

  const nearbyHostiles = zombies.filter(
    (z) => z.state !== 'Dead' && Math.hypot(z.x - npc.x, z.z - npc.z) < 5.5
  ).length;
  if (nearbyHostiles >= 3) {
    return {
      success: false,
      updatedNpc: npc,
      message: `Clear ${nearbyHostiles} nearby zombies first`,
    };
  }

  const defaultJob =
    npc.id === 'npc_sari'
      ? 'Miner'
      : npc.id === 'npc_agus'
      ? 'Woodcutter'
      : defaultJobForRole(npc.role);

  const meta = NPC_JOB_META[defaultJob];
  const baseX = (mainBase?.x ?? -14) + meta.offsetX;
  const baseZ = (mainBase?.z ?? -12) + meta.offsetZ;

  return {
    success: true,
    updatedNpc: {
      ...npc,
      status: 'base_member',
      job: defaultJob,
      x: baseX,
      z: baseZ,
      spawnX: baseX,
      spawnZ: baseZ,
      state: 'Working',
      relationship: Math.min(100, npc.relationship + 20),
      rescuedAt: Date.now(),
      needs: {
        hunger: Math.max(70, npc.needs?.hunger ?? 70),
        morale: Math.min(100, (npc.needs?.morale ?? 65) + 25),
        stamina: 90,
      },
      actionLabel: `${defaultJob} Duty`,
    },
    message: `${npc.name} joined Base (${defaultJob})`,
  };
}

export function assignNPCJob(
  npc: NPCInstance,
  job: NPCJobType,
  mainBase?: WorldBuilding
): { success: boolean; updatedNpc: NPCInstance; message: string } {
  if (npc.status !== 'base_member' || npc.health <= 0) {
    return { success: false, updatedNpc: npc, message: 'Rescue survivor first' };
  }
  const meta = NPC_JOB_META[job];
  const anchorX = (mainBase?.x ?? -14) + meta.offsetX;
  const anchorZ = (mainBase?.z ?? -12) + meta.offsetZ;
  return {
    success: true,
    updatedNpc: {
      ...npc,
      job,
      jobProgress: 0,
      spawnX: anchorX,
      spawnZ: anchorZ,
      state: job === 'Idle' ? 'Idle' : 'Working',
      actionLabel: job === 'Idle' ? 'Resting' : `${job} Duty`,
    },
    message: `${npc.name} → ${job}`,
  };
}

export function feedOrHealNPC(
  npc: NPCInstance,
  itemCode: string,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedNpc: NPCInstance;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const def = INDONESIAN_ITEMS[itemCode];
  if (!def?.consumableEffects) {
    return { success: false, updatedNpc: npc, updatedInventory: inventory, message: 'Cannot use item on survivor' };
  }
  const slot = inventory.find((i) => i.itemCode === itemCode && i.quantity > 0);
  if (!slot) {
    return { success: false, updatedNpc: npc, updatedInventory: inventory, message: 'Item unavailable' };
  }

  const updatedInventory = inventory
    .map((s) => (s.id === slot.id ? { ...s, quantity: s.quantity - 1 } : s))
    .filter((s) => s.quantity > 0);

  const curNeeds = npc.needs ?? { hunger: 75, morale: 75, stamina: 80 };
  const fx = def.consumableEffects;
  const updatedNpc: NPCInstance = {
    ...npc,
    health: Math.min(npc.maxHealth, npc.health + (fx.health ?? 0) + (def.category === 'Medical' ? 25 : 5)),
    relationship: Math.min(100, npc.relationship + 6),
    needs: {
      hunger: Math.min(100, curNeeds.hunger + (fx.hunger ?? 0) + (fx.thirst ? fx.thirst * 0.4 : 0)),
      morale: Math.min(100, curNeeds.morale + 14),
      stamina: Math.min(100, curNeeds.stamina + 15),
    },
  };

  return {
    success: true,
    updatedNpc,
    updatedInventory,
    message: `Helped ${npc.name} with ${def.name}`,
  };
}

export interface StepNPCSystemOutput {
  updatedNpcs: NPCInstance[];
  updatedZombies: ZombieInstance[];
  updatedStorage: StorageContainerState;
  updatedBuildings: WorldBuilding[];
  updatedStructures: PlayerStructure[];
  updatedVehicles: VehicleInstance[];
  playerHealDelta: number;
  playerCureSakit: boolean;
  currencyEarned: number;
  resourcesProduced: number;
  zombiesKilledByGuards: number;
  notifications: string[];
}

export function stepNPCSystem(params: {
  npcs: NPCInstance[];
  zombies: ZombieInstance[];
  storage: StorageContainerState;
  buildings: WorldBuilding[];
  structures: PlayerStructure[];
  vehicles: VehicleInstance[];
  playerX: number;
  playerZ: number;
  playerHealth: number;
  dt: number;
  tickSeed: number;
}): StepNPCSystemOutput {
  const { dt, playerX, playerZ, tickSeed } = params;
  const mainBase = params.buildings.find((b) => b.isMainBase) || params.buildings[0];

  let nextStorage = params.storage;
  const nextZombies = params.zombies.map((z) => ({ ...z }));
  const nextBuildings = params.buildings.map((b) => ({
    ...b,
    parts: b.parts ? { ...b.parts } : undefined,
  }));
  const nextStructures = params.structures.map((s) => ({ ...s }));
  const nextVehicles = params.vehicles.map((v) => ({ ...v }));

  let playerHealDelta = 0;
  let playerCureSakit = false;
  let currencyEarned = 0;
  let resourcesProduced = 0;
  let zombiesKilledByGuards = 0;
  const notifications: string[] = [];

  const updatedNpcs = params.npcs.map((origNpc, idx) => {
    const npc: NPCInstance = {
      ...origNpc,
      needs: origNpc.needs ? { ...origNpc.needs } : { hunger: 80, morale: 80, stamina: 85 },
    };

    if (npc.status === 'dead' || npc.health <= 0) {
      npc.status = 'dead';
      npc.state = 'Idle';
      npc.actionLabel = 'Fallen';
      return npc;
    }

    const distToPlayer = Math.hypot(playerX - npc.x, playerZ - npc.z);
    const isBaseMember = npc.status === 'base_member';

    // Performance throttling: distant stranded NPCs skip expensive AI ticks
    if (!isBaseMember && distToPlayer > 44) {
      return npc;
    }

    // Slow needs decay for base members (hunger/morale/stamina)
    if (isBaseMember && npc.needs) {
      const workLoad = npc.job && npc.job !== 'Idle' ? 1.0 : 0.35;
      npc.needs.hunger = Math.max(0, npc.needs.hunger - dt * 0.14 * workLoad);
      if (npc.needs.hunger < 20) {
        npc.needs.morale = Math.max(10, npc.needs.morale - dt * 0.2);
      } else if (npc.job === 'Idle') {
        npc.needs.stamina = Math.min(100, npc.needs.stamina + dt * 0.6);
        npc.needs.morale = Math.min(100, npc.needs.morale + dt * 0.15);
      }
    }

    // Find nearest zombie threat
    let nearestZombieIdx = -1;
    let nearestZombieDist = npc.job === 'Guard' || npc.role === 'Petugas Keamanan' ? 9.5 : 6.8;
    for (let zi = 0; zi < nextZombies.length; zi++) {
      const z = nextZombies[zi];
      if (z.state === 'Dead' || z.health <= 0) continue;
      const d = Math.hypot(z.x - npc.x, z.z - npc.z);
      if (d < nearestZombieDist) {
        nearestZombieDist = d;
        nearestZombieIdx = zi;
      }
    }

    // Combat / Fleeing response (NPCs actively fight back or sprint away AND take real zombie bite damage!)
    if (nearestZombieIdx >= 0) {
      const targetZ = nextZombies[nearestZombieIdx];
      const canFight =
        npc.job === 'Guard' ||
        npc.role === 'Petugas Keamanan' ||
        npc.role === 'Pemimpin Kelompok' ||
        npc.job === 'Scavenger';
      if (canFight) {
        npc.state = 'Combat';
        npc.actionLabel = nearestZombieDist < 2.2 ? 'Diserang Zombie!' : 'Menembak Zombie';
        npc.rotation = Math.atan2(targetZ.x - npc.x, targetZ.z - npc.z);
        // Backpedal slightly if zombie gets too close
        if (nearestZombieDist < 2.1) {
          const bdx = npc.x - targetZ.x;
          const bdz = npc.z - targetZ.z;
          const blen = Math.max(0.01, Math.hypot(bdx, bdz));
          npc.x += (bdx / blen) * 0.9 * dt;
          npc.z += (bdz / blen) * 0.9 * dt;
        }
        npc.jobProgress = (npc.jobProgress ?? 0) + (dt / NPC_JOB_META.Guard.cycleSeconds) * 100;
        if (npc.jobProgress >= 100) {
          npc.jobProgress = 0;
          const guardDmg = npc.job === 'Guard' || npc.role === 'Petugas Keamanan' ? 28 : 18;
          targetZ.health = Math.max(0, targetZ.health - guardDmg);
          targetZ.hitFlashTimer = 0.15;
          if (targetZ.health <= 0) {
            targetZ.state = 'Dead';
            targetZ.koTimer = 0.45;
            zombiesKilledByGuards += 1;
          } else if (nearestZombieDist < 2.1) {
            npc.health = Math.max(0, npc.health - 8);
            if (npc.health <= 0) {
              npc.status = 'dead';
              notifications.push(`💀 ${npc.name} tumbang diserang zombie!`);
            }
          }
        }
        return npc;
      } else {
        npc.state = 'Fleeing';
        npc.actionLabel = nearestZombieDist < 2.2 ? 'Tolong! Diserang Zombie!' : 'Lari dari Zombie';
        const dx = npc.x - targetZ.x;
        const dz = npc.z - targetZ.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        npc.rotation = Math.atan2(dx, dz);
        npc.x += (dx / len) * 2.15 * dt;
        npc.z += (dz / len) * 2.15 * dt;
        if (nearestZombieDist < 1.85) {
          npc.health = Math.max(0, npc.health - dt * 11);
          if (npc.health <= 0) {
            npc.status = 'dead';
            notifications.push(`💀 ${npc.name} tumbang diserang zombie!`);
          }
        }
        return npc;
      }
    }

    // Stranded/Idle NPCs face and talk to nearby player; active base workers keep working while turning toward player if very close
    if (distToPlayer < 2.8 && (!isBaseMember || !npc.job || npc.job === 'Idle')) {
      npc.state = 'Talking';
      npc.rotation = Math.atan2(playerX - npc.x, playerZ - npc.z);
      return npc;
    }

    // Active Base Job Simulation (Wider outdoor yard/street patrols — never clumped indoors!)
    if (isBaseMember && npc.job && npc.job !== 'Idle') {
      const meta = NPC_JOB_META[npc.job];
      const efficiency = (npc.needs?.hunger ?? 80) < 25 || (npc.needs?.morale ?? 80) < 25 ? 0.5 : 1.0;

      if (distToPlayer < 2.4) {
        npc.state = 'Talking';
        npc.rotation = Math.atan2(playerX - npc.x, playerZ - npc.z);
      } else {
        // Multi-waypoint outdoor street/perimeter patrol circuit
        const t = tickSeed * 0.00055 + idx * 1.9;
        const patrolRadiusX = npc.job === 'Guard' ? 5.8 : npc.job === 'Scavenger' ? 8.2 : 3.8;
        const patrolRadiusZ = npc.job === 'Guard' ? 4.6 : npc.job === 'Scavenger' ? 6.5 : 3.2;
        const targetX = npc.spawnX + Math.cos(t) * patrolRadiusX;
        const targetZ = npc.spawnZ + Math.sin(t * 1.35) * patrolRadiusZ;
        const dx = targetX - npc.x;
        const dz = targetZ - npc.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.25) {
          npc.rotation = Math.atan2(dx, dz);
          npc.x += (dx / d) * 1.55 * dt;
          npc.z += (dz / d) * 1.55 * dt;
        }
        npc.state = npc.job === 'Guard' || npc.job === 'Scavenger' ? 'Patrolling' : 'Working';
      }

      npc.jobProgress = (npc.jobProgress ?? 0) + (dt / meta.cycleSeconds) * 100 * efficiency;
      if (npc.jobProgress >= 100) {
        npc.jobProgress = 0;

        if (npc.job === 'Woodcutter') {
          const res = addItemsToStorage(nextStorage, 'kayu_papan', 2);
          if (res.added) {
            nextStorage = res.updatedStorage;
            resourcesProduced += 2;
            notifications.push('+2 Wood (Crew)');
          }
          npc.actionLabel = 'Chopping Wood';
        } else if (npc.job === 'Miner') {
          const isIron = (tickSeed + idx) % 3 === 0;
          const code = isIron ? 'besi_logam' : 'batu_bata';
          const qty = isIron ? 1 : 2;
          const res = addItemsToStorage(nextStorage, code, qty);
          if (res.added) {
            nextStorage = res.updatedStorage;
            resourcesProduced += qty;
            notifications.push(isIron ? '+1 Iron (Crew)' : '+2 Stone (Crew)');
          }
          npc.actionLabel = 'Mining Materials';
        } else if (npc.job === 'Medic') {
          if (distToPlayer < 10 && params.playerHealth < 100) {
            playerHealDelta += 12;
            playerCureSakit = true;
            notifications.push('Medic Healed +12 HP');
          }
          npc.health = Math.min(npc.maxHealth, npc.health + 8);
          npc.actionLabel = 'Tending Wounds';
        } else if (npc.job === 'Technician') {
          const baseIdx = nextBuildings.findIndex((b) => b.isMainBase);
          let repairedSomething = false;
          if (baseIdx >= 0) {
            const mb = nextBuildings[baseIdx];
            const maxHp = mb.maxHealth ?? 1000;
            if ((mb.health ?? maxHp) < maxHp) {
              mb.health = Math.min(maxHp, (mb.health ?? maxHp) + 45);
              mb.destructionPercent = Math.round(((maxHp - mb.health) / maxHp) * 100);
              repairedSomething = true;
              notifications.push('Base Repaired (+45 HP)');
            }
          }
          if (!repairedSomething) {
            const dmgStruct = nextStructures.find((s) => s.health > 0 && s.health < s.maxHealth);
            if (dmgStruct) {
              dmgStruct.health = Math.min(dmgStruct.maxHealth, dmgStruct.health + 35);
              repairedSomething = true;
            }
          }
          if (!repairedSomething && mainBase) {
            const nearVeh = nextVehicles.find(
              (v) =>
                Math.hypot(v.x - mainBase.x, v.z - mainBase.z) < 18 &&
                (v.engineHealth < 100 || (v.health ?? 100) < (v.maxHealth ?? 100))
            );
            if (nearVeh) {
              nearVeh.engineHealth = Math.min(100, nearVeh.engineHealth + 12);
              const vMax = nearVeh.maxHealth ?? 100;
              nearVeh.health = Math.min(vMax, (nearVeh.health ?? vMax) + 20);
            }
          }
          npc.actionLabel = 'Maintaining Base';
        } else if (npc.job === 'Scavenger') {
          const pool = ['mi_instan', 'air_mineral', 'kain_perca', 'perban_steril', 'komponen_elektronik', 'komponen_logam', 'bubuk_mesiu'];
          const pick = pool[Math.abs(tickSeed + idx) % pool.length];
          const res = addItemsToStorage(nextStorage, pick, 1);
          if (res.added) {
            nextStorage = res.updatedStorage;
            resourcesProduced += 1;
          }
          const kpn = 10 + (Math.abs(tickSeed + idx) % 9);
          currencyEarned += kpn;
          notifications.push(`Scavenger +${kpn} KPN`);
          npc.actionLabel = 'Scavenging Sector';
        } else if (npc.job === 'Crafter') {
          const pool = ['komponen_logam', 'kain_perca', 'perban_steril'];
          const pick = pool[Math.abs(tickSeed + idx) % pool.length];
          const res = addItemsToStorage(nextStorage, pick, 1);
          if (res.added) {
            nextStorage = res.updatedStorage;
            resourcesProduced += 1;
            notifications.push(`Crafter menyiapkan ${INDONESIAN_ITEMS[pick]?.name.split(' ')[0] || pick}`);
          }
          npc.actionLabel = 'Assisting Workbench';
        }
      }
      return npc;
    }

    // Outdoor Roaming for Stranded / Idle World Survivors (they walk around roads, shops & districts!)
    const roamT = tickSeed * 0.00048 + idx * 2.35;
    const roamRx = isBaseMember ? 4.8 : 7.5;
    const roamRz = isBaseMember ? 4.2 : 6.2;
    const targetRoamX = npc.spawnX + Math.cos(roamT) * roamRx;
    const targetRoamZ = npc.spawnZ + Math.sin(roamT * 0.8 + idx) * roamRz;
    const rdx = targetRoamX - npc.x;
    const rdz = targetRoamZ - npc.z;
    const rDist = Math.hypot(rdx, rdz);
    if (rDist > 0.35) {
      npc.rotation = Math.atan2(rdx, rdz);
      npc.x += (rdx / rDist) * 1.45 * dt;
      npc.z += (rdz / rDist) * 1.45 * dt;
      npc.state = 'Patrolling';
    } else {
      npc.state = 'Idle';
    }
    return npc;
  });

  return {
    updatedNpcs,
    updatedZombies: nextZombies,
    updatedStorage: nextStorage,
    updatedBuildings: nextBuildings,
    updatedStructures: nextStructures,
    updatedVehicles: nextVehicles,
    playerHealDelta,
    playerCureSakit,
    currencyEarned,
    resourcesProduced,
    zombiesKilledByGuards,
    notifications,
  };
}
