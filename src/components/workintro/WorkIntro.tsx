import { useReducedMotion } from 'motion/react'
import { ChevronDown, Play, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import meta from './frames.json'
const V = (meta as { v?: number }).v ?? 1
import './workintro.css'

/*
 * "Websites we built" scroll hero (founder 22 Dec).
 * Only the presenter, his laptop and the WEBSITES / we built letters, on the page's own background
 * (founder: no room, no floor, no icons). Every frame is a transparent webp cut out of one Flow (Omni) clip.
 * 1. "Hi! These are the websites we built!": 15 fps frames + the voice (hi.m4a), plays by itself when the
 *    stage is in view. No Play/Tap button (founder). Voice: see the unlock note below.
 * 2. Then the scroll drives him: one frame per scroll position (he stands up, walks behind the letters,
 *    sits on the W and presents them). Frames are cross-faded on a canvas, so it stays smooth.
 * 3. The last part of the scroll pushes the camera into the letters and fades, and the website cards come up.
 * Frames are cropped to the box the figure ever uses; counts + aspect in ./frames.json (matte + post scripts).
 */

const LINE = 'Hi! These are the websites we built!'
const COUNT: number = meta.count
const HI_COUNT: number = meta.hiCount
const HI_FPS: number = meta.hiFps
const HI_END: number = meta.hiEnd
const SCRUB_END = 0.8
// founder: after his line he rests on this frame (eyes open, smiling at the camera), not the last one (eyes closed)
const REST = Math.min(HI_COUNT - 1, 62) // share of the pinned scroll that walks through the frames; the rest is the camera push

const ease = (x: number) => x * x * (3 - 2 * x)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const pad = (i: number) => String(i).padStart(3, '0')

/** load order: every 16th frame first, then 8th, 4th, 2nd, all, so the scrub works early and sharpens */
function loadOrder(n: number) {
  const seen = new Set<number>()
  const out: number[] = []
  for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!seen.has(i)) (seen.add(i), out.push(i))
  return out
}

type Frames = (HTMLImageElement | null)[]

/** fetch a frame set, 4 at a time, in the given order; fills `list` as frames decode */
function loadSet(dir: string, order: number[], list: Frames, stop: { v: boolean }) {
  let k = 0
  const next = () => {
    if (stop.v || k >= order.length) return
    const i = order[k++]
    const img = new Image()
    img.decoding = 'async'
    img.src = `/intro/${dir}/${pad(i)}.webp?v=${V}` // new frames = new URL, so no browser keeps showing old ones
    img
      .decode()
      .then(() => !stop.v && (list[i] = img))
      .catch(() => {})
      .finally(next)
  }
  for (let j = 0; j < 4; j++) next()
}

