import { Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Globe, Loader2, LogOut, RefreshCw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call, signInError } from './api'
import { loadTrack, notify, osSignIn, osSignOut, osUser, type Loaded } from './os'
import { countJobs, daysSince, FIRST_MONTH, istDay, matchSite, monthOf, noon, onDay, stepMonth, uploadReminder, type Ad, type SiteFile } from './osTrack'
import { Count, Fold } from './parts'

// /admin > DTS OS Sales Tracking: sale -> assign -> complete -> video upload -> website. Reads the OS; the only thing it sends there is the upload reminder (a DTS OS notification).

const say = (day: string, o: Intl.DateTimeFormatOptions) => new Date(noon(day)).toLocaleDateString('en-IN', { ...o, timeZone: 'Asia/Kolkata' })
const dayText = (day: string) => say(day, { day: 'numeric', month: 'short' })
const SYNC_FROM = Date.parse('2026-12-16T00:00:00+05:30') // the daily Drive sync knows file names only from this day (Code.gs START)
type Tile = 'sales' | 'assigned' | 'done' | 'uploaded' | 'pending' | 'site'
const KIND: Record<string, string> = { wishes: 'Wishes', promotional: 'Promotional', cinematic: 'Cinematic', bulk_ads: 'Bulk', social_media_management: 'Social media', poster: 'Poster', website: 'Website', logo: 'Logo', digital_marketing: 'Digital marketing', visiting_card: 'Visiting card', google_listing: 'Google listing', forever_invitations: 'Forever Invitations', social_accounts: 'Social accounts', custom: 'Custom', software: 'Software', banner: 'Banner' }
const date = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : '')
const ago = (ms: number) => ((n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`))(daysSince(ms))

export function SalesTracking() {
  const [who, setWho] = useState<string | null | undefined>(undefined)
  const [err, setErr] = useState('')
  const check = useCallback(() => {
    setErr('')
    osUser().then(setWho, (e) => setErr(signInError(e)))
  }, [])
  useEffect(check, [check])
  if (err) return <Problem text={err} onAgain={check} />
  if (who === undefined) return <Spin />
  return who === null ? <OsSignIn onDone={check} /> : <Board email={who} onOut={() => osSignOut().finally(() => setWho(null))} />
}

const Spin = () => (
  <div className="grid place-items-center py-16" role="status" aria-label="Loading">
    <Loader2 className="animate-spin" />
  </div>
)

function Problem({ text, onAgain }: { text: string; onAgain: () => void }) {
  return (
    <div className="card p-6 text-center" role="alert" data-testid="os-error">
      <p className="text-[16px]">{text}</p>
      <button type="button" className="btn-ghost mt-4" onClick={onAgain}>
        <RefreshCw size={18} /> Try again
      </button>
    </div>
  )
}

const input = 'mt-1.5 w-full rounded-[14px] bg-surface-2 px-4 py-3 text-[16px] outline-none ring-1 ring-[rgb(var(--line)/0.1)] focus:ring-2 focus:ring-[rgb(var(--accent))]'

function OsSignIn({ onDone }: { onDone: () => void }) {
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!id.trim() || !pw) return setErr('Please enter your OS email and password.')
    setBusy(true)
    setErr('')
    try {
      await osSignIn(id, pw)
      onDone()
    } catch (x) {
      setErr(signInError(x))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={go} noValidate className="card mx-auto max-w-[460px] p-7 sm:p-9" data-testid="os-signin">
      <h2 className="text-[26px] font-semibold tracking-[-0.03em]">Connect to DTS OS</h2>
      <p className="mt-2 text-[16px] text-ink-2">Use your Tech Admin email and password from DTS OS. You only do this once on this device.</p>
      <label className="mt-6 block text-[14px] font-semibold text-ink-2">
        OS email
        <input className={input} type="email" name="os-email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={id} onChange={(e) => setId(e.target.value)} data-testid="os-email" />
      </label>
      <label className="mt-4 block text-[14px] font-semibold text-ink-2">
        OS password
        <input className={input} type="password" name="os-password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="os-password" />
      </label>
      {err && (
        <p className="mt-4 text-[14px] text-[#ffb4ae]" role="alert">
          {err}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary mt-6 w-full" data-testid="os-submit">
        {busy && <Loader2 size={20} className="animate-spin" />} Connect
      </button>
    </form>
  )
}

/** The website's videos of this month, one day after another (the Google script answers slowly). */
function useSiteFiles(month: string, round: number) {
  const [state, setState] = useState<{ files: SiteFile[]; busy: boolean; failed: boolean }>({ files: [], busy: true, failed: false })
  const seen = useRef(new Map<string, SiteFile[]>())
  useEffect(() => {
    let off = false
    const go = async () => {
      setState((s) => ({ ...s, busy: true, failed: false }))
      try {
        const from = istDay(noon(monthOf(month).from) - 2 * 86_400_000)
        const to = istDay(noon(monthOf(month).to) + 4 * 86_400_000)
        const list = ((await call<{ days?: { date: string; live: number }[] }>({ action: 'status' })).days ?? []).filter((d) => d.live > 0 && d.date >= from && d.date <= to)
        const todo = list.filter((d) => seen.current.get(d.date)?.length !== d.live).map((d) => d.date)
        const show = (busy: boolean) => !off && setState({ files: list.flatMap((d) => seen.current.get(d.date) ?? []), busy, failed: false })
        show(todo.length > 0)
        const worker = async () => {
          for (let d = todo.shift(); d && !off; d = todo.shift()) {
            seen.current.set(d, (await call<{ items: SiteFile[] }>({ action: 'day', day: d })).items)
            show(true)
          }
        }
        await Promise.all([worker(), worker(), worker()])
        show(false)
      } catch {
        if (!off) setState((s) => ({ ...s, busy: false, failed: true }))
      }
    }
    go()
    return () => {
      off = true
    }
  }, [month, round])
  return state
}

function Board({ email, onOut }: { email: string; onOut: () => void }) {
  const today = istDay(Date.now())
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState('') // '' = the whole month
  const [tile, setTile] = useState<Tile>('pending')
  const [data, setData] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')
  const [round, setRound] = useState(0)
  const turn = useRef(0)
  const site = useSiteFiles(month, round)

  const load = useCallback(async (again: boolean) => {
    const me = ++turn.current
    setBusy(true)
    setErr('')
    try {
      const d = await loadTrack(month, again)
      if (me === turn.current) setData(d)
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      if (me === turn.current) setErr(code === 'permission-denied' ? 'This OS ID cannot see orders. Please connect with another OS admin ID.' : code === 'resource-exhausted' ? 'DTS OS has reached its free limit for today. Please look again tomorrow.' : 'No data came from DTS OS. Please check your internet and try again.')
    } finally {
      if (me === turn.current) setBusy(false)
    }
  }, [month])
  useEffect(() => {
    setData(null)
    load(false)
    // back on this page after a while: read the OS again by itself (loadTrack keeps what is younger than 5 minutes)
    const back = () => document.visibilityState === 'visible' && load(false)
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])

  const matched = useMemo(() => (data ? { ...data.track, jobs: matchSite(data.track.jobs, site.files) } : null), [data, site.files])
  const t = useMemo(() => matched && onDay(matched, day), [matched, day])
  const list = useMemo(() => {
    const jobs = t?.jobs ?? []
    const done = jobs.filter((a) => a.stage !== 'work')
    return { sales: t?.sales ?? [], assigned: jobs, done, uploaded: jobs.filter((a) => a.stage === 'uploaded'), pending: jobs.filter((a) => a.stage === 'pending'), site: done.filter((a) => a.video && a.doneAt >= SYNC_FROM) } satisfies Record<Tile, Ad[]>
  }, [t])
  const onSite = list.site.filter((a) => a.site).length
  const noFile = list.done.length - list.uploaded.length - list.pending.length
  const n = countJobs(list.assigned)
  const wait = list.sales.filter((a) => a.stage === 'wait').length
  const { from, to } = monthOf(month)
  const go = (by: number) => {
    setDay('')
    setMonth(stepMonth(month, by))
  }
  const pickDay = (d: string) => {
    if (d < `${FIRST_MONTH}-01` || d > today) return // half-typed dates too
    setMonth(d.slice(0, 7))
    setDay(d)
  }

  const tiles: [Tile, string, number, string][] = t
    ? [
        ['sales', 'Sales', t.sales.length, wait ? `${wait} not assigned yet` : t.sales.length ? 'All are assigned' : 'No sales'],
        ['assigned', 'Assigned', list.assigned.length, `${n.inProgress} In Progress${n.changes ? ` · ${n.changes} in changes` : ''}`],
        ['done', 'Completed', list.done.length, `${n.verified} Verified · ${n.toVerify} to verify`],
        ['uploaded', 'Uploaded', list.uploaded.length, noFile ? `${noFile} services need no upload` : 'Marked as in Drive'],
        ['pending', 'Not uploaded', list.pending.length, 'Completed, no file yet'],
        ['site', 'On the website', onSite, site.failed ? 'Website list did not load' : site.busy ? 'Looking…' : `of ${list.site.length} completed videos`],
      ]
    : []

  return (
    <section data-testid="os-board">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-full bg-surface-2 p-1" role="group" aria-label="Month">
          <button type="button" className="adm-step" aria-label="Previous month" disabled={month <= FIRST_MONTH} onClick={() => go(-1)}>
            <ChevronLeft size={20} />
          </button>
          <span className="min-w-[132px] text-center text-[16px] font-semibold" aria-live="polite" data-testid="os-month">{say(from, { month: 'long', year: 'numeric' })}</span>
          <button type="button" className="adm-step" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => go(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
        <div className={`flex h-[52px] items-center rounded-full ${day ? 'bg-white text-[#0b0b12]' : 'bg-surface-2'}`}>
          <label className="adm-date">
            <CalendarDays size={18} aria-hidden />
            <span data-testid="os-day">{day ? say(day, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pick a date'}</span>
            <input type="date" aria-label="Pick a date" min={`${FIRST_MONTH}-01`} max={today} value={day} onChange={(e) => pickDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* older browsers open it themselves */ } }} />
          </label>
          {day && (
            <button type="button" className="grid h-[52px] w-11 place-items-center pr-2" aria-label="Show the whole month" onClick={() => setDay('')}>
              <X size={18} />
            </button>
          )}
        </div>
        <button type="button" className="grid h-[52px] w-[52px] place-items-center rounded-full bg-surface-2" aria-label="Refresh" disabled={busy} data-testid="os-refresh" onClick={() => { load(true); setRound(round + 1) }}>
          <RefreshCw size={19} className={busy ? 'animate-spin' : ''} />
        </button>
        {data && <span className="text-[14px] text-ink-3">Updated {new Date(data.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</span>}
      </div>

      {err ? (
        <div className="mt-6">
          <Problem text={err} onAgain={() => load(true)} />
        </div>
      ) : !t ? (
        <Spin />
      ) : (
        <>
          <div className="adm-tiles mt-5" role="group" aria-label="Numbers">
            {tiles.map(([k, label, n, sub]) => (
              <button key={k} type="button" aria-pressed={tile === k} onClick={() => setTile(k)} className={`adm-tile ${k === 'pending' && n > 0 ? 'is-late' : ''}`} data-testid={`os-${k}`}>
                <span className="block text-[14px] font-semibold">{label}</span>
                <Count value={n} className="my-1 block text-[34px] font-semibold leading-none tracking-[-0.05em] sm:text-[42px]" />
                <span className="adm-tile-sub block text-[13px] leading-snug">{sub}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 max-w-[86ch] text-[14px] leading-relaxed text-ink-3" data-testid="os-same">
            To compare, open the DTS OS Tech Dashboard and choose {day ? `Day ${dayText(day)}` : `Range ${dayText(from)} – ${dayText(to)}`}: <b className="text-ink-2">Verified {n.verified}</b>, <b className="text-ink-2">In Progress {n.inProgress}</b>, <b className="text-ink-2">Total Videos {n.clips}</b>. There, "Total Videos" counts the clips inside verified ads. Here, one ad counts as one.
            {t.removed.length > 0 && ` Cancelled or deleted orders, not counted: ${t.removed.length}.`}
            {t.others.length > 0 && ` Jobs of people outside your team, not counted: ${t.others.length}.`}
          </p>
          <People key={tile + month + day} tile={tile} ads={list[tile]} title={tiles.find((x) => x[0] === tile)![1]} siteKnown={!site.busy && !site.failed} />
        </>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-ink-3">
        <span>DTS OS: {email}</span>
        <button type="button" onClick={onOut} className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-ink-2 underline-offset-4 hover:underline" data-testid="os-signout">
          <LogOut size={16} /> Use another ID
        </button>
        <Send to={null} label="Send me a test notification" text={() => ({ title: 'Test: upload reminder', message: 'This is how the upload reminder looks in DTS OS. Nobody else got this.' })} id="os-test" />
      </div>
    </section>
  )
}

const HINT: Record<Tile, string> = {
  sales: 'Who made how many sales and where each sale stands now.',
  assigned: 'How many jobs each person has. Posters and services are included, as in DTS OS.',
  done: 'Finished jobs, and whether the file is uploaded.',
  uploaded: 'Jobs where the person tapped "It\'s uploaded" in DTS OS.',
  pending: 'The job is finished but the file is not in Drive. Remind sends a DTS OS notification to that person.',
  site: 'Videos finished since 16 Dec, when the daily sync started, found by their file name. Personal wishes and duplicates are never put on the website, and a file with a different name is not found here.',
}

/** The chosen number, person by person: who has the most comes first. */
function People({ tile, ads, title, siteKnown }: { tile: Tile; ads: Ad[]; title: string; siteKnown: boolean }) {
  const groups = useMemo(() => {
    const m = new Map<string, { id: string; name: string; ads: Ad[] }>()
    for (const a of ads) {
      const name = tile === 'sales' ? a.seller || 'No name' : a.member
      const key = tile === 'sales' ? name : a.memberId || name
      const g = m.get(key) ?? { id: tile === 'sales' ? '' : a.memberId, name, ads: [] }
      g.ads.push(a)
      m.set(key, g)
    }
    const at = (a: Ad) => a.doneAt || a.soldAt
    for (const g of m.values()) g.ads.sort((a, b) => (tile === 'pending' ? at(a) - at(b) : tile === 'site' && !a.site !== !b.site ? (a.site ? 1 : -1) : at(b) - at(a)))
    return [...m.values()].sort((a, b) => b.ads.length - a.ads.length)
  }, [ads, tile])
  return (
    <div className="mt-10">
      <h2 className="text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]">{title}</h2>
      <p className="mt-1 max-w-[68ch] text-[15px] text-ink-3">{HINT[tile]}</p>
      {groups.length === 0 && (
        <p className="card mt-5 flex items-center gap-3 p-5 text-[16px]" data-testid="os-empty">
          {tile === 'pending' && <Check size={20} className="shrink-0 text-[#7fe0a7]" />} {tile === 'pending' ? 'Every finished job is uploaded.' : 'Nothing here for these dates.'}
        </p>
      )}
      <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
        {groups.map((g, i) => (
          <PersonRow key={g.id || g.name} g={g} tile={tile} first={i === 0} siteKnown={siteKnown} />
        ))}
      </ul>
    </div>
  )
}

/** One press = one DTS OS notification. What happened stays written on the button. */
function Send({ to, label, aria, text, id }: { to: string | null; label: string; aria?: string; text: () => { title: string; message: string }; id: string }) {
  const [state, setState] = useState<'' | 'busy' | 'sent' | 'bell' | 'failed'>('')
  const go = async () => {
    setState('busy')
    try {
      setState((await notify(to, text())) ? 'sent' : 'bell')
    } catch {
      setState('failed')
    }
  }
  const done = state === 'sent' || state === 'bell'
  return (
    <span className="flex shrink-0 flex-col items-end">
      <button type="button" onClick={go} disabled={state === 'busy' || done} aria-label={state ? undefined : aria} data-testid={id} className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[15px] font-semibold ${done ? 'bg-[#3ccf83]/15 text-[#8ce8b4]' : 'bg-white text-[#0b0b12]'}`}>
        {state === 'busy' ? <Loader2 size={18} className="animate-spin" /> : done ? <Check size={18} /> : <Bell size={18} />} {done ? 'Sent' : state === 'failed' ? 'Try again' : label}
      </button>
      {(state === 'bell' || state === 'failed') && <span className="mt-1 text-[13px] text-ink-3" role="status">{state === 'bell' ? 'In the DTS OS bell only' : 'Not sent'}</span>}
    </span>
  )
}

