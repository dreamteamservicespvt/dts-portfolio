import { BoxGeometry, BufferAttribute, BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

/*
  One red velvet multiplex seat, facing the screen (-z) and standing on y = 0. Its cloth, seams, arms and gold mark are
  photographs: four straight-on views (front, back, side, top) in public/cinematic/seat.webp, packed by
  shots-review/seat-atlas.py. The shape below follows the outline of those photos, and every triangle takes its picture
  from the view it faces, so folds and stitches sit where the real ones are.
  1 unit = about 0.47 m: seat 0.68 m wide from arm to arm, 1.1 m high.
*/
export const SEAT_FILE = { fine: '/cinematic/seat.webp', small: '/cinematic/seat-s.webp' }
/** from arm to arm = from seat to seat */
export const SEAT_W = 1.45
export const SEAT_H = 2.35

// the packed picture (printed by seat-atlas.py): x, y, width, height of each view
const [AW, AH] = [3581, 1332]
const VIEW = { front: [12, 12, 860, 1293], back: [884, 12, 868, 1289], side: [1764, 12, 883, 1308], top: [2659, 12, 910, 997] } as const
type Face = keyof typeof VIEW

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
/** how far a soft body is still thick at this place of its width (0 = middle, 1 = edge) */
const round = (u: number, p: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p)

type Part = 'back' | 'cushion' | 'arm' | 'pad' | 'leg'
/** where this point of the seat is in the photo of that view, 0..1 from its top left */
function photo(face: Face, part: Part, x: number, y: number, z: number): [number, number] {
  if (face === 'front') {
    // behind the arms the front photo shows the arms: the back takes the cloth beside them
    const k = part === 'back' && y < 1.5 ? clamp(x, -0.56, 0.56) : x
    return [0.5 - (k * 376) / 642, 1 - (part === 'back' ? Math.max(y, 1) : y) / SEAT_H]
  }
  if (face === 'back') return [0.5 + (x * (part === 'arm' || part === 'pad' ? 398 : 376)) / 648, 1 - y / SEAT_H]
  if (face === 'side') return [((z + 0.754) * 415) / 659, 1 - y / SEAT_H]
  // the head rest from above
  if (part === 'back') return [0.5 + (x * 453) / 679, 0.685 + clamp((z - 0.36) / 0.5, 0, 1) * 0.29]
  if (part === 'pad') return [0.5 + (x * 394) / 679, 0.007 + (clamp((z + 0.62) / 1.03, 0, 1)) * 0.572]
  return [0.5 + (clamp(x, -0.6, 0.6) * 394) / 679, ((Math.min(z, 0.3) + 0.754) * 394) / 744]
}

/** gives every triangle the photo of the side it looks to, and the shade that gathers low down and in the corners */
function dress(g: BufferGeometry, part: Part, fine = true): BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g
  const p = o.attributes.position
  const uv = new Float32Array(p.count * 2)
  const col = new Float32Array(p.count * 3)
  for (let t = 0; t < p.count; t += 3) {
    const [ax, ay, az, bx, by, bz] = [1, 2].flatMap((k) => [p.getX(t + k) - p.getX(t), p.getY(t + k) - p.getY(t), p.getZ(t + k) - p.getZ(t)])
    const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
    const l = Math.hypot(nx, ny, nz) || 1
    // the back changes photo along clean lines, under its top edge and at its sides: triangle by triangle the corners look torn
    const mid = [0, 1, 2].reduce((m, k) => [m[0] + Math.abs(p.getX(t + k)) / 3, m[1] + p.getY(t + k) / 3], [0, 0])
    const high = mid[1] > (fine ? 2.25 : 2.29)
    const rim = mid[0] / halfWidth(mid[1]) > 0.975
    const up = part === 'back' ? (high ? 2 : 0) : (Math.abs(ny) / l) * (part === 'cushion' ? 2.6 : 1.4)
    const side = part === 'back' ? (rim ? 1.5 : 0) : Math.abs(nx) / l
    const face: Face = up > side && up > Math.abs(nz) / l ? 'top' : side > Math.abs(nz) / l ? 'side' : nz < 0 ? 'front' : 'back'
    for (let i = t; i < t + 3; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const [fx, fy] = photo(face, part, x, part === 'back' ? Math.min(y, SEAT_H - 0.03) : y, z)
      const [rx, ry, rw, rh] = VIEW[face]
      uv.set([(rx + clamp(fx, 0, 1) * rw) / AW, 1 - (ry + clamp(fy, 0, 1) * rh) / AH], i * 2)
      let k = 0.22 + 0.78 * smooth(0, 1.5, y)
      if (part === 'cushion') k = 0.25 + 0.75 * smooth(0.35, 0.95, y) * (1 - 0.6 * smooth(-0.35, 0.3, z))
      if (part === 'back' && nz < 0) k *= 0.45 + 0.55 * smooth(0.9, 1.7, y)
      if (ny < -0.6 * l) k *= 0.4
      if (part === 'pad' && face === 'front') k *= 0.5
      col.fill(k, i * 3, i * 3 + 3)
    }
  }
  o.setAttribute('uv', new BufferAttribute(uv, 2))
  o.setAttribute('color', new BufferAttribute(col, 3))
  return o
}