export function WorkIntro() {
  const reduce = !!useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 719px)').matches)
  const [hiOn, setHiOn] = useState(false) // he is saying hi right now
  const [hiDone, setHiDone] = useState(false)
  const hiDoneRef = useRef(false)
  useEffect(() => {
    hiDoneRef.current = hiDone
  }, [hiDone])
  const [near, setNear] = useState(false)
  const hi = useRef({ on: false, t0: 0, sound: false }) // the loop reads this, no re-render needed

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 719px)')
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // fetch the frames early so the hi can start the moment the section comes in (founder): a few seconds after the
  // page has loaded (the hero gets the network first), or sooner when the visitor is already getting close
  useEffect(() => {
    const el = wrap.current ?? stage.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '300% 0px' })
    io.observe(el)
    let t = 0
    const soon = () => (t = window.setTimeout(() => setNear(true), 2500))
    if (document.readyState === 'complete') soon()
    else window.addEventListener('load', soon, { once: true })
    return () => {
      io.disconnect()
      window.clearTimeout(t)
      window.removeEventListener('load', soon)
    }
  }, [reduce])

  const hiDir = phone ? 'hi-m' : 'hi'
  const dir = phone ? 'm' : 'f'
  const hiFrames = useRef<Frames>([])
  const frames = useRef<Frames>([])

  useEffect(() => {
    if (!near) return
    const stop = { v: false }
    hiFrames.current = new Array(HI_COUNT).fill(null)
    frames.current = new Array(COUNT).fill(null)
    // the hi frames in order first (they play right away), then the scroll frames coarse-to-fine
    loadSet(hiDir, Array.from({ length: HI_COUNT }, (_, i) => i), hiFrames.current, stop)
    if (!reduce) loadSet(dir, loadOrder(COUNT), frames.current, stop)
    return () => {
      stop.v = true
    }
  }, [near, reduce, dir, hiDir])

  // The voice matters (founder: "audio mukhyam", no Play/Tap button). Browsers refuse sound until the visitor's
  // first tap/click/key on the page, so that first gesture, wherever it happens, is used:
  //  - he is talking silently right now, or finished silently and the stage is still at its start -> he says hi again, with his voice
  //  - otherwise the audio is "unlocked" (iPhone Safari needs one play() inside a real tap), so when he talks later the voice comes too.
  const unlocked = useRef(false)
  const heard = useRef(false)
  const afterHi = useRef(false)
  const [voiced, setVoiced] = useState(false) // his voice has really been heard: the tap hint goes away
  useEffect(() => {
    const unlock = (ev: Event) => {
      const a = audio.current
      if (!a) return
      // a tap/click on a link or button does its own job; anywhere else counts as "I want to hear him"
      const t = ev.target as Element | null
      const onControl = !!t?.closest?.('a, button, input, select, textarea, [role="button"]')
      const r = wrap.current?.getBoundingClientRect()
      const vh = window.innerHeight
      // the stage is on screen and still at the start of its run (past 2% the scroll drives him and would stop the hi at once)
      const atStart = !!r && r.top < vh * 0.5 && r.top > -Math.max(1, r.height - vh) * 0.02
      const onHim = !!t && !!stage.current?.contains(t)
      const silent = hi.current.on && !hi.current.sound
      if (atStart && !onControl && (silent || !heard.current || (onHim && !hi.current.on))) {
        unlocked.current = true
        return startHi(true)
      }
      if (unlocked.current || hi.current.on) return
      unlocked.current = true
      a.muted = true
      a.play()
        .then(() => {
          // the hi may have started while this silent unlock play was still starting: leave his voice alone
          if (hi.current.on) return
          a.pause()
          a.currentTime = 0
          a.muted = false
        })
        .catch(() => {
          a.muted = false
          unlocked.current = false
        })
    }
    const opts = { capture: true, passive: true } as const
    window.addEventListener('pointerup', unlock, opts)
    window.addEventListener('touchend', unlock, opts)
    window.addEventListener('keydown', unlock, opts)
    return () => {
      window.removeEventListener('pointerup', unlock, opts)
      window.removeEventListener('touchend', unlock, opts)
      window.removeEventListener('keydown', unlock, opts)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startHi = (wantSound: boolean) => {
    const a = audio.current
    hi.current = { on: true, t0: performance.now(), sound: false }
    setHiOn(true)
    setHiDone(false)
    if (!a || !wantSound) return
    a.currentTime = 0
    a.muted = false
    a.play()
      .then(() => {
        hi.current = { on: true, t0: performance.now(), sound: true }
        heard.current = true
        setVoiced(true)
      })
      .catch(() => {}) // voice refused by the browser: he still talks, silently
  }
  const endHi = () => {
    if (!hi.current.on) return
    afterHi.current = true
    hi.current.on = false
    audio.current?.pause()
    setHiOn(false)
    setHiDone(true)
  }

  // the draw loop: hi clock or scroll progress -> frame -> canvas; camera push at the end
  useEffect(() => {
    const st = stage.current
    const cv = canvas.current
    if (!st || !cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let raf = 0
    // fractional scroll frame currently drawn; right after his hi it starts at frame 0, so if the visitor scrolled during
    // the hi he walks smoothly up to where the scroll is instead of jumping there
    let shown = afterHi.current ? 0 : -1
    afterHi.current = false
    let lastKey = ''

    const size = () => {
      const r = cv.getBoundingClientRect()
      // no more canvas pixels than the frames have (phones: 600 px frames): sharper is impossible, and every paint gets cheaper
      const fw = phone ? (meta as { wm?: number }).wm ?? 600 : (meta as { w?: number }).w ?? 937
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, fw / Math.max(1, r.width)))
      cv.width = Math.max(1, Math.round(r.width * dpr))
      cv.height = Math.max(1, Math.round(r.height * dpr))
      lastKey = ''
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(cv)

    const draw = (img: HTMLImageElement, alpha: number) => {
      // contain: the whole frame is always visible (his head never cut)
      const cw = cv.width
      const ch = cv.height
      const s = Math.min(cw / img.naturalWidth, ch / img.naturalHeight)
      const dw = img.naturalWidth * s
      const dh = img.naturalHeight * s
      ctx.globalAlpha = alpha
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
    }
    const nearest = (list: Frames, i: number) => {
      for (let d = 0; d < list.length; d++) {
        const a = list[i - d]
        if (a) return a
        const b = list[i + d]
        if (b) return b
      }
      return null
    }
    const paint = (key: string, A: HTMLImageElement | null, B: HTMLImageElement | null, f: number) => {
      if (!A || key === lastKey) return
      lastKey = key
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, cv.width, cv.height)
      if (B && f > 0.02) {
        // true cross-fade of two transparent frames: A*(1-f) + B*f
        ctx.globalCompositeOperation = 'lighter'
        draw(A, 1 - f)
        draw(B, f)
        ctx.globalCompositeOperation = 'source-over'
      } else draw(A, 1)
      ctx.globalAlpha = 1
      if (st.dataset.drawn !== '1') st.dataset.drawn = '1'
    }
    const hiFrame = () => {
      const au = audio.current
      // his voice was stopped from outside (tab muted, OS, another player): keep talking on the clock, and the next tap brings the voice back
      if (hi.current.sound && au && au.paused && !au.ended && au.currentTime < HI_END - 0.15)
        hi.current = { on: true, t0: performance.now() - au.currentTime * 1000, sound: false }
      const t = hi.current.sound && au ? au.currentTime : (performance.now() - hi.current.t0) / 1000
      // blend between neighbouring frames so his talk plays as smooth as a normal video (frames are 15 fps)
      const x = Math.min(REST, t * HI_FPS)
      const i = Math.floor(x)
      const B = i < REST ? hiFrames.current[i + 1] : null
      const f = B ? Math.round((x - i) * 4) / 4 : 0
      if (f >= 1) paint(`h${i + 1}|0|${cv.width}`, B, null, 0)
      else paint(`h${i}|${f}|${cv.width}`, nearest(hiFrames.current, i), f > 0 ? B : null, f)
      if (t >= HI_END) endHi()
    }

    const tick = () => {
      raf = requestAnimationFrame(tick)
      const w = wrap.current
      if (!w) {
        // reduced motion: a still of the first frame; the hi plays only on Play
        if (hi.current.on) hiFrame()
        else paint(`h0|${cv.width}`, hiFrames.current[0], null, 0)
        return
      }
      const r = w.getBoundingClientRect()
      const vh = window.innerHeight
      const run = Math.max(1, r.height - vh)
      // founder: while he says his line the scroll does not move him; the walk starts only after the line is done
      const p = hi.current.on ? 0 : clamp01(-r.top / run)
      if (!(r.top < vh && r.bottom > 0)) return

      const z = ease(clamp01((p - SCRUB_END) / (1 - SCRUB_END)))
      const scale = 1.03 - 0.03 * ease(clamp01(p / SCRUB_END)) + z * 1.35
      st.style.setProperty('--wi-scale', scale.toFixed(4))
      st.style.setProperty('--wi-fade', (1 - z).toFixed(3))
      const top = p < 0.04 ? '1' : '0'
      if (st.dataset.top !== top) st.dataset.top = top
      const hs = hi.current.on ? 'on' : 'off' // read by the tests
      if (st.dataset.hi !== hs) st.dataset.hi = hs

      if (hi.current.on) return hiFrame()
      if (!hiDone && p <= 0.02) {
        // before he talks: his first frame
        paint(`h0|${cv.width}`, hiFrames.current[0], null, 0)
        return
      }
      const target = clamp01(p / SCRUB_END) * (COUNT - 1)
      shown = shown < 0 ? target : shown + (target - shown) * 0.22
      if (Math.abs(target - shown) < 0.01) shown = target
      const a = Math.floor(shown)
      const f = Math.round((shown - a) * 6) / 6 // 6 blend steps between frames: smooth, and far fewer redraws
      const rest = hiFrames.current[REST] ?? hiFrames.current[HI_COUNT - 1]
      if (a === 0 && rest) {
        // at the start of the run he rests on the eyes-open frame, then blends smoothly into the walk
        const B1 = frames.current[1]
        const g = Math.round(shown * 6) / 6
        return paint(`r|${g.toFixed(2)}|${cv.width}`, rest, B1 ?? null, B1 ? g : 0)
      }
      const A = nearest(frames.current, a) ?? rest
      if (f >= 1) paint(`${a + 1}|0|${cv.width}`, frames.current[a + 1] ?? A, null, 0)
      else paint(`${a}|${f.toFixed(2)}|${cv.width}`, A, frames.current[a + 1] ?? null, f)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, phone, hiDone])

  // first time the stage is well in view and at the top of its run: he says hi
  useEffect(() => {
    const el = stage.current
    if (!el || reduce) return
    let first = true
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || !first) return
        first = false
        const r = wrap.current?.getBoundingClientRect()
        if (r && r.top < -40) return setHiDone(true) // arrived from below / mid-way: the scroll already drives him
        const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false
        startHi(active || unlocked.current)
      },
      { threshold: 0.35 }, // founder: the hi starts the moment the section comes in
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, phone])

  const voice = <audio ref={audio} src="/intro/hi.m4a" preload="auto" onEnded={endHi} />

  if (reduce) {
    return (
      <div ref={stage} className="wi-static" data-testid="work-intro">
        <canvas ref={canvas} className="wi-canvas" role="img" aria-label={LINE} />
        {voice}
        <span className="sr-only">{LINE}</span>
        {!hiOn && (
          <button type="button" className="wi-btn wi-static-btn" onClick={() => startHi(true)} data-testid="intro-replay">
            <Play size={15} /> <span>Play</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div ref={wrap} className="wi-pin" data-testid="work-intro">
      <div ref={stage} className="wi-stage" style={{ ['--wi-aspect' as string]: meta.aspect }}>
        <div className="wi-frame">
          <canvas ref={canvas} className="wi-canvas" role="img" aria-label={LINE} />
          {/* founder: browsers never allow sound before a tap, so a small hint on him says so until his voice is heard */}
          {!voiced && (hiOn || hiDone) ? (
            <div className="wi-art">
              <button type="button" className="wi-tap" onClick={() => startHi(true)} data-testid="intro-tap">
                <Volume2 size={15} aria-hidden />
                <span>Tap to hear</span>
              </button>
            </div>
          ) : null}
        </div>
        {voice}
        <span className="sr-only">{LINE}</span>
        <div className="wi-ctrls">
          {hiDone ? (
            <span className="wi-scroll" data-testid="intro-scroll" aria-hidden>
              <span>Scroll</span> <ChevronDown size={15} />
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
