/**
 * WebGL card deck for /social "Accounts we manage" (founder reference reel "Carousel Animation V20").
 *  - fold: the middle card is flat; side cards turn away like a cover-flow ring AND bend on a cylinder
 *          (edges toward you), with a rainbow glass rim; drag speed bends them more. Far cards turn grey/see-through.
 *  - dust: only the middle card is solid; every other card is a cloud of its own pixels that drifts apart
 *          as it leaves the middle and pours back into a card as it arrives.
 * World units are CSS pixels; the camera is set so z = 0 maps 1:1 to the canvas.
 */
export type DeckMode = 'fold' | 'dust'

type Opts = {
  canvas: HTMLCanvasElement
  arts: HTMLCanvasElement[]
  bg: [number, number, number]
  reduce: boolean
  onIndex: (i: number) => void
  onOpen: (i: number, rect: DOMRect) => void
  onFrame?: () => void
  /** card width / height (accounts 0.75; reviews 9:16) */
  aspect?: number
  /** false = no autoplay (reviews) */
  auto?: boolean
  /** true = the deck never moves (one real review shown with its own dust at the sides) */
  lock?: boolean
  /** the deck started / stopped moving (reviews hide their real video card while it moves) */
  onMove?: (moving: boolean) => void
  /** how lively the dust flies (1 = accounts; reviews more) */
  drift?: number
  /** 1 = side cards break into a deep box of grains like the ref reel 'Dust' (reviews); 0 = loose cloud */
  keep?: number
}

const CARD_VS = `
attribute vec2 aUv;
uniform mat4 uProj;
uniform vec2 uSize;
uniform vec3 uPos;
uniform float uRot;
uniform float uK;
uniform float uBow;
uniform float uSway;
varying vec2 vUv;
varying float vShade;
void main() {
  vec2 p = (aUv - 0.5) * uSize;
  float th = p.x * uK;
  float x = p.x;
  float z = 0.0;
  if (abs(uK) > 1e-6) { x = sin(th) / uK; z = (1.0 - cos(th)) / uK; }
  // the reel's bend: the card's middle bulges forward (top + bottom stay back),
  // so a turned card shows curved ')' edges; while moving the middle lags a little
  float yy = p.y / (uSize.y * 0.5);
  float bow = 1.0 - yy * yy;
  z += uBow * bow;
  x += uSway * bow;
  vec3 n = vec3(-sin(th), 0.0, cos(th));
  float c = cos(uRot);
  float s = sin(uRot);
  vec3 q = vec3(x * c + z * s, p.y, -x * s + z * c);
  vShade = n.x * s * -1.0 + n.z * c;
  vUv = aUv;
  gl_Position = uProj * vec4(q + uPos, 1.0);
}`

