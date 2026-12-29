import { Check, ExternalLink, Eye, EyeOff, Loader2, RefreshCw, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getAuthMod } from '../../lib/firebase'

// /admin > Videos. One button; the server does the work part by part and this page shows how far it is.
// If the page is closed, the Google script finishes the rest by itself (scripts/drive-sync/Code.gs `tick`).
interface Item {
  src: string
  id: string
  name: string
  status: string
  why: string
  category: string
  text: string
  date: string
  hidden: boolean
}
interface Run {
  active: boolean
  phase: 'scan' | 'copy'
  total: number
  done: number
  added: number
  check: number
  skipped: number
  held: number
  failed: number
  now: string
  error: string
  endedAt?: number
}
interface View {
  run: Run | null
  busy?: boolean
  live: number
  check: Item[]
  held: Item[]
  failed: Item[]
  recent: Item[]
  categories: string[]
  searchReady: number
  searchLeft: number
}

async function call(body: Record<string, unknown>): Promise<View> {
  const { auth } = await getAuthMod()
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  const j = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as View & { error?: string }
  if (j.error) throw new Error(j.error)
  return j
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function VideoSync() {
  const [v, setV] = useState<View | null>(null)
  const [err, setErr] = useState('')
  const [going, setGoing] = useState(false)
  const [saving, setSaving] = useState('')
  const alive = useRef(true)
  const looping = useRef(false)

  /** Keep asking for the next part until the run is over. Survives short network drops. */
  const follow = useCallback(async (first?: 'start') => {
    if (looping.current) return
    looping.current = true
    setGoing(true)
    setErr('')
    let fails = 0
    let action = first ?? 'step'
    while (alive.current) {
      try {
        const x = await call({ action })
        fails = 0
        if (!alive.current) break
        setV(x)
        if (x.run?.active) action = 'step'
        else if (!(action === 'start' && x.busy)) break // busy on start: try to start again
        if (x.busy) await wait(3000)
      } catch (e) {
        if (++fails >= 4 || (e as Error).message === 'setup') {
          if (alive.current) setErr((e as Error).message)
          break
        }
        await wait(3000 * fails)
      }
    }
    looping.current = false
    if (alive.current) setGoing(false)
  }, [])

  useEffect(() => {
    alive.current = true
    call({ action: 'status' })
      .then((x) => {
        if (!alive.current) return
        setV(x)
        if (x.run?.active) follow()
      })
      .catch((e) => alive.current && setErr((e as Error).message))
    return () => {
      alive.current = false
    }
  }, [follow])

  const change = async (key: string, body: Record<string, unknown>) => {
    setSaving(key)
    setErr('')
    try {
      setV(await call({ action: 'set', ...body }))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving('')
    }
  }

  if (err === 'setup')
    return (
      <div className="card mt-6 p-7 text-center" data-testid="sync-setup">
        <h2 className="text-[22px] font-bold">Okkasaari setup inka avvaledu</h2>
        <p className="mt-2 text-[16px] text-ink-2">Google script connect ayyaka ikkada Sync button panichesthundi.</p>
      </div>
    )

  const run = v?.run
  const active = going || !!run?.active
  const pct = !run ? 0 : !run.active && !run.error ? 100 : run.phase === 'scan' || !run.total ? 0 : Math.round((run.done / run.total) * 100)
  const scanning = active && (!run?.active || run.phase === 'scan')
  return (
    <section className="mt-6 grid gap-5">
      <div className="card p-6 text-center sm:p-9">
        <button type="button" onClick={() => follow('start')} disabled={active || !v} className="btn-primary min-h-[60px] w-full text-[19px] sm:w-auto sm:px-14" data-testid="sync-button">
          <RefreshCw size={22} className={active ? 'animate-spin' : ''} /> {active ? 'Sync avuthundi…' : 'Sync videos'}
        </button>
        {(active || run) && (
          <div className="mx-auto mt-6 max-w-[560px]" aria-live="polite">
            <div className="h-3.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={scanning ? undefined : pct} aria-label="Sync progress">
              <div className={`bg-grad h-full rounded-full transition-[width] duration-700 ${scanning ? 'w-full animate-pulse opacity-60' : ''}`} style={scanning ? undefined : { width: `${pct}%` }} />
            </div>
            <p className="mt-3 text-[18px] font-bold tabular-nums" data-testid="sync-text">
              {scanning
                ? 'Drive lo kotha videos vethukuthundi…'
                : active && run
                  ? `${run.done} / ${run.total} ayyayi · inka ${run.total - run.done} · ${pct}%`
                  : run?.error
                    ? `Madhyalo aagindi: ${run.added} videos add ayyayi`
                    : run?.added
                      ? `${run.added} kotha videos website lo add ayyayi`
                      : 'Anni up to date. Kotha videos levu'}
            </p>
            {active && run?.now && !scanning && <p className="mt-1 truncate text-[14px] text-ink-3">{run.now}</p>}
            {active && !scanning && <p className="mt-1 text-[14px] text-ink-3">Page close chesina parledu, adhe poorthi chesthundi.</p>}
            {!active && run && (
              <p className="mt-1 text-[14px] text-ink-3">
                {[run.endedAt && new Date(run.endedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), run.check && `${run.check} check cheyyali`, run.skipped && `${run.skipped} skip (personal / duplicate)`, run.held && `${run.held} date kosam waiting`, run.failed && `${run.failed} malli try avuthayi`].filter(Boolean).join(' · ')}
              </p>
            )}
            {!active && run?.error && <p className="mt-2 text-[14px] text-red-600">{run.error}. Konchem sepu tharvatha malli Sync nokkandi.</p>}
          </div>
        )}
        <p className="mt-4 text-[14px] text-ink-3">
          Roju 2 PM ki automatic ga kooda sync avuthundi.
          {v && v.searchLeft > 0 && ` Search data: ${v.searchReady.toLocaleString('en-IN')} ready, inka ${v.searchLeft.toLocaleString('en-IN')}.`}
        </p>
        {err && (
          <p className="mt-3 rounded-2xl bg-red-500/10 px-4 py-3 text-[15px] text-red-600" role="alert" data-testid="sync-error">
            {err}
          </p>
        )}
      </div>

      {!v && !err && (
        <div className="grid place-items-center py-10">
          <Loader2 className="animate-spin" />
        </div>
      )}
      {v && v.check.length > 0 && (
        <List title="Check cheyyandi" n={v.check.length} hint="Ivi business ad avuno kaado clear ga teliyaledu. Website lo inka levu.">
          {v.check.map((x) => (
            <Row key={x.src} x={x} cats={v.categories} busy={saving === x.src} lock={!!saving || active} onCat={(category) => change(x.src, { what: 'category', src: x.src, category })}>
              <button type="button" className="btn-primary min-h-[44px] px-4 text-[15px]" disabled={!!saving || active || !x.category} onClick={() => change(x.src, { what: 'show', src: x.src })}>
                <Check size={17} /> Show
              </button>
              <button type="button" className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2 disabled:opacity-30" aria-label="Vaddu" title="Vaddu" disabled={!!saving || active} onClick={() => change(x.src, { what: 'skip', src: x.src })}>
                <X size={18} />
              </button>
            </Row>
          ))}
        </List>
      )}
      {v && v.recent.length > 0 && (
        <List title="Website lo unna kotha videos" n={v.live} hint="Hide chesthe 1-2 nimishallo website nunchi pothundi.">
          {v.recent.map((x) => (
            <Row key={x.src} x={x} cats={v.categories} busy={saving === x.src} lock={!!saving || active} onCat={(category) => change(x.src, { what: 'category', src: x.src, category })}>
              <button type="button" className="btn-ghost min-h-[44px] px-4 text-[15px]" disabled={!!saving || active} onClick={() => change(x.src, { what: x.hidden ? 'unhide' : 'hide', id: x.id })} data-testid="sync-hide">
                {x.hidden ? <Eye size={17} /> : <EyeOff size={17} />} {x.hidden ? 'Show' : 'Hide'}
              </button>
            </Row>
          ))}
        </List>
      )}
      {v && v.held.length > 0 && (
        <List title="Date kosam waiting" n={v.held.length} hint="Client post date inka raaledu. Aa roju automatic ga vasthayi.">
          {v.held.map((x) => (
            <li key={x.src} className="card flex justify-between gap-3 p-4 text-[15px]">
              <span className="truncate font-semibold">{x.name}</span>
              <span className="shrink-0 text-ink-3">{x.why}</span>
            </li>
          ))}
        </List>
      )}
      {v && v.failed.length > 0 && (
        <List title="Add avvaledu" n={v.failed.length} hint="Next sync lo malli try avuthundi (3 saarlu).">
          {v.failed.map((x) => (
            <li key={x.src} className="card p-4 text-[15px]">
              <p className="truncate font-semibold">{x.name}</p>
              <p className="text-[13px] text-ink-3">{x.why}</p>
            </li>
          ))}
        </List>
      )}
    </section>
  )
}

function List({ title, n, hint, children }: { title: string; n: number; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[20px] font-bold">
        {title} <span className="text-ink-3">({n})</span>
      </h2>
      <p className="text-[14px] text-ink-3">{hint}</p>
      <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">{children}</ul>
    </div>
  )
}

function Row({ x, cats, busy, lock, onCat, children }: { x: Item; cats: string[]; busy: boolean; lock: boolean; onCat: (c: string) => void; children: React.ReactNode }) {
  const file = x.id || x.src // the team's own file is only ever linked here, behind the sign-in
  return (
    <li className={`card flex flex-wrap items-center gap-3 p-3 ${x.hidden ? 'opacity-60' : ''}`} data-testid="sync-row">
      <a href={`https://drive.google.com/file/d/${file}/view`} target="_blank" rel="noreferrer" className="relative block h-[84px] w-[60px] shrink-0 overflow-hidden rounded-[12px] bg-surface-2" aria-label={`Open ${x.name}`}>
        <img src={`https://drive.google.com/thumbnail?id=${file}&sz=w200`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="h-full w-full object-cover" />
        <ExternalLink size={13} className="absolute bottom-1 right-1 rounded bg-black/60 p-0.5 text-white" aria-hidden />
      </a>
      <div className="min-w-0 flex-1 basis-[190px]">
        <p className="truncate text-[16px] font-semibold">{x.name}</p>
        <p className="line-clamp-2 text-[13px] text-ink-3">
          {x.date}
          {x.text && ` · ${x.text}`}
        </p>
        <select className="mt-1.5 h-10 max-w-full rounded-[12px] bg-surface-2 px-2 text-[16px]" value={x.category} disabled={lock} onChange={(e) => onCat(e.target.value)} aria-label="Business type">
          {!x.category && <option value="">Business type?</option>}
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {busy && <Loader2 size={18} className="animate-spin" />}
        {children}
      </div>
    </li>
  )
}
