import type { Look } from '../appearance'
import type { Part } from '../figurePart'
import { patterns } from '../tailoring'
import { collegePin, academicDetails } from './academy'
import { skinSeries } from '../skinSeries'
import {
  along,
  blend,
  buckle,
  clamp,
  crease,
  curve,
  lapelPin,
  mix,
  panel,
  path,
  pull,
  trace,
  type V,
} from './jacket'

const ink = 0x121323,
  steel = 0x625f70,
  bone = 0xefe7d8,
  ivory = 0xfff7eb,
  brass = 0xe9b450
const sides = [-1, 1],
  pi = Math.PI,
  tau = 2 * pi
const wave = Math.sin

// Individual tailoring. The jacket is cut open to the specified height,
// exposing a second layer. Some styles have their own colours for the
// lining and lapel instead of the colour of the sleeve.
type Pattern = [shirt: number, opening: number, facing?: number, tails?: number]
const costumes: Record<string, Pattern> = {
  guide: [0x192650, 43, 0xffbf22],
  lucky: [0x20172a, 40, 0xa91f52],
  medic: [0x222341, 51, 0x2158c7, 13],
  scout: [0x211329, 32, 0x70239c, 10],
  comet: [0x231c23, 53, 0xe44a19],
  skater: [0x191c26, 53, 0x28264a],
  kite: [0xf3eee7, 42, 0xddedff, 43],
  pilot: [0x2c4343, 40, 0xbf9c6f],
  ink: [0xf3ece9, 49, 0x232034, 32],
  bridge: [0x1d4c49, 51, 0xe97524],
  compass: [0xf0d198, 52, 0x702929, 32],
  ferry: [0xf2e7e0, 42, 0x2a3473, 35],
  amber: [0x361d26, 48, 0xe28418],
  lark: [0xece0be, 49, 0x213982, 38],
  mint: [0xe6d767, 36, 0x1e592f],
  dealer: [0x621c2a, 52, 0xe1c899, 32],
  bandage: [0x242425, 48, 0x2a392a, 13],
  swallow: [0x2a183a, 41, 0x57348a, 27],
  lamp: [0xe4d5ac, 41, 0x254633, 17],
  clock: [0x613427, 45, 0x72371d, 17],
  moon: [0x1e1536, 44, 0x422d63, 32],
  rime: [0x2e3d62, 43, 0x8fb5da, 24],
  crane: [0xf3e4df, 50, 0xe7a0c1, 38],
  tide: [0x182337, 43, 0x232438],
  hound: [0xefe9e2, 51, 0x242539],
  dispatch: [0x274338, 52, 0xd5c39d, 30],
  ace: [0x242434, 50, 0xeeeeec, 12],
  guard: [0x262124, 49, 0x333222],
  radar: [0x471b3d, 47, 0xa34a80, 37],
  lynx: [0x202326, 46, 0x313726, 12],
  ram: [0x301c23, 52, 0x622328, 27],
  vanguard: [0x1d1b2b, 36, 0xc37624],
  falcon: [0x161932, 42, 0x353454, 24],
  matrix: [0x291337, 39, 0x6a2d87, 34],
  helm: [0x15213e, 48, 0xf7ebd2, 26],
  sleeper: [0x1b2332, 47, 0x484756, 10],
  engineer: [0x1c464b, 54, 0x733619],
  judge: [0x301627, 44, 0x671531, 38],
  fox: [0x2a222c, 44, 0xd4561b, 36],
  doctor: [0x361847, 53, 0xe3dbee, 31],
  heart: [0x761934, 47, 0x491129, 28],
  bastion: [0x253044, 42, 0x33445b],
  copper: [0x133440, 47, 0x17404a, 26],
  flame: [0x322335, 43, 0x222330],
  outpost: [0x403626, 48, 0x5e503b, 18],
  infra: [0x211635, 47, 0x38172a],
  nova: [0x78348a, 45, 0xe6d6e1],
  sonar: [0x172844, 49, 0x222950, 33],
  lens: [0x4e202a, 49, 0x692331, 24],
  courier: [0x171727, 53, 0x0a9a86],
  sunrise: [0x271b23, 54, 0xeee8de, 36],
  violet: [0x200f31, 50, 0x4f256d, 26],
  tracker: [0x1d192a, 53, 0xaf1526],
  'skin-lucky': [0x281920, 54, 0xb72e18],
  'skin-ace': [0x241725, 53, 0x6a1430, 35],
  'skin-scout': [0x26364b, 53, 0xe0ecff, 25],
  'skin-radar': [0x141f3a, 52, 0xf0eee5, 36],
  'skin-nova': [0xede4cd, 41, 0x33285b, 46],
  'skin-mint': [0xffefd3, 34, 0xa23c1b, 16],
  'skin-clock': [0x211f25, 48, 0x153f34, 11],
  'skin-dealer': [0xe7d5be, 35, 0x662136, 41],
  'skin-lens': [0xe9d9c2, 49, 0x18203b, 31],
  'skin-engineer': [0xfcf4de, 51, 0x184658, 23],
  'skin-crane': [0xfff0d5, 46, 0x9e1524, 39],
  'skin-guide': [0x181932, 39, 0xf2a416, 21],
  'skin-ink': [0xf7efd5, 38, 0x075449, 40],
  'skin-fox': [0x2b1435, 41, 0x8534ae, 43],
  'skin-copper': [0x261519, 46, 0x231823, 26],
  'skin-dispatch': [0x1b459a, 41, 0xfff5df, 40],
}

type XY = [number, number]

