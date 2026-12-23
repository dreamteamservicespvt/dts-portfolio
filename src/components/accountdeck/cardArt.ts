import { siFacebook, siInstagram, siYoutube } from 'simple-icons'
import type { ClientSocial } from '../../data/types'

/**
 * Card faces for the "Accounts we manage" deck, drawn on a canvas and used as WebGL textures.
 * Look copied from the founder's reference reel (Dts ads/references/social_accounts_ref_EM6CWlqPt.mp4,
 * "Carousel Animation V20"): tall gradient card, small title + sub top-left, one big value, white line art, footer line.
 * Colours sampled from the reel's cards (green surf, purple-orange coffee, red heart, blue tide) + 2 in the same family.
 */
export const PALETTE = [
  { top: '#46b886', mid: '#2a8a62', bot: '#0c4430', h: 155, s: 52 },
  { top: '#4a36c3', mid: '#9a58a0', bot: '#e4702a', h: 262, s: 58 },
  { top: '#d2446a', mid: '#a2213f', bot: '#55021a', h: 345, s: 66 },
  { top: '#4068d8', mid: '#2a46a6', bot: '#0f1c4a', h: 226, s: 62 },
  { top: '#f2a63c', mid: '#d4702a', bot: '#8a2f0c', h: 28, s: 80 },
  { top: '#2bb6c8', mid: '#1b7f98', bot: '#0b3350', h: 192, s: 64 },
] as const

export const ART_W = 600
export const ART_H = 800
export const FONT = '"Outfit", "Outfit Variable", system-ui, sans-serif'

const GLYPH = { instagram: siInstagram.path, facebook: siFacebook.path, youtube: siYoutube.path }
const NAME = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' }

/** instagram.com/handle, without https://www. and the trailing slash */
export const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '').replace(/\?.*$/, '')

export const handleOf = (s: ClientSocial) => {
  const h = s.handle || shortUrl(s.url).split('/').filter(Boolean).pop() || ''
  return h.startsWith('@') ? h : `@${h}`
}

function ellipsis(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

/** The business on the card: its cleaned logo (transparent, trimmed) and name. */
export type LogoArt = { cv: HTMLCanvasElement; dark: boolean }
export type CardBrand = { name: string; logo: LogoArt | null }

/**
 * Logo for the card (founder 23 Dec: real PNG logo, no app-icon tile, in the centre):
 * white backgrounds are cleared by a flood fill from the edges (inner whites stay), empty margins are trimmed,
 * and dark-ink logos are flagged so the card can put a soft light behind them.
 */
export function prepareLogo(im: HTMLImageElement): LogoArt {
  const nw = im.naturalWidth || 400
  const nh = im.naturalHeight || 200
  const k = Math.min(1, 520 / Math.max(nw, nh))
  const w = Math.max(1, Math.round(nw * k))
  const h = Math.max(1, Math.round(nh * k))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const g = cv.getContext('2d', { willReadFrequently: true })!
  g.drawImage(im, 0, 0, w, h)
  let d: ImageData
  try {
    d = g.getImageData(0, 0, w, h)
  } catch {
    return { cv, dark: false }
  }
  const a = d.data
  const near = (i: number, lim: number) => a[i + 3]! > 200 && Math.min(a[i]!, a[i + 1]!, a[i + 2]!) > lim
  let border = 0
  let white = 0
  for (let x = 0; x < w; x++)
    for (const y of [0, h - 1]) {
      border++
      if (near((y * w + x) * 4, 228)) white++
    }
  for (let y = 0; y < h; y++)
    for (const x of [0, w - 1]) {
      border++
      if (near((y * w + x) * 4, 228)) white++
    }
  if (white / border > 0.6) {
    const seen = new Uint8Array(w * h)
    const stack: number[] = []
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
    while (stack.length) {
      const q = stack.pop()!
      if (seen[q]) continue
      seen[q] = 1
      const i = q * 4
      if (!near(i, 205)) continue
      const m = Math.min(a[i]!, a[i + 1]!, a[i + 2]!)
      const al = m >= 238 ? 0 : (238 - m) / 33
      if (al > 0) for (let c = 0; c < 3; c++) a[i + c] = Math.max(0, Math.min(255, (a[i + c]! - 255 * (1 - al)) / al))
      a[i + 3] = Math.round(al * 255)
      const x = q % w
      if (x > 0) stack.push(q - 1)
      if (x < w - 1) stack.push(q + 1)
      if (q >= w) stack.push(q - w)
      if (q < w * (h - 1)) stack.push(q + w)
    }
    g.putImageData(d, 0, 0)
  }
  // trim the empty margin so the logo is centred by what you see; count dark ink
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  let seenPx = 0
  let darkPx = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (a[i + 3]! > 16) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
      if (a[i + 3]! > 128) {
        seenPx++
        if (0.2126 * a[i]! + 0.7152 * a[i + 1]! + 0.0722 * a[i + 2]! < 72) darkPx++
      }
    }
  if (x1 < 0) return { cv, dark: false }
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return { cv: out, dark: seenPx > 0 && darkPx / seenPx > 0.16 }
}

