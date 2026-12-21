import { useEffect, useState } from 'react'

/** [hue 0-360, saturation %] picked from a card picture; drives the hero's background colour. */
export type Hue = [number, number]

const KEY = 'dts.cw.hues.v1'
/** Used when a picture is mostly white/grey (or cannot be read): red, blue, teal, orange, purple, green ... */
const PALETTE: Hue[] = [
  [352, 78],
  [221, 80],
  [170, 45],
  [26, 85],
  [268, 62],
  [146, 50],
  [200, 70],
  [330, 66],
]
export const fallbackHue = (i: number): Hue => PALETTE[((i % PALETTE.length) + PALETTE.length) % PALETTE.length]

function load(): Record<string, Hue | 0> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}
const cache = typeof window === 'undefined' ? {} : load()
const save = () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    /* private mode: no cache, fine */
  }
}

/** Weighted mean hue of the colourful pixels (white, grey, black pixels count for ~nothing). */
function analyse(el: HTMLImageElement): Hue | 0 {
  const N = 24
  const cv = document.createElement('canvas')
  cv.width = cv.height = N
  const cx = cv.getContext('2d', { willReadFrequently: true })
  if (!cx) return 0
  cx.drawImage(el, 0, 0, N, N)
  const d = cx.getImageData(0, 0, N, N).data
  let vx = 0
  let vy = 0
  let ws = 0
  let wt = 0
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255
    const g = d[i + 1] / 255
    const b = d[i + 2] / 255
    const mx = Math.max(r, g, b)
    const mn = Math.min(r, g, b)
    if (mx === mn) continue
    const l = (mx + mn) / 2
    const s = (mx - mn) / (1 - Math.abs(2 * l - 1))
    const dd = mx - mn
    let h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4
    h = (h * Math.PI) / 3
    const w = Math.max(0, s * s * (1 - Math.abs(l - 0.5) * 1.7))
    vx += Math.cos(h) * w
    vy += Math.sin(h) * w
    ws += s * w
    wt += w
  }
  if (wt < N * N * 0.035) return 0
  const hue = ((Math.atan2(vy, vx) * 180) / Math.PI + 360) % 360
  return [Math.round(hue), Math.round(Math.min(85, Math.max(42, (ws / wt) * 100)))]
}

/** Reads each card picture once (small Cloudinary/local copy) and returns its colour; cached per tab session. */
export function useHues(items: { slug: string; thumb: string }[]) {
  const [hues, setHues] = useState<Record<string, Hue | 0>>(() => ({ ...cache }))
  useEffect(() => {
    let alive = true
    const todo = items.filter((x) => x.thumb && !(x.slug in cache))
    let i = 0
    // a few at a time, after first paint, so the hero never waits on this
    const next = () => {
      const it = todo[i++]
      if (!it || !alive) return
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.decoding = 'async'
      el.onload = () => {
        try {
          cache[it.slug] = analyse(el)
        } catch {
          cache[it.slug] = 0
        }
        save()
        if (alive) setHues((h) => ({ ...h, [it.slug]: cache[it.slug] }))
        next()
      }
      el.onerror = () => {
        cache[it.slug] = 0
        next()
      }
      el.src = it.thumb
    }
    const t = window.setTimeout(() => {
      for (let k = 0; k < 3; k++) next()
    }, 60)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [items])
  return hues
}
