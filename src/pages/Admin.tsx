import { ArrowDown, ArrowUp, Database, Eye, EyeOff, ImagePlus, Loader2, LogOut, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Logo } from '../components/Media'
import { VideoSync } from '../components/admin/VideoSync'
import { bundled } from '../data/content'
import { adminEmails, col, COLLECTIONS, firebaseEnabled, getAuthMod, getDb, type CollectionName } from '../lib/firebase'
import { img } from '../lib/img'

type FieldType = 'text' | 'textarea' | 'number' | 'bool' | 'select' | 'image' | 'list' | 'url' | 'multiselect' | 'social' | 'testimonials'
interface Field {
  key: string
  label: string
  type: FieldType
  options?: string[]
  required?: boolean
  hint?: string
}
interface Schema {
  title: string
  idKey: string
  titleKey: string
  fields: Field[]
}

const sectors = bundled.company.websiteSectors.map((s) => s.id)

const SCHEMAS: Partial<Record<CollectionName, Schema>> = {
  websites: {
    title: 'Websites',
    idKey: 'slug',
    titleKey: 'name',
    fields: [
      { key: 'slug', label: 'Slug (URL name, e.g. my-shop)', type: 'text', required: true },
      { key: 'name', label: 'Business name', type: 'text', required: true },
      { key: 'sector', label: 'Sector', type: 'select', options: sectors, required: true },
      { key: 'kind', label: 'Kind (English)', type: 'text' },
      { key: 'kind_te', label: 'Kind (Telugu)', type: 'text' },
      { key: 'url', label: 'Website link', type: 'url', required: true },
      { key: 'desc', label: 'One line (English)', type: 'textarea' },
      { key: 'desc_te', label: 'One line (Telugu)', type: 'textarea' },
      { key: 'logoUrl', label: 'Logo', type: 'image' },
      { key: 'shotDesktop', label: 'Laptop screenshot', type: 'image' },
      { key: 'shotMobile', label: 'Phone screenshot', type: 'image' },
    ],
  },
  adSamples: {
    title: 'Ad sample videos',
    idKey: 'id',
    titleKey: 'title',
    fields: [
      { key: 'id', label: 'ID (e.g. sreerasthu-diwali)', type: 'text', required: true },
      { key: 'title', label: 'Title (English)', type: 'text', required: true },
      { key: 'title_te', label: 'Title (Telugu)', type: 'text' },
      { key: 'videoUrl', label: 'Video link (YouTube or Cloudinary/mp4)', type: 'url', required: true },
      { key: 'packageId', label: 'Ad length', type: 'select', options: ['', ...bundled.adPackages.map((p) => p.id)] },
      { key: 'style', label: 'Style', type: 'select', options: ['', 'promotional', 'cinematic'] },
      { key: 'client', label: 'Client name', type: 'text' },
    ],
  },
  clients: {
    title: 'Clients',
    idKey: 'slug',
    titleKey: 'name',
    fields: [
      { key: 'slug', label: 'Slug (URL name, e.g. jemini-tiffins)', type: 'text', required: true },
      { key: 'name', label: 'Business name', type: 'text', required: true },
      { key: 'name_te', label: 'Business name (Telugu, optional)', type: 'text' },
      { key: 'kind', label: 'Business type (English, e.g. Tiffin centre)', type: 'text' },
      { key: 'kind_te', label: 'Business type (Telugu)', type: 'text' },
      { key: 'city', label: 'City (English)', type: 'text' },
      { key: 'city_te', label: 'City (Telugu)', type: 'text' },
      { key: 'logoUrl', label: 'Logo', type: 'image' },
      { key: 'services', label: 'What we did for them', type: 'multiselect', options: ['websites', 'social', 'ads', 'software', 'design'] },
      { key: 'websites', label: 'Websites we built (website slugs, one per line)', type: 'list', hint: `Website slugs: ${bundled.websites.map((w) => w.slug).join(', ')}` },
      { key: 'software', label: 'Software (software slugs, one per line)', type: 'list', hint: `Software slugs: ${bundled.software.map((w) => w.slug).join(', ')}` },
      { key: 'social', label: 'Social accounts we manage', type: 'social' },
      { key: 'testimonials', label: 'Video testimonials', type: 'testimonials' },
      { key: 'aliases', label: 'Other slugs (old links, one per line)', type: 'list' },
    ],
  },
  adPackages: {
    title: 'Ad prices',
    idKey: 'id',
    titleKey: 'duration',
    fields: [
      { key: 'id', label: 'ID (e.g. 30-sec)', type: 'text', required: true },
      { key: 'duration', label: 'Length (English)', type: 'text', required: true },
      { key: 'duration_te', label: 'Length (Telugu)', type: 'text' },
      { key: 'promotional', label: 'Promotional price ₹', type: 'number', required: true },
      { key: 'cinematic', label: 'Cinematic price ₹', type: 'number', required: true },
      { key: 'popular', label: 'Mark as most chosen', type: 'bool' },
    ],
  },
  socialPackages: {
    title: 'Social media packages',
    idKey: 'id',
    titleKey: 'name',
    fields: [
      { key: 'id', label: 'ID (e.g. plus)', type: 'text', required: true },
      { key: 'name', label: 'Name (English)', type: 'text', required: true },
      { key: 'name_te', label: 'Name (Telugu)', type: 'text' },
      { key: 'price', label: 'Price per month ₹', type: 'number', required: true },
      { key: 'best', label: 'Highlight as best value', type: 'bool' },
      { key: 'badge', label: 'Badge line (English)', type: 'text' },
      { key: 'badge_te', label: 'Badge line (Telugu)', type: 'text' },
      { key: 'items', label: 'Includes (English, one per line)', type: 'list' },
      { key: 'items_te', label: 'Includes (Telugu, one per line)', type: 'list' },
    ],
  },
  designItems: {
    title: 'Design prices',
    idKey: 'id',
    titleKey: 'name',
    fields: [
      { key: 'id', label: 'ID (e.g. logo)', type: 'text', required: true },
      { key: 'name', label: 'Name (English)', type: 'text', required: true },
      { key: 'name_te', label: 'Name (Telugu)', type: 'text' },
      { key: 'price', label: 'Price ₹', type: 'number', required: true },
      { key: 'unit', label: 'Unit (e.g. each)', type: 'text' },
      { key: 'unit_te', label: 'Unit (Telugu)', type: 'text' },
    ],
  },
  combos: {
    title: 'Combo offers',
    idKey: 'id',
    titleKey: 'name',
    fields: [
      { key: 'id', label: 'ID (e.g. branding-kit)', type: 'text', required: true },
      { key: 'name', label: 'Name (English)', type: 'text', required: true },
      { key: 'name_te', label: 'Name (Telugu)', type: 'text' },
      { key: 'items', label: 'Includes (English, joined with +)', type: 'text', required: true },
      { key: 'items_te', label: 'Includes (Telugu)', type: 'text' },
      { key: 'was', label: 'Was ₹', type: 'number', required: true },
      { key: 'now', label: 'Now ₹', type: 'number', required: true },
    ],
  },
  services: {
    title: 'Services',
    idKey: 'id',
    titleKey: 'name',
    fields: [
      { key: 'id', label: 'ID', type: 'text', required: true },
      { key: 'name', label: 'Name (English)', type: 'text', required: true },
      { key: 'name_te', label: 'Name (Telugu)', type: 'text' },
      { key: 'short', label: 'Short line (English)', type: 'text' },
      { key: 'short_te', label: 'Short line (Telugu)', type: 'text' },
      { key: 'fromPrice', label: 'From price ₹ (empty = on request)', type: 'number' },
    ],
  },
}
const TABS = Object.keys(SCHEMAS) as CollectionName[]

