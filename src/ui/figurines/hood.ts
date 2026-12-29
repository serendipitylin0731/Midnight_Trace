import type { Part } from '../figurePart'
import { blend, locks, loose, type Tip } from '../headpieces'

type V = [x: number, y: number, z: number]
const blue = {
  seam: 0x101438,
  deep: 0x121a54,
  denim: 0x213ba7,
  cobalt: 0x415bd5,
  frost: 0xfaf5ef,
  pearl: 0xc9c9df,
  lining: 0xfaf5ef,
  glint: 0xe9e2e1,
  stripe: 0xfaf5ef,
}
const sides = [-1, 1]

// One side of the pattern in head space, centimetres. First row = open
// brim, last = centre back. Each row runs from the crown to the collar.
// The lower return fold lets the profile kick out and taper in again.
const pattern: V[][] = [
  [
    [0, 11.2, 14.1],
    [4.5, 10.1, 13.3],
    [8.3, 7.45, 11.5],
    [12.1, 5.1, 9.2],
    [15.95, 2.5, 7.6],
    [17.65, -1.7, 7.45],
    [16.6, -5.2, 7.95],
    [12.4, -8.1, 7.6],
    [10.3, -13.3, 7.4],
    [9.35, -19.1, 6.9],
  ],
  [
    [0, 12.7, 10.5],
    [4.7, 11.5, 10.1],
    [8.7, 9.2, 8.6],
    [12.5, 6.6, 6],
    [16.6, 3.5, 4.8],
    [17.95, -1.1, 4.4],
    [16.8, -6.3, 4.6],
    [13.95, -9.4, 4.1],
    [11.5, -14, 4],
    [10.65, -19.8, 3.4],
  ],
  [
    [0, 14.95, 6],
    [4.4, 13.9, 5.6],
    [8.2, 12.1, 4.5],
    [12, 8.65, 2.9],
    [15.55, 4.6, 1.1],
    [16.2, 1.7, 0],
    [15.6, -5.8, -0.3],
    [14.8, -9.2, -0.5],
    [13.45, -14.5, -0.6],
    [12.1, -20.1, -0.4],
  ],
  [
    [0, 16.65, 1.2],
    [4.3, 15.3, 0.65],
    [8.45, 12.25, -0.15],
    [11.55, 7.7, -1.5],
    [13.1, 3.9, -2.8],
    [16.45, 4.5, -4.2],
    [17, -1.8, -5.8],
    [16.1, -8.1, -5.1],
    [15.2, -12.8, -5.4],
    [11.4, -19.5, -4.65],
  ],
  [
    [0, 17.1, -4.5],
    [4.2, 15.8, -4.1],
    [8.8, 12.8, -4.65],
    [10.95, 8.2, -6.1],
    [12.75, 3.65, -7.3],
    [16.85, 5.5, -8.9],
    [17.8, 1.9, -10.35],
    [15.65, -7, -10.7],
    [13.85, -13.15, -10.95],
    [9.3, -19.45, -9.4],
  ],
  [
    [0, 15.5, -9.5],
    [3.65, 14.5, -9.1],
    [7.25, 11.55, -9.7],
    [9.4, 7.55, -10.6],
    [10.9, 3.2, -11.9],
    [13.5, 4.1, -13.4],
    [14.4, 1.1, -15.65],
    [12.9, -6.25, -15.8],
    [10.3, -13.7, -14.9],
    [7, -19, -11.6],
  ],
  [
    [0, 14, -12.5],
    [2.75, 12.55, -13.7],
    [5.2, 10.05, -14.05],
    [6.4, 6.55, -14.9],
    [6.8, 3.05, -15.6],
    [7.7, 3.95, -17.8],
    [8.3, 1.1, -19.8],
    [6.9, -6.7, -19.25],
    [5.5, -14.2, -16.5],
    [3.9, -19.4, -12.65],
  ],
  [
    [0, 12.2, -14.2],
    [0, 10.9, -15.1],
    [0, 8.7, -16.4],
    [0, 5.6, -16.9],
    [0, 2.55, -17.55],
    [0, 3.4, -19.25],
    [0, 0.15, -20.9],
    [0, -7.45, -19.9],
    [0, -14, -17.2],
    [0, -20, -13],
  ],
]

