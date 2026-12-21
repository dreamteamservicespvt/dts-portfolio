/**
 * Pure geometry for the /ads reel ring (no DOM). The loader and the hero are ONE 3D scene:
 * `formation` (0..1) deals the cards round a small tilted ring, `expansion` (0..1) opens that ring into a huge
 * cylinder the camera sits inside. Angles are degrees; 0 = far centre, ±180 = nearest the camera.
 */

export const SLOTS = 16
/** share of the formation timeline each card spends swinging out; the rest is stagger */
export const DEAL = 0.3
export const CARD_W = 270
export const CARD_H = 480

export interface Scene {
  radius: number
  tilt: number
  roll: number
  persp: number
  scale: number
}

export const START: Scene = { radius: 460, tilt: -22, roll: -20, persp: 1000, scale: 0.52 }
export const END: Scene = { radius: 1800, tilt: 0, roll: 0, persp: 450, scale: 2.3 }

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3)
export const mod = (a: number, n: number) => ((a % n) + n) % n
/** wrap to (-180, 180] */
export const wrap180 = (a: number) => {
  const m = mod(a + 180, 360)
  return m === 0 ? 180 : m - 180
}

/** CSS-style cubic-bezier(x1, y1, x2, y2) as a function of x (Newton + bisection). */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => {
    x = clamp01(x)
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-6) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = sx(t)
      if (Math.abs(v - x) < 1e-6) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}

/** the reveal curve from the reference: cubic-bezier(.5, 0, .15, 1) */
export const revealEase = bezier(0.5, 0, 0.15, 1)

/** Scene at a (linear-time) expansion value, every length multiplied by `k` (fits the hero frame). */
export function sceneAt(expansion: number, k = 1, end: Scene = END): Scene {
  const e = revealEase(expansion)
  return {
    radius: lerp(START.radius, end.radius, e) * k,
    tilt: lerp(START.tilt, end.tilt, e),
    roll: lerp(START.roll, end.roll, e),
    persp: lerp(START.persp, end.persp, e) * k,
    // squared ease: the cards stay small while the ring opens, then grow into the wall
    scale: lerp(START.scale, end.scale, e * e),
  }
}

export interface Pose {
  /** position on the ring (before the scene tilt/roll) */
  x: number
  y: number
  z: number
  /** card yaw (deg) */
  yaw: number
  /** card scale */
  scale: number
  /** 0..1 opacity while it is dealt */
  appear: number
  /** final ring angle incl. spin, 0 = far centre */
  angle: number
  /** true when the card is behind (or too close to) the camera and must be hidden */
  behindCamera: boolean
}

/**
 * Pose of card `slot` (0 = the one dealt first, starting at the front of the ring).
 * Card k is dealt from the front (180°) round to 180° + k·360/n, one after another.
 */
export function reelPose(slot: number, spin: number, formation: number, scene: Scene, n = SLOTS): Pose {
  const stagger = (1 - DEAL) / Math.max(1, n - 1)
  const p = easeOutCubic((formation - slot * stagger) / DEAL)
  const a = 180 + (slot * 360 * p) / n + spin
  const r = (a * Math.PI) / 180
  const x = -Math.sin(r) * scene.radius
  const z = -Math.cos(r) * scene.radius
  // depth after the scene tilt (y = 0 on the ring)
  const zt = z * Math.cos((scene.tilt * Math.PI) / 180)
  return {
    x,
    y: 0,
    z,
    yaw: a,
    scale: scene.scale,
    appear: clamp01(p * 3),
    angle: wrap180(a),
    behindCamera: zt > scene.persp * 0.8,
  }
}

/** Which reel a slot shows: slots recycle each time they pass the front, so any number of reels fits 16 cards. */
export function reelIndex(slot: number, spin: number, n = SLOTS) {
  const turns = Math.floor((slot * 360) / n / 360 + spin / 360)
  return slot - n * turns
}

/** Project a ring-space point to the stage (same matrices CSS uses: rotateZ(roll) rotateX(tilt) point). */
export function project(x: number, y: number, z: number, s: Scene, cx: number, cy: number) {
  const t = (s.tilt * Math.PI) / 180
  const q = (s.roll * Math.PI) / 180
  const y1 = y * Math.cos(t) - z * Math.sin(t)
  const z1 = y * Math.sin(t) + z * Math.cos(t)
  const x2 = x * Math.cos(q) - y1 * Math.sin(q)
  const y2 = x * Math.sin(q) + y1 * Math.cos(q)
  const d = s.persp - z1
  if (d <= 1) return null
  const f = s.persp / d
  return { x: cx + x2 * f, y: cy + y2 * f, f, z: z1 }
}

/** CSS transform for a card centred on the stage centre. */
export function cardTransform(p: Pose, s: Scene) {
  return `rotateZ(${s.roll.toFixed(3)}deg) rotateX(${s.tilt.toFixed(3)}deg) translate3d(${p.x.toFixed(2)}px,0,${p.z.toFixed(2)}px) rotateY(${p.yaw.toFixed(3)}deg) scale(${p.scale.toFixed(4)})`
}
