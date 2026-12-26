import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, Maximize, Minimize, Play, Search, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AdGallery } from '../components/adgallery/AdGallery'
import { CatArt } from '../components/VideoArt'
import { ShareButton } from '../components/Share'
import { WaButton } from '../components/ui'
import { absUrl } from '../lib/site'
import te from '../data/te.json'
import { useLang } from '../i18n/lang'
import { type AdVideo, VIDEO_CATS, catBySlug, driveView, loadVideos, monthLabel } from '../lib/videos'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

const PAGE = 24
const CAT_TE: Record<string, string> = (te as { videoCategories?: Record<string, string> }).videoCategories ?? {}

/** Category name in the current language (te.json videoCategories). */
function useCatName() {
  const { lang } = useLang()
  return useCallback((c: string) => (lang === 'te' ? CAT_TE[c] || c : c), [lang])
}

export default function AdVideos() {
  useSeo()
  const { t, lang } = useLang()
  const catName = useCatName()
  const { cat } = useParams()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const active = cat ? catBySlug(cat) : undefined
  const [all, setAll] = useState<AdVideo[] | null>(null)
  const [err, setErr] = useState(false)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const gridTop = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    setErr(false)
    loadVideos().then(setAll).catch(() => setErr(true))
  }, [])
  useEffect(load, [load])

  const query = q.trim().toLowerCase()
  const catMatches = useCallback((c: string) => !query || c.toLowerCase().includes(query) || (CAT_TE[c] ?? '').toLowerCase().includes(query), [query])
  const chips = VIDEO_CATS.categories.filter((c) => catMatches(c.category) || c.slug === active?.slug)
  const list = useMemo(() => {
    if (!all) return []
    if (active) return all.filter((v) => v.category === active.category)
    return query ? all.filter((v) => catMatches(v.category)) : all
  }, [all, active, query, catMatches])

  useEffect(() => setLimit(PAGE), [active?.slug, query])

  // infinite scroll: 24 more each time the sentinel comes near
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && setLimit((n) => n + PAGE), { rootMargin: '900px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [list.length, limit])

  const pick = (slug: string | null) => {
    nav(slug ? `/ads/videos/${slug}` : '/ads/videos', { replace: true })
    const top = gridTop.current
    if (top && top.getBoundingClientRect().top < 0) window.scrollTo({ top: top.offsetTop - 70 })
  }
  // the gallery: "Watch all <type> ads" / "All videos" opens that part of the grid below it
  const openCat = (slug: string | null) => {
    nav(slug ? `/ads/videos/${slug}` : '/ads/videos', { replace: true })
    const top = gridTop.current
    if (top) window.scrollTo({ top: top.offsetTop - 64, behavior: 'smooth' })
  }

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

  if (cat && !active) return <NotFound />
  const total = VIDEO_CATS.total
  const shown = list.slice(0, limit)
  return (
    <>
      <AdGallery title={t('videos.title')} sub={t('videos.sub')} activeSlug={active?.slug} catName={catName} paused={!!current} onOpen={openCat} />

      <div ref={gridTop} className="glass sticky top-[64px] z-30 border-y border-[rgb(var(--line)/var(--line-a))]">
        <div className="container-x flex flex-col gap-2 py-2.5 lg:flex-row lg:items-center lg:gap-4">
          <label className="relative flex min-h-[44px] items-center lg:w-[280px] lg:shrink-0">
            <Search size={18} className="pointer-events-none absolute left-4 text-ink-3" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('videos.search')}
              aria-label={t('videos.search')}
              className="h-11 w-full rounded-full bg-surface pl-11 pr-11 text-[16px] shadow-card outline-none ring-1 ring-[rgb(var(--line)/0.08)] focus:ring-2 focus:ring-[rgb(var(--accent))]"
              data-testid="video-search"
            />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label={t('videos.clear')} className="absolute right-1 grid h-9 w-9 place-items-center rounded-full text-ink-3 hover:bg-surface-2">
                <X size={17} />
              </button>
            )}
          </label>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0" role="toolbar" aria-label={t('videos.title')}>
            <Chip on={!active} onClick={() => pick(null)} label={t('videos.all')} n={total} testId="video-chip-all" />
            {chips.map((c) => (
              <Chip key={c.slug} on={active?.slug === c.slug} onClick={() => pick(c.slug)} label={catName(c.category)} n={c.count} testId={`video-chip-${c.slug}`} />
            ))}
          </div>
        </div>
      </div>

      <section className="container-x pt-6" aria-live="polite">
        {err ? (
          <div className="card mx-auto max-w-[520px] p-8 text-center">
            <p className="text-[17px] text-ink-2">{t('videos.loadError')}</p>
            <button type="button" className="btn-primary mt-5" onClick={load}>
              {t('videos.retry')}
            </button>
          </div>
        ) : !all ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-busy="true" aria-label={t('videos.loading')}>
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="aspect-[9/16] animate-pulse rounded-[22px] bg-surface-2" />
            ))}
          </ul>
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-[17px] text-ink-3">{t('videos.noMatch')}</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" data-testid="video-grid" data-count={list.length}>
              {shown.map((v, i) => (
                <li key={v.id}>
                  <VideoCard v={v} label={catName(v.category)} month={monthLabel(v.date, lang)} onOpen={() => open(v.id)} eager={i < 4} />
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

      {current && <Lightbox v={current} index={ring.findIndex((x) => x.id === current.id)} total={ring.length} label={catName(current.category)} month={monthLabel(current.date, lang)} onClose={close} onStep={go} />}
    </>
  )
}

function Chip({ on, onClick, label, n, testId }: { on: boolean; onClick: () => void; label: string; n: number; testId: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`chip min-h-[40px] shrink-0 ${on ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 shadow-card hairline'}`} data-testid={testId}>
      {label} <span className={`tabular-nums ${on ? 'opacity-70' : 'text-ink-3'}`}>{n.toLocaleString('en-IN')}</span>
    </button>
  )
}