function spline(row: V[], x: number): V {
  const i = Math.min(row.length - 2, Math.floor(x)),
    f = x - i
  const [a, b, c, d] = [row[Math.max(0, i - 1)], row[i], row[i + 1], row[Math.min(row.length - 1, i + 2)]]
  const h = (j: number) =>
    b[j] +
    f *
      0.5 *
      (c[j] - a[j] + f * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + f * (3 * (b[j] - c[j]) + d[j] - a[j])))
  return [h(0), h(1), h(2)]
}

// s goes over the ear, u goes back towards the nape. Angle the peak
// slightly off centre, keeping both sides coincident on the crown seam.
function surface(side: number, s: number, u: number, inside = false): V {
  const [x, y, z] = spline(
    pattern.map((row) => spline(row, s)),
    u,
  )
  const bias = Math.max(0, 1 - s * 0.13)
  const slant = Math.sin((u - 2.5) * 0.72) * 0.87 * bias
  const q = inside ? 0.974 : 1
  return [q * side * x + slant, q * y + 0.036 * side * x, q * z]
}

function skin(p: Part, side: number, palette = blue) {
  const { seam, deep, denim, cobalt, frost, pearl, lining, glint, stripe } = palette
  // Duplicate the edge of a contrasting panel to keep the colour split crisp.
  const n = p.detailed ? 36 : 18
  const width = (s: number) => 0.265 + 0.25 * Math.exp(-s * s * 0.35)
  type Cut = (s: number) => number
  type Tint = (s: number, u: number) => number
  const join = (start: number, offset: number, flip: boolean) => {
    const a = start,
      b = a + 1,
      c = a + offset,
      d = c + 1
    if (flip) p.faces.push(a, c, b, c, d, b)
    else p.faces.push(a, b, c, c, b, d)
  }
  const patch = (from: Cut, to: Cut, steps: number, color: Tint, inside = false, left = 0, right = 9) => {
    const count = p.detailed ? steps : Math.ceil(steps * 0.43)
    for (let j = 0; j <= count; j++) {
      const start = p.positions.length / 3
      for (let i = (left * n) / 9; i <= (right * n) / 9; i++) {
        const s = (9 * i) / n
        const u = from(s) + ((to(s) - from(s)) * j) / count
        p.point(...surface(side, s, u, inside), color(s, u))
        const cols = ((right - left) * n) / 9 + 1
        if (i > (left * n) / 9 && j) join(start - cols - 1 + i - (left * n) / 9, cols, inside !== side < 0)
      }
    }
  }
  const welt = (s: number) => 1.04 + 0.38 * s
  const panel = (s: number) => welt(s) + 0.72 + 0.43 * Math.cos(s * 1.52)
  const back = (s: number) => 3.85 + Math.min(2.4, s * 0.35)
  const sheen = (s: number) => 0.53 + 0.46 * Math.cos(1.43 * s - 0.38)
  p.finish('satin', () => {
    patch(
      () => 0,
      width,
      2,
      (s) => blend(frost, pearl, 0.15 + 0.63 * (1 - sheen(s))),
    )
    patch(width, welt, 4, (s, u) => blend(deep, denim, 0.48 + 0.32 * Math.sin(u * 3) * sheen(s)))
    // Split the racing stripe at both piping lines, sharing the actual
    // fabric surface rather than floating a decal above the crown.
    const start = side > 0 ? 1 : 0.5
    patch(welt, panel, 5, (s) => blend(stripe, denim, 0.17 * (1 - sheen(s))), false, 0, start)
    patch(welt, panel, 5, (s) => blend(denim, cobalt, 0.63 * sheen(s)), false, start, 9)
    patch(panel, back, 8, (s) => blend(stripe, denim, 0.17 * (1 - sheen(s))), false, 0, start)
    patch(
      panel,
      back,
      8,
      (s, u) => blend(seam, deep, 0.45 + 0.35 * Math.cos(s * 3 + u * 0.4)),
      false,
      start,
      9,
    )
    patch(
      back,
      () => 7,
      8,
      (s, u) => blend(denim, cobalt, 0.21 + 0.21 * Math.cos(s * 3.2 - u)),
    )
  })
  patch(
    () => 0,
    () => 7,
    17,
    (s, u) => blend(lining, seam, Math.min(0.94, 0.13 * u + 0.11 * Math.abs(Math.sin(s * 1.67)))),
    true,
  )
  // Close the cut edge so that the white lining reads as folded cloth
  // from the front as well as at either side of the collar.
  for (const bottom of [false, true]) {
    const base = p.positions.length / 3
    for (const inside of [false, true])
      for (let i = 0; i <= n; i++) {
        p.point(
          ...surface(side, bottom ? 9 : (9 * i) / n, bottom ? (7 * i) / n : 0, inside),
          bottom ? deep : frost,
        )
        if (i && inside) join(base + i - 1, n + 1, side > 0)
      }
  }
  type Track = (t: number) => [s: number, u: number]
  const cord = (color: number, r: number, at: Track, length = 18) => {
    const points: Tip[] = []
    for (let i = 0; i <= length; i++) points.push([...surface(side, ...at(i / length)), r])
    p.stroke(color, points, 1, 0, 5)
  }
  cord(glint, 0.12, (t) => [9 * t, 0], n)
  cord(seam, 0.088, (t) => [9 * t, width(9 * t)], n)
  cord(seam, 0.085, (t) => [9 * t, welt(9 * t)], n)
  cord(seam, 0.115, (t) => [9 * t, panel(9 * t)])
  cord(cobalt, 0.064, (t) => [9 * t, back(9 * t)])
  if (!p.detailed) return
  const band = side > 0 ? 1 : 0.5
  cord(seam, 0.074, (t) => [band, welt(band) + (back(band) - welt(band)) * t])
  cord(denim, 0.13, (t) => [band + 2.5 * t, back(band) * (1 - t) + welt(3.5) * t])
  cord(denim, 0.16, (t) => [4.7 + 0.14 * Math.sin(5 * t), 2.9 + 4.1 * t])
  cord(cobalt, 0.085, (t) => [4.64 + 0.14 * Math.sin(5 * t), 2.9 + 4.1 * t])
  for (let i = 0; i < 47; i++) {
    const a = (i * 9) / 47,
      b = ((i + 0.64) * 9) / 47
    const start = surface(side, a, width(a) + 0.155)
    const end = surface(side, b, width(b) + 0.155)
    p.stroke(
      0xe8bc87,
      [
        [...start, 0.05],
        [...end, 0.05],
      ],
      1,
      0,
      4,
    )
  }
}

