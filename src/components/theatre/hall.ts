import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/*
  The hall of the founder's reference reel (Dts ads/references/cinematic_theatre_ref_DhEr2soh72O.mp4), built in code.
  Units are about a metre. The screen stands at z = 0 facing +z; row A (front) to H climb towards +z.

  The film is NOT drawn here: WebGL may not read a YouTube player. The canvas has a see-through hole where the screen
  is, and Theatre.tsx puts the real player behind it, with the CSS matrix from screenMatrix(), so the player turns with
  the camera and seats or walls pass in front of it correctly.
*/

export const ROWS = 8
export const SIDE = 6
export const COLS = SIDE * 2
export const ROW_NAMES = 'ABCDEFGH'

const SCREEN = { w: 16, h: 9, y: 5.9 }
const PITCH_X = 1.3
const AISLE = 2.4
const Z0 = 12.5
const PITCH_Z = 1.9
const RISE = 0.5
const HALF = 12
const BACK = 31
const CEIL = 12.6
const CENTRE = new Vector3(0, SCREEN.y, 0)

export interface Seat {
  row: number
  col: number
}
export const seatName = (s: Seat) => `${ROW_NAMES[s.row]}${s.col + 1}`

const seatX = (c: number) => (c < SIDE ? -1 : 1) * (AISLE / 2 + PITCH_X * ((c < SIDE ? SIDE - 1 - c : c - SIDE) + 0.5))
const rowZ = (r: number) => Z0 + r * PITCH_Z

interface Pose {
  pos: Vector3
  yaw: number
  pitch: number
  fov: number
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

/** big outlined wall letters with a blue light behind their feet (the reel's wall sign, with our name) */
const signTexture = (text: string) =>
  canvas(2048, 420, (x) => {
    const glow = x.createRadialGradient(0, 0, 0, 0, 0, 200)
    glow.addColorStop(0, 'rgba(52,128,255,0.8)')
    glow.addColorStop(0.45, 'rgba(30,84,230,0.24)')
    glow.addColorStop(1, 'rgba(20,60,200,0)')
    x.setTransform(3.4, 0, 0, 1, 1080, 218)
    x.fillStyle = glow
    x.fillRect(-300, -210, 600, 420)
    x.font = '700 270px Outfit, sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    const width = x.measureText(text).width
    x.setTransform(1880 / width, 0, -0.2, 1, 1024 + 42, 214)
    const fill = x.createLinearGradient(0, -110, 0, 120)
    fill.addColorStop(0, '#04060c')
    fill.addColorStop(0.55, '#061233')
    fill.addColorStop(1, '#1c63e6')
    x.lineJoin = 'round'
    x.strokeStyle = 'rgba(70,135,255,0.4)'
    x.lineWidth = 24
    x.strokeText(text, 0, 0)
    x.strokeStyle = '#eaf1ff'
    x.lineWidth = 13
    x.strokeText(text, 0, 0)
    x.fillStyle = fill
    x.fillText(text, 0, 0)
  })

/** a thin bar of light between two points */
function bar(a: Vector3, b: Vector3, t: number): BufferGeometry {
  const g = new BoxGeometry(t, t, a.distanceTo(b) + t)
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), b.clone().sub(a).normalize())
  return g.applyMatrix4(new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1)))
}

/** one padded seat facing the screen (-z), standing on y = 0 */
function seatGeometry(): BufferGeometry {
  const part = (w: number, h: number, d: number, r: number, seg: number, x: number, y: number, z: number, tilt = 0) => {
    const g = new RoundedBoxGeometry(w, h, d, seg, r)
    if (tilt) g.rotateX(tilt)
    return g.translate(x, y, z)
  }
  const merged = mergeGeometries([
    part(0.74, 0.34, 0.62, 0.05, 1, 0, 0.2, 0.05),
    part(0.86, 0.25, 0.86, 0.1, 2, 0, 0.5, -0.08, -0.05),
    part(0.88, 1.0, 0.24, 0.1, 2, 0, 1.0, 0.4, 0.16),
    part(0.8, 0.38, 0.28, 0.12, 2, 0, 1.53, 0.47, 0.16),
    part(0.17, 0.17, 0.82, 0.07, 2, -0.52, 0.8, 0.02),
    part(0.17, 0.17, 0.82, 0.07, 2, 0.52, 0.8, 0.02),
    part(0.12, 0.62, 0.66, 0.04, 1, -0.52, 0.42, 0.06),
    part(0.12, 0.62, 0.66, 0.04, 1, 0.52, 0.42, 0.06),
  ])
  return merged
}

