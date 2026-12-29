import type { Part } from './figures'
import type { Look } from './appearance'
import { patterns } from './tailoring'

const ink = 0x101628,
  steel = 0x3c4964,
  white = 0xf7fafc,
  leather = 0x654034
const both = [-1, 1]

// The cuff axis follows the forearm to the grip. Props use that same grip in
// wardrobe.ts and stay attached as the shoulder swings on a running stride.
export function sleeve(p: Part, look: Look, d: number) {
  const { role, variant, coat, trim, light } = look
  const [cut, , hard] = patterns[variant ?? role]
  const shell = cut === 'shell',
    padded = cut === 'parka',
    formal = cut === 'marshal'
  const trained = cut === 'utility'
  const pad = shell ? 8.75 : padded ? 8 : 7.2
  const cuff = formal ? hard : light
  const mid = cut === 'suit' ? coat : trim
  p.stroke(
    coat,
    [
      [d, 3, 0, 4.4],
      [d * 1.5, 0.5, 0, pad - 0.32],
      [d * 2, -3.5, 0, pad],
      [d * 3.6, -8, 0.25, padded ? 7.2 : 6.35],
      [d * 4.25, -10, 1.7, 6.24],
      [d * 4, -12.5, 4.7, 5.45],
      [d * 3, -14, 6, 4.8],
    ],
    1,
    0.5,
    12,
  )
  if (shell) {
    // Overlapping pauldrons with a raised edge and a status light.
    p.stroke(
      steel,
      [
        [d, -5, 0, 7.4],
        [d * 2, -2, 0, 9.4],
        [d * 2, 2, 0, 9],
        [d, 5, 0, 6],
      ],
      0.94,
      0.46,
      8,
    )
    p.stroke(
      coat,
      [
        [d * 2, -1, 0, 9.64],
        [d * 2, 3, 0, 9.14],
        [d, 5.8, 0, 5.8],
      ],
      0.96,
      0,
      8,
    )
    p.finish('metal', () =>
      p.stroke(
        hard,
        [
          [d * 2, -1, 0, 9.87],
          [d * 2, 0.22, 0, 9.75],
        ],
        0.96,
        0,
        8,
      ),
    )
    p.box(ink, [d * 11, -1.3, 0], [1.2, 5.2, 8.6], [0, 0, d * 0.2])
    p.finish('glow', () => p.box(light, [d * 11.5, -1.4, 0.15], [1.2, 1.6, 5.8], [0, 0, d * 0.2]))
  } else if (formal) {
    p.finish('metal', () => {
      p.stroke(
        hard,
        [
          [d * 2, 0.15, 0, 7.7],
          [d * 1.8, 2, 0, 7.9],
          [d * 1.5, 3.3, 0, 6.4],
        ],
        0.94,
        0.28,
        12,
      )
      for (let j = -2; j <= 2; j++) {
        const x = d * (9.2 - 0.5 * Math.abs(j))
        p.stroke(
          hard,
          [
            [x, 0.4, 2 * j, 0.85],
            [x + d * 0.35, -4.7 + 0.2 * Math.abs(j), 2 * j, 0.6],
          ],
          1,
          0,
          6,
        )
      }
    })
  } else {
    p.stroke(
      mid,
      [
        [d * 1.6, 0.32, 0, pad - 0.1],
        [d * 1.15, 2.2, 0, pad - 0.7],
        [d, 4.35, 0, 3.6],
      ],
      1,
      0.3,
      12,
    )
    if (cut === 'rider' || cut === 'hoodie') {
      const tape = role === 'skater' ? 0x582e8f : role === 'swift' ? white : light
      for (const s of both)
        p.stroke(tape, [
          [d * 4, 3, s * 1.6, 0.65],
          [d * 8, 0.7, s * 1.6, 0.98],
          [d * 9, -4, s * 1.6, 0.9],
          [d * 9.8, -8, s * 1.6, 0.65],
        ])
    } else {
      p.stroke(
        padded ? mid : hard,
        [
          [d * 2.9, -6, 0, pad - 0.21],
          [d * 3.23, -7.32, 0.3, pad - 0.32],
        ],
        1,
        0,
        12,
      )
    }
    if (trained) {
      p.box(trim, [d * 9.2, -4.7, 0], [2.8, 7, 8], [0, 0, d * 0.13], 0.38)
      p.box(hard, [d * 10.6, -3, 0], [0.96, 1.4, 6], [0, 0, d * 0.13])
    }
  }
  // A pleated cuff with two bound edges. The inner lining stays visible in profile.
  p.stroke(
    mid,
    [
      [d * 4.12, -10.45, 2.5, 6.4],
      [d * 4, -12.6, 4.4, 6.62],
      [d * 3.6, -14.25, 6.1, 5.67],
    ],
    1,
    0.33,
    12,
  )
  for (const j of [0, 1]) {
    const y = -11.63 - j * 1.84,
      z = 3.62 + j * 1.84,
      r = 6.84 - j * 0.53
    p.stroke(
      j || formal ? cuff : coat,
      [
        [d * 4, y + 0.3, z - 0.3, r],
        [d * 4, y - 0.31, z + 0.31, r - 0.06],
      ],
      1,
      0,
      12,
    )
  }
  if (p.detailed && !formal) {
    p.box(ink, [d * 10, -12.1, 4.1], [1.3, 3.52, 4.7], [-0.73, 0, 0.17 * d])
    p.box(hard, [d * 10.7, -12.1, 4.1], [0.9, 1.85, 3.7], [-0.73, 0, 0.17 * d])
  }
  if (role !== 'ram') glove(p, look, d)
  return shell ? 9.3 : pad
}