// The short nape stays tucked under the lining. Broad locks turn out in
// the wind on the left, leaving two separate openings for the eyes.
function hair(p: Part) {
  const ebony = 0x191421
  // The fringe is drawn in centimetres. A longer ramp keeps it clear of
  // the brow and the hood, while the locks outside the brim catch the wind.
  const fringe = (base: number, shine: number): ReturnType<typeof locks> => {
    const hair = locks(p, base, shine)
    const left = loose(p, hair, -4.8, -22, 'x')
    const right = loose(p, hair, 7, 19, 'x')
    const brow = loose(p, hair, 4, -12)
    const nape = loose(p, hair, -2, -17)
    return (path, thin, normal) => {
      const [x, , z] = path.at(-1)!
      const draw = z < 2 ? nape : x < -8 ? left : x > 9 ? right : brow
      draw(path, thin, normal)
    }
  }
  const draw = fringe(ebony, 0x544b65)
  const near = fringe(0x211d2d, 0x705e72)
  const streak = fringe(0x006697, 0x69dcff)
  p.oval(0x110f1f, [0, 4.85, -0.65], [9.37, 8.7, 10.53])
  p.oval(0x130f20, [0, -0.65, -4], [8.98, 8.8, 7.94])
  for (const d of sides) {
    draw([
      [6 * d, 5, -0.5, 2.6],
      [8.75 * d, 0.3, -1, 2],
      [9.3 * d, -3, -1, 0.95],
      [11.35 * d, -4.85, -1, 0.02],
    ])
    draw([
      [7 * d, 2, -1.9, 2],
      [8.65 * d, -2, -1.35, 1.7],
      [9 * d, -5.9, -1.55, 0.65],
      [10.55 * d, -7, -1, 0.015],
    ])
    draw([
      [7 * d, 1, -3, 1.5],
      [8 * d, -4.1, -1.25, 1.45],
      [7.85 * d, -7.85, -0.65, 0.6],
      [8.1 * d, -9.4, 0.28, 0.01],
    ])
    draw([
      [4 * d, 9, 3, 2.15],
      [7.8 * d, 4.4, 4.7, 2.5],
      [8.25 * d, 0.1, 4.35, 1.35],
      [7.1 * d, -2.95, 5.75, 0.05],
    ])
    draw(
      [
        [3.7 * d, 9, 6, 1.9],
        [6.75 * d, 4.2, 7, 1.6],
        [7.05 * d, 0.2, 7.12, 0.99],
        [5.83 * d, -1.65, 8.06, 0.01],
      ],
      0.65,
    )
    near([
      [4.7 * d, 8.8, 4, 1.3],
      [7.6 * d, 4.3, 5.25, 2.05],
      [9.6 * d, 2.2, 4.35, 1.26],
      [11.7 * d, 0.8, 3.55, 0.01],
    ])
  }
  // Parting just to the right of the nose.
  draw(
    [
      [3, 10.35, 4.5, 2],
      [2.7, 7.2, 8.35, 2.3],
      [2.08, 4.4, 10, 1.2],
      [1.45, 1.1, 10.7, 0.02],
    ],
    0.55,
  )
  near(
    [
      [3.6, 9.3, 5.4, 1.85],
      [4.7, 6.24, 8.55, 1.62],
      [6.2, 3.85, 8.04, 1.1],
      [8.35, 2.4, 6.95, 0.32],
      [10.2, 2.24, 5.5, 0.01],
    ],
    0.59,
  )
  draw(
    [
      [3.4, 9.9, 6.75, 1.4],
      [3.7, 6.5, 9.33, 1.25],
      [5.28, 3.75, 9.32, 0.68],
      [5.81, 1.3, 8.52, 0.015],
    ],
    0.5,
  )
  draw(
    [
      [-2.6, 10.1, 4.85, 2.25],
      [-4.45, 6.55, 8.05, 2.3],
      [-6.1, 3.47, 8.72, 1.38],
      [-7.9, 1.35, 8.71, 0.12],
    ],
    0.58,
  )
  draw(
    [
      [-3.2, 8.9, 6, 1.65],
      [-3.6, 5.25, 9.5, 1.8],
      [-3.02, 3.12, 10.3, 0.79],
      [-1.64, 1.11, 10.92, 0.01],
    ],
    0.57,
  )
  near(
    [
      [1.3, 10.86, 5.02, 2.2],
      [1.62, 7.75, 9, 2.8],
      [0.62, 4.4, 10.65, 2.12],
      [-0.51, 1.5, 11.2, 1.01],
      [-1.97, -0.95, 11.36, 0.01],
    ],
    0.47,
  )
  draw(
    [
      [-1, 9.8, 8, 1.5],
      [-2.12, 5.52, 10.46, 1.75],
      [-1.4, 2.73, 11.14, 1.15],
      [0.05, 0.52, 11.71, 0.57],
      [1.83, -0.85, 11.9, 0.02],
    ],
    0.52,
  )

  // Fan out under the raised edge of the visor.
  draw([
    [-4, 7.75, 4.2, 2.3],
    [-7.7, 3.34, 6.73, 2.23],
    [-9.5, 0.65, 6.44, 1.45],
    [-10.32, -2.36, 6.96, 0.6],
    [-9.24, -4.53, 7.1, 0.012],
  ])
  draw([
    [-4.35, 6.3, 6.8, 1.67],
    [-7.5, 2.62, 8.25, 1.3],
    [-8.2, -0.48, 8.12, 0.94],
    [-7.74, -2.77, 7.67, 0.42],
    [-6.8, -3.74, 7.4, 0.01],
  ])
  near(
    [
      [-2.3, 8, 8, 1.37],
      [-5.7, 4.24, 9.94, 1.55],
      [-8.2, 2.11, 10.06, 1.24],
      [-11.27, 0.85, 10.17, 0.67],
      [-13.5, 1.55, 10.5, 0.01],
    ],
    0.62,
  )
  near(
    [
      [-1.6, 8.47, 8.2, 1.95],
      [-5.25, 6.49, 10.3, 1.65],
      [-8.49, 4.32, 10.96, 1.38],
      [-11.5, 3.72, 10.9, 0.72],
      [-13.98, 4.3, 11.3, 0.35],
      [-15.42, 5.83, 11.5, 0.01],
    ],
    0.53,
  )
  draw(
    [
      [-0.12, 10.25, 6.47, 1.48],
      [-3.58, 8, 9.8, 1.84],
      [-6.8, 6.56, 11.2, 1.36],
      [-10, 6.32, 11.7, 0.77],
      [-12, 7.3, 12, 0.31],
      [-12.5, 9.11, 12.1, 0.01],
    ],
    0.52,
  )
  draw(
    [
      [0.9, 10, 7.32, 1.5],
      [-0.58, 7.8, 10.91, 1.94],
      [-3.86, 5.18, 11.34, 1.49],
      [-6.87, 4.01, 11.87, 0.8],
      [-9.45, 4.36, 12, 0.01],
    ],
    0.51,
  )
  streak(
    [
      [-2.5, 6.07, 10.58, 0.55],
      [-4.55, 4.55, 11.25, 0.52],
      [-5.84, 2.58, 11.24, 0.47],
      [-7.65, 0.38, 10.72, 0.014],
    ],
    0.66,
  )
  streak(
    [
      [-0.9, 7.7, 10.5, 0.55],
      [-2.72, 5.9, 11.96, 0.66],
      [-4.72, 4.76, 12.2, 0.62],
      [-7.25, 4.23, 12.43, 0.31],
      [-9.29, 4.63, 12.42, 0.012],
    ],
    0.6,
  )
  near(
    [
      [-0.75, 10.7, 7.45, 1.38],
      [-2.13, 8.16, 10.85, 1.15],
      [-2.01, 6.15, 12.3, 0.91],
      [-0.38, 4.88, 12.8, 0.62],
      [1.51, 4.84, 12.82, 0.39],
      [3.02, 5.74, 12.7, 0.02],
    ],
    0.51,
  )
  if (!p.detailed) return
  // Split the outer silhouette into the dark lower locks, a cyan strand
  // with a fleck of reflected light, and a single loose strand at the tip.
  const rim = fringe(0x0e5a89, 0x9cfaff)
  rim(
    [
      [-2.12, 6.64, 11.75, 0.12],
      [-3.54, 5.54, 12.43, 0.15],
      [-5.21, 4.86, 12.74, 0.085],
      [-6.73, 4.47, 12.66, 0.012],
    ],
    0.43,
  )
  near(
    [
      [-5.62, 4.23, 9.86, 0.22],
      [-8.57, 2.12, 10.75, 0.26],
      [-11.76, 1.16, 10.6, 0.14],
      [-13.54, 1.65, 10.68, 0.01],
    ],
    0.46,
  )
  near(
    [
      [-7.88, 5.19, 10.73, 0.21],
      [-11.38, 4.31, 11.56, 0.22],
      [-14.58, 5.34, 11.61, 0.15],
      [-15.78, 7.39, 11.76, 0.014],
    ],
    0.48,
  )
  draw(
    [
      [-4.4, 7.7, 9, 0.44],
      [-6.5, 6.73, 11.3, 0.48],
      [-9.47, 6.86, 12.32, 0.34],
      [-11.08, 8.4, 12.35, 0.17],
      [-10.72, 9.9, 12.23, 0.008],
    ],
    0.61,
  )
  draw([
    [-6.2, 4.2, 10.68, 0.4],
    [-8.8, 3.24, 11.24, 0.4],
    [-11.65, 3, 11, 0.21],
    [-13.25, 3.35, 11.08, 0.01],
  ])
  near(
    [
      [2.7, 8.55, 8.28, 0.81],
      [3.03, 6.95, 10.35, 0.76],
      [2.34, 3.96, 11.3, 0.49],
      [0.51, 0.45, 11.82, 0.01],
    ],
    0.48,
  )
  draw([
    [-5.05, 4.3, 9.6, 0.54],
    [-6.38, 1.5, 10.3, 0.39],
    [-6.74, -0.5, 9.96, 0.24],
    [-6.31, -2.48, 9.26, 0.01],
  ])
  near(
    [
      [6.4, 5.8, 5.78, 1.04],
      [8.15, 4, 7.23, 0.61],
      [9.92, 3.19, 6.5, 0.28],
      [11.01, 3.02, 5.89, 0.02],
    ],
    0.56,
  )
}
export function swiftHood(p: Part) {
  hair(p)
  for (const d of sides) skin(p, d)
}

