import { Check, ChevronDown, Globe, Loader2, LogOut, MessageCircle, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call, signInError } from './api'
import { loadTrack, osSignIn, osSignOut, osUser, type Loaded } from './os'
import { daysSince, istDay, matchSite, periodStart, remindLink, type Ad, type SiteFile } from './osTrack'
import { Count, Fold } from './parts'

// /admin > DTS OS Sales Tracking: sale -> assign -> complete -> video upload -> website. Only reads the OS, never changes it.

const PERIODS: [number, string][] = [[1, 'Ee roju'], [7, '7 rojulu'], [30, '30 rojulu']]
type Tile = 'sales' | 'assigned' | 'done' | 'uploaded' | 'pending' | 'site'
const KIND: Record<string, string> = { wishes: 'Wishes', promotional: 'Promotional', cinematic: 'Cinematic', bulk_ads: 'Bulk', social_media_management: 'Social media' }
const date = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : '')
const ago = (ms: number) => ((n) => (n === 0 ? 'ee roju' : n === 1 ? 'ninna' : `${n} rojulu ayyindi`))(daysSince(ms))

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
        <RefreshCw size={18} /> Malli try cheyyandi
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
    if (!id.trim() || !pw) return setErr('OS email, password rendu type cheyyandi.')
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
      <h2 className="text-[26px] font-semibold tracking-[-0.03em]">DTS OS ki connect cheyyandi</h2>
      <p className="mt-2 text-[16px] text-ink-2">DTS OS lo vaade admin email, password ivvandi. Ee device lo okkasari chaalu.</p>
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

