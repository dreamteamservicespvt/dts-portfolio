// Firebase is optional: everything works from bundled data.json when env vars are missing.
import type { FirebaseApp } from 'firebase/app'

const env = import.meta.env
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
}
export const useEmulator = env.VITE_USE_EMULATOR === '1'
export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
export const adminEmails = String(env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

let appPromise: Promise<FirebaseApp> | null = null
let emulatorsWired = false

export async function getApp(): Promise<FirebaseApp> {
  if (!firebaseEnabled) throw new Error('Firebase not configured')
  if (!appPromise) {
    appPromise = import('firebase/app').then(({ initializeApp, getApps }) => getApps()[0] ?? initializeApp(firebaseConfig as Record<string, string>))
  }
  return appPromise
}

export async function getDb() {
  const app = await getApp()
  // Lite = plain requests, no open connection: with the full SDK a save with Telugu text never finished in WebKit (29 Dec)
  const fs = await import('firebase/firestore/lite')
  const db = fs.getFirestore(app)
  if (useEmulator && !emulatorsWired) {
    emulatorsWired = true
    try { fs.connectFirestoreEmulator(db, '127.0.0.1', 8080) } catch { /* already connected */ }
    const a = await import('firebase/auth')
    try { a.connectAuthEmulator(a.getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true }) } catch { /* noop */ }
  }
  return { db, fs }
}

export async function getAuthMod() {
  await getDb() // ensures emulator wiring happens first
  const app = await getApp()
  const a = await import('firebase/auth')
  return { auth: a.getAuth(app), a }
}

export const COLLECTIONS = [
  'services',
  'adPackages',
  'adSamples',
  'websites',
  'software',
  'socialPackages',
  'clients',
  'designItems',
  'combos',
] as const
export type CollectionName = (typeof COLLECTIONS)[number]
/** Every portfolio collection is prefixed pf_ (the dts-review project also holds other tools' collections). */
export const PREFIX = 'pf_'
export const col = (name: CollectionName | 'settings') => `${PREFIX}${name}`
