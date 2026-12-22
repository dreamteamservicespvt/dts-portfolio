import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/oswald'
import '@fontsource/yellowtail'
import type { Website } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { hasAsset, img } from '../../lib/img'
import { useTheme } from '../../lib/theme'
import { desktopShot, mobileShot } from '../Media'
import { Reveal } from '../ui'
import './workslider.css'

/*
 * "Websites we built": full-bleed card slider (reference reel B--7R8zAHGf).
 * The active website fills the stage; the next ones wait as portrait cards. Next = the first card grows
 * into the stage (its phone shot cross-fades into the desktop shot), the row slides left, the old one
 * re-joins at the end, then the text rises out of masks. Prev = the reverse (the stage shrinks back
 * into the first card). Phone: tall stage, phone shots, cards along the bottom, swipe.
 */

const EASE = [0.76, 0, 0.24, 1] as const
const OUT = [0.22, 1, 0.36, 1] as const
const AUTOPLAY_S = 6.5
const ROW = 5

const pad2 = (n: number) => String(n).padStart(2, '0')

type Geo = { W: number; H: number; phone: boolean; lift: number; pad: number; cw: number; ch: number; step: number; rl: number; rt: number; r: number }

function geometry(W: number, H: number): Geo {
  if (W < 720) {
    const pad = Math.round(Math.max(18, W * 0.05))
    // founder 22 Dec: next-site cards were too small on phones (0.27W); desktop untouched
    const cw = Math.round(W * 0.36)
    const ch = Math.round(cw * 1.42)
    // founder 21 Dec: cards + text + arrows sit higher on phones (clear of the browser bar and the floating buttons)
    const lift = Math.round(Math.min(96, Math.max(36, H * 0.085)))
    return { W, H, phone: true, lift, pad, cw, ch, step: cw + 10, rl: pad, rt: Math.round(H - lift - 22 - 44 - 18 - ch), r: 12 }
  }
  const pad = Math.round(W * 0.045)
  const cw = Math.round(Math.min(224, Math.max(112, W * 0.146)))
  const ch = Math.round(cw * 1.55)
  const rt = Math.round(Math.min(H * 0.43, H - ch - Math.max(84, H * 0.17)))
  return { W, H, phone: false, lift: 0, pad, cw, ch, step: Math.round(cw * 1.13), rl: Math.round(W * 0.42), rt, r: 14 }
}

function titleSize(name: string, g: Geo) {
  const L = name.length
  const base = g.phone ? Math.min(g.W * 0.118, g.H * 0.075) : Math.min(g.W * 0.064, g.H * 0.11, 104)
  const f = L > 26 ? 0.62 : L > 18 ? 0.74 : L > 12 ? 0.88 : 1
  return Math.round(base * f)
}

type Exp = { idx: number; slot: number; mode: 'grow' | 'shrink' }

