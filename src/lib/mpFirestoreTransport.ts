import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { sanitizeForFirestore } from './firebaseSync';
import { computePlayerFriendCode, FriendshipRecord } from './socialSquadService';
import {
  getMpGameMode,
  getMpMap,
  MpFriendRecord,
  MpGameModeId,
  MpMapId,
  MpMatchParticipant,
  MpMatchSession,
  MpPartyInvitation,
  MpPartyMember,
  MpPartyState,
} from '../game/multiplayerLobbyTypes';
import { CharacterAppearance } from '../game/types';

export interface CloudMpSelfProfile {
  playerId: string;
  username: string;
  survivorName: string;
  profession: string;
  level: number;
  appearance: CharacterAppearance;
  equippedWeaponCode: string;
  hasArmor: boolean;
  hasHelmet: boolean;
  hasBackpack: boolean;
}

interface FirestoreLobbyDoc {
  id: string;
  code: string;
  hostUid: string;
  hostName: string;
  status: 'waiting' | 'loading' | 'in_game';
  modeId?: MpGameModeId;
  mapId?: MpMapId;
  version?: number;
  createdAt?: number;
  updatedAt?: number;
  lastConfigChangeReason?: string;
  mpMembers?: Record<string, MpPartyMember>;
  matchSession?: MpMatchSession | null;
}