/** Firestore rejects undefined anywhere in a document: drop it at every depth. */
function deepClean(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(deepClean)
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).map(([k, x]) => [k, deepClean(x)]))
  return v
}

type Row = Record<string, unknown> & { order: number; active: boolean }

const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default function Admin() {
  useEffect(() => {
    document.title = 'Admin – Dream Team Services'
    let m = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (!m) {
      m = document.createElement('meta')
      m.name = 'robots'
      document.head.appendChild(m)
    }
    m.content = 'noindex, nofollow'
    return () => m?.setAttribute('content', 'index, follow')
  }, [])
  if (!firebaseEnabled) return <NotConnected />
  return <Gate />
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="container-x max-w-[1100px] py-8 pb-32">{children}</div>
}

function NotConnected() {
  return (
    <Shell>
      <div className="card mx-auto max-w-[620px] p-8 text-center sm:p-10" data-testid="admin-not-connected">
        <span className="bg-grad mx-auto grid h-16 w-16 place-items-center rounded-[20px] text-white">
          <Database size={30} />
        </span>
        <h1 className="mt-5 text-[30px] font-bold tracking-[-0.02em]">Connect Firebase to enable editing</h1>
        <p className="mt-3 text-[17px] text-ink-2">The website is running from the built-in price list. To edit websites, prices, ad samples and clients here, add the Firebase keys.</p>
        <ol className="mt-6 grid gap-2 text-left text-[15px] text-ink-2">
          <li className="rounded-2xl bg-surface-2 p-4">1. Create a Firebase project, enable Email/Password sign-in and Firestore.</li>
          <li className="rounded-2xl bg-surface-2 p-4">
            2. Add the <code className="font-semibold">VITE_FIREBASE_*</code> and <code className="font-semibold">VITE_ADMIN_EMAILS</code> values in Vercel, then redeploy.
          </li>
          <li className="rounded-2xl bg-surface-2 p-4">
            3. Deploy <code className="font-semibold">firestore.rules</code> and run <code className="font-semibold">npm run seed</code> once.
          </li>
        </ol>
      </div>
    </Shell>
  )
}