export function WorkSlider({ sites, total, hero, limit = 8 }: { sites: Website[]; total: number; hero?: { title: string; sub: string }; limit?: number }) {
  const { t, tr } = useLang()
  const { theme } = useTheme()
  const reduce = !!useReducedMotion()
  const items = useMemo(() => sites.filter((s) => hasAsset(desktopShot(s))).slice(0, limit), [sites, limit])
  const n = items.length

  const stageRef = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<Geo | null>(null)
  // founder 22 Dec: phones felt "disturbing", so a quicker grow there
  const D = geo?.phone ? 0.7 : 0.95
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0) setGeo((g) => (g && g.W === r.width && g.H === r.height ? g : geometry(r.width, r.height)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const [active, setActive] = useState(0)
  const [bg, setBg] = useState(0)
  const [text, setText] = useState<number | null>(0)
  const [exp, setExp] = useState<Exp | null>(null)
  const textDelay = useRef(0)
  const busy = exp !== null

  // in view / page visible / hover: drives autoplay + lazy image loading
  const [seen, setSeen] = useState(false)
  const [inView, setInView] = useState(false)
  const [hover, setHover] = useState(false)
  const [focusIn, setFocusIn] = useState(false)
  const [pageOn, setPageOn] = useState(true)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting)
      if (e.isIntersecting) setSeen(true)
    }, { rootMargin: '200px 0px', threshold: 0.15 })
    io.observe(el)
    const vis = () => setPageOn(!document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  // end of a grow/shrink: a plain timer (onAnimationComplete was not reliable here)
  const timer = useRef<number | undefined>(undefined)
  const finish = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => doneRef.current(), D * 1000 + 40)
  }
  const doneRef = useRef<() => void>(() => {})
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const go = useCallback(
    (dir: 1 | -1, slot = 0) => {
      if (busy || n < 2) return
      if (dir === 1) {
        const to = (active + 1 + slot) % n
        if (reduce || !geo) {
          setActive(to)
          setBg(to)
          textDelay.current = 0
          setText(to)
          return
        }
        textDelay.current = 0
        finish()
        setExp({ idx: to, slot, mode: 'grow' })
        setActive(to)
        setText(null)
      } else {
        const to = (active - 1 + n) % n
        if (reduce || !geo) {
          setActive(to)
          setBg(to)
          textDelay.current = 0
          setText(to)
          return
        }
        textDelay.current = D * 0.45
        finish()
        setExp({ idx: active, slot: 0, mode: 'shrink' })
        setBg(to)
        setActive(to)
        setText(to)
      }
    },
    [busy, n, active, reduce, geo],
  )

  // founder 21 Dec: on Home the page STOPS on this section and scrolling walks through the cards (pinned stage),
  // then the page moves on. Arrows / swipe / keys scroll the page to that card so scroll and slider stay in step.
  // /websites (hero) and reduced motion keep the plain slider with autoplay.
  const pin = !hero && !reduce && n > 1
  const pinRef = useRef<HTMLDivElement>(null)
  const [scrollIdx, setScrollIdx] = useState(0)
  const pinTop = () => (window.matchMedia('(max-width: 767px)').matches ? 0 : 64)
  useEffect(() => {
    if (!pin) return
    const el = pinRef.current
    if (!el) return
    const on = () => {
      const r = el.getBoundingClientRect()
      const stageH = stageRef.current?.offsetHeight ?? window.innerHeight
      const run = r.height - stageH
      if (run <= 0) return
      const p = Math.min(1, Math.max(0, (pinTop() - r.top) / run))
      setScrollIdx(Math.min(n - 1, Math.round(p * (n - 1))))
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [pin, n])
  // follow the scroll: one card at a time; a far jump forward grows straight from that card's slot
  useEffect(() => {
    if (!pin || busy || scrollIdx === active) return
    // founder 22 Dec: never jump two cards at once; walk one card per step until the scroll position is reached
    go(scrollIdx > active ? 1 : -1)
  }, [pin, busy, scrollIdx, active, go])
  const scrollToCard = (i: number) => {
    const el = pinRef.current
    const stage = stageRef.current
    if (!el || !stage) return
    const run = el.offsetHeight - stage.offsetHeight
    const top = el.getBoundingClientRect().top + window.scrollY - pinTop()
    window.scrollTo({ top: top + (run * Math.min(n - 1, Math.max(0, i))) / (n - 1) + 2, behavior: 'smooth' })
  }
  const nav = (dir: 1 | -1, slot = 0) => {
    if (!pin) return go(dir, slot)
    scrollToCard(dir === 1 ? Math.min(n - 1, active + 1 + slot) : Math.max(0, active - 1))
  }

  const expRef = useRef(exp)
  expRef.current = exp
  const done = useCallback(() => {
    const e = expRef.current
    if (!e) return
    if (e.mode === 'grow') {
      setBg(e.idx)
      setText(e.idx)
    }
    setExp(null)
  }, [])
  doneRef.current = done

  // row of waiting cards (after the active one) + which ones wrap round to the end
  const order = useMemo(() => Array.from({ length: Math.max(0, n - 1) }, (_, k) => (active + 1 + k) % n).slice(0, ROW), [active, n])
  const prevSlots = useRef(new Map<number, number>())
  const loaded = useRef(new Set<number>())
  const wraps = useMemo(() => {
    const m = new Map<number, number>()
    order.forEach((i, s) => {
      const p = prevSlots.current.get(i)
      if (p !== undefined && s > p + 1) m.set(i, p)
    })
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
  useEffect(() => {
    prevSlots.current = new Map(order.map((i, s) => [i, s]))
  }, [order])

  // swipe (phone + mouse drag)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const onDown = (e: RPointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
  }
  const onUp = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      d.moved = true
      nav(dx < 0 ? 1 : -1)
    }
    setTimeout(() => (drag.current = null), 0)
  }

  if (!n) return null
  // only load the big backgrounds around the current slide (a page can hold 30+ websites); once loaded, keep them
  for (const i of [bg, active, (active + 1) % n, (active + 2) % n, (active - 1 + n) % n]) loaded.current.add(i)
  const near = loaded.current
  const g = geo
  const cur = items[active]
  // full-screen stage: the mouse is nearly always over it, so hovering only pauses on the cards
  const paused = hover || focusIn || !inView || !pageOn
  const width = () => (g && !g.phone ? Math.min(2000, Math.round(g.W * 1.6)) : 900)
  const bgSrc = (s: Website) => (g?.phone ? mobileOr(s) : desktopShot(s))
  const rect = (slot: number) => (g ? { left: g.rl + slot * g.step, top: g.rt, width: g.cw, height: g.ch, borderRadius: g.r } : {})
  const full = g ? { left: 0, top: 0, width: g.W, height: g.H, borderRadius: 0 } : {}

  return (
    <section className={`ws-band ${hero ? 'ws-band--hero' : ''}`} data-mode={theme} aria-labelledby="work" data-testid="work-slider">
      {hero ? (
        <div className="sr-only">
          <h1 id="work">{hero.title}</h1>
          <p>{hero.sub}</p>
        </div>
      ) : (
        <div className="container-x">
          <Reveal className="mb-6 sm:mb-10">
            <h2 id="work" className="sr-only">{t('home.workTitle')}</h2>
            <WorkTitle shots={WT_ART} />
          </Reveal>
        </div>
      )}
      <div ref={pinRef} className={`ws-wrap ${pin ? 'ws-pin' : ''}`} style={pin ? { ['--ws-steps' as string]: n - 1 } : undefined}>
          <div
            ref={stageRef}
            id="work-stage"
            className="ws-stage"
            role="region"
            aria-roledescription="carousel"
            aria-label={t('home.workTitle')}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={() => (drag.current = null)}
            onClickCapture={(e) => {
              if (drag.current?.moved) {
                e.preventDefault()
                e.stopPropagation()
              }
            }}
            onFocus={() => setFocusIn(true)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocusIn(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') nav(1)
              if (e.key === 'ArrowLeft') nav(-1)
            }}
          >
            {/* backgrounds: every slide stacked, only the current one shown, so a swap never flashes */}
            <div className="ws-bgs" aria-hidden>
              {items.map((s, i) => (
                <img
                  key={s.slug}
                  src={seen && near.has(i) ? img(bgSrc(s), width()) : undefined}
                  alt=""
                  decoding="async"
                  className={`ws-bg ${i === bg ? 'is-on' : ''}`}
                />
              ))}
            </div>
            <span className="ws-scrim" aria-hidden />
            {/* founder 22 Dec: soft smoke instead of a hard edge where the stage meets the page */}
            <span className="ws-smoke ws-smoke--top" aria-hidden><i /></span>
            <span className="ws-smoke ws-smoke--bot" aria-hidden><i /></span>

            {/* stage top bar */}
            <div className="ws-top">
              <span />
              <Link to={hero ? '#sector-grid' : '/websites'} onClick={hero ? (e) => { e.preventDefault(); document.getElementById('sector-grid')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }) } : undefined} className="ws-all-top">
                <span className="hidden sm:inline">{t('space.allWork')}</span>
                <span className="ws-all-count">{total}</span>
                <ArrowUpRight size={15} />
              </Link>
            </div>
            {!reduce && !pin && seen && !busy && n > 1 && (
              <span
                key={`t-${active}`}
                className="ws-timer"
                aria-hidden
                style={{ animationDuration: `${AUTOPLAY_S}s`, animationPlayState: paused ? 'paused' : 'running' }}
                onAnimationEnd={() => go(1)}
              />
            )}

            {/* text */}
            {g && (
              <AnimatePresence>
                {seen && text !== null && (
                  <SlideText
                    key={items[text].slug}
                    s={items[text]}
                    g={g}
                    delay={textDelay.current}
                    label={tr(items[text], 'kind')}
                    desc={tr(items[text], 'desc')}
                    view={t('ws.view')}
                    live={t('ws.live')}
                    reduce={reduce}
                  />
                )}
              </AnimatePresence>
            )}

            {/* the growing / shrinking card */}
            {g && exp && (
              <motion.div
                key={`${exp.idx}-${exp.mode}-${exp.slot}`}
                className="ws-exp"
                aria-hidden
                initial={exp.mode === 'grow' ? rect(exp.slot) : full}
                animate={exp.mode === 'grow' ? full : rect(0)}
                transition={{ duration: D, ease: EASE }}
              >
                <img src={img(mobileOr(items[exp.idx]), 900)} alt="" className="ws-exp-img" />
                {!g.phone && (
                  <motion.img
                    src={img(desktopShot(items[exp.idx]), width())}
                    alt=""
                    className="ws-exp-img"
                    initial={{ opacity: exp.mode === 'grow' ? 0 : 1 }}
                    animate={{ opacity: exp.mode === 'grow' ? 1 : 0 }}
                    transition={{ duration: D * 0.55, delay: D * (exp.mode === 'grow' ? 0.22 : 0.18), ease: 'easeInOut' }}
                  />
                )}
                <motion.span
                  className="ws-exp-scrim"
                  initial={{ opacity: exp.mode === 'grow' ? 0 : 1 }}
                  animate={{ opacity: exp.mode === 'grow' ? 1 : 0 }}
                  transition={{ duration: D * 0.7, delay: D * 0.15, ease: 'easeInOut' }}
                />
                <motion.span
                  className="ws-cap"
                  initial={{ opacity: exp.mode === 'grow' ? 1 : 0 }}
                  animate={{ opacity: exp.mode === 'grow' ? 0 : 1 }}
                  transition={{ duration: 0.3, delay: exp.mode === 'grow' ? 0 : D * 0.75 }}
                >
                  <CardCaption s={items[exp.idx]} label={tr(items[exp.idx], 'kind')} />
                </motion.span>
              </motion.div>
            )}

            {/* waiting cards */}
            {g && (
              <div className="ws-row">
                <AnimatePresence initial={false}>
                  {order.map((i, slot) => {
                    const s = items[i]
                    const x = slot * g.step
                    const from = wraps.get(i)
                    const hide = exp?.mode === 'shrink' && exp.idx === i
                    const anim =
                      from !== undefined && !reduce
                        ? { x: [from * g.step, from * g.step - g.step * 0.5, x + g.step * 0.6, x], opacity: [1, 0, 0, 1] }
                        : { x, opacity: hide ? 0 : 1 }
                    return (
                      <motion.button
                        key={s.slug}
                        type="button"
                        className="ws-card"
                        style={{ left: g.rl, top: g.rt, width: g.cw, height: g.ch, borderRadius: g.r }}
                        initial={{ x: x + g.step * 0.7, opacity: 0 }}
                        animate={anim}
                        exit={{ opacity: 0, transition: { duration: 0 } }}
                        transition={hide ? { duration: 0 } : { duration: reduce ? 0 : D, ease: EASE, opacity: { duration: reduce ? 0 : from !== undefined ? D : D * 0.6, ease: 'linear' } }}
                        onClick={() => nav(1, slot)}
                        onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
                        onPointerLeave={() => setHover(false)}
                        tabIndex={x < g.W - g.rl - g.cw * 0.5 ? 0 : -1}
                        aria-label={`${t('ws.open')}: ${s.name}`}
                        data-testid={`ws-card-${s.slug}`}
                      >
                        <img src={seen ? img(mobileOr(s), 480) : undefined} alt="" className="ws-card-img" decoding="async" />
                        <span className="ws-cap">
                          <CardCaption s={s} label={tr(s, 'kind')} />
                        </span>
                      </motion.button>
                    )
                  })}
                </AnimatePresence>
              </div>
            )}

            {/* controls */}
            {g && (
              <div className="ws-ctrl" style={ctrlStyle(g)}>
                <button type="button" className="ws-arrow" onClick={() => nav(-1)} aria-label={t('ws.prev')} data-testid="ws-prev">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" className="ws-arrow" onClick={() => nav(1)} aria-label={t('ws.next')} data-testid="ws-next">
                  <ChevronRight size={18} />
                </button>
                <span className="ws-track" aria-hidden>
                  <span className="ws-fill" style={{ transform: `scaleX(${(active + 1) / n})`, transitionDuration: `${reduce ? 0 : D}s` }} />
                </span>
                <span className="ws-num" aria-hidden>
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span key={active} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }} transition={{ duration: reduce ? 0 : D * 0.8, ease: EASE }}>
                      {pad2(active + 1)}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>
            )}
            <span className="sr-only" aria-live="polite">
              {active + 1} / {n}: {cur.name}
            </span>
          </div>
      </div>

      {!hero && (
        <div className="container-x">
          <Link to="/websites" className="ws-all">
            {t('space.allWork')} · {total}
            <span className="ws-all-arrow">
              <ArrowUpRight size={18} />
            </span>
          </Link>
        </div>
      )}
    </section>
  )
}

