import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent } from 'react'
import { Pause, Play } from 'lucide-react'
import CineButton from './CineButton'

export type DeckFilm = { id: string; title: string; by?: string; /** which part of the wide picture the square card shows, 0 = left, 100 = right */ at?: number; /** cuts off black bars inside the picture */ zoom?: number }
type Props = {
  films: DeckFilm[]
  /** the film on the big screen */
  current: number
  poster: (id: string) => string
  checkPoster: (e: SyntheticEvent<HTMLImageElement>) => void
  wantText: (f: DeckFilm) => string
  onPick: (i: number) => void
  t: { wantThis: string; stop: string; go: string; plays: string }
}

/*
  The founder's reference reel (27 Dec), measured frame by frame: the cards stand on a ring, one in front. Every 1.5 seconds the
  ring turns by one card: right, front, left, behind. All lengths below are in card widths.
*/
const STEP = 1500
const MOVE = 1430
const RX = 0.919
const RZ = 1.946
const TILT = 12.4
/** after a finger let go, the deck waits this long before it moves by itself again */
const REST = 3500

/** the reel's speed curve: cubic-bezier(0.712, 0, 0, 0.871) */
function ease(x: number) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let a = 0
  let b = 1
  for (let i = 0; i < 22; i++) {
    const m = (a + b) / 2
    if (3 * m * (1 - m) * (1 - m) * 0.712 + m * m * m < x) a = m
    else b = m
  }
  const u = (a + b) / 2
  return 3 * u * u * (1 - u) * 0.871 + u * u * u
}
const mod = (a: number, n: number) => ((a % n) + n) % n

