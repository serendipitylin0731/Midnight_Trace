import type { BufferAttribute } from 'three'
import type { Part } from '../figurePart'
import { blend } from '../headpieces'

type V = [x: number, y: number, z: number]
type Tip = [...V, radius: number]
type Sample = [...V, color: number, closed?: V]
type Vertex = [index: number, openY: number, openZ: number, dy: number, dz: number]
type Ring = [y: number, width: number, depth: number, center: number]
const tau = 2 * Math.PI
const both = [-1, 1]
const ink = 0x100d18
const skin = 0xffcca9
export interface Portrait {
  skin: number
  iris: number
  brow: number
  angle: number
  opening: number
  gaze: number
  resolve: number
  lash: boolean
  raised?: number
  jaw?: number
  cheeks?: number
  ear?: boolean
  hoop?: number
  cover?: 'white' | 'black' | 'red'
  visor?: boolean
  chinGuard?: boolean
  eye?: (side: number) => 'open' | 'closed' | 'hidden'
}
const ease = (t: number) => Math.min(1, Math.max(0, t))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const interpolate = (a: V, b: V, t: number): V => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]

// Horizontal head sections in centimetres from chin to crown. The temples are
// wider than the cheeks and the chin projects forward along the lower jaw.
const rings: Ring[] = [
  [-11.69, 0.06, 0.08, 5.65],
  [-11.48, 1.05, 0.95, 5.55],
  [-10.75, 2.78, 2.38, 4.65],
  [-9.6, 4.16, 4.5, 3.37],
  [-8, 5.53, 6.18, 2.22],
  [-6.5, 6.36, 7.5, 1.46],
  [-5, 7.1, 8.4, 0.8],
  [-4.3, 7.39, 8.72, 0.64],
  [-3.93, 7.5, 8.88, 0.6],
  [-3.55, 7.61, 9.03, 0.57],
  [-2.85, 7.81, 9.29, 0.53],
  [-2, 7.95, 9.55, 0.5],
  [-1.4, 8, 9.68, 0.42],
  [-0.95, 8.04, 9.74, 0.35],
  [-0.48, 8.07, 9.8, 0.29],
  [0, 8.1, 9.85, 0.25],
  [0.48, 8.17, 9.98, 0.23],
  [0.96, 8.23, 10.11, 0.21],
  [1.45, 8.3, 10.2, 0.2],
  [2, 8.35, 10.25, 0.18],
  [2.65, 8.4, 10.28, 0.16],
  [3.5, 8.47, 10.34, 0.12],
  [5, 8.5, 10.18, 0.06],
  [6.5, 8.23, 9.76, 0],
  [8, 7.6, 8.8, 0],
  [9, 6.86, 7.68, 0],
  [10, 5.55, 6.28, 0],
  [11, 4.1, 4.81, 0],
  [11.6, 2.75, 3.12, 0],
  [11.9, 1.41, 1.5, 0],
  [12, 0.05, 0.05, 0],
]

// Use the same section function for skin, eye sockets, eyebrows and face paint.
// The slight recess below the brow is especially visible in profile.
function relief(x: number, y: number, cosine: number, depth: number, center: number) {
  if (cosine <= 0) return center + cosine * depth
  const ridge = Math.exp(-((x / 1.05) ** 2))
  const bridge = ridge * (0.26 + 0.56 * Math.exp(-(((y + 3) / 1.9) ** 2))) * ease(2.9 - y)
  const tip = Math.exp(-((y + 3.53) ** 2) / 0.21)
  const nostril = Math.exp(-(((x - 0.84) / 0.48) ** 2 + ((y + 3.85) / 0.52) ** 2))
  const nose = 0.78 * bridge + 0.13 * ridge * tip + 0.08 * nostril
  const hollow = Math.exp(-(((x - 3.54) / 2.15) ** 2 + (y / 1.28) ** 2))
  const cheek = Math.exp(-(((x - 4.93) / 2.4) ** 2 + ((y + 2.93) / 1.87) ** 2))
  const flatten = 0.152 * (1 - cosine * cosine)
  return center + cosine * (depth * (1 + flatten) + nose - 0.29 * hollow + 0.26 * cheek)
}
export function surface(x: number, y: number) {
  let i = 1
  while (i < rings.length - 1 && y > rings[i][0]) i++
  const [low, w, d, c] = rings[i - 1],
    [high, w1, d1, c1] = rings[i]
  const v = ease((y - low) / (high - low))
  const cos = Math.sqrt(Math.max(0, 1 - (x / lerp(w, w1, v)) ** 2))
  // The lips cross the midline, whereas the paired inlays use one side.
  return relief(Math.abs(x), y, cos, lerp(d, d1, v), lerp(c, c1, v))
}
function complexion(x: number, y: number, cos: number, skin: number) {
  const brow = ease(Math.min(1 - Math.abs(y - 1.38) / 1.64, 1 - Math.abs(x - 3.8) / 3.6))
  const socket = ease(1 - Math.hypot((x - 3.6) / 3.25, (y + 0.26) / 1.52))
  const blush = ease(1 - Math.hypot((x - 4.48) / 2.69, (y + 2.57) / 1.54))
  const temple = ease((0.64 - cos) * 1.6)
  const tip = ease(1 - Math.hypot(x / 1.25, (y + 3.55) / 0.93))
  const warmth = blend(skin, 0xf47679, 0.39 * blush + 0.12 * socket + 0.15 * tip)
  const shadow = ease(0.18 * temple + 0.29 * brow + 0.12 * socket + 0.14 * ease((y - 2) / 2))
  return blend(warmth, 0x9b443c, shadow)
}