interface U {
  email: string
  name: string
}
const toU = (u: { email: string | null; displayName: string | null } | null): U | null => (u ? { email: (u.email || '').toLowerCase(), name: u.displayName || u.email || '' } : null)

function Gate() {
  const [user, setUser] = useState<U | null | undefined>(undefined)
  const quiet = useRef(false) // SignIn sets it while it uses an account only to send a mail
  useEffect(() => {
    let unsub = () => {}
    getAuthMod().then(({ auth, a }) => {
      unsub = a.onAuthStateChanged(auth, (u) => {
        if (!quiet.current) setUser(toU(u))
      })
    })
    return () => unsub()
  }, [])
  const signOut = async () => {
    const { auth, a } = await getAuthMod()
    await a.signOut(auth)
  }
  if (user === undefined)
    return (
      <Shell>
        <div className="grid min-h-[50vh] place-items-center">
          <Loader2 className="animate-spin" />
        </div>
      </Shell>
    )
  if (!user) return <SignIn quiet={quiet} onUser={setUser} />
  if (!adminEmails.includes(user.email))
    return (
      <Shell>
        <div className="card mx-auto max-w-[460px] p-8 text-center" data-testid="admin-denied">
          <h1 className="text-[26px] font-bold">Not allowed</h1>
          <p className="mt-2 text-ink-2">{user.email} is not on the team list.</p>
          <button type="button" onClick={signOut} className="btn-ghost mt-6">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </Shell>
    )
  return <Dashboard user={user} onSignOut={signOut} />
}

