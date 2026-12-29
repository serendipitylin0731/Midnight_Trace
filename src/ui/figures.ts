import { actor } from './figurines/actor'
import { Part } from './figurePart'
import { figurineFace } from './figurineFace'
import { wardrobe, newHead, tool } from './wardrobe'
import * as THREE from 'three'
import { appearance, type Look } from './appearance'
import { roles } from '../game/roles'
import { blend, sculptHair, ponytail, earcups, shades } from './headpieces'
import { hoodShell } from './figurines/hood'
import { festivalHead, festivalProp } from './figurines/lantern'
import { academyProp } from './figurines/academy'
import { skinSeries } from './skinSeries'

type V = [number, number, number]
const ink = 0x070d1b,
  black = 0x151b2d,
  steel = 0x36425a,
  white = 0xf6fcff
const both = [-1, 1]
function hood(p: Part, cat: boolean, look: Look) {
  const { coat, light, variant } = look
  const snow = variant === 'skin-scout'
  hoodShell(p, coat, light, snow, cat)
  for (const d of both) {
    if (cat) {
      p.plate(
        ink,
        [
          [d * 8, 22, 12],
          [d * 22, 38, 4],
          [d * 30, 9, 6],
        ],
        7,
      )
      p.plate(
        coat,
        [
          [d * 10, 22, 13],
          [d * 22, 36, 6],
          [d * 28, 11, 8],
        ],
        5,
      )
      p.plate(
        snow ? 0x135769 : 0x552648,
        [
          [d * 14, 20, 14],
          [d * 22, 32, 8],
          [d * 26, 13, 9],
        ],
        2.1,
      )
      p.plate(
        light,
        [
          [d * 15, 20, 14.2],
          [d * 22, 30, 9],
          [d * 25, 15, 10.3],
        ],
        1.1,
      )
      const band = snow ? 0x374671 : light
      for (const y of [3, 7]) {
        p.stroke(
          band,
          [
            [d * 28, y, 17, 0.26],
            [d * 30, y - 1, 15, 0.8],
            [d * 32, y - 2, 12, 0.28],
          ],
          0.6,
        )
      }
    }
    p.oval(ink, [d * 19, -26, 14], [2, 2, 2])
    p.flow('cloth', -27, -42, () => {
      p.stroke(light, [
        [d * 19, -26, 15, 0.85],
        [d * 18, -30, 17, 0.83],
        [d * 21, -36, 18, 0.59],
      ])
      p.finish('metal', () => p.box(steel, [d * 21, -36, 18], [1.7, 3, 1.7]))
    })
  }
}

function headset(p: Part, d: number, tint: number) {
  earcups(p, d, tint)
}

