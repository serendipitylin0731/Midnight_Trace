import { Vector3 } from 'three'
import type { Part } from './figures'

export type Tip = [x: number, y: number, z: number, radius: number]
type V = [number, number, number]
const ink = 0x0e1527,
  chrome = 0xd6e7f5,
  ice = 0xf5ffff

export function blend(a: number, b: number, t: number) {
  const mix = (shift: number) => Math.round(((a >>> shift) & 255) * (1 - t) + ((b >>> shift) & 255) * t)
  return (mix(16) << 16) | (mix(8) << 8) | mix(0)
}

// Each lock has a raised spine, narrow highlight and a shadow under the overlap.
// Transport the cross-section along the strand to avoid twisting at curled ends.
export function locks(p: Part, base: number, shine: number) {
  const shadow = blend(base, ink, 0.41)
  const mid = blend(base, shine, 0.34)
  const glint = blend(base, shine, 0.76)
  const color = p.detailed
    ? [shadow, base, mid, glint, mid, base, shadow, shadow, base, shadow]
    : [shadow, mid, glint, base, shadow, shadow]
  const arc = color.map((_, i) => [
    Math.cos((i * Math.PI * 2) / color.length),
    Math.sin((i * Math.PI * 2) / color.length),
  ])
  return (path: Tip[], thin = 0.72, outside: V = [0, 0, 1]) => {
    const knots: Tip[] = [path[0]]
    for (let j = 1; j < path.length - 1; j++) {
      const point = path[j]
      if (!p.detailed) {
        knots.push(point)
        continue
      }
      for (const next of [path[j - 1], path[j + 1]])
        knots.push(point.map((v, k) => v * 0.8 + next[k] * 0.2) as Tip)
    }
    knots.push(path[path.length - 1])
    const first = p.positions.length / 3
    const tangent = new Vector3(),
      across = new Vector3(),
      normal = new Vector3(...outside)
    const count = color.length
    for (const [i, knot] of knots.entries()) {
      const [x, y, z, r] = knot,
        a = knots[Math.max(0, i - 1)],
        b = knots[Math.min(i + 1, knots.length - 1)]
      tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
      across.crossVectors(normal, tangent)
      if (across.lengthSq() < 0.0001)
        across.crossVectors(Math.abs(tangent.x) > 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0), tangent)
      across.normalize()
      normal.crossVectors(tangent, across)
      const start = p.positions.length / 3
      for (let j = 0; j < count; j++) {
        const [cos, sin] = arc[j]
        const w = r * cos,
          h = r * thin * sin * (j === 2 ? 1.14 : 1)
        const tint = i === 0 ? shadow : i === Math.ceil(knots.length * 0.45) && j === 3 ? shine : color[j]
        p.point(
          x + across.x * w + normal.x * h,
          y + across.y * w + normal.y * h,
          z + across.z * w + normal.z * h,
          tint,
        )
        if (i) p.join(start - count, start, j, count)
      }
    }
    const end = p.positions.length / 3 - count
    for (let j = 1; j < count - 1; j++)
      p.faces.push(first, first + j + 1, first + j, end, end + j, end + j + 1)
  }
}

