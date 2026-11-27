import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { LeaderboardEntry } from '../game/types';
import { auth, db, googleProvider } from './firebase';

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'local_fallback';

export interface FirebaseAuthResult {
  ok: boolean;
  fallbackToLocal?: boolean;
  redirected?: boolean;
  error?: string;
  user?: {
    uid: string;
    email: string;
    displayName: string;
    role: string;
    provider: 'firebase_email' | 'firebase_google';
  };
}

export interface CloudSaveResult {
  ok: boolean;
  mode: 'firestore' | 'local';
  reason?: string;
}

/**
 * Recursively strips `undefined` values & converts Sets so Firestore setDoc never rejects payloads.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) return null as unknown as T;
  if (value instanceof Set) {
    return Array.from(value).map((v) => sanitizeForFirestore(v)) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function') continue;
      out[k] = sanitizeForFirestore(v);
    }
    return out as T;
  }
  return value;
}

function classifyFirebaseAuthError(err: unknown): { message: string; fallbackToLocal: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return { message: 'Email sudah terdaftar di Firebase. Silakan gunakan tab Login.', fallbackToLocal: false };
    case 'auth/invalid-email':
      return { message: 'Format email tidak valid.', fallbackToLocal: false };
    case 'auth/weak-password':
      return { message: 'Password terlalu lemah (minimal 6 karakter).', fallbackToLocal: false };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
      return { message: 'Email atau password tidak sesuai.', fallbackToLocal: false };
    case 'auth/too-many-requests':
      return { message: 'Terlalu banyak percobaan login. Tunggu sebentar lalu coba lagi.', fallbackToLocal: false };
    case 'auth/popup-closed-by-user':
      return { message: 'Popup Google Sign-In ditutup sebelum selesai.', fallbackToLocal: false };
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
    case 'auth/unauthorized-domain':
    case 'auth/network-request-failed':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    default:
      return {
        message: code || 'Firebase Auth belum aktif di Console; menggunakan mode lokal sementara.',
        fallbackToLocal: true,
      };
  }
}

export function withFirestoreTimeout<T>(promise: Promise<T>, timeoutMs = 5000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Firestore timeout — pastikan database (default) sudah aktif')), timeoutMs)
    ),
  ]);
}

export async function registerWithFirebaseEmail(
  email: string,
  password: string,
  username: string
): Promise<FirebaseAuthResult> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    if (username.trim()) {
      await updateProfile(fbUser, { displayName: username.trim() }).catch(() => {});
    }

    // Create initial user profile in Cloud Firestore asynchronously so Login/Register NEVER hangs
    void setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: username.trim() || fbUser.email?.split('@')[0] || 'Survivor',
        role: 'survivor',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});

    return {
      ok: true,
      user: {
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: username.trim() || fbUser.displayName || 'Survivor',
        role: 'survivor',
        provider: 'firebase_email',
      },
    };
  } catch (err) {
    const { message, fallbackToLocal } = classifyFirebaseAuthError(err);
    return { ok: false, error: message, fallbackToLocal };
  }
}

export async function loginWithFirebaseEmail(
  email: string,
  password: string
): Promise<FirebaseAuthResult> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    void setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: fbUser.displayName || email.split('@')[0] || 'Survivor',
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});

    return {
      ok: true,
      user: {
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: fbUser.displayName || email.split('@')[0] || 'Survivor',
        role: (fbUser.email || '').includes('admin') ? 'super_admin' : 'survivor',
        provider: 'firebase_email',
      },
    };
  } catch (err) {
    const { message, fallbackToLocal } = classifyFirebaseAuthError(err);
    return { ok: false, error: message, fallbackToLocal };
  }
}

function isMobileOrInAppBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  return coarse || /Android|iPhone|iPad|iPod|Mobile|WebView|FBAN|FBAV|Instagram|Line/i.test(ua);
}

export async function completeFirebaseRedirectSignIn(): Promise<FirebaseAuthResult | null> {
  try {
    const cred = await getRedirectResult(auth);
    if (!cred?.user) return null;
    const fbUser = cred.user;
    void setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || 'Survivor',
        photoURL: fbUser.photoURL || null,
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
    return {
      ok: true,
      user: {
        uid: fbUser.uid,
        email: fbUser.email || 'survivor@afterfall.my.id',
        displayName: fbUser.displayName || 'Survivor',
        role: (fbUser.email || '').includes('admin') ? 'super_admin' : 'survivor',
        provider: 'firebase_google',
      },
    };
  } catch (err) {
    const { message, fallbackToLocal } = classifyFirebaseAuthError(err);
    return { ok: false, error: message, fallbackToLocal };
  }
}

export async function loginWithFirebaseGoogle(): Promise<FirebaseAuthResult> {
  // On mobile/touch/in-app browsers, signInWithRedirect is far more reliable than popup
  // (avoids browser popup blockers & cross-origin popup teardown!)
  if (isMobileOrInAppBrowser()) {
    try {
      await signInWithRedirect(auth, googleProvider);
      return { ok: true, redirected: true };
    } catch (err) {
      const { message, fallbackToLocal } = classifyFirebaseAuthError(err);
      return { ok: false, error: message, fallbackToLocal };
    }
  }

  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const fbUser = cred.user;
    void setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || 'Survivor',
        photoURL: fbUser.photoURL || null,
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});

    return {
      ok: true,
      user: {
        uid: fbUser.uid,
        email: fbUser.email || 'survivor@afterfall.my.id',
        displayName: fbUser.displayName || 'Survivor',
        role: (fbUser.email || '').includes('admin') ? 'super_admin' : 'survivor',
        provider: 'firebase_google',
      },
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    // Automatic graceful fallback to Redirect whenever popup is blocked/interrupted by COOP or browser rules
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { ok: true, redirected: true };
      } catch (redirErr) {
        const { message, fallbackToLocal } = classifyFirebaseAuthError(redirErr);
        return { ok: false, error: message, fallbackToLocal };
      }
    }
    const { message, fallbackToLocal } = classifyFirebaseAuthError(err);
    return { ok: false, error: message, fallbackToLocal };
  }
}

export async function logoutFromFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore if already signed out
  }
}

export async function getFirebaseIdToken(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

/**
 * Saves the complete AFTERFALL game state (character, customization, inventory,
 * base markas, quests, NPCs, vehicles, custom HUD, camera/auto-aim settings)
 * into Cloud Firestore under `users/{uid}/saves/main` + profile summary `users/{uid}`.
 */