function glove(p: Part, look: Look, d: number) {
  const { role, variant, trim, light } = look
  const [cut, , metal] = patterns[variant ?? role]
  const whiteGlove =
    role === 'kite' || role === 'helm' || role === 'nova' || role === 'rime' || role === 'doctor'
  const brown = ['compass', 'amber', 'bridge', 'clock', 'lamp', 'ferry'].includes(role)
  const palm = whiteGlove ? 0xd3dce9 : brown ? leather : role === 'medic' ? 0x263b9e : 0x232b40
  const fingers = whiteGlove ? white : brown ? 0x926040 : role === 'medic' ? 0x395daf : 0x36425b
  p.oval(palm, [d * 3.65, -17.7, 9.4], [5.56, 5.22, 5.35], [0.19, 0, -0.1 * d], 0.5)
  // Four curled fingers recede towards the pinky. The thumb crosses inward,
  // so a ticket, handle or torch can be held without changing the wrist.
  for (let i = 0; i < 4; i++) {
    const y = -14.95 - 2 * i,
      z = 12.5 - 0.88 * Math.abs(i - 1.5),
      r = 1.26 - i * 0.048
    p.stroke(
      fingers,
      [
        [7.85 * d, y - 0.3, z - 2, r],
        [6.54 * d, y, z + 0.65, r + 0.1],
        [3 * d, y, z + 1.18, r],
        [d * 1.6, y - 0.35, z + 0.8, r * 0.65],
      ],
      1,
      0.14,
      6,
    )
  }
  p.stroke(
    fingers,
    [
      [-d * 0.24, -17.82, 9.1, 2.65],
      [-d * 1.46, -16.61, 11.23, 2.1],
      [d * 0.34, -15.45, 13.41, 1.95],
      [d * 1.59, -15.39, 13.55, 1.12],
    ],
    1,
    0.32,
    8,
  )
  if (cut === 'shell' || cut === 'rider' || cut === 'utility') {
    p.finish('metal', () => {
      p.box(trim, [d * 8.42, -17.45, 8.6], [1.86, 5.35, 6.18], [0.25, 0, 0], 0.22)
      p.box(metal, [d * 9.48, -17.1, 8.47], [0.64, 1.15, 4.1], [0.25, 0, 0])
    })
  } else if (p.detailed)
    p.stroke(light, [
      [d * 8.4, -18, 7, 0.46],
      [d * 9.15, -16.4, 8.7, 0.6],
      [d * 8.66, -15.72, 10.51, 0.34],
    ])
}