function skull(p: Part, skin: number) {
  const n = p.detailed ? 68 : 32
  // Put most meridians in front of the ears. The back is covered by hair.
  const profile = Array.from({ length: n }, (_, i) => {
    const t = ((i < n / 2 ? i : i - n) * 2) / n
    const theta = Math.PI * (0.6 * t + 0.4 * t * t * t)
    return [Math.sin(theta), Math.cos(theta)]
  })
  for (const [row, [y, width, depth, center]] of rings.entries()) {
    const start = p.positions.length / 3
    for (const [j, [sin, cos]] of profile.entries()) {
      const x = width * sin
      p.point(x, y, relief(Math.abs(x), y, cos, depth, center), complexion(Math.abs(x), y, cos, skin))
      if (row) p.join(start - n, start, j, n)
    }
    if (row === 0 || row === rings.length - 1)
      for (let j = 1; j < n - 1; j++) {
        if (row) p.faces.push(start, start + j, start + j + 1)
        else p.faces.push(start, start + j + 1, start + j)
      }
  }
}

// Tensor patches are part of the head's indexed mesh. Only patches with a
// second pose need a blink update. Skin and iris vertices are never scaled.
export function grid(
  p: Part,
  side: number,
  w: number,
  h: number,
  sample: (u: number, v: number) => Sample,
  poses?: Vertex[],
) {
  const cols = p.detailed ? w : Math.max(1, Math.round(w * 0.53))
  const rows = p.detailed ? h : Math.max(1, Math.round(h * 0.55))
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, tint, shut] = sample(i / cols, j / rows)
      const index = p.positions.length / 3
      p.point(x * side, y, z, tint)
      if (shut && poses && p.detailed) poses.push([index, y, z, shut[1] - y, shut[2] - z])
      if (!i || !j) continue
      const a = index - cols - 2,
        b = index - cols - 1
      if (side > 0) p.faces.push(a, b, index, a, index, index - 1)
      else p.faces.push(a, index, b, a, index - 1, index)
    }
  }
}

