/**
 * /software in the style of the "Fashion." landing reel (Dts ads/references/fashion_landing_ref_DD68KjVzghB.mp4), with our real software.
 * One pinned stage, three phases:
 *   intro - one card pops in at the centre with the deck stacked behind it
 *   fan   - the deck fans out under "The Ultimate SOFTWARE" (+ two tilted tags, paragraph, Explore More)
 *   row   - on scroll the same cards straighten into a snapping row of app screens
 * A card opens the product page (/software/:slug): shared-element screen, feature chips, phone / laptop view,
 * Add to enquiry -> bag -> one WhatsApp message with everything picked.
 */
import { AnimatePresence, motion, useIsPresent, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { ArrowLeft, ArrowUpRight, ChevronRight, Laptop as LaptopIcon, Smartphone } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Laptop, ShotImage } from '../Media'
import { ShareButton } from '../Share'
import { Reveal } from '../ui'
import { useContent } from '../../data/content'
import type { Software as SW } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { WhatsAppIcon } from '../../lib/brandIcons'
import { hasAsset } from '../../lib/img'
import { waTo } from '../../lib/site'
import { SCREENS, cardSrc, cardSrcSet, type Screen } from './screens'
import '@fontsource/quicksand/300.css'
import '@fontsource/quicksand/500.css'
import '@fontsource/quicksand/600.css'
import '@fontsource/quicksand/700.css'
import './softstore.css'

type Phase = 'intro' | 'fan' | 'row'
/** enquiry bag: software slug -> picked feature indexes */
type Cart = Record<string, number[]>

const ROT = [-14, -8, -3, 3, 8, 14]
const ARC = [22, 8, 0, 0, 8, 22]
// phones: a tighter hand of cards (smaller cards, more tilt, deeper arc)
const ROT_N = [-19, -11, -4, 4, 11, 19]
const ARC_N = [30, 12, 0, 0, 12, 30]
const spring = { type: 'spring', stiffness: 170, damping: 24, mass: 0.9 } as const
const soft = { type: 'spring', stiffness: 220, damping: 28 } as const
/** read a 6-step table for a deck of any size */
const at = (arr: number[], i: number, n: number) => arr[Math.round((i * (arr.length - 1)) / Math.max(1, n - 1))]

const EN = {
  t1: 'The Ultimate',
  t2: 'SOFTWARE',
  tagA: 'Free live demo',
  tagB: 'WhatsApp built-in',
  explore: 'Explore More',
  r1: 'Ready Software Built For Your',
  r2: 'BUSINESS',
  view: 'View',
  kind: { school: 'School software', gym: 'Gym software' } as Record<string, string>,
  pick: 'Pick what you need',
  seeOn: 'See it on',
  phone: 'Phone',
  laptop: 'Laptop',
  add: 'Add to enquiry',
  update: 'Update enquiry',
  added: 'Added. Tap the bag to send it on WhatsApp',
  demo: 'Try the live demo',
  back: 'Back',
  bag: 'Your enquiry',
  empty: 'Nothing here yet. Open a software and tap Add to enquiry.',
  send: 'Send on WhatsApp',
  remove: 'Remove',
  contact: 'Contact',
  close: 'Close menu',
  picked: (k: number) => `${k} feature${k === 1 ? '' : 's'} picked`,
}
type Txt = typeof EN
const TE: Txt = {
  t1: 'స్కూల్స్ & జిమ్స్ కోసం',
  t2: 'సాఫ్ట్‌వేర్',
  tagA: 'ఉచిత లైవ్ డెమో',
  tagB: 'WhatsApp తో',
  explore: 'ఇంకా చూడండి',
  r1: 'మీ బిజినెస్ కోసం తయారైన',
  r2: 'రెడీ సాఫ్ట్‌వేర్',
  view: 'చూడండి',
  kind: { school: 'స్కూల్ సాఫ్ట్‌వేర్', gym: 'జిమ్ సాఫ్ట్‌వేర్' },
  pick: 'మీకు కావాల్సినవి ఎంచుకోండి',
  seeOn: 'ఇందులో చూడండి',
  phone: 'ఫోన్',
  laptop: 'ల్యాప్‌టాప్',
  add: 'ఎంక్వైరీలో పెట్టండి',
  update: 'ఎంక్వైరీ మార్చండి',
  added: 'పెట్టాం. WhatsApp లో పంపడానికి బ్యాగ్ నొక్కండి',
  demo: 'లైవ్ డెమో చూడండి',
  back: 'వెనక్కి',
  bag: 'మీ ఎంక్వైరీ',
  empty: 'ఇంకా ఏమీ లేదు. ఒక సాఫ్ట్‌వేర్ తెరిచి ఎంక్వైరీలో పెట్టండి.',
  send: 'WhatsApp లో పంపండి',
  remove: 'తీసేయండి',
  contact: 'సంప్రదించండి',
  close: 'మెనూ మూసేయండి',
  picked: (k: number) => `${k} ఎంచుకున్నారు`,
}

