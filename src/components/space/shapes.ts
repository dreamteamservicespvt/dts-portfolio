// Point clouds for the home "space" particle field. Every shape returns exactly N points (x,y,z in about -1..1),
// so a particle index keeps its identity while it morphs from one shape to the next.

export type Cloud = Float32Array // [x0,y0,z0,x1,y1,z1,...]

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function fill(n: number, seed: number, gen: (r: () => number, i: number) => [number, number, number]): Cloud {
  const r = rng(seed)
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const [x, y, z] = gen(r, i)
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
  }
  return out
}

const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 1.5

/** Dense shell with a sprinkle of inner dust: the hero "planet". */
export function sphere(n: number): Cloud {
  const golden = Math.PI * (3 - Math.sqrt(5))
  return fill(n, 7, (r, i) => {
    const y = 1 - (i / (n - 1)) * 2
    const rad = Math.sqrt(1 - y * y)
    const th = golden * i
    const shell = r() < 0.86 ? 0.96 + r() * 0.06 : 0.55 + r() * 0.4
    return [Math.cos(th) * rad * shell, y * shell, Math.sin(th) * rad * shell]
  })
}

/** Points along polylines, as a round tube: used for "</>" and outlines. */
function along(segs: [number, number, number, number][], n: number, seed: number, thick = 0.05): Cloud {
  const lens = segs.map(([a, b, c, d]) => Math.hypot(c - a, d - b))
  const total = lens.reduce((s, l) => s + l, 0)
  return fill(n, seed, (r) => {
    let pick = r() * total
    let k = 0
    while (k < segs.length - 1 && pick > lens[k]) pick -= lens[k++]
    const [a, b, c, d] = segs[k]
    const t = lens[k] ? pick / lens[k] : 0
    return [a + (c - a) * t + gauss(r) * thick, b + (d - b) * t + gauss(r) * thick, gauss(r) * thick * 2.2]
  })
}

/** Websites: the "</>" code mark. */
export function code(n: number): Cloud {
  return along(
    [
      [-0.38, 0.5, -0.92, 0],
      [-0.92, 0, -0.38, -0.5],
      [0.2, 0.68, -0.2, -0.68],
      [0.38, 0.5, 0.92, 0],
      [0.92, 0, 0.38, -0.5],
    ],
    n,
    11,
    0.055,
  )
}

/** Software: a hollow cube, heavier on the edges. */
export function cube(n: number): Cloud {
  const s = 0.68
  return fill(n, 13, (r) => {
    const face = Math.floor(r() * 6)
    let u = r() * 2 - 1
    let v = r() * 2 - 1
    if (r() < 0.55) {
      // pull towards an edge
      if (r() < 0.5) u = Math.sign(u || 1) * (1 - r() * 0.08)
      else v = Math.sign(v || 1) * (1 - r() * 0.08)
    }
    const p: [number, number, number] = [0, 0, 0]
    const ax = face >> 1
    const sg = face & 1 ? 1 : -1
    p[ax] = sg * s
    p[(ax + 1) % 3] = u * s
    p[(ax + 2) % 3] = v * s
    return p
  })
}

/** Video ads: a ring with a solid play triangle inside. */
export function play(n: number): Cloud {
  return fill(n, 17, (r) => {
    if (r() < 0.42) {
      const a = r() * Math.PI * 2
      const R = 0.95 + gauss(r) * 0.035
      return [Math.cos(a) * R, Math.sin(a) * R, gauss(r) * 0.07]
    }
    // triangle (-0.3,0.48) (-0.3,-0.48) (0.52,0), filled, a little depth
    let a = r()
    let b = r()
    if (a + b > 1) {
      a = 1 - a
      b = 1 - b
    }
    const x = -0.3 + a * 0 + b * 0.82
    const y = 0.48 - a * 0.96 - b * 0.48
    return [x, y, (r() - 0.5) * 0.22]
  })
}

/** Social media: a puffy heart. */
export function heart(n: number): Cloud {
  return fill(n, 19, (r) => {
    const t = r() * Math.PI * 2
    const hx = 16 * Math.sin(t) ** 3
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const k = r() < 0.6 ? 0.94 + r() * 0.08 : Math.sqrt(r())
    const x = (hx / 17) * k
    const y = (hy / 17) * k + 0.12
    const depth = (1 - k * 0.7) * 0.42
    return [x, y, (r() - 0.5) * 2 * depth]
  })
}

/** Design: three four-point sparkles. */
export function sparkles(n: number): Cloud {
  const stars: [number, number, number][] = [
    [-0.18, 0.05, 0.78],
    [0.62, 0.52, 0.34],
    [0.55, -0.55, 0.28],
  ]
  return fill(n, 23, (r) => {
    const pick = r()
    const [cx, cy, s] = pick < 0.66 ? stars[0] : pick < 0.84 ? stars[1] : stars[2]
    const a = r() * Math.PI * 2
    const k = r() < 0.55 ? 0.96 + r() * 0.06 : Math.sqrt(r())
    // astroid: x = cos^3, y = sin^3 -> a 4-point star
    const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 3
    const y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 3
    return [cx + x * s * k, cy + y * s * k, (r() - 0.5) * 0.16 * s]
  })
}

export const SHAPE_FOR: Record<string, (n: number) => Cloud> = {
  sphere,
  ads: play,
  websites: code,
  social: heart,
  software: cube,
  design: sparkles,
}
