import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CharacterAppearance, PlayerAnimationState, RemotePlayerState } from '../game/types';
import { auth, db } from './firebase';
import { sanitizeForFirestore } from './firebaseSync';

export type PlayerPresenceStatus = 'online' | 'in_lobby' | 'in_game' | 'offline';

export interface SocialUserProfile {
  uid: string;
  friendCode: string;
  displayName: string;
  displayNameLower: string;
  profession: string;
  level: number;
  status: PlayerPresenceStatus;
  lobbyCode?: string | null;
  equippedWeaponCode: string;
  appearance: CharacterAppearance;
  lastSeenAt?: number;
}

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromName: string;
  fromFriendCode: string;
  fromLevel: number;
  toUid: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface FriendshipRecord {
  id: string;
  members: string[];
  profiles: Record<
    string,
    {
      uid: string;
      displayName: string;
      friendCode: string;
      level: number;
      status: PlayerPresenceStatus;
      equippedWeaponCode: string;
      appearance?: CharacterAppearance;
      lastSeenAt: number;
    }
  >;
  updatedAt: number;
}

export interface LobbyInviteRecord {
  id: string;
  lobbyCode: string;
  fromUid: string;
  fromName: string;
  fromFriendCode: string;
  toUid: string;
  modeLabel: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export interface SquadLobbyMember {
  uid: string;
  displayName: string;
  friendCode: string;
  profession: string;
  level: number;
  ready: boolean;
  isHost: boolean;
  equippedWeaponCode: string;
  hasArmor: boolean;
  hasHelmet: boolean;
  hasBackpack: boolean;
  appearance: CharacterAppearance;
  joinedAt: number;
}

export interface SquadLobbyChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  time: string;
}

export interface SquadLobbyState {
  code: string;
  hostUid: string;
  hostName: string;
  status: 'waiting' | 'in_game';
  campaignLevel: number;
  gameMode: 'campaign' | 'survival';
  matchStartNonce: number;
  members: Record<string, SquadLobbyMember>;
  messages: SquadLobbyChatMessage[];
  updatedAt: number;
}

/**
 * Deterministic human-friendly 6-digit player code (e.g. AF-482910) derived from Firebase UID or local ID.
 */
export function computePlayerFriendCode(uid: string): string {
  const clean = String(uid || 'guest').trim();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sixDigits = String((hash >>> 0) % 900000 + 100000);
  return `AF-${sixDigits}`;
}

