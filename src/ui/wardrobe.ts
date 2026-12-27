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
  ruby = 0xac1034,
  blue = 0x7acbff
const skin = 0xffbf95,
  tan = 0xbe7751,
  deep = 0x844532
const sides = [-1, 1]
type Hair = 'crest' | 'pony' | 'curl' | 'swept' | 'long' | 'bob' | 'crop' | 'buns' | 'braid' | 'bare'
type Spec = [hair: Hair, base: number, shine: number, skin: number, coat: number, trim: number]
const costumes: Record<string, Spec> = {
  comet: ['pony', 0xd13d24, 0xff9a2f, skin, dark, 0xff6335],
  skater: ['crop', 0x192355, 0x4871a3, tan, 0x0d5258, gold],
  kite: ['long', 0xd6dfef, white, skin, 0x19354a, gold],
  pilot: ['crest', 0x16c7a9, 0x9fffc7, deep, white, jade],
  ink: ['swept', dark, 0x405074, skin, 0x142434, jade],
  bridge: ['crop', 0xb0baca, white, tan, 0x285a63, 0xffa540],
  compass: ['bob', 0xb04724, 0xfa9962, skin, 0x744237, gold],
  ferry: ['long', 0x203664, 0x446daf, tan, 0x304a62, 0xad8636],
  amber: ['buns', 0xc4641e, 0xffc542, deep, 0x3b2738, gold],
  lark: ['curl', 0x118ea7, 0x78fcff, skin, 0x202b54, gold],
  mint: ['bob', 0x47c99e, 0xb6ffd5, skin, white, 0xff719e],
  dealer: ['swept', 0x243158, steel, tan, white, jade],
  bandage: ['crop', 0x75382a, 0xc77d53, skin, 0x24645f, white],
  swallow: ['braid', 0x302959, 0x7468c2, deep, 0x2b3565, white],
  lamp: ['curl', 0xf39c71, 0xffddac, skin, 0x135e67, gold],
  clock: ['crest', jade, mint, 0xcd8345, 0x453534, 0xe1954e],
  moon: ['swept', 0x172256, 0x4463a5, skin, 0x192249, 0xb491ff],
  rime: ['crop', white, blue, skin, white, 0x5d98c6],
  crane: ['bob', 0x986ccb, 0xecc6ff, skin, 0x62427b, white],
  tide: ['braid', 0x152335, 0x08beaf, deep, 0x1c3247, jade],
  lynx: ['bob', 0xd9d7da, white, skin, dark, ruby],
  ram: ['crest', 0xc21b35, 0xff4830, deep, 0x402434, steel],
  vanguard: ['curl', ink, steel, tan, 0x512331, ruby],
  falcon: ['bare', ink, dark, skin, dark, gold],
  matrix: ['bare', ink, dark, deep, dark, steel],
  helm: ['long', 0x661437, 0xc64260, tan, 0x1e2030, gold],
  sleeper: ['swept', ink, 0x465064, skin, steel, 0xb3c3d8],
  engineer: ['swept', 0xb11238, red, skin, 0x77322e, gold],
  judge: ['swept', 0x9696a9, white, skin, 0x41182b, ruby],
  fox: ['bare', ink, white, skin, 0x251f3d, white],
  doctor: ['curl', 0xcecfde, white, skin, white, gold],
  heart: ['long', 0x1c142e, 0x513452, skin, 0x661339, 0xff81a5],
  bastion: ['bare', ink, dark, skin, white, steel],
  copper: ['crop', 0xa7b1b9, white, tan, steel, 0xe49c59],
  flame: ['bob', ink, 0xff6c33, tan, 0x6b2334, gold],
  outpost: ['crop', 0xccac83, white, skin, dark, 0xbbd6df],
  infra: ['bare', ink, dark, skin, ink, ruby],
  nova: ['braid', 0x7544cb, 0xd094ff, tan, white, 0x9354e4],
  sonar: ['bare', white, white, tan, 0x263955, white],
  lens: ['bob', 0x141322, 0x3f3953, skin, 0x39203c, ruby],
}
export function wardrobe(role: string) {
  const spec = costumes[role]
  if (!spec) return undefined
  const [style, base, shine, skin, coat, trim] = spec
  return { style, base, shine, skin, coat, trim }
}

