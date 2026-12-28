import { test } from 'node:test'
import assert from 'node:assert/strict'
import { teamOptions } from '../src/teamSizes'
import { fullMaps } from '../src/maps/full'
import { network, changeFare, connector, sameLine } from '../src/game/rail'
import { createGame, roll, legalMoves, move } from '../src/game/engine'
import { recordTrip } from '../src/ui/review'
import { actionFacts } from '../src/ui/actionFacts'
import { transferCost } from '../src/game/planner'

test('所有城市和可选逃方人数，单掷超出双方任意一方骰面上限的通道都可以分轮付清', () => {
  let pairs = 0
  for (const map of fullMaps)
    for (const count of new Set(teamOptions(map).map((t) => t.runners))) {
      const settings = { ...map.settings, ...teamOptions(map).find((t) => t.runners === count)! }
      const net = network(map)
      const base = roll(createGame(map, settings, 131))
      const actor = base.players[0]
      const shortest = Math.min(settings.hunterDie, settings.runnerDie)
      for (const [station, lines] of net.lines)
        for (const line of lines)
          for (const route of lines) {
            if (connector(route.service)) continue
            const expected = changeFare(map, station, line.id, route.id, settings.transfer)
            if (expected <= shortest) continue
            const context = [map.name, count, station, line.id, route.id].join('/')
            pairs++
            let prepaid = 0
            for (let i = 0; i < expected; i++) {
              const s = {
                ...base,
                players: base.players.map((p) =>
                  p.id === actor.id
                    ? { ...p, station, line: line.id, role: 'swift', prepaid: prepaid || undefined }
                    : p,
                ),
                points: 1,
                afters: [],
                mods: {},
                ops: { ...base.ops, now: null },
              }
              const p = s.players[0]
              assert.equal(transferCost(s, p, route.id), expected - prepaid, context)
              const choices = legalMoves(s)
              const switchOnly = choices.find(
                (m) =>
                  !m.path.length &&
                  m.line &&
                  sameLine(m.line, route.id) &&
                  net.services.get(m.line) === (route.service ?? 'urban'),
              )
              if (prepaid === expected - 1) {
                assert.equal(switchOnly?.cost, 1, context)
                break
              }
              assert.ok(!switchOnly, context)
              const wait = choices[0]
              assert.equal(wait.deposit, 1, context)
              assert.equal(actionFacts(s, s.players.at(-1)!.id), null)
              assert.ok(actionFacts(s, p.id)!.travel.some((text) => text.includes('预付')))
              const next = move(s, wait)
              const record = recordTrip(
                { origins: s.players.map((unit) => unit.station), steps: [] },
                s,
                next,
                wait,
              )
              assert.equal(record?.steps[0].deposit, 1)
              prepaid += wait.cost
              assert.equal(next.players[0].prepaid, prepaid, context)
              assert.equal(next.players[0].station, station, context)
              assert.equal(next.players[0].line, line.id, context)
            }
          }
    }
  assert.ok(pairs > 0)
})