export function generateSquadLobbyCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export async function publishSocialProfile(params: {
  uid: string;
  displayName: string;
  profession: string;
  level: number;
  status: PlayerPresenceStatus;
  lobbyCode?: string | null;
  equippedWeaponCode: string;
  appearance: CharacterAppearance;
}): Promise<boolean> {
  if (!params.uid || !auth.currentUser || auth.currentUser.uid !== params.uid) return false;
  try {
    const cleanName = params.displayName.trim() || 'Survivor';
    const friendCode = computePlayerFriendCode(params.uid);
    await setDoc(
      doc(db, 'socialProfiles', params.uid),
      sanitizeForFirestore({
        uid: params.uid,
        friendCode,
        displayName: cleanName,
        displayNameLower: cleanName.toLowerCase(),
        profession: params.profession,
        level: Math.max(1, Math.min(50, params.level || 1)),
        status: params.status,
        lobbyCode: params.lobbyCode || null,
        equippedWeaponCode: params.equippedWeaponCode || 'parang_baja',
        appearance: params.appearance,
        lastSeenAt: Date.now(),
        updatedAtServer: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function searchSocialPlayers(
  queryText: string,
  selfUid: string
): Promise<SocialUserProfile[]> {
  const raw = queryText.trim();
  if (!raw || !auth.currentUser) return [];
  const results = new Map<string, SocialUserProfile>();

  try {
    const upper = raw.toUpperCase();
    // 1. Exact AF-XXXXXX friend code lookup
    if (upper.startsWith('AF-') || /^\d{6}$/.test(upper)) {
      const code = upper.startsWith('AF-') ? upper : `AF-${upper}`;
      const qCode = query(collection(db, 'socialProfiles'), where('friendCode', '==', code), limit(8));
      const snap = await getDocs(qCode);
      snap.forEach((d) => {
        const data = d.data() as SocialUserProfile;
        if (data.uid && data.uid !== selfUid) results.set(data.uid, data);
      });
    }

    // 2. Username prefix search (case-insensitive via displayNameLower)
    const lower = raw.toLowerCase();
    const qName = query(
      collection(db, 'socialProfiles'),
      where('displayNameLower', '>=', lower),
      where('displayNameLower', '<=', `${lower}\uf8ff`),
      limit(12)
    );
    const nameSnap = await getDocs(qName);
    nameSnap.forEach((d) => {
      const data = d.data() as SocialUserProfile;
      if (data.uid && data.uid !== selfUid) results.set(data.uid, data);
    });
  } catch {
    // Graceful fallback if Firestore rules for socialProfiles are not yet published
  }

  return Array.from(results.values());
}

export async function sendFriendRequestToPlayer(params: {
  fromUid: string;
  fromName: string;
  fromLevel: number;
  toUid: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!auth.currentUser || auth.currentUser.uid !== params.fromUid) {
    return { ok: false, message: 'Login akun AFTERFALL terlebih dahulu untuk menambah teman.' };
  }
  if (!params.toUid || params.toUid === params.fromUid) {
    return { ok: false, message: 'Tidak bisa menambahkan diri sendiri.' };
  }
  try {
    const reqId = `${params.fromUid}_${params.toUid}`;
    await setDoc(doc(db, 'friendRequests', reqId), {
      id: reqId,
      fromUid: params.fromUid,
      fromName: params.fromName || 'Survivor',
      fromFriendCode: computePlayerFriendCode(params.fromUid),
      fromLevel: params.fromLevel || 1,
      toUid: params.toUid,
      status: 'pending',
      createdAt: Date.now(),
    });
    return { ok: true, message: 'Permintaan pertemanan terkirim!' };
  } catch {
    return { ok: false, message: 'Gagal mengirim permintaan — pastikan Rules Firestore terbaru sudah di-Publish.' };
  }
}

export async function respondToFriendRequest(params: {
  request: FriendRequestRecord;
  accept: boolean;
  selfProfile: {
    uid: string;
    displayName: string;
    level: number;
    equippedWeaponCode: string;
    appearance: CharacterAppearance;
  };
}): Promise<{ ok: boolean; message: string }> {
  if (!auth.currentUser || auth.currentUser.uid !== params.selfProfile.uid) {
    return { ok: false, message: 'Belum login.' };
  }
  try {
    const reqRef = doc(db, 'friendRequests', params.request.id);
    if (!params.accept) {
      await updateDoc(reqRef, { status: 'rejected' });
      return { ok: true, message: 'Permintaan ditolak.' };
    }

    await updateDoc(reqRef, { status: 'accepted' });
    const pair = [params.request.fromUid, params.selfProfile.uid].sort();
    const pairId = `${pair[0]}_${pair[1]}`;
    await setDoc(
      doc(db, 'friendships', pairId),
      sanitizeForFirestore({
        id: pairId,
        members: pair,
        profiles: {
          [params.request.fromUid]: {
            uid: params.request.fromUid,
            displayName: params.request.fromName,
            friendCode: params.request.fromFriendCode,
            level: params.request.fromLevel,
            status: 'online',
            equippedWeaponCode: 'parang_baja',
            lastSeenAt: Date.now(),
          },
          [params.selfProfile.uid]: {
            uid: params.selfProfile.uid,
            displayName: params.selfProfile.displayName,
            friendCode: computePlayerFriendCode(params.selfProfile.uid),
            level: params.selfProfile.level,
            status: 'online',
            equippedWeaponCode: params.selfProfile.equippedWeaponCode,
            appearance: params.selfProfile.appearance,
            lastSeenAt: Date.now(),
          },
        },
        updatedAt: Date.now(),
      }),
      { merge: true }
    );
    return { ok: true, message: `${params.request.fromName} sekarang berteman denganmu!` };
  } catch {
    return { ok: false, message: 'Gagal memproses permintaan pertemanan.' };
  }
}

export async function createOrUpdateSquadLobby(
  hostMember: SquadLobbyMember,
  campaignLevel = 1,
  existingCode?: string
): Promise<SquadLobbyState | null> {
  const code = (existingCode || generateSquadLobbyCode()).toUpperCase();
  const lobby: SquadLobbyState = {
    code,
    hostUid: hostMember.uid,
    hostName: hostMember.displayName,
    status: 'waiting',
    campaignLevel,
    gameMode: 'campaign',
    matchStartNonce: 0,
    members: {
      [hostMember.uid]: { ...hostMember, isHost: true, ready: true },
    },
    messages: [
      {
        id: `sys_${Date.now()}`,
        senderUid: 'system',
        senderName: 'SQUAD',
        text: `Lobby Squad [${code}] dibuat oleh ${hostMember.displayName}. Undang hingga 3 teman!`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
    ],
    updatedAt: Date.now(),
  };

  if (auth.currentUser && auth.currentUser.uid === hostMember.uid) {
    try {
      await setDoc(doc(db, 'squadLobbies', code), sanitizeForFirestore(lobby));
    } catch {
      // Allow local offline lobby preview even if offline
    }
  }
  return lobby;
}

export async function joinSquadLobbyByCode(
  lobbyCode: string,
  member: SquadLobbyMember
): Promise<{ ok: boolean; lobby?: SquadLobbyState; message: string }> {
  const cleanCode = lobbyCode.trim().toUpperCase().slice(0, 4);
  if (cleanCode.length !== 4) return { ok: false, message: 'Kode Squad harus 4 huruf/angka.' };
  if (!auth.currentUser) return { ok: false, message: 'Login dulu untuk gabung Squad teman.' };

  try {
    const ref = doc(db, 'squadLobbies', cleanCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: false, message: `Lobby Squad [${cleanCode}] tidak ditemukan.` };
    const data = snap.data() as SquadLobbyState;
    const memberCount = Object.keys(data.members || {}).length;
    if (memberCount >= 4 && !data.members?.[member.uid]) {
      return { ok: false, message: 'Squad sudah penuh (4/4 pemain).' };
    }
    const nextMembers = {
      ...(data.members || {}),
      [member.uid]: {
        ...member,
        isHost: data.hostUid === member.uid,
        ready: data.hostUid === member.uid,
      },
    };
    const nextMessages = [
      ...(data.messages || []).slice(-20),
      {
        id: `join_${Date.now()}`,
        senderUid: 'system',
        senderName: 'SQUAD',
        text: `${member.displayName} bergabung ke Lobby Squad!`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    await setDoc(
      ref,
      sanitizeForFirestore({
        members: nextMembers,
        messages: nextMessages,
        updatedAt: Date.now(),
      }),
      { merge: true }
    );
    return { ok: true, lobby: { ...data, members: nextMembers, messages: nextMessages }, message: `Berhasil gabung Squad [${cleanCode}]!` };
  } catch {
    return { ok: false, message: 'Gagal terhubung ke Lobby Squad.' };
  }
}

export async function leaveSquadLobby(lobbyCode: string, uid: string, displayName: string): Promise<void> {
  if (!lobbyCode || !auth.currentUser) return;
  try {
    const ref = doc(db, 'squadLobbies', lobbyCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as SquadLobbyState;
    const nextMembers = { ...(data.members || {}) };
    delete nextMembers[uid];
    const remainingIds = Object.keys(nextMembers);
    if (remainingIds.length === 0) {
      await deleteDoc(ref);
      return;
    }
    let nextHostUid = data.hostUid;
    let nextHostName = data.hostName;
    if (data.hostUid === uid) {
      nextHostUid = remainingIds[0];
      nextHostName = nextMembers[nextHostUid].displayName;
      nextMembers[nextHostUid] = { ...nextMembers[nextHostUid], isHost: true, ready: true };
    }
    await setDoc(
      ref,
      sanitizeForFirestore({
        hostUid: nextHostUid,
        hostName: nextHostName,
        members: nextMembers,
        messages: [
          ...(data.messages || []).slice(-20),
          {
            id: `lv_${Date.now()}`,
            senderUid: 'system',
            senderName: 'SQUAD',
            text: `${displayName} keluar dari Lobby.`,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        ],
        updatedAt: Date.now(),
      }),
      { merge: true }
    );
  } catch {
    // ignore
  }
}

export async function setSquadMemberReady(
  lobbyCode: string,
  uid: string,
  ready: boolean
): Promise<void> {
  if (!lobbyCode || !auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'squadLobbies', lobbyCode), {
      [`members.${uid}.ready`]: ready,
      updatedAt: Date.now(),
    });
  } catch {
    // ignore
  }
}

export async function sendSquadChat(
  lobbyCode: string,
  senderUid: string,
  senderName: string,
  text: string
): Promise<void> {
  const clean = text.trim().slice(0, 140);
  if (!clean || !lobbyCode || !auth.currentUser) return;
  try {
    const ref = doc(db, 'squadLobbies', lobbyCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as SquadLobbyState;
    const nextMessages = [
      ...(data.messages || []).slice(-24),
      {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        senderUid,
        senderName,
        text: clean,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    await updateDoc(ref, { messages: nextMessages, updatedAt: Date.now() });
  } catch {
    // ignore
  }
}

export async function sendLobbyInviteToFriend(params: {
  lobbyCode: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  modeLabel: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!auth.currentUser) return { ok: false, message: 'Login dulu untuk mengundang teman.' };
  try {
    const invId = `${params.lobbyCode}_${params.toUid}`;
    await setDoc(doc(db, 'lobbyInvites', invId), {
      id: invId,
      lobbyCode: params.lobbyCode,
      fromUid: params.fromUid,
      fromName: params.fromName,
      fromFriendCode: computePlayerFriendCode(params.fromUid),
      toUid: params.toUid,
      modeLabel: params.modeLabel,
      status: 'pending',
      createdAt: Date.now(),
    });
    return { ok: true, message: 'Undangan Squad terkirim!' };
  } catch {
    return { ok: false, message: 'Gagal mengirim undangan Squad.' };
  }
}

export async function dismissLobbyInvite(inviteId: string, status: 'accepted' | 'declined'): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'lobbyInvites', inviteId), { status });
  } catch {
    // ignore
  }
}

export async function launchSquadLobbyMatch(
  lobbyCode: string,
  gameMode: 'campaign' | 'survival',
  campaignLevel: number
): Promise<void> {
  if (!lobbyCode || !auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'squadLobbies', lobbyCode), {
      status: 'in_game',
      gameMode,
      campaignLevel,
      matchStartNonce: Date.now(),
      updatedAt: Date.now(),
    });
  } catch {
    // ignore
  }
}

export function subscribeSocialRealtime(
  selfUid: string,
  callbacks: {
    onRequests: (reqs: FriendRequestRecord[]) => void;
    onFriends: (friends: SocialUserProfile[]) => void;
    onInvites: (invites: LobbyInviteRecord[]) => void;
  }
): () => void {
  if (!selfUid || !auth.currentUser) return () => {};

  const unsubs: Array<() => void> = [];

  try {
    const qReq = query(
      collection(db, 'friendRequests'),
      where('toUid', '==', selfUid),
      where('status', '==', 'pending')
    );
    unsubs.push(
      onSnapshot(
        qReq,
        (snap) => {
          const list: FriendRequestRecord[] = [];
          snap.forEach((d) => list.push(d.data() as FriendRequestRecord));
          callbacks.onRequests(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        () => {}
      )
    );

    const qFriends = query(collection(db, 'friendships'), where('members', 'array-contains', selfUid));
    unsubs.push(
      onSnapshot(
        qFriends,
        async (snap) => {
          const friendUids: string[] = [];
          const fallbackMap = new Map<string, SocialUserProfile>();
          snap.forEach((d) => {
            const rec = d.data() as FriendshipRecord;
            const otherUid = (rec.members || []).find((m) => m !== selfUid);
            if (!otherUid) return;
            friendUids.push(otherUid);
            const prof = rec.profiles?.[otherUid];
            if (prof) {
              fallbackMap.set(otherUid, {
                uid: otherUid,
                friendCode: prof.friendCode || computePlayerFriendCode(otherUid),
                displayName: prof.displayName || 'Survivor',
                displayNameLower: (prof.displayName || 'survivor').toLowerCase(),
                profession: 'Mekanik Bengkel',
                level: prof.level || 1,
                status: prof.status || 'offline',
                equippedWeaponCode: prof.equippedWeaponCode || 'parang_baja',
                appearance: prof.appearance || {
                  gender: 'Pria',
                  skinColor: '#d99b66',
                  hairStyle: 'Cepak Taktis',
                  hairColor: '#111111',
                  shirtColor: '#8c2d23',
                  pantsColor: '#252d36',
                  shoesColor: '#18181b',
                  accessory: 'Tanpa Aksesori',
                },
                lastSeenAt: prof.lastSeenAt || 0,
              });
            }
          });

          // Hydrate live presence from socialProfiles
          const hydrated: SocialUserProfile[] = [];
          await Promise.all(
            friendUids.map(async (fUid) => {
              try {
                const pSnap = await getDoc(doc(db, 'socialProfiles', fUid));
                if (pSnap.exists()) {
                  const live = pSnap.data() as SocialUserProfile;
                  const recent = Date.now() - (live.lastSeenAt || 0) < 120_000;
                  hydrated.push({
                    ...live,
                    status: recent ? live.status || 'online' : 'offline',
                  });
                  return;
                }
              } catch {
                // use fallback
              }
              const fb = fallbackMap.get(fUid);
              if (fb) hydrated.push(fb);
            })
          );
          callbacks.onFriends(
            hydrated.sort((a, b) => (a.status === 'offline' ? 1 : 0) - (b.status === 'offline' ? 1 : 0))
          );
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
          const list: LobbyInviteRecord[] = [];
          const cutoff = Date.now() - 5 * 60_000;
          snap.forEach((d) => {
            const inv = d.data() as LobbyInviteRecord;
            if ((inv.createdAt || 0) >= cutoff) list.push(inv);
          });
          callbacks.onInvites(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        () => {}
      )
    );
  } catch {
    // ignore listener error
  }

  return () => {
    for (const u of unsubs) {
      try {
        u();
      } catch {}
    }
  };
}

export function subscribeSquadLobbyRealtime(
  lobbyCode: string,
  onUpdate: (lobby: SquadLobbyState | null) => void
): () => void {
  if (!lobbyCode || !auth.currentUser) return () => {};
  try {
    return onSnapshot(
      doc(db, 'squadLobbies', lobbyCode),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        onUpdate(snap.data() as SquadLobbyState);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

// ============================================================================
// FIRESTORE REAL-TIME IN-GAME SQUAD POSITION SYNC (Works 100% on Vercel!)
// ============================================================================
let lastPosPushAt = 0;

export function publishSquadInGamePosition(
  lobbyCode: string,
  uid: string,
  payload: {
    username: string;
    x: number;
    z: number;
    rotation: number;
    animState: PlayerAnimationState;
    health: number;
    equippedItemCode: string;
    shirtColor: string;
  }
): void {
  if (!lobbyCode || !uid || !auth.currentUser) return;
  const now = Date.now();
  if (now - lastPosPushAt < 180) return; // ~5.5Hz lightweight sync for smooth client interpolation
  lastPosPushAt = now;
  void setDoc(
    doc(db, 'squadLobbies', lobbyCode, 'positions', uid),
    {
      id: uid,
      username: payload.username,
      x: Math.round(payload.x * 100) / 100,
      z: Math.round(payload.z * 100) / 100,
      rotation: Math.round(payload.rotation * 100) / 100,
      animState: payload.animState,
      health: Math.round(payload.health),
      equippedItemCode: payload.equippedItemCode,
      shirtColor: payload.shirtColor,
      updatedAt: now,
    },
    { merge: true }
  ).catch(() => {});
}

export function subscribeSquadInGamePositions(
  lobbyCode: string,
  selfUid: string,
  onRemoteUpdate: (remotes: Record<string, RemotePlayerState>) => void
): () => void {
  if (!lobbyCode || !selfUid || !auth.currentUser) return () => {};
  try {
    return onSnapshot(
      collection(db, 'squadLobbies', lobbyCode, 'positions'),
      (snap) => {
        const remotes: Record<string, RemotePlayerState> = {};
        const cutoff = Date.now() - 20_000;
        snap.forEach((d) => {
          const p = d.data() as RemotePlayerState & { updatedAt?: number };
          if (!p.id || p.id === selfUid) return;
          if ((p.updatedAt || 0) < cutoff) return;
          remotes[p.id] = {
            id: p.id,
            username: p.username || 'Squadmate',
            x: Number(p.x) || 0,
            z: Number(p.z) || 0,
            rotation: Number(p.rotation) || 0,
            animState: p.animState || 'Idle',
            health: Number(p.health) || 100,
            equippedItemCode: p.equippedItemCode || 'parang_baja',
            shirtColor: p.shirtColor || '#1d4ed8',
          };
        });
        onRemoteUpdate(remotes);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}
