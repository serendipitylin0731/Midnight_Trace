import type { Part } from '../figurePart'
import { organizations, roles } from '../../game/roles'

// Coordinates are in cm, with the waist and shoulders registered to the
// sprint rig. Keep small construction details on the dossier version only.
export type V = [number, number, number]
type Cloth = (u: number, v: number) => V
type Dye = number | ((u: number, v: number) => number)
type Knot = [number, number, number, number]
const blue = 0x213ba7,
  indigo = 0x121a54,
  cobalt = 0x415bd5,
  signal = 0x244ab6
const edge = 0x090d27,
  charcoal = 0x191a27,
  nylon = 0x292735,
  black = 0x0f0f1b
const silver = 0xbbb5b5,
  nickel = 0x777483,
  gunmetal = 0x514d5b
const ochre = 0xb35c10,
  amber = 0xff9e0a,
  gold = 0xffc342,
  sun = 0xffdf80,
  ivory = 0xf0eeff
const sides = [-1, 1]
const pi = Math.PI
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (n: number) => Math.max(0, Math.min(1, n))
export const blend = (a: number, b: number, f: number) => {
  const t = Math.round(clamp(f) * 24) / 24
  return (
    (Math.round(mix(a >> 16, b >> 16, t)) << 16) |
    (Math.round(mix((a >> 8) & 255, (b >> 8) & 255, t)) << 8) |
    Math.round(mix(a & 255, b & 255, t))
  )
}
export const along = (a: V, b: V, t: number): V => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]

// The sleeve identifies the side. A smaller enamel pin on the lapel
// identifies the individual organisation, including on alternate outfits.
export function lapelPin(
  p: Part,
  role: string,
  center: V,
  yaw: number,
  hardware: number,
  size = 1,
  roll = 0,
) {
  if (!p.detailed) return
  const { org, side } = roles[role]
  const enamel = Number.parseInt(organizations[org].color.slice(1), 16)
  const cs = Math.cos(roll),
    sn = Math.sin(roll),
    ct = Math.cos(yaw),
    st = Math.sin(yaw)
  const at = (x: number, y: number, z: number): V => {
    const dx = x * cs - y * sn
    return [
      center[0] + size * (dx * ct + z * st),
      center[1] + size * (x * sn + y * cs),
      center[2] + size * (z * ct - dx * st),
    ]
  }
  type XY = [number, number]
  const applique = (dye: number, xy: XY[], height = 0.48, thickness = 0.15, k = 1) => {
    p.plate(
      dye,
      xy.map(([x, y]) => at(x * k, y * k, height)),
      size * thickness,
    )
  }
  const outline: XY[] =
    side === 'runner'
      ? [
          [-3.01, 0],
          [-1.79, 2.36],
          [1.79, 2.36],
          [3.01, 0],
          [1.79, -2.36],
          [-1.79, -2.36],
        ]
      : [
          [-2.53, 1.89],
          [0, 2.64],
          [2.53, 1.89],
          [2.26, -0.99],
          [0, -2.71],
          [-2.26, -0.99],
        ]
  applique(black, outline, 0, 1.36, 1.09)
  p.finish('metal', () => applique(hardware, outline, 0.19, 0.28))
  p.finish('glass', () => applique(blend(black, enamel, 0.18), outline, 0.32, 0.16, 0.84))
  // Raised facets, rather than planar decals, catch the light while rotating.
  p.finish('metal', () => {
    const glyph = (xy: XY[]) => applique(enamel, xy, 0.58, 0.34)
    switch (org) {
      case 'rush':
        for (const x of [-1.75, -0.09])
          glyph([
            [x, 1.35],
            [x + 0.91, 1.35],
            [x + 1.77, 0],
            [x + 0.91, -1.35],
            [x, -1.35],
            [x + 0.83, 0],
          ])
        break
      case 'chart':
        glyph([
          [-1.73, -1.13],
          [-1.73, 0.93],
          [-0.65, 1.47],
          [-0.65, -0.59],
        ])
        glyph([
          [-0.33, -0.58],
          [-0.33, 1.49],
          [0.62, 0.7],
          [0.62, -1.39],
        ])
        glyph([
          [0.93, -1.32],
          [0.93, 0.74],
          [1.8, 1.17],
          [1.8, -0.94],
        ])
        break
      case 'luck':
        for (let n = -2; n <= 2; n++) {
          const y = [1.53, 1.02, 0.48][Math.abs(n)],
            x = 0.74 * n
          glyph([
            [x - 0.24, y],
            [x + 0.24, y],
            [x + 0.24, -y],
            [x - 0.24, -y],
          ])
        }
        break
      case 'care':
        glyph([
          [-0.53, -1.47],
          [0.53, -1.47],
          [0.53, -0.52],
          [1.58, -0.52],
          [1.58, 0.52],
          [0.53, 0.52],
          [0.53, 1.47],
          [-0.53, 1.47],
          [-0.53, 0.52],
          [-1.58, 0.52],
          [-1.58, -0.52],
          [-0.53, -0.52],
        ])
        break
      case 'veil':
        glyph([
          [0.67, 1.53],
          [-0.23, 0.99],
          [-0.62, 0.27],
          [-0.4, -0.54],
          [0.43, -0.91],
          [1.51, -0.68],
          [0.71, -1.45],
          [-0.51, -1.52],
          [-1.41, -0.64],
          [-1.56, 0.5],
          [-0.73, 1.41],
        ])
        glyph([
          [0.74, 1.14],
          [1.16, 0.47],
          [0.74, -0.19],
          [0.31, 0.47],
        ])
        break
      case 'chase':
        for (const d of sides)
          glyph([
            [0, 0.37],
            [1.79 * d, 1.48],
            [1.29 * d, 0.04],
            [0, -1.58],
          ])
        break
      case 'tower':
        glyph([
          [-1.52, 1.31],
          [1.52, 1.31],
          [1.78, 0.55],
          [0.46, 0.55],
          [0.76, -1.19],
          [0, -1.68],
          [-0.76, -1.19],
          [-0.46, 0.55],
          [-1.78, 0.55],
        ])
        break
      case 'law':
        glyph([
          [0, 1.69],
          [0.55, 0.53],
          [1.61, 0.11],
          [0.55, -0.28],
          [0, -1.56],
          [-0.55, -0.28],
          [-1.61, 0.11],
          [-0.55, 0.53],
        ])
        break
      case 'wall':
        glyph([
          [-1.61, 1.41],
          [-0.98, 1.41],
          [-0.98, 0.77],
          [-0.37, 0.77],
          [-0.37, 1.41],
          [0.37, 1.41],
          [0.37, 0.77],
          [0.98, 0.77],
          [0.98, 1.41],
          [1.61, 1.41],
          [1.41, -0.61],
          [0, -1.5],
          [-1.41, -0.61],
        ])
        break
      case 'wave':
        for (const d of sides)
          trace(
            p,
            enamel,
            8,
            (t) => at(d * 1.46 * Math.cos((t - 0.5) * 2.24), 1.46 * Math.sin((t - 0.5) * 2.24), 0.54),
            0.21 * size,
          )
        p.oval(enamel, at(0, 0, 0.58), [0.55 * size, 0.55 * size, 0.28 * size])
    }
  })
}

