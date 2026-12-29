import '@fontsource/outfit/600.css'
import '@fontsource/outfit/700.css'
import { Armchair, Hand, LocateFixed, Play, Pointer, SkipForward, Undo2, VolumeX, X } from 'lucide-react'
import { type CSSProperties, Fragment, type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent, useCallback, useEffect, useRef, useState } from 'react'
import filmsJson from '../../data/cinematic.json'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'
import { shown } from '../../lib/pageVideos'
import { waTo } from '../../lib/site'
import { WhatsAppIcon } from '../../lib/brandIcons'
import { Reveal } from '../ui'
import FilmDeck from './FilmDeck'
import MiniTheatre from './MiniTheatre'
import { COLS, Hall, LOW, type Layout, ROWS, SIDE, type Seat, type SeatSpots, layoutOf, mapSeat, rowName, seatNo } from './hall'
import '@fontsource-variable/instrument-sans'
import '@fontsource/tiro-telugu'
import './theatre.css'
import './more.css'

/*
  /cinematic = the founder's reference reel (3D cinema hall): the camera looks back at the seats, turns round to the
  screen, you drag to look around, the camera rises over the seats, and a tap on one of them sits you there.
  The film is the real YouTube player, standing in the 3D hall behind a see-through hole in the canvas (see hall.ts).
*/

interface Film {
  id: string
  title: string
  /** the client it was made for */
  by?: string
  /** which part of the wide picture the square card shows (0 left, 100 right), and a zoom that cuts black bars off */
  at?: number
  zoom?: number
}
const FILMS = filmsJson as Film[]
/** where Play from the hall view sits you: fifth row from the screen, by the aisle, as high as the middle of the film */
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
  tap: 'Tap screen for full experience',
  tapBack: 'Tap again for buttons',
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
  filmsHead: ['Now', 'Showing'],
  filmsSub: ['Tap a film. It plays on', 'the big screen.'],
  wantThis: 'I want this ad',
  deck: { wantThis: 'I want this ad', stop: 'Stop the moving films', go: 'Move the films again', plays: 'Play on the big screen' },
  mini: {
    pre: 'Dream Team Services presents',
    head: ['Your business', 'on the big', 'screen'],
    sub: 'We write, make and deliver cinematic ad films. Tell us about your business on WhatsApp.',
    want: 'I want a cinematic ad',
    prices: 'Ad prices',
    bill: [
      ['Starring', 'Your business AD'],
      ['A film by', 'Dream Team Services'],
    ] as [string, string][],
  },
  wa: 'Hi Dream Team Services, I saw your 3D theatre. I want a cinematic ad for my business.',
}
const TE: typeof EN = {
  h1: '3D థియేటర్‌లో సినిమాటిక్ యాడ్ ఫిల్మ్స్',
  stage: '3D సినిమా హాల్. చుట్టూ చూడటానికి ఎడమ, కుడి బాణం కీలు వాడండి.',
  now: 'ఇప్పుడు ఆడుతోంది',
  play: 'ప్లే చేయండి',
  skip: 'ఇంట్రో వదిలేయండి',
  drag: 'చుట్టూ చూడటానికి జరపండి',
  tap: 'పూర్తి అనుభూతి కోసం స్క్రీన్ నొక్కండి',
  tapBack: 'బటన్ల కోసం మళ్ళీ నొక్కండి',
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
  filmsHead: ['ఇప్పుడు', 'ఆడుతున్నవి'],
  filmsSub: ['ఒక ఫిల్మ్ నొక్కండి.', 'పెద్ద స్క్రీన్ మీద ప్లే అవుతుంది.'],
  wantThis: 'నాకు ఈ యాడ్ కావాలి',
  deck: { wantThis: 'నాకు ఈ యాడ్ కావాలి', stop: 'ఫిల్మ్‌లు కదలకుండా ఆపండి', go: 'ఫిల్మ్‌లు మళ్లీ కదిలించండి', plays: 'పెద్ద స్క్రీన్ మీద ప్లే చేయండి' },
  mini: {
    pre: 'Dream Team Services సమర్పించు',
    head: ['మీ బిజినెస్', 'పెద్ద స్క్రీన్', 'మీద'],
    sub: 'కథ రాయడం నుంచి ఫైనల్ వీడియో వరకు మేమే చేస్తాం. మీ బిజినెస్ గురించి WhatsApp లో చెప్పండి.',
    want: 'నాకు సినిమాటిక్ యాడ్ కావాలి',
    prices: 'యాడ్ ధరలు',
    bill: [
      ['హీరో', 'మీ బిజినెస్'],
      ['నిర్మాణం', 'Dream Team Services'],
    ],
  },
  wa: EN.wa,
}

