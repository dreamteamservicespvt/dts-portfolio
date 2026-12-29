import '@fontsource-variable/oswald'
import { ChevronDown, ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import { type CSSProperties, type SyntheticEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import clipsJson from '../../data/video-gallery.json'
import idsJson from '../../data/video-worlds.json'
import { useLang } from '../../i18n/lang'
import { img } from '../../lib/img'
import { absUrl } from '../../lib/site'
import { catShort } from '../../lib/videoLook'
import { VIDEO_CATS, monthLabel } from '../../lib/videos'
import { InstallButton } from '../InstallApp'
import { ShareButton, type ShareItem } from '../Share'
import { WaButton } from '../ui'
import './adgallery.css'

/*
  /ads/videos hero = the founder's reference reel (a "3D portfolio website": you stand inside a curved gallery wall,
  frames hang round you, the near ones big at the sides, the far ones small in the middle, "YOU ARE WALKING PAST:"
  + the exhibition name under the centre, a pill on hover, two round arrows bottom right). Dark mode.
  One frame per business type (23) = its newest ad. Tap a frame: it turns to the centre, grows and the ad plays
  inside it (a light Cloudinary copy with sound, src/data/video-gallery.json; Drive preview as the fallback).
  CSS 3D: the camera sits inside a cylinder, off-centre toward the back; the wall + floor are one static canvas
  (a cylinder looks the same at every turn), so a frame of motion = one transform on the ring.
*/

const CATS = VIDEO_CATS.categories
const N = CATS.length
const STEP = 360 / N
const IDS = idsJson as Record<string, string[]>
const CLIPS = clipsJson as Record<string, string>
const pic = (slug: string) => img(`/worlds/${slug}-0.webp`, 360)
const drivePic = (slug: string) => (IDS[slug]?.[0] ? `https://drive.google.com/thumbnail?id=${IDS[slug][0]}&sz=w480` : '')
const onPicError = (e: SyntheticEvent<HTMLImageElement>) => {
  const el = e.currentTarget
  const d = el.dataset.drive
  if (d && !el.dataset.tried) {
    el.dataset.tried = '1'
    el.src = d
  } else el.style.visibility = 'hidden'
}
const nearest = (from: number, to: number) => to + Math.round((from - to) / 360) * 360
const frontOf = (a: number) => ((Math.round(-a / STEP) % N) + N) % N

interface Geo {
  W: number
  H: number
  w: number
  h: number
  R: number
  c: number
  P: number
  eye: number
  degPerPx: number
}

function viewportSvh() {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100svh;visibility:hidden;pointer-events:none'
  document.body.appendChild(d)
  const h = d.getBoundingClientRect().height
  d.remove()
  return h || window.innerHeight
}

/** the room: wall band between the ceiling and floor curves, the floor, a faint base line. Static per size. */
function paintRoom(cv: HTMLCanvasElement, g: Geo) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  cv.width = Math.round(g.W * dpr)
  cv.height = Math.round(g.H * dpr)
  const x = cv.getContext('2d')
  if (!x) return
  x.setTransform(dpr, 0, 0, dpr, 0, 0)
  const top = -1.15 * g.h
  const bot = 0.95 * g.h
  const pts = (yw: number) => {
    const out: [number, number][] = []
    for (let d = -160; d <= 160; d += 2) {
      const t = (d * Math.PI) / 180
      const depth = g.c + g.R * Math.cos(t)
      if (depth < g.R * 0.04) continue
      const s = g.P / depth
      out.push([g.W / 2 - g.R * Math.sin(t) * s, g.eye + yw * s])
    }
    return out
  }
  const T = pts(top)
  const B = pts(bot)
  // ceiling + floor base colours
  x.fillStyle = '#060609'
  x.fillRect(0, 0, g.W, g.H)
  const floor = x.createLinearGradient(0, g.eye, 0, g.H)
  floor.addColorStop(0, '#15151c')
  floor.addColorStop(1, '#08080b')
  x.fillStyle = floor
  x.fillRect(0, g.eye, g.W, g.H - g.eye)
  // the wall band
  x.beginPath()
  T.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)))
  for (let i = B.length - 1; i >= 0; i--) x.lineTo(B[i][0], B[i][1])
  x.closePath()
  const wall = x.createLinearGradient(0, g.eye - g.h, 0, g.eye + g.h)
  wall.addColorStop(0, '#121219')
  wall.addColorStop(0.5, '#1d1d26')
  wall.addColorStop(1, '#16161d')
  x.fillStyle = wall
  x.fill()
  // distance fog: the far wall in the middle is dimmer
  x.save()
  x.clip()
  const fog = x.createRadialGradient(g.W / 2, g.eye, 0, g.W / 2, g.eye, Math.max(g.W, g.H) * 0.55)
  fog.addColorStop(0, 'rgba(6,6,9,0.55)')
  fog.addColorStop(1, 'rgba(6,6,9,0)')
  x.fillStyle = fog
  x.fillRect(0, 0, g.W, g.H)
  x.restore()
  // a soft sheen on the floor and the wall's base line
  const sheen = x.createRadialGradient(g.W / 2, g.H * 0.98, 0, g.W / 2, g.H * 0.98, g.W * 0.6)
  sheen.addColorStop(0, 'rgba(255,255,255,0.05)')
  sheen.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = sheen
  x.fillRect(0, g.eye, g.W, g.H - g.eye)
  x.beginPath()
  B.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)))
  x.strokeStyle = 'rgba(255,255,255,0.07)'
  x.lineWidth = 1
  x.stroke()
}

