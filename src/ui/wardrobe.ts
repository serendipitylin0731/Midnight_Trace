import type { Part } from './figures'
import { roles } from '../game/roles'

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
type Hair = 'crest' | 'pony' | 'curl' | 'swept' | 'long' | 'bob' | 'crop' | 'buns' | 'braid' | 'bare'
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
  swallow: ['braid', 0x302959, 0x7468c2, deep],
  lamp: ['curl', 0xf39c71, 0xffddac, skin],
  clock: ['swept', jade, mint, 0xcd8345],
  moon: ['swept', 0x172256, 0x4463a5, skin],
  rime: ['swept', 0x0e203d, steel, skin],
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
  nova: ['braid', 0x7544cb, 0xd094ff, skin],
  sonar: ['bare', white, white, tan],
  lens: ['bob', 0x141322, 0x3f3953, skin],
}
export function wardrobe(role: string) {
  const spec = costumes[role]
  if (!spec) return undefined
  const [style, base, shine, skin] = spec
  return { style, base, shine, skin }
}

// Small shapes use the same vertex-colour mesh as the skull. A lock of
// hair is a tapered tube. No extra draw call is needed for accessories.
function hair(p: Part, role: string, tint: number) {
  const { style, base, shine } = wardrobe(role)!
  if (style === 'bare') return
  const short = style === 'crest' || style === 'crop'
  p.oval(short ? dark : base, [0, short ? 9 : 5, -5], [22.8, short ? 15.5 : 22, 21], [0, 0, 0], 1)
  p.oval(style === 'crest' ? dark : base, [0, 13, -1], [22.4, style === 'crest' ? 9.5 : 14.3, 21.6])
  if (style === 'crest') {
    for (let i = -3; i <= 3; i++) {
      const z = i * 6,
        lift = i > 0 ? 2 : 0
      p.stroke(
        i % 2 ? base : shine,
        [
          [0, 19, z, 7],
          [1, 29, z - 2, 6],
          [2, 31 + 2 * Math.cos(i), z - 7, 3],
          [2, 34 + lift + 3 * Math.cos(i), z - 14, 0.3],
        ],
        1,
        0.55,
      )
    }
    for (const d of sides) p.box(shine, [d * 19, 8, 10], [2.4, 1.7, 9], [0, 0.7 * d, 0.15 * d])
    return
  }
  if ((style === 'curl' && role !== 'vanguard') || style === 'buns') {
    for (let i = 0; i < 14; i++) {
      const t = (i * Math.PI) / 7,
        x = Math.cos(t),
        z = Math.sin(t)
      const height = 15 + 4 * Math.sin(i * 7)
      p.oval(base, [x * 17, height, z * 15], [9, 8.5, 9], [0, 0, 0], 0.55)
      p.oval(shine, [x * 20, height + 5, z * 18], [4, 2.5, 4])
    }
  }
  if (style === 'buns') {
    for (const d of sides) {
      p.oval(tint, [d * 18, 18, -3], [12, 6, 11], [0, 0, -0.6 * d], 1)
      p.oval(base, [d * 23, 25, -4], [12, 12, 12], [0, 0, 0], 1)
      p.oval(shine, [d * 24, 32, 2], [6, 3, 4])
    }
  }
  if (style === 'long' || style === 'bob' || role === 'lamp' || role === 'compass') {
    const end = style === 'long' ? -41 : -21
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const z = 10 - i * 10
        const depth = i > 2 ? 12 : 19
        // Sweep the longer locks behind the shoulder so the cuff and
        // badge stay visible as the arms swing.
        const loose = style === 'long' ? 1 : 0
        p.stroke(
          i === 1 ? shine : base,
          [
            [d * 17, 12, z * 0.75, 7],
            [d * depth, -1, z, 6.5],
            [d * (depth + 2), end * 0.65, z - 2 - 13 * loose, 5],
            [d * (depth + 4 + 6 * loose), end + i * 2, z - 6 - 18 * loose, 0.5],
          ],
          1.18,
          0.65,
        )
      }
      if (style === 'long') {
        p.stroke(
          base,
          [
            [d * 7, 5, -14, 13],
            [d * 11, -24, -21, 10],
            [d * 16, -36, -26, 7],
            [d * 30, -47, -31, 0.6],
          ],
          1.15,
          0.8,
        )
      }
    }
  }
  if (style === 'pony') {
    p.oval(tint, [3, 24, -15], [10, 7, 9], [0, 0, 0], 1)
    for (let i = -1; i <= 1; i++)
      p.stroke(
        i ? base : shine,
        [
          [0, 24, -14, 5],
          [8 + i * 3, 32, -20, 8],
          [21 + i * 5, 25, -24, 6.8],
          [32 + i * 4, 11, -21, 4],
          [37 + i * 5, 7, -14, 0.3],
        ],
        1,
        0.65,
      )
  }
  if (style === 'braid') {
    const count = role === 'tide' ? 7 : 3
    for (let k = 0; k < count; k++) {
      const x = Math.cos((k * Math.PI) / (count - 1)),
        z = -13 + 13 * x * x
      const side = role === 'nova' ? 1 : x
      if (role === 'swallow') p.oval(tint, [x * 16, 19, -8], [7, 6, 8])
      for (let j = 0; j < 7; j++) {
        const offset = role === 'nova' ? k * 4 - 4 : 0
        const height = 16 - j * 7 + Math.cos(k * 8) * 3
        p.oval(
          j === 6 ? tint : j % 2 ? shine : base,
          [side * (18 + 1.3 * j) + offset + Math.sin(j * 2.5) * 1.8, height, z - 5 + j * 1.6],
          [5.5, 6, 5.5],
          [0, 0.2, j % 2 ? 0.35 : -0.35],
          0.45,
        )
      }
    }
  }
  if (style === 'swept' && role !== 'engineer' && role !== 'dealer') {
    for (let i = 0; i < 5; i++) {
      const x = i * 7 - 16
      p.stroke(
        i === 1 ? shine : base,
        [
          [x, 15, 9, 6],
          [x + 1, 23, 7, 7],
          [x + 5, 28, -4, 5],
          [x + 11, role === 'judge' ? 37 : 27, -22, 1],
        ],
        1,
        0.7,
      )
    }
  }
  if (style !== 'curl') {
    for (let i = -2; i <= 2; i++) {
      const x = i * 7.4,
        y = short ? 10 : 6
      const dx = style === 'swept' ? 7 : 3
      const z = 22 - Math.abs(i) * 1.5
      if (role === 'ferry') continue
      p.stroke(
        i === -1 ? shine : base,
        [
          [x * 0.8 - dx, 22, 5, 5.9],
          [x - dx * 0.6, 16, z - 3, 5.5],
          [x, 10, z, 4],
          [x + dx, y + (i % 2) * 3, z + 1, 0.45],
        ],
        0.9,
        0.45,
      )
    }
  }
}

