import test from 'node:test'
import assert from 'node:assert/strict'
import { batch, ci } from '../scripts/sample'
import { rode } from '../scripts/trips'
import { clearRouteCache } from '../src/game/ai'
import { cityBoard } from '../src/maps/catalog'

test('orbital rides count only after a passenger moves beyond the transfer platform', () => {
  const legs = [
    { line: '2', steps: 3 },
    { line: '星环', steps: 2 },
  ]
  assert.equal(rode(legs, 0, '星环'), false)
  assert.equal(rode(legs, 3, '星环'), false)
  assert.equal(rode(legs, 4, '星环'), true)
  assert.equal(rode([{ line: '星环', steps: 0 }, ...legs], 2, '星环'), false)
  const r = batch(cityBoard('chengdu', 'orbit'), { seed: 78954, n: 50, strategy: 'base', draft: true })
  assert.ok(r.orbital.hunter.games > 0)
  for (const { rides, games } of Object.values(r.orbital)) {
    assert.ok(games <= r.n && rides >= games)
  }
})

test('public simulation counters agree with the matches and survive cache eviction', () => {
  const map = cityBoard('shanghai', 'full')
  const args = { seed: 2417, n: 16, draft: true, strategy: 'base' }
  const a = batch(map, args)
  clearRouteCache(map)
  assert.deepEqual(batch(map, args), a)
  const sum = (values: number[]) => values.reduce((x, y) => x + y, 0)
  assert.equal(sum(a.completed), args.n)
  assert.equal(a.completed[2] + a.completed[3], a.wins)
  assert.equal(sum(Object.values(a.gates)), args.n * map.settings.gates)
  assert.equal(sum(Object.values(a.uses)), a.completed[1] + 2 * a.completed[2] + 3 * a.completed[3])
  const seats = args.n * (map.settings.runners + map.settings.hunters)
  assert.equal(sum(Object.values(a.roster).map((r) => r.n)), seats)
  assert.equal(sum(Object.values(a.techniques).map((r) => r.n)), seats)
  assert.equal(sum(Object.values(a.pairs).map((r) => r.n)), seats)
  assert.equal(+(sum(Object.values(a.plays)) / args.n).toFixed(2), a.cards)
  assert.ok(a.lossByTwo >= a.firstLoss && a.escapeByTwo >= a.firstEscape)
  assert.equal(+(sum(a.sensors.map((z) => z.turns)) / args.n).toFixed(2), a.probes)
  for (const z of a.sensors) {
    assert.ok(z.reports >= z.turns && z.unique >= z.known && z.veiled >= z.inferredVeiled)
  }
  assert.ok(Object.keys(a.events).length && Object.keys(a.incidents).length)
  assert.equal(ci(500, 1000), '46.9–53.1')
})