const deskShot = (s: SW) => {
  if (s.shotUrl) return s.shotUrl
  const p = `/shots/software-${s.slug}-desktop.webp`
  return hasAsset(p) ? p : `/shots/${s.shot}`
}
const split = (name: string) => {
  const [brand, ...rest] = name.split(/ [–-] /)
  return { brand, title: rest.join(' – ') || brand }
}
const CART_KEY = 'dts.sw.enquiry'
const loadCart = (): Cart => {
  try {
    const v = JSON.parse(sessionStorage.getItem(CART_KEY) || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}
const enquiryText = (cart: Cart, list: SW[]) => {
  const lines = Object.entries(cart).flatMap(([slug, idx]) => {
    const s = list.find((w) => w.slug === slug)
    if (!s) return []
    const f = idx.map((i) => s.features[i]).filter(Boolean)
    return [`• ${s.name}${f.length ? ` (${f.join(', ')})` : ''}`]
  })
  return lines.length
    ? `Hi Dream Team Services, I am interested in:\n${lines.join('\n')}\nPlease share the price and a demo.`
    : 'Hi Dream Team Services, please share the price of your school and gym software.'
}

/** the DTS intro plays over the first page of a visit: start the deck pop only after it has gone */
function useIntroGone() {
  const [gone, setGone] = useState(() => typeof document === 'undefined' || !document.querySelector('[data-testid=intro]'))
  useEffect(() => {
    if (gone) return
    const check = () => !document.querySelector('[data-testid=intro]')
    if (check()) {
      setGone(true)
      return
    }
    const mo = new MutationObserver(() => {
      if (check()) {
        setGone(true)
        mo.disconnect()
      }
    })
    mo.observe(document.body, { childList: true, subtree: true })
    const t = window.setTimeout(() => setGone(true), 4500)
    return () => {
      mo.disconnect()
      window.clearTimeout(t)
    }
  }, [gone])
  return gone
}

/* ---------- card deck ---------- */
function Deck({ screens, phase, ready, onPick, openId, x }: { screens: Screen[]; phase: Phase; ready: boolean; onPick: (s: Screen) => void; openId: string | null; x: Txt }) {
  const { lang } = useLang()
  const N = screens.length
  const ref = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<{ dx: number[]; cx: number[]; cw: number; narrow: boolean }>({ dx: Array(N).fill(0), cx: Array(N).fill(0), cw: 0, narrow: false })
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const slots = Array.from(el.children) as HTMLElement[]
    const W = el.clientWidth
    const cw = slots[0]?.offsetWidth || 0
    const narrow = window.innerWidth < 900
    const step = cw * (narrow ? 0.46 : 0.86)
    const dx = slots.map((s, i) => W / 2 + (i - (N - 1) / 2) * step - (s.offsetLeft + cw / 2))
    const cx = slots.map((s) => W / 2 - (s.offsetLeft + cw / 2))
    setGeo((g) => (g.narrow === narrow && g.cw === cw && g.dx.length === dx.length && g.dx.every((v, i) => Math.abs(v - dx[i]) < 0.5) ? g : { dx, cx, cw, narrow }))
  }, [N])
  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (ref.current) ro.observe(ref.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure])
  const row = phase === 'row'
  // the row only becomes a real scroller once the cards have straightened
  const [scroller, setScroller] = useState(false)
  useEffect(() => {
    if (!row) {
      setScroller(false)
      return
    }
    const t = setTimeout(() => setScroller(true), 520)
    return () => clearTimeout(t)
  }, [row])
  // intro (founder's reel, 27 Dec): ONE neat stack rises, its top card shuffles to the back twice, then it spreads into the fan
  const reduce = useReducedMotion()
  const start = (Math.floor(N / 2) + N - 2) % N
  const topRef = useRef(start)
  const [top, setTop] = useState(start)
  const [lift, setLift] = useState<number | null>(null)
  const intro = phase === 'intro'
  useEffect(() => {
    if (!ready || !intro || reduce) return
    const ts: number[] = []
    for (let k = 0; k < 2; k++) {
      const base = 700 + k * 620
      ts.push(window.setTimeout(() => setLift(topRef.current), base))
      ts.push(window.setTimeout(() => {
        topRef.current = (topRef.current + 1) % N
        setTop(topRef.current)
        setLift(null)
      }, base + 270))
    }
    return () => ts.forEach((t) => window.clearTimeout(t))
  }, [ready, intro, reduce, N])
  const depth = (i: number) => (i - top + N) % N
  // the first frame after measuring jumps straight into the stack (no slide from the slots)
  const [snap, setSnap] = useState(true)
  useEffect(() => {
    if (!geo.cw) return
    const r = requestAnimationFrame(() => setSnap(false))
    return () => cancelAnimationFrame(r)
  }, [geo.cw])
  const zFor = (i: number) => (intro ? (lift === i ? 30 : 20 - depth(i)) : 10 - Math.round(Math.abs(i - (N - 1) / 2) * 2))
  const target = (i: number) => {
    if (row) return { x: 0, y: 0, rotate: 0, scale: 1 }
    if (intro) {
      const cx = geo.cx[i] ?? 0
      if (lift === i) return { x: cx + geo.cw * 0.6, y: -16, rotate: 10, scale: 0.8 }
      const d = Math.min(depth(i), 3)
      return { x: cx + d * 7, y: -d * 3, rotate: d * 1.8, scale: 0.8 - d * 0.014 }
    }
    const edge = geo.narrow && (i === 0 || i === N - 1)
    return { x: geo.dx[i] ?? 0, y: at(geo.narrow ? ARC_N : ARC, i, N), rotate: at(geo.narrow ? ROT_N : ROT, i, N), scale: edge ? 0.92 : 1 }
  }
  return (
    <motion.div
      ref={ref}
      className={`sw-deck${scroller ? ' is-row' : ''}`}
      data-testid="sw-deck"
      data-phase={phase}
      initial={{ opacity: 0, y: 160 }}
      animate={ready && !snap ? { opacity: 1, y: 0 } : { opacity: 0, y: 160 }}
      transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 1 }}
    >
      {screens.map((s, i) => (
        <div className="sw-slot" key={s.id}>
          <motion.button
            type="button"
            className="sw-card"
            data-testid={`sw-card-${s.id}`}
            aria-label={`${s[lang]}, ${x.kind[s.slug] ?? s.slug}`}
            style={{ zIndex: row ? 1 : zFor(i) }}
            animate={target(i)}
            whileHover={{ y: -10, scale: 1.04, rotate: 0 }}
            whileTap={{ scale: 0.97 }}
            transition={snap ? { duration: 0 } : intro ? { type: 'spring', stiffness: 300, damping: 28 } : { ...spring, delay: row ? i * 0.03 : Math.abs(i - (N - 1) / 2) * 0.04 }}
            onClick={() => onPick(s)}
          >
            <motion.div className="sw-card-img" layoutId={`sw-img-${s.id}`} transition={spring} style={{ borderRadius: 22, opacity: openId === s.id ? 0 : 1 }}>
              <img src={cardSrc(s)} srcSet={s.img ? undefined : cardSrcSet(s)} sizes="(max-width: 899px) 40vw, 190px" alt="" width={390} height={520} loading="eager" decoding="async" draggable={false} />
            </motion.div>
            <span className="sw-buy">{x.view}</span>
          </motion.button>
          <motion.div className="sw-meta" animate={{ opacity: row ? 1 : 0, y: row ? 0 : 8 }} transition={{ ...soft, delay: row ? 0.2 + i * 0.03 : 0 }} aria-hidden={!row}>
            <div>
              <b>{s[lang]}</b>
              <small>{x.kind[s.slug] ?? s.slug}</small>
            </div>
            <span>
              <ArrowUpRight size={13} strokeWidth={2.4} />
            </span>
          </motion.div>
        </div>
      ))}
    </motion.div>
  )
}

