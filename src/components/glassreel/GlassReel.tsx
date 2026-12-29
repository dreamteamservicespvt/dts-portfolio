import { useInView, useReducedMotion } from 'motion/react'
import { ArrowRight, Play } from 'lucide-react'
import type { CSSProperties, KeyboardEvent, PointerEvent as RPointerEvent } from 'react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ALL from '../../data/ad-carousel.json'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'
import { shown } from '../../lib/pageVideos'
import { WhatsAppIcon } from '../../lib/brandIcons'
import { waTo } from '../../lib/site'
import { VIDEO_CATS } from '../../lib/videos'
import { DeviceTitle } from './DeviceTitle'
import './glassreel.css'

/**
 * Home "See our ad videos" (founder 21 Dec, ref reel "Glassy Carousel Animation"): full-width stage, glass cards
 * on a 3D row, the glow takes the front poster's colour, the slideshow runs by itself (founder removed the control bar). Tap the front card =
 * the real ad (Drive preview, link-shared) plays RIGHT THERE inside the card, no pop-up (founder), and the card's
 * foot shows only "I want an ad like this". Moving to another card stops it.
 * Data = scripts/build-ad-carousel.py (one real client ad per card, posters saved in public/adcards).
 */
type Ad = (typeof ALL)[number]
const STEP = 2000 // slideshow: one card every 2 s (founder 21 Dec)
const wrap = (i: number, N: number) => ((i % N) + N) % N
/** signed distance from the front card, shortest way round */
const offset = (i: number, active: number, N: number) => {
  let d = wrap(i - active, N)
  if (d > N / 2) d -= N
  return d
}
const driveView = (id: string) => `https://drive.google.com/file/d/${id}/view`

// card pose by distance from the front: x (in card widths), scale, turn (deg), depth (px), opacity
const XS = { phone: [0, 0.58, 1.02, 1.36, 1.6], wide: [0, 0.7, 1.24, 1.66, 1.95] }
const SC = [1, 0.86, 0.73, 0.62, 0.55]
const RY = [0, 14, 22, 28, 30]
const TZ = [0, -80, -170, -250, -300]
const OP = [1, 1, 0.82, 0.4, 0]
function pose(d: number, phone: boolean, cw: number) {
  const a = Math.min(4, Math.abs(d))
  const s = Math.sign(d)
  const x = (phone ? XS.phone : XS.wide)[a] * cw * s
  return `translate(-50%, -50%) translateX(${x.toFixed(1)}px) translateZ(${TZ[a]}px) rotateY(${-s * RY[a]}deg) scale(${SC[a]})`
}
const opacityAt = (d: number) => OP[Math.min(4, Math.abs(d))]

/** Cards hidden in /admin are left out. */
export function GlassReel() {
  const ads = shown(ALL, useContent().hiddenVideos)
  return ads.length ? <Reel key={ads.length} ads={ads} /> : null
}

