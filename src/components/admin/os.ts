// DTS OS (its own Firebase project, dts-manager) read straight from /admin, with the person's own OS sign-in.
// Read only: nothing in this file may write to the OS. Its database rules decide what the person sees.
import { firebaseConfig, useEmulator } from '../../lib/firebase'
import { buildTrack, periodStart, type Person, type Track } from './osTrack'

// The OS website's public web config (not a secret: the sign-in and the OS rules guard the data).
const OS = {
  apiKey: 'AIzaSyDJcuVz64r8STeCmY-SqhFlv1nKvbjGmC8',
  authDomain: 'dts-manager.firebaseapp.com',
  projectId: 'dts-manager',
  appId: '1:569171106682:web:326467f9b90e953b2e14c3',
}

async function connect() {
  const [{ initializeApp }, a, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')])
  const app = initializeApp(useEmulator ? (firebaseConfig as Record<string, string>) : OS, 'dts-os') // its own name = its own sign-in, apart from the portfolio's
  const auth = a.getAuth(app)
  const db = fs.getFirestore(app)
  if (useEmulator) {
    a.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    fs.connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  return { a, auth, fs, db }
}
let conn: ReturnType<typeof connect> | null = null
const os = () =>
  (conn ??= connect().catch((e) => {
    conn = null
    throw e
  }))

/** The OS account signed in on this device, or null. */
export async function osUser(): Promise<string | null> {
  const { auth } = await os()
  await auth.authStateReady()
  return auth.currentUser?.email ?? null
}
export async function osSignIn(email: string, password: string) {
  const { a, auth } = await os()
  await a.signInWithEmailAndPassword(auth, email.trim(), password)
}
export async function osSignOut() {
  kept.clear()
  people = null
  const { a, auth } = await os()
  await a.signOut(auth)
}

export interface Loaded {
  track: Track
  people: Record<string, Person>
  at: number
}
const kept = new Map<number, Loaded>() // the OS has a daily read limit: switching periods must not read everything again
let people: Record<string, Person> | null = null
const FRESH = 5 * 60_000

const coming = new Map<number, Promise<Loaded>>() // asked twice at the same moment = read once

export async function loadTrack(days: number, again = false): Promise<Loaded> {
  const had = kept.get(days)
  if (had && !again && Date.now() - had.at < FRESH) return had
  const p = coming.get(days) ?? read(days).finally(() => coming.delete(days))
  coming.set(days, p)
  return p
}

async function read(days: number): Promise<Loaded> {
  const { fs, db } = await os()
  const since = periodStart(days)
  const from = fs.Timestamp.fromMillis(since)
  const list = async (name: string, field: string) => (await fs.getDocs(fs.query(fs.collection(db, name), fs.where(field, '>=', from)))).docs.map((d) => ({ ...d.data(), id: d.id }) as Record<string, unknown> & { id: string })
  const [orders, jobs, team] = await Promise.all([
    list('orders', 'createdAt'),
    list('work_assignments', 'assignedAt'),
    people ?? fs.getDocs(fs.collection(db, 'users')).then((s) => Object.fromEntries(s.docs.map((d) => [d.id, { name: String(d.get('name') ?? ''), phone: String(d.get('phone') ?? '') }]))),
  ])
  people = team
  // A sale can be tied to a job that was given before the sale was written down: fetch those few by id.
  const have = new Set(jobs.map((j) => j.id))
  const tied = new Set(jobs.map((j) => j.orderId))
  const missing = orders.filter((o) => typeof o.workAssignmentId === 'string' && o.workAssignmentId && !have.has(o.workAssignmentId) && !tied.has(o.id)).slice(0, 60)
  const older = await Promise.all(missing.map((o) => fs.getDoc(fs.doc(db, 'work_assignments', o.workAssignmentId as string))))
  older.forEach((d) => d.exists() && jobs.push({ ...d.data(), id: d.id }))
  const out = { track: buildTrack(orders, jobs, team, since), people: team, at: Date.now() }
  kept.set(days, out)
  return out
}