function ear(p: Part, d: number, style: Portrait) {
  // The outside lip of the helix folds over a recessed bowl. The axis is
  // oblique, so the side profile shows cartilage instead of a flat disc.
  const local = (u: number, v: number, w: number): V => [
    d * (8.03 + u * 0.63 + w * 0.78 + v * 0.12),
    v + 0.03,
    -u * 0.78 + w * 0.63,
  ]
  const tint = (c: number) => blend(c, style.skin, style.skin === skin ? 0 : 0.64)
  const sections = [
    [0.18, -0.68, 0xc07057],
    [0.78, -0.51, 0xd77c67],
    [1, -0.12, 0xe99574],
    [1.02, 0.22, 0xfbb28d],
    [0.88, 0.51, 0xffcfaa],
    [0.73, 0.39, 0xdf8768],
    [0.62, 0.19, 0xb35c48],
    [0.41, 0.18, 0xe58b67],
    [0.15, 0.02, 0x923934],
    [0.02, 0, 0x8d3628],
  ]
  const n = p.detailed ? 22 : 12
  for (const [i, [radius, z, c]] of sections.entries()) {
    const row = p.positions.length / 3
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n
      const v = 2.51 * Math.sin(a) * radius
      const x = (1.44 + 0.18 * v) * Math.cos(a) * radius
      p.point(...local(x, v, z), tint(c))
      if (i) p.join(row - n, row, j, n, d < 0)
    }
  }
  const curl = (color: number, points: Tip[]) =>
    p.stroke(
      tint(color),
      points.map(([u, v, w, r]) => [...local(u, v, w), r]),
      0.8,
    )
  curl(0xffb899, [
    [-0.28, 1.33, 0.35, 0.075],
    [0.26, 0.96, 0.45, 0.17],
    [0.41, 0.31, 0.48, 0.17],
    [0.32, -0.67, 0.42, 0.13],
    [0.03, -1, 0.4, 0.04],
  ])
  curl(0xef926e, [
    [-0.28, 0.5, 0.36, 0.08],
    [0.22, 0.83, 0.47, 0.13],
    [0.5, 1.06, 0.39, 0.05],
  ])
  p.oval(tint(0xf5a47b), local(-0.55, -0.32, 0.31), [0.41, 0.54, 0.4])
  const hoop = style.hoop
  if (hoop && (d === 1 || style.ear)) {
    // A pierced hoop angled outward through the lower lobe.
    p.finish('metal', () => {
      const n = p.detailed ? 30 : 18,
        around = p.detailed ? 10 : 6
      for (let i = 0; i <= n; i++) {
        const a = (i * tau) / n,
          row = p.positions.length / 3
        for (let j = 0; j < around; j++) {
          const b = (j * tau) / around,
            radius = 0.67 + 0.128 * Math.cos(b),
            depth = 0.128 * Math.sin(b)
          const x = radius * Math.cos(a)
          const color = j === 2 || j === 3 ? 0xfcffff : j >= 6 ? blend(hoop, ink, 0.57) : hoop
          p.point(
            d * (8.56 + 0.74 * x + 0.67 * depth),
            -2.77 + radius * Math.sin(a),
            0.56 - 0.67 * x + 0.74 * depth,
            color,
          )
          if (i) p.join(row - around, row, j, around, d > 0)
        }
      }
      p.oval(hoop, [d * 8.36, -2.08, 0.63], [0.17, 0.17, 0.21])
    })
  }
}

function brow(p: Part, d: number, style: Portrait) {
  const tilt = style.resolve
  const arch = style.lash ? 0.32 - tilt * 0.17 : 0.1 - tilt * 0.09
  const shape = (t: number) =>
    1.88 -
    tilt * 1.17 +
    (style.raised ?? 0) * d +
    (0.53 + 1.66 * tilt) * t -
    0.59 * t ** 4 +
    arch * Math.sin(Math.PI * t)
  const width = (t: number) => (0.22 + 0.37 * ease(11 * t)) * (1 - t ** 2.55) * (style.lash ? 0.68 : 1)
  const brow = style.brow
  const ribbon = (u: number, v: number): V => {
    const x = 0.89 + u * 5.42 + 0.13 * v * (1 - u)
    const y = shape(u) + v * width(u)
    const z = surface(x, y) + 0.049 + Math.sin(ease(v) * Math.PI) * 0.093 * (1 - u * u)
    return [x, y, z]
  }
  grid(p, d, 20, 4, (u, v) => {
    const root = blend(brow, ink, 0.42 * (1 - v))
    const tip = blend(root, style.skin, 0.17 * v * v + 0.26 * u ** 7)
    return [...ribbon(u, v), tip]
  })
  if (!p.detailed) return
  // Shorter, steeper strands at the bridge. Let the outer strands lie flat.
  for (const t of [0, 0.034, 0.078, 0.15, 0.27, 0.4, 0.56, 0.72]) {
    grid(p, d, 6, 1, (u, v) => {
      const a = t + u * (0.064 + 0.298 * t)
      const b = 0.16 + (1.08 - 0.61 * t) * u + 0.16 * (1 - u) * v
      const [x, y, z] = ribbon(a, b)
      const tint = t === 0.27 || t === 0.56 ? blend(brow, style.skin, 0.24) : blend(brow, ink, 0.36)
      return [x, y, z + 0.024, tint]
    })
  }
  if (tilt < 0.55) return
  grid(p, d, 4, 1, (u, v) => {
    const x = 0.69 + 0.4 * u,
      y = shape(0) + u * 0.59 + v * 0.042 * (1 - u)
    return [x, y, surface(x, y) + 0.055, blend(style.skin, 0x833726, 0.39)]
  })
}

