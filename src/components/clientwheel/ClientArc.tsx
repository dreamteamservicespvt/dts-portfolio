import { useReducedMotion } from 'motion/react'
import { useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Client } from '../../data/types'
import { logoPath } from '../../lib/img'
import type { SheetOrigin } from './ClientSheet'

/** Average brightness of a logo's ink (opaque pixels), read once from a tiny canvas copy. Dark ink -> light aura. */
const inkCache = new Map<string, boolean>()
export function isDarkInk(el: HTMLImageElement) {
  const src = el.currentSrc || el.src
  const hit = inkCache.get(src)
  if (hit !== undefined) return hit
  let dark = false
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d', { willReadFrequently: true })
    if (g) {
      g.drawImage(el, 0, 0, 32, 32)
      const d = g.getImageData(0, 0, 32, 32).data
      let sum = 0
      let n = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3]! < 160) continue
        sum += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!
        n++
      }
      dark = n > 0 && sum / n / 255 < 0.46
    }
  } catch {
    /* unreadable image: leave as is */
  }
  inkCache.set(src, dark)
  return dark
}

function ArcLogo({ src }: { src: string }) {
  const [dark, setDark] = useState(() => inkCache.get(src) ?? false)
  return (
    <span className={`cw-arc-logo ${dark ? 'is-ink-dark' : ''}`}>
      <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onLoad={(e: SyntheticEvent<HTMLImageElement>) => setDark(isDarkInk(e.currentTarget))} />
    </span>
  )
}

/** Clients with a real logo file: bare PNG logos + names on a slowly turning arc over a glowing horizon (Home's "trusted" look). */
export function ClientArc({ clients, onOpen }: { clients: Client[]; onOpen?: (slug: string, origin: SheetOrigin) => void }) {
  const reduce = useReducedMotion()
  if (!clients.length) return null
  // fill the whole circle so the arc is never empty; only the first copy of each client is reachable by keyboard
  const COUNT = Math.max(clients.length, Math.ceil(30 / clients.length) * clients.length)
  const ring = Array.from({ length: COUNT }, (_, i) => clients[i % clients.length]!)
  return (
    <div className="cw-more" data-testid="client-arc" data-count={clients.length}>
      <div className="cw-arc">
        <div className={`cw-arc-ring ${reduce ? '' : 'is-spinning'}`}>
          {ring.map((x, i) => {
            const logo = x.logoUrl || logoPath(x.logo)
            const first = i < clients.length
            return (
              <Link
                key={i}
                to={`/clients/${x.slug}`}
                className="cw-arc-item"
                style={{ transform: `rotate(${(i * 360) / COUNT}deg) translateY(calc(var(--arc-r) * -1))` }}
                tabIndex={first ? 0 : -1}
                aria-hidden={first ? undefined : true}
                data-testid={first ? 'client-tile' : undefined}
                onClick={(e) => {
                  if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                  e.preventDefault()
                  const b = e.currentTarget.getBoundingClientRect()
                  onOpen(x.slug, { x: b.left + b.width / 2, y: b.top + b.height / 2, h: 18, s: 62 })
                }}
              >
                <ArcLogo src={logo} />
                <span className="cw-arc-name">{x.name}</span>
              </Link>
            )
          })}
        </div>
        <span aria-hidden className="cw-arc-horizon" />
      </div>
    </div>
  )
}
