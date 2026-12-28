import { wardrobe, newHead, insignia, tool } from './wardrobe'
import * as THREE from 'three'
import { appearance, type Look } from './appearance'
import { roles } from '../game/roles'
import { stance } from './stances'

type V = [number, number, number]
type Knot = [number, number, number, number]
const ink = 0x070d1b,
  black = 0x151b2d,
  steel = 0x36425a,
  white = 0xf6fcff
const sphere = new THREE.SphereGeometry(1, 16, 10)
const bead = new THREE.SphereGeometry(1, 10, 7)
const detail = new THREE.SphereGeometry(1, 8, 6)
const cube = new THREE.BoxGeometry()
const both = [-1, 1]
const tau = Math.PI * 2
const colors = new Map<number, THREE.Color>()

// Each rigid part is a single indexed mesh. Inverted outlines share its draw call.
export class Part {
  positions: number[] = []
  colors: number[] = []
  faces: number[] = []
  point(x: number, y: number, z: number, tint: number) {
    let c = colors.get(tint)
    if (!c) colors.set(tint, (c = new THREE.Color(tint)))
    this.positions.push(x, y, z)
    this.colors.push(c.r, c.g, c.b)
  }
  shape(source: THREE.BufferGeometry, tint: number, at: V, size: V, rot: V, outline: number) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
    const a = source.getAttribute('position'),
      idx = source.index!
    const p = new THREE.Vector3()
    for (const thick of outline ? [0, outline] : [0]) {
      const start = this.positions.length / 3
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i)
        p.set(p.x * (size[0] + thick), p.y * (size[1] + thick), p.z * (size[2] + thick)).applyQuaternion(q)
        this.point(at[0] + p.x, at[1] + p.y, at[2] + p.z, thick ? ink : tint)
      }
      for (let i = 0; i < idx.count; i += 3)
        this.faces.push(
          start + idx.getX(i),
          start + idx.getX(i + (thick ? 2 : 1)),
          start + idx.getX(i + (thick ? 1 : 2)),
        )
    }
  }
  oval(tint: number, at: V, size: V, rot: V = [0, 0, 0], outline = 0) {
    const radius = Math.max(...size)
    this.shape(radius > 15 ? sphere : radius > 7 ? bead : detail, tint, at, size, rot, outline)
  }
  box(tint: number, at: V, size: V, rot: V = [0, 0, 0], outline = 0) {
    this.shape(cube, tint, at, size, rot, outline * 2)
  }
  // Cross-sections run along a curve, from the thick root to the tip of a lock.
  stroke(tint: number, path: Knot[], depth = 1, outline = 0, count = 7) {
    const points = path.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    const dir = points.at(-1)!.clone().sub(points[0]).normalize()
    const ref = Math.abs(dir.z) > 0.82 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
    for (const thick of outline ? [0, outline] : [0]) {
      for (let i = 0; i < points.length; i++) {
        const p = points[i],
          r = path[i][3] + thick
        const tangent = points[Math.min(path.length - 1, i + 1)]
          .clone()
          .sub(points[Math.max(0, i - 1)])
          .normalize()
        const across = ref.clone().cross(tangent).normalize()
        const normal = tangent.cross(across)
        const offset = this.positions.length / 3
        for (let j = 0; j < count; j++) {
          const angle = (tau * j) / count
          const a = r * Math.cos(angle),
            b = r * depth * Math.sin(angle)
          this.point(
            p.x + a * across.x + b * normal.x,
            p.y + a * across.y + b * normal.y,
            p.z + a * across.z + b * normal.z,
            thick ? ink : tint,
          )
          if (i) this.join(offset - count, offset, j, count, !!thick)
        }
        if (i === 0 || i === points.length - 1) {
          for (let j = 1; j < count - 1; j++) {
            const k = offset + j
            if ((i === 0) !== !!thick) this.faces.push(offset, k + 1, k)
            else this.faces.push(offset, k, k + 1)
          }
        }
      }
    }
  }
  join(prev: number, row: number, i: number, n: number, rev = false) {
    const j = (i + 1) % n,
      a = prev + i,
      b = prev + j,
      c = row + i,
      d = row + j
    if (rev) this.faces.push(a, c, b, c, d, b)
    else this.faces.push(a, b, c, c, b, d)
  }
  // Small faceted panels. Vertices may curve backwards to wrap around a face.
  plate(tint: number, points: V[], depth = 1) {
    const base = this.positions.length / 3
    const outline = points.map(([x, y]) => new THREE.Vector2(x, y))
    const n = points.length
    if (THREE.ShapeUtils.isClockWise(outline)) {
      points = [...points].reverse()
      outline.reverse()
    }
    for (const d of [depth, 0]) for (const [x, y, z] of points) this.point(x, y, z - d, tint)
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      this.faces.push(base + n + a, base + n + b, base + n + c, base + c, base + b, base + a)
    }
    for (let i = 0; i < n; i++) this.join(base, base + n, i, n)
  }
  // Build equipment once, around the grip. Mirroring just this section
  // keeps the normal winding intact without adding another mesh to the rig.
  mirrorX(draw: () => void) {
    const start = this.positions.length
    const firstFace = this.faces.length
    draw()
    for (let i = start; i < this.positions.length; i += 3) this.positions[i] *= -1
    for (let i = firstFace; i < this.faces.length; i += 3) {
      const a = this.faces[i]
      this.faces[i] = this.faces[i + 1]
      this.faces[i + 1] = a
    }
  }
  mesh(material: THREE.MeshLambertMaterial) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, material)
    mesh.castShadow = true
    return mesh
  }
}

