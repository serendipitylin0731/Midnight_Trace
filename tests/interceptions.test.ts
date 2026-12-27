import assert from 'node:assert/strict'
import test from 'node:test'
import { junctionTable, assignJunctions } from '../scripts/junctions'
import { openingGaps } from '../scripts/openingReport'
import { postPolicies } from '../scripts/sentries'
import { createGame, roll, legalMoves } from '../src/game/engine'
import { createAgents } from '../src/game/ai'
import { cityBoard } from '../src/maps/catalog'
import { isInterchange } from '../src/game/rail'

test('公开的线路与候选出生区可以分配两个不同的中途封堵点，截断后各自搜索', () => {
  const map = cityBoard('shanghai', 'full')
  const s = createGame(map, map.settings, 678)
  const chart = junctionTable(map, s.settings.transfer)
  const posts = assignJunctions(s, chart, 2)
  assert.equal(posts.size, 2)
  assert.equal(new Set([...posts.values()].map((p) => p.station)).size, 2)
  const hidden = {
    ...s,
    seed: -1,
    players: s.players.map((p) =>
      p.side === 'runner'
        ? new Proxy(p, {
            get(unit, key) {
              if (key !== 'side') throw Error('Tried to read a runner secret')
              return unit.side
            },
          })
        : p,
    ),
  }
  assert.deepEqual(assignJunctions(hidden, chart, 2), posts)
  const bots = createAgents(s),
    policies = postPolicies(s, bots, posts)
  for (const [id, post] of posts) {
    assert.ok(id.startsWith('hunter'))
    assert.ok(isInterchange(map, post.station))
    assert.ok(!map.runnerStarts.includes(post.station))
    assert.ok(!s.exits.includes(post.station))
    assert.ok(post.goals.length && post.goals.every((n) => s.exits.includes(n)))
    const turn = roll({ ...s, turn: s.players.findIndex((p) => p.id === id) })
    const closed = { ...turn, exits: s.exits.filter((n) => !post.goals.includes(n)) }
    const policy = policies.get(id)!
    assert.ok(legalMoves(turn).some((m) => m.to === policy(turn).to))
    assert.deepEqual(policy(closed), bots[id].chooseMove(closed))
  }
})
test('直达或无中途枢纽时不凭空分配堵点', () => {
  const m = cityBoard('shanghai', 'full')
  const s = createGame(m, m.settings, 678)
  const table = junctionTable(m, 0)
  assert.equal(assignJunctions({ ...s, exits: [] }, table, 2).size, 0)
  assert.equal(assignJunctions(s, table, 0).size, 0)
})
test('按实际局数合并开局，有无某站分别计入平局的一半，并排除必开站', () => {
  const rows = [
    { n: 10, wins: 3, draws: 2, gates: { a: 1, b: 10 }, gatePoints: { a: 1, b: 4 } },
    { n: 20, wins: 6, draws: 8, gates: { a: 9, b: 20 }, gatePoints: { a: 7, b: 10 } },
  ]
  const gaps = openingGaps(rows)
  assert.equal(gaps.length, 1)
  assert.equal(gaps[0].opened, 10)
  assert.equal(gaps[0].whenOpen, 0.8)
  assert.equal(gaps[0].whenClosed, 0.3)
  assert.equal(gaps[0].difference, 0.5)
})
