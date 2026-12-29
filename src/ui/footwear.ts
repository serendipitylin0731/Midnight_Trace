import type { Look } from './appearance'
import type { Part } from './figures'
import { patterns } from './tailoring'

const rubber = 0x101526,
  sole = 0xe4edf6,
  dark = 0x222941,
  steel = 0x41506b
type Section = [y: number, width: number, front: number, back: number, tint: number]

// Closed contours run from the heel around the toe. Pull the heel in more
// sharply than the toe, then turn the instep up into the ankle. The contact
// plane is shared by the walking rig and every shoe, including the dress boots.
function last(p: Part, d: number, rows: Section[], roundness: number) {
  const n = p.detailed ? 20 : 10
  const first = p.positions.length / 3
  for (const [i, [y, w, front, back, tint]] of rows.entries()) {
    const start = p.positions.length / 3
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n
      const curve = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), roundness)
      const t = curve(Math.cos(a))
      const x = w * curve(Math.sin(a)) * (0.94 + 0.06 * t)
      const z = ((front - back) * t + front + back) / 2
      p.point(d + x + d * z * 0.05, y, z, tint)
      if (i) p.join(start - n, start, j, n)
    }
  }
  const end = p.positions.length / 3 - n
  for (let i = 1; i < n - 1; i++) p.faces.push(first, first + i + 1, first + i, end, end + i, end + i + 1)
}