/** The website's videos of this period, one day after another (the Google script answers slowly). */
function useSiteFiles(days: number, round: number) {
  const [state, setState] = useState<{ files: SiteFile[]; busy: boolean; failed: boolean }>({ files: [], busy: true, failed: false })
  const seen = useRef(new Map<string, SiteFile[]>())
  useEffect(() => {
    let off = false
    const go = async () => {
      setState((s) => ({ ...s, busy: true, failed: false }))
      try {
        const from = istDay(periodStart(days) - 2 * 86_400_000)
        const list = ((await call<{ days?: { date: string; live: number }[] }>({ action: 'status' })).days ?? []).filter((d) => d.live > 0 && d.date >= from)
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
  }, [days, round])
  return state
}

function Board({ email, onOut }: { email: string; onOut: () => void }) {
  const [days, setDays] = useState(7)
  const [tile, setTile] = useState<Tile>('pending')
  const [data, setData] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')
  const [round, setRound] = useState(0)
  const turn = useRef(0)
  const site = useSiteFiles(days, round)

  const load = useCallback(async (again: boolean) => {
    const me = ++turn.current
    setBusy(true)
    setErr('')
    try {
      const d = await loadTrack(days, again)
      if (me === turn.current) setData(d)
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      if (me === turn.current) setErr(code === 'permission-denied' ? 'Ee OS ID ki orders chuse permission ledu. Vere OS admin ID tho connect cheyyandi.' : code === 'resource-exhausted' ? 'DTS OS ki ee roju free limit aipoyindi. Repu malli chudandi.' : 'DTS OS nunchi data raaledu. Internet chusi malli try cheyyandi.')
    } finally {
      if (me === turn.current) setBusy(false)
    }
  }, [days])
  useEffect(() => {
    setData(null)
    load(false)
  }, [load])

  const ads = useMemo(() => (data ? matchSite(data.track.ads, site.files) : []), [data, site.files])
  const list = useMemo(() => {
    const is = (s: Ad['stage']) => ads.filter((a) => a.stage === s)
    const done = ads.filter((a) => a.stage === 'pending' || a.stage === 'uploaded')
    return { sales: ads.filter((a) => a.sale), assigned: ads.filter((a) => a.stage !== 'wait'), done, uploaded: is('uploaded'), pending: is('pending'), site: done } satisfies Record<Tile, Ad[]>
  }, [ads])
  const wait = ads.length - list.assigned.length
  const onSite = list.done.filter((a) => a.site).length
  const t = data?.track

  const tiles: [Tile, string, number, string][] = t
    ? [
        ['sales', 'Sales', t.sales, t.extra ? `+ ${t.extra} sale lekunda ichina pani` : 'DTS OS lo create ayyinavi'],
        ['assigned', 'Assign ayyinavi', list.assigned.length, wait ? `${wait} inka assign avvaledu` : 'Anni assign ayyayi'],
        ['done', 'Complete ayyinavi', list.done.length, `${list.assigned.length - list.done.length} inka work lo`],
        ['uploaded', 'Upload ayyinavi', list.uploaded.length, 'Drive lo video undi'],
        ['pending', 'Upload cheyyanivi', list.pending.length, 'Complete ayyindi, video ledu'],
        ['site', 'Website lo unnavi', onSite, site.failed ? 'Website list raaledu' : site.busy ? 'Vethukuthundi…' : `${list.done.length - onSite} dorakaledu`],
      ]
    : []
  const left = t ? [t.left.posters && `${t.left.posters} posters`, t.left.other && `${t.left.other} vere services`, t.left.cancelled && `${t.left.cancelled} cancel / delete`, t.left.byHand && `${t.left.byHand} job lekunda close chesinavi`].filter(Boolean) : []

  return (
    <section data-testid="os-board">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Enni rojulu">
          {PERIODS.map(([n, label]) => (
            <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)} className={`min-h-[44px] rounded-full px-4 text-[15px] font-semibold transition-colors ${days === n ? 'bg-white text-[#0b0b12]' : 'text-ink-2'}`}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="grid h-[52px] w-[52px] place-items-center rounded-full bg-surface-2" aria-label="Refresh" disabled={busy} data-testid="os-refresh" onClick={() => { load(true); setRound(round + 1) }}>
          <RefreshCw size={19} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>

      {err ? (
        <div className="mt-6">
          <Problem text={err} onAgain={() => load(true)} />
        </div>
      ) : !t ? (
        <Spin />
      ) : (
        <>
          <div className="adm-tiles mt-5" role="group" aria-label="Lekkalu">
            {tiles.map(([k, label, n, sub]) => (
              <button key={k} type="button" aria-pressed={tile === k} onClick={() => setTile(k)} className={`adm-tile ${k === 'pending' && n > 0 ? 'is-late' : ''}`} data-testid={`os-${k}`}>
                <span className="block text-[14px] font-semibold">{label}</span>
                <Count value={n} className="my-1 block text-[34px] font-semibold leading-none tracking-[-0.05em] sm:text-[42px]" />
                <span className="adm-tile-sub block text-[13px] leading-snug">{sub}</span>
              </button>
            ))}
          </div>
          {left.length > 0 && <p className="mt-3 text-[14px] text-ink-3" data-testid="os-left">Videos matrame lekka. Ivi kalapaledu: {left.join(', ')}.</p>}
          <People key={tile + days} tile={tile} ads={list[tile]} title={tiles.find((x) => x[0] === tile)![1]} data={data} siteKnown={!site.busy && !site.failed} />
        </>
      )}

      <p className="mt-10 flex flex-wrap items-center gap-x-3 text-[14px] text-ink-3">
        <span>DTS OS: {email}</span>
        <button type="button" onClick={onOut} className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-ink-2 underline-offset-4 hover:underline" data-testid="os-signout">
          <LogOut size={16} /> Vere ID
        </button>
      </p>
    </section>
  )
}

const HINT: Record<Tile, string> = {
  sales: 'Evaru enni sales chesaru, prathi sale ippudu ekkada undi.',
  assigned: 'Evariki enni ads icharu.',
  done: 'Complete ayyina ads, video upload ayyindo ledo.',
  uploaded: 'OS lo "It\'s uploaded" nokkinavi.',
  pending: 'Ad complete ayyindi, kani video Drive lo upload cheyyaledu. Remind nokkithe WhatsApp message ready ga vasthundi.',
  site: 'File peru batti vethikinavi. Personal wishes, duplicate videos website lo pettamu; file peru veru ga unna ikkada dorakadu.',
}

/** The chosen number, person by person: who has the most comes first. */
function People({ tile, ads, title, data, siteKnown }: { tile: Tile; ads: Ad[]; title: string; data: Loaded; siteKnown: boolean }) {
  const groups = useMemo(() => {
    const m = new Map<string, { id: string; name: string; ads: Ad[] }>()
    for (const a of ads) {
      const name = tile === 'sales' ? a.seller || 'Peru ledu' : a.member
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
          {tile === 'pending' && <Check size={20} className="shrink-0 text-[#7fe0a7]" />} {tile === 'pending' ? 'Upload cheyyani video okkati kuda ledu.' : 'Ee rojullo emi levu.'}
        </p>
      )}
      <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
        {groups.map((g, i) => (
          <PersonRow key={g.id || g.name} g={g} tile={tile} first={i === 0} phone={data.people[g.id]?.phone ?? ''} siteKnown={siteKnown} />
        ))}
      </ul>
    </div>
  )
}

function PersonRow({ g, tile, first, phone, siteKnown }: { g: { id: string; name: string; ads: Ad[] }; tile: Tile; first: boolean; phone: string; siteKnown: boolean }) {
  const [open, setOpen] = useState(first)
  const late = g.ads.filter((a) => a.stage === 'pending').length
  const oldest = tile === 'pending' ? Math.min(...g.ads.map((a) => a.doneAt || Infinity)) : 0
  const note = tile === 'pending' ? `Paatadi: ${ago(oldest)}` : tile === 'site' ? `${g.ads.filter((a) => a.site).length} website lo` : late ? `${late} upload cheyyaledu` : ''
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
        {tile === 'pending' && (
          <a href={remindLink({ name: g.name, phone }, g.ads, date)} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#1f9d57] px-4 text-[15px] font-semibold text-white" aria-label={`Remind ${g.name} on WhatsApp`} data-testid="os-remind">
            <MessageCircle size={18} /> Remind
          </a>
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
  const stage = { wait: 'Assign avvaledu', work: 'Work lo undi', pending: 'Upload cheyyaledu', uploaded: 'Upload ayyindi' }[a.stage]
  const when = a.stage === 'wait' ? `Sale ${ago(a.soldAt)}` : a.stage === 'work' ? `Sale ${date(a.soldAt)}` : a.stage === 'pending' ? `Complete ${date(a.doneAt)} · ${ago(a.doneAt)}` : `Upload ${date(a.uploadedAt)}`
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
          <a href={`https://drive.google.com/file/d/${a.site.id}/view`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#8587e3]/20 px-3 py-1 text-[#c9caff]" title={a.site.sure ? 'File peru lo job ID undi' : 'Business peru batti dorikindi'}>
            <Globe size={14} /> {a.site.sure ? 'Website lo undi' : 'Website lo undi (peru batti)'}
          </a>
        ) : (
          tile === 'site' && siteKnown && <span className="rounded-full bg-white/[0.07] px-3 py-1 text-ink-2">Website lo dorakaledu</span>
        )}
      </div>
    </li>
  )
}
