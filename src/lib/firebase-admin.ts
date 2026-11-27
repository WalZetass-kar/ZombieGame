import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

if (!getApps().length) {
  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountRaw) {
    try {
      const parsed = JSON.parse(serviceAccountRaw);
      initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || firebaseConfig.projectId,
      });
    } catch {
      initializeApp({ projectId: firebaseConfig.projectId });
    }
  } else {
    initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId,
    });
  }
}

export const adminAuth = getAuth();

let cachedAdminDb: Firestore | null = null;
export function getAdminFirestore(): Firestore | null {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return null;
  }
  if (!cachedAdminDb) {
    try {
      const dbId =
        process.env.FIREBASE_DATABASE_ID ||
        (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
        '(default)';
      cachedAdminDb = getFirestore(dbId);
    } catch {
      return null;
    }
  }
  return cachedAdminDb;
}
