import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Languages, Play, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { portal } from '../lib/portal'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AdGallery } from '../components/adgallery/AdGallery'
import { CatArt } from '../components/VideoArt'
import { VideoLoader } from '../components/VideoLoader'
import { ShareButton, type ShareItem } from '../components/Share'
import { WaButton } from '../components/ui'
import { useVideosApp } from '../lib/install'
import { absUrl } from '../lib/site'
import { catShort } from '../lib/videoLook'
import te from '../data/te.json'
import { useLang } from '../i18n/lang'
import { type AdVideo, FESTIVALS, FESTIVALS_SLUG, LANGS, PRICES, VIDEO_CATS, catByName, catBySlug, driveView, festBySlug, langBySlug, langOf, loadVideos, monthLabel, priceOf, searchVideos } from '../lib/videos'
import { buildVocab, loadSearchWords, parseQuery } from '../lib/search'
import { VideoSearch, type Popular } from '../components/VideoSearch'
import festivalSeed from '../data/festival-seed.json'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

const PAGE = 24
const CAT_TE: Record<string, string> = (te as { videoCategories?: Record<string, string> }).videoCategories ?? {}

/** Category name in the current language (te.json videoCategories). */
function useCatName() {
  const { lang } = useLang()
  return useCallback((c: string) => (lang === 'te' ? CAT_TE[c] || c : c), [lang])
}

/** px from the top where the list starts once the slim pill is on (nav 64 + pill 46 + gaps) */
const PILL_LINE = 128
const isPhone = () => window.matchMedia('(max-width: 767px)').matches
/** the same line right now: on phones the top bar slides away while reading down, and the pill moves up into its place */
const pillLine = () => (isPhone() && document.querySelector('header[data-hidden]') ? 64 : PILL_LINE)
/** distance from the top of the document, without the page transition's own movement */
function docTop(el: HTMLElement) {
  let y = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop
  return y
}
/** A slow, smooth 2.4 s move down the page (founder 29 Dec); a finger or the wheel stops it at once. */
function glideTo(to: number) {
  const from = window.scrollY
  const t0 = performance.now()
  let on = true
  const stop = () => {
    on = false
    window.removeEventListener('touchstart', stop)
    window.removeEventListener('wheel', stop)
  }
  window.addEventListener('touchstart', stop, { passive: true })
  window.addEventListener('wheel', stop, { passive: true })
  const step = (now: number) => {
    if (!on) return
    const p = Math.min(1, Math.max(0, (now - t0) / 2400))
    const e = (1 - Math.cos(Math.PI * p)) / 2
    window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' })
    if (p < 1) requestAnimationFrame(step)
    else stop()
  }
  requestAnimationFrame(step)
}