/** wrap the name into at most 2 lines at the biggest size that fits */
function fitName(ctx: CanvasRenderingContext2D, name: string, maxW: number) {
  const words = name.split(/\s+/).filter(Boolean)
  for (let size = 66; size >= 38; size -= 2) {
    ctx.font = `700 ${size}px ${FONT}`
    const lines: string[] = []
    let cur = ''
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w
      if (ctx.measureText(t).width <= maxW || !cur) cur = t
      else {
        lines.push(cur)
        cur = w
      }
    }
    if (cur) lines.push(cur)
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size }
  }
  ctx.font = `700 38px ${FONT}`
  return { lines: [ellipsis(ctx, name, maxW)], size: 38 }
}

const initialsOf = (name: string) =>
  name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export function drawCard(cv: HTMLCanvasElement, p: (typeof PALETTE)[number], s: ClientSocial | undefined, sub: string, seed: number, brand: CardBrand) {
  cv.width = ART_W
  cv.height = ART_H
  const ctx = cv.getContext('2d')!
  const W = ART_W
  const H = ART_H
  const pad = 50
  const cx = W / 2

  // background: top -> bottom gradient + soft glass light from the top right
  const g = ctx.createLinearGradient(0, 0, W * 0.25, H)
  g.addColorStop(0, p.top)
  g.addColorStop(0.55, p.mid)
  g.addColorStop(1, p.bot)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const r = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, W * 0.9)
  r.addColorStop(0, 'rgba(255,255,255,0.22)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = r
  ctx.fillRect(0, 0, W, H)
  const shade = ctx.createLinearGradient(0, H * 0.6, 0, H)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.18)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'

  // title row: official platform glyph + platform name (no account link yet = "Social media")
  const gs = 34
  let tx = pad
  if (s) {
    ctx.save()
    ctx.translate(pad, 52)
    ctx.scale(gs / 24, gs / 24)
    ctx.fill(new Path2D(GLYPH[s.platform]))
    ctx.restore()
    tx = pad + gs + 14
  }
  ctx.font = `600 36px ${FONT}`
  ctx.fillText(s ? NAME[s.platform] : 'Social media', tx, 82)
  ctx.globalAlpha = 0.66
  ctx.font = `400 29px ${FONT}`
  ctx.fillText(ellipsis(ctx, sub, W - pad * 2), pad, 126)
  ctx.globalAlpha = 1

  // the business, centred: the real logo (no tile) + its name (founder 23 Dec)
  const ly = 292
  const boxW = 380
  const boxH = 190
  if (brand.logo) {
    const L = brand.logo.cv
    if (brand.logo.dark) {
      // dark ink: a soft light behind it so it reads on the colour
      const glow = ctx.createRadialGradient(cx, ly, 0, cx, ly, 230)
      glow.addColorStop(0, 'rgba(255,255,255,0.92)')
      glow.addColorStop(0.45, 'rgba(255,255,255,0.55)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(cx - 240, ly - 240, 480, 480)
    }
    const k = Math.min(boxW / L.width, boxH / L.height)
    const lw = L.width * k
    const lh = L.height * k
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.28)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 8
    ctx.drawImage(L, cx - lw / 2, ly - lh / 2, lw, lh)
    ctx.restore()
  } else {
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.shadowColor = 'rgba(0,0,0,0.25)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 8
    ctx.beginPath()
    ctx.arc(cx, ly, 84, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = p.bot
    ctx.font = `700 64px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initialsOf(brand.name), cx, ly + 3)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
  }
  ctx.fillStyle = '#fff'
  const name = brand.name.replace(/\s*\(.*?\)\s*/g, ' ').trim()
  const { lines, size } = fitName(ctx, name, W - pad * 2)
  ctx.font = `700 ${size}px ${FONT}`
  ctx.textAlign = 'center'
  const nlh = size * 1.04
  lines.forEach((l, i) => ctx.fillText(l, cx, ly + boxH / 2 + 34 + size * 0.8 + i * nlh))
  ctx.textAlign = 'left'

  // white line art (two calm waves, like the reel's tide card); decoration only, no numbers
  const wy = 596
  const ph = seed * 1.7
  const span = W - pad * 2
  const waveY = (x: number, amp: number, freq: number, phase: number) =>
    wy + Math.sin((x / span) * Math.PI * freq + phase) * amp * (0.55 + 0.45 * Math.sin(((x + pad) / W) * Math.PI))
  const wave = (amp: number, freq: number, phase: number, alpha: number, lw: number) => {
    ctx.beginPath()
    for (let x = 0; x <= span; x += 4) {
      const y = waveY(x, amp, freq, phase)
      if (x) ctx.lineTo(pad + x, y)
      else ctx.moveTo(pad + x, y)
    }
    ctx.globalAlpha = alpha
    ctx.lineWidth = lw
    ctx.strokeStyle = '#fff'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  wave(24, 2.2, ph, 0.9, 4)
  wave(17, 2.6, ph + 1.9, 0.38, 3)
  ctx.globalAlpha = 1
  const mx = W * 0.62 - pad
  ctx.beginPath()
  ctx.arc(pad + mx, waveY(mx, 24, 2.2, ph), 8, 0, Math.PI * 2)
  ctx.fill()

  // footer: a centred pill button instead of the bare link (founder 23 Dec: 'route chupiyaku, button laga pettu')
  const label = s ? `Open ${NAME[s.platform]}` : 'View our work'
  ctx.font = `600 27px ${FONT}`
  const bh = 64
  const ig = s ? 26 : 0
  const bw = 26 + (ig ? ig + 12 : 0) + ctx.measureText(label).width + 14 + 16 + 26
  const bx = cx - bw / 2
  const by = H - 46 - bh
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.22)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = 'rgba(255,255,255,0.96)'
  ctx.beginPath()
  // pill by hand (older Safari has no roundRect)
  const rr = bh / 2
  ctx.moveTo(bx + rr, by)
  ctx.lineTo(bx + bw - rr, by)
  ctx.arc(bx + bw - rr, by + rr, rr, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(bx + rr, by + bh)
  ctx.arc(bx + rr, by + rr, rr, Math.PI / 2, (Math.PI * 3) / 2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = p.bot
  if (s) {
    ctx.save()
    ctx.translate(bx + 26, by + (bh - ig) / 2)
    ctx.scale(ig / 24, ig / 24)
    ctx.fill(new Path2D(GLYPH[s.platform]))
    ctx.restore()
  }
  ctx.textBaseline = 'middle'
  ctx.fillText(label, bx + 26 + (ig ? ig + 12 : 0), by + bh / 2 + 1)
  // arrow drawn as lines so every font shows it the same
  const ax = bx + bw - 26 - 16
  const ay = by + bh / 2
  ctx.strokeStyle = p.bot
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(ax, ay + 8)
  ctx.lineTo(ax + 16, ay - 8)
  ctx.moveTo(ax + 4, ay - 8)
  ctx.lineTo(ax + 16, ay - 8)
  ctx.lineTo(ax + 16, ay + 4)
  ctx.stroke()
  ctx.textBaseline = 'alphabetic'
}
