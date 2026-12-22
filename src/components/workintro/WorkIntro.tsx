import { useReducedMotion } from 'motion/react'
import { ChevronDown, Play, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import meta from './frames.json'
import './workintro.css'

/*
 * "Websites we built" scroll hero (founder 22 Dec).
 * 1. The presenter on the 3D WEBSITES letters says "Hi! These are the websites we built!" (a short clip with
 *    his voice, plays by itself when the stage is in view; sound only after the visitor has tapped the page once).
 * 2. Then the scroll drives him: every scroll position shows one frame (he stands up, walks behind the letters,
 *    sits on another letter and presents them). Frames are drawn on a canvas and blended, so it stays smooth.
 * 3. The last part of the scroll pushes the camera into the letters and fades, and the website cards come up.
 * Frames come from one Flow (Omni) clip, see ./frames.json (written by the build script). Phones get a 4:3 cut.
 */

const LINE = 'Hi! These are the websites we built!'
const COUNT: number = meta.count
const SCRUB_END = 0.8 // share of the pinned scroll that walks through the frames; the rest is the camera push

const ease = (x: number) => x * x * (3 - 2 * x)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const pad = (i: number) => String(i).padStart(3, '0')

/** load order: every 16th frame first, then 8th, 4th, 2nd, all, so the scrub works early and sharpens */
function loadOrder(n: number) {
  const seen = new Set<number>()
  const out: number[] = []
  for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!seen.has(i)) (seen.add(i), out.push(i))
  if (!seen.has(n - 1)) out.push(n - 1)
  return out
}