function makeRoomCode6(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function makeMember(
  profile: CloudMpSelfProfile,
  slotIndex: 0 | 1 | 2 | 3,
  role: 'host' | 'member'
): MpPartyMember {
  return {
    playerId: profile.playerId,
    username: profile.username || 'Survivor',
    friendCode: computePlayerFriendCode(profile.playerId),
    survivorName: profile.survivorName || profile.username || 'Survivor',
    profession: profile.profession || 'Mekanik Bengkel',
    avatar: (profile.username || 'S').slice(0, 2).toUpperCase(),
    level: Math.max(1, Math.min(50, profile.level || 1)),
    slotIndex,
    role,
    isReady: role === 'host',
    onlineStatus: 'in_lobby',
    appearance: profile.appearance,
    equippedWeaponCode: profile.equippedWeaponCode || 'parang_baja',
    hasArmor: Boolean(profile.hasArmor),
    hasHelmet: Boolean(profile.hasHelmet),
    hasBackpack: Boolean(profile.hasBackpack),
    joinedAt: Date.now(),
  };
}

function docToPartyState(raw: FirestoreLobbyDoc): MpPartyState {
  const modeId: MpGameModeId = raw.modeId || 'squad_survival';
  const mapId: MpMapId = raw.mapId || 'abandoned_city';
  const modeDef = getMpGameMode(modeId);
  const membersList = Object.values(raw.mpMembers || {})
    .sort((a, b) => a.slotIndex - b.slotIndex || a.joinedAt - b.joinedAt)
    .slice(0, 4)
    .map((m, idx) => ({
      ...m,
      slotIndex: idx as 0 | 1 | 2 | 3,
      role: (m.playerId === raw.hostUid ? 'host' : 'member') as 'host' | 'member',
      isReady: m.playerId === raw.hostUid ? true : Boolean(m.isReady),
    }));

  return {
    id: raw.id || `party_${raw.code}`,
    code: raw.code,
    hostId: raw.hostUid,
    modeId,
    mapId,
    maxPlayers: modeDef.maxPlayers,
    minPlayers: modeDef.minPlayers,
    isPrivate: modeDef.isPrivate,
    status: raw.status === 'in_game' ? 'in_match' : raw.status === 'loading' ? 'loading' : 'lobby',
    members: membersList,
    version: raw.version || 1,
    createdAt: raw.createdAt || Date.now(),
    updatedAt: raw.updatedAt || Date.now(),
    lastConfigChangeReason: raw.lastConfigChangeReason,
    activeMatchId: raw.matchSession?.id,
  };
}

function buildMatchSessionForParty(
  party: MpPartyState,
  prepSecondsOverride?: number
): MpMatchSession {
  const modeDef = getMpGameMode(party.modeId);
  const mapDef = getMpMap(party.mapId);
  const prepSeconds =
    typeof prepSecondsOverride === 'number' && Number.isFinite(prepSecondsOverride) && prepSecondsOverride >= 2
      ? Math.round(prepSecondsOverride)
      : modeDef.prepSeconds;
  const warningLeadSeconds = Math.min(modeDef.warningLeadSeconds, Math.max(1, Math.floor(prepSeconds * 0.35)));
  const offsets: Array<[number, number]> = [
    [0, 0],
    [1.8, 0.8],
    [-1.8, 0.9],
    [0.4, -1.9],
  ];
  const participants: MpMatchParticipant[] = party.members.map((m, i) => ({
    playerId: m.playerId,
    username: m.username,
    survivorName: m.survivorName,
    slotIndex: m.slotIndex,
    role: m.role,
    spawnX: mapDef.spawnX + (offsets[i % offsets.length]?.[0] || 0),
    spawnZ: mapDef.spawnZ + (offsets[i % offsets.length]?.[1] || 0),
    appearance: m.appearance,
    equippedWeaponCode: m.equippedWeaponCode,
    hasArmor: m.hasArmor,
    hasHelmet: m.hasHelmet,
    hasBackpack: m.hasBackpack,
  }));

  return {
    id: `match_${Date.now()}_${party.code}`,
    partyId: party.id,
    roomId: party.code,
    roomCode: party.code,
    modeId: party.modeId,
    mapId: party.mapId,
    seed: Math.floor(100000 + Math.random() * 899999),
    spawnX: mapDef.spawnX,
    spawnZ: mapDef.spawnZ,
    prepSeconds,
    warningLeadSeconds,
    status: 'active',
    participants,
    startedAt: Date.now(),
  };
}

export async function createCloudMpParty(profile: CloudMpSelfProfile): Promise<MpPartyState | null> {
  if (!auth.currentUser) return null;
  const code = makeRoomCode6();
  const hostMember = makeMember(profile, 0, 'host');
  const now = Date.now();
  const payload: FirestoreLobbyDoc = {
    id: `party_${code}`,
    code,
    hostUid: profile.playerId,
    hostName: profile.username || 'Survivor',
    status: 'waiting',
    modeId: 'squad_survival',
    mapId: 'abandoned_city',
    version: 1,
    createdAt: now,
    updatedAt: now,
    mpMembers: {
      [profile.playerId]: hostMember,
    },
    matchSession: null,
  };
  await setDoc(doc(db, 'squadLobbies', code), sanitizeForFirestore(payload));
  return docToPartyState(payload);
}

export async function joinCloudMpPartyByCode(
  codeRaw: string,
  profile: CloudMpSelfProfile
): Promise<{ ok: boolean; party?: MpPartyState; message: string }> {
  if (!auth.currentUser) {
    return { ok: false, message: 'Login akun AFTERFALL Cloud terlebih dahulu untuk bergabung.' };
  }
  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    return { ok: false, message: 'Kode lobby tidak valid.' };
  }
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, message: `Lobby [${code}] tidak ditemukan.` };
    }
    const raw = snap.data() as FirestoreLobbyDoc;
    if (raw.status === 'in_game') {
      return { ok: false, message: 'Pertandingan lobby tersebut sudah dimulai.' };
    }
    const current = raw.mpMembers || {};
    const modeDef = getMpGameMode(raw.modeId || 'squad_survival');
    if (!current[profile.playerId] && Object.keys(current).length >= modeDef.maxPlayers) {
      return { ok: false, message: `Lobby sudah penuh (maks ${modeDef.maxPlayers} pemain).` };
    }
    const nextSlot = Math.min(3, Object.keys(current).length) as 0 | 1 | 2 | 3;
    const updatedMembers = {
      ...current,
      [profile.playerId]: current[profile.playerId] || makeMember(profile, nextSlot, 'member'),
    };
    const nextVersion = (raw.version || 1) + 1;
    await updateDoc(
      ref,
      sanitizeForFirestore({
        mpMembers: updatedMembers,
        version: nextVersion,
        updatedAt: Date.now(),
      })
    );
    const merged: FirestoreLobbyDoc = { ...raw, mpMembers: updatedMembers, version: nextVersion };
    return { ok: true, party: docToPartyState(merged), message: `Berhasil bergabung ke [${code}].` };
  } catch {
    return {
      ok: false,
      message: 'Gagal mengakses Firestore Lobby. Pastikan Firestore Rules sudah di-Publish.',
    };
  }
}

