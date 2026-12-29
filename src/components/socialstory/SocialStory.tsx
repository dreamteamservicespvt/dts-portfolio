import '@fontsource-variable/urbanist'
import './socialstory.css'
import { BadgeCheck, Flame, Smartphone } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import ads from '../../data/ad-carousel.json'
import cats from '../../data/video-cats.json'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'
import { shown } from '../../lib/pageVideos'
import { waTo } from '../../lib/site'
import { Logo } from '../Media'

/*
 * /social top, copied from the founder's reference reel (INDIGO "Videos that build brands", Figma smart-animate):
 * green hero with a fanned card stack -> the green melts up in drips over a cream page ("Strategy that get results
 * every time") -> the stack opens into a ring of 8 cards around the real video count, which keeps turning.
 * One pinned stage, everything driven by scroll progress in a single rAF loop (no React renders per frame).
 */

type Ad = {
  slug: string
  name: string
  kind: string
  kindTe?: string
  poster: string
  video?: string
}

/** Cloudinary: small, silent, auto-quality copy for the 8 ring cards (founder 23 Dec: videos, not posters). */
const ringSrc = (u?: string) => (u && u.includes('/video/upload/') ? u.replace('/video/upload/', '/video/upload/q_auto,w_480,ac_none/') : u || '')
type Pose = { x: number; y: number; r: number; s: number }

const N = 8
const FAN = [
  { dx: 0.2, dy: 0.0, r: 8 },
  { dx: 0.0, dy: -0.035, r: -2 },
  { dx: -0.17, dy: -0.01, r: -10 },
  { dx: -0.31, dy: 0.03, r: -17 },
]
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mix = (a: Pose, b: Pose, t: number): Pose => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  r: lerp(a.r, b.r, t),
  s: lerp(a.s, b.s, t),
})

function geometry(W: number, H: number, ctaB = 0, SH = H) {
  const phone = W < 900
  // phones: the stack starts just under the Go viral button (measured), shrinking to fit the space left below it
  const room = ctaB ? (H - ctaB - 14) / 1.14 : Infinity
  const ch = phone ? Math.max(H * 0.24, Math.min(H * 0.36, W * 0.6, room)) : Math.min(H * 0.58, W * 0.36)
  const cw = ch * 0.75
  const drip = phone ? W * 1.8 * (340 / 1440) : W * (340 / 1440)
  const fan = (cx: number, cy: number, s: number) =>
    Array.from({ length: N }, (_, k) => {
      const f = FAN[Math.min(k, 3)]
      return { x: cx + f.dx * cw * s, y: cy + f.dy * ch * s, r: f.r, s }
    })
  // laptop: the stack's right edge meets the title (founder: closer to the text, like the reference)
  const hero = phone ? fan(W * 0.52, ctaB ? Math.max(H * 0.6, ctaB + 14 + ch * 0.62) : H * 0.73, 1) : fan(Math.max(ch * 0.72 + 16, W * 0.5 - 4 - ch * 0.58), H * 0.6, 1)
  const strat = fan(W * 0.5, phone ? H * 0.76 : H * 0.9, phone ? 0.92 : 0.62)
  const ringD = phone ? Math.min(W * 0.96, H * 0.6) : Math.min(H * 0.82, W * 0.56)
  // founder's phone video 23 Dec: phones = smaller ring cards, so the hole clears 'DTS 2,096+' while the ring turns
  const hr = ringD * (phone ? 0.27 : 0.31)
  return {
    phone,
    cw,
    ch,
    drip,
    hero,
    strat,
    ringD,
    rs: hr / ch,
    R: ringD / 2 - hr / 2,
    rc: { x: W / 2, y: H * (phone ? 0.52 : 0.56) },
    W,
    H,
    SH,
    ctaB,
  }
}

/* founder 23 Dec phone videos ("permanent ga fix cheyi"): on phones the URL bar slides away while scrolling, so the
   screen height changes. The stage is 100lvh (the tallest the screen gets), so no strip can ever show under it, not
   even mid-slide. Everything inside is laid out from 100svh (the smallest; it never changes when the bar moves), so
   nothing jumps, blinks or drifts off the ring centre. Desktop: svh = lvh = innerHeight. */
