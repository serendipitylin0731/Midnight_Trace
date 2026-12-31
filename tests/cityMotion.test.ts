import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { vesselFor, crossing, ferryPosition } from '../src/ui/hub/ferries'
import { facades, stationPoint } from '../src/ui/hub/landmarks'
import { celestialBody, lightAt } from '../src/ui/hub/dayCycle'
import { boards } from '../src/maps/catalog'
import {
  skyThemes,
  routeFor,
  periodAt,
  stationRoute,
  routes,
  stationRail,
  portalDepth,
  quayWidth,
  deckHeight,
  shoreY,
  landmarkX,
  centerX,
} from '../src/ui/hub/cityRoutes'
import { edgeY, quayY, lip, stationMatrix } from '../src/ui/hub/stationScene'

test('each map has its own illustrated waterfront, lighting and traffic', () => {
  const keys = boards.map(({ id }) => id.split('-')[0])
  assert.deepEqual(Object.keys(routes).sort(), keys.sort())
  assert.deepEqual(Object.keys(facades).sort(), keys.sort())
  assert.equal(new Set(boards.map(({ id }) => routeFor(id).seed)).size, boards.length)
  const inside = (x: number, y: number) => x >= 0 && x <= 480 && y >= 0 && y <= 270
  for (const { id } of boards) {
    const route = routeFor(id)
    const [x1, y1, x2, y2] = route.sky
    assert.ok(inside(x1, y1) && inside(x2, y2) && x1 !== x2, id)
    const city = id.split('-')[0]
    const f = facades[city]
    assert.ok(existsSync('public/shore-' + city + '.webp'), id)
    for (const point of [...(f.beacons ?? []), ...(f.road ?? []), ...(f.lift ?? [])]) {
      const [x, y] = stationPoint(f, point)
      assert.ok(inside(x, y) && x < centerX && y < shoreY, id)
    }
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
      const tower = facades[id.split('-')[0]].center ?? landmarkX
      assert.ok(tower / 480 < x(rail[0] + quayWidth / portalDepth) && tower / 480 > 0.42)
    }
  }
})

test('all three vessel types embark off screen and pass fully behind the quay before looping', () => {
  const fleet = new Set<string>()
  for (const { id } of boards) {
    const { river, day } = routeFor(id)
    assert.ok(river)
    const ship = vesselFor(id.split('-')[0], day)
    fleet.add(ship)
    assert.ok(existsSync('public/ferry-' + ship + '.webp'), id)
    let previous = ferryPosition(0, river)
    let resets = 0
    for (let frame = 1; frame <= crossing * 60; frame++) {
      const p = ferryPosition(frame / 60, river)
      assert.ok(p.y - 25 > shoreY, id)
      if (p.x < previous.x) {
        resets++
        assert.ok(p.x + 33 < 0, id)
        assert.ok(previous.y - 25 > quayY(480 - (previous.x - 33)), id)
        assert.ok(previous.y > quayY(480 - (previous.x - 96)), id)
      } else assert.ok(p.x - previous.x < 0.13, id)
      previous = p
    }
    assert.equal(resets, 1, id)
  }
  assert.equal(fleet.size, 3)
})

test('local light follows all four intervals and wraps at midnight', () => {
  assert.deepEqual([0, 4, 5, 6, 7, 16, 17, 18, 19, 23].map(periodAt), [
    'night',
    'night',
    'dawn',
    'dawn',
    'day',
    'day',
    'dusk',
    'dusk',
    'night',
    'night',
  ])
})

test('the clock blends light continuously through labels, frame changes and midnight', () => {
  const weights = (minutes: number) => {
    const { from, to, mix, daylight, night } = lightAt(minutes)
    const v = { night: 0, dawn: 0, day: 0, dusk: 0 }
    v[from] += 1 - mix
    v[to] += mix
    return [...Object.values(v), daylight, night]
  }
  for (const t of [0, 240, 300, 360, 420, 510, 930, 1020, 1080, 1140, 1200, 1440]) {
    const left = weights(t - 0.001)
    weights(t + 0.001).forEach((value, i) => assert.ok(Math.abs(value - left[i]) < 0.00003))
  }
  assert.deepEqual(lightAt(1440), lightAt(0))
  assert.equal(lightAt(300).night, 0.5)
  assert.equal(lightAt(1140).night, 0.5)
  assert.ok(lightAt(1139).night < lightAt(1141).night)
  assert.ok(celestialBody(600, 2, 80).y > celestialBody(720, 2, 80).y)
  for (const minute of [300, 1140]) assert.equal(celestialBody(minute, 2, 80).opacity, 0)
})

test('weather and daylight share the camera and preserve all 21 independent city routes', () => {
  const combinations = new Set<string>()
  for (const { id } of boards) {
    const base = routeFor(id)
    for (const period of ['dawn', 'day', 'dusk', 'night'] as const) {
      for (const { id: scene, weather } of skyThemes) {
        const sky = stationRoute(id, scene, period)
        assert.equal(sky.weather, weather)
        assert.equal(sky.period, period)
        assert.equal(sky.day, period === 'day' || period === 'dawn')
        assert.equal(sky.rail, base.rail)
        assert.equal(sky.river, base.river)
        assert.equal(sky.band, base.band)
        assert.equal(sky.seed, base.seed)
        assert.ok(sky.sun && sky.sun[0] < centerX && sky.sun[1] < shoreY)
        combinations.add([sky.seed, sky.weather, sky.period].join('/'))
      }
    }
    assert.equal(base.weather, undefined)
  }
  assert.equal(combinations.size, 21 * 13 * 4)
})

test('station time follows daylight saving and fractional offsets with a Beijing fallback', async () => {
  const { zoneClock, validZone } = await import('../src/ui/hub/timeZones')
  const winter = Date.UTC(2026, 0, 1, 11)
  assert.equal(zoneClock('America/New_York', winter).time, '06:00')
  assert.equal(zoneClock('America/New_York', Date.UTC(2026, 6, 1, 11)).time, '07:00')
  assert.equal(zoneClock('Asia/Kathmandu', winter).time, '16:45')
  assert.equal(zoneClock(validZone('Invalid/Zone'), winter).time, '19:00')
})
