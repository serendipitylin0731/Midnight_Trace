import assert from 'node:assert/strict'
import test from 'node:test'
import { boards } from '../src/maps/catalog'
import { routeFor, routes } from '../src/ui/hub/cityRoutes'
import { cityScene } from '../src/ui/hub/cities'

test('each lobby painting has its own light and traffic paths', () => {
  const keys = boards.map(({ id }) => id.split('-')[0])
  assert.deepEqual(Object.keys(routes).sort(), keys.sort())
  assert.equal(new Set(boards.map(({ id }) => cityScene(id).file)).size, boards.length)
  const inside = (x: number, y: number) => x >= 0 && x <= 480 && y >= 0 && y <= 270
  for (const { id } of boards) {
    const route = routeFor(id)
    const [x1, y1, x2, y2] = route.sky
    assert.ok(inside(x1, y1) && inside(x2, y2) && x1 !== x2, id)
    assert.ok(route.beacons.length && route.beacons.every(([x, y]) => inside(x, y)), id)
    assert.match(route.band, /^#[0-9a-f]{6}$/i)
    if (route.river) {
      const [left, right, y, depth] = route.river
      assert.ok(left < right && depth > 0 && inside(left, y) && inside(right, y + depth), id)
    }
  }
})
