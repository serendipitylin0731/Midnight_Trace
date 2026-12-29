import { complexion } from '../figurineFace'
import * as THREE from 'three'
import { Part } from '../figurePart'
import type { Look } from '../appearance'
import { stance } from '../stances'
import { wardrobe } from '../wardrobe'
import { swiftJacket } from './jacket'
import { swiftHood } from './hood'
import { swiftFace } from './face'
import { stanceMarks, sleeveLength } from './pose'
import { trousers, shoe, segment as trouserLength, hips } from './trousers'
import { sleeve } from './sleeve'
import { inkMaterial } from '../miniatureMaterial'
import { axis, fabric, type V } from './tubes'
import { coat } from './coats'
import { timeline } from './gesture'
import { armSolver } from './reach'
import { diceTrick } from './dice'
import { festivalSash } from './lantern'
import { skinSeries } from '../skinSeries'

type FaceBuilder = (look: Look, detailed: boolean) => { shape: Part; blink?: ReturnType<typeof swiftFace> }
type Equipment = (p: Part, look: Look, d: number) => void

const lightFrame = new Set(
  'lucky comet ink compass amber mint swallow lamp moon crane hound dispatch radar lynx falcon helm engineer judge doctor heart flame infra nova lens'.split(
    ' ',
  ),
)
const strongFrame = new Set('bridge guard ram tide matrix bastion copper sonar'.split(' '))