/** "Websites we built" title in the founder's "CREATIVE studio" reference: huge condensed WEBSITES, every letter
 *  filled with one art panel, thin offset outline copies behind and over it, "we built" in a brush script. */
// founder 22 Dec: the letters hold made-for-this art (one ChatGPT image, 8 panels), never our clients' sites
const WT_ART = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `/wt/${i}.webp`)

function WorkTitle({ shots }: { shots: string[] }) {
  const word = 'WEBSITES'
  return (
    <div className="wt" aria-hidden data-testid="work-title">
      <span className="wt-word wt-ghost wt-ghost--warm">{word}</span>
      <span className="wt-word wt-fill">
        {word.split('').map((ch, i) => (
          <span key={i} className="wt-l" style={shots.length ? { backgroundImage: `url(${shots[i % shots.length]})` } : undefined}>
            {ch}
          </span>
        ))}
      </span>
      <span className="wt-word wt-ghost wt-ghost--cool">{word}</span>
      <span className="wt-script wt-script--b">we built</span>
      <svg className="wt-scribble" viewBox="0 0 90 60" fill="none">
        <path d="M6 56 L58 4 M22 58 L84 6 M40 58 L88 22 M60 58 L74 44" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  )
}

function mobileOr(s: Website) {
  const m = mobileShot(s)
  return hasAsset(m) ? m : desktopShot(s)
}