// A rectangular cutting pattern draped in 3D. The back of an open panel
// gets its own normals and darker lining without a second draw call.
export function panel(p: Part, n: number, m: number, at: Cloth, dye: Dye, flip = false, lining?: number) {
  const divisions = n,
    rows = m
  if (!p.detailed) {
    if (n > 2) n = Math.ceil(0.68 * n)
    if (m > 2) m = Math.ceil(0.62 * m)
  }
  const start = p.positions.length / 3
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m
      p.point(...at(u, v), typeof dye === 'number' ? dye : dye(u, v))
      if (i && j) {
        const d = start + j * (n + 1) + i,
          c = d - 1,
          b = d - n - 1,
          a = b - 1
        if (flip) p.faces.push(a, c, b, c, d, b)
        else p.faces.push(a, b, c, c, b, d)
      }
    }
  if (lining !== undefined) panel(p, divisions, rows, at, lining, !flip)
}

export function trace(p: Part, dye: number, n: number, at: (t: number) => V, r: number, segments = 5) {
  if (!p.detailed) {
    if (r < 0.3) return
    n = Math.max(2, Math.ceil(n * 0.26))
  }
  const path: Knot[] = []
  for (let i = 0; i <= n; i++) path.push([...at(i / n), r])
  p.stroke(dye, path, 1, 0, segments)
}
export function hermite(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
export function path(knots: V[], v: number): V {
  const u = clamp(v) * (knots.length - 1),
    i = Math.min(knots.length - 2, Math.floor(u))
  const a = knots[Math.max(0, i - 1)],
    b = knots[i],
    c = knots[i + 1],
    d = knots[Math.min(i + 2, knots.length - 1)]
  const axis = (k: number) => hermite(a[k], b[k], c[k], d[k], u - i)
  return [axis(0), axis(1), axis(2)]
}
export function curve(p: Part, dye: number, knots: V[], r: number) {
  trace(p, dye, (knots.length - 1) * (p.detailed ? 4 : 2), (v) => path(knots, v), r, p.detailed ? 7 : 5)
}

// Controls for the front opening, in order from the wind-swept hem to
// the neck. Separate edges give the jacket an asymmetrical S-shaped break.
// v | half width | outer edge Z | back Z | zipper Z | left X | right X
const tailoring = [
  [0, 30, -9, -24, 13.8, 16.1, 14.3],
  [5, 28, -6, -22, 14.4, 14.4, 10.6],
  [10, 24, -4, -19, 14.7, 12.5, 7.1],
  [15, 20.4, -1, -16, 15.3, 9.3, 3.3],
  [20, 19.3, 0, -15, 15.6, 5.9, 1.9],
  [25, 19.6, 0, -14, 15.8, 3.3, 2.1],
  [30, 20.5, 0, -14.8, 16.3, 2.0, 2.4],
  [35, 21.2, 0, -15.3, 16.5, 2.7, 3.0],
  [40, 21.7, 0, -15, 15.9, 5.2, 4.6],
  [45, 21.6, 0, -14, 14.2, 8.9, 6.7],
  [50, 21, 0, -12, 11.6, 11.4, 9.6],
  [55, 15, 0, -9, 7.8, 9.2, 8.7],
]
function cut(v: number, axis: number) {
  const i = Math.min(tailoring.length - 2, Math.floor(clamp(v / 55) * 11))
  return hermite(
    tailoring[Math.max(0, i - 1)][axis],
    tailoring[i][axis],
    tailoring[i + 1][axis],
    tailoring[Math.min(i + 2, tailoring.length - 1)][axis],
    v / 5 - i,
  )
}
export function crease(n: number) {
  return 1 / (1 + n * n) - 0.55 / (1 + (n + 1.7) ** 2)
}
function shellPoint(d: number, u: number, v: number, lift = 0): V {
  const width = cut(v, 1),
    flank = cut(v, 2),
    back = cut(v, 3),
    zip = cut(v, 4),
    opening = cut(v, d < 0 ? 5 : 6)
  const t = clamp(u),
    front = t < 0.44,
    base = front ? Math.asin(opening / width) : pi * 0.5
  const a = front ? mix(base, pi * 0.5, t / 0.44) : mix(base, pi, (t - 0.44) / 0.56)
  const sx = Math.sin(a),
    cz = Math.cos(a)
  const low = clamp(1 - v / 26) ** 2,
    high = clamp((v - 43) / 12) ** 2
  // The hem turns up at the front and falls into longer folded tails.
  const hem = low * (5.4 - 14 * t + 2.6 * Math.sin(t * 3 * pi) + d * 1.5 * sx)
  const shoulder = high * (1.25 - 2.4 * sx)
  const y = v + hem + shoulder
  const z = flank + cz * (front ? (zip - flank) / Math.cos(base) : flank - back)
  const uFront = clamp(t / 0.44),
    uBack = clamp((t - 0.44) / 0.56)
  const tucks = front
    ? 1.16 * crease((v - 22 + 9 * uFront - d * 1.8) / 1.34) +
      0.9 * crease((v - 30 - 8 * uFront) / 1.2) +
      1.2 * crease((v - 8 - 7 * uFront + d * 1.6) / 1.5) +
      0.84 * crease((v - 40 - 4 * uFront) / 1.2)
    : 1.25 * crease((v - 15 - 7 * uBack - d * 2) / 1.45) +
      0.91 * crease((v - 36 + 10 * uBack) / 1.96) +
      0.73 * crease((v - 25 + 7 * uBack) / 1.67)
  const wind =
    low * (1.62 * Math.sin(t * 8 * pi + v * 0.25 + d * 0.4) + 1.37 * Math.cos(t * 5 * pi - v * 0.24))
  const wrinkle = 1.35 * Math.sin(t * 9 * pi + v * 0.064 + d) * crease((v - 44) / 6)
  const folds = (tucks + wind + wrinkle) * Math.sin(t * pi) ** 0.65
  const r = folds + lift
  // Narrow piping follows every displaced surface instead of floating in
  // front of the coat when inspected from the side.
  return [d * (width + r) * sx, y, z + r * cz]
}

function jacketHalf(p: Part, d: number) {
  const fine = p.detailed,
    reverse = d < 0
  const garment = (u: number, v: number, lift = 0) => shellPoint(d, u, v, lift)
  const edgePath = (t: number) => garment(0, t * 55, 0.21)
  p.finish('satin', () => {
    panel(
      p,
      fine ? 40 : 12,
      fine ? 64 : 16,
      (u, v) => garment(u, v * 55),
      (u, v) => {
        const q = Math.sin(52 * u + 7 * v + d) * 0.12 + Math.cos(28 * u - 12 * v) * 0.08
        const shadow = 0.21 * clamp((v - 0.72) * 5) * clamp(1 - u * 3) + 0.14 * clamp(1 - v * 5)
        const c = 0.68 + 0.25 * Math.cos(8 * pi * u + v * 5) + q - shadow
        return c > 0.7 ? blend(blue, cobalt, (c - 0.7) * 1.36) : blend(indigo, blue, c / 0.7)
      },
      reverse,
      indigo,
    )
    // Reinforced hem and shoulder yoke.
    panel(p, fine ? 42 : 14, 3, (u, v) => garment(u, 0.03 + v * 2.55, 0.31), signal, reverse)
    panel(p, fine ? 24 : 12, 6, (u, v) => garment(0.47 + 0.53 * u, 43 - u * 3.5 + v * 6, 0.35), blue, reverse)
    const seam = (t: number) => garment(0.47 + 0.53 * t, 43 - t * 3.5, 0.49)
    trace(p, indigo, 18, seam, 0.23)
    trace(p, edge, 26, (t) => garment(0.45 + 0.03 * Math.sin(pi * t), t * 51, 0.38), 0.23)
    trace(p, indigo, 40, (t) => garment(t, 0.23, 0.42), 0.24)
    trace(p, indigo, 40, (t) => garment(t, 2.56, 0.44), 0.16)
    if (fine) {
      trace(p, 0x8c7e7d, 42, (t) => garment(t, 2.05, 0.47), 0.08)
      trace(p, 0x938a91, 18, (t) => garment(0.47 + 0.53 * t, 43.52 - t * 3.5, 0.49), 0.08)
    }
    // Padded facing on each side of the opening.
    panel(
      p,
      4,
      fine ? 50 : 22,
      (u, v) => garment(u * 0.036, v * 55, 0.35 * Math.sin(u * pi)),
      (u) => blend(indigo, blue, u),
      reverse,
    )
    trace(p, indigo, 32, (t) => garment(0.032, t * 54, 0.27), 0.18)
    if (fine) trace(p, 0xb6946f, 38, (t) => garment(0.024, t * 54, 0.31), 0.091)
  })
  // Springing the two unzipped sides apart exposes the lining at the collar.
  panel(
    p,
    3,
    32,
    (u, v) => {
      const [x, y, z] = garment(0, v * 55)
      return [x + d * u * (0.75 + 2.5 * v ** 5), y + u * 0.45, z - u * 2.24]
    },
    (u, v) => (v > 0.8 ? blend(0xaab4ca, ivory, u) : indigo),
    reverse,
    indigo,
  )
  trace(p, edge, fine ? 48 : 22, edgePath, 0.41, 7)
  p.finish('metal', () => {
    trace(p, nickel, fine ? 45 : 20, (t) => garment(0, t * 54, 0.55), 0.24)
    if (fine) {
      for (let i = 0; i < 75; i++) {
        const v = (i + 0.45) * 0.71
        const a = garment(0, v, 0.54),
          b = garment(0, v + 0.3, 0.54)
        p.box(
          silver,
          [a[0] - 0.14 * d, a[1], a[2] + 0.05],
          [0.78, 0.37, 0.43],
          [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])],
        )
      }
    }
  })
  if (d === 1) {
    // Paired tapered inlays form the courier's white speed stripes.
    for (const base of [18, 23]) {
      panel(
        p,
        fine ? 21 : 11,
        4,
        (u, v) => {
          const width = (2.28 + u * 1.65) * Math.sin(u * pi * 0.76) ** 0.64
          return garment(0.029 + 0.34 * u, base + 14.4 * u + width * (v - 0.5), 0.39)
        },
        (u) => blend(ivory, 0x9aaddc, Math.max(0, u - 0.66) * 2),
        false,
      )
    }
    panel(p, 12, 3, (u, v) => garment(0.08 + 0.27 * u, 10.8 - 6.5 * u + v * u * 3.3, 0.39), ivory)
  } else {
    lapelPin(p, 'swift', garment(0.138, 36.71, 1.01), -0.48, silver, 1.07, -0.13)
    panel(
      p,
      16,
      3,
      (u, v) => garment(0.055 + 0.27 * u, 26.4 - 4.6 * u + 1.65 * Math.sin(pi * u) + v * 1.95, 0.39),
      blue,
      true,
    )
    trace(
      p,
      indigo,
      18,
      (t) => garment(0.055 + 0.27 * t, 26.4 - 4.6 * t + 1.65 * Math.sin(pi * t), 0.46),
      0.21,
    )
  }
  // Slanted pocket welt and its own orange pull.
  const welt = (u: number, v: number) => garment(0.177 + 0.125 * (1 - v) + u * 0.042, 9.6 + v * 11.5, 0.55)
  panel(p, 4, 12, welt, edge, reverse)
  trace(p, black, 13, (t) => welt(0.4, t), 0.35)
  trace(p, nickel, 13, (t) => welt(0.7, t), 0.19)
  const [x, y, z] = welt(0.55, 0.9)
  pull(p, [x, y, z + 0.55], d * 0.43, amber)
}

