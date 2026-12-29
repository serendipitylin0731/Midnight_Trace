import { blend as mix } from './headpieces'
import type { Part } from './figures'
import type { Look } from './appearance'
import type { BufferAttribute } from 'three'

type Slice = [y: number, width: number, depth: number, center: number]
type Depth = (x: number, y: number) => number
type Sample = [x: number, y: number, z: number, color: number]
const ink = 0x150f24,
  ivory = 0xfff8ee
const both = [-1, 1]

// Eyes, lids, and smiles are curved inlays. Follow the sculpt's latitude rings
// so their edges stay flush when the player rotates the figure in the dossier.
function patch(p: Part, columns: number, rows: number, sample: (u: number, v: number) => Sample, side = 1) {
  if (!p.detailed) {
    columns = Math.max(4, Math.round(columns / 3) * 2)
    rows = Math.min(rows, 4)
  }
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const [x, y, z, color] = sample((2 * i) / columns - 1, j / rows)
      const a = p.positions.length / 3
      p.point(side * x, y, z, color)
      if (!i || !j) continue
      const b = a - columns - 1
      if (side > 0) p.faces.push(b - 1, b, a, b - 1, a, a - 1)
      else p.faces.push(b - 1, a, b, b - 1, a - 1, a)
    }
  }
}

function sculpt(p: Part, role: string, skin: number): Depth {
  const strong = ['ram', 'bridge', 'matrix', 'sonar', 'copper', 'dealer', 'guard'].includes(role)
  const jaw = strong ? 1.8 : 0
  const rings: Slice[] = [
    [-22, 0.1, 0.1, 8],
    [-21.3, 5 + jaw, 6, 7.6],
    [-19.6, 10 + jaw, 10.4, 6],
    [-16.4, 14.9 + jaw, 13.8, 4.7],
    [-13, 18 + jaw * 0.65, 16.4, 3.8],
    [-10.6, 19.4, 17.5, 3.4],
    [-9.3, 20, 18, 3.2],
    [-8.4, 20.26, 18.2, 3.2],
    [-6, 20.8, 18.7, 3],
    [-2, 21, 19, 3],
    [2, 21.2, 18.8, 3],
    [6, 21.1, 18, 2.8],
    [10, 19.4, 16.2, 2.4],
    [14, 15.5, 13.5, 2],
    [17.2, 10.2, 9, 2],
    [19, 5.3, 4.7, 2],
    [19.7, 0.1, 0.1, 2],
  ]
  const ringsAround = p.detailed ? 36 : 22
  // Use two closer meridians at the centre for a continuous nose bridge.
  const angles = Array.from({ length: ringsAround }, (_, i) => (i * 2 * Math.PI) / ringsAround)
  angles.splice(1, 0, 0.078)
  angles.push(2 * Math.PI - 0.078)
  const around = angles.length
  const shade = mix(skin, 0x82283b, 0.26)
  const blush = mix(skin, 0xe25043, strong ? 0.18 : 0.34)
  for (const edge of [0, 0.61]) {
    for (const [row, [y, w, depth, center]] of rings.entries()) {
      const index = p.positions.length / 3
      for (let i = 0; i < around; i++) {
        const angle = angles[i]
        const cos = Math.cos(angle),
          x = (w + edge) * Math.sin(angle)
        const rosiness = Math.max(0, 1 - Math.hypot((Math.abs(x) - 12) / 7, (y + 8) / 5))
        const base = cos > 0 && rosiness ? mix(skin, blush, rosiness) : skin
        const shadow = Math.min(1, Math.max(0, 0.45 - cos, (-14 - y) / 7))
        const nose = i !== 0 ? 0 : y === -8.4 ? 1.27 : y === -6 ? 0.42 : y === -9.3 ? 0.27 : 0
        const color = i === 0 && y === -9.3 ? blush : mix(base, shade, shadow)
        p.point(x, y + edge * Math.sign(y + 2), center + (depth + edge) * cos + nose, edge ? 0x070d1b : color)
        if (row) p.join(index - around, index, i, around, !!edge)
      }
      if (row === 0 || row === rings.length - 1) {
        for (let i = 1; i < around - 1; i++) {
          if ((row === 0) !== !!edge) p.faces.push(index, index + i + 1, index + i)
          else p.faces.push(index, index + i, index + i + 1)
        }
      }
    }
  }
  return (x, y) => {
    let row = 1
    while (row < rings.length - 1 && rings[row][0] < y) row++
    const [ay, aw, ad, ac] = rings[row - 1]
    const [by, bw, bd, bc] = rings[row]
    const t = (y - ay) / (by - ay)
    const u = x / (aw + t * (bw - aw))
    return ac + t * (bc - ac) + (ad + t * (bd - ad)) * Math.sqrt(Math.max(0, 1 - u * u))
  }
}

