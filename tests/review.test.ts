import test from 'node:test'
import { strict as assert } from 'node:assert'
import { createAgents, takeTurn, clearRouteCache } from '../src/game/ai'
import { move, legalMoves, roll, decide } from '../src/game/engine'
import { onBoard } from '../src/game/score'
import { cityBoard, modeIds } from '../src/maps/catalog'
import { fresh } from '../src/ui/session'
import { recordTrip, usableFootage, frameAt } from '../src/ui/review'

test('所有赛制的逐步复盘位置与真实站位一致，提前抓捕后不播放未走路段', () => {
  let stopped = 0,
    shifted = 0
  for (const m of modeIds) {
    const map = cityBoard('shanghai', m)
    for (let seed = 21; seed < 26; seed++) {
      const g = fresh(map, map.settings, [], seed)
      const ai = createAgents(g.s)
      let actions = 0
      while (!g.s.winner) {
        const { next, step } = takeTurn(g.s, ai[g.s.players[g.s.turn].id])
        g.history = recordTrip(g.history, g.s, next, step)
        g.s = next
        const actual = frameAt(g.history!, g.s.initialExits, actions++)
        assert.deepEqual(actual.gates, g.s.exits)
        assert.deepEqual(
          actual.positions,
          g.s.players.map((p) => (onBoard(p) ? p.station : null)),
        )
        const travel = g.history!.steps.at(-1)!
        if (travel.out !== undefined && travel.stops.length - 1 < step.path.length) stopped++
        if (m === 'night' && travel.gates && !travel.escaped) shifted++
      }
      assert.equal(actions, g.history!.steps.length)
      assert.ok(usableFootage(JSON.parse(JSON.stringify(g.history)), g.s))
      assert.ok(!usableFootage({ ...g.history!, origins: ['未知'] }, g.s))
    }
    clearRouteCache(map)
  }
  assert.ok(stopped > 0)
  assert.ok(shifted > 0)
})

test('事件抉择结算一次，重开不继承任何复盘路径', () => {
  const map = cityBoard('shanghai', 'full')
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