function eye(p: Part, d: number, poses: Vertex[], style: Portrait) {
  const { angle, iris: color, lash } = style
  // Expand around the old gaze axis so the pupils still sit inside glasses.
  // The sterner eyes retain their straighter upper lids.
  const opening = style.opening * 1.32 + 0.43
  const start = 1.19,
    width = 5.04
  const xAt = (t: number) => start + width * t
  const arc = (t: number) => Math.sin(Math.PI * ease(t))
  const center = (t: number) => (t - 0.5) * angle + 0.07
  const top = (t: number) => center(t) + (opening * 0.5 - 0.34) * arc(t) ** 0.82
  const bottom = (t: number) => center(t) - (opening * 0.5 + 0.34) * arc(t) ** 0.72
  const rest = (t: number) => bottom(t) + 0.19 * (top(t) - bottom(t))
  const bulge = (t: number, y: number) => arc(t) * Math.max(0.024, 0.194 - 0.055 * (y + 0.18) ** 2)
  const cornea = (x: number, y: number, t: number) => surface(x, y) + 0.064 + bulge(t, y)
  const eyeWhite = (v: number) =>
    v > 0.64 ? blend(0xfff6ee, 0x795976, (v - 0.64) * 2.31) : blend(0xffdfd7, 0xfffff7, ease(v * 2.5))
  const state = style.eye?.(d) ?? 'open'
  if (state === 'hidden') return
  if (state === 'closed') {
    grid(p, d, 18, 2, (u, v) => {
      const x = xAt(u),
        y = center(u) + (v * 0.32 + (lash ? 0.37 : -0.68)) * arc(u)
      return [x, y, surface(x, y) + 0.13, ink]
    })
    return
  }
  grid(p, d, 22, 7, (u, v) => {
    const x = xAt(u),
      y = lerp(bottom(u), top(u), v)
    const corners = Math.pow(2 * Math.abs(u - 0.5), 6)
    const sclera = blend(eyeWhite(v), 0xaf5251, corners * (u < 0.5 ? 0.87 : 0.61))
    return [x, y, cornea(x, y, u), sclera]
  })
  const cx = 3.57 + style.gaze * d,
    cy = -0.17,
    r = 1.38 + (opening - 2.5) * 0.32
  const outline = (x: number, sign: number) => {
    const t = ease((x - start) / width)
    const reach = Math.sqrt(Math.max(0, r * r - (x - cx) ** 2))
    return sign < 0 ? Math.max(cy - reach, bottom(t)) : Math.min(cy + reach, top(t))
  }
  // The pupil contracts with a focused expression. A dark limbal ring and
  // a crescent of reflected light keep each iris readable at oblique angles.
  const pupil = 0.492 + 0.105 * (1 - style.resolve)
  const root = blend(ink, color, 0.12),
    bounce = blend(color, 0xfff9ea, 0.63)
  grid(p, d, p.detailed ? 32 : 22, p.detailed ? 22 : 14, (u, v) => {
    const x = cx + (2 * u - 1) * r,
      y = lerp(outline(x, -1), outline(x, 1), v)
    const t = (x - start) / width
    const radius = Math.hypot(x - cx, y - cy) / r
    const theta = Math.atan2(y - cy, x - cx)
    const fiber = 0.12 * Math.sin(21 * theta + radius * 1.9) + 0.06 * Math.sin(38 * theta)
    const light = ease(0.47 - (y - cy) / r + fiber)
    const core = blend(root, color, light)
    const crescent = ease(1 - Math.abs(radius - 0.715) * 6.7) * ease(((cy - y) / r) * 1.8 + 0.04)
    const iris = blend(core, bounce, crescent * (0.77 + fiber))
    const shade = blend(iris, root, ease((radius - 0.815) * 6.8))
    const pigment = blend(shade, ink, ease((pupil - radius) * 14))
    return [x, y, cornea(x, y, t) + 0.043, pigment]
  })
  p.finish('glow', () => {
    for (const [offset, level, size, glint] of [
      [-0.32, 0.23, 0.185, 0xffffff],
      [-0.55, 0.024, 0.065, 0xfff9f2],
      [0.38, -0.49, 0.09, blend(color, 0xffffff, 0.76)],
    ]) {
      if (!p.detailed && size < 0.1) continue
      grid(p, d, 8, 2, (u, v) => {
        const a = 2 * u - 1,
          x = cx + (offset * d + a * size) * r
        const t = (x - start) / width
        const y = cy + r * (level + ((v * 2 - 1) * Math.sqrt(1 - a * a) * 0.83 + 0.26 * a * d) * size)
        const clipped = Math.min(top(t), Math.max(bottom(t), y))
        return [x, clipped, cornea(x, clipped, t) + 0.072, glint]
      })
    }
  })
  // The upper lid travels further than the lower. Both slide over the same
  // spherical cap and meet at the lash line, leaving the gaze fixed underneath.
  for (const lid of both) {
    const bound = lid > 0 ? top : bottom
    const row = (t: number, v: number, closed: boolean, stroke: boolean): V => {
      const x = xAt(t),
        edge = closed ? rest(t) : bound(t)
      const anchor = bound(t) + lid * (lid > 0 ? 0.5 : 0.36)
      const thickness = lid > 0 ? 0.09 + (lash ? 0.38 : 0.28) * t + 0.14 * arc(t) : 0.046 + 0.099 * t
      const y = stroke ? edge + lid * (v - 0.36) * thickness : lerp(edge, anchor, v)
      // Keep the upper arc of the larger iris covered during the blink.
      // Only the last ring of the shut eyelid tucks into the orbital crease.
      const curve = stroke ? 0.231 : lerp(0.18, 0.031, v) + (closed ? 0.136 : 0) * Math.sin(v * Math.PI)
      const z =
        surface(x, y) + curve + (bulge(t, y) + 0.039 * arc(t)) * (stroke ? 1 : 1 - v ** (closed ? 10 : 5))
      return [x, y, z]
    }
    grid(
      p,
      d,
      22,
      6,
      (u, v) => {
        const q = lid > 0 ? v : 1 - v
        const shadow = lid > 0 ? 0.44 - 0.31 * q : 0.27 - 0.22 * q
        const tint = blend(style.skin, lash ? 0x913045 : 0x813628, shadow)
        return [...row(u, q, false, false), tint, row(u, q, true, false)]
      },
      poses,
    )
    grid(
      p,
      d,
      22,
      2,
      (u, v) => {
        const q = lid > 0 ? v : 1 - v
        const liner = lid > 0 ? ink : blend(0x9c4c45, ink, 0.21 + 0.57 * u * u)
        return [...row(u, q, false, true), liner, row(u, q, true, true)]
      },
      poses,
    )
    // The lash roots ride on the moving lid instead of a separate face plane.
    if (lid < 0 && p.detailed) {
      for (const root of [0.18, 0.61, 0.74, 0.83, 0.89]) {
        grid(
          p,
          d,
          4,
          1,
          (u, v) => {
            const x = xAt(root) + (0.1 + 0.16 * root) * u
            const bend = (v - 0.5) * 0.075 * (1 - u) - (0.17 + 0.09 * root) * u
            const curve = (closed: boolean): V => {
              const [, base, z] = row(root, 0.68, closed, true)
              const y = base + bend
              const height = z - surface(xAt(root), base)
              return [x, y, surface(x, y) + height * (1 - 0.49 * u) + 0.014]
            }
            return [...curve(false), blend(0x963f37, ink, root * 0.64), curve(true)]
          },
          poses,
        )
      }
    }
  }
  const flick = (x: number, y: number, down: number, taper: number): Sample => {
    const depth = (0.266 + 0.207 * arc((x - start) / width)) * (1 - 0.76 * taper * taper)
    return [x, y, surface(x, y) + depth, ink, [x, y - down, surface(x, y - down) + depth]]
  }
  if (lash && p.detailed) {
    for (const root of [0.72, 0.8, 0.87, 0.925]) {
      grid(
        p,
        d,
        6,
        1,
        (u, v) => {
          const x = xAt(root) + u * (0.55 + 0.4 * root),
            y = top(root) + 0.053 + (0.42 + 0.26 * root) * u ** 1.68 + 0.243 * v * (1 - u)
          return flick(x, y, top(root) - rest(root) + 0.62 * u, u)
        },
        poses,
      )
    }
  }
  // Lateral flick and the narrow fold above the eye.
  grid(
    p,
    d,
    8,
    1,
    (u, v) => {
      const x = xAt(0.86) + (lash ? 1.49 : 1.09) * u,
        y = top(0.93) - 0.08 + u * (lash ? 0.69 : 0.49) + (v - 0.59) * 0.6 * (1 - u)
      const root = 0.86 + 0.14 * u
      return flick(x, y, top(root) - rest(root) + u * (lash ? 0.8 : 0.52), u)
    },
    poses,
  )
  grid(p, d, 18, 1, (u, v) => {
    const t = 0.12 + 0.85 * u,
      x = xAt(t),
      y = top(t) + 0.38 + 0.14 * arc(t) + v * 0.067 * arc(t)
    return [x, y, surface(x, y) + 0.108 + 0.036 * arc(t), blend(style.skin, 0x69232c, 0.77 * arc(u))]
  })
  if (!p.detailed) return
  grid(p, d, 10, 1, (u, v) => {
    const t = 0.29 + u * 0.58,
      x = xAt(t),
      y = bottom(t) - 0.48 + 0.115 * arc(u) * v
    return [x, y, surface(x, y) + 0.054, blend(style.skin, 0x873536, arc(u) * 0.68)]
  })
}

