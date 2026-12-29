import test from 'node:test'
import assert from 'node:assert/strict'
import { findLines, findStops, routeRows, searchOrigin } from '../src/ui/lineIndex'
import { cityBoard } from '../src/maps/catalog'
import { fullMaps } from '../src/maps/full'
import { frameStops } from '../src/ui/camera'

test('station search recognizes abbreviations, branch numbers and local network boundaries', () => {
  const m = cityBoard('上海')
  assert.deepEqual(
    findLines(m, '花桥').map((l) => l.id),
    ['11B'],
  )
  const l = findLines(m, '１１ ｂ')[0]
  assert.equal(l.id, '11B')
  assert.equal(searchOrigin(m, l, '花桥', '迪士尼'), '花桥')
  assert.equal(searchOrigin(m, l, '11 号线', '迪士尼'), '迪士尼')
  assert.deepEqual(
    findLines(m, '11号线')
      .slice(0, 2)
      .map((l) => l.id),
    ['11A', '11B'],
  )
  assert.equal(findStops(m, '浦东机场')[0], '浦东1号2号航站楼')
  assert.equal(findStops(m, '新天地')[0], '一大会址·新天地')
  assert.equal(findStops(m, '  ').length, 0)
  assert.equal(findStops(m, '唯亭').length, 0)
  assert.equal(findLines(cityBoard('苏州'), '花桥')[0].id, '11')
  assert.equal(findStops(cityBoard('苏州'), '阳山南')[0], '苏州乐园')
  assert.equal(findStops(cityBoard('重庆'), '1号地铁站')[0], '璧山')
  assert.equal(findLines(cityBoard('杭州'), '杭德')[0].id, '10')
  assert.deepEqual(
    findLines(cityBoard('苏州'), 'T2').map((l) => l.id),
    ['苏T2A', '苏T2B'],
  )
})
test('a directory ride follows the chosen direction and applies whole-leg service tariffs', () => {
  const m = cityBoard('上海')
  const loop = m.lines.find((l) => l.id === '4')!
  const forward = routeRows(loop, '世纪大道', false)
  const back = routeRows(loop, '世纪大道', true)
  assert.equal(forward[0].station, '世纪大道')
  assert.equal(back[0].station, '世纪大道')
  assert.equal(forward.at(-1)?.station, back[1].station)
  assert.equal(back[1].cost, 1)
  const air = m.lines.find((l) => l.id === '机场')!
  const a = routeRows(air, air.stops[0], false)
  assert.deepEqual(
    a.map((v) => v.cost),
    [0, 1, 1, 2, 2, 3, 3],
  )
  assert.deepEqual(routeRows(air, air.stops[0], true), a.reverse())
})
test('each full-network line fits the framed desktop and mobile camera', () => {
  for (const m of fullMaps) {
    for (const l of m.lines) {
      for (const [w, h] of [
        [315, 480],
        [1070, 824],
      ]) {
        const pts = l.stops.map((n) => ({
          x: (m.stations[n][0] * w) / 1000,
          y: (m.stations[n][1] * h) / 740,
        }))
        const { z, x, y } = frameStops(pts, w, h, 10)
        assert.ok(z >= 1 && z <= 10)
        for (const p of pts) {
          assert.ok(Math.abs((p.x - w / 2) * z + x) <= w / 2 + 0.01, m.name + l.id)
          assert.ok(Math.abs((p.y - h / 2) * z + y) <= h / 2 + 0.01, m.name + l.id)
        }
      }
    }
  }
})
