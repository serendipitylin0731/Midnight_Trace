import type { Part } from '../figurePart'
import { cord, ink, white, type V } from './tubes'

const gold = 0xffc964,
  bronze = 0xaf6624,
  bright = 0xffe9a2,
  leather = 0x623a2d
const tau = 2 * Math.PI,
  both = [-1, 1]
function star(p: Part, [x, y, z]: V, r: number) {
  const points = Array.from({ length: 8 }, (_, j): V => {
    const spread = j % 2 === 0 ? r : 0.29 * r
    return [x + Math.cos((tau * j) / 8) * spread, y + Math.sin((tau * j) / 8) * spread, z]
  })
  p.finish('metal', () => p.plate(gold, points, 0.75))
  p.oval(bright, [x, y, z + 0.45], [r * 0.28, r * 0.28, r * 0.16])
}
export function collegePin(p: Part, [x, y, z]: V) {
  for (const d of both) {
    p.plate(
      gold,
      [
        [x, y, z],
        [x + d * 3.54, y + 1, z - 1],
        [x + d * 3.54, y + 4.4, z - 1],
        [x, y + 3.5, z],
      ],
      0.9,
    )
    p.plate(
      bright,
      [
        [x + d * 0.37, y + 0.5, z + 0.13],
        [x + d * 3, y + 1.27, z - 0.64],
        [x + d * 3, y + 4.02, z - 0.64],
        [x + d * 0.37, y + 3.2, z + 0.13],
      ],
      0.21,
    )
  }
  star(p, [x, y + 6, z + 0.15], 2.46)
}
export function academicDetails(p: Part, id: string) {
  if (id === 'skin-clock') {
    p.oval(ink, [0, 53, 1], [12, 4, 10])
    for (const d of both)
      cord(p, ink, 0.69, [
        [d * 9, 52, 8],
        [d * 8.6, 45, 12],
        [d * 4, 36, 14.8],
        [0, 33, 15],
      ])
    p.oval(0xaea9af, [0, 29, 15], [5.56, 5.65, 1.2], [0, 0, 0], 0.34)
    p.oval(white, [0, 29, 16], [4.83, 4.75, 0.8])
    p.box(gold, [0, 35, 15], [2.5, 1.86, 1.5])
    cord(p, ink, 0.27, [
      [2, 32, 16.84],
      [0, 29, 16.94],
      [-2.7, 29, 16.84],
    ])
    p.box(0xe53215, [0, 29, 17], [0.37, 7.7, 0.44], [0, 0, 0.75])
  }
  if (id === 'skin-mint') {
    for (const d of both) p.oval(0x17433a, [d * 3.7, 49, 14], [4.38, 2.9, 1.9], [0, 0, -0.23 * d])
    p.box(gold, [0, 49, 16], [3.3, 3.3, 1.5], [0, 0, 0.78])
    cord(p, leather, 1.97, [
      [-10, 54, 3],
      [-12, 50, 10],
      [-11, 39, 12],
      [-14, 24, 12],
      [-18, 10, 4],
    ])
    p.box(0x683923, [-18, 4, 6], [17, 14, 8], [0, 0.19, 0.14], 0.45)
    p.box(0x96502e, [-17, 7, 10], [16, 6.2, 2], [0, 0.19, 0.14])
    p.box(gold, [-17, 4.4, 11], [3, 4, 1], [0, 0.19, 0.14])
  }
  if (id === 'skin-nova') {
    star(p, [0, 49, 14.9], 3.5)
    for (const d of both)
      cord(p, gold, 0.43, [
        [d * 13, 19, 8],
        [d * 11, 15, 11],
        [d * 7, 11, 13],
        [d * 2, 10, 13.5],
      ])
    star(p, [0, 10, 13.6], 3.1)
  }
  if (id === 'skin-dealer') {
    p.flow('cloth', 49, 24, () => {
      p.plate(
        0xffb937,
        [
          [-2, 49, 14.2],
          [2, 49, 14.2],
          [-3, 35, 18],
          [-14, 24, 20],
          [-17, 25, 19],
          [-16, 30, 19],
          [-7, 37, 18],
        ],
        1.1,
      )
    })
  }
  if (id === 'skin-lens') {
    for (const d of both) {
      cord(p, leather, 1.16, [
        [d * 8, 54, 6],
        [d * 9, 45, 12.84],
        [d * 7 + 4, 36, 15],
        [d * 7 + 6, 31, 16],
      ])
      p.oval(0xffdfbc, [d * 13, 53, -1], [13, 4.22, 15], [0, 0, -0.25 * d])
    }
  }
  if (id === 'skin-engineer') {
    p.stroke(
      leather,
      [
        [-18, -14, 6, 4.25],
        [-18, 12, 9, 4.44],
      ],
      1,
      0.25,
      12,
    )
    p.stroke(0xfbe2c7, [
      [-18, 11, 9, 3.6],
      [-18, 19, 10, 3.6],
    ])
    p.oval(gold, [-18, 7, 8.34], [4.69, 0.9, 4.69])
    for (const y of [45, 41, 37]) p.box(white, [0, y, 14.7], [3.35, 0.79, 0.45], [0, 0, 0.38])
  }
}
function orbits(p: Part) {
  const center: V = [-4, 7.8, 11.6]
  const [x, y, z] = center
  p.finish('glass', () => p.oval(0x136999, center, [4.76, 4.76, 4.76], [0, 0, 0], 0.34))
  star(p, [x - 1.75, y + 1.06, z + 4.5], 1.69)
  p.finish('metal', () => {
    for (let j = 0; j < 3; j++) {
      const tilt = [0.19, 1.11, -1.16][j],
        roll = [0, 0.69, -0.63][j]
      const radius = 11.6 - 1.71 * j
      const at = (u: number): V => {
        const a = Math.cos(u) * radius,
          b = Math.sin(u) * Math.cos(tilt) * radius
        return [
          x + a * Math.cos(roll) - b * Math.sin(roll),
          y + a * Math.sin(roll) + b * Math.cos(roll),
          z + Math.sin(u) * Math.sin(tilt) * radius,
        ]
      }
      for (const d of both)
        cord(
          p,
          j === 0 ? gold : bright,
          j === 0 ? 0.87 : 0.52,
          Array.from({ length: 17 }, (_, k) => at((d * tau * k) / 32)),
        )
      p.oval([0x77dffc, 0xff575e, gold][j], at(0.56 + j * 2), [1.86, 1.86, 1.86])
    }
    for (const d of both) p.box(gold, [x, y + d * 12, z], [1.78, 3.17, 1.76])
  })
}
function ginkgo(p: Part) {
  const branch: V = [4, -11, 12]
  cord(p, bronze, 0.64, [[2, -25, 12], branch, [6, -4, 12], [10, 4, 13]])
  for (const [x, y, rot, r] of [
    [10, 4, -0.16, 10],
    [-1, -3, 0.66, 8.1],
    [9, -6, -0.98, 7.8],
  ]) {
    cord(p, bronze, 0.46, [branch, [x, y, 13]])
    const at = (a: number, v: number, h = 0): V => [
      x + v * Math.sin(a - rot),
      y + v * Math.cos(a - rot),
      13 + h,
    ]
    for (let j = 0; j < 9; j++) {
      const a = j * 0.27 - 1.22,
        b = a + 0.27
      const radius = (k: number) => (k === 4 ? r * 0.85 : r - 0.14 * Math.abs(k - 4))
      p.plate(
        j % 2 ? 0xffb520 : 0xffd73e,
        [at(0, 0), at(a, radius(j), j % 2), at(b, radius(j + 1), 1 - (j % 2))],
        0.33,
      )
      if (p.detailed) cord(p, bright, 0.113, [at(0, 0), at(a, radius(j), (j % 2) + 0.21)])
    }
  }
}
function flag(p: Part) {
  cord(
    p,
    leather,
    1.73,
    [
      [-10, -10, 8],
      [-3, -17, 12],
      [12, -28, 20],
      [11, -48, 20],
    ],
    0.23,
  )
  p.oval(gold, [12, -28, 20], [2.35, 2.35, 2.35])
  p.flow(
    'cloth',
    12,
    47,
    () => {
      const top: V[] = [
        [12, -28, 20],
        [21, -31, 22],
        [30, -27, 23],
        [41, -26, 20],
        [51, -30, 19],
      ]
      const bottom: V[] = [
        [11, -47, 20],
        [20, -50, 23],
        [31, -45, 24],
        [41, -36, 20],
        [51, -30, 19],
      ]
      for (let j = 0; j < 4; j++)
        p.plate(
          j % 2 ? 0xee4b12 : 0xff7014,
          j === 3 ? [top[j], top[j + 1], bottom[j]] : [top[j], top[j + 1], bottom[j + 1], bottom[j]],
          0.84,
        )
      cord(p, bright, 0.68, bottom)
      cord(p, bright, 0.57, top)
      cord(p, white, 1.13, [
        [24, -30, 22.7],
        [24, -38, 23.8],
        [24, -48, 24.1],
      ])
      star(p, [17, -38, 22.78], 4.46)
      cord(p, gold, 0.62, [top[0], bottom[0]])
    },
    'x',
  )
}
function knight(p: Part) {
  p.plate(
    bright,
    [
      [-8, -30, 14],
      [-6, -24, 14],
      [-5, -19, 14],
      [-2, -16, 14],
      [1, -13, 14],
      [2, -17, 14],
      [7, -21, 14],
      [5, -24, 14],
      [0, -22, 14],
      [1, -27, 14],
      [3, -30, 14],
    ],
    6,
  )
  p.oval(ink, [1, -19, 14], [0.84, 0.84, 0.79])
  cord(p, bronze, 0.8, [
    [-8, -28, 11],
    [-8, -22, 11],
    [-6, -18, 11],
    [-3, -16, 11],
  ])
  for (const [y, tint, r] of [
    [-30, bright, 5.76],
    [-31.7, bronze, 5.85],
    [-32.8, bright, 6.6],
  ])
    p.oval(tint, [-2, y, 11], [r, 1.53, r])
}
function book(p: Part, chessed: boolean) {
  const base = chessed ? leather : 0x751d3a
  p.box(base, [2, -10, 8], [15, 24, 8], [0, 0, 0], 0.42)
  p.box(0xf4d9a4, [3, -10, 8], [14.3, 21.5, 6])
  p.box(base, [2, -10, 11.7], [15.8, 24.4, 1.98])
  if (chessed) {
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 4; k++)
        p.box((k + j) % 2 ? 0xf8d6a7 : 0x5d301e, [k * 2.68 - 2, -0.62 - j * 2.68, 12.83], [2.67, 2.67, 0.55])
    p.box(gold, [9, -11, 12.9], [2.2, 5.18, 0.72])
  } else {
    star(p, [2, -6.78, 13], 5.6)
    for (const d of both) {
      p.box(gold, [2 + d * 6.38, -10, 12.8], [0.76, 21.4, 0.67])
      p.box(gold, [2, -10 + d * 10.47, 12.8], [13, 1, 0.76])
    }
  }
}
export function academyProp(p: Part, id: string, d: number) {
  if (id === 'skin-nova') return d < 0 ? orbits(p) : book(p, false)
  if (id === 'skin-mint' && d > 0) return ginkgo(p)
  if (id === 'skin-clock' && d < 0) return flag(p)
  if (id === 'skin-dealer') return d < 0 ? knight(p) : book(p, true)
  if (id === 'skin-lens') return d < 0 ? photo(p) : camera(p)
  if (id === 'skin-engineer' && d > 0) return locomotive(p)
}