export function pull(p: Part, top: V, angle: number, color: number) {
  const [x, y, z] = top,
    s = Math.sin(angle),
    c = Math.cos(angle)
  if (!p.detailed) {
    p.box(color, [x + 2 * s, y - 2 * c, z + 0.78], [1.21, 3.64, 0.66], [0, 0, angle])
    return
  }
  p.finish('metal', () => {
    p.box(gunmetal, [x, y, z], [1.4, 1.9, 0.84], [0, 0, angle])
    p.oval(silver, [x, y + 0.3, z + 0.57], [0.64, 0.64, 0.39])
    p.oval(charcoal, [x, y + 0.3, z + 0.87], [0.28, 0.28, 0.17])
    p.box(silver, [x + 0.98 * s, y - 0.98 * c, z + 0.67], [1.03, 1.88, 0.52], [0, 0, angle])
    p.box(black, [x + 1.18 * s, y - 1.18 * c, z + 0.96], [0.54, 0.83, 0.24], [0, 0, angle])
  })
  p.box(color, [x + 3 * s, y - 3 * c, z + 0.95], [1.21, 2.93, 0.58], [0, 0, angle], 0.09)
  if (p.detailed)
    p.box(blend(color, ivory, 0.38), [x + 3.96 * s, y - 3.96 * c, z + 1.3], [1, 0.18, 0.14], [0, 0, angle])
}

