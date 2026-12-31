import test from 'node:test'
import { strict as assert } from 'node:assert'
import { actionFacts, acknowledge, personalRoute } from '../src/ui/actionFacts'
import { cityBoard } from '../src/maps/catalog'
import { createGame, roll, castSkill, useCard, probe } from '../src/game/engine'
import { travelRules } from '../src/game/planner'

const m = cityBoard('shanghai')

test('个人进度只计算本人的联络、验票和最终撤离，队友撤离不加进度', () => {
  const s = createGame(m, m.settings, 678)
  const [p, teammate] = s.players
  s.settings = { ...s.settings, contacts: 2 }
  s.map = { ...s.map, mode: 'relay' }
  const count = () => {
    const { completed, total } = personalRoute(s, p)!
    return [completed, total]
  }
  teammate.escaped = true
  teammate.ticket = true
  teammate.visits = s.meetings.slice(0, 2)
  assert.deepEqual(count(), [0, 4])
  p.visits = [s.meetings[0]]
  assert.deepEqual(count(), [1, 4])
  p.ticket = true
  p.visits.push(s.meetings[1])
  assert.deepEqual(count(), [3, 4])
  p.captured = true
  assert.deepEqual(count(), [3, 4])
  p.captured = false
  p.escaped = true
  assert.deepEqual(count(), [4, 4])
  assert.equal(
    personalRoute(
      s,
      s.players.find((v) => v.side === 'hunter')!,
    ),
    null,
  )
  s.map = m
  s.meetings = []
  assert.deepEqual(count(), [1, 1])
})

test('当前行动明细只属于操作者，队友与追方不能查牌或收取私密提示', () => {
  const fresh = createGame(m, m.settings, 678)
  assert.equal(actionFacts(fresh, 'runner1'), null)
  fresh.players[0].hand = ['cloak']
  const s = roll(fresh)
  const next = useCard(s, 'cloak')
  assert.notEqual(s, next)
  assert.equal(actionFacts(next, 'runner1')?.card, 'cloak')
  assert.equal(acknowledge(s, next, 'runner1')?.card, 'cloak')
  assert.match(acknowledge(s, next, 'runner1')!.text, /隐身/)
  for (const p of s.players.slice(1)) {
    assert.equal(actionFacts(next, p.id), null)
    assert.equal(acknowledge(s, next, p.id), null)
  }
  assert.ok(actionFacts(next, 'runner1')?.after.some((v) => v.includes('隐身')))
  assert.equal(acknowledge(next, next, 'runner1'), null)
})

test('换乘次数、下次加减速、主动技能与计费裁判一致', () => {
  const g = createGame(m, m.settings, 678)
  g.round = 2
  g.players[0].savedPass = 1
  const s = roll(g)
  const next = castSkill(s)
  assert.equal(next.cast, true)
  next.players[0].bonus = -1
  const facts = actionFacts(next, 'runner1')!
  const rules = travelRules(next, next.players[0])
  assert.equal(facts.points, next.points)
  assert.equal(facts.die, next.die)
  assert.ok(facts.skill)
  assert.ok(facts.travel.some((v) => v.includes('免 ' + rules.passes + ' 次')))
  assert.ok(facts.status.some((v) => v.includes('下次行动点 −1')))
  assert.match(acknowledge(s, next, 'runner1')!.text, /折光步/)
  const capped = roll(createGame(m, m.settings, 88))
  capped.players[0].hand = ['boost']
  capped.points = 11
  const boosted = useCard(capped, 'boost')
  assert.match(acknowledge(capped, boosted, 'runner1')!.text, /11 → 12/)
})

test('探测通知以实际返回结果为准，隐身者的车站和距离不会进入提示', () => {
  const g = createGame(m, m.settings, 1109)
  g.round = 2
  g.turn = g.settings.runners
  g.players[g.turn].station = '静安寺'
  for (const p of g.players) if (p.side === 'runner') p.hidden = true
  const s = roll(g)
  const p = s.players[s.turn]
  s.points = 4
  const next = probe(s, { kind: 'district', center: '人民广场' })
  assert.equal(next.intel.reports[0].count, 0)
  assert.ok(actionFacts(next, p.id)?.status.some((v) => v.includes('已扫描')))
  assert.equal(acknowledge(s, next, p.id), null)
  assert.equal(acknowledge(s, next, 'runner3'), null)
  const details = actionFacts(s, p.id)!
  assert.ok(details.status.some((v) => v.includes('情报')))
  for (const runner of g.players.slice(0, g.settings.runners)) {
    assert.ok(!JSON.stringify(details).includes(runner.station))
  }
})
