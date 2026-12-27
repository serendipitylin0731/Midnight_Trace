import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { plan } from '../src/game/planner'
import { boards } from '../src/maps/catalog'
import { createGame, roll, legalMoves, canProbe, probe, move, useCard } from '../src/game/engine'
import { createAgents } from '../src/game/ai'

test('三地全网车站与交路完整，支线归属清晰', () => {
  assert.deepEqual(
    fullMaps.map((m) => [m.name, m.lines.length, Object.keys(m.stations).length]),
    [
      ['上海', 24, 418],
      ['广州', 23, 333],
      ['北京', 28, 428],
    ],
  )
  assert.deepEqual(plan(fullMaps[0], '龙阳路', '磁浮', '浦东1号2号航站楼', 0)?.stops, [
    '龙阳路',
    '浦东1号2号航站楼',
  ])
  assert.equal(plan(fullMaps[0], '人民广场', null, '人民广场', 0), null)
  assert.equal(plan(fullMaps[0], '人民广场', '1', '南京东路', 0)?.cost, 3)
})
for (const { board, id } of boards)
  test(id + ' 全图连通，出口多于追踪者，可由独立智能体完整对局', () => {
    const stations = new Set(Object.keys(board.stations))
    assert.equal(new Set(board.lines.map((l) => l.id)).size, board.lines.length)
    const reachable = new Set([board.runnerStarts[0]])
    for (const line of board.lines) {
      assert.equal(line.stops.length, new Set(line.stops).size)
      assert.ok(line.stops.every((n) => stations.has(n)))
    }
    for (let i = 0; i < board.lines.length; i++)
      for (const l of board.lines) {
        if (l.stops.some((n) => reachable.has(n))) l.stops.forEach((n) => reachable.add(n))
      }
    assert.equal(reachable.size, stations.size)
    assert.ok(board.exits.length > board.settings.hunters)
    assert.equal(new Set(board.exits).size, board.exits.length)
    for (const n of [...board.exits, ...board.chanceStarts, ...board.hunterStarts, ...board.runnerStarts])
      assert.ok(stations.has(n), n)
    for (const n of board.exits) {
      const route = plan(board, board.runnerStarts[0], null, n, board.settings.transfer)
      assert.ok(route?.legs.length)
      assert.equal(route.stops.at(-1), n)
    }
    let s = createGame(board, board.settings, 605747)
    const bots = createAgents(s)
    let count = 0
    while (!s.winner) {
      assert.ok(++count <= s.settings.rounds * s.players.length)
      s = roll(s)
      if (canProbe(s)) s = probe(s)
      const bot = bots[s.players[s.turn].id],
        card = bot.chooseCard(s)
      if (card) s = useCard(s, card)
      const m = bot.chooseMove(s)
      assert.ok(legalMoves(s).some((v) => v.to === m.to && v.line === m.line))
      s = move(s, m)
    }
  })
