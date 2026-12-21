import { motion, useInView, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Pencil } from 'lucide-react'
import { useEffect, useRef } from 'react'
import './want.css'

/**
 * "Want a website like this?" block, built from the founder's reference reel (DOTDNA "Contact us Today", 21 Dec):
 * no card, faint neutral orbit rings, white particles that gather into a call icon and turn,
 * thin big headline with a small pencil mark, grey line, then a white pill whose green dot lands first and opens.
 */
export function WantSection({ title, sub, label, href, testId }: { title: string; sub: string; label: string; href: string; testId?: string }) {
  const reduce = !!useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-15% 0px' })
  const words = title.split(/\s+/)
  const last = words.length - 1
  const ease = [0.22, 1, 0.36, 1] as const
  const show = reduce || inView

  return (
    <div ref={ref} className={`want ${show ? 'is-in' : ''}`} data-testid={testId}>
      <div aria-hidden className="want-bg">
        <span className="want-rings" />
        <span className="want-beam" />
        <span className="want-spark want-spark--a" />
        <span className="want-spark want-spark--b" />
        <span className="want-spark want-spark--c" />
      </div>
      <ParticlePhone reduce={reduce} />
      <div className="want-body">
        <h2 className="want-title">
          {words.map((w, i) => [
            i > 0 ? ' ' : null,
            <motion.span
              key={i}
              className="want-word"
              initial={reduce ? false : { opacity: 0, y: 26, filter: 'blur(10px)' }}
              animate={show ? { opacity: 1, y: 0, filter: 'blur(0px)' } : undefined}
              transition={{ duration: 0.9, ease, delay: 0.25 + i * 0.07 }}
            >
              {w}
              {i === last && <Pencil className="want-mark" size={22} strokeWidth={1.4} aria-hidden />}
            </motion.span>,
          ])}
        </h2>
        <motion.p
          className="want-sub"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={show ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.8, ease, delay: 0.55 + words.length * 0.05 }}
        >
          {sub}
        </motion.p>
        <a href={href} target="_blank" rel="noopener noreferrer" className="want-btn" data-testid="want-btn">
          <span className="want-btn-label">{label}</span>
          <span className="want-btn-dot">
            <ArrowUpRight size={18} strokeWidth={2.4} />
          </span>
        </a>
      </div>
    </div>
  )
}

// lucide "phone" handset (24x24)
const PHONE_PATH =
  'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'

/** Points inside / on the edge of the handset, centred, about -1..1 (founder 21 Dec: white, forms a call icon). */
function phonePoints(n: number) {
  const S = 160
  const k = S / 24
  const make = (fill: boolean) => {
    const c = document.createElement('canvas')
    c.width = c.height = S
    const x = c.getContext('2d')!
    x.setTransform(k, 0, 0, k, 0, 0)
    const path = new Path2D(PHONE_PATH)
    x.lineJoin = 'round'
    if (fill) {
      x.fill(path)
      x.lineWidth = 1.6
      x.stroke(path)
    } else {
      x.lineWidth = 0.9
      x.stroke(path)
    }
    return x.getImageData(0, 0, S, S).data
  }
  const body = make(true)
  const edge = make(false)
  const out = new Float32Array(n * 3)
  let i = 0
  let guard = 0
  while (i < n && guard++ < n * 400) {
    const onEdge = i < n * 0.38
    const px = Math.random() * S
    const py = Math.random() * S
    const a = (onEdge ? edge : body)[((py | 0) * S + (px | 0)) * 4 + 3]
    if (a < 120) continue
    out[i * 3] = (px / k - 12) / 10.5
    out[i * 3 + 1] = (py / k - 12) / 10.5
    out[i * 3 + 2] = (Math.random() - 0.5) * (onEdge ? 0.22 : 0.3) // a little depth so it turns like a 3D object
    i++
  }
  return out
}

/** Canvas point cloud: a turning particle ring morphs into a white call icon, turns slowly and "rings" now and then.
 *  Runs only while on screen; a still, formed frame with reduced motion. */