function Reel({ ads: ADS }: { ads: Ad[] }) {
  const N = ADS.length
  const { t, lang } = useLang()
  const reduce = !!useReducedMotion()
  const stage = useRef<HTMLDivElement>(null)
  const inView = useInView(stage, { amount: 0.4 })
  const [active, setActiveRaw] = useState(0)
  const [live, setLive] = useState(false) // the front card is playing its ad
  const [loaded, setLoaded] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [size, setSize] = useState({ cw: 200, ch: 400, phone: true })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const ad: Ad = ADS[active]

  // card size comes from the stage box (phones: the stage is the full screen)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => {
      const sw = el.clientWidth
      const sh = el.clientHeight
      const phone = sw < 640
      const bar = 0 // founder: no control bar under the cards
      const info = 64
      const byH = ((sh - bar - 56 - info - 20) * 9) / 16 + 20
      const cw = Math.round(Math.max(150, Math.min(phone ? sw * 0.6 : 290, byH)))
      const ch = Math.round(((cw - 20) * 16) / 9 + 20 + info)
      setSize({ cw, ch, phone })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const on = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  // any move stops the playing ad
  const setActive = useCallback((fn: (a: number) => number) => {
    setLive(false)
    setActiveRaw((a) => wrap(fn(a), N))
  }, [N])
  const go = useCallback((i: number) => setActive(() => i), [setActive])
  const next = useCallback(() => setActive((a) => a + 1), [setActive])
  const prev = useCallback(() => setActive((a) => a - 1), [setActive])
  const play = () => {
    setLoaded(false)
    setLive(true)
  }
  // start with sound (the tap is the user gesture); if the browser refuses, start muted (controls can unmute)
  const startPlay = useCallback((v: HTMLVideoElement | null) => {
    if (!v) return
    v.play().catch(() => {
      v.muted = true
      v.play().catch(() => setLoaded(true))
    })
  }, [])

  // slideshow; restarts its timer on every card change, waits while an ad plays
  const auto = !reduce && inView && !tabHidden && !live // founder: keep moving on hover, stop only while an ad plays
  useEffect(() => {
    if (!auto) return
    const id = window.setTimeout(next, STEP)
    return () => window.clearTimeout(id)
  }, [auto, active, next])

  // scrolled away = stop the ad
  useEffect(() => {
    if (!inView) setLive(false)
  }, [inView])
  // laptop touchpad / Shift+wheel sideways = move the cards (one card per gesture); vertical wheel stays page scroll
  useEffect(() => {
    const el = stage.current
    if (!el) return
    let acc = 0
    let lock = 0
    const onWheel = (e: WheelEvent) => {
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
      if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return
      e.preventDefault() // no browser back/forward swipe
      const now = performance.now()
      if (now < lock) return
      acc += dx
      if (Math.abs(acc) > 30) {
        if (acc > 0) next()
        else prev()
        acc = 0
        lock = now + 420
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [next, prev])
  // Esc stops the ad wherever the focus is (the native video controls keep it)
  useEffect(() => {
    if (!live) return
    const onEsc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setLive(false)
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [live])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') next()
    else if (e.key === 'ArrowLeft') prev()
    else if (e.key === 'Escape' && live) setLive(false)
    else return
    e.preventDefault()
  }

  // swipe on the card row (vertical scroll stays with the page: touch-action pan-y)
  const down = (e: RPointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
  }
  const up = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.moved = true
      if (dx < 0) next()
      else prev()
    }
  }
  const tapCard = (i: number) => {
    if (drag.current?.moved) {
      drag.current = null
      return
    }
    drag.current = null
    if (i === active) play()
    else go(i)
  }

  const kind = (a: Ad) => (lang === 'te' ? a.kindTe : a.kind)
  const waText = `Hi Dream Team Services, I saw your ad for ${ad.name} (${ad.kind}) on your website. I want an ad like this for my business.\n\nVideo: ${driveView(ad.id)}`
  const vars = { '--gr-tint': ad.tint, '--cw': `${size.cw}px`, '--ch': `${size.ch}px`, '--step': `${STEP}ms` } as CSSProperties

  return (
    <div className="gr" data-testid="videos-teaser">
      <div className="gr-head">
        {/* founder 21 Dec: the title drawn like his "Typography" picture (tablet / desktop / phone line art) */}
        <DeviceTitle label={t('videos.teaserTitle')} />
        <p className="gr-sub">{t('videos.teaserSub')}</p>
        <Link to="/ads/videos" className="gr-all" data-testid="videos-all">
          <span className="tabular-nums">{VIDEO_CATS.total.toLocaleString('en-IN')}</span> {t('videos.count')} <ArrowRight size={18} />
        </Link>
      </div>

      <div
        ref={stage}
        id="ad-stage"
        className={`gr-stage${live ? ' gr--live' : ''}${size.phone ? ' gr--phone' : ''}${reduce ? ' gr--still' : ''}`}
        style={vars}
        onKeyDown={onKey}
        data-testid="ad-carousel"
        data-active={active}
        data-live={live}
      >
        <div className="gr-glow" aria-hidden />
        <div className="gr-track" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (drag.current = null)}>
          {ADS.map((a, i) => {
            const d = offset(i, active, N)
            const front = d === 0
            const shown = Math.abs(d) <= 3
            const on = front && live
            const style = { '--ct': a.tint, '--dim': Math.min(3, Math.abs(d)) * 0.22, zIndex: 20 - Math.abs(d), transform: pose(d, size.phone, size.cw), opacity: opacityAt(d) } as CSSProperties
            return (
              <div key={a.slug} className={`gr-card${front ? ' is-front' : ''}${shown ? '' : ' is-off'}${on ? ' is-live' : ''}`} style={style} aria-hidden={!shown} data-testid={`ad-card-${i}`}>
                <div className="gr-media">
                  <button
                    type="button"
                    className="gr-hit"
                    onClick={() => tapCard(i)}
                    tabIndex={shown && Math.abs(d) <= 1 && !on ? 0 : -1}
                    aria-label={front ? `${t('gr.watch')}: ${a.name}` : a.name}
                    data-testid={front ? 'ad-front' : undefined}
                  />
                  <img className="gr-poster" src={a.poster} alt="" width={a.w} height={a.h} loading={Math.abs(d) <= 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
                  <span className="gr-shine" aria-hidden />
                  <span className="gr-play" aria-hidden>
                    <Play size={30} fill="currentColor" />
                  </span>
                  <span className="gr-watch" aria-hidden>
                    <Play size={12} fill="currentColor" /> {t('gr.watch')}
                  </span>
                  {on && (
                    <span className="gr-video">
                      {'video' in a && a.video ? (
                        <video
                          ref={startPlay}
                          src={a.video as string}
                          poster={a.poster}
                          playsInline
                          controls
                          controlsList="nodownload noplaybackrate"
                          disablePictureInPicture
                          preload="auto"
                          onPlaying={() => setLoaded(true)}
                          onEnded={() => setLive(false)}
                          data-testid="ad-video"
                        />
                      ) : (
                      <iframe
                        src={`https://drive.google.com/file/d/${a.id}/preview`}
                        title={`${a.name} ad`}
                        allow="autoplay; fullscreen"
                        allowFullScreen
                        onLoad={() => setLoaded(true)}
                        className={loaded ? 'is-loaded' : ''}
                        data-testid="ad-iframe"
                      />
                      )}
                      {!loaded && <span className="gr-spin" aria-label={t('videos.loading')} />}
                    </span>
                  )}
                </div>

                <div className="gr-card-foot">
                  {on ? (
                    <a href={waTo(waText)} target="_blank" rel="noopener noreferrer" className="gr-wa" data-testid="ad-wa">
                      <WhatsAppIcon size={17} /> {t('videos.wantThis')}
                    </a>
                  ) : (
                    <span className="min-w-0">
                      <span className="gr-name">{a.name}</span>
                      <span className="gr-kind">
                        {kind(a)} · {t('gr.videoAd')}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}