export function coat(p: Part, look: Look, build: number) {
  const { coat: base, trim, light } = look,
    id = look.variant ?? look.role
  const [cut, back, metal] = patterns[id]
  const [shirt, opening, facing = base, tail = 0] = costumes[id]
  const has = (...names: string[]) => names.includes(id)
  const fine = p.detailed,
    soft = cut === 'hoodie' || cut === 'parka',
    formal = cut === 'marshal' || cut === 'suit'
  const armoured = cut === 'shell',
    wrap = cut === 'wrap'
  const tone = has('sunrise')
    ? 0xeff0e9
    : has('bridge')
      ? 0xc0591b
      : has('mint')
        ? 0x205332
        : has('sonar', 'copper', 'matrix')
          ? facing
          : base
  const shadow = blend(tone, ink, 0.45),
    edge = blend(tone, ink, 0.71),
    satin = blend(tone, ivory, 0.31)
  const piping = formal || wrap ? metal : light
  const inset =
    has(
      'guide',
      'medic',
      'scout',
      'pilot',
      'ferry',
      'lucky',
      'ink',
      'ace',
      'lamp',
      'compass',
      'bandage',
      'skater',
      'skin-lucky',
      'crane',
      'comet',
      'mint',
      'amber',
      'fox',
      'vanguard',
      'rime',
      'courier',
      'lynx',
      'tracker',
      'skin-scout',
      'sleeper',
      'outpost',
    ) ||
    formal ||
    wrap
  const ribbing = has('lucky', 'mint', 'skater', 'comet', 'tracker')
  const gap = has('engineer', 'bridge', 'sunrise', 'skin-lucky', 'hound')
    ? 1
    : has('comet', 'skater', 'tracker', 'courier')
      ? 0.79
      : has('pilot', 'medic', 'compass', 'ace', 'bandage', 'amber', 'skin-scout')
        ? 0.43
        : 0
  const wide = soft ? 1.38 : armoured ? 1.2 : wrap ? 0.65 : formal ? 0.22 : 0.92
  const dart = build < 0.94
  const fitted = soft ? 0.48 : armoured ? 0.45 : 1
  // Side seams meet at the same shoulder height regardless of build. Curved
  // darts tighten the waist without moving the body away from the hip rig.
  const width = (y: number) => {
    const chest = wave(pi * 0.5 * clamp((y - 15) / 21))
    const waist = wave(pi * clamp((y - 5) / 24))
    const n = clamp((y - 50) / 6)
    return mix((15.8 + 3.6 * chest + wide - waistDart(waist)) * build, 8.1, n ** 1.6)
  }
  function waistDart(t: number) {
    return t * (dart ? 1.89 : 1.12) * fitted
  }
  const thickness = (y: number) =>
    mix(
      (10.9 +
        2.48 * wave(pi * clamp((y - 19) / 37)) +
        wide -
        0.91 * wave(pi * clamp((y - 4) / 20)) * fitted) *
        (0.44 * build + 0.56),
      7.64,
      clamp((y - 49) / 7) ** 1.3,
    )
  // The radial displacement is shared by the shell, straps and piping so
  // stitches track folds in the cloth instead of hanging above a flat bib.
  const point = (a: number, y: number, lift = 0): V => {
    const s = wave(a),
      c = Math.cos(a)
    const tuck =
      crease((y - 14 - 4 * wave(a * 2 + 0.9)) / 1.22) +
      0.88 * crease((y - 19 + 4.6 * wave(a * 2 - 0.8)) / 1.39) +
      0.53 * crease((y - 25 + 4 * wave(3 * a + 0.51)) / 1.54) +
      0.78 * crease((y - 38 + 7 * Math.abs(s)) / 1.27)
    const fluting = 0.5 * wave(9 * a + 0.176 * y) * wave(pi * clamp((y - 11) / 44))
    const drape = soft || cut === 'rider' ? 1.45 * crease((y - 12.4 - 2.6 * wave(a * 2 + 0.4)) / 1.23) : 0
    const r =
      lift +
      (tuck + fluting + drape) *
        (armoured ? 0.18 : formal ? 0.7 : soft ? 1.29 : 0.94) *
        (0.46 + 0.72 * Math.abs(s))
    const top = clamp((y - 46) / 10)
    const rise = -1.12 * top * s * s
    const bust = dart && c > 0 ? 1.52 * wave(pi * clamp((y - 25) / 22)) ** 2 : 0
    return [(width(y) + r) * s, y + rise, c * (thickness(y) + r + bust)]
  }
  const front = (x: number, y: number, lift = 0) =>
    point(Math.asin(Math.max(-0.992, Math.min(0.992, x / width(y)))), y, lift)
  const stud = (at: V, r = 0.78, dye = metal) => {
    p.finish('metal', () => {
      p.oval(dye, at, [r, r, 0.44 * r])
      if (fine)
        p.oval(
          blend(dye, ivory, 0.55),
          [at[0] - 0.18 * r, at[1] + 0.32 * r, at[2] + r * 0.39],
          [r * 0.42, r * 0.18, r * 0.12],
        )
    })
  }
  const applique = (dye: number, pairs: XY[], lift = 1.43, d = 1) =>
    p.plate(
      dye,
      pairs.map(([x, y]) => front(d * build * x, y, lift)),
      0.67,
    )
  const cols = fine ? 48 : 14,
    rows = fine ? 48 : 12
  const split = (y: number) => {
    const neck = clamp((y - (55 - opening * 0.56)) / (opening * 0.56))
    const bottom = gap * clamp((51 - y) / 29)
    return (2.28 * gap + 8.12 * neck + 7.35 * bottom) * build
  }
  const openingAngle = (y: number) => Math.asin(Math.min(0.96, split(y) / width(y)))
  const hem = has('engineer', 'comet', 'tracker', 'amber', 'bridge') ? 14.7 : ribbing ? 8 : gap ? 5 : 4
  const under = (u: number, v: number) => {
    const a = (u - 0.5) * tau,
      y = 4.65 + 51.35 * v
    const gathers =
      0.53 * crease((y - 19 + 4.33 * wave(a * 3 + 0.73)) / 1.16) +
      0.53 * crease((y - 26 + 5.21 * wave(a * 2 + 1.25)) / 1.27) +
      0.42 * crease((y - 33 - 4.92 * wave(a * 1.8 + 1.04)) / 1.22)
    return point(a, y, -0.42 + gathers)
  }
  // Contact shading follows the moving lapels, the belt, and the two
  // armholes. Keep the gradients baked into the common vertex colours.
  const liningShadow = blend(shirt, ink, 0.64)
  // The base need only extend to the covered side of the centre opening.
  panel(
    p,
    fine ? 22 : 8,
    fine ? 41 : 10,
    (u, v) => under(0.214 + 0.572 * u, v),
    (u, v) => {
      const y = 4.65 + 51.35 * v
      const edgeDistance = openingAngle(y) - Math.abs(u - 0.5) * 0.572 * tau
      const lapel = 0.42 * clamp(1 - edgeDistance * 6)
      const collar = 0.42 * clamp((v - 0.79) * 5)
      const folds = 0.12 * wave(u * 29 + v * 12) + 0.091 * wave(v * 35 + wave(u * 17))
      return blend(shirt, liningShadow, 0.17 + lapel + collar + folds)
    },
  )
  if (gap > 0.5 || id === 'ace') {
    const seam = (t: number) => front(0, 7 + 47 * t, 0.36)
    trace(p, ink, 28, seam, 0.44)
    trace(
      p,
      has('sunrise', 'amber', 'skin-lucky') ? brass : steel,
      26,
      (t) => front(0, 7 + 47 * t, 0.72),
      0.21,
    )
    if (fine) for (let j = 0; j < 53; j++) p.box(steel, front(0, 8 + j * 0.81, 0.9), [0.86, 0.37, 0.36])
    pull(p, front(0, 49, 1.23), 0.16, metal)
  }
  panel(p, cols, 2, (u, v) => point(u * tau, 2.65 + 3.64 * v, -1.72 * (1 - v)), blend(ink, shirt, 0.36))
  if (hem > 9) panel(p, cols, 5, (u, v) => point(u * tau, 5 + 10.4 * v, -0.28), shirt)
  // Unzip the sides to show a separate shirt, with a gathered lower welt.
  p.finish(armoured ? 'metal' : 'satin', () => {
    for (const d of sides) {
      const half = (u: number, v: number, r = 0) => {
        const y = mix(hem, 56, v)
        return point(mix(openingAngle(y), pi, u) * d, y, r + 0.48)
      }
      panel(
        p,
        cols / 2,
        rows,
        (u, v) => half(u, v),
        (u, v) => {
          const a = mix(openingAngle(mix(hem, 56, v)), pi, u)
          const armhole = 0.42 * wave(a) ** 6 * clamp((v - 0.36) * 3)
          const collar = 0.26 * clamp((v - 0.67) * 4) * clamp(1 - u * 3)
          const belt = 0.24 * clamp(1 - v * 5)
          const selvedge = 0.21 * clamp(1 - u * 19)
          const c =
            0.78 +
            0.22 * wave(28 * u + 4 * v) +
            0.23 * wave(48 * u - 7 * v) -
            armhole -
            belt -
            collar -
            selvedge
          if (id === 'mint' && v < 0.57) return blend(0x538328, 0xbae25c, c * 0.92)
          return c > 0.77 ? blend(tone, satin, (c - 0.77) * 1.38) : blend(shadow, tone, c / 0.77)
        },
        d < 0,
      )
      panel(p, cols / 2, 2, (u, v) => half(u, v * 0.055, 0.21), tone, d < 0)
      if (fine) {
        trace(p, edge, 27, (t) => half(t, 0.053, 0.27), 0.15)
        trace(p, satin, 27, (t) => half(t, 0.041, 0.32), 0.072)
        trace(p, edge, 29, (t) => half(0.43 + 0.034 * wave(t * pi), t * 0.93, 0.22), 0.17)
        // The princess seam and its edge stitch curve towards the waist.
        const seam = (t: number, r: number) => half(0.213 - 0.076 * wave(t * pi) + r, 0.061 + t * 0.64, 0.32)
        trace(p, shadow, 23, (t) => seam(t, 0), 0.147)
        trace(p, satin, 23, (t) => seam(t, 0.009), 0.065)
      }
      if (gap || d === 1 || soft) {
        trace(p, edge, 31, (t) => half(0, t, 0.09), 0.52)
        trace(p, formal || wrap ? metal : steel, 31, (t) => half(0, t, 0.61), 0.22)
        if (fine) trace(p, piping, 34, (t) => half(0.018, t, 0.24), 0.108)
      }
    }
  })
  // Closed neck and fold-over collar.
  const collarDye = has('compass', 'sunrise')
    ? 0xd89537
    : has('lens')
      ? 0xb04a31
      : has('hound', 'vanguard', 'scout', 'tracker')
        ? ink
        : shirt
  p.stroke(
    collarDye,
    [
      [0, 50, 0, 10.67],
      [0, 54.4, 0, 8.56],
      [0, 57.4, 0, 7.64],
    ],
    0.98,
    0,
    fine ? 24 : 10,
  )
  trace(
    p,
    blend(collarDye, ivory, 0.16),
    22,
    (t) => [7.71 * wave(tau * t), 57.16, 7.41 * Math.cos(tau * t)],
    0.27,
  )
  if (
    !formal &&
    !wrap &&
    !has(
      'mint',
      'comet',
      'bridge',
      'engineer',
      'outpost',
      'pilot',
      'hound',
      'tracker',
      'amber',
      'skin-lucky',
      'skater',
    )
  ) {
    const top = id === 'medic' ? 52.4 : 34
    trace(p, edge, 18, (t) => front(0, mix(top, 56, t), 0.18), 0.48)
    if (fine) trace(p, steel, 18, (t) => front(0, mix(top, 56, t), 0.64), 0.13)
    pull(p, front(0, top, 1.16), -0.1, metal)
  }
  const neck = (u: number, v: number): V => {
    const a = mix(0.73 + 0.07 * v, 2 * pi - 0.73 - 0.07 * v, u)
    const y = 46 + v * (11.24 - 1.38 * Math.cos(a)) - 2.18 * Math.cos(a)
    const r = 13.61 - 0.52 * v + 1.09 * wave(a * 2 + 0.9) * v
    return [wave(a) * r, y, Math.cos(a) * (r + 2.75 - 2.59 * v)]
  }
  panel(p, cols, 6, neck, facing, false, shadow)
  trace(p, formal || wrap ? metal : trim, 34, (t) => neck(t, 1), 0.33)
  for (const u of [0, 1]) {
    const d = u ? -1 : 1
    const outer = (t: number) => front(d * mix(6.67, 9.67, t), mix(43, 55.68, t), mix(1.38, 2.63, t))
    const facingEdge = (t: number) => along(neck(u, t), outer(t), 0.21)
    panel(p, 4, 12, (s, t) => along(neck(u, t), outer(t), s), facing, d < 0, edge)
    trace(p, formal ? metal : edge, 10, (t) => neck(u, t), 0.38)
    if (fine) trace(p, blend(facing, ivory, 0.35), 10, facingEdge, 0.127)
    stud(neck(u, 0.76), 0.62)
  }
  if (fine) trace(p, satin, 34, (t) => neck(t, 0.875), 0.088)
  if (inset && !armoured) {
    for (const d of sides) {
      const lapel = (u: number, v: number): V => {
        const y = mix(formal ? 24 : 34, 54.15, v)
        const w =
          wave(pi * v * 0.83) ** 0.79 * (formal ? 5.9 : 4.18) * (formal && v > 0.71 && v < 0.8 ? 0.48 : 1)
        const a = openingAngle(y) + (u * w) / width(y)
        return point(d * a, y, 0.98 + 1.19 * wave(u * pi * 0.73) + 0.93 * v)
      }
      panel(
        p,
        6,
        fine ? 24 : 9,
        lapel,
        (u) => blend(facing, blend(facing, ivory, 0.18), wave(u * pi)),
        d < 0,
        edge,
      )
      trace(p, formal || wrap ? metal : trim, 20, (t) => lapel(1, t), 0.29)
      if (fine) trace(p, edge, 19, (t) => lapel(0.86, t), 0.094)
    }
  }
  if (formal || wrap) {
    for (const d of sides)
      for (let i = 0; i < 3; i++) {
        const h = 17 + 6 * i
        stud(front(build * d * (3.76 + 0.58 * i), h, 1.14), 0.85)
      }
    if (formal) {
      const tie = has('skin-ace', 'skin-radar', 'heart') ? 0xa71938 : has('clock') ? 0x138882 : trim
      applique(
        tie,
        [
          [-1, 49],
          [-2, 40],
          [0, 34],
          [2, 40],
          [1, 49],
        ],
        1.18,
      )
      for (const d of sides)
        applique(
          has('lark', 'dealer', 'judge', 'skin-radar') ? ivory : shirt,
          [
            [0.3, 51],
            [3, 45],
            [7, 50],
            [5, 55],
          ],
          1.37,
          d,
        )
      p.box(tie, front(0, 50, 1.8), [3.7, 3.9, 1.86], [0, 0, 0.78])
      stud(front(0, 50, 2.78), 1.09)
      if (has('helm', 'skin-radar', 'copper', 'radar', 'heart', 'judge', 'clock', 'lark', 'crane')) {
        for (const d of sides) {
          for (let j = 0; j < 2; j++)
            trace(
              p,
              metal,
              13,
              (t) => front(d * build * mix(2.6, 15, t), 46 + 4 * t - wave(pi * t) * (4.8 + j * 2.22), 3.57),
              0.22,
            )
          if (has('helm', 'skin-radar', 'copper')) {
            p.oval(brass, [d * 16.4 * build, 52, 0.6], [6.25, 2.1, 7.93], [0.2, 0, -d * 0.25])
            for (let j = -2; j <= 2; j++)
              p.stroke(metal, [
                [d * 18 * build, 51.7, j * 2.43, 0.62],
                [d * 20.5 * build, 49, j * 2.52, 0.76],
                [d * 21.4 * build, 45, j * 2.48, 0.6],
              ])
          }
        }
      }
    } else {
      for (const d of sides) {
        const sash = (u: number, v: number) =>
          front(d * build * (mix(-11.62, 7, v) + u * 4.62), 16 + 37 * v, 1.24 + u * 0.33 + (d > 0 ? 0.87 : 0))
        panel(p, 5, 19, sash, d === 1 ? facing : shadow, d < 0)
        trace(p, metal, 23, (t) => sash(0.04, t), 0.28)
      }
    }
  } else if (!armoured) {
    if (!gap && fine)
      for (let j = 0; j < 29; j++) p.box(steel, front(0, 10 + j * 0.81, 1.29), [0.94, 0.32, 0.25])
    if (cut === 'hoodie' || has('lucky', 'skater', 'vanguard', 'courier', 'skin-scout')) {
      for (const d of sides) {
        const [x, y, z] = front(8.85 * d * build, 48, 3.25)
        stud([x, y, z], 1.16)
        stud([x, y, z + 0.5], 0.64, ink)
        const end = front(10 * d * build, 31 + d * 3, 4)
        p.flow('cloth', y - 0.3, end[1] - 6, () => {
          curve(p, piping, [[x, y, z + 0.72], [x + d, 43, z + 2.14], [x - d, 39, z + 4.12], end], 0.32)
          p.finish('metal', () => {
            p.box(metal, end, [1.1, 3.45, 1.32], [0, 0, 0.16 * d])
            if (fine)
              p.box(edge, [end[0] + d * 0.11, end[1] - 0.71, end[2]], [1.2, 0.41, 1.43], [0, 0, 0.16 * d])
          })
        })
      }
    }
  }
  // The load-bearing harness is separate from the shirt. The same webbing
  // anchors the flight suit, safety bib, and cross-body satchel.
  const bib = has('engineer', 'bridge')
  const sling = has(
    'guide',
    'lucky',
    'scout',
    'mint',
    'amber',
    'bandage',
    'crane',
    'lens',
    'courier',
    'skin-scout',
    'sleeper',
    'sonar',
    'ink',
  )
  const web =
    armoured ||
    bib ||
    has('pilot', 'flame', 'medic', 'rime', 'lynx', 'outpost', 'vanguard', 'nova', 'bandage', 'sleeper')
  const webbing =
    id === 'mint'
      ? 0xd64367
      : id === 'lucky'
        ? 0x3a3247
        : id === 'bridge'
          ? 0x563726
          : has('crane')
            ? trim
            : has('amber', 'lens', 'compass')
              ? 0x5a302b
              : id === 'engineer'
                ? 0x1e3736
                : ink
  if (bib) {
    const apron = (u: number, v: number) => front((u - 0.5) * mix(28, 22, v) * build, 9 + v * 30, 1.06)
    panel(p, 12, 20, apron, has('bridge') ? base : shirt)
    trace(p, metal, 14, (t) => apron(t, 0.98), 0.19)
    applique(
      blend(shirt, ivory, 0.12),
      [
        [-7, 32],
        [7, 32],
        [7, 25],
        [0, 22],
        [-7, 25],
      ],
      1.67,
    )
    for (let j = 0; j < 2; j++)
      p.box(j ? trim : metal, front(-4 + j * 2, 32, 2.1), [1.3, 4.5, 0.95], [0, 0, 0.12])
  }
  if (armoured) {
    p.finish('metal', () => {
      for (const d of sides) {
        const facet = (tint: number, outline: XY[], r: number) => applique(tint, outline, r, d)
        for (let i = 0; i < 3; i++) {
          const h = 11 + i * 5.2
          facet(
            i % 2 ? tone : shadow,
            [
              [0.5, h],
              [10, h + 1.2],
              [13, h + 6],
              [1, h + 5],
            ],
            2,
          )
          if (fine)
            facet(
              steel,
              [
                [2, h + 1],
                [8, h + 1.5],
                [8, h + 2],
                [2, h + 1.4],
              ],
              2.32,
            )
        }
        facet(
          edge,
          [
            [0, 28],
            [14, 31],
            [17, 38],
            [14, 44],
            [8, 46],
            [0, 42],
          ],
          2.8,
        )
        facet(
          tone,
          [
            [0.5, 30],
            [12, 32],
            [16, 38],
            [13.6, 44],
            [9, 45],
            [1, 41],
          ],
          3.38,
        )
        facet(
          blend(satin, base, 0.5),
          [
            [1, 40.5],
            [10, 45],
            [13, 43.7],
            [8, 39.6],
            [1.1, 37],
          ],
          3.93,
        )
        facet(
          edge,
          [
            [2, 32],
            [12, 35],
            [10, 37],
            [2, 34],
          ],
          4.16,
        )
        p.finish('glow', () =>
          facet(
            light,
            [
              [3, 33],
              [10, 35],
              [8, 35.5],
              [3, 34],
            ],
            4.65,
          ),
        )
      }
    })
  }
  const beltY = wrap ? 12 : formal ? 10 : 7
  const strap = (d: number, cross = false) => {
    const strapWidth = cross ? (id === 'sonar' ? 8.45 : 4.61) : 3.57
    const lift = cross ? 3.32 : armoured ? 3.46 : 2.55
    const start = bib && !cross ? 36 : id === 'mint' ? 16 : beltY
    const center = (y: number) =>
      cross
        ? mix(id === 'mint' ? -5 : -13, 13, (y - start) / (53 - start))
        : mix(bib ? 9 : 8, 12.85, (y - start) / (53 - start))
    const at = (u: number, v: number, r = 0) => {
      const y = mix(start, 53, v)
      return front(d * center(y) * build + (u - 0.5) * strapWidth, y, lift + r)
    }
    panel(p, 4, fine ? 32 : 12, (u, v) => at(u, v), cross && id === 'sonar' ? 0x17839d : webbing, false, edge)
    for (const u of [0, 1]) {
      trace(p, ink, 26, (t) => at(u, t), 0.24)
      if (fine) trace(p, bib ? metal : steel, 28, (t) => at(u ? 0.89 : 0.11, t, 0.12), 0.089)
    }
    // Fold the webbing over the shoulder and continue down the spine.
    const endAngle = (cross ? -1 : 1) * d * 0.84
    const over = (u: number, t: number, r = 0): V => {
      const a = at(u, 1, r)
      const y = 50 - 41 * t

      const z0 = point(pi - d * 0.66 - ((u - 0.5) * strapWidth) / 17, 48, 1.73)
      const knots: V[] = [a, [a[0], 54.64 + r, 1.6], [a[0] * 0.94, 54.08 + r, -5.86], z0]
      if (t < 0.22) return path(knots, t / 0.22)
      const ratio = (t - 0.22) / 0.78
      return point(
        pi - mix(d * 0.66, endAngle, ratio) - ((u - 0.5) * strapWidth) / width(y),
        48 - 39 * ratio,
        1.72 + r,
      )
    }
    panel(p, 3, fine ? 19 : 8, (u, v) => over(u, v), webbing, false, edge)
    if (fine) for (const d of [0.09, 0.91]) trace(p, steel, 22, (t) => over(d, t, 0.12), 0.098)
    const cy = cross ? 0.57 : bib ? 0.29 : 0.44
    const [x, y, z] = at(0.5, cy, 0.41)
    const yaw = cross ? 0 : d * 0.38,
      tilt = cross ? -d * 0.5 : -d * 0.1
    if (!armoured) {
      buckle(p, [x, y, z], strapWidth + 1.14, 3.69, tilt, yaw)
      p.box(metal, [x, y, z], [strapWidth + 0.6, 0.58, 0.62], [0, yaw, tilt])
    }
    if (!cross && fine) {
      for (let j = 0; j < 2; j++) {
        const [x, y, z] = at(0.5, cy + 0.15 + j * 0.054, 0.14)
        p.box(webbing, [x, y, z], [strapWidth + 0.7, 1.56, 1.37], [0, yaw, tilt])
        p.box(trim, [x, y, z + 0.75], [strapWidth, 0.34, 0.29], [0, yaw, tilt])
      }
    }
  }
  if (web) for (const d of sides) strap(d)
  if (sling || id === 'sunrise')
    strap(has('lucky', 'sunrise', 'scout', 'mint', 'crane', 'ink') ? 1 : -1, true)
  if (fine) {
    // Pins sit on the visible layer. A hard suit has a central mount,
    // workwear uses the harness and dress coats use the free lapel.
    const sign = has('sunrise', 'lucky', 'scout', 'mint', 'crane', 'ink', 'sonar') ? -1 : 1
    if (armoured) {
      lapelPin(p, look.role, front(0, 38.49, 4.36), 0, metal, 1.02)
    } else if (web) {
      const y = bib ? 42.13 : 38.55
      const x = mix(bib ? 9 : 8, 12.85, (y - (bib ? 36 : beltY)) / (53 - (bib ? 36 : beltY)))
      lapelPin(p, look.role, front(x * build, y, 3.32), 0.47, metal, 0.88, -0.13)
    } else if (formal || wrap) {
      const opposite = has(
        'clock',
        'moon',
        'dealer',
        'heart',
        'radar',
        'judge',
        'skin-ace',
        'kite',
        'doctor',
        'sonar',
      )
      const y = opposite ? 40.21 : 38.62
      const d = opposite ? -1 : sign
      const a = openingAngle(y) + (formal ? 0.166 : 0.23)
      lapelPin(p, look.role, point(d * a, y, 3.14), 0.86 * d * a, metal, 1.02, -0.27 * d)
    } else {
      lapelPin(p, look.role, front(11.58 * sign * build, 40.09, 1.43), sign * 0.57, metal, 0.9, -sign * 0.11)
    }
  }
  // Belt and cinched sash. Two reinforced edges prevent the shirt showing
  // through the top of the belt when viewed from the station camera.
  const broad = wrap || has('lamp', 'rime', 'guard', 'tide', 'flame', 'bridge', 'judge')
  const waist = (u: number, v: number, r = 0) =>
    point(
      u * tau,
      beltY + (v - 0.5) * (broad ? 6.65 : 4.62) - Math.cos(u * tau) * 0.44,
      r + (armoured ? 2.45 : 1.45),
    )
  const beltColor = wrap ? trim : formal ? blend(edge, shirt, 0.47) : webbing
  if (!ribbing) {
    panel(p, cols, 4, (u, v) => waist(u, v), beltColor)
    for (const v of [0, 1]) {
      panel(p, cols, 1, (u, w) => waist(u, v, -1.94 * w), edge, !v)
      trace(p, formal || wrap ? metal : ink, 32, (t) => waist(t * 0.999, v), 0.24)
      if (fine) trace(p, formal ? brass : steel, 40, (t) => waist(0.999 * t, v ? 0.91 : 0.09, 0.12), 0.065)
    }
    for (const d of sides) {
      for (const s of [0.057, 0.216, 0.407]) {
        const a = s * d * tau
        p.box(edge, waist(s * d, 0.5, 0.31), [1.62, broad ? 7.53 : 5.72, 0.91], [0, a, 0])
        if (fine) p.box(beltColor, waist(s * d, 0.5, 0.8), [1.09, broad ? 7 : 5, 0.24], [0, a, 0])
      }
    }
    const center = waist(0, 0.5, 0.94)
    p.box(ink, center, [6.9, 5.02, 1.03])
    if (wrap || has('sonar', 'heart', 'moon', 'helm', 'nova')) {
      stud([center[0], center[1], center[2] + 0.49], 3.54)
      stud([center[0], center[1], center[2] + 1.45], 2.71, edge)
      p.box(light, [0, center[1], center[2] + 2.57], [2.61, 2.61, 0.75], [0, 0, 0.785])
    } else {
      buckle(p, [0, center[1], center[2] + 0.69], 6.96, 5.06, 0, 0, 1.4)
      p.box(metal, [0, center[1], center[2] + 0.58], [1.33, 4.54, 0.82])
    }
  } else {
    const binding = (u: number, v: number) => point(tau * u, 5 + 4.84 * v, 0.74 + wave(v * pi) * 0.26)
    panel(p, cols, 4, binding, id === 'mint' ? 0x83aa43 : shadow)
    for (const v of [0, 1]) trace(p, edge, 28, (t) => binding(t, v), 0.29)
    if (fine)
      for (let j = 0; j < 36; j++)
        trace(p, id === 'mint' ? 0xbdd071 : tone, 3, (t) => binding(j / 36 - 0.25, t), 0.107)
  }
  // Loose webbing on cropped coats. The loop stays fixed to the belt while
  // the unthreaded end turns outwards behind the hip. This keeps the cloth
  // moving independently of the rigid oxygen bottles and tool carriers.
  if (
    !tail &&
    (!ribbing || id === 'tracker') &&
    cut !== 'hoodie' &&
    !has('pilot', 'mint', 'outpost', 'skin-scout')
  ) {
    const d = has('amber', 'infra', 'engineer', 'bridge', 'bastion') ? 1 : -1
    const start = waist(0.318 * d, 0.29, 0.24)
    const [x, y, z] = start
    const webLength = armoured ? 22.4 : 18.25
    const band = (u: number, t: number, offset = 0): V => {
      const w = (u - 0.5) * (armoured ? 3.37 : 2.94),
        a = t * 2.61 + 0.37
      return [
        x + d * (3.63 * wave(t * pi) + 4.78 * t) + w * Math.cos(a) + wave(a) * offset,
        y - webLength * t + 0.21 * w,
        z - 9.41 * t + wave(t * 5) * 0.43 + w * wave(a) - Math.cos(a) * offset,
      ]
    }
    p.box(edge, start, [3.97, 2.52, 2.93], [0, -d * 0.45, 0])
    p.flow('cloth', y - 0.88, y - webLength, () => {
      panel(
        p,
        3,
        fine ? 16 : 6,
        (u, t) => band(u, t),
        (u, t) => blend(webbing, shadow, 0.51 + 0.34 * wave(t * 8)),
        false,
        edge,
      )
      for (const side of sides)
        panel(p, 3, 3, (u, v) => band(u, 0.71 + 0.11 * v - 0.062 * u, side * 0.16), light, side < 0)
      if (fine) {
        trace(p, blend(metal, edge, 0.37), 17, (t) => band(0.94, t), 0.125)
        trace(p, ink, 17, (t) => band(0.01, t), 0.181)
        trace(p, metal, 4, (t) => band(t, 0.952), 0.24)
      }
    })
  }
  // A rounded shell sewn around a central welt. The fitted front flap gets
  // its own rolled binding and a zipper. All decoration follows the yaw
  // and tilt of the bag at the hip.
  const bag = (d: number, w: number, h: number, dye: number, y: number) => {
    const citrus = id === 'mint',
      aid = id === 'medic',
      music = id === 'lucky'
    const pack = citrus || aid || id === 'scout'
    const yaw = d * (citrus ? 0.44 : aid ? 0.61 : music ? 0.46 : 0.84),
      tilt = (pack ? -0.18 : music ? 0.14 : 0.056) * d
    const [x, , z] = point(yaw, 8, citrus ? 4.62 : music ? 5.31 : 2.47)
    const at = (u: number, v: number, q: number): V => {
      const du = u * Math.cos(tilt) - v * wave(tilt)
      return [
        x + du * Math.cos(yaw) + q * wave(yaw),
        y + v * Math.cos(tilt) + u * wave(tilt),
        z - du * wave(yaw) + q * Math.cos(yaw),
      ]
    }
    const rot: V = [0, yaw, tilt]
    const pink = 0xd32e61,
      berry = 0x972542,
      aloe = 0xb4cd4b
    if (music) {
      // Portable music player with a quartered, coloured jog wheel and
      // the coiled headphone lead running back to the neck.
      p.box(ink, at(0, 0, 0.75), [w, h, 3.1], rot, 0.18)
      p.box(dye, at(0, 0, 1.86), [w - 0.5, h - 0.38, 1.89], rot)
      p.box(steel, at(0, 0, 2.84), [w - 0.97, h - 0.94, 0.31], rot)
      p.box(ink, at(0, 0.47, 3.04), [w - 1.64, h * 0.64, 0.33], rot)
      p.oval(0xce376c, at(0, 0.44, 3.59), [3.32, 3.32, 0.37], rot)
      p.finish('metal', () => p.oval(0xbfc6e6, at(0, 0.44, 3.86), [2.61, 2.61, 0.24], rot))
      p.oval(ink, at(0, 0.44, 4.04), [0.61, 0.61, 0.23], rot)
      for (let j = 0; j < 5; j++) p.box(ink, at(-2.2 + j * 1.1, -4.73, 3.1), [0.47, 0.94, 0.24], rot)
      const wire: V[] = [
        at(w * 0.5, -2.51, 1.62),
        [-3, -1.47, 20.62],
        [4, 0.1, 20.43],
        [7.6, 9, 17.16],
        [6.11, 19, 17.48],
        [5.53, 32, 18.2],
        [7, 44, 16.76],
        [7.51, 53, 11],
        [8, 57, 5],
      ]
      curve(p, 0x40245f, wire, 0.46)
      if (fine)
        for (let j = 0; j < 42; j++)
          p.oval(j % 2 ? 0x894bc5 : 0x6733a9, path(wire, j * 0.0126), [0.64, 0.64, 0.67])
      return
    }
    const rounded = (q: number) => Math.sign(q) * Math.abs(q) ** (pack ? 0.58 : 0.39)
    const depth = pack ? 4.12 : 3.13
    const wall = (u: number, v: number, r = 0): V => {
      const a = u * tau,
        t = 2 * v - 1
      return at(
        (w * 0.5 - 0.82 * t ** 6 + r) * rounded(wave(a)),
        t * h * 0.5,
        2.24 + (depth - 0.56 * t ** 4 + r) * rounded(Math.cos(a)),
      )
    }
    const n = fine ? 28 : 12
    panel(p, n, fine ? 10 : 4, (u, v) => wall(u, v), dye)
    for (const end of [0, 1]) {
      panel(
        p,
        n,
        2,
        (u, v) => along(wall(u, end), at(0, (end - 0.5) * h, 2.34), v),
        blend(dye, ink, 0.21),
        !end,
      )
      trace(p, edge, n, (t) => wall(0.999 * t, end), 0.25)
    }
    const cover = (u: number, v: number, r = 0): V => {
      const x = (u - 0.5) * w,
        y = (v - 0.5) * h
      return at(
        x * (0.97 - 0.074 * (2 * v - 1) ** 4),
        y,
        2.73 + depth - 0.88 * (2 * u - 1) ** 4 - 0.62 * (2 * v - 1) ** 4 + r,
      )
    }
    panel(p, fine ? 12 : 6, 5, (u, v) => cover(u, v), dye)
    for (const i of [0, 1]) trace(p, citrus ? aloe : edge, 12, (t) => cover(i, t, 0.12), 0.28)
    trace(p, citrus ? aloe : edge, 15, (t) => cover(t, 0, 0.12), 0.28)
    if (citrus || aid) {
      trace(p, edge, 12, (t) => cover(t, 0.79, 0.18), 0.52)
      trace(p, citrus ? ivory : steel, 12, (t) => cover(t, 0.79, 0.58), 0.19)
      pull(p, cover(0.79, 0.79, 0.61), -0.22, aid ? 0xc3c6dc : bone)
      if (citrus) {
        for (const [cx, cy, rad] of [
          [0.65, 0.34, 4.05],
          [0.19, 0.28, 2.24],
        ]) {
          const fruit = (a: number, k: number, r: number) =>
            cover(cx + (wave(a) * rad * k) / w, cy + (Math.cos(a) * rad * k) / h, r)
          const center = fruit(0, 0, 0.52)
          p.oval(bone, center, [rad, rad, 0.31], rot)
          for (let j = 0; j < 7; j++) {
            const a = (tau * j) / 7
            panel(
              p,
              3,
              1,
              (u, v) => fruit(a + 0.07 + u * 0.74, 0.12 + v * 0.76, 0.92),
              j % 2 ? 0xfb5c6f : 0xd0254d,
            )
          }
          trace(p, aloe, 18, (t) => fruit(t * 6.277, 1.025, 0.72), 0.24)
        }
        const knot = at(w * 0.43, h * 0.49, 5.8)
        for (const sign of sides) {
          const loop = (u: number, v: number): V => {
            const a = 6.28 * v,
              dx = (1 - Math.cos(a)) * 2.85
            return [
              knot[0] + dx,
              knot[1] + sign * (1.62 * wave(a) + 0.59 * dx),
              knot[2] + 4.25 * (u - 0.5) + 0.28 * dx,
            ]
          }
          panel(p, 3, 14, loop, pink, false, berry)
          trace(p, 0xff8599, 12, (t) => loop(1, t), 0.116)
        }
        stud(knot, 1.64, pink)
      } else {
        for (const j of [0, 1]) p.box(bone, cover(0.38, 0.36 + j * 0.17, 0.62), [w * 0.65, 1.25, 0.43], rot)
        p.box(steel, cover(0.64, 0.33, 1.07), [2.18, 6.79, 0.81], rot)
        p.box(ink, cover(0.64, 0.46, 1.65), [2.94, 2.51, 0.57], rot)
      }
    } else {
      const flap = (u: number, v: number) => cover(u, 0.42 + 0.56 * v, 0.87)
      panel(p, 9, 4, flap, id === 'guide' ? tone : blend(dye, ivory, 0.1), false, edge)
      trace(p, edge, 11, (t) => flap(t, 0.01), 0.27)
      p.box(webbing, at(0, -0.6, depth + 4.2), [2.37, h * 0.91, 0.59], rot)
      p.box(metal, at(0, -0.47, depth + 4.62), [3.74, 2.37, 0.71], rot)
      p.box(edge, at(0, -0.47, depth + 5.02), [2.1, 0.85, 0.28], rot)
      if (fine) for (const j of sides) stud(flap(0.5 + j * 0.35, 0.17), 0.42)
      if (id === 'guide')
        for (const j of [0, 1]) trace(p, trim, 9, (t) => cover(t, 0.56 + j * 0.29, 1.21), 0.45)
    }
  }
  if (id === 'sunrise') bag(-1, 14, 11.1, 0xa17342, 4.2)
  else if (id === 'lucky') bag(-1, 9.83, 12.5, 0xb61a5b, 1.45)
  else if (id === 'mint') bag(-1, 18.3, 12.3, 0xd5385b, 13.8)
  else if (id === 'medic') {
    bag(-1, 15.6, 11.72, 0x244caa, -3.76)
    for (const x of [-6.53, -12.72])
      p.box(ink, [x, 2.77, 11.83 + 0.45 * (x + 6.53)], [2.32, 9.72, 2.17], [0, -0.43, 0.08])
  } else if (sling && id !== 'sonar' && id !== 'ink') {
    const sign = has('scout', 'crane') ? -1 : 1
    const accent = has('crane') ? 0xd94f77 : id === 'scout' ? 0xfcb527 : id === 'lens' ? 0x84452f : shadow
    bag(sign, has('lens', 'courier', 'guide', 'scout') ? 14.9 : 12.57, 11.8, accent, 4.25)
  } else if (web || has('fox', 'skin-radar', 'compass', 'tracker', 'lamp', 'doctor', 'copper', 'hound')) {
    bag(1, 8.4, 9.83, shadow, 5.43)
    if (has('engineer', 'guard', 'vanguard', 'flame', 'rime', 'tide', 'pilot', 'sleeper'))
      bag(-1, 7.5, 9.46, webbing, 5.91)
  }
  if (id === 'lucky')
    p.flow('cloth', 4, -24, () => {
      // Each knife pleat folds back under its neighbour. The twin woven
      // stripes on the lower hem follow every crease and return.
      const count = 16
      panel(
        p,
        32,
        5,
        (u, v) => {
          const a = u * tau,
            t = 1 - v
          return [wave(a) * (15.1 + 8.6 * t), 8.65 - 24.9 * t, Math.cos(a) * (11.71 + 6.02 * t) + 0.55 * t]
        },
        0x221d38,
        false,
        ink,
      )
      for (let i = 0; i < count; i++) {
        const drape = (u: number, v: number, r = 0): V => {
          const a = ((i + u + v * 0.09 - 0.34) * tau) / count,
            t = 1 - v
          const fold = wave(pi * u) * 0.81 + (u - 0.5) * 1.14
          const radius = (1 + t) * fold + t * 0.8 * wave(6 * a) + r
          return [
            wave(a) * (15.92 + 9.62 * t + radius),
            9 - 27.6 * t + t * (1.33 * wave(3 * a - 0.4) - 1.91 * Math.cos(a)),
            Math.cos(a) * (12.18 + t * 6.93 + radius) + 0.55 * t,
          ]
        }
        const under = (v: number): V => drape(1, v, -1.14 * (2 - v))
        panel(
          p,
          fine ? 4 : 2,
          fine ? 6 : 3,
          (u, v) => drape(u, v),
          (u) => blend(0x241c34, 0x51456c, u),
          false,
          ink,
        )
        panel(p, 1, 4, (u, v) => along(drape(1, v), under(v), u), ink, false, ink)
        for (const v of [0.07, 0.148])
          panel(p, fine ? 5 : 2, 1, (u, t) => drape(u, v + t * 0.041, 0.19), 0x94809c)
        if (fine) {
          trace(p, 0x1f1732, 8, (t) => drape(0.991, t, 0.11), 0.162)
          trace(p, 0x9283a2, 8, (t) => drape(0.944, t, 0.1), 0.064)
        }
      }
      p.box(ink, [14, -7, 10.82], [2.61, 24, 1.12], [0, 0.47, 0.34])
      buckle(p, [14, -7, 11.45], 3.69, 3.23, 0.34, 0.47)
    })
  // Wind-blown, split tails. The lower edge has a different length at the
  // side and centre back. The lining is visible from in front of the knees.
  if (tail)
    p.flow('cloth', 5, -Math.max(15, tail), () => {
      for (const d of sides) {
        const skirt = (u: number, v: number, r = 0): V => {
          const t = 1 - v,
            fullness = clamp(tail / 28)
          const a = d * mix(0.53 + t * 0.34, pi - 0.38 * t * t, u)
          const s = wave(a),
            c = Math.cos(a)
          const y = mix(
            -tail * (0.42 + 0.58 * wave(pi * 0.73 * u)) + 0.074 * tail * wave(u * 4 * pi + d),
            7,
            v,
          )
          const ripple = t * (2.71 * wave(20 * u + v * 2) + 1.48 * wave(9 * u - v * 2)) + r
          const x =
            s * (width(7) + 1.05 + (4.26 + 6.96 * fullness) * t + 2.87 * wave(pi * t) + ripple) +
            3.6 * fullness * t * t
          const z = c * (thickness(7) + 1.06 + 8.72 * t + ripple) - t * t * 7.95 * fullness
          return [x, y, z]
        }
        p.finish(formal || wrap ? 'satin' : 'matte', () =>
          panel(
            p,
            fine ? 22 : 10,
            fine ? 16 : 6,
            (u, v) => skirt(u, v),
            (u, v) => blend(shadow, tone, 0.68 + 0.39 * wave(20 * u + v * 2) - 0.26 * v ** 5),
            d < 0,
            blend(facing, ink, 0.46),
          ),
        )
        trace(p, piping, 24, (t) => skirt(t, 0.046, 0.11), 0.3)
        trace(p, edge, 18, (t) => skirt(0.006, t, 0.14), 0.39)
        if (fine) {
          trace(p, satin, 27, (t) => skirt(t, 0.078, 0.15), 0.094)
          trace(p, metal, 24, (t) => skirt(0.025, t, 0.17), 0.125)
          if (formal || wrap) {
            const border = (t: number, h: number) =>
              skirt(0.028 + t * 0.31, 0.112 + h + 0.073 * wave(t * pi * 2), 0.37)
            trace(p, blend(metal, tone, 0.32), 16, (t) => border(t, 0), 0.216)
            trace(p, metal, 16, (t) => border(t, 0.047), 0.113)
            for (const u of [0.041, 0.103]) {
              const height = (u - 0.028) / 0.31
              const peak = 0.235 + 0.073 * wave(height * pi * 2)
              panel(
                p,
                2,
                2,
                (s, v) => {
                  const w = 0.017 * (1 - Math.abs(v - 0.5) * 2)
                  return skirt(u + (s - 0.5) * 2 * w, peak + 0.111 * v, 0.42)
                },
                metal,
                d < 0,
              )
            }
          }
        }
      }
    })
  if (back === 'mantle' || has('kite', 'heart', 'judge', 'sunrise', 'lark'))
    p.flow('cloth', 46, -14, () => {
      const outer = id === 'skin-lens' ? 0xf6dcac : tone
      const inner = id === 'skin-lens' ? 0x925032 : shadow
      const cape = (u: number, v: number, r = 0): V => {
        const s = (u - 0.5) * 2,
          t = 1 - v,
          f = wave(t * 1.42)
        const fold = wave(12 * s + v * 1.34) * t * 3.6 + 1.4 * wave(5 * s - v * 2.42) * f
        return [
          s * (15.4 * build + f * 17.9) + f * f * 8.72,
          mix(-18 + 17.65 * s * s + 3.22 * wave(8 * s), 53 - 4 * s * s, v),
          -7.72 - 19.2 * f + 6.1 * s * s - 5.13 * wave(t * pi) - fold - r,
        ]
      }
      p.finish('satin', () =>
        panel(
          p,
          fine ? 34 : 12,
          fine ? 18 : 7,
          (u, v) => cape(u, v),
          (u, v) => blend(inner, outer, 0.68 + 0.39 * wave(u * 24 + v * 3) - 0.24 * v ** 4),
          true,
          blend(facing, ink, 0.26),
        ),
      )
      trace(p, metal, 29, (t) => cape(t, 0.048, 0.17), 0.46)
      for (const d of [0, 1]) trace(p, metal, 20, (t) => cape(d, t), 0.39)
      if (fine) {
        // The embroidery is sampled directly on the pleats. Its intersections
        // and the free edge pick up the same displacement as the cape.
        const stitch = (u: number, v: number) => cape(u, v, 0.48)
        const silk = blend(metal, tone, 0.36)
        const arc = (
          x: number,
          y: number,
          w: number,
          h: number,
          start: number,
          end: number,
          r: number,
          dye: number,
        ) => {
          trace(
            p,
            dye,
            24,
            (t) => {
              const a = mix(start, end, t)
              return stitch(x + w * Math.cos(a), y + h * wave(a))
            },
            r,
          )
        }
        const line = (x: number, y: number, x2: number, y2: number, dye: number, r: number) => {
          const samples = Math.ceil(36 * Math.max(Math.abs(x2 - x), Math.abs(y2 - y)))
          trace(p, dye, samples, (t) => stitch(mix(x, x2, t), mix(y, y2, t)), r)
        }
        p.finish('satin', () => {
          // Framed lower border and paired diamonds on each fold.
          trace(p, silk, 35, (t) => stitch(t, 0.111 + 0.015 * wave(pi * t)), 0.23)
          for (const d of sides) {
            const u = d < 0 ? 0.026 : 0.974
            trace(p, silk, 21, (t) => stitch(u, t), 0.2)
            for (let k = 0; k < 5; k++) {
              const center = 0.5 + d * (0.117 + 0.078 * k)
              const lo = 0.049 + Math.abs(0.5 - center) * 0.027
              line(center - 0.026, 0.081, center, lo, metal, 0.24)
              line(center, 0.114, center - 0.026, 0.081, metal, 0.24)
              line(center + 0.026, 0.081, center, lo, metal, 0.24)
              line(center, 0.114, center + 0.026, 0.081, metal, 0.24)
            }
          }
          if (id === 'moon') {
            arc(0.5, 0.453, 0.196, 0.164, 0.59, 5.22, 0.66, metal)
            arc(0.58, 0.498, 0.149, 0.172, 0.97, 4.86, 0.48, silk)
            for (const [x, y, k] of [
              [0.56, 0.47, 1],
              [0.682, 0.558, 0.58],
              [0.668, 0.384, 0.4],
            ]) {
              line(x, y - 0.066 * k, x, y + 0.066 * k, light, 0.46 * k)
              line(x - 0.051 * k, y, x + 0.051 * k, y, light, 0.46 * k)
            }
          } else if (id === 'radar' || id === 'skin-radar' || id === 'helm') {
            for (let i = 0; i < 3; i++) {
              arc(0.5, 0.454, 0.073 + 0.068 * i, 0.054 + 0.052 * i, -1.47, 4.57, 0.28 + 0.07 * i, silk)
            }
            for (const d of sides) {
              line(0.5, 0.45, 0.5 + 0.292 * d, 0.464, metal, 0.31)
              line(0.5, 0.45, 0.5, 0.45 + d * 0.207, metal, 0.37)
            }
            if (id === 'radar') line(0.5, 0.45, 0.695, 0.577, light, 0.75)
            else {
              for (const d of sides) {
                line(0.5, 0.24, 0.5 + 0.044 * d, 0.424, metal, 0.5)
                line(0.5, 0.66, 0.5 + 0.044 * d, 0.424, metal, 0.5)
              }
            }
          } else if (id === 'heart') {
            for (const d of sides) {
              arc(0.5 + 0.099 * d, 0.497, 0.1 * d, 0.09, 0.02, 3.03, 0.58, metal)
              trace(p, metal, 12, (t) => stitch(0.5 + 0.2 * d * (1 - t * t), 0.497 - 0.22 * t), 0.51)
              line(0.5, 0.332, 0.5 + 0.1 * d, 0.45, silk, 0.34)
              line(0.5 + 0.1 * d, 0.45, 0.5, 0.594, silk, 0.34)
            }
          } else if (id === 'judge') {
            // Hanging scales with a central sword.
            line(0.5, 0.26, 0.5, 0.648, metal, 0.53)
            line(0.415, 0.562, 0.585, 0.562, silk, 0.48)
            for (const d of sides) {
              line(0.5, 0.533, 0.5 + d * 0.175, 0.546, metal, 0.39)
              line(0.5, 0.223, 0.5 + d * 0.034, 0.302, silk, 0.41)
              const pivot = 0.5 + d * 0.155
              arc(pivot, 0.407, 0.083, 0.044, pi, tau, 0.49, metal)
              for (const s of sides) line(pivot, 0.546, pivot + s * 0.083, 0.407, silk, 0.31)
            }
          } else {
            for (const d of sides) {
              for (let k = 0; k < 3; k++) {
                const y = 0.35 + k * 0.047
                line(0.5, y, 0.5 + d * (0.174 + k * 0.052), y + 0.138, metal, 0.54)
                line(0.5 + d * (0.172 + k * 0.052), y + 0.138, 0.5 + d * 0.064, y + 0.096, silk, 0.34)
              }
            }
            line(0.5, 0.265, 0.5, 0.584, light, 0.36)
          }
        })
      }
    })
  if (back === 'hood' || has('scout', 'skin-scout', 'rime', 'medic', 'courier', 'bandage')) {
    const hood = (u: number, v: number): V => {
      const a = pi * (0.39 + 1.22 * u)
      const r = 12.17 + 6.82 * wave(pi * (v + 0.06)) + 1.24 * wave(5 * a - v * 4.43)
      return [wave(a) * r * build, 52 + 14.86 * Math.cos(a) * (1 - v) + 5.25 * v, Math.cos(a) * r - 4.47]
    }
    panel(p, fine ? 28 : 12, 10, hood, tone, false, shadow)
    trace(p, edge, 28, (t) => hood(t, 0.98), 0.76)
    trace(p, trim, 28, (t) => hood(t, 0.93), 0.32)
    if (fine) trace(p, satin, 28, (t) => hood(t, 0.89), 0.122)
    if (id === 'rime')
      for (let j = 0; j < 17; j++) p.oval(j % 2 ? bone : ivory, hood(j / 16, 1), [2.78, 3.22, 3.34])
  }
  if (back === 'pack' || back === 'oxygen' || back === 'reactor' || back === 'wings') {
    const device = back === 'reactor' || back === 'wings'
    const z = -15.71,
      dy = device ? 35 : 31
    if (back !== 'pack') {
      p.box(edge, [0, dy, z], [19.2, 26, 6.82], [0, 0, 0], 0.31)
      p.box(shadow, [0, dy, z - 1.87], [20.28, 24.5, 6.61])
    }
    if (back === 'pack') {
      const pack = (u: number, v: number, r = 0): V => {
        const a = tau * u,
          t = v * 2 - 1
        const round = (s: number) => Math.sign(s) * Math.abs(s) ** 0.39
        return [
          round(wave(a)) * (11.27 - 1.84 * t ** 6 + r),
          dy + t * 13.34,
          z - 1.84 + round(Math.cos(a)) * (5.22 - t * t + r),
        ]
      }
      const n = fine ? 28 : 12
      panel(p, n, 11, (u, v) => pack(u, v), shadow)
      for (const end of [0, 1]) {
        panel(p, n, 1, (u, v) => along(pack(u, end), [0, dy + (end - 0.5) * 27.25, z - 1.84], v), edge, !end)
        trace(p, edge, n, (t) => pack(0.999 * t, end), 0.3)
      }
      curve(
        p,
        ink,
        [
          [-5, dy + 11, z - 3],
          [-3.2, dy + 15.6, z - 4],
          [3.2, dy + 15.6, z - 4],
          [5, dy + 11, z - 3],
        ],
        0.79,
      )
      p.box(tone, [0, dy - 4.93, z - 5.21], [17.32, 11.92, 3.34], [0, 0, 0], 0.18)
      p.box(facing, [0, dy + 6.81, z - 4.62], [20.49, 10.87, 3.67], [0, 0, 0], 0.25)
      for (const d of sides) {
        p.box(webbing, [6.97 * d, dy, z - 6.92], [2.44, 24.48, 0.77])
        p.box(metal, [6.97 * d, dy + 0.15, z - 7.53], [3.41, 2.85, 1.13])
        p.box(edge, [6.97 * d, dy + 0.09, z - 8.13], [2.09, 1.23, 0.39])
        trace(p, edge, 11, (t) => pack(0.5 + 0.17 * d, t, 0.11), 0.34)
        if (fine) {
          trace(p, steel, 12, (t) => pack(0.5 + 0.157 * d, t, 0.19), 0.11)
          p.box(metal, [6.97 * d, dy - 8, z - 7.21], [2.44, 0.88, 0.42])
        }
      }
      if (id === 'medic')
        for (const d of sides) p.box(trim, [0, dy + 5.42, z - 7.01], [d === 1 ? 7 : 2, d === 1 ? 2 : 7, 0.47])
    }
    if (back === 'oxygen') {
      for (const d of sides) {
        p.stroke(
          steel,
          [
            [d * 5.5, 14, -20, 2.45],
            [d * 5.5, 16, -20, 4.6],
            [d * 5.5, 42, -20, 4.6],
            [d * 5.5, 45, -20, 2.7],
          ],
          1,
          0.16,
          13,
        )
        for (const y of [18, 35, 40])
          p.stroke(
            y === 35 ? light : ink,
            [
              [d * 5.5, y, -20, 4.85],
              [d * 5.5, y + 2, -20, 4.85],
            ],
            1,
            0,
            13,
          )
        curve(
          p,
          edge,
          [
            [d * 5.5, 44, -20],
            [d * 9.2, 50, -18],
            [d * 13.56, 52, -9],
            [d * 14.4, 51, -5],
          ],
          1.38,
        )
      }
    }
    if (device) {
      p.finish('metal', () =>
        p.stroke(
          steel,
          [
            [0, dy, z - 4, 8.4],
            [0, dy, z - 6, 8.4],
            [0, dy, z - 7, 7.22],
          ],
          1,
          0,
          12,
        ),
      )
      p.finish('glow', () =>
        p.stroke(
          light,
          [
            [0, dy, z - 6, 6.14],
            [0, dy, z - 7.32, 5.98],
          ],
          1,
          0,
          12,
        ),
      )
      p.stroke(
        ink,
        [
          [0, dy, z - 7.22, 4.5],
          [0, dy, z - 8.7, 4.04],
        ],
        1,
        0,
        8,
      )
      p.box(metal, [0, dy, z - 8.83], [3.89, 3.89, 0.71], [0, 0, 0.785])
      if (back === 'wings')
        for (const d of sides) {
          for (let j = 0; j < 3; j++) {
            const h = dy - j * 4.15,
              w = 31 - j * 5.53
            p.plate(
              j === 1 ? tone : shadow,
              [
                [d * 5, h, z],
                [d * 18, h + 4, z - 2],
                [d * w, h + 16, z - 6],
                [d * (w - 5), h + 6, z - 5],
                [d * 11, h - 3, z - 1],
              ],
              2.1,
            )
            trace(p, light, 3, (t) => [d * mix(18, w, t), h + 4 + 12 * t, z - 4 - 4 * t], 0.39)
          }
        }
    }
  }
  // Silhouette accents. The end of the sash turns back on itself, with a
  // darker underside and a narrow embroidered line on the free edge.
  const streamer = (dye: number, d: number, low = false) => {
    const route: V[] = low
      ? [
          [d * 12, 10, -4],
          [d * 18, 5, -13],
          [d * 20, -7, -20],
          [d * 28, -10, -21],
          [d * 34, -5, -18],
          [d * 39, -4, -14],
        ]
      : [
          [d * 6, 54, -6],
          [d * 13, 51, -14],
          [d * 23, 49, -19],
          [d * 29, 53, -20],
          [d * 36, 59, -18],
          [d * 42, 58, -14],
        ]
    const band = (u: number, v: number): V => {
      const [x, y, z] = path(route, v),
        t = (u - 0.5) * (7.4 - 1.65 * v)
      return [x + t * wave(4 * v) * 0.49, y + t * Math.cos(v * 4) + 2 * wave(pi * u), z + t * wave(4 * v)]
    }
    // The ribbon curls back in z. Weight along its outstretched axis,
    // including the embroidery, so the hem follows the cloth in a turn.
    p.flow(
      'cloth',
      route[0][0],
      route.at(-1)![0],
      () => {
        p.finish('satin', () => {
          panel(
            p,
            5,
            fine ? 24 : 11,
            band,
            (u, v) => blend(dye, ivory, 0.08 + 0.08 * wave(v * 11 + u * 1.6)),
            false,
            blend(dye, ink, 0.36),
          )
          trace(p, metal, 22, (t) => band(0.92, t), 0.22)
          if (fine) trace(p, blend(dye, ink, 0.52), 22, (t) => band(0.04, t), 0.14)
        })
      },
      'x',
    )
  }
  if (
    has(
      'sunrise',
      'compass',
      'lens',
      'outpost',
      'pilot',
      'clock',
      'comet',
      'sonar',
      'mint',
      'moon',
      'lark',
      'fox',
      'radar',
      'lamp',
      'lynx',
      'kite',
      'ferry',
      'crane',
    )
  ) {
    const sash = has('sunrise', 'compass', 'lens', 'outpost', 'pilot', 'clock', 'comet')
    const dye = sash
      ? id === 'clock'
        ? trim
        : id === 'outpost'
          ? 0x445334
          : id === 'comet'
            ? base
            : collarDye
      : id === 'crane'
        ? light
        : trim
    if (sash) {
      const scarf = (u: number, v: number): V => {
        const a = tau * u,
          r = 10.8 + v * 1.58 + wave(2 * a + v * 7)
        return [wave(a) * r, 51 + 6.44 * v + 2.1 * wave(2 * a) - 1.6 * Math.cos(a), Math.cos(a) * (r + 1.58)]
      }
      panel(p, cols, 10, scarf, dye, false, blend(dye, ink, 0.49))
      trace(p, blend(dye, ivory, 0.36), 25, (t) => scarf(t, 1), 0.31)
    }
    streamer(
      dye,
      has('sunrise', 'compass', 'sonar', 'lark', 'lens', 'kite') ? -1 : 1,
      !sash && !has('radar', 'moon'),
    )
  }
  // Career-specific insignia, pocket tools and embroidered panels.
  if (
    has(
      'hound',
      'tracker',
      'ace',
      'vanguard',
      'guard',
      'pilot',
      'bridge',
      'medic',
      'engineer',
      'comet',
      'sunrise',
      'skin-lucky',
      'amber',
      'courier',
      'skin-scout',
      'lamp',
      'fox',
      'matrix',
      'falcon',
      'ram',
      'radar',
      'lynx',
    )
  ) {
    for (const d of sides) {
      const welt = (u: number, v: number) => point((0.42 + 0.63 * u) * d, 20.4 - 6.9 * u + v * 2.77, 1.87)
      panel(p, 9, 3, welt, id === 'vanguard' ? 0x9b6640 : shadow, d < 0)
      trace(p, edge, 12, (t) => welt(t, 0.88), 0.34)
      if (fine) {
        trace(p, metal, 12, (t) => welt(t, 0.53), 0.16)
        stud(welt(0.8, 0.44), 0.64)
      }
    }
  }
  if (has('hound', 'tracker')) {
    for (const d of sides) {
      const edgeDye = id === 'hound' ? 0xeace24 : 0xff434c
      const racer = (u: number, v: number, r = 0) =>
        point((0.31 + 0.33 * u + 0.11 * wave(v * pi)) * d, 9 + 40 * v, 1.34 + r)
      panel(p, 4, 24, (u, v) => racer(u, v), trim, d < 0)
      trace(p, edgeDye, 21, (t) => racer(0, t, 0.29), 0.29)
      const inner = (t: number) => front(d * mix(2.75, 10.21, t) * build, 29 + 23.1 * t, 2.05)
      const outer = (t: number) => front(d * mix(9, 15.6, t) * build, 34.18 + 15.21 * t, 2.77)
      panel(p, 6, 14, (u, t) => along(inner(t), outer(t), u), trim, d < 0, ink)
      trace(p, edgeDye, 15, (t) => inner(t), 0.35)
      trace(p, edgeDye, 15, (t) => outer(t), 0.35)
      trace(p, edgeDye, 7, (t) => along(inner(0), outer(0), t), 0.35)
      stud(outer(0.57), 0.8, metal)
    }
  }
  if (id === 'ace') {
    // Curved checker stripe follows the upper chest onto both shoulders.
    for (const d of sides) {
      const check = (u: number, v: number, r = 0) =>
        point((0.39 + 1.03 * u) * d, 34 + 10.7 * u + 7 * v, 1.22 + r)
      for (let col = 0; col < 8; col++)
        for (let row = 0; row < 3; row++) {
          panel(
            p,
            2,
            2,
            (u, v) => check((col + u) / 8, (row + v) / 3),
            (row + col) % 2 ? 0xe9e6e0 : 0x201e31,
            d < 0,
          )
        }
      trace(p, metal, 18, (t) => check(t, 1, 0.15), 0.42)
      trace(p, ink, 18, (t) => check(t, 0.014, 0.17), 0.37)
      panel(p, 7, 18, (u, v) => point((0.36 + u * 0.77) * d, 8 + 24 * v + u * 11, 1.04), bone, d < 0)
      trace(p, metal, 19, (t) => point(0.36 * d, 9 + t * 35, 1.45), 0.28)
    }
  }
  if (has('vanguard', 'bridge', 'guard', 'sleeper', 'lynx', 'flame')) {
    for (const d of sides)
      for (const j of [0, 1]) {
        const y = id === 'bridge' ? 25 + j * 7.27 : 17 + j * 15.62
        const at = front(d * (6.37 + 2.66 * j) * build, y, 3.33)
        const yaw = d * 0.38
        p.box(ink, at, [5.07, 4.34, 0.97], [0, yaw, -d * 0.13])
        buckle(p, [at[0], at[1], at[2] + 0.46], 5.04, 4.2, -d * 0.13, yaw)
        p.box(
          id === 'bridge' ? brass : steel,
          [at[0], at[1], at[2] + 0.74],
          [4.71, 0.63, 0.67],
          [0, yaw, -d * 0.13],
        )
      }
  }
  if (id === 'amber' || id === 'skin-scout') {
    for (const d of sides) {
      for (const [x, y] of [
        [9, 29],
        [12.15, 31],
        [12.15, 27],
        [15.3, 29],
      ]) {
        const hex = (t: number) =>
          front(d * build * (x + 2.27 * Math.cos(t * tau)), y + 2.22 * wave(t * tau), 1.72)
        trace(p, id === 'amber' ? metal : trim, 6, (t) => hex(0.997 * t), 0.26)
        if (fine && id === 'amber') trace(p, 0xffdd7e, 3, (t) => hex(t * 0.41), 0.103)
      }
    }
  }
  if (skinSeries(id) === 'academy') {
    collegePin(p, front((id === 'skin-clock' || id === 'skin-dealer' ? 1 : -1) * 11.6 * build, 41, 3.37))
    academicDetails(p, id)
  }
  if (id === 'skin-lucky' || id === 'skin-ink') {
    // Gold koi embroidery, with a forked tail and two lines of curved scales.
    const flank = (x: number, y: number, r = 1.68) => front(-x * build, y, r)
    const fish = (u: number, v: number) =>
      flank(10 + 4.26 * wave(pi * (v - 0.3)) + 5.36 * (u - 0.5) * wave(pi * v), 19 + 21 * v)
    panel(p, 6, 17, fish, 0xdd6714, true)
    for (const u of [0.03, 0.97]) trace(p, metal, 22, (t) => fish(u, t), 0.31)
    for (let j = 0; j < 5; j++) {
      const center = fish(0.5, 0.29 + 0.114 * j)
      curve(
        p,
        brass,
        [
          [center[0] - 2.1, center[1] + 0.44, center[2] + 0.51],
          [center[0], center[1] - 0.76, center[2] + 0.42],
          [center[0] + 1.56, center[1], center[2] + 0.72],
        ],
        0.26,
      )
    }
    stud(fish(0.4, 0.84), 0.61)
    for (const d of sides) curve(p, brass, [fish(0.5, 0), flank(7 + 2 * d, 17), flank(8 + 4 * d, 13)], 0.62)
    for (let j = 0; j < 6; j++) stud(front(8.4 * build, 15 + j * 4.47, 1.52), 0.69)
  }
  if (
    has(
      'sonar',
      'helm',
      'skin-radar',
      'dispatch',
      'doctor',
      'judge',
      'skin-ace',
      'dealer',
      'lark',
      'sunrise',
      'clock',
      'copper',
    )
  ) {
    for (const d of sides) {
      const line = (t: number) => point(d * (0.47 + 0.14 * wave(pi * t)), 13.24 + t * 25.88, 1.11)
      trace(p, shadow, 16, line, 0.26)
      if (fine)
        trace(
          p,
          blend(metal, shirt, 0.39),
          16,
          (t) => point(d * (0.49 + 0.14 * wave(pi * t)), 13.24 + t * 25.88, 1.18),
          0.089,
        )
      const welt = (u: number, v: number) => point(d * mix(0.33, 1.11, u), 17.47 + v * 2.67 + 1.69 * u, 1.54)
      panel(p, 9, 3, welt, facing, d < 0)
      trace(p, metal, 12, (t) => welt(t, 0.91), 0.19)
    }
  }
  if (has('compass', 'ink', 'lynx', 'outpost', 'skin-scout')) {
    const z = -16.77
    p.stroke(
      id === 'ink' ? bone : 0x8d5431,
      [
        [-15, 40, z, 4.86],
        [-12, 41, z, 5.4],
        [13, 44, z, 5.6],
        [15, 44, z, 4.94],
      ],
      1,
      0.24,
      12,
    )
    for (const d of sides) {
      const y = 42 + 1.15 * d
      p.stroke(
        edge,
        [
          [9 * d - 1, y, z, 5.56],
          [9 * d + 1, y + 0.23, z, 5.56],
        ],
        1,
        0.11,
        12,
      )
      p.box(metal, [9 * d, y, z - 5.83], [2.37, 3.04, 0.76], [0, 0, 0.1])
      p.stroke(
        0xc9a475,
        [
          [15 * d, y, z, 4.25],
          [15.73 * d, y, z, 4.25],
        ],
        1,
        0,
        12,
      )
    }
  }
  if (
    has(
      'tracker',
      'comet',
      'guide',
      'courier',
      'skater',
      'medic',
      'lucky',
      'mint',
      'pilot',
      'sleeper',
      'flame',
    )
  ) {
    const shade = has('lucky', 'medic', 'skater', 'mint')
      ? bone
      : has('sleeper', 'pilot')
        ? shadow
        : id === 'guide'
          ? trim
          : light
    for (const d of sides) {
      const k = has('guide', 'skater', 'comet', 'courier') && d === -1 ? -1 : 1
      const stripe = (u: number, v: number, r = 0) => {
        const a = mix(openingAngle(32) + 0.089, 1.48, u)
        return point(a * d, 31 + k * u * (d === 1 ? 10.5 : 7.9) + (v - 0.5) * (u + 2.5) + r, 1.76)
      }
      panel(p, 14, 3, (u, v) => stripe(u, v), shade, d < 0)
      if (!has('pilot', 'mint', 'comet', 'medic'))
        panel(p, 14, 2, (u, v) => stripe(u, v * 0.38, -3.23), shade, d < 0)
      trace(p, edge, 16, (t) => stripe(t, 0.01), 0.2)
    }
  }
  if (id === 'lucky')
    for (let j = 0; j < 9; j++) {
      const x = (j - 4) * 1.39
      p.box(ivory, front(x, 34, 1.92), [0.76, 2 + Math.abs(wave(j * 4.83)) * 6, 0.67], [0, x * 0.026, 0])
    }
  if (has('medic', 'bandage')) {
    const [x, y, z] = front(-7.5 * build, 38, 3.12)
    p.box(ivory, [x, y, z], [6.46, 5.52, 0.83], [0, -0.25, 0])
    for (const d of sides)
      p.box(
        id === 'medic' ? trim : base,
        [x, y, z + 0.48],
        [d === 1 ? 4.6 : 1.51, d === 1 ? 1.51 : 4.6, 0.26],
        [0, -0.25, 0],
      )
  }
  if (has('engineer', 'bridge', 'flame', 'guard', 'lynx', 'outpost', 'ram', 'hound', 'infra', 'vanguard')) {
    for (let i = 0; i < 3; i++) {
      const x = (8 + i * 2.65) * build
      const at = front(-x, 10.1, 3.23)
      p.box(has('engineer', 'flame', 'ram') ? metal : steel, at, [1.84, 7.7, 1.51], [0, -0.34, 0.09])
      p.box(trim, [at[0], at[1] + 3, at[2]], [2.13, 1.91, 2.09], [0, -0.34, 0.09])
      p.box(edge, [at[0], at[1] - 1, at[2] + 0.64], [3.13, 3.67, 1.23], [0, -0.34, 0.09])
    }
  }
  if (
    has(
      'clock',
      'compass',
      'moon',
      'lens',
      'amber',
      'doctor',
      'copper',
      'heart',
      'sonar',
      'radar',
      'judge',
      'dealer',
      'skin-ace',
      'kite',
      'ferry',
    )
  ) {
    const y0 = has('clock', 'compass', 'amber', 'copper', 'judge', 'ferry') ? 16 : 43
    const hanging = (v: number) => front(build * mix(2, 14, v), y0 + 2.5 * v - 6.46 * wave(pi * v), 3.51)
    trace(p, metal, 24, hanging, 0.27)
    if (fine) for (let i = 0; i < 11; i++) stud(hanging(i / 11), 0.45)
    const [x, y, z] = hanging(0.51)
    stud([x, y, z], 2.74)
    stud([x, y, z + 0.96], 2.11, id === 'clock' ? bone : shadow)
    if (id === 'clock') {
      for (const a of [0.19, 2.13])
        p.box(ink, [x + wave(a) * 0.64, y + Math.cos(a) * 0.64, z + 2.02], [0.18, 1.49, 0.25], [0, 0, -a])
    } else p.box(light, [x, y, z + 1.93], [2.06, 2.06, 0.46], [0, 0, 0.785])
  }
  if (has('fox', 'crane', 'heart', 'ink', 'lark', 'swallow', 'nova', 'violet', 'judge', 'kite')) {
    const flora = has('fox', 'crane', 'heart', 'judge')
    for (const d of sides) {
      const n = flora ? 4 : 3
      for (let i = 0; i < n; i++) {
        const h = 15.44 + i * 4.61
        const [x, y, z] = front(build * d * (10.68 + wave(i * 1.02) * 2.76), h, 1.62)
        const c = i % 2 ? light : metal
        if (flora) {
          for (let j = 0; j < 5; j++) {
            const a = (tau * j) / 5
            p.oval(c, [x + wave(a) * 1.04, y + Math.cos(a) * 1.04, z], [0.54, 1.09, 0.41], [0, 0.29 * d, -a])
          }
          stud([x, y, z + 0.14], 0.55, shadow)
        } else {
          const w = 1.73 - 0.33 * i
          p.plate(
            c,
            [
              [x - d * w, y, z + 0.15],
              [x, y + 2 * w, z],
              [x + d * w, y, z - 0.16],
              [x, y - 1.43 * w, z],
            ],
            0.5,
          )
        }
      }
    }
  }
  if (has('lamp', 'ink', 'fox', 'ferry', 'judge')) {
    for (let j = 0; j < 3; j++) {
      const h = 26 + j * 7.26
      const color = id === 'ink' ? steel : metal
      trace(p, color, 9, (t) => front(mix(-4.65, 4.65, t), h + 0.39 * wave(pi * t), 2.79), 0.47)
      for (const d of sides) stud(front(4.15 * d, h, 2.87), 0.93, color)
    }
  }
  if (
    has(
      'guard',
      'sonar',
      'copper',
      'bridge',
      'mint',
      'matrix',
      'falcon',
      'helm',
      'judge',
      'ferry',
      'clock',
      'pilot',
      'flame',
    )
  ) {
    for (const d of sides) {
      const welt = (u: number, v: number) => point((0.81 + 0.41 * u) * d, 39 + u * 1.39 + 3.62 * v, 1.13)
      panel(p, 8, 3, welt, base, d < 0)
      trace(p, edge, 7, (t) => welt(t, 0.05), 0.28)
      stud(welt(0.57, 0.44), 0.66)
    }
  }
  // The back yoke has bound princess seams and an inverted central pleat.
  if (!has('pilot', 'medic') && back !== 'oxygen' && back !== 'pack' && back !== 'reactor') {
    for (const d of sides) {
      const yoke = (u: number, v: number) => point(pi + d * u * 1.27, 36 + u * 4.27 + v * 7.24, 0.92)
      panel(p, 12, 5, yoke, base, d < 0)
      trace(p, edge, 16, (t) => yoke(t, 0.03), 0.29)
      if (fine) trace(p, satin, 17, (t) => yoke(t, 0.14), 0.093)
      trace(p, shadow, 17, (t) => point(pi + d * (0.5 + 0.12 * t), 9 + t * 27, 0.82), 0.25)
    }
  }
}
