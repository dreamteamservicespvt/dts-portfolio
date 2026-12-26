import '@fontsource/outfit/600.css'
import '@fontsource/outfit/700.css'
import { Armchair, ArrowRight, Hand, LocateFixed, Play, SkipForward, Undo2, VolumeX, X } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent, useCallback, useEffect, useRef, useState } from 'react'
import filmsJson from '../../data/cinematic.json'
import { useLang } from '../../i18n/lang'
import { SectionHead, WaButton } from '../ui'
import { COLS, Hall, ROWS, ROW_NAMES, SIDE, type Seat, seatName } from './hall'
import './theatre.css'

/*
  /cinematic = the founder's reference reel (3D cinema hall): the camera looks back at the seats, turns round to the
  screen, you drag to look around, the seat map opens from above, and a tap on a seat sits you there.
  The film is the real YouTube player, standing in the 3D hall behind a see-through hole in the canvas (see hall.ts).
*/

interface Film {
  id: string
  title: string
  /** the client it was made for */
  by?: string
}
const FILMS = filmsJson as Film[]
const BEST: Seat = { row: 4, col: SIDE }
const INTRO_KEY = 'dts.ci.intro'
const YT = 'https://www.youtube-nocookie.com'

const EN = {
  h1: 'Cinematic ad films in a 3D theatre',
  stage: '3D cinema hall. Use the left and right arrow keys to look around.',
  now: 'Now showing',
  play: 'Play',
  skip: 'Skip intro',
  drag: 'Drag to look around',
  choose: 'Choose your seat',
  change: 'Change seat',
  hall: 'Hall view',
  back: 'Back to screen',
  sound: 'Tap for sound',
  screen: 'Screen',
  mapSub: 'Tap a seat to see the screen from there',
  close: 'Close seat map',
  row: 'Row',
  seat: 'Seat',
  films: 'Now showing',
  filmsSub: 'Tap a film. It plays on the big screen.',
  want: 'I want a cinematic ad',
  ctaTitle: 'Your business on the big screen',
  ctaSub: 'We write, make and deliver cinematic ad films. Tell us about your business on WhatsApp.',
  wa: 'Hi Dream Team Services, I saw your 3D theatre. I want a cinematic ad for my business.',
}
const TE: typeof EN = {
  h1: '3D థియేటర్‌లో సినిమాటిక్ యాడ్ ఫిల్మ్స్',
  stage: '3D సినిమా హాల్. చుట్టూ చూడటానికి ఎడమ, కుడి బాణం కీలు వాడండి.',
  now: 'ఇప్పుడు ఆడుతోంది',
  play: 'ప్లే చేయండి',
  skip: 'ఇంట్రో వదిలేయండి',
  drag: 'చుట్టూ చూడటానికి జరపండి',
  choose: 'మీ సీటు ఎంచుకోండి',
  change: 'సీటు మార్చండి',
  hall: 'హాల్ వ్యూ',
  back: 'స్క్రీన్ వైపు',
  sound: 'సౌండ్ కోసం నొక్కండి',
  screen: 'స్క్రీన్',
  mapSub: 'ఏ సీటు నొక్కితే అక్కడి నుంచి స్క్రీన్ కనిపిస్తుంది',
  close: 'సీట్ మ్యాప్ మూసేయండి',
  row: 'వరుస',
  seat: 'సీటు',
  films: 'ఇప్పుడు ఆడుతున్నవి',
  filmsSub: 'ఒక ఫిల్మ్ నొక్కండి. పెద్ద స్క్రీన్ మీద ప్లే అవుతుంది.',
  want: 'నాకు సినిమాటిక్ యాడ్ కావాలి',
  ctaTitle: 'మీ బిజినెస్ పెద్ద స్క్రీన్ మీద',
  ctaSub: 'కథ రాయడం నుంచి ఫైనల్ వీడియో వరకు మేమే చేస్తాం. మీ బిజినెస్ గురించి WhatsApp లో చెప్పండి.',
  wa: EN.wa,
}