// Small shapes use the same vertex-colour mesh as the skull. A lock of
// hair is a tapered tube. No extra draw call is needed for accessories.
function hair(p: Part, role: string, tint: number) {
  const { style, base, shine } = wardrobe(role)!
  if (style === 'bare') return
  const short = style === 'crest' || style === 'crop'
  p.oval(short ? dark : base, [0, short ? 9 : 5, -5], [22.8, short ? 15.5 : 22, 21], [0, 0, 0], 1)
  p.oval(base, [0, 13, -1], [22.4, 14.3, 21.6])
  if (style === 'crest') {
    for (let i = -2; i <= 3; i++) {
      const z = i * 6
      p.stroke(
        i % 2 ? base : shine,
        [
          [0, 19, z, 7],
          [1, 29, z - 2, 6],
          [2, 33 + 2 * Math.cos(i), z - 9, 3],
          [2, 34, z - 16, 0.3],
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
  if (style === 'long' || style === 'bob' || role === 'lamp') {
    const end = style === 'long' ? -41 : -21
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const z = 10 - i * 10
        const depth = i > 2 ? 12 : 19
        p.stroke(
          i === 1 ? shine : base,
          [
            [d * 17, 12, z * 0.75, 7],
            [d * depth, -1, z, 6.5],
            [d * (depth + 2), end * 0.65, z - 2, 5],
            [d * (depth + 4), end + i * 2, z - 6, 0.5],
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
function faceplate(p: Part, role: string, tint: number) {
  const armor = role === 'bastion' ? white : role === 'falcon' ? red : ink
  p.oval(armor, [0, 2, 0], [26, 26, 24], [0, 0, 0], 1)
  p.oval(ink, [0, -3, 12], [24, 17, 15])
  for (const d of sides) {
    p.box(steel, [d * 22, 0, 0], [10, 34, 16], [0.15, 0, 0], 1)
    p.box(armor, [d * 24, 2, 4], [9, 32, 14], [0.2, 0, 0], 1)
    p.box(tint, [d * 25, 2, 12], [5, 21, 2], [0.2, 0, 0])
  }
  if (role === 'bastion') {
    for (const x of [-13, 0, 13]) lens(p, x, 0, 26 - Math.abs(x) * 0.15, 4.5, red, steel)
    for (const y of [-12, -16, -20]) p.box(white, [0, y, 22], [22, 2, 4])
  } else if (role === 'infra') {
    for (const d of sides) lens(p, d * 11, 0, 26, 8.7, red, steel)
    respirator(p, steel)
  } else {
    for (const d of sides) {
      fins(p, d, red)
      p.plate(
        gold,
        [
          [0, 2, 29],
          [d * 23, 12, 18],
          [d * 18, 6, 23],
          [d * 4, -4, 27],
        ],
        2,
      )
      p.plate(
        white,
        [
          [d * 4, -2, 28],
          [d * 19, 4, 24],
          [d * 16, 0, 25],
          [d * 7, -5, 28],
        ],
        1,
      )
      p.plate(
        red,
        [
          [0, 0, 29],
          [d * 10, -9, 23],
          [d * 4, -20, 21],
          [0, -23, 22],
        ],
        6,
      )
    }
  }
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
export function newHead(p: Part, role: string, tint: number) {
  const { base, shine, trim } = wardrobe(role)!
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
      cap(p, jade, tint, 'work')
      p.box(tint, [0, 32, 0], [5, 5, 29], [0, 0, 0], 0.6)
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
      for (const d of sides) lens(p, d * 10, -2, 23, 6.2, 0xfb6b93, white)
      for (const y of [7, 11]) p.box(white, [16, y, 19], [9, 2.5, 3], [0, 0.45, -0.45])
      break
    case 'dealer':
      cap(p, jade, ink, 'wide')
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
      p.box(gold, [25, 11, 6], [4, 20, 4])
      p.oval(gold, [25, 23, 8], [7, 8, 7], [0, 0, 0], 1)
      p.oval(0xfff7c4, [25, 24, 10], [5, 6, 6])
      p.box(dark, [25, 31, 8], [9, 3, 9])
      break
    case 'clock':
      for (const d of sides) lens(p, d * 10, -2, 23, 5.2, tint, 0x7a3f2a)
      lens(p, -19, 7, 17, 7, trim, ink)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        p.box(trim, [-19 + 9 * Math.cos(a), 7 + 9 * Math.sin(a), 19], [4, 4, 5], [0, 0, a])
      }
      p.box(ink, [-18, 9, 23], [2, 7, 1], [0, 0, -0.52])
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
          red,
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
      p.oval(dark, [0, -16, 9], [18, 12, 13], [0, 0, 0], 1)
      for (const d of sides) p.box(steel, [d * 12, -18, 16], [14, 5, 6], [0, 0.38 * d, 0.56 * d])
      break
    case 'vanguard':
      cap(p, red, ink, 'rear')
      scarf(p, ink)
      break
    case 'falcon':
    case 'bastion':
    case 'infra':
      faceplate(p, role, tint)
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
      for (const d of sides) lens(p, d * 11, 0, 23, 8, red, steel)
      respirator(p, white)
      break
    case 'engineer':
      cap(p, 0xffb622, ink, 'work')
      lens(p, 0, 19, 25, 6, red, steel)
      break
    case 'judge':
      specs(p, red, 0x89234e, true)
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
      for (const d of sides) {
        lens(p, d * 9, -3, 23, 4.6, red, gold)
        ring(p, d * 9, -3, 24, 7.5, gold, 0.6)
      }
      break
    case 'heart':
      p.oval(red, [11, 23, 4], [17, 7, 17], [0, 0, -0.34], 1)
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
      p.box(0xe6d4b9, [0, 14, 19], [41, 14, 11], [0, 0, 0], 0.75)
      for (const d of sides) p.box(dark, [d * 23, 2, 4], [10, 30, 16], [0.1, 0, 0], 1)
      p.stroke(
        steel,
        [
          [21, 8, -2, 2],
          [26, 39, -6, 1],
        ],
        1,
        0.3,
      )
      p.oval(red, [26, 39, -6], [2, 3, 2])
      scarf(p, ruby)
      break
    case 'nova':
      ring(p, 0, 4, 6, 30, white, 3)
      ring(p, 0, 4, 8, 29, red, 1.6)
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
        headset(p, d, red)
        cheek(p, d, red)
        p.oval(white, [d * 5, -12, 21], [6, 2.6, 3], [0, 0, -d * 0.25])
        for (let i = 0; i < 3; i++)
          p.oval(i === 1 ? ink : red, [d * (29 + i * 1.6), 0, 2], [3, 11 - i * 3, 11 - i * 3])
      }
      break
    case 'lens':
      p.oval(red, [-3, 20, -1], [27, 10, 25], [0, 0, 0.22], 0.9)
      p.oval(dark, [-2, 14, -1], [25, 4, 24], [0, 0, 0.22])
      lens(p, 10, 0, 24, 9, steel, ink)
      lens(p, 10, 0, 29, 5, red, dark)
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
  if (role === 'lens') {
    p.box(ink, [0, -16, 15], [15, 10, 7], [0, 0, 0], 1)
    lens(p, 1, -16, 20, 3.8, blue, steel)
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
