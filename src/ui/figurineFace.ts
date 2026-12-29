import { blend } from './headpieces'
import type { Part } from './figurePart'
import type { Look } from './appearance'
import { grid, portrait, surface, type Portrait } from './figurines/face'

// Faces share a rig and a set of anatomical landmarks, not a single expression.
// Angle, aperture and gaze are centimetres in the sculpt's local coordinates.
type Expression = 'laugh' | 'sing' | 'grin' | 'smirk' | 'calm' | 'stern' | 'shout' | 'soft' | 'hidden'
type Features = [
  iris: number,
  brow: number,
  angle: number,
  opening: number,
  gaze: number,
  resolve: number,
  jaw: number,
  expression: Expression,
]
const features: Record<string, Features> = {
  swift: [0x1bd8dc, 0x231620, 1.12, 1.58, -0.13, 1, 0, 'hidden'],
  guide: [0x1cd8b9, 0x61371e, 0.58, 1.68, 0.27, 0.27, 0.09, 'laugh'],
  lucky: [0x16efcb, 0x381a33, 0.57, 2.17, -0.15, 0.22, -0.04, 'laugh'],
  medic: [0x7ae9ca, 0x766177, 0.95, 1.48, 0.14, 0.86, 0.02, 'hidden'],
  scout: [0x5ce2ab, 0x2c1930, 0.7, 1.62, -0.23, 0.55, 0.01, 'smirk'],
  comet: [0xe6a744, 0x732822, 1.27, 1.84, -0.25, 0.88, -0.07, 'grin'],
  skater: [0xf8ac35, 0x251d3d, 0.52, 1.76, 0.28, 0.33, 0.04, 'laugh'],
  kite: [0x5bafb5, 0x74667c, 0.42, 1.58, -0.04, 0.37, 0.01, 'soft'],
  pilot: [0x58ce9f, 0x103736, 0.8, 1.74, 0.16, 0.28, -0.025, 'grin'],
  ink: [0x5fbfa1, 0x252032, 0.94, 1.53, 0.28, 0.73, -0.065, 'calm'],
  bridge: [0x56ac97, 0xb7aa98, 0.75, 1.37, 0.25, 0.75, 0.22, 'grin'],
  compass: [0x91d961, 0x7a3022, 0.92, 1.83, -0.18, 0.48, -0.055, 'grin'],
  ferry: [0x7692d7, 0x211f42, 0.73, 1.44, -0.35, 0.84, 0.06, 'stern'],
  amber: [0xf7ae44, 0x3d1c17, 1.03, 1.51, 0.16, 0.39, -0.01, 'soft'],
  lark: [0x94ddd5, 0x16565a, 0.47, 1.77, 0.22, 0.17, 0.02, 'sing'],
  mint: [0x30ebba, 0x26795a, 0.48, 2.23, -0.2, 0.19, -0.045, 'laugh'],
  dealer: [0xe3bd5f, 0x241b2e, 0.79, 1.34, 0.21, 0.52, 0.135, 'grin'],
  bandage: [0xa2db40, 0x54271a, 0.85, 1.62, 0.29, 0.97, 0.035, 'stern'],
  swallow: [0x7bc3e1, 0x2d1b42, 0.63, 1.64, -0.36, 0.74, -0.025, 'calm'],
  lamp: [0x7ebc8e, 0x9a4733, 0.46, 1.95, -0.04, 0.31, -0.025, 'soft'],
  clock: [0x2ddfb7, 0x142929, 1.11, 1.5, -0.31, 0.92, 0.07, 'stern'],
  moon: [0xbaa0ef, 0x211c3e, 0.85, 1.58, -0.2, 0.38, -0.08, 'soft'],
  rime: [0x54bfeb, 0x222134, 0.55, 1.65, 0.26, 0.6, 0.025, 'calm'],
  crane: [0xbc68b4, 0x6c3159, 0.57, 2.01, 0.03, 0.22, -0.065, 'laugh'],
  tide: [0x5adcca, 0x111724, 1.22, 1.44, 0.19, 1.02, 0.08, 'hidden'],
  hound: [0xfa3955, 0x241325, 0.95, 1.75, 0.15, 0.68, -0.06, 'calm'],
  dispatch: [0x6eb996, 0x311b1a, 0.68, 1.57, 0.14, 0.65, -0.045, 'calm'],
  ace: [0x5c9cd6, 0x664960, 0.88, 1.68, 0.2, 0.52, 0.04, 'grin'],
  radar: [0xff8a6c, 0x4f1f2c, 1.13, 1.62, 0.14, 0.49, -0.025, 'smirk'],
  lynx: [0xf13a48, 0x795d57, 1.16, 1.66, -0.26, 0.93, -0.065, 'stern'],
  ram: [0xf39544, 0x33181b, 1.04, 1.29, -0.04, 1.1, 0.24, 'hidden'],
  vanguard: [0xfa2b3e, 0x211326, 1.19, 1.48, -0.23, 1.08, 0.025, 'hidden'],
  falcon: [0x7ec2fc, 0x15203d, 0.93, 1.67, 0.04, 0.81, -0.035, 'calm'],
  matrix: [0xc674ff, 0x281426, 0.85, 1.4, -0.22, 0.96, 0.2, 'stern'],
  helm: [0xea586b, 0x5e1427, 0.82, 1.89, -0.27, 0.36, -0.025, 'smirk'],
  sleeper: [0xb9d5fc, 0x292338, 0.84, 1.51, 0.16, 0.79, 0.08, 'hidden'],
  engineer: [0xf47759, 0x6d1524, 0.67, 2.08, 0.17, 0.32, -0.035, 'grin'],
  judge: [0xcd515b, 0x684754, 0.95, 1.48, -0.18, 0.83, 0.008, 'stern'],
  doctor: [0xbe95fd, 0x6a4568, 0.68, 1.56, -0.13, 0.59, 0.065, 'calm'],
  heart: [0xff5579, 0x34132c, 1.04, 1.78, 0.24, 0.52, -0.065, 'smirk'],
  copper: [0xf3b76a, 0x857171, 0.73, 1.32, 0.05, 0.81, 0.18, 'stern'],
  flame: [0xfb9e3f, 0x351e22, 0.77, 1.72, -0.31, 0.71, -0.03, 'stern'],
  outpost: [0x94bb8f, 0x745040, 0.94, 1.66, -0.21, 1, 0.1, 'shout'],
  infra: [0xfe81aa, 0x2d1937, 0.94, 1.82, 0.06, 0.57, -0.045, 'soft'],
  nova: [0xe672bf, 0x70205a, 0.74, 2.09, 0.23, 0.35, -0.07, 'laugh'],
  sonar: [0x6fbbcb, 0xb8afa5, 0.53, 1.32, 0, 0.62, 0.205, 'hidden'],
  lens: [0xf18769, 0x331829, 0.87, 1.91, 0.24, 0.35, -0.04, 'soft'],
}
const lashes = [
  'lucky',
  'comet',
  'pilot',
  'ink',
  'compass',
  'amber',
  'mint',
  'swallow',
  'lamp',
  'moon',
  'crane',
  'hound',
  'dispatch',
  'radar',
  'lynx',
  'falcon',
  'helm',
  'engineer',
  'judge',
  'heart',
  'flame',
  'infra',
  'nova',
  'lens',
]
const colors: Record<string, number> = {
  guide: 0xb96a4b,
  pilot: 0xa4593b,
  amber: 0x9a4d34,
  swallow: 0x994934,
  tide: 0x824633,
  matrix: 0x8d4934,
  clock: 0xd8905f,
  radar: 0xe09a73,
  nova: 0xf4ac85,
  bridge: 0xd88c60,
  ram: 0xb96441,
  sonar: 0xce845c,
  copper: 0xc47b57,
  medic: 0xfbe0cf,
  kite: 0xffd7c3,
  judge: 0xffd1b9,
  lucky: 0xffcbb1,
  mint: 0xffd1b7,
  heart: 0xffd2be,
  flame: 0xf8b887,
  lynx: 0xffc7a9,
}
export function complexion(role: string, base: number) {
  return colors[role] ?? blend(base, 0xffdcc3, 0.38)
}
const sides = [-1, 1]
const ink = 0x431627