const eyes: Record<string, number> = {
  swift: 0x12dfe9,
  lucky: 0x18efd6,
  medic: 0x7eeace,
  hound: 0xfa3955,
  dispatch: 0x56bd9a,
  comet: 0xff902c,
  skater: 0xffae27,
  amber: 0xfca64a,
  bandage: 0x94da29,
  lens: 0xff875b,
  clock: 0x20cfb7,
  crane: 0xde6cb4,
  ink: 0x46c2ad,
  helm: 0xf87750,
  heart: 0xff4870,
  radar: 0xff865a,
  lynx: 0xf83748,
  vanguard: 0xff3849,
  nova: 0xed72c6,
  judge: 0xd64e61,
  engineer: 0xff645e,
  mint: 0x1dd69e,
  flame: 0xffb041,
  ram: 0xff661c,
  kite: 0x53b9df,
}
const expressive = ['lucky', 'skater', 'mint', 'nova', 'crane', 'engineer', 'lark', 'lamp']
const lashes = [
  'lucky',
  'comet',
  'amber',
  'radar',
  'hound',
  'heart',
  'swallow',
  'dispatch',
  'engineer',
  'lynx',
  'nova',
  'crane',
  'lamp',
  'mint',
  'ink',
  'judge',
  'lens',
  'compass',
  'helm',
]
const focused = [
  'swift',
  'medic',
  'ram',
  'matrix',
  'bandage',
  'vanguard',
  'lynx',
  'clock',
  'tide',
  'judge',
  'outpost',
]
const goggles = ['infra', 'falcon', 'sleeper', 'lark']
const opaque = ['pilot', 'moon', 'dealer', 'rime', 'copper', 'ace', 'guide', 'scout']
type Lid = (positions: BufferAttribute, amount: number) => void

