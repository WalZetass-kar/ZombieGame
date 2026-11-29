import type { CharacterAppearance, WorldLocationId } from './types';

export type MpGameModeId =
  | 'solo_survival'
  | 'duo_survival'
  | 'squad_survival'
  | 'horde_mode'
  | 'private_room';

export type MpMapId =
  | 'abandoned_city'
  | 'dark_forest'
  | 'riverside_village'
  | 'industrial_zone';

export interface MpGameModeDefinition {
  id: MpGameModeId;
  name: string;
  subtitle: string;
  minPlayers: number;
  maxPlayers: number;
  prepSeconds: number;
  warningLeadSeconds: number;
  difficultyLabel: string;
  isPrivate: boolean;
  accentColor: string;
}

export interface MpMapDefinition {
  id: MpMapId;
  name: string;
  subtitle: string;
  locationId: WorldLocationId;
  spawnX: number;
  spawnZ: number;
  threatLabel: string;
  lootLabel: string;
  description: string;
  accentColor: string;
}

export const MP_GAME_MODES: MpGameModeDefinition[] = [
  {
    id: 'solo_survival',
    name: 'Solo Survival',
    subtitle: 'Bertahan hidup sendiri (1 Pemain)',
    minPlayers: 1,
    maxPlayers: 1,
    prepSeconds: 180,
    warningLeadSeconds: 30,
    difficultyLabel: 'Normal',
    isPrivate: false,
    accentColor: '#38bdf8',
  },
  {
    id: 'duo_survival',
    name: 'Duo Survival',
    subtitle: 'Tim taktis 2 survivor (Wajib 2 Pemain)',
    minPlayers: 2,
    maxPlayers: 2,
    prepSeconds: 180,
    warningLeadSeconds: 30,
    difficultyLabel: 'Normal',
    isPrivate: false,
    accentColor: '#22c55e',
  },
  {
    id: 'squad_survival',
    name: 'Squad Survival',
    subtitle: 'Party bertahan hidup hingga 4 survivor (Min 2)',
    minPlayers: 2,
    maxPlayers: 4,
    prepSeconds: 180,
    warningLeadSeconds: 30,
    difficultyLabel: 'Hard',
    isPrivate: false,
    accentColor: '#f59e0b',
  },
  {
    id: 'horde_mode',
    name: 'Horde Mode',
    subtitle: 'Gelombang terinfeksi intensif (1–4 Pemain · Prep 45d)',
    minPlayers: 1,
    maxPlayers: 4,
    prepSeconds: 45,
    warningLeadSeconds: 15,
    difficultyLabel: 'Nightmare',
    isPrivate: false,
    accentColor: '#ef4444',
  },
  {
    id: 'private_room',
    name: 'Private Room',
    subtitle: 'Lobby khusus kode undangan (1–4 Pemain)',
    minPlayers: 1,
    maxPlayers: 4,
    prepSeconds: 180,
    warningLeadSeconds: 30,
    difficultyLabel: 'Custom',
    isPrivate: true,
    accentColor: '#a855f7',
  },
];

export const MP_MAPS: MpMapDefinition[] = [
  {
    id: 'abandoned_city',
    name: 'Abandoned City',
    subtitle: 'Pusat Kota Wanasurya',
    locationId: 'city',
    spawnX: 26,
    spawnZ: 8,
    threatLabel: 'Tinggi',
    lootLabel: 'Supermarket, Logistik, Elektronika',
    description: 'Jalanan kota terbengkalai penuh ruko, barikade polisi, dan persediaan medis urban.',
    accentColor: '#f59e0b',
  },
  {
    id: 'dark_forest',
    name: 'Dark Forest',
    subtitle: 'Rimbo Barat Wanasurya',
    locationId: 'forest',
    spawnX: -74,
    spawnZ: -18,
    threatLabel: 'Sedang',
    lootLabel: 'Kayu, Bambu, Herbal & Buruan Liar',
    description: 'Hutan tropis berkabut lebat yang kaya kayu dan sumber makanan alami.',
    accentColor: '#22c55e',
  },
  {
    id: 'riverside_village',
    name: 'Riverside Village',
    subtitle: 'Lembah Sungai Tirta',
    locationId: 'riverside_farmland',
    spawnX: 92,
    spawnZ: 16,
    threatLabel: 'Rendah–Sedang',
    lootLabel: 'Air Bersih, Ikan Sungai & Ladang',
    description: 'Perkampungan tepi sungai ideal untuk membangun markas awal dan persediaan air.',
    accentColor: '#38bdf8',
  },
  {
    id: 'industrial_zone',
    name: 'Industrial Zone',
    subtitle: 'Kawasan Pabrik Timur',
    locationId: 'industrial',
    spawnX: 46,
    spawnZ: -42,
    threatLabel: 'Sangat Tinggi',
    lootLabel: 'Besi, Inti Baja, Senjata & BBM',
    description: 'Kompleks pergudangan dan pabrik berat dengan loot senjata tingkat tinggi.',
    accentColor: '#fb923c',
  },
];

