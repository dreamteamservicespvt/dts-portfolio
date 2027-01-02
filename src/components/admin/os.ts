// DTS OS (its own Firebase project, dts-manager) read straight from /admin, with the person's own OS sign-in.
// Read only: nothing in this file may write to the OS. Its database rules decide what the person sees.
import { firebaseConfig, useEmulator } from '../../lib/firebase'
import { buildTrack, periodOf, type PeriodKey, type Person, type Track } from './osTrack'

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
  // Another ID, or a sign-out in another tab: what the last one could see is gone.
  let uid: string | null | undefined
  a.onAuthStateChanged(auth, (u) => {
    if (uid !== undefined && uid !== (u?.uid ?? null)) store = empty()
    uid = u?.uid ?? null
  })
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
  store = empty()
  const { a, auth } = await os()
  await a.signOut(auth)
  store = empty() // also what was asked while signing out
}

export interface Loaded {
  track: Track
  people: Record<string, Person>
  at: number
}
// Everything remembered belongs to ONE OS sign-in. A new sign-in gets a new store, and a read still on its way writes only into the old one.
function empty() {
  return {
    kept: new Map<PeriodKey, Loaded>(), // the OS has a daily read limit: switching periods must not read everything again
    coming: new Map<PeriodKey, Promise<Loaded>>(), // asked twice at the same moment = read once
    people: null as Record<string, Person> | null,
  }
}
let store = empty()
const FRESH = 5 * 60_000

export async function loadTrack(key: PeriodKey, again = false): Promise<Loaded> {
  const mine = store
  const had = mine.kept.get(key)
  if (had && !again && Date.now() - had.at < FRESH) return had
  const p = mine.coming.get(key) ?? read(key, mine).finally(() => mine.coming.delete(key))
  mine.coming.set(key, p)
  return p
}

async function read(key: PeriodKey, mine: typeof store): Promise<Loaded> {
  const { fs, db, auth } = await os()
  const me = auth.currentUser?.uid ?? ''
  const period = periodOf(key)
  const from = Date.parse(`${period.from}T00:00:00+05:30`)
  const until = Date.parse(`${period.to}T00:00:00+05:30`) + 86_400_000
  type Doc = Record<string, unknown> & { id: string }
  const list = async (name: string, ...where: [string, '>=' | '<' | '==', unknown][]): Promise<Doc[]> =>
    (await fs.getDocs(fs.query(fs.collection(db, name), ...where.map(([f, op, v]) => fs.where(f, op, v))))).docs.map((d) => ({ ...d.data(), id: d.id }))
  const [orders, jobs, waiting, team] = await Promise.all([
    list('orders', ['createdAt', '>=', fs.Timestamp.fromMillis(from)], ['createdAt', '<', fs.Timestamp.fromMillis(until)]),
    list('work_assignments', ['date', '>=', period.from]), // the OS counts a job on this day
    list('orders', ['status', '==', 'unassigned']),
    mine.people ??
      list('users').then((all) =>
        Object.fromEntries(all.map((u) => [u.id, { name: String(u.name ?? ''), phone: String(u.phone ?? ''), role: String(u.role ?? ''), createdBy: String(u.createdBy ?? ''), active: u.isActive !== false, outside: !!u.externalCreator } satisfies Person])),
      ),
  ])
  mine.people = team
  // A sale can be tied to a job that was given before the sale was written down: fetch those few by id.
  const have = new Set(jobs.map((j) => j.id))
  const tied = new Set(jobs.map((j) => j.orderId))
  const missing = orders.filter((o) => typeof o.workAssignmentId === 'string' && o.workAssignmentId && !have.has(o.workAssignmentId) && !tied.has(o.id)).slice(0, 60)
  const older = await Promise.all(missing.map((o) => fs.getDoc(fs.doc(db, 'work_assignments', o.workAssignmentId as string))))
  older.forEach((d) => d.exists() && jobs.push({ ...d.data(), id: d.id }))
  const out = { track: buildTrack(orders, jobs, waiting, team, { uid: me, role: team[me]?.role ?? '' }, period), people: team, at: Date.now() }
  mine.kept.set(key, out)
  return out
}