function viewportPx(unit: 'svh' | 'lvh') {
  const d = document.createElement('div')
  d.style.cssText = `position:fixed;top:0;left:0;width:1px;height:100${unit};visibility:hidden;pointer-events:none`
  document.body.appendChild(d)
  const h = d.getBoundingClientRect().height
  d.remove()
  return h || window.innerHeight
}
type Geo = ReturnType<typeof geometry>

// founder 22 Dec (reference reel): paint melting down: fat drips with round tips, cream arches between them (traced from the founder's reference)
// drips: [centre x, half width, tip y]; arches: top y of the cream arch AFTER each drip (and ARCH0 before the first)
const DRIPS: [number, number, number][] = [
  [62, 66, 84],
  [232, 64, 118],
  [414, 50, 330],
  [588, 62, 150],
  [762, 70, 250],
  [892, 46, 178],
  [1046, 84, 126],
  [1244, 70, 186],
  [1376, 52, 146],
]
const ARCHES = [8, 16, 12, 12, 34, 20, 12, 40, 14]
function dripPath() {
  const c = (a: number, b: number, t: number) => a + (b - a) * t
  const K = 0.552 // quarter-circle bezier factor: the cream arches are round
  let d = 'M0 0V20'
  let ax = 0, ay = 20
  DRIPS.forEach(([x, w, tip], i) => {
    const r = Math.min(w * 0.86, (tip - 6) * 0.42) // round tip (smaller on short drips so the arches can be deep)
    let sw = w * 0.72 // stem half width
    const ty = tip - r // where the round tip starts
    if (tip < 160) sw = r // short drips: no stem, the arch runs straight into the round tip (no ledge)
    const nx = i + 1 < DRIPS.length ? (x + w + DRIPS[i + 1][0] - DRIPS[i + 1][1]) / 2 : 1440
    const ny = ARCHES[i]
    // arch depth = half its width (round), but never below where the tip starts
    const ly = Math.min(ty - 2, ay + Math.abs(x - sw - ax) * 1.7) // tall U arches, like the reference
    const ry = Math.min(ty - 2, ny + Math.abs(nx - x - sw) * 1.7)
    d += `C${c(ax, x - sw, K)} ${ay} ${x - sw} ${c(ly, ay, K)} ${x - sw} ${ly}` // round arch down into the stem
    d += `C${x - sw} ${c(ly, ty, 0.6)} ${x - r} ${c(ly, ty, 0.5)} ${x - r} ${ty}` // stem swells into the tip
    d += `A${r} ${r} 0 0 0 ${x + r} ${ty}`
    d += `C${x + r} ${c(ry, ty, 0.5)} ${x + sw} ${c(ry, ty, 0.6)} ${x + sw} ${ry}`
    d += `C${x + sw} ${c(ry, ny, K)} ${c(nx, x + sw, K)} ${ny} ${nx} ${ny}`
    ax = nx; ay = ny
  })
  d += 'V0Z'
  return d
}

