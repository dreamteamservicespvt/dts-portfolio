import '@fontsource-variable/cinzel'
import { useReducedMotion } from 'motion/react'
import { Navigation, Phone } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'
import { BrandIcon, WhatsAppIcon, type BrandName } from '../../lib/brandIcons'
import { DTS_MAP_LINK, PHONE_DISPLAY, PHONE_TEL, waTo } from '../../lib/site'
import type { OfficeMap } from './officeMap'
import './spacefooter.css'

/**
 * Footer = the first two sections of the founder's space-site reel (23 Dec, references/ref_Cr_fCrmNWQL_space-website.mp4),
 * then a dive to our office (founder 23 Dec: "earth zoom zoom ayi ee place raavali"):
 *  1. "DREAM TEAM" centred, the Earth's top rising from the bottom edge, a small moon and a red planet at the sides;
 *  2. the Earth glides up to the right and shrinks, "LET'S TALK" rises in on the left;
 *  3. the Earth comes to the middle, a pin drops on Kakinada, the camera dives in and clouds rush past;
 *  4. the clouds clear over a real open-source map (founder 23 Dec: "Andhra clear ga, Kakinada highlight"): Andhra Pradesh
 *     with a glowing outline, then the flight down to the whole of Kakinada with our pin, and a Visit us card (see officeMap.ts);
 *  5. the street, by scroll alone and full screen (founder 23 Dec: "360 button vaddu", then "box vaddu"): the map dives
 *     on to street level (street names on), then the 360 opens as a circle out of our pin over the whole stage and turns
 *     with the scroll: the founder's own Street View recording as frames (public/footer/street360, with Google's credit),
 *     starting and ending on our office. Without the frames the dive ends on the street map.
 * Whenever the scroll rests in the run, a cue says there is more (founder 23 Dec: after LET'S TALK nothing said so).
 * The Earth is a real NASA photo (DSCOVR EPIC, 21 Mar 2024 07:20 UTC, India facing us; public domain) and the passing clouds
 * are cut from the same photo. Everything moves with transform/opacity only, so it stays smooth on phones.
 * The stage is pinned (sticky) inside a tall run; the scroll drives everything (smoothed); the loop sleeps when still.
 * Reduced motion: no pin, no dive, section 2 only, a still Earth.
 */
