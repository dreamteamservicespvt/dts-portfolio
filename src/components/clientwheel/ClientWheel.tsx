import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { preferredTheme } from '../../lib/theme'
import type { SheetOrigin } from './ClientSheet'
import { fallbackHue, useHues, type Hue } from './hues'
import './clientwheel.css'

/**
 * /clients hero: big two-tone headline, mono sub line and a wheel of client cards along a large circle
 * (reference reel: Figma "To path" card wheel). Every 2 s the wheel turns one card with the reel's
 * overshoot curve (0.71,-0.14,0.26,1.11 / 1000 ms) and the whole panel takes the colour of the card in the middle.
 * One transform animates (the wheel) and colours cross-fade by opacity, so it stays smooth on phones.
 */
export type WheelItem = {
  slug: string
  name: string
  kind: string
  tag: string
  /** card picture (already sized) + optional srcset; empty = logo / initials card */
  src: string
  srcSet?: string
  /** tiny copy of the picture used to read its colour */
  thumb: string
  /** object-position of the picture */
  pos: string
  /** shown when there is no picture */
  logo?: string
  initials?: string
}

export type WheelCopy = { line1: string; line2: string; view: string; clients: string }

type Geo = { w: number; h: number; cardW: number; cardH: number; R: number; deg: number; step: number; top: number; K: number }

// one card every 2 s, start to start (founder 21 Dec); the 1 s turn runs inside it
const HOLD = 2000
const mod = (a: number, n: number) => ((a % n) + n) % n

function useGeo(ref: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = useState<Geo | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const calc = () => {
      const w = el.clientWidth
      const panel = el.parentElement
      const ph = panel?.clientHeight || window.innerHeight
      if (!w) return
      const phone = w < 640
      const pad = phone ? 24 : 36
      // big cards: from the panel width, but always leave room for the headline above (panel = one full screen)
      const byW = phone ? w * 0.66 : w * 0.225
      const byH = (ph - (phone ? 175 : 270) - pad) / 1.38
      const cardW = Math.round(Math.max(phone ? 150 : 190, Math.min(phone ? 290 : 350, byW, byH)))
      const cardH = Math.round(cardW * 1.38)
      const h = cardH + pad
      const step = cardW * (phone ? 1.26 : 1.32)
      const R = Math.max(w * (phone ? 1.45 : 1.05), cardW * 4)
      const theta = step / R
      const top = 0
      // how many cards each side until they are fully out of the panel
      let K = 1
      while (K < 16) {
        const a = K * theta
        const out = R * Math.sin(a) - cardW * 0.9 > w / 2 || R * (1 - Math.cos(a)) > h - top + 4
        if (out) break
        K++
      }
      setG((o) => (o && o.w === w && o.h === h ? o : { w, h, cardW, cardH, R, deg: (theta * 180) / Math.PI, step, top, K: K + 1 }))
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    if (el.parentElement) ro.observe(el.parentElement)
    window.addEventListener('resize', calc)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', calc)
    }
  }, [ref])
  return g
}

/** The hero runs full screen under the see-through top bar, so the page is dark while it is shown (like Home). */
function useDarkPage() {
  useLayoutEffect(() => {
    const root = document.documentElement
    const had = root.classList.contains('dark')
    root.classList.add('dark', 'cw-page')
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = meta?.content
    if (meta) meta.content = '#050506'
    return () => {
      root.classList.remove('cw-page')
      if (!had && preferredTheme() !== 'dark') root.classList.remove('dark')
      if (meta && prev) meta.content = prev
    }
  }, [])
}