// Cut the same technical shell for the compact cat hood and the jade courier.
// Scale the cloth after stitching, since the other heads use an older unit.
export function hoodShell(p: Part, coat: number, band: number, snow: boolean, cat: boolean, fur = false) {
  const seam = 0x110e23
  const deep = blend(coat, seam, snow ? 0.44 : 0.54)
  const sky = blend(coat, band, 0.3)
  const palette = {
    seam: snow ? 0x60779a : seam,
    deep,
    denim: coat,
    cobalt: snow ? 0xfaffff : sky,
    frost: band,
    pearl: blend(band, deep, 0.34),
    lining: snow ? 0x527183 : deep,
    glint: blend(band, 0xffffff, 0.25),
    stripe: cat ? blend(coat, deep, 0.53) : sky,
  }
  const from = p.positions.length
  for (const d of sides) {
    skin(p, d, palette)
    if (snow)
      for (const [s, u] of [
        [2, 0.93],
        [1.1, 1.3],
        [3.4, 1.74],
        [3.8, 1.15],
        [5.1, 1.1],
        [6, 1.95],
        [2, 3.6],
        [3.4, 5],
        [6.3, 4.6],
        [6.4, 5.1],
        [8.1, 5.9],
        [4.1, 2.43],
      ]) {
        const [x, y, z] = surface(d, s, u)
        p.oval(0x3a4a64, [x, y, z], [1.15, 1.25, 0.98])
        p.oval(sky, [x + d * 0.21, y + 0.15, z + 0.2], [1, 0.91, 0.82])
      }
  }
  for (let i = from; i < p.positions.length; i += 3) {
    const x = p.positions[i],
      y = p.positions[i + 1],
      z = p.positions[i + 2]
    p.positions[i] = x * (fur ? 2.17 : cat ? 1.89 : 2.15)
    p.positions[i + 1] = fur ? y * 2.07 + 2 : y * (cat ? 1.88 : 1.98) - 1 - (cat && z > 0 ? z * 0.13 : 0)
    p.positions[i + 2] = fur ? z * 1.86 - 4 : z * (cat ? 1.95 : 2.1) + (cat ? 2 : 0)
  }
}