// Rounded rectangular metal loops in local belt axes, including a short
// highlight along the turned edge. Splitting at the corners avoids an
// ambiguous tangent at the point where a closed tube meets itself.
export function buckle(p: Part, center: V, w: number, h: number, tilt: number, yaw: number, scale = 1) {
  const [x, y, z] = center,
    cs = Math.cos(tilt),
    sn = Math.sin(tilt),
    ct = Math.cos(yaw),
    st = Math.sin(yaw)
  const at = (u: number, v: number, t: number): V => {
    const dx = u * cs - v * sn
    return [x + dx * ct + t * st, y + v * cs + u * sn, z - dx * st + t * ct]
  }
  p.finish('metal', () => {
    const r = 0.42 * scale
    if (!p.detailed) {
      for (const d of sides) {
        p.box(silver, at(d * w * 0.5, 0, 0), [1.68 * r, h, 1.64 * r], [0, yaw, tilt])
        p.box(silver, at(0, d * h * 0.5, 0), [w, 1.68 * r, 1.64 * r], [0, yaw, tilt])
      }
      return
    }
    const corners: Knot[] = []
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= 3; j++) {
        const a = (i + j / 3) * pi * 0.5
        const u = (i === 0 || i === 3 ? 1 : -1) * (w * 0.5 - r) + Math.cos(a) * r
        const v = (i < 2 ? 1 : -1) * (h * 0.5 - r) + Math.sin(a) * r
        corners.push([...at(u, v, 0), 0.32 * scale])
      }
    const loop = corners.concat([corners[0]])
    p.stroke(silver, loop.slice(0, 9), 1, 0.09, 7)
    p.stroke(silver, loop.slice(8), 1, 0.09, 7)
    if (p.detailed) trace(p, ivory, 1, (t) => at((t - 0.5) * (w - 0.95), h * 0.5 + 0.05, 0.3 * scale), 0.069)
  })
}