/** ID + password. The password is set only through the mail link, so whoever sets it owns the mailbox (database rules and /api/sync want a verified email). */
function SignIn({ quiet, onUser }: { quiet: React.MutableRefObject<boolean>; onUser: (u: U | null) => void }) {
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState<'' | 'in' | 'mail'>('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  // "dreamteam" is enough for dreamteam@gmail.com when that address is on the team list
  const email = () => {
    const t = id.trim().toLowerCase()
    return t.includes('@') ? t : (adminEmails.find((e) => e.split('@')[0] === t) ?? t)
  }
  const run = async (kind: 'in' | 'mail', job: () => Promise<void>) => {
    if (busy) return
    setErr('')
    setNote('')
    setBusy(kind)
    try {
      await job()
    } catch (e) {
      setErr(signInError(e))
    } finally {
      quiet.current = false
      setBusy('')
    }
  }
  const signIn = (e: React.FormEvent) => {
    e.preventDefault()
    if (!id.trim() || !pw) return setErr('ID, password rendu type cheyyandi.')
    run('in', async () => {
      const { auth, a } = await getAuthMod()
      quiet.current = true
      const { user: u } = await a.signInWithEmailAndPassword(auth, email(), pw)
      if (!u.emailVerified && adminEmails.includes(email())) {
        // Never a "verify" mail here: a stranger may have made this account, and verifying it would let THEIR password in. A reset replaces it.
        await a.signOut(auth)
        await a.sendPasswordResetEmail(auth, email())
        return setNote('Mee email ki password link pampamu. Kotha password petti, malli ikkada sign in cheyyandi.')
      }
      onUser(toU(u))
    })
  }
  const mailLink = () => {
    if (!id.trim()) return setErr('Mundu mee ID type cheyyandi.')
    run('mail', async () => {
      const to = email()
      if (adminEmails.includes(to)) {
        const { auth, a } = await getAuthMod()
        quiet.current = true
        // First time there is no account yet, and Firebase then sends nothing: make one with a password nobody knows.
        await a.createUserWithEmailAndPassword(auth, to, `${crypto.randomUUID()}aA1!`).then(
          () => a.signOut(auth),
          (e: { code?: string }) => {
            if (e.code !== 'auth/email-already-in-use') throw e
          },
        )
        await a.sendPasswordResetEmail(auth, to)
      }
      setNote('Ee ID team list lo unte, daani email ki password link vasthundhi. Spam folder kuda chudandi.')
    })
  }
  return (
    <Shell>
      <form onSubmit={signIn} noValidate className="card mx-auto max-w-[460px] p-8 text-center sm:p-10" data-testid="admin-signin">
        <Logo variant="mark" className="mx-auto h-10 w-auto" />
        <h1 className="mt-6 text-[28px] font-bold tracking-[-0.02em]">Team sign in</h1>
        <p className="mt-2 text-ink-2">Only Dream Team Services staff can edit.</p>
        <label className="mt-7 block text-left text-[14px] font-semibold text-ink-2">
          ID
          <input className={inputCls} type="text" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={id} onChange={(e) => setId(e.target.value)} data-testid="admin-id" />
        </label>
        <div className="relative mt-4 text-left">
          <label className="block text-[14px] font-semibold text-ink-2">
            Password
            <input className={inputCls + ' pr-14'} type={show ? 'text' : 'password'} name="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="admin-password" />
          </label>
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute bottom-0.5 right-1 grid h-11 w-11 place-items-center text-ink-3">
            {show ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
        <div aria-live="polite">
          {err && <p className="mt-4 text-[14px] text-red-600 dark:text-red-400" data-testid="admin-error">{err}</p>}
          {note && <p className="mt-4 text-[14px] text-ink-2" data-testid="admin-note">{note}</p>}
        </div>
        <button type="submit" disabled={!!busy} className="btn-primary mt-6 w-full" data-testid="admin-submit">
          {busy === 'in' && <Loader2 size={20} className="animate-spin" />} Sign in
        </button>
        <button type="button" onClick={mailLink} disabled={!!busy} className="mt-3 min-h-[44px] w-full text-[15px] font-semibold text-ink-2 underline-offset-4 hover:underline" data-testid="admin-forgot">
          {busy === 'mail' ? 'Pampisthunnam…' : 'Set or forgot password'}
        </button>
      </form>
    </Shell>
  )
}

function signInError(e: unknown) {
  const code = (e as { code?: string }).code ?? ''
  if (['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) return 'ID leka password thappu.'
  if (code === 'auth/too-many-requests') return 'Chala sarlu try chesaru. Konni nimishalu aagi malli try cheyyandi.'
  if (code === 'auth/network-request-failed') return 'Internet connection chusi malli try cheyyandi.'
  return (e as Error).message
}

function Dashboard({ user, onSignOut }: { user: U; onSignOut: () => void }) {
  const [tab, setTab] = useState<CollectionName | 'videos'>('videos')
  const [tick, setTick] = useState(0)
  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-bold tracking-[-0.02em]">Content admin</h1>
          <p className="text-[15px] text-ink-3">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab !== 'videos' && <ImportAll onDone={() => setTick((n) => n + 1)} />}
          <button type="button" onClick={onSignOut} className="btn-ghost min-h-[44px] text-[15px]" data-testid="admin-signout">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </div>
      <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5" role="tablist">
        {(['videos', ...TABS] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`chip shrink-0 ${tab === k ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 hairline'}`}>
            {k === 'videos' ? 'Videos' : SCHEMAS[k]!.title}
          </button>
        ))}
      </div>
      {tab === 'videos' ? <VideoSync /> : <Collection key={`${tab}-${tick}`} name={tab} schema={SCHEMAS[tab]!} />}
    </Shell>
  )
}