/** `children` render under the hero on the same (colour-shifting) background. */
export function ClientWheel({
  items,
  copy,
  children,
  onOpen,
  paused = false,
}: {
  items: WheelItem[]
  copy: WheelCopy
  children?: ReactNode
  /** tap on a card: open the client popup (flying out of that card) */
  onOpen?: (slug: string, origin: SheetOrigin) => void
  /** popup open: hold the wheel still */
  paused?: boolean
}) {
  useDarkPage()
  const reduce = useReducedMotion()
  const n = items.length
  const stageRef = useRef<HTMLDivElement>(null)
  const wheelRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const geo = useGeo(stageRef)
  const [pos, setPos] = useState(0)
  const posRef = useRef(0)
  posRef.current = pos

  const [focus, setFocus] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [inView, setInView] = useState(true)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden')

  const thumbs = useMemo(() => items.map((x) => ({ slug: x.slug, thumb: x.thumb })), [items])
  const hues = useHues(thumbs)
  const hueAt = useCallback((i: number): Hue => hues[items[mod(i, n)]?.slug] || fallbackHue(mod(i, n)), [hues, items, n])

  // wheel angle: written straight to the element (drag writes it too, no React re-render per frame)
  useLayoutEffect(() => {
    const el = wheelRef.current
    if (el && geo) el.style.transform = `rotate(${-pos * geo.deg}deg)`
  }, [pos, geo])

  // auto turn, paused only on keyboard focus, dragged, off screen or in a hidden tab; never with reduced motion
  useEffect(() => {
    if (reduce || paused || focus || dragging || !inView || !visible || n < 2) return
    const t = window.setTimeout(() => setPos((p) => p + 1), HOLD)
    return () => window.clearTimeout(t)
  }, [pos, reduce, paused, focus, dragging, inView, visible, n])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    const vis = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', vis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  // background colour layers: the newest fades in over the previous one (opacity only)
  const [h, s] = hueAt(pos)
  const [layers, setLayers] = useState<{ id: number; h: number; s: number }[]>([])
  const seq = useRef(0)
  useEffect(() => {
    setLayers((ls) => {
      const last = ls[ls.length - 1]
      if (last && last.h === h && last.s === s) return ls
      return [...ls.slice(-1), { id: ++seq.current, h, s }]
    })
  }, [h, s])

  // drag / swipe sideways (vertical swipes keep scrolling the page: touch-action pan-y)
  const drag = useRef<{ x: number; y: number; id: number; axis?: 'x' | 'y' } | null>(null)
  const suppress = useRef(false)
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || n < 2) return
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || !geo || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.axis) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        d.axis = 'x'
        stageRef.current?.setPointerCapture(e.pointerId)
        setDragging(true)
      } else if (Math.abs(dy) > 8) {
        drag.current = null
        return
      } else return
    }
    const off = Math.max(-1.15, Math.min(1.15, dx / geo.step))
    const el = wheelRef.current
    if (el) {
      el.style.transition = 'none'
      el.style.transform = `rotate(${-(posRef.current - off) * geo.deg}deg)`
    }
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d || d.axis !== 'x' || !geo) return
    const dx = e.clientX - d.x
    const raw = Math.abs(dx) / geo.step
    const steps = raw > 0.16 ? -Math.sign(dx) * Math.min(2, Math.max(1, Math.round(raw))) : 0
    const el = wheelRef.current
    if (el) {
      el.style.transition = ''
      el.style.transform = `rotate(${-(posRef.current + steps) * geo.deg}deg)`
    }
    suppress.current = true
    window.setTimeout(() => (suppress.current = false), 0)
    setDragging(false)
    if (steps) setPos((p) => p + steps)
  }

  const onCard = (e: MouseEvent<HTMLAnchorElement>, k: number) => {
    if (suppress.current) {
      e.preventDefault()
      return
    }
    // ctrl/cmd/shift click keeps the normal link (open the profile in a new tab)
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    if (!onOpen) {
      if (k !== posRef.current) {
        e.preventDefault()
        setPos(k)
      }
      return
    }
    e.preventDefault()
    if (k !== posRef.current) setPos(k)
    const b = e.currentTarget.getBoundingClientRect()
    const [hh, ss] = hueAt(k)
    onOpen(items[mod(k, n)]!.slug, { x: b.left + b.width / 2, y: b.top + b.height / 2, h: hh, s: ss })
  }
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    let acc = 0
    let last = 0
    let stepped = 0
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0
      if (!dx) return
      e.preventDefault()
      const now = performance.now()
      if (now - last > 260) acc = 0
      last = now
      acc += dx
      // one card per ~40px of sideways scroll, at most one per 0.32 s so a fast flick never spins away
      if (Math.abs(acc) >= 40 && now - stepped > 320) {
        const dir = Math.sign(acc)
        acc = 0
        stepped = now
        setPos((p) => p + dir)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setPos((p) => p + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setPos((p) => p - 1)
    }
  }

  const ks: number[] = []
  if (geo && n) for (let k = pos - geo.K; k <= pos + geo.K; k++) ks.push(k)
  const active = n ? items[mod(pos, n)] : undefined

  return (
    <section ref={rootRef} className="cw" data-testid="client-wheel" data-count={n} aria-labelledby="cw-title">
      <div aria-hidden className="cw-bgs">
        {layers.map((l) => (
          <span key={l.id} className="cw-bg" style={{ '--h': l.h, '--s': `${l.s}%` } as React.CSSProperties} />
        ))}
      </div>
      <div className="cw-wrap">
        <div className="cw-panel">
          <span aria-hidden className="cw-sheen" />

          <div className="cw-copy">
            <h1 id="cw-title" className="cw-title">
              <span className="cw-l1">{copy.line1}</span>
              <span className="cw-l2">{copy.line2}</span>
            </h1>
          </div>

          <div
            ref={stageRef}
            className={`cw-stage ${dragging ? 'is-drag' : ''}`}
            style={geo ? { height: geo.h } : undefined}
            role="group"
            aria-roledescription="carousel"
            aria-label={copy.clients}
            tabIndex={0}
            onKeyDown={onKey}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => {
              drag.current = null
              setDragging(false)
              const el = wheelRef.current
              if (el && geo) {
                el.style.transition = ''
                el.style.transform = `rotate(${-posRef.current * geo.deg}deg)`
              }
            }}
            onFocus={(e) => (e.target as HTMLElement).matches?.(':focus-visible') && setFocus(true)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocus(false)}
          >
            {geo && (
              <div
                ref={wheelRef}
                className={`cw-wheel ${reduce ? 'is-reduce' : ''}`}
                style={{ top: geo.top + geo.R, '--cw': `${geo.cardW}px`, '--ch': `${geo.cardH}px` } as React.CSSProperties}
              >
                {ks.map((k) => {
                  const it = items[mod(k, n)]
                  const near = Math.abs(k - pos) <= Math.max(1, geo.K - 2)
                  const [ch, cs] = hueAt(k)
                  return (
                    <Link
                      key={k}
                      to={`/clients/${it.slug}`}
                      className={`cw-card ${k === pos ? 'is-on' : ''}`}
                      style={{ transform: `rotate(${k * geo.deg}deg) translateY(${-geo.R}px)`, '--h': ch, '--s': `${cs}%` } as React.CSSProperties}
                      onClick={(e) => onCard(e, k)}
                      tabIndex={near ? 0 : -1}
                      aria-hidden={near ? undefined : true}
                      aria-label={`${it.name}: ${copy.view}`}
                      draggable={false}
                      data-testid="wheel-card"
                    >
                      {it.src ? (
                        <img src={it.src} srcSet={it.srcSet} sizes={`${geo.cardW}px`} alt="" draggable={false} decoding="async" crossOrigin="anonymous" style={{ objectPosition: it.pos }} />
                      ) : (
                        <span aria-hidden className="cw-logo">
                          {it.logo ? <img src={it.logo} alt="" draggable={false} decoding="async" /> : <span>{it.initials}</span>}
                        </span>
                      )}
                      <span aria-hidden className="cw-shade" />
                      <span className="cw-tag">{it.tag}</span>
                      <span className="cw-meta">
                        <b>{it.name}</b>
                        {it.kind && <small>{it.kind}</small>}
                        <span className="cw-btn">{copy.view}</span>
                      </span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
          <p className="sr-only" aria-live={focus ? 'polite' : 'off'}>
            {active?.name}
          </p>
        </div>
      </div>
      {children}
    </section>
  )
}
