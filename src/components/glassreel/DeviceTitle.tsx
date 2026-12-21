import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/**
 * "See our ad videos" drawn like the founder's reference picture (21 Dec, "Typo gra phy" across a tablet, a desktop
 * and a phone): line-art devices, the words split over them ("See our" tablet, a huge "ad" on the monitor, "videos"
 * on the phone), green curved arrows, dashed guide boxes and measure lines. Black page instead of the ref's navy,
 * no box. Pure SVG; the lines draw in when it scrolls into view and the drawing replays on a loop. The real heading text is the sr-only h3.
 */
const LINE = '#3db5f0'
const TEXT = '#2aa7ef'
const BAR = '#2443b5'
const BAR_LINE = '#2e56c9'
const GUIDE = '#26408f'
const GREEN = '#22d07a'
const BG = '#050508'

export function DeviceTitle({ label }: { label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.15 })
  const reduce = useReducedMotion()
  // founder 21 Dec: replay it after it finishes: draw in (~2.3 s), hold, quick wipe out, draw again (only on screen)
  const [drawn, setDrawn] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (reduce || !inView) return
    const id = window.setTimeout(
      () => {
        first.current = false
        setDrawn((d) => !d)
      },
      // off = only as long as the wipe (.4 s), then it draws again at once (founder 21 Dec: no 1 s pause)
      drawn ? 6200 : first.current ? 120 : 400,
    )
    return () => window.clearTimeout(id)
  }, [drawn, inView, reduce])
  const on = !!reduce || drawn
  return (
    <div ref={ref} className={`dt${on ? ' is-on' : ''}${reduce ? ' is-still' : ''}`}>
      <h3 className="sr-only">{label}</h3>
      <Art id="dt" className="dt-svg" />
      {/* founder 21 Dec: the space looked empty before / between the draws. A dim, finished copy always sits on top,
          so the picture is there at once and the bright lines trace over it */}
      {!reduce && <Art id="dtg" className="dt-svg dt-ghost" />}
    </div>
  )
}

const bar = (x: number, y: number, w: number, h = 7) => <rect x={x} y={y} width={w} height={h} fill={BAR} />
const box = (x: number, y: number, w: number, h = 7) => <rect x={x} y={y} width={w} height={h} fill="none" stroke={BAR_LINE} strokeWidth="1.6" />

function Art({ id, className }: { id: string; className: string }) {
  return (
    <svg viewBox="0 0 835 508" className={className} aria-hidden>
      <defs>
        <marker id={`${id}-ah`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1 L8 5 L1 9" fill="none" stroke={GUIDE} strokeWidth="1.6" />
        </marker>
        <marker id={`${id}-gh`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill={GREEN} />
        </marker>
      </defs>

      {/* guides: dashed boxes + measure lines */}
      <g className="dt-guides" fill="none" stroke={GUIDE} strokeWidth="1.4">
        <rect x="48" y="30" width="345" height="200" strokeDasharray="5 5" />
        <rect x="640" y="118" width="80" height="165" strokeDasharray="5 5" />
        <rect x="230" y="300" width="345" height="128" strokeDasharray="5 5" />
        <line x1="455" y1="42" x2="630" y2="42" markerStart={`url(#${id}-ah)`} markerEnd={`url(#${id}-ah)`} />
        <line x1="74" y1="250" x2="74" y2="428" markerStart={`url(#${id}-ah)`} markerEnd={`url(#${id}-ah)`} />
        <line x1="100" y1="480" x2="780" y2="480" markerStart={`url(#${id}-ah)`} markerEnd={`url(#${id}-ah)`} />
        <line x1="273" y1="468" x2="273" y2="492" />
        <line x1="565" y1="468" x2="565" y2="492" />
      </g>

      {/* desktop */}
      <g className="dt-dev dt-dev--1" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round">
        <rect x="170" y="68" width="467" height="312" rx="16" pathLength={1} fill={BG} />
        <line x1="170" y1="330" x2="637" y2="330" pathLength={1} />
        <circle cx="405" cy="355" r="10" pathLength={1} />
        <path d="M378 380 L362 447 M433 380 L447 447" pathLength={1} />
        <rect x="305" y="447" width="195" height="14" rx="2" pathLength={1} />
      </g>
      <g className="dt-ui dt-ui--1">
        {bar(213, 105, 270, 12)}
        {bar(497, 105, 47, 12)}
        {box(213, 126, 48, 10)}
        {box(279, 126, 143, 10)}
        {bar(444, 125, 98, 12)}
        {bar(280, 146, 100, 10)}
        {box(395, 146, 147, 10)}
      </g>
      <text x="405" y="300" textAnchor="middle" className="dt-word dt-word--ad" fill={TEXT}>
        ad
      </text>

      {/* tablet (in front of the desktop) */}
      <g className="dt-dev dt-dev--2" fill={BG} stroke={LINE} strokeWidth="2.2">
        <rect x="103" y="148" width="170" height="260" rx="14" pathLength={1} />
        <rect x="113" y="176" width="150" height="200" fill="none" pathLength={1} />
        <circle cx="187" cy="162" r="3" fill="none" pathLength={1} />
        <circle cx="187" cy="392" r="8" fill="none" pathLength={1} />
      </g>
      <g className="dt-ui dt-ui--2">
        {box(130, 193, 115, 6)}
        {box(130, 207, 80, 6)}
        {box(130, 293, 55, 6)}
        {bar(193, 292, 55, 7)}
        {box(130, 307, 80, 6)}
        {bar(130, 320, 70, 7)}
        {bar(211, 320, 38, 7)}
        {box(130, 334, 105, 6)}
      </g>
      <text x="188" y="268" textAnchor="middle" className="dt-word dt-word--tab" fill={TEXT}>
        See our
      </text>

      {/* phone, sideways */}
      <g className="dt-dev dt-dev--3" fill={BG} stroke={LINE} strokeWidth="2.2">
        <rect x="565" y="200" width="215" height="102" rx="13" pathLength={1} />
        <rect x="573" y="208" width="190" height="86" rx="6" fill="none" pathLength={1} />
        <rect x="768" y="236" width="5" height="30" rx="2.5" fill="none" pathLength={1} />
      </g>
      <g className="dt-ui dt-ui--3">
        {bar(660, 219, 76, 6)}
        {box(742, 219, 14, 6)}
        {box(722, 236, 32, 6)}
        {bar(722, 249, 34, 6)}
        {box(722, 262, 24, 5)}
      </g>
      <text x="583" y="275" className="dt-word dt-word--ph" fill={TEXT}>
        videos
      </text>

      {/* green arrows */}
      <g className="dt-arrows" fill="none" stroke={GREEN} strokeWidth="2.2" strokeLinecap="round">
        <path d="M118 222 C 104 150, 196 98, 250 130" pathLength={1} markerStart={`url(#${id}-gh)`} markerEnd={`url(#${id}-gh)`} />
        <path d="M532 298 C 540 372, 650 384, 688 318" pathLength={1} markerStart={`url(#${id}-gh)`} markerEnd={`url(#${id}-gh)`} />
      </g>
    </svg>
  )
}
