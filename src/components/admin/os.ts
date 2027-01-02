// DTS OS (its own Firebase project, dts-manager) read straight from /admin, with the person's own OS sign-in.
// Read only: nothing in this file may write to the OS. Its database rules decide what the person sees.
// The upload reminders are sent by the OS itself (its api/_uploadReminder), with no page open.
import { firebaseConfig, useEmulator } from '../../lib/firebase'
import { buildTrack, monthOf, stepMonth, type Person, type Track } from './osTrack'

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
  at: number
}
type Doc = Record<string, unknown> & { id: string }
// Everything remembered belongs to ONE OS sign-in. A new sign-in gets a new store, and a read still on its way writes only into the old one.
function empty() {
  return {
    // The OS has a daily read limit: a month is read once, then only what changed.
    orders: new Map<string, Doc>(),
    jobs: new Map<string, Doc>(),
    months: new Map<string, number>(), // month -> when all of it was read
    seen: 0, // when it was last asked what changed
    coming: new Map<string, Promise<Loaded>>(), // asked twice at the same moment = read once
    line: Promise.resolve(null) as Promise<unknown>,
    people: null as Record<string, Person> | null,
  }
}
let store = empty()
const WHOLE = 60 * 60_000 // a deleted job tells nobody: read the whole month again after an hour
const CHANGED = 45_000

/** The months first..last ('2026-12'). The first time all of a month, later only what changed since. Dates are cut out of it without a read. */
export async function loadTrack(first: string, last = first): Promise<Loaded> {
  const mine = store
  const key = `${first} ${last}`
  // One after another: two spans asked together must not read the same month twice.
  const had = mine.coming.get(key)
  if (had) return had
  const p = mine.line.then(() => read(first, last, mine)).finally(() => mine.coming.delete(key))
  mine.line = p.catch(() => null)
  mine.coming.set(key, p)
  return p
}

async function read(first: string, last: string, mine: typeof store): Promise<Loaded> {
  const { fs, db, auth } = await os()
  const me = auth.currentUser?.uid ?? ''
  const now = Date.now()
  const list = async (name: string, ...where: [string, '>=' | '>' | '<' | '<=' | 'in', unknown][]): Promise<Doc[]> =>
    (await fs.getDocs(fs.query(fs.collection(db, name), ...where.map(([f, op, v]) => fs.where(f, op, v))))).docs.map((d) => ({ ...d.data(), id: d.id }))

  const team = (mine.people ??= Object.fromEntries((await list('users')).map((u) => [u.id, { name: String(u.name ?? ''), phone: String(u.phone ?? ''), role: String(u.role ?? ''), createdBy: String(u.createdBy ?? ''), active: u.isActive !== false, outside: !!u.externalCreator } satisfies Person])))

  if (mine.months.size && now - mine.seen >= CHANGED) {
    const since = fs.Timestamp.fromMillis(mine.seen - 120_000) // clocks differ a little
    const [sales, ...work] = await Promise.all([list('orders', ['updatedAt', '>', since]), ...['assignedAt', 'completedAt', 'driveUploadedAt', 'verifiedAt', 'sentBackAt'].map((f) => list('work_assignments', [f, '>', since]))])
    for (const o of sales) mine.orders.set(o.id, o)
    for (const j of work.flat()) mine.jobs.set(j.id, j)
    mine.seen = now
  }

  const readMonth = async (month: string) => {
    const period = monthOf(month)
    const from = Date.parse(`${period.from}T00:00:00+05:30`)
    const until = Date.parse(`${period.to}T00:00:00+05:30`) + 86_400_000
    const [orders, jobs] = await Promise.all([
      list('orders', ['saleSubmittedAtMs', '>=', from], ['saleSubmittedAtMs', '<', until]),
      list('work_assignments', ['date', '>=', period.from], ['date', '<=', period.to]), // the OS counts a job on this day
    ])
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
    // what was deleted in the OS since the last whole read goes too
    for (const [id, o] of mine.orders) if (Number(o.saleSubmittedAtMs) >= from && Number(o.saleSubmittedAtMs) < until) mine.orders.delete(id)
    for (const [id, j] of mine.jobs) if (String(j.date) >= period.from && String(j.date) <= period.to) mine.jobs.delete(id)
    for (const o of orders) mine.orders.set(o.id, o)
    for (const j of jobs) mine.jobs.set(j.id, j)
    if (!mine.months.size) mine.seen = now
    mine.months.set(month, now)
  }
  for (let m = first; m <= last; m = stepMonth(m, 1)) if (now - (mine.months.get(m) ?? 0) >= WHOLE) await readMonth(m)

  return { track: buildTrack([...mine.orders.values()], [...mine.jobs.values()], team, { uid: me, role: team[me]?.role ?? '' }, { from: monthOf(first).from, to: monthOf(last).to }), at: mine.seen }
}