/** "I want this ad": the WhatsApp message names the film and carries its link (same wording as the Ads page) */
const wantText = (f: Film) =>
  `Hi Dream Team Services, I saw your cinematic ad "${f.title}"${f.by ? ` (${f.by})` : ''} on your website. I want an ad like this for my business.\n\nVideo: https://youtu.be/${f.id}`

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

/** round scales at which the player may be drawn, each with the step its height must have to have a whole middle */
const SCALES: [number, number][] = [[0.25, 8], [0.5, 4], [0.75, 8], [1, 2], [1.5, 4], [2, 2], [2.5, 4], [3, 2], [4, 2]]

/** the scale Chrome picks for a frame inside a 3D element: the size of its first pixel on the page */
function pixelScale(css: string | null) {
  if (!css) return 0
  const m = new DOMMatrix(css)
  const at = (x: number, y: number) => {
    const p = m.transformPoint(new DOMPoint(x, y))
    return [p.x / p.w, p.y / p.w]
  }
  const pts = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
  const span = (i: number) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]))
  return Math.max(span(0), span(1))
}


/*
  Chrome's F12 phone mode lays another site's frame out too small (laptop pixel ratio / the pretended one: 1.5 / 2 = 75 %)
  and leaves the rest of its box black, so the film did not fill the screen there. A sandboxed frame of our own gets the
  same treatment, so its width tells how much; the player's box is then made larger by that. Always 1 on real phones.
*/
const PROBE = 200
function useFrameScale(on: boolean) {
  const [k, setK] = useState(1)
  useEffect(() => {
    if (!on) return
    const f = document.createElement('iframe')
    f.setAttribute('sandbox', 'allow-scripts')
    f.setAttribute('aria-hidden', 'true')
    f.tabIndex = -1
    f.style.cssText = `position:fixed;left:0;top:0;width:${PROBE}px;height:20px;border:0;opacity:0;pointer-events:none;z-index:-1`
    // on a busy computer Chrome shrinks the frame late and without a resize event: ask again for some seconds
    f.srcdoc = '<script>const s=()=>parent.postMessage({ciWidth:innerWidth},"*");s();addEventListener("resize",s);for(const t of[400,1e3,2e3,3500,5500,8e3])setTimeout(s,t)</script>'
    const hear = (e: globalThis.MessageEvent) => {
      const w = e.source === f.contentWindow ? (e.data as { ciWidth?: number }).ciWidth : 0
      if (w) setK(Math.abs(w - PROBE) < 4 ? 1 : Math.max(0.3, Math.min(3, w / PROBE)))
    }
    window.addEventListener('message', hear)
    document.body.append(f)
    return () => {
      window.removeEventListener('message', hear)
      f.remove()
    }
  }, [on])
  return k
}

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
  /** the player's own size: a little bigger than the screen, so that its middle falls on a whole pixel (see fit) */
  const [pad, setPad] = useState<{ w: number; h: number; x: number; y: number } | null>(null)
  const fitRef = useRef<() => void>(() => {})
  const drag = useRef({ id: -1, x: 0, y: 0, x0: 0, y0: 0, v: 0, on: false, moved: false })
  const fling = useRef(0)

  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight * 1.4) < 700)
  const smallRef = useRef(small)
  /** where the buttons go while you sit */
  const [lay, setLay] = useState<Layout>('tall')
  /** more than half of the hall is on the page's screen */
  const [seen, setSeen] = useState(true)
  const [low, setLow] = useState(false)
  const [phase, setPhase] = useState<Phase>('intro')
  /** where the seats are in the picture from above; null while the camera is on its way */
  const [spots, setSpots] = useState<SeatSpots | null>(null)
  const mapOn = !!spots
  // the free room left of the seats: the map's heading goes there when it fits
  const gapRef = useRef(0)
  if (spots) gapRef.current = Math.round(Math.min(...[0, COLS - 1, (ROWS - 1) * COLS, ROWS * COLS - 1].map((i) => spots.at[i].x)) - spots.w / 2)
  const mapGap = gapRef.current
  const [seat, setSeat] = useState<Seat | null>(null)
  const [film, setFilm] = useState(0)
  const [on, setOn] = useState(false)
  const [running, setRunning] = useState(false)
  const [muted, setMuted] = useState(false)
  const [turned, setTurned] = useState(false)
  const [hint, setHint] = useState(true)
  /** phones: a tap put the buttons away, the next tap brings them back (like a reel) */
  const [clean, setClean] = useState(false)
  /** the tap hint: 0 = never tapped, 1 = just put away for the first time ("tap again"), 2 = knows it */
  const [taps, setTaps] = useState(0)
  const films = shown(FILMS, useContent().hiddenVideos)
  const f = films[film] ?? films[0] ?? FILMS[0]

  // ---------- the hall ----------
  useEffect(() => {
    const stage = stageRef.current
    const cv = canvasRef.current
    if (!stage || !cv) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let gone = false
    let h: Hall | null = null
    let poll = 0
    let still = 0
    const ro = new ResizeObserver(() => size())
    const io = new IntersectionObserver(([e]) => {
      h?.setLive(e.isIntersecting)
      setSeen(e.intersectionRatio > 0.5)
    }, { threshold: [0, 0.5] })
    const size = () => {
      setSmall(Math.min(stage.clientWidth, stage.clientHeight * 1.4) < 700)
      setLay(layoutOf(stage.clientWidth, stage.clientHeight))
      setLow(stage.clientHeight < LOW)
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
      let last: string | null = null
      /*
        YouTube shades its film with two pictures, one for the upper and one for the lower half. If the middle falls between
        two pixels, both cover the same pixel row and a thin dark line runs across the film. So once the camera is still, the
        screen gets a size at which Chrome draws the player at a round scale (1/2, 3/4, 1 …) and the player a height whose half is whole.
      */
      const fit = () => {
        const s = screenRef.current
        if (!s || !h) return
        const want = smallRef.current ? 480 : 1280
        const at = (w: number) => pixelScale(h!.screenMatrix(w, (w * 9) / 16)) * window.devicePixelRatio
        const now = at(want)
        if (!now) return
        const [K, step] = SCALES.reduce((a, b) => (Math.abs(Math.log(b[0] / now)) < Math.abs(Math.log(a[0] / now)) ? b : a))
        let w = want
        for (let i = 0; i < 8; i++) w *= at(w) / K
        const b = { w, h: (w * 9) / 16 }
        base.current = b
        s.style.width = `${b.w}px`
        s.style.height = `${b.h}px`
        last = h.screenMatrix(b.w, b.h)
        if (last) s.style.transform = last
        const ph = Math.ceil(b.h / step - 1e-6) * step
        const pw = Math.ceil((ph * 16) / 9)
        const p = { w: pw, h: ph, x: -Math.floor((pw - b.w) / 2), y: -Math.floor((ph - b.h) / 2) }
        setPad((o) => (o && o.w === p.w && o.h === p.h && o.x === p.x && o.y === p.y ? o : p))
      }
      fitRef.current = fit
      h.onFrame = () => {
        const s = screenRef.current
        if (!s || !h) return
        const m = h.screenMatrix(base.current.w, base.current.h)
        s.style.visibility = m ? 'visible' : 'hidden'
        if (!m || m === last) return
        last = m
        s.style.transform = m
        window.clearTimeout(still)
        still = window.setTimeout(fit, 180)
      }
      h.onMap = setSpots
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
      window.clearTimeout(still)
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
    smallRef.current = small
    fitRef.current()
  }, [small])
  // Play pressed: the lights of the hall go out, as before a real film (founder); they come back when it ends
  useEffect(() => hall.current?.setHouse(on ? 0 : 1), [on, ready])
  const seated = phase === 'seat' && !flat
  const tall = lay === 'tall'
  const phone = (tall || low) && !flat
  // seated (or a phone held sideways): the site's top bar makes room for the film. It comes back in the hall view and further down
  const cinema = (seated && !tall) || (low && phase === 'map') || clean
  useEffect(() => {
    document.documentElement.classList.toggle('ci-full', cinema && seen)
    return () => document.documentElement.classList.remove('ci-full')
  }, [cinema, seen])
  useEffect(() => {
    const s = stageRef.current
    // a little scrolled: put the hall exactly in place (a film picked further down scrolls up by itself)
    if (cinema && s && Math.abs(s.getBoundingClientRect().top) < s.clientHeight / 2) s.scrollIntoView({ block: 'start' })
  }, [cinema])
  const k = useFrameScale(on)
  /** one tap = one change: some browsers report a tap on the film twice (as a click here and as focus going to the frame) */
  const lastTap = useRef(0)
  const tapped = useCallback(() => {
    const now = performance.now()
    if (now - lastTap.current < 350) return
    lastTap.current = now
    setClean((c) => !c)
  }, [])
  // a tap on the playing film lands in YouTube's frame, not on this page: all we see is that the frame took the focus.
  // Take the focus back, so that the next tap shows too. The Tab key moves the focus as well: that is not a tap.
  useEffect(() => {
    if (!on || !phone) return
    let tab = 0
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Tab') tab = e.timeStamp
    }
    const away = (e: FocusEvent) => {
      if (e.timeStamp - tab < 600) return
      window.setTimeout(() => {
        const frame = frameRef.current
        if (!frame || document.activeElement !== frame) return
        tapped()
        frame.blur()
        window.focus()
      })
    }
    window.addEventListener('keydown', key)
    window.addEventListener('blur', away)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', away)
    }
  }, [on, phone, tapped])
  // put away, the buttons are out of reach of the keyboard too: any key brings them back. So does turning the phone.
  useEffect(() => {
    if (!clean) return
    const back = () => setClean(false)
    window.addEventListener('keydown', back)
    return () => window.removeEventListener('keydown', back)
  }, [clean])
  useEffect(() => setClean(false), [lay])
  useEffect(() => {
    if (clean && !taps) setTaps(1)
    if (!clean && taps === 1) setTaps(2)
    if (!clean || taps !== 1) return
    const t = window.setTimeout(() => setTaps(2), 3200)
    return () => window.clearTimeout(t)
  }, [clean, taps])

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
    // sound was refused (some phones): start silent and offer a big sound button.
    // Still loading (state 3, slow internet) is not a refusal: wait for it, at most 10 seconds more
    let last: number | undefined
    let quiet = 0
    const listen = (ms: number, more: number) => {
      quiet = window.setTimeout(() => {
        if (started) return
        if ((!heard || last === 3) && more) return listen(1000, more - 1)
        if (!heard) return
        setMuted(true)
        tell('mute')
        tell('playVideo')
      }, ms)
    }
    listen(3500, 10)
    const hear = (e: globalThis.MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || typeof e.data !== 'string') return
      heard = true
      try {
        const d = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number } }
        const st = d.event === 'onStateChange' ? (d.info as number) : typeof d.info === 'object' ? d.info?.playerState : undefined
        if (st === undefined) return
        last = st
        // auto-captions ("[music]") spoil the big screen: off at the start, the player's CC button still turns them on
        if (st === 1 && !started) for (const ms of [0, 1500]) window.setTimeout(() => {
              tell('setOption', ['captions', 'track', {}])
              tell('unloadModule', ['captions'])
            }, ms)
        if (st === 1) started = true
        setRunning(st === 1 || st === 3)
        if (st === 0) {
          setOn(false)
          setClean(false)
        }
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
    setSpots(null)
    setPhase('seat')
    setTurned(false)
    setClean(false)
    hall.current?.toSeat(s)
  }, [])
  const play = useCallback(() => {
    setOn(true)
    if (hall.current && !seat) sit(BEST)
  }, [seat, sit])
  const openMap = () => {
    setPhase('map')
    setTurned(false)
    hall.current?.toMap()
  }
  const closeMap = useCallback(() => {
    setSpots(null)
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
    // phones: a tap anywhere but on Play puts the buttons away or brings them back; seats are chosen on the seat map
    if (phone && e.detail && (on || !el.closest('.ci-screen'))) return tapped()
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
  const side = seated && lay === 'side'
  const sound = muted && on && (
    <button
      type="button"
      className={`ci-chip ci-sound ${seated && !tall ? '' : 'is-top'}`}
      onClick={() => {
        tell('unMute')
        tell('setVolume', [100])
        tell('playVideo')
        setMuted(false)
      }}
    >
      <VolumeX size={18} /> {x.sound}
    </button>
  )

  return (
    <div className="ci" data-hdr="#03050b" lang={lang}>
      <h1 className="sr-only">{x.h1}</h1>
      <div
        id="ci-stage"
        ref={stageRef}
        className={`ci-stage ${flat ? 'is-flat' : ''} ${ready ? 'is-ready' : ''} ${clean ? 'is-clean' : ''}`}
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
        <div ref={screenRef} className="ci-screen" style={flat ? undefined : { width: 1280, height: 720 }}>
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
              style={{ pointerEvents: flat || phase === 'seat' || phone ? 'auto' : 'none', ...(pad && k === 1 && !flat ? { width: pad.w, height: pad.h, left: pad.x, top: pad.y } : { width: `${100 / k}%`, height: `${100 / k}%` }) }}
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
          {!(seated && !tall) && sound}
          {free && (
            <div className={`ci-bar ${side ? 'is-side' : seated && lay === 'under' ? 'is-under' : ''}`}>
              <div className="ci-info">
                <span>
                  {seat ? (
                    <>
                      <span className="whitespace-nowrap">{`${x.row} ${rowName(seat)}`}</span> <i>·</i> <span className="whitespace-nowrap">{`${x.seat} ${seatNo(seat)}`}</span>
                    </>
                  ) : (
                    x.now
                  )}
                </span>
                <b>{f.title}</b>
                {f.by && <small>{f.by}</small>}
              </div>
              {!flat && (
                <div className="ci-acts">
                  {seated && !tall && sound}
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
                  <a className="ci-chip ci-wa" href={waTo(wantText(f))} target="_blank" rel="noopener noreferrer" data-testid="theatre-want">
                    <WhatsAppIcon size={19} /> {x.wantThis}
                  </a>
                  <button ref={chooseRef} type="button" className="ci-pill" onClick={openMap} data-testid="theatre-choose">
                    <Armchair size={19} /> {seat ? x.change : x.choose}
                  </button>
                </div>
              )}
            </div>
          )}
          {/* phones: say once that a tap clears the picture, and once how to get the buttons back. Never on the film itself */}
          {free && phone && (seated || (on && tall)) && taps < 2 && !(muted && on) && (
            <p className={`ci-hint is-tap ${lay === 'side' ? 'is-low' : ''}`} key={taps} data-testid="theatre-tap">
              <Pointer size={17} /> {taps ? x.tapBack : x.tap}
            </p>
          )}
          {free && hint && !flat && !on && !(phone && seated) && !(seated && !tall) && (
            <p className="ci-hint">
              <Hand size={16} /> {x.drag}
            </p>
          )}

          {phase === 'map' && (
            <div className={`ci-map ${spots ? 'is-on' : ''} ${mapGap >= 140 ? 'is-side' : ''}`} style={{ '--gap': `${mapGap}px` } as CSSProperties} role="dialog" aria-label={x.choose} data-testid="seat-map">
              <header>
                <div>
                  <h2>{x.choose}</h2>
                  <p>{x.mapSub}</p>
                </div>
                <button type="button" className="ci-x" onClick={closeMap} aria-label={x.close} data-testid="seat-map-close">
                  <X size={20} />
                </button>
              </header>
              {/* real buttons lying on the 3D seats: finger, mouse and keyboard all work */}
              {spots && (
                <div ref={mapRef} className={spots.w < 23 ? 'is-small' : ''} onKeyDown={mapKeys}>
                  {Array.from({ length: ROWS }, (_, line) => {
                    const name = rowName(mapSeat(line, 0))
                    return Array.from({ length: COLS }, (_, place) => {
                      const st = mapSeat(line, place)
                      const { x: left, y: top } = spots.at[st.row * COLS + st.col]
                      const sel = seat?.row === st.row && seat.col === st.col
                      return (
                        <Fragment key={`${name}${place}`}>
                          {place === SIDE && (
                            <i aria-hidden className="ci-letter" style={{ left: (left + spots.at[st.row * COLS + st.col + 1].x) / 2, top }}>
                              {name}
                            </i>
                          )}
                          <button
                            type="button"
                            className={`ci-seat ${sel ? 'is-sel' : ''}`}
                            style={{ left, top, width: spots.w - 1, height: Math.min(spots.h - 2, spots.w * 1.7) }}
                            aria-label={`${x.row} ${name}, ${x.seat} ${place + 1}`}
                            aria-pressed={sel}
                            tabIndex={focusSeat.row === st.row && focusSeat.col === st.col ? 0 : -1}
                            data-r={line}
                            data-c={place}
                            data-testid={`seat-${name}${place + 1}`}
                            onClick={() => sit(st)}
                          >
                            <span>{place + 1}</span>
                          </button>
                        </Fragment>
                      )
                    })
                  })}
                  <div className="ci-arc" aria-hidden style={{ top: spots.at[SIDE].y + spots.h * 0.62, width: spots.w * (COLS + 1) }}>
                    <svg viewBox="0 0 400 26" preserveAspectRatio="none">
                      <path d="M4 2 Q200 38 396 2" />
                    </svg>
                    <span>{x.screen}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <section className="ci-more container-x">
        <Reveal className="ci-now">
          <h2 className="ci-display" lang={lang} aria-label={x.films}>
            {x.filmsHead.map((l) => (
              <span key={l} aria-hidden>
                {l}
              </span>
            ))}
          </h2>
          <p>
            <span>{x.filmsSub[0]}</span> <span>{x.filmsSub[1]}</span>
          </p>
        </Reveal>
        <FilmDeck key={films.length} films={films} current={film} poster={poster} checkPoster={checkPoster} wantText={wantText} onPick={pickFilm} t={x.deck} />
        <MiniTheatre lang={lang} t={x.mini} wa={x.wa} />
      </section>
    </div>
  )
}