function undershirt(p: Part) {
  const fine = p.detailed
  const shirt = (t: number, y: number, r = 0): V => {
    const a = t * 2 * pi
    const neck = clamp((y - 48) / 6)
    const chest = Math.sin(pi * clamp((y - 14) / 45))
    const waist = clamp((31 - y) / 19)
    const gathering =
      waist *
      (crease((y - 12.3 + Math.sin(3 * a) * 2) / 1.18) +
        0.85 * crease((y - 16 - 5 * Math.sin(a - 0.25)) / 1.5) +
        0.67 * crease((y - 22 + 7 * Math.sin(a + 0.27)) / 1.23))
    const middle = clamp(1 - Math.abs(y - 28) / 20)
    const sides = 0.55 * Math.cos(7 * a + 0.1 * y) * middle + gathering
    const w = mix(14.8 + chest * 3.6, 7.3, neck) + sides
    const depth = mix(10.05 + chest * 2.1, 7.5, neck) + sides
    return [Math.sin(a) * (w + r), y, Math.cos(a) * (depth + r)]
  }
  panel(
    p,
    fine ? 40 : 16,
    fine ? 42 : 17,
    (u, v) => shirt(u, 5 + v * 49),
    (u, v) => blend(black, nylon, 0.5 + 0.23 * Math.cos(v * 37 + u * 10)),
  )
  // Gathered ribbing over the belt, lower spine seam and high zip neck.
  panel(p, fine ? 40 : 16, 3, (u, v) => shirt(u, 7.6 + v * 2.3, 0.37), black)
  for (const d of sides) {
    trace(p, charcoal, 20, (t) => shirt(d * 0.056, 8 + t * 24, 0.18), 0.2)
    if (fine) trace(p, 0x715037, 20, (t) => shirt(d * 0.058, 8 + t * 24, 0.27), 0.058)
  }
  panel(
    p,
    fine ? 36 : 16,
    5,
    (u, v) => {
      const a = u * pi * 2,
        r = 8 - 0.7 * Math.sin(v * pi)
      return [r * Math.sin(a), 50 + 8 * v + v * Math.cos(2 * a), r * Math.cos(a) + 0.87]
    },
    charcoal,
    false,
    black,
  )
  const track: V[] = [
    [0.2, 7, 10.4],
    [-0.3, 11, 11],
    [0.15, 17, 11],
    [-0.2, 25, 12.1],
    [0.1, 33, 12.6],
    [0.22, 41, 12.7],
    [0.1, 47, 11.9],
    [-0.26, 50, 11.1],
    [0, 54, 9.1],
    [0, 58.7, 9],
  ]
  curve(p, black, track, 0.57)
  p.finish('metal', () => {
    curve(p, nickel, track.slice(3), 0.26)
    if (fine) {
      for (let i = 0; i < 45; i++) {
        const [x, y, z] = path(track, 0.33 + i * 0.0147)
        p.box(silver, [x, y, z + 0.25], [0.64, 0.3, 0.35])
      }
    }
  })
  pull(p, [0, 57.45, 9.69], 0.105, gunmetal)
  // Low-profile black webbing and two pairs of loop keepers.
  const belt = (u: number, v: number, r = 0): V => {
    const a = u * 2 * pi
    return [(16.05 + r) * Math.sin(a), 7 + 4.35 * (v - 0.5) - 0.44 * Math.cos(a), (11.48 + r) * Math.cos(a)]
  }
  panel(p, fine ? 40 : 16, 3, (u, v) => belt(u, v), charcoal)
  for (const t of [0.035, 0.965]) {
    trace(p, black, 36, (u) => belt(u * 0.999, t, 0.02), 0.21)
    if (fine) trace(p, 0x937457, 38, (u) => belt(u * 0.999, t === 0.035 ? 0.135 : 0.865, 0.08), 0.058)
  }
  for (const d of sides) {
    for (const x of [0.064, 0.095, 0.23, 0.38]) {
      const angle = d * x * pi * 2
      const center = belt(x * d, 0.5, 0.38)
      p.box(nylon, center, [1.42, 5.2, 0.85], [0, angle, 0.05], 0.11)
      if (fine) p.box(gunmetal, belt(x * d, 0.5, 0.8), [0.89, 4.65, 0.13], [0, angle, 0.05])
    }
  }
  p.box(black, [0, 6.52, 11.36], [6, 4.4, 1], [0, 0, 0], 0.12)
  buckle(p, [0, 6.52, 12.09], 5.8, 4.54, 0, 0, 1.25)
  p.box(nylon, [0, 6.52, 11.95], [4.9, 3.63, 0.18])
}

