import { Euler, MathUtils, Quaternion, Vector3, type Mesh } from 'three'
import type { Cue } from './gesture'

// In the bind pose, a and b are shoulder→elbow and elbow→grip in the
// torso frame. Parallel transport the elbow pole, then solve the two fixed
// lengths analytically. Keep the wrist free to aim a tool or hold it level.
export function armSolver(root: Mesh, end: Mesh, hand: Mesh, cue: Cue) {
  const a = end.position.clone(),
    b = hand.position.clone()
  const upper = a.length(),
    lower = b.length()
  const rest = a.clone().add(b)
  const dir = rest.clone().normalize()
  const pole = a.clone().addScaledVector(dir, -dir.dot(a)).normalize()
  const baseA = a.normalize(),
    baseB = b.normalize()
  const aim = new Vector3(),
    elbow = new Vector3(),
    fore = new Vector3()
  const lift = new Quaternion(),
    bend = new Quaternion(),
    wrist = new Quaternion(),
    angles = new Euler()
  const [x, y, z, roll = 0, pitch = 0, yaw = 0] = cue
  const rad = Math.PI / 180
  return (torso: Quaternion, amount: number, twist: number, sweep: number) => {
    const length = MathUtils.clamp(
      aim.set(rest.x + x * amount + sweep, rest.y + y * amount, rest.z + z * amount).length(),
      Math.abs(upper - lower) + 0.1,
      upper + lower - 0.1,
    )
    aim.normalize()
    const along = (upper * upper + length * length - lower * lower) / (2 * length)
    lift.setFromUnitVectors(dir, aim)
    elbow
      .copy(pole)
      .applyQuaternion(lift)
      .multiplyScalar(Math.sqrt(Math.max(0, upper * upper - along * along)))
      .addScaledVector(aim, along)
    fore.copy(aim).multiplyScalar(length).sub(elbow).normalize()
    lift.setFromUnitVectors(baseA, elbow.normalize())
    bend.setFromUnitVectors(baseB, fore)
    wrist.setFromEuler(angles.set(rad * pitch * amount, rad * yaw * amount, rad * roll * twist))
    root.quaternion.multiplyQuaternions(torso, lift)
    end.quaternion.multiplyQuaternions(lift.invert(), bend)
    hand.quaternion.multiplyQuaternions(bend.invert(), wrist)
  }
}
