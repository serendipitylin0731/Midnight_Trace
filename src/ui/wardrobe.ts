import type { Part } from './figurePart'
import { blend, sculptHair, earcups, shades, panelCap } from './headpieces'
import type { Hair } from './headpieces'
import { hoodShell, winterRuff } from './figurines/hood'

const ink = 0x080f20,
  dark = 0x182035,
  steel = 0x445472,
  white = 0xf3f8ff,
  gold = 0xffcb53,
  mint = 0x31ffd3,
  red = 0xff324c,
  jade = 0x008a82,
  blue = 0x7acbff
const skin = 0xffbf95,
  tan = 0xbe7751,
  deep = 0x844532
const sides = [-1, 1]
type Spec = [hair: Hair, base: number, shine: number, skin: number]
const costumes: Record<string, Spec> = {
  comet: ['pony', 0xd13d24, 0xff9a2f, skin],
  skater: ['crop', 0x192355, 0x4871a3, skin],
  kite: ['long', 0xd6dfef, white, skin],
  pilot: ['crest', 0x16c7a9, 0x9fffc7, deep],
  ink: ['swept', dark, 0x405074, skin],
  bridge: ['crop', 0xb0baca, white, tan],
  compass: ['curl', 0xad4f23, 0xf7904c, skin],
  ferry: ['long', 0x203664, 0x446daf, skin],
  amber: ['buns', 0x58321c, 0xde862b, deep],
  lark: ['curl', 0x118ea7, 0x78fcff, skin],
  mint: ['bob', 0x47c99e, 0xb6ffd5, skin],
  dealer: ['swept', 0x243158, steel, skin],
  bandage: ['crop', 0x75382a, 0xc77d53, skin],
  swallow: ['braid', 0x33144e, 0xbf54fb, deep],
  lamp: ['curl', 0xf39c71, 0xffddac, skin],
  clock: ['swept', jade, mint, 0xcd8345],
  moon: ['swept', 0x172256, 0x4463a5, skin],
  rime: ['swept', 0xc3c1d1, white, skin],
  crane: ['bob', 0x986ccb, 0xecc6ff, skin],
  tide: ['braid', 0x152335, 0x08beaf, deep],
  lynx: ['bob', 0xd9d7da, white, skin],
  ram: ['crest', 0xb0172c, 0xff442c, tan],
  vanguard: ['curl', ink, steel, skin],
  falcon: ['long', ink, 0x354566, skin],
  matrix: ['bare', ink, dark, deep],
  helm: ['long', 0x661437, 0xc64260, skin],
  sleeper: ['swept', ink, 0x465064, skin],
  engineer: ['swept', 0xb11238, red, skin],
  judge: ['swept', 0x9696a9, white, skin],
  fox: ['bare', ink, white, skin],
  doctor: ['curl', 0xc4b5cd, white, skin],
  heart: ['long', 0x1c142e, 0x513452, skin],
  bastion: ['bare', ink, dark, skin],
  copper: ['crop', 0xa7b1b9, white, tan],
  flame: ['bob', ink, 0xff6c33, skin],
  outpost: ['crop', 0xccac83, white, skin],
  infra: ['pony', 0x1b1424, 0x533a69, skin],
  nova: ['braid', 0x9e175c, 0xff78eb, skin],
  sonar: ['bare', white, white, tan],
  lens: ['bob', 0x141322, 0x3f3953, skin],
}
export function wardrobe(role: string) {
  const spec = costumes[role]
  if (!spec) return undefined
  const [style, base, shine, skin] = spec
  return { style, base, shine, skin }
}

function lens(p: Part, x: number, y: number, z: number, r: number, glass: number, frame = ink) {
  const rot: [number, number, number] = [0, x * 0.017, 0]
  p.oval(ink, [x, y, z], [r + 1.95, r + 1.95, 3.2], rot)
  p.finish('metal', () => p.oval(frame, [x, y, z + 0.8], [r + 1.42, r + 1.42, 3.1], rot))
  p.oval(ink, [x, y, z + 1.7], [r + 0.5, r + 0.5, 2.6], rot)
  p.finish('glass', () => p.oval(glass, [x + 0.5 * Math.sign(x), y, z + 2.6], [r, r, 3.1], rot))
  p.stroke(
    white,
    [
      [x - r * 0.6, y + r * 0.15, z + 5.2, 0.18],
      [x - r * 0.34, y + r * 0.46, z + 5.6, 0.84],
      [x + r * 0.12, y + r * 0.58, z + 5.1, 0.23],
    ],
    0.74,
  )
  p.oval(blend(white, glass, 0.26), [x + 0.2 * r, y - 0.44 * r, z + 5.25], [r * 0.2, r * 0.11, 0.42], rot)
}
function specs(p: Part, tint: number, glass: number, slim = false) {
  shades(p, tint, glass, slim)
}
function cap(p: Part, main: number, band: number, style: 'cap' | 'work' | 'wide' | 'rear' = 'cap') {
  panelCap(p, main, band, style)
}
function headset(p: Part, d: number, tint: number) {
  earcups(p, d, tint, true)
}
function respirator(p: Part, tint: number) {
  p.oval(ink, [0, -14, 15], [17, 11, 10], [0, 0, 0], 1)
  for (const d of sides) {
    p.oval(steel, [d * 11, -13, 21], [7, 6, 5], [0, 0, 0], 0.75)
    p.oval(tint, [d * 12, -13, 24], [5, 4, 3])
    for (let i = -1; i <= 1; i++) p.box(ink, [d * 12 + i * 2, -13, 27], [1, 5, 1])
  }
}
function fins(p: Part, d: number, tint: number) {
  for (let i = 0; i < 3; i++) {
    const y = 4 - i * 5
    p.plate(
      i % 2 ? gold : tint,
      [
        [d * 18, y, 12],
        [d * (37 - i * 3), y + 15 - i * 2, 1],
        [d * (30 - i * 2), y + 1, -2],
        [d * 20, y - 7, 8],
      ],
      3,
    )
  }
}
// The winged visor leaves the jaw open. Its brow and the side vanes
// wrap in depth so a rotating model reads from both ends of the platform.
function flightVisor(p: Part, highlight: number) {
  const enamel = 0x193873
  p.oval(ink, [0, 3, 5], [24, 13, 21], [0, 0, 0], 0.65)
  for (const d of sides) {
    p.plate(
      enamel,
      [
        [0, 15, 25],
        [d * 16, 17, 19],
        [d * 28, 14, 6],
        [d * 22, 2, 11],
        [0, -6, 30],
      ],
      3,
    )
    p.plate(
      0x4664a9,
      [
        [0, 13, 26],
        [d * 19, 16, 17],
        [d * 10, 11, 24],
        [0, 0, 30],
      ],
      1.2,
    )
    p.plate(
      highlight,
      [
        [0, -4, 30.5],
        [d * 21, 3, 16],
        [d * 20, 1.2, 17],
        [0, -6, 31],
      ],
      0.85,
    )
    p.oval(steel, [d * 22, 4, 11], [6, 7, 5], [0, 0, 0], 0.8)
    p.oval(white, [d * 24, 5, 14], [3, 3, 3])
    for (let i = 0; i < 3; i++) {
      const y = 2 + 4 * i
      p.plate(
        i === 1 ? steel : 0x94a6c5,
        [
          [d * 23, y, 11],
          [d * 26, y + 6, 5],
          [d * (38 + 2 * i), y + 10, -13],
          [d * 32, y, -6],
        ],
        2.2,
      )
    }
  }
}
function heavyHelm(p: Part, tint: number) {
  p.oval(white, [0, 3, -1], [26, 26, 24], [0, 0, 0], 1)
  p.oval(ink, [0, -3, 12], [24, 17, 15])
  for (const d of sides) {
    p.box(steel, [d * 22, 0, 0], [10, 34, 16], [0.15, 0, 0], 1)
    p.box(white, [d * 24, 2, 4], [9, 32, 14], [0.2, 0, 0], 1)
    p.box(tint, [d * 25, 2, 12], [5, 21, 2], [0.2, 0, 0])
    p.plate(
      0xb4c1d7,
      [
        [0, 17, 25],
        [d * 16, 23, 17],
        [d * 22, 19, 11],
        [d * 21, 12, 15],
        [0, 9, 29],
      ],
      3,
    )
  }
  for (const x of [-13, 0, 13]) lens(p, x, 1, 26 - Math.abs(x) * 0.15, 4, tint, steel)
  p.plate(
    white,
    [
      [0, -8, 29],
      [18, -6, 23],
      [12, -20, 20],
      [0, -24, 19],
      [-12, -20, 20],
      [-18, -6, 23],
    ],
    5,
  )
  p.box(steel, [0, -15, 25], [16, 2.5, 3])
}

