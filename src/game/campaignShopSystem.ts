import { BossKind, CharacterAppearance } from './types';

export interface CampaignLevelSpec {
  level: number;
  title: string;
  subtitle: string;
  regionHint: string;
  zombieTarget: number;
  raidIntervalSeconds: number;
  bossKind: BossKind;
  bossName: string;
  bossHp: number;
  bossDamage: number;
  bossSpeedMult: number;
  rewardCoins: number;
  rewardItemCode: string;
}

export const CAMPAIGN_LEVELS: CampaignLevelSpec[] = [
  {
    level: 1,
    title: 'Level 1 · Malam Wanasurya',
    subtitle: 'Pertahankan Markas dari serangan awal & tumbangkan The Brute!',
    regionHint: 'Kompleks Markas & Desa Utara',
    zombieTarget: 25,
    raidIntervalSeconds: 150,
    bossKind: 'brute',
    bossName: 'The Brute (Lv.1)',
    bossHp: 850,
    bossDamage: 24,
    bossSpeedMult: 1.0,
    rewardCoins: 200,
    rewardItemCode: 'katana_baja',
  },
  {
    level: 2,
    title: 'Level 2 · Jeritan Pasar Inpres',
    subtitle: 'Horde lebih agresif — hentikan gelombang sonik The Screamer!',
    regionHint: 'Desa Selatan & Pasar Tradisional',
    zombieTarget: 35,
    raidIntervalSeconds: 140,
    bossKind: 'screamer',
    bossName: 'The Screamer (Lv.2)',
    bossHp: 1220,
    bossDamage: 30,
    bossSpeedMult: 1.08,
    rewardCoins: 300,
    rewardItemCode: 'busur_kompon',
  },
  {
    level: 3,
    title: 'Level 3 · Bayangan Rimba & Sungai',
    subtitle: 'Berburu di hutan & sungai sembari mewaspadai sergapan The Stalker!',
    regionHint: 'Hutan Tropis & Sungai Tirta',
    zombieTarget: 48,
    raidIntervalSeconds: 135,
    bossKind: 'stalker',
    bossName: 'The Stalker (Lv.3)',
    bossHp: 1620,
    bossDamage: 38,
    bossSpeedMult: 1.15,
    rewardCoins: 420,
    rewardItemCode: 'shotgun_taktis',
  },
  {
    level: 4,
    title: 'Level 4 · Wabah RSUD Bhakti',
    subtitle: 'Zona toksik RSUD — hadapi mutasi asam raksasa The Abomination!',
    regionHint: 'Kota & Rumah Sakit',
    zombieTarget: 62,
    raidIntervalSeconds: 130,
    bossKind: 'abomination',
    bossName: 'The Abomination (Lv.4)',
    bossHp: 2150,
    bossDamage: 46,
    bossSpeedMult: 1.18,
    rewardCoins: 560,
    rewardItemCode: 'smg_mp5',
  },
  {
    level: 5,
    title: 'Level 5 · Pengepungan Industri Baja',
    subtitle: 'Gerombolan berat menghantam benteng — saatnya naikkan Markas ke Batu/Besi!',
    regionHint: 'Kawasan Industri & Pabrik',
    zombieTarget: 78,
    raidIntervalSeconds: 125,
    bossKind: 'brute',
    bossName: 'Iron Juggernaut Brute (Lv.5)',
    bossHp: 2780,
    bossDamage: 56,
    bossSpeedMult: 1.22,
    rewardCoins: 740,
    rewardItemCode: 'senapan_serbu_ss2',
  },
  {
    level: 6,
    title: 'Level 6 · Sirene Tengah Malam',
    subtitle: 'Horde ganda menyerbu markas di bawah komando Alpha Screamer!',
    regionHint: 'Pusat Kota & SPBU',
    zombieTarget: 95,
    raidIntervalSeconds: 120,
    bossKind: 'screamer',
    bossName: 'Alpha Screamer (Lv.6)',
    bossHp: 3450,
    bossDamage: 65,
    bossSpeedMult: 1.26,
    rewardCoins: 940,
    rewardItemCode: 'sniper_spr3',
  },
  {
    level: 7,
    title: 'Level 7 · Pemburu Kabut',
    subtitle: 'Stalker elit memburu penyintas bersama paket sprinter mematikan.',
    regionHint: 'Hutan Dalam & Perbukitan',
    zombieTarget: 115,
    raidIntervalSeconds: 115,
    bossKind: 'stalker',
    bossName: 'Nightmare Stalker (Lv.7)',
    bossHp: 4200,
    bossDamage: 74,
    bossSpeedMult: 1.32,
    rewardCoins: 1180,
    rewardItemCode: 'palu_titan_boss',
  },
  {
    level: 8,
    title: 'Level 8 · Krisis Benteng Garuda',
    subtitle: 'Abomination raksasa membawa kolam asam beracun ke pintu markas.',
    regionHint: 'Pangkalan Militer Benteng Garuda',
    zombieTarget: 135,
    raidIntervalSeconds: 110,
    bossKind: 'abomination',
    bossName: 'Bio-Titan Abomination (Lv.8)',
    bossHp: 5100,
    bossDamage: 84,
    bossSpeedMult: 1.35,
    rewardCoins: 1450,
    rewardItemCode: 'senapan_plasma_rakitan',
  },
];

