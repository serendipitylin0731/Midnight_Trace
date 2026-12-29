import { Vector3 } from 'three'
import type { Part } from './figurePart'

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
export function locks(p: Part, base: number, shine: number, smooth = false) {
  const shadow = blend(base, ink, smooth ? 0.54 : 0.41)
  const mid = blend(base, shine, 0.34)
  const glint = blend(base, shine, smooth ? 0.94 : 0.76)
  const color = p.detailed
    ? smooth
      ? [shadow, base, glint, mid, base, shadow, shadow, base, mid, shadow]
      : [shadow, base, mid, glint, mid, base, shadow, shadow, base, shadow]
    : [shadow, mid, glint, base, shadow, shadow]
  // Gather the existing vertices around the ridge. The narrow light band
  // follows a curl even when the figure is viewed from above.
  const ridge = [0, 50, 73, 93, 134, 180, 216, 252, 288, 324]
  const arc = color.map((_, i) => {
    const angle = smooth && p.detailed ? (ridge[i] * Math.PI) / 180 : (i * Math.PI * 2) / color.length
    return [Math.cos(angle), Math.sin(angle)]
  })
  const sheen = blend(glint, ice, 0.24)
  const dark = blend(glint, base, 0.45)
  return (path: Tip[], thin = 0.72, outside: V = [0, 0, 1]) => {
    const knots: Tip[] = [path[0]]
    if (smooth) {
      // Cubic B-spline with a clamped end: the thick and thin ribbons
      // share a tangent at the tie and sweep all the way to a fine tip.
      const control = [path[0], ...path, path.at(-1)!]
      for (let j = 1; j < control.length - 2; j++) {
        const a = control[j - 1],
          b = control[j],
          c = control[j + 1],
          d = control[j + 2]
        const steps = p.detailed ? (Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) > 8 ? 4 : 3) : 1
        for (let i = 0; i < steps; i++) {
          const t = i / steps
          const point = b.map(
            (v, k) =>
              (a[k] +
                4 * v +
                c[k] +
                t *
                  (3 * (c[k] - a[k]) +
                    t * (3 * (a[k] - 2 * v + c[k]) + t * (3 * (v - c[k]) + d[k] - a[k])))) /
              6,
          ) as Tip
          knots.push(point)
        }
      }
    } else {
      for (let j = 1; j < path.length - 1; j++) {
        const point = path[j]
        if (!p.detailed) {
          knots.push(point)
          continue
        }
        for (const next of [path[j - 1], path[j + 1]])
          knots.push(point.map((v, k) => v * 0.8 + next[k] * 0.2) as Tip)
      }
    }
    knots.push(path[path.length - 1])
    const first = p.positions.length / 3
    const tangent = new Vector3(),
      across = new Vector3(),
      normal = new Vector3(...outside)
    const count = color.length
    const peak = Math.round(knots.length * (0.42 + 0.075 * Math.sin(path[0][0] * 0.4 + path[0][2])))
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
      const t = i / (knots.length - 1)
      const bright = p.detailed && Math.abs(i - peak) <= 1
      for (let j = 0; j < count; j++) {
        const [cos, sin] = arc[j]
        const w = r * cos,
          h = r * thin * sin * (j === 2 ? 1.14 : 1)
        let tint = color[j]
        if (i === 0) tint = shadow
        else if (smooth && t > 0.7) tint = blend(tint, shadow, (t - 0.7) * 2.5)
        else if (p.detailed && smooth && j === 2) tint = i === peak ? sheen : bright ? glint : dark
        else if (i === peak && j === 3) tint = shine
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

// Keep a strand's base colour, raised ridge and highlights on the same
// weight ramp. A ramp can extend past the actual tip to limit its motion
// near a visor or a cheek, without introducing a separate animated mesh.
type Strand = ReturnType<typeof locks>
export function loose(p: Part, draw: Strand, root: number, tip: number, axis: 'x' | 'y' | 'z' = 'y'): Strand {
  return (path, thin, normal) => p.flow('hair', root, tip, () => draw(path, thin, normal), axis)
}

// Character dimensions below are in the original head sculpt's local space.
// Keep the parting, direction and silhouette independent from costume colour.
export type Hair = 'crest' | 'pony' | 'curl' | 'swept' | 'long' | 'bob' | 'crop' | 'buns' | 'braid' | 'bare'
const sides = [-1, 1]

export function sculptHair(
  p: Part,
  role: string,
  style: Hair,
  base: number,
  shine: number,
  tint: number,
  variant?: string,
) {
  if (role === 'sonar') {
    const silver = loose(p, locks(p, 0xb2acaa, 0xfff7ea, true), -6, -29)
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.262,
        x = Math.sin(a),
        z = -Math.cos(a)
      const edge = Math.abs(x) * 10
      silver(
        [
          [16 * x, 4 + edge, 16 * z, 3.5],
          [20.6 * x, edge, 20.5 * z, 4.6],
          [21.4 * x, edge - 5, 22 * z - 3, 4.5],
          [20 * x, -4, 21.5 * z - 5, 3.8],
          [16 * x, -11 + edge * 0.35, 18 * z - 8, 2],
          [12 * x, -15 + edge * 0.35, 16 * z - 8, 0.04],
        ],
        0.48,
        [x, 0.13, z],
      )
    }
  }
  if (style === 'bare') return
  const is = (...names: string[]) => names.includes(role)
  const hood = is('scout', 'rime') || (role === 'swift' && variant !== 'sunrise')
  const hat = is(
    'radar',
    'skater',
    'bridge',
    'compass',
    'dealer',
    'vanguard',
    'ferry',
    'engineer',
    'outpost',
    'helm',
    'flame',
    'lens',
  )
  const goggles =
    is(
      'scout',
      'hound',
      'infra',
      'falcon',
      'rime',
      'sleeper',
      'moon',
      'lark',
      'doctor',
      'ace',
      'copper',
      'guide',
      'pilot',
    ) || variant === 'sunrise'
  const tie = style === 'pony' || role === 'swallow'
  const long = style === 'long'
  const bob = style === 'bob' || is('compass', 'lamp', 'moon', 'bridge', 'radar', 'vanguard')
  const curl = style === 'curl' || style === 'buns'
  const wave = is(
    'kite',
    'heart',
    'crane',
    'falcon',
    'lamp',
    'mint',
    'vanguard',
    'moon',
    'medic',
    'ace',
    'doctor',
    'lark',
    'bandage',
    'helm',
    'rime',
  )
  const windswept = long || is('moon', 'lamp', 'vanguard', 'mint', 'crane', 'bridge', 'radar', 'tide')
  const wind = is(
    'ferry',
    'clock',
    'crane',
    'heart',
    'lens',
    'vanguard',
    'bridge',
    'lamp',
    'moon',
    'radar',
    'guide',
    'tide',
    'lark',
    'dispatch',
    'hound',
    'infra',
    'pilot',
  )
    ? -1
    : 1
  const dir = is(
    'mint',
    'ink',
    'doctor',
    'clock',
    'lynx',
    'nova',
    'guide',
    'moon',
    'pilot',
    'amber',
    'comet',
    'ace',
    'lucky',
    'sonar',
    'lens',
    'heart',
    'swift',
    'vanguard',
    'medic',
    'scout',
    'lamp',
    'swallow',
  )
    ? -1
    : 1
  const short = is('ram', 'copper', 'pilot', 'clock', 'sleeper', 'bandage', 'guide', 'skater')
  const root = blend(base, ink, 0.28)
  const draw = locks(p, base, shine, true)
  const under = locks(p, root, blend(base, shine, 0.47), true)
  const highlight = locks(p, blend(base, shine, 0.26), shine, true)

  if (hood) {
    p.oval(root, [0, 4, -1], [22.2, 19.6, 21])
  } else {
    // Underlay lies entirely below the crown and ends above the nape tips.
    p.oval(root, [0, short ? 5 : 2, -4], [21.5, short ? 17 : 18.4, 20.8])
    p.oval(base, [0, 11, -1], [21.5, hat ? 10 : 13.8, 20.5])
  }
  // Each section follows the skull before leaving it at a different height.
  // Longer hair bends around the shoulders and lifts on the leeward side.
  if (!hood) {
    const total = p.detailed ? 14 : 9
    const low = hat ? 7 : 16
    for (let i = 0; i <= total; i++) {
      const a = (i / total - 0.5) * (short ? 3.15 : 3.82)
      const x = Math.sin(a),
        z = -Math.cos(a),
        k = Math.cos(i * 2.43)
      const bend = (Math.sin(i * 1.43) + k) * 1.9
      const reach = (long ? 41 : bob ? 24 : short ? 13 : 17) + (long || bob ? 6 : 2.7) * k
      const fan = windswept ? (long ? 25 : 15) * (1 + x * wind * 0.31) : short ? 1.1 : 5
      const back = long ? 18 : bob ? 7 : 1.5
      const span = p.detailed ? 4.95 + 0.95 * k : 6.2
      const profile: Tip[] = [
        [x * 17, low, z * 16 - 3, span],
        [x * 22.7 - wind * 1.7, hat ? 2 : 9 + k, z * 22 - 3, span + 0.8],
        [x * 22 + wind * 1.2, -1 + k, z * 23.5 - 3, span],
        [x * 20 + fan * 0.48 * wind + bend, -reach * 0.48, z * 21 - 3 - back * 0.42, span - 0.4],
        [x * 17.6 + fan * 0.75 * wind - bend, -reach * 0.84, z * 17 - 3 - back, span * 0.65],
        [x * 16 + fan * wind, -reach, z * 16 - 3 - back * 1.15, 1.45],
        [x * 16 + (fan + 4) * wind + bend, -reach + (wave ? 6 : 1) + k * 4, z * 14 - 4 - back * 1.2, 0.035],
      ]
      if (!hat) profile.unshift([wind * 5, 21, 0, 3], [x * 10 + wind * 4, 25 + k, z * 10 - 2, span - 0.25])
      if (short) {
        profile.splice(
          -4,
          4,
          [x * 22 + wind * 2, -2 + k, z * 23 - 3, span * 0.85],
          [x * 19 + wind * 4, -8 + k, z * 21 - 3, span * 0.63],
          [x * 15 + wind * 6, -reach, z * 18 - 2, 0.04],
        )
      } else if (wave || windswept || tie) {
        const m = profile.length
        const curl = Math.cos(i * 3.15 + 0.7) * 5.5,
          drift = wind * (long ? 12 : bob ? 8 : 4)
        profile[m - 4][0] += k * 4
        profile[m - 3][0] += curl
        profile[m - 3][1] += k * 4
        profile[m - 3][2] -= Math.sin(i * 1.23) * 6
        profile[m - 2][0] += drift
        profile[m - 2][1] -= curl
        profile[m - 2][2] += k * 6
        profile[m - 1][0] += drift + Math.cos(i * 2) * 7
        profile[m - 1][1] -= curl * 1.45
        profile[m - 1][2] += k * 9
      }
      const normal: V = [x, 0.16, z]
      const lock = i % 3 === 0 ? under : draw
      // The nape is held under the cap. Longer cuts billow past the collar.
      const rootY = short ? -5 : hat ? -3 : 0
      const tipY = short ? -24 : long ? -40 : bob ? -29 : -27
      loose(p, lock, rootY, tipY)(profile, short ? 0.45 : 0.68, normal)
      if (p.detailed && windswept && i % 2 === 0) {
        const edge = profile.slice(-5).map(([a, b, c, r], j) => {
          const fall = j / 4
          const spread = fall * (3 + 2 * k)
          return [
            a + x * 2.4 + wind * spread,
            b + fall * (4 + 4 * k),
            c + z * (1.8 + fall * 1.2),
            r * 0.31,
          ] as Tip
        })
        loose(p, highlight, rootY, tipY)(edge, 0.52, normal)
      }
    }
  }
  // Crown sections spread across the parting. Keep the raised sides off the
  // centre of the face, leaving a clear brow for monocles and optical gear.
  if (!hat && !hood && !is('guide', 'clock', 'pilot', 'ram', 'copper', 'sleeper')) {
    for (const d of sides) {
      const count = p.detailed ? 6 : 4
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1),
          z = 14 - u * 27
        const rise = Math.sin(i * 3.74 + 0.4 * d) * 1.8
        const loft =
          (style === 'crest' ? 6 : curl ? 4 : role === 'heart' ? -3 : 0) + rise + (d === dir ? 2 : 0)
        const r = 5.4 + Math.cos(i * 2.1) * 0.64
        const shape: Tip[] = [
          [-dir * 4, 18, z * 0.6, r],
          [d * 4 - dir * 3, 24 + loft, z * 0.8, r + 1.3],
          [d * 12, 23.4 + loft, z, r + 1],
          [d * 19, 16.3 + loft, z - 1.7, r],
          [d * 21.9, 9 + loft, z - 2.3, r * 0.69],
          [d * (wave ? 28 : 23), 7 + loft, z - 6, 1.75],
          [d * (wave ? 31 : 22), 9 + loft + rise, z - 10, 0.045],
        ]
        const lift = Math.sin(i * 1.77 + d) * 4
        shape[1][1] += 2.9
        shape[2][1] += 1.1
        shape[3][0] += d * 1.6
        shape[5][1] += lift
        shape[6][1] += lift * 1.76
        if (role === 'heart' && d > 0) continue
        loose(p, draw, 18 * d, 43 * d, 'x')(shape, 0.62, [0, 1, 0.25])
        if (p.detailed && wave && i % 2 === 0) {
          const fine = shape.map(
            ([a, b, c, r], k) =>
              [a + d * (k + 1) * 0.96, b + 3.1 + Math.sin(k * 1.54) * 2, c + 1.43, r * 0.28] as Tip,
          )
          loose(p, highlight, 18 * d, 43 * d, 'x')(fine, 0.53, [0, 1, 0.25])
        }
      }
    }
  }

  // A lock at either temple breaks the silhouette at the ear, in front of
  // the hair behind it. The bands for headsets sit between these layers.
  for (const d of sides) {
    const fan = (long || bob) && d === wind ? 6 : 0
    const end =
      (short ? -5 : is('lucky', 'dispatch', 'swallow', 'comet') ? -10 : long || bob ? -19 : -11) +
      (d === dir ? 1 : -1.8)
    const path: Tip[] = [
      [d * 12, hat ? 9 : 16, 12, 4.3],
      [d * 18, hat ? 5 : 10, 13, 4.5],
      [d * 20, 1, 12.4, 3.7],
      [d * 18.9, end * 0.63, 14.4, 2.45],
      [d * (16 + fan), end, 13, 0.06],
    ]
    const temple = loose(p, draw, 1, hood ? -31 : short ? -20 : -28)
    temple(path, 0.61)
    if (role === 'skater') {
      const flick = loose(p, draw, d * 21, d * 36, 'x')
      flick(
        [
          [d * 7, 5, 13, 2.4],
          [d * 11, 5, 21, 3.21],
          [d * 19, 4, 17, 2.82],
          [d * 23, 8, 11, 1.58],
          [d * 26, 7, 7, 0.04],
        ],
        0.58,
      )
      flick(
        [
          [d * 19, 6, 4, 3.1],
          [d * 21, 4, -6, 3.23],
          [d * 25, 1, -12, 2.64],
          [d * 30, 5, -15, 1.44],
          [d * 29, 8, -14, 0.04],
        ],
        0.6,
      )
    }
    if (p.detailed && !short) {
      loose(
        p,
        highlight,
        1,
        hood ? -31 : -24,
      )(
        [
          [d * 16, 8, 12, 1.6],
          [d * 19.1, 3, 15, 1.6],
          [d * 18, -3, 16.75, 1.3],
          [d * 15.6, end * 0.63, 17.1, 0.05],
        ],
        0.52,
      )
      if (wave || curl)
        temple(
          [
            [d * 18.4, 6, 9, 2.1],
            [d * 22, 1, 9.7, 2.4],
            [d * 25, end * 0.57, 8.9, 2.05],
            [d * 23, end - 2, 7.72, 0.94],
            [d * 19, end - 3.7, 8.4, 0.03],
          ],
          0.62,
        )
    }
  }
  const headband = is('comet', 'bandage', 'infra')
  const ridge = style === 'crest' || is('clock', 'guide', 'copper', 'sleeper')
  if (!ridge) {
    // The fringe is made up of offset groups rather than a regular fan.
    // Lenses are either behind a short fringe or above the parting.
    const gap = goggles
      ? 7
      : is('radar', 'dealer', 'judge', 'compass', 'lens', 'skater', 'engineer', 'clock')
        ? 4.5
        : 2.6
    const height = hat ? 11 : hood ? 17 : 22
    const tilt = hat ? 1.2 : headband ? 2 : role === 'swift' ? 1.4 : 0
    const spread = is(
      'judge',
      'kite',
      'heart',
      'ink',
      'comet',
      'swallow',
      'lark',
      'lamp',
      'doctor',
      'bandage',
    )
      ? 2.1
      : 0
    const across = (path: Tip[], type = draw, thin = 0.58) => {
      // Pin the parting and the edge under the brim. Only the fine ends
      // jutting to one side are free to lift farther from the face.
      const x = path.at(-1)![0] * dir
      const paint =
        Math.abs(x) > 23 && !hood
          ? loose(p, type, 19 * dir, 39 * dir, 'x')
          : loose(p, type, 8, goggles || hat ? -25 : -13)
      paint(
        path.map(([a, b, c, r]) => [dir * a, b, c - tilt, r]),
        thin,
      )
    }
    const shortHat = hat || headband || variant === 'sunrise' || variant === 'violet'
    const h = shortHat ? height * 0.61 : height * 0.86
    across(
      [
        [-6, height, 10, 4.5],
        [-11, h, 16, 5.1],
        [-15, 8, 15, 4.7],
        [-17, 4, 14, 2.6],
        [-14, -3, 17, 0.08],
      ],
      under,
    )
    across([
      [-5, height, 9, 4.3],
      [-1, h, 17, 5.2],
      [9, 8, 19.75, 4.7],
      [17, gap + 1, 16, 2.75],
      [22, gap + 3, 12, 0.06],
    ])
    across([
      [-3, height, 9, 4.7],
      [-9, h, 16, 5],
      [-12, 9.5, 19, 3.9],
      [-14, 5, 17.2, 2.1],
      [-18, 2.5, 14, 0.05],
    ])
    across(
      [
        [-6, height, 10, 5.3],
        [-4, h, 17, 5.4],
        [1 + spread, 11, 21.2, 4.5],
        [8 + spread, 6.5 + gap * 0.52, 22.2, 3.46],
        [16, gap + 2, 19.5, 1.7],
        [21, gap + 5, 17, 0.04],
      ],
      draw,
      0.61,
    )
    if (!headband) {
      const length = spread > 0 ? 4.5 : 0
      across(
        [
          [-5, h + 2, 13, 4.3],
          [-4, h * 0.8 + 3, 19, 3.9],
          [-1, 8.8, 22.55, 3.15],
          [1, gap + 2 + length * 0.7, 23.54, 1.54],
          [3, gap - 2 + length, 23.85, 0.06],
        ],
        draw,
        0.56,
      )
      across(
        [
          [-4, h, 17, 3],
          [-8, h * 0.73, 21, 3.45],
          [-10, 8, 21.6, 2.74],
          [-8, 4 + gap, 22.3, 1.23],
          [-5, gap + 1.8, 22.66, 0.06],
        ],
        draw,
        0.49,
      )
    }
    if (hat || headband || wave || hood) {
      const length = role === 'dispatch' ? 2 : role === 'vanguard' ? 9 : 5
      across(
        [
          [4, h, 13, 3.86],
          [12, Math.min(11, h + 2), 17, 4],
          [18, 6.6, 16, 3.25],
          [22 + length, 5.2, 13, 1.72],
          [24 + length, 9, 10, 0.025],
        ],
        draw,
        0.67,
      )
    }
    if (p.detailed) {
      const paint = role === 'swift' ? locks(p, 0x0472a9, 0x3ddafc) : highlight
      across(
        [
          [-2, h + 1, 15.7, 1.34],
          [1, 12.2, 22, 1.58],
          [6, 8 + gap * 0.43, 24.12, 1.35],
          [13, gap + 2.71, 23.12, 0.8],
          [18.4, gap + 4.2, 20, 0.04],
        ],
        paint,
        0.41,
      )
      if (!headband && !goggles)
        across(
          [
            [-7, h, 16, 2.35],
            [-5, 11, 21.47, 1.74],
            [-3, 5.16, 23.74, 1.26],
            [-4.1, 1.5, 23.6, 0.61],
            [-6, -0.85, 22.75, 0.03],
          ],
          draw,
          0.47,
        )
    }
  }

  if (!hat && !hood && !ridge && role !== 'heart' && p.detailed) {
    // Single flyaways break up the broad highlight on the parting.
    const high = is('medic', 'ace', 'rime', 'bandage') ? 4 : 0
    const x = dir
    highlight(
      [
        [-6 * x, 23, 1, 2.2],
        [-11 * x, 29 + high, 8, 2.1],
        [-21 * x, 27 + high, 14, 1.65],
        [-26 * x, 17 + high, 12, 0.92],
        [-24 * x, 12 + high, 9, 0.08],
      ],
      0.55,
    )
    draw(
      [
        [3 * x, 24, 6, 2.4],
        [7 * x, 30 + high, 8, 2.47],
        [17 * x, 29 + high, 13, 1.8],
        [23 * x, 21 + high, 13, 0.98],
        [30 * x, 23 + high, 7, 0.08],
      ],
      0.55,
    )
    if (role === 'comet') {
      draw(
        [
          [-10, 15, 9, 3.47],
          [-9, 21, 18, 4.2],
          [4, 25, 22, 4.68],
          [14, 19, 22, 3.27],
          [23, 12, 16, 1.84],
          [27, 14, 13, 0.035],
        ],
        0.69,
      )
      highlight(
        [
          [1, 20, 10, 3],
          [0, 24, 19, 3.6],
          [-10, 22, 25, 3.65],
          [-18, 11, 21, 2.68],
          [-25, 10, 13, 1.38],
          [-28, 15, 9, 0.03],
        ],
        0.57,
      )
      draw(
        [
          [-3, 18, 12, 2],
          [-1, 25, 17, 3],
          [-10, 24, 23, 3.11],
          [-21, 10, 21, 1.91],
          [-29, 8, 15, 0.04],
        ],
        0.52,
      )
    }
    if (wave || curl) {
      draw(
        [
          [-3 * x, 19, 10, 2.87],
          [-8 * x, 27 + high, 17, 3.47],
          [-3 * x, 22 + high, 21, 2.86],
          [4 * x, 18 + high, 25, 1.78],
          [15 * x, 20 + high, 23, 0.16],
        ],
        0.62,
      )
      highlight(
        [
          [-8 * x, 24, 4, 1],
          [-7 * x, 31 + high, 11, 1.24],
          [1 * x, 27 + high, 17, 1.8],
          [8 * x, 16 + high, 23, 1.2],
          [16 * x, 13 + high, 24, 0.77],
          [19 * x, 16 + high, 22, 0.06],
        ],
        0.41,
      )
      draw(
        [
          [11 * x, 16, 14, 1.6],
          [18 * x, 15, 17, 1.42],
          [24 * x, 8, 15, 1.23],
          [31 * x, 7, 14, 0.6],
          [36 * x, 12, 10, 0.03],
        ],
        0.61,
      )
    }
  }
  if (p.detailed && !hood) {
    // The hair fans into overlapping lower layers along the back of the
    // head. Flipping the sweep for the opposite parting keeps the topknot clear.
    const n = short ? 4 : 7
    for (let i = 0; i < n; i++) {
      const q = Math.sin(i * 3.41),
        d = Math.cos(i * 2.3)
      const a = ((i - (n - 1) / 2) / n) * 2.7
      const x = Math.sin(a),
        z = -Math.cos(a)
      const y = hat ? 4 : 17
      const end = (short ? 12 : long ? 34 : bob ? 22 : 17) + q * 5
      const flare = windswept ? (long ? 23 : 9) : 3
      const flow: Tip[] = [
        [x * 11, y, z * 14, 2.58],
        [x * 21 - dir * 3, y + 2, z * 22.4 - 3, 3.1],
        [x * 23.52 + wind * 2, y * 0.51, z * 24.22 - 5, 3.4],
        [x * 23.1 + wind * 6, -end * 0.31, z * 23.6 - 6, 2.94],
        [x * 20 + wind * flare * 0.58, -end * 0.69, z * 20 - 8 - (long ? 9 : 0), 1.8],
        [x * 19 + wind * flare + d * 5, -end, z * 17 - 7 - (long ? 15 : 0), 0.52],
        [x * 16 + wind * (flare + 3) + d * 7, -end - 3 + q * 4, z * 18 - 7 - (long ? 19 : 0), 0.034],
      ]
      if (!hat) flow.unshift([x * 9, 23, z * 13, 1.62])
      loose(p, draw, -2, short ? -25 : long ? -41 : -29)(flow, 0.42, [x, 0.27, z])
    }
  }
  // Styles with a pronounced lift to the crest or a single wave brushed
  // away from the forehead, with the shaved temple on the opposing side.
  if (ridge) {
    // Backswept quiffs are layered in profile instead of being vertical
    // spikes above the forehead. The strongest wave rolls over the temple.
    const ram = role === 'ram',
      crop = role === 'copper'
    const lift = ram ? 2 : crop ? -1 : 3
    const crest = role === 'guide' ? locks(p, 0xc47831, 0xffefae, true) : draw
    const high = role === 'guide' ? locks(p, 0xe5a246, 0xffecd2, true) : highlight
    // A soft widow's peak bridges the roots below the quiff.
    for (const d of sides) {
      const color = role === 'guide' ? 0x573629 : root
      p.stroke(
        color,
        [
          [d * 18, 9, 7.4, 3.75],
          [d * 13, 12, 13.3, 4.17],
          [d * 6, 12.42, 18.1, 3.74],
          [0, 11.89, 19.1, 3.89],
        ],
        0.69,
        0,
        9,
      )
    }
    for (let j = -3; j <= 3; j++) {
      const x = j * 4.7,
        q = Math.cos(j * 2.67)
      const up = lift + q * 2.5 - j * j * 0.69,
        z = 20 - j * j * 0.32
      const fall = ram ? 10 : crop ? 6 : 11
      const lock: Tip[] = [
        [x, 8 + q, z - 11, 1.3],
        [x - dir * 3, 13 + q, z - 2.3, 4.37],
        [x - dir * (ram ? 8 : 4), 20 + up, z + q, 5.9],
        [x + dir * 4, 27 + up, z - 6, 5.8],
        [x + dir * fall, 29 + up, z - 17, 4.23],
        [x + dir * (fall + 3), 26 + up, z - 26, 2.33],
        [x + dir * (fall + 7), 30 + up + q * 3, z - 33, 0.035],
      ]
      loose(p, crest, 3, -25, 'z')(lock, 0.65, [0, 1, 1])
      if (p.detailed && j % 2 === 0) {
        const strand = lock.map(
          ([a, b, c, r], i) =>
            [a + dir * (q - (3 - i)), b + 2.7 + q * 0.6, c + 2.81 - 0.92 * i, r * 0.38] as Tip,
        )
        loose(p, high, 3, -25, 'z')(strand, 0.52, [0, 1, 1])
      }
    }
    for (const d of sides) {
      for (let j = 0; j < 5; j++) {
        const y = 9 + 3.3 * j
        const q = Math.sin(j * 2.1 + d)
        draw(
          [
            [d * 12, y - 5, 10, 2.5],
            [d * 17, y, 13, 3.61],
            [d * 22.1, y + 1, 5, 4.6],
            [d * 21, y - 3, -7, 4.12],
            [d * 19, y - 8 + q * 3, -15, 3.1],
            [d * (17 + q * 4), y - 11 + q * 4, -20 - q * 4, 0.08],
          ],
          0.56,
          [d, 1, 0],
        )
      }
    }
    if (!crop) {
      // Cross the parting with a loose curl. The undercut stays visible
      // on one side, while a few wisps fall in front of the temple.
      const d = dir
      crest(
        [
          [-15 * d, 8, 9, 2.11],
          [-13 * d, 14, 15, 4.64],
          [-8 * d, 18, 22, 5.3],
          [0, 17, 23, 5],
          [9 * d, 15, 23, 3.18],
          [16 * d, 11, 20, 2.23],
          [22 * d, 13, 16, 0.04],
        ],
        0.56,
      )
      crest(
        [
          [-12 * d, 12, 13, 1.6],
          [-15 * d, 19, 16, 3.93],
          [-6 * d, 26, 19, 5.05],
          [8 * d, 25, 21, 4.92],
          [18 * d, 21, 17, 3.2],
          [23 * d, 15, 14, 1.48],
          [28 * d, 16, 9, 0.03],
        ],
        0.56,
      )
      high(
        [
          [-18 * d, 13, 12, 1.4],
          [-17 * d, 23, 16, 2.84],
          [-11 * d, 28, 18, 2.64],
          [0, 27, 21, 1.77],
          [14 * d, 22, 21, 0.14],
        ],
        0.58,
      )
      high(
        [
          [-13 * d, 15, 11, 1.54],
          [-14 * d, 20, 14, 2.13],
          [-10 * d, 21, 24, 2.7],
          [1 * d, 18, 25, 2.2],
          [9 * d, 14, 24, 1.17],
          [12 * d, 11, 25, 0.04],
        ],
        0.45,
      )
      if (p.detailed) {
        crest(
          [
            [0, 21, 18, 1.95],
            [4 * d, 21, 25, 1.93],
            [13 * d, 15, 24, 1.38],
            [19 * d, 13, 20, 0.99],
            [26 * d, 16, 17, 0.05],
          ],
          0.54,
        )
        high(
          [
            [-8 * d, 15, 19, 1.47],
            [-7 * d, 17, 24, 1.86],
            [0, 14, 24, 1.55],
            [6 * d, 9, 24, 0.76],
            [10 * d, 8, 22, 0.03],
          ],
          0.58,
        )
      }
    }
    if (ram && p.detailed) {
      for (let j = -2; j <= 2; j++) {
        const x = j * 6.8,
          q = Math.sin(j * 2.7)
        highlight(
          [
            [x, 14, 16, 1.68],
            [x - 6, 19, 21, 1.46],
            [x - 2, 27 + q * 5, 20, 1.96],
            [x + 6, 30 + q * 5, 10, 2.4],
            [x + 11, 31 + q * 6, -3, 0.12],
          ],
          0.68,
          [0, 1, 1],
        )
      }
      draw(
        [
          [-15, 17, 10, 3],
          [-7, 23, 23, 4.81],
          [3, 22, 23, 5.14],
          [12, 13, 22, 4.32],
          [16, 8, 17, 2.85],
          [23, 9, 14, 0.045],
        ],
        0.64,
      )
      draw(
        [
          [-13, 20, 17, 1.45],
          [-6, 17, 21, 3.44],
          [1, 14, 24, 3.07],
          [9, 12, 24, 1.27],
          [14, 9, 23, 0.07],
        ],
        0.59,
      )
      highlight(
        [
          [-10, 15, 13, 1.44],
          [-9, 21, 18, 2.49],
          [-3, 24, 23, 1.87],
          [8, 19, 24, 1.13],
          [19, 9, 21, 0.13],
        ],
        0.56,
      )
      draw(
        [
          [-1, 18, 14, 2.9],
          [-7, 23, 21, 3.71],
          [-1, 27, 22, 4.35],
          [8, 24, 20, 3.98],
          [16, 19, 19, 2.03],
          [24, 20, 17, 0.14],
        ],
        0.55,
      )
      highlight(
        [
          [5, 22, 14, 1.7],
          [8, 19, 21, 1.8],
          [17, 15, 22, 1.67],
          [25, 17, 17, 0.84],
          [26, 23, 13, 0.12],
        ],
        0.59,
      )
    }
    if (!ram && !crop) {
      const hero = role === 'guide' ? high : draw
      const side = dir
      hero(
        [
          [-side * 11, 16, 12, 2.1],
          [-side * 6, 20, 19, 3.7],
          [side * 7, 17, 24, 4.28],
          [side * 16, 9, 21, 3.24],
          [side * 24, 6, 14, 1.94],
          [side * 26, 9, 11, 0.12],
        ],
        0.53,
      )
      hero(
        [
          [-side * 15, 18, 11, 3],
          [-side * 11, 23, 18, 3.32],
          [-side * 4, 21, 24, 3.62],
          [side * 3, 11, 24, 2.68],
          [side * 10, 8, 23, 1.78],
          [side * 16, 9, 19, 0.036],
        ],
        0.58,
      )
      high(
        [
          [-side * 12, 15, 12, 1],
          [-side * 11, 20, 18, 2.37],
          [-side * 5, 22, 24, 1.87],
          [side * 5, 13, 26, 1.31],
          [side * 12, 12, 25, 0.13],
        ],
        0.45,
      )

      const guide = role === 'guide'
      const strands = guide ? 12 : 7
      for (let i = 0; i < strands; i++) {
        const v = i / (strands - 1),
          rise = Math.sin(i * 2.4) * 3
        const z = 22 - v * 29
        const endY = guide ? 6 + Math.sin(i * 4.3) * 9 : 9 + rise
        const tip = guide ? 27 + Math.cos(i * 2.96) * 5 : 29 + Math.cos(i * 2.4) * 5
        const cy = 24 + rise - v * 5
        const dye = i % 3 === 0 ? high : crest
        loose(
          p,
          dye,
          dir * 16,
          dir * 39,
          'x',
        )(
          [
            [-dir * 8, 16, z * 0.72, 2.7],
            [-dir * 4, cy - 2, z * 0.88, 3],
            [dir * 5, cy + 1, z, 4.25],
            [dir * 17, cy - 4, z + 2.5, 4.15],
            [dir * (23 + rise), cy - 9, z + 5.7, 3.18],
            [dir * tip, endY, z + 6.7, 1.7],
            [dir * (tip + (guide ? -2 : 5)), endY + (guide ? -5 : 3), z + 5, 0.02],
          ],
          0.72,
          [0, 0.48, 1],
        )
      }
      high(
        [
          [-dir * 4, 20, 13, 2],
          [-dir * 3, 25, 17, 2.58],
          [dir * 6, 25.7, 21, 3.25],
          [dir * 15, 16, 22.53, 2.47],
          [dir * 19, 11, 21, 1.36],
          [dir * 15, 6, 20, 0.02],
        ],
        0.57,
      )
      if (p.detailed)
        crest(
          [
            [-dir * 6, 22, 11, 1.9],
            [-dir * 1, 25, 19, 1.9],
            [dir * 4, 19, 23, 2.47],
            [dir * 5, 12, 23.14, 1.2],
            [dir * 10, 7, 22.5, 0.04],
          ],
          0.6,
        )
    }
  }
  if (curl && !hat && role !== 'amber') {
    // Uneven, open ringlets with their ends turning out at different heights.
    for (const d of sides)
      for (let i = 0; i < 5; i++) {
        const q = Math.sin((i + d * 0.33) * 2.46)
        const z = i * 6.5 - 13,
          x = d * (11 + q * 6),
          y = 15 + Math.cos(i * 4 + d) * 5
        loose(
          p,
          draw,
          19 * d,
          44 * d,
          'x',
        )(
          [
            [x * 0.2, 18, z, 3],
            [x, y + 10, z + 1, 4],
            [x + d * 10, y + 7, z + 5, 4.25],
            [x + d * 13, y - 1, z + 7, 3.8],
            [x + d * (16 + q * 4), y - 6, z + 9, 2.45],
            [x + d * (24 + q * 4), y - 3, z + 10, 0.96],
            [x + d * (25 + q * 4), y + 1, z + 11, 0.025],
          ],
          0.7,
        )
      }
  }
  if (role === 'heart') {
    loose(
      p,
      draw,
      3,
      -18,
    )(
      [
        [1, 10, 8, 2.45],
        [8, 15, 16, 3.17],
        [15, 11, 18, 3.32],
        [22, 6, 17, 2.47],
        [23, 1, 14, 1.76],
        [22, -5, 13, 0.06],
      ],
      0.68,
    )
    loose(
      p,
      highlight,
      -18,
      -42,
      'x',
    )(
      [
        [-6, 15, 10, 1.38],
        [-10, 15, 17, 2.03],
        [-21, 12, 15, 2.55],
        [-29, 10, 9, 1.75],
        [-37, 15, 8, 0.073],
      ],
      0.61,
    )
  }
  if (style === 'buns' || is('ink', 'judge') || (role === 'radar' && variant)) {
    const twin = style === 'buns'
    for (const d of twin ? sides : [1]) {
      const x = twin ? 22 * d : role === 'ink' ? 1 : variant ? 14 : -7
      const y = twin ? 21 : role === 'ink' ? 30 : variant ? -7 : 19
      const z = twin ? -4 : role === 'ink' ? -10 : variant ? -18 : -16
      p.oval(root, [x, y, z], [10.1, 10.4, 10])
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7,
          c = Math.cos(a),
          s = Math.sin(a)
        draw(
          [
            [x + 7 * c, y + 7 * s, z - 6, 3.3],
            [x + 11 * c, y + 11 * s, z, 4],
            [x + 10 * c - 7 * s, y + 10 * s + 7 * c, z + 6, 4.4],
            [x + 3 * c - 7 * s, y + 3 * s + 7 * c, z + 11, 3.73],
            [x - 4 * s, y + 4 * c, z + 10, 2.28],
            [x - 2 * c, y - 2 * s, z + 10, 0.08],
          ],
          0.76,
        )
      }
      if (twin)
        p.stroke(
          tint,
          [
            [14 * d, 15, -4, 8.45],
            [16 * d, 17, -4, 8.5],
          ],
          1,
          0,
          12,
        )
    }
  }
  if (tie || (role === 'radar' && !variant)) {
    const up = role === 'radar' ? 2 : role === 'dispatch' ? 13 : 22
    const orient = is('lucky', 'comet', 'swallow', 'hound') ? 1 : wind
    const bright = role === 'swallow' ? 0x9649cc : variant === 'skin-lucky' ? 0x0ba3ac : tint
    ponytail(p, base, shine, bright, orient, up, role)
  }
  if (is('kite', 'helm', 'ferry', 'heart', 'compass', 'vanguard', 'falcon', 'tide')) {
    // Long, fine, independently curling streamers against the broader mass.
    const n = p.detailed ? 7 : 3
    for (let j = 0; j < n; j++) {
      const q = Math.sin(j * 4.7),
        k = Math.cos(j * 1.61),
        d = wind
      const z = 7 - j * 5
      const y = (long ? 6 : 2) + q * 4
      const end = (long ? 46 : 35) + q * 6
      const tip: Tip[] = [
        [d * 15, 8, z, 3.1],
        [d * 22, y, z + 2, 4.03],
        [d * 25, y - 7, z - 2, 4.05],
        [d * (end - 9), y - 13 + k * 4, z - 9, 3.7],
        [d * end, y - 17 + k * 6, z - 14, 2.22],
        [d * (end + 4), y - 14 + k * 7, z - 14, 0.92],
        [d * (end + 1), y - 8 + k * 8, z - 16, 0.051],
      ]
      const bright = j % 3 === 0
      const curl = loose(p, bright ? highlight : draw, d * 22, d * (long ? 48 : 39), 'x')
      curl(tip, bright ? 0.54 : 0.6)
    }
  }
  if (style === 'braid' && role !== 'tide') {
    const d = role === 'nova' && variant !== 'skin-nova' ? -1 : 1
    const width = role === 'nova' ? 7 : 3.73
    // Weave, clasp and tassel bend together, keeping the band attached
    // even on the largest turn of the head.
    p.flow('hair', 0, -43, () => {
      for (let j = 0; j < 7; j++) {
        const x = d * (13 + j * 2.45),
          y = 13 - j * 6,
          z = -16 + j * 0.96
        const sign = j % 2 ? 1 : -1
        draw(
          [
            [x - sign * width * 0.84, y + 5, z - 1, width * 0.57],
            [x + sign * width * 0.22, y + 2, z + 2, width * 0.87],
            [x + sign * width * 0.67, y - 2, z + 1, width * 0.84],
            [x - sign * width * 0.42, y - 6, z, 0.18],
          ],
          0.92,
        )
      }
      p.oval(tint, [d * 30, -24, -10], [width + 2.3, 2.31, width + 1.5])
      if (p.detailed) {
        p.finish('metal', () => p.oval(chrome, [d * 30, -24, -10], [width + 2.51, 0.78, width + 1.78]))
        for (const side of sides)
          highlight(
            [
              [d * 30, -24, -10, 1.22],
              [d * (32 + side * 3), -28, -10 + side * 2, 1.82],
              [d * (34 + side * 3), -34, -8 + side * 3, 1.34],
              [d * (32 + side * 4), -39 - side * 2, -6, 0.04],
            ],
            0.74,
          )
      }
      draw([
        [d * 30, -24, -10, width * 0.64],
        [d * 33, -28, -10, width],
        [d * 34, -35, -9, width * 0.5],
        [d * 31, -41, -9, 0.05],
      ])
    })
  }
}