function Collection({ name, schema }: { name: CollectionName; schema: Schema }) {
  const [rows, setRows] = useState<(Row & { _id: string })[] | null>(null)
  const [edit, setEdit] = useState<(Partial<Row> & { _id?: string }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const { db, fs } = await getDb()
    const snap = await fs.getDocs(fs.collection(db, col(name)))
    setRows(snap.docs.map((d) => ({ ...(d.data() as Row), _id: d.id })).sort((a, b) => a.order - b.order))
  }, [name])
  useEffect(() => {
    load().catch((e) => setMsg((e as Error).message))
  }, [load])

  const write = async (id: string, data: Record<string, unknown>) => {
    const { db, fs } = await getDb()
    const clean = deepClean(Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== '_id' && v !== undefined))) as Record<string, unknown>
    await fs.setDoc(fs.doc(db, col(name), id), { ...clean, updatedAt: fs.serverTimestamp() })
  }
  const run = async (fn: () => Promise<void>, ok = 'Saved') => {
    setBusy(true)
    setMsg('')
    try {
      await fn()
      await load()
      setMsg(ok)
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const importBundled = () =>
    run(async () => {
      const list = (bundled as unknown as Record<string, Record<string, unknown>[]>)[name] ?? []
      for (const r of list) await write(String(r[schema.idKey]), r)
    }, 'Imported')

  const move = (i: number, d: -1 | 1) =>
    run(async () => {
      if (!rows) return
      const a = rows[i]
      const b = rows[i + d]
      if (!b) return
      await write(a._id, { ...a, order: b.order })
      await write(b._id, { ...b, order: a.order === b.order ? b.order + d * -1 : a.order })
    })

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-bold">
          {schema.title} <span className="text-ink-3">{rows ? `(${rows.length})` : ''}</span>
        </h2>
        <div className="flex gap-2">
          {rows && rows.length === 0 && (name !== 'adSamples') && (
            <button type="button" className="btn-ghost min-h-[44px] text-[15px]" onClick={importBundled} disabled={busy} data-testid="admin-import">
              <Database size={18} /> Import current list
            </button>
          )}
          <button type="button" className="btn-primary min-h-[44px] text-[15px]" onClick={() => setEdit({ active: true, order: (rows?.at(-1)?.order ?? -1) + 1 })} data-testid="admin-add">
            <Plus size={18} /> Add
          </button>
        </div>
      </div>
      {msg && (
        <p className={`mt-3 rounded-2xl px-4 py-3 text-[15px] ${msg.startsWith('Error') ? 'bg-red-500/10 text-red-600' : 'bg-[rgb(11_128_69/0.1)] text-[#0b7a43]'}`} role="status" data-testid="admin-msg">
          {msg}
        </p>
      )}
      <ul className="mt-4 grid gap-2">
        {!rows && <li className="card h-20 animate-pulse" />}
        {rows?.map((r, i) => (
          <li key={r._id} className={`card flex items-center gap-3 p-3 pl-5 ${r.active ? '' : 'opacity-60'}`} data-testid="admin-row">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold">{String(r[schema.titleKey] ?? r._id)}</p>
              <p className="truncate text-[13px] text-ink-3">
                {r._id}
                {typeof r.price === 'number' ? ` · ₹${r.price}` : ''}
              </p>
            </div>
            <IconBtn label={r.active ? 'Hide' : 'Show'} onClick={() => run(() => write(r._id, { ...r, active: !r.active }))}>
              {r.active ? <Eye size={18} /> : <EyeOff size={18} />}
            </IconBtn>
            <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
              <ArrowUp size={18} />
            </IconBtn>
            <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === rows.length - 1}>
              <ArrowDown size={18} />
            </IconBtn>
            <IconBtn label="Edit" onClick={() => setEdit(r)}>
              <Pencil size={18} />
            </IconBtn>
            <IconBtn
              label="Delete"
              onClick={() => {
                if (window.confirm(`Delete "${String(r[schema.titleKey] ?? r._id)}"?`))
                  run(async () => {
                    const { db, fs } = await getDb()
                    await fs.deleteDoc(fs.doc(db, col(name), r._id))
                  }, 'Deleted')
              }}
            >
              <Trash2 size={18} />
            </IconBtn>
          </li>
        ))}
      </ul>
      {edit && (
        <Editor
          schema={schema}
          initial={edit}
          busy={busy}
          onClose={() => setEdit(null)}
          onSave={(data) =>
            run(async () => {
              const id = edit._id ?? slug(String(data[schema.idKey] ?? ''))
              if (!id) throw new Error(`${schema.idKey} is required`)
              await write(id, { ...data, [schema.idKey]: edit._id ? data[schema.idKey] : id })
              setEdit(null)
            })
          }
        />
      )}
    </section>
  )
}

const defined = (o: Record<string, unknown>) => deepClean(o) as Record<string, unknown>