// Under-cut, bob and trailing hair each follow the back of the skull, with
// unequal tips so that the rotating figure has a clear silhouette in profile.
export function nape(p: Part, base: number, shine: number, style: string, role: string) {
  const short = style === 'crop' || style === 'crest'
  const long = style === 'long'
  const bob = style === 'bob' || role === 'lamp' || role === 'compass'
  const tied = style === 'pony' || style === 'buns' || style === 'braid' || role === 'ink' || role === 'radar'
  const draw = locks(p, base, shine)
  const wind = ['kite', 'heart', 'crane', 'sleeper', 'medic'].includes(role) ? 1 : -1
  const n = p.detailed ? (short ? 8 : 10) : 7
  const covered = [
    'bridge',
    'skater',
    'compass',
    'dealer',
    'vanguard',
    'helm',
    'engineer',
    'flame',
    'outpost',
    'lens',
    'ferry',
    'radar',
  ].includes(role)
  for (let i = 0; i <= n; i++) {
    const angle = (i / n - 0.5) * Math.PI * 1.26
    const u = Math.sin(angle),
      v = -Math.cos(angle)
    const wave = Math.cos(i * 4.4)
    const length = (long ? 36 : bob ? 23 : short ? 10 : tied ? 14 : 17) + wave * (long ? 7 : 3)
    const back = long ? 16 : bob ? 5 : 1
    const strand: Tip[] = [
      [u * 9, covered ? 11 : 23, v * 10 - 3, 5],
      [u * (covered ? 15 : 20), covered ? 5 : 16, v * (covered ? 15 : 20) - 4, covered ? 4.5 : 6.8],
      [u * 22.5, covered ? 1 : 4, v * 22.5 - 4, 6.2],
      [u * 20 + wind * 2, -length * 0.48, v * 21 - 3 - back * 0.65, 5.7],
      [u * 18 + wind * (long ? 7 : 4), -length * 0.87, v * 17 - 3 - back, 3.6],
      [u * (tied ? 13 : 22) + wind * (long ? 12 : 6), -length, v * 18 - 4 - back * 1.2, 0.22],
    ]
    if (!covered) {
      strand.unshift([wind * 3, 23, 0, 2.8], [u * 6 + wind * 5, 26 + wave, v * 6, 5.8])
    }
    draw(strand, short ? 0.45 : 0.7, [u, 0, v])
  }
}

export function earcups(p: Part, d: number, tint: number, large = false) {
  const x = large ? 26 : 25
  const z = large ? 3 : 1
  const ring = (surface: number, offset: number, thick: number, size: number) => {
    const y = -1
    const n = p.detailed ? 16 : 9
    const edge = blend(surface, ink, 0.35)
    const profile = [
      [offset - thick, size * 0.9, edge],
      [offset - thick * 0.4, size, surface],
      [offset + thick * 0.72, size, surface],
      [offset + thick, size * 0.89, blend(surface, chrome, 0.23)],
      [offset + thick, 0.04, surface],
    ]
    for (const [i, [dx, r, c]] of profile.entries()) {
      const start = p.positions.length / 3
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n
        p.point(d * (x + dx), y + r * Math.cos(a), z + d * r * Math.sin(a), c)
        if (i) p.join(start - n, start, j, n)
      }
    }
  }
  p.oval(ink, [d * (x - 3), -1, z], [6.6, 11.4, 10.3])
  ring(tint, 2, 2, 9.1)
  ring(ink, 4.3, 0.7, 7.65)
  ring(blend(tint, ice, 0.22), 5.15, 0.48, 5.95)
  ring(0x25314b, 5.9, 0.48, 4.9)
  for (const i of [-1, 0, 1]) p.box(tint, [d * (x + 6.5), -1, z + i * 2], [0.7, i ? 3.3 : 6, 1], [0.28, 0, 0])
  p.box(ink, [d * x, 8, z - 1], [4.5, 7, 4], [0, 0, d * 0.32])
  p.box(chrome, [d * (x + 1), 8, z - 1], [3.4, 5.5, 2.3], [0, 0, d * 0.32])
}