function nose(p: Part, skin: number, slender: boolean) {
  const shadow = blend(skin, 0x702a26, 0.56)
  const edge = blend(skin, 0xa84934, 0.25)
  const width = slender ? 0.71 : 0.83
  for (const d of sides) {
    grid(p, d, 9, 3, (u, v) => {
      const x = (0.23 + 0.65 * u) * width
      const arch = Math.sin(u * Math.PI)
      const y = -4.095 + 0.09 * u + 0.145 * v * arch - 0.035 * arch
      return [x, y, surface(x, y) + 0.039, blend(edge, shadow, arch * (1 - 0.55 * v))]
    })
    if (p.detailed)
      grid(p, d, 8, 1, (u, v) => {
        const x = (0.79 + 0.28 * u) * width
        const y = -4.04 + 0.38 * u * u + 0.047 * v * Math.sin(Math.PI * u)
        return [x, y, surface(x, y) + 0.034, blend(skin, edge, Math.sin(u * Math.PI))]
      })
  }
  if (!p.detailed) return
  grid(p, 1, 8, 4, (u, v) => {
    const x = -0.33 + u * 0.45,
      y = -3.57 + (v - 0.5) * 0.39 * Math.sin(Math.PI * u)
    const glint = 0.78 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)
    return [x, y, surface(x, y) + 0.032, blend(skin, 0xfff0d8, glint)]
  })
}

