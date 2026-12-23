import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TestimonialCard, posterSrc, useTestimonials } from '../Clients'
import { DeckGL } from '../accountdeck/deckGL'
import '../accountdeck/accountdeck.css'
import '@fontsource/lobster'
// static Oswald: WebKit draws the variable one too thin (founder's iPhone)
import '@fontsource/oswald/500.css'
import '@fontsource/oswald/600.css'
import './reviewdeck.css'

/**
 * /social 'Client reviews' on desktop = the 'Dust' frame of the founder's reference reel (EM6CWlqPt), founder 23 Dec:
 * the review card solid in the middle, the cards beside it as drifting clouds of their own pixels.
 * The real, playable TestimonialCard sits exactly over the resting middle card.
 * Only one real review today: the side clouds are made of that same review and the deck stays still (lock).
 * From 2 reviews on it slides by itself like the reel (founder 23 Dec), pausing while a video plays; drag / arrows too.
 * No WebGL, no CORS or no review = `fallback`.
 */
const BG: [number, number, number] = [0xee / 255, 0xeb / 255, 0xf6 / 255]
const AW = 540
const AH = 960

function loadImg(src: string) {
  return new Promise<HTMLImageElement | null>((res) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.decoding = 'async'
    im.onload = () => res(im)
    im.onerror = () => res(null)
    im.src = src
  })
}

function art(im: HTMLImageElement) {
  const cv = document.createElement('canvas')
  cv.width = AW
  cv.height = AH
  const g = cv.getContext('2d')!
  g.fillStyle = '#0b0b10'
  g.fillRect(0, 0, AW, AH)
  const k = Math.max(AW / im.naturalWidth, AH / im.naturalHeight)
  const w = im.naturalWidth * k
  const h = im.naturalHeight * k
  g.drawImage(im, (AW - w) / 2, (AH - h) / 2, w, h)
  return cv
}

export function ReviewDeck({ fallback }: { fallback: ReactNode }) {
  const list = useTestimonials()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<DeckGL | null>(null)
  const [state, setState] = useState<'wait' | 'gl' | 'off'>(list.length ? 'wait' : 'off')
  const [idx, setIdx] = useState(0)
  const [moving, setMoving] = useState(false)
  const [box, setBox] = useState<{ l: number; t: number; w: number } | null>(null)
  const real = list.length
  const live = useRef<HTMLDivElement>(null)
  const placeRef = useRef<() => void>(() => {})

  // founder 23 Dec: 'see what we did' was cut on his phone (bigger system text). Centre the card AND its
  // caption in the stage: lift the deck by half the caption's real height, re-measured whenever it changes.
  const hasBox = box !== null
  useEffect(() => {
    const el = live.current
    if (!el || state !== 'gl') return
    const fit = () => {
      const cap = Math.max(0, el.offsetHeight - (el.offsetWidth * 16) / 9)
      engine.current?.setLift(cap / 2)
      placeRef.current()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [state, hasBox])

  useEffect(() => {
    if (!real || !canvas.current) return
    let dead = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let io: IntersectionObserver | null = null
    let ro: ResizeObserver | null = null
    let inView = false
    let unhold = () => {}
    const onVis = () => engine.current?.setVisible(!document.hidden && inView)
    const place = () => {
      const g = engine.current
      const s = stage.current
      if (!g || !s) return
      const r = g.middleRect()
      const b = s.getBoundingClientRect()
      setBox((o) => {
        const n = { l: r.left - b.left, t: r.top - b.top, w: r.width }
        return o && Math.abs(o.l - n.l) < 0.5 && Math.abs(o.t - n.t) < 0.5 && Math.abs(o.w - n.w) < 0.5 ? o : n
      })
    }
    placeRef.current = place
    void Promise.all(list.map(({ t }) => loadImg(posterSrc(t, 540)))).then((ims) => {
      if (dead || !canvas.current) return
      if (ims.some((im) => !im) || !DeckGL.supported()) return setState('off')
      const faces = ims.map((im) => art(im!))
      // the deck needs a card on each side: repeat the real ones in order (same review = same dust)
      const slots = Array.from({ length: Math.ceil(3 / real) * real }, (_, i) => faces[i % real]!)
      try {
        engine.current = new DeckGL({
          canvas: canvas.current,
          arts: slots,
          bg: BG,
          reduce,
          aspect: 9 / 16,
          auto: real > 1,
          lock: real === 1,
          drift: 2.2,
          keep: 1, // founder 23 Dec late: side dust = the card's shape in its colours, like the ref frame
          onIndex: (i) => setIdx(i % real),
          onOpen: () => {},
          onMove: (m) => setMoving(m),
        })
      } catch (err) {
        console.warn('[ReviewDeck] WebGL off, showing plain cards:', err)
        return setState('off')
      }
      engine.current.setMode('dust')
      engine.current.hideMiddle = true
      setState('gl')
      place()
      io = new IntersectionObserver(
        ([e]) => {
          inView = !!e?.isIntersecting
          onVis()
        },
        { rootMargin: '120px 0px' },
      )
      io.observe(stage.current!)
      ro = new ResizeObserver(() => {
        engine.current?.resize()
        place()
      })
      ro.observe(canvas.current)
      document.addEventListener('visibilitychange', onVis)
      // a playing review video holds the autoplay; it slides on again once the video stops
      const st = stage.current!
      const hold = (e: Event) => {
        if (!(e.target instanceof HTMLVideoElement)) return
        engine.current?.setPaused(e.type === 'play')
      }
      for (const ev of ['play', 'pause', 'ended']) st.addEventListener(ev, hold, true)
      unhold = () => ['play', 'pause', 'ended'].forEach((ev) => st.removeEventListener(ev, hold, true))
    })
    return () => {
      dead = true
      unhold()
      io?.disconnect()
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      engine.current?.destroy()
      engine.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real])

  if (state === 'off') return <>{fallback}</>
  const cur = list[idx] ?? list[0]!
  return (
    <div className="rd-stage" ref={stage} data-testid="review-deck">
      <canvas ref={canvas} className={`ad-gl ad-canvas ${state === 'gl' ? 'is-ready' : ''}`} aria-hidden />
      {state === 'gl' && box && (
        <div ref={live} className="rd-live" style={{ left: box.l, top: box.t, width: box.w, opacity: moving ? 0 : 1 }}>
          <TestimonialCard key={cur.t.id} item={cur.t} client={cur.client} />
        </div>
      )}
      {real > 1 && state === 'gl' && (
        <div className="rd-nav">
          <button type="button" onClick={() => engine.current?.go(-1)} aria-label="Previous review">
            ‹
          </button>
          <button type="button" onClick={() => engine.current?.go(1)} aria-label="Next review">
            ›
          </button>
        </div>
      )}
    </div>
  )
}
