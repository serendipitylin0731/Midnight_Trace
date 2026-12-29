import type { Look } from '../appearance'
import { patterns } from '../tailoring'
import { blend } from '../headpieces'
import { reach } from './pose'
import type { Part } from '../figurePart'
import {
  axis,
  fabric,
  cord,
  seam,
  ink,
  black,
  coal,
  faded,
  white,
  silver,
  brass,
  gold,
  type V,
} from './tubes'
const leather = 0x24212e
const armColour: Record<string, number> = {
  bridge: 0xc95420,
  clock: 0xe8dace,
  vanguard: 0xf9ae18,
  comet: 0xb93418,
  lamp: 0xc78a24,
  amber: 0xe18a23,
  pilot: 0xd2be9e,
  dealer: 0xe3c798,
  mint: 0x277539,
  bandage: 0xe1dac1,
  fox: 0xffdfa6,
  hound: 0xeee6e0,
  dispatch: 0xdec5a9,
  copper: 0x233339,
  engineer: 0x915831,
  falcon: 0x8794af,
  'skin-radar': 0xe5ddb9,
  'skin-nova': 0x282147,
  'skin-mint': 0xb74920,
  'skin-clock': 0xffebca,
  'skin-dealer': 0x77213a,
  'skin-lens': 0x22203c,
  'skin-engineer': 0xffe8da,
  'skin-crane': 0xffe1bb,
  'skin-guide': 0xffb523,
  'skin-ink': 0x086954,
  'skin-fox': 0x733398,
  'skin-copper': 0x281725,
  'skin-dispatch': 0xffebcd,
  'skin-scout': 0xecf3f6,
  sonar: 0x293953,
}