function cheek(p: Part, d: number) {
  for (const i of [0, 1]) {
    grid(p, d, 18, 4, (t, v) => {
      const x = 4.22 + i * 0.76 + t * (2.72 - 0.34 * i)
      const y = -3.16 - i * 0.56 + 1.76 * t - 0.32 * i * t - 0.93 * t * (1 - t)
      const width = (0.5 - 0.11 * i) * Math.sin(Math.PI * t) ** 0.78
      const py = y + (v - 0.5) * width
      const cyan = v === 1 ? 0x48b3c3 : v === 0 ? 0x129bb3 : 0x26f2f1
      return [x, py, surface(x, py) + 0.072, cyan]
    })
  }
}

// Half of a folded black respirator. Each vertical station follows the face
// from the top piping, through the reinforced front fold, to the jaw seam.
const noseEdge: V[] = [
  [0, -3.27, 10.97],
  [0.57, -3.47, 10.86],
  [2.31, -3.89, 10.22],
  [4.4, -4.09, 9.18],
  [5.85, -3.99, 8.03],
  [6.83, -3.67, 6.52],
  [7.56, -3.27, 4.47],
  [8.02, -2.72, 1.41],
]
const fold: V[] = [
  [0, -5.28, 11.76],
  [0.58, -5.43, 11.55],
  [2.46, -5.74, 10.78],
  [4.6, -5.97, 9.12],
  [5.94, -5.8, 7.86],
  [6.94, -5.45, 6.21],
  [7.69, -4.97, 4.28],
  [8.14, -4.43, 1.42],
]
const jawEdge: V[] = [
  [0, -12.22, 7.36],
  [0.48, -12.14, 7.25],
  [2.44, -10.86, 7.2],
  [4.25, -9.57, 6.86],
  [5.68, -8.38, 6.16],
  [6.75, -7.37, 5.06],
  [7.64, -6.15, 3.8],
  [8.1, -5.03, 1.47],
]

