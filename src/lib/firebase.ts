import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

// Allow overriding Firebase project via Vite .env variables while keeping
// firebase-applet-config.json as seamless zero-config default.
// On custom production domain (afterfall.my.id), automatically route Firebase Auth
// through afterfall.my.id (proxied via /__/auth/*) so Google Sign-In shows "afterfall.my.id"
// instead of "afterfall-id.firebaseapp.com".
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

const CUSTOM_AUTH_HOSTS = new Set(['afterfall.my.id', 'www.afterfall.my.id']);
const runtimeHostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
const resolvedAuthDomain =
  env.VITE_FIREBASE_AUTH_DOMAIN ||
  (CUSTOM_AUTH_HOSTS.has(runtimeHostname) ? 'afterfall.my.id' : appletConfig.authDomain);

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: resolvedAuthDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || appletConfig.appId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || appletConfig.measurementId || undefined,
};

export const firestoreDatabaseId =
  env.VITE_FIREBASE_DATABASE_ID ||
  (appletConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  '(default)';

export const firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp, firestoreDatabaseId);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });
export const googleProvider = googleAuthProvider;