function lens(p: Part, x: number, y: number, z: number, r: number, glass: number, frame = ink) {
  const rot: [number, number, number] = [0, x * 0.022, 0]
  p.oval(frame, [x, y, z], [r + 1.8, r + 1.8, 3.6], rot, 0.75)
  p.oval(glass, [x + 0.5 * Math.sign(x), y, z + 2], [r, r, 3], rot)
  p.oval(white, [x - r * 0.28, y + r * 0.28, z + 4.5], [r * 0.42, r * 0.15, 0.85], [0, 0, 0.65])
}
function specs(p: Part, tint: number, glass: number, slim = false) {
  p.box(tint, [0, -1, 24], [37, 2, 2])
  for (const d of sides) {
    const h = slim ? 7 : 12
    p.box(tint, [d * 10, -2, 24], [17, h, 4], [0, d * 0.25, 0.12 * d], 0.75)
    p.box(glass, [d * 10, -2, 26], [14, h - 2, 3], [0, d * 0.25, 0.12 * d])
    p.box(white, [d * 9 - 1, -0.5, 28], [5, 1.2, 0.8], [0, d * 0.25, 0.53])
    p.box(tint, [d * 19, 0, 13], [3, 3, 21], [0, 0, 0])
  }
}
function cap(p: Part, main: number, band: number, style: 'cap' | 'work' | 'wide' | 'rear' = 'cap') {
  const off = style === 'rear' ? -1 : 1
  p.oval(main, [0, 18, -1], [26, style === 'work' ? 17 : 13, 25], [0, 0, 0], 1)
  p.oval(band, [0, 13, 1], [26.2, 5, 25.5])
  if (style === 'wide') p.oval(main, [0, 12, 0], [34, 2.5, 30], [0, 0, 0], 1)
  else p.oval(main, [0, 11, off * 17], [25.8, 2.6, 18], [0.04, 0, 0], 0.95)
  p.box(band, [0, 21, 23], [8, 8, 3], [0, 0, 0.785])
}
function headset(p: Part, d: number, tint: number) {
  p.oval(ink, [d * 22, 0, 2], [8, 12, 10], [0, 0, 0], 0.9)
  p.oval(tint, [d * 26, 0, 3], [6, 9, 8])
  p.oval(dark, [d * 28, 0, 4], [5, 6, 6])
  p.oval(tint, [d * 30, 0, 5], [3, 3, 3])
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
    [d * 10, -8, 22, 0.76],
    [d * 15, -7, 18, 1.5],
    [d * 19, -5, 14, 0.3],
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
export function newHead(p: Part, role: string, tint: number, trim: number) {
  const { base, shine } = wardrobe(role)!
  hair(p, role, tint)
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
      p.box(ink, [0, 13, 23], [41, 11, 4], [0, 0, 0.03], 1)
      for (const d of sides) {
        p.oval(gold, [d * 10, 14, 25], [10, 6, 4], [0, d * 0.2, 0])
        p.oval(white, [d * 10, 15, 28], [4, 1, 1], [0, 0, 0.58])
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
      for (const d of sides) ring(p, d * 23, -9, 9, 4, white, 1)
      break
    case 'ink':
      p.oval(base, [1, 31, -9], [12, 10, 12], [0, 0, 0], 0.8)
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
        p.oval(white, [d * 5, -12, 21], [7, 3, 3], [0, 0, -d * 0.3], 0.35)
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
        ring(p, d * 23, -10, 12, 6, gold, 2)
        p.oval(gold, [d * 22, -4, 13], [3, 3, 2])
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
      p.oval(0xf378ae, [18, 15, 11], [4, 3, 4])
      for (const y of [7, 11]) p.box(white, [16, y, 19], [9, 2.5, 3], [0, 0.45, -0.45])
      break
    case 'dealer':
      cap(p, 0xf1e4cd, 0x762642, 'wide')
      specs(p, dark, ink, true)
      for (let i = -3; i <= 3; i++)
        p.box(steel, [i * 3, -17 + Math.abs(i) * 0.5, 17.7], [1, 2.5, 1], [0.34, 0, i * 0.1])
      break
    case 'bandage':
      for (const y of [5, 8, 11]) p.oval(white, [0, y, 0], [25, 3, 24], [0, 0, -0.12], 0.35)
      p.box(white, [9, -1, 24], [14, 13, 4], [0, 0.2, 0.07], 0.5)
      p.box(white, [-11, -12, 18], [10, 4, 3], [0, -0.55, 0.3])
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
      p.oval(0x98acc9, [0, 3, -6], [30, 31, 24], [0, 0, 0], 1)
      for (let i = 0; i < 20; i++) {
        const t = i * Math.PI * 0.1
        p.oval(i % 2 ? white : 0xc9daec, [26 * Math.cos(t), 25 * Math.sin(t) + 2, 10], [6, 6, 8])
      }
      specs(p, steel, 0x15d6ed)
      scarf(p, white)
      break
    case 'crane':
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
      p.oval(0x201a27, [0, -17, 9], [18, 10, 13], [0, 0, 0], 1)
      for (const d of sides) {
        p.oval(0x301d23, [d * 6, -11, 21], [7, 2.5, 2], [0, 0, -d * 0.23])
        p.plate(
          0x9c5844,
          [
            [d * 20, -2, 10],
            [d * 16, -12, 19],
            [d * 7, -23, 20],
            [d * 15, -20, 10],
          ],
          2,
        )
        p.oval(gold, [d * 19, -9, 14], [2, 2, 2])
      }
      break
    case 'vanguard':
      cap(p, 0xb35625, ink, 'rear')
      // Windswept curls under the reversed cap.
      for (const d of sides) {
        p.oval(ink, [d * 21, 5, 9], [6, 8, 9], [0, 0, d * 0.4], 0.45)
        for (let i = 0; i < 3; i++) {
          const x = d * (20 - i * 5),
            y = 9 + i
          p.stroke(
            base,
            [
              [x, y, 14 + i * 2, 4],
              [x + d * 2, y - 3, 19 + i, 3.7],
              [x + d * (5 + i), y - 5, 19 + i, 2.4],
              [x + d * 8, y - 2, 18 + i, 0.4],
            ],
            0.88,
            0.35,
          )
        }
        p.box(steel, [d * 14, -12, 19], [3, 8, 2], [0, d * 0.55, -d * 0.46])
        p.box(red, [d * 12, -12.5, 21.4], [1.4, 6, 1], [0, d * 0.55, -d * 0.46])
      }
      p.stroke(ink, [
        [-8, 16, 20, 4],
        [1, 11, 23, 4],
        [7, 8, 23, 2.1],
        [10, 11, 24, 0.25],
      ])
      p.oval(white, [21, -8, 8], [1.7, 3, 2])
      scarf(p, ink)
      break
    case 'falcon':
      flightVisor(p, tint)
      break
    case 'bastion':
      heavyHelm(p, tint)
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
      p.oval(dark, [0, 3, -4], [28, 30, 24], [0, 0, 0], 1)
      p.oval(white, [0, 1, 11], [23.5, 25, 17])
      for (const d of sides) {
        p.plate(
          white,
          [
            [d * 6, 20, 15],
            [d * 25, 34, 7],
            [d * 20, 4, 21],
            [d * 7, -18, 24],
          ],
          5,
        )
        p.plate(
          red,
          [
            [d * 13, 20, 17],
            [d * 22, 29, 10],
            [d * 18, 13, 19],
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
      p.box(red, [0, 13, 26], [6, 6, 2], [0, 0, 0.78])
      p.oval(ink, [0, -12, 27], [3, 2, 2])
      break
    case 'doctor':
      ring(p, 9, -3, 24, 7.7, gold, 1)
      for (const d of sides) cheek(p, d, trim)
      p.stroke(0x7c72ec, [
        [10, -4, 25, 0.8],
        [19, 0, 19, 1],
        [21, 3, 11, 0.6],
      ])
      break
    case 'heart':
      p.oval(0x8e1f48, [11, 23, 4], [17, 7, 17], [0, 0, -0.34], 1)
      p.oval(ink, [9, 18, 5], [16, 3, 17], [0, 0, -0.34])
      for (const d of sides) p.oval(red, [11 + d, -9, 20], [1.6, 2.6, 1], [0, 0.45, -d * 0.6])
      break
    case 'copper':
      p.box(shine, [0, 20, -3], [39, 10, 30], [0, 0, 0], 0.8)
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
      p.box(gold, [0, 25, 4], [5, 18, 34])
      p.box(steel, [0, 14, 25], [32, 9, 5], [0.2, 0, 0], 1)
      p.box(blue, [0, 15, 28], [29, 6, 2])
      break
    case 'outpost':
      p.oval(dark, [0, 19, -1], [27, 14, 25], [0, 0, 0], 1)
      p.box(0xd7bc98, [0, 14, 19], [41, 14, 11], [0, 0, 0], 0.75)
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
      p.oval(white, [0, -18, 7], [17, 12, 12])
      for (const d of sides) {
        headset(p, d, tint)
        cheek(p, d, steel)
        p.oval(white, [d * 5, -12, 21], [6, 2.6, 3], [0, 0, -d * 0.25])
        for (let i = 0; i < 3; i++)
          p.oval(i === 1 ? ink : tint, [d * (29 + i * 1.6), 0, 2], [3, 11 - i * 3, 11 - i * 3])
      }
      break
    case 'lens':
      p.oval(0x9c3547, [-3, 20, -1], [27, 10, 25], [0, 0, 0.22], 0.9)
      p.oval(dark, [-2, 14, -1], [25, 4, 24], [0, 0, 0.22])
      for (const d of sides) ring(p, d * 9, -2, 24, 7.7, 0xb78f76, 0.98)
      p.box(0xb78f76, [0, 0, 24], [5, 1.5, 1.3])
      break
  }
}

// Organizational equipment is legible on the body even from overhead.
export function insignia(p: Part, role: string, tint: number, trim: number) {
  const org = roles[role].org
  // Fabric, a utility pack or a folded pair of fins on the back.
  if (org === 'veil' || org === 'wave' || role === 'kite' || role === 'ink') {
    for (const d of sides) {
      p.plate(
        trim,
        [
          [0, 25, -10],
          [d * 17, 19, -6],
          [d * 24, -11, -17],
          [d * 8, -6, -20],
          [0, -10, -20],
        ],
        3,
      )
      p.plate(
        tint,
        [
          [d * 12, 13, -12],
          [d * 20, -6, -17],
          [d * 16, -3, -16],
        ],
        2,
      )
    }
  } else if (org === 'rush' || org === 'chase') {
    for (const d of sides) {
      p.plate(
        trim,
        [
          [d * 8, 6, -15],
          [d * 19, 11, -11],
          [d * 26, 31, -21],
          [d * 11, 23, -17],
        ],
        2,
      )
      p.box(tint, [d * 16, 14, -16], [3, 18, 3], [0, 0, -d * 0.32])
    }
  } else {
    p.box(trim, [0, 12, -18], [21, 16, 5], [0, 0, 0], 1)
    p.box(ink, [0, 12, -21], [15, 11, 2])
    p.box(tint, [0, 12, -22], [10, 3, 2])
    if (org === 'care') p.box(tint, [0, 12, -22], [3, 10, 2])
  }
  if (org === 'care' || role === 'doctor') {
    p.box(white, [0, 10, 14], [12, 11, 3], [0, 0, 0], 0.5)
    p.box(red, [0, 10, 16], [8, 2.5, 2])
    p.box(red, [0, 10, 16], [2.5, 8, 2])
  } else if (org === 'wall') {
    p.box(steel, [0, 13, 13], [21, 13, 5], [0, 0, 0], 1)
    for (const y of [10, 15]) p.box(trim, [0, y, 16], [17, 2, 2])
    p.box(tint, [0, 13, 17], [5, 5, 1], [0, 0, 0.78])
  } else if (org === 'luck' || org === 'law') {
    p.box(trim, [0, 14, 15], [8, 8, 3], [0, 0, 0.78], 0.4)
    p.oval(white, [0, 14, 17], [2, 2, 2])
  } else {
    p.box(ink, [0, 13, 14], [7, 6, 3], [0, 0, 0], 0.45)
    p.box(trim, [0, 13, 16], [5, 3, 2])
  }
  if (['lens', 'kite', 'outpost', 'swallow', 'ink', 'judge', 'heart', 'ferry'].includes(role)) {
    p.stroke(
      tint,
      [
        [-5, 23, -9, 6],
        [-18, 22, -11, 5],
        [-27, 17, -13, 5],
        [-36, 19, -18, 2],
      ],
      0.34,
      0.7,
    )
  }
}
export function tool(p: Part, role: string, tint: number, trim: number) {
  const org = roles[role].org
  if (role === 'lamp') {
    ring(p, 4, -18, 14, 5, gold, 1)
    p.box(0x412921, [4, -30, 14], [14, 17, 11], [0, 0, 0], 0.75)
    p.box(0xffad28, [4, -30, 14.5], [10, 13, 12])
    p.box(0xfff1a1, [4, -30, 21], [7, 10, 1])
    for (const y of [-23, -37]) p.box(gold, [4, y, 14], [15, 2, 14])
    for (const x of [-1, 9]) p.box(0x7b4922, [x, -30, 21], [1.5, 15, 1.5])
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
    p.oval(0xffd2e5, [4, -12, 15], [6, 2.5, 6])
    p.box(0xecfbea, [4, -11, 15], [12, 1.7, 11])
    p.stroke(0xe8537a, [
      [4, -11, 16, 1],
      [7, -3, 15, 0.9],
      [11, -2, 15, 0.9],
    ])
    p.oval(trim, [1, -7, 16], [4.5, 2, 2], [0, 0, -0.55])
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
  } else if (role === 'skater' || role === 'lens') {
    p.box(ink, [0, -16, 15], [15, 10, 7], [0, 0, 0], 1)
    lens(p, 1, -16, 20, 3.8, role === 'skater' ? 0x61ebb1 : blue, steel)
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
    else p.box(trim, [10, -32, 11], [8, 16, 4], [0, 0, 0.37], 0.6)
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
    p.box(tint, [3, -22, 15], [4.4, 7, 4], [0, 0, -0.19])
  } else if (org === 'chart' || org === 'wave' || org === 'tower') {
    p.box(ink, [1, -15, 14], [11, 13, 4], [-0.45, 0.3, -0.1], 0.6)
    p.box(tint, [2, -14, 16], [8, 9, 1], [-0.45, 0.3, -0.1])
    p.box(white, [3, -14, 17], [5, 2, 1], [-0.45, 0.3, -0.1])
  } else if (org === 'wall') {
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
    p.box(tint, [4, -15, 19], [8, 8, 2], [0, 0, 0.78])
  } else if (org === 'luck' || org === 'law') {
    for (const i of [-1, 0, 1]) {
      p.box(i ? white : trim, [i * 3 + 3, -13, 14 + i], [5, 10, 1], [0, 0, -i * 0.4], 0.4)
    }
  } else if (org === 'care') {
    p.box(white, [3, -23, 12], [14, 11, 7], [0, 0, 0], 0.9)
    p.box(red, [3, -23, 16], [8, 2, 1])
    p.box(red, [3, -23, 16], [2, 7, 1])
  } else if (org === 'chase') {
    p.stroke(
      dark,
      [
        [6, -23, 11, 2.4],
        [0, -11, 12, 2],
        [-3, -4, 12, 2],
      ],
      1,
      0.6,
    )
    p.stroke(red, [
      [0, -11, 12, 1.8],
      [-5, 0, 12, 1.8],
    ])
  }
}
