// DTS OS (its own Firebase project, dts-manager) read straight from /admin, with the person's own OS sign-in.
// Only reads, except `notify`: one notification to one person, sent the way the OS sends its own. The OS database rules decide what is allowed.
import { firebaseConfig, useEmulator } from '../../lib/firebase'
import { buildTrack, istDay, monthOf, type Person, type Track } from './osTrack'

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

/**
 * A DTS OS notification: the bell in the app, then the push to the person's phones. Returns how many devices got the push.
 * One reminder a day per person is one row in the bell. `to` = null sends a test to the signed-in person.
 */
export async function notify(to: string | null, n: { title: string; message: string }): Promise<number> {
  const { auth, fs, db } = await os()
  const me = auth.currentUser
  if (!me) throw new Error('signed out')
  const userId = to ?? me.uid
  const row = { userId, type: 'drive_upload', ...n, link: to ? '/tech/my-work' : '/' }
  const id = (to ? `drive_remind_${to}_${istDay(Date.now())}_admin` : `drive_remind_test_${me.uid}`).replace(/[^A-Za-z0-9_-]/g, '_')
  await fs.setDoc(fs.doc(db, 'notifications', id), { ...row, read: false, createdAt: fs.serverTimestamp() })
  try {
    // /os-push = the OS's own api/send-notification, through our address (vercel.json, vite.config.ts)
    const r = await fetch('/os-push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await me.getIdToken()}` }, body: JSON.stringify(row) })
    return r.ok ? Number(((await r.json()) as { sent?: number }).sent) || 0 : 0
  } catch {
    return 0 // the bell has it either way
  }
}

export interface Loaded {
  track: Track
  people: Record<string, Person>
  at: number
}
// Everything remembered belongs to ONE OS sign-in. A new sign-in gets a new store, and a read still on its way writes only into the old one.
function empty() {
  return {
    kept: new Map<string, Loaded>(), // the OS has a daily read limit: switching months must not read everything again
    coming: new Map<string, Promise<Loaded>>(), // asked twice at the same moment = read once
    people: null as Record<string, Person> | null,
  }
}
let store = empty()
const FRESH = 5 * 60_000

/** One calendar month ('2026-12'), read again when it is older than 5 minutes. A single day is cut out of it without another read. */
export async function loadTrack(month: string, again = false): Promise<Loaded> {
  const mine = store
  const had = mine.kept.get(month)
  if (had && !again && Date.now() - had.at < FRESH) return had
  const p = mine.coming.get(month) ?? read(month, mine).finally(() => mine.coming.delete(month))
  mine.coming.set(month, p)
  return p
}

async function read(month: string, mine: typeof store): Promise<Loaded> {
  const { fs, db, auth } = await os()
  const me = auth.currentUser?.uid ?? ''
  const period = monthOf(month)
  const from = Date.parse(`${period.from}T00:00:00+05:30`)
  const until = Date.parse(`${period.to}T00:00:00+05:30`) + 86_400_000
  type Doc = Record<string, unknown> & { id: string }
  const list = async (name: string, ...where: [string, '>=' | '<' | '<=' | 'in', unknown][]): Promise<Doc[]> =>
    (await fs.getDocs(fs.query(fs.collection(db, name), ...where.map(([f, op, v]) => fs.where(f, op, v))))).docs.map((d) => ({ ...d.data(), id: d.id }))
  const [orders, jobs, team] = await Promise.all([
    list('orders', ['saleSubmittedAtMs', '>=', from], ['saleSubmittedAtMs', '<', until]),
    list('work_assignments', ['date', '>=', period.from], ['date', '<=', period.to]), // the OS counts a job on this day
    mine.people ??
      list('users').then((all) =>
        Object.fromEntries(all.map((u) => [u.id, { name: String(u.name ?? ''), phone: String(u.phone ?? ''), role: String(u.role ?? ''), createdBy: String(u.createdBy ?? ''), active: u.isActive !== false, outside: !!u.externalCreator } satisfies Person])),
      ),
  ])
  mine.people = team
  // A sale of this month can be made in the next one, or be tied to an older job: fetch only those.
  const add = (more: Doc[]) => {
    const have = new Set(jobs.map((j) => j.id))
    jobs.push(...more.filter((j) => !have.has(j.id)))
  }
  const lost = () => {
    const ids = new Set(jobs.map((j) => j.id))
    const sold = new Set(jobs.map((j) => j.orderId))
    return orders.filter((o) => o.status !== 'unassigned' && o.status !== 'cancelled' && !o.deleted && !sold.has(o.id) && !ids.has(String(o.workAssignmentId ?? '')))
  }
  const ids = lost().map((o) => o.id)
  const parts = Array.from({ length: Math.ceil(ids.length / 30) }, (_, i) => ids.slice(i * 30, i * 30 + 30))
  add((await Promise.all(parts.map((p) => list('work_assignments', ['orderId', 'in', p])))).flat())
  const older = await Promise.all(lost().filter((o) => o.workAssignmentId).slice(0, 60).map((o) => fs.getDoc(fs.doc(db, 'work_assignments', String(o.workAssignmentId)))))
  add(older.filter((d) => d.exists()).map((d) => ({ ...d.data(), id: d.id })))
  const out = { track: buildTrack(orders, jobs, team, { uid: me, role: team[me]?.role ?? '' }, period), people: team, at: Date.now() }
  mine.kept.set(month, out)
  return out
}