const poster = (id: string) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
/** not every video has the big picture (YouTube then sends a grey 120 px one): step down to the next size */
const SIZES = ['maxresdefault', 'sddefault', 'hqdefault']
const checkPoster = (e: SyntheticEvent<HTMLImageElement>) => {
  const el = e.currentTarget
  if (e.type === 'load' && el.naturalWidth > 120) return
  const i = SIZES.findIndex((s) => el.src.includes(s))
  if (i >= 0 && i < SIZES.length - 1) el.src = el.src.replace(SIZES[i], SIZES[i + 1])
}

type Phase = 'intro' | 'hall' | 'map' | 'seat'

export function Theatre() {
  const { lang } = useLang()
  const x = lang === 'te' ? TE : EN
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const chooseRef = useRef<HTMLButtonElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const hall = useRef<Hall | null>(null)
  const base = useRef({ w: 1280, h: 720 })
  const drag = useRef({ id: -1, x: 0, y: 0, x0: 0, y0: 0, v: 0, on: false, moved: false })
  const fling = useRef(0)

  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && window.innerWidth < 700)
  const [phase, setPhase] = useState<Phase>('intro')
  const [mapOn, setMapOn] = useState(false)
  const [seat, setSeat] = useState<Seat | null>(null)
  const [film, setFilm] = useState(0)
  const [on, setOn] = useState(false)
  const [running, setRunning] = useState(false)
  const [muted, setMuted] = useState(false)
  const [turned, setTurned] = useState(false)
  const [hint, setHint] = useState(true)
  const f = FILMS[film]

  // ---------- the hall ----------
  useEffect(() => {
    const stage = stageRef.current
    const cv = canvasRef.current
    if (!stage || !cv) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let gone = false
    let h: Hall | null = null
    let poll = 0
    const ro = new ResizeObserver(() => size())
    const io = new IntersectionObserver(([e]) => h?.setLive(e.isIntersecting))
    const size = () => {
      setSmall(stage.clientWidth < 700)
      h?.resize(stage.clientWidth, stage.clientHeight)
    }
    const boot = () => {
      if (gone) return
      try {
        h = new Hall(cv, reduce)
      } catch {
        setFlat(true)
        setPhase('hall')
        return
      }
      hall.current = h
      h.onFrame = () => {
        const s = screenRef.current
        if (!s || !h) return
        const m = h.screenMatrix(base.current.w, base.current.h)
        s.style.visibility = m ? 'visible' : 'hidden'
        if (m) s.style.transform = m
      }
      ro.observe(stage)
      io.observe(stage)
      size()
      setReady(true)
      let seen = reduce
      try {
        seen = seen || !!sessionStorage.getItem(INTRO_KEY)
        sessionStorage.setItem(INTRO_KEY, '1')
      } catch {
        /* private mode: the intro just plays again */
      }
      if (seen) {
        setPhase('hall')
        return
      }
      // the site's own logo opening plays first on a direct visit
      const go = () => {
        if (gone) return
        if (document.querySelector('[data-testid=intro]')) poll = window.setTimeout(go, 120)
        else h?.intro(() => setPhase((p) => (p === 'intro' ? 'hall' : p)))
      }
      go()
    }
    // the wall sign is painted with the site font: wait for it, but never for long
    void Promise.race([document.fonts.load('700 200px Outfit'), new Promise((r) => setTimeout(r, 1500))]).then(boot, boot)
    window.dispatchEvent(new Event('dts:stage'))
    return () => {
      gone = true
      window.clearTimeout(poll)
      cancelAnimationFrame(fling.current)
      ro.disconnect()
      io.disconnect()
      h?.dispose()
      hall.current = null
      window.dispatchEvent(new Event('dts:stage'))
    }
  }, [])

  // the player is laid out at a fixed size and scaled by the hall: smaller on phones, so YouTube's buttons stay big
  useEffect(() => {
    base.current = small ? { w: 480, h: 270 } : { w: 1280, h: 720 }
    hall.current?.invalidate()
  }, [small])
  useEffect(() => hall.current?.setHouse(running ? 0 : 1), [running, ready])

  // ---------- YouTube ----------
  const tell = useCallback((func: string, args: unknown[] = []) => {
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT)
  }, [])
  useEffect(() => {
    if (!on) return
    let heard = false
    let started = false
    const hello = window.setInterval(() => {
      if (heard) return window.clearInterval(hello)
      frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'ci', channel: 'widget' }), YT)
    }, 250)
    // sound was refused (some phones): start silent and offer a big sound button
    const quiet = window.setTimeout(() => {
      if (started || !heard) return
      setMuted(true)
      tell('mute')
      tell('playVideo')
    }, 3500)
    const hear = (e: globalThis.MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || typeof e.data !== 'string') return
      heard = true
      try {
        const d = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number } }
        const st = d.event === 'onStateChange' ? (d.info as number) : typeof d.info === 'object' ? d.info?.playerState : undefined
        if (st === undefined) return
        // auto-captions ("[music]") spoil the big screen: off at the start, the player's CC button still turns them on
        if (st === 1 && !started) tell('unloadModule', ['captions'])
        if (st === 1) started = true
        setRunning(st === 1 || st === 3)
        if (st === 0) setOn(false)
      } catch {
        /* not a player message */
      }
    }
    window.addEventListener('message', hear)
    return () => {
      window.clearInterval(hello)
      window.clearTimeout(quiet)
      window.removeEventListener('message', hear)
      setRunning(false)
      setMuted(false)
    }
  }, [on, film, tell])

  // ---------- moves ----------
  const sit = useCallback((s: Seat) => {
    setSeat(s)
    setMapOn(false)
    setPhase('seat')
    setTurned(false)
    hall.current?.toSeat(s)
  }, [])
  const play = useCallback(() => {
    setOn(true)
    if (hall.current && !seat) sit(BEST)
  }, [seat, sit])
  const openMap = () => {
    setPhase('map')
    setTurned(false)
    hall.current?.toMap(() => setMapOn(true))
  }
  const closeMap = useCallback(() => {
    setMapOn(false)
    if (seat) sit(seat)
    else {
      setPhase('hall')
      hall.current?.toHall()
    }
    requestAnimationFrame(() => chooseRef.current?.focus({ preventScroll: true }))
  }, [seat, sit])
  const toHall = () => {
    setSeat(null)
    setPhase('hall')
    setTurned(false)
    hall.current?.toHall()
  }
  const pickFilm = (i: number) => {
    setFilm(i)
    play()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stageRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  useEffect(() => {
    if (!mapOn) return
    mapRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && closeMap()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [mapOn, closeMap])

  // ---------- drag ----------
  const free = phase === 'hall' || phase === 'seat'
  const down = (e: PointerEvent<HTMLDivElement>) => {
    cancelAnimationFrame(fling.current)
    if (!free || e.button || (e.target as Element).closest('.ci-ui button, .ci-ui a')) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, v: 0, on: false, moved: false }
  }
  const moveTo = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 7) return
      d.on = d.moved = true
      // capture only once it is a drag, so a plain tap still reaches the play button
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.classList.add('is-drag')
      setHint(false)
    }
    const dx = e.clientX - d.x
    hall.current?.turn(dx, e.pointerType === 'touch' ? 0 : e.clientY - d.y)
    d.v = d.v * 0.6 + dx * 0.4
    d.x = e.clientX
    d.y = e.clientY
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    if (!d.on) return
    d.on = false
    e.currentTarget.classList.remove('is-drag')
    let v = Math.max(-40, Math.min(40, d.v))
    const glide = () => {
      v *= 0.93
      hall.current?.turn(v, 0)
      if (Math.abs(v) > 0.3) fling.current = requestAnimationFrame(glide)
      else setTurned(!!hall.current?.turned)
    }
    glide()
  }
  const click = (e: MouseEvent<HTMLDivElement>) => {
    const el = e.target as Element
    if (drag.current.moved) {
      drag.current.moved = false
      return
    }
    if (el.closest('.ci-ui button, .ci-ui a') || !free) return
    const r = e.currentTarget.getBoundingClientRect()
    // detail 0 = the keyboard pressed the play button
    const s = e.detail ? hall.current?.pick(e.clientX - r.left, e.clientY - r.top) : null
    if (s) sit(s)
    else if (el.closest('.ci-screen')) {
      if (!on) play()
      else tell(running ? 'pauseVideo' : 'playVideo')
    }
  }
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !free) return
    const dx = e.key === 'ArrowLeft' ? 70 : e.key === 'ArrowRight' ? -70 : 0
    if (!dx) return
    e.preventDefault()
    hall.current?.turn(dx, 0)
    setTurned(!!hall.current?.turned)
  }

  /** arrow keys walk the seat map */
  const mapKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const b = (e.target as HTMLElement).dataset
    if (b.r === undefined || b.c === undefined) return
    const go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]
    if (!go) return
    e.preventDefault()
    const r = Math.max(0, Math.min(ROWS - 1, +b.r + go[0]))
    const c = Math.max(0, Math.min(COLS - 1, +b.c + go[1]))
    mapRef.current?.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`)?.focus()
  }
  const focusSeat = seat ?? BEST

  return (
    <div className="ci" data-hdr="#03050b" lang={lang}>
      <h1 className="sr-only">{x.h1}</h1>
      <div
        id="ci-stage"
        ref={stageRef}
        className={`ci-stage ${flat ? 'is-flat' : ''} ${ready ? 'is-ready' : ''}`}
        role="group"
        aria-label={x.stage}
        tabIndex={0}
        data-testid="theatre"
        data-phase={mapOn ? 'map-open' : phase}
        data-running={running || undefined}
        onPointerDown={down}
        onPointerMove={moveTo}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={click}
        onKeyDown={keys}
      >
        <div ref={screenRef} className="ci-screen" style={flat ? undefined : { width: small ? 480 : 1280, height: small ? 270 : 720 }}>
          <img key={`p-${f.id}`} src={poster(f.id)} alt="" draggable={false} onLoad={checkPoster} onError={checkPoster} />
          {on ? (
            <iframe
              key={f.id}
              ref={frameRef}
              src={`${YT}/embed/${f.id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
              title={f.title}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              data-testid="theatre-player"
              // seated = watching: the player's own buttons work. In the hall view a drag may start on the screen.
              style={{ pointerEvents: flat || phase === 'seat' ? 'auto' : 'none' }}
            />
          ) : (
            <button type="button" className="ci-play" aria-label={`${x.play}: ${f.title}`} data-testid="theatre-play">
              <Play fill="currentColor" strokeWidth={0} />
            </button>
          )}
        </div>
        {!flat && <canvas ref={canvasRef} className="ci-canvas" aria-hidden />}

        <div className="ci-ui">
          {phase === 'intro' && ready && (
            <button type="button" className="ci-chip ci-skip" onClick={() => hall.current?.skip()} data-testid="theatre-skip">
              {x.skip} <SkipForward size={16} />
            </button>
          )}
          {muted && on && (
            <button
              type="button"
              className="ci-chip ci-sound"
              onClick={() => {
                tell('unMute')
                tell('setVolume', [100])
                tell('playVideo')
                setMuted(false)
              }}
            >
              <VolumeX size={18} /> {x.sound}
            </button>
          )}
          {free && (
            <div className="ci-bar">
              <div className="ci-info">
                <span>{seat ? `${x.row} ${ROW_NAMES[seat.row]} · ${x.seat} ${seat.col + 1}` : x.now}</span>
                <b>{f.title}</b>
                {f.by && <small>{f.by}</small>}
              </div>
              {!flat && (
                <div className="ci-acts">
                  {turned ? (
                    <button
                      type="button"
                      className="ci-chip"
                      onClick={() => {
                        hall.current?.recentre()
                        setTurned(false)
                      }}
                      data-testid="theatre-back"
                    >
                      <LocateFixed size={17} /> {x.back}
                    </button>
                  ) : (
                    seat && (
                      <button type="button" className="ci-chip" onClick={toHall} data-testid="theatre-hall">
                        <Undo2 size={17} /> {x.hall}
                      </button>
                    )
                  )}
                  <button ref={chooseRef} type="button" className="ci-pill" onClick={openMap} data-testid="theatre-choose">
                    <Armchair size={19} /> {seat ? x.change : x.choose}
                  </button>
                </div>
              )}
            </div>
          )}
          {free && hint && !flat && !on && (
            <p className="ci-hint">
              <Hand size={16} /> {x.drag}
            </p>
          )}

          {phase === 'map' && (
            <div className={`ci-map ${mapOn ? 'is-on' : ''}`} role="dialog" aria-label={x.choose} aria-hidden={!mapOn} data-testid="seat-map">
              <div className="ci-map-in">
                <header>
                  <div>
                    <h2>{x.choose}</h2>
                    <p>{x.mapSub}</p>
                  </div>
                  <button type="button" className="ci-x" onClick={closeMap} aria-label={x.close} data-testid="seat-map-close">
                    <X size={20} />
                  </button>
                </header>
                <div className="ci-arc" aria-hidden>
                  <svg viewBox="0 0 400 26" preserveAspectRatio="none">
                    <path d="M4 24 Q200 -12 396 24" />
                  </svg>
                  <span>{x.screen}</span>
                </div>
                <div className="ci-seats" ref={mapRef} onKeyDown={mapKeys}>
                  {Array.from({ length: ROWS }, (_, r) => (
                    <div className="ci-row" key={r}>
                      <i aria-hidden>{ROW_NAMES[r]}</i>
                      {Array.from({ length: COLS }, (_, c) => {
                        const sel = seat?.row === r && seat.col === c
                        return (
                          <button
                            key={c}
                            type="button"
                            className={`ci-seat ${c === SIDE ? 'is-aisle' : ''} ${sel ? 'is-sel' : ''}`}
                            aria-label={`${x.row} ${ROW_NAMES[r]}, ${x.seat} ${c + 1}`}
                            aria-pressed={sel}
                            tabIndex={focusSeat.row === r && focusSeat.col === c ? 0 : -1}
                            data-r={r}
                            data-c={c}
                            data-testid={`seat-${seatName({ row: r, col: c })}`}
                            onClick={() => sit({ row: r, col: c })}
                          >
                            <span>{c + 1}</span>
                          </button>
                        )
                      })}
                      <i aria-hidden>{ROW_NAMES[r]}</i>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="ci-more container-x">
        <SectionHead title={x.films} sub={x.filmsSub} />
        <ul className="ci-films">
          {FILMS.map((m, i) => (
            <li key={m.id}>
              <button type="button" className={`ci-film ${i === film ? 'is-on' : ''}`} aria-pressed={i === film} onClick={() => pickFilm(i)} data-testid={`film-${i}`}>
                <span className="ci-film-pic">
                  <img src={poster(m.id)} alt="" loading="lazy" decoding="async" width={640} height={360} onLoad={checkPoster} onError={checkPoster} />
                  <span className="ci-film-play" aria-hidden>
                    <Play size={20} fill="currentColor" strokeWidth={0} />
                  </span>
                </span>
                <b>{m.title}</b>
                {m.by && <small>{m.by}</small>}
              </button>
            </li>
          ))}
        </ul>
        <div className="ci-cta" id="ci-cta">
          <div>
            <h2>{x.ctaTitle}</h2>
            <p>{x.ctaSub}</p>
          </div>
          <div className="ci-cta-acts">
            <WaButton size="lg" text={x.wa} label={x.want} data-testid="theatre-wa" />
            <a className="ci-chip" href="/ads">
              {lang === 'te' ? 'యాడ్ ధరలు' : 'Ad prices'} <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