const propScale: Record<string, number> = {
  skater: 1.48,
  bastion: 1.75,
  lynx: 1.11,
  infra: 1.08,
  ram: 1.06,
  lens: 1.18,
  heart: 1.31,
  fox: 1.24,
  medic: 1.17,
  engineer: 1.26,
  guard: 1.16,
  ace: 1.24,
  flame: 1.27,
  judge: 1.21,
  'skin-ace': 1.3,
  vanguard: 1.21,
  matrix: 1.15,
  guide: 1.27,
  compass: 1.25,
  dispatch: 1.3,
}
type Equipment = (p: Part, look: Look, d: number) => void
export function sleeve(
  p: Part,
  forearm: Part,
  glovePart: Part,
  floating: Part | undefined,
  d: number,
  look: Look,
  build: number,
  skin: number,
  facing: number,
  gear: Equipment,
) {
  const { role, variant, trim, coat, light } = look
  const [cut, , metal] = patterns[variant ?? role]
  const jacket = role === 'swift' && !variant
  const formal = cut === 'marshal' || cut === 'suit',
    plate = cut === 'shell'
  const bare =
    ([
      'comet',
      'vanguard',
      'bridge',
      'lamp',
      'flame',
      'bandage',
      'engineer',
      'guide',
      'skater',
      'mint',
    ].includes(role) &&
      variant !== 'skin-mint') ||
    variant === 'tracker' ||
    variant === 'skin-copper'
  const blue = armColour[variant ?? role] ?? coat
  const navy = blend(blue, black, 0.49),
    bright = blend(blue, white, 0.16)
  const card = d < 0
  const { elbow, wrist, grip } = jacket
    ? ({
        elbow: card ? [-16, -21, 12] : [19, -20, -2],
        wrist: card ? [12, 5, 20] : [-16, -5, 18],
        grip: card ? [17, 6, 26] : [-22, -7, 22],
      } as { elbow: V; wrist: V; grip: V })
    : reach(look, d)
  const fit = (to: V) => {
    const { at, length } = axis([0, 0, 0], to)
    const width = build * (formal ? 0.86 : cut === 'wrap' ? 0.94 : 1)
    return { at: (t: number, x = 0, z = 0) => at(t, x * width, z * width), length }
  }
  const upper = fit(elbow),
    lower = fit(wrist)
  const { at, length: L } = upper
  fabric(p, upper, [
    [-6, 3, 4, navy],
    [-4, 6.7, 6.57, blue],
    [-2, 8, 8, blue, 0, 0.38],
    [0.7, 8.8, 8.3, blue, 0, 0.8],
    [3, 9.05, 8.5, bright, 0, 0.8],
    [4.2, 8.75, 8.84, navy, 0, 0.75],
    [6, 9, 8.8, blue, 0, 0.66],
    [11, 8.85, 8.2, blue, 0, 0.68],
    [15, 8.8, 8.47, blue, 0, 0.92],
    [16.4, 8, 8, navy, 0, 0.92],
    [18, 9.2, 8.48, blue, 0, 1.35],
    [20, 8.72, 8.6, blue, 0, 1.1],
    [21, 8.48, 7, navy, 0, 0.79],
    [23, 8.9, 8.54, blue, 0, 1.31],
    [25, 8.65, 8.46, blue, -0.38, 0.89],
    [L - 1.5, 8, 8.52, navy, -0.64, 0.55],
    [L + 1, 7.3, 7.45, navy, -0.7, 0.4],
    [L + 4, 5.53, 5.9, blue, -1, 0.68],
    [L + 6, 3, 3.15, navy, -0.85],
  ])
  const side = (s: number, f: number, h: number) => at(s, d * f, h)
  const shoulder = [
    side(-3, 4.4, 4.8),
    side(0.1, 6.4, 6.6),
    side(2, 6.78, 6.9),
    side(6, 7.05, 6.26),
    side(10, 7.12, 5.89),
    side(12, 7.2, 5.7),
  ]
  cord(p, navy, 0.39, shoulder)
  seam(
    p,
    silver,
    shoulder.map(([x, y, z]) => [x, y + 0.1, z + 0.49]),
  )
  for (const [i, dy] of [0, 1].entries()) {
    p.stroke(
      i ? bright : navy,
      [
        [...side(15 + dy, 9, 0), 0.14],
        [...side(17 + dy, 7, 5.7), 0.75],
        [...side(17.9 + dy, 1.8, 8.7), 0.62],
        [...side(16 + dy, -3, 7.8), 0.13],
      ],
      0.53,
    )
  }
  // Webbing, metal slide and the raised double arrow woven into a separate patch.
  fabric(p, upper, [
    [12.65, 9.42, 8.99, ink],
    [13, 9.51, 9.25, leather],
    [15.38, 9.41, 9.24, leather],
    [15.75, 9.38, 9.14, ink],
  ])
  const rim = [
    side(12.67, 3.4, 8.88),
    side(12.67, 6.5, 6.92),
    side(15.72, 6.5, 6.96),
    side(15.72, 3.4, 8.93),
    side(12.67, 3.4, 8.88),
  ]
  p.finish('metal', () => cord(p, silver, 0.33, rim))
  cord(p, black, 0.48, [side(14.33, 3.4, 8.91), side(14.3, 6.55, 7.18)])
  const patch = (x: number, y: number, h = 0) => side(7.21 + y, 3 + x * 0.94 + h * 0.34, 8.93 - x * 0.34 + h)
  const border = [patch(-4.1, -4), patch(4.1, -4), patch(4.1, 4), patch(-4.1, 4), patch(-4.1, -4)]
  p.plate(leather, border.slice(0, 4), 1)
  cord(p, ink, 0.31, border)
  seam(
    p,
    brass,
    border.map(([x, y, z]) => [x, y, z + 0.33]),
    0.085,
  )
  if (d * facing < 0 && look.side === 'runner') {
    for (const x of [-2.5, 0.49]) {
      p.plate(
        0x4fffd7,
        [
          patch(x, -2.65, 0.26),
          patch(x + 2.69, 0, 0.29),
          patch(x, 2.65, 0.25),
          patch(x, 1.12, 0.25),
          patch(x + 1.14, 0, 0.27),
          patch(x, -1.12, 0.25),
        ],
        0.28,
      )
    }
  } else if (d * facing < 0) {
    const ring: [number, number, number, number][] = []
    for (let i = 0; i <= 22; i++)
      ring.push([
        ...patch(2.73 * Math.cos((i * Math.PI) / 11), 2.73 * Math.sin((i * Math.PI) / 11), 0.51),
        0.56,
      ])
    p.stroke(0xff435c, ring)
    p.oval(0xff435c, patch(0, 0, 0.64), [1, 1, 1])
  } else {
    p.plate(navy, [patch(-3, -3, 0.23), patch(3, -3, 0.23), patch(3, 3, 0.23), patch(-3, 3, 0.23)], 0.26)
    seam(p, silver, [patch(-3, 2.5, 0.5), patch(3, 2.5, 0.5)])
  }

  if (plate) {
    fabric(
      p,
      upper,
      [
        [-7, 5.15, 6.2, trim],
        [-4.5, 9.7, 9.9, blue],
        [-2.1, 10.4, 10.6, navy],
        [0.7, 10.51, 10.51, blue],
        [1, 10.55, 10.55, metal],
        [2, 10.57, 10.57, black],
      ],
      10,
    )
    for (const t of [5, 9, 13])
      cord(p, trim, 1.25, [side(t - 3, 9.57, 2.6), side(t, 10, 0.4), side(t - 1, 9.55, -4)])
  } else if (formal) {
    p.finish('metal', () => {
      fabric(
        p,
        upper,
        [
          [-4.61, 7.3, 7.5, metal],
          [-3.67, 8.57, 8.91, metal],
          [-1.4, 9.23, 9.4, metal],
          [0, 9.47, 9.64, trim],
        ],
        16,
      )
      for (let i = -4; i < 5; i++) {
        const h = Math.sqrt(1 - (i / 6) ** 2)
        cord(p, metal, 0.72, [
          side(-1, 9 * h, i * 1.58),
          side(1, 10.1 * h, i * 1.58),
          side(5.4 + h * 2.1, 10.32 * h, i * 1.58),
        ])
      }
    })
  } else if (cut === 'rider' || cut === 'utility' || cut === 'parka') {
    for (const j of [-2, 2])
      cord(p, role === 'ace' ? 0x37334c : trim, 1.03, [
        side(-4, 6.6, j),
        side(1, 9, j),
        side(8, 9.21, j),
        side(13.1, 9.31, j),
      ])
  }
  const t = jacket ? (card ? 13 : 7) : bare ? 7 : 15

  fabric(forearm, lower, [
    [-4, 4.65, 5.78, navy],
    [0, 7.58, 7.53, blue, 0, 0.6],
    [2, 8.4, 8.34, blue, 0, 0.93],
    [t * 0.51, 8.9, 8.27, navy, 0.3, 0.74],
    [t * 0.6, 8.7, 8.77, bright, -0.42, 1],
    [t * 0.83, 8, 8.23, blue, 0, 0.45],
    [t, 7.25, 7.4, blue],
    [t + 0.4, 7.2, 7.31, navy],
    [t + 0.51, 5.63, 5.6, ink],
    [t + 1, 5.61, 5.78, black],
    [t + 3.85, 5.13, 5.23, coal],
    [t + 4.23, 4.93, 5.2, ink],
  ])
  for (const u of [0.7, 3.43])
    fabric(forearm, lower, [
      [t + u, 5.4, 5.51, black],
      [t + u + 0.51, 5.51, 5.68, black],
    ])
  if (!jacket && !bare) {
    const h = cut === 'wrap' ? 9 : 5.82
    fabric(forearm, lower, [
      [8, 8.47, 8.34, navy],
      [12, 8.11, 8.48, blue, 0, 0.7],
      [17, h + 0.9, h + 0.8, blue],
      [19.7, h, h, trim],
      [20, h, h, metal],
      [21, h + 0.22, h + 0.22, metal],
      [21.2, h, h, black],
    ])
    for (const j of [16.1, 18.1])
      fabric(forearm, lower, [
        [j, h + 1, h + 1, formal ? metal : trim],
        [j + 0.84, h + 0.98, h + 0.98, formal ? metal : light],
      ])
    if (plate) forearm.box(trim, lower.at(12, 0, 7.33), [7, 7, 6], [0, 0, 0.34], 0.23)
  }
  const w = lower.length
  fabric(forearm, lower, [
    [t + 3.5, 4.81, 4.36, 0xc47867],
    [t + 5.71, 4.54, 4.12, skin],
    [w - 2, 3.45, 3.32, skin],
    [w, 3.35, 3.48, 0xd58b77],
  ])
  fabric(forearm, lower, [
    [w - 4, 3.96, 3.84, black],
    [w - 3.51, 4.15, 4.12, coal],
    [w - 0.4, 4.06, 4.16, black],
    [w + 1.4, 4.14, 4.28, leather],
  ])
  for (const u of [-3.5, -0.62])
    fabric(
      forearm,
      lower,
      [
        [w + u, 4.21, 4.24, brass],
        [w + u + 0.16, 4.21, 4.24, brass],
      ],
      14,
    )

  const whiteGlove = ['helm', 'doctor', 'rime', 'kite', 'nova', 'heart'].includes(role)
  const palm = whiteGlove ? 0xcccad9 : cut === 'wrap' ? 0x513339 : leather
  const finger = whiteGlove ? white : plate || cut === 'parka' ? faded : skin
  const size = build * 0.92
  const center: V = jacket ? grip : [grip[0] - 1.52 * d, grip[1], grip[2]]
  const id = variant ?? role
  const salute =
    (['helm', 'skin-radar', 'bridge', 'outpost', 'infra', 'skin-scout', 'skin-lucky'].includes(id) &&
      d < 0) ||
    (['tracker', 'skin-dispatch'].includes(id) && d > 0)
  const carrying = id === 'skin-engineer'
  const open =
    carrying || (d > 0 && ['pilot', 'crane', 'dealer', 'fox', 'mint', 'nova', 'skin-crane'].includes(id))
  const gesture = salute || open
  cord(forearm, palm, 3.46 * build, [wrist, grip])
  if (gesture) {
    const hand = (u: number, v: number, h: number): V => [
      grip[0] + (salute ? -d * u : carrying ? -d * 0.55 * u : 0.76 * u),
      grip[1] + (salute ? 0.56 * u + v : 0.31 * u + h),
      grip[2] + (salute ? h : v + u * 0.59),
    ]
    glovePart.oval(
      palm,
      grip,
      salute ? [4.85, 3.86, 1.98] : [4.4, 2.16, 4.07],
      [0, 0, salute ? -d * 0.43 : 0.28],
      0.14,
    )
    const fingers = whiteGlove ? white : id === 'bridge' ? skin : palm
    for (let j = 0; j < 4; j++) {
      const v = -2.71 + 1.73 * j
      const l = [8.08, 9.13, 9.47, 8.34][j]
      const tip = hand(l, v * (salute ? 1 : 1.34), salute ? -0.65 : 2.44)
      cord(
        glovePart,
        fingers,
        0.87,
        [hand(1, v, 0), hand(4.92, v, 0.25), hand(6.6, v * 1.14, salute ? 0.05 : 0.84), tip],
        0.07,
      )
      glovePart.oval(fingers, tip, [0.8, 0.78, 0.84])
      if (glovePart.detailed) {
        const middle = hand(4.86, v, salute ? 0.25 : 0.84)
        glovePart.oval(blend(fingers, white, 0.08), middle, [0.91, 0.89, 0.92])
        cord(glovePart, blend(fingers, ink, 0.32), 0.084, [
          hand(5.22, v - 0.57, salute ? 0.83 : 1.41),
          hand(5.14, v, salute ? 1.03 : 1.73),
          hand(5.19, v + 0.54, salute ? 0.82 : 1.42),
        ])
      }
    }
    cord(glovePart, palm, 1.12, [hand(-1, -2.2, 0.2), hand(1, -3.84, 1.21), hand(3.33, -3.75, 1.48)], 0.065)
  }

  if (role !== 'ram' && !gesture) {
    const start = glovePart.positions.length
    glove(glovePart, center, d, jacket && card, finger, palm, id === 'skin-nova' && d < 0)
    if (!jacket)
      for (let i = start; i < glovePart.positions.length; i++)
        glovePart.positions[i] = center[i % 3] + (glovePart.positions[i] - center[i % 3]) * size
  }
  if (jacket) return { elbow, grip }
  const equipment = floating ?? glovePart
  const start = equipment.positions.length
  gear(equipment, look, d)
  const scale = propScale[id] ?? 0.92
  for (let i = start; i < equipment.positions.length; i += 3) {
    const v = equipment.positions
    v[i] = grip[0] + (v[i] - d * 3.5) * scale
    v[i + 1] = grip[1] + (v[i + 1] + 17) * scale + (open ? (role === 'pilot' ? 12 : 6) : 0)
    v[i + 2] = grip[2] + (v[i + 2] - 9.41) * scale
  }
  if (id === 'ink' && d > 0) {
    const roll = (x: number, y: number, z: number): V => [grip[0] + x, grip[1] + y, grip[2] + z]
    const paper = [
      roll(-35, 1, 1),
      roll(-20, -2, 1),
      roll(-1, 2, 1),
      roll(-2, -6, 9),
      roll(-22, -10, 10),
      roll(-35, -7, 10),
    ]
    glovePart.plate(0xffedc9, paper, 0.9)
    cord(glovePart, brass, 0.49, [paper[0], paper[1], paper[2]])
    cord(glovePart, 0xbda474, 1.95, [roll(-35, 3, -1), roll(-35, -8, 10)], 0.18)
    cord(glovePart, 0x554b38, 1.07, [roll(-1, 2, 2), roll(-1, -6, 10)], 0.16)
  }
  if (id === 'guide' && d > 0) {
    cord(
      glovePart,
      skin,
      1.04,
      [grip, [grip[0] + 2, grip[1] + 3, grip[2] + 3], [grip[0] + 7, grip[1] + 7, grip[2] + 8]],
      0.12,
    )
  }

  return { elbow, grip }
}