export async function leaveCloudMpParty(code: string, playerId: string): Promise<void> {
  if (!auth.currentUser || !code) return;
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const raw = snap.data() as FirestoreLobbyDoc;
    const nextMembers = { ...(raw.mpMembers || {}) };
    delete nextMembers[playerId];
    const remaining = Object.values(nextMembers).sort((a, b) => a.joinedAt - b.joinedAt);
    if (remaining.length === 0) {
      await deleteDoc(ref);
      return;
    }
    let nextHostUid = raw.hostUid;
    let nextHostName = raw.hostName;
    if (raw.hostUid === playerId) {
      nextHostUid = remaining[0].playerId;
      nextHostName = remaining[0].username;
      nextMembers[nextHostUid] = { ...remaining[0], role: 'host', isReady: true, slotIndex: 0 };
    }
    remaining.forEach((m, i) => {
      nextMembers[m.playerId] = {
        ...nextMembers[m.playerId],
        slotIndex: i as 0 | 1 | 2 | 3,
        role: m.playerId === nextHostUid ? 'host' : 'member',
        isReady: m.playerId === nextHostUid ? true : nextMembers[m.playerId].isReady,
      };
    });
    await updateDoc(
      ref,
      sanitizeForFirestore({
        hostUid: nextHostUid,
        hostName: nextHostName,
        mpMembers: nextMembers,
        version: (raw.version || 1) + 1,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

export async function updateCloudMpPartyConfig(
  code: string,
  hostId: string,
  patch: { modeId?: MpGameModeId; mapId?: MpMapId }
): Promise<{ ok: boolean; message?: string }> {
  if (!auth.currentUser || !code) return { ok: false };
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: false, message: 'Lobby tidak ditemukan.' };
    const raw = snap.data() as FirestoreLobbyDoc;
    if (raw.hostUid !== hostId) {
      return { ok: false, message: 'Hanya Host yang dapat mengubah Mode atau Map.' };
    }
    const nextModeId = patch.modeId || raw.modeId || 'squad_survival';
    const nextMapId = patch.mapId || raw.mapId || 'abandoned_city';
    const modeDef = getMpGameMode(nextModeId);
    const mapDef = getMpMap(nextMapId);
    const memberCount = Object.keys(raw.mpMembers || {}).length;
    if (memberCount > modeDef.maxPlayers) {
      return { ok: false, message: `Mode ${modeDef.name} maksimal ${modeDef.maxPlayers} pemain.` };
    }
    const resetMembers: Record<string, MpPartyMember> = {};
    for (const [k, m] of Object.entries(raw.mpMembers || {})) {
      resetMembers[k] = {
        ...m,
        isReady: m.playerId === hostId,
      };
    }
    const reason = patch.modeId
      ? `Host mengganti mode ke ${modeDef.name}. Status Ready tim di-reset.`
      : `Host memilih map ${mapDef.name}. Status Ready tim di-reset.`;
    await updateDoc(
      ref,
      sanitizeForFirestore({
        modeId: nextModeId,
        mapId: nextMapId,
        mpMembers: resetMembers,
        lastConfigChangeReason: reason,
        version: (raw.version || 1) + 1,
        updatedAt: Date.now(),
      })
    );
    return { ok: true };
  } catch {
    return { ok: false, message: 'Gagal memperbarui konfigurasi lobby.' };
  }
}

export async function toggleCloudMpReady(code: string, playerId: string): Promise<void> {
  if (!auth.currentUser || !code) return;
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const raw = snap.data() as FirestoreLobbyDoc;
    const member = raw.mpMembers?.[playerId];
    if (!member || raw.hostUid === playerId) return;
    await updateDoc(
      ref,
      sanitizeForFirestore({
        [`mpMembers.${playerId}.isReady`]: !member.isReady,
        lastConfigChangeReason: '',
        version: (raw.version || 1) + 1,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

export async function kickCloudMpMember(
  code: string,
  hostId: string,
  targetPlayerId: string
): Promise<void> {
  if (!auth.currentUser || !code || hostId === targetPlayerId) return;
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const raw = snap.data() as FirestoreLobbyDoc;
    if (raw.hostUid !== hostId) return;
    const nextMembers = { ...(raw.mpMembers || {}) };
    delete nextMembers[targetPlayerId];
    const sorted = Object.values(nextMembers).sort((a, b) => a.joinedAt - b.joinedAt);
    sorted.forEach((m, i) => {
      nextMembers[m.playerId] = { ...m, slotIndex: i as 0 | 1 | 2 | 3 };
    });
    await updateDoc(
      ref,
      sanitizeForFirestore({
        mpMembers: nextMembers,
        version: (raw.version || 1) + 1,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

export async function startCloudMpMatch(
  code: string,
  hostId: string,
  prepSecondsOverride?: number
): Promise<{ ok: boolean; message?: string; retryable?: boolean }> {
  if (!auth.currentUser || !code) {
    return { ok: false, message: 'Belum terhubung ke AFTERFALL Cloud.', retryable: true };
  }
  try {
    const ref = doc(db, 'squadLobbies', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: false, message: 'Lobby tidak ditemukan.', retryable: false };
    const raw = snap.data() as FirestoreLobbyDoc;
    if (raw.hostUid !== hostId) {
      return { ok: false, message: 'Hanya Host yang dapat memulai match.', retryable: false };
    }
    const party = docToPartyState(raw);
    if (party.members.length < party.minPlayers) {
      return {
        ok: false,
        message: `Minimal ${party.minPlayers} survivor untuk mode ${getMpGameMode(party.modeId).name}.`,
        retryable: false,
      };
    }
    const unready = party.members.filter((m) => m.role !== 'host' && !m.isReady);
    if (unready.length > 0) {
      return {
        ok: false,
        message: `Menunggu Ready: ${unready.map((u) => u.username).join(', ')}`,
        retryable: false,
      };
    }
    const matchSession = buildMatchSessionForParty(party, prepSecondsOverride);
    await updateDoc(
      ref,
      sanitizeForFirestore({
        status: 'in_game',
        matchSession,
        version: (raw.version || 1) + 1,
        updatedAt: Date.now(),
      })
    );
    return { ok: true };
  } catch {
    return { ok: false, message: 'Gagal memulai match Cloud Firestore. Silakan coba lagi.', retryable: true };
  }
}

export async function sendCloudMpInvite(
  party: MpPartyState,
  selfProfile: CloudMpSelfProfile,
  targetPlayerId: string,
  targetName: string
): Promise<{ ok: boolean; message?: string }> {
  if (!auth.currentUser) return { ok: false, message: 'Login akun dulu untuk mengundang teman.' };
  try {
    const invId = `${party.code}_${targetPlayerId}`;
    const now = Date.now();
    await setDoc(
      doc(db, 'lobbyInvites', invId),
      sanitizeForFirestore({
        id: invId,
        lobbyCode: party.code,
        partyId: party.id,
        partyCode: party.code,
        fromUid: selfProfile.playerId,
        fromName: selfProfile.username,
        fromFriendCode: computePlayerFriendCode(selfProfile.playerId),
        toUid: targetPlayerId,
        receiverName: targetName,
        modeId: party.modeId,
        mapId: party.mapId,
        modeLabel: `${getMpGameMode(party.modeId).name} - ${getMpMap(party.mapId).name}`,
        status: 'pending',
        createdAt: now,
        expiresAt: now + 90_000,
      })
    );
    return { ok: true };
  } catch {
    return { ok: false, message: 'Gagal mengirim undangan. Periksa Firestore Rules.' };
  }
}

export async function respondCloudMpInvite(
  invite: MpPartyInvitation,
  action: 'accept' | 'decline',
  profile: CloudMpSelfProfile
): Promise<{ ok: boolean; party?: MpPartyState; message?: string }> {
  if (!auth.currentUser) return { ok: false, message: 'Login akun terlebih dahulu.' };
  try {
    await updateDoc(doc(db, 'lobbyInvites', invite.id), {
      status: action === 'accept' ? 'accepted' : 'declined',
      usedAt: Date.now(),
    });
  } catch {
    // continue join attempt if accepted
  }
  if (action === 'decline') return { ok: true };
  return joinCloudMpPartyByCode(invite.partyCode, profile);
}

export function subscribeCloudMpParty(
  code: string,
  selfPlayerId: string,
  callbacks: {
    onParty: (party: MpPartyState | null) => void;
    onMatchSpawn: (session: MpMatchSession, party: MpPartyState) => void;
    onKicked: () => void;
  }
): () => void {
  if (!code || !auth.currentUser) return () => {};
  let launchedMatchId = '';
  try {
    return onSnapshot(
      doc(db, 'squadLobbies', code),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onParty(null);
          return;
        }
        const raw = snap.data() as FirestoreLobbyDoc;
        if (!raw.mpMembers?.[selfPlayerId]) {
          callbacks.onKicked();
          return;
        }
        const party = docToPartyState(raw);
        callbacks.onParty(party);
        if (
          raw.status === 'in_game' &&
          raw.matchSession &&
          raw.matchSession.id &&
          raw.matchSession.id !== launchedMatchId
        ) {
          launchedMatchId = raw.matchSession.id;
          callbacks.onMatchSpawn(raw.matchSession, party);
        }
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export async function searchCloudMpPlayers(
  queryText: string,
  selfUid: string
): Promise<MpFriendRecord[]> {
  if (!auth.currentUser) return [];
  const raw = queryText.trim();
  const found = new Map<string, MpFriendRecord>();
  try {
    const qAll = raw
      ? query(
          collection(db, 'socialProfiles'),
          where('displayNameLower', '>=', raw.toLowerCase()),
          where('displayNameLower', '<=', `${raw.toLowerCase()}\uf8ff`),
          limit(14)
        )
      : query(collection(db, 'socialProfiles'), limit(14));
    const snap = await getDocs(qAll);
    snap.forEach((d) => {
      const p = d.data() as {
        uid?: string;
        displayName?: string;
        friendCode?: string;
        profession?: string;
        level?: number;
        status?: 'online' | 'in_lobby' | 'in_game' | 'offline';
        lobbyCode?: string | null;
        lastSeenAt?: number;
      };
      if (!p.uid || p.uid === selfUid) return;
      const recent = Date.now() - (p.lastSeenAt || 0) < 150_000;
      const onlineStatus = !recent
        ? 'offline'
        : p.status === 'in_game'
        ? 'in_match'
        : p.status === 'in_lobby'
        ? 'in_lobby'
        : 'online';
      found.set(p.uid, {
        playerId: p.uid,
        username: p.displayName || 'Survivor',
        friendCode: p.friendCode || computePlayerFriendCode(p.uid),
        survivorName: p.displayName || 'Survivor',
        profession: p.profession || 'Survivor',
        avatar: (p.displayName || 'S').slice(0, 2).toUpperCase(),
        level: p.level || 1,
        onlineStatus,
        isFriend: false,
        currentPartyId: p.lobbyCode ? `party_${p.lobbyCode}` : null,
        currentPartyCode: p.lobbyCode || null,
        partyMemberCount: 1,
        partyMaxPlayers: 4,
        partyStatus: onlineStatus === 'in_lobby' ? 'lobby' : onlineStatus === 'in_match' ? 'in_match' : null,
        canJoin: Boolean(p.lobbyCode && onlineStatus === 'in_lobby'),
      });
    });
  } catch {
    // ignore query permission error gracefully
  }
  return Array.from(found.values());
}

export function subscribeCloudMpFriendsAndInvites(
  selfUid: string,
  callbacks: {
    onFriends: (friends: { online: MpFriendRecord[]; offline: MpFriendRecord[] }) => void;
    onInvites: (invites: MpPartyInvitation[]) => void;
  }
): () => void {
  if (!selfUid || !auth.currentUser) return () => {};
  const unsubs: Array<() => void> = [];

  try {
    const qFriends = query(collection(db, 'friendships'), where('members', 'array-contains', selfUid));
    unsubs.push(
      onSnapshot(
        qFriends,
        async (snap) => {
          const online: MpFriendRecord[] = [];
          const offline: MpFriendRecord[] = [];
          const pairs: Array<{ uid: string; fallbackName: string; fallbackCode: string; level: number }> = [];

          snap.forEach((d) => {
            const rec = d.data() as FriendshipRecord;
            const otherUid = (rec.members || []).find((m) => m !== selfUid);
            if (!otherUid) return;
            const prof = rec.profiles?.[otherUid];
            pairs.push({
              uid: otherUid,
              fallbackName: prof?.displayName || 'Survivor',
              fallbackCode: prof?.friendCode || computePlayerFriendCode(otherUid),
              level: prof?.level || 1,
            });
          });

          await Promise.all(
            pairs.map(async (item) => {
              let rec: MpFriendRecord = {
                playerId: item.uid,
                username: item.fallbackName,
                friendCode: item.fallbackCode,
                survivorName: item.fallbackName,
                profession: 'Survivor',
                avatar: item.fallbackName.slice(0, 2).toUpperCase(),
                level: item.level,
                onlineStatus: 'offline',
                isFriend: true,
                currentPartyId: null,
                currentPartyCode: null,
                partyMemberCount: 0,
                partyMaxPlayers: 4,
                partyStatus: null,
                canJoin: false,
              };
              try {
                const pSnap = await getDoc(doc(db, 'socialProfiles', item.uid));
                if (pSnap.exists()) {
                  const p = pSnap.data() as {
                    displayName?: string;
                    friendCode?: string;
                    profession?: string;
                    level?: number;
                    status?: string;
                    lobbyCode?: string | null;
                    lastSeenAt?: number;
                  };
                  const recent = Date.now() - (p.lastSeenAt || 0) < 150_000;
                  const status = !recent
                    ? 'offline'
                    : p.status === 'in_game'
                    ? 'in_match'
                    : p.status === 'in_lobby'
                    ? 'in_lobby'
                    : 'online';
                  rec = {
                    ...rec,
                    username: p.displayName || rec.username,
                    friendCode: p.friendCode || rec.friendCode,
                    profession: p.profession || 'Survivor',
                    level: p.level || rec.level,
                    onlineStatus: status,
                    currentPartyCode: p.lobbyCode || null,
                    currentPartyId: p.lobbyCode ? `party_${p.lobbyCode}` : null,
                    partyStatus: status === 'in_lobby' ? 'lobby' : status === 'in_match' ? 'in_match' : null,
                    canJoin: Boolean(p.lobbyCode && status === 'in_lobby'),
                  };
                }
              } catch {
                // use fallback
              }
              if (rec.onlineStatus === 'offline') offline.push(rec);
              else online.push(rec);
            })
          );
          callbacks.onFriends({ online, offline });
        },
        () => {}
      )
    );

    const qInv = query(
      collection(db, 'lobbyInvites'),
      where('toUid', '==', selfUid),
      where('status', '==', 'pending')
    );
    unsubs.push(
      onSnapshot(
        qInv,
        (snap) => {
          const list: MpPartyInvitation[] = [];
          const now = Date.now();
          snap.forEach((d) => {
            const raw = d.data() as {
              id?: string;
              lobbyCode?: string;
              partyId?: string;
              partyCode?: string;
              fromUid?: string;
              fromName?: string;
              toUid?: string;
              receiverName?: string;
              modeId?: MpGameModeId;
              mapId?: MpMapId;
              status?: MpPartyInvitation['status'];
              createdAt?: number;
              expiresAt?: number;
            };
            const expiresAt = raw.expiresAt || (raw.createdAt || now) + 90_000;
            if (expiresAt < now) return;
            const pCode = raw.partyCode || raw.lobbyCode || 'ROOM';
            list.push({
              id: raw.id || d.id,
              partyId: raw.partyId || `party_${pCode}`,
              partyCode: pCode,
              senderId: raw.fromUid || '',
              senderName: raw.fromName || 'Survivor',
              receiverId: raw.toUid || selfUid,
              receiverName: raw.receiverName || 'Kamu',
              modeId: raw.modeId || 'squad_survival',
              mapId: raw.mapId || 'abandoned_city',
              status: 'pending',
              createdAt: raw.createdAt || now,
              expiresAt,
            });
          });
          callbacks.onInvites(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        () => {}
      )
    );
  } catch {
    // ignore
  }

  return () => {
    for (const u of unsubs) {
      try {
        u();
      } catch {
        // ignore
      }
    }
  };
}

export function createLocalPracticeMpParty(profile: CloudMpSelfProfile): MpPartyState {
  const code = makeRoomCode6();
  const host = makeMember(profile, 0, 'host');
  const modeDef = getMpGameMode('solo_survival');
  const now = Date.now();
  return {
    id: `local_${code}`,
    code,
    hostId: profile.playerId,
    modeId: modeDef.id,
    mapId: 'abandoned_city',
    maxPlayers: modeDef.maxPlayers,
    minPlayers: modeDef.minPlayers,
    isPrivate: false,
    status: 'lobby',
    members: [host],
    version: 1,
    createdAt: now,
    updatedAt: now,
    lastConfigChangeReason: 'Mode Solo Latihan Lokal (login akun online untuk mabar lintas perangkat).',
  };
}

export function updateLocalPracticePartyConfig(
  party: MpPartyState,
  patch: { modeId?: MpGameModeId; mapId?: MpMapId }
): MpPartyState {
  const nextModeId = patch.modeId || party.modeId;
  const nextMapId = patch.mapId || party.mapId;
  const modeDef = getMpGameMode(nextModeId);
  return {
    ...party,
    modeId: nextModeId,
    mapId: nextMapId,
    minPlayers: modeDef.minPlayers,
    maxPlayers: modeDef.maxPlayers,
    version: party.version + 1,
    updatedAt: Date.now(),
    lastConfigChangeReason: `Konfigurasi diubah ke ${modeDef.name} - ${getMpMap(nextMapId).name}.`,
  };
}

export function buildLocalMatchSession(
  party: MpPartyState,
  prepSecondsOverride?: number
): MpMatchSession {
  return buildMatchSessionForParty(party, prepSecondsOverride);
}
