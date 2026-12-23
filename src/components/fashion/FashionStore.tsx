/**
 * Fashion store demo: the "After" screen of the reference reel (Dts ads/references/fashion_landing_ref_DD68KjVzghB.mp4).
 * One pinned stage with three phases:
 *   intro  - one card pops in at the centre with the deck stacked behind it
 *   fan    - the deck fans out under "The Ultimate COLLECTIONS" (+ two tilted tags, paragraph, Explore More)
 *   row    - on scroll the same cards straighten into a snapping product row under "Best Selling Product Of The COLLECTION"
 * Tapping a card opens the product page (shared-element image, size + colour pickers, Add to cart -> bag badge).
 */
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { ArrowLeft, Menu, ShoppingBag, Star, User, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { WhatsAppIcon } from '../../lib/brandIcons'
import { waTo } from '../../lib/site'
import { PRODUCTS, SIZES, inr, srcSet, type Product } from './products'
import '@fontsource/quicksand/300.css'
import '@fontsource/quicksand/500.css'
import '@fontsource/quicksand/600.css'
import '@fontsource/quicksand/700.css'
import './fashion.css'

type Phase = 'intro' | 'fan' | 'row'
const N = PRODUCTS.length
const ROT = [-14, -8, -3, 3, 8, 14]
const ARC = [22, 8, 0, 0, 8, 22]
// phones: a tighter hand of cards (smaller cards, more tilt, deeper arc)
const ROT_N = [-19, -11, -4, 4, 11, 19]
const ARC_N = [30, 12, 0, 0, 12, 30]
const STACK_ROT = [-9, -5, -2, 1, 4, 8]
const spring = { type: 'spring', stiffness: 170, damping: 24, mass: 0.9 } as const
const soft = { type: 'spring', stiffness: 220, damping: 28 } as const
const zFor = (i: number) => 10 - Math.round(Math.abs(i - (N - 1) / 2) * 2)

/* ---------- nav ---------- */
function Nav({ cart, onProducts, onAbout, menu, setMenu }: { cart: number; onProducts: () => void; onAbout: () => void; menu: boolean; setMenu: (v: boolean) => void }) {
  const links = (
    <>
      <a href="/demo/fashion" aria-current="page" onClick={(e) => { e.preventDefault(); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Home</a>
      <a href="#products" onClick={(e) => { e.preventDefault(); setMenu(false); onProducts() }}>Product</a>
      <a href="#about" onClick={(e) => { e.preventDefault(); setMenu(false); onAbout() }}>About Us</a>
      <a href="#about" onClick={(e) => { e.preventDefault(); setMenu(false); onAbout() }}>Contact</a>
    </>
  )
  return (
    <nav className="fd-nav" aria-label="Fashion demo">
      <button className="fd-ico fd-burger" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>
        {menu ? <X size={20} /> : <Menu size={20} />}
      </button>
      <div className="fd-logo">Fashion.</div>
      <div className="fd-links">{links}</div>
      <div className="fd-icons">
        <button className="fd-ico" aria-label="Account"><User size={19} strokeWidth={1.9} /></button>
        <button className="fd-ico" aria-label={`Bag, ${cart} items`} data-testid="fd-bag">
          <ShoppingBag size={19} strokeWidth={1.9} />
          <AnimatePresence>
            {cart > 0 && (
              <motion.span key={cart} className="fd-badge" initial={{ scale: 0.4 }} animate={{ scale: [1.35, 1] }} exit={{ scale: 0 }} transition={{ duration: 0.3 }}>
                {cart}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div className="fd-menu" initial={{ opacity: 0, scaleY: 0.85, y: -6 }} animate={{ opacity: 1, scaleY: 1, y: 0 }} exit={{ opacity: 0, scaleY: 0.9, y: -6 }} transition={soft}>
            {links}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}

/* ---------- card deck ---------- */
function Deck({ phase, onPick, selected }: { phase: Phase; onPick: (p: Product) => void; selected: Product | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<{ dx: number[]; narrow: boolean }>({ dx: Array(N).fill(0), narrow: false })
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const slots = Array.from(el.children) as HTMLElement[]
    const W = el.clientWidth
    const cw = slots[0]?.offsetWidth || 0
    const narrow = window.innerWidth < 900
    const step = cw * (narrow ? 0.46 : 0.86)
    const dx = slots.map((s, i) => W / 2 + (i - (N - 1) / 2) * step - (s.offsetLeft + cw / 2))
    setGeo((g) => (g.narrow === narrow && g.dx.every((v, i) => Math.abs(v - dx[i]) < 0.5) ? g : { dx, narrow }))
  }, [])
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
  const target = (i: number) => {
    if (row) return { x: 0, y: 0, rotate: 0, scale: 1 }
    if (phase === 'intro') return { x: geo.dx[i], y: 0, rotate: STACK_ROT[i], scale: 1 }
    const edge = geo.narrow && (i === 0 || i === N - 1)
    return { x: geo.dx[i], y: (geo.narrow ? ARC_N : ARC)[i], rotate: (geo.narrow ? ROT_N : ROT)[i], scale: edge ? 0.92 : 1 }
  }
  return (
    <motion.div
      ref={ref}
      className={`fd-deck${scroller ? ' is-row' : ''}`}
      data-testid="fd-deck"
      data-phase={phase}
      initial={{ opacity: 0, scale: 0.3, y: 80 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 150, damping: 20, mass: 1 }}
    >
      {PRODUCTS.map((p, i) => (
        <div className="fd-slot" key={p.id}>
          <motion.button
            type="button"
            className="fd-card"
            data-testid={`fd-card-${p.id}`}
            aria-label={`${p.name}, ${inr(p.price)}`}
            style={{ zIndex: row ? 1 : zFor(i) }}
            animate={target(i)}
            whileHover={{ y: -10, scale: 1.04, rotate: 0 }}
            whileTap={{ scale: 0.97 }}
            transition={{ ...spring, delay: row ? i * 0.03 : Math.abs(i - (N - 1) / 2) * 0.04 }}
            onClick={() => onPick(p)}
          >
            <motion.div className="fd-card-img" layoutId={`fd-img-${p.id}`} transition={spring} style={{ borderRadius: 22, opacity: selected?.id === p.id ? 0 : 1 }}>
              <img {...srcSet(p.photo, 300)} alt="" width={300} height={400} loading="eager" decoding="async" draggable={false} />
            </motion.div>
            <span className="fd-buy">Buy Now</span>
          </motion.button>
          <motion.div className="fd-meta" animate={{ opacity: row ? 1 : 0, y: row ? 0 : 8 }} transition={{ ...soft, delay: row ? 0.2 + i * 0.03 : 0 }} aria-hidden={!row}>
            <div>
              <b>{p.name}</b>
              <small><Star size={9} fill="currentColor" /> ({p.rating.toFixed(1)})</small>
            </div>
            <span>{inr(p.price)}</span>
          </motion.div>
        </div>
      ))}
    </motion.div>
  )
}

/* ---------- product page ---------- */
function Detail({ p, cart, onClose, onAdd, onProducts, onAbout }: { p: Product; cart: number; onClose: () => void; onAdd: () => void; onProducts: () => void; onAbout: () => void }) {
  const [size, setSize] = useState('S')
  const [color, setColor] = useState(0)
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState(false)
  const timer = useRef<number>()
  const add = () => {
    onAdd()
    setToast(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(false), 1500)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <motion.div className="fd-over" data-testid="fd-detail" role="dialog" aria-modal="true" aria-label={p.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
      <Nav cart={cart} menu={menu} setMenu={setMenu} onProducts={() => { onClose(); onProducts() }} onAbout={() => { onClose(); onAbout() }} />
      <button className="fd-back" onClick={onClose} data-testid="fd-back"><ArrowLeft size={15} /> Back</button>
      <div className="fd-over-scroll">
        <div className="fd-detail">
          <motion.div className="fd-hero-img" layoutId={`fd-img-${p.id}`} transition={spring} style={{ borderRadius: 26 }}>
            <img {...srcSet(p.photo, 720)} alt={p.name} width={720} height={960} decoding="async" draggable={false} />
          </motion.div>
          <motion.div className="fd-info" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ ...soft, delay: 0.12 }}>
            <h2>{p.name}</h2>
            <p className="fd-price">{inr(p.price)}.00</p>
            <p className="fd-desc">{p.desc}</p>
            <p className="fd-label">Select size (IN)</p>
            <div className="fd-sizes" role="group" aria-label="Size">
              {SIZES.map((s) => (
                <button key={s} className="fd-size" aria-pressed={size === s} onClick={() => setSize(s)}>{s}</button>
              ))}
            </div>
            <p className="fd-label">Select color</p>
            <div className="fd-colors" role="group" aria-label="Colour">
              {p.colors.map((c, i) => (
                <button key={c} className="fd-color" style={{ background: c }} aria-label={`Colour ${i + 1}`} aria-pressed={color === i} onClick={() => setColor(i)} />
              ))}
            </div>
            <motion.button className="fd-btn fd-add" whileTap={{ scale: 0.96 }} onClick={add} data-testid="fd-add">
              Add to cart <ShoppingBag size={15} />
            </motion.button>
          </motion.div>
        </div>
      </div>
      <AnimatePresence>
        {toast && (
          <motion.div className="fd-toast" role="status" initial={{ opacity: 0, y: 16, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 10, x: '-50%' }} transition={soft}>
            Added to bag · {size}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* ---------- page ---------- */
export default function FashionStore() {
  const reduce = useReducedMotion()
  const pinRef = useRef<HTMLDivElement>(null)
  const aboutRef = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const introDone = useRef(false)
  const [sel, setSel] = useState<Product | null>(null)
  const pending = useRef<Product | null>(null)
  const [cart, setCart] = useState(0)
  const [menu, setMenu] = useState(false)

  const { scrollYProgress } = useScroll({ target: pinRef, offset: ['start start', 'end end'] })
  useEffect(() => {
    const t = window.setTimeout(() => {
      introDone.current = true
      setPhase((p) => (p === 'intro' ? (scrollYProgress.get() > 0.3 ? 'row' : 'fan') : p))
    }, reduce ? 50 : 1050)
    return () => window.clearTimeout(t)
  }, [reduce, scrollYProgress])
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
  const scrollToAbout = useCallback(() => aboutRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), [reduce])

  const pick = (p: Product) => {
    if (phase === 'row') setSel(p)
    else {
      pending.current = p
      scrollToRow()
    }
  }
  useEffect(() => {
    if (phase !== 'row' || !pending.current) return
    const p = pending.current
    pending.current = null
    const t = window.setTimeout(() => setSel(p), 450)
    return () => window.clearTimeout(t)
  }, [phase])

  // product page open: lock the page, Esc closes
  useEffect(() => {
    if (!sel) return
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSel(null)
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [sel])

  const fan = phase === 'fan'
  const row = phase === 'row'
  const hide = { opacity: 0, pointerEvents: 'none' as const }
  return (
    <div className="fd">
      <div className="fd-pin" ref={pinRef}>
        <div className="fd-stage">
          <div className="fd-panel">
            <Nav cart={cart} menu={menu} setMenu={setMenu} onProducts={scrollToRow} onAbout={scrollToAbout} />
            <div className="fd-body" onClick={() => menu && setMenu(false)}>
              <div className="fd-head">
                <motion.div animate={row ? { ...hide, y: -28 } : fan ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 24 }} transition={soft} data-testid="fd-title-hero">
                  <div className="fd-t1">The Ultimate</div>
                  <h1 className="fd-t2">COLLECTIONS</h1>
                </motion.div>
                <motion.div animate={row ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 28 }} transition={{ ...soft, delay: row ? 0.08 : 0 }} data-testid="fd-title-row">
                  <div className="fd-t1">Best Selling Product Of The</div>
                  <h2 className="fd-t2">COLLECTION</h2>
                </motion.div>
              </div>
              <div className="fd-deckwrap" id="products">
                <motion.span className="fd-tag fd-tag--teal" animate={phase === 'intro' ? { opacity: 0, scale: 0.5, rotate: -12 } : { opacity: 1, scale: 1, rotate: -12 }} transition={{ ...spring, delay: 0.25 }}>
                  Get upto 20% OFF
                </motion.span>
                <motion.span className="fd-tag fd-tag--orange" animate={phase === 'intro' ? { opacity: 0, scale: 0.5, rotate: 12 } : { opacity: 1, scale: 1, rotate: 12 }} transition={{ ...spring, delay: 0.35 }}>
                  Best Seller
                </motion.span>
                <Deck phase={phase} onPick={pick} selected={sel} />
              </div>
              <div className="fd-foot">
                <motion.div animate={fan ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 18 }} transition={{ ...soft, delay: fan ? 0.3 : 0 }}>
                  <p className="fd-para">We don't split our collections into seasons. New models drop every week, and each one is made in just a few pieces.</p>
                  <button className="fd-btn" onClick={scrollToRow} data-testid="fd-explore">Explore More</button>
                </motion.div>
                <motion.div animate={row ? { opacity: 1, y: 0, pointerEvents: 'auto' } : { ...hide, y: 18 }} transition={{ ...soft, delay: row ? 0.35 : 0 }}>
                  <button className="fd-btn" onClick={() => pick(PRODUCTS[3])} data-testid="fd-seeall">See All Product</button>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="fd-cta" id="about" ref={aboutRef}>
        <p><b>Fashion.</b> is a live demo store by Dream Team Services: fan-out hero, snapping collection row and a one-tap product page, built phone-first.</p>
        <a className="fd-btn" href={waTo('Hi Dream Team Services, I want an online store like the Fashion demo.')} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={17} /> Want a store like this? Chat on WhatsApp
        </a>
        <Link to="/websites" className="fd-link">Back to Dream Team Services</Link>
      </section>

      <AnimatePresence>
        {sel && <Detail key={sel.id} p={sel} cart={cart} onClose={() => setSel(null)} onAdd={() => setCart((c) => c + 1)} onProducts={scrollToRow} onAbout={scrollToAbout} />}
      </AnimatePresence>
    </div>
  )
}
