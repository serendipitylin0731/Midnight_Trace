import { Vector3 } from 'three'
import type { Look } from '../appearance'
import type { V } from './tubes'

// Two independent grip targets relative to each shoulder, then stance width
// and fore-aft offset at the boots. Negative x is the actor's right hand.
type Pose = [right: V, left: V, width: number, stride: number]
const marks: Record<string, Pose> = {
  swift: [[2, -11, 29], [-2, -21, 15], 18, 22],
  guide: [[9, -20, 18], [18, 15, 37], 13, -10],
  lucky: [[0, -2, 26], [7, 15, 12], 8, 5],
  medic: [[16, -19, 21], [-5, -28, 20], 15, -21],
  scout: [[12, -23, 20], [7, 17, 12], 19, 16],
  comet: [[2, -36, -17], [-15, -14, 24], 18, 19],
  skater: [[-24, -29, -14], [0, -18, 17], 24, -21],
  kite: [[2, 1, 28], [-7, -26, 13], 8, 6],
  pilot: [[-1, -38, 1], [22, -4, 20], 10, 4],
  ink: [[10, -14, 19], [15, -26, 19], 6, -9],
  bridge: [[-7, 26, 20], [-1, -28, 4], 15, -8],
  compass: [[7, -22, 18], [-8, -19, 20], 9, -15],
  ferry: [[4, -32, 11], [10, -13, 22], 14, 12],
  amber: [[11, -25, 14], [-2, 4, 26], 5, -11],
  lark: [[-15, -30, -6], [1, 1, 26], 8, -15],
  mint: [[-2, -4, 26], [15, -34, -5], 13, 10],
  dealer: [[1, -29, 12], [11, -8, 23], 10, -12],
  bandage: [[4, -23, 24], [1, -5, 26], 19, -17],
  swallow: [[4, -14, 25], [7, -37, -12], 22, 16],
  lamp: [[-5, -19, 13], [9, -9, 23], 9, -9],
  clock: [[-1, -4, 26], [4, -32, -13], 11, 10],
  moon: [[14, -28, 28], [-12, -28, 27], 5, 11],
  rime: [[-3, -20, 23], [15, -32, -14], 18, -18],
  crane: [[11, -30, 11], [8, -1, 26], 6, -11],
  tide: [[-1, -14, 23], [4, -32, 22], 21, -23],
  hound: [[-10, -33, -13], [1, -10, 25], 15, -24],
  dispatch: [[11, -13, 26], [-13, -14, 25], 7, -10],
  ace: [[4, -8, 26], [9, -33, -4], 14, 23],
  guard: [[-2, -29, 17], [6, -4, 26], 18, -15],
  radar: [[11, -22, 16], [4, -5, 26], 7, -8],
  lynx: [[9, -14, 25], [-4, -15, 16], 13, 21],
  ram: [[4, -5, 29], [-3, -3, 27], 23, -20],
  vanguard: [[-8, -33, -6], [7, -16, 16], 22, -19],
  falcon: [[-13, -28, -17], [0, -12, 30], 18, 18],
  matrix: [[14, -12, 26], [-11, -17, 27], 19, 10],
  helm: [[-7, 26, 20], [-4, -33, -1], 7, 14],
  sleeper: [[-3, -34, 13], [-1, -29, 6], 13, 11],
  engineer: [[-2, -30, 5], [4, 1, 26], 13, -12],
  judge: [[4, -6, 26], [2, -18, 22], 10, -6],
  fox: [[6, -13, 24], [11, -28, -11], 8, -7],
  doctor: [[-3, 0, 26], [3, -32, -3], 7, 8],
  heart: [[-12, -32, 2], [2, 0, 26], 5, -9],
  bastion: [[-1, -34, 4], [-3, -12, 26], 20, -13],
  copper: [[18, -12, 25], [-11, -20, 24], 16, 13],
  flame: [[4, -8, 19], [7, -28, 10], 21, 17],
  outpost: [[7, 2, 26], [2, -33, 15], 15, 11],
  infra: [[-7, 13, 22], [6, -34, -10], 17, -18],
  nova: [[-7, -32, -12], [-7, -9, 23], 15, -20],
  sonar: [[8, -16, 16], [7, 19, 12], 10, -7],
  lens: [[15, -5, 33], [-13, -9, 33], 9, -10],
  courier: [[1, -7, 26], [4, -36, 6], 8, 9],
  sunrise: [[11, -7, 26], [6, -38, 1], 11, 10],
  tracker: [[0, -28, 4], [7, 25, 20], 10, -7],
  violet: [[-7, 12, 12], [9, -31, 13], 8, 6],
  'skin-lucky': [[-7, 15, 22], [-4, -8, 23], 9, 10],
  'skin-scout': [[-7, 19, 22], [2, -18, 20], 11, 12],
  'skin-ace': [[11, -16, 23], [2, 1, 26], 7, 9],
  'skin-radar': [[-7, 26, 20], [-6, -16, 20], 10, 4],
  'skin-nova': [[-17, 3, 24], [-5, -19, 19], 7, -10],
  'skin-mint': [[5, -7, 17], [14, 11, 21], 14, 17],
  'skin-clock': [[-5, -25, 22], [-3, -26, 11], 17, -12],
  'skin-dealer': [[6, -17, 31], [-4, -23, 16], 14, 13],
  'skin-lens': [[-17, 9, 22], [-11, -26, 17], 9, -14],
  'skin-engineer': [[8, -21, 27], [-5, -21, 27], 12, 8],
  'skin-crane': [[-7, -31, 9], [17, 0, 26], 7, 9],
  'skin-guide': [[-9, 7, 24], [4, -20, 24], 17, -16],
  'skin-ink': [[6, -3, 27], [6, -29, 17], 11, 12],
  'skin-fox': [[-11, 0, 26], [18, -31, -6], 9, 11],
  'skin-copper': [[-10, 14, 22], [2, -9, 28], 19, -14],
  'skin-dispatch': [[-8, -6, 27], [8, 19, 4], 10, 8],
}
// Resting grips are in the shorter rig's coordinate system. Sleeve patterns
// are cut at their original length and fitted along the shoulder and elbow.
export const sleeveLength = 0.755
export function stanceMarks(look: Look) {
  return marks[look.variant ?? look.role]
}

// Solve the triangle for a bent elbow. Raise the elbow outwards on a
// salute so the forearm doesn't travel through the side of the head.
export function reach(look: Look, side: number) {
  const goal = new Vector3(...stanceMarks(look)[side < 0 ? 0 : 1]).divideScalar(sleeveLength)

  const dir = goal.clone().normalize()
  const upper = 28.5,
    lower = 32
  const along = (upper ** 2 + goal.lengthSq() - lower ** 2) / (2 * goal.length())
  const spread = goal.y > 4 ? 1.03 : goal.x * side < -7 ? 1.41 : 0.56
  const pole = new Vector3(side * spread, -1, goal.y < -32 ? -0.82 : -0.27)
  pole.addScaledVector(dir, -pole.dot(dir)).normalize()
  const elbow = dir
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)))
  const grip = goal.sub(elbow)
  return { elbow: elbow.toArray(), grip: grip.toArray(), wrist: grip.clone().multiplyScalar(0.765).toArray() }
}
