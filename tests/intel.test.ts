import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard } from '../src/maps/catalog'
import { createGame, roll, move, probe, useCard, visiblePlayers, legalMoves } from '../src/game/engine'
import { coverage, footprint, intelView, price, scanBlock, tickIntel } from '../src/game/intel'
import { decisionQuestion, draftQuestion, placementQuestion } from '../scripts/seat'
import { opening } from '../src/game/setup'
import { distance } from '../src/game/rail'
const map = cityBoard('shanghai', 'full')
const order = { center: '人民广场', kind: 'district' } as const
function scanStage() {
  const s = createGame(map, map.settings, 4823)
  s.turn = 3
  s.round = 2
  s.players[0].station = order.center
  s.players[1].station = '南京东路'
  s.players[1].hidden = true
  s.players[2].station = '花桥'
  return roll(s)
}
test('扫描只返回匿名总数，隐身不计，假人计入。落圈坐标不受出发站限制', () => {
  const s = scanStage()
  s.intel.echoes.push({ kind: 'decoy', station: order.center, path: [], through: 3 })
  const before = JSON.stringify(s)
  const t = probe(s, order)
  assert.equal(JSON.stringify(s), before)
  const report = t.intel.reports[0]
  assert.equal(report.count, 2)
  assert.equal(report.center, '人民广场')
  assert.equal(t.players[3].station, s.players[3].station)
  assert.equal(t.turn, 4)
  assert.equal(t.phase, 'roll')
  assert.equal(t.intel.energy, 1)
  assert.equal(t.intel.next, 4)
  assert.equal(t.intel.ready.hunter1, 5)
  assert.deepEqual(
    visiblePlayers(t, 'hunter').filter((p) => p.side === 'runner'),
    [],
  )
  assert.equal(intelView(t, 'runner').reports.length, 0)
  assert.equal(intelView(t, 'hunter').echoes.length, 0)
  assert.deepEqual(
    t.logs.filter((l) => l.audience === 'runner'),
    move(s, legalMoves(s)[0]).logs.filter((l) => l.audience === 'runner'),
  )
  assert.deepEqual(Object.keys(report).sort(), [
    'center',
    'cost',
    'count',
    'hunterId',
    'kind',
    'radius',
    'round',
  ])
})
test('免费预览没有真实信号。交换隐蔽对手、手牌和假人不改变输入或普通计数', () => {
  const s = scanStage()
  const t = structuredClone(s)
  t.players[0].station = '南京东路'
  t.players[0].hand = ['decoy']
  t.players[1].station = '人民广场'
  t.players[2].station = '滴水湖'
  t.seed = 996
  assert.equal(decisionQuestion(s).prompt, decisionQuestion(t).prompt)
  assert.deepEqual(probe(s, order).intel.reports, probe(t, order).intel.reports)
  t.intel.echoes = [{ kind: 'ghost', station: order.center, path: [], through: 2 }]
  assert.equal(decisionQuestion(s).prompt, decisionQuestion(t).prompt)
  assert.deepEqual(footprint(t, order), footprint(s, order))
  assert.notEqual(probe(s, order).intel.reports[0].count, probe(t, order).intel.reports[0].count)
})
test('第一轮、重复扫描、共享与个人冷却、余额不足和非法圈均不花点', () => {
  const s = scanStage()
  for (const forbidden of [
    { ...s, round: 1 },
    { ...s, phase: 'roll' as const },
    { ...s, turn: 1 },
    { ...s, intel: { ...s.intel, energy: 4 } },
  ])
    assert.equal(probe(forbidden, order), forbidden)
  assert.equal(probe(s, { ...order, center: '不存在' }), s)
  assert.equal(probe(s, { ...order, kind: 'line', line: '11B' }), s)
  const first = probe(s, order)
  assert.equal(probe(first, order), first)
  const next = roll(first)
  next.intel.energy = 10
  assert.ok(scanBlock(next))
  assert.ok(scanBlock({ ...next, round: 3 }))
  assert.equal(scanBlock({ ...next, round: 4 }), '')
  assert.ok(scanBlock({ ...next, round: 4, turn: 3 }))
  assert.equal(scanBlock({ ...next, round: 5, turn: 3 }), '')
})
test('追方可直接移动，路径经过隐藏目标仍会抓获，假人不会被抓', () => {
  const s = scanStage()
  const hunter = s.players[3]
  hunter.station = '人民广场'
  hunter.line = '2'
  s.players[0].station = '静安寺'
  s.intel.echoes = [{ kind: 'decoy', station: '南京东路', path: [], through: 3 }]
  const t = move(s, legalMoves(s).find((m) => m.to === '南京东路')!)
  assert.ok(t.players[1].captured)
  assert.equal(t.intel.reports.length, 0)
  assert.equal(t.intel.echoes.length, 1)
  assert.equal(t.intel.energy, s.intel.energy)
})
test('假人与隐身的独立结算、干扰上限、反向监听、热成像和鉴别器', () => {
  const s = scanStage()
  s.players[0].hidden = true
  s.intel.echoes = [{ kind: 'decoy', station: order.center, path: [], through: 3 }]
  s.players[3].hand = ['audit', 'thermal']
  const a = probe(useCard(s, 'audit'), order)
  assert.equal(a.intel.reports[0].mixed, true)
  assert.equal(a.intel.reports[0].heat, undefined)
  assert.equal(a.players[3].filter, undefined)
  const b = probe(useCard(s, 'thermal'), order)
  assert.equal(b.intel.reports[0].heat, false)
  assert.equal(b.intel.reports[0].count, 1)
  const u = roll({ ...b, turn: 0 })
  u.players[0].hand = ['listen', 'scramble']
  const tap = useCard(u, 'listen')
  assert.equal(tap.intel.intercepted?.center, order.center)
  assert.ok(!('count' in tap.intel.intercepted!))
  assert.equal(price(useCard(u, 'scramble'), 'wide'), 9)
  assert.equal(intelView(u, 'hunter').intercepted, undefined)
})
test('线路监听在指定线路上覆盖，跨环线接缝，信号到期后消失', () => {
  const s = scanStage()
  const line = map.lines.find((l) => l.loop)!
  const area = footprint(s, { kind: 'line', line: line.id, center: line.stops[0] })!
  const zone = coverage(map, area)
  assert.ok(zone.includes(line.stops.at(-1)!))
  assert.ok(zone.every((n) => line.stops.includes(n)))
  const u = roll({ ...s, turn: 0, phase: 'roll' })
  u.players[0].hand = ['ghost']
  const g = useCard(u, 'ghost')
  assert.equal(g.intel.echoes.length, 1)
  const target = g.intel.echoes[0].path[0]
  g.round++
  tickIntel(g)
  assert.equal(g.intel.echoes[0].station, target)
  assert.equal(g.intel.energy, 7)
  g.round += 2
  tickIntel(g)
  assert.equal(g.intel.echoes.length, 0)
})
test('双盲选角和选点问题均不受对方选择影响，出生区有安全间距', () => {
  const s = scanStage()
  const o = opening(map, s.settings, 4823)
  const changed = { ...s.settings, hunterRoles: ['nova', 'infra', 'radar'], abilities: { hunter1: 'pace' } }
  for (const cfg of [s.settings, changed]) {
    assert.equal(
      draftQuestion(map, cfg, 'runner', 1, o).prompt,
      draftQuestion(map, s.settings, 'runner', 1, o).prompt,
    )
    assert.equal(
      placementQuestion(map, cfg, 'runner', 1, o, []).prompt,
      placementQuestion(map, s.settings, 'runner', 1, o, []).prompt,
    )
  }
  for (const n of o.hunters) {
    assert.ok(o.runners.every((m) => distance(map, m, n) >= 4))
    assert.ok(o.exits.every((m) => distance(map, m, n) >= 3))
  }
})