// Inset the lenses in a curved rim. Keep a painted reflection visible even
// when the model is turned away from the showcase light.
export function shades(p: Part, rim: number, glass: number, slim: boolean) {
  const height = slim ? 3.9 : 6.6
  p.stroke(rim, [
    [-4, -1, 26, 1.1],
    [0, 0.15, 26.8, 1],
    [4, -1, 26, 1.1],
  ])
  for (const d of [-1, 1]) {
    const lens = (size: number, z: number, c: number) => {
      const corners: [number, number][] = [
        [-0.98, 0.97],
        [-0.76, 1],
        [0.94, 0.98],
        [1, 0.72],
        [0.83, -0.76],
        [0.55, -1],
        [-0.65, -0.95],
        [-0.89, -0.71],
        [-1, 0.55],
      ]
      p.plate(
        c,
        corners.map(([u, v]) => [d * (10 + u * size * 8.85), -2 + v * height * size + u, z - u * 1.55]),
        0.84,
      )
    }
    lens(1.1, 24.6, ink)
    lens(1, 25.45, rim)
    p.finish('glass', () => lens(0.82, 26.18, glass))
    const glow = blend(glass, 0xdffaff, 0.38)
    p.plate(
      glow,
      [
        [d * 3, -1.4, 27.7],
        [d * 16, -2.2, 25.4],
        [d * 15, -2.4 - height * 0.52, 25.6],
        [d * 10, -2.3 - height * 0.78, 26.6],
        [d * 4, -2.9 - height * 0.48, 27.6],
      ],
      0.34,
    )
    p.stroke(
      ice,
      [
        [d * 6, -2 + height * 0.52, 27.45, 0.35],
        [d * 10, -2 + height * 0.54, 26.78, 0.6],
        [d * 15, -1 + height * 0.56, 25.87, 0.15],
      ],
      0.56,
    )
    p.stroke(rim, [
      [d * 17, 0.15, 23.6, 1.65],
      [d * 20.5, 0.4, 16.6, 1.4],
      [d * 22, 1.2, 5, 1.2],
    ])
    p.oval(chrome, [d * 18, 0.1, 24.9], [1.05, 0.83, 0.68])
  }
}

export function panelCap(p: Part, main: number, band: number, style: 'cap' | 'work' | 'wide' | 'rear') {
  const h = style === 'work' ? 17 : 13
  const off = style === 'rear' ? -1 : 1
  const rim = blend(main, ice, 0.28)
  p.oval(main, [0, 18, -1], [26, h, 25], [0, 0, 0], 0.65)
  p.oval(band, [0, 13, 0], [26.4, 4.4, 25.5])
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3,
      x = Math.sin(a),
      z = Math.cos(a)
    const seam: Tip[] = []
    for (let j = 0; j < 6; j++) {
      const b = (j * Math.PI) / 10
      seam.push([
        26 * x * Math.cos(b),
        18 + h * Math.sin(b),
        25 * z * Math.cos(b) - 1,
        style === 'work' ? 1.1 : 0.58,
      ])
    }
    p.stroke(rim, seam, 1, 0, 5)
    p.oval(band, [x * 24, 18 + h * 0.44, z * 23 - 1], [1.2, 1.2, 1.2])
  }
  if (style !== 'work') p.oval(band, [0, 18 + h, -1], [2.3, 1.3, 2.3])
  if (style === 'wide') {
    p.oval(main, [0, 12, 0], [34, 2.5, 30], [0, 0, 0], 1)
    p.oval(band, [0, 12, 0], [34.45, 1.1, 30.45])
  } else {
    const pos: V = [0, 11, off * 17]
    p.oval(main, pos, [25.8, 2.6, 18], [0.04, 0, 0], 0.65)
    const stitch: Tip[] = []
    for (let i = -6; i <= 6; i++) {
      const angle = i * 0.2
      stitch.push([24 * Math.sin(angle), 12 - 0.55 * off, off * (17 + 17 * Math.cos(angle)), 0.48])
    }
    p.stroke(rim, stitch, 0.7, 0, 5)
  }
  if (style === 'rear') {
    p.oval(ink, [0, 18, 22], [10, 6, 1.65])
    p.box(main, [0, 14, 24], [21, 4.2, 2])
    for (let i = -2; i <= 2; i++) p.oval(ink, [i * 3.1, 14, 25], [0.81, 0.81, 0.45])
    p.box(chrome, [-6, 14, 25], [3.6, 4.8, 1.5])
  } else {
    p.box(band, [0, 21, 23], [8, 8, 3], [0, 0, 0.785])
    p.box(rim, [0, 21, 24.65], [5, 5, 1.1], [0, 0, 0.785])
  }
}