export function SocialStory({ clients, pages }: { clients: number; pages: number }) {
  const { t, lang } = useLang()
  const { hiddenVideos } = useContent()
  const pin = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const sides = useRef<HTMLDivElement>(null)
  const centre = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLElement | null)[]>([])
  // founder 23 Dec phone video: the URL bar hiding fires a resize -> new geo -> the loop below restarts.
  // The deal-in intro and the ring's spin live here so they never start over (the stack blinked out and flew in again).
  const born = useRef(0)
  const spin = useRef(0)
  const vids = useRef<(HTMLVideoElement | null)[]>([])
  const [geo, setGeo] = useState<Geo | null>(null)
  const list = useMemo(() => shown(ads as (Ad & { id: string })[], hiddenVideos).slice(0, N), [hiddenVideos])
  const total = (cats as { total: number }).total
  const path = useMemo(dripPath, [])

  useEffect(() => {
    document.documentElement.classList.add('sx-on')
    return () => document.documentElement.classList.remove('sx-on')
  }, [])

  useEffect(() => {
    const on = () => {
      // where the Go viral button ends inside the green panel (independent of the panel's scroll offset)
      const cta = panel.current?.querySelector('.sx-cta')?.getBoundingClientRect()
      const top = panel.current?.getBoundingClientRect().top ?? 0
      const W = window.innerWidth
      const H = viewportPx('svh')
      const SH = Math.max(H, viewportPx('lvh'))
      const ctaB = Math.round(cta ? cta.bottom - top : 0)
      // the URL bar moving fires resize too: same numbers = keep the same geo (the loop never restarts)
      setGeo((o) => (o && o.W === W && Math.abs(o.H - H) < 1 && Math.abs(o.SH - SH) < 1 && o.ctaB === ctaB ? o : geometry(W, H, ctaB, SH)))
    }
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  useEffect(() => {
    if (!geo) return
    const el = pin.current
    if (!el) return
    // the 'DTS 2,096+' block sits on the ring's own centre (px from the same svh layout), not on a % of the taller stage
    if (centre.current) centre.current.style.top = `${geo.rc.y}px`
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let ps = -1
    let last = performance.now()
    if (!born.current) born.current = last
    let live = true
    // ring videos: load + play only once the ring forms, pause when it folds back or leaves the screen
    let playing = false
    const setPlay = (on: boolean) => {
      if (on === playing) return
      playing = on
      vids.current.forEach((v) => {
        if (!v) return
        if (on) {
          if (!v.src && v.dataset.src) v.src = v.dataset.src
          v.play().catch(() => {})
        } else v.pause()
      })
    }
    const io = new IntersectionObserver(([e]) => {
      live = e.isIntersecting
      if (live && !raf) raf = requestAnimationFrame(tick)
      if (!live) setPlay(false)
    })
    io.observe(el)
    function tick(now: number) {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const g = geo!
      const H = g.H
      const r = el!.getBoundingClientRect()
      const p = clamp(-r.top / Math.max(1, r.height - g.SH))
      ps = ps < 0 || reduce ? p : ps + (p - ps) * Math.min(1, dt * 9)
      const a = ease(clamp((ps - 0.08) / 0.34))
      const b = ease(clamp((ps - 0.5) / 0.26))
      // founder 22 Dec: the cards came up too late; now they are all in within ~0.55 s
      const intro = reduce ? 1 : ease(clamp((now - born.current) / 650))
      if (b > 0.9 && !reduce) spin.current += dt * 7
      setPlay(b > 0.6)
      const turn = spin.current + clamp((ps - 0.76) / 0.24) * 70

      // the green panel is as tall as the stage (lvh): it travels the full stage height so it always clears it
      if (panel.current) panel.current.style.transform = `translate3d(0, ${-(a * g.SH + b * (g.drip + 8))}px, 0)`
      if (title.current) {
        title.current.style.transform = `translate3d(0, ${(1 - a) * H * 0.3 - b * H * 0.36}px, 0)`
        title.current.style.opacity = String(1 - b)
      }
      if (sides.current) sides.current.style.opacity = String(a * (1 - b))
      if (centre.current) {
        const c = clamp((b - 0.55) / 0.45)
        centre.current.style.opacity = String(c)
        centre.current.style.transform = `translate(-50%, -50%) scale(${0.85 + 0.15 * c})`
      }
      for (let k = 0; k < N; k++) {
        const c = cards.current[k]
        if (!c) continue
        const th = k * 45 + turn
        const rad = (th * Math.PI) / 180
        const ring: Pose = {
          x: g.rc.x + g.R * Math.sin(rad),
          y: g.rc.y - g.R * Math.cos(rad),
          r: th,
          s: g.rs,
        }
        const h0 = g.hero[k]
        // cards deal in from below on load
        const d = ease(clamp(intro * 1.6 - (3 - Math.min(k, 3)) * 0.07))
        const heroIn: Pose = {
          x: h0.x - 40 * (1 - d),
          y: lerp(H * 1.25, h0.y, d),
          r: lerp(h0.r - 25, h0.r, d),
          s: h0.s,
        }
        let q = mix(heroIn, g.strat[k], a)
        // the back cards spread round the ring from behind the stack
        q = mix(q, ring, b)
        c.style.transform = `translate3d(${q.x - g.cw / 2}px, ${q.y - g.ch / 2}px, 0) rotate(${q.r}deg) scale(${q.s})`
      }
      if (live) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      setPlay(false)
    }
  }, [geo])

  const head = ['VIDEOS', 'THAT', 'BUILD', 'BRANDS']
  return (
    <div ref={pin} className="sx-pin" data-testid="social-story">
      <div
        id="sx-stage"
        className="sx-stage"
        style={
          geo
            ? ({
                '--cw': `${geo.cw}px`,
                '--ch': `${geo.ch}px`,
                '--drip': `${geo.drip}px`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {/* cream page under the green */}
        <div ref={sides} className="sx-sides" aria-hidden>
          <p>
            <small>Dream Team</small>
            {t('sx.strategy')}
          </p>
          <p>
            <small>{t('sx.weManage')}</small>
            {t('sx.pages').replace('{n}', String(pages))}
          </p>
        </div>
        <div ref={title} className="sx-strat">
          <h2>
            <span>STRATEGY THAT</span>
            <span>
              <em>GET RESULTS</em> EVERY
            </span>
            <span>TIME</span>
          </h2>
        </div>
        <div ref={centre} className="sx-centre">
          <Logo variant="mark" className="sx-centre-mark" alt="" />
          <strong>{total.toLocaleString('en-IN')}+</strong>
          <span>{t('sx.videosMade')}</span>
        </div>

        {/* green hero, slides up and leaves its drips on the cream */}
        <div ref={panel} className="sx-green">
          <div className="sx-light" aria-hidden />
          <ul className="sx-stats">
            <li>
              <Smartphone size={22} strokeWidth={1.6} aria-hidden />
              <span>
                {t('sx.madeOver')}
                <b>
                  {total.toLocaleString('en-IN')}+ {t('sx.videos')}
                </b>
              </span>
            </li>
            <li>
              <BadgeCheck size={22} strokeWidth={1.6} aria-hidden />
              <span>
                {t('sx.workingWith')}
                <b>
                  {clients}+ {t('sx.clients')}
                </b>
              </span>
            </li>
          </ul>
          <div className="sx-copy">
            <h1 className="sx-h1" aria-label="Videos that build brands – social media management">
              {head.map((w, i) => (
                <span key={w} className={`sx-lw sx-l${i}`} aria-hidden>
                  <span className="sx-l">
                    <span style={{ animationDelay: `${0.12 + i * 0.08}s` }}>{w}</span>
                  </span>
                  {i === 2 && (
                    <svg className="sx-darts" viewBox="0 0 120 110" aria-hidden>
                      {/* founder 22 Dec: thicker darts */}
                      <path d="M53 2 L75 13 L15 105 L11 103 Z" />
                      <path d="M108 25 L119 47 L24 107 L20 104 Z" />
                    </svg>
                  )}
                </span>
              ))}
            </h1>
            <p className="sx-sub">{t('social.sub')}</p>
            <a
              className="sx-cta"
              href={waTo(lang === 'te' ? 'Hi Dream Team Services, మా బిజినెస్‌కి సోషల్ మీడియా మేనేజ్‌మెంట్ కావాలి.' : 'Hi Dream Team Services, I want social media management for my business.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="sx-cta-dot">
                <Flame size={18} strokeWidth={2.2} aria-hidden />
              </span>
              <span className="sx-cta-pill">{t('sx.cta')}</span>
            </a>
          </div>
          <svg className="sx-drips" viewBox="0 0 1440 340" preserveAspectRatio="none" aria-hidden>
            <path d={path} />
          </svg>
        </div>

        {/* the 8 cards: stack on the green, then a turning ring on the cream */}
        <div className="sx-cards" aria-hidden>
          {list.map((ad, k) => (
            <figure key={ad.slug} ref={(n) => void (cards.current[k] = n)} className="sx-card" style={{ zIndex: N - k }}>
              {/* poster stays underneath; the video fades in only once it really plays (WebKit showed white cards while it loaded) */}
              <span className="sx-media">
                <img src={ad.poster} alt="" loading={k < 4 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
                <video
                  ref={(n) => void (vids.current[k] = n)}
                  data-src={ringSrc(ad.video)}
                  muted
                  loop
                  playsInline
                  preload="none"
                  disablePictureInPicture
                  draggable={false}
                  onPlaying={(e) => e.currentTarget.classList.add('is-on')}
                  onError={(e) => e.currentTarget.classList.remove('is-on')}
                />
              </span>
              <figcaption>
                <small>{lang === 'te' && ad.kindTe ? ad.kindTe : ad.kind}</small>
                {ad.name}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  )
}