const underJaw: V[] = [
  [0, -11.94, 2.7],
  [0.48, -11.89, 2.64],
  [2.65, -11.51, 2.57],
  [4.49, -10.34, 2],
  [5.98, -9.06, 1.52],
  [7.19, -7.6, 1.22],
  [7.92, -6.21, 0.73],
  [8.15, -5, 0.69],
]
function mask(p: Part, d: number, style: Portrait) {
  const white = style.cover === 'white'
  // The fabrics break on the nose and diagonal folds, so panels on either
  // side of a hard edge deliberately have independent normals.
  function panel(i: number, u: number, t: number): V {
    const layer = (row: V[]) => interpolate(row[i], row[i + 1], u)
    const at =
      t > 0.27
        ? interpolate(layer(fold), layer(jawEdge), (t - 0.27) / 0.73)
        : interpolate(layer(noseEdge), layer(fold), t / 0.27)
    at[2] = Math.max(at[2], surface(at[0], at[1]) + 0.23)
    return at
  }
  const seam = (i: number, u: number, t: number, offset: number): V => {
    const [x, y, z] = panel(i, u, t)
    return [d * x, y, z + offset]
  }
  const rows = [0, 0.072, 0.27, 0.3, 1]
  const panels = white ? [0xb1c5e0, 0xe9f1ff, 0x92a3cd, 0xd8e5f7] : [0x20212e, 0x302d35, 0x15151e, 0x25232f]
  for (let i = 0; i < noseEdge.length - 1; i++) {
    for (let j = 0; j < rows.length - 1; j++) {
      grid(p, d, 4, j === 3 ? 6 : 2, (u, v) => {
        const t = lerp(rows[j], rows[j + 1], 1 - v)
        const tint = blend(
          panels[j],
          white ? 0x7d90b7 : i === 0 ? 0x494451 : 0x16141d,
          i === 0 ? 0.21 : (0.42 * u * i) / 7,
        )
        return [...panel(i, u, t), tint]
      })
    }
    // Turn the upper lip inward and wrap the lower panel under the jaw.
    grid(p, d, 4, 1, (u, v) => {
      const [x, y, z] = panel(i, u, 0)
      return [x * (1 - v * 0.107), y + 0.12 * v, z - 0.74 * v, white ? 0x869abb : 0x141320]
    })
    grid(p, d, 4, 2, (u, v) => {
      const back = interpolate(underJaw[i], underJaw[i + 1], u)
      return [...interpolate(back, panel(i, u, 1), v), white ? 0xa1b4d8 : 0x191722]
    })
    p.stroke(
      0x11101b,
      [0, 0.5, 1].map((u) => [...seam(i, u, 0, 0), 0.083]),
      1,
      0,
      6,
    )
    p.stroke(
      0x514a54,
      [0, 0.5, 1].map((u) => [...seam(i, u, 0.072, 0.012), 0.032]),
      1,
      0,
      5,
    )
    p.stroke(
      0x17141e,
      [0, 0.5, 1].map((u) => [...seam(i, u, 1, 0), 0.082]),
      1,
      0,
      6,
    )
    if (p.detailed && i < 5) {
      for (let k = 0; k < 4; k++) {
        const a = seam(i, k / 4, 0.048, 0.036),
          b = seam(i, (k + 0.53) / 4, 0.048, 0.036)
        p.stroke(
          0x786270,
          [
            [...a, 0.012],
            [...b, 0.012],
          ],
          1,
          0,
          4,
        )
      }
    }
  }
  const sidePanel: V[] = [
    [4.04, -6.21, 9.96],
    [5.71, -4.61, 8.64],
    [6.82, -3.97, 6.93],
    [6.89, -5.67, 6.84],
    [6.17, -6.01, 7.8],
    [5.1, -6.9, 9.13],
  ]
  p.plate(
    white ? 0x8294bf : 0x100f1b,
    sidePanel.map(([x, y, z]) => [x * d, y, z]),
    0.29,
  )
  p.plate(
    white ? 0xd2e6f8 : style.cover === 'red' ? 0xb9182f : 0x34323e,
    sidePanel.map(([x, y, z]) => [
      d * lerp(x, 5.69, 0.075),
      lerp(y, -5.3, 0.075),
      lerp(z, 8.47, 0.075) + 0.067,
    ]),
    0.13,
  )
  p.stroke(
    0x5b5361,
    sidePanel.slice(0, 3).map(([x, y, z]) => [d * x, y, z + 0.075, 0.04]),
    0.78,
    0,
    6,
  )
  p.stroke(0x0f0d18, [
    [d * 0.48, -12.1, 7.29, 0.062],
    [d * 1.75, -10.2, 8.52, 0.067],
    [d * 3.06, -8.09, 9.51, 0.063],
    [d * 4.17, -6.23, 9.9, 0.07],
  ])
  // Double webbing threads the cheek buckle and returns behind the ear.
  for (const t of [0.28, 0.86]) {
    const band: Tip[] = [
      [...seam(4, 0.9, t, 0.12), 0.42],
      [...seam(5, 0.68, t, 0.11), 0.43],
      [...seam(6, 0.63, t, 0.08), 0.44],
      [d * 8.09, -2.66 - 1.54 * t, 0.18, 0.39],
      [d * 8.28, -1.34 - 1.28 * t, -1.61, 0.32],
      [d * 7.61, -0.75 - 1.07 * t, -3.65, 0.31],
    ]
    p.stroke(ink, band, 0.49, 0, 8)
    p.stroke(
      0x484551,
      band.map(([x, y, z]) => [x + 0.19 * d, y + 0.21, z + 0.15, 0.03]),
      1,
      0,
      5,
    )
  }
  const key = (u: number, v: number, raised: number): V => {
    const [x, y, z] = panel(5, u, v)
    return [x + raised * 0.78, y, z + raised * 0.62]
  }
  p.finish('satin', () => {
    grid(p, d, 4, 4, (u, v) => {
      const shine = [0x17141e, 0x45414c, 0x302d39, 0x423d48, 0x17141e]
      return [...key(0.02 + 0.86 * u, 0.93 - 0.94 * v, 0.33), shine[Math.round(4 * u)]]
    })
  })
  for (const u of [0.02, 0.88]) {
    const path: Tip[] = []
    for (const v of [0, 0.27, 0.64, 0.94]) {
      const [x, y, z] = key(u, v, 0.36)
      path.push([d * x, y, z, 0.09])
    }
    p.stroke(0x181521, path)
  }
}