function glove(
  p: Part,
  center: V,
  d: number,
  card: boolean,
  skin: number,
  leather: number,
  pointing: boolean,
) {
  const [x, y, z] = center
  const at = (i: number, j: number, h: number): V => [x + i, y + j, z + h]
  const path = (color: number, r: number, points: V[], outline = 0.09) =>
    cord(
      p,
      color,
      r,
      points.map(([a, b, c]) => at(d * a, b, c)),
      outline,
    )
  p.oval(black, at(d * 1.82, -0.51, -0.24), [5.73, 4.19, 3.76], [0, -d * 0.24, d * 0.37], 0.12)
  p.oval(leather, at(d * 2.45, -0.7, 0.87), [4.71, 4.13, 3.31], [0.07, -d * 0.19, d * 0.44], 0.15)
  if (p.detailed) {
    const welt = blend(leather, white, 0.24)
    // Reinforced back of the glove, stitched edge and individual knuckle pads.
    for (const j of [-1, 1]) {
      path(
        welt,
        0.093,
        [
          [3.94, j * 2.64, -1.44],
          [5.58, j * 2.24, -0.89],
          [6.6, j * 1.24, 0.48],
          [6.31, j * 0.82, 1.95],
        ],
        0,
      )
    }
    for (let j = 0; j < 3; j++) {
      p.oval(coal, at(d * 5.88, 1.82 - j * 1.83, 1.89), [1.16, 0.79, 0.84], [0, d * 0.29, d * 0.24], 0.05)
      p.oval(welt, at(d * 6.18, 2 - j * 1.83, 2.34), [0.71, 0.16, 0.38], [0, d * 0.29, d * 0.24])
    }
  }
  if (card) ticket(p, at)
  // Thumb on the far side of the raised fare card, the exposed finger tips
  // curl across the near edge. The other hand hooks around the bag strap.
  path(leather, 1.62, [
    [1.94, -1, -1],
    [-1.21, -0.5, -2.51],
    [-2.6, 1, -2.71],
  ])
  path(skin, 1.36, [
    [-2.52, 0.87, -2.7],
    [-3.52, 2.69, -2.41],
    [-3, 3.4, -0.72],
  ])
  for (let i = 0; i < 4; i++) {
    const r = 1.05 - i * 0.052,
      dy = 3.27 - i * 1.93,
      h = 3.7 - 0.36 * Math.abs(i - 1.46)
    if (pointing && i === 0) {
      path(leather, 1.36, [
        [3.77, 2, 1.1],
        [2.77, 6, 1.53],
        [2.43, 10, 1.62],
        [2.61, 12.1, 1.55],
      ])
      p.oval(leather, at(2.61 * d, 12.1, 1.55), [1.29, 1.3, 1.26])
      continue
    }
    const end = i === 3 ? -0.41 : -1.35
    path(leather, r, [
      [4.98, dy - 1.1, 1.59],
      [3.41, dy, h - 0.32],
      [0.91, dy + 0.44, h + 0.44],
    ])
    path(coal, r * 0.98, [
      [1.4, dy + 0.4, h + 0.36],
      [0.5, dy + 0.45, h + 0.42],
    ])
    path(skin, r * 0.92, [
      [0.53, dy + 0.4, h + 0.42],
      [end, dy + 0.48, h + 0.14],
      [end - 0.88, dy - 0.31, h - 0.64],
    ])
    p.oval(skin, at(d * (end - 0.85), dy - 0.31, h - 0.65), [r * 0.93, r * 0.92, r * 0.87])
    if (p.detailed) {
      p.oval(
        blend(skin, white, 0.26),
        at(d * (end - 0.4), dy + 0.02, h + 0.45),
        [0.49, 0.53, 0.25],
        [0, -d * 0.58, 0],
      )
      path(
        brass,
        0.071,
        [
          [1.01, dy - 0.68, h + 0.52],
          [1.02, dy + 0.2, h + 1.48],
          [1, dy + 1.18, h + 0.54],
        ],
        0,
      )
    }
  }
}