// Width, opening and asymmetry of the smile in local coordinates.
const smiles: Record<string, [number, number, number]> = {
  guide: [3.02, 2.55, 0.12],
  skater: [2.92, 2.22, -0.31],
  crane: [2.31, 1.72, 0.07],
  mint: [2.67, 1.97, 0],
  lucky: [2.67, 2.22, 0.29],
  nova: [2.67, 2.22, 0.18],
}

function lips(p: Part, role: string, style: Portrait, mood: Expression) {
  if (mood === 'hidden') return
  const sultry = [
    'judge',
    'helm',
    'radar',
    'heart',
    'nova',
    'lens',
    'engineer',
    'amber',
    'pilot',
    'swallow',
  ].includes(role)
  const rose = role === 'swallow' ? 0x692341 : sultry ? 0xbf2343 : 0xcb594e
  const laughing = mood === 'laugh' || mood === 'sing'
  const part = laughing || mood === 'grin' || mood === 'shout'
  const [width, spread, tilt] = smiles[role] ?? [
    laughing ? 2.67 : mood === 'stern' ? 1.52 : mood === 'grin' ? 2.53 : 2.02,
    mood === 'shout' ? 1.56 : mood === 'sing' ? 2.85 : mood === 'grin' ? 1.04 : 0.12,
    mood === 'smirk' ? 0.38 : mood === 'grin' ? -0.17 : 0,
  ]
  const length = width * (part ? 0.91 : 0.86)
  const start = part ? -5.94 : -6.12
  const lift =
    mood === 'shout'
      ? -0.32
      : mood === 'stern'
        ? -0.22
        : mood === 'calm'
          ? 0.04
          : mood === 'smirk'
            ? 0.42
            : 0.33
  const arc = (t: number) => Math.max(0, 1 - t * t)
  const bow = (t: number) => Math.exp(-(((Math.abs(t) - 0.24) / 0.18) ** 2))
  const top = (t: number) => start + tilt * t + lift * t * t + (part ? 0.025 : 0.081) * bow(t)
  const bottom = (t: number) => top(t) - arc(t) * spread * (part ? 1 + 0.18 * t * t : 1)
  const lipstick = blend(style.skin, rose, sultry ? 0.77 : style.lash ? 0.43 : 0.22)
  const fullness = sultry ? 1.1 : style.lash ? 0.86 : 0.57
  const lip = (d: number, t: number, q: number): [number, number, number] => {
    const x = length * t
    const thickness = fullness * (d < 0 ? 0.36 : 0.21 + 0.072 * bow(t))
    const y = (d > 0 ? top(t) : bottom(t)) + d * q * arc(t) * thickness
    const relief = (0.066 * (1 - q) + 0.049 * Math.sin(q * Math.PI)) * arc(t)
    return [x, y, surface(x, y) + 0.04 + relief]
  }
  for (const d of sides) {
    grid(p, 1, 26, 5, (u, v) => {
      const t = 2 * u - 1
      const q = d > 0 ? v : 1 - v
      const tint =
        d > 0
          ? blend(lipstick, ink, 0.42 - 0.16 * q)
          : blend(lipstick, 0xffcbc3, 0.24 * Math.sin(Math.PI * q))
      return [...lip(d, t, q), blend(tint, style.skin, q ** 3)]
    })
  }
  grid(p, 1, 26, part ? 9 : 2, (u, v) => {
    const t = u * 2 - 1,
      x = length * t,
      y = bottom(t) + (top(t) - bottom(t)) * v
    const tongue = part && mood !== 'grin' ? Math.max(0, Math.min(1, (0.44 - v - 0.57 * t * t) * 8)) : 0
    const inside = blend(ink, 0x250d24, 0.71 * v)
    const pink = blend(0xf48088, 0xb13b59, 0.66 * Math.abs(t) + 0.32 * v)
    return [x, y, surface(x, y) + 0.054 + 0.064 * arc(t), blend(inside, pink, tongue)]
  })
  if (part) {
    grid(p, 1, 26, 4, (u, v) => {
      const t = (2 * u - 1) * 0.955,
        x = length * t
      const y = top(t) - arc(t) * (0.067 + (1 - v) * (mood === 'grin' ? 0.69 : 0.46))
      const shadow = 0.4 * t * t + 0.57 * v ** 3
      return [x, y, surface(x, y) + 0.081 + 0.064 * arc(t), blend(0xfffaeb, 0xb17b75, shadow)]
    })
  }
  if (!p.detailed) return
  grid(p, 1, 8, 1, (u, v) => {
    const t = (u - 0.66) * 0.43
    const [x, y, z] = lip(-1, t, 0.47 + 0.17 * v * Math.sin(u * Math.PI))
    return [x, y, z + 0.019, blend(style.skin, 0xffeff4, fullness * 0.5)]
  })
  for (const d of sides)
    grid(p, d, 4, 1, (u, v) => {
      const t = 0.91 + 0.16 * u,
        x = length * t,
        y = top(t * d) - 0.037 + 0.134 * v * Math.sin(u * Math.PI)
      return [x, y, surface(x, y) + 0.096, ink]
    })
}