function hood(p: Part, cat: boolean, look: Look) {
  const { coat, trim, light: highlight } = look
  const lining = cat || look.variant === 'courier' ? highlight : white
  // The rim is open at the face, with a raised pointed peak at the brow.
  const n = 24
  const rows: [number, number, number, number][] = [
    [1, 1, -27, ink],
    [18, 19, -22, trim],
    [27, 26, -10, trim],
    [30, 27, 5, coat],
    [29, 26, 16, coat],
    [27, 25, 21, coat],
    [24, 22, 22, lining],
    [22, 20, 21, ink],
    [21, 19, 12, ink],
  ]
  for (const [index, [w, h, z, color]] of rows.entries()) {
    const row = p.positions.length / 3
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        c = Math.cos(a),
        s = Math.sin(a),
        front = Math.max(0, z / 22)
      const y = h * s - 1 + front * (Math.max(0, s) * (3 - 7 * Math.abs(c)))
      p.point(w * c, y, z + front * (4 * s - 1.6 * Math.abs(c)), color)
      if (index) p.join(row - n, row, i, n)
    }
  }
  for (const d of both) {
    if (cat) {
      p.plate(
        ink,
        [
          [d * 9, 20, 10],
          [d * 26, 30, 6],
          [d * 28, 7, 10],
        ],
        9,
      )
      p.plate(
        coat,
        [
          [d * 12, 20, 11],
          [d * 25, 28, 8],
          [d * 26, 11, 11],
        ],
        4,
      )
      p.plate(
        highlight,
        [
          [d * 16, 20, 12],
          [d * 23, 25, 10],
          [d * 24, 14, 12],
        ],
        2,
      )
      for (const y of [5, 9])
        p.box(highlight, [d * (y === 5 ? 26 : 24), y, 18], [4.5, 1.6, 3], [0, d * 0.48, -d * 0.27])
    } else {
      p.plate(
        trim,
        [
          [d * 25, 14, 19],
          [d * 31, 4, 9],
          [d * 29, -7, 14],
          [d * 24, -16, 19],
          [d * 27, -5, 19],
        ],
        2,
      )
      p.stroke(
        white,
        [
          [d * 3, 22, 24.5, 1.1],
          [d * 16, 16, 22, 1.25],
          [d * 23, 9, 21, 0.15],
        ],
        0.6,
      )
    }
  }
}

function headset(p: Part, d: number, tint: number) {
  const rot: V = [0, 0, -0.08 * d]
  p.oval(ink, [d * 23, -1, 0], [6, 11, 10], rot, 1)
  p.oval(tint, [d * 25, -1, 1], [5.3, 9, 8], rot)
  p.oval(black, [d * 26, -1, 1], [5, 7, 6.5], rot)
  p.box(tint, [d * 29, -1, 2], [4, 2, 11], [0.25, 0, 0])
}