function ticket(p: Part, at: (i: number, j: number, k: number) => V) {
  // A stamped gold ticket tilted up out of the courier's gloved hand.
  const pos = (i: number, j: number, z = 0) =>
    at(4.47 + i * 0.754 - j * 0.657, 3.46 + i * 0.657 + j * 0.754, 0.66 + z)
  const rect = (w: number, h: number, z: number) => [
    pos(-w, -h, z),
    pos(w, -h, z),
    pos(w, h, z),
    pos(-w, h, z),
  ]
  p.finish('metal', () => {
    p.plate(0xf8ac1d, rect(6.7, 3.65, 0.14), 0.41)
    for (const z of [0.27, -0.38]) {
      const border = rect(6.27, 3.21, z)
      cord(p, 0x924114, 0.095, [...border, border[0]])
      const points = [
        [0.1, 0.1],
        [2.46, 2.67],
        [5.15, -0.14],
        [2.7, -2.78],
        [0.1, 0.1],
      ]
      cord(
        p,
        0xffef9f,
        0.23,
        points.map(([x, y]) => pos(x, y, z)),
      )
      cord(
        p,
        0x8f5015,
        0.115,
        points.map(([x, y]) => pos(x + 0.22, y, z + 0.08)),
      )
      const icon = [
        [4.24, 2.29],
        [2.25, 0.36],
        [3.03, 0.36],
        [0.63, -1.98],
        [2.64, -0.32],
        [1.89, -0.32],
        [4.24, 2.29],
      ]
      cord(
        p,
        0x64341a,
        0.128,
        icon.map(([x, y]) => pos(x, y, z)),
      )
      for (let i = 0; i < 7; i++)
        cord(p, 0x914616, 0.055, [pos(-5.7 + i * 0.41, 1.76, z), pos(-5.7 + i * 0.41, 2.75, z)])
    }
  })
}
