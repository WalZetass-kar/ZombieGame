import {
  getMpGameMode,
  getMpMap,
  MP_GAME_MODES,
  MP_MAPS,
  MpFriendRecord,
  MpGameModeId,
  MpMapId,
  MpMatchParticipant,
  MpMatchSession,
  MpPartyInvitation,
  MpPartyMember,
  MpPartyState,
  MpPlayerProfile,
} from '../game/multiplayerLobbyTypes';
import type { CharacterAppearance } from '../game/types';

export interface MpLobbyOpResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  retryable?: boolean;
  data?: T;
  affectedPlayerIds?: string[];
  party?: MpPartyState | null;
  oldParty?: MpPartyState | null;
  oldPartyLeftId?: string;
  migratedHostToId?: string | null;
  kickedPlayerId?: string;
  invitation?: MpPartyInvitation;
  matchSession?: MpMatchSession;
}

const DEFAULT_APPEARANCE: CharacterAppearance = {
  gender: 'Pria',
  skinColor: '#d97706',
  hairColor: '#1c1917',
  hairStyle: 'Pendek Rapi',
  faceStyle: 'Tegas',
  topStyle: 'Kaos Lapangan',
  shirtColor: '#8c2d23',
  jacketStyle: 'Tanpa Jaket',
  jacketColor: '#3f362c',
  pantsStyle: 'Celana Kargo',
  pantsColor: '#252d36',
  shoesStyle: 'Boots Tempur',
  shoesColor: '#1c1917',
  backpackStyle: 'Ransel Taktis',
  backpackColor: '#4c3e2c',
  accessory: 'Tanpa Aksesori',
  armorStyle: 'Otomatis',
};

export function computeMpFriendCode(playerId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < playerId.length; i++) {
    hash ^= playerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `AF-${num}`;
}

export class MpLobbyManager {
  private players = new Map<string, MpPlayerProfile>();
  private friendships = new Map<string, Set<string>>();
  private parties = new Map<string, MpPartyState>();
  private invitations = new Map<string, MpPartyInvitation>();
  private matches = new Map<string, MpMatchSession>();
  private idSeq = 0;

  private nextId(prefix: string, now = Date.now()): string {
    this.idSeq = (this.idSeq + 1) % 100000;
    return `${prefix}_${now}_${this.idSeq}`;
  }