function ctrlStyle(g: Geo) {
  if (g.phone) return { left: g.pad, right: g.pad, bottom: 22 + g.lift, height: 44 }
  const below = g.H - (g.rt + g.ch)
  return { left: g.rl, right: g.pad, top: g.rt + g.ch + Math.round(below / 2) - 22, height: 44 }
}

function CardCaption({ s, label }: { s: Website; label: string }) {
  return (
    <>
      <span className="ws-cap-dash" />
      <span className="ws-cap-label">{label}</span>
      <span className="ws-cap-name">{s.name}</span>
    </>
  )
}

function SlideText({ s, g, delay, label, desc, view, live, reduce }: { s: Website; g: Geo; delay: number; label: string; desc: string; view: string; live: string; reduce: boolean }) {
  const words = s.name.toUpperCase().split(/\s+/)
  const d = reduce ? 0 : delay
  const rise = (i: number) => (reduce ? { duration: 0 } : { duration: 0.8, ease: OUT, delay: d + i })
  const style = g.phone
    ? { left: g.pad, right: g.pad, bottom: g.H - g.rt + 22 }
    : { left: g.pad, width: g.rl - g.pad - Math.round(g.W * 0.03), bottom: g.H - (g.rt + g.ch) }
  return (
    <motion.div className="ws-text" style={style} exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -14, transition: { duration: 0.4, ease: OUT } }}>
      <span className="ws-mask">
        <motion.span className="ws-dash" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={rise(0)} />
      </span>
      <span className="ws-mask">
        <motion.span className="ws-label" initial={{ y: '110%' }} animate={{ y: 0 }} transition={rise(0.04)}>
          {label}
        </motion.span>
      </span>
      <h3 className="ws-title" style={{ fontSize: titleSize(s.name, g) }}>
        {words.map((w, i) => (
          <span key={i} className="ws-word">
            <motion.span initial={{ y: '108%' }} animate={{ y: 0 }} transition={rise(0.1 + i * 0.07)}>
              {w}
            </motion.span>
          </span>
        ))}
      </h3>
      <motion.p className="ws-desc" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={rise(0.3)}>
        {desc}
      </motion.p>
      <motion.div className="ws-actions" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={rise(0.4)}>
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="ws-live" aria-label={`${live}: ${s.name}`}>
          <ArrowUpRight size={16} strokeWidth={2.4} />
        </a>
        <Link to={`/websites/p/${s.slug}`} className="ws-view" data-testid="ws-view">
          {view}
        </Link>
      </motion.div>
    </motion.div>
  )
}
