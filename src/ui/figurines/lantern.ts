import type { Part } from '../figurePart'
import type { V } from './tubes'

const gold = 0xffca54,
  brass = 0xbc671f,
  silk = 0xbe1023,
  coral = 0xff4327,
  black = 0x1c1020,
  ivory = 0xffefd4
const tau = 2 * Math.PI
const sides = [-1, 1]
function knot(p: Part, [x, y, z]: V, scale = 1) {
  for (const d of sides) {
    p.stroke(silk, [
      [x, y, z, 0.85 * scale],
      [x + 3 * d * scale, y + 2 * scale, z, 0.87 * scale],
      [x + 4 * d * scale, y + 0.1, z, 0.85 * scale],
      [x + 3 * d * scale, y - 1.5 * scale, z, 0.85 * scale],
      [x, y, z, 0.8 * scale],
    ])
  }
  p.oval(coral, [x, y, z + 0.5], [1.52 * scale, 1.5 * scale, 1.34 * scale])
  p.oval(gold, [x, y, z + 1.4 * scale], [0.7 * scale, 0.7 * scale, 0.5 * scale])
  p.flow('cloth', y, y - 10 * scale, () => {
    p.stroke(
      silk,
      [
        [x, y - scale, z, 0.65 * scale],
        [x + scale, y - 5 * scale, z + 0.35, 1.2 * scale],
        [x + scale, y - 10 * scale, z, 2 * scale],
      ],
      0.52,
    )
    p.oval(gold, [x + scale, y - 4 * scale, z], [1.6 * scale, 0.94 * scale, 1.62 * scale])
  })
}
function plum(p: Part, [x, y, z]: V, r: number, tint: number) {
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5
    p.oval(tint, [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [r * 0.95, r * 0.7, r * 0.58], [0, 0, a])
  }
  p.finish('metal', () => p.oval(gold, [x, y, z + r * 0.45], [r * 0.62, r * 0.62, r * 0.38]))
}
function crane(p: Part, [x, y, z]: V, k: number) {
  const a = (i: number, j: number, r = 0): V => [x + i * k, y + j * k, z + r * k]
  p.finish('metal', () => {
    p.plate(0xe7932a, [a(-5, 0), a(-9, 8), a(-5, 6), a(0, -2)], 1)
    p.plate(gold, [a(-9, 8), a(-12, 4), a(-6, 6)], 1)
    p.plate(brass, [a(0, -2), a(14, 5), a(5, -1)], 1)
    for (const d of sides) {
      p.plate(0xffdb75, [a(-4, 0), a(4, 0), a(5, 9, 10 * d)], 0.52)
      p.plate(0xf4a338, [a(-4, 0), a(0, -2), a(5, 9, 10 * d)], 0.45)
      p.stroke(0xfff3ba, [
        [...a(-4, 0), 0.32],
        [...a(5, 9, 10 * d), 0.18],
      ])
    }
    p.plate(gold, [a(0, 4, 1), a(-5, 0, 0), a(0, -3, 1.5), a(5, 0, 2)], 2)
    p.plate(0xfff1b9, [a(0, 4, 1.5), a(-5, 0, 0.3), a(0, -3, 1.9)], 1)
  })
}
function fan(p: Part) {
  const rib = (j: number, k: number, z: number): V => [
    -3.5 + Math.sin(0.35 + (j - 4) * 0.159) * k,
    -17 - Math.cos(0.35 + (j - 4) * 0.159) * k,
    12 + z,
  ]
  for (let j = 0; j < 8; j++) {
    const a = j % 2 === 0 ? 1.3 : 0,
      b = 1.3 - a
    p.plate(
      j % 2 ? 0xf23627 : 0x9d1520,
      [rib(j, 6, a), rib(j, 23, a), rib(j + 1, 23, b), rib(j + 1, 6, b)],
      0.5,
    )
    p.stroke(gold, [
      [...rib(j, 1, a), 0.52],
      [...rib(j, 23, a), 0.24],
      [...rib(j + 1, 23, b), 0.36],
    ])
    if (j % 2 === 0) plum(p, rib(j, 18, a + 0.25), 0.74, 0xffdf87)
  }
  p.oval(gold, [-3.5, -17, 14], [1.9, 1.9, 1.1])
}
function lion(p: Part) {
  const z = 17
  p.oval(silk, [5, -16, z], [15.4, 12.2, 10.8], [0, 0, 0], 0.62)
  p.oval(gold, [5, -8, z], [12.1, 7.3, 9.94])
  p.oval(coral, [5, -1, z + 4], [3.8, 3.8, 3.8])
  p.oval(silk, [5, -18, z + 7], [15.65, 6.8, 7.7])
  p.oval(black, [5, -21, z + 10], [13.6, 4.8, 5.2])
  for (const d of sides) {
    const x = 5 + d * 7
    p.oval(silk, [x + 7 * d, -10, z], [5.5, 4.6, 3.9], [0, 0.2, 0.34 * d])
    p.oval(gold, [x + 7 * d, -9.4, z + 3], [3.7, 3.1, 1])
    p.oval(ivory, [x, -11, z + 7], [7.68, 7.18, 6])
    p.oval(0x163131, [x, -11, z + 10], [6.26, 6, 4.23])
    p.oval(gold, [x, -11, z + 12], [4.6, 4.6, 3.27])
    p.oval(black, [x, -11, z + 13], [3.73, 3.73, 3.73])
    p.oval(ivory, [x - 1, -9.6, z + 16], [1.35, 1.35, 1.35])
    p.oval(coral, [5 + 2.49 * d, -16.9, z + 15], [3.6, 2.51, 2.6], [0, 0, 0.37 * d])
    for (let j = 0; j < 6; j++) {
      p.oval(ivory, [5 + d * (1.1 + 2.52 * j), -19.2 - 0.056 * j * j, z + 15 - j * 0.2], [2.34, 1.83, 1.95])
      p.oval(ivory, [x + d * (j * 2.36 - 6), -4 - (j - 2) ** 2 * 0.39, z + 10], [2.63, 1.74, 2])
    }
  }
  p.oval(silk, [5, -25, z + 8], [14, 4, 6])
  p.flow('cloth', -23, -42, () => {
    for (let i = -3; i <= 3; i++)
      p.stroke(i % 2 ? 0xffe8c1 : ivory, [
        [5 + 3.32 * i, -25, z + 10, 2.42],
        [5 + 4 * i, -31, z + 12, 2.1],
        [6 + 3.7 * i, -39 + Math.abs(i) * 1.61, z + 9, 0.24],
      ])
  })
}
function light(p: Part) {
  const x = -4,
    y = -37,
    z = 13
  for (const d of sides) {
    p.stroke(gold, [
      [x, -15, z, 1.03],
      [x + d * 5, -19, z, 1.02],
      [x + d * 4, -26, z, 1.02],
    ])
    p.oval(gold, [x, y + d * 11.2, z], [6.25, 2.31, 6.25])
    p.oval(silk, [x, y + d * 10, z], [7.75, 1.44, 7.75])
  }
  p.finish('glow', () => p.oval(0xff5322, [x, y, z], [12.88, 11.8, 12.88], [0, 0, 0], 0.45))
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    const pos = (r: number, dy: number): V => [x + r * Math.cos(a), y + dy, z + r * Math.sin(a)]
    p.stroke(0xd32217, [
      [...pos(7.7, -9.84), 0.44],
      [...pos(12.35, -5), 0.53],
      [...pos(13.12, 0), 0.54],
      [...pos(12.35, 5), 0.53],
      [...pos(7.7, 9.84), 0.44],
    ])
  }
  p.finish('glow', () => plum(p, [x, y, z + 12.7], 3.64, 0xffe39a))
  knot(p, [x, -51, z], 1.13)
}
function watch(p: Part) {
  p.oval(brass, [-4, -12, 15], [8, 8, 3.2], [0, 0, 0], 0.47)
  p.finish('metal', () => p.oval(gold, [-4, -12, 17], [7.87, 7.87, 1.8]))
  p.oval(0x13224f, [-4, -12, 17.9], [6.56, 6.56, 1.22])
  p.oval(gold, [-4, -3.4, 15], [1.92, 1.55, 1.75])
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    p.box(gold, [-4 + 5.46 * Math.sin(a), -12 + 5.46 * Math.cos(a), 18.71], [0.47, 1.28, 0.36], [0, 0, -a])
  }
  p.stroke(ivory, [
    [-7.9, -13.8, 19.36, 0.53],
    [-4, -12, 19.36, 0.6],
    [-2.44, -7.6, 19.36, 0.47],
  ])
  p.oval(gold, [-4, -12, 19.64], [0.83, 0.83, 0.72])
  p.stroke(gold, [
    [-5, -6, 14, 0.57],
    [-11, -10, 13, 0.53],
    [-12, -21, 11, 0.57],
    [-10, -26, 10, 0.49],
    [-5, -25, 9, 0.53],
    [1, -18, 11, 0.51],
  ])
}