export function getCampaignLevelSpec(level: number): CampaignLevelSpec {
  const clamped = Math.max(1, Math.min(CAMPAIGN_LEVELS.length, Math.round(level)));
  return CAMPAIGN_LEVELS[clamped - 1];
}

export interface PermanentUpgradesState {
  hpLv: number;
  staminaLv: number;
  carryLv: number;
  damageLv: number;
  speedLv: number;
}

export interface PersistentMetaProfile {
  unlockedLevel: number;
  completedLevels: number[];
  coins: number;
  ownedShopWeapons: string[];
  ownedOutfits: string[];
  upgrades: PermanentUpgradesState;
  signature?: string;
}

const META_STORAGE_KEY = 'afterfall_meta_profile_v1';

function computeIntegritySignature(p: Omit<PersistentMetaProfile, 'signature'>): string {
  const payload = `${p.unlockedLevel}|${p.completedLevels.join(',')}|${p.coins}|${p.ownedShopWeapons.join(',')}|${p.ownedOutfits.join(',')}|${p.upgrades.hpLv}:${p.upgrades.staminaLv}:${p.upgrades.carryLv}:${p.upgrades.damageLv}:${p.upgrades.speedLv}|AF_SEC_91`;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function createDefaultMetaProfile(): PersistentMetaProfile {
  const base: Omit<PersistentMetaProfile, 'signature'> = {
    unlockedLevel: 1,
    completedLevels: [],
    coins: 250,
    ownedShopWeapons: ['parang_baja'],
    ownedOutfits: ['outfit_default'],
    upgrades: { hpLv: 0, staminaLv: 0, carryLv: 0, damageLv: 0, speedLv: 0 },
  };
  return { ...base, signature: computeIntegritySignature(base) };
}

export function loadPersistentMetaProfile(): PersistentMetaProfile {
  if (typeof window === 'undefined') return createDefaultMetaProfile();
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMetaProfile();
    const parsed = JSON.parse(raw) as Partial<PersistentMetaProfile>;
    const sanitized: Omit<PersistentMetaProfile, 'signature'> = {
      unlockedLevel: Math.max(1, Math.min(CAMPAIGN_LEVELS.length, Number(parsed.unlockedLevel) || 1)),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n) => typeof n === 'number' && n >= 1 && n <= CAMPAIGN_LEVELS.length)
        : [],
      coins: Math.max(0, Math.min(999999, Math.round(Number(parsed.coins) || 0))),
      ownedShopWeapons: Array.isArray(parsed.ownedShopWeapons) ? parsed.ownedShopWeapons.map(String) : ['parang_baja'],
      ownedOutfits: Array.isArray(parsed.ownedOutfits) ? parsed.ownedOutfits.map(String) : ['outfit_default'],
      upgrades: {
        hpLv: Math.max(0, Math.min(5, Number(parsed.upgrades?.hpLv) || 0)),
        staminaLv: Math.max(0, Math.min(5, Number(parsed.upgrades?.staminaLv) || 0)),
        carryLv: Math.max(0, Math.min(5, Number(parsed.upgrades?.carryLv) || 0)),
        damageLv: Math.max(0, Math.min(5, Number(parsed.upgrades?.damageLv) || 0)),
        speedLv: Math.max(0, Math.min(5, Number(parsed.upgrades?.speedLv) || 0)),
      },
    };
    const expectedSig = computeIntegritySignature(sanitized);
    if (parsed.signature && parsed.signature !== expectedSig) {
      // Tamper detected: clamp illegitimate coin/level inflation safely
      const safe = createDefaultMetaProfile();
      safe.unlockedLevel = Math.min(sanitized.unlockedLevel, sanitized.completedLevels.length + 1);
      safe.coins = Math.min(sanitized.coins, 500);
      return { ...safe, signature: computeIntegritySignature(safe) };
    }
    return { ...sanitized, signature: expectedSig };
  } catch {
    return createDefaultMetaProfile();
  }
}