export async function savePlayerCloudSnapshot(params: {
  uid: string;
  email: string;
  displayName: string;
  snapshot: Record<string, unknown>;
}): Promise<CloudSaveResult> {
  if (!params.uid || !auth.currentUser || auth.currentUser.uid !== params.uid) {
    return { ok: false, mode: 'local', reason: 'Not signed in with Firebase Auth' };
  }
  try {
    const cleanSnapshot = sanitizeForFirestore(params.snapshot);
    const saveRef = doc(db, 'users', params.uid, 'saves', 'main');
    const profileRef = doc(db, 'users', params.uid);

    await withFirestoreTimeout(
      Promise.all([
        setDoc(
          saveRef,
          {
            ...cleanSnapshot,
            uid: params.uid,
            email: params.email,
            savedAtServer: serverTimestamp(),
          },
          { merge: true }
        ),
        setDoc(
          profileRef,
          {
            uid: params.uid,
            email: params.email,
            displayName: params.displayName,
            characterName: cleanSnapshot.characterName || params.displayName,
            profession: cleanSnapshot.profession || 'Mekanik Bengkel',
            difficulty: cleanSnapshot.difficulty || 'Normal',
            dayCount: cleanSnapshot.dayCount || 1,
            zombieKills: cleanSnapshot.zombieKills || 0,
            updatedAt: cleanSnapshot.updatedAt || Date.now(),
            lastActiveAt: serverTimestamp(),
          },
          { merge: true }
        ),
      ]),
      5000
    );

    return { ok: true, mode: 'firestore' };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Firestore write error';
    return { ok: false, mode: 'local', reason };
  }
}

/**
 * Loads the player's Cloud Firestore save snapshot (`users/{uid}/saves/main`).
 */
export async function loadPlayerCloudSnapshot(
  uid: string
): Promise<{ found: boolean; snapshot: Record<string, unknown> | null; error?: string }> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return { found: false, snapshot: null };
  }
  try {
    const snap = await withFirestoreTimeout(getDoc(doc(db, 'users', uid, 'saves', 'main')), 5000);
    if (!snap.exists()) {
      return { found: false, snapshot: null };
    }
    return { found: true, snapshot: snap.data() as Record<string, unknown> };
  } catch (err) {
    return {
      found: false,
      snapshot: null,
      error: err instanceof Error ? err.message : 'Firestore read error',
    };
  }
}

/**
 * Persists a Co-op Room's Shared Base Locker to Firestore (`coopRooms/{roomCode}`)
 * so squad items persist across sessions and server restarts.
 */
