import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoBlending,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/*
  Started from the founder's reference reel (Dts ads/references/cinematic_theatre_ref_DhEr2soh72O.mp4); on 26 Dec he asked
  for a real movie hall: people in the seats, speakers, a real ceiling. So: red cloth seats, photographed wall panels and
  carpet, warm wall lamps, speakers, AC vents, curtains, doors. The people and the textures are AI pictures (public/cinematic).
  Units are about a metre. The screen stands at z = 0 facing +z; the rows climb towards +z.
  Names run as in our theatres (founder 26 Dec): A = the top row at the back, down to H by the screen. On the seat map
  A is at the top and the screen at the bottom, so seat 1 (left on the map) is on your right when you sit.

  The film is NOT drawn here: WebGL may not read a YouTube player. The canvas has a see-through hole where the screen
  is, and Theatre.tsx puts the real player behind it, with the CSS matrix from screenMatrix(), so the player turns with
  the camera and seats or walls pass in front of it correctly.
*/

export const ROWS = 8
export const SIDE = 6
export const COLS = SIDE * 2
const ROW_NAMES = 'ABCDEFGH'

// Measured like a real multiplex: almost wall to wall, front row half a screen width away, and from the last row the
// screen fills about 42 degrees (THX asks for 36 or more from the farthest seat)
const SCREEN = { w: 21, h: 11.8125, y: 7.1 }
const PITCH_X = 1.3
const AISLE = 2.4
const Z0 = 11
const PITCH_Z = 2.3
const RISE = 0.6
const HALF = 13.4
const BACK = 33
const CEIL = 14
/** half the width of what an eye takes in, at one metre: a natural wide lens on computers, narrower on a phone held upright */
const EYE_LENS = { wide: 0.76, tall: 0.46 }
/** eyes above the floor of the row */
const EYE = 1.86
/** CSS pixels kept free for the buttons while you sit: a margin at each side, or a strip under the film */
const SIDE_ROOM = 96
const UNDER = 84
/** below this stage height: a phone held sideways */
export const LOW = 500
/** where the buttons go while you sit. tall = a phone held upright: plenty of room below the film */
export type Layout = 'tall' | 'side' | 'under'
export const layoutOf = (w: number, h: number): Layout => (w / h < 0.85 ? 'tall' : h - (w * 9) / 16 >= UNDER ? 'under' : 'side')

export interface Seat {
  /** 0 = the row nearest the screen */
  row: number
  col: number
}
export const rowName = (s: Seat) => ROW_NAMES[ROWS - 1 - s.row]
export const seatNo = (s: Seat) => COLS - s.col
/** the seat at this line and place of the map, counted from its top left */
export const mapSeat = (line: number, place: number): Seat => ({ row: ROWS - 1 - line, col: COLS - 1 - place })

const seatX = (c: number) => (c < SIDE ? -1 : 1) * (AISLE / 2 + PITCH_X * ((c < SIDE ? SIDE - 1 - c : c - SIDE) + 0.5))
const rowZ = (r: number) => Z0 + r * PITCH_Z

interface Pose {
  pos: Vector3
  yaw: number
  pitch: number
  fov: number
  /** how far the picture is lifted, as a part of its height */
  up: number
}

/** where every seat stands in the picture from above (index = row * COLS + col), and the room one seat has, in CSS px */
export interface SeatSpots {
  at: { x: number; y: number }[]
  w: number
  h: number
}

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3)
const mix = (a: number, b: number, p: number) => a + (b - a) * p
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

function canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')
  if (x) draw(x)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** a soft round light, used for every glow (no bloom pass: phones) */
const glowTexture = () =>
  canvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.36)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
  })

/** big outlined wall letters with a light behind their feet: the reel's wall sign with our name (founder: this font, this
    size, not blue but a colour that goes with the hall, so the gold of the wall lamps) */
const signTexture = (text: string) =>
  canvas(2048, 420, (x) => {
    const glow = x.createRadialGradient(0, 0, 0, 0, 0, 200)
    glow.addColorStop(0, 'rgba(255,150,60,0.6)')
    glow.addColorStop(0.45, 'rgba(220,96,30,0.2)')
    glow.addColorStop(1, 'rgba(160,50,20,0)')
    x.setTransform(3.4, 0, 0, 1, 1080, 218)
    x.fillStyle = glow
    x.fillRect(-300, -210, 600, 420)
    x.font = '700 270px Outfit, sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    const width = x.measureText(text).width
    x.setTransform(1880 / width, 0, -0.2, 1, 1024 + 42, 214)
    const fill = x.createLinearGradient(0, -110, 0, 120)
    fill.addColorStop(0, '#1c0a07')
    fill.addColorStop(0.5, '#5a2a10')
    fill.addColorStop(1, '#f2a445')
    x.lineJoin = 'round'
    x.strokeStyle = 'rgba(255,166,80,0.42)'
    x.lineWidth = 24
    x.strokeText(text, 0, 0)
    x.strokeStyle = '#fff1d8'
    x.lineWidth = 13
    x.strokeText(text, 0, 0)
    x.fillStyle = fill
    x.fillText(text, 0, 0)
  })