function helmet(p: Part, guard: boolean, look: Look) {
  const { light, trim, coat } = look
  const shell = guard || look.variant === 'tracker' ? coat : trim
  p.oval(shell, [0, 7, -2], [27, 21, 25], [0, 0, 0], 1.2)
  p.oval(black, [guard ? 0 : 3, 8, 0], [guard ? 21 : 15, 20.7, 24.6])
  p.oval(ink, [0, 6, 1], [26, 9, 25.5])
  // Wrapped shell, vents and the rear safety light remain visible in motion.
  p.plate(
    ink,
    [
      [-15, 12, -25],
      [-11, 17, -25],
      [11, 17, -25],
      [15, 12, -25],
      [9, 4, -25.8],
      [-9, 4, -25.8],
    ],
    1.1,
  )
  p.box(steel, [0, 11, -27.2], [20, 7.2, 2.6], [0.1, 0, 0])
  p.box(ink, [0, 11, -28.6], [18, 5.8, 1.5], [0.1, 0, 0])
  for (const i of [-1, 0, 1])
    p.finish('glow', () => p.box(light, [i * 5.5, 11, -29.6], [4, 2.3, 1], [0.1, 0, 0]))
  for (const d of both) {
    p.stroke(steel, [
      [d * 21, 4, -14, 1.9],
      [d * 16, 7, -22, 2.3],
      [d * 9, 8, -27, 1.3],
    ])
    p.stroke(light, [
      [d * 22, 6, -15, 0.58],
      [d * 15, 10, -22.8, 0.71],
      [d * 11, 10, -26, 0.38],
    ])
    p.stroke(
      guard ? light : coat,
      [
        [d * 11, 15, -22, 1.1],
        [d * 12, 23, -15, 1.8],
        [d * 10, 27, -9, 1.4],
        [d * 10, 29, 1, 1.1],
        [d * 13, 23, 14, 0.42],
      ],
      0.72,
    )
  }
  if (!guard) {
    ponytail(p, 0x221927, 0x594860, light, -1, look.variant === 'tracker' ? 4 : 8, look.role)
  }

  for (const d of both) {
    p.stroke(
      guard ? trim : coat,
      [
        [d * 12, 22, -15, 2],
        [d * 10, 26, -8, 2.2],
        [d * 9, 28, 1, 2.5],
        [d * 11, 24, 12, 2.9],
        [d * 18, 15, 16, 2],
        [d * 24, 10, 13, 1],
      ],
      0.75,
    )
    p.plate(
      guard ? trim : coat,
      [
        [d * 10, 10, 24],
        [d * 19, 16, 19],
        [d * 25, 10, 13],
        [d * 22, 5, 18],
        [d * 17, 10, 21],
      ],
      3,
    )
    headset(p, d, light)
  }
  if (guard) {
    p.oval(black, [0, -5, 1], [24, 21, 22], [0, 0, 0], 1)
    p.plate(
      steel,
      [
        [-5, 19, 21],
        [0, 22, 22],
        [5, 19, 21],
        [3, 6, 27],
        [0, 3, 28],
        [-3, 6, 27],
      ],
      3,
    )
    p.box(light, [0, 10, 26], [2.5, 7, 2], [-0.45, 0, 0])
    for (const d of both) {
      p.plate(
        steel,
        [
          [d * 2, -9, 24],
          [d * 18, -4, 18],
          [d * 23, -7, 14],
          [d * 15, -20, 16],
          [d * 6, -24, 18],
        ],
        4,
      )
      p.plate(
        ink,
        [
          [d * 8, -10, 23],
          [d * 20, -7, 17],
          [d * 13, -14, 21],
          [d * 6, -17, 23],
        ],
        1,
      )
    }
    p.plate(
      ink,
      [
        [-8, -11, 24],
        [0, -7, 26],
        [8, -11, 24],
        [4, -24, 21],
        [-4, -24, 21],
      ],
      4,
    )
    for (const y of [-15, -18, -21]) p.box(steel, [0, y, 25 + (y + 15) * 0.25], [7, 1.3, 1.5])
  } else {
    for (const d of both)
      p.stroke(black, [
        [d * 20, 1, 6, 3],
        [d * 18, -10, 13, 2],
        [d * 9, -21, 17, 1.4],
      ])
    p.plate(
      steel,
      [
        [-9, -18, 18],
        [0, -16, 20],
        [9, -18, 18],
        [6, -23, 15],
        [-6, -23, 15],
      ],
      2,
    )
  }
}

function visor(p: Part, tint: number, trim: number, guard: boolean, raised = false) {
  if (raised) {
    for (const d of both) {
      p.plate(
        ink,
        [
          [0, 16, 26],
          [d * 17, 14, 21],
          [d * 24, 8, 15],
          [d * 20, 5, 20],
          [0, 7, 29],
        ],
        3,
      )
      p.finish('glass', () =>
        p.plate(
          0xb2132a,
          [
            [0, 15, 27],
            [d * 16, 13, 22],
            [d * 22, 8, 17],
            [d * 20, 6, 21],
            [0, 8, 30],
          ],
          2,
        ),
      )
      p.stroke(tint, [
        [0, 8, 30, 0.57],
        [d * 12, 7, 25.5, 0.83],
        [d * 21, 6, 20, 0.43],
      ])
      p.stroke(white, [
        [d * 5, 12, 26.5, 0.27],
        [d * 10, 11, 25.3, 0.82],
        [d * 15, 10, 23.2, 0.24],
      ])
    }
    return
  }
  for (const d of both) {
    p.plate(
      ink,
      [
        [0, 5, 27],
        [d * 24, 6, 17],
        [d * 22, -5, 18],
        [d * 7, -11, 25],
        [0, -7, 27],
      ],
      3,
    )
    p.plate(
      trim,
      [
        [0, guard ? -2 : 3, 27.5],
        [d * 23, 5, 18],
        [d * 21, -4, 19],
        [d * 7, -9, 26],
        [0, -6, 27.5],
      ],
      1,
    )
    p.plate(
      tint,
      [
        [0, guard ? -3 : -1, 28],
        [d * 23, 4, 18.5],
        [d * 20, -2, 20],
        [d * 7, -8, 26.8],
        [0, -6, 28],
      ],
      1,
    )
    p.plate(
      guard ? white : trim,
      [
        [d * 3, -4, 28],
        [d * 18, 1, 22],
        [d * 12, -4.5, 25],
        [d * 5, -6, 28],
      ],
      0.6,
    )
    if (!guard)
      p.stroke(white, [
        [d * 1, 2, 28, 0.5],
        [d * 13, 3, 24, 0.8],
        [d * 20, 4, 20, 0.2],
      ])
  }
}

