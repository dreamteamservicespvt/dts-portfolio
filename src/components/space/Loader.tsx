import { useEffect, useRef, useState } from 'react'
import { useLang } from '../../i18n/lang'

const KEY = 'dts.loaded'
const WIPE_MS = 1100

/** Show the intro loader only on the first home visit of a browser session (never for bots/tests or reduced motion). */
export function shouldShowLoader(reduce: boolean) {
  if (typeof window === 'undefined' || reduce) return false
  // ?loader=1 replays it any time (phones, tests)
  if (new URLSearchParams(location.search).get('loader') === '1') return true
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return false
  try {
    return sessionStorage.getItem(KEY) !== '1'
  } catch {
    return false
  }
}

/**
 * Full-screen intro. A vertical bar on the left fills with purple while the % counts up; at 100% the bar slides
 * to the right like a wipe: the site appears behind it on the left, the grey cover on its right shrinks away.
 * Phones (portrait): the bar IS the screen (fills bottom to top, big %), and the wipe goes up (index.css).
 * `onReveal` fires when the wipe starts (hero animations begin), `onDone` when the loader is gone.
 */
export function Loader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const { t } = useLang()
  const [pct, setPct] = useState(0)
  const [wiping, setWiping] = useState(false)
  const cb = useRef({ onReveal, onDone })
  cb.current = { onReveal, onDone }

  useEffect(() => {
    let raf = 0
    const timers: number[] = []
    let fontsReady = false
    document.fonts?.ready.then(() => (fontsReady = true)).catch(() => (fontsReady = true))
    const MIN = 1700
    const MAX = 2800
    // Loader time = sum of frame gaps, each capped at 50 ms. Phones (iPhone WebKit) block the main thread for ~1 s
    // while the page boots; with wall-clock time the % jumped 0 -> 85 in one frame. Capped gaps keep the count
    // visible from 0. Starting from the first frame also avoids a negative % (rAF time can be before the effect ran).
    // Never more than LAG behind the wall clock, so a low-fps phone doesn't stretch the loader to 6 s.
    const LAG = 900
    let el = 0
    let last = -1
    let first = -1
    const step = (now: number) => {
      if (first < 0) first = now
      if (last >= 0) el += Math.min(50, Math.max(0, now - last))
      el = Math.max(el, now - first - LAG)
      last = now
      // ease-out to 92% by MIN, then finish once fonts are in (or MAX passes)
      const base = Math.min(1, el / MIN)
      let p = 92 * (1 - Math.pow(1 - base, 3))
      if (el >= MIN && (fontsReady || el >= MAX)) p = Math.min(100, 92 + ((el - MIN) / 260) * 8)
      setPct(Math.floor(p))
      if (p >= 100) {
        try {
          sessionStorage.setItem(KEY, '1')
        } catch {
          /* private mode */
        }
        // hold 100% for a beat, then wipe
        timers.push(
          window.setTimeout(() => {
            setWiping(true)
            document.documentElement.style.overflow = ''
            timers.push(window.setTimeout(() => cb.current.onReveal(), 180))
            timers.push(window.setTimeout(() => cb.current.onDone(), WIPE_MS + 60))
          }, 220),
        )
        return
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      cancelAnimationFrame(raf)
      timers.forEach((x) => window.clearTimeout(x))
      document.documentElement.style.overflow = ''
    }
  }, [])

  return (
    <div className="space-loader" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t('space.loading')}>
      <div className={`space-loader-track ${wiping ? 'is-wiping' : ''}`} style={{ ['--wipe-ms' as string]: `${WIPE_MS}ms` }}>
        <div className="space-loader-bar">
          <span className="space-loader-fill" style={{ height: `${pct}%` }} />
          <span className="space-loader-pct">{pct}%</span>
          <span className="space-loader-label">{t('space.loading')}...</span>
        </div>
        <span aria-hidden className="space-loader-dot" />
      </div>
    </div>
  )
}
