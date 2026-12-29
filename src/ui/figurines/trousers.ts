import type { Look } from '../appearance'
import { patterns } from '../tailoring'
import { blend } from '../headpieces'
import type { Part } from '../figurePart'
import { axis, fabric, cord, seam, black, ink, faded, coal, white, silver, brass, type V } from './tubes'

export const segment = 43
const thread = 0x986742
const fabrics: Record<string, number> = {
  guide: 0x262639,
  lucky: 0x272339,
  comet: 0x241d25,
  pilot: 0xb4a082,
  ink: 0x4a4543,
  bridge: 0x244049,
  compass: 0x82543e,
  amber: 0x3a2522,
  dealer: 0x572638,
  mint: 0x394d38,
  swallow: 0x51345b,
  lamp: 0x273731,
  clock: 0x403021,
  rime: 0x567291,
  crane: 0x75344d,
  hound: 0x313039,
  dispatch: 0x25352b,
  guard: 0x484532,
  radar: 0x53273d,
  ram: 0x43212e,
  falcon: 0x242845,
  matrix: 0x322141,
  helm: 0x181f33,
  engineer: 0x134242,
  judge: 0x382936,
  fox: 0x401f2a,
  doctor: 0x634376,
  heart: 0x52162c,
  copper: 0x172934,
  outpost: 0x463a2b,
  nova: 0x692e65,
  'skin-ace': 0x262134,
  'skin-radar': 0x151c30,
  'skin-nova': 0x33213d,
  'skin-mint': 0x47422a,
  'skin-clock': 0x2d2431,
  'skin-dealer': 0x38242e,
  'skin-lens': 0x1a2038,
  'skin-engineer': 0x1a3044,
  'skin-crane': 0x17313f,
  'skin-guide': 0x211d37,
  'skin-ink': 0x24202a,
  'skin-fox': 0x2b163f,
  'skin-copper': 0x302123,
  'skin-dispatch': 0x182447,
  'skin-scout': 0x344057,
  violet: 0x231232,
}
function style(look: Look) {
  const { role, variant, light, coat } = look
  const [cut, , metal] = patterns[variant ?? role]
  const heavy = cut === 'shell',
    formal = cut === 'marshal' || cut === 'suit'
  const textile = fabrics[variant ?? role] ?? 0x2b293b
  const hem = blend(textile, white, 0.12)
  const stripe = role === 'swift' || role === 'ace' || role === 'hound' || role === 'guide'
  return { heavy, formal, cut, metal, cloth: textile, hem, stripe, blue: coat, gold: light }
}