// The locomotive and plinth travel as a single rigid object in the shared
// grip frame. Its centre lies halfway between the two supporting palms.
function locomotive(p: Part) {
  const at = (x: number, y: number, z: number): V => [x - 7.66, y - 17.6, z + 12]
  const pine = 0x0f644d,
    lacquer = 0xb92326
  p.box(leather, at(0, 0, 0), [46, 2.6, 15.5], [0, 0, 0], 0.46)
  p.box(gold, at(0, 1.34, 0), [45, 0.44, 15])
  for (const d of both) {
    p.box(ink, at(0, 1.93, d * 4.4), [43, 0.65, 0.8])
    p.box(lacquer, at(0, 9, d * 5.4), [40, 1.54, 0.82])
    for (const x of [-15, -7, 2, 11, 17]) {
      const r = x === -7 || x === 2 ? 4.5 : 2.83
      const y = r + 2.15
      p.oval(ink, at(x, y, d * 4.4), [r, r, 1.63])
      p.oval(lacquer, at(x, y, d * 5.47), [r * 0.94, r * 0.94, 1.19])
      for (let k = 0; k < 5; k++)
        p.box(bronze, at(x, y, d * 6.42), [1.65 * r, 0.38, 0.5], [0, 0, (k * tau) / 10])
      p.oval(gold, at(x, y, d * 6.58), [r * 0.33, r * 0.33, 0.64])
    }
    cord(p, white, 0.45, [at(-7, 6.8, d * 7), at(2, 6.8, d * 7), at(11, 5.24, d * 7)])
    p.box(pine, at(-14, 15, d * 4.81), [10, 11.6, 1.07], [0, 0, 0], 0.25)
    p.box(gold, at(-14, 17, d * 5.27), [7.96, 5.48, 0.86])
    for (const k of both) p.box(ink, at(-14 + k * 1.86, 17, d * 5.7), [3.1, 4.45, 0.53])
  }
  p.box(ink, at(0, 9, 0), [39, 2.6, 10])
  p.box(pine, at(-14, 20.87, 0), [13, 1.42, 13], [0, 0, 0], 0.39)
  p.stroke(
    pine,
    [
      [...at(-10, 14, 0), 4.87],
      [...at(15, 14, 0), 4.87],
    ],
    1,
    0.28,
    18,
  )
  p.oval(ink, at(15, 14, 0), [1.98, 5.32, 5.32])
  p.oval(gold, at(16.56, 14, 0), [1.1, 2.31, 2.31])
  for (const x of [-6, 0, 7, 12])
    p.stroke(
      gold,
      [
        [...at(x, 14, 0), 5.15],
        [...at(x + 0.68, 14, 0), 5.15],
      ],
      1,
      0,
      16,
    )
  p.stroke(
    ink,
    [
      [...at(10, 18, 0), 1.9],
      [...at(10, 24.6, 0), 2.46],
    ],
    1,
    0.19,
  )
  p.oval(gold, at(10, 24.6, 0), [2.83, 0.64, 2.83])
  for (const x of [-4, 2]) p.oval(bronze, at(x, 18, 0), [2, 2.79, 2])
  p.finish('glow', () => p.oval(0xffd063, at(16, 19, 0), [1.21, 1.43, 1.43]))
  p.box(lacquer, at(18, 6.68, 0), [5, 5.9, 12], [0, 0, 0.38])
}
function photo(p: Part) {
  // A miniature of the clock tower under the sunset sky.
  p.box(0xfff3df, [-3, -10, 12], [15, 19, 1.12], [0, 0, 0], 0.23)
  p.box(0xe69061, [-3, -9, 12.6], [12, 13, 0.53])
  p.box(0x503d48, [-4, -11, 13], [5, 8.47, 0.51])
  p.plate(
    0x393043,
    [
      [-4, -2, 13.5],
      [-7.27, -6.8, 13.5],
      [-0.73, -6.8, 13.5],
    ],
    0.48,
  )
  p.oval(0xffdc8d, [-4, -9.16, 13.6], [1.74, 1.74, 0.56])
  for (const d of both) p.oval(0x8b3333, [-3 + 4.43 * d, -11.97, 13.6], [1.7, 3.6, 0.51])
}
function camera(p: Part) {
  p.box(ink, [4, -8, 11], [14, 20, 10], [0, 0, 0], 0.45)
  p.box(0xa68169, [4, -8, 16], [13.7, 18.44, 1])
  p.box(0x28212a, [4, -8, 16.7], [12.65, 17.63, 1.3])
  p.box(leather, [4, 3.13, 11], [12.13, 3.55, 8.13])
  for (const d of both) {
    p.oval(0xbfb9b0, [4 + d * 7, -8, 13], [0.94, 2.16, 2.16])
    const y = -8 + 4.44 * d
    p.oval(gold, [4, y, 17], [4.49, 4.49, 1.91])
    p.oval(ink, [4, y, 18.66], [4, 4, 1.85])
    p.finish('glass', () => p.oval(0x7f233d, [4, y, 20], [3.24, 3.24, 1.48]))
    p.oval(white, [3.16, y + 1.1, 21.2], [0.69, 0.69, 0.31])
  }
}
