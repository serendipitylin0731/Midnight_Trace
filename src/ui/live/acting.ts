import { Euler, Matrix4 } from 'three'
import type { Performance } from '../skinSeries'
import { step, turn, type Brush, type Point } from './paint'

// Joint positions are in the bind pose of each costume, in the original
// 1024 x 1536 illustration space. Positive z points towards the camera.
export enum Joint {
  Root,
  Spine,
  Head,
  Hair,
  Ends,
  Shoulder,
  Elbow,
  Wrist,
  Index,
  Knuckle,
  Sleeve,
  FarShoulder,
  FarElbow,
  Prop,
  Hem,
}
export const boneCount = Joint.Hem + 1
export const duration = 4.5
export const period = 12.8
const rad = Math.PI / 180
const pulse = (s: number, a: number, b: number, c: number, d: number) =>
  step((s - a) / (b - a)) * (1 - step((s - c) / (d - c)))
const {
  Root,
  Spine,
  Head,
  Hair,
  Ends,
  Shoulder,
  Elbow,
  Wrist,
  Index,
  Knuckle,
  Sleeve,
  FarShoulder,
  FarElbow,
  Prop,
  Hem,
} = Joint

export class Acting {
  readonly bones = Array.from({ length: boneCount }, () => new Matrix4())
  private euler = new Euler()
  private offset = new Matrix4()
  constructor(readonly kind: Performance) {}
  // Local rotations about a fixed attachment, composed with the parent's
  // world transform. A bend in the shoulder carries the hand and fingers.
  private joint(id: Joint, parent: Joint, x: number, y: number, z: number, roll: number, pitch = 0, yaw = 0) {
    this.bones[id]
      .makeRotationFromEuler(this.euler.set(pitch * rad, yaw * rad, roll * rad, 'ZXY'))
      .multiply(this.offset.makeTranslation(-x, -y, -z))
      .premultiply(this.offset.makeTranslation(x, y, z))
      .premultiply(this.bones[parent])
  }
  pose(t: number, s: number) {
    const breathe = Math.sin(t * 1.77),
      sway = Math.sin(t * 1.14)
    const dip = pulse(s, 0, 0.53, 0.55, 1.14)
    const lift = pulse(s, 0.54, 1.41, 1.66, 3.65)
    const follow = pulse(s, 0.86, 1.83, 2.27, 3.86)
    const settle = pulse(s, 2.55, 3.49, 3.52, 4.48)
    const crane = this.kind === 'origami'
    const dir = crane ? 1 : -1
    const weight = dir * (1.3 * sway + 5 * dip - 9 * follow)
    this.bones[Root].makeTranslation(weight, 0, 0)
    this.joint(
      Spine,
      Root,
      crane ? 578 : 532,
      crane ? 940 : 1050,
      0,
      dir * (0.72 * sway + 2.2 * dip - 3.65 * follow + 0.88 * settle),
      2.2 * breathe - 3 * dip + 3.5 * lift,
      dir * (1.1 * sway + 4 * follow),
    )
    this.bones[Spine].elements[13] += -5.1 * breathe + 10 * dip - 9 * lift + 4.3 * settle
    if (crane) {
      this.crane(t, s, dip, lift, follow, settle)
      const flight = Math.max(0, (s - 0.49) / 3.75)
      this.prop.lift = step(flight * 2.6) * (1 - step((flight - 0.52) / 0.48))
      this.prop.angle = this.prop.lift * Math.sin(flight * turn)
    } else {
      this.nova(t, s, dip, lift, follow, settle)
      this.prop.lift = pulse(s, 0, 0.98, 2.44, 3.83)
      this.prop.angle = step((s - 0.23) / 3.1) * turn
    }
    this.transition(s)
    return this
  }
  // A new cue can arrive mid-gesture. Crossfade the joint transforms,
  // not two images, so every point shared by two limbs stays connected.
  readonly prop = { lift: 0, angle: 0 }
  private previous?: { bones: Matrix4[]; lift: number; angle: number }
  restart() {
    this.previous = { ...this.prop, bones: this.bones.map((b) => b.clone()) }
  }
  private transition(s: number) {
    if (!this.previous) return
    if (s >= 0.36) {
      this.previous = undefined
      return
    }
    const mix = step(s / 0.36)
    this.prop.lift += (this.previous.lift - this.prop.lift) * (1 - mix)
    const delta = this.previous.angle - this.prop.angle
    // Return from the closest side of the orbit when the player taps again.
    this.prop.angle += (delta - Math.round(delta / turn) * turn) * (1 - mix)
    for (let j = 0; j < boneCount; j++) {
      const start = this.previous.bones[j].elements
      const end = this.bones[j].elements
      for (let k = 0; k < 16; k++) end[k] = start[k] + (end[k] - start[k]) * mix
    }
  }
  private crane(t: number, s: number, dip: number, lift: number, follow: number, settle: number) {
    const wave = Math.sin(t * 1.58),
      nod = Math.sin(t * 2.22 - 0.42)
    const glance = pulse(s, 5.9, 6.8, 7.76, 8.66)
    const flick = pulse(s, 0.64, 1.14, 1.24, 1.93)
    // Look down at the palm before launching the bird, then follow it.
    this.joint(
      Head,
      Spine,
      483,
      378,
      40,
      1.48 * nod + 3.8 * dip - 8.4 * follow + 2.1 * settle + 4.2 * glance,
      1.1 * wave + 4 * dip - 3 * follow,
      1.3 * wave + 4 * follow - 6 * glance,
    )
    this.joint(Hair, Head, 419, 174, 25, 1.35 * Math.sin(t * 1.95 - 0.71) + 5.5 * lift - 3.1 * follow)
    this.joint(
      Ends,
      Hair,
      238,
      267,
      -15,
      2.8 * Math.sin(t * 1.95 - 1.55) + 7 * follow - 4 * settle,
      0,
      3 * wave,
    )
    this.bones[Ends].elements[12] += 43 * follow
    this.bones[Ends].elements[13] -= 38 * follow
    this.joint(
      Shoulder,
      Spine,
      605,
      558,
      -65,
      1.85 * wave + 9 * dip - 19 * lift - 2 * follow - 3.2 * glance,
      -1.2 * wave + 6 * lift,
      -5 * lift,
    )
    this.joint(
      Elbow,
      Shoulder,
      764,
      692,
      12,
      -3 * wave - 17 * dip + 19 * lift - 6 * flick + 2.5 * glance,
      -3 * wave - 7 * lift,
      2.1 * wave + 6 * dip - 7 * lift,
    )
    this.joint(
      Wrist,
      Elbow,
      837,
      452,
      94,
      2.9 * nod + 16 * dip - 16 * flick + 8 * follow - 4 * settle - 8 * glance,
      4.4 * wave - 10 * dip + 14 * flick,
      3 * nod - 5 * follow,
    )
    this.joint(
      Index,
      Wrist,
      923,
      438,
      116,
      2 * wave + 11 * dip - 8 * flick + 3.3 * follow,
      8 * dip - 7 * flick,
    )
    this.joint(Knuckle, Index, 964, 410, 123, 1.6 * nod + 6 * dip - 6 * flick)
    // The bell sleeve hangs from the elbow rather than rotating with the wrist.
    this.joint(
      Sleeve,
      Shoulder,
      764,
      692,
      12,
      -1.8 * wave - 8 * dip + 18 * lift + 4.8 * follow - 2 * settle,
      1.8 * wave - 4 * lift,
    )
    this.joint(FarShoulder, Spine, 314, 494, 31, 0.66 * wave - 1.1 * dip + 1.65 * follow)
    this.joint(FarElbow, FarShoulder, 235, 837, 74, -1.35 * wave - 2.2 * dip - 2.5 * lift)
    this.joint(
      Prop,
      FarElbow,
      55,
      1194,
      125,
      2.2 * nod + 4 * flick - 4.2 * follow + 3.2 * glance,
      2 * wave,
      5 * follow,
    )
    this.joint(Hem, Root, 556, 894, 12, 0.85 * wave + 1.8 * follow - 1.3 * settle)
  }
  private nova(t: number, s: number, dip: number, lift: number, follow: number, settle: number) {
    const wave = Math.sin(t * 1.51),
      nod = Math.sin(t * 2.45 - 0.52)
    const glance = pulse(s, 5.9, 6.8, 7.76, 8.66)
    const draw = pulse(s, 0.35, 0.93, 1.02, 1.62)
    const swipe = pulse(s, 1.06, 1.73, 1.85, 2.81)
    const release = pulse(s, 1.89, 2.59, 2.66, 3.72)
    this.joint(
      Head,
      Spine,
      644,
      431,
      40,
      -1.74 * nod - 4.4 * dip + 7.6 * follow - 2.35 * settle - 3.8 * glance,
      1.4 * wave - 4 * dip + 4.8 * follow,
      1.7 * wave - 4.8 * swipe + 6 * glance,
    )
    this.joint(Hair, Head, 711, 336, 20, 1.45 * Math.sin(t * 2 - 0.8) - 5.8 * lift + 2 * follow)
    this.joint(
      Ends,
      Hair,
      851,
      312,
      -6,
      3.45 * Math.sin(t * 2 - 1.68) - 4.4 * follow + 6.4 * settle,
      3.4 * wave,
      -3 * swipe,
    )
    this.bones[Ends].elements[12] -= 22 * follow
    // Draw a small clockwise arc with the raised index finger, flick left,
    // then let the elbow drop while the brass rings coast.
    this.joint(
      Shoulder,
      Spine,
      418,
      556,
      -44,
      -1.95 * wave - 6.8 * dip + 12.8 * lift - 3 * release + 3.2 * glance,
      3 * wave + 6 * swipe,
      3 * draw,
    )
    this.joint(
      Elbow,
      Shoulder,
      243,
      789,
      32,
      3.6 * wave + 10 * dip - 2.8 * lift + 6 * draw - 8 * swipe + 6 * release,
      -2.2 * wave - 6 * dip + 7 * swipe,
      3 * wave + 5 * swipe,
    )
    this.joint(
      Wrist,
      Elbow,
      151,
      592,
      117,
      2.38 * nod - 6.6 * dip + 12 * draw - 14 * swipe + 5 * release - 6 * glance,
      3.7 * wave - 11 * swipe,
      -4 * nod + 8 * draw,
    )
    this.joint(
      Index,
      Wrist,
      160,
      462,
      138,
      2.4 * wave + 7.4 * draw - 12 * swipe + 6 * release,
      -5 * dip + 11 * swipe,
    )
    this.joint(Knuckle, Index, 154, 411, 149, 1.9 * nod + 6 * draw - 6 * swipe)
    this.joint(Sleeve, Elbow, 181, 710, 62, 1.1 * wave - 3.7 * draw + 4 * release)
    this.joint(FarShoulder, Spine, 817, 570, -43, -0.86 * wave + 2.7 * dip - 2 * follow)
    this.joint(
      FarElbow,
      FarShoulder,
      927,
      875,
      38,
      1.9 * wave - 3.7 * dip + 3.8 * follow - 2.8 * glance,
      2 * wave - 5 * lift,
    )
    this.joint(Prop, FarElbow, 853, 849, 117, -0.72 * nod - 2.8 * follow, 1.9 * nod, 3.8 * follow)
    this.joint(Hem, Root, 527, 969, -39, 1.2 * wave - 2.8 * follow + 1.4 * settle)
  }
  at(id: Joint, x: number, y: number, z = 0): Point {
    const m = this.bones[id].elements
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13]]
  }
  // Project a decal in its own joint's plane with the same camera as the mesh.
  attach(g: Brush, id: Joint, z = 0) {
    const m = this.bones[id].elements
    g.transform(m[0], m[1], m[4], m[5], m[12] + m[8] * z, m[13] + m[9] * z)
  }
}
