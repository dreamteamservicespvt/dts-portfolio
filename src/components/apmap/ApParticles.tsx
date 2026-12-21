import { useEffect, useRef } from 'react'
import { AP_PATH } from './apShape'

/** viewBox size of apShape.ts */
export const VB_W = 784
export const VB_H = 670

/** Timeline (ms after the card scrolls into view). The SVG outline + pin use the same clock. */
export const T = { toText: 1500, holdText: 1900, toMap: 2000 }
export const MAP_READY_S = (T.toText + T.holdText + T.toMap) / 1000
/** founder 21 Dec: the whole show repeats every 10 s (map -> KAKINADA -> map) */
export const PERIOD = 10000
/** cycle time when the SVG outline/pin start to come in (they leave again when the next cycle starts) */
const SVG_AT = T.toText + T.holdText + T.toMap - 400

/** Random points (viewBox units) where an offscreen drawing has ink. `edge` = share taken from the outline. */
function sample(draw: (c: CanvasRenderingContext2D) => void, n: number, step: number): Float32Array {
  const cv = document.createElement('canvas')
  cv.width = VB_W
  cv.height = VB_H
  const c = cv.getContext('2d', { willReadFrequently: true })!
  draw(c)
  const d = c.getImageData(0, 0, VB_W, VB_H).data
  const pts: number[] = []
  for (let y = 0; y < VB_H; y += step) for (let x = 0; x < VB_W; x += step) if (d[(y * VB_W + x) * 4 + 3]! > 128) pts.push(x, y)
  const out = new Float32Array(n * 2)
  const m = pts.length / 2
  for (let i = 0; i < n; i++) {
    const k = m ? Math.floor(Math.random() * m) : 0
    out[i * 2] = (pts[k * 2] ?? VB_W / 2) + (Math.random() - 0.5) * step
    out[i * 2 + 1] = (pts[k * 2 + 1] ?? VB_H / 2) + (Math.random() - 0.5) * step
  }
  return out
}

/** Evenly spaced points on the ink (dot-matrix look), exactly n of them, shuffled. Reads much clearer than random points. */
function grid(draw: (c: CanvasRenderingContext2D) => void, n: number, jitter = 0): Float32Array {
  const cv = document.createElement('canvas')
  cv.width = VB_W
  cv.height = VB_H
  const c = cv.getContext('2d', { willReadFrequently: true })!
  draw(c)
  const d = c.getImageData(0, 0, VB_W, VB_H).data
  const ink = (x: number, y: number) => d[(Math.round(y) * VB_W + Math.round(x)) * 4 + 3]! > 128
  let area = 0
  for (let y = 0; y < VB_H; y += 2) for (let x = 0; x < VB_W; x += 2) if (ink(x, y)) area += 4
  const step = Math.max(1.6, Math.sqrt(area / n))
  const pts: number[] = []
  for (let y = step / 2, r = 0; y < VB_H; y += step, r++) for (let x = (r % 2) * (step / 2); x < VB_W; x += step) if (ink(x, y)) pts.push(x, y)
  const m = pts.length / 2
  const idx = Array.from({ length: m }, (_, i) => i)
  for (let i = m - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j]!, idx[i]!]
  }
  const out = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const k = m ? idx[i % m]! : 0
    // a little jitter breaks the straight rows on the letter edges (founder: looked like outlined text, not particles)
    out[i * 2] = (pts[k * 2] ?? VB_W / 2) + (Math.random() - 0.5) * step * jitter
    out[i * 2 + 1] = (pts[k * 2 + 1] ?? VB_H / 2) + (Math.random() - 0.5) * step * jitter
  }
  return out
}

function inkOf(font: string): number {
  const cv = document.createElement('canvas')
  cv.width = 480
  cv.height = 120
  const c = cv.getContext('2d')
  if (!c) return 0
  c.font = font
  c.textBaseline = 'middle'
  c.fillText('KAKINADA', 4, 60)
  const d = c.getImageData(0, 0, 480, 120).data
  let ink = 0
  for (let i = 3; i < d.length; i += 4) ink += d[i]
  return ink
}

function drawText(c: CanvasRenderingContext2D) {
  const font = (px: number) => `800 ${px}px "Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif`
  let px = 170
  // Safari's canvas ignores a variable font's weight and draws it thin. Count the ink of 800 vs 400:
  // if they match, thicken the letters with a stroke so KAKINADA reads bold on iPhones too
  const weak = inkOf(font(80)) < inkOf(font(80).replace('800 ', '400 ')) * 1.15
  c.font = font(px)
  const w = c.measureText('KAKINADA').width
  // big: almost the full width, letters stretched 1.7x tall (founder: "inkonchem pedhaga")
  px = Math.floor((px * (VB_W * 0.98)) / w)
  c.font = font(px)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff'
  c.setTransform(1, 0, 0, 1.7, 0, (VB_H / 2) * (1 - 1.7))
  c.fillText('KAKINADA', VB_W / 2, VB_H / 2)
  if (weak) {
    c.strokeStyle = '#fff'
    c.lineWidth = px * 0.075
    c.lineJoin = 'round'
    c.strokeText('KAKINADA', VB_W / 2, VB_H / 2)
  }
}