function glasses(p: Part, role: string, tint: number, trim: number) {
  if (role === 'guide' || role === 'ace') {
    const glass = role === 'guide' ? 0x0f5964 : trim
    return shades(p, role === 'guide' ? 0xcaa670 : 0xcc9763, glass, true)
  }
  if (role === 'radar') {
    p.box(ink, [-1, -0.8, 23], [4, 1.3, 1.1])
    p.stroke(ink, [
      [-16, 1, 20, 1.4],
      [-20, 2, 15, 1.2],
      [-22, 1, 5, 1],
    ])
    p.finish('metal', () => p.box(tint, [-9, -1, 23], [17, 10, 2], [0, -0.32, -0.11]))
    p.finish('glass', () =>
      p.box(blend(trim, ink, 0.48), [-9.5, -1, 24.86], [15.6, 8.2, 1.2], [0, -0.32, -0.11]),
    )
    p.stroke(white, [
      [-14, 1.2, 24.6, 0.28],
      [-10, 1.5, 25.74, 0.68],
      [-6, 1.8, 27, 0.14],
    ])
    return
  }
  p.box(ink, [0, -1, 24], [7, 1.7, 2])
  for (const d of both) {
    const a: V = [0, d * 0.26, 0]
    p.oval(ink, [d * 9, -2, 22], [8.65, 8.5, 2.1], a)
    p.finish('metal', () => p.oval(0x7fcabc, [d * 9, -2, 22.65], [8.1, 8.0, 2.1], a))
    p.finish('glass', () => p.oval(0x20deb7, [d * 9, -2, 23.45], [7.3, 7.24, 2.3], a))
    p.stroke(
      0x129a9b,
      [
        [d * 9 - 3, -6.5, 24.4, 0.18],
        [d * 9 + 0.2, -7.3, 24.6, 0.51],
        [d * 9 + 4, -5.3, 24.3, 0.11],
      ],
      0.62,
    )
    p.stroke(white, [
      [d * 9 - 5, -3, 25.45, 0.26],
      [d * 9 - 2, 1.1, 26, 1.23],
      [d * 9 + 1, 3, 25.25, 0.2],
    ])
    p.oval(white, [d * 9 + 2.1, -3.7, 25.35], [0.81, 0.81, 0.43])
    p.stroke(steel, [
      [d * 17, -0.5, 20.8, 0.92],
      [d * 21, 0, 14, 0.69],
      [d * 22, 0.5, 8, 0.52],
    ])
  }
}

function hair(p: Part, role: string, tint: number, variant?: string) {
  const pale = role === 'ace' || role === 'medic'
  const main = pale
    ? role === 'medic'
      ? 0xc2cbe4
      : 0xe9dfe8
    : role === 'radar' && !variant
      ? 0x411e36
      : black
  const shine = pale
    ? white
    : role === 'radar' && !variant
      ? 0xab476c
      : role === 'hound'
        ? 0x6a50a4
        : 0x435176
  const style =
    role === 'lucky' || role === 'hound'
      ? 'pony'
      : role === 'dispatch'
        ? 'bob'
        : role === 'guide'
          ? 'crop'
          : 'swept'
  sculptHair(p, role, style, main, shine, variant === 'skin-lucky' ? 0xffbc32 : tint, variant)
  if (variant === 'skin-lucky')
    p.flow(
      'cloth',
      19,
      47,
      () => {
        for (const i of both)
          p.stroke(
            0xffbc32,
            [
              [13, 23, -14, 2],
              [24, 32, -17, 2.2],
              [35, 31 + i * 3, -17, 1.8],
              [45, 25 + i * 5, -12, 0.36],
            ],
            0.53,
          )
      },
      'x',
    )
  if (role === 'lucky' || role === 'dispatch') {
    if (role === 'lucky') for (const y of [9, 13]) p.box(0x20e9cc, [15, y, 20], [9, 2, 2], [0, 0.34, 0.46])
    p.stroke(
      role === 'lucky' ? (variant ? 0xd02737 : 0x6535ab) : 0x1c5447,
      [
        [-24, 0, -1, 2],
        [-23, 15, 0, 2],
        [-12, 25, 0, 2],
        [0, 27.8, 0, 2],
        [16, 22, 0, 2],
        [24, 4, 0, 2],
      ],
      2.1,
    )
  }
}