// The messenger bag projects around the outside of the left hip. Working
// in its local axes lets the flap and stripe follow the same fabric folds.
function satchel(p: Part) {
  const fine = p.detailed
  const at = (x: number, y: number, z: number): V => [
    23.9 + 0.83 * x + 0.554 * z + 0.044 * y,
    5.15 + y - 0.095 * x,
    1.85 - 0.554 * x + 0.83 * z,
  ]
  const cover = (u: number, v: number, lift = 0): V => {
    const x = (u - 0.5) * 18
    const y = -1.7 + 9.78 * v + (1 - v) ** 4 * 0.61 * Math.abs(x / 9) ** 4
    const z =
      5.77 +
      Math.sin(v * pi) * 0.48 -
      0.98 * Math.abs(x / 9) ** 4 -
      0.63 * v ** 8 +
      0.25 * Math.sin(u * 12) * v
    return at(x, y, z + lift)
  }
  const cut = (u: number, v: number): V => {
    const a = u * 2 * pi,
      rounded = (k: number) => Math.sign(k) * Math.abs(k) ** 0.36
    const w = 9.4 - 1.32 * (2 * v - 1) ** 6
    const x = w * rounded(Math.sin(a))
    const y = 17 * v - 8.5
    const z = (5.03 - 0.63 * Math.abs(y / 8.5) ** 4) * rounded(Math.cos(a))
    return at(x, y, z)
  }
  panel(p, fine ? 32 : 16, 10, cut, (u) => blend(black, nylon, 0.56 + Math.sin(u * 7) * 0.28))
  for (const end of [0, 1]) {
    const center = at(0, end * 17 - 8.5, 0)
    panel(p, fine ? 32 : 16, 1, (u, v) => along(cut(u, end), center, v), charcoal, end === 0)
    trace(p, edge, 32, (t) => cut(t * 0.999, end), 0.22)
  }
  p.finish('satin', () => {
    panel(p, 16, 9, (u, v) => cover(u, v), nylon, false, edge)
    panel(p, 13, 4, (u, v) => along(cover(u, 1), at(16.5 * (u - 0.5), 8.58, -2), v), charcoal, false, edge)
    panel(p, 16, 2, (u, v) => along(cover(u, 0), at(18 * (u - 0.5), -1.3, 4.68), v), charcoal, true, edge)
    panel(p, 5, 12, (u, v) => cover(0.34 + v * 0.39 + u * 0.2, v, 0.16), amber)
    panel(
      p,
      6,
      5,
      (u, v) => at(-5.4 + 3.5 * u + 3.28 * v, -7.6 + 6.76 * v, 5.15 - 0.27 * (1 - v) ** 4),
      amber,
    )
    panel(
      p,
      5,
      3,
      (u, v) => along(cover(0.73 + u * 0.2, 1, 0.09), at(16.5 * (0.23 + u * 0.2), 8.67, -2), v),
      amber,
    )
  })
  trace(p, black, 22, (t) => cover(t, 0.01, 0.1), 0.24)
  for (const u of [0, 1]) {
    trace(p, black, 10, (t) => cover(u, t, 0.09), 0.28)
    trace(p, black, 13, (t) => at((u - 0.5) * 18, -8 + t * 16, 3), 0.22)
  }
  if (fine) {
    trace(p, 0x725943, 22, (t) => cover(t, 0.068, 0.15), 0.058)
    trace(p, 0x66544d, 20, (t) => cover(t, 0.935, 0.13), 0.06)
  }
  trace(p, edge, 5, (t) => at(6.65, -2 - 4.58 * t, 4.55), 0.53)
  p.finish('metal', () => p.oval(silver, at(6.65, -2.8, 4.85), [0.66, 0.79, 0.62]))
  trace(p, amber, 3, (t) => at(6.71 + t * 0.27, -3.2 - 2.9 * t, 5.39), 0.59)
  // Twin gusset folds and base reinforcement.
  for (const d of sides) {
    trace(p, gunmetal, 7, (t) => at(9.26 * d, -5 + 11 * t, 0.7 * Math.sin(pi * t)), 0.125)
    p.oval(nickel, at(7.5 * d, -6, 4.6), [0.34, 0.34, 0.34])
  }
}