function gaze(p: Part, z: Depth, look: Look, d: number, skin: number) {
  const { role } = look
  const intent = focused.includes(role)
  const bright = expressive.includes(role)
  const wing = lashes.includes(role)
  const center = 8.95
  const slant = intent ? 1.65 : bright ? 0.38 : 0.94
  const height = intent ? 3.55 : bright ? 5 : 4.35
  const color = eyes[role] ?? look.light
  const black = mix(ink, color, 0.14)
  const hair = role === 'sonar' || role === 'bridge' ? 0x9d8892 : mix(ink, skin, 0.12)
  const lift = role === 'heart' || role === 'helm' ? 0.65 * d : 0
  patch(
    p,
    8,
    1,
    (u, v) => {
      const x = center + u * 6.3
      const y =
        5.5 + slant * u + 1.5 * (1 - u * u) + lift + v * (wing ? 1.25 : 2.2) * (0.7 - u * 0.33 - u * u * 0.32)
      return [x, y, z(x, y) + 0.3, hair]
    },
    d,
  )
  if (
    goggles.includes(role) ||
    (role === 'radar' && d < 0) ||
    ((role === 'compass' || role === 'matrix') && d > 0) ||
    (role === 'bandage' && d < 0)
  )
    return
  if (!p.detailed && opaque.includes(role)) return
  if (role === 'sonar' || (role === 'engineer' && d < 0)) {
    patch(
      p,
      10,
      1,
      (u, v) => {
        const x = center + u * 6.2
        const y = -2.7 + (role === 'sonar' ? 1.25 * u * u : -1.55 * u * u) + 1.8 * v * (1 - u * u)
        return [x, y, z(x, y) + 0.34, ink]
      },
      d,
    )
    return
  }
  const width = 6.35
  const curve = (u: number) => Math.sqrt(Math.max(0, 1 - u * u))
  const lid = (u: number) => -2 + lift + slant * u
  const upper = (u: number) => lid(u) + height * curve(u) * (1 + 0.08 * u)
  const lower = (u: number) => lid(u) - height * curve(u) * (0.91 - 0.05 * u)
  const sheen = mix(color, 0xfffee7, 0.56)
  const rim = mix(black, color, 0.4)
  const start = p.positions.length
  // The iris is clipped by the eyelids even when a narrow gaze tilts upward.
  patch(
    p,
    14,
    3,
    (u, v) => {
      const x = center + width * u,
        y = lower(u) * (1 - v) + upper(u) * v
      return [x, y, z(x, y) + 0.21, v === 1 ? 0xac9bb0 : ivory]
    },
    d,
  )
  const glance = ['skater', 'nova', 'heart', 'guide', 'helm'].includes(role)
    ? 0.61
    : ['lucky', 'mint', 'scout', 'flame', 'swallow'].includes(role)
      ? -0.52
      : 0
  const pupil = center - 0.41 + glance * d
  patch(
    p,
    14,
    8,
    (u, v) => {
      const x = pupil + (intent ? 3.8 : 4.24) * u
      const local = (x - center) / width
      const top = Math.min(upper(local), -1.2 + lift + (height + 1.45) * curve(u))
      const bottom = Math.max(lower(local), -1.2 + lift - (height + 0.9) * curve(u))
      const y = top * v + bottom * (1 - v)
      const pigment =
        Math.abs(u) > 0.9 || v === 1 || v === 0
          ? ink
          : v > 0.68
            ? black
            : v > 0.43
              ? rim
              : v < 0.2 && Math.abs(u) < 0.58
                ? sheen
                : color
      return [x, y, z(x, y) + 0.45, pigment]
    },
    d,
  )
  const spot = (cx: number, cy: number, w: number, h: number, paint: number, outset: number) =>
    patch(
      p,
      8,
      2,
      (u, v) => {
        const x = cx + u * w,
          y = cy + lift + (2 * v - 1) * h * curve(u)
        return [x, y, z(x, y) + outset, paint]
      },
      d,
    )
  spot(pupil, -1.65, 2.18, height * 0.64, ink, 0.62)
  p.finish('glow', () => {
    spot(pupil - 1.58 * d, -0.55, 1.08, 1.22, 0xffffff, 0.81)
    if (p.detailed) spot(pupil + 1.7 * d, -3.46, 0.49, 0.5, ivory, 0.82)
  })
  const topLash = p.positions.length - start
  patch(
    p,
    14,
    1,
    (u, v) => {
      const x = center + width * u,
        y = upper(u) + (v - 0.42) * (1.68 + 0.54 * u)
      return [x, y, z(x, y) + 0.87, ink]
    },
    d,
  )
  const bottomLash = p.positions.length - start
  patch(
    p,
    14,
    1,
    (u, v) => {
      const x = center + width * u,
        y = lower(u) + (v - 0.5) * (0.48 + 0.22 * u)
      return [x, y, z(x, y) + 0.68, 0x613236]
    },
    d,
  )
  const outerLash = p.positions.length - start
  if (wing) {
    p.plate(
      ink,
      [
        [d * 12, upper(0.48), z(12, upper(0.48)) + 0.94],
        [d * 17, slant + 1.63, z(17, slant + 1.63) + 0.4],
        [d * 15.1, slant - 2, z(15.1, slant - 2) + 0.92],
      ],
      0.36,
    )
    if (p.detailed) {
      // Short outer lash and a faint crease above the upper lid.
      p.plate(
        ink,
        [
          [d * 13.1, upper(0.65), z(13.1, upper(0.65)) + 1],
          [d * 15.4, slant + 2.92, z(15.4, slant + 2.92) + 0.49],
          [d * 14.65, slant + 0.15, z(14.65, slant + 0.15) + 1],
        ],
        0.26,
      )
      const crease = mix(skin, 0xa44950, 0.53)
      patch(
        p,
        8,
        1,
        (u, v) => {
          const x = center + width * u * 0.76
          const y = upper(u * 0.76) + 1.89 + v * 0.52 * (1 - u * u)
          return [x, y, z(x, y) + 0.26, crease]
        },
        d,
      )
    }
  }
  if (!p.detailed || opaque.includes(role)) return
  // Only upload the small eye inlays during a blink. Clip the iris against
  // the moving lids so the pupil stays round until the lash passes over it.
  const open = new Float32Array(p.positions.slice(start))
  const close: Lid = (positions, amount) => {
    const target = positions.array
    if (!amount) target.set(open, start)
    else
      for (let i = 0; i < open.length; i += 3) {
        const x = Math.abs(open[i]),
          y = open[i + 1]
        const u = Math.min(1, (x - center) / width)
        const top = upper(u),
          bottom = lower(u)
        const seam = lid(u) - 1.5 * (1 - u * u)
        const down = amount * (top - seam),
          up = amount * (seam - bottom)
        const moved =
          i < topLash
            ? Math.max(bottom + up, Math.min(y, top - down))
            : i >= bottomLash && i < outerLash
              ? y + up
              : y - down
        target[start + i + 1] = moved
        target[start + i + 2] = open[i + 2] + z(x, moved) - z(x, y)
      }
    positions.addUpdateRange(start, open.length)
  }
  return close
}

