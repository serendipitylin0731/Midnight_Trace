import type { Look } from './appearance'
import type { Part } from './figures'

type Cut = 'rider' | 'hoodie' | 'utility' | 'wrap' | 'suit' | 'marshal' | 'shell' | 'parka'
type Back = 'sling' | 'hood' | 'pack' | 'oxygen' | 'reactor' | 'wings' | 'mantle' | 'tails' | 'roll'
type Pattern = [cut: Cut, back: Back, hardware: number]
const ink = 0x111729,
  steel = 0x515f77,
  silver = 0xbccde4,
  brass = 0xecad54,
  gold = 0xffd171
const white = 0xf5f6f2,
  leather = 0x75402d
const sides = [-1, 1]

// Pattern, pack and hardware are part of the outfit. In particular a change
// into formal wear replaces the courier bag or racing harness completely.
export const patterns: Record<string, Pattern> = {
  swift: ['rider', 'sling', silver],
  guide: ['hoodie', 'sling', 0xf6ba28],
  lucky: ['hoodie', 'hood', silver],
  medic: ['parka', 'pack', 0x4672ca],
  scout: ['hoodie', 'sling', brass],
  comet: ['rider', 'hood', 0xffbd39],
  skater: ['hoodie', 'hood', 0xc4ef54],
  kite: ['wrap', 'mantle', gold],
  pilot: ['utility', 'wings', 0x2ebbb8],
  ink: ['wrap', 'roll', 0x98c7b5],
  bridge: ['utility', 'pack', brass],
  compass: ['utility', 'roll', 0xd7a06b],
  ferry: ['wrap', 'tails', 0xffc34e],
  amber: ['rider', 'sling', gold],
  lark: ['suit', 'tails', 0x69d7e9],
  mint: ['hoodie', 'sling', 0xfa7691],
  dealer: ['suit', 'tails', 0xdfbd66],
  bandage: ['utility', 'pack', 0xbada81],
  swallow: ['rider', 'tails', 0xe7cff8],
  lamp: ['parka', 'hood', brass],
  clock: ['suit', 'sling', 0xc79653],
  moon: ['marshal', 'mantle', 0xc6a4ff],
  rime: ['parka', 'roll', 0x618dcf],
  crane: ['wrap', 'tails', 0xffdaec],
  tide: ['shell', 'oxygen', 0x4bccc2],
  hound: ['rider', 'pack', 0xece74e],
  dispatch: ['suit', 'sling', brass],
  ace: ['rider', 'wings', 0xff8d31],
  guard: ['shell', 'pack', 0xffb443],
  radar: ['marshal', 'mantle', 0xeec788],
  lynx: ['utility', 'roll', 0xa6c85b],
  ram: ['wrap', 'hood', 0xe19761],
  vanguard: ['hoodie', 'pack', silver],
  falcon: ['shell', 'wings', 0x69cfff],
  matrix: ['shell', 'reactor', 0xdf89ff],
  helm: ['marshal', 'mantle', 0xedb754],
  sleeper: ['parka', 'pack', 0xb0d4ef],
  engineer: ['utility', 'pack', 0xffb535],
  judge: ['wrap', 'mantle', gold],
  fox: ['wrap', 'tails', 0xf8a53c],
  doctor: ['suit', 'tails', 0xa996c7],
  heart: ['suit', 'mantle', 0xf6b970],
  bastion: ['shell', 'reactor', 0x85dfff],
  copper: ['marshal', 'tails', 0xe19761],
  flame: ['utility', 'oxygen', 0xf4d552],
  outpost: ['parka', 'roll', 0xd4ac75],
  infra: ['shell', 'reactor', 0xfe468a],
  nova: ['parka', 'oxygen', 0xffbd65],
  sonar: ['marshal', 'tails', silver],
  lens: ['suit', 'sling', 0xf2c589],
  courier: ['rider', 'sling', silver],
  sunrise: ['marshal', 'tails', gold],
  violet: ['suit', 'tails', 0xc09bff],
  tracker: ['rider', 'hood', 0xff6966],
  'skin-lucky': ['hoodie', 'sling', gold],
  'skin-ace': ['suit', 'tails', gold],
  'skin-scout': ['parka', 'roll', 0xff833d],
  'skin-radar': ['marshal', 'mantle', gold],
}