export function fitBoot(p: Part, look: Look, d: number) {
  const { role, variant, coat, trim, light } = look
  const [cut, , metal] = patterns[variant ?? role]
  const street = cut === 'rider' || cut === 'hoodie'
  const uniform = cut === 'marshal' || cut === 'suit'
  const heavy = cut === 'utility' || cut === 'parka' || cut === 'shell'
  const width = heavy ? 7.8 : uniform ? 6.6 : 7.35
  const lining = role === 'skater' ? 0xb5ee32 : street ? sole : heavy ? trim : metal
  const upper = cut === 'parka' ? trim : cut === 'wrap' ? coat : heavy ? steel : dark
  const textile =
    role === 'skater'
      ? 0x272637
      : role === 'bridge'
        ? 0x32564f
        : role === 'crane'
          ? 0x903d67
          : role === 'nova'
            ? 0x713d8c
            : role === 'mint'
              ? 0x276749
              : cut === 'wrap' || cut === 'parka'
                ? trim
                : dark
  const toe = uniform ? 12.6 : 13.4
  p.stroke(
    textile,
    [
      [0, 1, 0, 6.9],
      [d, -4, 0, 7.1],
      [d, -8, 0.65, 6.4],
      [d, -12, 0.3, 5.7],
      [d, -16, 0, 5.3],
    ],
    1,
    0.52,
    12,
  )
  if (heavy) {
    // Recessed knee shield, angled shin guard and the side of the clasp.
    p.plate(
      rubber,
      [
        [d - 5, -5, 5],
        [d, -4, 7],
        [d + 5, -5, 5],
        [d + 4, -11, 5],
        [d, -13, 7],
        [d - 4, -11, 5],
      ],
      2,
    )
    p.plate(
      coat,
      [
        [d - 4, -5.6, 6],
        [d, -4.7, 7.7],
        [d + 4, -5.6, 6],
        [d + 3, -10, 6],
        [d, -11.4, 7.7],
        [d - 3, -10, 6],
      ],
      1.25,
    )
    p.box(light, [d, -8, 7.7], [4.2, 1.35, 0.9])
    p.box(rubber, [d * 7.2, -6, 0], [2.8, 5.4, 7], [0, 0, d * 0.09], 0.25)
    p.box(metal, [d * 8.7, -5.5, 0], [0.8, 1.4, 5])
  } else {
    const piping = uniform ? metal : role === 'skater' ? 0x8673c6 : coat
    p.stroke(
      piping,
      [
        [d * 7, -1, 2, 0.95],
        [d * 7.5, -6, 2, 1.12],
        [d * 6.5, -12, 2, 0.7],
      ],
      0.78,
    )
    if (street)
      p.stroke(trim, [
        [d * 5.6, -5, 5, 0.74],
        [d, -7, 7, 0.89],
        [-d * 4, -6, 5, 0.66],
      ])
    if (cut === 'wrap')
      p.stroke(metal, [
        [d * 6, -7, 4, 0.7],
        [d, -10, 6.75, 0.9],
        [-d * 4, -11, 4, 0.72],
      ])
  }
  // Continuous moulded outsole, contrasting midsole and curved upper.
  last(
    p,
    d,
    [
      [-23.7, width - 0.6, toe - 0.65, -6, rubber],
      [-23.05, width + 0.05, toe, -6.6, rubber],
      [-22, width + 0.1, toe + 0.25, -6.7, rubber],
      [-21.82, width + 0.12, toe + 0.28, -6.7, lining],
      [-20.32, width + 0.08, toe + 0.22, -6.7, lining],
      [-19.96, width - 0.14, toe, -6.5, rubber],
      [-19.55, width - 0.2, toe - 0.2, -6.4, upper],
      [-18.05, width - 0.35, toe - 0.72, -6.4, upper],
      [-16.75, width - 0.62, 10.4, -6.3, upper],
      [-15.7, width - 1, 7.8, -6.2, upper],
      [-13.5, 5.95, 6.25, -6.1, upper],
      [-12.55, 5.72, 5.75, -5.7, rubber],
    ],
    uniform ? 0.86 : 0.69,
  )
  if (heavy || street) {
    p.plate(
      coat,
      [
        [d * 2 - 4.1, -17.25, 11.5],
        [d * 2 - 3, -12, 7],
        [d * 2 + 3, -12, 7],
        [d * 2 + 4.1, -17.25, 11.5],
      ],
      2.2,
    )
    if (cut === 'shell') {
      p.plate(
        trim,
        [
          [d * 2 - 5, -19, 12.8],
          [d * 2, -17.3, 13],
          [d * 2 + 5, -19, 12.8],
          [d * 2 + 4, -20.1, 13],
          [d * 2 - 4, -20.1, 13],
        ],
        2.4,
      )
      p.finish('glow', () => p.box(light, [d * 2, -18.6, 13.4], [5, 1, 0.75]))
    } else {
      const lace = role === 'skater' ? light : heavy ? metal : sole
      for (let j = 0; j < 3; j++) {
        const y = -13.1 - j * 1.66,
          z = 8.35 + j * 1.45
        p.stroke(
          lace,
          [
            [d * 2 - 3.45, y + 0.33, z - 0.42, 0.49],
            [d * 2, y, z + 0.33, 0.54],
            [d * 2 + 3.45, y - 0.35, z + 0.21, 0.48],
          ],
          1,
          0,
          5,
        )
      }
    }
    p.stroke(
      heavy ? rubber : coat,
      [
        [d * 7.1, -18, 8, 1.2],
        [d * 8.1, -16.3, 3, 1.5],
        [d * 6.85, -14.6, -3.2, 1.3],
      ],
      0.86,
    )
    p.box(light, [d * 7.96, -17.15, 2.8], [0.95, 1.5, 6.9], [0.32, 0.1 * d, 0])
  } else {
    p.finish('metal', () => {
      p.box(metal, [d * 1.6, -15.6, 8.45], [8.25, 1.1, 1.6], [0.47, 0, d * 0.14])
      p.box(metal, [d * 6.92, -14.6, 1], [1.6, 3.8, 4.5])
      p.box(trim, [d * 7.85, -14.65, 1], [0.5, 1.9, 2.8])
    })
  }
  p.stroke(
    light,
    [
      [d, -13.45, 0, 6.31],
      [d, -12.22, 0, 6.4],
    ],
    1,
    0,
    12,
  )
  // Heel pull loop and tread are visible when stepping or turning the model.
  p.box(trim, [d, -15.15, -6.3], [4.4, 9.5, 1.65])
  p.box(light, [d, -15, -7.24], [2.2, 4.9, 0.55])
  if (p.detailed)
    for (const z of [-3, 1, 5, 9]) p.box(steel, [d, -23.61, z], [width * 1.32, 0.18, 1.32], [0, d * 0.12, 0])
}