function faceCover(p: Part, look: Look) {
  const white = look.role === 'medic'
  const trim = white ? 0x768daf : 0x121522
  const main = white ? 0xeef6ff : 0x303748
  const piping = white ? 0xcad8f2 : look.role === 'vanguard' ? 0xff3849 : 0x656e7d
  for (const d of both) {
    const edge: [number, number, number][] = [
      [0, -6.3, 25.1],
      [d * 7, -8, 23.5],
      [d * 13, -8.7, 19],
      [d * 19, -6.5, 12.1],
      [d * 16.9, -15.2, 12.5],
      [d * 9, -20.7, 18],
      [0, -22.8, 19.2],
    ]
    p.plate(trim, edge, 3.2)
    p.plate(
      main,
      [
        [0, -7.4, 25.5],
        [d * 7, -9, 23.8],
        [d * 13, -9.7, 19.4],
        [d * 18.3, -7.7, 13.5],
        [d * 16, -15, 13.6],
        [d * 9, -19.8, 18.9],
        [0, -21.8, 20],
      ],
      1.4,
    )
    p.stroke(
      trim,
      [
        [d * 16.8, -8, 14.4, 1.2],
        [d * 20, -5.4, 11, 1.15],
        [d * 21, -1, 7, 0.75],
      ],
      0.6,
    )
    p.stroke(
      piping,
      [
        [d * 6, -18.7, 21.7, 0.12],
        [d * 8.6, -12, 22.4, look.role === 'vanguard' ? 1.45 : 0.49],
        [d * 13, -9.6, 19.8, 0.28],
      ],
      0.6,
    )
    if (white) {
      for (const y of [-12.5, -15.5])
        p.stroke(piping, [
          [0, y, y === -12.5 ? 24.1 : 23, 0.4],
          [d * 6, y - 0.3, y === -12.5 ? 23.1 : 22.1, 0.22],
        ])
    } else {
      p.plate(ink, [
        [d * 10, -16.8, 20.7],
        [d * 11.3, -12.3, 21.8],
        [d * 17.4, -9, 15.8],
        [d * 15.6, -13.7, 16.5],
      ])
      p.stroke(
        look.light,
        [
          [d * 11.3, -15.4, 21.2, 0.5],
          [d * 12.1, -12.8, 21.6, 0.66],
          [d * 16.5, -10.2, 17.5, 0.22],
        ],
        0.64,
      )
    }
  }
  p.stroke(white ? ivory : 0x4d5166, [
    [0, -7.4, 25.6, 0.27],
    [0, -12, 24.1, 0.36],
    [0, -22, 20, 0.18],
  ])
}

function expression(p: Part, role: string, skin: number, z: Depth) {
  if (['sonar', 'bridge', 'ram', 'rime', 'tide', 'sleeper', 'vanguard', 'outpost'].includes(role)) return
  const open = expressive.includes(role) || role === 'guide'
  const frown = focused.includes(role) || ['infra', 'copper', 'falcon', 'swallow', 'dispatch'].includes(role)
  const tilted = ['ace', 'scout', 'heart', 'dealer', 'helm', 'doctor', 'comet'].includes(role) ? 0.85 : 0
  const width = open ? 5.2 : frown ? 3 : 4.35
  const line = (u: number) => -12.95 + tilted * u + (frown ? -0.47 : 1.38) * u * u
  if (open) {
    const height = role === 'lamp' || role === 'crane' ? 3.3 : 5.4
    patch(p, 14, 6, (u, v) => {
      const y = -10.9 - (height * (1 - v) + 0.36) * (1 - u * u)
      const x = width * u
      const c = v <= 0.34 && v > 0 && Math.abs(u) < 0.66 ? 0xff657a : 0x551a35
      return [x, y, z(x, y) + 0.29, c]
    })
    patch(p, 10, 1, (u, v) => {
      const x = (width - 0.2) * u
      const y = -11 - 0.4 * (1 - u * u) - (1 - v) * (1.07 - u * u)
      return [x, y, z(x, y) + 0.48, ivory]
    })
  } else {
    patch(p, 10, 1, (u, v) => {
      const x = u * width,
        y = line(u) + v * (1.1 - 0.55 * u * u)
      return [x, y, z(x, y) + 0.24, 0x713545]
    })
    if (lashes.includes(role)) {
      patch(p, 6, 1, (u, v) => {
        const x = u * 2,
          y = line(u * 0.35) - (1 - v) * (1 - u * u)
        return [x, y, z(x, y) + 0.2, mix(skin, 0xea566e, 0.52)]
      })
    }
  }
}