function PersonRow({ g, tile, first, siteKnown }: { g: { id: string; name: string; ads: Ad[] }; tile: Tile; first: boolean; siteKnown: boolean }) {
  const [open, setOpen] = useState(first)
  const late = g.ads.filter((a) => a.stage === 'pending').length
  const oldest = tile === 'pending' ? Math.min(...g.ads.map((a) => a.doneAt || Infinity)) : 0
  const note = tile === 'pending' ? `Oldest: ${ago(oldest)}` : tile === 'site' ? `${g.ads.filter((a) => a.site).length} on the website` : late ? `${late} not uploaded` : ''
  return (
    <li className="card overflow-hidden !rounded-[26px]" data-testid="os-person">
      <div className="flex items-center gap-2 pr-3">
        <button type="button" className="flex min-h-[76px] min-w-0 flex-1 items-center gap-4 px-4 py-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={`adm-count grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-[19px] font-semibold ${tile === 'pending' ? 'bg-[#ff6b5e]/15 text-[#ffb4ae]' : 'bg-white/5'}`}>{g.ads.length}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px]">{g.name}</span>
            {note && <span className="block text-[14px] text-ink-3">{note}</span>}
          </span>
          <ChevronDown size={22} className={`shrink-0 text-ink-3 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>
        {tile === 'pending' && g.id && (
          <Send to={g.id} label="Remind" aria={`Remind ${g.name} in DTS OS`} text={() => uploadReminder(g.ads)} id="os-remind" />
        )}
      </div>
      <Fold open={open}>
        <ul className="grid gap-px px-4 pb-4">
          {g.ads.map((a) => (
            <AdRow key={a.key} a={a} tile={tile} siteKnown={siteKnown} />
          ))}
        </ul>
      </Fold>
    </li>
  )
}

function AdRow({ a, tile, siteKnown }: { a: Ad; tile: Tile; siteKnown: boolean }) {
  const stage = { wait: 'Not assigned', work: 'In progress', pending: 'Not uploaded', uploaded: 'Uploaded', done: 'Completed' }[a.stage]
  const when = a.stage === 'wait' ? `Sale ${ago(a.soldAt)}` : a.stage === 'work' ? `${a.seller ? 'Sale' : 'Assigned'} ${date(a.soldAt)}` : a.stage === 'pending' ? `Completed ${date(a.doneAt)} · ${ago(a.doneAt)}` : a.stage === 'done' ? (a.doneAt ? `Completed ${date(a.doneAt)}` : `Sale ${date(a.soldAt)}`) : `Uploaded ${date(a.uploadedAt)}`
  const who = tile === 'sales' ? a.member : a.seller && `Sale: ${a.seller}`
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.07] py-3" data-testid="os-ad">
      <div className="min-w-[180px] flex-1">
        <p className="break-words text-[16px] font-semibold leading-snug">
          {a.code && <span className="adm-count mr-2 text-[14px] text-ink-3">{a.code}</span>}
          {a.business}
        </p>
        <p className="text-[14px] text-ink-3">{[KIND[a.category] ?? a.category, who, when].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex flex-wrap gap-1.5 text-[13px] font-semibold">
        {tile !== 'pending' && <span className={`rounded-full px-3 py-1 ${a.stage === 'pending' || a.stage === 'wait' ? 'bg-[#ff6b5e]/15 text-[#ffb4ae]' : a.stage === 'uploaded' ? 'bg-[#3ccf83]/15 text-[#8ce8b4]' : 'bg-white/[0.07] text-ink-2'}`}>{stage}</span>}
        {a.site ? (
          <a href={`https://drive.google.com/file/d/${a.site.id}/view`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#8587e3]/20 px-3 py-1 text-[#c9caff]" title={a.site.sure ? 'The job ID is in the file name' : 'Found by the business name'}>
            <Globe size={14} /> {a.site.sure ? 'On the website' : 'On the website (by name)'}
          </a>
        ) : (
          tile === 'site' && siteKnown && <span className="rounded-full bg-white/[0.07] px-3 py-1 text-ink-2">Not found on the website</span>
        )}
      </div>
    </li>
  )
}