// Layered moustaches and beards follow the jaw in radial sections rather
// than sitting on top of the mouth. Distinct hair tips pick up the rim light.
function whiskers(p: Part, role: string) {
  const red = role === 'ram'
  const silver = role === 'sonar'
  const base = red ? 0x2b1621 : 0xe1dada
  const light = red ? 0x6c373a : 0xfff9ef
  const shadow = red ? 0x100d19 : 0x7e7987
  const wave = (u: number) => 0.43 + 0.17 * Math.sin(91 * u) + 0.27 * Math.sin(63 * u)
  for (const d of sides) {
    const lip = (u: number, v: number): [number, number, number] => {
      const x = 0.007 + u * (red ? 4 : 4.55)
      const arc = Math.sin(Math.PI * u)
      const y =
        -5.29 -
        0.68 * u +
        (red ? -0.49 * u * u : 0.56 * u ** 4) +
        (v - 0.46) * (1.11 + 0.68 * arc) * (1 - u ** 6)
      const z = surface(x, y) + 0.22 + 0.62 * Math.sin(v * Math.PI) * (0.76 + 0.24 * arc) - u ** 5 * 0.36
      return [x, y, z]
    }
    grid(p, d, 32, 6, (u, v) => [...lip(u, v), blend(base, v < 0.33 ? shadow : light, wave(u) * 0.73)])
    if (p.detailed) {
      for (let i = 0; i < 9; i++)
        grid(p, d, 10, 1, (u, v) => {
          const [x, y, z] = lip(
            0.025 + 0.66 * u + i * 0.037,
            0.85 - i * 0.079 - 0.15 * u + 0.079 * v * Math.sin(u * Math.PI),
          )
          return [x, y, z + 0.061, i % 3 === 0 ? shadow : light]
        })
    }
    if (!red && !silver) {
      // Bridge's broad white sideburns stop before the corners of his smile.
      for (let i = 0; i < 4; i++)
        p.stroke(i % 2 ? light : base, [
          [d * (7.33 - i * 0.25), 0.53, 3.1 + i * 0.74, 0.68],
          [d * (7.27 - i * 0.34), -2.11, 3.56 + i * 0.67, 0.83],
          [d * (6.96 - i * 0.25), -4.54, 4.27 + i * 0.52, 0.61],
          [d * (6.43 - i * 0.41), -6.29 - i * 0.32, 5.16 + i * 0.47, 0.048],
        ])
      continue
    }
    const beard = (u: number, v: number): [number, number, number] => {
      const peak = -7.01 + 0.28 * Math.sin(11 * u) + 4.48 * u ** 2 + 0.12 * Math.sin(38 * u)
      const bottom = -12.67 + 5.38 * u * u - (silver ? 0.78 : 0) * (1 - u)
      const x = (1 - v) * 6.16 * u + v * 7.21 * Math.sin(u * Math.PI * 0.5)
      const y = bottom + (peak - bottom) * v
      const z = (5.27 - 4.3 * u * u) * (1 - v) + (9.17 - 5.93 * u ** 2) * v + 1.83 * Math.sin(v * Math.PI)
      return [x, y, Math.max(z, surface(x, y) + 0.21)]
    }
    grid(p, d, 40, 12, (u, v) => {
      const [x, y, z] = beard(u, v)
      const tint = blend(shadow, base, Math.min(1, 0.24 + v * 1.6))
      return [x, y, z, blend(tint, light, 0.31 * wave(u))]
    })
    for (let i = 0; i < (p.detailed ? 15 : 7); i++) {
      const u = (i + 0.12) / (p.detailed ? 15 : 7)
      const path: [number, number, number, number][] = []
      for (const v of [1, 0.71, 0.44, 0.2, 0]) {
        const [x, y, z] = beard(u + 0.026 * Math.sin(4 * v + i * 0.78), v)
        path.push([
          d * x,
          y - (v === 0 ? 0.21 + 0.81 * wave(u) : 0),
          z + 0.02,
          v === 0 ? 0.025 : v === 1 ? 0.095 : 0.19 + 0.12 * wave(u),
        ])
      }
      p.stroke(blend(base, i % 3 === 0 ? shadow : light, wave(u) * 0.6), path, 0.88, 0, 6)
    }
    p.stroke(shadow, [
      [0, -6.25, 9.43, 0.072],
      [d * 1.65, -6.44, 9.2, 0.119],
      [d * 2.6, -6.66, 8.62, 0.044],
    ])
  }
}

