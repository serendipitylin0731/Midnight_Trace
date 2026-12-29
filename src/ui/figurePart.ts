import * as THREE from 'three'
import { surface, type Finish } from './miniatureMaterial'
type V = [number, number, number]
type Knot = [number, number, number, number]
const ink = 0x070d1b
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
const tau = Math.PI * 2
const colors = new Map<number, THREE.Color>()

// Each rigid part is a single indexed mesh. Inverted outlines share its draw call.
export class Part {
  constructor(readonly detailed = true) {}
  positions: number[] = []
  colors: number[] = []
  faces: number[] = []
  private finishes: number[] = []
  private flex?: number[]
  // Tag only the free ends of hair and fabric. A positive weight marks hair,
  // a negative one marks cloth. Rigid parts need no per-frame buffer writes.
  flow(kind: 'hair' | 'cloth', root: number, tip: number, draw: () => void, axis: 'x' | 'y' | 'z' = 'y') {
    const start = this.positions.length / 3
    draw()
    const k = axis === 'x' ? 0 : axis === 'y' ? 1 : 2
    const weights = (this.flex ??= [])
    const sign = kind === 'hair' ? 127 : -127
    for (let i = start; i < this.positions.length / 3; i++) {
      const r = THREE.MathUtils.clamp((this.positions[i * 3 + k] - root) / (tip - root || 1), 0, 1)
      weights[i] = Math.round(sign * r * r)
    }
  }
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
    const weights = new Int8Array(this.positions.length / 3)
    if (this.flex) weights.set(this.flex)
    g.setAttribute('flex', new THREE.BufferAttribute(weights, 1, true))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, material)
    mesh.castShadow = true
    return mesh
  }
}
