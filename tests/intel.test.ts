import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, roll, probe, move, visiblePlayers, legalMoves } from '../src/game/engine'
import { evidence } from '../src/game/evidence'
import { boards, cityBoard } from '../src/maps/catalog'
import { createAgents } from '../src/game/ai'
import { roles } from '../src/game/roles'
import { fullMaps } from '../src/maps/full'

test('direct hunter turns cannot skip or double a probe, including when holding a station', () => {
  const map = cityBoard('上海', 'full')
  let g = createGame(map, map.settings, 8160)
  g.turn = g.settings.runners
  for (let i = 0; i < map.settings.hunters; i++) {
    const s = roll(g)
    const seat = s.turn
    const first = legalMoves(s)[0]
    const explicit = probe(s)
    assert.equal(probe(explicit), explicit)
    g = move(s, first)
    assert.deepEqual(g, move(explicit, first))
    assert.equal(g.players[seat].stats.probes, 1)
    assert.equal(g.players[seat].previous?.scanned, true)
    assert.equal(s.players[seat].stats.probes, 0)
  }
  assert.equal(g.round, 2)
})

test('各城推荐阵容覆盖五十名角色，扩充席位也不会有重复角色', () => {
  const played = new Set<string>()
  for (const m of fullMaps) {
    const s = createGame(m, m.settings, 83111)
    for (const p of s.players) played.add(p.role)
    const all = createGame(m, { ...m.settings, runners: 4, hunters: 7, gates: 12 }, 83111)
    assert.equal(new Set(all.players.map((p) => p.role)).size, 11)
    assert.ok(all.players.every((p) => roles[p.role].side === p.side))
  }
  assert.deepEqual([...played].sort(), Object.keys(roles).sort())
})
test('四十余次交叉探测不排除真实站点，隐身或秘密换位不改变公开候选', () => {
  for (const { board: m } of boards.filter((e) => e.mode === 'full' || e.board.name === '上海')) {
    const s = createGame(m, m.settings, 2114)
    s.turn = s.settings.runners
    s.players[0].hidden = true
    const a = probe(roll(s))
    assert.deepEqual(evidence(a, 'runner'), [])
    const b = probe(roll(move(a, legalMoves(a)[0])))
    const groups = evidence(b, 'hunter')
    assert.equal(groups.length, s.settings.runners)
    for (const item of groups) {
      const p = b.players.find((q) => q.id === item.id)!
      assert.ok(item.candidates.includes(p.station), m.name + ' ' + p.station)
      if (p.hidden) assert.ok(!item.exact && item.reports.every((c) => c.band === null))
    }
    const decider = createAgents(b)[b.players[b.turn].id]
    const chosen = decider.chooseMove(b)
    b.players[0].station = m.exits[0]
    b.players[0].ticket = !b.players[0].ticket
    b.players[0].hand = ['jam']
    b.seed = 4291
    assert.deepEqual(evidence(b, 'hunter'), groups)
    assert.deepEqual(decider.chooseMove(b), chosen)
  }
})
test('未验票的逃跑者可能停在出口，公开探测不提前排除这种可能', () => {
  const m = cityBoard('上海', 'relay')
  const s = createGame(m, m.settings, 8492)
  s.players[0].station = s.exits[0]
  s.players[0].hidden = true
  s.turn = s.settings.runners
  const t = probe(roll(s))
  assert.ok(evidence(t, 'hunter')[0].candidates.includes(s.exits[0]))
  assert.ok(!visiblePlayers(t, 'hunter').some((p) => p.id === 'runner1'))
})

test('效果已公开的逃方和远程探测同时存在时，保留真实的已知位置', () => {
  const m = cityBoard('上海', 'full')
  const s = createGame(m, m.settings, 41987)
  s.turn = s.settings.runners
  s.players[0].revealed = true
  const next = probe(roll(s))
  const first = evidence(next, 'hunter').find((e) => e.id === 'runner1')!
  assert.equal(first.reports[0].station, null)
  assert.equal(first.exact, s.players[0].station)
  assert.deepEqual(first.candidates, [first.exact])
})
