import test from 'node:test'
import assert from 'node:assert/strict'
import atlas from '../src/maps/atlas.json'
import { markers, mapTags, markerFor } from '../src/maps/markers'
import { boards } from '../src/maps/catalog'
import { districts } from '../src/ui/districts'
import { placeLandmark } from '../src/ui/miniature'

test('全国图与已安装路网一一对应，标记、引线和玩法标签齐全', () => {
  assert.equal(atlas.regions.length, 34)
  assert.ok(atlas.maritime.length > 0 && atlas.inset.length > 0)
  assert.equal(markers.length, 21)
  assert.equal(Object.keys(atlas.pins).length, boards.length)
  const dots = new Set<string>()
  for (const { board, id } of boards) {
    const { x, y, u, v, d } = markerFor(board)
    assert.ok(x > 0 && x < 1220 && y > 0 && y < 740)
    assert.ok(u > 76 && u < 1144 && v > 30 && v < 710)
    assert.ok(d.startsWith('M' + x + ' ' + y) && d.endsWith('L' + u + ' ' + v))
    assert.equal(mapTags(board).length, 3)
    assert.ok(!mapTags(board).includes(board.name))
    dots.add([x, y].join())
    for (const m of markers)
      if (m.id !== id)
        assert.ok(Math.abs(m.u - u) > 150 || Math.abs(m.v - v) > 50, [board.title, m.board.title].join('/'))
  }
  assert.equal(dots.size, boards.length)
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
