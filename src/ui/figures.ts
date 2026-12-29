import { sleeve } from './sleeves'
import { fitBoot } from './footwear'
import { tailor } from './tailoring'
import { figurineFace } from './figurineFace'
import { wardrobe, newHead, insignia, tool } from './wardrobe'
import * as THREE from 'three'
import { miniatureMaterial, surface, type Finish } from './miniatureMaterial'
import { appearance, type Look } from './appearance'
import { roles } from '../game/roles'
import { stance } from './stances'
import { blend, locks, nape, earcups, shades } from './headpieces'

type V = [number, number, number]
type Knot = [number, number, number, number]
const ink = 0x070d1b,
  black = 0x151b2d,
  steel = 0x36425a,
  white = 0xf6fcff
// Weld the longitude seam and poles before baking the ellipsoids into the
// coloured mesh. No UV seam is needed, and normals stay continuous in a turn.
function orb(segments: number, rings: number) {
  const source = new THREE.SphereGeometry(1, segments, rings)
  const points = source.getAttribute('position')
  const positions: number[] = [],
    remap: number[] = []
  for (let row = 0; row <= rings; row++) {
    const start = positions.length / 3
    for (let j = 0; j <= segments; j++) {
      const i = row * (segments + 1) + j
      if (j === segments || (j > 0 && (row === 0 || row === rings))) remap.push(start)
      else {
        remap.push(positions.length / 3)
        positions.push(points.getX(i), points.getY(i), points.getZ(i))
      }
    }
  }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  shape.setIndex(Array.from(source.index!.array, (i) => remap[i]))
  return shape
}
const displayOrbs = [orb(9, 6), orb(16, 10), orb(28, 18)]
const boardOrbs = [orb(6, 4), orb(9, 6), orb(16, 10)]
const cube = new THREE.BoxGeometry()
const both = [-1, 1]
const tau = Math.PI * 2
const colors = new Map<number, THREE.Color>()

