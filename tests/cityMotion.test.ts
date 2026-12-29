import assert from 'node:assert/strict'
import test from 'node:test'
import { boards } from '../src/maps/catalog'
import { routeFor, routes } from '../src/ui/hub/cityRoutes'
import { sceneryStart, stationMatrix, skylineMatrix } from '../src/ui/hub/stationScene'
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
    assert.ok(route.quay > 149 && route.quay <= 270, id)
    assert.match(route.band, /^#[0-9a-f]{6}$/i)
    if (route.river) {
      const [left, right, y, depth] = route.river
      assert.ok(left < right && depth > 0 && inside(left, y) && inside(right, y + depth), id)
    }
  }
})

test('station textures and wet-floor reflections exclude painted trains at source', () => {
  for (const width of [641, 1024, 1440, 1536, 1920, 2561]) {
    for (const [theme, end] of [
      [false, 184],
      [true, 224],
    ] as const) {
      const left = sceneryStart(width, theme)
      assert.ok(left > Math.ceil((width * end) / 480))
      assert.ok(left < width / 2)
    }
  }
})

test('station projection keeps the rails on the right and each skyline visible on the left', () => {
  const [sx, , , sy, ox, oy] = skylineMatrix
  for (const width of [480, 960, 1920]) {
    const height = (width * 9) / 16
    const [rx, , , ry, px, py] = stationMatrix(width, height)
    for (const { id } of boards) {
      const { rail, beacons } = routeFor(id)
      const x = (value: number) => (px + rx * value) / width
      const y = (value: number) => (py + ry * value) / height
      assert.ok(x(rail[0]) > 0.6 && x(0) === 1, id)
      // At least one focal point should be framed between the player ID
      // and the floor, in the unobstructed third of the city window.
      assert.ok(
        beacons.some(([a, b]) => {
          const u = x(ox + sx * a),
            v = y(oy + sy * b)
          return u > 0 && u < 0.38 && v > 0.13 && v < 0.58
        }),
        id,
      )
    }
  }
})