function ParticlePhone({ reduce }: { reduce: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const phone = window.matchMedia('(max-width: 720px)').matches
    const N = phone ? 1500 : 2400
    const home = phonePoints(N)
    // entry shape (founder 21 Dec): a turning ring of particles (torus) that then morphs into the call icon
    const tor = new Float32Array(N * 3) // u, v, tube radius
    const extra = new Float32Array(N * 2) // phase, size
    for (let i = 0; i < N; i++) {
      tor[i * 3] = Math.random() * Math.PI * 2
      tor[i * 3 + 1] = Math.random() * Math.PI * 2
      tor[i * 3 + 2] = 0.26 + Math.pow(Math.random(), 0.6) * 0.18
      extra[i * 2] = Math.random() * Math.PI * 2
      extra[i * 2 + 1] = Math.random() < 0.1 ? 2.1 : 1 + Math.random() * 0.7
    }
    // loop (founder 21 Dec: keep repeating): ring 1.7 s -> morph 1.6 s -> call icon 5 s -> back to the ring 1.6 s
    const HOLD = 1.7
    const MORPH = 1.6
    const SHOW = 5
    const BACK = HOLD + MORPH + SHOW
    const PERIOD = BACK + MORPH
    const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
    let w = 0
    let h = 0
    let dpr = 1
    const size = () => {
      const r = cv.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = r.width
      h = r.height
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(cv)
    const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)

    // t = seconds since the section came into view
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      // white on the dark page; ink dots on the light theme
      const dark = document.documentElement.classList.contains('dark')
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
      const big = dark ? '255,255,255' : '29,29,31'
      const small = dark ? '226,236,230' : '60,60,66'
      const scale = Math.min(w * 0.34, h * 0.42)
      const lt = t % PERIOD // time inside this loop
      const tm = lt - HOLD - MORPH // time since the icon formed (negative before)
      const ry = Math.sin(t * 0.45) * 0.55 // turn left / right
      const rx = Math.sin(t * 0.31) * 0.22
      // ring: a quick wiggle every 4.5 s once formed
      const cyc = (tm - 0.6) % 2.4
      const ring = tm > 0.6 && lt < BACK && cyc < 0.7 ? Math.sin(cyc * 40) * 0.09 * (1 - cyc / 0.7) : 0
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(ring), sz = Math.sin(ring)
      // the ring tumbles (face-on O -> butterfly) while it waits
      const ta = 1.25 + t * 0.9
      const tca = Math.cos(ta), tsa = Math.sin(ta)
      for (let i = 0; i < N; i++) {
        const ph = extra[i * 2]
        // stagger: each point leaves the ring at its own moment
        const st = (ph / (Math.PI * 2)) * 0.6
        const k = easeOut(clamp01((lt - HOLD - st) / 1)) * (1 - easeOut(clamp01((lt - BACK - st) / 1)))
        const u = tor[i * 3] + t * 0.25
        const v = tor[i * 3 + 1]
        const tr = tor[i * 3 + 2] + Math.sin(t * 1.4 + ph) * 0.015
        const ox = (0.92 + tr * Math.cos(v)) * Math.cos(u)
        const oy0 = tr * Math.sin(v)
        const oz0 = (0.92 + tr * Math.cos(v)) * Math.sin(u)
        const oy = oy0 * tca - oz0 * tsa
        const oz = oy0 * tsa + oz0 * tca
        const drift = Math.sin(t * 1.3 + ph) * 0.012
        let x = ox + (home[i * 3] - ox) * k + drift
        let y = oy + (home[i * 3 + 1] - oy) * k + Math.cos(t * 1.1 + ph) * 0.012
        let z = oz + (home[i * 3 + 2] - oz) * k
        // ring wiggle (z), then tilt (x), then turn (y)
        const x0 = x * cz - y * sz
        y = x * sz + y * cz
        x = x0
        const y1 = y * cx - z * sx
        z = y * sx + z * cx
        y = y1
        const x2 = x * cy + z * sy
        z = -x * sy + z * cy
        x = x2
        const f = 3.4 / (3.4 + z)
        const px = w / 2 + x * f * scale
        const py = h / 2 + y * f * scale
        const depth = Math.max(0.15, Math.min(1, (1.4 - z) / 2))
        const a = depth * (0.5 + 0.5 * Math.sin(t * 2 + ph * 3) ** 2)
        const s = extra[i * 2 + 1] * f
        ctx.fillStyle = s > 2 ? `rgba(${big},${a})` : `rgba(${small},${a * 0.78})`
        ctx.fillRect(px, py, s, s)
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    if (reduce) {
      draw(6)
      return () => ro.disconnect()
    }
    let raf = 0
    let on = false
    let start = -1
    let pausedAt = 0
    const loop = (now: number) => {
      if (start < 0) start = now
      draw((now - start) / 1000)
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) {
        on = true
        if (start >= 0) start += performance.now() - pausedAt // resume where it stopped
        raf = requestAnimationFrame(loop)
      } else if (!e.isIntersecting && on) {
        on = false
        pausedAt = performance.now()
        cancelAnimationFrame(raf)
      }
    }, { threshold: 0.25 })
    io.observe(cv)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
    }
  }, [reduce])
  return <canvas ref={canvasRef} className="want-cloud" aria-hidden />
}
