import { Vector3 } from 'three'
import type { Part } from '../figurePart'

export type V = [number, number, number]
export type Row = [along: number, radius: number, depth: number, tint: number, offset?: number, fold?: number]
export const ink = 0x070d1b,
  black = 0x141324,
  coal = 0x252435,
  faded = 0x403d51,
  blue = 0x213ba7,
  navy = 0x111a54,
  bright = 0x405cd4,
  white = 0xeeeaf6,
  silver = 0xc0bed2,
  brass = 0xb58042,
  gold = 0xffab3d,
  skin = 0xf9b895
// A local basis for each segment. The seam on the front of the limb is at angle zero.
export function axis(from: V, to: V) {
  const a = new Vector3(...from),
    dir = new Vector3(...to).sub(a)
  const length = dir.length()
  dir.normalize()
  const x = new Vector3(0, 0, 1).cross(dir).normalize()
  const z = dir.clone().cross(x)
  const at = (t: number, u = 0, v = 0): V => [
    a.x + dir.x * t + x.x * u + z.x * v,
    a.y + dir.y * t + x.y * u + z.y * v,
    a.z + dir.z * t + x.z * u + z.z * v,
  ]
  return { at, length }
}
export function fabric(p: Part, frame: ReturnType<typeof axis>, rows: Row[], n = 24) {
  const count = p.detailed ? n : Math.max(8, Math.floor(n * 0.5))
  const { at } = frame
  const first = p.positions.length / 3
  for (const [i, [t, w, h, tint, dz = 0, f = 0]] of rows.entries()) {
    const k = p.positions.length / 3
    for (let j = 0; j < count; j++) {
      const a = (Math.PI * 2 * j) / count
      const crease =
        f *
        (0.48 * Math.cos(3 * a + 0.42 * t) +
          0.25 * Math.sin(a * 6 + t * 0.2) +
          0.28 * Math.sin(a * 2 + 0.45 * t))
      const point = at(
        t + f * (Math.sin(a + t * 0.23) * 1.33 + Math.cos(3 * a - 0.12 * t) * 0.78),
        Math.sin(a) * (w + crease),
        dz + Math.cos(a) * (h + crease),
      )
      p.point(...point, tint)
      if (i) p.join(k - count, k, j, count, true)
    }
  }
  const last = p.positions.length / 3 - count
  for (let i = 1; i < count - 1; i++)
    p.faces.push(first, first + i, first + i + 1, last, last + i + 1, last + i)
}
export function cord(p: Part, tint: number, r: number, path: V[], edge = 0) {
  p.stroke(
    tint,
    path.map(([x, y, z]) => [x, y, z, r]),
    1,
    edge,
    6,
  )
}
export function seam(p: Part, tint: number, path: V[], r = 0.07) {
  if (!p.detailed) return
  for (let i = 1; i < path.length; i++) {
    const a = new Vector3(...path[i - 1]),
      b = new Vector3(...path[i])
    const n = Math.max(1, Math.round(a.distanceTo(b) / 0.76))
    for (let j = 0; j < n; j++)
      cord(p, tint, r, [
        a
          .clone()
          .lerp(b, j / n)
          .toArray(),
        a
          .clone()
          .lerp(b, (j + 0.64) / n)
          .toArray(),
      ])
  }
}
