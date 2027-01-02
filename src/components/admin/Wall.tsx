import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

/** The curved picture wall of /ads/videos, drifting by itself; drag or swipe turns it. You stand inside the ring: only the near half is drawn. */
export function Wall({ pics, logo = false, wide = false, title, big = false }: { pics: string[]; logo?: boolean; wide?: boolean; title?: string; big?: boolean }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const key = pics.join()

  useEffect(() => {
    const el = box.current
    const holder = ring.current
    if (!el || !holder) return
    const cards = [...holder.children] as HTMLElement[]
    const n = cards.length
    const s = { a: 0, v: 0, drag: false, x: 0, seen: true, raf: 0, last: 0, r: 700 }
    const measure = () => {
      const h = el.clientHeight
      const ph = big ? (el.clientWidth < 640 ? h * 0.27 : Math.min(330, h * 0.4)) : h * (logo ? 0.4 : wide ? 0.44 : 0.62)
      const pw = logo ? ph : wide ? ph * 1.6 : ph * 0.5625
      holder.style.setProperty('--w', `${Math.round(pw)}px`)
      holder.style.setProperty('--h', `${Math.round(ph)}px`)
      s.r = Math.max(el.clientWidth * 0.52, (n * pw * 1.2) / (Math.PI * 2))
      draw()
    }
    const draw = () => {
      for (let i = 0; i < n; i++) {
        let d = (((i * 360) / n + s.a) % 360 + 540) % 360 - 180
        const near = Math.abs(d) < 68
        const c = cards[i]
        c.style.visibility = near ? 'visible' : 'hidden'
        if (!near) continue
        const t = (d * Math.PI) / 180
        // the middle of the wall is the farthest point, both ends come towards you
        const z = s.r * (1 - Math.cos(t)) * 0.62 - 90
        c.style.transform = `translate3d(${(s.r * Math.sin(t)).toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${(-d * 0.82).toFixed(2)}deg)`
        c.style.opacity = String(Math.min(1, (68 - Math.abs(d)) / 14))
      }
    }
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - s.last) / 1000 || 0)
      s.last = now
      if (!s.drag) {
        s.a -= (s.v + (reduce ? 0 : 3.2)) * dt
        s.v *= Math.exp(-dt * 2.4)
        draw()
      }
      s.raf = s.seen && !document.hidden && (!reduce || Math.abs(s.v) > 0.5 || s.drag) ? requestAnimationFrame(tick) : 0
    }
    const go = () => {
      if (!s.raf) {
        s.last = performance.now()
        s.raf = requestAnimationFrame(tick)
      }
    }
    const down = (e: PointerEvent) => {
      s.drag = true
      s.x = e.clientX
      s.v = 0
      go()
    }
    const move = (e: PointerEvent) => {
      if (!s.drag) return
      const dx = ((e.clientX - s.x) / s.r) * 57
      s.x = e.clientX
      s.a += dx
      s.v = s.v * 0.7 - dx * 60 * 0.3
      draw()
    }
    const up = () => (s.drag = false)
    measure()
    go()
    const io = new IntersectionObserver(([e]) => {
      s.seen = e.isIntersecting
      if (s.seen) go()
    })
    io.observe(el)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    document.addEventListener('visibilitychange', go)
    return () => {
      cancelAnimationFrame(s.raf)
      io.disconnect()
      ro.disconnect()
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      document.removeEventListener('visibilitychange', go)
    }
  }, [key, logo, wide, big, reduce])

  // enough pictures to close the ring, whatever the list has
  const list = pics.length ? Array.from({ length: Math.max(logo ? 26 : wide ? 16 : 24, pics.length) }, (_, i) => pics[i % pics.length]) : []
  return (
    <div className="adm-wall" ref={box}>
      <svg className="adm-wall-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="adm-w" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#23233a" />
            <stop offset=".5" stopColor="#0d0d15" />
            <stop offset="1" stopColor="#23233a" />
          </linearGradient>
        </defs>
        <path d="M0 0 Q50 19 100 0 V100 Q50 74 0 100Z" fill="url(#adm-w)" />
      </svg>
      <div className="adm-wall-ring" ref={ring} aria-hidden key={key}>
        {list.map((src, i) => (
          <div key={i} className={`adm-frame-pic ${logo ? 'is-logo' : ''}`}>
            <img src={src} alt="" draggable={false} decoding="async" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
          </div>
        ))}
      </div>
      {title !== undefined && (
        <>
          <div className="adm-wall-fade" />
          <div className="adm-title">
            <h1 key={title} aria-label={title} className={title.length > 16 ? 'is-long' : undefined}>
              {[...title].map((c, i) => (
                <span key={i} aria-hidden style={{ animation: reduce ? undefined : `adm-letter .7s cubic-bezier(.23,1,.32,1) ${i * 22}ms both` }}>
                  {c}
                </span>
              ))}
            </h1>
          </div>
        </>
      )}
    </div>
  )
}