// Compact proportions keep a full-sized grip and outsole. Shorten the
// fabric along each bone before baking normals, so bends stay circular.
const segment = 24.5
const coatLength = 0.76
function fitSleeve(p: Part, joint: V) {
  const dir = new THREE.Vector3(...joint).normalize()
  const v = p.positions
  for (let i = 0; i < v.length; i += 3) {
    const delta = (sleeveLength - 1) * (v[i] * dir.x + v[i + 1] * dir.y + v[i + 2] * dir.z)
    v[i] += delta * dir.x
    v[i + 1] += delta * dir.y
    v[i + 2] += delta * dir.z
  }
  return new THREE.Vector3(...joint).multiplyScalar(sleeveLength).toArray()
}
export function actor(look: Look, detailed: boolean, head: FaceBuilder, gear: Equipment) {
  const { role, variant } = look
  const courier = role === 'swift' && !variant
  const pose = stance(role, variant)
  const facing = pose.facing
  const build = lightFrame.has(role) ? 0.86 : strongFrame.has(role) ? 1.15 : 1
  const skin = courier
    ? 0xffc7a8
    : complexion(
        role,
        wardrobe(role)?.skin ?? (role === 'guide' ? 0xa3624a : role === 'radar' ? 0xcb8565 : 0xffbf95),
      )
  const part = () => new Part(detailed)
  const model = new THREE.Group(),
    rig = new THREE.Group()
  model.add(rig)
  const material = inkMaterial(detailed)
  const id = variant ?? role
  const { action, auto, sample, seed } = timeline(id)
  const jacket = part()
  hips(jacket, look, build)
  const { shape, blink } = courier ? courierHead(part()) : head(look, detailed)
  if (courier) swiftJacket(jacket)
  else coat(jacket, look, build)
  if (variant && skinSeries(variant) === 'lantern') festivalSash(jacket, variant, build)
  fabric(jacket, axis([0, 72, 0], [0, 51, 0]), [
    [1, 5 * build, 5.25, skin],
    [7, 5.36 * build, 5.38, skin],
    [14, 5.54 * build, 5.74, skin],
    [18.5, 7.64 * build, 6.61, skin],
    [20, 9 * build, 8, skin],
  ])
  const face = shape.mesh(material),
    torso = jacket.mesh(material)
  // The hooded courier uses a centimetre face sculpt. The other heads
  // share a larger modelling grid, with the eyes at the same local origin.
  if (courier) face.scale.set(2.11, 1.79, 1.87)
  else face.scale.set(0.89, 0.863, 0.82)
  torso.geometry.scale(1, coatLength, 1)
  rig.add(face, torso)
  function limb(build: (p: Part, child: Part, d: number) => V, d: number) {
    const upper = part(),
      lower = part()
    const joint = build(upper, lower, d)
    const root = upper.mesh(material),
      end = lower.mesh(material)
    end.position.set(...joint)
    root.add(end)
    rig.add(root)
    return { root, end }
  }
  // The camera, crystal and handheld consoles are cradled in both hands.
  // Keep the wrists in the torso frame so each grip follows the same object.
  const braced = ['lens', 'moon', 'matrix', 'dispatch', 'copper', 'skin-engineer'].includes(id)
  const [rightGrip, leftGrip, width, depthStep] = stanceMarks(look)
  const stride = depthStep * 0.62
  const pairs = [-1, 1].map((d) => {
    const glove = part()
    // Tossed props pivot about their own center, independently of the palm.
    const rotating = id === 'skin-nova' && d < 0
    const prop = rotating || (d > 0 && action.rhythm === 'toss' && id !== 'dealer') ? part() : undefined
    const grip = new THREE.Vector3()
    const arm = limb((a, b, d) => {
      const joints = sleeve(a, b, glove, prop, d, look, build, skin, facing, gear)
      grip.set(...joints.grip)
      fitSleeve(b, joints.grip)
      return fitSleeve(a, joints.elbow)
    }, d)
    const hand = glove.mesh(material)
    hand.position.copy(grip).multiplyScalar(sleeveLength)
    hand.geometry.translate(-grip.x, -grip.y, -grip.z)
    arm.end.add(hand)
    const cue = d < 0 ? action.right : action.left
    const solve = armSolver(arm.root, arm.end, hand, cue)
    const roll = id === 'dealer' && d > 0 ? diceTrick(hand, detailed, material) : undefined
    const item = prop?.mesh(material)
    const center = new THREE.Vector3()
    if (item) {
      item.geometry.computeBoundingBox()
      item.geometry.boundingBox!.getCenter(center)
      item.geometry.translate(-center.x, -center.y, -center.z)
      center.sub(grip)
      hand.add(item)
    }
    const leg = limb((a, b, d) => trousers(a, b, d, look, build), d)
    leg.root.geometry.scale(1, segment / trouserLength, 1)
    leg.end.geometry.scale(1, segment / trouserLength, 1)
    leg.end.position.y = -segment
    const foot = part()
    shoe(foot, d, look)
    const boot = foot.mesh(material)
    boot.geometry.scale(1.24, 1, 0.91)
    boot.position.y = -segment
    leg.end.add(boot)
    const [, y, z] = d < 0 ? rightGrip : leftGrip
    const anchored = braced || (courier && d > 0)
    const amplitude = y > 4 && z < 18 ? 0.055 : y > -10 ? 0.26 : 0.62
    return { d, arm, leg, boot, anchored, amplitude, solve, hand, item, center, cue, roll }
  })
  const spread = width < 10 ? width * 0.52 : width * 0.63
  const shift = width < 10 ? 2.7 * Math.sign(stride) : 1.95 * Math.sign(stride)
  const crouch =
    role === 'skater'
      ? 9
      : role === 'lynx'
        ? 12
        : role === 'scout' && !variant
          ? 10
          : width >= 17
            ? 4.8
            : 0.85
  const drop = Math.sqrt((2 * segment - 0.54 * crouch) ** 2 - (spread + Math.abs(shift)) ** 2 - stride ** 2)
  const hip = Math.max(9.7, build * 8.9)
  const ankle = new THREE.Quaternion(),
    right = new THREE.Vector3(1, 0, 0)
  const stancePitch = courier ? 0.104 : pose.pitch * 0.52
  const yaw = pose.glance
  const cycle = 4.2 + Math.sin(pose.facing * 12) * 0.58
  const rad = Math.PI / 180
  const breathRate = 1.52 + 0.52 * seed
  const swayRate = 0.93 + 0.34 * seed
  const depth = lightFrame.has(role) ? 0.94 : 1.08
  function animate(t: number, moving: boolean, actionTime = auto(t), strength = 1) {
    const phase = t * 11.2,
      step = moving ? Math.sin(phase) : 0
    const motion = sample(moving ? 0 : actionTime, strength * (detailed ? 1 : 0.87))
    // Shorter inhalation, soft release. The chest leads the chin and the
    // head looks into a gesture before the torso follows.
    const air = t * breathRate
    const breath = moving ? 0 : depth * (Math.sin(air) + 0.115 * Math.sin(2 * air))
    const drift = moving ? 0 : Math.sin(swayRate * t)
    const weight = moving ? 0 : 0.92 * drift + 1.7 * Math.sign(action.body[1]) * motion.body
    const dip = motion.body * motion.body * (action.rhythm === 'jab' ? 2.45 : 0.96)
    const height = moving ? 2 * segment * Math.cos(0.41 * step) : drop - dip - 0.43 * Math.abs(weight)
    const hipY = 10 + height
    const swing = moving ? step * 0.127 : 0.023 * drift + rad * action.body[1] * motion.body
    const tilt = moving
      ? 0.139
      : (courier ? 0.142 : pose.lean * 1.08) - 0.013 * breath + rad * action.body[0] * motion.body
    const bank = (courier ? 0.046 : pose.tilt * 0.42) + 0.008 * drift + rad * action.body[2] * motion.body
    material.uniforms.wind.value = t * (2.58 + seed * 0.81)
    material.uniforms.stride.value = step
    material.uniforms.turn.value = motion.body * Math.sign(action.body[1]) + 0.25 * drift
    torso.position.set(weight, hipY + 0.43 * breath, 0)
    torso.scale.set(1 + 0.005 * breath, 1 + 0.012 * breath, 1 + 0.021 * breath)
    torso.rotation.set(tilt, swing, bank)
    face.position
      .set(0, (courier ? 65 : 64.2) + 0.74 * breath, 2.4)
      .applyQuaternion(torso.quaternion)
      .add(torso.position)
    // Keep the three-quarter view even for characters already looking far
    // over a shoulder. The sign follows their original artwork.
    const gaze =
      Math.sign(facing) *
      THREE.MathUtils.clamp(
        Math.sign(facing) *
          (facing + yaw + 0.038 * drift + swing * 0.34 + rad * action.head[1] * motion.head),
        rad * 13.5,
        rad * 53,
      )
    face.rotation.set(
      (detailed ? stancePitch : -0.23) + 0.019 * Math.sin(air - 0.24) + rad * action.head[0] * motion.head,
      gaze - facing,
      pose.tilt * 0.68 + 0.023 * Math.sin(air * 0.82) + rad * action.head[2] * motion.head,
    )
    if (blink) {
      const elapsed = (t % cycle) - cycle * 0.6
      const amount = elapsed < 0 ? -elapsed / 0.087 : (elapsed - 0.043) / 0.129
      blink(
        face.geometry.attributes.position as THREE.BufferAttribute,
        1 - THREE.MathUtils.smoothstep(amount, 0, 1),
      )
    }
    for (const { d, arm, leg, boot, anchored, amplitude, solve, hand, item, center, cue, roll } of pairs) {
      arm.root.position
        .set(d * 19.5 * build, 50 * coatLength + 0.76 * breath, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      const amount = d < 0 ? motion.reach : motion.other
      if (!moving) {
        const arc =
          cue[0] || cue[1] || cue[2]
            ? motion.arc * (action.rhythm === 'sweep' ? 5.4 : action.rhythm === 'sight' ? 2.3 : 1.1)
            : 0
        const relaxed = anchored ? 0 : breath * (d < 0 ? 0.48 : -0.34)
        solve(
          torso.quaternion,
          amount,
          id === 'ram' || id === 'skin-copper' ? amount : motion.twist,
          arc + relaxed,
        )
      } else {
        arm.root.rotation.set(tilt + (anchored ? 0 : -d * step * amplitude), swing, bank)
        arm.end.rotation.set(anchored ? 0 : amplitude * 0.21 * Math.sin(phase + 0.58), 0, 0)
        hand.quaternion.identity()
      }
      roll?.(moving ? 0 : actionTime / action.duration, strength)
      if (item) {
        if (id === 'skin-nova') {
          item.position.copy(center)
          item.position.y += 0.87 * breath + motion.reach * 2.9
          item.rotation.set(0.17, t * 0.85 + motion.reach * 1.39, 0.16 * Math.sin(t * 1.52))
        } else {
          const fly = motion.flight
          item.position.copy(center)
          item.position.y += fly * (id === 'pilot' ? 15 : id === 'crane' ? 16 : 20) + breath * 1.1
          item.position.x += fly * (id === 'crane' ? 7 : 2)
          item.position.z += 5 * fly
          item.rotation.set(
            -0.14 * fly,
            id === 'nova' ? Math.PI * 2 * motion.follow : 0.6 * fly,
            fly * Math.sin(13 * actionTime) * 0.13,
          )
        }
      }
      leg.root.position.set(d * hip + weight, hipY, 0)
      // Solve both hips to a shared height. The planted foot stays horizontal
      // while the other knee bends and the heel lifts into the recovery step.
      const flex = moving ? Math.max(0, -d * Math.cos(phase)) : 0
      const lateral = shift + d * spread - weight
      const bend = moving ? 0 : Math.acos(Math.min(1, Math.hypot(lateral, height, stride) / (2 * segment)))
      const pitch = moving ? d * 0.41 * step : Math.atan2(d * stride, Math.hypot(lateral, height)) - bend
      leg.root.rotation.set(pitch, 0, moving ? 0 : Math.atan2(lateral, height), 'ZXY')
      leg.end.rotation.x = moving ? 0.8 * flex : 2 * bend
      boot.quaternion.multiplyQuaternions(leg.root.quaternion, leg.end.quaternion).invert()
      if (flex) {
        // The toe can extend 20 cm ahead of the ankle. Limit its rotation to the
        // clearance gained by bending the knee, even at the end of a stride.
        const rise = segment * (Math.cos(pitch) - Math.cos(pitch + leg.end.rotation.x))
        const clearance = Math.max(3 * flex, rise)
        leg.root.position.y += clearance - rise
        const heel = Math.min(0.44 * flex, clearance / 22)
        boot.quaternion.multiply(ankle.setFromAxisAngle(right, heel))
      }
    }
  }
  animate(0, false)
  rig.scale.setScalar(1 / new THREE.Box3().setFromObject(rig, true).max.y)
  return { model, animate, facing, action, auto }
}
function courierHead(shape: Part) {
  const blink = swiftFace(shape)
  swiftHood(shape)
  return { shape, blink }
}
