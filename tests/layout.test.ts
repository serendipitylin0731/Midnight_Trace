import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { createGame, visiblePlayers } from '../src/game/engine'
import { clearLayout, getLayout, trackPath } from '../src/ui/layout'
import { clearSearchIndex, findStops } from '../src/ui/lineIndex'
import { network } from '../src/game/rail'

test('布局只缓存固定的地理位置，站名随缩放和可见角色更新', () => {
  for (const map of fullMaps) {
    const s = createGame(map, map.settings, 36081)
    const units = visiblePlayers(s, 'runner')
    const a = getLayout(map, 1040, 740, units, s.chances, 1, s.exits)
    const b = getLayout(map, 1040, 740, units, s.chances, 3.2, s.exits)
    assert.equal(a.positions, b.positions)
    const sample = units[0].station
    const search = findStops(map, sample)
    clearLayout(map)
    clearSearchIndex(map)
    const resumed = getLayout(map, 1040, 740, units, s.chances, 3.2, s.exits)
    assert.notEqual(resumed.positions, b.positions)
    assert.deepEqual(resumed.positions, b.positions)
    assert.deepEqual(findStops(map, sample), search)
    assert.equal(a.interchange, network(map).hubs)
    assert.ok(Object.keys(b.labels).length > Object.keys(a.labels).length)
    assert.equal(Object.keys(b.positions).length, Object.keys(map.stations).length)
    for (const n of [...s.exits, ...units.map((p) => p.station)]) assert.ok(a.labels[n], map.name + n)
    const c = getLayout(map, 380, 450, units, s.chances, 3.2, s.exits)
    assert.notEqual(b.positions, c.positions)
    for (const l of map.lines) {
      const d = trackPath(
        l.stops.map((n) => c.positions[n]),
        l.loop,
      )
      assert.ok(d.startsWith('M') && !d.includes('NaN'))
    }
  }
})

test('line badges reserve space for long names and avoid station labels and markers', () => {
  for (const m of fullMaps) {
    const s = createGame(m, m.settings, 43771)
    for (const [w, h, z] of [
      [1072, 828, 4],
      [1072, 828, 2.35],
      [390, 506, 6.25],
      [390, 506, 3.3],
    ]) {
      const { positions, k, numbers, labels } = getLayout(m, w, h, s.players, s.chances, z, s.exits)
      const names = Object.values(labels)
      if (w * z >= 2500) assert.ok(names.length > 0.9 * Object.keys(m.stations).length, m.id)
      for (const { id, x, y, width } of numbers) {
        const half = (width * k) / 2
        assert.ok(width >= 18)
        const blocker = names.find(
          (b) =>
            Math.abs(x - b.x - b.w / 2) < half + b.w / 2 && Math.abs(y - b.y - b.h / 2) < 8 * k + b.h / 2,
        )
        assert.equal(blocker, undefined, m.id + ' ' + id + ' covers a label')
        const station = Object.values(positions).find(
          (p) => Math.abs(x - p.x) < half + 5 * k && Math.abs(y - p.y) < 13 * k,
        )
        assert.equal(station, undefined, m.id + ' ' + id + ' covers a station')
      }
    }
  }
})
