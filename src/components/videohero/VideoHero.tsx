// Hero of /ads/videos: the reference reel (uiuxzaid's "Banana Bliss" product switcher, 23 Dec 2026) rebuilt for
// our 23 ad-video categories. One category = one "product": its newest ad as a phone card in the middle, the
// previous and next categories small and tilted at the sides, a giant two-line brand word behind, Prev / Next
// pills, a four-line note bottom-left, round badges bottom-right. Next sweeps the next colour in as a circle,
// the cards slide one slot, the band round the frame and the desktop header follow the colour.
import '@fontsource/anton'
import './videohero.css'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Film, Play, Search } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import te from '../../data/te.json'
import { useLang } from '../../i18n/lang'
import { catLook, catShort } from '../../lib/videoLook'
import { type AdVideo, type VideoCat, VIDEO_CATS, monthLabel } from '../../lib/videos'
import { ShareButton } from '../Share'
import { CatArt } from '../VideoArt'

const CAT_TE: Record<string, string> = (te as { videoCategories?: Record<string, string> }).videoCategories ?? {}
const CATS = VIDEO_CATS.categories
const NAV = CATS.slice(0, 5) // the reel's five nav items = our five biggest categories
const AUTO_MS = 3400
const PHONE = '(max-width: 1023px)'

type Role = 'prev' | 'cur' | 'next'
type Pose = { x: number; y: number; scale: number; rotate: number; opacity: number; filter: string }

/** Card poses as fractions of the frame (measured from the reel: centre card 70% of the height, sides 46% of it). */
function poses(w: number, h: number, phone: boolean) {
  const cardH = Math.round(h * (phone ? 0.49 : 0.7))
  const cardW = Math.round((cardH * 9) / 16)
  const side = phone ? 0.58 : 0.46
  const P = (fx: number, fy: number, scale: number, rotate: number, opacity = 1, blur = 0): Pose => ({
    x: Math.round(fx * w - cardW / 2),
    y: Math.round(fy * h - cardH / 2),
    scale,
    rotate,
    opacity,
    filter: `blur(${blur}px)`,
  })
  return phone
    ? { cardW, cardH, prev: P(0.06, 0.42, side, -12), cur: P(0.5, 0.39, 1, -2), next: P(0.94, 0.4, side, 12), outL: P(-0.4, 0.45, 0.4, -30, 0), outR: P(1.4, 0.43, 0.4, 30, 0) }
    : { cardW, cardH, prev: P(0.235, 0.44, side, -14, 1, 0.6), cur: P(0.5, 0.53, 1, -3), next: P(0.765, 0.41, side, 14, 1, 0.6), outL: P(-0.1, 0.5, 0.3, -34, 0, 1.5), outR: P(1.1, 0.44, 0.3, 34, 0, 1.5) }
}