export class Hall {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(45, 1, 0.1, 120)
  private roof = new Group()
  private seats!: InstancedMesh
  private ring!: Mesh
  /** lights of the house that go down when a film plays: material + its full colour */
  private house: { m: MeshBasicMaterial; c: Color; min: number }[] = []
  private houseNow = 1
  private houseTo = 1
  private W = 1
  private H = 1
  private pose: Pose = { pos: new Vector3(0, 5, 20), yaw: 0, pitch: 0, fov: 45 }
  private look = { yaw: 0, pitch: 0 }
  private spot: 'hall' | 'map' | Seat = 'hall'
  private anim: { t0: number; ms: number; at: (p: number) => Pose; done?: () => void } | null = null
  private raf = 0
  private live = true
  private dirty = true
  private disposed = false
  /** after every drawn frame: place the DOM screen */
  onFrame: () => void = () => {}

  constructor(el: HTMLCanvasElement, private reduce: boolean) {
    this.renderer = new WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x020308, 1)
    this.camera.rotation.order = 'YXZ'
    this.build()
  }

  // ---------- the room ----------
  private build() {
    const s = this.scene
    const add = (g: BufferGeometry, m: MeshBasicMaterial | MeshStandardMaterial, to: Scene | Group = s) => {
      const mesh = new Mesh(g, m)
      to.add(mesh)
      return mesh
    }
    const light = (hex: number, min: number) => {
      const m = new MeshBasicMaterial({ color: hex })
      this.house.push({ m, c: new Color(hex), min })
      return m
    }
    const glow = glowTexture()
    const halo = (hex: number, opacity: number) =>
      new MeshBasicMaterial({ map: glow, color: hex, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false })

    // light: almost everything comes from the screen, so seats are steel blue from the front and near black from behind
    s.add(new HemisphereLight(0x5d7fd0, 0x0a1030, 0.42))
    const screenLight = new DirectionalLight(0xa8d6ff, 2.6)
    screenLight.position.set(0, 9, -6)
    screenLight.target.position.set(0, 1, 18)
    s.add(screenLight, screenLight.target)

    // floor + the stepped rows, royal blue carpet
    const carpet = new MeshStandardMaterial({ color: 0x1733cf, emissive: 0x081468, emissiveIntensity: 0.5, roughness: 0.95 })
    const front = Z0 - PITCH_Z * 0.62
    const steps: BufferGeometry[] = [new BoxGeometry(HALF * 2, 0.2, front + 2).translate(0, -0.1, front / 2 - 1)]
    const edges: BufferGeometry[] = []
    const aisles: BufferGeometry[] = []
    for (let r = 0; r < ROWS; r++) {
      const z0 = front + r * PITCH_Z
      const depth = r === ROWS - 1 ? BACK - z0 : PITCH_Z
      const h = r * RISE + 0.2
      steps.push(new BoxGeometry(HALF * 2, h, depth).translate(0, r * RISE - h / 2, z0 + depth / 2))
      if (r) {
        edges.push(new BoxGeometry(HALF * 2, 0.025, 0.03).translate(0, r * RISE, z0))
        aisles.push(new BoxGeometry(AISLE - 0.1, 0.045, 0.05).translate(0, r * RISE + 0.01, z0))
      }
    }
    add(mergeGeometries(steps), carpet)
    add(mergeGeometries(edges), light(0x2c47d8, 0.6))
    add(mergeGeometries(aisles), light(0xbfd4ff, 0.55))

    // walls
    const wall = new MeshBasicMaterial({ color: 0x05070d })
    add(new PlaneGeometry(BACK + 2, CEIL).rotateY(Math.PI / 2).translate(-HALF, CEIL / 2, BACK / 2 - 1), wall)
    add(new PlaneGeometry(BACK + 2, CEIL).rotateY(-Math.PI / 2).translate(HALF, CEIL / 2, BACK / 2 - 1), wall)
    add(new PlaneGeometry(HALF * 2, CEIL).rotateY(Math.PI).translate(0, CEIL / 2, BACK), wall)
    add(new PlaneGeometry(HALF * 2, CEIL).translate(0, CEIL / 2, -0.06), new MeshBasicMaterial({ color: 0x030408 }))

    // the screen: a hole in the picture (alpha 0), with its frame and the two blue light strips
    const hole = new MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: NoBlending })
    add(new PlaneGeometry(SCREEN.w, SCREEN.h).translate(0, SCREEN.y, 0), hole)
    const strips = [SCREEN.y + SCREEN.h / 2 + 0.42, SCREEN.y - SCREEN.h / 2 - 0.42]
    add(mergeGeometries(strips.map((y) => new BoxGeometry(SCREEN.w + 1.7, 0.07, 0.07).translate(0, y, 0.2))), light(0x3f6dff, 0.7))
    for (const y of strips) add(new PlaneGeometry(SCREEN.w + 5, 1.5).translate(0, y, 0.12), halo(0x1d46ff, 0.5))

    // light the film throws on the floor in front of it and on the ceiling
    add(new PlaneGeometry(HALF * 2.1, 15).rotateX(-Math.PI / 2).translate(0, 0.02, 4), halo(0x3f6bff, 0.5))

    // ceiling: seen from below only, so the camera can rise through it to the seat map
    s.add(this.roof)
    add(new PlaneGeometry(HALF * 2, BACK + 2).rotateX(Math.PI / 2).translate(0, CEIL, BACK / 2 - 1), new MeshBasicMaterial({ color: 0x04050a }), this.roof)
    add(new PlaneGeometry(13, 10).rotateX(Math.PI / 2).translate(0, CEIL - 0.03, 4.4), halo(0x2f7dff, 0.42), this.roof)

    // white light lines: up each wall, bending over the ceiling
    const wallLines: BufferGeometry[] = []
    const roofLines: BufferGeometry[] = []
    const x = HALF - 0.05
    const top = CEIL - 0.05
    for (const z of [2.2, 7.6, 13, 18.4, 23.8, 29.2]) {
      for (const k of [-1, 1]) {
        const a = new Vector3(k * x, 0, z + 1.1)
        const b = new Vector3(k * x, 9.2, z)
        const c = new Vector3(k * x, top, z - 1.3)
        const d = new Vector3(k * x * 0.72, top, z - 2.2)
        wallLines.push(bar(a, b, 0.05), bar(b, c, 0.06))
        roofLines.push(bar(c, d, 0.06))
        if (k === 1) roofLines.push(bar(d, new Vector3(-d.x, d.y, d.z), 0.06))
      }
    }
    const lines = light(0xdfe8ff, 0.2)
    add(mergeGeometries(wallLines), lines)
    add(mergeGeometries(roofLines), lines, this.roof)

    // ceiling spots
    const spots: BufferGeometry[] = []
    for (let z = 5; z < BACK - 2; z += 5.4) for (const sx of [-6.4, 0, 6.4]) spots.push(new CircleGeometry(0.11, 12).rotateX(Math.PI / 2).translate(sx, CEIL - 0.04, z))
    add(mergeGeometries(spots), light(0xffffff, 0.15), this.roof)

    // wall sign, both sides
    const sign = signTexture('DREAM TEAM')
    const signM = new MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false })
    this.house.push({ m: signM, c: new Color(0xffffff), min: 0.32 })
    for (const k of [-1, 1]) add(new PlaneGeometry(18.5, 3.8).rotateY((-k * Math.PI) / 2).translate(k * (HALF - 0.14), 6.7, 14.2), signM)

    // exit door near the screen, on the right
    const doorX = HALF - 0.08
    add(new PlaneGeometry(1.5, 2.7).rotateY(-Math.PI / 2).translate(doorX, 1.35, 7.2), light(0x7a0f16, 0.7))
    const exit = canvas(256, 96, (c) => {
      c.fillStyle = '#e01f2d'
      c.fillRect(0, 0, 256, 96)
      c.fillStyle = '#fff'
      c.font = '700 62px Outfit, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('EXIT', 128, 52)
    })
    add(new PlaneGeometry(1.5, 0.56).rotateY(-Math.PI / 2).translate(doorX, 3.15, 7.2), new MeshBasicMaterial({ map: exit }))

    // projection windows in the back wall
    const booth = light(0x4c9bff, 0.8)
    for (const wx of [-7.6, -4.2, 0, 4.2, 7.6]) {
      add(new PlaneGeometry(wx ? 1.1 : 1.7, 0.62).rotateY(Math.PI).translate(wx, 8.4, BACK - 0.05), booth)
      add(new PlaneGeometry(3.4, 2.4).rotateY(Math.PI).translate(wx, 8.4, BACK - 0.08), halo(0x2f7dff, 0.4))
    }

    // the seats
    const n = ROWS * COLS
    this.seats = new InstancedMesh(seatGeometry(), new MeshStandardMaterial({ color: 0x3985b8, roughness: 0.5, metalness: 0.04 }), n)
    const badge = new MeshBasicMaterial({ transparent: true, opacity: 0, color: 0xd8ecff, depthWrite: false })
    const badges = new InstancedMesh(new PlaneGeometry(0.44, 0.146).rotateY(Math.PI).rotateX(0.16).translate(0, 1.55, 0.318), badge, n)
    const m = new Matrix4()
    const dim = new Color()
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        m.makeTranslation(seatX(c), r * RISE, rowZ(r))
        this.seats.setMatrixAt(r * COLS + c, m)
        // the screen's light reaches the back rows less
        this.seats.setColorAt(r * COLS + c, dim.setScalar(1 - r * 0.075))
        badges.setMatrixAt(r * COLS + c, m)
      }
    }
    this.seats.computeBoundingSphere()
    s.add(this.seats, badges)
    new TextureLoader().load('/brand/mark-on-dark.png', (t) => {
      if (this.disposed) return t.dispose()
      t.colorSpace = SRGBColorSpace
      t.anisotropy = 4
      badge.map = t
      badge.opacity = 0.9
      badge.needsUpdate = true
      this.invalidate()
    })

    // a ring of light under the chosen seat
    this.ring = add(new RingGeometry(0.62, 0.72, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x57a6ff, transparent: true }))
    this.ring.visible = false
  }

  // ---------- camera ----------
  /** the lens that fits the screen into the free part of the picture from this point, looking at its centre */
  private fit(pos: Vector3, fx: number, fy: number, max: number): Pose {
    const d = CENTRE.clone().sub(pos)
    const yaw = Math.atan2(-d.x, -d.z)
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)).invert()
    let tan = 0
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const v = new Vector3((sx * SCREEN.w) / 2, SCREEN.y + (sy * SCREEN.h) / 2, 0).sub(pos).applyQuaternion(q)
        tan = Math.max(tan, Math.abs(v.x / v.z) / (fx * (this.W / this.H)), Math.abs(v.y / v.z) / fy)
      }
    return { pos, yaw, pitch, fov: clamp((2 * Math.atan(tan) * 180) / Math.PI, 28, max) }
  }

  private poseFor(spot: 'hall' | 'map' | Seat): Pose {
    const tall = this.W / this.H < 0.85
    if (spot === 'hall') return this.fit(new Vector3(0, tall ? 5.7 : 5.3, tall ? 25.6 : 25.2), tall ? 0.94 : 0.64, 0.54, 70)
    if (spot === 'map') {
      const y = 27
      const z = Z0 + ((ROWS - 1) * PITCH_Z) / 2
      const tan = Math.max(12.8 / (y - 2) / (this.W / this.H), 9.6 / (y - 2))
      return { pos: new Vector3(0, y, z), yaw: 0, pitch: -Math.PI / 2, fov: clamp((2 * Math.atan(tan) * 180) / Math.PI, 20, 80) }
    }
    return this.fit(new Vector3(seatX(spot.col), spot.row * RISE + (tall ? 1.66 : 1.5), rowZ(spot.row) - 0.15), tall ? 0.97 : 0.76, 0.56, tall ? 102 : 84)
  }

  private move(to: () => Pose, ms: number, lift = 0, done?: () => void) {
    const from: Pose = { pos: this.pose.pos.clone(), yaw: this.pose.yaw + this.look.yaw, pitch: this.pose.pitch + this.look.pitch, fov: this.pose.fov }
    this.look = { yaw: 0, pitch: 0 }
    const run = (p: number): Pose => {
      const b = to()
      const e = ease(p)
      const pos = from.pos.clone().lerp(b.pos, e)
      pos.y += Math.sin(Math.PI * e) * lift
      return { pos, yaw: mix(from.yaw, b.yaw, e), pitch: mix(from.pitch, b.pitch, e), fov: mix(from.fov, b.fov, e) }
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
    const path = new CatmullRomCurve3([new Vector3(2.4, 4.7, 6.4), new Vector3(1.6, 4.9, 9), new Vector3(1.2, 5.6, 16), end.pos.clone()])
    const wide = this.W / this.H < 0.85 ? 74 : 56
    this.start(
      (p) => {
        const e = ease(p)
        return { pos: path.getPoint(e), yaw: mix(Math.PI * 1.13, end.yaw, easeOut(p) * 0.35 + e * 0.65), pitch: mix(-0.1, end.pitch, e), fov: mix(wide, this.poseFor('hall').fov, ease(clamp(p * 1.3 - 0.3, 0, 1))) }
      },
      this.reduce ? 0 : 5200,
      done,
    )
  }

  toHall(done?: () => void) {
    this.spot = 'hall'
    this.move(() => this.poseFor('hall'), 1500, 0, done)
  }
  toMap(done?: () => void) {
    this.spot = 'map'
    this.move(() => this.poseFor('map'), 1500, 0, done)
  }
  toSeat(s: Seat, done?: () => void) {
    const fromSeat = typeof this.spot === 'object'
    this.spot = s
    this.ring.position.set(seatX(s.col), s.row * RISE + 0.03, rowZ(s.row))
    this.ring.visible = true
    this.move(() => this.poseFor(s), 1700, fromSeat ? 1.6 : 0, done)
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
      this.houseNow += (this.houseTo - this.houseNow) * 0.06
      more = true
    } else this.houseNow = this.houseTo
    for (const l of this.house) l.m.color.copy(l.c).multiplyScalar(mix(l.min, 1, this.houseNow))

    const cam = this.camera
    const { pos, yaw, pitch, fov } = this.pose
    cam.position.copy(pos)
    cam.rotation.set(clamp(pitch + this.look.pitch, -Math.PI / 2, 1.2), yaw + this.look.yaw, 0)
    cam.fov = fov
    cam.aspect = this.W / this.H
    // lift the picture a little: the buttons live along the bottom
    const up = this.spot === 'map' ? 0 : this.W / this.H < 0.85 ? 0.07 : 0.1
    cam.setViewOffset(this.W, this.H, 0, this.H * up, this.W, this.H)
    cam.updateMatrixWorld()
    this.roof.visible = pos.y < CEIL - 0.2
    this.dirty = false
    this.renderer.render(this.scene, cam)
    this.onFrame()
    finished?.()
    if (more || this.dirty) this.invalidate()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.geometry.dispose()
      const m = o.material as MeshBasicMaterial
      m.map?.dispose()
      m.dispose()
    })
    // no loseContext(): StrictMode mounts twice on the same canvas
    this.renderer.dispose()
  }
}