function harness(p: Part) {
  // The glove encloses the centre of the webbing at [16,21,14].
  const front: V[] = [
    [18.7, 0, 11.5],
    [18, 7, 12.7],
    [17, 14, 13.6],
    [16, 21, 14],
    [14.9, 29, 14.44],
    [14, 36, 13.7],
    [13.3, 44, 12.6],
    [13, 50, 11.27],
    [13, 54.4, 6.1],
    [12.4, 54.85, 0.1],
    [10.9, 54, -6.3],
    [10.4, 50, -12],
    [9.65, 43, -14.9],
    [10.9, 35, -14.9],
    [12.8, 27, -14],
    [14.3, 20, -12.9],
    [17.7, 15, -13.5],
    [22.7, 13, -12.7],
    [24.7, 12, -9.3],
    [25.6, 10.5, -4.4],
  ]
  function web(u: number, v: number, lift = 0): V {
    const pos = path(front, v)
    const bend = clamp((v * 19 - 7) / 4) * pi
    const h = 1.02 - 1.23 * clamp(v * 3)
    const w = (u - 0.5) * 4.47
    const z = -w * (0.45 - 0.23 * clamp(v * 6)) * Math.cos(bend)
    return [pos[0] + w, pos[1] + w * h * 0.24 + Math.sin(bend) * lift, pos[2] + z + Math.cos(bend) * lift]
  }
  const n = p.detailed ? 66 : 29
  panel(p, 3, n, (u, v) => web(u, v), nylon)
  panel(p, 2, n, (u, v) => web(u, v, -0.67), black, true)
  for (const d of [0, 1]) {
    panel(p, 1, n, (u, v) => web(d, v, -0.67 * u), black, d === 1)
    trace(p, charcoal, n, (t) => web(d, t), 0.15)
    if (p.detailed) {
      trace(p, 0x906c48, n, (t) => web(d ? 0.9 : 0.1, t, 0.065), 0.064)
      trace(p, 0x3e3540, n, (t) => web(d ? 0.84 : 0.16, t, 0.06), 0.073)
    }
  }
  const adjuster = (t: number, angle: number) => {
    const [x, y, z] = web(0.5, t, 0.52)
    buckle(p, [x, y, z], 5.4, 3.68, angle, 0.24, 1.24)
    p.finish('metal', () => p.box(nickel, [x, y, z - 0.36], [4.82, 0.54, 0.45], [0, 0.24, angle]))
  }
  adjuster(4.91 / 19, 0.12)
  adjuster(1.6 / 19, 0.15)
  p.box(charcoal, [18.8, 0.69, 11.33], [4.56, 2.93, 0.93], [0, 0.36, 0.12], 0.23)
  p.oval(nickel, [19, 0.68, 11.94], [0.39, 0.39, 0.26])
}

