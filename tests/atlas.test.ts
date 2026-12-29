import test from 'node:test'
import assert from 'node:assert/strict'
import atlas from '../src/maps/atlas.json'
import { markers, mapTags, markerFor, zoneFor, zones, nation, detail } from '../src/maps/markers'
import { boards } from '../src/maps/catalog'
import { districts } from '../src/ui/districts'
import { placeLandmark } from '../src/ui/miniature'

test('七个战区刚好覆盖所有棋盘，每个战区缩放沿用全国图投影', () => {
  assert.equal(atlas.regions.length, 34)
  assert.ok(atlas.maritime.length > 0 && atlas.inset.length > 0)
  assert.equal(markers.length, 21)
  assert.equal(Object.keys(atlas.pins).length, boards.length)
  assert.equal(zones.length, 7)
  assert.equal(new Set(zones.map((z) => z.id)).size, zones.length)
  assert.deepEqual(zones.flatMap((z) => z.maps.map((m) => m.id)).sort(), boards.map((b) => b.id).sort())
  const dots = new Set<string>()
  for (const { id, board } of boards) {
    const zone = zoneFor(id)
    assert.ok(zone.maps.length >= 2 && zone.maps.length <= 5)
    const { x, y } = markerFor(board)
    dots.add([x, y].join())
    assert.ok(x > 0 && x < nation.w && y > 0 && y < nation.h)
    assert.equal(mapTags(board).length, 3)
    assert.ok(!mapTags(board).includes(board.name))
    const location = zone.maps.find((m) => m.id === id)!
    assert.ok(Math.abs(zone.x + (location.px - detail.w / 2) / zone.zoom - x) < 0.001)
    assert.ok(Math.abs(zone.y + (location.py - detail.h / 2) / zone.zoom - y) < 0.001)
  }
  assert.equal(dots.size, boards.length)
})
test('战区和城市标牌紧贴定位点，互不遮挡且不越过视口', () => {
  type Position = { x: number; y: number; u: number; v: number }
  function check(list: Position[], size: { w: number; h: number }, w: number, h: number, gap: number) {
    for (const pin of list) {
      const { u, v, x, y } = pin
      assert.ok(u - w >= 0 && u + w <= size.w && v - h >= 0 && v + h <= size.h)
      const edge = (a: number, b: number) =>
        Math.hypot(Math.max(0, Math.abs(u - a) - w), Math.max(0, Math.abs(v - b) - h))
      assert.ok(edge(x, y) <= gap + 9, '标记离地理点太远')
      for (const other of list) {
        assert.ok(edge(other.x, other.y) >= gap, '点位落入标牌')
        if (pin !== other) {
          assert.ok(Math.abs(other.u - u) > 2 * w || Math.abs(other.v - v) > 2 * h, '标牌重叠')
          assert.ok(Math.hypot(x - other.x, y - other.y) >= 2 * gap, '触控点重叠')
        }
      }
    }
  }
  check(zones, nation, 92, 31, 26)
  for (const zone of zones)
    check(
      zone.maps.map((m) => ({ ...m, x: m.px, y: m.py })),
      detail,
      132,
      58,
      35,
    )
})
test('地标避开缩略图车站，保持实战坐标不变', () => {
  for (const { board } of boards) {
    const district = districts[board.name],
      original = [...district.landmark]
    const { landmark } = placeLandmark(board, district)
    const [kind, x, y, height] = landmark
    assert.equal(kind, original[0])
    assert.ok(height >= 100)
    assert.deepEqual(district.landmark, original)
    assert.deepEqual(placeLandmark(board, district).landmark, landmark)
    const obscured = Object.values(board.stations).filter(
      ([a, b]) => Math.abs(a - x) < height * 0.35 && b > y - height && b < y,
    )
    assert.equal(obscured.length, 0, board.title + ' • ' + obscured.length)
  }
})