  private generatePartyCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const used = new Set(Array.from(this.parties.values()).map((p) => p.code));
    for (let attempt = 0; attempt < 250; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      if (!used.has(code)) return code;
    }
    return `AF${String(this.idSeq).padStart(4, '0')}`;
  }

  private cloneParty(p: MpPartyState): MpPartyState {
    return {
      ...p,
      members: p.members.map((m) => ({ ...m, appearance: { ...m.appearance } })),
    };
  }

  private cloneInvite(inv: MpPartyInvitation): MpPartyInvitation {
    return { ...inv };
  }

  private getFriendSet(playerId: string): Set<string> {
    let set = this.friendships.get(playerId);
    if (!set) {
      set = new Set<string>();
      this.friendships.set(playerId, set);
    }
    return set;
  }

  registerPlayer(input: {
    playerId: string;
    username: string;
    survivorName?: string;
    profession?: string;
    avatar?: string;
    level?: number;
    appearance?: Partial<CharacterAppearance>;
    equippedWeaponCode?: string;
    hasArmor?: boolean;
    hasHelmet?: boolean;
    hasBackpack?: boolean;
    now?: number;
  }): MpPlayerProfile {
    const now = input.now ?? Date.now();
    const cleanId = String(input.playerId || '').trim();
    const existing = this.players.get(cleanId);
    const cleanUsername = String(input.username || existing?.username || 'Survivor').trim().slice(0, 28) || 'Survivor';
    const cleanSurvivor = String(input.survivorName || cleanUsername).trim().slice(0, 28) || cleanUsername;
    const mergedAppearance: CharacterAppearance = {
      ...DEFAULT_APPEARANCE,
      ...(existing?.appearance || {}),
      ...(input.appearance || {}),
    };

    const profile: MpPlayerProfile = {
      playerId: cleanId,
      username: cleanUsername,
      friendCode: existing?.friendCode || computeMpFriendCode(cleanId),
      survivorName: cleanSurvivor,
      profession: input.profession || existing?.profession || 'Mekanik Bengkel',
      avatar: input.avatar || existing?.avatar || 'survivor_default',
      level: Math.max(1, Number(input.level ?? existing?.level ?? 1)),
      appearance: mergedAppearance,
      equippedWeaponCode: input.equippedWeaponCode || existing?.equippedWeaponCode || 'parang_baja',
      hasArmor: input.hasArmor ?? existing?.hasArmor ?? false,
      hasHelmet: input.hasHelmet ?? existing?.hasHelmet ?? false,
      hasBackpack: input.hasBackpack ?? existing?.hasBackpack ?? false,
      onlineStatus: existing?.currentMatchId
        ? 'in_match'
        : existing?.currentPartyId
        ? 'in_lobby'
        : 'online',
      currentPartyId: existing?.currentPartyId ?? null,
      currentMatchId: existing?.currentMatchId ?? null,
      lastSeenAt: now,
    };
    this.players.set(cleanId, profile);

    // Sync appearance/gear onto existing party member record if currently in a lobby
    if (profile.currentPartyId) {
      const party = this.parties.get(profile.currentPartyId);
      const member = party?.members.find((m) => m.playerId === cleanId);
      if (party && member) {
        member.username = profile.username;
        member.survivorName = profile.survivorName;
        member.profession = profile.profession;
        member.avatar = profile.avatar;
        member.level = profile.level;
        member.appearance = { ...profile.appearance };
        member.equippedWeaponCode = profile.equippedWeaponCode;
        member.hasArmor = profile.hasArmor;
        member.hasHelmet = profile.hasHelmet;
        member.hasBackpack = profile.hasBackpack;
        member.onlineStatus = profile.onlineStatus;
        party.version += 1;
        party.updatedAt = now;
      }
    }

    return { ...profile, appearance: { ...profile.appearance } };
  }

  getPlayer(playerId: string): MpPlayerProfile | null {
    const p = this.players.get(playerId);
    return p ? { ...p, appearance: { ...p.appearance } } : null;
  }

  getPartyForPlayer(playerId: string): MpPartyState | null {
    const player = this.players.get(playerId);
    if (!player?.currentPartyId) return null;
    const party = this.parties.get(player.currentPartyId);
    return party ? this.cloneParty(party) : null;
  }

  getPartyById(partyId: string): MpPartyState | null {
    const party = this.parties.get(partyId);
    return party ? this.cloneParty(party) : null;
  }

  addFriend(playerId: string, targetPlayerId: string): MpLobbyOpResult {
    if (!playerId || !targetPlayerId || playerId === targetPlayerId) {
      return { ok: false, code: 'INVALID_FRIEND', message: 'Tidak dapat menambahkan diri sendiri sebagai teman.' };
    }
    const self = this.players.get(playerId);
    const target = this.players.get(targetPlayerId);
    if (!self || !target) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain tidak ditemukan.' };
    }
    this.getFriendSet(playerId).add(targetPlayerId);
    this.getFriendSet(targetPlayerId).add(playerId);
    return { ok: true, affectedPlayerIds: [playerId, targetPlayerId] };
  }

  private buildFriendRecord(requesterId: string, p: MpPlayerProfile): MpFriendRecord {
    const party = p.currentPartyId ? this.parties.get(p.currentPartyId) : undefined;
    const isFriend = this.getFriendSet(requesterId).has(p.playerId);
    const canJoin = Boolean(
      party &&
        party.status === 'lobby' &&
        p.onlineStatus === 'in_lobby' &&
        party.members.length < party.maxPlayers &&
        !party.members.some((m) => m.playerId === requesterId)
    );
    return {
      playerId: p.playerId,
      username: p.username,
      friendCode: p.friendCode,
      survivorName: p.survivorName,
      profession: p.profession,
      avatar: p.avatar,
      level: p.level,
      onlineStatus: p.onlineStatus,
      isFriend,
      currentPartyId: p.currentPartyId,
      currentPartyCode: party?.code || null,
      partyMemberCount: party?.members.length || 0,
      partyMaxPlayers: party?.maxPlayers || 4,
      partyStatus: party?.status || null,
      canJoin,
    };
  }

  getFriendsList(playerId: string): { online: MpFriendRecord[]; offline: MpFriendRecord[] } {
    const friendIds = this.getFriendSet(playerId);
    const online: MpFriendRecord[] = [];
    const offline: MpFriendRecord[] = [];

    for (const fid of friendIds) {
      const p = this.players.get(fid);
      if (!p) continue;
      const rec = this.buildFriendRecord(playerId, p);
      if (p.onlineStatus === 'offline') offline.push(rec);
      else online.push(rec);
    }

    // Also include other active non-friend online survivors sorted below direct friends so lobbies feel discoverable
    for (const p of this.players.values()) {
      if (p.playerId === playerId || friendIds.has(p.playerId)) continue;
      const rec = this.buildFriendRecord(playerId, p);
      if (p.onlineStatus !== 'offline') {
        online.push(rec);
      }
    }

    online.sort((a, b) => Number(b.isFriend) - Number(a.isFriend) || a.username.localeCompare(b.username));
    offline.sort((a, b) => a.username.localeCompare(b.username));
    return { online, offline };
  }

  searchPlayers(requesterId: string, query: string): MpFriendRecord[] {
    const q = String(query || '').trim().toLowerCase();
    const res: MpFriendRecord[] = [];
    for (const p of this.players.values()) {
      if (p.playerId === requesterId) continue;
      if (
        !q ||
        p.username.toLowerCase().includes(q) ||
        p.survivorName.toLowerCase().includes(q) ||
        p.playerId.toLowerCase().includes(q) ||
        p.friendCode.toLowerCase().includes(q)
      ) {
        res.push(this.buildFriendRecord(requesterId, p));
      }
    }
    return res.slice(0, 24);
  }

  getPendingInvitesForPlayer(playerId: string, now = Date.now()): MpPartyInvitation[] {
    const out: MpPartyInvitation[] = [];
    for (const inv of this.invitations.values()) {
      if (inv.receiverId !== playerId) continue;
      if (inv.status === 'pending' && now > inv.expiresAt) {
        inv.status = 'expired';
      }
      if (inv.status === 'pending') {
        out.push(this.cloneInvite(inv));
      }
    }
    return out.sort((a, b) => b.createdAt - a.createdAt);
  }

  enterOrCreateLobby(playerId: string, now = Date.now()): MpLobbyOpResult<MpPartyState> {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Profil survivor belum terdaftar.' };
    }

    if (player.currentPartyId) {
      const existing = this.parties.get(player.currentPartyId);
      if (existing) {
        if (existing.status === 'in_match') {
          existing.status = 'lobby';
        }
        player.onlineStatus = 'in_lobby';
        player.currentMatchId = null;
        const member = existing.members.find((m) => m.playerId === playerId);
        if (member) {
          member.onlineStatus = 'in_lobby';
        }
        existing.version += 1;
        existing.updatedAt = now;
        const snap = this.cloneParty(existing);
        return { ok: true, data: snap, party: snap, affectedPlayerIds: snap.members.map((m) => m.playerId) };
      }
    }

    const mode = getMpGameMode('squad_survival');
    const partyId = this.nextId('party', now);
    const member: MpPartyMember = {
      playerId: player.playerId,
      username: player.username,
      friendCode: player.friendCode,
      survivorName: player.survivorName,
      profession: player.profession,
      avatar: player.avatar,
      level: player.level,
      slotIndex: 0,
      role: 'host',
      isReady: true,
      onlineStatus: 'in_lobby',
      appearance: { ...player.appearance },
      equippedWeaponCode: player.equippedWeaponCode,
      hasArmor: player.hasArmor,
      hasHelmet: player.hasHelmet,
      hasBackpack: player.hasBackpack,
      joinedAt: now,
    };

    const party: MpPartyState = {
      id: partyId,
      code: this.generatePartyCode(),
      hostId: player.playerId,
      modeId: mode.id,
      mapId: 'abandoned_city',
      maxPlayers: mode.maxPlayers,
      minPlayers: mode.minPlayers,
      isPrivate: mode.isPrivate,
      status: 'lobby',
      members: [member],
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.parties.set(partyId, party);
    player.currentPartyId = partyId;
    player.currentMatchId = null;
    player.onlineStatus = 'in_lobby';

    const snap = this.cloneParty(party);
    return { ok: true, data: snap, party: snap, affectedPlayerIds: [playerId] };
  }

  leaveParty(playerId: string, now = Date.now(), setOffline = false): MpLobbyOpResult {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain tidak ditemukan.' };
    }
    const partyId = player.currentPartyId;
    player.currentPartyId = null;
    player.currentMatchId = null;
    player.onlineStatus = setOffline ? 'offline' : 'online';
    player.lastSeenAt = now;

    if (!partyId) {
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }

    const party = this.parties.get(partyId);
    if (!party) {
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }

    const wasHost = party.hostId === playerId;
    party.members = party.members.filter((m) => m.playerId !== playerId);
    const affected = [playerId, ...party.members.map((m) => m.playerId)];

    if (party.members.length === 0) {
      this.parties.delete(partyId);
      return {
        ok: true,
        party: null,
        oldPartyLeftId: partyId,
        migratedHostToId: null,
        affectedPlayerIds: affected,
      };
    }

    let migratedHostToId: string | null = null;
    if (wasHost) {
      // Earliest joined remaining member inherits Host automatically
      party.members.sort((a, b) => a.joinedAt - b.joinedAt);
      const nextHost = party.members[0];
      nextHost.role = 'host';
      nextHost.isReady = true;
      party.hostId = nextHost.playerId;
      migratedHostToId = nextHost.playerId;
      party.lastConfigChangeReason = `${nextHost.username} sekarang menjadi Host Lobby`;
    }

    // Compact slot indices cleanly while preserving join order? Keep stable slots unless needed,
    // or ensure no duplicate slots:
    party.members.sort((a, b) => a.slotIndex - b.slotIndex);
    party.version += 1;
    party.updatedAt = now;

    const snap = this.cloneParty(party);
    return {
      ok: true,
      party: snap,
      oldPartyLeftId: partyId,
      migratedHostToId,
      affectedPlayerIds: affected,
    };
  }

  handleDisconnect(playerId: string, now = Date.now()): MpLobbyOpResult {
    return this.leaveParty(playerId, now, true);
  }

  private findLowestAvailableSlot(party: MpPartyState): 0 | 1 | 2 | 3 | null {
    const taken = new Set(party.members.map((m) => m.slotIndex));
    for (const idx of [0, 1, 2, 3] as const) {
      if (idx < party.maxPlayers && !taken.has(idx)) {
        return idx;
      }
    }
    return null;
  }

  private insertMemberIntoParty(
    player: MpPlayerProfile,
    targetParty: MpPartyState,
    now: number
  ): { ok: boolean; code?: string; message?: string; oldParty: MpPartyState | null; migratedFromOldHost?: string | null } {
    if (targetParty.status !== 'lobby') {
      return {
        ok: false,
        code: 'MATCH_IN_PROGRESS',
        message: 'Lobby sedang memuat atau berada di dalam pertandingan.',
        oldParty: null,
      };
    }
    if (targetParty.members.some((m) => m.playerId === player.playerId)) {
      return { ok: true, oldParty: null };
    }
    if (targetParty.members.length >= targetParty.maxPlayers) {
      return {
        ok: false,
        code: 'LOBBY_FULL',
        message: `Lobby sudah penuh (${targetParty.members.length}/${targetParty.maxPlayers} pemain).`,
        oldParty: null,
      };
    }

    const freeSlot = this.findLowestAvailableSlot(targetParty);
    if (freeSlot === null) {
      return {
        ok: false,
        code: 'LOBBY_FULL',
        message: 'Tidak ada slot kosong pada lobby.',
        oldParty: null,
      };
    }

    let oldParty: MpPartyState | null = null;
    let migratedFromOldHost: string | null = null;
    if (player.currentPartyId && player.currentPartyId !== targetParty.id) {
      const leftRes = this.leaveParty(player.playerId, now, false);
      oldParty = leftRes.party ?? null;
      migratedFromOldHost = leftRes.migratedHostToId ?? null;
    }

    const joinedMember: MpPartyMember = {
      playerId: player.playerId,
      username: player.username,
      friendCode: player.friendCode,
      survivorName: player.survivorName,
      profession: player.profession,
      avatar: player.avatar,
      level: player.level,
      slotIndex: freeSlot,
      role: 'member',
      isReady: false,
      onlineStatus: 'in_lobby',
      appearance: { ...player.appearance },
      equippedWeaponCode: player.equippedWeaponCode,
      hasArmor: player.hasArmor,
      hasHelmet: player.hasHelmet,
      hasBackpack: player.hasBackpack,
      joinedAt: now,
    };

    targetParty.members.push(joinedMember);
    targetParty.members.sort((a, b) => a.slotIndex - b.slotIndex);
    targetParty.version += 1;
    targetParty.updatedAt = now;

    player.currentPartyId = targetParty.id;
    player.currentMatchId = null;
    player.onlineStatus = 'in_lobby';

    return { ok: true, oldParty, migratedFromOldHost };
  }

  sendInvite(
    senderId: string,
    receiverId: string,
    now = Date.now(),
    ttlMs = 60_000
  ): MpLobbyOpResult<MpPartyInvitation> {
    if (senderId === receiverId) {
      return { ok: false, code: 'SELF_INVITE', message: 'Tidak dapat mengundang diri sendiri.' };
    }
    const sender = this.players.get(senderId);
    if (!sender || !sender.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu harus berada di dalam Lobby terlebih dahulu.' };
    }
    const party = this.parties.get(sender.currentPartyId);
    if (!party) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Lobby tidak ditemukan.' };
    }
    if (party.status !== 'lobby') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Tidak bisa mengundang saat pertandingan sedang berlangsung.' };
    }
    if (party.members.length >= party.maxPlayers) {
      return { ok: false, code: 'LOBBY_FULL', message: `Lobby sudah penuh (${party.maxPlayers}/${party.maxPlayers}).` };
    }

    const receiver = this.players.get(receiverId);
    if (!receiver || receiver.onlineStatus === 'offline') {
      return { ok: false, code: 'TARGET_OFFLINE', message: 'Teman sedang offline.' };
    }
    if (party.members.some((m) => m.playerId === receiverId)) {
      return { ok: false, code: 'ALREADY_IN_PARTY', message: 'Pemain sudah berada di dalam lobby ini.' };
    }
    if (receiver.onlineStatus === 'in_match') {
      return {
        ok: false,
        code: 'TARGET_IN_MATCH',
        message: `${receiver.username} sedang berada dalam pertandingan.`,
      };
    }

    // Expire any stale duplicate invite between the same party & receiver
    for (const inv of this.invitations.values()) {
      if (inv.partyId === party.id && inv.receiverId === receiverId && inv.status === 'pending') {
        if (now <= inv.expiresAt) {
          return {
            ok: true,
            data: this.cloneInvite(inv),
            invitation: this.cloneInvite(inv),
            affectedPlayerIds: [senderId, receiverId],
          };
        }
        inv.status = 'expired';
      }
    }

    const invitation: MpPartyInvitation = {
      id: this.nextId('inv', now),
      partyId: party.id,
      partyCode: party.code,
      senderId: sender.playerId,
      senderName: sender.username,
      receiverId: receiver.playerId,
      receiverName: receiver.username,
      modeId: party.modeId,
      mapId: party.mapId,
      status: 'pending',
      createdAt: now,
      expiresAt: now + Math.max(5_000, ttlMs),
    };
    this.invitations.set(invitation.id, invitation);

    // Automatically link mutual friend visibility when inviting
    this.getFriendSet(senderId).add(receiverId);
    this.getFriendSet(receiverId).add(senderId);

    const snap = this.cloneInvite(invitation);
    return {
      ok: true,
      data: snap,
      invitation: snap,
      affectedPlayerIds: [senderId, receiverId],
    };
  }

  respondInvite(
    receiverId: string,
    inviteId: string,
    action: 'accept' | 'decline',
    now = Date.now()
  ): MpLobbyOpResult {
    const inv = this.invitations.get(inviteId);
    if (!inv || inv.receiverId !== receiverId) {
      return { ok: false, code: 'INVITE_NOT_FOUND', message: 'Undangan tidak ditemukan.' };
    }
    if (inv.status !== 'pending' || inv.usedAt) {
      return {
        ok: false,
        code: 'INVITE_ALREADY_USED',
        message:
          inv.status === 'expired'
            ? 'Undangan sudah kedaluwarsa.'
            : 'Undangan sudah pernah digunakan.',
      };
    }
    if (now > inv.expiresAt) {
      inv.status = 'expired';
      return {
        ok: false,
        code: 'INVITE_EXPIRED',
        message: 'Undangan telah kedaluwarsa.',
        invitation: this.cloneInvite(inv),
      };
    }

    if (action === 'decline') {
      inv.status = 'declined';
      inv.usedAt = now;
      return {
        ok: true,
        invitation: this.cloneInvite(inv),
        affectedPlayerIds: [inv.senderId, inv.receiverId],
      };
    }

    const receiver = this.players.get(receiverId);
    if (!receiver) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain tidak ditemukan.' };
    }
    if (receiver.onlineStatus === 'in_match') {
      return { ok: false, code: 'SELF_IN_MATCH', message: 'Selesaikan pertandingan sebelum bergabung ke lobby.' };
    }

    const targetParty = this.parties.get(inv.partyId);
    if (!targetParty) {
      inv.status = 'expired';
      inv.usedAt = now;
      return { ok: false, code: 'PARTY_CLOSED', message: 'Lobby pengundang sudah bubar.' };
    }

    const joinRes = this.insertMemberIntoParty(receiver, targetParty, now);
    if (!joinRes.ok) {
      // Mark single-use failed attempt or keep expired/declined cleanly if party closed
      return {
        ok: false,
        code: joinRes.code,
        message: joinRes.message,
        invitation: this.cloneInvite(inv),
      };
    }

    inv.status = 'accepted';
    inv.usedAt = now;

    const snap = this.cloneParty(targetParty);
    const affected = new Set<string>([
      inv.senderId,
      inv.receiverId,
      ...snap.members.map((m) => m.playerId),
      ...(joinRes.oldParty ? joinRes.oldParty.members.map((m) => m.playerId) : []),
    ]);

    return {
      ok: true,
      party: snap,
      oldParty: joinRes.oldParty,
      migratedHostToId: joinRes.migratedFromOldHost ?? null,
      invitation: this.cloneInvite(inv),
      affectedPlayerIds: Array.from(affected),
    };
  }

  expireStaleInvitations(now = Date.now()): MpPartyInvitation[] {
    const newlyExpired: MpPartyInvitation[] = [];
    for (const inv of this.invitations.values()) {
      if (inv.status === 'pending' && now > inv.expiresAt) {
        inv.status = 'expired';
        newlyExpired.push(this.cloneInvite(inv));
      }
    }
    return newlyExpired;
  }

  joinFriendLobby(playerId: string, friendPlayerId: string, now = Date.now()): MpLobbyOpResult {
    const player = this.players.get(playerId);
    const friend = this.players.get(friendPlayerId);
    if (!player || !friend) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain tidak ditemukan.' };
    }
    if (friend.onlineStatus === 'offline') {
      return { ok: false, code: 'TARGET_OFFLINE', message: 'Teman sedang offline.' };
    }
    if (friend.onlineStatus === 'in_match') {
      return { ok: false, code: 'TARGET_IN_MATCH', message: 'Teman sedang berada dalam pertandingan.' };
    }
    if (!friend.currentPartyId) {
      return { ok: false, code: 'TARGET_NOT_IN_LOBBY', message: 'Teman sedang tidak berada di dalam lobby.' };
    }
    const targetParty = this.parties.get(friend.currentPartyId);
    if (!targetParty) {
      return { ok: false, code: 'PARTY_CLOSED', message: 'Lobby teman tidak ditemukan.' };
    }
    const joinRes = this.insertMemberIntoParty(player, targetParty, now);
    if (!joinRes.ok) {
      return { ok: false, code: joinRes.code, message: joinRes.message };
    }
    const snap = this.cloneParty(targetParty);
    const affected = new Set<string>([
      playerId,
      ...snap.members.map((m) => m.playerId),
      ...(joinRes.oldParty ? joinRes.oldParty.members.map((m) => m.playerId) : []),
    ]);
    return {
      ok: true,
      party: snap,
      oldParty: joinRes.oldParty,
      migratedHostToId: joinRes.migratedFromOldHost ?? null,
      affectedPlayerIds: Array.from(affected),
    };
  }

  joinByPartyCode(playerId: string, code: string, now = Date.now()): MpLobbyOpResult {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain belum terdaftar.' };
    }
    const upper = String(code || '').trim().toUpperCase();
    const targetParty = Array.from(this.parties.values()).find((p) => p.code.toUpperCase() === upper);
    if (!targetParty) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: `Kode lobby "${upper}" tidak ditemukan.` };
    }
    const joinRes = this.insertMemberIntoParty(player, targetParty, now);
    if (!joinRes.ok) {
      return { ok: false, code: joinRes.code, message: joinRes.message };
    }
    const snap = this.cloneParty(targetParty);
    const affected = new Set<string>([
      playerId,
      ...snap.members.map((m) => m.playerId),
      ...(joinRes.oldParty ? joinRes.oldParty.members.map((m) => m.playerId) : []),
    ]);
    return {
      ok: true,
      party: snap,
      oldParty: joinRes.oldParty,
      migratedHostToId: joinRes.migratedFromOldHost ?? null,
      affectedPlayerIds: Array.from(affected),
    };
  }

  selectMode(actorId: string, modeId: MpGameModeId, now = Date.now()): MpLobbyOpResult {
    const actor = this.players.get(actorId);
    if (!actor?.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu tidak berada dalam lobby.' };
    }
    const party = this.parties.get(actor.currentPartyId);
    if (!party) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: 'Lobby tidak ditemukan.' };
    }
    if (party.hostId !== actorId) {
      return { ok: false, code: 'NOT_HOST', message: 'Hanya Host yang dapat mengubah Game Mode.' };
    }
    if (party.status !== 'lobby') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Tidak dapat mengubah mode saat match dimulai.' };
    }

    const modeDef = MP_GAME_MODES.find((m) => m.id === modeId);
    if (!modeDef) {
      return { ok: false, code: 'INVALID_MODE', message: 'Mode permainan tidak valid.' };
    }
    if (party.members.length > modeDef.maxPlayers) {
      return {
        ok: false,
        code: 'TOO_MANY_PLAYERS_FOR_MODE',
        message: `Jumlah anggota saat ini (${party.members.length}) melebihi batas mode ${modeDef.name} (maks ${modeDef.maxPlayers}).`,
      };
    }

    party.modeId = modeDef.id;
    party.maxPlayers = modeDef.maxPlayers;
    party.minPlayers = modeDef.minPlayers;
    party.isPrivate = modeDef.isPrivate;
    // Automatically reset all non-host members' Ready status on mode change!
    for (const m of party.members) {
      m.isReady = m.role === 'host';
    }
    party.lastConfigChangeReason = `Host mengganti Mode ke ${modeDef.name} — status Ready direset`;
    party.version += 1;
    party.updatedAt = now;

    const snap = this.cloneParty(party);
    return { ok: true, party: snap, affectedPlayerIds: snap.members.map((m) => m.playerId) };
  }

  selectMap(actorId: string, mapId: MpMapId, now = Date.now()): MpLobbyOpResult {
    const actor = this.players.get(actorId);
    if (!actor?.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu tidak berada dalam lobby.' };
    }
    const party = this.parties.get(actor.currentPartyId);
    if (!party) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: 'Lobby tidak ditemukan.' };
    }
    if (party.hostId !== actorId) {
      return { ok: false, code: 'NOT_HOST', message: 'Hanya Host yang dapat memilih Map.' };
    }
    if (party.status !== 'lobby') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Tidak dapat mengubah map saat match dimulai.' };
    }

    const mapDef = MP_MAPS.find((m) => m.id === mapId);
    if (!mapDef) {
      return { ok: false, code: 'INVALID_MAP', message: 'Map tidak valid.' };
    }

    party.mapId = mapDef.id;
    // Automatically reset all non-host members' Ready status on map change!
    for (const m of party.members) {
      m.isReady = m.role === 'host';
    }
    party.lastConfigChangeReason = `Host memilih Map ${mapDef.name} — status Ready direset`;
    party.version += 1;
    party.updatedAt = now;

    const snap = this.cloneParty(party);
    return { ok: true, party: snap, affectedPlayerIds: snap.members.map((m) => m.playerId) };
  }

  setReady(playerId: string, ready: boolean, now = Date.now()): MpLobbyOpResult {
    const player = this.players.get(playerId);
    if (!player?.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu tidak berada dalam lobby.' };
    }
    const party = this.parties.get(player.currentPartyId);
    if (!party) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: 'Lobby tidak ditemukan.' };
    }
    if (party.status !== 'lobby') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Status Ready tidak bisa diubah saat match berjalan.' };
    }
    const member = party.members.find((m) => m.playerId === playerId);
    if (!member) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Anggota tidak ditemukan dalam lobby.' };
    }
    member.isReady = Boolean(ready);
    party.lastConfigChangeReason = undefined;
    party.version += 1;
    party.updatedAt = now;

    const snap = this.cloneParty(party);
    return { ok: true, party: snap, affectedPlayerIds: snap.members.map((m) => m.playerId) };
  }

  kickMember(actorId: string, targetPlayerId: string, now = Date.now()): MpLobbyOpResult {
    const actor = this.players.get(actorId);
    if (!actor?.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu tidak berada dalam lobby.' };
    }
    const party = this.parties.get(actor.currentPartyId);
    if (!party) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: 'Lobby tidak ditemukan.' };
    }
    if (party.hostId !== actorId) {
      return { ok: false, code: 'NOT_HOST', message: 'Hanya Host yang dapat mengeluarkan anggota tim.' };
    }
    if (actorId === targetPlayerId) {
      return { ok: false, code: 'CANNOT_KICK_SELF', message: 'Gunakan Leave Lobby untuk keluar.' };
    }
    const targetMember = party.members.find((m) => m.playerId === targetPlayerId);
    if (!targetMember) {
      return { ok: false, code: 'TARGET_NOT_IN_PARTY', message: 'Anggota tidak berada di dalam lobby.' };
    }

    party.members = party.members.filter((m) => m.playerId !== targetPlayerId);
    party.version += 1;
    party.updatedAt = now;

    const targetPlayer = this.players.get(targetPlayerId);
    if (targetPlayer) {
      targetPlayer.currentPartyId = null;
      targetPlayer.currentMatchId = null;
      if (targetPlayer.onlineStatus !== 'offline') {
        targetPlayer.onlineStatus = 'online';
      }
    }

    const snap = this.cloneParty(party);
    return {
      ok: true,
      party: snap,
      kickedPlayerId: targetPlayerId,
      affectedPlayerIds: [targetPlayerId, ...snap.members.map((m) => m.playerId)],
    };
  }

  startMatch(
    actorId: string,
    opts?: { now?: number; prepSecondsOverride?: number; simulateFailure?: boolean }
  ): MpLobbyOpResult<MpMatchSession> {
    const now = opts?.now ?? Date.now();
    const actor = this.players.get(actorId);
    if (!actor?.currentPartyId) {
      return { ok: false, code: 'NOT_IN_LOBBY', message: 'Kamu harus berada di dalam lobby.' };
    }
    const party = this.parties.get(actor.currentPartyId);
    if (!party) {
      return { ok: false, code: 'PARTY_NOT_FOUND', message: 'Lobby tidak ditemukan.' };
    }
    if (party.hostId !== actorId) {
      return { ok: false, code: 'NOT_HOST', message: 'Hanya Host yang dapat memulai pertandingan.' };
    }
    if (party.status !== 'lobby') {
      return { ok: false, code: 'MATCH_ALREADY_STARTING', message: 'Pertandingan sedang dimuat.' };
    }

    const mode = getMpGameMode(party.modeId);
    const map = getMpMap(party.mapId);

    if (party.members.length < mode.minPlayers) {
      return {
        ok: false,
        code: 'NOT_ENOUGH_PLAYERS',
        message: `Mode ${mode.name} membutuhkan minimal ${mode.minPlayers} pemain.`,
      };
    }
    if (party.members.length > mode.maxPlayers) {
      return {
        ok: false,
        code: 'TOO_MANY_PLAYERS',
        message: `Mode ${mode.name} maksimal ${mode.maxPlayers} pemain.`,
      };
    }

    const unready = party.members.filter((m) => m.role !== 'host' && !m.isReady);
    if (unready.length > 0) {
      return {
        ok: false,
        code: 'MEMBERS_NOT_READY',
        message: `Menunggu anggota siap (Ready): ${unready.map((m) => m.username).join(', ')}`,
      };
    }

    // Begin atomic match setup transition
    party.status = 'loading';
    party.version += 1;
    party.updatedAt = now;

    if (opts?.simulateFailure) {
      // Safe rollback: preserve party & all members without disbanding!
      party.status = 'lobby';
      party.activeMatchId = undefined;
      party.version += 1;
      party.updatedAt = now;
      return {
        ok: false,
        code: 'MATCH_INIT_FAILED',
        retryable: true,
        message: 'Gagal menyiapkan server pertandingan. Party aman, silakan Coba Lagi.',
        party: this.cloneParty(party),
      };
    }

    const matchId = this.nextId('match', now);
    const seed = Math.abs(Math.imul(now, 2654435761) % 899999) + 100000;
    const prepSeconds =
      typeof opts?.prepSecondsOverride === 'number' && Number.isFinite(opts.prepSecondsOverride)
        ? Math.max(4, Math.min(600, Math.round(opts.prepSecondsOverride)))
        : mode.prepSeconds;
    const warningLeadSeconds = Math.min(
      mode.warningLeadSeconds,
      Math.max(2, Math.round(prepSeconds * 0.25))
    );

    const offsets: Array<[number, number]> = [
      [0, 0],
      [1.6, 0.8],
      [-1.6, 0.8],
      [0, 2.0],
    ];

    const participants: MpMatchParticipant[] = party.members.map((m, idx) => {
      const [ox, oz] = offsets[idx % offsets.length];
      return {
        playerId: m.playerId,
        username: m.username,
        survivorName: m.survivorName,
        slotIndex: m.slotIndex,
        role: m.role,
        spawnX: Math.round((map.spawnX + ox) * 10) / 10,
        spawnZ: Math.round((map.spawnZ + oz) * 10) / 10,
        appearance: { ...m.appearance },
        equippedWeaponCode: m.equippedWeaponCode,
        hasArmor: m.hasArmor,
        hasHelmet: m.hasHelmet,
        hasBackpack: m.hasBackpack,
      };
    });

    const matchSession: MpMatchSession = {
      id: matchId,
      partyId: party.id,
      roomId: `mp_${matchId}`,
      roomCode: party.code,
      modeId: party.modeId,
      mapId: party.mapId,
      seed,
      spawnX: map.spawnX,
      spawnZ: map.spawnZ,
      prepSeconds,
      warningLeadSeconds,
      status: 'loading',
      participants,
      startedAt: now,
    };

    this.matches.set(matchId, matchSession);
    party.activeMatchId = matchId;

    return {
      ok: true,
      data: { ...matchSession, participants: matchSession.participants.map((p) => ({ ...p })) },
      matchSession: { ...matchSession, participants: matchSession.participants.map((p) => ({ ...p })) },
      party: this.cloneParty(party),
      affectedPlayerIds: party.members.map((m) => m.playerId),
    };
  }

  failMatchStart(matchId: string, now = Date.now()): MpLobbyOpResult {
    const match = this.matches.get(matchId);
    if (!match) {
      return { ok: false, code: 'MATCH_NOT_FOUND', message: 'Match tidak ditemukan.' };
    }
    this.matches.delete(matchId);
    const party = this.parties.get(match.partyId);
    if (!party) {
      return { ok: false, code: 'PARTY_CLOSED', message: 'Party sudah ditutup.' };
    }
    party.status = 'lobby';
    party.activeMatchId = undefined;
    party.version += 1;
    party.updatedAt = now;
    return {
      ok: true,
      retryable: true,
      party: this.cloneParty(party),
      affectedPlayerIds: party.members.map((m) => m.playerId),
    };
  }

  confirmMatchSpawned(matchId: string, now = Date.now()): MpLobbyOpResult<MpMatchSession> {
    const match = this.matches.get(matchId);
    if (!match) {
      return { ok: false, code: 'MATCH_NOT_FOUND', message: 'Sesi pertandingan tidak ditemukan.' };
    }
    const party = this.parties.get(match.partyId);
    if (!party) {
      return { ok: false, code: 'PARTY_CLOSED', message: 'Party tidak ditemukan.' };
    }
    match.status = 'active';
    party.status = 'in_match';
    party.version += 1;
    party.updatedAt = now;

    for (const m of party.members) {
      m.onlineStatus = 'in_match';
      const p = this.players.get(m.playerId);
      if (p) {
        p.onlineStatus = 'in_match';
        p.currentMatchId = match.id;
      }
    }

    return {
      ok: true,
      data: { ...match, participants: match.participants.map((p) => ({ ...p })) },
      matchSession: { ...match, participants: match.participants.map((p) => ({ ...p })) },
      party: this.cloneParty(party),
      affectedPlayerIds: party.members.map((m) => m.playerId),
    };
  }

  returnToLobby(playerId: string, now = Date.now()): MpLobbyOpResult {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Pemain tidak ditemukan.' };
    }
    player.currentMatchId = null;
    if (!player.currentPartyId) {
      player.onlineStatus = 'online';
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }
    const party = this.parties.get(player.currentPartyId);
    if (!party) {
      player.currentPartyId = null;
      player.onlineStatus = 'online';
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }
    party.status = 'lobby';
    party.activeMatchId = undefined;
    for (const m of party.members) {
      m.onlineStatus = 'in_lobby';
      m.isReady = m.role === 'host';
      const mp = this.players.get(m.playerId);
      if (mp) {
        mp.onlineStatus = 'in_lobby';
        mp.currentMatchId = null;
      }
    }
    party.version += 1;
    party.updatedAt = now;
    const snap = this.cloneParty(party);
    return {
      ok: true,
      party: snap,
      affectedPlayerIds: snap.members.map((m) => m.playerId),
    };
  }
}