export function savePersistentMetaProfile(profile: PersistentMetaProfile): PersistentMetaProfile {
  const clean: Omit<PersistentMetaProfile, 'signature'> = {
    unlockedLevel: Math.max(1, Math.min(CAMPAIGN_LEVELS.length, profile.unlockedLevel)),
    completedLevels: Array.from(new Set(profile.completedLevels)).sort((a, b) => a - b),
    coins: Math.max(0, Math.min(999999, Math.round(profile.coins))),
    ownedShopWeapons: Array.from(new Set(profile.ownedShopWeapons)),
    ownedOutfits: Array.from(new Set(profile.ownedOutfits)),
    upgrades: {
      hpLv: Math.max(0, Math.min(5, profile.upgrades.hpLv)),
      staminaLv: Math.max(0, Math.min(5, profile.upgrades.staminaLv)),
      carryLv: Math.max(0, Math.min(5, profile.upgrades.carryLv)),
      damageLv: Math.max(0, Math.min(5, profile.upgrades.damageLv)),
      speedLv: Math.max(0, Math.min(5, profile.upgrades.speedLv)),
    },
  };
  const signed: PersistentMetaProfile = { ...clean, signature: computeIntegritySignature(clean) };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify(signed));
    } catch {
      // ignore quota error
    }
  }
  return signed;
}

export function unlockNextCampaignLevel(
  profile: PersistentMetaProfile,
  clearedLevel: number,
  bonusCoins = 0
): PersistentMetaProfile {
  const spec = getCampaignLevelSpec(clearedLevel);
  const nextUnlocked = Math.min(CAMPAIGN_LEVELS.length, Math.max(profile.unlockedLevel, clearedLevel + 1));
  const completed = Array.from(new Set([...profile.completedLevels, clearedLevel]));
  return savePersistentMetaProfile({
    ...profile,
    unlockedLevel: nextUnlocked,
    completedLevels: completed,
    coins: profile.coins + spec.rewardCoins + bonusCoins,
    ownedShopWeapons: Array.from(new Set([...profile.ownedShopWeapons, spec.rewardItemCode])),
  });
}

export interface ShopWeaponOffer {
  itemCode: string;
  price: number;
  tagline: string;
}

