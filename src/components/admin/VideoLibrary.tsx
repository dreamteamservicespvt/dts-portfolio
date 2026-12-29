import { ChevronDown, Loader2, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { VIDEO_CATS, type AdVideo } from '../../lib/videos'
import { call, errText, setPageVideo } from './api'
import { PAGE_VIDEO_IDS } from './PageVideos'
import { Count, Fan, Fold, Toast, VideoCard } from './parts'

// Every video of /ads/videos since the first upload (the bundled list + what the sync added), in day folders, each with Hide / Show.
type Lib = Pick<AdVideo, 'id' | 'category' | 'date' | 'duration' | 'desc'>
type State = 'all' | 'on' | 'off'
const PAGE = 40
const dayName = (iso: string) => (iso ? new Date(`${iso}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : 'Date ledu')
const n = (x: number) => x.toLocaleString('en-IN')

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json() as Promise<T>
}

/** `off`: hidden videos the sync added (the public list leaves them out). `skipDays`: days that already have their own folder above. */
export function VideoLibrary({ off, skipDays, lock }: { off: Lib[]; skipDays: string[]; lock: boolean }) {
  const [base, setBase] = useState<Lib[] | null>(null)
  const [hidden, setHidden] = useState<Set<string> | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState('')
  const [cat, setCat] = useState('')
  const [state, setState] = useState<State>('all')
  const [q, setQ] = useState('')
  const [found, setFound] = useState<string[] | null>(null) // search by meaning, best first
  const [more, setMore] = useState(PAGE)
  const [days, setDays] = useState(15)

  useEffect(() => {
    let live = true
    Promise.allSettled([get<Lib[]>('/data/videos.json'), get<{ videos: Lib[]; hidden: string[] }>(`/api/videos?t=${Date.now()}`)]).then(([old, fresh]) => {
      if (!live) return
      const f = fresh.status === 'fulfilled' && Array.isArray(fresh.value.videos) && Array.isArray(fresh.value.hidden) ? fresh.value : null
      if (old.status === 'fulfilled') setBase([...(f?.videos ?? []), ...old.value])
      if (f) setHidden(new Set(f.hidden))
      if (old.status === 'rejected' || !f) setErr('Videos details konni raaledu. Page refresh cheyyandi.')
    })
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    setFound(null)
    if (q.trim().length < 3) return
    let live = true
    const t = window.setTimeout(() => {
      get<{ ids?: string[] }>(`/api/search?q=${encodeURIComponent(q.trim())}`).then(
        (j) => live && setFound(j.ids ?? []),
        () => live && setFound([]),
      )
    }, 500)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [q])

  const all = useMemo(() => {
    const have = new Set(base?.map((v) => v.id))
    return [...(base ?? []), ...(base ? off.filter((v) => !have.has(v.id)) : [])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  }, [base, off])
  const isOff = (id: string) => hidden?.has(id) ?? false
  // hidden synced videos come with the sync status, not with the public list
  useEffect(() => {
    if (off.length) setHidden((h) => (h && off.some((v) => !h.has(v.id)) ? new Set([...h, ...off.map((v) => v.id)]) : h))
  }, [off, base])

  const words = q.trim().toLowerCase()
  const filtering = !!cat || state !== 'all' || !!words
  const list = useMemo(() => {
    let l = all.filter((v) => (!cat || v.category === cat) && (state === 'all' || (hidden?.has(v.id) ?? false) === (state === 'off')))
    if (words) {
      const rank = new Map((found ?? []).map((id, i) => [id, i]))
      const text = (v: Lib) => `${v.category} ${v.desc ?? ''} ${v.date ?? ''} ${v.date ? dayName(v.date) : ''}`.toLowerCase()
      l = l.filter((v) => rank.has(v.id) || text(v).includes(words)).sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6))
    }
    return l
  }, [all, cat, state, words, found, hidden])
  const folders = useMemo(() => {
    const m = new Map<string, Lib[]>()
    for (const v of all) {
      const d = v.date ?? ''
      if (!skipDays.includes(d)) m.set(d, [...(m.get(d) ?? []), v])
    }
    return [...m]
  }, [all, skipDays])

  const flip = async (id: string, hide: boolean) => {
    setSaving(id)
    setErr('')
    try {
      await call({ action: 'set', what: hide ? 'hide' : 'unhide', id })
      setHidden((h) => {
        const x = new Set(h)
        if (hide) x.add(id)
        else x.delete(id)
        return x
      })
      if (PAGE_VIDEO_IDS.has(id)) await setPageVideo(id, hide) // the same video also plays on Home / Clients
    } catch (e) {
      setErr(errText(e))
    } finally {
      setSaving('')
    }
  }
  const card = (v: Lib, i: number) => (
    <VideoCard key={v.id} i={i % PAGE} id={v.id} name={v.category} note={[v.date && dayName(v.date), v.duration && `${Math.round(v.duration)} sec`, v.desc].filter(Boolean).join(' · ')} pic={`https://drive.google.com/thumbnail?id=${v.id}&sz=w400`} link={`https://drive.google.com/file/d/${v.id}/view`} hidden={isOff(v.id)} busy={saving === v.id} lock={!hidden || !!saving || lock} onFlip={(h) => flip(v.id, h)} />
  )
  const offCount = all.filter((v) => isOff(v.id)).length
  const input = 'h-[52px] min-w-0 rounded-full bg-surface-2 px-5 text-[16px] ring-1 ring-[rgb(var(--line)/0.1)] outline-none transition-shadow focus:ring-2 focus:ring-[rgb(var(--accent))]'

  return (
    <div data-testid="library">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 className="text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]">Anni videos</h2>
        {base && hidden && (
          <dl className="flex gap-8">
            <div>
              <dd><Count value={all.length - offCount} data-testid="library-on" className="text-[30px] font-semibold tracking-[-0.04em] sm:text-[38px]" /></dd>
              <dt className="text-[14px] text-ink-3">Website lo unnavi</dt>
            </div>
            <div>
              <dd><Count value={offCount} data-testid="library-off" className="text-[30px] font-semibold tracking-[-0.04em] text-accent-ink sm:text-[38px]" /></dd>
              <dt className="text-[14px] text-ink-3">Hide chesinavi</dt>
            </div>
          </dl>
        )}
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="relative block">
          <Search size={18} className="absolute left-5 top-[17px] text-ink-3" aria-hidden />
          <input className={`${input} w-full !pl-12`} type="search" placeholder="Vethakandi: gold shop, school…" value={q} onChange={(e) => (setQ(e.target.value), setMore(PAGE))} aria-label="Search videos" />
        </label>
        <select className={input} value={cat} onChange={(e) => (setCat(e.target.value), setMore(PAGE))} aria-label="Business type filter">
          <option value="">Anni business types</option>
          {VIDEO_CATS.categories.map((c) => (
            <option key={c.slug}>{c.category}</option>
          ))}
        </select>
        <select className={input} value={state} onChange={(e) => (setState(e.target.value as State), setMore(PAGE))} aria-label="Shown or hidden">
          <option value="all">Anni</option>
          <option value="on">Website lo unnavi</option>
          <option value="off">Hide chesinavi</option>
        </select>
      </div>
      <Toast text={err} bad />
      {!base && !err && <Loader2 className="mx-auto my-8 animate-spin" />}
      {base && filtering && (
        <>
          <p className="mt-4 text-[15px] font-semibold" data-testid="library-found">
            {n(list.length)} videos {words.length > 2 && !found && <Loader2 size={15} className="inline animate-spin" />}
          </p>
          <ul className="adm-posters mt-4">{list.slice(0, more).map(card)}</ul>
          {list.length > more && <More onClick={() => setMore(more + PAGE)} left={list.length - more} />}
        </>
      )}
      {base && !filtering && (
        <>
          <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
            {folders.slice(0, days).map(([d, vs]) => (
              <OldDay key={d} day={d} vs={vs} off={vs.filter((v) => isOff(v.id)).length}>
                {() => vs.map(card)}
              </OldDay>
            ))}
          </ul>
          {folders.length > days && <More onClick={() => setDays(days + 30)} left={folders.length - days} what="rojulu" />}
        </>
      )}
    </div>
  )
}

function More({ onClick, left, what = 'videos' }: { onClick: () => void; left: number; what?: string }) {
  return (
    <button type="button" className="btn-ghost mx-auto mt-4 flex min-h-[48px]" onClick={onClick}>
      Inka chupinchu ({n(left)} {what})
    </button>
  )
}

function OldDay({ day, vs, off, children }: { day: string; vs: Lib[]; off: number; children: () => React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="card overflow-hidden !rounded-[26px]" data-testid="library-day">
      <button type="button" className="flex min-h-[88px] w-full items-center gap-4 px-4 py-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Fan ids={vs.slice(0, 3).map((v) => v.id)} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px]">{dayName(day)}</span>
          <span className="block text-[14px] text-ink-3">
            {vs.length} {vs.length === 1 ? 'video' : 'videos'}
          </span>
          {off > 0 && <span className="block text-[13px] text-[#ffb4ae]">{off} hide lo unnayi</span>}
        </span>
        <ChevronDown size={22} className={`shrink-0 text-ink-3 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Fold open={open}>
        <ul className="adm-posters px-3 pb-4 pt-1">{children()}</ul>
      </Fold>
    </li>
  )
}