const CARD_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uAlpha;
uniform float uGhost;
uniform float uRim;
uniform float uTime;
uniform vec3 uBg;
uniform float uPx;
varying vec2 vUv;
varying float vShade;
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdRound(p, uSize * 0.5, uSize.x * 0.075);
  float a = clamp(0.5 - d / uPx, 0.0, 1.0);
  if (a <= 0.0) discard;
  vec3 col = texture2D(uTex, vUv).rgb;
  col *= 0.8 + 0.2 * clamp(vShade, 0.0, 1.0);
  float rw = uSize.x * 0.055;
  float rim = smoothstep(-rw, 0.0, d);
  float side = 0.45 + 0.55 * smoothstep(0.25, 0.5, abs(vUv.x - 0.5));
  vec3 iri = hue(fract(vUv.y * 0.85 + vUv.x * 0.35 + uTime * 0.12 + vShade * 0.6));
  iri = mix(iri, vec3(0.3, 1.0, 0.85), 0.3) * 1.15;
  col = mix(col, iri, rim * side * uRim);
  col = mix(col, uBg, uGhost);
  float o = a * uAlpha;
  gl_FragColor = vec4(col * o, o);
}`

const DUST_VS = `
attribute vec2 aUv;
attribute vec4 aR;
uniform mat4 uProj;
uniform vec2 uSize;
uniform vec3 uPos;
uniform float uT;
uniform float uDir;
uniform float uTime;
uniform float uPt;
uniform float uDrift;
uniform float uKeep;
varying vec2 vUv;
varying float vMix;
varying float vOn;
varying float vFade;
void main() {
  vec2 p = (aUv - 0.5) * uSize;
  // keep (reviews, ref reel 'Dust'): the card breaks up from its INNER edge outwards (half solid, half dust mid-move)
  float side = uDir > 0.0 ? aUv.x : 1.0 - aUv.x;
  float tp = mix(clamp(uT * 1.75 - aR.x * 0.75, 0.0, 1.0), clamp(uT * 1.9 - side * 0.6 - aR.x * 0.3, 0.0, 1.0), uKeep);
  tp = tp * tp * (3.0 - 2.0 * tp);
  // spread: most grains stay near their spot, a few fly far, so the cloud edge is soft and uneven
  vec3 r = aR.yzw - 0.5;
  float far = 0.55 + 1.6 * aR.x * aR.x * aR.x;
  vec3 off = r * far * vec3(uSize.x * 0.42, uSize.y * 0.24, uSize.x * 0.55) * tp;
  // keep (reviews, founder 23 Dec: 'video lo unnattu'): a deep BOX of the card's own grains, spread mostly toward the
  // camera, so perspective opens the cloud outwards like the reel (straight inner edge, wider/taller outer side)
  float dz = pow(aR.w, 1.3);
  vec3 box = vec3(r.x * uSize.x * 0.07, r.y * uSize.y * 0.035, (dz * 1.05 - 0.08) * uSize.x) * tp;
  off = mix(off, box, uKeep);
  off.x += uDir * tp * uSize.x * 0.12 * (aR.y + 0.15) * (1.0 - 0.6 * uKeep);
  float calm = mix(1.0, 0.14, uKeep);
  float lift = 1.0 - uKeep;
  // living dust (founder 23 Dec: 'atu itu egirela'): a flowing wind field + each grain's own wobble
  float t = uTime;
  vec2 q = p / uSize.x;
  float fx = sin(q.y * 5.0 + t * 0.9 + aR.x * 6.2831) + 0.55 * sin(q.x * 9.0 - t * 1.3 + aR.z * 6.2831);
  float fy = cos(q.x * 4.0 - t * 0.75 + aR.y * 6.2831) + 0.55 * sin(q.y * 7.0 + t * 1.15 + aR.w * 6.2831);
  float fz = sin(t * 0.6 + aR.w * 6.2831);
  off += vec3(fx, fy, fz * 0.8) * uSize.x * (0.04 + 0.1 * aR.z) * tp * uDrift * calm;
  // each grain also circles on its own (reviews fly more: uDrift > 1)
  float sp = 0.35 + 0.9 * aR.y;
  off.xy += vec2(cos(t * sp + aR.z * 6.2831), sin(t * sp * 1.3 + aR.x * 6.2831)) * uSize.x * 0.05 * (uDrift - 1.0) * tp * calm;
  // slow float upward; a grain that reaches the top fades out and comes back from below
  float rise = fract(aR.w + t * 0.045 * uDrift * (0.4 + aR.x)) - 0.5;
  off.y += rise * uSize.y * 0.3 * tp * (0.3 + aR.y) * (0.6 + 0.4 * uDrift) * lift;
  vFade = 1.0 - smoothstep(0.36, 0.5, abs(rise)) * step(0.001, tp) * lift;
  gl_Position = uProj * vec4(vec3(p, 0.0) + off + uPos, 1.0);
  gl_PointSize = uPt;
  // keep: each grain samples a nearby spot, so the cloud shows the card's colour zones, not its text/photo details
  vUv = clamp(aUv + (aR.yz - 0.5) * 0.1 * uKeep * tp, 0.0, 1.0);
  vMix = tp * mix(0.12 + 0.5 * aR.z, 0.22 + 0.4 * aR.z + 0.25 * dz, uKeep) * (0.8 + 0.2 * sin(t * 2.2 + aR.y * 40.0));
  vOn = step(0.001, tp);
}`

const DUST_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform vec3 uBg;
uniform float uAlpha;
varying vec2 vUv;
varying float vMix;
varying float vOn;
varying float vFade;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25 || vOn < 0.5) discard;
  vec3 col = mix(texture2D(uTex, vUv).rgb * 0.9, uBg * 0.94, vMix);
  float o = uAlpha * (0.95 - vMix * 0.3) * vFade;
  gl_FragColor = vec4(col * o, o);
}`

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function perspective(fovY: number, aspect: number, near: number, far: number, camZ: number) {
  const f = 1 / Math.tan(fovY / 2)
  const nf = 1 / (near - far)
  // projection * view (view = translate(0, 0, -camZ))
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf - (far + near) * nf * camZ, camZ])
}