export function getMpGameMode(modeId: MpGameModeId): MpGameModeDefinition {
  return MP_GAME_MODES.find((m) => m.id === modeId) || MP_GAME_MODES[2];
}

export function getMpMap(mapId: MpMapId): MpMapDefinition {
  return MP_MAPS.find((m) => m.id === mapId) || MP_MAPS[0];
}

export type PlayerOnlineStatus = 'online' | 'in_lobby' | 'in_match' | 'offline';

export interface MpPlayerProfile {
  playerId: string;
  username: string;
  friendCode: string;
  survivorName: string;
  profession: string;
  avatar: string;
  level: number;
  appearance: CharacterAppearance;
  equippedWeaponCode: string;
  hasArmor: boolean;
  hasHelmet: boolean;
  hasBackpack: boolean;
  onlineStatus: PlayerOnlineStatus;
  currentPartyId: string | null;
  currentMatchId: string | null;
  lastSeenAt: number;
}

export interface MpFriendRecord {
  playerId: string;
  username: string;
  friendCode: string;
  survivorName: string;
  profession: string;
  avatar: string;
  level: number;
  onlineStatus: PlayerOnlineStatus;
  isFriend: boolean;
  currentPartyId: string | null;
  currentPartyCode: string | null;
  partyMemberCount: number;
  partyMaxPlayers: number;
  partyStatus: 'lobby' | 'loading' | 'in_match' | null;
  canJoin: boolean;
  inviteStatus?: MpInvitationStatus;
}

export type MpInvitationStatus = 'sending' | 'pending' | 'accepted' | 'declined' | 'expired';

export interface MpPartyInvitation {
  id: string;
  partyId: string;
  partyCode: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  modeId: MpGameModeId;
  mapId: MpMapId;
  status: MpInvitationStatus;
  createdAt: number;
  expiresAt: number;
  usedAt?: number;
}

export interface MpPartyMember {
  playerId: string;
  username: string;
  friendCode: string;
  survivorName: string;
  profession: string;
  avatar: string;
  level: number;
  slotIndex: 0 | 1 | 2 | 3;
  role: 'host' | 'member';
  isReady: boolean;
  onlineStatus: PlayerOnlineStatus;
  appearance: CharacterAppearance;
  equippedWeaponCode: string;
  hasArmor: boolean;
  hasHelmet: boolean;
  hasBackpack: boolean;
  joinedAt: number;
}

export type MpPartyStatus = 'lobby' | 'loading' | 'in_match';

export interface MpPartyState {
  id: string;
  code: string;
  hostId: string;
  modeId: MpGameModeId;
  mapId: MpMapId;
  maxPlayers: number;
  minPlayers: number;
  isPrivate: boolean;
  status: MpPartyStatus;
  members: MpPartyMember[];
  version: number;
  createdAt: number;
  updatedAt: number;
  lastConfigChangeReason?: string;
  activeMatchId?: string;
}

export interface MpMatchParticipant {
  playerId: string;
  username: string;
  survivorName: string;
  slotIndex: number;
  role: 'host' | 'member';
  spawnX: number;
  spawnZ: number;
  appearance: CharacterAppearance;
  equippedWeaponCode: string;
  hasArmor: boolean;
  hasHelmet: boolean;
  hasBackpack: boolean;
}

export interface MpMatchSession {
  id: string;
  partyId: string;
  roomId: string;
  roomCode: string;
  modeId: MpGameModeId;
  mapId: MpMapId;
  seed: number;
  spawnX: number;
  spawnZ: number;
  prepSeconds: number;
  warningLeadSeconds: number;
  status: 'loading' | 'active' | 'ended';
  participants: MpMatchParticipant[];
  startedAt: number;
}