export function festivalProp(p: Part, id: string, d: number) {
  if (id === 'skin-crane') return d > 0 ? crane(p, [7, -9, 14], 1.08) : fan(p)
  if (id === 'skin-guide' && d > 0) return lion(p)
  if (id === 'skin-fox' && d < 0) return light(p)
  if (id === 'skin-dispatch' && d < 0) return watch(p)
  if (id === 'skin-ink') {
    if (d < 0) {
      p.stroke(
        0x7f151e,
        [
          [7, -28, 11, 1.26],
          [-4, -17, 11, 1.52],
          [-14, -7, 11, 1.62],
        ],
        1,
        0.19,
      )
      p.stroke(gold, [
        [-13, -8, 11, 1.9],
        [-16, -5, 11, 1.9],
      ])
      p.stroke(black, [
        [-16, -5, 11, 1.89],
        [-18, -2.5, 11, 2.59],
        [-19, 1.5, 11, 2.18],
        [-22, 4, 11, 0.19],
      ])
      p.stroke(gold, [
        [-19, 1, 11, 2.26],
        [-20, 3, 11, 1.32],
        [-23, 5, 11, 0.18],
      ])
    } else {
      p.stroke(
        silk,
        [
          [-10, -20.5, 12, 3.9],
          [17, -13.75, 12, 3.91],
        ],
        1,
        0.38,
        12,
      )
      for (const i of [-1, 1]) {
        p.stroke(gold, [
          [3.5 + 10 * i, -17 + 2.5 * i, 12, 4.15],
          [3.5 + 12 * i, -17 + 3 * i, 12, 4.15],
        ])
        p.oval(brass, [3.5 + 13.5 * i, -17 + 3.37 * i, 12], [1.23, 3.58, 3.58])
      }
      knot(p, [10, -19, 12], 0.9)
    }
  }
  if (id === 'skin-copper') {
    const end: V = d < 0 ? [9, 1, 14] : [-14, -28, 12]
    p.stroke(
      0x952d17,
      [
        [d * 8, d < 0 ? -23 : -14, 11, 1.84],
        [d * 3.5, -17, 11, 1.64],
        [...end, 1.34],
      ],
      1,
      0.22,
      10,
    )
    p.finish('metal', () => p.oval(gold, end, [2.63, 2.63, 2.63]))
    knot(p, [d * 9, d < 0 ? -22 : -14, 11], 0.82)
  }
}
export function festivalHead(p: Part, id: string) {
  if (id === 'skin-crane') {
    crane(p, [-19, 12, 20], 0.81)
    knot(p, [-23, 8, 18])
    p.flow('cloth', 16, -16, () => {
      for (const i of [1, 2])
        p.stroke(
          0x048185,
          [
            [-20, 14, 16, 1.71],
            [-26, 7, 13, 2.51],
            [-31 - i, 3, -3, 2.2],
            [-31 - 4 * i, -7 * i, -13, 0.47],
          ],
          0.62,
        )
    })
  } else if (id === 'skin-guide') {
    for (const [color, y, r] of [
      [silk, 9.8, 2.5],
      [gold, 8.1, 0.44],
      [gold, 11.48, 0.4],
    ]) {
      const arc = (j: number): [number, number, number, number] => [
        25.4 * Math.sin((j * tau) / 30),
        y + 2 * Math.sin((j * tau) / 30),
        23.95 * Math.cos((j * tau) / 30),
        r,
      ]
      p.stroke(
        color,
        Array.from({ length: 31 }, (_, j) => arc(j)),
      )
    }
    p.flow(
      'cloth',
      16,
      48,
      () => {
        for (const d of sides)
          p.stroke(
            silk,
            [
              [20, 11, -11, 2.74],
              [31, 14, -14, 3],
              [42, 17 + d * 7, -17, 2.61],
              [53, 15 + d * 8, -20, 0.62],
            ],
            0.58,
          )
      },
      'x',
    )
  } else if (id === 'skin-dispatch' || id === 'skin-ink') {
    const d = id === 'skin-ink' ? -1 : 1
    if (d < 0) {
      p.oval(0x241c25, [-5, 22, -11], [16, 13, 12])
      p.stroke(gold, [
        [-27, 33, 4, 1.14],
        [12, 21, -8, 0.88],
      ])
      for (let i = 0; i < 3; i++) p.oval(gold, [-25 + i * 3.4, 19 + 4 * i, 6], [3, 4, 1.7], [0, 0.2, -0.67])
    }
    plum(p, [20 * d, 15, 15], 3.14, silk)
    plum(p, [25 * d, 10, 14], 1.89, coral)
    knot(p, [26 * d, 5, 11], 1.16)
  } else if (id === 'skin-fox') {
    for (const d of sides) knot(p, [26 * d, 9, 12], 1.38)
  }
}
export function festivalSash(p: Part, id: string, build: number) {
  const band =
    id === 'skin-crane' ? 0x04525a : id === 'skin-dispatch' ? ivory : id === 'skin-ink' ? 0x2d1f24 : silk
  p.oval(band, [0, 9, 0], [18.2 * build, 5.28, 13.43])
  knot(p, [build * (id === 'skin-copper' ? -13 : 7), 8, 13.3], 1.5)
  if (id === 'skin-dispatch') {
    p.oval(silk, [0, 55, 1], [13, 5.2, 13.3])
    p.flow(
      'cloth',
      12,
      51,
      () =>
        p.stroke(
          silk,
          [
            [9, 54, 1, 4.35],
            [22, 47, -6, 3.86],
            [38, 45, -16, 3.2],
            [51, 38, -18, 0.62],
          ],
          0.68,
        ),
      'x',
    )
  }
  if (id !== 'skin-copper') return
  const body = (y: number, z: number, r: number): [number, number, number, number] => [4, y, z, r]
  p.stroke(0xa02121, [body(-6, 28, 12), body(4, 24, 15), body(15, 20, 13)], 1, 0.49, 24)
  for (const [y, z] of [
    [-6, 28],
    [14, 20],
  ])
    p.stroke(gold, [body(y - 1, z + 0.4, 13.8), body(y + 1, z - 0.4, 13.8)], 1, 0, 24)
  p.stroke(ivory, [body(14, 20, 13.4), body(15.5, 19.4, 13.4)], 1, 0, 24)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    p.oval(
      gold,
      [4 + 14.47 * Math.cos(a), 10.7 + 5.46 * Math.sin(a), 21.32 + 13.3 * Math.sin(a)],
      [1.2, 1.21, 1.2],
    )
  }
  plum(p, [4, 3, 39], 3.65, gold)
  for (const d of sides)
    p.stroke(0x54372a, [
      [d * 18, 54, 6, 1.6],
      [d * 16, 34, 13, 1.77],
      [d * 14, 10, 18, 1.69],
    ])
}
