import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { createGame, visiblePlayers } from '../src/game/engine'
import { getLayout, trackPath } from '../src/ui/layout'
import { network } from '../src/game/rail'

test('布局只缓存固定的地理位置，站名随缩放和可见角色更新', () => {
  for (const map of fullMaps) {
    const s = createGame(map, map.settings, 36081)
    const units = visiblePlayers(s, 'runner')
    const a = getLayout(map, 1040, 740, units, s.chances, 1, s.exits)
    const b = getLayout(map, 1040, 740, units, s.chances, 3.2, s.exits)
    assert.equal(a.positions, b.positions)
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
