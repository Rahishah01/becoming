import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const env = import.meta.env;
export const firebaseConfigured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);
export const useStorageBucket = env.VITE_FIREBASE_PHOTO_STORAGE === 'storage' && Boolean(env.VITE_FIREBASE_STORAGE_BUCKET);
// The placeholder app is never contacted: AuthProvider disables sign-in until configured.
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'not-configured',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'not-configured.invalid',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'becoming-preview',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
  appId: env.VITE_FIREBASE_APP_ID || '1:0:web:preview',
});
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const db = env.VITE_FIREBASE_DATABASE_ID && env.VITE_FIREBASE_DATABASE_ID !== '(default)'
  ? getFirestore(app, env.VITE_FIREBASE_DATABASE_ID) : getFirestore(app);
export const storage = getStorage(app);
export enum OperationType { CREATE='create', UPDATE='update', DELETE='delete', LIST='list', GET='get', WRITE='write' }
export function handleFirestoreError(error: unknown, operation: OperationType, _path: string | null): never {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'unknown';
  console.error('Cloud operation failed:', operation, code);
  throw error instanceof Error ? error : new Error('Cloud operation failed.');
}
