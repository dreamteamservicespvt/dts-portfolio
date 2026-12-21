import { motion, useInView, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useLang } from '../../i18n/lang'
import { AP_PATH, AP_PIN, AP_VIEWBOX } from './apShape'
import { ApParticles } from './ApParticles'
import './apmap.css'

import { DTS_MAP_LINK } from '../../lib/site'
export { DTS_MAP_LINK }

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Andhra Pradesh drawn in code (SVG path, no image): the outline draws itself, the state fills in,
 * then a pin drops on Kakinada and keeps pulsing. Pin + button open our Google profile.
 */
export function ApMap() {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, { once: true, amount: 0.35 })
  // the SVG outline + pin follow the particles: they come in when the particles reach Andhra and leave when the
  // particles fly back into "KAKINADA" (every 10 s, founder 21 Dec)
  const [mapOn, setMapOn] = useState(false)
  const on = !!reduce || mapOn
  const uid = useId().replace(/:/g, '')
  const { x, y } = AP_PIN
  const R = !!reduce
  // in = staggered delays (s) after the map phase starts; out = quick fade, no delay
  const tin = (delay: number, rest: object = {}) => (R ? { duration: 0 } : on ? { delay, ...rest } : { duration: 0.35 })

  return (
    <div ref={box} className="apm" data-testid="ap-map">
      <div className="apm-stage">
      <ApParticles run={seen} reduce={R} onMap={setMapOn} />
      <svg viewBox={AP_VIEWBOX} className="apm-svg" role="img" aria-label={t('map.aria')}>
        <defs>
          <linearGradient id={`${uid}f`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8587e3" stopOpacity="0.30" />
            <stop offset="1" stopColor="#4c4dac" stopOpacity="0.10" />
          </linearGradient>
          <linearGradient id={`${uid}s`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b7b8ff" />
            <stop offset="1" stopColor="#7b7de0" />
          </linearGradient>
          <filter id={`${uid}g`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        {/* soft glow under the state */}
        <motion.path d={AP_PATH} fill="#6d6fe0" filter={`url(#${uid}g)`} animate={{ opacity: on ? 0.28 : 0 }} transition={tin(0.1, { duration: 1.6 })} />
        <motion.path d={AP_PATH} fill={`url(#${uid}f)`} animate={{ opacity: on ? 1 : 0 }} transition={tin(0.2, { duration: 1.2, ease: EASE })} />
        {/* the outline draws itself */}
        <motion.path
          d={AP_PATH}
          fill="none"
          stroke={`url(#${uid}s)`}
          strokeWidth={2.6}
          strokeLinejoin="round"
          animate={on ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          transition={R ? { duration: 0 } : on ? { pathLength: { duration: 1.6, ease: [0.65, 0, 0.35, 1] }, opacity: { duration: 0.3 } } : { pathLength: { duration: 0.5 }, opacity: { duration: 0.35 } }}
        />

        {/* Kakinada pin -> our Google profile */}
        <a href={DTS_MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label={t('map.pin')} className="apm-pin" data-testid="ap-map-pin">
          {/* pulse rings stay hidden until the pin has dropped (founder 21 Dec: ring showed during KAKINADA) */}
          <motion.g initial={false} animate={{ opacity: on ? 1 : 0 }} transition={tin(1.6, { duration: 0.4 })}>
            {on && (
              <>
                <circle cx={x} cy={y} r="10" className="apm-ring" />
                <circle cx={x} cy={y} r="10" className="apm-ring apm-ring--2" />
              </>
            )}
          </motion.g>
          <motion.circle cx={x} cy={y} r="6" fill="#fff" animate={{ scale: on ? 1 : 0 }} transition={tin(1.55, { type: 'spring', stiffness: 420, damping: 16 })} style={{ transformOrigin: `${x}px ${y}px` }} />
          <motion.g
            animate={on ? { y: 0, opacity: 1 } : { y: -90, opacity: 0 }}
            transition={tin(1.4, { type: 'spring', stiffness: 300, damping: 14, mass: 0.8 })}
          >
            {/* teardrop pin, tip on Kakinada */}
            <path d={`M${x} ${y - 4} C${x - 9} ${y - 18} ${x - 19} ${y - 27} ${x - 19} ${y - 42} A19 19 0 1 1 ${x + 19} ${y - 42} C${x + 19} ${y - 27} ${x + 9} ${y - 18} ${x} ${y - 4} Z`} className="apm-drop" />
            <circle cx={x} cy={y - 42} r="7.5" fill="#0b0b12" />
          </motion.g>
          <motion.g animate={on ? { opacity: 1, x: 0 } : { opacity: 0, x: -10 }} transition={tin(1.85, { duration: 0.6, ease: EASE })}>
            <rect x={x + 30} y={y - 66} width="188" height="58" rx="29" className="apm-tag" />
            <text x={x + 52} y={y - 41} className="apm-tag-city">
              {t('map.city')}
            </text>
            <text x={x + 52} y={y - 21} className="apm-tag-sub">
              Dream Team Services
            </text>
          </motion.g>
        </a>
      </svg>
      </div>
    </div>
  )
}