export async function saveCoopSharedStorageToCloud(
  roomCode: string,
  sharedStorage: { maxWeightKg: number; items: unknown[] },
  updatedBy: string
): Promise<boolean> {
  if (!roomCode || !auth.currentUser) return false;
  try {
    const cleanCode = roomCode.trim().toUpperCase();
    await setDoc(
      doc(db, 'coopRooms', cleanCode),
      {
        roomCode: cleanCode,
        sharedStorage: sanitizeForFirestore(sharedStorage),
        updatedBy,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function loadCoopSharedStorageFromCloud(
  roomCode: string
): Promise<{ maxWeightKg: number; items: unknown[] } | null> {
  if (!roomCode || !auth.currentUser) return null;
  try {
    const cleanCode = roomCode.trim().toUpperCase();
    const snap = await getDoc(doc(db, 'coopRooms', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data() as { sharedStorage?: { maxWeightKg?: number; items?: unknown[] } };
    if (data.sharedStorage && Array.isArray(data.sharedStorage.items)) {
      return {
        maxWeightKg: data.sharedStorage.maxWeightKg || 200,
        items: data.sharedStorage.items,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export interface CloudCoopRoomSummary {
  id: string;
  code: string;
  name: string;
  hostName: string;
  isPrivate: boolean;
  password?: string;
  region: string;
  mode: string;
  difficulty: string;
  status: string;
  currentPlayers: number;
  maxPlayers: number;
}

export async function saveCoopRoomToCloud(room: CloudCoopRoomSummary): Promise<boolean> {
  if (!room.code || !auth.currentUser) return false;
  try {
    const cleanCode = room.code.trim().toUpperCase();
    await setDoc(
      doc(db, 'coopRooms', cleanCode),
      sanitizeForFirestore({
        ...room,
        code: cleanCode,
        hostUid: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function listCoopRoomsFromCloud(): Promise<CloudCoopRoomSummary[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(collection(db, 'coopRooms'), limit(24));
    const snap = await getDocs(q);
    const rooms: CloudCoopRoomSummary[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<CloudCoopRoomSummary>;
      if (d.code && d.name) {
        rooms.push({
          id: d.id || `cloud_${d.code}`,
          code: String(d.code).toUpperCase(),
          name: String(d.name),
          hostName: String(d.hostName || 'Host'),
          isPrivate: Boolean(d.isPrivate),
          region: String(d.region || 'Indonesia'),
          mode: String(d.mode || (d.isPrivate ? 'Private Room' : 'Public Co-op')),
          difficulty: String(d.difficulty || 'Normal'),
          status: 'online',
          currentPlayers: Number(d.currentPlayers || 0),
          maxPlayers: Number(d.maxPlayers || 8),
        });
      }
    });
    return rooms;
  } catch {
    return [];
  }
}

export async function findCoopRoomInCloud(
  roomCode: string,
  password = ''
): Promise<{ ok: boolean; room?: CloudCoopRoomSummary; error?: string }> {
  if (!auth.currentUser) return { ok: false, error: 'Login terlebih dahulu untuk bergabung ke room.' };
  try {
    const cleanCode = roomCode.trim().toUpperCase();
    const snap = await getDoc(doc(db, 'coopRooms', cleanCode));
    if (!snap.exists()) return { ok: false, error: 'Room dengan kode tersebut tidak ditemukan.' };
    const d = snap.data() as Partial<CloudCoopRoomSummary>;
    if (d.isPrivate && d.password && d.password !== password.trim()) {
      return { ok: false, error: 'Password Private Room tidak sesuai.' };
    }
    return {
      ok: true,
      room: {
        id: d.id || `cloud_${cleanCode}`,
        code: cleanCode,
        name: String(d.name || `Room ${cleanCode}`),
        hostName: String(d.hostName || 'Host'),
        isPrivate: Boolean(d.isPrivate),
        region: String(d.region || 'Indonesia'),
        mode: String(d.mode || (d.isPrivate ? 'Private Room' : 'Public Co-op')),
        difficulty: String(d.difficulty || 'Normal'),
        status: 'online',
        currentPlayers: Number(d.currentPlayers || 0),
        maxPlayers: Number(d.maxPlayers || 8),
      },
    };
  } catch {
    return { ok: false, error: 'Gagal mencari room di Cloud.' };
  }
}

export async function submitGlobalLeaderboardScore(entry: LeaderboardEntry): Promise<boolean> {
  if (!entry.uid || !auth.currentUser || auth.currentUser.uid !== entry.uid) {
    return false;
  }
  try {
    await setDoc(
      doc(db, 'leaderboards', entry.uid),
      sanitizeForFirestore({
        ...entry,
        updatedAt: Date.now(),
        updatedAtServer: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function fetchGlobalLeaderboardFromCloud(
  sortField: 'survivorLevel' | 'zombieKills' | 'survivalDays' | 'stageClearedLevel' = 'survivorLevel',
  maxRows = 25
): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboards'),
      orderBy(sortField, 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    const rows: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<LeaderboardEntry>;
      if (d.displayName) {
        rows.push({
          uid: String(d.uid || docSnap.id),
          displayName: String(d.displayName),
          profession: String(d.profession || 'Survivor'),
          survivorLevel: Number(d.survivorLevel || 1),
          zombieKills: Number(d.zombieKills || 0),
          bossesDefeated: Number(d.bossesDefeated || 0),
          survivalDays: Number(d.survivalDays || 1),
          stageClearedLevel: Number(d.stageClearedLevel || 0),
          evacuated: Boolean(d.evacuated),
          updatedAt: Number(d.updatedAt || Date.now()),
        });
      }
    });
    return rows;
  } catch {
    return [];
  }
}