// Gold flying tabs twist around the same axes as the cloth. The lining is
// a darker saffron so a fold is still readable against the blue shoulder.
function ribbon(p: Part, coordinates: V[], twists: V[]) {
  const n = p.detailed ? 36 : 17
  const band = (u: number, v: number, lift = 0): V => {
    const [x, y, z] = path(coordinates, v)
    const [dx, dy, dz] = path(twists, v)
    const k = (u - 0.5) * (1 - 0.52 * v ** 7)
    return [x + dx * k, y + dy * k + lift, z + dz * k + 0.34 * Math.sin(pi * u) + lift]
  }
  p.finish('satin', () => {
    panel(
      p,
      5,
      n,
      (u, v) => band(u, v),
      (u, v) => blend(amber, sun, 0.26 + Math.cos(v * pi * 4 + 0.7) * 0.26 + 0.17 * u),
      false,
      0xdf7b09,
    )
    for (const u of [0, 1]) {
      trace(p, u ? gold : ochre, n, (t) => band(u, t), 0.118)
      if (p.detailed) trace(p, u ? sun : amber, n, (t) => band(u ? 0.92 : 0.08, t, 0.054), 0.043)
    }
  })
}
function tabs(p: Part) {
  ribbon(
    p,
    [
      [10, 51, -5],
      [18, 54, -11],
      [24, 59, -16],
      [29, 62, -21],
      [32, 60, -25],
      [31, 56, -26],
      [26, 55, -26],
      [22, 57, -27],
      [21, 60, -30],
      [28, 63, -32],
      [34, 64, -33],
    ],
    [
      [0, 3.7, 0.2],
      [0, 3.3, -1.9],
      [1.2, 2.9, -1.5],
      [2.5, 0.5, -3],
      [2, -1.7, -1.5],
      [-0.87, -2.1, 0.45],
      [0.2, -3.2, 1.2],
      [1.2, -2.6, 0.3],
      [2.4, 0, -1],
      [0.3, 2.4, -1.5],
      [0, 2, -1],
    ],
  )
  ribbon(
    p,
    [
      [10, 49, -7],
      [17, 50.5, -13],
      [22, 51.3, -18],
      [28, 53.1, -20],
      [33, 55, -25],
      [38, 54, -29],
      [39.8, 51, -32],
    ],
    [
      [0, 2.3, 0.2],
      [0.75, 2.6, 0.5],
      [0.2, 2.1, -1],
      [0.6, 1.3, -1.8],
      [0.46, -1.1, -2.4],
      [-1.4, -2, 1.4],
      [-1.4, -1.5, 1.7],
    ],
  )
}

function collar(p: Part, d: number) {
  const cut = (s: number, t: number) => shellPoint(d, 0.01 + s * 0.19, 42.5 + 9.5 * t + 2.8 * s, 0.64)
  const [x, y, z] = cut(0.21, 0.71)
  panel(p, 9, 8, cut, blue, d < 0)
  trace(p, indigo, 11, (t) => cut(t, 0.01), 0.19)
  if (p.detailed) trace(p, 0x9d7952, 11, (t) => cut(t, 0.05), 0.072)
  p.finish('metal', () => {
    p.oval(gunmetal, [x, y, z + 0.3], [1.57, 1.57, 0.56], [0, d * 0.47, 0])
    p.oval(silver, [x, y, z + 0.5], [1.15, 1.15, 0.52], [0, d * 0.47, 0])
    p.oval(black, [x, y, z + 0.74], [0.81, 0.81, 0.44], [0, d * 0.47, 0])
    const [a, b, c] = cut(0.24, 0.16)
    p.oval(nickel, [a, b, c + 0.24], [0.68, 0.68, 0.52])
    p.oval(charcoal, [a, b, c + 0.59], [0.36, 0.36, 0.23])
  })
  const cord: V[] =
    d < 0
      ? [
          [x, y, z + 0.63],
          [-11.6, 47, 15],
          [-10.2, 44, 17.1],
          [-7.7, 42.7, 18.1],
          [-6.5, 40.4, 18.9],
        ]
      : [
          [x, y, z + 0.63],
          [12.5, 47.3, 15.5],
          [15.9, 46.2, 15.8],
          [19.9, 46, 15.4],
          [22.3, 44.9, 15.8],
        ]
  const angle = d < 0 ? 0.27 : 0.76
  const [a, b, c] = cord.at(-1)!
  p.flow(
    'cloth',
    d < 0 ? y : x,
    d < 0 ? b - 5 : a + 4,
    () => {
      p.finish('satin', () => {
        curve(p, amber, cord, 0.45)
        if (p.detailed)
          curve(
            p,
            gold,
            cord.map(([x, y, z]) => [x - 0.12, y + 0.04, z + 0.41]),
            0.093,
          )
        p.box(
          amber,
          [a + Math.sin(angle) * 1.8, b - Math.cos(angle) * 1.8, c],
          [1.56, 3.6, 1.2],
          [0, 0, angle],
          0.1,
        )
        p.box(gold, [a, b, c], [1.4, 0.86, 1.48], [0, 0, angle])
        p.box(
          ochre,
          [a + Math.sin(angle) * 0.54, b - Math.cos(angle) * 0.54, c],
          [1.62, 0.22, 1.4],
          [0, 0, angle],
        )
      })
    },
    d < 0 ? 'y' : 'x',
  )
}

export function swiftJacket(p: Part) {
  undershirt(p)
  p.flow('cloth', 21, -11, () => {
    for (const d of sides) jacketHalf(p, d)
    const hem = shellPoint(1, 0, 0, 0.6)
    pull(p, hem, 0.12, silver)
  })
  satchel(p)
  harness(p)
  for (const d of sides) collar(p, d)
  p.flow('cloth', -8, -32, () => tabs(p), 'z')
}
