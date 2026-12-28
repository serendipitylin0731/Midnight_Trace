import test from 'node:test'
import assert from 'node:assert/strict'
import { observe, createAgents } from '../src/game/ai'
import { createGame, roll } from '../src/game/engine'
import { cityBoard } from '../src/maps/catalog'
import { tacticsQuestion, decisionQuestion } from '../scripts/seat'
const m = cityBoard('shanghai', 'full')

test('一个席位只有一套独立视野，未轮到时不能查询', () => {
  const s = createGame(m, m.settings, 84)
  assert.deepEqual(
    Object.keys(createAgents(s)),
    s.players.map((p) => p.id),
  )
  assert.throws(() => observe(s, 'runner2'), /自己的行动/)
  const view = observe(s, 'runner1')
  assert.notEqual(view.players[0], s.players[0])
  assert.deepEqual(view.players[0].hand, s.players[0].hand)
  assert.ok(view.players.slice(1).every((p) => !p.hand.length && p.previous === null))
  assert.ok(view.players.every((p) => p.station))
  assert.equal(view.seed, 0)
  assert.deepEqual(view.logs, [])
})
test('追方的本机视野及 DeepSeek 提问不受未公开的坐标、联络、道具与假信号影响', () => {
  const g = createGame(m, m.settings, 94)
  g.turn = g.settings.runners
  g.round = 4
  const s = roll(g)
  const p = s.players[s.turn]
  const t = { ...s, seed: 904, intel: { ...s.intel }, players: s.players.map((v) => ({ ...v })) }
  Object.assign(t.players[0], {
    station: '人民广场',
    line: '2',
    hidden: true,
    hand: ['jam'],
    visits: [s.meetings[0]],
  })
  t.intel.echoes = [{ station: '外环路', kind: 'ghost', path: ['莘庄'], through: 4 }]
  assert.deepEqual(observe(s, p.id), observe(t, p.id))
  assert.deepEqual(tacticsQuestion(s), tacticsQuestion(t))
  assert.deepEqual(decisionQuestion(s, s.meetings[0]), decisionQuestion(t, s.meetings[0]))
})
test('逃方看得见所有追方，但没有探测结果、个人滤镜和团队余额', () => {
  const s = roll(createGame(m, m.settings, 823))
  const p = s.players[s.settings.runners]
  p.filter = 'heat'
  s.intel.energy = 1
  s.intel.reports.push({
    kind: 'wide',
    radius: 150,
    center: '人民广场',
    count: 1,
    cost: 7,
    hunterId: p.id,
    round: 2,
  })
  const view = observe(s, s.players[0].id)
  assert.equal(view.intel.reports.length, 0)
  assert.notEqual(view.intel.energy, 1)
  assert.equal(view.players[s.settings.runners].station, p.station)
  assert.equal(view.players[s.settings.runners].filter, undefined)
  assert.doesNotMatch(tacticsQuestion(s).prompt, /个信号|装有热成像/)
})
