import { BossKind, CharacterAppearance } from './types';

export interface CampaignLevelSpec {
  level: number;
  chapter: 1 | 2 | 3 | 4 | 5;
  chapterTitle: string;
  isMilestone?: boolean;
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

export const CAMPAIGN_CHAPTERS: Array<{
  chapter: 1 | 2 | 3 | 4 | 5;
  name: string;
  rangeLabel: string;
  accent: string;
}> = [
  { chapter: 1, name: 'Malam Wanasurya', rangeLabel: 'Lv.1–6', accent: 'text-[#86efac]' },
  { chapter: 2, name: 'Pasar & Kota', rangeLabel: 'Lv.7–12', accent: 'text-[#fde047]' },
  { chapter: 3, name: 'Rimba & Sungai Kabut', rangeLabel: 'Lv.13–18', accent: 'text-[#7dd3fc]' },
  { chapter: 4, name: 'RSUD & Zona Industri', rangeLabel: 'Lv.19–24', accent: 'text-[#fdba74]' },
  { chapter: 5, name: 'Benteng Garuda Apex', rangeLabel: 'Lv.25–30', accent: 'text-[#fca5a5]' },
];

const CHAPTER_META: Record<
  1 | 2 | 3 | 4 | 5,
  { title: string; region: string; bossPool: BossKind[]; rewards: string[] }
> = {
  1: {
    title: 'Malam Wanasurya',
    region: 'Kompleks Markas & Desa Utara',
    bossPool: ['brute', 'screamer', 'stalker', 'brute', 'abomination', 'brute'],
    rewards: ['tombak_besi', 'katana_baja', 'busur_kompon', 'palu_godam', 'pistol_g2', 'shotgun_taktis'],
  },
  2: {
    title: 'Pasar & Minimarket Kota',
    region: 'Pasar Inpres, Minimarket & Alun-Alun',
    bossPool: ['screamer', 'stalker', 'abomination', 'brute', 'screamer', 'abomination'],
    rewards: ['katana_baja', 'smg_mp5', 'rompi_anti_peluru', 'shotgun_taktis', 'senapan_serbu_ss2', 'sniper_spr3'],
  },
  3: {
    title: 'Rimba & Sungai Kabut',
    region: 'Hutan Tropis Barat & Sungai Tirta',
    bossPool: ['stalker', 'abomination', 'screamer', 'stalker', 'brute', 'stalker'],
    rewards: ['busur_kompon', 'tas_ransel_militer', 'smg_mp5', 'palu_godam', 'senapan_serbu_ss2', 'sniper_spr3'],
  },
  4: {
    title: 'Wabah RSUD & Zona Industri',
    region: 'RSUD Bhakti, Pabrik & Gudang Logistik',
    bossPool: ['abomination', 'brute', 'screamer', 'abomination', 'stalker', 'abomination'],
    rewards: ['shotgun_taktis', 'senapan_serbu_ss2', 'sniper_spr3', 'rompi_anti_peluru', 'palu_titan_boss', 'senapan_plasma_rakitan'],
  },
  5: {
    title: 'Benteng Garuda & Hari Terakhir',
    region: 'Pangkalan Militer & Zona Merah Total',
    bossPool: ['brute', 'screamer', 'stalker', 'abomination', 'brute', 'abomination'],
    rewards: ['sniper_spr3', 'palu_titan_boss', 'senapan_serbu_ss2', 'palu_titan_boss', 'senapan_plasma_rakitan', 'senapan_plasma_rakitan'],
  },
};

const LEVEL_TITLES_30: Array<[string, string]> = [
  ['Malam Pertama Wanasurya', 'Pertahankan Markas dari serangan awal & tumbangkan The Brute!'],
  ['Pengepungan Warung Desa', 'Gerombolan desa bergerak menuju pagar markas — siapkan pertahanan!'],
  ['Bayangan Gang Sempit', 'Sergapan cepat dari pinggiran permukiman — waspadai The Stalker!'],
  ['Dobrak Barikade Kayu', 'Saatnya upgrade dinding markas ke Batu sebelum Brute menghantam!'],
  ['Wabah Klinik Mekarsari', 'Milestone Lv.5 · Mutan toksik menyerbu bersama gelombang raid!'],
  ['Komandan Desa Utara', 'Boss akhir Chapter 1 — kalahkan untuk menembus sektor Kota!'],
  ['Jeritan Pasar Inpres', 'Horde pasar memanggil gelombang sonik di bawah The Screamer!'],
  ['Serbuan Minimarket 24J', 'Looting logistik minimarket sambil bertahan dari paket sprinter!'],
  ['Asam Toko Material', 'Mutan racun mengepung bengkel & gudang material kota!'],
  ['Pertempuran SPBU Timur', 'Milestone Lv.10 · Lindungi markas dari serbuan heavy Brute!'],
  ['Sirene Alun-Alun Malam', 'Gelombang ganda dari segala penjuru alun-alun kota!'],
  ['Penguasa Kota Runtuh', 'Boss akhir Chapter 2 — bio-mutan raksasa menjaga jalur keluar kota!'],
  ['Pemburu Kabut Rimba', 'Kabut tebal menyelimuti hutan — The Stalker mengintai dari semak!'],
  ['Rawa Sungai Tirta', 'Lumpur beracun & mutan sungai menyapu tepi dermaga!'],
  ['Gema Hutan Bambu', 'Milestone Lv.15 · Screamer rimba memanggil seluruh kawanan hutan!'],
  ['Ambusher Lembah Barat', 'Stalker elit berkecepatan tinggi menyerang beruntun!'],
  ['Banteng Rimba Baja', 'Juggernaut raksasa menerobos pepohonan menuju markas!'],
  ['Raja Bayangan Hutan', 'Boss akhir Chapter 3 — tumbangkan Alpha Stalker untuk masuk Zona RSUD!'],
  ['Karantina RSUD Bhakti', 'Zona merah rumah sakit penuh zombie toksik & abomination!'],
  ['Pengepungan Pabrik Baja', 'Gelombang berat menghantam benteng — perkuat Markas ke Besi/Baja!'],
  ['Teriakan Ruang IGD', 'Alpha Screamer mengguncang perimeter dengan gelombang sonik!'],
  ['Kolam Asam Industri', 'Abomination raksasa meledakkan racun di dekat gudang logistik!'],
  ['Pengintai Menara Pabrik', 'Stalker bayangan & sprinter menyerang dari sektor industri!'],
  ['Bio-Titan RSUD', 'Boss akhir Chapter 4 — makhluk mutasi terkuat di kawasan medis!'],
  ['Gerbang Benteng Garuda', 'Milestone Lv.25 · Masuk zona militer terakhir dengan horde masif!'],
  ['Sirene Merah Pangkalan', 'Serangan multi-gelombang & raid cepat menguji seluruh pertahanan!'],
  ['Hantu Barak Militer', 'Apex Stalker melesat menembus kabut pertempuran malam!'],
  ['Goliath Lapis Baja', 'Apex Abomination meluluhlantakkan barikade dengan kolam asam!'],
  ['Serangan Total Hari ke-29', 'Pertahanan terakhir sebelum pertempuran puncak penentuan!'],
  ['AFTERFALL: Boss Apex Final', 'Milestone Lv.30 · Tumbangkan Bio-Titan Overlord untuk menamatkan kampanye!'],
];

const BOSS_DISPLAY: Record<BossKind, string[]> = {
  brute: ['The Brute', 'Iron Juggernaut Brute', 'Warlord Brute', 'Apex Titan Brute'],
  screamer: ['The Screamer', 'Alpha Screamer', 'Banshee Screamer', 'Apex Sonic Screamer'],
  stalker: ['The Stalker', 'Nightmare Stalker', 'Phantom Stalker', 'Apex Shadow Stalker'],
  abomination: ['The Abomination', 'Toxic Abomination', 'Plague Colossus', 'Bio-Titan Overlord'],
};

export const CAMPAIGN_LEVELS: CampaignLevelSpec[] = LEVEL_TITLES_30.map(([name, subtitle], idx) => {
  const level = idx + 1;
  const chapter = (Math.floor(idx / 6) + 1) as 1 | 2 | 3 | 4 | 5;
  const chMeta = CHAPTER_META[chapter];
  const slotInCh = idx % 6;
  const bossKind = chMeta.bossPool[slotInCh];
  const bossTierIdx = Math.min(3, Math.floor(idx / 8));
  const isMilestone = level % 5 === 0 || level === 30;

  return {
    level,
    chapter,
    chapterTitle: chMeta.title,
    isMilestone,
    title: `Level ${level} · ${name}`,
    subtitle,
    regionHint: chMeta.region,
    zombieTarget: Math.round(20 + idx * 7.8 + (chapter - 1) * 4),
    raidIntervalSeconds: Math.max(85, 160 - idx * 2.5),
    bossKind,
    bossName: `${BOSS_DISPLAY[bossKind][bossTierIdx]} (Lv.${level})`,
    bossHp: Math.round(750 + idx * 380 + idx * idx * 7.5),
    bossDamage: Math.round(22 + idx * 3.1),
    bossSpeedMult: Number((1.0 + Math.min(0.55, idx * 0.019)).toFixed(2)),
    rewardCoins: Math.round((180 + idx * 55) * (isMilestone ? 1.45 : 1)),
    rewardItemCode: chMeta.rewards[slotInCh],
  };
});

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