function usePhone() {
  const [phone, setPhone] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(PHONE).matches)
  useEffect(() => {
    const mq = matchMedia(PHONE)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}

export function VideoHero({
  videos,
  activeSlug,
  paused,
  onPlay,
  onExplore,
  onSearch,
}: {
  /** the newest-first list once it is loaded (card pictures); null while loading */
  videos: AdVideo[] | null
  /** category open in the grid (chip or deep link): the hero shows the same one */
  activeSlug?: string
  /** true while the lightbox is open: the auto-walk waits */
  paused?: boolean
  onPlay: (id: string) => void
  /** null = all videos */
  onExplore: (slug: string | null) => void
  onSearch: () => void
}) {
  const { t, lang } = useLang()
  const reduce = useReducedMotion()
  const phone = usePhone()
  const n = CATS.length
  const startAt = Math.max(0, CATS.findIndex((c) => c.slug === activeSlug))
  const [i, setI] = useState(startAt)
  const iRef = useRef(startAt)
  const [dir, setDir] = useState<1 | -1>(1)
  const [auto, setAuto] = useState(true)
  const [hover, setHover] = useState(false)
  const [seen, setSeen] = useState(true)
  const [awake, setAwake] = useState(true)
  const frame = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 1280, h: 700 })

  const cur = CATS[i]
  const look = catLook(cur.slug)
  // colour: the floor is the current colour; a change puts the new colour on top, growing as a circle from the
  // side the new card comes from (the reel), and it becomes the floor when the sweep ends
  const [base, setBase] = useState(look.bg)
  const [wipe, setWipe] = useState<{ color: string; key: number; ox: number } | null>(null)
  const wipeRef = useRef(wipe)
  wipeRef.current = wipe

  const go = useCallback(
    (to: number, d: 1 | -1) => {
      const idx = ((to % n) + n) % n
      if (idx === iRef.current) return
      iRef.current = idx
      setDir(d)
      setI(idx)
      const color = catLook(CATS[idx].slug).bg
      if (reduce) {
        setBase(color)
        return
      }
      const w = wipeRef.current
      if (w) setBase(w.color) // a sweep still running: its colour becomes the floor, the new one sweeps over it
      setWipe({ color, key: Date.now(), ox: d > 0 ? 0.74 : 0.26 })
    },
    [n, reduce],
  )
  const step = useCallback((d: 1 | -1) => go(iRef.current + d, d), [go])
  const user = (d: 1 | -1) => {
    setAuto(false)
    step(d)
  }
  const jump = (idx: number) => {
    setAuto(false)
    go(idx, idx >= iRef.current ? 1 : -1)
  }

  // the grid's chip or a deep link picked a category: show it here too
  useEffect(() => {
    if (!activeSlug) return
    const idx = CATS.findIndex((c) => c.slug === activeSlug)
    if (idx >= 0 && idx !== iRef.current) go(idx, idx > iRef.current ? 1 : -1)
  }, [activeSlug, go])

  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const on = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }))
    on()
    const ro = new ResizeObserver(on)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // the auto-walk runs only while the hero is on screen and the tab is visible
  useEffect(() => {
    const el = frame.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => setSeen(e[0]?.isIntersecting ?? true), { threshold: 0.3 })
    io.observe(el)
    const vis = () => setAwake(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', vis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  useEffect(() => {
    if (reduce || !auto || hover || !seen || !awake || paused) return
    const id = setInterval(() => step(1), AUTO_MS)
    return () => clearInterval(id)
  }, [reduce, auto, hover, seen, awake, paused, step])

  // swipe on phones = Prev / Next
  const touch = useRef<{ x: number; y: number } | null>(null)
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
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) user(dx < 0 ? 1 : -1)
    },
  }

  // the newest ad of every category = its card picture (the list is newest first)
  const newest = useMemo(() => {
    const m = new Map<string, AdVideo>()
    videos?.forEach((v) => {
      if (!m.has(v.category)) m.set(v.category, v)
    })
    return m
  }, [videos])

  // the next three and the previous card pictures load ahead, so a card never arrives with its placeholder
  useEffect(() => {
    if (!videos) return
    const warm = [1, 2, 3, -1].map((d) => newest.get(CATS[(i + d + n) % n].category)).filter(Boolean) as AdVideo[]
    warm.forEach((v) => {
      const im = new Image()
      im.referrerPolicy = 'no-referrer'
      im.src = v.thumbnail.replace('sz=w480', 'sz=w640')
    })
  }, [i, n, newest, videos])

  const S = useMemo(() => poses(box.w, box.h, phone), [box, phone])
  const vis: { cat: VideoCat; role: Role }[] = [
    { cat: CATS[(i - 1 + n) % n], role: 'prev' },
    { cat: cur, role: 'cur' },
    { cat: CATS[(i + 1) % n], role: 'next' },
  ]
  const variants = {
    prev: S.prev,
    cur: S.cur,
    next: S.next,
    enter: (d: number) => (d > 0 ? S.outR : S.outL),
    exit: (d: number) => (d > 0 ? S.outL : S.outR),
  }
  // phones: a firmer spring (settles in ~0.7 s, no overshoot to repaint); desktop keeps the reel's softer swing
  const spring = reduce
    ? { duration: 0 }
    : phone
      ? { type: 'spring' as const, stiffness: 170, damping: 26, mass: 0.8, opacity: { duration: 0.3 } }
      : { type: 'spring' as const, stiffness: 150, damping: 23, mass: 0.9, opacity: { duration: 0.35 }, filter: { duration: 0.4 } }

  const name = (c: VideoCat) => (lang === 'te' ? CAT_TE[c.category] || c.category : c.category)
  const short = (c: VideoCat) => catShort(c.slug, lang, c.category)
  const month = monthLabel(cur.latest, lang)
  const [mon, year] = useMemo(() => {
    if (!cur.latest) return ['—', '']
    const d = new Date(`${cur.latest}T00:00:00`)
    try {
      return [new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : 'en-IN', { month: 'short' }).format(d), String(d.getFullYear())]
    } catch {
      return [cur.latest.slice(5, 7), cur.latest.slice(0, 4)]
    }
  }, [cur.latest, lang])
  const count = cur.count.toLocaleString('en-IN')
  const desc = t('videos.heroDesc').replace('{n}', count).replace('{cat}', name(cur)).replace('{m}', month || '—')
  const ring = `${t('videos.explore')} ${short(cur)} • ${count} ${t('videos.count')} • `.toUpperCase()
  const playCur = () => {
    const v = newest.get(cur.category)
    if (v) {
      setAuto(false)
      onPlay(v.id)
    } else onExplore(cur.slug)
  }

  // the sweep circle must reach the far corner from where it starts
  // 1.1x the distance to the far corner: the far edge is covered at ~85% of the sweep, before the ease-out slows it
  const wipeD = wipe ? Math.ceil(2.2 * Math.hypot(Math.max(wipe.ox, 1 - wipe.ox) * box.w, 0.54 * box.h)) : 0
  const style = { '--vh-bg': look.bg, '--vh-page': look.page, '--vh-dot': look.dot, '--vh-h': `${box.h}px` } as CSSProperties
  return (
    <section className="vh" style={style} data-hdr={look.page} data-testid="video-hero" data-cat={cur.slug} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <div ref={frame} className="vh-frame" id="vh-stage" {...swipe}>
        <div className="vh-base" style={{ background: base }} aria-hidden />
        <AnimatePresence>
          {wipe && (
            // a round div scaled up with a transform (compositor only, smooth on phones), not an animated clip-path
            <motion.div
              key={wipe.key}
              className="vh-wipe"
              style={{ background: wipe.color, width: wipeD, height: wipeD, left: wipe.ox * box.w - wipeD / 2, top: 0.46 * box.h - wipeD / 2 }}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.7, ease: [0.45, 0, 0.2, 1] }}
              onAnimationComplete={() => {
                if (wipeRef.current?.key === wipe.key) {
                  setBase(wipe.color)
                  setWipe(null)
                }
              }}
              aria-hidden
            />
          )}
        </AnimatePresence>
        <div className="vh-grid" aria-hidden />
        <div className="vh-light" aria-hidden />

        <div className="vh-word" aria-hidden>
          <span>DREAM</span>
          <span>TEAM</span>
        </div>

        {/* the reel's fruit and leaves: small cream chips round the card, popping in again on every change */}
        <div key={`d-${cur.slug}`} className="contents">
          <div className="vh-deco" style={phone ? { left: '9%', top: '11%' } : { left: '29.5%', top: '23%' }} aria-hidden>
            <span className="vh-round">
              <Play size={16} fill="currentColor" className="ml-0.5" />
            </span>
          </div>
          <div className="vh-deco lg" style={{ left: '63.5%', top: '21%' }} aria-hidden>
            <span className="vh-chip">REEL</span>
          </div>
          <div className="vh-deco" style={phone ? { left: '68%', top: '65%' } : { left: '66.5%', top: '68%' }} aria-hidden>
            <span className="vh-chip">
              <span className="vh-eq">
                <i />
                <i />
                <i />
                <i />
              </span>
              0:30
            </span>
          </div>
          <div className="vh-deco lg" style={{ left: '28%', top: '70%' }} aria-hidden>
            <span className="vh-round">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z" />
              </svg>
            </span>
          </div>
        </div>

        <div className="vh-cards">
          <AnimatePresence initial={false} custom={dir}>
            {vis.map(({ cat, role }) => (
              <motion.div
                key={cat.slug}
                className={`vh-card is-${role}`}
                custom={dir}
                variants={variants}
                initial="enter"
                animate={role}
                exit="exit"
                transition={spring}
                style={{ width: S.cardW, height: S.cardH, zIndex: role === 'cur' ? 3 : 2 }}
                data-role={role}
                data-cat={cat.slug}
              >
                <Card
                  cat={cat}
                  role={role}
                  video={newest.get(cat.category)}
                  label={name(cat)}
                  sub={`${cat.count.toLocaleString('en-IN')} ${t('videos.count')}${monthLabel(cat.latest, lang) ? ` · ${monthLabel(cat.latest, lang)}` : ''}`}
                  onClick={role === 'cur' ? playCur : () => user(role === 'next' ? 1 : -1)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="vh-top">
          <span className="vh-logo" aria-hidden>
            <img src="/brand/mark-on-light.png" width={368} height={120} alt="" />
          </span>
          <nav className="vh-nav" aria-label={t('videos.title')}>
            {NAV.map((c) => (
              <button key={c.slug} type="button" aria-pressed={c.slug === cur.slug} onClick={() => jump(CATS.indexOf(c))} data-testid={`video-hero-nav-${c.slug}`}>
                {short(c)}
              </button>
            ))}
          </nav>
          <div className="vh-icons">
            <button type="button" className="vh-icon" onClick={onSearch} aria-label={t('videos.search')}>
              <Search size={16} strokeWidth={2.4} aria-hidden />
            </button>
            <ShareButton item={{ path: '/ads/videos', title: `${VIDEO_CATS.total} ad videos by Dream Team Services` }} variant="icon" className="!h-[34px] !w-[34px] !bg-white/[0.12] !text-[color:var(--vh-cream)] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] hover:!bg-white/20" />
            <button type="button" className="vh-icon" onClick={() => onExplore(null)} aria-label={`${t('videos.allVideos')}: ${VIDEO_CATS.total.toLocaleString('en-IN')}`}>
              <Film size={16} strokeWidth={2.2} aria-hidden />
              <b aria-hidden>{VIDEO_CATS.total.toLocaleString('en-IN')}</b>
            </button>
          </div>
        </div>

        <div className="vh-copy">
          <h1 className="vh-eyebrow">{t('videos.title')}</h1>
          <p>{desc}</p>
        </div>

        <div className="vh-ctl">
          <button type="button" onClick={() => user(-1)} aria-label={t('videos.prevCat')} data-testid="video-hero-prev">
            {t('videos.prevBtn')}
          </button>
          <button type="button" onClick={() => user(1)} aria-label={t('videos.nextCat')} data-testid="video-hero-next">
            {t('videos.nextBtn')}
          </button>
        </div>

        <div key={`b-${cur.slug}`} className="vh-badges">
          <span className="vh-pill">
            <b>{count}</b>
            {t('videos.count')}
          </span>
          <span className="vh-pill">
            <b>{mon}</b>
            {year}
          </span>
          <span className="vh-pill">
            <b>{short(cur)}</b>
            {t('videos.adsWord')}
          </span>
          <button type="button" className="vh-explore" onClick={() => jumpExplore()} aria-label={`${t('videos.explore')}: ${name(cur)}`} data-testid="video-hero-explore">
            <svg viewBox="0 0 230 230" aria-hidden>
              <defs>
                <path id="vh-ring" d="M115,115 m-86,0 a86,86 0 1,1 172,0 a86,86 0 1,1 -172,0" />
              </defs>
              <text textLength="538" lengthAdjust="spacing">
                <textPath href="#vh-ring">{ring}</textPath>
              </text>
            </svg>
            <i aria-hidden />
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {name(cur)} · {count} {t('videos.count')}
        </p>
      </div>
    </section>
  )

  function jumpExplore() {
    setAuto(false)
    onExplore(cur.slug)
  }
}

function Card({ cat, role, video, label, sub, onClick }: { cat: VideoCat; role: Role; video?: AdVideo; label: string; sub: string; onClick: () => void }) {
  const [ok, setOk] = useState(false)
  const src = video?.thumbnail.replace('sz=w480', 'sz=w640')
  return (
    <button type="button" className="vh-cardbtn" onClick={onClick} aria-label={`${label} · ${sub}`} data-testid={role === 'cur' ? 'video-hero-card' : undefined} tabIndex={role === 'cur' ? 0 : -1}>
      <CatArt category={cat.category} />
      {src && (
        <img
          key={video?.id}
          src={src}
          alt=""
          loading={role === 'cur' ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={(e) => setOk(e.currentTarget.naturalWidth > 1)}
          onError={() => setOk(false)}
          className={`vh-thumb ${ok ? 'is-ok' : ''}`}
        />
      )}
      <span className="vh-shade" aria-hidden />
      <span className="vh-play" aria-hidden>
        <Play size={22} fill="currentColor" className="ml-0.5" />
      </span>
      <span className="vh-cap" aria-hidden>
        <b>{label}</b>
        <small>{sub}</small>
      </span>
    </button>
  )
}