export function ponytail(
  p: Part,
  base: number,
  shine: number,
  band: number,
  d: number,
  h: number,
  role: string,
) {
  const draw = locks(p, base, shine, true)
  const low = h < 10
  p.stroke(
    band,
    [
      [d * 10, h - 3, -14, 7.1],
      [d * 15, h, -19, 7.4],
    ],
    1,
    0.6,
    14,
  )
  const highlight = locks(p, blend(base, shine, 0.36), shine, true)
  // offset at the tie, height of the wave, length, change of direction,
  // depth offset and weight. The loose ends cross instead of forming tines.
  const ribbons = [
    [
      [15, 3, -18, 5],
      [24, 14, -25, 7],
      [36, 9, -28, 8],
      [43, -3, -29, 7],
      [51, -9, -29, 4.3],
      [56, -2, -29, 2.3],
      [54, 4, -28, 0.03],
    ],
    [
      [15, -1, -18, 4.6],
      [22, 8, -20, 6.5],
      [34, 4, -21, 6.72],
      [42, -7, -19, 5.7],
      [52, -12, -21, 3.6],
      [59, -18, -25, 1.6],
      [60, -24, -28, 0.04],
    ],
    [
      [15, 1, -18, 5],
      [21, 16, -26, 6],
      [31, 20, -31, 6.7],
      [42, 13, -37, 6.1],
      [51, 4, -37, 3.54],
      [61, 2, -38, 1.64],
      [67, 10, -36, 0.025],
    ],
    [
      [16, -3, -19, 4],
      [26, 3, -23, 5.6],
      [39, -15, -27, 7.1],
      [40, -26, -26, 5.2],
      [48, -33, -25, 2.97],
      [53, -30, -21, 0.04],
    ],
    [
      [15, -3, -19, 4],
      [22, 5, -29, 5.5],
      [32, -3, -35, 7.1],
      [44, -12, -36, 5.6],
      [50, -23, -33, 3.7],
      [47, -30, -30, 2],
      [42, -32, -28, 0.05],
    ],
    [
      [15, 0, -17, 4],
      [19, 12, -16, 5.3],
      [27, 18, -20, 4.71],
      [42, 10, -21, 3.4],
      [49, 2, -21, 2.2],
      [56, 0, -21, 0.05],
    ],
    [
      [14, 2, -19, 3.1],
      [17, 14, -20, 3.6],
      [27, 24, -21, 3.2],
      [39, 23, -25, 2],
      [48, 18, -26, 0.03],
    ],
    [
      [14, -2, -20, 4.6],
      [25, 4, -19, 5.4],
      [33, -5, -15, 5.63],
      [30, -15, -14, 4.36],
      [32, -24, -16, 2.41],
      [39, -27, -18, 0.032],
    ],
  ] as Tip[][]
  // Vary the sweep at the free end, leaving the elastic and the first
  // section of hair untouched. Keep the helmet tail below its rear light.
  const drop = role === 'radar' ? 11 : role === 'infra' ? 6 : role === 'comet' ? -5 : low ? 7 : 0
  const stretch = role === 'swallow' ? 1.12 : role === 'infra' ? 0.81 : low ? 0.88 : 1
  const tipX = d * (22 + 35 * stretch)
  const tail = loose(p, draw, d * 21, tipX, 'x')
  const rim = loose(p, highlight, d * 21, tipX, 'x')
  for (const [i, path] of ribbons.entries()) {
    if (!p.detailed && i > 4) break
    const strand = path.map(([x, y, z, r], j) => {
      const length = Math.max(0, x - 22)
      const arc = length / 43
      const bend = arc * Math.sin(i * 2.15 + j * 0.6)
      return [(x + length * (stretch - 1)) * d, h + y - arc * drop + bend * 3, z + bend * 4, r] as Tip
    })
    tail(strand, 0.8, [0, 0.36, 1])
    if (p.detailed && i % 2 === 0) {
      const lit = strand.map(
        ([x, y, z, r], j) => [x + d * (j * 0.7 - 2), y + r * 0.85 + j, z + r * 0.55, r * 0.23] as Tip,
      )
      rim(lit, 0.65, [0, 0.27, 1])
    }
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
