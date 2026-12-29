import { complexion } from '../figurineFace'
import * as THREE from 'three'
import { Part } from '../figurePart'
import type { Look } from '../appearance'
import { stance } from '../stances'
import { wardrobe } from '../wardrobe'
import { swiftJacket } from './jacket'
import { swiftHood } from './hood'
import { swiftFace } from './face'
import { stanceMarks } from './pose'
import { trousers, shoe, segment, hips } from './trousers'
import { sleeve } from './sleeve'
import { inkMaterial } from '../miniatureMaterial'
import { axis, fabric, type V } from './tubes'
import { coat } from './coats'

type FaceBuilder = (look: Look, detailed: boolean) => { shape: Part; blink?: ReturnType<typeof swiftFace> }
type Equipment = (p: Part, look: Look, d: number) => void

const lightFrame = new Set(
  'lucky comet ink compass amber mint swallow lamp moon crane hound dispatch radar lynx falcon helm engineer judge doctor heart flame infra nova lens'.split(
    ' ',
  ),
)
const strongFrame = new Set('bridge guard ram tide matrix bastion copper sonar'.split(' '))

// Model in centimetres around the hips, with local pivots for shoulders,
// elbows and knees. Normalize the complete silhouette for the station tile.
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
  const material = inkMaterial()
  const jacket = part()
  hips(jacket, look, build)
  const { shape, blink } = courier ? courierHead(part()) : head(look, detailed)
  if (courier) swiftJacket(jacket)
  else coat(jacket, look, build)
  fabric(jacket, axis([0, 72, 0], [0, 51, 0]), [
    [1, 5 * build, 5.25, skin],
    [7, 5.36 * build, 5.38, skin],
    [14, 5.54 * build, 5.74, skin],
    [18.5, 7.64 * build, 6.61, skin],
    [20, 9 * build, 8, skin],
  ])
  const face = shape.mesh(material),
    torso = jacket.mesh(material)
  if (courier) face.scale.setScalar(1.035)
  else face.scale.set(0.435, 0.5, 0.454)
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
  const braced = ['lens', 'moon', 'matrix', 'dispatch', 'copper'].includes(variant ?? role)
  const [rightGrip, leftGrip, width, stride] = stanceMarks(look)
  const pairs = [-1, 1].map((d) => {
    const arm = limb((a, b, d) => sleeve(a, b, d, look, build, skin, facing, gear), d)
    const leg = limb((a, b, d) => trousers(a, b, d, look, build), d)
    const foot = part()
    shoe(foot, d, look)
    const boot = foot.mesh(material)
    boot.position.y = -segment
    leg.end.add(boot)
    const [, y, z] = d < 0 ? rightGrip : leftGrip
    const anchored = braced || (courier && d > 0)
    const amplitude = y > 4 && z < 18 ? 0.055 : y > -10 ? 0.26 : 0.62
    return { d, arm, leg, boot, anchored, amplitude }
  })
  const spread = width < 10 ? width * 0.57 : width * 0.86
  const shift = width < 10 ? 4.9 * Math.sign(stride) : 3.15 * Math.sign(stride)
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
  const drop = Math.sqrt((2 * segment - crouch) ** 2 - (spread + Math.abs(shift)) ** 2 - stride ** 2)
  const hip = Math.max(9.7, build * 8.9)
  const ankle = new THREE.Quaternion(),
    right = new THREE.Vector3(1, 0, 0)
  const stancePitch = courier ? 0.104 : pose.pitch * 0.52
  const yaw = pose.glance
  const cycle = 4.2 + Math.sin(pose.facing * 12) * 0.58
  function animate(t: number, moving: boolean) {
    const phase = t * 11.2,
      step = moving ? Math.sin(phase) : 0
    const breathing = Math.sin(2.36 * t)
    const height = moving ? 2 * segment * Math.cos(0.41 * step) : drop
    const hipY = 10 + height
    const lift = moving ? 0 : breathing * 0.32
    const swing = moving ? step * 0.127 : 0.014 * Math.sin(t * 1.14)
    const tilt = moving ? 0.17 : (courier ? 0.182 : pose.lean * 1.22) + 0.006 * breathing
    const bank = courier ? 0.046 : pose.tilt * 0.42
    torso.position.set(0, hipY + lift, 0)
    torso.rotation.set(tilt, swing, bank)
    face.position
      .set(0, courier ? 70 : 69.5, 1.5)
      .applyQuaternion(torso.quaternion)
      .add(torso.position)
    face.rotation.set(
      (detailed ? stancePitch : -0.23) + 0.017 * breathing,
      yaw + 0.028 * Math.sin(t * 0.94) + swing * 0.5,
      pose.tilt * 0.68 + 0.019 * Math.sin(1.4 * t),
    )
    if (blink) {
      const elapsed = (t % cycle) - cycle * 0.6
      const amount = elapsed < 0 ? -elapsed / 0.087 : (elapsed - 0.043) / 0.129
      blink(
        face.geometry.attributes.position as THREE.BufferAttribute,
        1 - THREE.MathUtils.smoothstep(amount, 0, 1),
      )
    }
    for (const { d, arm, leg, boot, anchored, amplitude } of pairs) {
      arm.root.position
        .set(d * 19.5 * build, 50, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      if (anchored) {
        arm.root.rotation.copy(torso.rotation)
      } else {
        const idle = d < 0 ? breathing : 0
        const arc = moving ? -d * step * amplitude : 0.022 * idle
        arm.root.rotation.set(tilt + arc, swing, bank)
        arm.end.rotation.x = moving ? amplitude * 0.21 * Math.sin(phase + 0.58) : 0.028 * idle
      }
      leg.root.position.set(d * hip, hipY, 0)
      // Solve both hips to a shared height. The planted foot stays horizontal
      // while the other knee bends and the heel lifts into the recovery step.
      const flex = moving ? Math.max(0, -d * Math.cos(phase)) : 0
      const lateral = shift + d * spread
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
  return { model, animate, facing }
}
function courierHead(shape: Part) {
  const blink = swiftFace(shape)
  swiftHood(shape)
  return { shape, blink }
}