function details(p: Part, style: Portrait, role: string, mood: Expression) {
  if (!style.cover && !['sleeper', 'tide'].includes(role)) {
    nose(p, style.skin, style.lash)
    lips(p, role, style, mood)
  }
  if (['ram', 'bridge', 'sonar'].includes(role)) whiskers(p, role)
  for (const d of sides) {
    if (role === 'guide' || role === 'lucky' || role === 'swift') {
      const color = role === 'guide' ? 0xffd232 : 0x27dbc6
      for (let i = 0; i < (role === 'swift' ? 2 : 1); i++) {
        grid(p, d, 14, 3, (u, v) => {
          const x = 4.32 + u * 2.42 + 0.56 * i,
            y = -3.12 + 1.57 * u + (v - 0.5) * 0.39 * Math.sin(Math.PI * u) - i * 0.56
          return [x, y, surface(x, y) + 0.079, color]
        })
      }
    }
    if (!p.detailed) continue
    if (role === 'sonar' || role === 'bridge' || role === 'copper') {
      for (const j of [0, 1])
        grid(p, d, 15, 1, (u, v) => {
          const x = 0.06 + u * 4.28,
            y = 3.09 + j * 0.65 + 0.23 * u * u + 0.11 * Math.sin(5 * u) + v * 0.073 * (1 - u)
          return [x, y, surface(x, y) + 0.062, blend(style.skin, 0x7c3024, 0.42)]
        })
    }
    if (['radar', 'nova', 'compass', 'engineer'].includes(role)) {
      for (let j = 0; j < 5; j++) {
        grid(p, d, 6, 2, (u, v) => {
          const x = 3.34 + 0.59 * j + 0.18 * u,
            y = -2.27 + Math.sin(j * 2.8 + d) * 0.33 + (2 * v - 1) * 0.09 * Math.sin(u * Math.PI)
          return [x, y, surface(x, y) + 0.053, blend(style.skin, 0x692417, 0.58)]
        })
      }
    }
    if (['copper', 'bridge', 'sonar', 'judge', 'ram'].includes(role)) {
      for (const i of [0, 1]) {
        grid(p, d, 12, 1, (u, v) => {
          const x = 3.87 + 2.31 * u,
            y = -1.42 + 0.64 * u - 0.39 * i + v * 0.065 * Math.sin(u * Math.PI)
          return [x, y, surface(x, y) + 0.066, blend(style.skin, 0x742917, 0.55)]
        })
      }
    }
  }
}

