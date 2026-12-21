import '@fontsource-variable/cinzel'
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Website } from '../../data/types'
import { hasAsset } from '../../lib/img'
import { ShotImage, desktopShot, mobileShot } from '../Media'

/*
 * /websites: business types as a numbered "case studies" list (serif titles, black/white only, no pills).
 * The section pins on scroll (founder's "Case Studies" reel): scrolling walks through the rows, and a TALL card
 * (no text under it) slides the next row's site up into view, so the next one shows at the edge while it moves in.
 * Hovering a row previews it; tapping a row filters the full-screen slider above.
 */

type Row = { id: string; to: string; label: string; sites: Website[] }
const OUT = [0.22, 1, 0.36, 1] as const
/** scroll per row, in screen heights */
const STEP = 0.65

/** each row rests a little before the strip moves on: 0..0.2 hold, 0.2..0.8 ease to the next, 0.8..1 hold */
function hold(v: number) {
  const base = Math.floor(v)
  const t = v - base
  if (t <= 0.2) return base
  if (t >= 0.8) return base + 1
  const k = (t - 0.2) / 0.6
  return base + k * k * (3 - 2 * k)
}

/** the picture for a row: the tall card shows phone screenshots (portrait) so nothing is cropped off the side */
function pick(r: Row) {
  const s = r.sites.find((w) => hasAsset(mobileShot(w))) ?? r.sites.find((w) => hasAsset(desktopShot(w))) ?? r.sites[0]
  if (!s) return undefined
  const tall = hasAsset(mobileShot(s))
  return { site: s, src: tall ? mobileShot(s) : desktopShot(s), w: tall ? 780 : 1440, h: tall ? 1688 : 900 }
}

export function SectorList({ rows, activeId, head }: { rows: Row[]; activeId: string; head: ReactNode }) {
  const reduce = useReducedMotion()
  const n = rows.length
  const pinRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: pinRef, offset: ['start start', 'end end'] })
  const fromScroll = useTransform(scrollYProgress, (p) => hold(Math.min(1, Math.max(0, p)) * Math.max(0, n - 1)))
  // target = the scrolled row, or the hovered one; the strip follows it on a soft spring
  const target = useMotionValue(fromScroll.get())
  const spring = useSpring(target, { stiffness: 150, damping: 26, mass: 0.7 })
  const pos = reduce ? target : spring
  const hoverRef = useRef<number | null>(null)
  const [cur, setCur] = useState(0)

  useMotionValueEvent(fromScroll, 'change', (v) => {
    // scrolling takes over from a hover
    hoverRef.current = null
    target.set(v)
  })
  useMotionValueEvent(pos, 'change', (v) => {
    const i = Math.min(n - 1, Math.max(0, Math.round(v)))
    setCur((c) => (c === i ? c : i))
  })
  const preview = (i: number | null) => {
    hoverRef.current = i
    target.set(i ?? fromScroll.get())
  }
  const y = useTransform(pos, (v) => `calc(${-v} * (100% + var(--sl-gap)))`)

  return (
    <section id="sector-grid" className="pt-16 sm:pt-24" aria-labelledby="sector-title">
      <div className="container-x">{head}</div>
      <div ref={pinRef} className="sl-pin" style={{ height: `calc(100svh + ${Math.max(0, n - 1) * STEP * 100}svh)` }}>
        <div id="sector-pin" className="sl-stage">
          <div className="container-x sl-grid">
            <ol className="sl-list min-w-0" onMouseLeave={() => preview(null)}>
              {rows.map((r, i) => {
                const on = r.id === activeId
                return (
                  <motion.li
                    key={r.id}
                    initial={reduce ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.6, ease: OUT, delay: i * 0.06 }}
                    onMouseEnter={() => preview(i)}
                    onFocus={() => preview(i)}
                  >
                    <Link to={r.to} replace state={{ ui: true }} aria-current={on ? 'page' : undefined} className={`sl-row group ${i === cur ? 'is-hover' : ''} ${on ? 'is-on' : ''}`} data-testid={`sector-${r.id}`}>
                      <span className="sl-num font-mono">{String(i + 1).padStart(2, '0')}</span>
                      <span className="sl-name min-w-0 flex-1">
                        <span className="sl-label">{r.label}</span>
                        <span className="sl-count font-mono">{String(r.sites.length).padStart(2, '0')}</span>
                      </span>
                      <ArrowUpRight size={20} className="sl-arrow shrink-0" />
                    </Link>
                  </motion.li>
                )
              })}
            </ol>

            <Link to={rows[cur]?.to ?? '/websites'} replace state={{ ui: true }} className="sl-preview" tabIndex={-1} aria-hidden>
              <div className="sl-window">
                <motion.div className="sl-track" style={{ y }}>
                  {rows.map((r, i) => (
                    <Slide key={r.id} row={r} i={i} pos={pos} />
                  ))}
                </motion.div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Slide({ row, i, pos }: { row: Row; i: number; pos: MotionValue<number> }) {
  const p = pick(row)
  // the slide being left/entering is a touch smaller and dimmer; the current one is full size
  const scale = useTransform(pos, (v) => 1 - 0.07 * Math.min(1, Math.abs(v - i)))
  const opacity = useTransform(pos, (v) => 1 - 0.45 * Math.min(1, Math.abs(v - i)))
  return (
    <motion.div className="sl-slide" style={{ top: `calc(${i} * (100% + var(--sl-gap)))`, scale, opacity }}>
      {p && <ShotImage src={p.src} alt={`${p.site.name} website`} width={p.w} height={p.h} sizes="(min-width: 1024px) 520px, 92vw" fallbackSite={p.site} />}
    </motion.div>
  )
}