export default function FilmDeck({ films, current, poster, checkPoster, wantText, onPick, t }: Props) {
  const n = films.length
  const box = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLUListElement>(null)
  const [front, setFront] = useState(0)
  const [stopped, setStopped] = useState(false)
  const m = useRef({ pos: 0, from: 0, to: 0, t: 0, ms: MOVE, moving: false, wait: 0, raf: 0, seen: false, over: false, focus: false, held: false, stopped: false, reduce: false })
  const drag = useRef({ id: -1, x: 0, y: 0, pos: 0, on: false, moved: false, v: 0, last: 0 })

  const draw = useCallback(() => {
    const cards = ring.current?.children
    if (!cards) return
    const { pos } = m.current
    for (let i = 0; i < n; i++) {
      let d = mod(i - pos, n)
      if (d > n / 2) d -= n
      const a = (d / n) * Math.PI * 2
      const el = cards[i] as HTMLElement
      const tilt = -Math.sign(a) * TILT * Math.sin(Math.min(1.35 * Math.abs(a), Math.PI))
      el.style.transform = `translate3d(calc(var(--s) * ${(RX * Math.sin(a)).toFixed(4)}), 0, calc(var(--s) * ${(-RZ * (1 - Math.cos(a))).toFixed(4)})) rotateY(${tilt.toFixed(3)}deg)`
      el.style.zIndex = String(Math.round(1000 + 900 * Math.cos(a)))
    }
    setFront(mod(Math.round(pos), n))
  }, [n])

  const tick = useCallback(
    (now: number) => {
      const s = m.current
      s.raf = 0
      if (s.moving) {
        const u = (now - s.t) / s.ms
        s.pos = s.from + (s.to - s.from) * ease(u)
        if (u >= 1) {
          s.moving = false
          s.pos = s.to = mod(s.to, n)
          s.wait = Math.max(s.wait, now + STEP - MOVE)
        }
        draw()
      }
      const free = s.seen && !s.over && !s.focus && !s.held && !s.stopped && !s.reduce && n > 1
      if (!s.moving && free && now >= s.wait) Object.assign(s, { from: s.pos, to: Math.round(s.pos) + 1, t: now, ms: MOVE, moving: true })
      if (s.moving || free) s.raf = requestAnimationFrame(tick)
    },
    [draw, n],
  )
  const kick = useCallback(() => {
    if (!m.current.raf) m.current.raf = requestAnimationFrame(tick)
  }, [tick])

  /** turn to a place on the ring */
  const turnTo = useCallback(
    (to: number, ms = 620) => {
      const s = m.current
      if (s.reduce) {
        s.pos = s.to = mod(to, n)
        s.moving = false
        draw()
        return
      }
      Object.assign(s, { from: s.pos, to, t: performance.now(), ms, moving: Math.abs(to - s.pos) > 0.001 })
      kick()
    },
    [draw, kick, n],
  )
  /** the shorter way round to card i */
  const bring = (i: number) => {
    let d = mod(i - m.current.pos, n)
    if (d > n / 2) d -= n
    turnTo(m.current.pos + d)
  }

  useEffect(() => {
    const s = m.current
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => {
      s.reduce = mq.matches
      kick()
    }
    motion()
    draw()
    const io = new IntersectionObserver(
      ([e]) => {
        s.seen = e.isIntersecting
        kick()
      },
      { threshold: 0.25 },
    )
    if (box.current) io.observe(box.current)
    mq.addEventListener('change', motion)
    return () => {
      io.disconnect()
      mq.removeEventListener('change', motion)
      cancelAnimationFrame(s.raf)
      s.raf = 0
    }
  }, [draw, kick])

  const set = (k: 'over' | 'focus' | 'held', v: boolean) => {
    m.current[k] = v
    kick()
  }

  // ---------- a finger or the mouse turns the ring ----------
  const down = (e: PointerEvent<HTMLUListElement>) => {
    if (e.button) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pos: m.current.pos, on: false, moved: false, v: 0, last: e.clientX }
    set('held', true)
  }
  const move = (e: PointerEvent<HTMLUListElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (!d.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return
      d.on = d.moved = true
      d.pos = m.current.pos
      d.x = e.clientX
      m.current.moving = false
      ring.current?.setPointerCapture(e.pointerId)
      return
    }
    d.v = d.v * 0.6 + (e.clientX - d.last) * 0.4
    d.last = e.clientX
    m.current.pos = d.pos - dx / ((ring.current?.clientHeight ?? 300) * 0.9)
    draw()
  }
  const up = (e: PointerEvent<HTMLUListElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    m.current.wait = performance.now() + (e.pointerType === 'mouse' ? 0 : REST)
    if (d.on) {
      const p = m.current.pos
      turnTo(Math.abs(d.v) > 2.5 ? (d.v < 0 ? Math.ceil(p) : Math.floor(p)) : Math.round(p), 480)
      d.on = false
    }
    set('held', false)
  }
  const pick = (i: number) => (e: MouseEvent) => {
    if (drag.current.moved && e.detail) return
    bring(i)
    onPick(i)
  }
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const i = mod(front + d, n)
    ;(ring.current?.children[i]?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={box}
      className="ci-deck"
      data-testid="film-deck"
      data-front={front}
      onPointerEnter={(e) => e.pointerType === 'mouse' && set('over', true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && set('over', false)}
    >
      <ul ref={ring} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
        {films.map((f, i) => (
          <li key={f.id}>
            <button
              type="button"
              aria-pressed={i === current}
              aria-label={`${f.title}${f.by ? `, ${f.by}` : ''}. ${t.plays}`}
              onClick={pick(i)}
              onFocus={(e) => {
                if (!e.currentTarget.matches(':focus-visible')) return
                set('focus', true)
                bring(i)
              }}
              onBlur={() => set('focus', false)}
              data-testid={`film-${i}`}
            >
              <img src={poster(f.id)} alt="" loading="lazy" decoding="async" draggable={false} style={{ objectPosition: `${f.at ?? 50}% 50%`, transform: f.zoom ? `scale(${f.zoom})` : undefined }} onLoad={checkPoster} onError={checkPoster} />
              <span>
                <i aria-hidden />
                {String(i + 1).padStart(3, '0')} / {f.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="ci-deck-bar">
        <div>
          {films.map((f, i) => (
            <div key={f.id} className={i === front ? 'is-on' : ''}>
              <p>
                <b>{f.title}</b>
                {f.by && <small>{f.by}</small>}
              </p>
              <CineButton wa={wantText(f)} data-testid={`film-wa-${i}`}>
                {t.wantThis}
              </CineButton>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="ci-deck-stop"
          aria-label={stopped ? t.go : t.stop}
          onClick={() => {
            m.current.stopped = !stopped
            m.current.wait = 0
            setStopped(!stopped)
            kick()
          }}
          data-testid="deck-stop"
        >
          {stopped ? <Play size={16} fill="currentColor" strokeWidth={0} /> : <Pause size={16} fill="currentColor" strokeWidth={0} />}
        </button>
      </div>
    </div>
  )
}