export function WorkIntro() {
  const reduce = !!useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 719px)').matches)
  const [hiDone, setHiDone] = useState(false) // the spoken intro finished (or the visitor scrolled on)
  const [hiOn, setHiOn] = useState(false) // the spoken clip is playing
  const [muted, setMuted] = useState(true)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 719px)')
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // start fetching frames only when the section is getting close
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '1600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const dir = phone ? 'm' : 'f'
  const frames = useRef<(HTMLImageElement | null)[]>([])

  useEffect(() => {
    if (!near || reduce) return
    let stop = false
    const list: (HTMLImageElement | null)[] = new Array(COUNT).fill(null)
    frames.current = list
    const order = loadOrder(COUNT)
    let k = 0
    const next = () => {
      if (stop || k >= order.length) return
      const i = order[k++]
      const img = new Image()
      img.decoding = 'async'
      img.src = `/intro/${dir}/${pad(i)}.webp`
      img
        .decode()
        .then(() => !stop && (list[i] = img))
        .catch(() => {})
        .finally(next)
    }
    for (let j = 0; j < 4; j++) next() // 4 downloads at a time
    return () => {
      stop = true
    }
  }, [near, reduce, dir])

  /** nearest loaded frame to i */
  const pick = (i: number) => {
    const list = frames.current
    for (let d = 0; d < COUNT; d++) {
      const a = list[i - d]
      if (a) return a
      const b = list[i + d]
      if (b) return b
    }
    return null
  }

  // the scroll loop: progress -> frame (eased towards the target) -> canvas; camera push at the end
  useEffect(() => {
    if (reduce) return
    const w = wrap.current
    const st = stage.current
    const cv = canvas.current
    if (!w || !st || !cv) return
    const ctx = cv.getContext('2d', { alpha: false })
    if (!ctx) return
    let raf = 0
    let shown = -1 // fractional frame index currently drawn
    let lastKey = ''
    let hiStopped = false

    const size = () => {
      const r = cv.getBoundingClientRect()
      // no point drawing sharper than the frames themselves (1152 px wide, 640 on phones)
      const frameW = dir === 'm' ? 640 : 1152
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, frameW / Math.max(1, r.width)))
      cv.width = Math.max(1, Math.round(r.width * dpr))
      cv.height = Math.max(1, Math.round(r.height * dpr))
      lastKey = ''
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(cv)

    const draw = (img: HTMLImageElement, alpha: number) => {
      // cover the canvas, like object-fit: cover
      const cw = cv.width
      const ch = cv.height
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight)
      const dw = img.naturalWidth * s
      const dh = img.naturalHeight * s
      ctx.globalAlpha = alpha
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
    }

    const tick = () => {
      raf = requestAnimationFrame(tick)
      const r = w.getBoundingClientRect()
      const vh = window.innerHeight
      const run = Math.max(1, r.height - vh)
      const p = clamp01(-r.top / run)
      const onScreen = r.top < vh && r.bottom > 0

      // the visitor scrolled on while he was still talking: let the scroll take over
      if (p > 0.02 && !hiStopped) {
        hiStopped = true
        const v = vid.current
        if (v && !v.paused) v.pause()
        setHiOn(false)
        setHiDone(true)
      }
      if (!onScreen) return

      const target = clamp01(p / SCRUB_END) * (COUNT - 1)
      shown = shown < 0 ? target : shown + (target - shown) * 0.22
      if (Math.abs(target - shown) < 0.01) shown = target

      const z = ease(clamp01((p - SCRUB_END) / (1 - SCRUB_END)))
      // a slow drift while walking, then the camera pushes into the letters and the room fades out
      const scale = 1.045 - 0.045 * ease(clamp01(p / SCRUB_END)) + z * 1.35
      st.style.setProperty('--wi-scale', scale.toFixed(4))
      st.style.setProperty('--wi-fade', (1 - z).toFixed(3))
      const top = p < 0.04 ? '1' : '0'
      if (st.dataset.top !== top) st.dataset.top = top

      const a = Math.floor(shown)
      const f = shown - a
      const key = `${a}|${f.toFixed(2)}|${cv.width}`
      if (key === lastKey) return
      const A = pick(a)
      if (!A) return
      lastKey = key
      draw(A, 1)
      if (st.dataset.drawn !== '1') st.dataset.drawn = '1'
      const B = f > 0.02 ? frames.current[a + 1] : null
      if (B) draw(B, f)
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [reduce, dir])

  const playHi = (wantSound: boolean) => {
    const v = vid.current
    if (!v) return
    v.currentTime = 0
    v.muted = !wantSound
    setHiDone(false)
    setHiOn(true)
    v.play()
      .then(() => setMuted(v.muted))
      .catch(() => {
        v.muted = true
        setMuted(true)
        v.play().catch(() => setHiOn(false))
      })
  }

  // first time the stage is well in view and still at the top of its run: he says hi
  useEffect(() => {
    const el = stage.current
    if (!el || reduce) return
    let first = true
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || !first) return
        const r = wrap.current?.getBoundingClientRect()
        first = false
        if (r && r.top < -40) return setHiDone(true) // arrived from below / mid-way: the scroll already drives him
        const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false
        playHi(active)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, phone])

  const hiSrc = phone ? '/intro/hi-m.mp4' : '/intro/hi.mp4'
  const poster = phone ? '/intro/poster-m.webp' : '/intro/poster.webp'

  if (reduce) {
    return (
      <div className="wi-static" data-testid="work-intro">
        <video ref={vid} className="wi-static-video" src={hiSrc} poster={poster} playsInline preload="none" aria-label={LINE} onEnded={() => setHiOn(false)} />
        <span className="sr-only">{LINE}</span>
        {!hiOn && (
          <button type="button" className="wi-btn wi-static-btn" onClick={() => playHi(true)} data-testid="intro-replay">
            <Play size={15} /> <span>Play</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div ref={wrap} className="wi-pin" data-testid="work-intro">
      <div ref={stage} className="wi-stage">
        <div className="wi-frame">
          <canvas ref={canvas} className="wi-canvas" aria-hidden />
          <video
            key={hiSrc}
            ref={vid}
            className={`wi-hi ${hiDone ? 'is-gone' : ''}`}
            src={hiSrc}
            poster={poster}
            playsInline
            muted
            preload="auto"
            aria-label={LINE}
            onEnded={() => {
              setHiOn(false)
              setHiDone(true)
            }}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />
        </div>
        <span className="sr-only">{LINE}</span>
        <div className="wi-ctrls">
          {hiOn && muted ? (
            <button type="button" className="wi-btn wi-btn--hint" onClick={() => playHi(true)} data-testid="intro-sound">
              <Volume2 size={15} /> <span>Tap for sound</span>
            </button>
          ) : hiDone ? (
            <span className="wi-scroll" data-testid="intro-scroll" aria-hidden>
              <span>Scroll</span> <ChevronDown size={15} />
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