export const MAIN_MENU_SHOP_WEAPONS: ShopWeaponOffer[] = [
  { itemCode: 'tombak_besi', price: 110, tagline: 'Jangkauan 3.45m · Aman dari balik pagar' },
  { itemCode: 'katana_baja', price: 185, tagline: 'Tebasan cepat · Damage 64' },
  { itemCode: 'busur_kompon', price: 175, tagline: 'Senyap · Ideal berburu hewan & stealth' },
  { itemCode: 'palu_godam', price: 165, tagline: 'Damage 82 · Penghancur brute & armor' },
  { itemCode: 'pistol_g2', price: 160, tagline: 'Sidearm taktis cepat · Mag 15' },
  { itemCode: 'shotgun_taktis', price: 280, tagline: 'Damage 118 · Sapu bersih horde dekat' },
  { itemCode: 'smg_mp5', price: 295, tagline: 'Rapid-fire 30 peluru · Anti sprinter' },
  { itemCode: 'senapan_serbu_ss2', price: 360, tagline: 'Assault Rifle militer Benteng Garuda' },
  { itemCode: 'sniper_spr3', price: 450, tagline: 'Damage 162 · Spesialis Boss Zombie' },
  { itemCode: 'rompi_anti_peluru', price: 190, tagline: 'Armor pelindung +35% pertahanan' },
  { itemCode: 'tas_ransel_militer', price: 150, tagline: 'Kapasitas bawa +15kg anti lambat' },
];

export interface ShopOutfitOffer {
  id: string;
  name: string;
  price: number;
  description: string;
  patch: Partial<CharacterAppearance>;
}

export const MAIN_MENU_SHOP_OUTFITS: ShopOutfitOffer[] = [
  {
    id: 'outfit_swat',
    name: 'Seragam Taktis SWAT Navy',
    price: 160,
    description: 'Jaket navy anti-gores & celana taktis gelap.',
    patch: { shirtColor: '#1d4ed8', jacketColor: '#1e3a8a', jacketStyle: 'Rompi Utilitas', pantsStyle: 'Celana Taktis', pantsColor: '#0f172a' },
  },
  {
    id: 'outfit_ranger',
    name: 'Parka Ranger Hutan Tropis',
    price: 140,
    description: 'Kamuflase hijau rimba cocok untuk berburu & eksplorasi.',
    patch: { shirtColor: '#2d6a3e', jacketColor: '#1e3a24', jacketStyle: 'Jaket Parka', pantsStyle: 'Celana Kargo', pantsColor: '#1c2419', accessory: 'Topi Rimba' },
  },
  {
    id: 'outfit_scavenger',
    name: 'Jaket Kulit Pemburu Gurun',
    price: 180,
    description: 'Jaket kulit cokelat keemasan + kacamata taktis.',
    patch: { shirtColor: '#b45309', jacketColor: '#78350f', jacketStyle: 'Jaket Kulit', pantsStyle: 'Jeans Sobek', pantsColor: '#292524', accessory: 'Kacamata Taktis' },
  },
  {
    id: 'outfit_medic',
    name: 'Setelan Medis Lapangan',
    price: 150,
    description: 'Seragam putih-teal medis + masker pelindung.',
    patch: { shirtColor: '#0f766e', jacketColor: '#cbd5e1', topStyle: 'Seragam Medis', backpackStyle: 'Tas Medis', backpackColor: '#991b1b', accessory: 'Masker Medis' },
  },
];

export const PERMANENT_UPGRADE_SPECS: Array<{
  key: keyof PermanentUpgradesState;
  name: string;
  icon: string;
  bonusPerLevel: string;
  basePrice: number;
}> = [
  { key: 'hpLv', name: 'Vitalitas Penyintas', icon: '❤️', bonusPerLevel: '+20 Max HP / Lv', basePrice: 120 },
  { key: 'staminaLv', name: 'Paru-Paru Baja', icon: '⚡', bonusPerLevel: '+15 Stamina / Lv', basePrice: 110 },
  { key: 'carryLv', name: 'Ransel Ekspedisi', icon: '🎒', bonusPerLevel: '+8 kg Kapasitas / Lv', basePrice: 115 },
  { key: 'damageLv', name: 'Insting Tempur', icon: '⚔️', bonusPerLevel: '+12% Damage / Lv', basePrice: 150 },
  { key: 'speedLv', name: 'Langkah Gesit', icon: '🏃', bonusPerLevel: '+6% Kecepatan / Lv', basePrice: 135 },
];