// Each rigid part is a single indexed mesh. Inverted outlines share its draw call.
export class Part {
  constructor(readonly detailed = true) {}
  positions: number[] = []
  colors: number[] = []
  faces: number[] = []
  private finishes: number[] = []
  private coating: Finish = 'matte'
  finish(kind: Finish, draw: () => void) {
    const previous = this.coating
    this.coating = kind
    draw()
    this.coating = previous
  }
  point(x: number, y: number, z: number, tint: number) {
    let c = colors.get(tint)
    if (!c) colors.set(tint, (c = new THREE.Color(tint)))
    this.positions.push(x, y, z)
    this.colors.push(c.r, c.g, c.b)
    this.finishes.push(tint === ink ? 0 : surface[this.coating])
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
    const shapes = this.detailed ? displayOrbs : boardOrbs
    this.shape(shapes[radius > 15 ? 2 : radius > 7 ? 1 : 0], tint, at, size, rot, outline)
  }
  box(tint: number, at: V, size: V, rot: V = [0, 0, 0], outline = 0) {
    this.shape(cube, tint, at, size, rot, outline * 2)
  }
  // Cross-sections run along a curve, from the thick root to the tip of a lock.
  stroke(tint: number, path: Knot[], depth = 1, outline = 0, count = 7) {
    if (!this.detailed) count = Math.max(5, Math.ceil(count * 0.72))
    const points = path.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    const dir = points.at(-1)!.clone().sub(points[0]).normalize()
    for (const thick of outline ? [0, outline] : [0]) {
      const ref = Math.abs(dir.z) > 0.82 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
      for (let i = 0; i < points.length; i++) {
        const p = points[i],
          r = path[i][3] + thick
        const tangent = points[Math.min(path.length - 1, i + 1)]
          .clone()
          .sub(points[Math.max(0, i - 1)])
          .normalize()
        const across = ref.clone().cross(tangent)
        if (across.lengthSq() < 1e-8) {
          across.set(Math.abs(tangent.x) < 0.9 ? 1 : 0, Math.abs(tangent.x) < 0.9 ? 0 : 1, 0).cross(tangent)
        }
        across.normalize()
        const normal = ref.crossVectors(tangent, across)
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
  mesh(material: THREE.Material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('coating', new THREE.Uint8BufferAttribute(this.finishes, 1))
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
  const n = p.detailed ? 40 : 24
  const rows: [number, number, number, number][] = [
    [1, 1, -27, coat],
    [9, 10, -26, coat],
    [18, 19, -22, coat],
    [27, 27.5, -10, coat],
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
      else if (i > 1) p.faces.push(row, row + i, row + i - 1)
    }
  }
  // Double taped seam at the peak and a reflective set of darts on the back.
  for (const d of both) {
    const edge = blend(coat, lining, 0.42)
    p.stroke(
      edge,
      [
        [d * 1.4, 27.6, 24, 0.38],
        [d * 1.5, 27.3, 8, 0.64],
        [d * 1.6, 26.8, -10, 0.68],
        [d * 1.6, 18.6, -22, 0.63],
        [d * 1.6, 8, -26.3, 0.51],
        [d * 1.4, 1, -27.2, 0.38],
      ],
      0.86,
    )
    const band = cat ? blend(coat, black, 0.34) : trim
    for (const q of [1, 0]) {
      const y = q * 4
      p.stroke(
        q ? band : edge,
        [
          [d * 1, -9 + y, -25.8, 1],
          [d * 8, -5 + y, -26.1, 1.36],
          [d * 17, 0.7 + y, -23.6, 1.4],
          [d * 23, 6 + y, -16, 0.3],
        ],
        0.62,
      )
    }
    if (look.variant === 'skin-scout') {
      for (const [angle, z, width, height] of [
        [0.84, 16, 29, 26],
        [0.28, 5, 30, 27],
        [0.45, -10, 27, 27.5],
        [-0.23, -10, 27, 27.5],
        [0.94, -22, 18, 19],
        [-0.13, -22, 18, 19],
      ]) {
        const x = width * Math.cos(angle),
          y = height * Math.sin(angle) - 1
        p.oval(0x40597c, [d * (x - 0.35), y, z], [1.38, 2.1, 2.4], [0.15, 0, d * angle])
        p.oval(0x66ccc9, [d * (x - 0.23), y + 0.26, z + 0.55], [1.42, 1.46, 1.62], [0.15, 0, d * angle])
      }
    }
    p.oval(ink, [d * 18, -17, 16], [2, 2, 2])
    p.stroke(highlight, [
      [d * 18, -17, 17, 0.86],
      [d * 17, -22, 16, 0.76],
      [d * 16, -27, 18, 0.62],
    ])
    p.finish('metal', () => p.box(steel, [d * 16, -27, 18], [2.2, 3, 2]))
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
    const saddle = locks(p, black, 0x495071)
    for (let i = -2; i <= 2; i++) {
      const dx = look.variant === 'tracker' ? 2 : 0
      saddle(
        [
          [13, 4, -21, 5],
          [22 + i * 3, 7 + dx, -25, 6.8],
          [32 + i * 3, -3, -26 + i, 6.8],
          [33 + i * 3, -12 + i * 3, -21, 4.7],
          [28 + i * 3, -21 + i * 3, -19, 1.45],
          [33 + i * 2, -24 + i * 3, -19, 0.22],
        ],
        0.79,
        [0.6, 0, -1],
      )
    }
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
  const hooded = (role === 'swift' && variant !== 'sunrise') || role === 'scout'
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
  const accent = blend(main, shine, 0.67)
  const draw = locks(p, main, shine)
  if (hooded) {
    // Keep the cranium wholly inside the hood, with the fringe projecting
    // through the opening instead of piercing the back of the fabric.
    p.oval(ink, [0, 4, -1], [22.2, 19.6, 21])
  } else {
    p.oval(blend(main, ink, 0.26), [0, 4, -4], [23, 21.3, 21.5])
    p.oval(main, [0, 9, -2], [23.5, 17.6, 22])
    nape(
      p,
      main,
      shine,
      role === 'dispatch'
        ? 'bob'
        : role === 'guide'
          ? 'crop'
          : role === 'lucky' || role === 'radar'
            ? 'pony'
            : 'swept',
      role,
    )
  }
  if (role === 'guide') {
    const dreads = locks(p, 0xe2ad66, 0xfff6c8)
    for (let i = -5; i <= 5; i++) {
      const z = i * 3.7 + Math.sin(i * 4) * 1.3
      dreads(
        [
          [5, 16, z * 0.67, 4],
          [3 + i * 1.55, 26 + Math.cos(i) * 3, z, 4.4],
          [-12 + i * 2, 28 + Math.sin(i) * 4, z + 1, 3.8],
          [-22 + i, 19 + 2 * Math.sin(i), z + 5, 3.3],
          [-26 + i * 1.6, 8 + i * 2 + 4 * Math.cos(i * 5), z + 5, 2.1],
          [-26 + Math.cos(i) * 6, 1 + i * 2 + 6 * Math.sin(i * 4), z + 8, 0.25],
        ],
        0.93,
        [0, 1, 0.4],
      )
    }
    for (let i = -2; i <= 2; i++) {
      const x = i * 6
      dreads([
        [x * 0.6, 18, 7, 3.3],
        [x - 1, 24 + i * 1.8, 15, 3.9],
        [x - 4, 15 + i, 21, 3.5],
        [x - 6, 10 + i * 2, 22, 2.25],
        [x - 12, 6 + i * 1.7, 22 - Math.abs(i), 0.6],
      ])
    }
    p.stroke(tint, [
      [17, 10, 12, 0.69],
      [21, 13, 7, 1.1],
      [22, 14, 3, 0.36],
    ])
    return
  }
  if (role === 'lucky' || role === 'hound' || role === 'dispatch' || (role === 'radar' && !variant)) {
    const dir = role === 'dispatch' ? -1 : 1
    const y = role === 'radar' ? 4 : role === 'dispatch' ? 15 : 20
    const band = variant === 'skin-lucky' ? 0xffbc32 : tint
    p.oval(band, [dir * 14, y, -17], [8.6, 6.7, 8.7], [0, 0, dir * 0.44])
    for (let i = -2; i <= 2; i++) {
      draw(
        [
          [dir * 14, y, -17, 5],
          [dir * (20 + i * 3), y + 10, -21 + i * 2, 6.3],
          [dir * (30 + i * 3), y + 3, -23 + i * 3, 6.7],
          [dir * (32 + i * 3), y - 9, -19 + i * 3, 5.6],
          [dir * (26 + i * 3), y - 18, -17 + i * 3, 3],
          [dir * (31 + i * 4), y - 26, -10 + i * 2, 0.2],
        ],
        0.83,
        [dir, 0.33, -0.6],
      )
    }
    if (variant === 'skin-lucky')
      for (const i of both)
        p.stroke(
          band,
          [
            [13, 23, -14, 2],
            [24, 32, -17, 2.2],
            [35, 31 + i * 3, -17, 1.8],
            [45, 25 + i * 5, -12, 0.36],
          ],
          0.53,
        )
  } else if (role === 'radar') {
    p.oval(main, [12, -8, -20], [11.5, 9, 10])
    for (let i = -2; i <= 2; i++)
      draw(
        [
          [8, 3, -15 + i * 2, 3.5],
          [19, -1, -18 + i * 3, 3.8],
          [23, -8, -21 + i * 3, 3.2],
          [15, -16, -20 + i * 3, 2.7],
          [5, -14, -18 + i * 3, 0.4],
        ],
        0.85,
        [0.3, -0.2, -1],
      )
  }
  for (const d of both) {
    draw(
      [
        [d * 13, 15, 12, 6],
        [d * 19, 8, 13, 5],
        [d * 19, -4, 14, 3],
        [d * 16, -12, 14, 0.1],
      ],
      0.7,
    )
    if (pale)
      for (let i = 0; i < 4; i++) {
        const y = 21 - i * 5.2
        draw(
          [
            [d * 4, y, 7, 5],
            [d * 16, y - 2, 5, 6],
            [d * 24, y - 5, 0, 4],
            [d * 28, y - 3, -6, 2.4],
            [d * 29, y + 2, -10, 0.15],
          ],
          0.78,
          [d, 0.8, 0],
        )
      }
  }
  const lift = role === 'ace' ? 5 : 0
  const paths: Knot[][] = [
    [
      [-2, 19, 6, 5],
      [-10, 16, 15, 6.4],
      [-18, 9 + lift, 15, 4.5],
      [-22, 8 + lift, 14, 1.6],
      [-24, 11 + lift, 13, 0.15],
    ],
    [
      [4, 17, 5, 6],
      [10, 15, 14, 6],
      [16, 9 + lift, 17, 4.8],
      [21, 4 + lift, 13, 0.2],
    ],
    [
      [-3, 21, 6, 5],
      [3, 17, 15, 7],
      [11, 12 + lift, 19, 4],
      [16, 5 + lift, 19, 0.2],
    ],
    [
      [2, 21, 3, 4],
      [0, 19, 15, 6],
      [-4, 11, 21, 5],
      [-10, 7, 23, 2.2],
      [-15, 8, 22, 0.17],
    ],
    [
      [-2, 17, 15, 4],
      [-3, 11, 21, 4],
      [0, 6, 23, 2.6],
      [3, 4, 23, 0.1],
    ],
  ]
  for (const path of paths)
    draw(
      role === 'radar' ? path.map(([x, y, z, r]) => [x, y * 0.55 + 1, z * 0.91, r * 0.82] as Knot) : path,
      0.76,
    )
  if (!hooded && role !== 'radar')
    for (let i = -2; i <= 2; i++) {
      const x = i * 6.2
      const dir = i < 1 ? -1 : 1
      draw(
        [
          [x * 0.6, 17, 4, 4],
          [x, 24 + lift * 0.2, 7, 5.2],
          [x + dir * 3, 26 - i * i * 0.93, 12, 4.6],
          [x + dir * 10, 19 + lift * 0.7 - i * i * 1.1, 13, 3.1],
          [x + dir * 13, 15 + lift - i * i * 1.1, 10, 0.25],
        ],
        0.76,
        [0, 1, 0.7],
      )
    }
  if (role === 'swift' || role === 'medic' || role === 'scout')
    p.stroke(
      role === 'swift' ? 0x21b6de : accent,
      [
        [-1, 14, 22, 0.22],
        [-6, 10, 24.2, 0.91],
        [-12, 8, 23.8, 0.15],
      ],
      0.6,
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
    newHead(p, role, tint, trim)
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
  return { shape: p, blink }
}

function body(look: Look, detailed: boolean) {
  const p = new Part(detailed)
  tailor(p, look)
  if (look.variant) specialGear(p, look)
  else insignia(p, look.role, look.light, look.trim)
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

function specialGear(p: Part, { variant, light, trim }: Look) {
  const gold = 0xffbf49
  if (variant === 'sunrise' || variant === 'courier') {
    const dawn = variant === 'sunrise'
    const satin = dawn ? gold : light
    p.finish('satin', () => {
      if (dawn) p.oval(gold, [0, 22, 2], [18.5, 6, 15.5], [0, 0, 0.12], 0.63)
      for (const dy of dawn ? [0, 6] : [0]) {
        p.stroke(
          satin,
          [
            [-8, 23, -5, 3.5],
            [-18, 20, -8, 3.2],
            [-23, 16 + dy, -12, 3.5],
            [-31, 17 + dy, -17, 2.9],
            [-37, 12 + dy * 2, -18, 1.3],
          ],
          0.42,
          0.6,
        )
        p.stroke(white, [
          [-18, 19, -9, 0.15],
          [-23, 16 + dy, -10, 0.44],
          [-31, 17 + dy, -15, 0.54],
          [-35, 14 + dy * 1.7, -17, 0.22],
        ])
      }
    })
    if (dawn) {
      p.finish('metal', () => {
        p.oval(gold, [7, 15, 15], [4.8, 4.8, 1.3])
        p.oval(ink, [7, 15, 16.2], [3.8, 3.8, 1])
        p.oval(gold, [7, 15, 17.1], [1.6, 1.6, 0.7])
        for (const d of both)
          p.stroke(light, [
            [7, 15, 17.8, 0.3],
            [7 + d * 2, 15 + d * 2, 17.5, 0.6],
          ])
      })
    } else {
      for (const d of both)
        p.plate(light, [
          [d * 11, 5, 10],
          [d * 8, 7, 12],
          [d * 12, 13, 10],
        ])
    }
  } else if (variant === 'violet' || variant === 'skin-ace' || variant === 'skin-radar') {
    const violet = variant === 'violet'
    p.finish(violet ? 'glow' : 'metal', () => {
      for (const d of both) {
        p.stroke(violet ? light : gold, [
          [d * 2, 6, 14, 0.37],
          [d * 10, 13, 13, 0.68],
          [d * 13, 14, 12, 0.54],
        ])
        if (variant === 'skin-radar') {
          for (let i = 0; i < 3; i++)
            p.stroke(gold, [
              [d * (12 + i * 2), 21, 11, 0.87],
              [d * (13 + i * 2), 17, 10, 0.86],
            ])
        } else if (!violet) {
          p.stroke(gold, [
            [d * 14, 19, 11, 0.65],
            [d * 11, 13, 13, 0.49],
            [d * 8, 11, 14, 0.48],
            [d * 5, 15, 14, 0.6],
          ])
        }
      }
      p.box(gold, [0, 15, 15.8], [5, 5, 1.5], [0, 0, 0.78])
      p.box(violet ? light : 0xd51c42, [0, 15, 16.7], [3.5, 3.5, 1.2], [0, 0, 0.78])
    })
    if (variant === 'skin-radar')
      p.plate(0xba1439, [
        [0, 18, 17],
        [5, 8, 15],
        [13, 4, 14],
        [4, 5, 15],
        [-2, 16, 17],
      ])
  } else if (variant === 'skin-scout') {
    p.stroke(
      trim,
      [
        [-13, 20, 8, 2.4],
        [0, 12, 13.6, 2.4],
        [13, 4, 9, 2.2],
      ],
      0.48,
      0.4,
    )
    p.finish('metal', () => {
      p.oval(gold, [0, 16, 15.6], [2.5, 2.5, 2.3])
      p.oval(ink, [0, 15.6, 17.7], [0.57, 0.6, 0.34])
    })
    for (const d of both) {
      for (const y of [8, 12, 16]) {
        const x = d * (y === 12 ? 9 : 11)
        p.oval(steel, [x, y, 9.6], [1.65, 1.22, 1.06])
        p.oval(light, [x, y, 10.6], [0.85, 0.58, 0.48])
      }
    }
  } else if (variant === 'skin-lucky') {
    p.finish('metal', () => {
      // A raised golden koi on the front flap of her festival bag.
      if (!p.detailed) return
      p.oval(gold, [4, 9, -20.3], [2.1, 4.7, 1.15], [0, 0, -0.94])
      p.oval(ink, [6.4, 10.4, -21.3], [0.5, 0.5, 0.32])
      for (const d of both)
        p.plate(gold, [
          [2, 7, -21.3],
          [3, 8, -21.3],
          [-1 + d, 6 - d * 2.5, -21.3],
        ])
      p.stroke(white, [
        [0, 6, -20, 0.35],
        [4, 4, -20, 0.5],
        [9, 6, -20.8, 0.55],
        [10, 4, -20, 0.37],
      ])
    })
    for (const d of both)
      p.stroke(gold, [
        [d * 3, 21, 15, 0.67],
        [d * 6, 17, 14, 0.84],
        [d * 13, 18, 10, 0.54],
      ])
  } else if (variant === 'tracker') {
    for (const d of both) {
      p.box(ink, [d * 8, 13, 11.8], [3.7, 16, 2.6], [0, d * 0.25, -d * 0.22])
      p.box(steel, [d * 8, 14, 13.5], [5.7, 5, 1.8], [0, d * 0.25, -d * 0.22])
      p.box(black, [d * 8, 14, 14.4], [3.4, 2.8, 1.3], [0, d * 0.25, -d * 0.22])
    }
  }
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

function arm(look: Look, d: number, facing: number, detailed: boolean) {
  const { role, trim, light: tint } = look
  const p = new Part(detailed)
  const pad = sleeve(p, look, d)
  if (d * facing < 0) sleeveBadge(p, look.side === 'runner', pad, d)
  if (role === 'vanguard' && d === 1) baton(p)
  else if (role !== 'vanguard') tool(p, role, tint, trim, d, look.variant)
  if (d === -1 && (role === 'swift' || role === 'swallow')) pass(p, role === 'swallow')
  return p
}

function leg(look: Look, d: number, detailed: boolean) {
  const p = new Part(detailed)
  fitBoot(p, look, d)
  return p
}

export function createFigure(
  role: string,
  skin?: string,
  view: 'board' | 'showcase' = 'showcase',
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
  const detailed = view === 'showcase'
  const material = miniatureMaterial()
  const { shape, blink } = head(look, detailed)
  const face = shape.mesh(material),
    torso = body(look, detailed).mesh(material)
  rig.add(face, torso)
  const arms = both.map((d) => arm(look, d, pose.facing, detailed).mesh(material)),
    legs = both.map((d) => leg(look, d, detailed).mesh(material))
  for (let i = 0; i < 2; i++) {
    arms[i].position.set(both[i] * 16, 43, 0)
    legs[i].position.set(both[i] * 8, 23.7, 0)
    rig.add(arms[i], legs[i])
  }
  const phase = Object.keys(roles).indexOf(role) * 1.46
  const interval = 4.2 + Math.sin(phase) * 0.81
  function animate(t: number, moving: boolean) {
    if (blink) {
      const elapsed = (t % interval) - interval * 0.6
      // Quick close, short pause, then ease back open.
      const openness = elapsed < 0 ? -elapsed / 0.085 : (elapsed - 0.036) / 0.13
      blink(
        face.geometry.attributes.position as THREE.BufferAttribute,
        1 - THREE.MathUtils.smoothstep(openness, 0, 1),
      )
    }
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