function head(look: Look, detailed: boolean) {
  const { role, light: tint, variant, trim, coat } = look
  const p = new Part(detailed),
    outfit = wardrobe(role),
    skin = outfit?.skin ?? (role === 'guide' ? 0xa3624a : role === 'radar' ? 0xcb8565 : 0xffc6a1)
  const visorHat = role === 'guard' || (role === 'hound' && variant !== 'violet')
  const blink = ['guard', 'fox', 'bastion'].includes(role) ? undefined : figurineFace(p, look, skin, visorHat)
  if (outfit) {
    newHead(p, role, tint, variant === 'skin-copper' ? 0xb26c35 : trim, variant)
  } else if (visorHat) {
    helmet(p, role === 'guard', look)
    visor(p, tint, trim, role === 'guard', variant === 'tracker')
  } else {
    hair(p, role, tint, variant)
    if ((role === 'swift' && variant !== 'sunrise') || role === 'scout') hood(p, role === 'scout', look)
    if (variant === 'sunrise' || variant === 'violet') {
      const y = variant === 'violet' ? 14 : 16
      p.oval(ink, [0, y, -1], [25.5, 4, 24], [0.15, 0, 0.04])
      for (const d of both) {
        p.box(ink, [d * 9, y - 1, 21], [18, 11, 6], [0, 0.31 * d, 0], 0.55)
        p.box(variant === 'violet' ? coat : 0xeb8124, [d * 9, y - 1, 22.4], [15, 8, 6], [0, 0.31 * d, 0])
        p.box(white, [d * 9 - 2, y, 25.45], [2, 7, 1], [0, 0.31 * d, -0.5])
        if (variant === 'violet') headset(p, d, coat)
      }
    }
    if (['guide', 'scout', 'ace', 'radar'].includes(role))
      glasses(p, role, tint, role === 'ace' ? coat : trim)
    if (role === 'dispatch' || role === 'lucky') {
      for (const d of both) headset(p, d, variant ? tint : trim)
      if (role === 'dispatch') {
        p.stroke(
          steel,
          [
            [23, -5, 7, 1.1],
            [20, -12, 16, 1.2],
            [8, -14, 21, 1.2],
          ],
          1,
          0.4,
        )
        p.oval(black, [8, -14, 22], [3, 2, 2])
        p.oval(tint, [7, -14, 23], [2, 1.2, 1])
      }
    }
    if (role === 'radar') {
      p.oval(coat, [0, 18, -1], [29, 11, 24], [0, 0, -0.07], 1.2)
      p.oval(tint, [0, 13, 1], [26, 4, 23])
      p.oval(ink, [0, 10, 13], [26, 2.5, 19], [0.05, 0, 0], 0.9)
      p.plate(
        white,
        [
          [-6, 21, 22],
          [0, 23, 23],
          [6, 21, 22],
          [4, 15, 24],
          [0, 12, 25],
          [-4, 15, 24],
        ],
        2,
      )
      p.box(tint, [0, 18, 25], [5, 5, 1], [0, 0, 0.78])
    }
  }
  if (variant && skinSeries(variant) === 'lantern') festivalHead(p, variant)
  return { shape: p, blink }
}

