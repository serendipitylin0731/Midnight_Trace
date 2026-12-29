import { Vector3 } from 'three'
import type { Look } from '../appearance'
import type { V } from './tubes'

// Two independent grip targets relative to each shoulder, then stance width
// and fore-aft offset at the boots. Negative x is the actor's right hand.
type Pose = [right: V, left: V, width: number, stride: number]
const marks: Record<string, Pose> = {
  swift: [[2, -15, 30], [-2, -28, 16], 18, 22],
  guide: [[10, -27, 19], [21, 20, 40], 13, -10],
  lucky: [[0, -3, 25], [-1, 12, 10], 8, 5],
  medic: [[18, -25, 22], [-6, -38, 25], 15, -21],
  scout: [[14, -31, 25], [-4, 13, 14], 19, 16],
  comet: [[2, -48, -22], [-17, -18, 25], 18, 19],
  skater: [[-27, -39, -18], [0, -24, 18], 24, -21],
  kite: [[2, 1, 28], [-8, -35, 16], 8, 6],
  pilot: [[-1, -50, 1], [7, 4, 21], 10, 4],
  ink: [[11, -19, 20], [17, -34, 24], 6, -9],
  bridge: [[0, 18, 12], [-1, -38, 5], 15, -8],
  compass: [[8, -30, 23], [-9, -25, 21], 9, -15],
  ferry: [[4, -43, 14], [-5, -15, 19], 14, 12],
  amber: [[13, -33, 18], [-2, 5, 20], 5, -11],
  lark: [[-17, -40, -7], [1, 1, 24], 8, -15],
  mint: [[-2, -5, 21], [17, -46, -6], 13, 10],
  dealer: [[1, -39, 15], [12, -10, 24], 10, -12],
  bandage: [[5, -31, 31], [1, -7, 24], 19, -17],
  swallow: [[4, -18, 26], [8, -49, -15], 22, 16],
  lamp: [[-6, -25, 14], [10, -12, 24], 9, -9],
  clock: [[-1, -6, 26], [4, -43, -17], 11, 10],
  moon: [[14, -36, 25], [-12, -36, 24], 5, 11],
  rime: [[-3, -27, 24], [17, -43, -18], 18, -18],
  crane: [[12, -40, 14], [9, -1, 24], 6, -11],
  tide: [[-1, -19, 24], [4, -42, 28], 21, -23],
  hound: [[-11, -44, -16], [1, -13, 26], 15, -24],
  dispatch: [[11, -17, 23], [-13, -18, 22], 7, -10],
  ace: [[5, -11, 27], [10, -44, -5], 14, 23],
  guard: [[-2, -39, 22], [7, -6, 23], 18, -15],
  radar: [[12, -30, 20], [5, -7, 23], 7, -8],
  lynx: [[10, -18, 26], [-5, -20, 17], 13, 21],
  ram: [[5, -7, 29], [-3, -4, 27], 23, -20],
  vanguard: [[-9, -44, -8], [8, -22, 17], 22, -19],
  falcon: [[-15, -38, -21], [0, -16, 31], 18, 18],
  matrix: [[14, -15, 23], [-11, -22, 24], 19, 10],
  helm: [[1, 18, 12], [-4, -44, -1], 7, 14],
  sleeper: [[-3, -46, 17], [-1, -39, 8], 13, 11],
  engineer: [[-2, -40, 6], [5, 1, 21], 13, -12],
  judge: [[4, -8, 22], [2, -24, 23], 10, -6],
  fox: [[7, -17, 25], [13, -37, -14], 8, -7],
  doctor: [[-3, 0, 20], [3, -42, -4], 7, 8],
  heart: [[-14, -43, 3], [2, 0, 19], 5, -9],
  bastion: [[-1, -45, 5], [-3, -16, 27], 20, -13],
  copper: [[18, -16, 22], [-11, -25, 21], 16, 13],
  flame: [[4, -11, 20], [8, -38, 13], 21, 17],
  outpost: [[8, 2, 20], [2, -44, 19], 15, 11],
  infra: [[3, 10, 11], [7, -45, -13], 17, -18],
  nova: [[-8, -43, -15], [-8, -12, 24], 15, -20],
  sonar: [[9, -22, 17], [-1, 15, 4], 10, -7],
  lens: [[15, -7, 27], [-13, -11, 28], 9, -10],
  courier: [[1, -9, 20], [4, -48, 7], 8, 9],
  sunrise: [[13, -9, 20], [7, -51, 1], 11, 10],
  tracker: [[0, -38, 5], [1, 17, 11], 10, -7],
  violet: [[8, 9, 7], [10, -41, 16], 8, 6],
  'skin-lucky': [[9, 12, 6], [-4, -11, 24], 9, 10],
  'skin-scout': [[5, 15, 13], [2, -24, 21], 11, 12],
  'skin-ace': [[13, -22, 24], [2, 1, 17], 7, 9],
  'skin-radar': [[1, 18, 13], [-7, -22, 21], 10, 4],
}
export function stanceMarks(look: Look) {
  return marks[look.variant ?? look.role]
}

// Solve the triangle for a bent elbow. Raise the elbow outwards on a
// salute so the forearm doesn't travel through the side of the head.
export function reach(look: Look, side: number) {
  const goal = new Vector3(...stanceMarks(look)[side < 0 ? 0 : 1])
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