export default function AdVideos() {
  useSeo()
  const { t, lang } = useLang()
  const catName = useCatName()
  const { cat } = useParams()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const active = cat ? catBySlug(cat) : undefined
  // Festivals (founder 2 Jan 2027): /ads/videos/festivals = every festival, /ads/videos/new-year = that one. Inside: ?price=499|999 and ?type=<business slug>.
  const fest = festBySlug(cat)
  const inFest = cat === FESTIVALS_SLUG || !!fest
  const festName = useCallback((f: string) => (lang === 'te' ? FESTIVALS.find((x) => x.name === f)?.te || f : f), [lang])
  const price = Number(params.get('price')) || null
  const typeCat = inFest ? catBySlug(params.get('type') ?? '') : undefined
  const viewSlug = inFest ? cat : active?.slug
  const [festOpen, setFestOpen] = useState<'drop' | 'sheet' | null>(null)
  const festBtn = useRef<HTMLButtonElement>(null)
  useVideosApp(viewSlug)
  const [all, setAll] = useState<AdVideo[] | null>(null)
  const [err, setErr] = useState(false)
  // ?q= keeps a search shareable and lets Google's site search box open it (SearchAction in scripts/jsonld.mjs)
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const [limit, setLimit] = useState(PAGE)
  const gridTop = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState(false)
  // once the list's own search + chips have scrolled away, one slim pill stays on top (founder 27 Dec)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const on = () => setStuck((gridTop.current?.getBoundingClientRect().top ?? 1e9) < pillLine() + 2)
    on()
    window.addEventListener('scroll', on, { passive: true })
    // the top bar hides / comes back a moment after the scroll that caused it
    const header = document.querySelector('header')
    const mo = new MutationObserver(on)
    if (header) mo.observe(header, { attributes: true, attributeFilter: ['data-hidden'] })
    return () => {
      window.removeEventListener('scroll', on)
      mo.disconnect()
    }
  }, [])

  const load = useCallback(() => {
    setErr(false)
    loadVideos().then(setAll).catch(() => setErr(true))
  }, [])
  useEffect(load, [load])

  // Search (founder 2 Jan 2027): words for a language, festival, price or business type become filters, the rest is
  // spelled against the site's words and searched by meaning. A wrong spelling still finds it.
  const [exact, setExact] = useState(false)
  useEffect(() => setExact(false), [q])
  const [searchOpen, setSearchOpen] = useState(false)
  const [words, setWords] = useState<[string, number][]>([])
  const wantWords = searchOpen || !!q
  useEffect(() => {
    if (wantWords) loadSearchWords().then(setWords)
  }, [wantWords])
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams(window.location.search)
      if ((p.get('q') ?? '') === q.trim()) return
      if (q.trim()) p.set('q', q.trim())
      else p.delete('q')
      setParams(p, { replace: true })
    }, 500)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])
  const langSel = langBySlug(params.get('lang'))
  const langLabel = useCallback((n: string) => (lang === 'te' ? LANGS.find((l) => l.name === n)?.te || n : n), [lang])
  const langCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const v of all ?? []) m.set(langOf(v), (m.get(langOf(v)) ?? 0) + 1)
    return m
  }, [all])
  const vocab = useMemo(() => {
    if (!all) return null
    const c = new Map<string, number>()
    const f = new Map<string, number>()
    for (const v of all) {
      if (!v.festival) c.set(v.category, (c.get(v.category) ?? 0) + 1)
      if (v.festival) f.set(v.festival, (f.get(v.festival) ?? 0) + 1)
    }
    return buildVocab({ cat: c, fest: f, lang: langCounts }, words)
  }, [all, words, langCounts])
  const query = q.trim().toLowerCase()
  const intent = useMemo(() => parseQuery(q, vocab, exact), [q, vocab, exact])
  const langName = intent.lang ?? langSel?.name
  const base = useMemo(() => (all && langName ? all.filter((v) => langOf(v) === langName) : all), [all, langName])
  // the meaning search gets the whole query as understood (spelling fixed), so "best jewellery offer" ranks jewellery offers
  const smart = intent.rest.length >= 3 ? intent.fixed : ''
  const [found, setFound] = useState<{ q: string; ids: string[] | null } | null>(null)
  useEffect(() => {
    if (!smart) return
    const stop = new AbortController()
    const timer = window.setTimeout(() => {
      searchVideos(smart, stop.signal).then((ids) => !stop.signal.aborted && setFound({ q: smart, ids }))
    }, 350)
    return () => {
      window.clearTimeout(timer)
      stop.abort()
    }
  }, [smart])
  const searching = !!smart && found?.q !== smart
  const chips = VIDEO_CATS.categories.filter((c) => !intent.cats.length || intent.cats.includes(c.category) || c.slug === active?.slug)
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const v of base ?? []) if (!v.festival) m.set(v.category, (m.get(v.category) ?? 0) + 1) // a festival video moves to Festivals, never in two places
    return m
  }, [base])
  const countOf = (c: { category: string; count: number }) => (all ? counts.get(c.category) ?? 0 : c.count)
  const festAll = useMemo(() => (base ?? []).filter((v) => v.festival && (!fest || v.festival === fest.name)), [base, fest])
  const festTotal = base ? base.filter((v) => v.festival).length : festivalSeed.length
  const showFestChip = festTotal > 0 && (!query || inFest || !!intent.fest)
  const list = useMemo(() => {
    if (!base) return []
    // a search that names a type or festival looks everywhere; other words search the list on screen
    const scoped = !intent.cats.length && !intent.fest
    let out = !scoped
      ? base
      : inFest
        ? festAll.filter((v) => (!price || priceOf(v) === price) && (!typeCat || v.category === typeCat.category))
        : active
          ? base.filter((v) => !v.festival && v.category === active.category)
          : base
    if (intent.fest) out = out.filter((v) => v.festival === intent.fest)
    if (intent.price) out = out.filter((v) => v.festival && priceOf(v) === intent.price)
    if (intent.cats.length) out = out.filter((v) => intent.cats.includes(v.category) && (inFest || !!intent.fest || !v.festival))
    if (!smart) return out
    if (found?.q === smart && !found.ids) {
      // meaning search not available: a type or festival in the words is enough; else they find a type, its Telugu name or the line on the video
      if (!scoped) return out
      const w = intent.rest.split(/\s+/).filter((x) => x.length > 2)
      return out.filter((v) => w.some((x) => `${v.category} ${CAT_TE[v.category] ?? ''} ${v.desc ?? ''}`.toLowerCase().includes(x)))
    }
    const at = new Map((found?.q === smart ? found.ids ?? [] : []).map((id, i) => [id, i]))
    return out.filter((v) => at.has(v.id)).sort((a, b) => at.get(a.id)! - at.get(b.id)!)
  }, [base, active, inFest, festAll, price, typeCat, intent, smart, found])

  useEffect(() => setLimit(PAGE), [cat, price, typeCat?.slug, query, langName])
  // Festival filters: each count follows the other filter (₹499 counts only the chosen business, and the other way round)
  const priceChips = PRICES.map((p) => ({ ...p, n: festAll.filter((v) => priceOf(v) === p.price && (!typeCat || v.category === typeCat.category)).length }))
  const typeChips = useMemo(() => {
    const m = new Map<string, number>()
    for (const v of festAll) if (!price || priceOf(v) === price) m.set(v.category, (m.get(v.category) ?? 0) + 1)
    return [...m].map(([c, n]) => ({ c: catByName(c), n })).filter((x) => x.c).sort((a, b) => b.n - a.n) as { c: NonNullable<ReturnType<typeof catByName>>; n: number }[]
  }, [festAll, price])
  const setFilter = (k: 'price' | 'type', val: string | null) => {
    const p = new URLSearchParams(params)
    if (val) p.set(k, val)
    else p.delete(k)
    setParams(p, { replace: true })
    const y = gridY()
    if (y !== null && y < pillLine() + 2) window.scrollTo({ top: window.scrollY + y - PILL_LINE, behavior: 'instant' })
  }

  // infinite scroll: 24 more each time the sentinel comes near
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && setLimit((n) => n + PAGE), { rootMargin: '900px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [list.length, limit])

  // measured on a plain marker above the sticky bar: the bar itself never reports a position above its sticky line
  const gridY = () => gridTop.current?.getBoundingClientRect().top ?? null
  // the language and the search stay when the type changes
  const keep = () => {
    const p = new URLSearchParams([...(langSel ? [['lang', langSel.slug]] : []), ...(q.trim() ? [['q', q.trim()]] : [])]).toString()
    return p ? `?${p}` : ''
  }
  const setLang = (slug: string | null) => {
    const p = new URLSearchParams(params)
    if (slug) p.set('lang', slug)
    else p.delete('lang')
    setParams(p, { replace: true })
    setLangOpen(null)
  }
  const [langOpen, setLangOpen] = useState<'drop' | 'sheet' | null>(null)
  const langBtn = useRef<HTMLButtonElement>(null)
  const pick = (slug: string | null) => {
    nav((slug ? `/ads/videos/${slug}` : '/ads/videos') + keep(), { replace: true })
    const y = gridY()
    if (y !== null && y < pillLine() + 2) window.scrollTo({ top: window.scrollY + y - PILL_LINE, behavior: 'instant' }) // start the new list just under the pill // already inside the list: start the new list from its first row
  }
  // Where the list section starts: search + types on top, the videos right under them. On phones the top bar slides away
  // on the way down, so the section can start at the very top.
  const barRef = useRef<HTMLDivElement>(null)
  const listTop = () => (barRef.current ? docTop(barRef.current) - (isPhone() ? 0 : 72) : 0)
  // the gallery: "Watch all <type> ads" / "All videos" opens that part of the grid below it
  const openCat = (slug: string | null) => {
    nav((slug ? `/ads/videos/${slug}` : '/ads/videos') + keep(), { replace: true })
    window.scrollTo({ top: listTop(), behavior: 'smooth' })
  }
  // A shared business-type link opens on that type's videos, not on the hero (founder 29 Dec). One jump, before
  // the first paint: a second, shorter one would read as scrolling up and bring the top bar back over the search row.
  useLayoutEffect(() => {
    if (active || inFest) window.scrollTo({ top: listTop(), behavior: 'instant' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // keep the chosen category visible in the chip row (it can be far to the right, or picked from the gallery)
  const chipRow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chipRow.current
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !chip) return
    const a = row.getBoundingClientRect()
    const c = chip.getBoundingClientRect()
    row.scrollTo({ left: row.scrollLeft + c.left - a.left - (a.width - c.width) / 2, behavior: 'smooth' })
  }, [cat])

  // lightbox state lives in ?v=<id> so one video can be shared
  const vid = params.get('v')
  const opened = useRef(false)
  useEffect(() => {
    if (!vid) opened.current = false // closed with the phone's back button
  }, [vid])
  const current = vid && all ? all.find((v) => v.id === vid) : undefined
  const ring = current && list.some((v) => v.id === current.id) ? list : all ?? []
  const open = (id: string) => {
    opened.current = true
    const p = new URLSearchParams(params)
    p.set('v', id)
    setParams(p)
  }
  const go = (d: 1 | -1) => {
    if (!current) return
    const i = ring.findIndex((v) => v.id === current.id)
    const next = ring[(i + d + ring.length) % ring.length]
    const p = new URLSearchParams(params)
    p.set('v', next.id)
    setParams(p, { replace: true })
  }
  const close = () => {
    if (opened.current) {
      opened.current = false
      nav(-1)
    } else {
      const p = new URLSearchParams(params)
      p.delete('v')
      setParams(p, { replace: true })
    }
  }

  if (cat && !active && !inFest) return <NotFound />
  const total = base?.length ?? VIDEO_CATS.total
  // what is on screen: a festival (with its filters), a business type, or everything
  const festLabel = [fest ? festName(fest.name) : t('videos.festivals'), price && `₹${price}`, typeCat && catName(typeCat.category)].filter(Boolean).join(' · ')
  const viewName = [langSel && langLabel(langSel.name), inFest ? festLabel : active ? catName(active.category) : t('videos.all')].filter(Boolean).join(' · ')
  const viewCount = query ? list.length : inFest ? (all ? list.length : festivalSeed.length) : active ? countOf(active) : total
  const shareItem = (slug: string | null): ShareItem => {
    if (inFest) {
      const q = new URLSearchParams([...(price ? [['price', String(price)]] : []), ...(typeCat ? [['type', typeCat.slug]] : []), ...(langSel ? [['lang', langSel.slug]] : [])]).toString()
      return { path: `/ads/videos/${cat}${q ? `?${q}` : ''}`, title: `${festLabel} · ${viewCount.toLocaleString('en-IN')} ${t('videos.adVideos')}` }
    }
    const c = slug ? catBySlug(slug) : undefined
    const lq = langSel ? `?lang=${langSel.slug}` : ''
    const ln = langSel ? `${langLabel(langSel.name)} · ` : ''
    return c
      ? { path: `/ads/videos/${c.slug}${lq}`, title: `${ln}${catName(c.category)} · ${countOf(c).toLocaleString('en-IN')} ${t('videos.adVideos')}` }
      : { path: `/ads/videos${lq}`, title: `${ln}${t('videos.title')} · ${total.toLocaleString('en-IN')}` }
  }
  const nowShared = shareItem(active?.slug ?? null)
  const popular: Popular[] = [
    ...(festTotal ? FESTIVALS.map((f) => ({ key: f.slug, label: festName(f.name), n: festTotal, run: () => pick(f.slug) })) : []),
    ...[...VIDEO_CATS.categories].sort((a, b) => countOf(b) - countOf(a)).slice(0, 6).map((c) => ({ key: c.slug, label: catName(c.category), n: countOf(c), run: () => (setQ(''), pick(c.slug)) })),
    ...LANGS.filter((l) => l.name !== 'Telugu' && (langCounts.get(l.name) ?? 0) > 0).map((l) => ({ key: `lang-${l.slug}`, label: langLabel(l.name), n: langCounts.get(l.name) ?? 0, run: () => setLang(l.slug) })),
  ]
  const understood = [intent.lang && langLabel(intent.lang), intent.fest && festName(intent.fest), intent.price && `₹${intent.price}`, ...intent.cats.map((c) => catName(c))].filter(Boolean) as string[]
  const shown = list.slice(0, limit)
  return (
    <>
      <AdGallery title={t('videos.title')} sub={t('videos.sub')} activeSlug={active?.slug} catName={catName} paused={!!current || sheet} onOpen={openCat} total={total} countOf={countOf} ready={!!all} onIdle={() => glideTo(listTop())} />

      <div ref={barRef} className={`video-bar relative ${searchOpen ? 'z-[85]' : 'z-30'} transition-opacity duration-300 ${stuck ? 'pointer-events-none opacity-0' : ''}`} data-testid="video-bar">
        <div className="container-x flex flex-col gap-2 py-2.5 lg:flex-row lg:items-center lg:gap-4">
          <div className="flex items-center gap-2 lg:w-[340px] lg:shrink-0">
          <VideoSearch value={q} onChange={setQ} vocab={vocab} popular={popular} catName={catName} onOpen={(o) => {
              setSearchOpen(o)
              // laptops: the box can sit at the bottom of the screen under the hero; bring it up so the suggestions show
              const r = barRef.current?.getBoundingClientRect()
              if (o && r && window.matchMedia('(min-width: 1024px)').matches && r.top > window.innerHeight * 0.45) window.scrollTo({ top: listTop(), behavior: 'smooth' })
            }} onDone={() => window.scrollTo({ top: listTop(), behavior: 'smooth' })} />
          <button
            type="button"
            onClick={() => setSheet(true)}
            aria-label={t('videos.filter')}
            aria-haspopup="dialog"
            aria-expanded={sheet}
            className={`press relative grid h-11 w-11 shrink-0 place-items-center rounded-full shadow-card ring-1 ring-[rgb(var(--line)/0.08)] ${active || inFest ? 'bg-ink text-canvas' : 'bg-surface text-ink'}`}
            data-testid="video-filter"
          >
            <SlidersHorizontal size={18} aria-hidden />
            {(active || inFest) && <span aria-hidden className="absolute right-[7px] top-[7px] h-2 w-2 rounded-full bg-grad ring-2 ring-[rgb(var(--canvas))]" />}
          </button>
          </div>
          <div ref={chipRow} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0" role="toolbar" aria-label={t('videos.title')}>
            <Chip on={!active && !inFest} onClick={() => pick(null)} label={t('videos.all')} n={total} testId="video-chip-all" />
            <button
              ref={langBtn}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={!!langOpen}
              onClick={() => setLangOpen(langOpen ? null : window.matchMedia('(min-width: 1024px)').matches ? 'drop' : 'sheet')}
              className={`chip shrink-0 min-h-[40px] ${langSel ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 shadow-card hairline'}`}
              data-testid="lang-menu"
            >
              <Languages size={16} aria-hidden /> {langSel ? langLabel(langSel.name) : t('videos.language')}
              <ChevronDown size={16} aria-hidden className={`transition-transform duration-300 ${langOpen === 'drop' ? 'rotate-180' : ''}`} />
            </button>
            {showFestChip && (
              // one chip (founder 2 Jan): the name opens the festival videos, the ▾ on its right opens their filters
              <span className={`chip shrink-0 !gap-0 !p-0 min-h-[40px] overflow-hidden ${inFest ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 shadow-card hairline'}`}>
                <button type="button" aria-pressed={inFest} onClick={() => pick(FESTIVALS_SLUG)} className="flex h-full min-h-[40px] items-center gap-1.5 pl-4 pr-2" data-testid="video-chip-festivals">
                  {inFest ? festLabel : t('videos.festivals')} <span className={`tabular-nums ${inFest ? 'opacity-70' : 'text-ink-3'}`}>{(inFest ? viewCount : festTotal).toLocaleString('en-IN')}</span>
                </button>
                <button
                  ref={festBtn}
                  type="button"
                  aria-label={`${t('videos.filter')}: ${t('videos.festivals')}`}
                  aria-expanded={!!festOpen}
                  aria-haspopup="dialog"
                  onClick={() => {
                    if (festOpen) return setFestOpen(null)
                    if (!inFest) pick(FESTIVALS_SLUG)
                    setFestOpen(window.matchMedia('(min-width: 1024px)').matches ? 'drop' : 'sheet')
                  }}
                  className={`grid h-full min-h-[40px] w-10 place-items-center border-l ${inFest ? 'border-white/20' : 'border-[rgb(var(--line)/0.12)]'}`}
                  data-testid="fest-menu"
                >
                  <ChevronDown size={17} aria-hidden className={`transition-transform duration-300 ${festOpen === 'drop' ? 'rotate-180' : ''}`} />
                </button>
              </span>
            )}
            {chips.map((c) => (
              <Chip key={c.slug} on={active?.slug === c.slug} onClick={() => pick(c.slug)} label={catName(c.category)} n={countOf(c)} testId={`video-chip-${c.slug}`} />
            ))}
          </div>
        </div>
        <FestMenu
          open={langOpen}
          onClose={() => setLangOpen(null)}
          trigger={langBtn}
          title={t('videos.language')}
          heading={t('videos.language')}
          showLabel={`${t('videos.show')} · ${viewCount.toLocaleString('en-IN')}`}
          groups={[
            {
              label: t('videos.language'),
              items: [
                { key: 'lang-all', label: t('videos.allLanguages'), n: all?.length ?? VIDEO_CATS.total, on: !langSel, pick: () => setLang(null) },
                ...LANGS.filter((l) => (langCounts.get(l.name) ?? 0) > 0 || langSel?.slug === l.slug).map((l) => ({ key: `lang-${l.slug}`, label: langLabel(l.name), n: langCounts.get(l.name) ?? 0, on: langSel?.slug === l.slug, pick: () => setLang(langSel?.slug === l.slug ? null : l.slug) })),
              ],
            },
          ]}
        />
        {showFestChip && (
          <FestMenu
            open={festOpen}
            onClose={() => setFestOpen(null)}
            trigger={festBtn}
            title={fest ? festName(fest.name) : t('videos.festivals')}
            showLabel={`${t('videos.show')} · ${viewCount.toLocaleString('en-IN')}`}
            groups={[
              {
                label: t('videos.festivals'),
                items: FESTIVALS.map((f) => ({ key: `fest-${f.slug}`, label: festName(f.name), n: (base ?? []).filter((v) => v.festival === f.name).length || (all ? 0 : festivalSeed.length), on: fest?.slug === f.slug, pick: () => pick(fest?.slug === f.slug ? FESTIVALS_SLUG : f.slug) })),
              },
              {
                label: t('videos.price'),
                items: [
                  { key: 'fest-price-all', label: t('videos.allPrices'), n: festAll.filter((v) => !typeCat || v.category === typeCat.category).length, on: !price, pick: () => setFilter('price', null) },
                  ...priceChips.filter((p) => p.n > 0 || price === p.price).map((p) => ({ key: `fest-price-${p.price}`, label: `₹${p.price}`, note: `${p.clips} ${t('videos.clips')}`, n: p.n, on: price === p.price, pick: () => setFilter('price', price === p.price ? null : String(p.price)) })),
                ],
              },
              ...(typeChips.length > 1
                ? [
                    {
                      label: t('videos.business'),
                      items: [
                        { key: 'fest-type-all', label: t('videos.allTypes'), n: festAll.filter((v) => !price || priceOf(v) === price).length, on: !typeCat, pick: () => setFilter('type', null) },
                        ...typeChips.map(({ c, n }) => ({ key: `fest-type-${c.slug}`, label: catName(c.category), n, on: typeCat?.slug === c.slug, pick: () => setFilter('type', typeCat?.slug === c.slug ? null : c.slug) })),
                      ],
                    },
                  ]
                : []),
            ]}
          />
        )}
      </div>
      <div ref={gridTop} aria-hidden />

      <div className={`video-pill ${stuck && !sheet && !current ? 'is-on' : ''}`} aria-hidden={!stuck} {...(stuck ? {} : { inert: '' })}>
      <button
        type="button"
        onClick={() => setSheet(true)}
        aria-label={`${t('videos.filter')}: ${viewName}`}
        className="press flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4"
        data-testid="video-pill"
      >
        <Search size={16} aria-hidden className="shrink-0 opacity-80" />
        <span className="min-w-0 flex-1 truncate text-left text-[15px] font-semibold">{viewName}</span>
        <span className="shrink-0 text-[13px] tabular-nums opacity-60">{viewCount.toLocaleString('en-IN')}</span>
        <span aria-hidden className="h-5 w-px shrink-0 bg-white/20" />
        <SlidersHorizontal size={16} aria-hidden className="shrink-0" />
      </button>
        <ShareButton item={nowShared} variant="icon" className="!h-[38px] !w-[38px] shrink-0 !bg-white/15 !text-white" />
      </div>

      <div className="container-x flex items-center gap-2 pt-3">
        <p className="mr-auto hidden min-w-0 truncate text-[17px] font-bold sm:block">
          {query ? t('videos.results') : active || inFest ? viewName : t('videos.allVideos')} <span className="font-semibold tabular-nums text-ink-3">· {searching || !all ? '…' : viewCount.toLocaleString('en-IN')}</span>
        </p>
        <ShareButton item={nowShared} variant="chip" label={inFest ? t('videos.shareCat').replace('{cat}', fest ? festName(fest.name) : t('videos.festivals')) : active ? t('videos.shareCat').replace('{cat}', catShort(active.slug, lang, active.category)) : t('videos.shareAll')} className="video-act" />
      </div>

      {query && (intent.corrected || understood.length > 0) && (
        <div className="container-x flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-3 text-[15px] text-ink-2" data-testid="search-understood">
          <Sparkles size={15} aria-hidden className="text-[rgb(var(--accent))]" />
          {understood.map((u) => (
            <span key={u} className="rounded-full bg-surface-2 px-3 py-1 text-[14px] font-semibold text-ink">
              {u}
            </span>
          ))}
          {intent.corrected && (
            <span>
              {t('videos.resultsFor')} <b className="text-ink">{intent.fixed}</b> ·{' '}
              <button type="button" onClick={() => setExact(true)} className="font-semibold text-[rgb(var(--accent))] underline-offset-2 hover:underline" data-testid="search-exact">
                {t('videos.searchInstead')} “{q.trim()}”
              </button>
            </span>
          )}
        </div>
      )}

      <section className="container-x pt-4" aria-live="polite">
        {err ? (
          <div className="card mx-auto max-w-[520px] p-8 text-center">
            <p className="text-[17px] text-ink-2">{t('videos.loadError')}</p>
            <button type="button" className="btn-primary mt-5" onClick={load}>
              {t('videos.retry')}
            </button>
          </div>
        ) : !all || searching ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-busy="true" aria-label={t('videos.loading')}>
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="aspect-[9/16] animate-pulse rounded-[22px] bg-surface-2" />
            ))}
          </ul>
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-[17px] text-ink-3">{t('videos.noMatch')}</p>
        ) : (
          <>
            {/* a new list per category: cards kept from the old one would make the browser's scroll anchoring drag the page along */}
            <ul key={`${cat ?? 'all'}|${price}|${typeCat?.slug}|${smart}|${langName}`} className="grid [overflow-anchor:none] grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" data-testid="video-grid" data-count={list.length}>
              {shown.map((v, i) => (
                <li key={v.id}>
                  <VideoCard v={v} label={catName(v.category)} tag={tagOf(v, inFest, festName)} month={monthLabel(v.date, lang)} onOpen={() => open(v.id)} eager={i < 4} />
                </li>
              ))}
            </ul>
            {limit < list.length && (
              <div ref={sentinel} className="flex justify-center pt-8">
                <button type="button" className="btn-ghost" onClick={() => setLimit((n) => n + PAGE)}>
                  {t('videos.more')} · {(list.length - limit).toLocaleString('en-IN')}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <CatSheet open={sheet} onClose={() => setSheet(false)} active={inFest ? FESTIVALS_SLUG : active?.slug ?? null} fest={showFestChip || inFest ? festTotal : 0} total={total} countOf={countOf} catName={catName} onPick={(slug) => { pick(slug); setSheet(false) }} />

      {current && <Lightbox v={current} index={ring.findIndex((x) => x.id === current.id)} total={ring.length} label={[current.festival && festName(current.festival), catName(current.category)].filter(Boolean).join(' · ')} month={monthLabel(current.date, lang)} onClose={close} onStep={go} />}
    </>
  )
}

interface FestItem {
  key: string
  label: string
  note?: string
  n: number
  on: boolean
  pick: () => void
}

/**
 * Festival filters (founder 2 Jan): one "New Year ▾" button. Laptops: a dropdown of chips. Phones: a side sheet like the
 * Filter one, with a row per choice. Both stay open while choosing; a tap outside, Esc or the close button ends it.
 */
function FestMenu({ open, onClose, trigger, title, heading, showLabel, groups }: { open: 'drop' | 'sheet' | null; onClose: () => void; trigger: React.RefObject<HTMLButtonElement | null>; title: string; heading?: string; showLabel: string; groups: { label: string; items: FestItem[] }[] }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const btn = trigger
  const drop = useRef<HTMLDivElement>(null)
  const close = onClose
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => open === 'drop' && !drop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node) && close()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', key)
    let prev = ''
    if (open === 'sheet') {
      prev = document.documentElement.style.overflow
      document.documentElement.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', key)
      if (open === 'sheet') document.documentElement.style.overflow = prev
    }
  }, [open, close])
  const ease = [0.32, 0.72, 0, 1] as const
  return (
    <div className="container-x relative">
      <AnimatePresence>
        {open === 'drop' && (
          <motion.div
            ref={drop}
            role="dialog"
            aria-label={title}
            className="absolute left-5 top-0 z-40 grid w-[760px] max-w-[calc(100%-40px)] gap-4 rounded-[24px] bg-surface p-5 shadow-lift ring-1 ring-[rgb(var(--line)/0.1)]"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2, ease }}
            data-testid="fest-filters"
          >
            {groups.map((g, gi) => (
              <div key={g.label} className={`flex flex-wrap items-center gap-2 ${gi ? 'border-t border-[rgb(var(--line)/0.1)] pt-4' : ''}`} role="toolbar" aria-label={g.label}>
                {g.items.map((it) => (
                  <Chip key={it.key} on={it.on} onClick={it.pick} label={it.note ? `${it.label} · ${it.note}` : it.label} n={it.n} testId={it.key} small />
                ))}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {portal(
        <AnimatePresence>
          {open === 'sheet' && (
            <div className="fixed inset-0 z-[75]">
              <motion.button type="button" tabIndex={-1} aria-label={t('videos.close')} onClick={close} className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} data-testid="fest-backdrop" />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="mm-panel cat-sheet absolute inset-y-0 right-0 flex w-[min(88vw,400px)] flex-col overflow-hidden"
                style={{ background: 'rgb(var(--canvas, 0 0 0) / 0.95)' }}
                initial={reduce ? { opacity: 0 } : { x: '104%' }}
                animate={reduce ? { opacity: 1 } : { x: 0 }}
                exit={reduce ? { opacity: 0 } : { x: '104%', transition: { duration: 0.35, ease: [0.65, 0, 0.35, 1] } }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                drag={reduce ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0, right: 0.6 }}
                onDragEnd={(_, i) => (i.offset.x > 90 || i.velocity.x > 500) && close()}
                data-testid="fest-filters"
              >
                <div aria-hidden className="mm-aurora"><i /><i /><i /></div>
                <div className="relative flex shrink-0 items-center justify-between px-6 pb-2 pt-[calc(env(safe-area-inset-top)+20px)]">
                  <p className="mm-label text-[13px] font-light uppercase tracking-[0.42em] text-ink-2">{heading ?? t('videos.filter')}</p>
                  <button type="button" onClick={close} aria-label={t('videos.close')} className="press mm-call grid h-10 w-10 place-items-center rounded-full text-ink" data-testid="fest-close">
                    <X size={18} aria-hidden />
                  </button>
                </div>
                <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 [-webkit-overflow-scrolling:touch]">
                  {groups.map((g) => (
                    <section key={g.label} role="radiogroup" aria-label={g.label} className="pt-3">
                      <h3 className="px-3 pb-1 text-[12px] font-semibold uppercase tracking-[0.2em] text-ink-3">{g.label}</h3>
                      {g.items.map((it) => (
                        <button key={it.key} type="button" role="radio" aria-checked={it.on} onClick={it.pick} className={`cat-row press flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 py-[10px] text-left ${it.on ? 'is-on' : ''}`} data-testid={it.key}>
                          <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">
                            {it.label}
                            {it.note && <span className="ml-2 text-[13px] font-medium text-ink-3">{it.note}</span>}
                          </span>
                          <span className="text-[13px] tabular-nums text-ink-3">{it.n.toLocaleString('en-IN')}</span>
                          <span className={`cat-tick grid h-6 w-6 shrink-0 place-items-center rounded-full ${it.on ? 'is-on' : ''}`} aria-hidden>
                            {it.on && <Check size={14} strokeWidth={3} />}
                          </span>
                        </button>
                      ))}
                    </section>
                  ))}
                </div>
                <div className="relative shrink-0 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-2">
                  <button type="button" onClick={close} className="btn-primary w-full !min-h-[50px]" data-testid="fest-done">
                    {showLabel}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
      )}
    </div>
  )
}

/** the small tag on a card: its price inside Festivals, "New Year" elsewhere */
function tagOf(v: AdVideo, inFest: boolean, festName: (f: string) => string) {
  if (!v.festival) return undefined
  const p = priceOf(v)
  return inFest ? (p ? `₹${p}` : undefined) : festName(v.festival)
}

function Chip({ on, onClick, label, n, testId, small }: { on: boolean; onClick: () => void; label: string; n: number; testId: string; small?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`chip shrink-0 ${small ? 'min-h-[36px] !text-[14px]' : 'min-h-[40px]'} ${on ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 shadow-card hairline'}`} data-testid={testId}>
      {label} <span className={`tabular-nums ${on ? 'opacity-70' : 'text-ink-3'}`}>{n.toLocaleString('en-IN')}</span>
    </button>
  )
}

function VideoCard({ v, label, tag, month, onOpen, eager }: { v: AdVideo; label: string; tag?: string; month: string; onOpen: () => void; eager?: boolean }) {
  const [state, setState] = useState<'load' | 'ok' | 'err'>('load')
  return (
    <button type="button" onClick={onOpen} className="press group relative block aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-surface-2 text-left shadow-card ring-1 ring-[rgb(var(--line)/0.06)] transition-shadow hover:shadow-lift" style={{ clipPath: 'inset(0 round 22px)' }} aria-label={`${v.desc || label} – ${month}`} data-testid="video-card">
      {state !== 'ok' && <CatArt category={v.category} />}
      {state !== 'err' && (
        <img
          src={v.thumbnail}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => setState((e.currentTarget.naturalWidth > 1 ? 'ok' : 'err'))}
          onError={() => setState('err')}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-500 group-hover:scale-[1.03] ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/80 to-black/0" />
      {v.duration ? (
        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-[3px] text-[11px] font-semibold leading-none tabular-nums text-white backdrop-blur-sm" data-testid="video-duration">
          {clock(v.duration)}
        </span>
      ) : null}
      {tag && (
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-[3px] text-[11px] font-bold leading-none text-[#0b0b10] shadow-card" data-testid="video-tag">
          {tag}
        </span>
      )}
      <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#0b0b10] shadow-lift transition-transform duration-300 group-hover:scale-110">
        <Play size={20} fill="currentColor" className="ml-0.5" aria-hidden />
      </span>
      <span className="absolute inset-x-0 bottom-0 p-3 text-white">
        <span className="line-clamp-2 block text-[14px] font-bold leading-tight sm:text-[15px]">{label}</span>
        {month && <span className="mt-0.5 block text-[12px] font-semibold text-white/75">{month}</span>}
      </span>
    </button>
  )
}

function Lightbox({ v, index, total, label, month, onClose, onStep }: { v: AdVideo; index: number; total: number; label: string; month: string; onClose: () => void; onStep: (d: 1 | -1) => void }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const [loaded, setLoaded] = useState(false)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    setLoaded(false)
    const give = window.setTimeout(() => setLoaded(true), 15000) // never cover the player for good if its load event is lost
    return () => window.clearTimeout(give)
  }, [v.id])
  // Fit the player to the free stage using the video's own shape (from its thumbnail): vertical reels and wide ads both fill the space.
  const stage = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [ratio, setRatio] = useState(9 / 16)
  const [shapeReady, setShapeReady] = useState(false)
  useEffect(() => {
    setRatio(9 / 16)
    setShapeReady(false)
    const done = () => setShapeReady(true)
    const timer = window.setTimeout(done, 1500) // slow or missing thumbnail: go with 9:16
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      if (img.naturalWidth > 1 && img.naturalHeight > 1) setRatio(Math.min(2, Math.max(0.5, img.naturalWidth / img.naturalHeight)))
      done()
    }
    img.onerror = done
    if (v.thumbnail) img.src = v.thumbnail
    else done()
    return () => {
      window.clearTimeout(timer)
      img.onload = img.onerror = null
    }
  }, [v.id, v.thumbnail])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      if (document.fullscreenElement) return // rotating in full screen must not reload the player
      setBox({ w: e.contentRect.width, h: e.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Drive's player lays out at least 320px wide: in a narrower iframe the video is cropped and the play button sits off-centre.
  // On touch screens its control bar is bigger and breaks into two rows over the middle of the video below ~560px (measured on a
  // real phone and at 320/412/480/560). So touch screens lay the iframe out 560px wide and scale it down to the box: one row, at the bottom.
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const minW = coarse ? 560 : 320
  const natW = box.w && box.h ? Math.min(box.w, box.h * ratio) : 0
  const fitW = natW ? Math.max(natW, Math.min(minW, box.w)) : 0
  // Height matters too: under ~500px (every 16:9 ad) the touch controls break up over the video. So on touch screens the player is
  // laid out at least 600px high where the screen has room: the controls then sit in the black area under a wide video.
  const fitH = fitW ? Math.min(box.h, Math.max(fitW / ratio, coarse ? (600 * Math.min(fitW, minW)) / minW : 0)) : 0
  const scale = coarse && fitW > 0 ? Math.min(1, fitW / minW, fitH / 520) : 1
  // In full screen the browser drops the transform, so index.css zooms the iframe out instead (phones, upright and turned).
  useEffect(() => {
    if (!coarse) return
    const set = () => document.documentElement.style.setProperty('--vfs-zoom', String(Math.min(1, Math.min(window.screen.width, window.screen.height) / 560)))
    set()
    return () => void document.documentElement.style.removeProperty('--vfs-zoom')
  }, [coarse])
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    closeBtn.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('[data-testid="share-wa"]')) return // share sheet on top handles its own keys
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onStep(1)
      if (e.key === 'ArrowLeft') onStep(-1)
    }
    window.addEventListener('keydown', key)
    return () => {
      root.style.overflow = prev
      window.removeEventListener('keydown', key)
    }
  }, [onClose, onStep])
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = touch.current
      touch.current = null
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x
      const dy = e.changedTouches[0].clientY - s.y
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) onStep(dx < 0 ? 1 : -1)
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose()
    },
  }
  return portal(
    <AnimatePresence>
      <motion.div
        key="lb"
        role="dialog"
        aria-modal="true"
        aria-label={`${label} – ${month}`}
        className="fixed inset-0 z-[70] flex flex-col text-white"
        style={{ background: 'rgb(0 0 0 / 0.97)' }}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        data-testid="video-lightbox"
        {...swipe}
      >
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
          <p className="min-w-0 text-[14px] font-semibold tabular-nums text-white/70">
            {index + 1} / {total.toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-2">
            <ShareButton item={{ path: `/ads/videos?v=${v.id}`, title: `${v.category} ad by Dream Team Services` }} variant="icon" className="!h-10 !w-10 !bg-white/15 !text-white" />
            <button ref={closeBtn} type="button" onClick={onClose} aria-label={t('videos.close')} className="press grid h-10 w-10 place-items-center rounded-full bg-white/15" data-testid="video-close">
              <X size={19} />
            </button>
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 md:px-20">
          <button type="button" onClick={() => onStep(-1)} aria-label={t('videos.prev')} className="press absolute left-4 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full hover:bg-white/20 md:grid" style={{ background: 'rgb(255 255 255 / 0.12)' }}>
            <ChevronLeft size={22} />
          </button>
          <div ref={stage} className="absolute inset-y-0 left-3 right-3 md:left-20 md:right-20" aria-hidden />
          <div
            className="relative overflow-hidden rounded-[20px] bg-[#111] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]"
            style={{ width: fitW || undefined, height: fitH || undefined, visibility: fitW ? 'visible' : 'hidden', clipPath: 'inset(0 round 20px)', WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
            data-testid="video-frame"
          >
            <VideoLoader key={v.id} thumbnail={v.thumbnail} ready={loaded} label={t('videos.loading')} />
            {/* Drive lays its player out once, at load size: load it only at the final box size, and reload if the box changes. */}
            {shapeReady && fitW > 0 && (
              <iframe
                key={`${v.id}-${Math.round(fitW)}x${Math.round(fitH)}`}
                src={v.embed}
                title={`${label} – Dream Team Services`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                onLoad={() => window.setTimeout(() => setLoaded(true), 900)}
                className="video-embed absolute left-0 top-0 border-0"
                style={{ width: fitW / scale, height: fitH / scale, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: '0 0' }}
                data-testid="video-iframe"
              />
            )}
          </div>
          <button type="button" onClick={() => onStep(1)} aria-label={t('videos.next')} className="press absolute right-4 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full hover:bg-white/20 md:grid" style={{ background: 'rgb(255 255 255 / 0.12)' }}>
            <ChevronRight size={22} />
          </button>
        </div>
        <div className="mx-auto flex w-full max-w-[520px] flex-col items-center gap-2 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
          <div className="flex w-full items-center gap-3">
            <button type="button" onClick={() => onStep(-1)} aria-label={t('videos.prev')} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full md:hidden" style={{ background: 'rgb(255 255 255 / 0.14)' }} data-testid="video-prev">
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="truncate text-[16px] font-bold">{label}</p>
              <p className="text-[13px] font-semibold text-white/65">{month}</p>
            </div>
            <button type="button" onClick={() => onStep(1)} aria-label={t('videos.next')} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full md:hidden" style={{ background: 'rgb(255 255 255 / 0.14)' }} data-testid="video-next">
              <ChevronRight size={20} />
            </button>
          </div>
          <WaButton className="!min-h-[44px] !px-6 !text-[15px]" label={t('videos.wantThis')} text={`Hi Dream Team Services, I saw your ${v.festival ? `${v.festival} ` : ''}${v.category} ad video${v.festival && priceOf(v) ? ` (₹${priceOf(v)} ad)` : ''}. I want an ad like this for my business.\n\nVideo: ${absUrl(`/ads/videos?v=${v.id}`)}`} data-testid="video-wa" />
          <a href={driveView(v.id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center justify-center gap-1.5 text-[12px] font-semibold text-white/55 hover:text-white">
            {t('videos.openDrive')} <ExternalLink size={14} />
          </a>
        </div>
      </motion.div>
    </AnimatePresence>,
  )
}

/** 45.5 -> "0:46", 3725 -> "1:02:05" */
function clock(sec: number) {
  const t = Math.round(sec)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const ss = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Filter side sheet (founder 27 Dec): every business type, a tap applies it at once and closes the sheet. */
function CatSheet({ open, onClose, active, fest, total, countOf, catName, onPick }: { countOf: (c: { category: string; count: number }) => number; fest: number; open: boolean; onClose: () => void; active: string | null; total: number; catName: (c: string) => string; onPick: (slug: string | null) => void }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const panel = useRef<HTMLDivElement>(null)
  const [find, setFind] = useState('')
  useEffect(() => {
    if (open) setFind('')
  }, [open])
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    const back = document.activeElement as HTMLElement | null
    const raf = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: false }))
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', key)
      html.style.overflow = prev
      back?.focus?.({ preventScroll: true })
    }
  }, [open, onClose])
  const ease = [0.32, 0.72, 0, 1] as const
  const rows: { slug: string | null; label: string; n: number }[] = [{ slug: null, label: t('videos.all'), n: total }, ...(fest ? [{ slug: FESTIVALS_SLUG, label: t('videos.festivals'), n: fest, raw: `Festivals ${FESTIVALS.map((f) => `${f.name} ${f.te}`).join(' ')}` }] : []), ...VIDEO_CATS.categories.map((c) => ({ slug: c.slug, label: catName(c.category), n: countOf(c), raw: c.category }))].filter(
    (r) => !find.trim() || r.slug === null || `${r.label} ${'raw' in r ? r.raw : ''} ${'raw' in r ? CAT_TE[r.raw as string] ?? '' : ''}`.toLowerCase().includes(find.trim().toLowerCase()),
  )
  return portal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]">
          <motion.button type="button" tabIndex={-1} aria-label={t('videos.clear')} onClick={onClose} className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={t('videos.filter')}
            data-testid="video-sheet"
            className="mm-panel cat-sheet absolute inset-y-0 right-0 flex w-[min(86vw,380px)] flex-col overflow-hidden"
            initial={reduce ? { opacity: 0 } : { x: '104%' }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: '104%', transition: { duration: 0.35, ease: [0.65, 0, 0.35, 1] } }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            drag={reduce ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.6 }}
            onDragEnd={(_, i) => (i.offset.x > 90 || i.velocity.x > 500) && onClose()}
          >
            <div aria-hidden className="mm-aurora"><i /><i /><i /></div>
            <div className="relative flex shrink-0 items-center justify-between px-6 pb-3 pt-[calc(env(safe-area-inset-top)+20px)]">
              <p className="mm-label text-[13px] font-light uppercase tracking-[0.42em] text-ink-2">{t('videos.filter')}</p>
              <button type="button" onClick={onClose} aria-label={t('videos.clear')} className="press mm-call grid h-10 w-10 place-items-center rounded-full text-ink">
                <X size={18} aria-hidden />
              </button>
            </div>
            <label className="relative mx-4 mb-2 flex shrink-0 items-center">
              <Search size={17} className="pointer-events-none absolute left-4 text-ink-3" aria-hidden />
              <input
                type="search"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder={t('videos.search')}
                aria-label={t('videos.search')}
                className="cat-find h-11 w-full rounded-full pl-11 pr-4 text-[16px] outline-none"
                data-testid="sheet-search"
              />
            </label>
            <div role="radiogroup" aria-label={t('videos.filter')} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+20px)]">
              {rows.map((r, i) => {
                const on = r.slug === active
                return (
                  <motion.button
                    key={r.slug ?? 'all'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onPick(r.slug)}
                    className={`cat-row press flex w-full items-center gap-3 rounded-2xl px-3 py-[11px] text-left ${on ? 'is-on' : ''}`}
                    initial={reduce ? false : { opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, ease, delay: reduce ? 0 : 0.08 + Math.min(i, 14) * 0.025 }}
                    data-testid={`sheet-cat-${r.slug ?? 'all'}`}
                  >
                    <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{r.label}</span>
                    <span className="text-[13px] tabular-nums text-ink-3">{r.n.toLocaleString('en-IN')}</span>
                    <span className={`cat-tick grid h-6 w-6 shrink-0 place-items-center rounded-full ${on ? 'is-on' : ''}`} aria-hidden>
                      {on && <Check size={14} strokeWidth={3} />}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
  )
}