export function tailor(p: Part, look: Look) {
  const { role, coat, trim, light, variant } = look
  const [cut, back, metal] = patterns[variant ?? role]
  const armour = cut === 'shell'
  const padded = cut === 'parka' || cut === 'hoodie'
  const formal = cut === 'marshal' || cut === 'suit'
  // The roll at the bottom of a jacket tapers into a separate band. The
  // curvature of the front plates follows this shell, including in profile.
  const count = p.detailed ? 18 : 10
  p.stroke(
    coat,
    [
      [0, -2, 0, 11.6],
      [0, 1, 0, 14.5],
      [0, 6, 0, padded ? 16.4 : 14],
      [0, 15, 0, armour ? 18 : 16.4],
      [0, 20, 0, 15.7],
      [0, 24, 0, 11.6],
    ],
    0.7,
    0.68,
    count,
  )
  p.stroke(
    trim,
    [
      [0, -2.5, 0, 13],
      [0, -1, 0, 15],
      [0, 2.3, 0, 15.6],
    ],
    0.75,
    0.55,
    count,
  )
  p.box(ink, [0, 0, 11.6], [8, 5, 2], [0, 0, 0], 0.38)
  p.finish('metal', () => p.box(metal, [0, 0, 12.8], [6.6, 4.2, 1]))
  p.box(trim, [0, 0, 13.4], [3.7, 2, 0.75])
  if (formal || cut === 'wrap') {
    // Satin facings with bevelled, gold-bound lapels. The short vest
    // remains clear of the hips when the legs swing.
    const shirt = cut === 'wrap' ? trim : white
    p.plate(
      shirt,
      [
        [-10, 21, 9],
        [10, 21, 9],
        [0, 6, 13],
      ],
      2,
    )
    if (cut === 'suit') {
      p.plate(
        trim,
        [
          [0, 21, 15],
          [2, 11, 15],
          [0, 8, 15],
          [-2, 11, 15],
        ],
        2,
      )
      p.box(metal, [0, 18, 16], [4, 4, 1.3], [0, 0, 0.78])
    }
    for (const d of sides) {
      if (cut === 'wrap') {
        p.stroke(
          d === 1 ? light : metal,
          [
            [12 * d, 21, 9, 1.5],
            [7 * d, 15, 13, 2.1],
            [0, 9, d === 1 ? 15 : 14, 1.9],
            [-8 * d, 3, 12, 1.3],
          ],
          0.52,
        )
        p.plate(coat, [
          [d * 13, 6, 8],
          [0, 4, 12.3],
          [d * 3, -7, 13],
          [d * 17, -6, 8],
        ])
      } else {
        const facing = cut === 'marshal' ? coat : trim
        p.finish('satin', () =>
          p.plate(
            facing,
            [
              [d * 13, 23, 9],
              [d * 15, 18, 10],
              [d * 11, 16, 11.5],
              [d * 13, 14, 11],
              [d * 1, 5, 13.5],
              [d * 7, 21, 13],
            ],
            2,
          ),
        )
        p.stroke(metal, [
          [d * 7, 21, 13.8, 0.7],
          [d * 4, 13, 14, 0.65],
          [d * 1, 5, 14, 0.3],
        ])
        if (cut === 'marshal') {
          p.box(metal, [d * 14, 21, 6], [9, 3.5, 12], [0, 0, -d * 0.18], 0.4)
          p.finish('metal', () => {
            for (const y of [5, 10, 15]) p.oval(metal, [d * 6, y, 13], [1.17, 1.17, 0.88])
          })
        }
      }
      p.plate(
        coat,
        [
          [d * 8, 6, 9],
          [d * 15, 9, 4],
          [d * 18, -8, 2],
          [d * 9, -5, 10],
        ],
        3,
      )
      p.stroke(metal, [
        [d * 16, -6, 4, 0.54],
        [d * 9, -4, 10.5, 0.66],
        [d * 8, 6, 11, 0.25],
      ])
    }
    if (cut === 'wrap') {
      p.oval(trim, [0, 4, 0], [16.7, 3.8, 13.4])
      p.box(metal, [0, 4, 13.5], [5.2, 5.2, 1.5], [0, 0, 0.78])
    }
  } else if (armour) {
    for (const d of sides) {
      p.plate(
        trim,
        [
          [0, 19, 15],
          [d * 14, 22, 10],
          [d * 17, 14, 7],
          [d * 9, 8, 13],
          [0, 7, 16],
        ],
        4,
      )
      p.finish('metal', () =>
        p.plate(
          coat,
          [
            [d * 0.7, 18, 16],
            [d * 14, 21, 11],
            [d * 15, 15, 10],
            [d * 7, 11, 14],
            [d * 0.7, 11, 16],
          ],
          2,
        ),
      )
      p.stroke(metal, [
        [d * 13, 18, 12.5, 0.4],
        [d * 8, 15, 15, 0.98],
        [d, 14, 16.7, 0.7],
      ])
      for (const y of [3, 6]) p.box(trim, [d * 5, y, 12.9], [9, 2.1, 2], [0, d * 0.27, d * 0.1])
    }
    p.box(ink, [0, 13.8, 16.5], [6, 6, 2], [0, 0, 0.78])
    p.finish('glow', () => p.box(light, [0, 13.8, 17.7], [4, 4, 1], [0, 0, 0.78]))
    p.box(white, [0, 13.8, 18.3], [1.6, 1.6, 0.5], [0, 0, 0.78])
  } else if (cut === 'utility') {
    p.plate(
      trim,
      [
        [-11, 17, 10],
        [0, 16, 13],
        [11, 17, 10],
        [13, 4, 8],
        [0, 2, 12],
        [-13, 4, 8],
      ],
      3,
    )
    for (const d of sides) {
      p.stroke(
        trim,
        [
          [d * 11, 22, 6, 2.6],
          [d * 9, 16, 11, 2.5],
          [d * 8, 6, 10, 2.45],
        ],
        0.45,
      )
      p.box(metal, [d * 9, 15, 12], [4.6, 4, 1], [0, d * 0.32, 0])
      p.box(ink, [d * 9, 15, 12.7], [2.7, 2, 1], [0, d * 0.32, 0])
    }
    p.box(ink, [0, 9, 13], [12, 7, 2.1], [0, 0, 0], 0.48)
    p.box(trim, [0, 9, 14], [11, 6, 2])
    p.box(metal, [0, 11, 15], [10, 1.2, 1])
    p.box(metal, [3, 10, 16], [1.2, 2.3, 1])
  } else {
    // Twin zip tracks, wind flap and pull tab on a soft shell.
    p.stroke(
      ink,
      [
        [0, 2, 11, 1.4],
        [0, 13, 11.6, 1.5],
        [0, 22, 11.5, 2.4],
      ],
      0.88,
    )
    p.stroke(metal, [
      [0, 1, 12.2, 0.43],
      [0, 14, 13.1, 0.47],
      [0, 21, 13.5, 0.46],
    ])
    p.finish('metal', () => {
      p.box(metal, [0, 15.5, 14], [2.4, 4.3, 1.55], [0, 0, -0.18])
      if (p.detailed) {
        for (let y = 4; y <= 12; y += 1.65) p.box(metal, [0, y, 12.4 + 0.063 * y], [1.54, 0.55, 0.59])
        p.box(trim, [0, 15.25, 14.68], [1.03, 1.68, 0.6], [0, 0, -0.18])
      }
    })
    for (const d of sides) {
      if (cut === 'rider') {
        p.plate(
          trim,
          [
            [d * 4, 6, 12],
            [d * 13, 16, 9],
            [d * 16, 13, 6],
            [d * 14, 5, 6],
          ],
          2,
        )
        p.stroke(light, [
          [d * 3, 9, 12.4, 0.35],
          [d * 8, 13, 11.5, 1.3],
          [d * 13, 18, 8.5, 1.35],
        ])
      } else if (cut === 'hoodie') {
        p.stroke(light, [
          [d * 8, 19, 12, 0.62],
          [d * 6, 16, 13.6, 0.69],
          [d * 7, 11, 13.7, 0.67],
        ])
        p.box(metal, [d * 7, 11, 13.8], [1.65, 3, 1.6], [0, 0, d * 0.14])
      } else {
        for (const y of [6, 12])
          p.stroke(trim, [
            [d * 3, y, 11.6, 0.6],
            [d * 10, y + 1, 9, 0.65],
            [d * 14, y + 3, 5, 0.35],
          ])
      }
      p.stroke(trim, [
        [d * 6, 2, 11.5, 0.7],
        [d * 11, 7, 9, 1.1],
      ])
    }
  }
  if (p.detailed && (cut === 'utility' || armour || cut === 'parka')) {
    for (const d of sides) {
      p.box(ink, [d * 12, 3, 8], [6, 7, 4], [0, d * 0.52, 0], 0.48)
      p.box(trim, [d * 12.5, 4, 9], [6.4, 4, 4], [0, d * 0.52, 0])
      p.box(metal, [d * 13.3, 4, 10.8], [1.6, 2.8, 1.4], [0, d * 0.52, 0])
    }
  }
  const roll = padded || cut === 'wrap'
  p.stroke(
    trim,
    [
      [0, 18, -1, 15],
      [0, 21, -1, roll ? 18.5 : 16],
      [0, 25, -1, 14],
    ],
    0.84,
    0.57,
    count,
  )
  p.stroke(
    roll ? light : metal,
    [
      [0, 21, -1, roll ? 18.7 : 16.25],
      [0, roll ? 24 : 22, -1, roll ? 18 : 16],
    ],
    0.84,
    0,
    count,
  )
  fitBack(p, look, back, metal)
}

