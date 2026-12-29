import test from 'node:test'
import assert from 'node:assert/strict'
import { boards } from '../src/maps/catalog'
import {
  routeFor,
  routes,
  stationRail,
  portalDepth,
  quayWidth,
  deckHeight,
  shoreY,
  landmarkX,
  pearlX,
  centerX,
} from '../src/ui/hub/cityRoutes'
import { edgeY, quayY, lip, stationMatrix } from '../src/ui/hub/stationScene'

test('each map has its own generated waterfront, lighting and traffic', () => {
  const keys = boards.map(({ id }) => id.split('-')[0])
  assert.deepEqual(Object.keys(routes).sort(), keys.sort())
  assert.equal(new Set(boards.map(({ id }) => routeFor(id).seed)).size, boards.length)
  const inside = (x: number, y: number) => x >= 0 && x <= 480 && y >= 0 && y <= 270
  for (const { id } of boards) {
    const route = routeFor(id)
    const [x1, y1, x2, y2] = route.sky
    assert.ok(inside(x1, y1) && inside(x2, y2) && x1 !== x2, id)
    assert.ok(
      route.beacons.every(([x, y]) => inside(x, y)),
      id,
    )
    assert.match(route.band, /^#[0-9a-f]{6}$/i)
    if (route.river) {
      const [left, right, y, depth] = route.river
      assert.ok(left < right && y >= shoreY && inside(left, y) && inside(right, y + depth), id)
      assert.ok(y + depth < quayY(480 - right), id)
    }
  }
})

test('the train, safety strip, and glass railing converge at one horizon and share a level deck', () => {
  const [vx, vy] = stationRail
  assert.equal(quayY(vx), vy)
  assert.equal(edgeY(vx), vy)
  for (const z of [0.5, 1, 1.7, 4, portalDepth]) {
    const expected = vy + deckHeight / z
    assert.ok(Math.abs(edgeY(vx - lip / z) - expected) < 1e-8)
    assert.ok(Math.abs(quayY(vx + quayWidth / z) - expected) < 1e-8)
  }
})

test('the waterfront stays west of the station and every train uses the same camera', () => {
  for (const w of [480, 960, 1920]) {
    const h = (w * 9) / 16
    const [sx, , , sy, ox, oy] = stationMatrix(w, h)
    for (const { id } of boards) {
      const { rail } = routeFor(id)
      const x = (px: number) => (ox + sx * px) / w
      assert.equal(x(rail[0]), centerX / 480)
      assert.equal((oy + sy * rail[1]) / h, stationRail[1] / 270)
      assert.ok(x(rail[0]) > 0.6 && x(0) === 1, id)
      const tower = id.startsWith('shanghai') ? pearlX : landmarkX
      assert.ok(tower / 480 < x(rail[0] + quayWidth / portalDepth) && tower / 480 > 0.42)
    }
  }
})