/** Writes the bundled data.json into every pf_* collection. Idempotent: doc ids are the slugs/ids. */
export async function importStarterData() {
  const { db, fs } = await getDb()
  const all = bundled as unknown as Record<string, Record<string, unknown>[]>
  const idKey = (c: CollectionName) => (c === 'websites' || c === 'software' || c === 'clients' ? 'slug' : 'id')
  let n = 0
  for (const c of COLLECTIONS) {
    const list = all[c] ?? []
    for (let i = 0; i < list.length; i += 400) {
      const batch = fs.writeBatch(db)
      for (const r of list.slice(i, i + 400)) {
        batch.set(fs.doc(db, col(c), String(r[idKey(c)])), { ...defined(r), updatedAt: fs.serverTimestamp() })
        n++
      }
      await batch.commit()
    }
  }
  await fs.setDoc(fs.doc(db, col('settings'), 'company'), { ...defined(bundled.company as unknown as Record<string, unknown>), updatedAt: fs.serverTimestamp() })
  return n + 1
}

function ImportAll({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState('')
  return (
    <button
      type="button"
      className="btn-ghost min-h-[44px] text-[15px]"
      data-testid="admin-import-all"
      disabled={state === 'Importing…'}
      onClick={async () => {
        if (!window.confirm('Import the starter data (data.json) into Firestore? Existing items with the same id are overwritten.')) return
        setState('Importing…')
        try {
          const n = await importStarterData()
          setState(`Imported ${n} items`)
          onDone()
        } catch (e) {
          setState(`Error: ${(e as Error).message}`)
        }
      }}
    >
      <Database size={18} /> {state || 'Import starter data'}
    </button>
  )
}

function IconBtn({ children, label, onClick, disabled }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2 disabled:opacity-30">
      {children}
    </button>
  )
}

function Editor({ schema, initial, busy, onClose, onSave }: { schema: Schema; initial: Partial<Row> & { _id?: string }; busy: boolean; onClose: () => void; onSave: (d: Record<string, unknown>) => void }) {
  const [v, setV] = useState<Record<string, unknown>>(() => ({ ...initial }))
  const set = (k: string, val: unknown) => setV((p) => ({ ...p, [k]: val }))
  const missing = useMemo(() => schema.fields.filter((f) => f.required && (v[f.key] === undefined || v[f.key] === '')).map((f) => f.label), [schema, v])
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true">
      <form
        className="max-h-[92vh] w-full max-w-[640px] overflow-y-auto rounded-t-[30px] bg-surface p-6 shadow-lift sm:rounded-[30px] sm:p-8"
        onSubmit={(e) => {
          e.preventDefault()
          if (missing.length) return
          const out: Record<string, unknown> = { ...v }
          for (const f of schema.fields) {
            if (f.type === 'number') out[f.key] = v[f.key] === '' || v[f.key] == null ? null : Math.round(Number(v[f.key]))
            if (f.type === 'bool') out[f.key] = !!v[f.key]
            if (f.type === 'list' && typeof v[f.key] === 'string') out[f.key] = String(v[f.key]).split('\n').map((s) => s.trim()).filter(Boolean)
          }
          out.order = Math.round(Number(v.order ?? 0))
          out.active = v.active !== false
          onSave(out)
        }}
        data-testid="admin-editor"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[22px] font-bold">{initial._id ? 'Edit' : 'Add'} – {schema.title}</h3>
          <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-surface-2" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="mt-5 grid gap-4">
          {schema.fields.map((f) => (
            <FieldInput key={f.key} f={f} value={v[f.key]} disabled={f.key === schema.idKey && !!initial._id} onChange={(x) => set(f.key, x)} />
          ))}
          <label className="flex items-center gap-3 text-[16px] font-medium">
            <input type="checkbox" className="h-5 w-5" checked={v.active !== false} onChange={(e) => set('active', e.target.checked)} /> Show on website
          </label>
        </div>
        {missing.length > 0 && <p className="mt-4 text-[14px] text-ink-3">Required: {missing.join(', ')}</p>}
        <button type="submit" className="btn-primary mt-6 w-full" disabled={busy || missing.length > 0} data-testid="admin-save">
          {busy ? <Loader2 className="animate-spin" size={18} /> : null} Save
        </button>
      </form>
    </div>
  )
}

const inputCls = 'mt-1.5 w-full rounded-[14px] bg-surface-2 px-4 py-3 text-[16px] outline-none ring-1 ring-[rgb(var(--line)/0.1)] focus:ring-2 focus:ring-[rgb(var(--accent))]'