function ring(
  p: Part,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: number,
  width = 1.7,
  angle = 2 * Math.PI,
) {
  const path: Array<[number, number, number, number]> = []
  for (let i = 0; i <= 14; i++) {
    const a = (i * angle) / 14 + (Math.PI * 2 - angle) / 2
    path.push([x + r * Math.cos(a), y + r * Math.sin(a), z, width])
  }
  // Split the circle into arcs so the tube always has a tangent.
  p.stroke(tint, path.slice(0, 8), 1, 0, 6)
  p.stroke(tint, path.slice(7), 1, 0, 6)
}
function cheek(p: Part, d: number, tint: number) {
  p.stroke(tint, [
    [d * 10, -8, 19.8, 0.68],
    [d * 15, -7, 16.2, 1.38],
    [d * 19, -5, 11.1, 0.18],
  ])
}
function scarf(p: Part, tint: number) {
  p.oval(tint, [0, -15, 10], [22, 11, 14], [0.16, 0, -0.1], 1)
  p.stroke(ink, [
    [-18, -9, 16, 0.5],
    [-6, -12, 24, 1],
    [8, -14, 24, 0.8],
    [17, -17, 20, 0.2],
  ])
}
export function newHead(p: Part, role: string, tint: number, trim: number, variant?: string) {
  const { style, base, shine } = wardrobe(role)!
  if (variant === 'skin-fox') sculptHair(p, role, 'long', 0x1f1622, 0x754154, tint)
  else sculptHair(p, role, style, base, shine, variant === 'skin-nova' ? gold : tint, variant)
  switch (role) {
    case 'comet':
      p.oval(tint, [0, 11, 0], [24.5, 4, 23.2], [0, 0, -0.15])
      for (const d of sides) {
        headset(p, d, dark)
        fins(p, d, steel)
      }
      break
    case 'skater':
      p.oval(0x084550, [0, 17, 0], [26, 17, 25], [0, 0, 0], 1)
      p.oval(0x176070, [0, 12, 1], [27, 7, 25.5])
      p.stroke(ink, [
        [-22, 15, 17, 2.4],
        [-11, 14, 24, 4.8],
        [0, 14, 25, 3.7],
        [11, 14, 24, 4.8],
        [22, 15, 17, 2.4],
      ])
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          c = Math.cos(a),
          s = Math.sin(a)
        p.stroke(
          0x126572,
          [
            [26 * c, 17, 25 * s, 0.88],
            [23.8 * c, 24, 22.8 * s, 1.03],
            [15.4 * c, 30.6, 14.9 * s, 0.91],
            [3.6 * c, 34, 3.4 * s, 0.42],
          ],
          0.78,
          0,
          5,
        )
      }
      for (const d of sides) {
        p.oval(ink, [d * 10, 14, 24], [11, 7.8, 5], [0, d * 0.2, 0])
        p.finish('glass', () => p.oval(gold, [d * 10, 14, 26.6], [9.64, 5.9, 4.66], [0, d * 0.2, 0]))
        p.oval(white, [d * 10, 15, 31.25], [4, 1, 1], [0, 0, 0.58])
      }
      break
    case 'kite':
      for (const d of sides) {
        fins(p, d, tint)
        p.oval(gold, [d * 20, 0, 12], [4, 4, 4])
      }
      break
    case 'pilot':
      specs(p, white, 0x03afc9, true)
      for (const d of sides) {
        p.oval(white, [d * 20, -5, 4], [1.4, 1.5, 1.7])
        ring(p, d * 20.6, -9, 4, 4, white, 1)
      }
      break
    case 'ink':
      p.stroke(tint, [
        [-19, 21, -4, 1.4],
        [0, 25, -5, 2],
        [24, 31, -8, 0.7],
      ])
      p.oval(gold, [16, 29, -7], [4, 4, 4])
      for (const d of sides) cheek(p, d, ink)
      break
    case 'bridge':
      cap(p, 0x176162, tint, 'work')
      p.box(tint, [0, 32, 0], [5, 5, 29], [0, 0, 0], 0.6)
      lens(p, 0, 19, 25, 6, 0xffec9e, 0x704427)
      for (const d of sides) {
        p.box(white, [d * 19, -6, 10], [4, 11, 7], [0.3, d * 0.3, 0])
      }
      break
    case 'compass':
      cap(p, 0xb48a58, gold)
      lens(p, 10, -1, 24, 7, 0x057967, gold)
      p.box(white, [10, 0, 30], [2, 10, 1], [0, 0, -0.55])
      p.stroke(gold, [
        [18, 0, 24, 1],
        [22, -10, 17, 1],
        [21, -17, 10, 0.8],
      ])
      break
    case 'ferry':
      p.stroke(
        0xaf7341,
        [
          [0, 10, 0, 36],
          [0, 14, 0, 34],
          [0, 32, 0, 9],
          [0, 33, 0, 3],
        ],
        1,
        1,
        20,
      )
      p.oval(tint, [0, 11, 0], [36.5, 1.8, 35])
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          x = Math.cos(a),
          z = Math.sin(a)
        p.stroke(gold, [
          [x * 8, 33, z * 8, 0.5],
          [x * 34, 14, z * 34, 0.85],
        ])
      }
      break
    case 'amber':
      for (const d of sides) {
        ring(p, d * 21, -11, 8, 6, gold, 1.45)
        p.oval(gold, [d * 20, -5, 6], [2.2, 2.2, 3])
      }
      break
    case 'lark':
      for (const d of sides) {
        p.plate(
          gold,
          [
            [0, 3, 25],
            [d * 27, 10, 15],
            [d * 18, -5, 20],
            [d * 4, -7, 25],
            [0, -12, 24],
          ],
          2,
        )
        p.oval(dark, [d * 10, -1, 24], [7.3, 3.1, 2], [0, d * 0.2, d * 0.19])
        p.box(tint, [d * 9, 0, 26], [8, 1.4, 1], [0, d * 0.2, d * 0.25])
      }
      break
    case 'mint':
      if (variant === 'skin-mint') {
        for (const d of sides) {
          ring(p, d * 10, -1, 24, 7.3, 0xc8455c, 0.85)
          ring(p, d * 10, -1, 24.34, 7.33, 0xffbc88, 0.41, Math.PI * 0.85)
          p.oval(0xffdbcd, [d * 10 - 3, 3, 24.91], [1.64, 0.61, 0.4], [0, 0, 0.6])
          p.oval(0xff99af, [d * 10 + 3, -5.7, 24.5], [1.28, 0.44, 0.4], [0, 0, 0.59])
          p.stroke(gold, [
            [d * 17, -1, 24, 0.76],
            [d * 21, 0.51, 19, 0.76],
            [d * 22, 1, 1, 0.6],
          ])
        }
        p.box(gold, [0, 0.1, 24], [5, 1.1, 1.1])
        for (const y of [9, 13]) p.box(white, [-18, y, 18], [9, 2.45, 3], [0, -0.45, -0.39])
        break
      }
      p.oval(0xf378ae, [18, 15, 11], [4, 3, 4])
      for (const y of [7, 11]) p.box(white, [16, y, 19], [9, 2.5, 3], [0, 0.45, -0.45])
      break
    case 'dealer':
      if (variant === 'skin-dealer') {
        p.oval(0x874827, [0, 18, -2], [27, 11.5, 25], [0, 0, -0.14], 0.64)
        p.oval(0x442222, [0, 12, -1], [24, 5.4, 22], [0, 0, -0.15])
        p.oval(0x492b1f, [1, 13, 15], [23, 2.26, 15], [0.12, 0, -0.16])
        p.oval(0xa4622b, [1, 13.6, 15], [23.2, 1.83, 15.3], [0.12, 0, -0.16])
        for (const d of sides) {
          p.stroke(0x58261d, [
            [-2, 29.6, -1, 0.44],
            [d * 5, 28.6 - d, 8, 0.59],
            [d * 9, 25 - d, 15, 0.6],
            [d * 12, 21 - d * 2, 19.9, 0.61],
            [d * 14, 15 - d * 2, 19, 0.67],
          ])
          p.oval(gold, [d * 18, 15 - d * 2.7, 16.5], [1.46, 1.43, 0.94])
        }
        p.oval(0x8f5331, [-3.7, 30, -1], [2.8, 1.37, 2.8])
        p.box(gold, [-16, 17, 18], [5.34, 3.21, 1.94], [0, -0.46, -0.18])
      } else cap(p, 0xf1e4cd, 0x762642, 'wide')
      specs(p, dark, ink, true)
      for (let i = -3; i <= 3; i++)
        p.box(steel, [i * 3, -17 + Math.abs(i) * 0.5, 17.7], [1, 2.5, 1], [0.34, 0, i * 0.1])
      break
    case 'bandage':
      for (const y of [5, 8, 11]) p.oval(white, [0, y, 0], [25, 3, 24], [0, 0, -0.12], 0.35)
      p.box(white, [-9, -1, 24], [14, 13, 4], [0, -0.2, -0.07], 0.5)
      p.box(white, [11, -12, 18], [10, 4, 3], [0, 0.55, -0.3])
      break
    case 'swallow':
      for (const d of sides) {
        headset(p, d, tint)
        fins(p, d, white)
      }
      break
    case 'lamp':
      for (const d of sides) headset(p, d, jade)
      break
    case 'clock':
      if (variant === 'skin-clock') tint = gold
      // The clockwork headpiece sits at the temple, above the ear.
      lens(p, 19, 6, 16, 6.5, 0x733c1e, gold)
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        p.box(tint, [19 + 9 * Math.cos(a), 6 + 9 * Math.sin(a), 19], [4, 3, 4], [0, 0, a])
      }
      p.stroke(gold, [
        [16, 3, 22, 1],
        [19, 6, 22, 1],
        [19, 11, 22, 0.9],
      ])
      break
    case 'moon':
      specs(p, ink, 0x312664, true)
      for (const d of sides) {
        headset(p, d, trim)
        p.oval(tint, [d * 11, -10, 20], [1.6, 3.3, 1.5])
      }
      ring(p, 23, 18, 10, 10, gold, 2, Math.PI * 1.46)
      break
    case 'rime':
      winterRuff(p)
      specs(p, steel, 0x15d6ed)
      scarf(p, white)
      break
    case 'crane':
      if (variant === 'skin-crane') break
      p.plate(
        white,
        [
          [13, 10, 17],
          [11, 28, 11],
          [23, 19, 14],
          [35, 29, 6],
          [29, 15, 9],
          [34, 12, 14],
          [21, 7, 18],
        ],
        3,
      )
      p.plate(
        0x98bce9,
        [
          [17, 13, 19],
          [23, 18, 16],
          [31, 24, 10],
          [25, 10, 16],
        ],
        1,
      )
      p.stroke(tint, [
        [21, 9, 13, 2],
        [28, -10, 6, 2],
        [34, -18, 4, 0.4],
      ])
      break
    case 'tide':
      respirator(p, tint)
      for (const d of sides)
        p.stroke(
          ink,
          [
            [d * 10, -13, 23, 3.5],
            [d * 17, -24, 20, 3],
            [d * 30, -22, 8, 3],
            [d * 23, -10, -5, 2.5],
          ],
          1,
          0.5,
        )
      break
    case 'lynx':
      for (const d of sides) {
        headset(p, d, tint)
        p.plate(
          0xcdb387,
          [
            [d * 11, 20, 12],
            [d * 26, 36, 7],
            [d * 25, 9, 12],
          ],
          5,
        )
        p.plate(
          ink,
          [
            [d * 16, 21, 13],
            [d * 24, 30, 9],
            [d * 23, 16, 13],
          ],
          2,
        )
      }
      break
    case 'ram':
      for (const d of sides) {
        p.oval(gold, [d * 19.7, -6, 3.4], [2, 2, 2])
      }
      break
    case 'vanguard':
      cap(p, 0xb35625, ink, 'rear')
      p.oval(white, [21, -8, 8], [1.7, 3, 2])
      break
    case 'falcon':
      flightVisor(p, tint)
      break
    case 'bastion':
      heavyHelm(p, tint)
      p.box(steel, [0, 5, -24], [21, 16, 3], [0, 0, 0], 0.53)
      for (let i = -1; i <= 1; i++) p.box(i ? tint : ink, [0, 5 + i * 3, -26], [14, 1.8, 1.4])
      break
    case 'infra':
      p.oval(trim, [0, 6, 0], [25, 9, 24], [0, 0, 0], 0.6)
      p.box(ink, [0, 1, 23], [35, 14, 6], [0, 0, 0], 1)
      for (const d of sides) {
        lens(p, d * 10, 0, 26, 7.6, 0xd81e72, ink)
        ring(p, d * 10, 0, 30, 6.6, tint, 0.8)
        headset(p, d, trim)
      }
      break
    case 'matrix':
      for (let i = 0; i < 4; i++) {
        const t = i * 0.54
        p.box(i % 2 ? steel : ink, [15 * Math.cos(t), 16 * Math.sin(t), 15], [11, 9, 7], [0, 0.45, t], 0.5)
        p.box(tint, [15 * Math.cos(t), 16 * Math.sin(t), 19], [6, 1.7, 2], [0, 0.45, t])
      }
      lens(p, 10, -2, 22, 5, tint, steel)
      cheek(p, 1, tint)
      break
    case 'helm':
      cap(p, ink, gold)
      p.oval(dark, [0, 24, 0], [29, 8, 26], [0, 0, -0.06], 0.8)
      p.plate(
        gold,
        [
          [-7, 26, 26],
          [0, 23, 27],
          [7, 26, 26],
          [4, 18, 27],
          [0, 15, 27],
          [-4, 18, 27],
        ],
        2,
      )
      break
    case 'sleeper':
      for (const d of sides) lens(p, d * 11, 0, 23, 8, tint, steel)
      respirator(p, white)
      break
    case 'engineer':
      if (variant === 'skin-engineer') {
        for (const d of sides) {
          lens(p, 10 * d, 17, 17, 6.61, 0x77484c, gold)
          ring(p, 21 * d, -8, 7, 3.6, gold, 0.72)
          p.stroke(0x6d4234, [
            [d * 16, 18, 14, 1.84],
            [d * 23, 14, 5, 2.22],
            [d * 22, 11, -11, 2.33],
          ])
        }
        p.box(gold, [0, 18, 17], [5.8, 1.74, 2.42])
        break
      }
      cap(p, 0xe19129, ink, 'work')
      p.stroke(
        base,
        [
          [-19, 11, 13, 5],
          [-23, -1, 15, 4],
          [-19, -12, 16, 2],
          [-15, -16, 15, 0.5],
        ],
        1,
        0.5,
      )
      lens(p, 0, 19, 25, 6, tint, steel)
      break
    case 'judge':
      ring(p, 9, -2, 24, 7.3, 0xc4936c, 0.94)
      p.stroke(gold, [
        [16, 0, 24, 0.5],
        [19, -7, 18, 0.6],
        [21, -11, 14, 0.45],
      ])
      for (const d of sides) p.oval(gold, [d * 21, -9, 9], [1.7, 4.5, 2])
      break
    case 'fox':
      if (variant !== 'skin-fox') hoodShell(p, 0x211c32, 0xcd783c, false, false)
      p.oval(0x191528, [0, 4, -1], [22, 22, 21])
      for (const d of sides) {
        p.finish('metal', () =>
          p.stroke(gold, [
            [d * 21, 8, 12, 1],
            [d * 25, 7, 15, 1],
            [d * 27, -2, 16, 0.66],
            [d * 27, -8, 15, 0.84],
          ]),
        )
        p.oval(0x69302b, [d * 26, 6, 16], [4, 4, 1.9])
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 0.4
          const x = d * (26 + 3.1 * Math.cos(a))
          const y = 6 + 3.1 * Math.sin(a)
          p.oval(0xc8401e, [x, y, 17], [2.5, 2.5, 1.6])
        }
        p.oval(gold, [d * 26, 6, 18], [1.94, 1.94, 1.66])
        p.oval(0xc33824, [d * 27, -7, 15], [2.37, 2.91, 2.43])
        p.oval(gold, [d * 27, -10, 15], [2.4, 1, 2.57])
        for (let j = -2; j <= 2; j++)
          p.stroke(j % 2 ? 0xee6218 : 0xc43116, [
            [d * (27 + j * 0.5), -10, 15, 1.23],
            [d * (28 + j), -16, 16, 1.27],
            [d * (31 + j * 1.47), -22 + j, 13, 0.51],
          ])
      }
      p.oval(white, [0, 1, 11], [23.5, 25, 17])
      for (const d of sides) {
        p.plate(
          white,
          [
            [d * 6, 20, 15],
            [d * 26, 34, 19],
            [d * 20, 4, 21],
            [d * 7, -16, 20.2],
          ],
          5,
        )
        p.plate(
          red,
          [
            [d * 13, 20, 21],
            [d * 23, 29, 20.8],
            [d * 18, 13, 22],
          ],
          3,
        )
        p.oval(red, [d * 10, 1, 26], [8, 3.6, 2.3], [0, d * 0.26, d * 0.4])
        p.oval(ink, [d * 10, 1, 28], [6, 2, 2], [0, d * 0.26, d * 0.4])
        p.stroke(red, [
          [d * 6, -9, 28, 0.8],
          [d * 15, -5, 24, 2],
          [d * 18, -2, 21, 0.7],
        ])
      }
      p.plate(
        0xb02819,
        [
          [0, 7, 27.9],
          [-3.6, 13, 26.5],
          [0, 18, 23],
          [3.6, 13, 26.5],
        ],
        1.5,
      )
      p.oval(gold, [0, 13.2, 27.2], [1.53, 1.78, 1.44])
      for (const d of sides) {
        p.stroke(0xee4722, [
          [d * 4, 11, 27, 0.14],
          [d * 9, 14, 25.2, 1.49],
          [d * 15, 11, 23, 0.51],
        ])
        p.stroke(0xc52816, [
          [d * 6, -12, 26, 0.26],
          [d * 12, -9, 24, 1.54],
          [d * 17, -7, 22, 0.55],
        ])
        p.stroke(ink, [
          [0, -13, 27, 0.55],
          [d * 2, -16, 24, 0.47],
          [d * 6, -15, 24, 0.23],
        ])
      }
      p.oval(ink, [0, -12, 27], [3, 2, 2])
      break
    case 'doctor':
      ring(p, 9, -3, 24, 7.7, gold, 1)
      for (const d of sides) cheek(p, d, trim)
      p.stroke(0x7c72ec, [
        [10, -7.8, 19.6, 0.75],
        [16, -6.6, 15.5, 0.96],
        [18, -5.3, 12.6, 0.35],
      ])
      break
    case 'heart':
      p.oval(0x8e1f48, [11, 23, 4], [17, 7, 17], [0, 0, -0.34], 1)
      p.oval(ink, [9, 18, 5], [16, 3, 17], [0, 0, -0.34])
      for (const d of sides) p.oval(red, [11 + d, -9, 18.52], [1.6, 2.6, 1], [0, 0.45, -d * 0.6])
      break
    case 'copper':
      specs(p, dark, ink, true)
      for (const d of sides)
        p.plate(
          trim,
          [
            [d * 19, -5, 14],
            [d * 14, -15, 19],
            [0, -19, 22],
            [0, -25, 19],
            [d * 17, -19, 18],
          ],
          4,
        )
      break
    case 'flame':
      cap(p, red, gold, 'work')
      p.oval(red, [0, 11, 0], [28, 3, 31], [0.04, 0, 0], 0.7)
      p.stroke(
        gold,
        [
          [0, 21, -25, 3],
          [0, 31, -16, 2.9],
          [0, 35, -3, 2.8],
          [0, 32, 13, 2.8],
          [0, 23, 22, 2.4],
        ],
        0.84,
      )
      p.box(steel, [0, 14, 25], [32, 9, 5], [0.2, 0, 0], 1)
      p.box(blue, [0, 15, 28], [29, 6, 2])
      break
    case 'outpost':
      p.oval(dark, [0, 19, -1], [27, 14, 25], [0, 0, 0], 1)
      p.oval(0xd7bc98, [0, 15, 17], [23, 7.8, 7.5])
      for (let j = -4; j <= 4; j++)
        p.oval(
          j % 2 ? 0xe1c9ac : 0xd7bc98,
          [j * 4.9, 15 - j * j * 0.08, 21.3 - j * j * 0.37],
          [4.6, 6.6, 4],
          [0.16, 0.08 * j, 0.08 * j],
        )
      for (let j = -2; j <= 2; j++)
        p.stroke(0x394033, [
          [j * 6, 16, -24 + j * j * 0.75, 0.83],
          [j * 5, 26, -20 + j * j, 0.85],
          [j * 3, 33, -6, 0.55],
        ])
      for (const d of sides) {
        p.box(0x634636, [d * 23, 2, 4], [10, 30, 16], [0.1, 0, 0], 1)
        for (let i = -1; i <= 1; i++)
          p.oval(i === 0 ? 0xb79578 : 0xe0cbaa, [d * 24, i * 9 + 1, 11], [4, 6, 5])
      }
      p.stroke(
        steel,
        [
          [21, 8, -2, 2],
          [26, 39, -6, 1],
        ],
        1,
        0.3,
      )
      p.oval(tint, [26, 39, -6], [2, 3, 2])
      scarf(p, 0x344131)
      break
    case 'nova':
      if (variant === 'skin-nova') {
        for (const d of sides) ring(p, 21 * d, -9, 6, 3.5, gold, 0.85)
        p.oval(0x8c2634, [14, -5, 18], [0.66, 0.61, 0.56])
        p.flow('hair', 0, -43, () => {
          p.stroke(gold, [
            [30, -25, -6, 1],
            [35, -27, -3, 0.64],
            [37, -30, -2, 0.64],
          ])
          p.box(gold, [37, -31, -2], [5, 5, 1.4], [0, 0.1, 0.78])
        })
        break
      }
      ring(p, 0, 4, 6, 30, white, 3)
      ring(p, 0, 4, 8, 29, trim, 1.6)
      p.stroke(blue, [
        [-22, 15, 18, 0.5],
        [-15, 23, 21, 1.3],
        [-4, 27, 18, 0.5],
      ])
      for (const d of sides) headset(p, d, white)
      break
    case 'sonar':
      for (const d of sides) {
        headset(p, d, tint)
        cheek(p, d, steel)
        for (let i = 0; i < 3; i++)
          p.oval(i === 1 ? ink : tint, [d * (29 + i * 1.6), 0, 2], [3, 11 - i * 3, 11 - i * 3])
      }
      break
    case 'lens':
      p.oval(variant === 'skin-lens' ? 0xf3d9b8 : 0x9c3547, [-3, 20, -1], [27, 10, 25], [0, 0, 0.22], 0.9)
      p.oval(dark, [-2, 14, -1], [25, 4, 24], [0, 0, 0.22])
      if (variant === 'skin-lens') {
        ring(p, -9, -1, 24, 7.7, 0xbc1c35, 1.19)
        p.box(0x8d4235, [-18, 0, 21], [8, 2.97, 2], [0, -0.54, 0])
        p.oval(0xd94f62, [-12, 1, 24], [2.44, 0.58, 0.53], [0, 0, 0.67])
        p.box(gold, [14, 17, 18], [5, 5, 2.4], [0, 0.47, 0.78])
        break
      }
      for (const d of sides) ring(p, d * 9, -2, 24, 7.7, 0xb78f76, 0.98)
      p.box(0xb78f76, [0, 0, 24], [5, 1.5, 1.3])
      break
  }
}