/** woven seat cloth: used as its colour (light and dark threads) and as its height */
const clothTexture = () => {
  const t = canvas(256, 256, (x) => {
    x.fillStyle = '#d2d2d2'
    x.fillRect(0, 0, 256, 256)
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 64; i++) {
        const up = (i + j) % 2
        const v = Math.round((up ? 236 : 172) + rnd() * 26 - 13)
        x.fillStyle = `rgb(${v},${v},${v})`
        x.fillRect(i * 4, j * 4, up ? 4 : 3, up ? 3 : 4)
      }
    // worn, brushed patches
    for (let i = 0; i < 70; i++) {
      x.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},0.035)`
      x.beginPath()
      x.ellipse(rnd() * 256, rnd() * 256, 14 + rnd() * 34, 8 + rnd() * 16, rnd() * 3.14, 0, 6.3)
      x.fill()
    }
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** dark acoustic ceiling boards with thin gaps */
const boardTexture = () => {
  const t = canvas(512, 512, (x) => {
    x.fillStyle = '#2a2629'
    x.fillRect(0, 0, 512, 512)
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = rnd() > 0.5 ? 'rgba(255,240,230,0.05)' : 'rgba(0,0,0,0.22)'
      x.fillRect(rnd() * 512, rnd() * 512, 2, 2)
    }
    for (const [px, py] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
      const g = x.createLinearGradient(px, py, px + 256, py + 256)
      g.addColorStop(0, 'rgba(255,240,230,0.07)')
      g.addColorStop(1, 'rgba(0,0,0,0.25)')
      x.fillStyle = g
      x.fillRect(px, py, 256, 256)
      x.strokeStyle = '#070607'
      x.lineWidth = 9
      x.strokeRect(px, py, 256, 256)
    }
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** a four-way AC vent */
const ventTexture = () =>
  canvas(256, 256, (x) => {
    x.fillStyle = '#6d6a6a'
    x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 6; i++) {
      const d = 14 + i * 19
      x.lineWidth = 9
      x.strokeStyle = '#141314'
      x.strokeRect(d, d, 256 - 2 * d, 256 - 2 * d)
      x.lineWidth = 2
      x.strokeStyle = '#a5a09e'
      x.strokeRect(d + 6, d + 6, 244 - 2 * d, 244 - 2 * d)
    }
  })

/** speaker front: fine metal mesh over two dark cones */
const grilleTexture = () =>
  canvas(256, 384, (x) => {
    x.fillStyle = '#232326'
    x.fillRect(0, 0, 256, 384)
    for (const [cy, r] of [[252, 98], [84, 44]]) {
      const g = x.createRadialGradient(128, cy, r * 0.15, 128, cy, r)
      g.addColorStop(0, '#3a3a3f')
      g.addColorStop(0.3, '#101012')
      g.addColorStop(0.86, '#1b1b1e')
      g.addColorStop(0.93, '#4a4a50')
      g.addColorStop(1, '#17171a')
      x.fillStyle = g
      x.beginPath()
      x.arc(128, cy, r, 0, 6.3)
      x.fill()
    }
    x.fillStyle = 'rgba(0,0,0,0.6)'
    for (let j = 0; j < 64; j++) for (let i = 0; i < 43; i++) x.fillRect(i * 6 + (j % 2) * 3, j * 6, 3, 3)
    x.strokeStyle = '#050506'
    x.lineWidth = 12
    x.strokeRect(0, 0, 256, 384)
  })

/** a pair of hall doors with push bars */
const doorTexture = () =>
  canvas(384, 512, (x) => {
    x.fillStyle = '#1a1210'
    x.fillRect(0, 0, 384, 512)
    for (const px of [20, 197]) {
      const g = x.createLinearGradient(px, 0, px + 167, 0)
      g.addColorStop(0, '#4b2a1d')
      g.addColorStop(0.5, '#633a27')
      g.addColorStop(1, '#40241a')
      x.fillStyle = g
      x.fillRect(px, 22, 167, 490)
      x.strokeStyle = 'rgba(0,0,0,0.55)'
      x.lineWidth = 5
      x.strokeRect(px + 24, 52, 119, 170)
      x.strokeRect(px + 24, 306, 119, 150)
      x.fillStyle = '#b9b2a8'
      x.fillRect(px + 14, 258, 139, 15)
      x.fillStyle = '#6f6a64'
      x.fillRect(px, 470, 167, 42)
    }
  })

type Uv = [number, number, number, number]
/** put a plane's picture on this part of the texture */
function uvs<T extends BufferGeometry>(g: T, [u0, u1, v0, v1]: Uv): T {
  const a = g.attributes.uv
  for (let i = 0; i < a.count; i++) a.setXY(i, mix(u0, u1, a.getX(i)), mix(v0, v1, a.getY(i)))
  return g
}
/** a texture laid over a shape in real size: `size` metres per picture */
function worldUv<T extends BufferGeometry>(g: T, size: number): T {
  const { position: p, normal: n, uv } = g.attributes
  for (let i = 0; i < p.count; i++) {
    const [nx, ny] = [Math.abs(n.getX(i)), Math.abs(n.getY(i))]
    if (ny > 0.6) uv.setXY(i, p.getX(i) / size, p.getZ(i) / size)
    else if (nx > 0.6) uv.setXY(i, p.getZ(i) / size, p.getY(i) / size)
    else uv.setXY(i, p.getX(i) / size, p.getY(i) / size)
  }
  return g
}
/** one colour for a whole part, darker towards the floor (the light that never gets down there) */
function tint(g: BufferGeometry, hex: number, lo = -1, hi = 0): BufferGeometry {
  const c = new Color(hex)
  const p = g.attributes.position
  const a = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const k = mix(0.28, 1, clamp((p.getY(i) - lo) / (hi - lo), 0, 1))
    a.set([c.r * k, c.g * k, c.b * k], i * 3)
  }
  g.setAttribute('color', new BufferAttribute(a, 3))
  return g
}
const box = (w: number, h: number, d: number, r: number, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, r)

const RED = 0xd01a22
const RED_BACK = 0xa8141b
const SEAM = 0x5c0a0e
const BLACK = 0x1b1a1d

/**
 * One multiplex seat facing the screen (-z), standing on y = 0, after the founder's PVR photos (26 Dec): red cloth, a tall
 * back with a winged head rest, slim black arms shared with the next seat, seats shoulder to shoulder.
 * fine = rounder edges (phones get half the triangles)
 */
function seatGeometry(fine: boolean): BufferGeometry {
  const S = fine ? 2 : 1
  const at = (g: BufferGeometry, hex: number, x: number, y: number, z: number, tilt = 0, yaw = 0) => {
    if (yaw) g.rotateY(yaw)
    if (tilt) g.rotateX(tilt)
    return tint(worldUv(g.translate(x, y, z), 0.42), hex, 0.05, 0.85)
  }
  const T = 0.17
  const parts = [
    at(box(0.8, 0.34, 0.5, 0.04), BLACK, 0, 0.18, 0.12),
    // cushion: thick, with a rolled front and a seam before it
    at(box(1.1, 0.24, 0.72, 0.1, S), RED, 0, 0.53, 0.02, -0.07),
    at(box(1.1, 0.29, 0.26, 0.12, S), RED, 0, 0.51, -0.43, -0.07),
    at(box(1.02, 0.1, 0.06, 0.02), SEAM, 0, 0.6, -0.325),
    // back: wide side bolsters round a softer middle panel
    at(box(0.24, 0.84, 0.24, 0.1, S), RED, -0.43, 0.98, 0.35, T, 0.22),
    at(box(0.24, 0.84, 0.24, 0.1, S), RED, 0.43, 0.98, 0.35, T, -0.22),
    at(box(0.68, 0.42, 0.2, 0.08, S), RED, 0, 0.82, 0.34, T),
    at(box(0.68, 0.42, 0.2, 0.08, S), RED, 0, 1.18, 0.4, T),
    // head rest with ears
    at(box(0.72, 0.34, 0.2, 0.1, S), RED, 0, 1.52, 0.44, T),
    at(box(0.24, 0.34, 0.2, 0.09, S), RED, -0.42, 1.51, 0.4, T, 0.42),
    at(box(0.24, 0.34, 0.2, 0.09, S), RED, 0.42, 1.51, 0.4, T, -0.42),
    // seen from the row behind: a padded shell, a seam, a black kick plate
    at(box(1.08, 1.12, 0.13, 0.06, S), RED_BACK, 0, 1.1, 0.535, T),
    at(box(0.86, 0.03, 0.02, 0.008), SEAM, 0, 1.36, 0.652, T),
    at(box(1.02, 0.34, 0.08, 0.03), BLACK, 0, 0.4, 0.46, T),
  ]
  for (const k of [-1, 1]) {
    const x = k * 0.65
    // cloth side, arm with a rounded nose, cup holder in the nose
    parts.push(at(box(0.1, 0.6, 0.66, 0.04), RED_BACK, x, 0.5, 0.1))
    parts.push(at(box(0.15, 0.09, 0.66, 0.04, S), BLACK, x, 0.86, 0.06))
    parts.push(at(box(0.18, 0.13, 0.26, 0.06, S), BLACK, x, 0.84, -0.34, 0.12))
    parts.push(at(box(0.09, 0.42, 0.12, 0.03), BLACK, x, 0.62, -0.2, -0.3))
    parts.push(at(new CylinderGeometry(0.068, 0.068, 0.05, fine ? 14 : 8).toNonIndexed(), 0x040404, x, 0.892, -0.35, 0.12))
  }
  return mergeGeometries(parts)
}

/** legs under the picture of a sitting person. The thighs are drawn only for pictures that end at the waist */
const thighGeometry = () =>
  mergeGeometries([box(0.72, 0.36, 0.3, 0.12, 2).translate(0, 0.8, 0.02), ...[-1, 1].map((k) => box(0.33, 0.29, 0.78, 0.13, 2).translate(k * 0.18, 0.8, -0.2))])
const shinGeometry = () =>
  mergeGeometries([-1, 1].flatMap((k) => [box(0.19, 0.6, 0.2, 0.08, 2).translate(k * 0.18, 0.4, -0.5), box(0.16, 0.12, 0.34, 0.05, 1).translate(k * 0.18, 0.07, -0.58)]))
const TROUSERS = [0x15161a, 0x2c0b11, 0x171b26, 0x1c1815, 0x08201a, 0x18202f, 0x16130f, 0x17171b]

/** who sits where: `who` = the cell of the audience pictures */
interface Guest {
  i: number
  who: number
  size: number
}
const GUESTS: Guest[] = (() => {
  let seed = 42
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out: Guest[] = []
  let last = -1
  for (let i = 0; i < ROWS * COLS; i++) {
    const r = Math.floor(i / COLS)
    // few people like the first rows; friends sit side by side
    const near = out.length && out[out.length - 1].i === i - 1 && i % COLS ? 0.2 : 0
    if (rnd() > [0.1, 0.28, 0.42, 0.5, 0.52, 0.5, 0.46, 0.36][r] + near) continue
    let who = Math.floor(rnd() * 8)
    if (who === last || out.some((g) => g.who === who && Math.abs(g.i - i) <= COLS + 1)) who = (who + 3) % 8
    out.push({ i, who: (last = who), size: 0.95 + rnd() * 0.08 })
  }
  return out
})()
/**
 * The audience pictures (public/cinematic/audience-<view>.webp, 4 x 2 people, made by shots-review/people.py): the same eight
 * people seen from five sides, all looking at the screen. Everyone faces the screen from wherever you look (founder 26 Dec);
 * the picture is chosen by where the camera stands. In the pictures they look to the left, mirrored they look to the right.
 * w, h = one cell in metres, y = height of its lower edge, at = where the head is across the cell, waist = ends at the waist
 */
const VIEWS = {
  back: { w: 0.945, h: 0.888, y: 1.104, at: 0.495, waist: true },
  back34: { w: 0.829, h: 0.962, y: 1.022, at: 0.558, waist: true },
  side: { w: 1.137, h: 1.347, y: 0.665, at: 0.712, waist: false },
  front34: { w: 0.961, h: 1.104, y: 0.922, at: 0.56, waist: true },
  front: { w: 1.100, h: 1.049, y: 0.947, at: 0.435, waist: true },
} as const
type View = keyof typeof VIEWS
const VIEW_NAMES = Object.keys(VIEWS) as View[]
/** top of the head of a sitting person above the row's floor */
const HEAD = 1.94

export class Hall {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(45, 1, 0.1, 120)
  private roof = new Group()
  private seats!: InstancedMesh
  private crowd = {} as Record<View, { m: MeshBasicMaterial; who: InstancedMesh[] }>
  private guests: Guest[] = []
  private thighs!: InstancedMesh
  private shins!: InstancedMesh
  /** everything the film's light falls on, everything the house lamps light */
  private filmDir!: DirectionalLight
  private filmPoint!: PointLight
  private lamps: DirectionalLight[] = []
  private sky!: HemisphereLight
  private wallM!: MeshStandardMaterial
  /** the light of the running film: it changes a little with the pictures */
  private film = { on: false, now: 1, to: 1, hue: new Color(0xbcd6ff), hueTo: new Color(0xbcd6ff), timer: 0 }
  /** lights of the house that go down when a film plays: material + its full colour */
  private house: { m: MeshBasicMaterial; c: Color; min: number }[] = []
  private houseNow = 1
  private houseTo = 1
  private W = 1
  private H = 1
  private pose: Pose = { pos: new Vector3(0, 5, 20), yaw: 0, pitch: 0, fov: 45, up: 0 }
  private look = { yaw: 0, pitch: 0 }
  private spot: 'hall' | 'map' | Seat = 'hall'
  private mapNow = 0
  private mapSent = false
  private topLight!: DirectionalLight
  private chosen = -1
  private anim: { t0: number; ms: number; at: (p: number) => Pose; done?: () => void } | null = null
  private raf = 0
  private live = true
  /** a phone */
  private lite = Math.min(window.innerWidth, window.innerHeight) < 600
  private dirty = true
  private disposed = false
  /** after every drawn frame: place the DOM screen */
  onFrame: () => void = () => {}
  /** the camera hangs over the seats (again after a resize): the page lays its seat buttons on them */
  onMap: (s: SeatSpots) => void = () => {}

  constructor(el: HTMLCanvasElement, private reduce: boolean) {
    this.renderer = new WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x020203, 1)
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    // nothing in the hall moves: draw the shadows once
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = true
    this.camera.rotation.order = 'YXZ'
    this.build()
  }

  // ---------- the room ----------
  private build() {
    const s = this.scene
    const add = <M extends Material>(g: BufferGeometry, m: M, to: Scene | Group = s) => {
      const mesh = new Mesh(g, m)
      to.add(mesh)
      return mesh
    }
    /** a lamp of the house: goes down to `min` of its light while a film plays */
    const light = (hex: number, min: number, map?: Texture) => {
      const m = new MeshBasicMaterial({ color: hex, map: map ?? null, toneMapped: false })
      this.house.push({ m, c: new Color(hex), min })
      return m
    }
    const glow = glowTexture()
    const halo = (hex: number, opacity: number, min = 1) => {
      const m = new MeshBasicMaterial({ map: glow, color: hex, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
      if (min < 1) this.house.push({ m, c: new Color(hex), min })
      return m
    }
    const solid = (hex: number, roughness = 0.8) => new MeshStandardMaterial({ color: hex, roughness })
    const load = (file: string, use: (t: Texture) => void) =>
      new TextureLoader().load(file, (t) => {
        if (this.disposed) return t.dispose()
        t.colorSpace = SRGBColorSpace
        t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
        use(t)
        this.invalidate()
      })

    // ----- light: the film from the front, warm lamps from the walls, almost nothing else
    this.sky = new HemisphereLight(0x9a8f9c, 0x1a0d0c, 0.5)
    this.filmDir = new DirectionalLight(0xbcd6ff, 1.7)
    this.filmDir.position.set(0, 13, -9)
    this.filmDir.target.position.set(0, 1, 20)
    this.filmDir.castShadow = true
    this.filmDir.shadow.mapSize.setScalar(this.lite ? 1024 : 2048)
    this.filmDir.shadow.normalBias = 0.04
    this.filmDir.shadow.bias = -0.0006
    Object.assign(this.filmDir.shadow.camera, { left: -14, right: 14, top: 16, bottom: -16, near: 2, far: 60 })
    this.filmPoint = new PointLight(0xbcd6ff, 170, 0, 1.55)
    this.filmPoint.position.set(0, SCREEN.y, 3.4)
    s.add(this.sky, this.filmDir, this.filmDir.target, this.filmPoint)
    for (const k of [-1, 1]) {
      const l = new DirectionalLight(0xffb679, 0)
      l.position.set(k * 12, 11, 20)
      l.target.position.set(0, 1, 16)
      this.lamps.push(l)
      s.add(l, l.target)
    }
    // only for choosing a seat from above
    this.topLight = new DirectionalLight(0xfff0e2, 0)
    this.topLight.position.set(0, 30, 15)
    this.topLight.target.position.set(0, 0, 19)
    s.add(this.topLight, this.topLight.target)
    // what shiny things mirror: a bright screen in front, warm lamps left and right, dark elsewhere
    const world = new Scene()
    const pane = (w: number, h: number, hex: number, k: number, x: number, y: number, z: number, ry: number) => {
      const m = new Mesh(new PlaneGeometry(w, h).rotateY(ry).translate(x, y, z), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k) }))
      world.add(m)
    }
    world.add(new Mesh(new BoxGeometry(30, 16, 30), new MeshBasicMaterial({ color: 0x0d0809, side: BackSide })))
    pane(16, 9, 0xbcd6ff, 3.2, 0, 3, -13, 0)
    for (const z of [-6, 2, 10]) for (const k of [-1, 1]) pane(1.6, 5, 0xff9a4a, 3, k * 13, 3, z, (-k * Math.PI) / 2)
    const pm = new PMREMGenerator(this.renderer)
    s.environment = pm.fromScene(world, 0.05).texture
    pm.dispose()

    // ----- floor: carpet steps, a lit nose on every step of the aisle
    const carpet = new MeshStandardMaterial({ color: 0x4a3a3c, roughness: 1, envMapIntensity: 0.15 })
    load('/cinematic/carpet.webp', (t) => {
      t.wrapS = t.wrapT = RepeatWrapping
      carpet.map = t
      carpet.color.set(0xffffff)
      carpet.needsUpdate = true
    })
    const front = Z0 - PITCH_Z * 0.62
    const steps: BufferGeometry[] = [new BoxGeometry(HALF * 2, 0.2, front + 2).translate(0, -0.1, front / 2 - 1)]
    const noses: BufferGeometry[] = []
    const treads: BufferGeometry[] = []
    const trims: BufferGeometry[] = []
    for (let r = 0; r < ROWS; r++) {
      const z0 = front + r * PITCH_Z
      const depth = r === ROWS - 1 ? BACK - z0 : PITCH_Z
      const h = r * RISE + 0.2
      steps.push(new BoxGeometry(HALF * 2, h, depth).translate(0, r * RISE - h / 2, z0 + depth / 2))
      if (r) {
        const y = r * RISE
        trims.push(new BoxGeometry(HALF * 2, 0.03, 0.05).translate(0, y, z0))
        noses.push(new BoxGeometry(AISLE - 0.2, 0.03, 0.035).translate(0, y - 0.035, z0 - 0.02))
        treads.push(new PlaneGeometry(AISLE + 0.8, 1.5).rotateX(-Math.PI / 2).translate(0, y - RISE + 0.02, z0 - 0.35))
        // half steps in the aisle, as in a real stand
        steps.push(new BoxGeometry(AISLE, RISE / 2, 0.55).translate(0, y - RISE * 0.75, z0 - 0.27))
        noses.push(new BoxGeometry(AISLE - 0.2, 0.025, 0.03).translate(0, y - RISE / 2 - 0.03, z0 - 0.56))
      }
    }
    const floor = add(mergeGeometries(steps.map((g) => worldUv(g, 4.2))), carpet)
    floor.receiveShadow = true
    add(mergeGeometries(trims), solid(0x2a201d, 0.5))
    add(mergeGeometries(noses), light(0xffc58a, 0.4))
    add(mergeGeometries(treads), halo(0xff9a50, 0.2, 0.4))

    // ----- the screen: a hole in the picture (alpha 0) in a black frame, on a low stage, between velvet curtains
    const hole = new MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: NoBlending })
    add(new PlaneGeometry(SCREEN.w, SCREEN.h).translate(0, SCREEN.y, 0), hole)
    add(new PlaneGeometry(HALF * 2, CEIL).translate(0, CEIL / 2, -0.06), new MeshBasicMaterial({ color: 0x030303 }))
    const [sw, sh] = [SCREEN.w / 2, SCREEN.h / 2]
    add(
      mergeGeometries([
        new BoxGeometry(SCREEN.w + 0.5, 0.25, 0.16).translate(0, SCREEN.y + sh + 0.125, 0.06),
        new BoxGeometry(SCREEN.w + 0.5, 0.25, 0.16).translate(0, SCREEN.y - sh - 0.125, 0.06),
        new BoxGeometry(0.25, SCREEN.h, 0.16).translate(-sw - 0.125, SCREEN.y, 0.06),
        new BoxGeometry(0.25, SCREEN.h, 0.16).translate(sw + 0.125, SCREEN.y, 0.06),
      ]),
      solid(0x060607, 0.9),
    )
    add(new BoxGeometry(HALF * 2, 0.62, 2.5).translate(0, 0.31, 1.25), solid(0x120d0d, 0.45))
    add(new BoxGeometry(HALF * 2, 0.03, 0.04).translate(0, 0.6, 2.52), light(0xffb878, 0.1))
    const velvet = new MeshStandardMaterial({ color: 0x5f0a13, roughness: 0.92, envMapIntensity: 0.12 })
    for (const k of [-1, 1]) {
      const w = HALF - sw - 0.2
      const g = new PlaneGeometry(w, CEIL - 0.6, 90, 1)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.55 + Math.sin(p.getX(i) * 11.5) * 0.17 + Math.sin(p.getX(i) * 4.3 + 1) * 0.07)
      g.computeVertexNormals()
      add(g.translate(k * (sw + 0.25 + w / 2), CEIL / 2 + 0.3, 0), velvet)
    }
    // light the film throws on the floor in front of it
    add(new PlaneGeometry(HALF * 2.1, 11).rotateX(-Math.PI / 2).translate(0, 0.03, 5.6), halo(0x5f7fb8, 0.2))

    // ----- walls: photographed panels. Three bays with a lamp on each side; plain panels by the screen
    const wallM = (this.wallM = new MeshStandardMaterial({ color: 0x3a1a1c, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.95, envMapIntensity: 0.1 }))
    load('/cinematic/wall.webp', (t) => {
      wallM.map = wallM.emissiveMap = t
      wallM.color.set(0xffffff)
      wallM.needsUpdate = true
    })
    const bays: BufferGeometry[] = []
    const PLAIN = 1.4
    const BAY0 = 8.4
    const BAY = (BACK - BAY0) / 3
    for (const k of [-1, 1]) {
      const side = (z0: number, w: number, uv: Uv) => bays.push(uvs(new PlaneGeometry(w, CEIL), uv).rotateY((-k * Math.PI) / 2).translate(k * HALF, CEIL / 2, z0 + w / 2))
      for (let i = 0; i < 6; i++) side(i * PLAIN, PLAIN, i % 2 ? [0.2, 0.002, 0, 1] : [0.002, 0.2, 0, 1])
      for (let i = 0; i < 3; i++) side(BAY0 + i * BAY, BAY, [0, 1, 0, 1])
    }
    const BW = (HALF * 2) / 4
    for (let i = 0; i < 4; i++) bays.push(uvs(new PlaneGeometry(BW, CEIL), [0, 1, 0, 1]).rotateY(Math.PI).translate(-HALF + BW * (i + 0.5), CEIL / 2, BACK))
    add(mergeGeometries(bays), wallM, this.roof)

    // the name on both walls, right along the rows
    const signM = new MeshBasicMaterial({ map: signTexture('DREAM TEAM'), transparent: true, depthWrite: false, toneMapped: false })
    this.house.push({ m: signM, c: new Color(0xffffff), min: 0.03 })
    for (const k of [-1, 1]) add(new PlaneGeometry(18.5, 3.8).rotateY((-k * Math.PI) / 2).translate(k * (HALF - 0.1), 7.2, 13.4), signM, this.roof)

    // doors and exit signs under the name
    const doorM = new MeshStandardMaterial({ map: doorTexture(), roughness: 0.6 })
    const exitM = light(
      0xffffff,
      0.75,
      canvas(256, 96, (c) => {
        c.fillStyle = '#0c7a3c'
        c.fillRect(0, 0, 256, 96)
        c.strokeStyle = '#d8ffe6'
        c.lineWidth = 6
        c.strokeRect(7, 7, 242, 82)
        c.fillStyle = '#f2fff7'
        c.font = '700 58px Outfit, sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('EXIT', 128, 52)
      }),
    )
    const exitGlow = halo(0x1fd46d, 0.3, 0.75)
    for (const k of [-1, 1]) {
      const x = k * (HALF - 0.06)
      const ry = (-k * Math.PI) / 2
      add(new PlaneGeometry(2.3, 3.1).rotateY(ry).translate(x, 1.55, 6), doorM, this.roof)
      add(new PlaneGeometry(1.15, 0.43).rotateY(ry).translate(x - k * 0.04, 3.5, 6), exitM, this.roof)
      add(new PlaneGeometry(3.6, 2.4).rotateY(ry).translate(x - k * 0.02, 3.5, 6), exitGlow, this.roof)
    }

    // ----- speakers: on the walls between the lamps, two at the back (none by the stage: founder)
    const places: [number, number, number][] = []
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) places.push([k * (HALF - 0.62), 10.7, BAY0 + i * BAY])
      places.push([k * (HALF - 0.62), 10.7, BACK - 1.1])
      places.push([k * BW, 10, BACK - 0.62])
    }
    const bodyM = new MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.5 })
    const frontM = new MeshStandardMaterial({ map: grilleTexture(), roughness: 0.55 })
    const bodies = new InstancedMesh(mergeGeometries([box(1, 1.5, 0.66, 0.07), new BoxGeometry(0.16, 0.5, 0.6).translate(0, 0.1, -0.5)].map((g) => (g.index ? g.toNonIndexed() : g))), bodyM, places.length)
    const fronts = new InstancedMesh(new PlaneGeometry(0.9, 1.38).translate(0, 0, 0.336), frontM, places.length)
    const shade = new MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false })
    const m = new Matrix4()
    places.forEach(([x, y, z], i) => {
      const from = new Vector3(x, y, z)
      m.lookAt(new Vector3(0, 2.4, Math.min(z + 0.6, BACK - 6)), from, new Vector3(0, 1, 0)).setPosition(from)
      bodies.setMatrixAt(i, m)
      fronts.setMatrixAt(i, m)
      const back = Math.abs(x) < 9
      const g = new PlaneGeometry(2.6, 3.4).rotateY(back ? Math.PI : (-Math.sign(x) * Math.PI) / 2)
      add(back ? g.translate(x, y - 0.3, BACK - 0.03) : g.translate(Math.sign(x) * (HALF - 0.03), y - 0.3, z), shade, this.roof)
    })
    this.roof.add(bodies, fronts)

    // ----- ceiling: dark boards, cross beams, a warm cove along both sides, down lights, AC vents
    s.add(this.roof)
    const boards = boardTexture()
    const boardM = new MeshStandardMaterial({ map: boards, roughness: 0.95, envMapIntensity: 0.2 })
    add(worldUv(new PlaneGeometry(HALF * 2, BACK + 2).rotateX(Math.PI / 2).translate(0, CEIL, BACK / 2 - 1), 2.7), boardM, this.roof)
    const drop: BufferGeometry[] = []
    const cove: BufferGeometry[] = []
    const wash: BufferGeometry[] = []
    const SIDE_W = 2.6
    for (const k of [-1, 1]) {
      const x = k * (HALF - SIDE_W / 2)
      drop.push(new BoxGeometry(SIDE_W, 0.7, BACK).translate(x, CEIL - 0.35, BACK / 2))
      cove.push(new BoxGeometry(0.05, 0.05, BACK - 1.6).translate(k * (HALF - SIDE_W - 0.03), CEIL - 0.62, BACK / 2 + 0.6))
      wash.push(new PlaneGeometry(4.2, BACK + 3).rotateX(Math.PI / 2).translate(k * (HALF - SIDE_W - 0.5), CEIL - 0.02, BACK / 2))
    }
    const BEAMS = [5.2, 11.6, 18, 24.4]
    for (const z of BEAMS) drop.push(new BoxGeometry((HALF - SIDE_W) * 2, 0.42, 0.7).translate(0, CEIL - 0.21, z))
    add(mergeGeometries(drop.map((g) => worldUv(g, 2.7))), boardM, this.roof)
    add(mergeGeometries(cove), light(0xffc48a, 0), this.roof)
    add(mergeGeometries(wash), halo(0xff9d55, 0.42, 0), this.roof)
    const discs: BufferGeometry[] = []
    const rims: BufferGeometry[] = []
    const pools: BufferGeometry[] = []
    const vents: BufferGeometry[] = []
    for (const z of [2.6, 8.4, 14.8, 21.2, 28]) {
      for (const x of [-7.6, -2.6, 2.6, 7.6]) {
        discs.push(new CircleGeometry(0.15, 18).rotateX(Math.PI / 2).translate(x, CEIL - 0.03, z))
        rims.push(new CircleGeometry(0.23, 18).rotateX(Math.PI / 2).translate(x, CEIL - 0.02, z))
        pools.push(new PlaneGeometry(2.6, 2.6).rotateX(Math.PI / 2).translate(x, CEIL - 0.015, z))
      }
      if (z > 5) for (const x of [-5.1, 5.1]) vents.push(new PlaneGeometry(1.35, 1.35).rotateX(Math.PI / 2).translate(x, CEIL - 0.03, z))
    }
    add(mergeGeometries(rims), solid(0x0a0a0b), this.roof)
    add(mergeGeometries(discs), light(0xfff0dc, 0.02), this.roof)
    add(mergeGeometries(pools), halo(0xffb070, 0.34, 0), this.roof)
    add(mergeGeometries(vents), new MeshStandardMaterial({ map: ventTexture(), roughness: 0.6 }), this.roof)

    // projection windows in the back wall
    const booth = light(0xcfe0ff, 0.9)
    for (const wx of [-1.7, 0, 1.7]) {
      add(new PlaneGeometry(wx ? 0.8 : 1.3, 0.62).rotateY(Math.PI).translate(wx, 9.4, BACK - 0.05), booth, this.roof)
      add(new PlaneGeometry(3, 2.2).rotateY(Math.PI).translate(wx, 9.4, BACK - 0.08), halo(0x9fc0ff, 0.35), this.roof)
    }

    // ----- the seats
    const n = ROWS * COLS
    const weave = clothTexture()
    const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.28, map: weave, bumpMap: weave, bumpScale: 0.8 })
    this.seats = new InstancedMesh(seatGeometry(!this.lite), cloth, n)
    this.seats.castShadow = this.seats.receiveShadow = true
    // our mark in gold thread, on the front of every head rest and small on its back
    const badge = new MeshStandardMaterial({ transparent: true, opacity: 0, color: 0xf0b13c, emissive: 0x5c3a08, roughness: 0.6, depthWrite: false })
    const badges = new InstancedMesh(
      mergeGeometries([new PlaneGeometry(0.42, 0.14).rotateY(Math.PI).rotateX(0.17).translate(0, 1.53, 0.325), new PlaneGeometry(0.33, 0.11).rotateX(0.17).translate(0, 1.5, 0.675)]),
      badge,
      n,
    )
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        m.makeTranslation(seatX(c), r * RISE, rowZ(r))
        this.seats.setMatrixAt(r * COLS + c, m)
        this.paintSeat(r * COLS + c, false)
        badges.setMatrixAt(r * COLS + c, m)
      }
    }
    this.seats.computeBoundingSphere()
    s.add(this.seats, badges)
    load('/brand/mark-on-dark.png', (t) => {
      badge.map = t
      badge.opacity = 1
      badge.needsUpdate = true
    })

    // ----- the audience
    for (const view of VIEW_NAMES) {
      const { w, h, y, at } = VIEWS[view]
      const mat = new MeshBasicMaterial({ alphaTest: 0.4, alphaToCoverage: true, side: DoubleSide, toneMapped: false, visible: false })
      this.crowd[view] = { m: mat, who: [] }
      for (let who = 0; who < 8; who++) {
        const u = who % 4
        const v = who < 4 ? 1 : 0
        const g = uvs(new PlaneGeometry(w, h), [u / 4 + 0.002, (u + 1) / 4 - 0.002, v / 2 + 0.003, (v + 1) / 2 - 0.003])
        const im = new InstancedMesh(g.translate((0.5 - at) * w, y + h / 2, 0), mat, GUESTS.length)
        im.count = 0
        im.frustumCulled = false
        this.crowd[view].who.push(im)
        s.add(im)
      }
      load(`/cinematic/audience-${view}.webp`, (t) => {
        mat.map = t
        mat.visible = true
        mat.needsUpdate = true
      })
    }
    const trousers = new MeshStandardMaterial({ roughness: 1, envMapIntensity: 0 })
    this.thighs = new InstancedMesh(thighGeometry(), trousers, GUESTS.length)
    this.shins = new InstancedMesh(shinGeometry(), trousers, GUESTS.length)
    for (const im of [this.thighs, this.shins]) {
      im.setColorAt(0, new Color())
      im.frustumCulled = false
      s.add(im)
    }
    this.seatCrowd(this.poseFor('hall').pos)
  }

  /** who may stay seated for a viewer at `eye`: nobody in his own seat or right beside him, and no head in front of the film */
  private seatCrowd(eye: Vector3, mine?: Seat) {
    this.guests = GUESTS.filter(({ i, size }) => {
      const r = Math.floor(i / COLS)
      const c = i % COLS
      if (mine && r === mine.row && Math.abs(c - mine.col) < 3) return false
      const z = rowZ(r) + 0.12
      if (z > eye.z - 0.4) return true
      // follow the line from the eye over the head to the screen
      const k = eye.z / (eye.z - z)
      const y = eye.y + (r * RISE + HEAD * size - eye.y) * k
      const x = eye.x + (seatX(c) - eye.x) * k
      return y < SCREEN.y - SCREEN.h / 2 + 0.1 || Math.abs(x) > SCREEN.w / 2 + 1.2
    })
  }
  /** put every person's picture in his seat, turned to the camera, seen from the right side */
  private faceCrowd() {
    const cam = this.camera.position
    const m = new Matrix4()
    const q = new Quaternion()
    const Y = new Vector3(0, 1, 0)
    const at = new Vector3()
    const by = new Vector3()
    const c = new Color()
    const count = Object.fromEntries(VIEW_NAMES.map((v) => [v, Array(8).fill(0)])) as Record<View, number[]>
    let thighs = 0
    let shins = 0
    // from high above they would be flat cards: the seat map shows the empty hall
    if (cam.y < 10.5)
      for (const { i, who, size } of this.guests) {
        const r = Math.floor(i / COLS)
        const x = seatX(i % COLS)
        at.set(x, r * RISE, rowZ(r) + 0.1)
        const turn = Math.atan2(cam.x - at.x, cam.z - at.z)
        // 0 = the camera is right behind him, 180 = in front of him
        const deg = (Math.abs(turn) * 180) / Math.PI
        const view: View = deg < 20 ? 'back' : deg < 66 ? 'back34' : deg < 114 ? 'side' : deg < 158 ? 'front34' : 'front'
        q.setFromAxisAngle(Y, turn)
        by.set(turn > 0 ? -size : size, size, size)
        const im = this.crowd[view].who[who]
        im.setMatrixAt(count[view][who]++, m.compose(at, q, by))
        m.makeTranslation(x, r * RISE, rowZ(r))
        c.setHex(TROUSERS[who])
        this.shins.setMatrixAt(shins, m)
        this.shins.setColorAt(shins++, c)
        if (VIEWS[view].waist) {
          this.thighs.setMatrixAt(thighs, m)
          this.thighs.setColorAt(thighs++, c)
        }
      }
    for (const v of VIEW_NAMES)
      this.crowd[v].who.forEach((im, who) => {
        im.count = count[v][who]
        im.instanceMatrix.needsUpdate = true
      })
    this.thighs.count = thighs
    this.shins.count = shins
    for (const im of [this.thighs, this.shins]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  }

  // ---------- camera ----------
  /** the lens that fits the screen into the free part of the picture from this point */
  private fit(pos: Vector3, fx: number, fy: number, max: number, up: number): Pose {
    // look at the middle of what the eye sees, not of the screen: from the side the near half looks bigger
    const side = (x: number) => Math.atan2(pos.x - x, pos.z)
    const lift = (y: number) => Math.atan2(y - pos.y, Math.hypot(pos.x, pos.z))
    const yaw = (side(-SCREEN.w / 2) + side(SCREEN.w / 2)) / 2
    const pitch = (lift(SCREEN.y - SCREEN.h / 2) + lift(SCREEN.y + SCREEN.h / 2)) / 2
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)).invert()
    let tan = 0
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const v = new Vector3((sx * SCREEN.w) / 2, SCREEN.y + (sy * SCREEN.h) / 2, 0).sub(pos).applyQuaternion(q)
        tan = Math.max(tan, Math.abs(v.x / v.z) / (fx * (this.W / this.H)), Math.abs(v.y / v.z) / fy)
      }
    return { pos, yaw, pitch, fov: clamp((2 * Math.atan(tan) * 180) / Math.PI, 14, max), up }
  }

  private poseFor(spot: 'hall' | 'map' | Seat): Pose {
    const tall = this.W / this.H < 0.85
    if (spot === 'hall') return this.fit(new Vector3(0, tall ? 7.6 : 7.3, 26.4), tall ? 0.96 : 0.6, 0.6, 84, tall ? 0.07 : 0.07)
    if (spot === 'map') {
      // straight down on the rows, after half a turn: the back row (A) at the top, the screen at the bottom.
      // px = CSS pixels per metre, as big as the free room between the heading and the bottom allows
      const y = 40
      const [top, bottom] = this.H < LOW ? [16, 48] : [166, 96]
      const px = Math.min((this.W - 26) / 18.8, (this.H - top - bottom) / 18.4, 38)
      const mid = Z0 + ((ROWS - 1) * PITCH_Z) / 2
      const z = mid - (this.H / 2 - (top + this.H - bottom) / 2) / px
      const tan = this.H / 2 / px / (y - 2.4)
      return { pos: new Vector3(0, y, z), yaw: Math.PI, pitch: -Math.PI / 2, fov: (2 * Math.atan(tan) * 180) / Math.PI, up: 0 }
    }
    const eye = new Vector3(seatX(spot.col), spot.row * RISE + EYE, rowZ(spot.row) - 0.15)
    // The same lens in every seat, like an eye: only the distance and the place change what you see. From the back row the
    // screen is about half the picture with the ceiling, the rows and the people around it (founder 26 Dec, and the photos
    // people take in the last row of AAA, AMB or Mythri); by the screen it is as big as the room allows. Pressing Play
    // moves nothing ("don't zoom").
    const lay = layoutOf(this.W, this.H)
    const wide = this.W / this.H
    const [fx, fy] = lay === 'tall' ? [1, 0.7] : lay === 'under' ? [1, (this.H - UNDER) / this.H] : [1 - (2 * SIDE_ROOM) / this.W, (this.H - 8) / this.H]
    const p = this.fit(eye, fx, fy, 114, 0)
    const need = Math.tan((p.fov * Math.PI) / 360)
    const tan = Math.max(need, (lay === 'tall' ? EYE_LENS.tall : EYE_LENS.wide) / wide)
    // spare: 0 = the film fills the room, towards 1 = small and far
    const spare = 1 - need / tan
    // from a side seat you face half way between straight ahead and the screen, as far as the film stays in the picture
    p.yaw -= Math.sign(p.yaw) * Math.min(Math.abs(p.yaw) * 0.45, Math.max(0, tan * wide * fx - need * wide * fx) * 0.85)
    p.fov = (2 * Math.atan(tan) * 180) / Math.PI
    // the free room goes mostly below the film: there are the rows in front of you
    p.up = lay === 'tall' ? 0.09 : lay === 'under' ? UNDER / 2 / this.H + spare * 0.08 : spare * 0.16
    return p
  }

  private move(to: () => Pose, ms: number, lift = 0, done?: () => void) {
    const from: Pose = { pos: this.pose.pos.clone(), yaw: this.pose.yaw + this.look.yaw, pitch: this.pose.pitch + this.look.pitch, fov: this.pose.fov, up: this.pose.up }
    this.look = { yaw: 0, pitch: 0 }
    const run = (p: number): Pose => {
      const b = to()
      const e = ease(p)
      const pos = from.pos.clone().lerp(b.pos, e)
      pos.y += Math.sin(Math.PI * e) * lift
      return { pos, yaw: mix(from.yaw, b.yaw, e), pitch: mix(from.pitch, b.pitch, e), fov: mix(from.fov, b.fov, e), up: mix(from.up, b.up, e) }
    }
    this.start(run, this.reduce ? 0 : ms, done)
  }

  private start(at: (p: number) => Pose, ms: number, done?: () => void) {
    this.anim = { t0: performance.now(), ms, at, done }
    this.invalidate()
  }

  /** the reel's opening: from the front, looking back at the seats, round past the wall sign, to the screen */
  intro(done: () => void) {
    this.spot = 'hall'
    this.look = { yaw: 0, pitch: 0 }
    const end = this.poseFor('hall')
    const path = new CatmullRomCurve3([new Vector3(2.6, 4.9, 4.6), new Vector3(1.7, 5.3, 8), new Vector3(1.2, 6.6, 16.5), end.pos.clone()])
    const wide = this.W / this.H < 0.85 ? 74 : 56
    this.start(
      (p) => {
        const e = ease(p)
        return { pos: path.getPoint(e), yaw: mix(Math.PI * 1.13, end.yaw, easeOut(p) * 0.35 + e * 0.65), pitch: mix(-0.1, end.pitch, e), fov: mix(wide, this.poseFor('hall').fov, ease(clamp(p * 1.3 - 0.3, 0, 1))), up: end.up }
      },
      this.reduce ? 0 : 5200,
      done,
    )
  }

  toHall(done?: () => void) {
    this.spot = 'hall'
    this.seatCrowd(this.poseFor('hall').pos)
    this.move(() => this.poseFor('hall'), 1500, 0, done)
  }
  toMap() {
    this.spot = 'map'
    this.mapSent = false
    this.move(() => this.poseFor('map'), 1600)
  }
  toSeat(s: Seat, done?: () => void) {
    const fromSeat = typeof this.spot === 'object'
    this.spot = s
    this.seatCrowd(this.poseFor(s).pos, s)
    this.paintSeat(this.chosen, false)
    this.paintSeat((this.chosen = s.row * COLS + s.col), true)
    this.move(() => this.poseFor(s), 1700, fromSeat ? 1.6 : 0, done)
  }
  private paintSeat(i: number, on: boolean) {
    if (i < 0) return
    const c = new Color()
    // the screen's light reaches the back rows less; the chosen seat glows
    this.seats.setColorAt(i, c.setScalar(on ? 1.9 : 1 - Math.floor(i / COLS) * 0.035))
    if (this.seats.instanceColor) this.seats.instanceColor.needsUpdate = true
  }
  /** jump to the end of the running camera move */
  skip() {
    if (this.anim) this.anim.ms = 0
    this.invalidate()
  }
  get moving() {
    return !!this.anim
  }

  /** drag: dx, dy in CSS pixels */
  turn(dx: number, dy: number) {
    if (this.anim || this.spot === 'map') return
    const k = ((this.pose.fov * Math.PI) / 180 / this.H) * 1.15
    this.look.yaw = clamp(this.look.yaw + dx * k, -2.9, 2.9)
    this.look.pitch = clamp(this.look.pitch + dy * k, -0.75, 0.6)
    this.invalidate()
  }
  recentre() {
    const spot = this.spot
    this.move(() => this.poseFor(spot), 800)
  }
  get turned() {
    return Math.abs(this.look.yaw) > 0.16 || Math.abs(this.look.pitch) > 0.16
  }

  /** every seat's place in the picture right now */
  private spots(): SeatSpots {
    const at = Array.from({ length: ROWS * COLS }, (_, i) => {
      const r = Math.floor(i / COLS)
      const v = new Vector3(seatX(i % COLS), r * RISE + 0.6, rowZ(r)).project(this.camera)
      return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H }
    })
    return { at, w: Math.abs(at[1].x - at[0].x), h: Math.abs(at[COLS].y - at[0].y) }
  }

  /** the seat under this point of the stage */
  pick(px: number, py: number): Seat | null {
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2((px / this.W) * 2 - 1, 1 - (py / this.H) * 2), this.camera)
    const hit = ray.intersectObject(this.seats)[0]
    return hit?.instanceId === undefined ? null : { row: Math.floor(hit.instanceId / COLS), col: hit.instanceId % COLS }
  }

  // ---------- light ----------
  /** 1 = lights on, 0 = lights down for the film */
  setHouse(v: number) {
    this.houseTo = v
    this.film.on = !v && !this.reduce
    if (!this.film.on) this.film.to = 1
    if (this.reduce) this.houseNow = v
    this.invalidate()
  }

  // ---------- the DOM screen ----------
  /** CSS matrix3d that puts a bw x bh element (origin 0 0) exactly on the screen; null = the whole screen is behind us */
  screenMatrix(bw: number, bh: number): string | null {
    const cam = this.camera
    const vp = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    let front = false
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const e = vp.elements
        const x = (sx * SCREEN.w) / 2
        const y = SCREEN.y + (sy * SCREEN.h) / 2
        if (e[3] * x + e[7] * y + e[15] > 0.05) front = true
      }
    if (!front) return null
    const { W, H } = this
    const port = new Matrix4().set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1)
    const px = new Matrix4().set(SCREEN.w / bw, 0, 0, -SCREEN.w / 2, 0, -SCREEN.h / bh, 0, SCREEN.y + SCREEN.h / 2, 0, 0, 1, 0, 0, 0, 0, 1)
    const t = port.multiply(vp).multiply(px).elements
    return `matrix3d(${t.map((v) => (Math.abs(v) < 1e-9 ? 0 : +v.toFixed(9))).join(',')})`
  }

  // ---------- loop ----------
  resize(w: number, h: number) {
    if (!w || !h || (w === this.W && h === this.H)) return
    this.W = w
    this.H = h
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 900 ? 1.6 : 2))
    this.renderer.setSize(w, h, false)
    if (!this.anim) this.pose = this.poseFor(this.spot)
    this.mapSent = false
    this.invalidate()
  }
  /** off screen: stop drawing */
  setLive(v: boolean) {
    this.live = v
    if (v) this.invalidate()
  }
  invalidate() {
    this.dirty = true
    if (!this.raf && this.live && !this.disposed) this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    if (this.disposed || !this.live) return
    let more = false
    let finished: (() => void) | undefined
    if (this.anim) {
      const { t0, ms, at, done } = this.anim
      const p = ms ? clamp((now - t0) / ms, 0, 1) : 1
      this.pose = at(p)
      if (p >= 1) {
        this.anim = null
        finished = done
      } else more = true
    }
    if (Math.abs(this.houseTo - this.houseNow) > 0.004) {
      this.houseNow += (this.houseTo - this.houseNow) * 0.045
      more = true
    } else this.houseNow = this.houseTo
    const mapTo = this.spot === 'map' ? 1 : 0
    if (Math.abs(mapTo - this.mapNow) > 0.004) {
      this.mapNow += (mapTo - this.mapNow) * (this.reduce ? 1 : 0.07)
      more = true
    } else this.mapNow = mapTo
    // the film's light on the hall moves a little, about 8 times a second
    const f = this.film
    if (f.on && now > f.timer) {
      if (Math.random() < 0.3) {
        f.to = 0.65 + Math.random() * 0.6
        f.hueTo.setHSL(Math.random() < 0.6 ? 0.08 + Math.random() * 0.04 : 0.58 + Math.random() * 0.06, 0.55, 0.8)
      }
      f.timer = now + 120
      f.now += (f.to - f.now) * 0.3
      f.hue.lerp(f.hueTo, 0.25)
    } else if (!f.on) {
      f.now = 1
      f.hue.setHex(0xbcd6ff)
    }
    const house = Math.max(this.houseNow, this.mapNow)
    this.topLight.intensity = this.mapNow * 2.4
    // lights out: only what the film itself throws into the hall
    this.filmDir.intensity = mix(0.8, 1.7, house) * f.now
    this.filmPoint.intensity = mix(60, 170, house) * f.now
    this.filmDir.color.copy(f.hue)
    this.filmPoint.color.copy(f.hue)
    this.sky.intensity = mix(0.1, 0.95, house)
    for (const l of this.lamps) l.intensity = 1.5 * house
    this.scene.environmentIntensity = mix(0.22, 0.6, house)
    this.wallM.emissiveIntensity = house
    // backs stay dark while the film runs, faces get its light
    for (const v of VIEW_NAMES)
      if (v.startsWith('back')) this.crowd[v].m.color.setScalar(mix(0.42, 0.95, house))
      else this.crowd[v].m.color.setRGB(0.66, 0.68, 0.76).multiplyScalar(mix(0.62 * f.now, 1.15, house))
    for (const l of this.house) l.m.color.copy(l.c).multiplyScalar(mix(l.min, 1, this.houseNow))

    const cam = this.camera
    const { pos, yaw, pitch, fov } = this.pose
    cam.position.copy(pos)
    cam.rotation.set(clamp(pitch + this.look.pitch, -Math.PI / 2, 1.2), yaw + this.look.yaw, 0)
    cam.fov = fov
    cam.aspect = this.W / this.H
    cam.setViewOffset(this.W, this.H, 0, this.H * this.pose.up, this.W, this.H)
    cam.updateMatrixWorld()
    this.roof.visible = pos.y < CEIL - 0.2
    this.faceCrowd()
    this.dirty = false
    this.renderer.render(this.scene, cam)
    this.onFrame()
    if (this.spot === 'map' && !this.anim && !this.mapSent) {
      this.mapSent = true
      this.onMap(this.spots())
    }
    finished?.()
    if (more || this.dirty) this.invalidate()
    else if (f.on && !this.raf) window.setTimeout(() => this.invalidate(), 110)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.geometry.dispose()
      const m = o.material as MeshStandardMaterial
      m.map?.dispose()
      m.bumpMap?.dispose()
      m.dispose()
      if (o instanceof InstancedMesh) o.dispose()
    })
    this.scene.environment?.dispose()
    this.filmDir.dispose()
    // no loseContext(): StrictMode mounts twice on the same canvas
    this.renderer.dispose()
  }
}