const SOCIAL: BrandName[] = ['instagram', 'facebook', 'youtube', 'linkedin']
const SOCIAL_NAME: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', linkedin: 'LinkedIn' }
const EARTH_SRCSET = '/footer/earth-1024.webp 1024w, /footer/earth-1600.webp 1600w'
/** Our office on Google (the founder's map link, 23 Dec). */
const OFFICE = { lat: 16.9388698, lng: 82.2330859 }
const DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${OFFICE.lat}%2C${OFFICE.lng}`
/** Kakinada on the Earth photo, as a share of the disc radius from its centre (+x right, +y down); measured on the photo. */
const KKD = { x: 0.0808, y: -0.1516 }
const KKD_R = Math.hypot(KKD.x, KKD.y)
/** the street part of the run, in screen heights, after the Earth + map part (the CSS run grew by the same) */
const STREET_RUN = { phone: 2.3, laptop: 2.4 }
/** the 360 frames (made from the founder's recording): frames.json + l/ (laptops) and p/ (phones) */
const S360 = '/footer/street360/'
type S360Set = { dir: string; w: number; h: number }
/** loop = the frames go once round (the last runs on into the first), so the turn ends back on the office (frame 0) */
type S360Json = { count: number; laptop: S360Set; phone: S360Set; credit?: string; loop?: boolean; v?: number | string }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const out = (t: number) => 1 - Math.pow(1 - t, 3)
const smooth = (t: number) => t * t * (3 - 2 * t)
/** 0 -> 1 between a and b (smoothstep) */
const ramp = (v: number, a: number, b: number) => smooth(clamp((v - a) / (b - a)))

type Geo = {
  W: number
  H: number
  r1: number
  x1: number
  cap: number
  r2: number
  x2: number
  y2: number
  /** the whole Earth in the middle, before the dive */
  rC: number
  xC: number
  yC: number
  /** where the dive lands = the middle of the map (the Google pin sits there) */
  fx: number
  fy: number
  /** the Earth's radius at the end of the dive (it fills the screen by then) */
  rMax: number
}

function geometry(W: number, H: number, textTop: number, fx: number, fy: number): Geo {
  // corner of the screen farthest from the landing point: the Earth must cover it before the clouds close in
  const dc = Math.hypot(Math.max(fx, W - fx), Math.max(fy, H - fy))
  const dive = { fx, fy, rMax: (1.55 * dc) / (1 - KKD_R), xC: W / 2 }
  if (W < 900) {
    // phones / small tablets: section 2 = Earth in the band above the copy, partly past the right edge
    const band = Math.max(H * 0.28, textTop - 8)
    return {
      W, H, r1: Math.min(W * 0.8, H * 0.62), x1: W / 2, cap: H * 0.3, r2: Math.min(W * 0.42, band * 0.43), x2: W * 0.74, y2: band * 0.5,
      rC: Math.min(W * 0.42, H * 0.3), yC: H * 0.44, ...dive,
    }
  }
  return {
    W, H, r1: Math.min(W * 0.31, H * 0.72), x1: W / 2, cap: H * 0.31, r2: Math.min(W * 0.19, H * 0.35), x2: W * 0.71, y2: H * 0.47,
    rC: Math.min(W, H) * 0.34, yC: H * 0.47, ...dive,
  }
}

function paintStars(c: HTMLCanvasElement, W: number, H: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  c.width = Math.round(W * dpr)
  c.height = Math.round(H * dpr)
  const x = c.getContext('2d')
  if (!x) return
  x.scale(dpr, dpr)
  // fixed seed: the same sky every time
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const n = Math.round((W * H) / 2600)
  for (let i = 0; i < n; i++) {
    const r = rnd() < 0.93 ? 0.35 + rnd() * 0.55 : 0.9 + rnd() * 0.7
    x.globalAlpha = 0.18 + rnd() * (r > 0.9 ? 0.75 : 0.5)
    x.fillStyle = rnd() < 0.12 ? '#cfe0ff' : '#ffffff'
    x.beginPath()
    x.arc(rnd() * W, rnd() * H, r, 0, Math.PI * 2)
    x.fill()
  }
}

/** opacity without needless style writes; a fully hidden layer is also visibility:hidden so the compositor skips it */
const setOpacity = (el: HTMLElement | null, v: number, keepDrawn = false) => {
  if (!el) return
  let s = v < 0.002 ? '0' : v > 0.998 ? '1' : v.toFixed(3)
  // keepDrawn: an invisible layer that must keep drawing (a hidden iframe is not drawn and would open blank;
  // WebKit also skips a layer at opacity 0), so it rests at 1 %, which nobody can see
  if (keepDrawn && s === '0') s = '0.01'
  if (el.style.opacity !== s) el.style.opacity = s
  const vis = s === '0' ? 'hidden' : 'visible'
  if (el.style.visibility !== vis) el.style.visibility = vis
}
const setInert = (el: HTMLElement | null, v: boolean) => {
  if (el && el.inert !== v) el.inert = v
}

export function SpaceFooter() {
  const { t, tr } = useLang()
  const co = useContent().company
  const links = co.social as Record<string, string | undefined>
  const social = SOCIAL.filter((s) => links[s])
  const reduce = !!useReducedMotion()
  // the map (MapLibre + tiles) loads only once someone reaches the footer, and never with reduced motion
  const mapApi = useRef<OfficeMap | null>(null)
  const labels = { state: t('ft.state'), city: t('ft.pin'), brand: co.name }
  const labelsRef = useRef(labels)
  labelsRef.current = labels
  // the scroll cue's words for each stretch of the run (zoom in, our street, look around)
  const cueWords = useRef({ zoom: '', street: '', look: '' })
  cueWords.current = { zoom: t('ft.cueZoom'), street: t('ft.cueStreet'), look: t('ft.cueLook') }
  const run = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const planet = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLSpanElement>(null)
  const photo = useRef<HTMLImageElement>(null)
  const sky = useRef<HTMLCanvasElement>(null)
  const s1 = useRef<HTMLDivElement>(null)
  const s2 = useRef<HTMLDivElement>(null)
  const sides = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const cloudA = useRef<HTMLImageElement>(null)
  const cloudB = useRef<HTMLImageElement>(null)
  const haze = useRef<HTMLDivElement>(null)
  const mapBox = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLSpanElement>(null)
  const street = useRef<HTMLDivElement>(null)
  const turn360 = useRef<HTMLCanvasElement>(null)
  const credit = useRef<HTMLSpanElement>(null)
  const cue = useRef<HTMLDivElement>(null)
  const cueText = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = run.current
    const st = stage.current
    const pl = planet.current
    if (!el || !st || !pl) return
    let geo: Geo | null = null
    let box = 1 // the planet's layout radius = its biggest size before the dive, so S1/S2 only ever scale it down
    let cb = 512 // the cloud layers' layout size (= their raster), scaled up on screen (clouds are soft anyway)
    let raf = 0
    let live = false
    let ps = -1
    let pe = -1
    let last = performance.now()
    let mapAsk = 0
    let mapT = 0
    let mapDone = reduce
    let dead = false
    let pad = { top: 0, bottom: 0, left: 0, right: 0 }
    let phone = false
    // the free area our pin lands in (the 360 opens out of it); compact = too little room beside / above the card
    let wr = { x: 0, y: 0, w: 1, h: 1 }
    let compact = false
    let portal = { x: 0, y: 0, r: 1 }
    let cueHi = 0
    let cueS2 = 0
    let zNow = 0
    let frames = false
    let frT = 0
    let clipS = ''
    // a 360 frame is on the canvas (until then the map stays under the opening circle)
    let stOk = false
    // the scroll cue: what the run has ahead from here ('' = nothing), and its rest timer
    let cueKey: '' | 'zoom' | 'street' | 'look' = ''
    let cueRest = false
    let cueT = 0
    // the 360 frames once loaded (coarse to fine), and what was last drawn
    let s360: { n: number; set: S360Set; loop: boolean; imgs: HTMLImageElement[]; ok: boolean[] } | null = null
    let drawn = ''

    const measure = () => {
      const W = st.clientWidth
      const H = st.clientHeight
      // the bottom row's height: the Let's talk block and the map card sit above it, however many lines it wraps to
      if (foot.current) st.style.setProperty('--fs-foot', `${foot.current.offsetHeight}px`)
      // phones: the scroll cue sits just above the Let's talk block (founder 23 Dec: it covered the social icons)
      if (s2.current) st.style.setProperty('--fs-s2h', `${s2.current.offsetHeight}px`)
      const textTop = s2.current ? s2.current.offsetTop : H * 0.5
      phone = W < 900
      const fh = foot.current ? foot.current.offsetHeight : 60
      const cd = card.current
      const cTop = cd ? cd.offsetTop : H - fh - 220
      const cBot = cd ? cd.offsetTop + cd.offsetHeight : H - fh - 28
      const cRight = cd ? cd.offsetLeft + cd.offsetWidth : 460
      // where our pin lands: phones = between the header and the card; laptops = right of the card, its foot in line with the card's
      wr = phone
        ? { x: 12, y: 68, w: W - 24, h: cTop - 12 - 68 }
        : { x: cRight + 28, y: 76, w: W - Math.max(40, (W - 1240) / 2) - cRight - 28, h: cBot - 76 }
      compact = wr.h < 200 || wr.w < 260
      if (compact) wr = { x: 12, y: 60, w: W - 24, h: Math.max(120, H - fh - 32 - 60) }
      // the 360 opens as a circle out of the pin, big enough at the end to cover the whole stage
      const ox = wr.x + wr.w / 2
      const oy = wr.y + wr.h / 2
      portal = { x: ox, y: oy, r: Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 2 }
      if (street.current) street.current.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`
      clipS = ''
      sizeCanvas(W, H)
      // phones: the scroll cue sits above LET'S TALK while that shows, above the card once it is up
      cueHi = H - cTop + 14
      cueS2 = H - textTop + 14
      // laptops: the map credits stay in the card's column
      st.style.setProperty('--fs-colw', `${cd ? cd.offsetWidth : 360}px`)
      // the map lands with our pin in the middle of that area
      pad = { top: wr.y, bottom: H - wr.y - wr.h, left: wr.x, right: W - wr.x - wr.w }
      mapApi.current?.setPadding(pad)
      // the Earth dive aims at the same height (laptops: the middle of the screen; the map then glides over to the window)
      geo = geometry(W, H, textTop, phone || compact ? wr.x + wr.w / 2 : W / 2, wr.y + wr.h / 2)
      box = Math.max(1, Math.round(Math.max(geo.r1, geo.r2)))
      pl.style.width = pl.style.height = `${box * 2}px`
      if (photo.current) photo.current.sizes = `${box * 2}px`
      cb = Math.round(1024 / Math.min(window.devicePixelRatio || 1, 3))
      for (const c of [cloudA.current, cloudB.current]) if (c) c.style.width = c.style.height = `${cb}px`
      if (sky.current) paintStars(sky.current, W, Math.round(H * 1.08))
    }

    /** Draws one frame; returns true while the smoothed values are still catching up with the scroll. */
    function paint(now: number) {
      if (!geo || !el || !st || !pl) return false
      const g = geo
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const r = el.getBoundingClientRect()
      const { W, H } = g
      const enter = clamp((window.innerHeight - r.top) / window.innerHeight)
      // the whole run's scroll; D0 = its Earth + map part (as long as before the street was added)
      const D = Math.max(1, r.height - H)
      const D0 = Math.max(1, D - (phone ? STREET_RUN.phone : STREET_RUN.laptop) * H)
      const p = reduce ? 1 : clamp(-r.top / D)
      const k = Math.min(1, dt * 9)
      ps = ps < 0 || reduce ? p : ps + (p - ps) * k
      pe = pe < 0 || reduce ? enter : pe + (enter - pe) * k
      if (Math.abs(p - ps) < 0.0005) ps = p
      if (Math.abs(enter - pe) < 0.0005) pe = enter

      // the run: S1 -> S2 (tt), a short pause on S2, then the dive (z) down to Kakinada, then the street (e)
      const po = Math.min(1, (ps * D) / D0)
      const e = reduce ? 0 : clamp((ps * D - 0.93 * D0) / (D - 0.93 * D0))
      const tt = reduce ? 1 : clamp((po - 0.02) / 0.2)
      const z = reduce ? 0 : clamp((po - 0.3) / 0.62)
      zNow = z
      const rise = out(pe)
      const cy1 = H + g.r1 - g.cap * (0.3 + 0.7 * rise)
      let cx = lerp(g.x1, g.x2, inOut(tt))
      let cy = lerp(cy1, g.y2, out(tt))
      let rad = lerp(g.r1, g.r2, inOut(tt))
      // the photo rolls a little as it travels right and lands upright (north up, India facing us)
      const turn = (1 - inOut(tt)) * -8
      // 3a. lock on: the whole Earth comes to the middle
      const kl = inOut(clamp(z / 0.16))
      if (kl > 0) {
        cx = lerp(cx, g.xC, kl)
        cy = lerp(cy, g.yC, kl)
        rad = lerp(rad, g.rC, kl)
      }
      // 3b. the dive: the Earth grows exponentially (a steady zoom) while Kakinada glides to the map's centre
      const d = clamp((z - 0.16) / 0.3)
      if (d > 0) {
        const R = g.rC * Math.pow(g.rMax / g.rC, Math.pow(d, 1.3))
        const m = smooth(d)
        const kx = lerp(g.xC + KKD.x * g.rC, g.fx, m)
        const ky = lerp(g.yC + KKD.y * g.rC, g.fy, m)
        cx = kx - KKD.x * R
        cy = ky - KKD.y * R
        rad = R
      }
      pl.style.transform = `translate3d(${(cx - box).toFixed(1)}px, ${(cy - box).toFixed(1)}px, 0) scale(${(rad / box).toFixed(4)}) rotate(${turn.toFixed(2)}deg)`
      // under the white-out the map covers everything: the Earth can stop drawing
      setOpacity(pl, z > 0.47 ? 0 : 1)
      setOpacity(glow.current, 1 - ramp(d, 0.3, 0.7))

      // the pin on Kakinada: drops in at lock-on, rides the dive, fades into the clouds
      const pn = pin.current
      if (pn) {
        const px = cx + KKD.x * rad
        const py = cy + KKD.y * rad - (1 - ramp(z, 0.1, 0.22)) * 18
        pn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`
        setOpacity(pn, ramp(z, 0.1, 0.2) * (1 - ramp(d, 0.66, 0.86)))
      }

      // clouds: real wisps rush past the camera, a soft bank closes in (white-out), then everything clears over the map
      const diag = Math.hypot(W, H) * 1.15
      const ca = cloudA.current
      if (ca) {
        const pass = clamp((d - 0.42) / 0.58) // while the dive ends
        const clear = clamp((z - 0.47) / 0.12) // after the white-out
        const s = pass < 1 ? lerp(0.85, 3.1, pass * pass) : lerp(1.2, 3.4, clear)
        const o = pass < 1 ? ramp(pass, 0, 0.45) * 0.95 : 0.85 * (1 - ramp(clear, 0.15, 1))
        ca.style.transform = `translate3d(${(g.fx - cb / 2).toFixed(1)}px, ${(g.fy - cb / 2).toFixed(1)}px, 0) scale(${((s * diag) / cb).toFixed(4)}) rotate(${lerp(-8, 6, pass * 0.6 + clear * 0.4).toFixed(2)}deg)`
        setOpacity(ca, o)
      }
      const cbk = cloudB.current
      if (cbk) {
        const close = clamp((d - 0.6) / 0.4)
        const clear = clamp((z - 0.48) / 0.11)
        const s = lerp(0.9, 1.5, close) + clear * clear * 2.2
        cbk.style.transform = `translate3d(${(g.fx - cb / 2).toFixed(1)}px, ${(g.fy - cb / 2).toFixed(1)}px, 0) scale(${((s * diag) / cb).toFixed(4)}) rotate(${lerp(0, 14, close * 0.5 + clear * 0.5).toFixed(2)}deg)`
        setOpacity(cbk, ramp(close, 0, 0.7) * (1 - ramp(clear, 0.1, 1)))
      }
      const wash = ramp(d, 0.74, 1) * (1 - ramp(z, 0.47, 0.57))
      setOpacity(haze.current, wash * 0.94)

      // 5. the street, full screen (founder 23 Dec: "box vaddu"): the map dives on to street level (dv), the 360 opens as
      //    a circle out of our pin over the whole stage (sv), then turns with the scroll (rot)
      const dv = inOut(clamp(e / 0.42))
      const sv = s360 ? inOut(clamp((e - 0.3) / 0.2)) : 0
      const rot = clamp((e - 0.5) / 0.48)
      // 4. the map appears under the white-out (Andhra), flies down to Kakinada and on to our street;
      //    once the 360 covers it (and has drawn), it stops drawing
      const covered = sv >= 1 && stOk
      setOpacity(mapBox.current, ramp(z, 0.42, 0.46) * (covered ? 0 : 1))
      if (z > 0.4 && !covered) mapApi.current?.view(clamp((z - 0.46) / 0.48), dv, ramp(e, 0.3, 0.44))
      const sw = street.current
      if (sw) {
        setOpacity(sw, sv > 0 ? 1 : 0)
        const c2 = sv >= 1 || sv <= 0 ? 'none' : `circle(${(portal.r * sv).toFixed(1)}px at ${portal.x.toFixed(1)}px ${portal.y.toFixed(1)}px)`
        if (c2 !== clipS) sw.style.clipPath = clipS = c2
        // it settles into place as it opens: the last bit of the dive
        sw.style.transform = `scale(${lerp(1.16, 1, ramp(sv, 0, 1)).toFixed(4)})`
        if (sv > 0) draw360(rot)
      }
      // the frames load as the clouds clear over Andhra (once the map is in: they would share the line), at the latest
      // half way down to Kakinada; the phone set on phones
      if (z > 0.35) loadFrames(z > 0.6)
      const kc = ramp(z, 0.9, 0.98) * (compact ? 1 - ramp(sv, 0, 0.4) : 1)
      setOpacity(scrim.current, ramp(z, 0.86, 0.97))
      const c = card.current
      if (c) {
        c.style.transform = `translate3d(0, ${((1 - kc) * 24).toFixed(1)}px, 0)`
        setOpacity(c, kc)
        setInert(c, kc < 0.5)
      }
      // the floating WhatsApp / back-to-top buttons step aside while the card is up on phones and over the 360
      // (the card has both actions; nothing covers the picture or Google's credit)
      document.documentElement.classList.toggle('fs-landed', (phone && kc > 0.4) || sv > 0.15)
      // the scroll cue: what the run still has ahead from here (it shows only once the scroll rests, see cueScroll)
      cueKey = reduce || r.top > 1 || e > 0.9 ? '' : z < 0.9 ? 'zoom' : e < 0.45 ? 'street' : 'look'

      // section 1 lifts away, section 2 rises in and leaves at lock-on (opacity + transform only), sides drift out
      const k1 = smooth(clamp(tt / 0.42))
      const k2in = smooth(clamp((tt - 0.46) / 0.54))
      const k2out = ramp(z, 0, 0.1)
      const a = s1.current
      if (a) {
        setOpacity(a, 1 - k1)
        a.style.transform = `translate3d(0, ${(-k1 * 56).toFixed(1)}px, 0) scale(${(1 - k1 * 0.04).toFixed(4)})`
        setInert(a, k1 > 0.5)
      }
      const b = s2.current
      if (b) {
        setOpacity(b, k2in * (1 - k2out))
        b.style.transform = `translate3d(0, ${((1 - k2in) * 36 - k2out * 28).toFixed(1)}px, 0)`
        setInert(b, k2in * (1 - k2out) < 0.5)
      }
      const sd = sides.current
      if (sd) {
        const ks = smooth(clamp(tt / 0.3))
        setOpacity(sd, 1 - ks)
        sd.style.setProperty('--fs-out', `${(ks * 70).toFixed(1)}px`)
        setInert(sd, ks > 0.5)
      }
      // the cue's place: phones = above LET'S TALK while it shows, above the card once it is up; else over the bottom row
      const cu = cue.current
      if (cu) {
        const on = cueRest && !!cueKey
        if (on && cueText.current) {
          const words = cueWords.current[cueKey as 'zoom']
          if (cueText.current.textContent !== words) cueText.current.textContent = words
        }
        if (cu.classList.contains('is-on') !== on) cu.classList.toggle('is-on', on)
        const bt = phone && kc > 0.5 ? `${cueHi.toFixed(0)}px` : phone && k2in * (1 - k2out) > 0.3 ? `${cueS2.toFixed(0)}px` : ''
        if (cu.style.bottom !== bt) cu.style.bottom = bt
      }
      // the bottom row: in with section 2, dimmed while the clouds pass over it
      setOpacity(foot.current, reduce ? 1 : ramp(po, 0.18, 0.26) * (1 - wash * 0.9))
      if (sky.current) {
        sky.current.style.transform = `translate3d(0, ${(-po * 28).toFixed(1)}px, 0)`
        setOpacity(sky.current, 1 - ramp(d, 0.45, 0.85))
      }
      return ps !== p || pe !== enter
    }
    function tick(now: number) {
      raf = 0
      if (paint(now) && live && !reduce) raf = requestAnimationFrame(tick)
    }
    // the map loads when the scroll pauses (or after 2.5 s), so its start-up work never lands in the middle of a swipe
    const mapTry = () => {
      if (mapDone || !mapAsk) return
      window.clearTimeout(mapT)
      mapT = window.setTimeout(
        () => {
          mapDone = true
          import('./officeMap')
            .then(({ createOfficeMap }) => {
              if (dead || !mapBox.current) return
              const m = createOfficeMap(mapBox.current, labelsRef.current)
              m.setPadding(pad)
              mapApi.current = m
              ps = -1
              kick()
            })
            .catch(() => {}) // no map (offline, blocked): the card still has the directions link
        },
        performance.now() - mapAsk > 2500 ? 0 : 350,
      )
    }
    // the 360 frames (made from the founder's recording), loaded once the dive has begun, so pages that only touch the
    // footer load none; coarse to fine (first, every 8th, 4th, 2nd, all), three at a time, so an early scroll already turns
    function loadFrames(force = false) {
      if (frames || reduce || dead) return
      // not while the map's own tiles are still coming in (they would share the line); at the latest near Kakinada
      if (!force && !mapApi.current?.loaded()) return
      frames = true
      fetch(S360 + 'frames.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? (r.json() as Promise<S360Json>) : Promise.reject(new Error('no frames'))))
        .then((j) => {
          const set = phone ? j.phone : j.laptop
          const n = Math.max(0, j.count | 0)
          if (dead || !n || !set?.dir || !set.w || !set.h) return
          const s: NonNullable<typeof s360> = { n, set, loop: !!j.loop, imgs: [], ok: new Array(n).fill(false) }
          s360 = s
          if (credit.current) credit.current.textContent = j.credit || 'Imagery © Google'
          if (stage.current) sizeCanvas(stage.current.clientWidth, stage.current.clientHeight)
          const order: number[] = []
          for (const step of [n, 8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i)
          let k = 0
          const next = () => {
            if (dead || k >= order.length) return
            const i = order[k++]
            const im = new Image()
            im.decoding = 'async'
            im.onload = () => {
              s.ok[i] = true
              drawn = ''
              kick()
              next()
            }
            im.onerror = () => next()
            im.src = `${S360}${set.dir}/${String(i).padStart(3, '0')}.webp${j.v ? `?v=${j.v}` : ''}`
            s.imgs[i] = im
          }
          next()
          next()
          next()
        })
        .catch(() => {}) // no frames: the dive ends on the street map
    }
    /** the 360 canvas: the stage's shape, a little sharper than the frames themselves (more only costs time) */
    function sizeCanvas(W: number, H: number) {
      const cv = turn360.current
      if (!cv || !W || !H) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const k = s360 ? Math.min(dpr, 1.3 / Math.max(W / s360.set.w, H / s360.set.h)) : 1
      const cw = Math.max(1, Math.round(W * k))
      const chh = Math.max(1, Math.round(H * k))
      if (cv.width !== cw || cv.height !== chh) {
        cv.width = cw
        cv.height = chh
        drawn = ''
      }
    }
    /** the 360 at turn t (0..1): the frame under t, blended into the next one (smooth with fewer frames), cover-fit */
    function draw360(t: number) {
      const c = turn360.current
      const s = s360
      if (!c || !s || !c.width) return
      // a loop runs on into its first frame, so t = 1 is the office again
      const f = t * (s.loop ? s.n : s.n - 1)
      const key = `${f.toFixed(3)}|${c.width}x${c.height}`
      if (key === drawn) return
      const wrap = (i: number) => (s.loop ? ((i % s.n) + s.n) % s.n : clamp(i, 0, s.n - 1))
      // while frames are still coming in, the nearest loaded ones stand in
      const near = (i: number, step: number) => {
        for (let k = 0; k < s.n; k++) {
          const j = i + step * k
          if (!s.loop && (j < 0 || j >= s.n)) return -1
          if (s.ok[wrap(j)]) return wrap(j)
        }
        return -1
      }
      const lo = Math.floor(f)
      let a = near(wrap(lo), -1)
      let b = near(wrap(lo + 1), 1)
      if (a < 0) a = b
      if (b < 0) b = a
      if (a < 0) return
      drawn = key
      const x = c.getContext('2d')
      if (!x) return
      const sc = Math.max(c.width / s.set.w, c.height / s.set.h)
      const dw = s.set.w * sc
      const dh = s.set.h * sc
      const dx = (c.width - dw) / 2
      const dy = (c.height - dh) / 2
      x.globalAlpha = 1
      x.drawImage(s.imgs[a], dx, dy, dw, dh)
      stOk = true
      // how far from a towards b we are (forward, round the loop)
      const fwd = (from: number, to: number) => (s.loop ? (((to - from) % s.n) + s.n) % s.n : to - from)
      const span = fwd(a, b)
      // a quick dissolve at the end of each step only: two views 6° apart, blended for long, show double edges
      const fr = span > 0 ? ramp(clamp(fwd(a, f) / span), 0.7, 1) : 0
      if (fr > 0.004) {
        x.globalAlpha = fr
        x.drawImage(s.imgs[b], dx, dy, dw, dh)
        x.globalAlpha = 1
      }
    }
    // scroll wakes the loop; it sleeps again once everything has caught up (no work while the page is still)
    const kick = () => {
      mapTry()
      if (!frames) {
        window.clearTimeout(frT)
        frT = window.setTimeout(() => zNow > 0.35 && loadFrames(), 450)
      }
      if (!live || raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }

    // the cue comes up once the scroll has rested a moment (paint then keeps its words in step), and goes at the next scroll
    const showCue = () => {
      if (dead || !live) return
      cueRest = true
      kick()
    }
    const cueScroll = () => {
      cueRest = false
      cue.current?.classList.remove('is-on')
      window.clearTimeout(cueT)
      cueT = window.setTimeout(showCue, 750)
    }

    measure()
    paint(performance.now())
    const ro = new ResizeObserver(() => {
      measure()
      ps = -1
      pe = -1
      paint(performance.now())
    })
    ro.observe(st)
    for (const o of [s2.current, foot.current, mapBox.current, card.current]) if (o) ro.observe(o)
    const io = new IntersectionObserver(
      ([e]) => {
        live = e.isIntersecting
        if (live) {
          if (!mapAsk) mapAsk = performance.now()
          mapTry()
          // coming back from far away: start where the scroll is now, no long rewind of the whole animation
          ps = -1
          pe = -1
          kick()
        }
      },
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('scroll', cueScroll, { passive: true })
    return () => {
      dead = true
      document.documentElement.classList.remove('fs-landed')
      io.disconnect()
      ro.disconnect()
      cancelAnimationFrame(raf)
      window.clearTimeout(mapT)
      window.clearTimeout(frT)
      window.clearTimeout(cueT)
      window.removeEventListener('scroll', kick)
      window.removeEventListener('scroll', cueScroll)
      mapApi.current?.destroy()
      mapApi.current = null
    }
  }, [reduce])
  // the map's labels follow the site language
  useEffect(() => {
    mapApi.current?.setLabels(labels)
  }, [labels.state, labels.city, labels.brand]) // eslint-disable-line react-hooks/exhaustive-deps

  const year = new Date().getFullYear()
  const follow =
    social.length > 0 ? (
      <span className="fs-follow" aria-label={t('footer.follow')}>
        {social.map((s) => (
          <a key={s} href={links[s]} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_NAME[s] ?? s}>
            <BrandIcon name={s} size={16} aria-hidden />
          </a>
        ))}
      </span>
    ) : null
  return (
    <footer className={`ft fs ${reduce ? 'is-still' : ''}`} data-testid="site-footer">
      <div ref={run} className="fs-run">
        <div ref={stage} className="fs-stage">
          <canvas ref={sky} className="fs-sky" aria-hidden />
          <div ref={planet} className="fs-planet" aria-hidden>
            <span ref={glow} className="fs-glow" />
            <img
              ref={photo}
              className="fs-photo"
              srcSet={EARTH_SRCSET}
              sizes="1200px"
              src="/footer/earth-1600.webp"
              alt=""
              width={1600}
              height={1600}
              loading="lazy"
              decoding="async"
              draggable={false}
              onLoad={(e) => e.currentTarget.parentElement?.classList.add('is-ready')}
            />
          </div>
          <div ref={pin} className="fs-pin" aria-hidden>
            <span className="fs-pin-ring" />
            <span className="fs-pin-dot" />
            <span className="fs-pin-label">{t('ft.pin')}</span>
          </div>

          {/* the place: Andhra Pradesh, then our office in Kakinada, on an open-source map revealed when the clouds clear */}
          <div className="fs-land">
            <div ref={mapBox} className="fs-map" role="img" aria-label={t('ft.mapTitle')} />
            {/* the street, full screen: the founder's 360 recording, opened out of our pin by the scroll and turned by it */}
            <div ref={street} className="fs-street" aria-hidden>
              <canvas ref={turn360} className="fs-street-360" />
              <span ref={credit} className="fs-street-credit" />
            </div>
            <span ref={scrim} className="fs-scrim" aria-hidden />
            <div ref={card} className="fs-card">
              <p className="fs-eyebrow">{t('ft.visitUs')}</p>
              <h2 className="fs-card-name">{co.name}</h2>
              <a className="fs-card-city" href={DTS_MAP_LINK} target="_blank" rel="noopener noreferrer">
                <BrandIcon name="googlemaps" size={16} aria-hidden />
                {tr(co, 'city')}
              </a>
              <div className="fs-actions">
                <a className="fs-pill" href={DIRECTIONS} target="_blank" rel="noopener noreferrer">
                  <Navigation size={14} aria-hidden />
                  {t('ft.directions')}
                </a>
                <a className="fs-round" href={waTo()} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${PHONE_DISPLAY}`}>
                  <WhatsAppIcon size={18} aria-hidden />
                </a>
                <a className="fs-round" href={`tel:${PHONE_TEL}`} aria-label={`${t('ft.call')} ${PHONE_DISPLAY}`}>
                  <Phone size={16} aria-hidden />
                </a>
                {follow}
              </div>
            </div>
          </div>
          <img ref={cloudA} className="fs-cloud" src="/footer/cloud-a.webp" alt="" aria-hidden loading="lazy" decoding="async" draggable={false} />
          <img ref={cloudB} className="fs-cloud" src="/footer/cloud-b.webp" alt="" aria-hidden loading="lazy" decoding="async" draggable={false} />
          <div ref={haze} className="fs-haze" aria-hidden />

          {/* small planets at the sides (reel: Venus / Mars), here they call and open the map */}
          <div ref={sides} className="fs-sides">
            <a className="fs-side is-left" href={`tel:${PHONE_TEL}`} aria-label={`${t('ft.call')} ${PHONE_DISPLAY}`}>
              <span className="fs-moon" aria-hidden />
              <span className="fs-side-label">{t('ft.call')}</span>
            </a>
            <a className="fs-side is-right" href={DTS_MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label={tr(co, 'city')}>
              <span className="fs-side-label">{t('ft.visit')}</span>
              <span className="fs-mars" aria-hidden />
            </a>
          </div>

          <div ref={s1} className="fs-s1">
            <p className="fs-eyebrow">{tr(co, 'tagline')}</p>
            {/* founder 23 Dec: the DREAM TEAM word looks exactly like the old footer word (heavy, edge to edge, faint) */}
            <h2 className="fs-brand">DREAM TEAM</h2>
            <span className="fs-rule" aria-hidden />
            <p className="fs-copy">{t('footer.about')}</p>
            <a className="fs-pill" href={waTo()} target="_blank" rel="noopener noreferrer">
              {t('ft.start')}
            </a>
          </div>

          <div ref={s2} className="fs-s2">
            <p className="fs-eyebrow">{t('ft.eyebrow2')}</p>
            <h2 className="fs-title">{t('ft.title2')}</h2>
            <span className="fs-rule" aria-hidden />
            <p className="fs-copy fs-tag">{t('ft.copy2')}</p>
            {/* founder 23 Dec: no WhatsApp / phone number rows, the buttons below are enough */}
            <ul className="fs-rows">
              <li>
                {/* founder 21 Dec: the city opens our Google profile (map) */}
                <a href={DTS_MAP_LINK} target="_blank" rel="noopener noreferrer" data-testid="footer-map">
                  <BrandIcon name="googlemaps" size={16} aria-hidden />
                  {tr(co, 'city')}
                </a>
              </li>
            </ul>
            <div className="fs-actions">
              <a className="fs-pill" href={waTo()} target="_blank" rel="noopener noreferrer">
                {t('ft.talk')}
              </a>
              {/* tel: = the phone's dial pad opens with the number */}
              <a className="fs-round" href={`tel:${PHONE_TEL}`} aria-label={`${t('ft.call')} ${PHONE_DISPLAY}`} data-testid="footer-call">
                <Phone size={16} aria-hidden />
              </a>
              {follow}
            </div>
          </div>

          {/* founder 23 Dec: after LET'S TALK nothing said there was more; whenever the scroll rests in the run, this does */}
          <div ref={cue} className="fs-cue" aria-hidden>
            <span className="fs-cue-mouse">
              <span />
            </span>
            <span className="fs-cue-chev" />
            <span ref={cueText} className="fs-cue-text" />
          </div>

          <div ref={foot} className="fs-bottom">
            <p>
              © {year} {co.name}. {t('footer.rights')}
            </p>
            <a href={co.website} target="_blank" rel="noopener noreferrer">
              {t('footer.credit')}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