/** a closed soft body: a grid u (-1..1) by v (0..1) with a front and a rear skin that meet at the edges */
function body(us: number[], vs: number[], at: (u: number, v: number, front: boolean) => [number, number, number]): BufferGeometry {
  const pos: number[] = []
  for (const front of [true, false])
    for (let j = 0; j + 1 < vs.length; j++)
      for (let i = 0; i + 1 < us.length; i++) {
        const [a, b, c, d] = [at(us[i], vs[j], front), at(us[i + 1], vs[j], front), at(us[i + 1], vs[j + 1], front), at(us[i], vs[j + 1], front)]
        pos.push(...(front ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...b, ...c, ...a, ...c, ...d]))
      }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  const m = mergeVertices(g, 1e-4)
  m.computeVertexNormals()
  return m
}

/** half the width of the back at this height, after the photo: a little waist under the head rest, round top corners */
function halfWidth(y: number) {
  const w = 0.64 + 0.018 * smooth(0.6, 1.2, y) - 0.05 * smooth(1.5, 1.76, y) + 0.022 * smooth(1.8, 2, y)
  const r = 0.2
  const c = y - (SEAT_H - r)
  return c > 0 ? w - r + Math.sqrt(Math.max(0, r * r - c * c)) : w
}
const LEAN = 0.208

export function seatGeometry(fine: boolean): BufferGeometry {
  const half = fine ? [0, 0.28, 0.5, 0.6, 0.68, 0.76, 0.86, 0.94, 0.985, 1] : [0, 0.5, 0.7, 0.9, 1]
  const us = [...half.slice(1).map((u) => -u).reverse(), ...half]
  const ys = fine
    ? [0.26, 0.6, 0.92, 1.1, 1.26, 1.35, 1.4, 1.45, 1.56, 1.68, 1.735, 1.77, 1.81, 1.9, 2.02, 2.13, 2.2, 2.26, 2.305, 2.335, 2.35]
    : [0.26, 0.92, 1.34, 1.4, 1.46, 1.72, 1.77, 1.83, 2.02, 2.2, 2.3, 2.35]
  const back = body(us, ys.map((y) => (y - 0.26) / (SEAT_H - 0.26)), (u, v, front) => {
    const y = 0.26 + v * (SEAT_H - 0.26)
    const x = u * halfWidth(y)
    const a = Math.abs(x)
    const thick = round(u, 5) * (y > 2.12 ? round((y - 2.12) / (SEAT_H - 2.12), 2.6) : 1)
    let z = front ? -0.17 * thick : 0.13 * thick
    if (front) {
      const head = smooth(1.77, 1.86, y)
      z -= thick * (0.07 * head + 0.085 * smooth(0.36, 0.46, a) * smooth(0.8, 1.1, y) * (1 - head) + 0.1 * smooth(0.33, 0.5, a) * head)
      z += thick * 0.075 * Math.exp(-(((y - 1.77) / 0.032) ** 2))
      if (a < 0.45) z += thick * (0.05 * Math.exp(-(((y - 1.4) / 0.032) ** 2)) - 0.03 * Math.abs(Math.sin(((y - 1.03) / 0.37) * Math.PI)))
    } else z += thick * 0.05 * (1 - u * u) * Math.sin(Math.PI * clamp(v, 0, 1))
    return [x, y, z + 0.27 + (y - 0.26) * LEAN]
  })

  const cu = fine ? [0, 0.4, 0.7, 0.88, 0.97, 1] : [0, 0.6, 0.9, 1]
  const cv = fine ? [0, 0.012, 0.05, 0.12, 0.24, 0.5, 0.8, 1] : [0, 0.04, 0.16, 0.5, 1]
  // here "front" is the upper side
  const cushion = body([...cu.slice(1).map((u) => -u).reverse(), ...cu], cv, (u, v, top) => {
    const t = round(u, 5) * (v < 0.24 ? round(1 - v / 0.24, 2.4) : 1)
    return [u * 0.605, 0.735 + (top ? t * (0.2 + 0.045 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 1.15))) : -0.215 * t), -0.754 + v * 1.1]
  })
  const parts = [
    dress(back, 'back', fine),
    dress(cushion, 'cushion'),
    dress(new RoundedBoxGeometry(1.14, 0.26, 0.5, 1, 0.05).translate(0, 0.41, -0.42), 'cushion'),
  ]
  for (const k of [-1, 1]) {
    const x = (k * SEAT_W) / 2
    parts.push(dress(new RoundedBoxGeometry(0.2, 0.96, 0.96, fine ? 2 : 1, 0.045).translate(x, 0.76, -0.01), 'arm'))
    parts.push(dress(new RoundedBoxGeometry(0.262, 0.17, 1.03, fine ? 2 : 1, 0.05).translate(x, 1.31, -0.105), 'pad'))
    parts.push(dress(new BoxGeometry(0.16, 0.3, 0.12).translate(k * 0.62, 0.15, 0), 'leg'))
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))
}
