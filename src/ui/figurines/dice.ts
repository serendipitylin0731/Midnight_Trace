import { MathUtils, type Material, type Mesh } from 'three'
import { Part } from '../figurePart'
import { ink, type V } from './tubes'

// Roll around the center of each die. The lower toss lands first; both
// return to the exact palm anchors before the wrist drops to its rest pose.
export function diceTrick(hand: Mesh, detailed: boolean, material: Material) {
  const dice = [-1, 1].map((d) => {
    const p = new Part(detailed)
    p.finish('metal', () => p.box(0xffbf3e, [0, 0, 0], [6.5, 6.5, 6.5], [0, 0, 0], 0.11))
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const count = side < 0 ? [5, 6, 3][k] : [2, 1, 4][k]
        const pip = (a: number, b: number) => {
          const point: V = [0, 0, 0]
          point[k] = side * 3.21
          point[(k + 1) % 3] = a * 1.6
          point[(k + 2) % 3] = b * 1.6
          const r = count === 1 ? 1.12 : 0.69
          const size: V = [r, r, r]
          size[k] = 0.24
          p.oval(count === 1 ? 0xc01e31 : ink, point, size)
        }
        if (count % 2) pip(0, 0)
        if (count > 1) {
          pip(-1, -1)
          pip(1, 1)
        }
        if (count >= 4) {
          pip(1, -1)
          pip(-1, 1)
        }
        if (count === 6) {
          pip(-1, 0)
          pip(1, 0)
        }
      }
    }
    const die = p.mesh(material)
    hand.add(die)
    return { die, d }
  })
  return (t: number, weight: number) => {
    for (const { die, d } of dice) {
      const u = MathUtils.clamp((t - 0.29) / (d < 0 ? 0.49 : 0.418), 0, 1)
      const lift = 4 * u * (1 - u) * weight
      const angle = u === 1 ? 0 : Math.PI * 2 * u
      die.position.set(2.18 + d * 3.8 + lift * (d * 3.9 - 7), 6.1 + (d < 0 ? 33 : 24) * lift, 2.24 + lift * 2)
      die.rotation.set(angle * d, d * 0.12 + angle, 0.14 + lift * d * 1.2)
    }
  }
}
