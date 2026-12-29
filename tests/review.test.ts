import test from 'node:test'
import { strict as assert } from 'node:assert'
import { probe, move, legalMoves, roll, decide } from '../src/game/engine'
import { onBoard } from '../src/game/score'
import { cityBoard, modeIds } from '../src/maps/catalog'
import { fresh } from '../src/ui/session'
import { recordTrip, usableFootage, frameAt } from '../src/ui/review'

test('五种赛制记录真实的扫描、截停和出口轮换，不播放未走路段', () => {
  for (const m of modeIds) {
    const map = { ...cityBoard('shanghai'), mode: m }
    const g = fresh(map, map.settings, [], 4493)
    const raw = g.s
    raw.round = 3
    raw.turn = raw.players.length - 1
    const actor = raw.players[raw.turn]
    actor.station = '人民广场'
    actor.line = '2'
    raw.players[0].station = '南京东路'
    g.history!.origins = raw.players.map((p) => p.station)
    const s = { ...roll(raw), points: 6 }
    const next = probe(s, { kind: 'focus', center: '人民广场' })
    const recorded = recordTrip(g.history, s, next)!
    assert.equal(recorded.steps[0].scan, 0)
    assert.ok(recorded.steps[0].debrief)
    assert.equal('debrief' in next.intel.reports[0], false)
    assert.equal('cloaked' in next.intel.reports[0], false)
    const invalid = structuredClone(recorded)
    invalid.steps[0].debrief!.decoys++
    assert.equal(usableFootage(invalid, next), false)
    assert.deepEqual(frameAt(recorded, s.initialExits, 0).gates, next.exits)
    assert.ok(usableFootage(JSON.parse(JSON.stringify(recorded)), next))
    assert.ok(!usableFootage(recorded, s))
    const route = legalMoves(next).find((x) => x.to === '陆家嘴' && x.path.includes('南京东路'))!
    const stopped = move(next, route)
    const trip = recordTrip(recorded, next, stopped, route)!
    assert.deepEqual(trip, recordTrip(g.history, s, stopped, route))
    assert.ok(usableFootage(trip, stopped))
    assert.deepEqual(trip.steps[1].stops, ['人民广场', '南京东路'])
    assert.equal(trip.steps[1].out, 0)
    assert.deepEqual(
      frameAt(trip, raw.initialExits, 1).positions,
      stopped.players.map((p) => (onBoard(p) ? p.station : null)),
    )
    assert.ok(!usableFootage({ ...trip, origins: ['未知'] }, stopped))
  }
})

test('事件抉择结算一次，重开不继承任何复盘路径', () => {
  const map = cityBoard('shanghai')
  const game = fresh(map, map.settings, ['runner1'], 405)
  const s = roll(game.s)
  const route = legalMoves(s).find((m) => m.path.length > 0)!
  s.chances = [route.to]
  s.sites = { [route.to]: 'choice' }
  const reached = move(s, route)
  assert.equal(reached.phase, 'choice')
  const mid = recordTrip(game.history, s, reached, route)
  const final = decide(reached, 0)
  const result = recordTrip(mid, reached, final)
  assert.equal(result!.steps.length, 1)
  assert.deepEqual(result!.steps[0].stops, [s.players[s.turn].station, ...route.path])
  assert.equal(fresh(map, map.settings).history!.steps.length, 0)
})
