import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { districts } from '../src/ui/districts'
import { landmarkBox, lotBox, planDistrict } from '../src/ui/cityPlan'

type Box = ReturnType<typeof lotBox>

// Independent segment/rectangle intersection check, including the closing
// section of loop lines and any terminal that isn't part of an edge.
function hit(x: number, y: number, u: number, v: number, box: Box, margin: number) {
  const left = box.left - margin,
    right = box.right + margin
  const top = box.top - margin,
    bottom = box.bottom + margin
  if (Math.min(x, u) > right || Math.max(x, u) < left || Math.min(y, v) > bottom || Math.max(y, v) < top)
    return false
  if (x === u || y === v) return true
  const a = (left - x) / (u - x),
    b = (right - x) / (u - x),
    c = (top - y) / (v - y),
    d = (bottom - y) / (v - y)
  return Math.max(0, Math.min(a, b), Math.min(c, d)) <= Math.min(1, Math.max(a, b), Math.max(c, d))
}

test('地标、前景楼群和街巷为每条线路与车站留出空间', () => {
  for (const map of fullMaps) {
    const base = districts[map.name]
    const { landmark, lots, lanes } = planDistrict(map, base, 0)
    assert.equal(landmark[0], base.landmark[0])
    assert.ok(lots.length && lanes.length, map.title)
    const buildings = [landmarkBox(landmark), ...lots.map(lotBox)]
    const ground = lanes.map(lotBox)
    for (const [name, [x, y]] of Object.entries(map.stations)) {
      assert.ok(!buildings.some((b) => hit(x, y, x, y, b, 9)), map.title + name)
      assert.ok(!ground.some((b) => hit(x, y, x, y, b, 5)), map.title + name)
    }
    for (const { id, stops, loop } of map.lines) {
      const list = loop ? [...stops, stops[0]] : stops
      for (let i = 1; i < list.length; i++) {
        const [x, y] = map.stations[list[i - 1]]
        const [u, v] = map.stations[list[i]]
        const segment = map.title + id + ' ' + list[i - 1] + ' → ' + list[i]
        assert.ok(!buildings.some((b) => hit(x, y, u, v, b, 4)), segment)
        assert.ok(!ground.some((b) => hit(x, y, u, v, b, 0)), segment)
      }
    }
  }
})

test('宽屏仅延展城市边缘，视口变化不会重排原有街区', () => {
  for (const map of fullMaps) {
    const base = districts[map.name]
    const layout = planDistrict(map, base, 0)
    const wide = planDistrict(map, base, 456, false, true)
    assert.deepEqual(layout.landmark, wide.landmark)
    assert.deepEqual(layout.lanes, wide.lanes)
    const inside = ({ x, y }: { x: number; y: number }) => x >= 0 && x < 1000 && y >= 0 && y < 740
    assert.deepEqual(layout.lots.filter(inside), wide.lots.filter(inside))
    assert.ok(wide.lots.some((l) => l.x < -380) && wide.lots.some((l) => l.x > 1380), map.title)
  }
})