function FieldInput({ f, value, onChange, disabled }: { f: Field; value: unknown; onChange: (v: unknown) => void; disabled?: boolean }) {
  const [up, setUp] = useState('')
  if (f.type === 'bool')
    return (
      <label className="flex items-center gap-3 text-[16px] font-medium">
        <input type="checkbox" className="h-5 w-5" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> {f.label}
      </label>
    )
  const id = `f-${f.key}`
  if (f.type === 'multiselect') {
    const cur = Array.isArray(value) ? (value as string[]) : []
    return (
      <fieldset>
        <legend className="text-[14px] font-semibold text-ink-2">{f.label}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(f.options ?? []).map((o) => (
            <label key={o} className={`chip cursor-pointer ${cur.includes(o) ? 'bg-ink text-canvas' : 'bg-surface-2 text-ink-2'}`}>
              <input type="checkbox" className="sr-only" checked={cur.includes(o)} onChange={(e) => onChange(e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} /> {o}
            </label>
          ))}
        </div>
      </fieldset>
    )
  }
  if (f.type === 'social') return <SocialListInput label={f.label} value={value} onChange={onChange} />
  if (f.type === 'testimonials') return <TestimonialListInput label={f.label} value={value} onChange={onChange} />
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-semibold text-ink-2">
        {f.label}
        {f.required ? ' *' : ''}
      </label>
      {f.type === 'textarea' || f.type === 'list' ? (
        <textarea id={id} rows={f.type === 'list' ? 5 : 3} className={inputCls} value={Array.isArray(value) ? value.join('\n') : String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
      ) : f.type === 'select' ? (
        <select id={id} className={inputCls} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
          {(f.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o || '—'}
            </option>
          ))}
        </select>
      ) : f.type === 'image' ? (
        <div className="mt-1.5 flex items-center gap-3">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-surface-2 hairline">
            {value ? <img src={img(String(value), 200)} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="text-ink-3" />}
          </div>
          <div className="min-w-0 flex-1">
            <input id={id} type="url" placeholder="https://res.cloudinary.com/…" className={inputCls + ' mt-0'} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
            <label className="btn-ghost mt-2 min-h-[40px] cursor-pointer px-4 text-[14px]">
              <ImagePlus size={16} /> {up || 'Upload image'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setUp('Uploading…')
                  try {
                    onChange(await uploadToCloudinary(file))
                    setUp('Uploaded')
                  } catch (err) {
                    setUp(`Failed: ${(err as Error).message}`)
                  }
                }}
              />
            </label>
          </div>
        </div>
      ) : (
        <input id={id} type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} className={inputCls} value={String(value ?? '')} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
      {f.hint && <p className="mt-1 text-[13px] text-ink-3">{f.hint}</p>}
    </div>
  )
}

type Obj = Record<string, string>
const asList = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : [])

function ListShell({ label, children, onAdd, addLabel }: { label: string; children: React.ReactNode; onAdd: () => void; addLabel: string }) {
  return (
    <fieldset className="rounded-[20px] bg-surface-2/60 p-4 hairline">
      <legend className="px-1 text-[14px] font-semibold text-ink-2">{label}</legend>
      <div className="grid gap-3">{children}</div>
      <button type="button" onClick={onAdd} className="btn-ghost mt-3 min-h-[40px] px-4 text-[14px]">
        <Plus size={16} /> {addLabel}
      </button>
    </fieldset>
  )
}

function SubRow({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="relative grid gap-2 rounded-[16px] bg-surface p-3 pr-14 shadow-card">
      {children}
      <button type="button" onClick={onRemove} aria-label="Remove" className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-surface-2">
        <Trash2 size={16} />
      </button>
    </div>
  )
}

const subInput = 'w-full rounded-[12px] bg-surface-2 px-3 py-2.5 text-[15px] outline-none ring-1 ring-[rgb(var(--line)/0.1)] focus:ring-2 focus:ring-[rgb(var(--accent))]'