export class DeckGL {
  private gl: WebGLRenderingContext
  private o: Opts
  private cardProg: WebGLProgram
  private dustProg: WebGLProgram
  private texs: WebGLTexture[] = []
  private mesh: { buf: WebGLBuffer; idx: WebGLBuffer; count: number }
  private dust: { uv: WebGLBuffer; r: WebGLBuffer; count: number }
  private loc: Record<string, WebGLUniformLocation | null> = {}
  private raf = 0
  private last = 0
  private time = 0
  private n: number
  mode: DeckMode = 'fold'
  pos = 0
  private vel = 0
  private target = 0
  private shown = -1
  private moving = false
  hideMiddle = false
  private drag: { id: number; x0: number; p0: number; lastX: number; lastT: number; moved: boolean } | null = null
  private dragVel = 0
  private visible = false
  private paused = false
  private lift = 0
  private nextAuto = 0
  private W = 0
  private H = 0
  private dpr = 1
  private proj = new Float32Array(16)
  private cleanup: (() => void)[] = []
  private wheelLock = 0
  lost = false

  static supported() {
    try {
      const c = document.createElement('canvas')
      return !!(c.getContext('webgl', { failIfMajorPerformanceCaveat: false }) || c.getContext('experimental-webgl'))
    } catch {
      return false
    }
  }