function VideoCard({ v, label, month, onOpen, eager }: { v: AdVideo; label: string; month: string; onOpen: () => void; eager?: boolean }) {
  const [state, setState] = useState<'load' | 'ok' | 'err'>('load')
  return (
    <button type="button" onClick={onOpen} className="press group relative block aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-surface-2 text-left shadow-card ring-1 ring-[rgb(var(--line)/0.06)] transition-shadow hover:shadow-lift" style={{ clipPath: 'inset(0 round 22px)' }} aria-label={`${label} – ${month}`} data-testid="video-card">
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
  useEffect(() => setLoaded(false), [v.id])
  // Fit the player to the free stage using the video's own shape (from its thumbnail): vertical reels and wide ads both fill the space.
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [ratio, setRatio] = useState(9 / 16)
  const [fs, setFs] = useState(false)
  useEffect(() => {
    setRatio(9 / 16)
    if (!v.thumbnail) return
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      if (img.naturalWidth > 1 && img.naturalHeight > 1) setRatio(Math.min(2, Math.max(0.5, img.naturalWidth / img.naturalHeight)))
    }
    img.src = v.thumbnail
    return () => {
      img.onload = null
    }
  }, [v.id, v.thumbnail])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const on = () => setFs(!!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement))
    document.addEventListener('fullscreenchange', on)
    document.addEventListener('webkitfullscreenchange', on)
    return () => {
      document.removeEventListener('fullscreenchange', on)
      document.removeEventListener('webkitfullscreenchange', on)
    }
  }, [])
  const toggleFs = () => {
    const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) void d.exitFullscreen()
      else d.webkitExitFullscreen?.()
      return
    }
    const el = frame.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null
    if (el?.requestFullscreen) void el.requestFullscreen().catch(() => window.open(driveView(v.id), '_blank', 'noopener'))
    else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen()
    else window.open(driveView(v.id), '_blank', 'noopener') // iPhone Safari: no element fullscreen, Drive's own player has it
  }
  const fitW = box.w && box.h ? Math.min(box.w, box.h * ratio) : 0
  const fitH = fitW ? fitW / ratio : 0
  // Drive's player has a minimum layout width; below it the video zooms and the play button slides off-centre.
  // So render the iframe at that width and scale the whole player down to the box.
  const DRIVE_MIN = 440
  const sc = !fs && fitW && fitW < DRIVE_MIN ? fitW / DRIVE_MIN : 1
  const ifStyle: React.CSSProperties = sc < 1 ? { width: DRIVE_MIN, height: fitH / sc, transform: `scale(${sc})`, transformOrigin: '0 0' } : {}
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
  return createPortal(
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
            ref={frame}
            className={`relative overflow-hidden bg-[#111] ${fs ? '' : 'rounded-[20px] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]'}`}
            style={fs ? { width: '100%', height: '100%' } : { width: fitW || undefined, height: fitH || undefined, visibility: fitW ? 'visible' : 'hidden', clipPath: 'inset(0 round 20px)', WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
            data-testid="video-frame"
          >
            {!loaded && (
              <>
                <CatArt category={v.category} big />
                <span className="absolute inset-x-0 bottom-6 flex justify-center">
                  <Loader2 className="animate-spin text-white/90" size={28} aria-label={t('videos.loading')} />
                </span>
              </>
            )}
            <iframe
              key={v.id}
              src={v.embed}
              title={`${label} – Dream Team Services`}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              onLoad={() => setLoaded(true)}
              className={`absolute left-0 top-0 border-0 ${sc < 1 ? '' : 'h-full w-full'}`}
              style={ifStyle}
              data-testid="video-iframe"
            />
            <button type="button" onClick={toggleFs} aria-label={fs ? 'Exit full screen' : 'Full screen'} className="press absolute left-2.5 top-2.5 z-10 grid h-9 w-9 place-items-center rounded-full text-white backdrop-blur-sm" style={{ background: 'rgb(0 0 0 / 0.55)' }} data-testid="video-fullscreen">
              {fs ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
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
          <WaButton className="!min-h-[44px] !px-6 !text-[15px]" label={t('videos.wantThis')} text={`Hi Dream Team Services, I saw your ${v.category} ad video. I want an ad like this for my business.\n\nVideo: ${absUrl(`/ads/videos?v=${v.id}`)}`} data-testid="video-wa" />
          <a href={driveView(v.id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center justify-center gap-1.5 text-[12px] font-semibold text-white/55 hover:text-white">
            {t('videos.openDrive')} <ExternalLink size={14} />
          </a>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  )
}