export function trousers(p: Part, shin: Part, d: number, look: Look, build: number): V {
  const { cut, heavy, formal, metal, cloth, hem, stripe, gold } = style(look)
  const cargo =
    cut === 'utility' ||
    cut === 'parka' ||
    ['swift', 'vanguard', 'skater', 'bastion', 'guard', 'falcon', 'hound'].includes(look.role)
  const knee: V = [0, -segment, 0]
  const tights = look.role === 'lucky' || look.role === 'comet' || look.role === 'moon'
  const fit = (k: number) => {
    const width = build * (formal ? 0.88 : heavy ? 0.98 : cargo ? 1 : 0.91)
    const w = Math.min(1.11, width) * k
    return { at: (t: number, u = 0, v = 0): V => [w * u, -t, w * v], length: segment }
  }
  const upper = fit(1),
    lower = fit(0.98)
  const { at } = upper,
    L = upper.length
  if (tights) {
    const shade = blend(cloth, black, 0.36)
    fabric(p, upper, [
      [-6, 7, 8, shade],
      [-2, 11.7, 11.7, cloth],
      [6, 12.14, 12.1, cloth],
      [13, 12.12, 12.2, cloth],
      [21, 11.5, 11.8, cloth],
      [31, 9.5, 10, cloth],
      [38, 8.23, 8.44, shade],
      [43, 8.05, 8.63, shade],
      [47, 6.64, 7.83, shade],
    ])
    fabric(shin, lower, [
      [-3, 7, 7, shade],
      [1, 7.97, 8.88, shade],
      [6, 7.85, 8.15, cloth],
      [12, 8.1, 8.72, cloth, -1.46],
      [20, 7.42, 7.43, cloth, -1.14],
      [29, 6.57, 6.38, shade],
      [40, 5.5, 5.72, black],
    ])
    if (look.role === 'lucky')
      for (const j of [24, 27, 30])
        fabric(shin, lower, [
          [j, 8.75, 8.9, look.trim, -0.61],
          [j + 1.64, 8.65, 8.7, j === 27 ? look.coat : white, -0.62],
        ])
    if (look.role === 'moon')
      fabric(shin, lower, [
        [3.1, 8.4, 9, look.light],
        [4, 8.65, 9, look.trim],
        [10, 8.6, 9.4, black],
        [20, 8.46, 8.81, black],
        [28.53, 7.23, 7.47, black],
        [38, 6.8, 7.1, black],
      ])
    if (look.role === 'comet')
      for (const t of [17, 19])
        fabric(p, upper, [
          [t, 12.34, 12.84, black],
          [t + 1.2, 12.15, 12.8, look.coat],
        ])
    p.box(gold, at(6, d * 8, 9), [1.6, 3.2, 1.5], [0, d * 0.53, 0])
    return knee
  }
  p.box(gold, at(2, d * 6.8, 8.4), [2.9, 2.71, 1.5], [0, d * 0.53, 0])
  fabric(p, upper, [
    [-7, 6, 8, black],
    [-3, 8.25, 10, cloth],
    [1, 9.9, 11, cloth, 0, 0.6],
    [5, 10.5, 10.8, cloth, 0, 1],
    [6.1, 10.1, 10.2, hem, 0, 1],
    [7.1, 9.7, 10, black, 0, 0.9],
    [9, 9.86, 10, coal, 0, 0.58],
    [14, 10, 10.3, cloth, 0, 0.75],
    [21, 9.6, 10.2, cloth, 0, 0.7],
    [28, 8.7, 9.5, cloth, 0, 0.55],
    [33, 8.7, 9.2, cloth, 0.1, 1],
    [36, 8.1, 8.8, hem, 0.1, 1.2],
    [37, 7.4, 8.2, black, 0.1, 0.78],
    [39, 7.8, 8.2, cloth, 0.1, 1.2],
    [42, 7.78, 8.2, cloth, 0.1, 1],
    [L, 7.46, 7.5, coal],
    [L + 3, 6.36, 6.8, coal],
    [L + 5, 5, 5, black],
  ])
  // Sewn reflective stripe carried through to the shin.
  const tape = (s: number, u: number, v: number, r: number): [number, number, number, number] => [
    ...at(s, d * u, v),
    r,
  ]
  if (stripe)
    p.stroke(
      white,
      [
        tape(-2, 2.5, 10.72, 1.35),
        tape(6, 2.8, 10.6, 1.52),
        tape(14, 3.9, 9.97, 1.42),
        tape(22, 4.3, 9.6, 1.43),
        tape(30, 4.7, 8.38, 1.39),
        tape(38, 4.5, 7.78, 1.29),
        tape(43, 4.45, 6.63, 1.2),
      ],
      0.52,
      0.14,
      8,
    )
  if (cargo) {
    const pocket = (i: number, j: number, h: number) =>
      at(21 + j, d * (6.4 + 0.67 * i + 0.74 * h), 7.1 - 0.74 * i + 0.67 * h)
    const patch = (t: number, x0: number, x1: number, y0: number, y1: number, z: number) => {
      const vertices = [pocket(x0, y0, z), pocket(x1, y0, z), pocket(x1, y1, z), pocket(x0, y1, z)]
      const k = p.positions.length / 3
      for (const v of vertices) p.point(...v, t)
      if (d > 0) p.faces.push(k, k + 2, k + 1, k, k + 3, k + 2)
      else p.faces.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    // Wrap the patch pocket around the outer thigh, including a raised flap.
    for (const shift of [0, 1, 1.8]) patch(shift === 1.8 ? hem : ink, -6.4, 6.4, -8, 9, shift)
    for (const i of [-1, 1]) {
      cord(p, black, 1.25, [pocket(i * 5.47, -7, 1), pocket(i * 5.47, 8, 1)])
      cord(p, black, 0.76, [pocket(i * 5.47, -8, 2), pocket(i * 5.47, 8, 2)])
      seam(p, thread, [pocket(i * 5.2, -8, 2.8), pocket(i * 5.2, 8, 2.8)])
    }
    cord(p, black, 1.1, [pocket(-5.9, 8, 1), pocket(5.9, 8, 1)])
    patch(black, -6.7, 6.7, -9, -2, 2.9)
    patch(hem, -6.7, 6.7, -9, -3, 3.35)
    const border = [
      pocket(-6.5, -8, 3.4),
      pocket(-6.5, -3, 3.4),
      pocket(0, -2.3, 3.4),
      pocket(6.5, -3, 3.4),
      pocket(6.5, -8, 3.4),
    ]
    cord(p, coal, 0.34, border)
    seam(
      p,
      brass,
      border.map(([x, y, z]) => [x, y + 0.24, z + 0.33]),
    )
    p.finish('metal', () => {
      for (const i of [-1, 1]) p.oval(silver, pocket(i * 4.75, -4.3, 3.45), [0.58, 0.56, 0.6])
    })
  } else if (formal || cut === 'wrap') {
    for (const offset of [-0.73, 0.73]) {
      cord(p, metal, 0.22, [
        at(1, d * 9.87, offset),
        at(14, d * 10.15, offset),
        at(27, d * 9.1, offset),
        at(39, d * 8.36, offset),
      ])
    }
    p.stroke(hem, [tape(6, 0, 10.7, 0.16), tape(19, 0, 10.26, 0.4), tape(36, 0, 8.87, 0.15)], 0.67)
  } else if (d === 1) {
    for (const s of [14, 21])
      fabric(p, upper, [
        [s, 10.92, 11, black],
        [s + 2.73, 10.82, 11, coal],
        [s + 3, 10.73, 10.9, metal],
      ])
    p.box(black, at(18, d * 9.84, 2.43), [4.7, 13, 10], [0, 0, -0.06 * d], 0.19)
    p.box(gold, at(15, d * 11.8, 2.43), [1.2, 1.27, 7])
  }
  for (const i of [-1, 1]) {
    const path = [
      at(6, d * 8.4 * i, -6.2),
      at(16, d * 8.2 * i, -6.6),
      at(27, d * 7.3 * i, -6),
      at(35, d * 6.9 * i, -5.6),
      at(42, d * 6.5 * i, -5),
    ]
    cord(p, black, 0.27, path)
    seam(
      p,
      thread,
      path.map(([x, y, z]) => [x + d * i * 0.25, y, z - 0.2]),
    )
  }
  p.stroke(faded, [tape(33, -6, 5.8, 0.15), tape(35, -3, 8.5, 0.77), tape(37, 2.8, 7.8, 0.14)], 0.42)
  p.stroke(black, [tape(39, -5, 6, 0.13), tape(38, -1, 8.4, 0.66), tape(37, 3.8, 7.4, 0.18)], 0.45)
  const S = lower.length
  fabric(shin, lower, [
    [-3, 6.2, 6.45, coal],
    [0, 7.38, 7.35, cloth],
    [3, 7.28, 7.41, cloth, 0, 0.92],
    [5, 7.8, 7.3, hem, 0, 1],
    [6.48, 6.65, 6.9, black, 0, 0.78],
    [8, 7.2, 7.4, coal, 0, 1.1],
    [14, 7.48, 7.63, cloth, -0.45, 0.62],
    [21, 6.93, 7.33, cloth, -0.7, 0.45],
    [26, 6.5, 6.53, coal, -0.48, 0.7],
    [30, 7.07, 6.84, cloth, 0, 0.91],
    [32, 6.15, 6.3, black, 0, 0.85],
    [33, 6.78, 6.58, cloth, 0, 0.92],
    [36, 5.59, 5.37, black, 0, 0.79],
    [38, 5.47, 5.35, coal],
    [S - 4, 5, 5, black],
  ])
  if (stripe)
    shin.stroke(
      white,
      [
        [...lower.at(0.25, d * 4.42, 6.05), 1.06],
        [...lower.at(5, d * 4.9, 5.9), 1.33],
        [...lower.at(15, d * 4.9, 5.82), 1.27],
        [...lower.at(27, d * 4.5, 4.7), 1.05],
        [...lower.at(34, d * 4, 5.08), 0.72],
      ],
      0.54,
      0.11,
    )
  for (const t of [34.8, 38.3])
    fabric(
      shin,
      lower,
      [
        [t, 6.7, 6.7, ink],
        [t + 1, 6.77, 6.77, black],
        [t + 1.5, 6.7, 6.7, faded],
      ],
      14,
    )

  if (heavy || ['bridge', 'sleeper', 'vanguard', 'rime', 'flame', 'bandage'].includes(look.role)) {
    const shield = (t: number, w: number, h: number, depth: number) =>
      shin.plate(
        t,
        [
          [-w, 3.4, depth - 2],
          [0, 5, depth],
          [w, 3.4, depth - 2],
          [w * 0.89, -h * 0.67, depth - 1],
          [0, -h, depth + 0.23],
          [-w * 0.89, -h * 0.67, depth - 1],
        ],
        2.1,
      )
    shield(black, 7.4, 10, 9.8)
    shield(blend(look.trim, 0x323547, 0.45), 6.72, 9, 10.43)
    shield(look.coat, 5.2, 7.24, 11.01)
    shin.box(gold, [0, -1.3, 11.44], [5.52, 1.39, 0.44])
    fabric(
      shin,
      lower,
      [
        [12, 8.95, 8.54, black],
        [13, 8.72, 8.52, look.trim],
        [15, 8.64, 8.54, black],
      ],
      12,
    )
  }
  if (formal || heavy || cut === 'wrap') {
    const leather = blend(black, look.trim, 0.24)
    fabric(
      shin,
      lower,
      [
        [12, 8.13, 8.51, black],
        [13, 8.42, 8.6, metal],
        [14.2, 8.38, 8.56, metal],
        [15, 8.11, 8.38, black],
        [16.31, 8.14, 8.74, leather],
        [23, 7.78, 8.17, leather],
        [34, 7.11, 7.27, black],
        [37, 6.71, 6.94, coal],
      ],
      16,
    )
    cord(shin, metal, 0.34, [
      [d * 8.15, -14, 1],
      [d * 7.81, -25, 2],
      [d * 6.99, -34, 1.65],
    ])
    shin.box(look.trim, [d * 7.9, -16, 0.9], [2, 6.4, 6.1], [0, 0, d * 0.04], 0.18)
    shin.box(gold, [d * 8.9, -16, 0.9], [0.44, 2.6, 2.8], [0, 0, 0.75])
  }
  if (look.role === 'skater' || look.role === 'comet' || look.role === 'guide') {
    for (const j of [26, 28.5, 30.8])
      fabric(
        shin,
        lower,
        [
          [j, 7.56, 7.87, look.trim],
          [j + 0.74, 7.5, 7.85, gold],
        ],
        16,
      )
  }
  return knee
}

// Angular trail high-tops. Build around the ankle so the sole is flat even
// when the shins pitch in opposite directions.
export function shoe(p: Part, d: number, look: Look) {
  const { formal, heavy, blue, gold, metal } = style(look)
  const rot = d < 0 ? -0.17 : 0.21
  const at = (x: number, y: number, z: number): V => [
    x * Math.cos(rot) + z * Math.sin(rot),
    y,
    z * Math.cos(rot) - x * Math.sin(rot),
  ]
  const n = p.detailed ? 32 : 14
  const rows = [
    [-10, 5.12, 18, -7, ink],
    [-9.54, 5.61, 19, -7.6, black],
    [-8, 5.81, 19.2, -7.66, black],
    [-7.7, 5.78, 19, -7.5, white],
    [-6.2, 5.75, 18.64, -7.65, white],
    [-5.76, 5.65, 18.55, -7.4, coal],
    [-5.5, 5.7, 18.35, -7.21, black],
    [-3.5, 5.71, 17.72, -6.92, coal],
    [-2.8, 5.64, 16.94, -6.78, black],
    [-1.46, 5.59, 13.58, -6.6, black],
    [1, 5.52, 9, -6.48, blue],
    [4, 5.64, 6.47, -6.4, blue],
    [7, 5.73, 6.25, -6.4, black],
    [9.52, 5.94, 6.3, -6.4, coal],
    [10, 5.92, 6.32, -6.5, black],
    [10.52, 5.72, 6, -6.2, ink],
  ]
  for (const [i, [y, w, front, back, col]] of rows.entries()) {
    const start = p.positions.length / 3
    for (let j = 0; j < n; j++) {
      const angle = (j / n) * 2 * Math.PI
      const curve = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.74)
      const u = curve(Math.sin(angle)),
        v = curve(Math.cos(angle))
      const z = (v * (front - back) + front + back) / 2
      p.point(
        ...at(w * u * (1 + 0.09 * v), y + Math.max(0, z - 12) * 0.19, z),
        formal ? (col === blue ? coal : col === white ? metal : col) : col,
      )
      if (i) p.join(start - n, start, j, n)
    }
  }
  const top = p.positions.length / 3 - n
  for (let i = 1; i < n - 1; i++)
    p.faces.push(
      top + i,
      top + i + 1,
      top,
      top - (rows.length - 1) * n,
      top + i + 1 - (rows.length - 1) * n,
      top + i - (rows.length - 1) * n,
    )
  if (!formal)
    for (const sign of [-1, 1]) {
      const side = (y: number, z: number) => at(sign * (z < 0 ? 4.4 : 5.14), y, z)
      cord(p, blue, 1.12, [side(-4.61, -3), side(-3.8, 3), side(-4.1, 10)])
      cord(p, white, 0.63, [side(1, -4.6), side(-3.81, 1), side(-2.8, 7.4)])
      cord(p, gold, 0.42, [side(-1, -4.64), side(-3.46, -1.19)])
    }
  if (formal || heavy) {
    for (const y of [-1, 3, 6])
      p.box(y === 3 ? metal : black, at(0, y, 8 - y * 0.54), [9.4, 1.63, 1.76], [-0.49, rot, 0], 0.14)
  } else
    for (let j = 0; j < 5; j++) {
      const y = 2.82 - j * 0.95,
        z = 7.77 + j * 1.41
      cord(
        p,
        look.role === 'skater' ? gold : silver,
        0.37,
        [at(-3.8, y - 0.65, z - 0.55), at(0, y + 0.28, z), at(3.8, y - 0.55, z - 0.75)],
        0.09,
      )
    }
  p.box(blue, at(0, 7.25, -6.4), [2.5, 8.5, 1.3], [0, rot, 0])
  p.box(gold, at(0, 7.6, -7.2), [2, 3.3, 0.6], [0, rot, 0])
  if (p.detailed)
    for (let j = 0; j < 6; j++) p.box(ink, at(0, -9.88, j * 3.2 - 4.2), [7.92, 0.24, 1.78], [0, rot, 0])
}

// Close the split between the two moving thighs, beneath the jacket hem.
export function hips(p: Part, look: Look, build: number) {
  const { cloth } = style(look)
  fabric(p, axis([0, 8, 0], [0, -8, 0]), [
    [0, 13 * build, 8, cloth],
    [3, 15.6 * build, 10.2, cloth],
    [9, 16.2 * build, 10.68, cloth],
    [13, 11.9 * build, 9.5, cloth],
    [16, 3.9, 5.8, cloth],
  ])
  cord(p, blend(cloth, black, 0.63), 0.22, [
    [0.63, 4, 10.43],
    [0.67, -2.7, 10.67],
    [-1.65, -5.66, 8.9],
  ])
}
