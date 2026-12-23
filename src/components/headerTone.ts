import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Desktop header that takes on the colour of the section under it (founder 23 Dec: one colour on every page
 * "hurts the laptop experience"; it should change with the sections).
 *
 * A section can name its tone: data-hdr="#rrggbb" | "r g b" | "light" | "dark". Otherwise the first element
 * under the bar that spans most of the screen and has a solid background (or a gradient) decides.
 * Desktop only (lg, 1024px and up); phones keep their own bar.
 */
export type HeaderTone = { rgb: string; light: boolean }

type RGBA = [number, number, number, number]

const DESKTOP = '(min-width: 1024px)'

function colors(s: string): RGBA[] {
  const out: RGBA[] = []
  const re = /rgba?\(([^)]+)\)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean)
    if (p.length < 3) continue
    const a = p.length > 3 ? (p[3].endsWith('%') ? Number(p[3].slice(0, -1)) / 100 : Number(p[3])) : 1
    out.push([Number(p[0]), Number(p[1]), Number(p[2]), a])
  }
  return out
}

function named(v: string): [number, number, number] | null {
  const h = v.trim()
  if (h === 'light') return [246, 246, 250]
  if (h === 'dark') return [6, 6, 10]
  if (/^#[0-9a-f]{6}$/i.test(h)) return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
  const p = h.split(/[\s,]+/).map(Number)
  return p.length === 3 && p.every((x) => x >= 0 && x <= 255) ? [p[0], p[1], p[2]] : null
}

/** the colour of the section at this element: its own data-hdr, else the nearest wide ancestor's background */
function sectionColor(el: Element, vw: number): [number, number, number] | null {
  for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) {
    const d = (e as HTMLElement).dataset?.hdr
    if (d) {
      const c = named(d)
      if (c) return c
    }
    // cards and buttons pass under the bar all the time: only a full-width band counts as "the section"
    if (e.getBoundingClientRect().width < vw * 0.6) continue
    const cs = getComputedStyle(e)
    const bg = colors(cs.backgroundColor)[0]
    if (bg && bg[3] >= 0.5) return [bg[0], bg[1], bg[2]]
    if (cs.backgroundImage !== 'none') {
      const cols = colors(cs.backgroundImage)
      const w = cols.reduce((a, c) => a + c[3], 0)
      if (cols.length && w / cols.length >= 0.5) return [0, 1, 2].map((i) => cols.reduce((a, c) => a + c[i] * c[3], 0) / w) as [number, number, number]
    }
  }
  const b = colors(getComputedStyle(document.body).backgroundColor)[0]
  return b && b[3] >= 0.5 ? [b[0], b[1], b[2]] : null
}

/** perceived brightness 0..1 */
const bright = (c: [number, number, number]) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255

export function useHeaderTone(bar: RefObject<HTMLElement | null>, route: string): HeaderTone | null {
  const [tone, setTone] = useState<HeaderTone | null>(null)
  const last = useRef<HeaderTone | null>(null)
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP)
    let raf = 0
    let at = 0
    let tail = 0
    const sample = () => {
      raf = 0
      at = performance.now()
      const h = bar.current
      if (!h || !mq.matches) {
        if (last.current) setTone((last.current = null))
        return
      }
      const vw = window.innerWidth
      const y = Math.min(window.innerHeight - 1, h.getBoundingClientRect().bottom + 6)
      const got: [number, number, number][] = []
      for (const fx of [0.5, 0.22, 0.78]) {
        const stack = document.elementsFromPoint(vw * fx, y)
        const hit = stack.find((e) => !h.contains(e) && !e.closest('[data-float]'))
        const c = hit && sectionColor(hit, vw)
        if (c) got.push(c)
      }
      if (!got.length) return
      // the majority decides light or dark (a light card at one edge does not flip the bar); hysteresis at the edge
      const was = last.current?.light ?? false
      const lightN = got.filter((c) => bright(c) > (was ? 0.5 : 0.62)).length
      const light = lightN * 2 > got.length
      const pick = got.find((c) => bright(c) > (was ? 0.5 : 0.62) === light) ?? got[0]
      const rgb = pick.map((v) => Math.round(v)).join(' ')
      if (last.current && last.current.rgb === rgb && last.current.light === light) return
      setTone((last.current = { rgb, light }))
    }
    // at most about ten looks a second while scrolling, and one after the scroll stops
    const ask = () => {
      window.clearTimeout(tail)
      tail = window.setTimeout(() => !raf && (raf = requestAnimationFrame(sample)), 140)
      if (raf || performance.now() - at < 90) return
      raf = requestAnimationFrame(sample)
    }
    // a new page paints in over a moment (its entrance animation): look again once it has settled
    const t1 = window.setTimeout(ask, 60)
    const t2 = window.setTimeout(ask, 700)
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask)
    mq.addEventListener('change', ask)
    return () => {
      window.removeEventListener('scroll', ask)
      window.removeEventListener('resize', ask)
      mq.removeEventListener('change', ask)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(tail)
      cancelAnimationFrame(raf)
    }
  }, [bar, route])
  return tone
}
