import test from 'node:test'
import { strict as assert } from 'node:assert'
import { plan, destinations, legalRoutes } from '../src/game/planner'
import type { BoardMap } from '../src/game/types'
import { createGame, visiblePlayers, roll } from '../src/game/engine'
import { suggestions } from '../src/ui/advice'

const fixture: BoardMap = {
  id: 'preview',
  name: '手工示例',
  title: '北段',
  description: '',
  settings: {
    runners: 1,
    hunters: 1,
    rounds: 7,
    runnerDie: 2,
    hunterDie: 3,
    radius: 1,
    chances: 0,
    refresh: 2,
    gates: 2,
    transfer: 0,
    interval: 0,
  },
  runnerStarts: ['A'],
  hunterStarts: ['C'],
  exits: ['E', 'Z'],
  chanceStarts: [],
  stations: Object.fromEntries('ABCDEXYZFT'.split('').map((k, i) => [k, [i * 12, 0]])),
  lines: [
    { id: '1', stops: ['A', 'B', 'C', 'D', 'E'], color: 'red' },
    { id: '2', stops: ['B', 'X', 'Y', 'D'], color: 'blue' },
    { id: '3', stops: ['Y', 'T'], color: 'green' },
    { id: '4', stops: ['C', 'F', 'Z'], color: 'yellow' },
  ],
}
test('guide prefers a feasible detour and explicitly marks a sealed branch', () => {
  const s = roll(createGame(fixture, fixture.settings, 71))
  const p = s.players[0]
  const before = legalRoutes(s, visiblePlayers(s, p.side))
  const [open, locked] = suggestions(s, p, ['Z', 'E'])
  assert.equal(open.to, 'E')
  assert.equal(open.avoided, 'C')
  assert.deepEqual(open.trip?.stops, ['A', 'B', 'X', 'Y', 'D', 'E'])
  assert.equal(open.trip?.cost, 7)
  assert.equal(locked.to, 'Z')
  assert.equal(locked.blocked, 'C')
  assert.ok(locked.trip)
  assert.deepEqual(legalRoutes(s, visiblePlayers(s, p.side)), before)
  s.players[1].station = 'F'
  const [clear] = suggestions(s, p, ['E'])
  assert.equal(clear.trip?.cost, 4)
  assert.equal(clear.avoided, undefined)
})
test('relay preview can validate on a dead end and turn back on a future turn', () => {
  const policy = { avoid: new Set(['C']), validateAt: new Set(['T']) }
  const preview = plan(fixture, 'A', null, 'E', 0, policy)
  assert.deepEqual(preview?.stops, ['A', 'B', 'X', 'Y', 'T', 'Y', 'D', 'E'])
  assert.equal(preview?.cost, 11)
  assert.deepEqual(destinations(fixture, 'A', null, ['E', 'Z'], 0, policy)[0].trip, preview)
  const s = createGame(fixture, fixture.settings, 7)
  s.map = { ...fixture, mode: 'relay' }
  s.ops.checkpoints = ['T']
  const before = JSON.stringify(s)
  const r = suggestions(s, s.players[0], ['E'])[0]
  assert.equal(r.stamp, 'T')
  assert.deepEqual(r.trip, preview)
  assert.equal(JSON.stringify(s), before)
  s.players[0].ticket = true
  assert.ok(!suggestions(s, s.players[0], ['E'])[0].trip?.stops.includes('T'))
})
test('hunter travel previews ignore every unobserved runner position', () => {
  const s = createGame(fixture, fixture.settings, 22)
  const start = suggestions(s, s.players[1], s.exits)
  s.players[0].station = 'D'
  s.players[0].ticket = true
  assert.deepEqual(suggestions(s, s.players[1], s.exits), start)
  s.players[0].revealed = true
  assert.equal(suggestions(s, s.players[1], ['E'])[0].contact, 'D')
})
