import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLang } from '../../i18n/lang'
import { CARD_H, END, SLOTS, cardTransform, clamp01, mod, project, reelIndex, reelPose, revealEase, sceneAt, type Scene } from './pose'
import { reelAt, type Reel } from './reels'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/jetbrains-mono'
import './reelring.css'

const FORM_MS = 2600
const OPEN_MS = 1900
const DRIFT = 5 // deg/s
const OPEN_TURN = 28 // deg added while the ring opens, same direction as the drift
const PLAY_DEG = 78
const MAX_WAIT = 3800 // iOS often won't preload video data; never hold the opening longer than this

/** The loader plays once per page load (a reload replays it; moving around inside the site does not). */
let playedThisLoad = false

export function shouldPlayRing(reduce: boolean) {
  if (typeof window === 'undefined' || reduce) return false
  const force = new URLSearchParams(window.location.search).has('loader')
  if (force) return true
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return false
  return !playedThisLoad
}

type Phase = 'loading' | 'opening' | 'done'

interface Props {
  /** play the loader + opening; false = the wall is simply there */
  intro: boolean
  reduce: boolean
}

export function ReelRingHero({ intro, reduce }: Props) {
  const { t } = useLang()
  const navigate = useNavigate()
  const [phase, setPhase] = useState<Phase>(intro ? 'loading' : 'done')
  const [loaderOn, setLoaderOn] = useState(intro)
  const [pct, setPct] = useState(0)

  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const imgRefs = useRef<(HTMLImageElement | null)[]>([])
  const reflRefs = useRef<(HTMLSpanElement | null)[]>([])
  const vidRefs = useRef<(HTMLVideoElement | null)[]>([])
  const brandRef = useRef<HTMLSpanElement>(null)
  const markRef = useRef<HTMLSpanElement>(null)
  const skipRef = useRef<() => void>(() => {})

  // all animated state lives here (one rAF loop, no React renders per frame)
  const st = useRef({
    formation: intro ? 0 : 1,
    expansion: intro ? 0 : 1,
    spin: 0,
    target: 0,
    vel: 0,
    drag: null as null | { x: number; t: number; moved: number; lastX: number; lastT: number },
    ready: !intro,
    t0: 0,
    t1: 0,
    phase: (intro ? 'loading' : 'done') as Phase,
    w: 0,
    h: 0,
    visible: true,
    idx: Array.from({ length: SLOTS }, (_, k) => k),
    cache: Array.from({ length: SLOTS }, () => ({ tf: '', op: '', vis: '' })),
    playing: new Set<number>(),
    persp: '',
    dust: [] as { a: number; r: number; y: number; s: number; v: number; c: string; tw: number }[],
  })

  if (intro) playedThisLoad = true

  /* ---------------------------------------------------------------- size */
  useLayoutEffect(() => {
    // index.html covers /ads with a blank page until this hero mounts (no header flash before the loader)
    document.documentElement.classList.remove('rr-pre')
    const el = stageRef.current
    if (!el) return
    const set = () => {
      st.current.w = el.clientWidth
      st.current.h = el.clientHeight
      const c = canvasRef.current
      if (c) {
        const dpr = Math.min(1.25, window.devicePixelRatio || 1)
        c.width = Math.round(el.clientWidth * dpr)
        c.height = Math.round(el.clientHeight * dpr)
      }
    }
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    // watch the frame, not the stage: WebKit reports a clip-path'd target as never intersecting
    const io = new IntersectionObserver(([e]) => (st.current.visible = e.isIntersecting))
    if (frameRef.current) io.observe(frameRef.current)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  /* ---------------------------------------------------------------- dust (seeded, stable) */
  useEffect(() => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const cols = ['255,255,255', '170,190,255', '255,214,150', '200,160,255']
    st.current.dust = Array.from({ length: 90 }, () => ({
      a: rnd() * 360,
      r: 0.25 + rnd() * 0.7,
      y: -1.3 + rnd() * 2.2,
      s: 0.6 + rnd() * 1.6,
      v: 0.02 + rnd() * 0.05,
      c: cols[Math.floor(rnd() * cols.length)],
      tw: rnd() * Math.PI * 2,
    }))
  }, [])

  /* ---------------------------------------------------------------- loader: real asset progress */
  useEffect(() => {
    if (!intro) return
    const s = st.current
    // the reels that face the camera when the wall opens get their video preloaded
    const endSpin = (DRIFT * (FORM_MS + OPEN_MS)) / 1000 + OPEN_TURN
    const front: number[] = []
    for (let k = 0; k < SLOTS; k++) {
      const a = mod(180 + (k * 360) / SLOTS + endSpin + 180, 360) - 180
      if (Math.abs(a) < 50) front.push(k)
    }
    const posters = Array.from(new Set(Array.from({ length: SLOTS }, (_, k) => reelAt(k).poster)))
    const total = posters.length + front.length
    let done = 0
    let shown = 0
    const tick = () => {
      done++
      const p = Math.floor((100 * done) / total)
      if (p > shown) {
        shown = p
        setPct(p)
      }
      if (done >= total) s.ready = true
    }
    posters.forEach((src) => {
      const im = new Image()
      im.src = src
      im.decode().then(tick, tick)
    })
    front.forEach((k) => {
      const v = vidRefs.current[k]
      if (!v) return tick()
      let counted = false
      const ok = () => {
        if (counted) return
        counted = true
        v.removeEventListener('loadeddata', ok)
        v.removeEventListener('loadedmetadata', ok)
        v.removeEventListener('error', ok)
        tick()
      }
      if (v.readyState >= 2) return tick()
      v.addEventListener('loadeddata', ok)
      v.addEventListener('loadedmetadata', ok)
      v.addEventListener('error', ok)
      v.preload = 'auto'
      v.load()
    })
    const fallback = window.setTimeout(() => {
      s.ready = true
      setPct(100)
    }, MAX_WAIT)
    return () => window.clearTimeout(fallback)
  }, [intro])

  /* ---------------------------------------------------------------- entrance: lock scroll, escapes */
  useEffect(() => {
    if (!loaderOn) return
    window.scrollTo(0, 0)
    const root = document.documentElement
    root.classList.add('rr-locked')
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') skipRef.current()
    }
    window.addEventListener('keydown', key)
    return () => {
      root.classList.remove('rr-locked')
      window.removeEventListener('keydown', key)
    }
  }, [loaderOn])

  const finishFly = () => {
    if (markRef.current) markRef.current.style.opacity = '1'
    setLoaderOn(false)
  }

  /** start the opening: loader fades, brand word flies into the frame's wordmark */
  const startOpening = () => {
    const s = st.current
    s.phase = 'opening'
    s.t1 = performance.now()
    setPhase('opening')
    const b = brandRef.current
    const m = markRef.current
    if (b && m) {
      const br = b.getBoundingClientRect()
      const mr = m.getBoundingClientRect()
      const sc = mr.height / br.height
      b.style.transition = `transform 950ms cubic-bezier(.5,0,.15,1)`
      b.style.color = getComputedStyle(m).color
      b.style.transform = `translate(${mr.left - br.left}px, ${mr.top - br.top}px) scale(${sc})`
    }
    window.setTimeout(finishFly, 1000)
  }

  skipRef.current = () => {
    const s = st.current
    if (s.phase === 'done') return
    s.formation = 1
    s.expansion = 1
    s.ready = true
    s.phase = 'done'
    setPhase('done')
    finishFly()
  }

  /* ---------------------------------------------------------------- the one rAF loop */
  useEffect(() => {
    const s = st.current
    let raf = 0
    let last = performance.now()
    s.t0 = last
    const portraitEnd: Scene = { ...END, radius: 1550, scale: 2.1 }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!s.visible || document.hidden) return

      // timelines
      if (s.phase === 'loading') {
        s.formation = clamp01((now - s.t0) / FORM_MS)
        if (s.formation >= 1 && s.ready) startOpening()
      }
      if (s.phase === 'opening') {
        s.expansion = clamp01((now - s.t1) / OPEN_MS)
        if (s.expansion >= 1) {
          s.phase = 'done'
          setPhase('done')
        }
      }

      // spin: auto drift + drag momentum, eased follow
      if (!reduce) s.target += DRIFT * dt
      if (!s.drag) {
        s.target += s.vel * dt
        s.vel *= Math.exp(-dt * 3.2)
      }
      s.spin += (s.target - s.spin) * (1 - Math.exp(-dt * 9))

      const { w, h } = s
      if (!w || !h) return
      // phones and desktops get their own framing: the loader ring must fit the width, the wall fills the height
      const portrait = w < h * 0.9
      const kStart = Math.min(h / 720, w / (portrait ? 1200 : 1150))
      const kEnd = portrait ? Math.max(0.5, Math.min(1.5, h / 760)) : Math.max(0.5, Math.min(1.3, h / 720))
      const kk = kStart + (kEnd - kStart) * revealEase(s.expansion)
      const base = sceneAt(s.expansion, 1, portrait ? portraitEnd : END)
      const scene: Scene = { ...base, radius: base.radius * kk, persp: base.persp * kk, scale: base.scale * kk }
      const spin = s.spin + OPEN_TURN * revealEase(s.expansion)

      // perspective lives on an inner layer: Safari drops 3D under the stage's clip/mask
      const stage = sceneRef.current
      const p = `${scene.persp.toFixed(1)}px`
      if (stage && p !== s.persp) {
        stage.style.perspective = p
        s.persp = p
      }

      // cards
      const want: { k: number; a: number }[] = []
      for (let i = 0; i < SLOTS; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        const pose = reelPose(i, spin, s.formation, scene)
        const hidden = pose.behindCamera || pose.appear <= 0.001
        const c = s.cache[i]
        const vis = hidden ? 'hidden' : 'visible'
        if (vis !== c.vis) {
          el.style.visibility = vis
          c.vis = vis
        }
        if (!hidden) {
          const tf = cardTransform(pose, scene)
          if (tf !== c.tf) {
            el.style.transform = tf
            c.tf = tf
          }
          const op = pose.appear.toFixed(3)
          if (op !== c.op) {
            el.style.opacity = op
            c.op = op
          }
        }
        // recycle content when the slot passes the front
        const idx = reelIndex(i, spin)
        if (idx !== s.idx[i]) {
          s.idx[i] = idx
          const r = reelAt(idx)
          const im = imgRefs.current[i]
          const v = vidRefs.current[i]
          if (im) im.src = r.poster
          const rf = reflRefs.current[i]
          if (rf) rf.style.backgroundImage = `url(${r.poster})`
          el.setAttribute('aria-label', `${r.label} ${t('rr.card')}`)
          el.dataset.label = r.label
          el.setAttribute('href', r.to)
          if (v) {
            v.pause()
            v.classList.remove('is-on')
            v.src = r.src
            s.playing.delete(i)
          }
        }
        if (!hidden && s.expansion > 0.6 && Math.abs(pose.angle) < PLAY_DEG) want.push({ k: i, a: Math.abs(pose.angle) })
      }

      // video: only the cards facing the camera play
      if (!reduce) {
        const max = w < 640 ? 3 : 6
        want.sort((a, b) => a.a - b.a)
        const on = new Set(want.slice(0, max).map((x) => x.k))
        for (let i = 0; i < SLOTS; i++) {
          const v = vidRefs.current[i]
          if (!v) continue
          if (on.has(i) && !s.playing.has(i)) {
            s.playing.add(i)
            if (!v.src) v.src = reelAt(s.idx[i]).src
            v.play().catch(() => s.playing.delete(i))
          } else if (!on.has(i) && s.playing.has(i)) {
            s.playing.delete(i)
            v.pause()
            v.classList.remove('is-on')
          }
        }
      }

      drawWorld(canvasRef.current, scene, spin, now, s.expansion, s.dust, portrait, document.documentElement.classList.contains('dark'))
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------------------------------------------------------- drag / swipe / horizontal wheel */
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const s = st.current
    const degPerPx = () => 90 / Math.max(320, s.w)
    const down = (e: PointerEvent) => {
      if (s.phase !== 'done' || e.button !== 0) return
      s.drag = { x: e.clientX, t: performance.now(), moved: 0, lastX: e.clientX, lastT: performance.now() }
      s.vel = 0
    }
    const move = (e: PointerEvent) => {
      const d = s.drag
      if (!d) return
      const now = performance.now()
      const dx = e.clientX - d.lastX
      d.moved += Math.abs(dx)
      if (d.moved > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
      s.target -= dx * degPerPx()
      const dtt = Math.max(1, now - d.lastT) / 1000
      s.vel = (-dx * degPerPx()) / dtt
      d.lastX = e.clientX
      d.lastT = now
    }
    const up = () => {
      const d = s.drag
      if (!d) return
      if (performance.now() - d.lastT > 80) s.vel = 0
      s.vel = Math.max(-400, Math.min(400, s.vel))
      el.dataset.dragged = d.moved > 6 ? '1' : ''
      s.drag = null
    }
    const wheel = (e: WheelEvent) => {
      if (s.phase !== 'done') return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault()
        s.target += e.deltaX * 0.06
      }
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
    }
  }, [])

  // the card's href follows the reel it shows right now (slots recycle), so read it at tap time
  const onCardClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (stageRef.current?.dataset.dragged === '1') {
      stageRef.current.dataset.dragged = ''
      return
    }
    navigate(e.currentTarget.getAttribute('href') || '/ads/videos')
  }

  const entering = phase !== 'done' || loaderOn

  return (
    <section className="rr-hero" aria-label={t('ads.title')} data-testid="ads-hero">
      <div ref={frameRef} className="rr-frame">
        {/* the 3D stage: world + ring */}
        <div
          ref={stageRef}
          className={`rr-stage ${entering ? 'is-entering' : ''} ${phase === 'loading' ? 'is-loading' : 'is-open'}`}
        >
          <div className="rr-world" aria-hidden>
            <div className="rr-aurora rr-a1" />
            <div className="rr-aurora rr-a2" />
            <div className="rr-aurora rr-a3" />
            <div className="rr-horizon" />
          </div>
          <canvas ref={canvasRef} className="rr-canvas" aria-hidden />
          <div ref={sceneRef} className="rr-scene">
          {Array.from({ length: SLOTS }, (_, i) => {
            const r: Reel = reelAt(i)
            return (
              <a
                key={i}
                href={r.to}
                ref={(el) => (cardRefs.current[i] = el)}
                className="rr-card"
                aria-label={`${r.label} ${t('rr.card')}`}
                data-label={r.label}
                draggable={false}
                onClick={onCardClick}
                tabIndex={phase === 'done' ? 0 : -1}
              >
                <img ref={(el) => (imgRefs.current[i] = el)} src={r.poster} alt="" draggable={false} decoding="async" />
                <video
                  ref={(el) => (vidRefs.current[i] = el)}
                  src={r.src}
                  muted
                  loop
                  playsInline
                  preload="none"
                  aria-hidden
                  onPlaying={(e) => e.currentTarget.classList.add('is-on')}
                />
                <span className="rr-shine" aria-hidden />
                {/* floor reflection (a flipped cover; -webkit-box-reflect breaks Safari's 3D) */}
                <span ref={(el) => (reflRefs.current[i] = el)} className="rr-refl" style={{ backgroundImage: `url(${r.poster})` }} aria-hidden />
              </a>
            )
          })}
          </div>
          <div className="rr-haze" aria-hidden />
          <p className={`rr-hint ${phase === 'done' ? 'is-in' : ''}`} aria-hidden>
            {t('rr.drag')}
          </p>
        </div>

      </div>

      {/* loader page: white, brand word, rolling counter (same 3D scene shows through on top) */}
      {loaderOn && (
        <div className={`rr-loader ${phase !== 'loading' ? 'is-out' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t('rr.loading')}>
          <span ref={brandRef} className="rr-brand">
            DTS Ads.
          </span>
          <div className="rr-count">
            <Scramble text={t('rr.loading').toUpperCase()} />
            <Digits value={pct} />
          </div>
          <button type="button" className="rr-skip" onClick={() => skipRef.current()}>
            {t('rr.skip')}
          </button>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ world: 3D floor grid + floating dust */

const LIGHT_DUST = ['70,90,230', '140,80,220', '225,140,30', '60,60,110']

function drawWorld(
  c: HTMLCanvasElement | null,
  s: Scene,
  spin: number,
  now: number,
  expansion: number,
  dust: { a: number; r: number; y: number; s: number; v: number; c: string; tw: number }[],
  portrait: boolean,
  dark: boolean,
) {
  if (!c) return
  const g = c.getContext('2d')
  if (!g) return
  const W = c.width
  const H = c.height
  g.clearRect(0, 0, W, H)
  const vis = clamp01(expansion * 1.6)
  if (vis <= 0) return
  const dpr = W / Math.max(1, c.clientWidth)
  const cx = c.clientWidth / 2
  const cy = c.clientHeight / 2
  const R = s.radius
  const floorY = (CARD_H / 2) * s.scale * 1.04
  const near = s.persp * 0.92
  g.save()
  g.scale(dpr, dpr)
  g.lineWidth = 1
  // concentric rings on the floor
  const rings = [0.35, 0.55, 0.75, 0.92, 1.1, 1.35, 1.7, 2.2]
  for (const f of rings) {
    g.beginPath()
    let pen = false
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2
      const x = -Math.sin(a) * R * f
      const z = -Math.cos(a) * R * f
      const p = project(x, floorY, z, s, cx, cy)
      if (!p || p.z > near) {
        pen = false
        continue
      }
      if (pen) g.lineTo(p.x, p.y)
      else g.moveTo(p.x, p.y)
      pen = true
    }
    g.strokeStyle = `rgba(${dark ? '150,170,255' : '70,80,200'},${((dark ? 0.34 : 0.26) * vis * (f < 1 ? 1 : 0.7)).toFixed(3)})`
    g.stroke()
  }
  // radial spokes turn with the ring
  for (let d = 0; d < 360; d += 15) {
    const a = ((d + spin) * Math.PI) / 180
    g.beginPath()
    let pen = false
    for (let j = 0; j <= 24; j++) {
      const rr = R * (0.15 + (j / 24) * 2.1)
      const p = project(-Math.sin(a) * rr, floorY, -Math.cos(a) * rr, s, cx, cy)
      if (!p || p.z > near) {
        pen = false
        continue
      }
      if (pen) g.lineTo(p.x, p.y)
      else g.moveTo(p.x, p.y)
      pen = true
    }
    g.strokeStyle = `rgba(${dark ? '150,170,255' : '70,80,200'},${((dark ? 0.2 : 0.15) * vis).toFixed(3)})`
    g.stroke()
  }
  // floating dust inside the cylinder, drifting up, turning slower than the ring
  const ch = (CARD_H / 2) * s.scale
  const tsec = now / 1000
  for (let n = 0; n < (portrait ? 50 : dust.length); n++) {
    const d = dust[n]
    const a = ((d.a + spin * 0.55) * Math.PI) / 180
    const yy = ((((d.y - tsec * d.v) % 2.4) + 2.4) % 2.4) - 1.3
    const p = project(-Math.sin(a) * R * d.r, yy * ch, -Math.cos(a) * R * d.r, s, cx, cy)
    if (!p || p.z > near) continue
    const tw = 0.55 + 0.45 * Math.sin(tsec * 1.7 + d.tw)
    const rad = Math.min(6, d.s * p.f * 1.4)
    g.fillStyle = `rgba(${dark ? d.c : LIGHT_DUST[n % LIGHT_DUST.length]},${((dark ? 0.85 : 0.6) * tw * vis).toFixed(3)})`
    g.beginPath()
    g.arc(p.x, p.y, Math.max(0.5, rad), 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

/* ------------------------------------------------------------------ small parts */

/** Big mono counter, each digit a column that rolls. */
function Digits({ value }: { value: number }) {
  const s = String(Math.max(0, Math.min(100, value))).padStart(2, '0')
  const digits = s.length === 3 ? s.split('') : ['', ...s.split('')]
  return (
    <span className="rr-digits" aria-hidden>
      {digits.map((d, i) => (
        <span key={i} className="rr-col" style={{ display: d === '' ? 'none' : undefined }}>
          <span className="rr-strip" style={{ transform: `translateY(${-(d === '' ? 0 : Number(d)) * 10}%)` }}>
            {'0123456789'.split('').map((x) => (
              <span key={x}>{x}</span>
            ))}
          </span>
        </span>
      ))}
      <span className="rr-pct">%</span>
    </span>
  )
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/*+'

function Scramble({ text }: { text: string }) {
  const [out, setOut] = useState(text)
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const p = (now - start) / 900
      const n = Math.floor(p * text.length)
      setOut(
        text
          .split('')
          .map((ch, i) => (i < n || ch === ' ' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(''),
      )
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [text])
  return <span className="rr-scramble">{out}</span>
}
