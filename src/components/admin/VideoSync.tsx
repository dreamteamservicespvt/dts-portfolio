import { ChevronDown, ExternalLink, Eye, EyeOff, Folder, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call } from './api'
import { VideoLibrary } from './VideoLibrary'

// /admin > Videos. No button (founder, 29 Dec): the Google script syncs by itself every day at 2 PM (scripts/drive-sync/Code.gs).
// This page shows how far a run is (and moves it along while open), and is the place to check, hide or re-sort videos.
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
  pausedUntil?: number
  endedAt?: number
}
interface DayInfo {
  date: string
  live: number
  skipped: number
}
interface View {
  run: Run | null
  busy?: boolean
  live: number
  check: Item[]
  held: Item[]
  failed: Item[]
  hidden?: Item[] // hidden videos the sync added
  days?: DayInfo[] // missing only while the Google script is an older version
  categories: string[]
  searchReady: number
  searchLeft: number
}

/** Something stopped it (mostly Google's AI being busy): the script goes on by itself within 10 minutes. */
const paused = (r?: Run | null) => !!r?.active && (r.pausedUntil ?? 0) > Date.now()
const dayName = (iso: string) => new Date(`${iso}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
/** The script's daily trigger: 2 PM in India (Google starts it within about 15 minutes). */
function nextSync() {
  const ist = new Date(Date.now() + 5.5 * 3_600_000)
  return `${ist.getUTCHours() < 14 ? 'ee roju' : 'repu'} 2 PM`
}
const reason = (why: string) =>
  /^AI (429|5\d\d)/.test(why) ? 'Google AI ippudu busy ga undi.' : /^AI 40[13]/.test(why) ? 'AI key panicheyyatledu, developer ki cheppandi.' : why === 'No picture yet' ? 'Google inka video picture ready cheyyaledu.' : why
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const NONE: string[] = []

export function VideoSync() {
  const [v, setV] = useState<View | null>(null)
  const [err, setErr] = useState('')
  const [going, setGoing] = useState(false)
  const [saving, setSaving] = useState('')
  const alive = useRef(true)
  const looping = useRef(false)

  /** Keep asking for the next part until the run is over. Survives short network drops. */
  const follow = useCallback(async () => {
    if (looping.current) return
    looping.current = true
    setGoing(true)
    setErr('')
    let fails = 0
    while (alive.current) {
      try {
        const x = await call<View>({ action: 'step' })
        fails = 0
        if (!alive.current) break
        setV(x)
        if (!x.run?.active) break
        if (paused(x.run)) await wait(30_000)
        else if (x.busy) await wait(3000)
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
    call<View>({ action: 'status' })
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
      setV(await call<View>({ action: 'set', ...body }))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving('')
    }
  }

  const off = useMemo(() => (v?.hidden ?? []).map((x) => ({ id: x.id, category: x.category, date: x.date, desc: x.text })), [v?.hidden])
  const dayKey = v?.days?.map((d) => d.date).join() ?? ''
  const skipDays = useMemo(() => dayKey.split(','), [dayKey])

  if (err === 'setup')
    return (
      <div className="card mt-6 p-7 text-center" data-testid="sync-setup">
        <h2 className="text-[22px] font-bold">Okkasaari setup inka avvaledu</h2>
        <p className="mt-2 text-[16px] text-ink-2">Google script connect ayyaka videos roju automatic ga vasthayi.</p>
      </div>
    )

  const run = v?.run
  const waiting = paused(run)
  const active = !waiting && (going || !!run?.active)
  const pct = !run ? 0 : !run.active ? 100 : run.phase === 'scan' || !run.total ? 0 : Math.round((run.done / run.total) * 100)
  const scanning = active && (!run?.active || run.phase === 'scan')
  return (
    <section className="mt-6 grid gap-5">
      <div className="card p-6 text-center sm:p-9">
        <h2 className="text-[22px] font-bold" data-testid="sync-title">
          Next sync: {nextSync()}
        </h2>
        <p className="mt-1 text-[15px] text-ink-2">Roju 2 PM ki team Drive lo kotha videos website lo automatic ga vasthayi. Meeru emi nokkakkarledu.</p>
        {(active || run) && (
          <div className="mx-auto mt-6 max-w-[560px]" aria-live="polite">
            <div className="h-3.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={scanning ? undefined : pct} aria-label="Sync progress">
              <div className={`bg-grad h-full rounded-full transition-[width] duration-700 ${scanning ? 'w-full animate-pulse opacity-60' : ''}`} style={scanning ? undefined : { width: `${pct}%` }} />
            </div>
            <p className="mt-3 text-[18px] font-bold tabular-nums" data-testid="sync-text">
              {waiting && run
                ? `${run.done} / ${run.total} ayyayi · konchem sepu aagindi`
                : scanning
                ? 'Drive lo kotha videos vethukuthundi…'
                : active && run
                  ? `${run.done} / ${run.total} ayyayi · inka ${run.total - run.done} · ${pct}%`
                    : run?.added
                      ? `${run.added} kotha videos website lo add ayyayi`
                      : 'Anni up to date. Kotha videos levu'}
            </p>
            {waiting && <p className="mt-1 text-[14px] text-ink-3">{reason(run?.error ?? '')} 10 nimishallo adhe malli continue avuthundi, meeru emi cheyyakkarledu.</p>}
            {active && run?.now && !scanning && <p className="mt-1 truncate text-[14px] text-ink-3">{run.now}</p>}
            {active && !scanning && <p className="mt-1 text-[14px] text-ink-3">Page close chesina parledu, adhe poorthi chesthundi.</p>}
            {!active && !waiting && run && (
              <p className="mt-1 text-[14px] text-ink-3">
                {[run.endedAt && new Date(run.endedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), run.check && `${run.check} business type cheppali`, run.skipped && `${run.skipped} skip (personal / duplicate)`, run.held && `${run.held} date kosam waiting`, run.failed && `${run.failed} malli try avuthayi`].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        )}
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
      {v?.days && v.days.length > 0 && (
        <div>
          <h2 className="text-[20px] font-bold">
            Roju videos <span className="text-ink-3">({v.live})</span>
          </h2>
          <p className="text-[14px] text-ink-3">Team Drive lo pettina roju prakaram. Hide chesthe 1-2 nimishallo website nunchi pothundi.</p>
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
            {v.days.map((d, i) => (
              <Day key={d.date} d={d} first={i === 0} cats={v.categories} lock={active} />
            ))}
          </ul>
        </div>
      )}
      {v && v.check.length > 0 && (
        <List title="Business type cheppandi" n={v.check.length} hint="Veetiki Google picture ivvaledu, anduke AI ki type teliyaledu.">
          {v.check.map((x) => (
            <Row key={x.src} x={x} cats={v.categories} busy={saving === x.src} lock={!!saving || active} onCat={(category) => change(x.src, { what: 'show', src: x.src, category })}>
              {null}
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
        <List title="Add avvaledu" n={v.failed.length} hint="Oka gantalo adhe malli try avuthundi.">
          {v.failed.map((x) => (
            <li key={x.src} className="card p-4 text-[15px]">
              <p className="truncate font-semibold">{x.name}</p>
              <p className="text-[13px] text-ink-3">{reason(x.why)}</p>
            </li>
          ))}
        </List>
      )}
      {(v || err) && <VideoLibrary off={off} skipDays={dayKey ? skipDays : NONE} lock={active} />}
    </section>
  )
}

/** One day = one folder. Its videos load when it is opened (and again when a sync adds some). */
function Day({ d, first, cats, lock }: { d: DayInfo; first: boolean; cats: string[]; lock: boolean }) {
  const [open, setOpen] = useState(first)
  const [items, setItems] = useState<Item[] | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState('')
  const load = useCallback(async () => {
    try {
      setItems((await call<{ items: Item[] }>({ action: 'day', day: d.date })).items)
      setErr('')
      return true
    } catch {
      return false
    }
  }, [d.date])
  // a dropped network is not the founder's problem: the list stays (or the spinner) and it asks again
  useEffect(() => {
    if (!open) return
    let timer = 0
    let off = false
    const go = async () => {
      if (!(await load()) && !off) timer = window.setTimeout(go, 5000)
    }
    go()
    return () => {
      off = true
      window.clearTimeout(timer)
    }
  }, [open, load, d.live])
  const change = async (src: string, body: Record<string, unknown>) => {
    setSaving(src)
    try {
      await call<View>({ action: 'set', ...body })
      await load()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving('')
    }
  }
  return (
    <li className="card overflow-hidden" data-testid="sync-day">
      <button type="button" className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Folder size={22} className="shrink-0 text-ink-3" />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">{dayName(d.date)}</span>
          {d.skipped > 0 && <span className="block text-[13px] text-ink-3">+ {d.skipped} website lo levu (personal / duplicate)</span>}
        </span>
        <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink-2">
          {d.live} {d.live === 1 ? 'video' : 'videos'}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-ink-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-2 pb-2">
          {err && (
            <p className="px-3 pb-3 text-[14px] text-red-600" role="alert">
              {err}
            </p>
          )}
          {!items && !err && d.live > 0 && <Loader2 className="mx-auto my-5 animate-spin" />}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
            {items?.map((x) => (
              <Row key={x.src} x={x} cats={cats} busy={saving === x.src} lock={!!saving || lock} onCat={(category) => change(x.src, { what: 'category', src: x.src, category })}>
                <button type="button" className="btn-ghost min-h-[44px] px-4 text-[15px]" disabled={!!saving || lock} onClick={() => change(x.src, { what: x.hidden ? 'unhide' : 'hide', id: x.id })} data-testid="sync-hide">
                  {x.hidden ? <Eye size={17} /> : <EyeOff size={17} />} {x.hidden ? 'Unhide' : 'Hide'}
                </button>
              </Row>
            ))}
          </ul>
        </div>
      )}
    </li>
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