  constructor(o: Opts) {
    this.o = o
    this.n = o.arts.length
    const gl = o.canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true }) as WebGLRenderingContext | null
    if (!gl) throw new Error('no webgl')
    this.gl = gl
    this.cardProg = this.program(CARD_VS, CARD_FS)
    this.dustProg = this.program(DUST_VS, DUST_FS)
    for (const k of ['uProj', 'uSize', 'uPos', 'uRot', 'uK', 'uBow', 'uSway', 'uTex', 'uAlpha', 'uGhost', 'uRim', 'uTime', 'uBg', 'uPx']) this.loc['c' + k] = gl.getUniformLocation(this.cardProg, k)
    for (const k of ['uProj', 'uSize', 'uPos', 'uT', 'uDir', 'uTime', 'uPt', 'uDrift', 'uKeep', 'uTex', 'uBg', 'uAlpha']) this.loc['d' + k] = gl.getUniformLocation(this.dustProg, k)

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    for (const a of o.arts) {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      this.texs.push(t)
    }

    // card mesh: fine grid both ways so both bends stay smooth
    const SX = 24
    const SY = 30
    const v: number[] = []
    const idx: number[] = []
    for (let y = 0; y <= SY; y++) for (let x = 0; x <= SX; x++) v.push(x / SX, y / SY)
    for (let y = 0; y < SY; y++)
      for (let x = 0; x < SX; x++) {
        const a = y * (SX + 1) + x
        idx.push(a, a + 1, a + SX + 1, a + 1, a + SX + 2, a + SX + 1)
      }
    const buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    const ib = gl.createBuffer()!
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW)
    this.mesh = { buf, idx: ib, count: idx.length }

    // dust: one grid of points inside the rounded card, shared by every card (each card samples its own texture)
    const phone = Math.min(window.innerWidth, window.screen?.width || 9999) < 700
    const GX = phone ? 104 : 150
    const asp = o.aspect ?? 0.75
    const GY = Math.round(GX / asp)
    const uv: number[] = []
    const rr: number[] = []
    const rad = 0.075
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let y = 0; y < GY; y++)
      for (let x = 0; x < GX; x++) {
        const u = (x + rnd() * 0.9) / GX
        const w = (y + rnd() * 0.9) / GY
        // skip the rounded corners (corner radius is a share of the width)
        const px = Math.abs(u - 0.5) * asp
        const py = Math.abs(w - 0.5)
        const cx = px - (asp / 2 - rad * asp)
        const cy = py - (0.5 - rad * asp)
        if (cx > 0 && cy > 0 && cx * cx + cy * cy > (rad * asp) ** 2) continue
        uv.push(u, w)
        rr.push(rnd(), rnd(), rnd(), rnd())
      }
    const ub = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, ub)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW)
    const rb = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, rb)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rr), gl.STATIC_DRAW)
    this.dust = { uv: ub, r: rb, count: uv.length / 2 }

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.disable(gl.DEPTH_TEST)

    this.bindInput()
    const lost = (e: Event) => {
      e.preventDefault()
      this.lost = true
      cancelAnimationFrame(this.raf)
    }
    o.canvas.addEventListener('webglcontextlost', lost)
    this.cleanup.push(() => o.canvas.removeEventListener('webglcontextlost', lost))
    this.resize()
    this.nextAuto = performance.now() + 900
  }

  private program(vs: string, fs: string) {
    const gl = this.gl
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader')
      return s
    }
    const p = gl.createProgram()!
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs))
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link')
    return p
  }

  /** card size and spacing for this stage */
  private layout() {
    const phone = this.W < 700
    let h = Math.min(this.H * (phone ? 0.58 : 0.68), phone ? 340 : 470)
    const asp = this.o.aspect ?? 0.75
    if (phone) h = Math.min(h, (this.W * 0.54) / asp)
    const w = h * asp
    // founder 23 Dec: phones = cards a bit closer (was 1.08)
    const space = this.mode === 'fold' ? w * (phone ? 0.92 : 1.12) : w * (phone ? 1.22 : 1.6)
    return { w, h, space }
  }

  resize() {
    const c = this.o.canvas
    const r = c.getBoundingClientRect()
    this.W = Math.max(1, r.width)
    this.H = Math.max(1, r.height)
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(this.W * this.dpr)
    c.height = Math.round(this.H * this.dpr)
    this.gl.viewport(0, 0, c.width, c.height)
    const camZ = Math.max(this.W, this.H) * 1.15
    const fov = 2 * Math.atan(this.H / 2 / camZ)
    this.proj = perspective(fov, this.W / this.H, 10, camZ * 6, camZ)
    this.kick()
  }

  /** signed slot distance of card i from the middle, wrapped so the deck never ends */
  private dist(i: number) {
    const n = this.n
    let d = (((i - this.pos) % n) + n) % n
    if (d > n / 2) d -= n
    return d
  }

  get index() {
    return ((Math.round(this.target) % this.n) + this.n) % this.n
  }

  go(step: number) {
    if (this.o.lock) return
    this.target = Math.round(this.target) + step
    this.nextAuto = performance.now() + 2600
    this.kick()
  }

  setMode(m: DeckMode) {
    this.mode = m
    this.kick()
  }
  setVisible(v: boolean) {
    this.visible = v
    if (v) this.nextAuto = Math.max(this.nextAuto, performance.now() + 700)
    this.kick()
  }
  /** move the whole deck up by px (world units = px at the card plane), e.g. to leave room for a caption under the middle card */
  setLift(px: number) {
    if (Math.abs(px - this.lift) < 0.5) return
    this.lift = px
    this.kick()
  }
  setPaused(p: boolean) {
    this.paused = p
    this.nextAuto = performance.now() + 1500
    this.kick()
  }

  private kick() {
    if (this.lost || this.raf || !this.visible) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    if (!this.visible || this.lost) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.time += dt
    if (!this.drag) {
      // keeps moving like the reel (founder 23 Dec): ~0.7 s hold + ~0.4 s snap, also under the mouse; only a drag, the popup or off-screen stops it
      if (this.o.auto !== false && !this.o.reduce && !this.paused && now > this.nextAuto && this.n > 1) {
        this.target = Math.round(this.target) + 1
        this.nextAuto = now + (this.mode === 'dust' ? 1900 : 1150)
      }
      // spring to the target slot (about 0.4 s, like the reel)
      const k = this.o.reduce ? 260 : 120
      const c = 2 * Math.sqrt(k) * 1.02
      this.vel += ((this.target - this.pos) * k - this.vel * c) * dt
      this.pos += this.vel * dt
      if (Math.abs(this.target - this.pos) < 0.0005 && Math.abs(this.vel) < 0.001) {
        this.pos = this.target
        this.vel = 0
      }
    } else {
      this.vel += (this.dragVel - this.vel) * Math.min(1, dt * 14)
    }
    const moving = !!this.drag?.moved || Math.abs(this.target - this.pos) > 0.003
    if (moving !== this.moving) {
      this.moving = moving
      this.o.onMove?.(moving)
    }
    const shown = ((Math.round(this.pos) % this.n) + this.n) % this.n
    if (shown !== this.shown) {
      this.shown = shown
      this.o.onIndex(shown)
    }
    this.draw()
    this.o.onFrame?.()
    this.raf = requestAnimationFrame(this.tick)
  }

  private draw() {
    const gl = this.gl
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const { w, h, space } = this.layout()
    const bg = this.o.bg
    const order = Array.from({ length: this.n }, (_, i) => ({ i, d: this.dist(i) }))
      .filter((x) => Math.abs(x.d) < 3.2)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    const speed = Math.min(1.6, Math.abs(this.vel) * 0.42)

    if (this.mode === 'dust') {
      // clouds first, solid middle card on top
      gl.useProgram(this.dustProg)
      this.attr(this.dustProg, 'aUv', this.dust.uv, 2)
      this.attr(this.dustProg, 'aR', this.dust.r, 4)
      gl.uniformMatrix4fv(this.loc.duProj!, false, this.proj)
      gl.uniform2f(this.loc.duSize!, w, h)
      gl.uniform1f(this.loc.duTime!, this.o.reduce ? 0 : this.time)
      gl.uniform1f(this.loc.duPt!, (this.W < 700 ? 1.7 : 1.9) * this.dpr)
      gl.uniform3f(this.loc.duBg!, bg[0], bg[1], bg[2])
      for (const { i, d } of order) {
        const a = Math.abs(d)
        const t = smooth(0.0, 1.05, a)
        if (t <= 0.001) continue
        gl.bindTexture(gl.TEXTURE_2D, this.texs[i]!)
        gl.uniform3f(this.loc.duPos!, d * space, this.lift, 0)
        gl.uniform1f(this.loc.duT!, t)
        gl.uniform1f(this.loc.duDrift!, this.o.drift ?? 1)
        gl.uniform1f(this.loc.duKeep!, this.o.keep ?? 0)
        gl.uniform1f(this.loc.duDir!, Math.sign(d))
        gl.uniform1f(this.loc.duAlpha!, 1 - smooth(2.1, 2.9, a))
        gl.drawArrays(gl.POINTS, 0, this.dust.count)
      }
      this.useCard()
      for (const { i, d } of order) {
        const a = Math.abs(d)
        const alpha = 1 - smooth(0.04, 0.46, a)
        if (alpha <= 0.001) continue
        // reviews lay the real (playable) card over the resting middle card
        if (this.hideMiddle && !this.moving && a < 0.01) continue
        this.card(i, d * space, 0, 0, 0, w, h, alpha, 0, 0)
      }
      return
    }

    this.useCard()
    for (const { i, d } of order) {
      const a = Math.abs(d)
      const s = Math.sign(d)
      const x = s * space * (a < 1 ? a : 1 + (a - 1) * 0.9)
      // reel pose: side cards turned ~57deg; far edge cards turn back a little so their face still shows (founder 23 Dec)
      const rot = s * (a < 1 ? a * 1.0 : 1.0 - (a - 1) * 0.22)
      const k = (speed * 0.3) / w
      const bow = w * (0.035 + 0.11 * smooth(0, 1, a) - 0.04 * smooth(1, 2, a) + speed * 0.06)
      const sway = Math.sign(this.vel) * speed * w * 0.07
      const z = -smooth(0, 2, a) * w * 0.3
      // founder: the card that reaches the middle grows a little, its neighbours fade a little
      const grow = 1 + 0.08 * (1 - smooth(0, 1, a))
      const ghost = smooth(0.15, 1, a) * 0.16 + smooth(1.25, 2.1, a) * 0.5
      const alpha = 1 - smooth(0.15, 1, a) * 0.14 - smooth(2.2, 3.0, a) - smooth(1.4, 2.2, a) * 0.3
      const rim = Math.min(1, smooth(0.05, 0.9, a) * 0.55 + speed * 0.8)
      this.card(i, x, z, rot, k, w * grow, h * grow, alpha, ghost, rim, bow, sway)
    }
  }

  private useCard() {
    const gl = this.gl
    gl.useProgram(this.cardProg)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.mesh.idx)
    this.attr(this.cardProg, 'aUv', this.mesh.buf, 2)
    gl.uniformMatrix4fv(this.loc.cuProj!, false, this.proj)
    gl.uniform1f(this.loc.cuTime!, this.o.reduce ? 0 : this.time)
    gl.uniform3f(this.loc.cuBg!, this.o.bg[0], this.o.bg[1], this.o.bg[2])
    gl.uniform1f(this.loc.cuPx!, 1.4)
  }

  private card(i: number, x: number, z: number, rot: number, k: number, w: number, h: number, alpha: number, ghost: number, rim: number, bow = 0, sway = 0) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.texs[i]!)
    gl.uniform2f(this.loc.cuSize!, w, h)
    gl.uniform3f(this.loc.cuPos!, x, this.lift, z)
    gl.uniform1f(this.loc.cuRot!, rot)
    gl.uniform1f(this.loc.cuK!, k)
    gl.uniform1f(this.loc.cuBow!, bow)
    gl.uniform1f(this.loc.cuSway!, sway)
    gl.uniform1f(this.loc.cuAlpha!, Math.max(0, alpha))
    gl.uniform1f(this.loc.cuGhost!, ghost)
    gl.uniform1f(this.loc.cuRim!, rim)
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0)
  }

  private attr(p: WebGLProgram, name: string, buf: WebGLBuffer, size: number) {
    const gl = this.gl
    const l = gl.getAttribLocation(p, name)
    if (l < 0) return
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.enableVertexAttribArray(l)
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0)
  }

  /** which card is under a stage point: its slot distance (screen x of each card centre) */
  private pick(clientX: number) {
    const r = this.o.canvas.getBoundingClientRect()
    const x = clientX - r.left - r.width / 2
    const { w, space } = this.layout()
    let best = -1
    let bd = Infinity
    for (let i = 0; i < this.n; i++) {
      const d = this.dist(i)
      if (Math.abs(d) > 2.5) continue
      const a = Math.abs(d)
      const cx = this.mode === 'fold' ? Math.sign(d) * space * (a < 1 ? a : 1 + (a - 1) * 0.9) * 0.95 : d * space
      const half = Math.abs(d) < 0.5 ? w / 2 : w * 0.42
      const e = Math.abs(x - cx)
      if (e < half && e < bd) {
        bd = e
        best = i
      }
    }
    return best
  }

  /** the middle card's box on screen (popup flies out of it) */
  middleRect() {
    const r = this.o.canvas.getBoundingClientRect()
    const { w, h } = this.layout()
    return new DOMRect(r.left + r.width / 2 - w / 2, r.top + r.height / 2 - h / 2 - this.lift, w, h)
  }

  private bindInput() {
    const c = this.o.canvas
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      this.drag = { id: e.pointerId, x0: e.clientX, p0: this.pos, lastX: e.clientX, lastT: performance.now(), moved: false }
      this.dragVel = 0
      this.kick()
    }
    const move = (e: PointerEvent) => {
      const d = this.drag
      if (!d || d.id !== e.pointerId || this.o.lock) return
      const dx = e.clientX - d.x0
      if (!d.moved && Math.abs(dx) > 6) {
        d.moved = true
        try {
          c.setPointerCapture(e.pointerId)
        } catch {
          /* ignore */
        }
        c.classList.add('is-grabbing')
      }
      if (!d.moved) return
      const { space } = this.layout()
      const now = performance.now()
      const p = d.p0 - dx / space
      const dtm = Math.max(1, now - d.lastT) / 1000
      this.dragVel = (-(e.clientX - d.lastX) / space) / dtm
      d.lastX = e.clientX
      d.lastT = now
      this.pos = p
    }
    const up = (e: PointerEvent) => {
      const d = this.drag
      if (!d || d.id !== e.pointerId) return
      this.drag = null
      c.classList.remove('is-grabbing')
      if (d.moved) {
        // throw: keep the drag speed a little, then settle on the nearest card
        this.vel = this.dragVel
        this.target = Math.round(this.pos + Math.max(-2, Math.min(2, this.dragVel * 0.18)))
        this.nextAuto = performance.now() + 2600
      } else if (e.type === 'pointerup') {
        const hit = this.pick(e.clientX)
        if (hit >= 0) {
          const dd = this.dist(hit)
          // autoplay keeps the deck moving: a tap on the card that is arriving in the middle still opens it
          if (Math.abs(dd) < 0.75) this.o.onOpen(hit, this.middleRect())
          else this.go(Math.round(dd))
        }
      }
      this.kick()
    }
    const wheel = (e: WheelEvent) => {
      // only sideways wheel / trackpad swipes move the deck; up/down always scrolls the page
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 4) return
      e.preventDefault()
      const now = performance.now()
      if (now < this.wheelLock) return
      this.wheelLock = now + 420
      this.go(e.deltaX > 0 ? 1 : -1)
    }
    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    c.addEventListener('wheel', wheel, { passive: false })
    this.cleanup.push(() => {
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
      c.removeEventListener('wheel', wheel)
    })
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.visible = false
    this.cleanup.forEach((f) => f())
    const gl = this.gl
    this.texs.forEach((t) => gl.deleteTexture(t))
    ;[this.mesh.buf, this.mesh.idx, this.dust.uv, this.dust.r].forEach((b) => gl.deleteBuffer(b))
    gl.deleteProgram(this.cardProg)
    gl.deleteProgram(this.dustProg)
    // never loseContext(): the same <canvas> gets a new deck on remount (React StrictMode, data refresh) and a lost
    // context cannot compile shaders, so the deck fell back to flat cards in dev (founder 23 Dec 'animations evi?')
  }
}