interface Props {
  /** page title + line: screen readers and search only (founder: no visible text above the gallery) */
  title: string
  sub: string
  activeSlug?: string
  catName: (category: string) => string
  /** the lightbox is open: stop walking */
  paused?: boolean
  /** "Watch all <type> ads" / "All videos": open that part of the grid */
  onOpen: (slug: string | null) => void
  /** live numbers (the bundled ones until the list has loaded) */
  total: number
  countOf: (c: { category: string; count: number }) => number
  shareItem: (slug: string | null) => ShareItem
  /** phones: nobody touched the hero for a while, move on to the list */
  onIdle: () => void
}

/** phones: the page moves on to the list by itself after this long without a touch, once per visit */
const IDLE_MS = 7000
const IDLE_KEY = 'dts.videosMoved'

export function AdGallery({ title, sub, activeSlug, catName, paused, onOpen, total: totalN, countOf, shareItem, onIdle }: Props) {
  const { t, lang } = useLang()
  const stageRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const roomRef = useRef<HTMLCanvasElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const startIdx = Math.max(0, CATS.findIndex((c) => c.slug === activeSlug))
  const angle = useRef(-startIdx * STEP)
  const target = useRef<number | null>(null)
  const hold = useRef(false)
  const pausedRef = useRef(!!paused)
  const dragged = useRef(false)
  const geo = useRef<Geo | null>(null)
  const startRef = useRef<() => void>(() => {})
  const [front, setFront] = useState(startIdx)
  const [playing, setPlaying] = useState<string | null>(null)
  const [grown, setGrown] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // the floating WhatsApp button hides over this stage: tell it the stage is here (this page can arrive late)
  useEffect(() => {
    window.dispatchEvent(new Event('dts:stage'))
    return () => void window.dispatchEvent(new Event('dts:stage'))
  }, [])
  useEffect(() => {
    pausedRef.current = !!paused
    if (!paused) startRef.current()
  }, [paused])

  const turnTo = useCallback((i: number) => {
    target.current = nearest(angle.current, -i * STEP)
    startRef.current()
  }, [])

  // a chip in the grid picked a type: turn its frame to the centre
  useEffect(() => {
    const i = CATS.findIndex((c) => c.slug === activeSlug)
    if (i >= 0 && frontOf(angle.current) !== i) turnTo(i)
  }, [activeSlug, turnTo])

  // layout effect: the page needs the hero's real height before the first paint (a business-type link jumps past it)
  useLayoutEffect(() => {
    const stage = stageRef.current
    const ring = ringRef.current
    const room = roomRef.current
    if (!stage || !ring || !room) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const AUTO = reduce ? 0 : -360 / 130000 // one lap every 130 s; frames drift right to left (walking forward)
    const frames = [...ring.querySelectorAll<HTMLElement>('.ag-frame')]
    const shown = frames.map(() => true)

    const measure = () => {
      const W = stage.clientWidth
      const tab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabbar-h')) || 0
      const phone = W < 640
      const mid = W < 1024
      const H = Math.round(Math.max(phone ? 520 : 560, Math.min(viewportSvh() - tab, phone ? 760 : 900)))
      const w = phone ? 260 : mid ? 280 : 300
      const h = Math.round((w * 16) / 9)
      const gap = phone ? 70 : 90
      const R = (N * (w + gap)) / (2 * Math.PI)
      const c = R * (phone ? 0.5 : 0.6)
      // the reel's wide lens: the wall at angle `edge` from the centre meets the screen's side, so the far
      // frames in the middle are small and the near ones at the sides big. Phones keep a narrow lens (big frames).
      const edge = ((phone ? 20 : mid ? 64 : 76) * Math.PI) / 180
      const P = ((W / 2) * (c + R * Math.cos(edge))) / (R * Math.sin(edge))
      const frontPx = (w * P) / (c + R)
      const top = phone ? 72 : 80
      const sh = Math.min(H - top - (phone ? 128 : 96), (W * (phone ? 0.8 : 0.86) * 16) / 9)
      const sw = (sh * 9) / 16
      const eye = Math.round(H * (phone ? 0.43 : 0.45))
      const degPerPx = 1 / ((R * Math.PI) / 180 * (P / (c + R)))
      const g = { W, H, w, h, R, c, P, eye, degPerPx }
      geo.current = g
      stage.style.setProperty('--ag-h', `${H}px`)
      stage.style.setProperty('--w', `${w}px`)
      stage.style.setProperty('--fh', `${h}px`)
      stage.style.setProperty('--r', `${R.toFixed(1)}px`)
      stage.style.setProperty('--p', `${P.toFixed(1)}px`)
      stage.style.setProperty('--eye', `${eye}px`)
      stage.style.setProperty('--top', `${top}px`)
      stage.style.setProperty('--sh', `${sh.toFixed(1)}px`)
      stage.style.setProperty('--sw', `${sw.toFixed(1)}px`)
      stage.style.setProperty('--k', (frontPx / sw).toFixed(4))
      paintRoom(room, g)
    }
    measure()

    let raf = 0
    let live = false
    let last = 0
    let v = AUTO
    let hover = false
    let drag: { id: number; x: number; a0: number; on: boolean; samples: [number, number][] } | null = null
    let lastFront = frontOf(angle.current)

    const apply = () => {
      const g = geo.current
      if (!g) return
      const a = angle.current
      ring.style.transform = `translateZ(${(g.P - g.c).toFixed(1)}px) rotateY(${a.toFixed(3)}deg)`
      // frames behind the camera or far off-screen are hidden (CSS 3D draws them wrongly otherwise)
      for (let i = 0; i < N; i++) {
        const t = ((i * STEP + a) * Math.PI) / 180
        const depth = g.c + g.R * Math.cos(t)
        let vis = depth > g.R * 0.22
        if (vis) {
          const s = g.P / depth
          vis = Math.abs(g.R * Math.sin(t) * s) - (g.w * s) / 2 < g.W / 2 + 40
        }
        if (vis !== shown[i]) {
          shown[i] = vis
          frames[i].style.visibility = vis ? '' : 'hidden'
        }
      }
      const f = frontOf(a)
      if (f !== lastFront) {
        lastFront = f
        setFront(f)
      }
    }
    const tick = (now: number) => {
      raf = 0
      const dt = last ? Math.min(48, now - last) : 16
      last = now
      if (drag?.on) {
        // the finger moves the wall (pointermove)
      } else if (target.current !== null) {
        const d = target.current - angle.current
        angle.current += d * Math.min(1, dt / 150)
        if (Math.abs(d) < 0.03) {
          angle.current = target.current
          target.current = null
          v = 0
        }
      } else {
        const want = hover || hold.current ? 0 : AUTO
        v += (want - v) * Math.min(1, dt / 800)
        angle.current += v * dt
      }
      apply()
      const still = !drag?.on && target.current === null && Math.abs(v) < 1e-6 && (hover || hold.current || AUTO === 0)
      if (live && !still) raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (!live || pausedRef.current || document.hidden) return
      if (!raf) {
        last = 0
        raf = requestAnimationFrame(tick)
      }
    }
    startRef.current = start
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }
    apply()

    const io = new IntersectionObserver((e) => {
      live = !!e[0]?.isIntersecting
      if (live) start()
      else stop()
    })
    io.observe(stage)
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    let lastW = stage.clientWidth
    const onResize = () => {
      if (Math.abs(stage.clientWidth - lastW) < 2) return // phones: the URL bar only changes the height
      lastW = stage.clientWidth
      measure()
      apply()
    }
    window.addEventListener('resize', onResize)

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || hold.current) return
      if ((e.target as HTMLElement).closest('.ag-ui')) return
      drag = { id: e.pointerId, x: e.clientX, a0: angle.current, on: false, samples: [[performance.now(), angle.current]] }
    }
    const onMove = (e: PointerEvent) => {
      const pill = pillRef.current
      if (pill && e.pointerType === 'mouse') {
        const fr = (e.target as HTMLElement).closest('.ag-frame')
        const r = stage.getBoundingClientRect()
        pill.style.transform = `translate3d(${(e.clientX - r.left + 14).toFixed(0)}px, ${(e.clientY - r.top + 14).toFixed(0)}px, 0)`
        pill.classList.toggle('on', !!fr && !drag?.on && !hold.current)
      }
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      if (!drag.on) {
        if (Math.abs(dx) < 7) return
        drag.on = true
        dragged.current = true
        target.current = null
        stage.setPointerCapture?.(e.pointerId)
        stage.classList.add('is-drag')
        start()
      }
      angle.current = drag.a0 - dx * (geo.current?.degPerPx ?? 0.1)
      const now = performance.now()
      drag.samples.push([now, angle.current])
      while (drag.samples.length > 2 && now - drag.samples[0][0] > 90) drag.samples.shift()
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      if (drag.on) {
        const s = drag.samples
        const [t0, a0] = s[0]
        const [t1, a1] = s[s.length - 1]
        v = t1 - t0 > 0 ? Math.max(-0.25, Math.min(0.25, (a1 - a0) / (t1 - t0))) : 0
        stage.classList.remove('is-drag')
        setTimeout(() => (dragged.current = false), 0)
      }
      drag = null
      start()
    }
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hover = true
    }
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      hover = false
      pillRef.current?.classList.remove('on')
      start()
    }
    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('pointerenter', onEnter)
    stage.addEventListener('pointerleave', onLeave)
    return () => {
      stop()
      live = false
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('resize', onResize)
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('pointerenter', onEnter)
      stage.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  // ---- play a frame's ad inside the frame ----
  const play = useCallback(
    (i: number) => {
      if (dragged.current) return
      hold.current = true
      turnTo(i)
      setLoaded(false)
      setGrown(false)
      setPlaying(CATS[i].slug)
    },
    [turnTo],
  )
  const closePlayer = useCallback(() => {
    setGrown(false)
    window.setTimeout(() => {
      setPlaying(null)
      hold.current = false
      startRef.current()
    }, 320)
  }, [])
  useEffect(() => {
    if (!playing) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePlayer()
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('keydown', onKey)
    }
  }, [playing, closePlayer])
  useEffect(() => {
    if (paused && playing) closePlayer()
  }, [paused, playing, closePlayer])
  // start with sound (the tap is the user gesture); if the browser refuses, start muted
  const startVideo = useCallback((el: HTMLVideoElement | null) => {
    if (!el) return
    el.play().catch(() => {
      el.muted = true
      el.play().catch(() => setLoaded(true))
    })
  }, [])

  // founder 29 Dec: a visitor who just stays on the hero is taken to the videos. Gentle: the "All videos" button fills up first,
  // any touch starts the wait again, it happens once per visit, and never after the visitor has scrolled by himself.
  const downRef = useRef<HTMLButtonElement>(null)
  const idleRef = useRef(onIdle)
  idleRef.current = onIdle
  useEffect(() => {
    const seen = () => {
      try {
        return sessionStorage.getItem(IDLE_KEY) === '1'
      } catch {
        return true
      }
    }
    if (!window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches || seen()) return
    let idle = 0
    const show = () => downRef.current?.style.setProperty('--go', String(Math.max(0, Math.min(1, (idle - 1500) / (IDLE_MS - 1500)))))
    const reset = () => {
      idle = 0
      show()
    }
    const end = () => {
      window.clearInterval(timer)
      reset()
      try {
        sessionStorage.setItem(IDLE_KEY, '1')
      } catch {
        /* private window */
      }
    }
    const timer = window.setInterval(() => {
      if (window.scrollY > 200) return end()
      const root = document.documentElement
      const busy = pausedRef.current || hold.current || document.hidden || window.scrollY > 8 || 'menu' in root.dataset || root.style.overflow === 'hidden' || document.body.style.overflow === 'hidden' || !!document.querySelector('[data-testid="intro"]')
      if (busy) return reset()
      idle += 200
      show()
      if (idle >= IDLE_MS) {
        end()
        idleRef.current()
      }
    }, 200)
    const on = ['pointerdown', 'touchmove', 'wheel', 'keydown'] as const
    on.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    return () => {
      window.clearInterval(timer)
      on.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [])

  const step = (d: 1 | -1) => {
    if (playing) closePlayer()
    turnTo((frontOf(target.current ?? angle.current) + d + N) % N)
  }

  const fc = CATS[front]
  const pc = playing ? CATS.find((c) => c.slug === playing) : undefined
  const total = totalN.toLocaleString('en-IN')
  return (
    <section className="ag" data-hdr="#060609" data-testid="ad-gallery" data-front={fc.slug}>
      <h1 className="sr-only">{title}</h1>
      <p className="sr-only">{sub}</p>
      <div ref={stageRef} id="ag-stage" className={`ag-stage${playing ? ' is-playing' : ''}`} role="group" aria-roledescription="carousel" aria-label={t('videos.ringLabel')}>
        <canvas ref={roomRef} className="ag-room" aria-hidden />
        <div ref={ringRef} className="ag-ring">
          {CATS.map((c, i) => {
            const n = countOf(c).toLocaleString('en-IN')
            return (
              <button
                key={c.slug}
                type="button"
                className={`ag-frame${c.slug === activeSlug ? ' is-active' : ''}`}
                style={{ '--i': i } as CSSProperties}
                onClick={() => play(i)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && turnTo(i)}
                aria-label={`${t('gallery.watch')}: ${catName(c.category)} · ${n} ${t('videos.adsWord')}`}
                data-testid={`gallery-frame-${c.slug}`}
              >
                <img src={pic(c.slug)} data-drive={drivePic(c.slug)} alt="" draggable={false} decoding="async" loading={Math.min(Math.abs(i - startIdx), N - Math.abs(i - startIdx)) < 6 ? 'eager' : 'lazy'} onError={onPicError} />
                <span className="ag-play" aria-hidden>
                  <Play size={30} fill="currentColor" />
                </span>
                <span className="ag-cap" aria-hidden>
                  <b>{catName(c.category)}</b>
                  <i>
                    {n} {t('videos.adsWord')} · {monthLabel(c.latest, lang)}
                  </i>
                </span>
              </button>
            )
          })}
        </div>

        <span ref={pillRef} className="ag-pill" aria-hidden>
          {t('gallery.watch')}
        </span>

        <div className="ag-ui ag-top">
          <InstallButton className="ag-install" testId="gallery-install" />
          <button type="button" className="ag-all" onClick={() => onOpen(null)} data-testid="gallery-all">
            {t('videos.allVideos')} · {total} <span aria-hidden>↓</span>
          </button>
        </div>

        <div className="ag-now" aria-live="polite">
          <small>{t('gallery.walking')}</small>
          <strong key={fc.slug} lang={lang}>
            {catName(fc.category)}
          </strong>
          <div className="ag-ui ag-row">
            <button type="button" className="ag-watch" onClick={() => onOpen(fc.slug)} data-testid="gallery-open">
              {t('videos.watchCat').replace('{cat}', catShort(fc.slug, lang, fc.category))} · {countOf(fc).toLocaleString('en-IN')} <span aria-hidden>→</span>
            </button>
            <ShareButton item={shareItem(fc.slug)} variant="icon" className="ag-share" />
          </div>
        </div>

        <div className="ag-ui ag-arrows">
          <button type="button" onClick={() => step(-1)} aria-label={t('gallery.prev')} data-testid="gallery-prev">
            <ChevronLeft size={18} />
          </button>
          <button ref={downRef} type="button" className="ag-down" onClick={() => onOpen(null)} data-testid="gallery-down">
            <span>
              {t('videos.allVideos')} · {total}
            </span>
            <ChevronDown size={17} aria-hidden />
          </button>
          <button type="button" onClick={() => step(1)} aria-label={t('gallery.next')} data-testid="gallery-next">
            <ChevronRight size={18} />
          </button>
        </div>
        <p className="ag-hint">{t('gallery.hint')}</p>

        {pc && (
          <div className={`ag-ui ag-player${grown ? ' is-grown' : ''}`} data-testid="gallery-player">
            <button type="button" className="ag-dim" onClick={closePlayer} aria-label={t('videos.close')} tabIndex={-1} />
            <div className="ag-screen">
              {CLIPS[pc.slug] ? (
                <video ref={startVideo} src={CLIPS[pc.slug]} poster={pic(pc.slug)} playsInline controls controlsList="nodownload noplaybackrate" disablePictureInPicture preload="auto" onPlaying={() => setLoaded(true)} onEnded={closePlayer} data-testid="gallery-video" />
              ) : (
                <iframe src={`https://drive.google.com/file/d/${IDS[pc.slug]?.[0]}/preview`} title={`${pc.category} ad`} allow="autoplay; fullscreen" allowFullScreen onLoad={() => setLoaded(true)} data-testid="gallery-iframe" />
              )}
              {!loaded && <span className="ag-spin" aria-label={t('videos.loading')} />}
              <button type="button" className="ag-close" onClick={closePlayer} aria-label={t('videos.close')} data-testid="gallery-close">
                <X size={18} />
              </button>
            </div>
            <div className="ag-player-foot">
              <button type="button" className="ag-watch" onClick={() => onOpen(pc.slug)} data-testid="gallery-player-all">
                {t('videos.watchCat').replace('{cat}', catShort(pc.slug, lang, pc.category))} · {countOf(pc).toLocaleString('en-IN')} <span aria-hidden>→</span>
              </button>
              <WaButton label={t('videos.wantThis')} text={`Hi Dream Team Services, I saw your ${pc.category} ad video. I want an ad like this for my business.\n\nVideo: ${absUrl(`/ads/videos/${pc.slug}`)}`} data-testid="gallery-wa" />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
