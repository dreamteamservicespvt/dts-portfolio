import { useEffect, useRef } from 'react'
import { SHAPE_FOR, type Cloud } from './shapes'

/** Where to draw this frame: centre (viewport px), radius (px), which shape, and how visible. */
export interface StageFrame {
  x: number
  y: number
  r: number
  shape: string
  opacity: number
}

/**
 * One fixed, full-viewport canvas of glowing particles (no WebGL, no libraries).
 * `frame()` is called every animation frame, so the page decides where the cloud sits and which shape it shows.
 */
export function ParticleStage({ frame, reduce }: { frame: () => StageFrame; reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef(frame)
  frameRef.current = frame

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const small = window.matchMedia('(max-width: 767px)').matches
    const N = small ? 1500 : 2600
    const clouds = new Map<string, Cloud>()
    const cloud = (name: string) => {
      let c = clouds.get(name)
      if (!c) {
        c = (SHAPE_FOR[name] ?? SHAPE_FOR.sphere)(N)
        clouds.set(name, c)
      }
      return c
    }
    const pos = new Float32Array(cloud('sphere'))
    const speed = new Float32Array(N)
    const seed = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      speed[i] = 0.035 + Math.random() * 0.05
      seed[i] = Math.random() * Math.PI * 2
    }

    // soft round dot, drawn once and stamped with additive blending
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 32
    const sc = sprite.getContext('2d')!
    const g = sc.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.18, 'rgba(236,234,255,0.95)')
    g.addColorStop(0.42, 'rgba(160,158,255,0.35)')
    g.addColorStop(1, 'rgba(120,110,255,0)')
    sc.fillStyle = g
    sc.fillRect(0, 0, 32, 32)

    let w = 0
    let h = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    resize()
    window.addEventListener('resize', resize)

    let mx = 0
    let my = 0
    let tmx = 0
    let tmy = 0
    const onMove = (e: PointerEvent) => {
      tmx = (e.clientX / w - 0.5) * 2
      tmy = (e.clientY / h - 0.5) * 2
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let raf = 0
    let rotY = 0
    let last = performance.now()
    let shown = ''
    let swirl = 0
    let flat = 0
    let visible = true
    const onVis = () => {
      visible = document.visibilityState === 'visible'
      if (visible && !raf) raf = requestAnimationFrame(tick)
    }
    document.addEventListener('visibilitychange', onVis)

    function tick(now: number) {
      raf = 0
      if (!visible) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const f = frameRef.current()
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.clearRect(0, 0, w, h)
      if (f.opacity > 0.01 && f.r > 4) {
        if (f.shape !== shown) {
          shown = f.shape
          swirl = 1
        }
        const target = cloud(f.shape)
        swirl = Math.max(0, swirl - dt * 0.9)
        if (!reduce) rotY += dt * (0.22 + swirl * 1.6)
        mx += (tmx - mx) * 0.04
        my += (tmy - my) * 0.04
        // solid shapes spin; flat ones (play, </>, heart, sparkles) sway so they never show their back
        const isFlat = f.shape !== 'sphere' && f.shape !== 'software'
        flat += ((isFlat ? 1 : 0) - flat) * Math.min(1, dt * 2.2)
        const sway = 0.5 * Math.sin(now / 1000 * 0.55)
        const spin = Math.atan2(Math.sin(rotY), Math.cos(rotY))
        const ay = spin * (1 - flat) + sway * flat + mx * 0.35
        const ax = -0.18 + my * 0.22
        const cy = Math.cos(ay)
        const sy = Math.sin(ay)
        const cx = Math.cos(ax)
        const sx = Math.sin(ax)
        const t = now / 1000

        // purple bloom behind the cloud
        const bloom = ctx!.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.45)
        bloom.addColorStop(0, `rgba(105,106,172,${0.34 * f.opacity})`)
        bloom.addColorStop(0.55, `rgba(76,77,172,${0.12 * f.opacity})`)
        bloom.addColorStop(1, 'rgba(0,0,0,0)')
        ctx!.fillStyle = bloom
        ctx!.fillRect(f.x - f.r * 1.5, f.y - f.r * 1.5, f.r * 3, f.r * 3)

        ctx!.globalCompositeOperation = 'lighter'
        const base = Math.max(1.05, f.r / 170)
        const persp = 3.1
        for (let i = 0; i < N; i++) {
          const k = i * 3
          const s = reduce ? 1 : speed[i]
          pos[k] += (target[k] - pos[k]) * s
          pos[k + 1] += (target[k + 1] - pos[k + 1]) * s
          pos[k + 2] += (target[k + 2] - pos[k + 2]) * s
          const wob = reduce ? 0 : 0.012 * Math.sin(t * 1.3 + seed[i])
          let x = pos[k] + wob
          let y = pos[k + 1] + wob * 0.6
          let z = pos[k + 2]
          // rotate Y then X
          const x1 = x * cy + z * sy
          const z1 = -x * sy + z * cy
          const y1 = y * cx - z1 * sx
          const z2 = y * sx + z1 * cx
          x = x1
          y = y1
          z = z2
          const p = persp / (persp + z)
          const px = f.x + x * f.r * p
          const py = f.y - y * f.r * p
          const depth = (1 - z) * 0.5 // 0 back .. 1 front
          const size = base * p * (0.7 + depth * 0.9) * (1 + 0.35 * Math.sin(t * 2 + seed[i]))
          ctx!.globalAlpha = f.opacity * (0.22 + depth * 0.78)
          ctx!.drawImage(sprite, px - size * 1.6, py - size * 1.6, size * 3.2, size * 3.2)
        }
        ctx!.globalAlpha = 1
        ctx!.globalCompositeOperation = 'source-over'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [reduce])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0" />
}