export function portrait(p: Part, style: Portrait, decorate?: () => void) {
  const start = p.positions.length
  const poses: Vertex[] = []
  const ranges: [offset: number, count: number][] = []
  skull(p, style.skin)
  for (const side of both) {
    if (style.ear || style.hoop) ear(p, side, style)
    brow(p, side, style)
    const before = poses.length
    eye(p, side, poses, style)
    if (poses.length > before) ranges.push([poses[before][0] * 3, (poses.length - before) * 3])
    if (!decorate) cheek(p, side)
    if (style.cover) mask(p, side, style)
  }
  if (style.cover)
    p.stroke(
      style.cover === 'white' ? 0xf6fdff : 0x544654,
      [
        [0, -3.27, 11.02, 0.053],
        [0, -5.28, 11.81, 0.07],
        [0, -12.22, 7.42, 0.042],
      ],
      0.75,
    )
  decorate?.()
  // The other models carry their headgear in the original wardrobe units.
  // Scale only newly sculpted vertices, retaining the same local blink rig.
  const sy = decorate ? 1.85 : 1,
    sz = decorate ? 1.96 : 1
  const oy = decorate ? -2 : 0,
    oz = decorate ? 2 : 0
  if (decorate)
    for (let i = start; i < p.positions.length; i += 3) {
      const y = p.positions[i + 1]
      const jaw = (style.jaw ?? 0) * ease((-y - 2.25) / 6.5)
      // Round the lower cheeks underneath the eye rig. This also deforms
      // the attached lip and beard vertices without moving the temples.
      const lower = ease((-y - 2.65) / 9)
      const round = (style.cheeks ?? 0) * lower * lower
      p.positions[i] *= 2.39 * (1 + jaw + 0.45 * round)
      p.positions[i + 1] = oy + sy * (y + 0.69 * round)
      const z = oz + sz * p.positions[i + 2]
      const bridge = style.visor
        ? ease(5.09 + y) * ease(1 - y) * (1.42 * Math.exp(-((p.positions[i] / 4.5) ** 2)))
        : 0
      const recess = style.chinGuard ? ease((-y - 7.2) * 1.36) * 3.7 : 0
      p.positions[i + 2] = z - (bridge + recess) * ease((z - 6) / 9)
    }
  if (!p.detailed || !poses.length) return
  let previous = 0
  return (positions: BufferAttribute, amount: number) => {
    const t = ease(amount)
    if (t === previous) return
    previous = t
    // Each eyelid and its lashes occupy one continuous range in the head.
    // Re-upload only those ranges while blinking, leaving hair and clothing alone.
    positions.clearUpdateRanges()
    for (const [offset, count] of ranges) positions.addUpdateRange(offset, count)
    for (const [index, y, z, dy, dz] of poses) {
      positions.setY(index, oy + sy * (y + t * dy))
      positions.setZ(index, oz + sz * (z + t * dz + 0.065 * t * (1 - t) * dy * dy))
    }
    positions.needsUpdate = true
  }
}

export function swiftFace(p: Part) {
  return portrait(p, {
    skin,
    iris: 0x1cddd9,
    brow: 0x231620,
    angle: 1.12,
    opening: 1.58,
    gaze: -0.13,
    resolve: 1,
    lash: false,
    hoop: 0xbfc4d8,
    cover: 'black',
  })
}