export function figurineFace(p: Part, look: Look, base: number, visor: boolean) {
  const { role, variant } = look
  const [iris, brow, angle, opening, gaze, resolve, jaw, mood] = features[role]
  const skin = complexion(role, base)
  const hidden = (visor && variant !== 'tracker') || ['infra', 'falcon', 'sleeper', 'lark'].includes(role)
  const ear = [
    'guide',
    'pilot',
    'amber',
    'ram',
    'matrix',
    'copper',
    'judge',
    'sonar',
    'bridge',
    'vanguard',
    'skater',
    'kite',
    'bandage',
    'dealer',
    'ferry',
    'outpost',
  ].includes(role)
  const hoop = ['radar', 'guide', 'judge'].includes(role)
    ? 0xefba60
    : role === 'ace' && variant
      ? 0xf9b84a
      : ['ace', 'vanguard', 'swift', 'scout'].includes(role)
        ? 0xbfc4d8
        : undefined
  const cover =
    role === 'medic' ? 'white' : role === 'vanguard' ? 'red' : role === 'swift' ? 'black' : undefined
  const raised = ['heart', 'helm', 'dealer', 'lucky', 'engineer'].includes(role) ? 0.17 : 0
  const style: Portrait = {
    skin,
    iris: variant === 'skin-mint' || variant === 'skin-nova' ? 0xb0293a : iris,
    brow,
    angle,
    opening,
    gaze,
    resolve,
    jaw,
    // Fitted masks and helmet straps keep their original jaw clearance.
    cheeks:
      cover || visor || ['tide', 'sleeper', 'outpost', 'rime'].includes(role)
        ? 0
        : ['ram', 'sonar', 'bridge'].includes(role)
          ? 0.24
          : jaw > 0.12
            ? 0.65
            : 1,
    raised,
    hoop,
    cover,
    ear,
    lash: lashes.includes(role),
    visor: hidden,
    chinGuard: visor,
    eye: (d) => {
      if (hidden || (role === 'bandage' && d < 0) || (role === 'compass' && d > 0)) return 'hidden'
      if (role === 'sonar' || (role === 'engineer' && d < 0)) return 'closed'
      return 'open'
    },
  }
  return portrait(p, style, () => details(p, style, role, mood))
}