// Draw a pass in its own plane, with a raised train pictogram, foil edge
// and the near thumb wrapped across one corner. All details follow the hand.
function pass(p: Part, letter: boolean) {
  const z = 15.5,
    paper = letter ? 0xfff1fb : 0xffbe35,
    trim = letter ? 0x8652a2 : 0x6d3717
  const pose: V = [0.17, 0.32, -0.32]
  const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose))
  const at = (x: number, y: number, h: number): V => {
    const point = new THREE.Vector3(x, y, h).applyQuaternion(spin)
    return [point.x - 4, point.y - 14, point.z + z]
  }
  p.box(trim, at(0, 0, 0), [12.3, 9.6, 1.3], pose, 0.23)
  p.finish('satin', () => p.box(paper, at(0, 0, 0.61), [11.8, 9, 0.7], pose))
  if (letter) {
    for (const d of both)
      p.stroke(trim, [
        [...at(5.7 * d, 4, 1.22), 0.36],
        [...at(0, -0.25, 1.25), 0.4],
      ])
    p.oval(0xc8325a, at(0, 0.15, 1.5), [1.72, 1.72, 0.45], pose)
  } else {
    p.box(trim, at(-1.15, 0.22, 1.1), [5.6, 5.5, 0.5], pose)
    p.box(paper, at(-1.15, 0.8, 1.42), [4.4, 2.6, 0.4], pose)
    p.box(trim, at(-1.1, 0.8, 1.7), [0.5, 3, 0.31], pose)
    for (const d of both) p.oval(white, at(-1.15 + d * 1.7, -1.52, 1.43), [0.43, 0.43, 0.26])
    p.box(trim, at(3.36, 0, 1.15), [0.47, 8.75, 0.36], pose)
    p.finish('metal', () => p.box(0xffefa3, at(4.64, 0, 1.15), [1, 8.8, 0.38], pose))
  }
  p.oval(steel, at(2, -3.8, 1.8), [2.37, 1.5, 1.27], pose, 0.23)
}

function baton(p: Part) {
  // A short lanyard hangs from the pommel. A dark collar separates the
  // light tube from the grip so it is still legible on a bright map.
  p.stroke(
    ink,
    [
      [2, -24, 13, 2.21],
      [5, -11, 15, 2.36],
    ],
    1,
    0.32,
    10,
  )
  p.stroke(
    0xee5e0c,
    [
      [5, -11, 15, 2.52],
      [16, 9, 19, 2.52],
    ],
    1,
    0.26,
    12,
  )
  p.finish('glow', () =>
    p.stroke(
      0xffb42f,
      [
        [5.1, -10.1, 15.4, 2.38],
        [15.6, 8.6, 19.4, 2.38],
      ],
      1,
      0,
      12,
    ),
  )
  p.stroke(0xfff1ab, [
    [5.1, -10.3, 17.4, 0.56],
    [15.28, 8.06, 21.68, 0.51],
  ])
  p.finish('metal', () => {
    p.stroke(
      0x563339,
      [
        [4.5, -12, 14.85, 2.96],
        [5.35, -10.4, 15.2, 3.17],
      ],
      1,
      0,
      12,
    )
    p.stroke(
      0x84302b,
      [
        [15.5, 8.3, 18.8, 2.86],
        [16.4, 10, 19.22, 2.58],
      ],
      1,
      0,
      12,
    )
    p.stroke(steel, [
      [1.94, -24.75, 12.8, 2.67],
      [2.3, -23.2, 13.14, 2.74],
    ])
  })
  p.stroke(black, [
    [2, -24, 13, 0.74],
    [4, -30, 14, 0.6],
    [2, -32, 13, 0.63],
    [0.15, -30, 13, 0.6],
    [2, -24, 13, 0.58],
  ])
  for (let i = 0; i < 3; i++)
    p.oval(
      0x3c4453,
      [4 - i * 0.5, -15.25 - i * 2.25, 16.1 - i * 0.27],
      [2.5, 1.16, 1.26],
      [0, 0, -0.26],
      0.12,
    )
}

function gear(p: Part, look: Look, d: number) {
  const { role, trim, light: tint } = look
  if (look.variant && skinSeries(look.variant) === 'lantern') return festivalProp(p, look.variant, d)
  if (look.variant && skinSeries(look.variant) === 'academy') return academyProp(p, look.variant, d)
  if (role === 'vanguard' && d === 1) baton(p)
  else if (role !== 'vanguard') tool(p, role, tint, trim, d, look.variant)
  if (d === -1 && (role === 'swift' || role === 'swallow')) pass(p, role === 'swallow')
}

export function createFigure(role: string, skin?: string, view: 'board' | 'showcase' = 'showcase') {
  if (!Object.hasOwn(roles, role)) role = 'swift'
  const look = appearance(role, skin)
  const detailed = view === 'showcase'
  return actor(look, detailed, head, gear)
}