/* ---------- product page ---------- */
function Detail({ sw, screen, x, cart, list, onClose }: {
  sw: SW
  screen: Screen
  x: Txt
  cart: Cart
  list: SW[]
  onClose: () => void
  onAdd: (slug: string, picked: number[]) => void
  onRemove: (slug: string) => void
}) {
  const { t, tr, lang } = useLang()
  // while the page flies back to its card the fading layer must not swallow taps
  const present = useIsPresent()
  const inCart = cart[sw.slug]
  const [view, setView] = useState<'phone' | 'laptop'>('phone')
  const [picked, setPicked] = useState<number[]>(() => inCart ?? [])
  const n = split(tr(sw, 'name'))
  const feats = lang === 'te' && sw.features_te?.length === sw.features.length ? sw.features_te : sw.features
  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((v) => v !== i) : [...p, i].sort((a, b) => a - b)))
  return (
    <motion.div className="sw-over sw-tokens" data-testid="sw-detail" role="dialog" aria-modal="true" aria-label={n.title} style={{ pointerEvents: present ? 'auto' : 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
      <button type="button" className="sw-back" onClick={onClose} data-testid="sw-back">
        <ArrowLeft size={15} /> {x.back}
      </button>
      <div className="sw-over-scroll">
        <div className="sw-detail">
          <motion.div className="sw-hero-img" layoutId={`sw-img-${screen.id}`} transition={spring} style={{ borderRadius: 26 }}>
            <img src={cardSrc(screen)} alt={`${screen[lang] || n.title}: ${n.title}`} width={780} height={1040} decoding="async" draggable={false} />
            <AnimatePresence>
              {view === 'laptop' && (
                <motion.div key="lap" className="sw-hero-lap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <motion.div className="sw-lap" initial={{ y: 20, scale: 0.94 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, scale: 0.97 }} transition={soft}>
                    <div className="sw-lap-screen">
                      <img src={deskShot(sw)} alt={`${n.title} on a laptop`} width={1440} height={900} decoding="async" draggable={false} />
                    </div>
                    <div className="sw-lap-base" />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <motion.div className="sw-info" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ ...soft, delay: 0.12 }}>
            <h2>{n.title}</h2>
            <p className="sw-price">{n.brand}</p>
            <p className="sw-desc">{tr(sw, 'desc')}</p>
            <p className="sw-label">{x.pick}</p>
            <div className="sw-sizes" role="group" aria-label={x.pick}>
              {feats.map((f, i) => (
                <button key={i} type="button" className="sw-size" aria-pressed={picked.includes(i)} onClick={() => toggle(i)}>
                  {f}
                </button>
              ))}
            </div>
            <p className="sw-label">{x.seeOn}</p>
            <div className="sw-views" role="group" aria-label={x.seeOn}>
              <button type="button" className="sw-view" aria-pressed={view === 'phone'} onClick={() => setView('phone')} data-testid="sw-view-phone">
                <Smartphone size={15} /> {x.phone}
              </button>
              <button type="button" className="sw-view" aria-pressed={view === 'laptop'} onClick={() => setView('laptop')} data-testid="sw-view-laptop">
                <LaptopIcon size={15} /> {x.laptop}
              </button>
            </div>
            <div className="sw-actions">
              <a className="sw-btn sw-add" href={waTo(enquiryText({ [sw.slug]: picked }, list))} target="_blank" rel="noopener noreferrer" data-testid="sw-ask-one">
                <WhatsAppIcon size={16} /> {t('cta.askPrice')}
              </a>
              {sw.url && (
                <a className="sw-demo" href={sw.url} target="_blank" rel="noopener noreferrer" data-testid="sw-demo">
                  {x.demo} <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}

/* ---------- page ---------- */
export default function SoftStore({ slug }: { slug?: string }) {
  const reduce = useReducedMotion()
  const c = useContent()
  const { t, tr, lang } = useLang()
  const x = lang === 'te' ? TE : EN
  const navigate = useNavigate()
  const loc = useLocation()
  const st = (loc.state ?? {}) as { fromList?: boolean; card?: string }
  const list = c.software
  const screens = SCREENS.filter((s) => list.some((w) => w.slug === s.slug))
  const sw = slug ? list.find((s) => s.slug === slug) : undefined
  const screen: Screen | null = sw
    ? screens.find((s) => s.id === st.card && s.slug === sw.slug) ??
      screens.find((s) => s.slug === sw.slug) ?? { id: `${sw.slug}-shot`, slug: sw.slug, en: '', te: '', img: `/shots/software-${sw.slug}-mobile.webp` }
    : null

  const ready = useIntroGone()
  const pinRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const introDone = useRef(false)
  const pending = useRef<Screen | null>(null)
  const [cart, setCart] = useState<Cart>(loadCart)
  useEffect(() => {
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch { /* private mode */ }
  }, [cart])

  const { scrollYProgress } = useScroll({ target: pinRef, offset: ['start start', 'end end'] })
  useEffect(() => {
    if (!ready) return
    const tm = window.setTimeout(() => {
      introDone.current = true
      setPhase((p) => (p === 'intro' ? (scrollYProgress.get() > 0.3 ? 'row' : 'fan') : p))
    }, reduce ? 50 : 1950)
    return () => window.clearTimeout(tm)
  }, [ready, reduce, scrollYProgress])
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (v > 0.32) {
      introDone.current = true
      setPhase('row')
    } else if (v < 0.24 && introDone.current) setPhase('fan')
  })

  const scrollToRow = useCallback(() => {
    const el = pinRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY + el.offsetHeight - window.innerHeight
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' })
  }, [reduce])

  const open = useCallback((s: Screen) => navigate(`/software/${s.slug}`, { state: { fromList: true, card: s.id } }), [navigate])
  const close = useCallback(() => (st.fromList ? navigate(-1) : navigate('/software', { replace: true })), [navigate, st.fromList])
  const pick = (s: Screen) => {
    if (phase === 'row') open(s)
    else {
      pending.current = s
      scrollToRow()
    }
  }
  useEffect(() => {
    if (phase !== 'row' || !pending.current) return
    const s = pending.current
    pending.current = null
    const tm = window.setTimeout(() => open(s), 450)
    return () => window.clearTimeout(tm)
  }, [phase, open])

  // product page open: lock the page, Esc closes
  useEffect(() => {
    if (!sw) return
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [sw, close])

  const addToCart = (s: string, picked: number[]) => setCart((cur) => ({ ...cur, [s]: picked }))
  const remove = (s: string) =>
    setCart((cur) => {
      const next = { ...cur }
      delete next[s]
      return next
    })

  const fan = phase === 'fan'
  const row = phase === 'row'
  const hide = { opacity: 0, pointerEvents: 'none' as const }
  return (
    <div className="sw sw-tokens">
      <div className="sw-pin" ref={pinRef}>
        <div className="sw-stage">
          <div className="sw-panel">
            <div className="sw-body">
              <div className="sw-head">
                <motion.div animate={row ? { ...hide, y: -28 } : fan ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 24 }} transition={soft} data-testid="sw-title-hero">
                  <div className="sw-t1">{x.t1}</div>
                  <h1 className="sw-t2">{x.t2}</h1>
                </motion.div>
                <motion.div animate={row ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 28 }} transition={{ ...soft, delay: row ? 0.08 : 0 }} data-testid="sw-title-row">
                  <div className="sw-t1">{x.r1}</div>
                  <h2 className="sw-t2">{x.r2}</h2>
                </motion.div>
              </div>
              <div className="sw-deckwrap" id="screens">
                <motion.span className="sw-tag sw-tag--teal" animate={phase === 'intro' || row ? { opacity: 0, scale: 0.5, rotate: -12 } : { opacity: 1, scale: 1, rotate: -12 }} transition={{ ...spring, delay: fan ? 0.25 : 0 }}>
                  {x.tagA}
                </motion.span>
                <motion.span className="sw-tag sw-tag--orange" animate={phase === 'intro' || row ? { opacity: 0, scale: 0.5, rotate: 12 } : { opacity: 1, scale: 1, rotate: 12 }} transition={{ ...spring, delay: fan ? 0.35 : 0 }}>
                  {x.tagB}
                </motion.span>
                <Deck screens={screens} phase={phase} ready={ready} onPick={pick} openId={screen?.id ?? null} x={x} />
              </div>
              <div className="sw-foot">
                <motion.div animate={fan ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 18 }} transition={{ ...soft, delay: fan ? 0.3 : 0 }}>
                  <p className="sw-para">{t('soft.sub')}</p>
                  <button type="button" className="sw-btn" onClick={scrollToRow} data-testid="sw-explore">
                    {x.explore}
                  </button>
                </motion.div>
                <motion.div animate={row ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 18 }} transition={{ ...soft, delay: row ? 0.35 : 0 }}>
                  <a className="sw-btn" href={waTo(enquiryText({}, list))} target="_blank" rel="noopener noreferrer" data-testid="sw-ask">
                    <WhatsAppIcon size={16} /> {t('cta.askPrice')}
                  </a>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* founder 27 Dec: the two software cards from the old page, back under the deck */}
      <section className="sw-list" aria-label={t('soft.title')}>
        {list.map((s, i) => {
          const n = split(tr(s, 'name'))
          return (
            <Reveal key={s.slug} delay={i * 0.06}>
              <article className="sw-lcard group">
                <Link to={`/software/${s.slug}`} className="sw-lcard-shot" aria-label={n.title}>
                  <Laptop className="transition-transform duration-500 group-hover:-translate-y-1">
                    <ShotImage src={deskShot(s)} alt={`${n.title} screen`} width={1100} height={688} sizes="(min-width: 1024px) 520px, 86vw" />
                  </Laptop>
                </Link>
                <div className="sw-lcard-body">
                  <p className="sw-lcard-brand">{n.brand}</p>
                  <h2>{n.title}</h2>
                  <p className="sw-lcard-desc">{tr(s, 'desc')}</p>
                  <div className="sw-lcard-actions">
                    <Link to={`/software/${s.slug}`} className="sw-btn">
                      {t('cta.viewDetails')} <ChevronRight size={17} />
                    </Link>
                    <ShareButton item={{ path: `/software/${s.slug}`, title: s.name, price: 'Ask price on WhatsApp' }} variant="icon" className="h-[48px] w-[48px]" />
                  </div>
                </div>
              </article>
            </Reveal>
          )
        })}
      </section>

      <section className="sw-cta" id="custom">
        <h2>{t('soft.custom')}</h2>
        <p>{t('soft.customSub')}</p>
        <a className="sw-btn" href={waTo('Hi Dream Team Services, I need custom software for my business.')} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={17} /> {t('cta.askPrice')}
        </a>
      </section>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sw && screen && <Detail key={sw.slug} sw={sw} screen={screen} x={x} cart={cart} list={list} onClose={close} onAdd={addToCart} onRemove={remove} />}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
