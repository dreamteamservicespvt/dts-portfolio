import { ChevronDown, Loader2, Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call } from './api'
import { EyeButton, Fan, Fold, Poster, Toast } from './parts'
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
  festival?: string // '' = not a festival video; missing while the Google script is an older version
  price?: number | null // package: from the file name or the admin (0 = no tag); null = by length
  priceSet?: boolean // the admin chose it
  language?: string // Telugu, Hindi, Tamil, Kannada or English: file or folder name, the letters on screen, else Telugu
  languageSet?: boolean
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
  fest?: number
  now: string
  error: string
  pausedUntil?: number
  endedAt?: number
}
interface DayInfo {
  date: string
  found?: number // every video the team put in Drive that day
  live: number
  skipped: number
  fest?: number // of the live ones, festival (New Year) videos
}
interface View {
  run: Run | null
  busy?: boolean
  live: number
  found?: number
  fest?: number
  festivals?: string[]
  languages?: string[]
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
  return `${ist.getUTCHours() < 14 ? 'today' : 'tomorrow'} 2 PM`
}
const msToSync = () => {
  const t = (Date.now() + 5.5 * 3_600_000) % 86_400_000
  return (14 * 3_600_000 - t + 86_400_000) % 86_400_000
}
const reason = (why: string) =>
  /^AI (429|5\d\d)/.test(why) ? 'Google AI is busy right now.' : /^AI 40[13]/.test(why) ? 'The AI key is not working. Please tell the developer.' : why === 'No picture yet' ? 'Google has not made the video picture yet.' : why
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
        <h2 className="text-[22px] font-bold">One-time setup is not done yet</h2>
        <p className="mt-2 text-[16px] text-ink-2">Once the Google script is connected, new videos come in by themselves every day.</p>
      </div>
    )

  const run = v?.run
  const waiting = paused(run)
  const active = !waiting && (going || !!run?.active)
  const pct = !run ? 0 : !run.active ? 100 : run.phase === 'scan' || !run.total ? 0 : Math.round((run.done / run.total) * 100)
  const scanning = active && (!run?.active || run.phase === 'scan')
  return (
    <section className="grid gap-10">
      <div className="card relative overflow-hidden p-5 sm:p-8">
        <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10">
          <Ring pct={pct} live={active} spin={scanning}>
            {active && !scanning ? (
              <span className="adm-count text-[40px] font-semibold tracking-[-0.05em]">{pct}%</span>
            ) : scanning ? (
              <Search size={38} className="animate-pulse text-accent-ink" />
            ) : (
              <Clock />
            )}
          </Ring>
          <div className="min-w-0 text-center sm:text-left">
            <h2 className="text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]" data-testid="sync-title">
              Next sync: {nextSync()}
            </h2>
            <p className="mt-1.5 text-[16px] text-ink-2">New videos in the team Drive go on the website by themselves every day.</p>
            {(active || run) && (
              <div className="mt-5" aria-live="polite">
                <p className="text-[18px] font-semibold tabular-nums" data-testid="sync-text">
                  {waiting && run
                    ? `${run.done} / ${run.total} done · paused for a moment`
                    : scanning
                      ? 'Looking for new videos in Drive…'
                      : active && run
                        ? `${run.done} / ${run.total} done · ${run.total - run.done} left · ${pct}%`
                        : run?.added
                          ? `${run.added} new ${run.added === 1 ? 'video' : 'videos'} added to the website${run.fest ? ` · ${run.fest} in New Year` : ''}`
                          : 'Everything is up to date. No new videos'}
                </p>
                {waiting && <p className="mt-1 text-[14px] text-ink-3">{reason(run?.error ?? '')} It goes on by itself within 10 minutes. You don't need to do anything.</p>}
                {active && run?.now && !scanning && <p className="mt-1 truncate text-[14px] text-ink-3">{run.now}</p>}
                {active && !scanning && <p className="mt-1 text-[14px] text-ink-3">You can close this page. It will finish by itself.</p>}
                {!active && !waiting && run && (
                  <p className="mt-1 text-[14px] text-ink-3">
                    {[run.endedAt && new Date(run.endedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), run.check && `${run.check} need a business type`, run.skipped && `${run.skipped} skipped (personal / duplicate)`, run.held && `${run.held} waiting for their date`, run.failed && `${run.failed} will be tried again`].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            )}
            {err && (
              <p className="mt-3 rounded-2xl bg-red-500/10 px-4 py-3 text-[15px] text-[#ffb4ae]" role="alert" data-testid="sync-error">
                {err}
              </p>
            )}
          </div>
        </div>
      </div>

      {!v && !err && (
        <div className="grid place-items-center py-10">
          <Loader2 className="animate-spin" />
        </div>
      )}
      {v?.days && v.days.length > 0 && (
        <div>
          <h2 className="flex items-baseline gap-3 text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]">
            Videos by day <span className="adm-count text-[17px] text-ink-3">{v.live}</span>
          </h2>
          {v.found !== undefined && (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:max-w-[560px]" data-testid="sync-totals">
              <Stat n={v.found} label="Found in Drive" />
              <Stat n={v.live} label="On the website" />
              <Stat n={v.fest ?? 0} label="In New Year" />
            </div>
          )}
          <p className="text-[15px] text-ink-3">A hidden video leaves the website within 1-2 minutes.</p>
          <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
            {v.days.map((d, i) => (
              <Day key={d.date} d={d} first={i === 0} cats={v.categories} fests={v.festivals} langs={v.languages} lock={active} onView={setV} />
            ))}
          </ul>
        </div>
      )}
      {v && v.check.length > 0 && (
        <List title="Choose a business type" n={v.check.length} hint="The AI could not tell the business type. Choose one and the video goes on the website." posters>
          {v.check.map((x, i) => (
            <Row key={x.src} x={x} i={i} cats={v.categories} lock={!!saving || active} onCat={(category) => change(x.src, { what: 'show', src: x.src, category })}>
              {saving === x.src && <Loader2 className="absolute right-4 top-4 animate-spin" />}
            </Row>
          ))}
        </List>
      )}
      {v && v.held.length > 0 && (
        <List title="Waiting for their date" n={v.held.length} hint="The client's post date has not come yet. They go live by themselves on that day.">
          {v.held.map((x) => (
            <li key={x.src} className="card flex justify-between gap-3 p-4 text-[15px]">
              <span className="truncate font-semibold">{x.name}</span>
              <span className="shrink-0 text-ink-3">{x.why}</span>
            </li>
          ))}
        </List>
      )}
      {v && v.failed.length > 0 && (
        <List title="Not added" n={v.failed.length} hint="These are tried again by themselves in an hour.">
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
function Day({ d, first, cats, fests, langs, lock, onView }: { d: DayInfo; first: boolean; cats: string[]; fests?: string[]; langs?: string[]; lock: boolean; onView: (v: View) => void }) {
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
      onView(await call<View>({ action: 'set', ...body })) // the day's counts (In New Year ...) follow at once
      await load()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving('')
    }
  }
  return (
    <li className="card overflow-hidden !rounded-[26px]" data-testid="sync-day">
      <button type="button" className="flex min-h-[88px] w-full items-center gap-4 px-4 py-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Fan ids={items?.slice(0, 3).map((x) => x.id) ?? []} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px]">{dayName(d.date)}</span>
          <span className="block text-[14px] text-ink-3" data-testid="sync-day-counts">
            {d.found !== undefined ? `${d.found} in Drive · ${d.live} on the website${d.fest ? ` · ${d.fest} in New Year` : ''}` : `${d.live} ${d.live === 1 ? 'video' : 'videos'}`}
          </span>
          {d.skipped > 0 && <span className="block text-[13px] text-ink-3">+ {d.skipped} not on the website (personal / duplicate)</span>}
        </span>
        <ChevronDown size={22} className={`shrink-0 text-ink-3 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Toast text={err} bad />
      <Fold open={open}>
        {!items && d.live > 0 && <Loader2 className="mx-auto my-8 animate-spin" />}
        <ul className="adm-posters px-3 pb-4 pt-1">
          {items?.map((x, i) => (
            <Row key={x.src} x={x} i={i} cats={cats} lock={!!saving || lock} onCat={(category) => change(x.src, { what: 'category', src: x.src, category })}>
              <EyeButton hidden={x.hidden} busy={saving === x.src} lock={!!saving || lock} showLabel="Unhide" onFlip={(hide) => change(x.src, { what: hide ? 'hide' : 'unhide', id: x.id })} data-testid="sync-hide" />
              {fests && x.festival !== undefined && (
                <select className="mt-2 h-11 w-full rounded-full bg-surface-2 px-4 text-[16px] ring-1 ring-[rgb(var(--line)/0.1)]" value={x.festival} disabled={!!saving || lock} onChange={(e) => change(x.src, { what: 'festival', src: x.src, festival: e.target.value })} aria-label="Festival" data-testid="sync-festival">
                  <option value="">Not a festival</option>
                  {fests.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              )}
              {x.festival && x.price !== undefined && (
                <select className="mt-2 h-11 w-full rounded-full bg-surface-2 px-4 text-[16px] ring-1 ring-[rgb(var(--line)/0.1)]" value={x.priceSet ? String(x.price) : ''} disabled={!!saving || lock} onChange={(e) => change(x.src, { what: 'price', src: x.src, price: e.target.value })} aria-label="Price" data-testid="sync-price">
                  <option value="">Price: automatic{x.price ? ` (file name ₹${x.price})` : ' (length)'}</option>
                  <option value="499">₹499 · 2 clips</option>
                  <option value="999">₹999 · 4 clips</option>
                  <option value="1499">₹1499 · 6 clips</option>
                  <option value="0">No price tag</option>
                </select>
              )}
              {langs && x.language !== undefined && (
                <select className="mt-2 h-11 w-full rounded-full bg-surface-2 px-4 text-[16px] ring-1 ring-[rgb(var(--line)/0.1)]" value={x.languageSet ? x.language : ''} disabled={!!saving || lock} onChange={(e) => change(x.src, { what: 'language', src: x.src, language: e.target.value })} aria-label="Language" data-testid="sync-language">
                  <option value="">Language: automatic ({x.language})</option>
                  {langs.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
            </Row>
          ))}
        </ul>
      </Fold>
    </li>
  )
}

/** The way to the next 2 PM as a ring; while a sync runs, how far it is. */
function Ring({ pct, live, spin, children }: { pct: number; live: boolean; spin: boolean; children: React.ReactNode }) {
  const C = 2 * Math.PI * 88
  const day = 1 - msToSync() / 86_400_000
  const at = spin ? 0.22 : live ? pct / 100 : day
  return (
    <div className="relative mx-auto grid h-[196px] w-[196px] place-items-center" role={live ? 'progressbar' : undefined} aria-valuemin={live ? 0 : undefined} aria-valuemax={live ? 100 : undefined} aria-valuenow={live && !spin ? pct : undefined} aria-label={live ? 'Sync progress' : undefined}>
      <svg viewBox="0 0 196 196" className={`absolute inset-0 -rotate-90 ${spin ? 'animate-[spin_1.6s_linear_infinite]' : ''}`} aria-hidden>
        <circle cx="98" cy="98" r="88" fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth="9" />
        <motion.circle cx="98" cy="98" r="88" fill="none" stroke="#8587e3" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - Math.max(0.01, at)) }} transition={{ duration: 1.1, ease: [0.23, 1, 0.32, 1] }} />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

/** Counts down to the next sync. */
function Clock() {
  const [left, setLeft] = useState(msToSync)
  useEffect(() => {
    const t = window.setInterval(() => setLeft(msToSync()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const s = Math.floor(left / 1000)
  const two = (x: number) => String(x).padStart(2, '0')
  return (
    <span aria-hidden>
      <span className="adm-count block text-[27px] font-semibold tracking-[-0.05em]">
        {two(Math.floor(s / 3600))}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}
      </span>
      <span className="text-[13px] text-ink-3">left</span>
    </span>
  )
}

function List({ title, n, hint, posters = false, children }: { title: string; n: number; hint: string; posters?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="flex items-baseline gap-3 text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]">
        {title} <span className="adm-count text-[17px] text-ink-3">{n}</span>
      </h2>
      <p className="text-[15px] text-ink-3">{hint}</p>
      <ul className={`mt-5 ${posters ? 'adm-posters' : 'grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2'}`}>{children}</ul>
    </div>
  )
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="card !rounded-2xl px-4 py-3">
      <p className="adm-count text-[26px] font-semibold tabular-nums tracking-[-0.03em]">{n.toLocaleString('en-IN')}</p>
      <p className="text-[13px] text-ink-3">{label}</p>
    </div>
  )
}

function Row({ x, i, cats, lock, onCat, children }: { x: Item; i: number; cats: string[]; lock: boolean; onCat: (c: string) => void; children: React.ReactNode }) {
  const file = x.id || x.src // the team's own file is only ever linked here, behind the sign-in
  return (
    <Poster v={{ id: file, name: x.name, note: [x.date, x.text].filter(Boolean).join(' · '), pic: `https://drive.google.com/thumbnail?id=${file}&sz=w400`, link: `https://drive.google.com/file/d/${file}/view` }} i={i} off={x.hidden} data-testid="sync-row">
      {children}
      <select className="mt-2 h-11 w-full rounded-full bg-surface-2 px-4 text-[16px] ring-1 ring-[rgb(var(--line)/0.1)]" value={x.category} disabled={lock} onChange={(e) => onCat(e.target.value)} aria-label="Business type">
        {!x.category && <option value="">Business type?</option>}
        {cats.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </Poster>
  )
}