function helmet(p: Part, guard: boolean, look: Look) {
  const { light, trim, coat } = look
  const shell = guard || look.variant === 'tracker' ? coat : trim
  p.oval(shell, [0, 7, -2], [27, 21, 25], [0, 0, 0], 1.2)
  p.oval(black, [guard ? 0 : 3, 8, 0], [guard ? 21 : 15, 20.7, 24.6])
  p.oval(ink, [0, 6, 1], [26, 9, 25.5])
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
    p.oval(black, [17, -10, -21], [11, 10, 10], [0, 0, 0], 1.2)
    p.stroke(
      black,
      [
        [20, -8, -21, 7],
        [27, -9, -19, 5],
        [31, -16, -18, 3],
        [34, -18, -15, 0.1],
      ],
      1,
      0.6,
    )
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

function visor(p: Part, tint: number, trim: number, guard: boolean) {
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
  p.box(ink, [0, -1, 24], [7, 1.7, 2])
  for (const d of both) {
    if (role === 'radar' && d === 1) continue
    if (role === 'scout') {
      p.oval(ink, [d * 9, -2, 22], [8.6, 8.5, 2], [0, d * 0.26, 0])
      p.oval(0x18f4bb, [d * 9, -2, 23], [7.1, 7.1, 1.7], [0, d * 0.26, 0])
      p.oval(0x0e7c76, [d * 9, -2, 24], [3.5, 4, 1.3])
      p.oval(white, [d * 9 - 2, 1, 25.5], [1.7, 2, 1])
    } else {
      const w = role === 'guide' ? 0x175058 : trim
      p.plate(
        ink,
        [
          [d * 1, 4, 25],
          [d * 19, 6, 18],
          [d * 17, -6, 20],
          [d * 6, -8, 25],
          [d * 2, -5, 25],
        ],
        2,
      )
      p.plate(
        tint,
        [
          [d * 2, 3, 26],
          [d * 18, 5, 19],
          [d * 16, -5, 21],
          [d * 6, -7, 26],
          [d * 3, -4, 26],
        ],
        1,
      )
      p.plate(
        w,
        [
          [d * 3, 1.5, 26.5],
          [d * 16, 3.5, 20.5],
          [d * 14, -4, 22.8],
          [d * 6, -5.5, 26.5],
        ],
        0.75,
      )
      p.plate(
        white,
        [
          [d * 6, 1, 26],
          [d * 11, 2, 25],
          [d * 7, -2, 26],
        ],
        0.4,
      )
      p.stroke(tint, [
        [d * 17, 3, 19, 1.2],
        [d * 22, 3, 5, 1.5],
      ])
    }
  }
}

function hair(p: Part, role: string, tint: number) {
  const pale = role === 'ace' || role === 'medic'
  const main = pale ? (role === 'medic' ? 0xd8efff : 0xffefe7) : black
  const shade = pale ? 0x869eb7 : ink
  const streak = pale ? white : 0x323952
  p.oval(shade, [0, 2, -4], [24, 24, 22], [0, 0, 0], 0.9)
  p.oval(main, [0, 7, -2], [23.6, 19.5, 22])
  if (role === 'guide') {
    // Pale twisted locks, swept asymmetrically over the shaved sides.
    for (let i = -3; i <= 3; i++) {
      const x = i * 6,
        y = 26 - Math.abs(i) * 1.5
      p.stroke(
        i % 2 ? 0xffe0b1 : 0xfff1d4,
        [
          [x * 0.55, y - 2, -8, 3.8],
          [x * 0.85, y, 5, 4.4],
          [x - 4, y - 6, 16, 4.1],
          [x - 7, 12 + i, 21 - Math.abs(i), 3.3],
          [x - 11, 6 + i * 2, 23 - Math.abs(i), 1.3],
        ],
        1,
        0.65,
      )
    }
    for (const d of both)
      for (const z of [-10, 0])
        p.stroke(
          0xfde8c9,
          [
            [d * 4, 24, z, 3],
            [d * 19, 20, z + 4, 4],
            [d * 26, 13, z + 6, 3],
            [d * 29, 7, z + 4, 0.8],
          ],
          1,
          0.65,
        )
    return
  }
  if (role === 'lucky' || role === 'radar') {
    p.oval(ink, [16, 7, -17], [9, 9, 10])
    p.oval(tint, [17, 9, -18], [9.5, 8.5, 9])
    if (role === 'lucky') {
      p.oval(black, [22, 11, -20], [12, 16, 13], [0, 0, 0.3], 1)
      p.stroke(
        black,
        [
          [22, 19, -20, 7],
          [31, 9, -18, 8],
          [31, -4, -16, 5],
          [25, -15, -10, 0.3],
        ],
        1,
        1,
      )
      p.stroke(steel, [
        [19, 25, -16, 2],
        [27, 19, -12, 3],
        [31, 9, -11, 0.3],
      ])
    } else p.oval(black, [16, -9, -16], [12, 11, 12], [0, 0, 0], 1)
  }
  if (role === 'dispatch') {
    p.oval(black, [0, -1, -6], [26, 26, 21], [0, 0, 0], 1.2)
    for (const d of both)
      p.stroke(
        black,
        [
          [d * 17, 12, 8, 6],
          [d * 21, -2, 10, 6],
          [d * 21, -17, 10, 5],
          [d * 26, -20, 7, 0.1],
        ],
        1,
        0.85,
      )
  }
  for (const d of both) {
    p.stroke(
      shade,
      [
        [d * 12, 15, 11, 6],
        [d * 19, 5, 12, 5],
        [d * 19, -6, 12, 3.5],
        [d * 16, -14, 14, 0.1],
      ],
      0.8,
      0.5,
    )
    if (pale) {
      for (let i = 0; i < 3; i++) {
        const y = 19 - i * 7
        p.stroke(
          i === 1 ? main : streak,
          [
            [d * 5, y, -6, 7],
            [d * 19, y - 3, -3, 6],
            [d * 24, y - 8, -4, 3.6],
            [d * 28, y - 6, -6, 0.1],
          ],
          0.9,
          0.55,
        )
      }
    }
  }
  const out = role === 'ace' ? 7 : 0
  const fringe: Knot[][] = [
    [
      [-2, 20, 6, 5],
      [-10, 16, 15, 7],
      [-18, 9 + out, 15, 5],
      [-23, 1 + out, 13, 0.2],
    ],
    [
      [4, 20, 5, 6],
      [10, 15, 14, 6],
      [16, 9 + out, 17, 5],
      [21, 1 + out, 13, 0.2],
    ],
    [
      [-3, 24, 6, 5],
      [3, 17, 15, 7],
      [11, 12 + out, 19, 4],
      [16, 5 + out, 19, 0.2],
    ],
    [
      [2, 24, 3, 4],
      [0, 19, 15, 6],
      [-4, 11, 21, 5],
      [-9, 5, 23, 0.2],
    ],
    [
      [-2, 17, 15, 4],
      [-3, 11, 21, 4],
      [0, 6, 23, 2.6],
      [3, 4, 23, 0.1],
    ],
  ]
  fringe.forEach((path, i) => p.stroke(i === 2 || i === 4 ? streak : main, path, 0.75, 0.55))
  if (role === 'lucky') {
    for (const y of [9, 13]) p.box(tint, [15, y, 20], [9, 2, 2], [0, 0.34, 0.46])
    p.stroke(
      0x00cfa6,
      [
        [-23, 0, 0, 2],
        [-21, 16, 0, 2],
        [-10, 24, 0, 2],
        [2, 26, 0, 2],
        [17, 21, 0, 2],
        [24, 5, 0, 2],
      ],
      2,
    )
  }
}

function head(look: Look) {
  const { role, light: tint, variant, trim, coat } = look
  const p = new Part(),
    outfit = wardrobe(role),
    skin = outfit?.skin ?? (role === 'guide' ? 0xa3624a : role === 'radar' ? 0xcb8565 : 0xffc6a1)
  const runner = roles[role].side === 'runner',
    masked = role === 'swift' || role === 'medic'
  const iris =
    role === 'swift' || role === 'lucky' || role === 'medic'
      ? 0x42f7de
      : role === 'vanguard' || role === 'dispatch' || role === 'hound'
        ? 0xfc4053
        : tint
  const visorHat = role === 'guard' || (role === 'hound' && variant !== 'violet')
  if (!['guard', 'fox', 'bastion'].includes(role)) {
    p.oval(skin, [0, -2, 3], [21, 20.5, 19], [0, 0, 0], 0.8)
    for (const d of both) {
      p.oval(skin, [d * 20, -4, 4], [3.8, 5, 4])
      if (!visorHat && role !== 'infra' && role !== 'falcon') {
        const a: V = [0, 0.34 * d, 0.12 * d]
        p.oval(white, [d * 8.6, -2, 19.6], [5.5, 5.6, 2.3], a)
        p.oval(ink, [d * 8.3, -2, 21], [4.1, 5.7, 2.5], a)
        p.oval(iris, [d * 8, -4, 22.4], [2.7, 2.8, 1.5], a)
        p.oval(white, [d * 8 - 1, 0.1, 23.5], [1.35, 1.65, 1])
        p.stroke(ink, [
          [d * 3, 3, 22, 1],
          [d * 9, 5, 20.5, 1.65],
          [d * 14, 5.7, 17, 0.7],
        ])
        if (runner) p.box(iris, [d * 14, -8, 17], [4.5, 1.8, 2], [0, d * 0.75, d * 0.42])
        if (role === 'guide' || role === 'radar' || role === 'ace')
          p.oval(white, [d * 21, -10, 6], [1.9, 3, 2])
      }
    }
    if (masked) {
      const mask = role === 'medic' ? white : 0x222d42
      for (const d of both) {
        p.plate(
          mask,
          [
            [0, -6, 25],
            [d * 12, -8, 20],
            [d * 19, -6, 12],
            [d * 13, -18, 13],
            [0, -23, 18],
          ],
          4,
        )
        p.stroke(tint, [
          [d * 9, -14, 20, 0.6],
          [d * 14, -11, 18, 1.1],
        ])
      }
    } else if (['lucky', 'mint', 'amber', 'lamp', 'nova', 'crane', 'lark'].includes(role)) {
      p.oval(0x5d1b32, [0, -12, 19.8], [4.7, 3.7, 1.3])
      p.oval(0xff6170, [0, -13.4, 20.9], [2.5, 1.35, 0.6])
    } else
      p.stroke(0x75383e, [
        [-4, -12, 19.8, 0.6],
        [0, -12.8, 19.8, 0.8],
        [4, -11.5, 20, 0.42],
      ])
  }
  if (outfit) {
    newHead(p, role, tint, trim)
  } else if (visorHat) {
    helmet(p, role === 'guard', look)
    visor(p, tint, trim, role === 'guard')

    if (role === 'hound' && variant !== 'tracker') {
      p.stroke(
        ink,
        [
          [9, 17, -15, 6],
          [22, 25, -18, 8],
          [34, 23, -15, 6],
          [38, 16, -10, 1],
          [39, 15, -9, 0.2],
        ],
        0.9,
        0.65,
      )
    }
  } else {
    hair(p, role, tint)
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
      if (variant === 'violet')
        p.stroke(
          ink,
          [
            [14, 15, -11, 7],
            [22, 21, -15, 11],
            [30, 12, -12, 8],
            [36, 0, -8, 6],
            [39, 1, -3, 1],
          ],
          0.75,
          0.65,
        )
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
  return p
}

function body(look: Look) {
  const p = new Part()
  const { role, coat, trim, light: tint } = look
  p.box(black, [0, 10, -10], [26, 23, 10], [0, 0, 0], 1.1)
  p.box(trim, [0, 12, -15], [22, 15, 4])
  p.stroke(
    coat,
    [
      [0, -2, 0, 12],
      [0, 4, 0, 15],
      [0, 18, 0, 17],
      [0, 24, 0, 13],
    ],
    0.72,
    1.2,
    12,
  )
  p.oval(ink, [0, 1, 0], [16, 6, 11])
  p.box(steel, [0, 1, 11], [8, 5, 3])
  p.box(tint, [0, 1, 12.6], [5, 2, 1])
  for (const d of both) {
    p.box(trim, [d * 12, 12, 5], [5, 19, 6], [0, d * 0.25, -d * 0.2])
    p.plate(
      coat,
      [
        [d * 1, 12, 13],
        [d * 11, 18, 10],
        [d * 12, 23, 8],
        [d * 15, 25, 3],
        [d * 15, 11, 8],
        [d * 8, 4, 11],
        [d * 2, 6, 13],
      ],
      3,
    )
    p.box(ink, [d * 11, 4, 10], [6, 6, 4], [0, d * 0.32, 0])
    p.box(steel, [d * 11, 5, 12], [6, 2, 1], [0, d * 0.32, 0])
  }
  p.box(tint, [0, 11, 12], [2, 14, 2])
  p.oval(trim, [0, 23, 0], [19, 7, 15], [0, 0, 0], 0.8)
  p.oval(tint, [0, 24, 1], [19.5, 5, 15])
  if (wardrobe(role)) insignia(p, role, tint, trim)
  if (role === 'swift' || role === 'ace' || role === 'scout') {
    p.stroke(
      tint,
      [
        [-9, 23, -4, 4],
        [-24, 23, -8, 3.5],
        [-30, 17, -14, 2.5],
        [-36, 18, -20, 0.3],
      ],
      0.5,
      0.7,
    )
  }
  if (role === 'medic') {
    p.box(white, [0, 13, 14], [12, 11, 2])
    p.box(trim, [0, 13, 16], [3, 9, 1])
    p.box(trim, [0, 13, 16], [9, 3, 1])
  } else if (role === 'guard') {
    p.plate(
      steel,
      [
        [-14, 18, 14],
        [0, 14, 16],
        [14, 18, 14],
        [12, 7, 14],
        [0, 3, 16],
        [-12, 7, 14],
      ],
      4,
    )
    p.box(tint, [0, 10, 17], [10, 3, 2])
  } else if (role === 'guide' || role === 'scout' || role === 'dispatch') {
    p.box(ink, [0, 11, 14], [30, 4.5, 3], [0, 0, -0.55])
    p.box(white, [4, 8, 16], [5, 4, 1.5], [0, 0, -0.55])
  } else if (role === 'radar' || role === 'ace') {
    p.plate(
      ink,
      [
        [-9, 19, 15],
        [0, 6, 16],
        [9, 19, 15],
      ],
      3,
    )
    p.plate(
      white,
      [
        [-4, 19, 16],
        [0, 11, 17],
        [4, 19, 16],
      ],
      2,
    )
  }
  specialGear(p, look)
  return p
}

// Sew the mark onto the upper sleeve itself so it travels with the arm.
// The pieces use the same pair of arrows and target as the 2D nameplate.
function sleeveBadge(p: Part, runner: boolean, pad: number, d: number) {
  const accent = runner ? 0x4fffd7 : 0xff435c,
    x = 2.2 * d,
    y = -2.8,
    z = pad + 0.15
  p.box(ink, [x, y, z - 0.75], [10.5, 8.6, 2.45], [0, 0, 0], 0.25)
  if (runner) {
    for (const sx of [x - 2, x + 2])
      for (const sign of both)
        p.box(accent, [sx, y + sign * 1.25, z + 0.72], [3.9, 1.6, 0.6], [0, 0, -sign * 0.87])
  } else {
    p.oval(accent, [x, y, z + 0.6], [3.5, 3.5, 0.34])
    p.oval(ink, [x, y, z + 0.94], [2.14, 2.14, 0.25])
    p.oval(accent, [x, y, z + 1.2], [1.05, 1.05, 0.3])
  }
}

function specialGear(p: Part, look: Look) {
  const { variant: skin, light, trim, coat } = look
  const gold = 0xffbe49
  if (skin === 'sunrise') {
    const cloth = gold
    p.oval(cloth, [0, 22, 3], [20, 7.8, 16], [0, 0, 0.16], 0.65)
    p.stroke(
      cloth,
      [
        [-11, 21, -4, 5],
        [-20, 20, -7, 4.8],
        [-27, 14, -12, 4],
        [-38, 12, -17, 0.6],
      ],
      0.47,
      0.56,
    )
    p.oval(gold, [7, 15, 17], [4.6, 4.6, 1.3])
    p.oval(ink, [7, 15, 18.4], [3.4, 3.4, 1])
    p.box(light, [7, 15, 19.35], [1.7, 5.7, 1], [0, 0, -0.38])
  }
  if (skin === 'violet' || skin === 'skin-ace') {
    for (const d of both) {
      p.plate(
        trim,
        [
          [d * 15, 20, 14],
          [d * 7, 21, 18],
          [0, 2, 18],
          [d * 14, 8, 13],
        ],
        3,
      )
      p.box(light, [d * 7, 13, 18], [1.7, 18, 1.5], [0, 0, -d * 0.62])
    }
    p.box(gold, [0, 15, 19], [4, 4, 2], [0, 0, 0.78])
    if (skin === 'skin-ace')
      for (const d of both) p.box(coat, [d * 8, 0, -7], [12, 22, 5], [-0.23, 0, 0.18 * d])
  }

  if (skin === 'skin-scout') {
    const box = trim
    p.box(box, [6, 6, 14], [17, 11, 7], [0, 0.1, 0.1], 0.9)
    p.box(white, [6, 7, 18], [16, 3, 1], [0, 0.1, 0.1])
    p.oval(light, [6, 6, 19], [2, 2, 1])
  }
  if (skin === 'skin-lucky') {
    for (const d of both) {
      p.box(trim, [d * 10, 9, 13], [5, 12, 2], [0, 0, -d * 0.32])
      p.oval(gold, [d * 10, 10, 14], [2, 4, 1], [0, 0, -d * 0.32])
    }
    p.box(ink, [0, 14, 16], [4, 17, 2])
    for (const y of [10, 15, 20]) p.oval(gold, [0, y, 17], [1.3, 1.3, 0.75])
  }
  if (skin === 'skin-radar') {
    // Gala cape, officer's cords and epaulettes.
    p.plate(
      coat,
      [
        [-16, 22, -8],
        [16, 22, -8],
        [24, -7, -19],
        [-13, -10, -21],
        [-24, -7, -18],
      ],
      3,
    )
    for (const d of both) {
      p.box(gold, [d * 15, 22, 5], [10, 4, 14], [0, 0, -d * 0.15], 0.4)
      for (const y of [6, 11, 16]) p.oval(gold, [d * 5, y, 16], [1.7, 1.7, 0.9])
      p.stroke(light, [
        [d * 2, 17, 18, 0.6],
        [d * 10, 13, 17, 0.85],
        [d * 17, 20, 12, 0.65],
      ])
    }
  }
}

function arm(look: Look, d: number, facing: number) {
  const { role, trim, coat, light: tint } = look
  const p = new Part(),
    pad = roles[role].org === 'wall' ? 9 : 7
  p.stroke(
    black,
    [
      [0, 0, 0, 6],
      [d * 4, -10, 1, 5.8],
      [d * 3, -16, 7, 5.5],
    ],
    1,
    1,
  )
  p.oval(trim, [d * 1.4, -2, 0], [pad, pad + 1, pad], [0, 0, d * 0.12], 1)
  p.oval(coat, [d * 2, 0, -1], [pad, pad * 0.78, pad], [0, 0, d * 0.12])
  if (role === 'guard') p.box(coat, [d * 3, 0, 0], [17, 8, 17], [0, 0, d * -0.3], 1)
  if (role === 'radar') p.box(white, [d * 3, 3, 2], [11, 3, 12], [0, 0, d * -0.3])
  p.oval(trim, [d * 4, -12, 4], [6.4, 5, 5.7])
  p.oval(tint, [d * 4, -14, 5], [6, 3, 6], [-0.53, 0, 0])
  p.oval(black, [d * 3, -18, 9], [6, 6, 6], [0, 0, 0], 0.95)
  p.oval(steel, [0, -17, 12], [3.5, 3.5, 3])
  if (d * facing < 0) sleeveBadge(p, look.side === 'runner', pad, d)
  if (role === 'vanguard' && d === 1) {
    // The signal light is clamped in the gloved fist, clear of the sleeve.
    p.box(ink, [d * 4, -17, 14], [4, 13, 4], [0.1, 0, -0.16], 0.35)
    p.stroke(
      0xff830e,
      [
        [d * 5, -11, 15, 2.5],
        [d * 16, 9, 19, 2.5],
      ],
      1,
      0.42,
    )
    p.stroke(0xffed86, [
      [d * 5, -10, 17, 0.79],
      [d * 15.5, 8, 21, 0.79],
    ])
  } else if (role !== 'vanguard') tool(p, role, tint, trim, d)
  if (d === -1 && (role === 'swift' || role === 'swallow')) {
    p.box(role === 'swift' ? 0xffb627 : 0xf8e4fe, [-4, -16, 14], [11, 8, 1.5], [0.38, -0.3, -0.18], 0.35)
    p.box(ink, [-5, -16, 15], [6, 1.8, 1], [0.38, -0.3, -0.18])
  }
  return p
}

function leg(d: number, tint: number) {
  const p = new Part()
  p.stroke(
    black,
    [
      [0, 1, 0, 7],
      [d, -8, 1, 6.5],
      [d, -17, -1, 5],
    ],
    1,
    1.1,
    10,
  )
  p.oval(steel, [d, -9, 4], [5.8, 5.5, 4])
  p.oval(tint, [d, -14, 1], [6.5, 3, 6.8])
  p.box(ink, [d, -21, 3], [14, 4, 19], [0, d * 0.08, 0], 0.7)
  p.box(tint, [d, -20, 3.5], [14.6, 2.5, 19.5], [0, d * 0.08, 0])
  p.oval(black, [d, -17, 4], [7.4, 5, 10], [0, d * 0.08, 0], 0.75)
  p.box(white, [d, -14, 11.4], [8, 1.5, 3], [0.32, 0, 0])
  return p
}

export function createFigure(
  role: string,
  skin?: string,
): {
  model: THREE.Group
  facing: number
  animate: (t: number, moving: boolean) => void
} {
  if (!Object.hasOwn(roles, role)) role = 'swift'
  const look = appearance(role, skin)
  const pose = stance(role, look.variant)
  const model = new THREE.Group(),
    rig = new THREE.Group()
  model.add(rig)
  // Three registers disposal listeners that close over the renderer. Keep a
  // single material for this rig, never a module-wide one spanning canvases.
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const face = head(look).mesh(material),
    torso = body(look).mesh(material)
  rig.add(face, torso)
  const arms = both.map((d) => arm(look, d, pose.facing).mesh(material)),
    legs = both.map((d) => leg(d, look.light).mesh(material))
  for (let i = 0; i < 2; i++) {
    arms[i].position.set(both[i] * 16, 43, 0)
    legs[i].position.set(both[i] * 8, 23.7, 0)
    rig.add(arms[i], legs[i])
  }
  const phase = Object.keys(roles).indexOf(role) * 1.46
  function animate(t: number, moving: boolean) {
    const cycle = t * 12 + phase,
      step = moving ? Math.sin(cycle) : 0
    const breath = Math.sin(t * 2.7 + phase),
      bounce = moving ? Math.abs(step) * 2.6 : breath * 0.65
    // The torso pivots at the hips. Keep shoulders and neck attached to
    // the same spine as the miniature leans, including the forward poses.
    const lean = moving ? 0.05 : pose.lean + 0.009 * breath
    torso.position.y = 24 + bounce
    torso.rotation.set(lean, step * 0.12, 0)
    face.position.set(0, torso.position.y + 48 * Math.cos(lean), 42 * Math.sin(lean) - 2)
    face.rotation.set(
      -0.41 + breath * 0.02 + (moving ? Math.abs(step) * 0.05 : pose.pitch),
      (moving ? 0 : pose.glance) + Math.sin(t * 0.93 + phase) * 0.052,
      moving ? step * 0.06 : pose.tilt + 0.015 * breath,
    )
    // Bound the stride so even a quarter-turn leaves both boots visible.
    const stride = moving ? 0 : THREE.MathUtils.clamp((pose.lift[0] - pose.lift[1]) * 3.5, -3.2, 3.2)
    for (let i = 0; i < 2; i++) {
      const side = both[i]
      arms[i].position
        .set(side * 16, 19, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      const swing = moving ? -0.15 + side * step * 0.75 : -pose.lift[i] + 0.035 * breath
      arms[i].rotation.set(swing, torso.rotation.y, side * ((moving ? 0.06 : pose.spread) + breath * 0.035))
      // Stagger the feet in the direction opposite the leading hand.
      legs[i].position.z = side * stride
      legs[i].position.x = side * (moving ? 8 : 9 + pose.spread * 1.4)
      legs[i].rotation.y = moving ? 0 : side * (0.04 + 0.25 * pose.spread)
      // Keep the heel or toe on the platform while the other foot swings forward.
      const angle = -both[i] * step * 0.56
      const lift = moving ? Math.max(0, both[i] * Math.cos(cycle)) * 4 : 0
      legs[i].rotation.x = angle
      legs[i].position.y = 23.7 * Math.cos(angle) + (angle > 0 ? 14 : 8) * Math.abs(Math.sin(angle)) + lift
    }
  }
  animate(0, false)
  rig.scale.setScalar(1 / new THREE.Box3().setFromObject(rig, true).max.y)
  return { model, facing: pose.facing, animate }
}
