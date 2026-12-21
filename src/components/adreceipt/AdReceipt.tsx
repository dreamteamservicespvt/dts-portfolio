import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Clapperboard, Gift } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AdPackage } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { inr } from '../../lib/format'
import { PHONE_DISPLAY } from '../../lib/site'
import './adreceipt.css'

/**
 * Home "Video Ads" prices on PHONES (founder 21 Dec, ref reel "Payment confirmation animation"): a metal printer slot
 * prints one package at a time as a white receipt (paper slides out in steps, LED orange -> green), the icon pops,
 * confetti bursts from the slot, then the receipt tilts and is pulled away and the next one prints from a
 * different-coloured slot. Only real data: duration, promotional + cinematic price, "Most chosen", 1 FREE poster,
 * the DTS WhatsApp number. Tap the receipt = that package page; the chips under it jump to a length.
 * Runs only while on screen; reduced motion = no animation, chips still switch.
 */
const SLOTS = ['gold', 'steel', 'indigo'] as const
type Phase = 'print' | 'hold' | 'pull'
const T = { print: 1700, hold: 3000, pull: 650 }

export function AdReceipt({ packages, className = '' }: { packages: AdPackage[]; className?: string }) {
  const { t, tr } = useLang()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.45 })
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>(reduce ? 'hold' : 'print')
  const [burst, setBurst] = useState(0)
  const slot = SLOTS[idx % SLOTS.length]

  // print -> hold (confetti) -> pull -> next print; paused while off screen
  useEffect(() => {
    if (reduce || !inView || packages.length < 1) return
    const id = window.setTimeout(() => {
      if (phase === 'print') {
        setPhase('hold')
        setBurst((b) => b + 1)
      } else if (phase === 'hold') setPhase('pull')
      else {
        setIdx((i) => (i + 1) % packages.length)
        setPhase('print')
      }
    }, T[phase])
    return () => window.clearTimeout(id)
  }, [phase, inView, reduce, packages.length])

  const jump = (i: number) => {
    setIdx(i)
    setPhase(reduce ? 'hold' : 'print')
  }

  const p = packages[idx]
  if (!p) return null
  const printing = phase === 'print'
  return (
    <div ref={ref} className={`ar ${className}`}>
      <div className="ar-stage">
        <div className={`ar-slot ar-slot--${slot}`} aria-hidden>
          <span className={`ar-led ${printing ? 'is-busy' : ''}`} />
          <span className="ar-lip" />
        </div>
        {!reduce && <Confetti key={burst} on={burst > 0} />}
        <div className="ar-window">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${p.id}-${idx}`}
              className="ar-paper-wrap"
              initial={reduce ? false : { y: '-101%', rotate: 0, opacity: 1 }}
              animate={
                phase === 'pull'
                  ? { y: ['0%', '3%', '118%'], rotate: [0, -3.5, -6], opacity: [1, 1, 0], transition: { duration: T.pull / 1000, times: [0, 0.35, 1], ease: [0.5, 0, 0.75, 0] } }
                  : {
                      y: reduce ? '0%' : ['-101%', '-74%', '-72%', '-46%', '-44%', '-17%', '-15%', '0%'],
                      rotate: 0,
                      opacity: 1,
                      transition: { duration: reduce ? 0 : T.print / 1000, times: [0, 0.2, 0.27, 0.5, 0.57, 0.82, 0.88, 1], ease: 'easeOut' },
                    }
              }
              exit={{ opacity: 0, transition: { duration: 0.01 } }}
            >
              <Link to={`/ads/${p.id}`} className={`ar-paper ar-paper--${slot}`} aria-label={`${tr(p, 'duration')} · ${inr(p.promotional)}`}>
                <span className="ar-head">
                  <motion.span
                    className="ar-icon"
                    initial={false}
                    animate={phase === 'print' && !reduce ? { scale: 0, opacity: 0 } : { scale: [0.4, 1.15, 1], opacity: 1 }}
                    transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
                  >
                    <Clapperboard size={19} aria-hidden />
                  </motion.span>
                  <b className="ar-title">{tr(p, 'duration')}</b>
                  <span className="ar-sub">{t('pc.fWa')}</span>
                </span>
                <span className="ar-grid">
                  <span>
                    <small>{t('ads.promotional')}</small>
                    <strong>{inr(p.promotional)}</strong>
                  </span>
                  <span className="is-r">
                    <small>{t('ads.cinematic')}</small>
                    <strong>{inr(p.cinematic)}</strong>
                  </span>
                  <span>
                    <small>WhatsApp</small>
                    <em>{PHONE_DISPLAY}</em>
                  </span>
                  <span className="is-r">{p.popular && <span className="ar-pill">{t('badge.popular')}</span>}</span>
                </span>
                <span className="ar-row">
                  <span className="ar-gift">
                    <Gift size={16} aria-hidden />
                  </span>
                  <span>
                    <b>{t('badge.freePoster')}</b>
                    <em>@dreamteamservicespvt</em>
                  </span>
                </span>
                <Barcode seed={p.id} />
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="ar-chips" role="tablist" aria-label={t('ads.sub')}>
        {packages.map((q, i) => (
          <button key={q.id} type="button" role="tab" aria-selected={i === idx} className={`ar-chip ${i === idx ? 'is-on' : ''}`} onClick={() => jump(i)}>
            {tr(q, 'duration')}
          </button>
        ))}
      </div>
    </div>
  )
}

function Barcode({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let h = 2166136261
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    const out: { x: number; w: number }[] = []
    let x = 0
    while (x < 196) {
      h = Math.imul(h ^ (h >>> 13), 0x5bd1e995)
      const w = 0.7 + ((h >>> 3) & 3) * 0.55
      if ((h >>> 9) & 1 || out.length % 3 === 0) out.push({ x, w })
      x += w + 0.95
    }
    return out
  }, [seed])
  return (
    <span className="ar-code" aria-hidden>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none">
        {bars.map((b, i) => (
          <rect key={i} x={b.x + 2} y={0} width={b.w} height={40} />
        ))}
      </svg>
      <em>9 9599 35203 DTS</em>
    </span>
  )
}

const COLORS = ['#8587e3', '#a2a3e9', '#4c4dac', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#c084fc']
function Confetti({ on }: { on: boolean }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        const a = (Math.random() * 0.9 + 0.05) * Math.PI
        const v = 70 + Math.random() * 110
        return {
          i,
          c: COLORS[i % COLORS.length],
          s: i % 3,
          dx: Math.cos(a) * v * 1.4,
          dy: -Math.sin(a) * v,
          r: (Math.random() - 0.5) * 720,
          d: Math.random() * 0.12,
          z: 0.7 + Math.random() * 0.6,
        }
      }),
    [],
  )
  if (!on) return null
  return (
    <span className="ar-confetti" aria-hidden>
      {bits.map((b) => (
        <i
          key={b.i}
          className={`s${b.s}`}
          style={{ background: b.c, '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--r': `${b.r}deg`, '--z': b.z, animationDelay: `${b.d}s` } as React.CSSProperties}
        />
      ))}
    </span>
  )
}
