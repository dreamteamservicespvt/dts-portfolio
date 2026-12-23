import '@fontsource-variable/cinzel'
import { useReducedMotion } from 'motion/react'
import { Navigation, Phone, Rotate3d } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'
import { BrandIcon, WhatsAppIcon, type BrandName } from '../../lib/brandIcons'
import { DTS_MAP_LINK, PHONE_DISPLAY, PHONE_TEL, waTo } from '../../lib/site'
import { OfficeLook, STREET, satSrc, type LookTab } from './OfficeLook'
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
 *  5. the street, by scroll alone (founder 23 Dec: "360 button vaddu, scroll chesthe ala raavali; Kakinada clear, street clear,
 *     next 360"): a window opens out of our pin onto Google's sharp satellite of our street, then the 360 Street View opens
 *     out of the same pin inside it. A tap on the window opens the interactive view (OfficeLook).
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
/** the street window's satellite: about this much ground across (Google's unit; smaller = closer) */
const SAT_D = 180
/** the street part of the run, in screen heights, after the Earth + map part (the CSS run grew by the same) */
const STREET_RUN = { phone: 1.3, laptop: 1.4 }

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
  const { t, tr, lang } = useLang()
  const co = useContent().company
  const links = co.social as Record<string, string | undefined>
  const social = SOCIAL.filter((s) => links[s])
  const reduce = !!useReducedMotion()
  // the map (MapLibre + tiles) loads only once someone reaches the footer, and never with reduced motion
  const mapApi = useRef<OfficeMap | null>(null)
  const labels = { state: t('ft.state'), city: t('ft.pin'), brand: co.name }
  const labelsRef = useRef(labels)
  labelsRef.current = labels
  const frameText = useRef({ sat: '', street: '', hl: 'en' })
  frameText.current = { sat: t('ft.sat'), street: t('ft.street'), hl: lang === 'te' ? 'te' : 'en' }
  // a tap on the street window opens the interactive view (Street View / satellite) as a circle from the tap
  const [look, setLook] = useState<{ x: number; y: number; tab: LookTab } | null>(null)
  const satFrame = useRef<HTMLIFrameElement | null>(null)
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
  const dim = useRef<HTMLSpanElement>(null)
  const win = useRef<HTMLDivElement>(null)
  const winGlow = useRef<HTMLSpanElement>(null)
  const winSat = useRef<HTMLDivElement>(null)
  const winStreet = useRef<HTMLDivElement>(null)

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
    // the street window's box; compact = too little room beside / above the card (a phone on its side)
    let wr = { x: 0, y: 0, w: 1, h: 1 }
    let compact = false
    let zNow = 0
    let frames = false
    let frT = 0
    let frT2 = 0
    const made: HTMLIFrameElement[] = []
    let clipW = ''
    let clipS = ''

    const measure = () => {
      const W = st.clientWidth
      const H = st.clientHeight
      // the bottom row's height: the Let's talk block and the map card sit above it, however many lines it wraps to
      if (foot.current) st.style.setProperty('--fs-foot', `${foot.current.offsetHeight}px`)
      const textTop = s2.current ? s2.current.offsetTop : H * 0.5
      phone = W < 900
      const fh = foot.current ? foot.current.offsetHeight : 60
      const cd = card.current
      const cTop = cd ? cd.offsetTop : H - fh - 220
      const cBot = cd ? cd.offsetTop + cd.offsetHeight : H - fh - 28
      const cRight = cd ? cd.offsetLeft + cd.offsetWidth : 460
      // the street window: phones = between the header and the card; laptops = right of the card, its foot in line with the card's
      wr = phone
        ? { x: 12, y: 68, w: W - 24, h: cTop - 12 - 68 }
        : { x: cRight + 28, y: 76, w: W - Math.max(40, (W - 1240) / 2) - cRight - 28, h: cBot - 76 }
      compact = wr.h < 200 || wr.w < 260
      if (compact) wr = { x: 12, y: 60, w: W - 24, h: Math.max(120, H - fh - 32 - 60) }
      for (const o of [win.current, winGlow.current]) {
        if (!o) continue
        o.style.left = `${wr.x}px`
        o.style.top = `${wr.y}px`
        o.style.width = `${wr.w}px`
        o.style.height = `${wr.h}px`
      }
      clipW = ''
      // laptops: the map credits stay in the card's column, beside the window
      st.style.setProperty('--fs-colw', `${cd ? cd.offsetWidth : 360}px`)
      // the map lands centred on the window, so our pin sits right where the window opens out of it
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

      // 5. the street: the window opens out of our pin (w), then the 360 view opens out of the same pin inside it (sv)
      const w = inOut(clamp((e - 0.06) / 0.3))
      const sv = inOut(clamp((e - 0.5) / 0.3))
      // 4. the map appears under the white-out (Andhra), then flies down to Kakinada; the card rises in at the end.
      //    While the window opens the map keeps pushing in and dims (phones: it is all behind the window, so it rests)
      setOpacity(mapBox.current, ramp(z, 0.42, 0.46) * (phone ? 1 - ramp(w, 0.7, 1) : 1))
      if (z > 0.4 && (!phone || w < 1)) mapApi.current?.view(clamp((z - 0.46) / 0.48), inOut(clamp(e / 0.5)), ramp(w, 0, 0.45))
      setOpacity(dim.current, ramp(e, 0.04, 0.36) * (phone || compact ? 0.86 : 0.55))
      const wn = win.current
      if (wn) {
        // once the Google views exist they keep drawing while invisible, so the window never opens on a blank map
        setOpacity(wn, ramp(e, 0.05, 0.09), frames)
        // the window: from a small circle on the pin to the full rounded box (its content zooms in as it opens)
        const r0 = 26
        const R = phone ? 18 : 22
        const iy = (1 - w) * Math.max(0, wr.h / 2 - r0)
        const ix = (1 - w) * Math.max(0, wr.w / 2 - r0)
        const c1 = `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${lerp(r0, R, w).toFixed(1)}px)`
        if (c1 !== clipW) wn.style.clipPath = clipW = c1
        const sat = winSat.current
        if (sat) {
          sat.style.transform = `scale(${(w < 1 ? lerp(0.7, 1, w) : lerp(1, 1.3, sv)).toFixed(4)})`
          // once the 360 view covers it, the satellite stops drawing
          setOpacity(sat, sv >= 1 ? 0 : 1)
        }
        const sw = winStreet.current
        if (sw) {
          setOpacity(sw, ramp(sv, 0, 0.1), frames)
          // (closed = no clip at all while invisible, so the 360 view is already drawn when its circle opens)
          const c2 = sv >= 1 || sv <= 0 ? 'none' : `circle(${((Math.hypot(wr.w, wr.h) / 2 + 2) * sv).toFixed(1)}px at 50% 50%)`
          if (c2 !== clipS) sw.style.clipPath = clipS = c2
          sw.style.transform = `scale(${lerp(0.82, 1, ramp(sv, 0, 0.6)).toFixed(4)})`
        }
        // open = tappable (a tap opens the interactive view, on the street or the satellite, whichever is showing)
        const open = e > 0.36
        wn.classList.toggle('is-live', open)
        setInert(wn, !open)
        wn.dataset.tab = sv > 0.5 ? 'street' : 'sat'
        // "tap to look around" shows once the 360 view has settled (again after scrolling back up past it)
        wn.classList.toggle('is-hint', e > 0.86 || (e > 0.7 && wn.classList.contains('is-hint')))
      }
      setOpacity(winGlow.current, ramp(w, 0.85, 1))
      // the window's two Google views load when the scroll rests in the dive, at the latest just before Kakinada
      if (z > 0.85) makeFrames(true)
      const kc = ramp(z, 0.9, 0.98) * (compact ? 1 - ramp(w, 0, 0.4) : 1)
      setOpacity(scrim.current, ramp(z, 0.86, 0.97))
      const c = card.current
      if (c) {
        c.style.transform = `translate3d(0, ${((1 - kc) * 24).toFixed(1)}px, 0)`
        setOpacity(c, kc)
        setInert(c, kc < 0.5)
      }
      // the floating WhatsApp / back-to-top buttons step aside while the card is up on phones and while the window is open
      // (the card has both actions; nothing may cover Google's credits in the window)
      document.documentElement.classList.toggle('fs-landed', (phone && kc > 0.4) || w > 0.15)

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
    // the street window's Google views (satellite, then 360) as iframes, made once; never before the dive has begun,
    // so pages that only touch the footer load none. They are pictures here (no pointer events): the scroll stays the page's
    function makeFrames(force = false) {
      const a = winSat.current
      const b = winStreet.current
      if (frames || reduce || dead || !a || !b) return
      // not while the map's own tiles are still coming in (they would share the line); at the latest near Kakinada
      if (!force && !mapApi.current?.loaded()) return
      frames = true
      const mk = (box: HTMLElement, src: string, title: string) => {
        const f = document.createElement('iframe')
        f.className = 'fs-win-frame'
        f.title = title
        f.tabIndex = -1
        f.setAttribute('aria-hidden', 'true')
        f.referrerPolicy = 'no-referrer-when-downgrade'
        f.allowFullscreen = true
        // Google draws its map a moment after its page loads: fade in after that (no grey flash)
        f.addEventListener('load', () => window.setTimeout(() => f.classList.add('is-ready'), 600))
        f.dataset.src = src
        f.src = src
        box.appendChild(f)
        made.push(f)
        return f
      }
      satFrame.current = mk(a, satSrc(frameText.current.hl, SAT_D), frameText.current.sat)
      // the 360 view a moment later, so the two never start up at the same time
      frT2 = window.setTimeout(() => {
        if (!dead) mk(b, STREET, frameText.current.street)
      }, 900)
    }
    // scroll wakes the loop; it sleeps again once everything has caught up (no work while the page is still)
    const kick = () => {
      mapTry()
      if (!frames) {
        window.clearTimeout(frT)
        frT = window.setTimeout(() => zNow > 0.2 && makeFrames(), 450)
      }
      if (!live || raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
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
    return () => {
      dead = true
      document.documentElement.classList.remove('fs-landed')
      io.disconnect()
      ro.disconnect()
      cancelAnimationFrame(raf)
      window.clearTimeout(mapT)
      window.clearTimeout(frT)
      window.clearTimeout(frT2)
      for (const f of made) f.remove()
      satFrame.current = null
      window.removeEventListener('scroll', kick)
      mapApi.current?.destroy()
      mapApi.current = null
    }
  }, [reduce])
  // the map's labels follow the site language
  useEffect(() => {
    mapApi.current?.setLabels(labels)
  }, [labels.state, labels.city, labels.brand]) // eslint-disable-line react-hooks/exhaustive-deps
  // and so does the window's satellite (Google's place card)
  useEffect(() => {
    const f = satFrame.current
    const src = satSrc(lang === 'te' ? 'te' : 'en', SAT_D)
    if (!f || f.dataset.src === src) return
    f.classList.remove('is-ready')
    f.dataset.src = src
    f.src = src
  }, [lang])
  const openLook = (x: number, y: number) => setLook({ x, y, tab: win.current?.dataset.tab === 'sat' ? 'sat' : 'street' })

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
            <span ref={dim} className="fs-dim" aria-hidden />
            <span ref={scrim} className="fs-scrim" aria-hidden />
            {/* the street window: Google's satellite of our street, then the 360 Street View, opened by the scroll alone */}
            <span ref={winGlow} className="fs-win-glow" aria-hidden />
            <div
              ref={win}
              className="fs-win"
              role="button"
              tabIndex={0}
              aria-label={t('ft.lookTitle')}
              data-testid="footer-street"
              onClick={(ev) => openLook(ev.clientX, ev.clientY)}
              onKeyDown={(ev) => {
                if (ev.key !== 'Enter' && ev.key !== ' ') return
                ev.preventDefault()
                const b = ev.currentTarget.getBoundingClientRect()
                openLook(b.left + b.width / 2, b.top + b.height / 2)
              }}
            >
              <div ref={winSat} className="fs-win-view">
                <span className="fs-win-load" aria-hidden />
              </div>
              <div ref={winStreet} className="fs-win-view is-street">
                <span className="fs-win-load" aria-hidden />
              </div>
              <span className="fs-win-hint" aria-hidden>
                <Rotate3d size={16} aria-hidden />
                <span className="is-touch">{t('ft.lookTap')}</span>
                <span className="is-mouse">{t('ft.lookClick')}</span>
              </span>
            </div>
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
      {look && <OfficeLook from={look} tab={look.tab} directions={DIRECTIONS} onClose={() => setLook(null)} />}
    </footer>
  )
}
