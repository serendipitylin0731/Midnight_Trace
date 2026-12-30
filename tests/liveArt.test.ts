import assert from 'node:assert/strict'
import test from 'node:test'
import { Acting, Joint, duration, period } from '../src/ui/live/acting'
import { pin } from '../src/ui/live/puppet'
import type { Point } from '../src/ui/live/paint'

function close(a: Point, b: Point) {
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.001)
}

for (const kind of ['origami', 'orrery'] as const) {
  const crane = kind === 'origami'
  const hand: Point = crane ? [875, 425] : [144, 367]
  const eye: Point = crane ? [558, 245] : [554, 305]
  const elbow: [number, number, number] = crane ? [764, 692, 12] : [243, 789, 32]
  const wrist: [number, number, number] = crane ? [837, 452, 94] : [151, 592, 117]
  const hip: Point = crane ? [690, 1120] : [750, 1200]
  test(kind + ' · 主动作独立于呼吸，肘腕相连，脸部跟随头部，腿部不受袖口牵动', () => {
    const actor = new Acting(kind)
    const dip = pin(actor.pose(2, 0.54), ...hand)
    const down = pin(actor, ...eye)
    const sweep = pin(actor.pose(2, 1.18), ...hand)
    const peak = pin(actor.pose(2, 1.7), ...hand)
    assert.ok(dip[1] - peak[1] > 130)
    assert.ok(Math.abs(down[0] - pin(actor, ...eye)[0]) > 85)
    if (!crane) assert.ok(sweep[0] - peak[0] > 130)
    for (const age of [0, 0.54, 1.18, 1.7, 2.3, 3.25, duration, 7.2]) {
      actor.pose(2, age)
      close(actor.at(Joint.Elbow, ...elbow), actor.at(Joint.Shoulder, ...elbow))
      close(actor.at(Joint.Wrist, ...wrist), actor.at(Joint.Elbow, ...wrist))
      close(pin(actor, ...eye), actor.at(Joint.Head, ...eye, 40))
      close(pin(actor, ...hip), actor.at(Joint.Root, ...hip, 0))
    }
  })
  test(kind + ' · 演出衔接待机，中途重播保留当前手势和道具高度', () => {
    const actor = new Acting(kind)
    const rest = pin(actor.pose(2, 0), ...hand)
    for (const age of [duration, period]) close(pin(actor.pose(2, age), ...hand), rest)
    const peak = pin(actor.pose(2, 1.7), ...hand)
    const height = actor.prop.lift
    actor.restart()
    close(pin(actor.pose(2, 0), ...hand), peak)
    assert.equal(actor.prop.lift, height)
    close(pin(actor.pose(2, 1.7), ...hand), peak)
  })
}
