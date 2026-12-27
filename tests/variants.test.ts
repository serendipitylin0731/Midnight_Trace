import assert from 'node:assert/strict'
import test from 'node:test'
import { createAgents } from '../src/game/ai'
import { createGame, move, roll, useCard } from '../src/game/engine'
import { shanghai } from '../src/maps/shanghai'
import { guangzhou } from '../src/maps/guangzhou'
import { beijing } from '../src/maps/beijing'
import { variantMap, variants } from '../src/maps/variants'

for (const base of [shanghai, guangzhou, beijing]) {
  test(base.name + ' · 切换模式保持城市、站点、线路和标准局配置不变', () => {
    const before = structuredClone(base)
    assert.equal(variantMap(base, 'standard'), base)
    for (const mode of ['express', 'detour'] as const) {
      const map = variantMap(base, mode)
      assert.equal(map.name, base.name)
      assert.equal(map.id, base.id)
      assert.equal(map.stations, base.stations)
      assert.equal(map.lines, base.lines)
      const starts = [...map.runnerStarts, ...map.hunterStarts]
      const markers = [...starts, ...map.chanceStarts, ...map.exits]
      assert.equal(markers.length, new Set(markers).size)
      assert.ok(markers.every((n) => map.stations[n]))
      assert.ok(
        map.exits.every((n) =>
          map.lines.some((line) => !line.loop && (line.stops[0] === n || line.stops.at(-1) === n)),
        ),
      )
      assert.ok(map.exits.length > map.hunterStarts.length)
      assert.equal(map.runnerStarts.length, 2)
      assert.equal(map.hunterStarts.length, 5)
      const full = createGame(map, { ...map.settings, runners: 2, hunters: 5 }, 42)
      assert.deepEqual(
        full.players.map((p) => p.station),
        starts,
      )

      if (mode === 'express') {
        assert.equal(map.settings.transfer, -1)
        assert.equal(map.settings.refresh, 2)
        assert.equal(full.chances.length, 16)
        for (const station of full.chances) {
          assert.ok(map.lines.filter((line) => line.stops.includes(station)).length >= 2, station)
        }
        for (const line of map.lines.filter((l) => l.stops.some((n) => map.runnerStarts.includes(n)))) {
          assert.ok(!line.stops.some((n) => map.exits.includes(n)), '每名逃跑者都必须换线')
        }
      } else {
        assert.equal(map.exits.length, 6)
        assert.notEqual(map.runnerStarts[0], base.runnerStarts[0])
        assert.notEqual(map.hunterStarts[0], base.hunterStarts[0])
      }

      map.settings.rounds++
      map.exits.pop()
      map.runnerStarts.pop()
      map.hunterStarts.pop()
      map.chanceStarts.pop()
      assert.notDeepEqual(variantMap(base, mode).exits, map.exits)
    }
    assert.deepEqual(base, before)
  })

  for (const mode of ['express', 'detour'] as const) {
    test(base.name + ' · ' + variants[mode].name + ' · AI 可以在回合上限内完成对局', () => {
      const map = variantMap(base, mode)
      for (const seed of [32, 407, 2507]) {
        let game = createGame(map, map.settings, seed)
        const agents = createAgents(game)
        let remaining = game.settings.rounds * game.players.length
        while (game.phase !== 'end') {
          assert.ok(remaining-- > 0)
          game = roll(game)
          const agent = agents[game.players[game.turn].id]
          const card = agent.chooseCard(game)
          if (card) game = useCard(game, card)
          const after = move(game, agent.chooseMove(game))
          assert.notEqual(after, game)
          game = after
        }
        assert.ok(game.winner)
      }
    })
  }
}