function fitBack(p: Part, { role, coat, trim, light }: Look, back: Back, metal: number) {
  if (back === 'sling') {
    const strap = role === 'scout' ? light : role === 'clock' ? leather : ink
    p.stroke(
      strap,
      [
        [-13, 21, 7, 2.8],
        [-8, 17, 13, 2.7],
        [0, 11, 15, 2.55],
        [12, 3, 12, 2.6],
        [16, 4, 1, 2.25],
      ],
      0.5,
      0.36,
    )
    p.box(metal, [4, 8, 15.6], [5.7, 5.3, 1.6], [0, 0.23, -0.64])
    p.box(ink, [4, 8, 16.4], [3.1, 2.7, 1], [0, 0.23, -0.64])
    p.stroke(
      strap,
      [
        [-13, 21, -5, 2.8],
        [-8, 16, -12, 2.6],
        [5, 5, -14, 2.7],
      ],
      0.46,
    )
    const bag = role === 'mint' ? 0xff6e91 : role === 'amber' || role === 'clock' ? leather : trim
    p.box(ink, [4, 7, -13], [24, 14, 9], [0, 0, -0.23], 0.62)
    p.box(bag, [4, 7, -15], [23, 14, 8], [0, 0, -0.23])
    p.box(bag, [4.9, 10.4, -19], [24, 8, 2], [0, 0, -0.23], 0.48)
    if (!p.detailed) return
    p.box(metal, [4.4, 8.5, -20.1], [22, 1, 1], [0, 0, -0.23])
    for (const d of sides) {
      p.box(ink, [4 + d * 7, 6.7 - d * 1.6, -20.4], [3.5, 7, 1], [0, 0, -0.23])
      p.box(metal, [4 + d * 7, 6.7 - d * 1.6, -21.2], [4.4, 3, 1.2], [0, 0, -0.23])
    }
  } else if (back === 'pack' || back === 'roll') {
    const canvas = role === 'medic' ? white : role === 'compass' ? leather : trim
    p.stroke(
      canvas,
      [
        [0, 0, -13, 9],
        [0, 3, -13, 12],
        [0, 15, -13, 12],
        [0, 20, -13, 8],
      ],
      0.65,
      0.64,
      12,
    )
    if (!p.detailed) {
      if (back === 'roll')
        p.stroke(
          coat,
          [
            [-15, 17, -18, 4.4],
            [15, 17, -18, 4.4],
          ],
          1,
          0.55,
          8,
        )
      return
    }
    p.box(ink, [0, 7, -19], [16, 9, 3], [0, 0, 0], 0.36)
    p.box(coat, [0, 7, -20], [15, 7.6, 3])
    p.box(metal, [0, 9, -21.7], [14, 1.25, 0.8])
    if (role === 'medic' || role === 'bandage') {
      p.box(white, [0, 7, -22], [8, 8, 1])
      p.box(0xcb3355, [0, 7, -22.7], [6, 2, 0.8])
      p.box(0xcb3355, [0, 7, -22.7], [2, 6, 0.8])
    } else p.box(light, [0, 6, -22], [6, 1.8, 1])
    if (back === 'roll') {
      p.stroke(
        role === 'ink' ? white : coat,
        [
          [-15, 17, -18, 4.4],
          [15, 17, -18, 4.4],
        ],
        1,
        0.55,
        12,
      )
      for (const d of sides) {
        p.stroke(
          metal,
          [
            [d * 15, 17, -18, 3],
            [d * 16.4, 17, -18, 3],
          ],
          1,
          0,
          10,
        )
        p.stroke(
          ink,
          [
            [d * 6, 17, -18, 4.95],
            [d * 8.4, 17, -18, 4.95],
          ],
          1,
          0,
          12,
        )
      }
    } else {
      p.box(coat, [0, 15, -18], [19, 7, 5], [0, 0, 0], 0.55)
      for (const d of sides) {
        p.box(ink, [d * 6, 15, -20.75], [3, 8, 1.4])
        p.box(metal, [d * 6, 13, -21.25], [4, 3, 1.6])
      }
    }
  } else if (back === 'hood') {
    p.oval(trim, [0, 15, -12], [16, 9, 7], [0.3, 0, 0], 0.64)
    if (!p.detailed) return
    for (const d of sides) {
      p.stroke(
        coat,
        [
          [d * 12, 22, -6, 4],
          [d * 10, 15, -13, 5.6],
          [0, 9, -17, 4.8],
        ],
        0.87,
        0.36,
      )
      p.stroke(metal, [
        [d * 12, 19, -14, 0.3],
        [d * 9, 14, -18.6, 0.7],
        [0, 9, -21.1, 0.4],
      ])
    }
  } else if (back === 'oxygen') {
    p.box(ink, [0, 11, -12], [21, 19, 7], [0, 0, 0], 0.62)
    for (const d of sides) {
      p.stroke(
        coat,
        [
          [d * 6, 0, -16, 3],
          [d * 6, 3, -16, 5.2],
          [d * 6, 17, -16, 5.2],
          [d * 6, 20, -16, 3.1],
        ],
        1,
        0.6,
        12,
      )
      for (const y of [3, 13])
        p.stroke(
          metal,
          [
            [d * 6, y, -16, 5.6],
            [d * 6, y + 2, -16, 5.6],
          ],
          1,
          0,
          12,
        )
      if (p.detailed)
        p.stroke(trim, [
          [d * 6, 19, -16, 1.6],
          [d * 8, 22, -15, 1.5],
          [d * 13, 20, -12, 1.5],
          [d * 14, 19, 2, 1.6],
        ])
    }
  } else if (back === 'reactor' || back === 'wings') {
    p.plate(
      trim,
      [
        [-11, 18, -11],
        [0, 23, -12],
        [11, 18, -11],
        [8, 2, -10],
        [0, -1, -11],
        [-8, 2, -10],
      ],
      8,
    )
    for (const d of sides) {
      if (back === 'wings') {
        p.plate(
          coat,
          [
            [d * 7, 7, -16],
            [d * 19, 13, -16],
            [d * 24, 27, -20],
            [d * 10, 20, -16],
          ],
          3,
        )
        p.stroke(metal, [
          [d * 12, 11, -20, 0.74],
          [d * 21, 24, -23, 1.2],
        ])
      }
      p.plate(
        steel,
        [
          [0, 20, -20],
          [d * 9, 16, -19.6],
          [d * 6, 6, -18.6],
          [0, 2, -20],
        ],
        2,
      )
    }
    if (!p.detailed) return
    p.stroke(
      ink,
      [
        [0, 12, -21, 6.6],
        [0, 12, -23, 6.6],
      ],
      1,
      0.4,
      8,
    )
    p.finish('glow', () =>
      p.stroke(
        light,
        [
          [0, 12, -23, 5],
          [0, 12, -24, 5],
        ],
        1,
        0,
        8,
      ),
    )
    p.stroke(
      trim,
      [
        [0, 12, -24, 3.8],
        [0, 12, -25, 3.8],
      ],
      1,
      0,
      8,
    )
    p.box(metal, [0, 12, -25], [3.3, 3.3, 1.5], [0, 0, 0.78])
  } else {
    // The coat tails are split down the centre and flare backwards. Side
    // folds and a second lining keep their silhouette legible in a turn.
    const cape = back === 'mantle',
      edge = cape ? 24 : 19,
      base = cape ? -12 : -10
    for (const d of sides) {
      const inner = cape ? 0 : 4
      p.plate(
        trim,
        [
          [0, 21, -12],
          [d * 14, 21, -6],
          [d * edge, base + 4, -14],
          [d * inner, base, -19],
          [0, 5, -14],
        ],
        2.5,
      )
      p.plate(
        coat,
        [
          [d, 21, -15],
          [d * 14, 20, -10],
          [d * (edge - 2), base + 5, -17],
          [d * (inner + 1), base + 2, -22],
          [d, 5, -17],
        ],
        1.7,
      )
      if (!p.detailed) continue
      p.stroke(metal, [
        [d * 14, 18, -12, 0.5],
        [d * (edge - 2), base + 5, -19, 0.92],
        [d * (inner + 1), base + 2, -23.5, 0.82],
      ])
      p.plate(
        cape ? trim : metal,
        [
          [d * 4, 17, -17],
          [d * 10, 1, -21],
          [d * 9, base + 4, -23],
        ],
        1.3,
      )
    }
    if (cape && p.detailed) {
      p.box(ink, [0, 11, -19], [9, 9, 2], [0, 0, 0.78])
      p.box(metal, [0, 11, -20.2], [7.5, 7.5, 1], [0, 0, 0.78])
      p.box(light, [0, 11, -21], [4, 4, 1], [0, 0, 0.78])
    }
  }
}