export function winterRuff(p: Part) {
  hoodShell(p, 0x95adc9, 0xe2ebf7, false, false, true)
  const tuft = locks(p, 0xc9ccdf, 0xffffff, true)
  for (const d of sides) {
    const count = p.detailed ? 18 : 10
    for (let i = 0; i <= count; i++) {
      const s = (8.3 * i) / count
      const [x, y, z] = surface(d, s, 0)
      const q = Math.sin(i * 3.25),
        v = Math.cos(i * 1.32)
      const dx = x * 2.17,
        dy = y * 2.07 + 2,
        dz = z * 1.86 - 4
      const angle = s * 0.37
      const a = Math.sin(angle) * d,
        b = Math.cos(angle)
      const r = p.detailed ? 3.8 : 5.4
      tuft(
        [
          [dx - a * 3, dy - b * 3, dz - 3, r],
          [dx, dy, dz, r + 0.5],
          [dx + a * 2, dy + b * 4, dz + 1, r + 0.33],
          [dx + a * 4 + d, dy + b * 5 + v, dz + 2 + q, r * 0.64],
          [dx + a * (6 + v) + d * 4, dy + b * (6 + q) + v * 3, dz + q * 3, 0.04],
        ],
        0.87,
      )
      if (p.detailed)
        loose(
          p,
          tuft,
          dx + d * 2.5,
          dx + d * 17,
          'x',
        )(
          [
            [dx, dy, dz - 1, 2.63],
            [dx - d, dy + 2, dz + 4, 2.53],
            [dx + a * 3, dy + b * 5, dz + 4, 1.64],
            [dx + a * 6 - d, dy + b * (7 + v) + q, dz + 3, 0.05],
          ],
          0.68,
        )
    }
  }
}