function textCloud(n: number): Float32Array {
  return grid(drawText, n, 0.45)
}

/**
 * Border particles that the wind can lift (founder 21 Dec: "borders ki particles gaali vasthe eguruthayo ala").
 * For each point: is it within `r` of the shape's edge, and which way is "out" (unit normal)?
 * Only a share `share` of the border points fly, so the word / the map stays readable.
 */
function windFlags(pts: Float32Array, draw: (c: CanvasRenderingContext2D) => void, r: number, share: number) {
  const cv = document.createElement('canvas')
  cv.width = VB_W
  cv.height = VB_H
  const c = cv.getContext('2d', { willReadFrequently: true })!
  draw(c)
  const d = c.getImageData(0, 0, VB_W, VB_H).data
  const ink = (x: number, y: number) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    return xi >= 0 && yi >= 0 && xi < VB_W && yi < VB_H && d[(yi * VB_W + xi) * 4 + 3]! > 128
  }
  const n = pts.length / 2
  const fly = new Uint8Array(n)
  const nrm = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2]!
    const y = pts[i * 2 + 1]!
    let ox = 0
    let oy = 0
    let out = 0
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      const cx = Math.cos(a)
      const cy = Math.sin(a)
      if (!ink(x + cx * r, y + cy * r)) ((ox += cx), (oy += cy), out++)
    }
    if (out && Math.random() < share) {
      const l = Math.hypot(ox, oy) || 1
      fly[i] = 1
      nrm[i * 2] = ox / l
      nrm[i * 2 + 1] = oy / l
    }
  }
  return { fly, nrm }
}

function drawMap(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fff'
  c.fill(new Path2D(AP_PATH))
}

function mapCloud(n: number): Float32Array {
  const p = new Path2D(AP_PATH)
  const edgeN = Math.round(n * 0.3)
  const fill = sample((c) => ((c.fillStyle = '#fff'), c.fill(p)), n - edgeN, 4)
  const edge = sample((c) => ((c.strokeStyle = '#fff'), (c.lineWidth = 3), c.stroke(p)), edgeN, 2)
  const out = new Float32Array(n * 2)
  out.set(fill)
  out.set(edge, fill.length)
  return out
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)
const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}

/**
 * Canvas of glowing particles (no WebGL): scattered -> "KAKINADA" -> the shape of Andhra Pradesh, then a soft shimmer.
 * Starts when `run` turns true; reduced motion = the finished map, drawn once.
 */