export function figurineFace(p: Part, look: Look, base: number, visor: boolean) {
  const { role } = look
  const lids: Lid[] = []
  const skin = role === 'nova' ? 0xe59871 : role === 'clock' ? 0xd69060 : base
  const z = sculpt(p, role, skin)
  const warm = mix(skin, 0xba4d4a, 0.48)
  for (const d of both) {
    // Long side locks, earmuffs and winter hoods occupy the ear area.
    if (
      ['guide', 'radar', 'ace', 'pilot', 'amber', 'ram', 'matrix', 'copper', 'judge', 'sonar'].includes(role)
    ) {
      p.oval(skin, [d * 20, -4.2, 4], [3.65, 4.9, 3.4], [0.12, d * 0.34, -d * 0.2])
      p.oval(warm, [d * 21.3, -4, 6.3], [1.65, 3.1, 1.17], [0.12, d * 0.34, -d * 0.2])
    }
    if (['guide', 'radar', 'ace'].includes(role)) {
      const metal = role === 'radar' || look.variant === 'skin-ace' ? 0xfec855 : 0xdce5fe
      p.finish('metal', () => {
        if (!p.detailed) return p.oval(metal, [d * 21, -9.5, 6], [1.75, 2.66, 1.78])
        const r = role === 'radar' ? 3.7 : 2.43
        // Leave the inner opening clear even in the three-quarter view.
        for (const side of both) {
          const path: [number, number, number, number][] = []
          for (let i = 0; i <= 8; i++) {
            const a = (side * i * Math.PI) / 8
            path.push([
              d * (21 + 0.77 * r * Math.sin(a)),
              -7.4 + r * (Math.cos(a) - 1),
              7 + r * 0.64 * Math.sin(a),
              0.76,
            ])
          }
          p.stroke(metal, path, 1, 0, 6)
        }
      })
    }
    if (!visor || look.variant === 'tracker') {
      const lid = gaze(p, z, look, d, skin)
      if (lid) lids.push(lid)
    }
    if (['lucky', 'swift', 'guide'].includes(role)) {
      const mark = role === 'guide' ? 0xffd232 : 0x29efd3
      patch(
        p,
        6,
        1,
        (u, v) => {
          const x = 13 + 2.9 * u,
            y = (role === 'swift' ? -7.4 : -9.6) + 1.2 * u + (1.44 + 0.37 * u) * v
          return [x, y, z(x, y) + 0.39, mark]
        },
        d,
      )
    }
    if (p.detailed && ['radar', 'nova', 'compass', 'engineer'].includes(role)) {
      for (let i = 0; i < 4; i++) {
        const x = 8 + i * 1.82,
          y = -8.5 + Math.sin(i * 2.3) * 0.88
        patch(
          p,
          4,
          1,
          (u, v) => {
            const px = x + u * 0.4,
              py = y + (v - 0.5) * 0.72 * (1 - u * u)
            return [px, py, z(px, py) + 0.18, mix(skin, 0x772515, 0.66)]
          },
          d,
        )
      }
    }
  }
  if (role === 'swift' || role === 'medic' || role === 'vanguard') faceCover(p, look)
  else expression(p, role, skin, z)
  if (!lids.length) return
  let last = 0
  return (positions: BufferAttribute, amount: number) => {
    if (last === amount) return
    last = amount
    positions.clearUpdateRanges()
    for (const lid of lids) lid(positions, amount)
    positions.needsUpdate = true
  }
}