// Screen-left at rest is the model's anatomical right. Equipment follows
// that same wrist through a stride, regardless of the current camera angle.
const rightHand = new Set([
  'guide',
  'lucky',
  'kite',
  'ink',
  'mint',
  'clock',
  'tide',
  'bandage',
  'lynx',
  'matrix',
  'sleeper',
  'doctor',
  'fox',
  'flame',
  'outpost',
  'sonar',
])
function binoculars(p: Part, glass: number, frame: number) {
  p.box(ink, [4, -17, 15], [15, 4, 5], [0, 0, 0], 0.52)
  for (const x of [-1.2, 9.2]) {
    p.stroke(
      dark,
      [
        [x, -17, 11, 3],
        [x, -17, 16, 4.3],
        [x, -17, 20, 4.5],
      ],
      1,
      0.5,
      12,
    )
    p.finish('metal', () =>
      p.stroke(
        frame,
        [
          [x, -17, 18, 4.7],
          [x, -17, 20.5, 4.7],
        ],
        1,
        0,
        12,
      ),
    )
    p.finish('glass', () => p.oval(glass, [x, -17, 20.8], [3.65, 3.65, 1.5]))
    p.oval(white, [x - 1, -15.8, 22], [1, 0.7, 0.46])
  }
}
function playingCards(p: Part, gala: boolean) {
  for (const n of [-1, 0, 1]) {
    const angle = -n * 0.39,
      rot: [number, number, number] = [0, 0, angle]
    const x = 4 + n * 4.3,
      y = -11.9 - Math.abs(n),
      z = 15.6 + n * 1.7
    p.box(gala ? gold : 0x85243f, [x, y, z], [8.5, 14, 0.92], rot, 0.27)
    p.box(gala ? dark : white, [x, y, z + 0.52], [7.55, 13.1, 0.48], rot)
    if (gala) {
      p.box(gold, [x, y, z + 0.93], [4.2, 4.2, 0.34], [0, 0, angle + 0.78])
      p.box(0x980e46, [x, y, z + 1.15], [2.7, 2.7, 0.24], [0, 0, angle + 0.78])
    } else {
      for (const d of sides)
        p.oval(red, [x + d * 1.27, y + 1.67 - n * d * 0.44, z + 0.83], [1.57, 1.72, 0.37])
      p.plate(
        red,
        [
          [x - 2.9, y + 1 + n, z + 1.1],
          [x + 2.9, y + 1 - n, z + 1.1],
          [x - n, y - 2.75, z + 1.1],
        ],
        0.42,
      )
    }
  }
}
function ticketPair(p: Part) {
  for (const d of sides) {
    const rot: [number, number, number] = [0, 0, -d * 0.2]
    p.box(0xe78e19, [4 + d * 3.6, -12, 15 + d], [7.4, 14, 1.1], rot, 0.32)
    p.box(gold, [4 + d * 3.6, -12, 15.6 + d], [6.6, 13.2, 0.6], rot)
    p.box(ink, [4 + d * 4, -10.6, 16.2 + d], [4.1, 4.3, 0.75], rot)
    p.box(0xffebb1, [4 + d * 4.1, -10, 16.65 + d], [3.1, 1.6, 0.42], rot)
    p.box(ink, [4 + d * 3.2, -14.5, 16.2 + d], [4.2, 0.88, 0.63], rot)
  }
}
function editionProp(p: Part, variant: string, side: number) {
  // Each edition uses the hand indicated in its portrait. The captain's
  // salute stays free while the binoculars sit in her opposite hand.
  if (side < 0) return
  switch (variant) {
    case 'skin-lucky':
      ticketPair(p)
      break
    case 'skin-radar':
      binoculars(p, 0xe08a31, gold)
      break
    case 'skin-ace':
      playingCards(p, true)
      break
    case 'skin-scout':
      p.finish('metal', () => p.oval(0xd5965d, [4, -14, 14], [5, 5, 2], [0, 0, 0], 0.44))
      ring(p, 4, -14, 15.7, 4.1, gold, 0.52)
      p.box(0x75432d, [4, -14, 16], [4.6, 5, 0.66])
      p.box(gold, [4, -13.4, 16.6], [3.35, 1.67, 0.5])
      break
    case 'violet':
      p.box(ink, [4, -17, 14], [5, 15, 4], [0.15, 0, -0.24], 0.48)
      p.finish('glow', () => p.box(0xc745ff, [5, -12, 15.5], [3.5, 8, 2], [0.15, 0, -0.24]))
      break
  }
}
export function tool(p: Part, role: string, tint: number, trim: number, side: number, skin?: string) {
  if (skin) {
    editionProp(p, skin, side)
    return
  }
  if (role === 'judge' && side < 0) {
    // The open book and gavel are on opposite wrists.
    const wood = 0x80302a
    p.stroke(wood, [
      [-1, -22, 9, 1.5],
      [-4, -17, 12, 1.4],
      [-8, -7, 15, 1.25],
    ])
    p.stroke(
      wood,
      [
        [-15, -9, 15, 4.4],
        [-12, -8, 15, 4.6],
        [-8, -7, 15, 3.8],
        [-4, -6, 15, 4.6],
        [-1, -5, 15, 4.4],
      ],
      1,
      0.5,
      10,
    )
    p.finish('metal', () =>
      p.stroke(gold, [
        [-9.5, -7.4, 15, 4.55],
        [-6.5, -6.6, 15, 4.55],
      ]),
    )
    return
  }
  if (role === 'ram') {
    p.oval(0x941e33, [side * 3, -18, 10], [8.6, 8.6, 9], [0, 0, 0], 1)
    p.oval(0xff6a4e, [side * 3, -15, 16], [5, 3, 3])
    p.oval(0xc73634, [-side, -17, 15], [4, 4, 3])
    return
  }
  const right = rightHand.has(role)
  if (side < 0 !== right) return
  if (right) p.mirrorX(() => equipment(p, role, tint, trim))
  else equipment(p, role, tint, trim)
}
function equipment(p: Part, role: string, tint: number, trim: number) {
  if (role === 'amber') {
    p.finish('metal', () => {
      p.stroke(gold, [
        [3, -16, 14, 0.62],
        [6, -20, 14, 0.63],
        [5, -26, 15, 0.6],
      ])
      ring(p, 5, -26, 15, 1.5, gold, 0.53)
    })
    p.finish('glass', () => {
      p.stroke(
        0xf68014,
        [
          [5, -27, 15, 0.7],
          [5, -30, 15, 3.55],
          [5, -34, 15, 2.85],
          [5, -36, 15, 0.34],
        ],
        0.63,
        0.5,
        6,
      )
      p.stroke(
        gold,
        [
          [5, -27, 15, 0.46],
          [6, -30, 16.3, 1.35],
          [5, -34, 16.5, 0.75],
        ],
        0.58,
        0,
        6,
      )
    })
  } else if (role === 'kite') {
    // A winding reel held by its grip. The string ends in a paper charm.
    p.stroke(
      0x825030,
      [
        [4, -16, 7, 1.65],
        [4, -16, 20, 1.65],
      ],
      1,
      0.38,
      8,
    )
    p.stroke(
      white,
      [
        [4, -16, 13, 4],
        [4, -16, 18, 4],
      ],
      1,
      0,
      12,
    )
    for (const z of [13, 18])
      p.stroke(
        gold,
        [
          [4, -16, z, 5.6],
          [4, -16, z + 0.84, 5.6],
        ],
        1,
        0.3,
        12,
      )
    p.oval(ink, [4, -16, 19.6], [1.8, 1.8, 1])
    p.stroke(white, [
      [9, -16, 16, 0.48],
      [12, -22, 16, 0.42],
      [12, -28, 16, 0.4],
    ])
    p.plate(
      gold,
      [
        [12, -27, 16],
        [8, -23, 16],
        [10, -29, 17],
        [15, -30, 16],
        [17, -24, 16],
      ],
      0.6,
    )
  } else if (role === 'lamp') {
    ring(p, 4, -19, 14, 5.2, gold, 0.83)
    p.finish('metal', () => {
      p.stroke(
        0x98501e,
        [
          [4, -27, 14, 7.5],
          [4, -24, 14, 6],
          [4, -22, 14, 3],
        ],
        1,
        0.38,
        12,
      )
      p.stroke(
        0x794228,
        [
          [4, -38, 14, 7.25],
          [4, -36, 14, 6.8],
          [4, -35, 14, 5.1],
        ],
        1,
        0.32,
        12,
      )
      for (const y of [-27, -36])
        p.stroke(
          gold,
          [
            [4, y, 14, 7.6],
            [4, y + 1, 14, 7.6],
          ],
          1,
          0,
          12,
        )
      for (const d of sides) {
        p.stroke(0x65391b, [
          [4 + d * 5, -36, 14, 1],
          [4 + d * 7, -33, 14, 1],
          [4 + d * 7, -27, 14, 1],
          [4 + d * 4, -24, 14, 1],
        ])
        p.stroke(gold, [
          [4 + d * 4, -36, 19, 0.54],
          [4 + d * 4, -31, 19.6, 0.48],
          [4 + d * 4, -27, 19, 0.57],
        ])
      }
    })
    p.finish('glow', () => {
      p.oval(0xff9515, [4, -31, 14], [5.9, 6.8, 5.6])
      p.oval(0xffef86, [4, -31.8, 19.1], [2.8, 3.9, 1.37])
    })
  } else if (role === 'mint') {
    p.stroke(
      0xf785a1,
      [
        [4, -24, 15, 4.5],
        [4, -12, 15, 6],
      ],
      1,
      0.55,
      10,
    )
    p.oval(0xffd2e5, [4, -12, 15], [6, 4, 6])
    p.box(trim, [4, -8, 15], [6, 3, 6], [0, 0, 0], 0.5)
    p.oval(white, [4, -16, 20], [4.5, 4.5, 1])
    p.oval(0xf85a75, [4, -16, 21], [3.6, 3.6, 1])
  } else if (role === 'fox') {
    // A folding fan opens from the wrist. Its ribs travel with the hand.
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.31 + 0.6
      p.box(
        i % 2 ? 0xb82d1f : 0xe57832,
        [3 + 11 * Math.sin(angle), -18 + 11 * Math.cos(angle), 17 + i * 0.24],
        [7, 20, 1.4],
        [0, 0, -angle],
      )
      p.stroke(gold, [
        [3, -18, 18, 0.6],
        [3 + 21 * Math.sin(angle), -18 + 21 * Math.cos(angle), 19, 0.6],
      ])
    }
    p.oval(gold, [3, -18, 18], [2.4, 2.4, 1.3])
  } else if (role === 'compass') {
    p.stroke(
      0xe2b47f,
      [
        [0, -26, 12, 4.2],
        [6, -6, 16, 4.2],
      ],
      1,
      0.5,
    )
    p.oval(0xfff4d4, [6, -6, 16], [4.3, 1.6, 4.3], [0.6, 0, -0.28])
    p.oval(0x492a22, [6.5, -5, 17], [2, 1.4, 2], [0.6, 0, -0.28])
    p.oval(trim, [4, -14, 14], [5, 2.6, 5], [0, 0, -0.28])
  } else if (role === 'ace') {
    p.oval(0x1a389d, [7, -25, 12], [10, 10, 10], [0, 0, 0], 0.7)
    p.oval(ink, [7, -25, 16], [10.5, 6.3, 7])
    p.finish('glass', () => p.oval(0xff8614, [7, -25, 17], [10.2, 5.2, 7]))
    p.box(0xffefa3, [9, -24, 24], [3, 6, 1], [0, 0, 0.28])
    for (const x of [3, 7, 11]) p.box(white, [x, -19, 20], [2.7, 2.7, 1], [0, 0, 0.1])
  } else if (role === 'comet') {
    p.oval(ink, [4, -13, 8], [7.5, 4, 6])
    ring(p, 6, -13, 14, 3.7, gold, 0.63)
    p.oval(ink, [6, -13, 14.5], [3.3, 3.3, 0.9])
    p.stroke(white, [
      [4, -12, 15.5, 0.42],
      [6, -13, 15.5, 0.42],
      [6, -10.95, 15.5, 0.4],
    ])
  } else if (role === 'skater') {
    // Waterfall nose and tail, two trucks and four wheels on the underside.
    const deck = 0x122337
    p.box(deck, [7, -16, 13], [12, 26, 3], [0, 0, 0], 0.65)
    for (const end of sides) {
      p.oval(deck, [7, -16 + 12 * end, 13], [6.3, 6, 2], [end * -0.16, 0, 0], 0.5)
      const y = -16 + 10 * end
      p.box(steel, [7, y, 16], [12, 2.5, 4])
      for (const x of [1, 13]) {
        p.oval(ink, [x, y, 18], [2.1, 3, 3], [0, 0, 0], 0.4)
        p.oval(mint, [x, y, 20], [1.5, 2.1, 1.5])
      }
    }
    for (const y of [-18, -13])
      for (const d of sides) p.box(mint, [7 + d * 2, y, 15], [5, 2.5, 1], [0, 0, -d * 0.6])
  } else if (role === 'lens') {
    p.box(ink, [0, -16, 15], [15, 10, 7], [0, 0, 0], 1)
    p.box(steel, [0, -12, 15], [7, 5, 7], [0, 0, 0], 0.43)
    p.oval(ink, [5, -11, 16], [2, 1.5, 2])
    p.stroke(
      steel,
      [
        [1, -16, 18, 5.35],
        [1, -16, 22, 5.35],
      ],
      1,
      0.5,
      12,
    )
    p.stroke(
      ink,
      [
        [1, -16, 22, 5],
        [1, -16, 23, 5],
      ],
      1,
      0,
      12,
    )
    p.finish('glass', () => p.oval(0x3189d9, [1, -16, 23], [4, 4, 1.6]))
    p.oval(white, [0, -15, 24.4], [1, 0.78, 0.34])
    p.box(white, [-4, -12, 19], [4, 2, 1])
  } else if (role === 'ink' || role === 'ferry') {
    p.stroke(
      0x945830,
      [
        [10, -32, 10, 1.6],
        [3, -16, 9, 1.75],
        [-5, 2, 9, 1.5],
      ],
      1,
      0.5,
    )
    if (role === 'ink')
      p.stroke(white, [
        [-5, 2, 9, 3],
        [-7, 6, 9, 3.5],
        [-6, 11, 9, 0.4],
      ])
    else {
      p.plate(
        trim,
        [
          [6, -23, 10],
          [12, -27, 10],
          [17, -37, 10],
          [9, -40, 10],
          [6, -30, 10],
        ],
        2.3,
      )
      p.stroke(0x7e4b2e, [
        [7, -24, 10, 1.4],
        [12, -36, 10, 0.53],
      ])
      p.stroke(tint, [
        [8, -30, 11, 0.38],
        [13, -32, 11, 0.91],
      ])
    }
  } else if (role === 'engineer') {
    p.stroke(steel, [
      [2, -27, 14, 2],
      [5, -9, 14, 2.2],
    ])
    p.plate(
      0x9faac1,
      [
        [3, -13, 16],
        [-1, -9, 16],
        [0, -3, 16],
        [3, -7, 16],
        [7, -5, 16],
        [7, 0, 16],
        [11, -3, 16],
        [10, -10, 16],
        [7, -12, 16],
      ],
      4,
    )
    ring(p, 2, -28, 14, 2.8, steel, 0.85)
    p.box(tint, [3, -22, 15], [4.4, 7, 4], [0, 0, -0.19])
  } else if (role === 'lark') {
    p.stroke(
      ink,
      [
        [2, -24, 14, 2],
        [6, -8, 14, 2.5],
      ],
      1,
      0.4,
    )
    p.finish('metal', () => p.oval(gold, [6, -6, 14], [5, 6, 5], [0, 0, -0.17], 0.8))
    p.oval(white, [6, -4, 17], [3, 1.2, 1])
    p.box(0xae632f, [6, -7, 18], [9, 1.4, 1], [0, 0, -0.17])
  } else if (role === 'pilot') {
    p.box(white, [4, -12, 14], [12, 6, 8], [0, 0, 0], 0.7)
    lens(p, 4, -12, 18, 2.8, jade)
    for (const d of sides) {
      p.box(steel, [4 + d * 8, -11, 14], [7, 2, 3])
      p.oval(mint, [4 + d * 10, -9, 14], [6, 1.3, 5], [0, 0, 0], 0.5)
    }
  } else if (role === 'moon') {
    p.finish('glass', () => p.oval(0xb9a5ff, [4, -13, 15], [7, 7, 7], [0, 0, 0], 0.6))
    p.oval(white, [1, -10, 20], [3, 2.5, 1.3])
    ring(p, 4, -13, 20, 7, 0xf6ddff, 0.65, 4.6)
  } else if (role === 'clock' || role === 'lucky') {
    const time = role === 'clock'
    p.oval(gold, [4, -13, 14], [6, 6, 2.5], [0, 0, 0], 0.5)
    p.oval(time ? trim : 0xde8022, [4, -13, 16], [4.8, 4.8, 1.5])
    if (time) {
      ring(p, 4, -6, 14, 1.8, gold, 0.7)
      p.stroke(white, [
        [1, -12, 18, 0.8],
        [4, -13, 18, 0.9],
        [4, -9, 18, 0.8],
      ])
      p.stroke(gold, [
        [4, -18, 15, 0.7],
        [6, -23, 15, 0.7],
        [10, -25, 15, 0.7],
        [12, -21, 15, 0.7],
        [9, -17, 15, 0.7],
      ])
    } else {
      for (const dx of sides)
        for (const dy of sides) p.oval(0xffef99, [4 + 1.34 * dx, -13 + 1.34 * dy, 17.6], [1.48, 1.48, 0.48])
    }
  } else if (role === 'doctor') {
    p.plate(
      0xb9b8ff,
      [
        [-3, -17, 16],
        [5, -5, 16],
        [12, -17, 16],
      ],
      5,
    )
    p.plate(0x58f4ff, [
      [-3, -17, 16],
      [5, -5, 16],
      [4, -15, 21],
    ])
    p.plate(0xf49cff, [
      [4, -15, 21],
      [5, -5, 16],
      [12, -17, 16],
    ])
    p.plate(white, [
      [-3, -17, 16],
      [4, -15, 21],
      [12, -17, 16],
    ])
  } else if (role === 'matrix') {
    p.box(0x601088, [4, -11, 15], [12, 12, 12], [0, 0, 0], 0.65)
    for (const x of [-2, 2, 6, 10]) {
      p.box(0xee91ff, [x, -11, 21], [0.7, 12.5, 0.7])
      p.box(0xc796ff, [4, x - 15, 21], [12.5, 0.7, 0.7])
      p.box(tint, [x, -5, 15], [0.7, 0.7, 12.5])
      p.box(tint, [-2, x - 15, 15], [0.7, 0.7, 12.5])
    }
  } else if (role === 'tide' || role === 'sleeper') {
    p.stroke(
      dark,
      [
        [3, -17, 9, 3],
        [4, -16, 18, 4],
        [4, -16, 21, 5.5],
      ],
      1,
      0.6,
    )
    lens(p, 4, -16, 21, 5, role === 'tide' ? gold : blue, steel)
  } else if (role === 'judge') {
    p.box(trim, [3, -15, 15], [15, 20, 5], [0, 0, -0.14], 0.55)
    p.box(0xfff5ca, [3, -15, 16], [14, 18, 4], [0, 0, -0.14])
    p.box(0x5c1e2e, [3, -15, 18], [15, 20, 1], [0, 0, -0.14])
    p.box(gold, [3, -15, 19], [6, 6, 0.8], [0, 0, 0.64])
    for (const y of [-7, -23]) p.box(gold, [3 + (y + 15) * 0.14, y, 19], [14, 1, 0.7], [0, 0, -0.14])
  } else if (role === 'lynx') {
    binoculars(p, tint, steel)
  } else if (role === 'nova') {
    const stars: [number, number, number][] = []
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5
      const r = i % 2 ? 4 : 8
      stars.push([4 + Math.sin(angle) * r, -15 + Math.cos(angle) * r, 16])
    }
    p.plate(gold, stars, 4)
    p.oval(white, [4, -15, 17], [2, 2, 1])
  } else if (role === 'guard' || role === 'bandage') {
    const tape = role === 'guard'
    const ribbon = tape ? gold : white
    p.stroke(
      ribbon,
      [
        [4, -17, 11, 6.5],
        [4, -17, 17, 6.5],
      ],
      1,
      0.5,
      14,
    )
    ring(p, 4, -17, 18, 3.4, tape ? ink : 0xbc8247, 1.6)
    p.plate(
      ribbon,
      [
        [8, -13, 16],
        [11, -14, 16],
        [16, -25, 14],
        [14, -30, 17],
        [9, -28, 17],
        [11, -25, 14],
      ],
      1.25,
    )
    if (tape) for (const y of [-18, -23]) p.box(ink, [12, y, 16], [6, 2, 1], [0, 0, 0.46])
  } else if (role === 'flame') {
    ring(p, 5, -15, 13, 8, 0xe7a77c, 2.5)
    ring(p, 5, -15, 16, 8, 0xffca9f, 2.2)
    p.box(steel, [10, -21, 18], [6, 10, 6], [0, 0, -0.45], 0.5)
  } else if (role === 'outpost' || role === 'sonar' || role === 'infra') {
    p.box(dark, [4, -15, 15], [9, 15, 6], [0, 0, 0], 0.8)
    p.box(tint, [4, -14, 18], [7, 4, 1])
    p.box(ink, [7, -3, 15], [2, 13, 2])
    for (const y of [-20, -18]) p.box(steel, [4, y, 18], [6, 1, 1])
  } else if (role === 'crane') {
    p.plate(white, [
      [-6, -9, 13],
      [4, -12, 16],
      [4, -16, 16],
    ])
    p.plate(0xffd3ee, [
      [4, -16, 16],
      [11, -4, 18],
      [11, -11, 17],
    ])
    p.plate(white, [
      [2, -13, 16],
      [3, -3, 17],
      [6, -6, 17],
      [5, -6, 17],
      [6, -13, 16],
    ])
  } else if (role === 'guide') {
    p.plate(0x96c0ef, [
      [-6, -8, 14],
      [0, -10, 16],
      [5, -8, 14],
      [11, -9, 16],
      [11, -24, 16],
      [5, -23, 14],
      [0, -24, 16],
      [-6, -22, 14],
    ])
    p.stroke(0x1c4caa, [
      [-5, -10, 16, 0.7],
      [0, -14, 17, 0.7],
      [5, -14, 16, 0.7],
      [10, -18, 17, 0.7],
    ])
    for (const x of [0, 5]) p.oval(white, [x, -14, 17], [1.2, 1.2, 1])
  } else if (role === 'radar') {
    ring(p, 4, -15, 15, 3, gold, 1)
    for (const d of sides)
      p.stroke(
        gold,
        [
          [4, -16, 15, 1.6],
          [4 + d * 5, -26, 15, 1.3],
          [4 + d * 8, -33, 15, 0.3],
        ],
        1,
        0.4,
      )
  } else if (role === 'dispatch' || role === 'hound') {
    p.box(ink, [1, -15, 14], [11, 13, 4], [-0.45, 0.3, -0.1], 0.6)
    p.box(tint, [2, -14, 16], [8, 9, 1], [-0.45, 0.3, -0.1])
    p.box(white, [3, -14, 17], [5, 2, 1], [-0.45, 0.3, -0.1])
  } else if (role === 'bastion') {
    p.plate(
      steel,
      [
        [-5, -5, 15],
        [5, -5, 18],
        [13, -7, 14],
        [13, -23, 14],
        [6, -30, 18],
        [-5, -24, 15],
      ],
      4,
    )
    for (const d of sides) {
      p.finish('glass', () =>
        p.plate(
          0x3794bc,
          [
            [5, -7, 18.4],
            [5 + d * 7, -9, 16.2],
            [5 + d * 7, -22, 16.2],
            [5, -27, 18.4],
          ],
          1,
        ),
      )
      p.finish('glow', () =>
        p.stroke(tint, [
          [5, -7, 19, 0.68],
          [5 + d * 7, -9, 16.7, 0.71],
          [5 + d * 7, -22, 16.7, 0.77],
          [5, -27, 19, 0.72],
        ]),
      )
    }
    p.box(ink, [5, -16, 19], [8, 8, 2], [0, 0, 0.78])
    p.box(tint, [5, -16, 20.3], [5, 5, 0.84], [0, 0, 0.78])
    p.box(white, [5, -16, 20.9], [1.48, 1.48, 0.6], [0, 0, 0.78])
  } else if (role === 'heart') {
    playingCards(p, false)
  } else if (role === 'medic') {
    p.box(trim, [3, -17, 13], [9, 4, 3])
    p.box(white, [3, -23, 12], [14, 11, 7], [0, 0, 0], 0.9)
    p.box(red, [3, -23, 16], [8, 2, 1])
    p.box(red, [3, -23, 16], [2, 7, 1])
  }
}