export function ApParticles({ run, reduce, onMap }: { run: boolean; reduce: boolean; onMap?: (shown: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const onMapRef = useRef(onMap)
  onMapRef.current = onMap

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || (!run && !reduce)) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const N = window.matchMedia('(max-width: 767px)').matches ? 1500 : 2600
    const text = textCloud(N)
    const map = mapCloud(N)
    const tw = windFlags(text, drawText, 4, 0.35)
    const mw = windFlags(map, drawMap, 9, 0.6)
    // each flyer: own life length, phase and how far the gust carries it (viewBox units)
    const life = new Float32Array(N)
    const phase = new Float32Array(N)
    const reach = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      life[i] = 2400 + Math.random() * 2200
      phase[i] = Math.random() * life[i]!
      reach[i] = 28 + Math.random() * Math.random() * 110
    }
    /** wind offset + alpha factor for a border particle; `on` 0..1 fades the whole effect in/out */
    const gust = (i: number, f: { fly: Uint8Array; nrm: Float32Array }, ms: number, on: number, hx: number, hy: number) => {
      if (reduce || !f.fly[i] || on <= 0) return null
      const p = ((ms + phase[i]!) % life[i]!) / life[i]!
      // a slow, wandering breeze (left -> right, a little upward), plus a push out of the shape
      const wx = 0.9 + 0.35 * Math.sin(ms / 2300 + hy / 140)
      const wy = -0.35 + 0.3 * Math.sin(ms / 1700 + hx / 120)
      let dx = wx * 0.75 + f.nrm[i * 2]! * 0.65
      let dy = wy * 0.75 + f.nrm[i * 2 + 1]! * 0.65
      const l = Math.hypot(dx, dy) || 1
      dx /= l
      dy /= l
      const dist = p * p * reach[i]! * on
      // flutter sideways like a speck in the air
      const fl = Math.sin(p * Math.PI * 3 + seed[i]! * 2) * dist * 0.22
      const alpha = 1 - on + on * (smooth(0, 0.05, p) * (1 - smooth(0.55, 1, p)))
      return { x: dx * dist - dy * fl, y: dy * dist + dx * fl, a: alpha }
    }
    const start = new Float32Array(N * 2)
    const seed = new Float32Array(N)
    const delay = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 260 + Math.random() * 380
      start[i * 2] = VB_W / 2 + Math.cos(a) * r
      start[i * 2 + 1] = VB_H / 2 + Math.sin(a) * r * 0.8
      seed[i] = Math.random() * Math.PI * 2
      // text -> map sweeps from the left letter to the right one
      delay[i] = (text[i * 2]! / VB_W) * 550 + Math.random() * 150
    }

    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 32
    const sc = sprite.getContext('2d')!
    const g = sc.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.2, 'rgba(232,232,255,0.95)')
    g.addColorStop(0.45, 'rgba(150,150,255,0.35)')
    g.addColorStop(1, 'rgba(110,110,255,0)')
    sc.fillStyle = g
    sc.fillRect(0, 0, 32, 32)

    let cw = 0
    let ch = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      cw = canvas.clientWidth
      ch = canvas.clientHeight
      canvas.width = Math.round(cw * dpr)
      canvas.height = Math.round(ch * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let mapShown: boolean | null = null
    const draw = (total: number) => {
      // cycle 0 starts from the scatter, every later cycle from the map itself
      const cyc = Math.floor(total / PERIOD)
      const ms = total - cyc * PERIOD
      const from = cyc === 0 ? start : map
      const shown = ms >= SVG_AT
      if (shown !== mapShown) {
        mapShown = shown
        onMapRef.current?.(shown)
      }
      const s = (cw / VB_W) * dpr
      const size = Math.max(3.2 * dpr, 7 * s)
      // while the word is up the dots shrink to ~half so the gaps show (reads as particles, not solid text)
      const small = Math.max(2.2 * dpr, 4.8 * s)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.globalCompositeOperation = 'lighter'
      const t1 = T.toText
      const t2 = t1 + T.holdText
      for (let i = 0; i < N; i++) {
        const j = i * 2
        let x: number
        let y: number
        let a = 0.85
        let sz = size
        if (ms < t2) {
          const k = (cyc === 0 ? easeOut : easeInOut)(clamp01((ms - seed[i]! * 60) / t1))
          x = from[j]! + (text[j]! - from[j]!) * k
          y = from[j + 1]! + (text[j + 1]! - from[j + 1]!) * k
          if (cyc > 0) y -= Math.sin(k * Math.PI) * (30 + (seed[i]! % 1) * 50)
          a = cyc === 0 ? 0.3 + 0.7 * k : 0.85
          sz = size + (small - size) * k
        } else {
          const k = easeInOut(clamp01((ms - t2 - delay[i]!) / (T.toMap - 700)))
          sz = small + (size - small) * k
          // a little arc on the way, so the letters "pour" into the map
          const lift = Math.sin(k * Math.PI) * (40 + (seed[i]! % 1) * 60)
          x = text[j]! + (map[j]! - text[j]!) * k
          y = text[j + 1]! + (map[j + 1]! - text[j + 1]!) * k - lift
        }
        // wind on the borders: while the word holds, and once the map has formed (eases out before the next move)
        const textOn = ms < t2 ? smooth(t1 * 0.85, t1 + 500, ms) * (1 - smooth(t2 - 350, t2, ms)) : 0
        const mapOn = ms >= t2 ? smooth(t2 + T.toMap, t2 + T.toMap + 700, ms) * (1 - smooth(PERIOD - 450, PERIOD, ms)) : 0
        const gw = textOn > 0 ? gust(i, tw, ms, textOn, x, y) : mapOn > 0 ? gust(i, mw, ms, mapOn, x, y) : null
        let ga = 1
        if (gw) {
          x += gw.x
          y += gw.y
          ga = gw.a
        }
        // idle shimmer: small while the word is up (still readable), the dots twinkle so it reads as particles
        const amp = ms < t2 + 300 ? 0.7 : 1.4
        const tw2 = Math.sin(ms / 700 + seed[i]! * 3)
        x += Math.cos(ms / 1300 + seed[i]!) * amp
        y += Math.sin(ms / 1100 + seed[i]!) * amp
        ctx.globalAlpha = ga * (ms < t2 ? Math.min(1, a * (0.95 + 0.2 * tw2)) : a * (0.7 + 0.3 * tw2))
        ctx.drawImage(sprite, x * s - sz / 2, y * s - sz / 2, sz, sz)
      }
      ctx.globalAlpha = 1
    }

    if (reduce) {
      draw(T.toText + T.holdText + T.toMap + 1000)
      onMapRef.current?.(true)
      return () => ro.disconnect()
    }

    let raf = 0
    let t0 = 0
    let pausedAt = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting
      if (visible && !raf) {
        if (pausedAt) t0 += performance.now() - pausedAt
        pausedAt = 0
        raf = requestAnimationFrame(loop)
      }
    })
    io.observe(canvas)
    const loop = (now: number) => {
      if (!t0) t0 = now
      draw(now - t0)
      if (!visible || document.hidden) {
        pausedAt = now
        raf = 0
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onVis = () => {
      if (!document.hidden && visible && !raf) {
        if (pausedAt) t0 += performance.now() - pausedAt
        pausedAt = 0
        raf = requestAnimationFrame(loop)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [run, reduce])

  return <canvas ref={ref} className="apm-canvas" aria-hidden />
}