function SocialListInput({ label, value, onChange }: { label: string; value: unknown; onChange: (v: unknown) => void }) {
  const list = asList(value)
  const set = (i: number, k: string, v: string) => onChange(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <ListShell label={label} addLabel="Add account" onAdd={() => onChange([...list, { platform: 'instagram', url: '' }])}>
      {list.map((x, i) => (
        <SubRow key={i} onRemove={() => onChange(list.filter((_, j) => j !== i))}>
          <select className={subInput} value={x.platform ?? 'instagram'} onChange={(e) => set(i, 'platform', e.target.value)} aria-label="Platform">
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="youtube">YouTube</option>
          </select>
          <input className={subInput} type="url" placeholder="Profile link https://…" value={x.url ?? ''} onChange={(e) => set(i, 'url', e.target.value)} aria-label="Profile link" />
          <input className={subInput} placeholder="Handle, e.g. @jeminitiffins (optional)" value={x.handle ?? ''} onChange={(e) => set(i, 'handle', e.target.value)} aria-label="Handle" />
          <UrlUpload label="Laptop screenshot" value={x.shotDesktop ?? ''} onChange={(v) => set(i, 'shotDesktop', v)} kind="image" />
          <UrlUpload label="Phone screenshot" value={x.shotMobile ?? ''} onChange={(v) => set(i, 'shotMobile', v)} kind="image" />
        </SubRow>
      ))}
    </ListShell>
  )
}

function TestimonialListInput({ label, value, onChange }: { label: string; value: unknown; onChange: (v: unknown) => void }) {
  const list = asList(value)
  const set = (i: number, k: string, v: string) => onChange(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <ListShell label={label} addLabel="Add video testimonial" onAdd={() => onChange([...list, { id: `review-${Date.now().toString(36)}`, title: '', videoUrl: '', lang: 'te' }])}>
      {list.map((x, i) => (
        <SubRow key={i} onRemove={() => onChange(list.filter((_, j) => j !== i))}>
          <UrlUpload label="Video (mp4) *" value={x.videoUrl ?? ''} onChange={(v) => set(i, 'videoUrl', v)} kind="video" />
          <UrlUpload label="Poster image (empty = frame from the video)" value={x.poster ?? ''} onChange={(v) => set(i, 'poster', v)} kind="image" />
          <input className={subInput} placeholder="Title (English) *" value={x.title ?? ''} onChange={(e) => set(i, 'title', e.target.value)} aria-label="Title" />
          <input className={subInput} placeholder="Title (Telugu)" value={x.title_te ?? ''} onChange={(e) => set(i, 'title_te', e.target.value)} aria-label="Title Telugu" />
          <input className={subInput} placeholder="Person, e.g. Kiran Kumar" value={x.person ?? ''} onChange={(e) => set(i, 'person', e.target.value)} aria-label="Person" />
          <input className={subInput} placeholder="Role, e.g. Owner, Jemini Tiffins, Kakinada" value={x.role ?? ''} onChange={(e) => set(i, 'role', e.target.value)} aria-label="Role" />
          <input className={subInput} placeholder="Role (Telugu)" value={x.role_te ?? ''} onChange={(e) => set(i, 'role_te', e.target.value)} aria-label="Role Telugu" />
          <select className={subInput} value={x.lang ?? 'te'} onChange={(e) => set(i, 'lang', e.target.value)} aria-label="Language">
            <option value="te">Telugu</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>
        </SubRow>
      ))}
    </ListShell>
  )
}

function UrlUpload({ label, value, onChange, kind }: { label: string; value: string; onChange: (v: string) => void; kind: 'image' | 'video' }) {
  const [up, setUp] = useState('')
  return (
    <div>
      <p className="text-[13px] font-semibold text-ink-3">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <input className={subInput} type="url" placeholder="https://res.cloudinary.com/…" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <label className="btn-ghost min-h-[42px] shrink-0 cursor-pointer px-3 text-[13px]">
          <ImagePlus size={15} /> {up || 'Upload'}
          <input
            type="file"
            accept={kind === 'video' ? 'video/mp4,video/*' : 'image/*'}
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              setUp('Uploading…')
              try {
                onChange(await uploadToCloudinary(file, kind))
                setUp('Uploaded')
              } catch (err) {
                setUp(`Failed: ${(err as Error).message}`)
              }
            }}
          />
        </label>
      </div>
    </div>
  )
}

async function uploadToCloudinary(file: File, kind: 'image' | 'video' = 'image'): Promise<string> {
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined
  if (!cloud || !preset) throw new Error('Cloudinary not configured')
  const body = new FormData()
  body.append('file', file)
  body.append('upload_preset', preset)
  body.append('folder', kind === 'video' ? 'dts-portfolio/reviews' : 'dts-portfolio/uploads')
  const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload`, { method: 'POST', body })
  const j = (await r.json()) as { secure_url?: string; error?: { message: string } }
  if (!r.ok || !j.secure_url) throw new Error(j.error?.message || `HTTP ${r.status}`)
  return j.secure_url
}
