import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard } from '../src/maps/catalog'
import { createGame, roll, move, probe, useCard, visiblePlayers, legalMoves } from '../src/game/engine'
import { coverage, footprint, intelView, price, scanBlock, tickIntel } from '../src/game/intel'
import { decisionQuestion, draftQuestion, placementQuestion, tacticsQuestion } from '../scripts/seat'
import { opening } from '../src/game/setup'
import { distance } from '../src/game/rail'
const map = cityBoard('shanghai')
const order = { center: '人民广场', kind: 'district' } as const
function scanStage() {
  const s = createGame(map, map.settings, 4823)
  s.turn = 3
  s.round = 2
  s.players[0].station = order.center
  s.players[1].station = '南京东路'
  s.players[1].hidden = true
  s.players[2].station = '花桥'
  Object.assign(s.players[3], { station: '江苏路', role: 'hound', ability: 'hound' })
  return { ...roll(s), points: 1 }
}
test('扫描只返回匿名总数，隐身不计，假人计入。投放范围内可自由落圈', () => {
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
  // Both alternative positions are inside the district but outside passive sight.
  s.players[s.turn].station = '娄山关路'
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
    { ...s, points: 0 },
    { ...s, intel: { ...s.intel, energy: 4 } },
  ])
    assert.equal(probe(forbidden, order), forbidden)
  assert.equal(probe(s, { ...order, center: '不存在' }), s)
  assert.equal(probe(s, { ...order, kind: 'line', line: '11B' }), s)
  const first = probe(s, order)
  assert.equal(probe(first, order), first)
  const next = { ...roll(first), points: 2 }
  next.intel.energy = 10
  assert.ok(scanBlock(next))
  assert.ok(scanBlock({ ...next, round: 3 }))
  assert.equal(scanBlock({ ...next, round: 4 }), '')
  assert.ok(scanBlock({ ...next, round: 4, turn: 3 }))
  assert.equal(scanBlock({ ...next, round: 5, turn: 3 }), '')
})
test('扫描花 1 行动点，余点可出牌、选路与抓获，重掷不退还扫描费用', () => {
  const s = scanStage()
  s.points = 3
  s.die = 1
  s.chances = []
  const hunter = s.players[s.turn]
  hunter.station = '静安寺'
  hunter.line = '2'
  hunter.hand = ['boost', 'reroll']
  const previous = legalMoves(s).find((m) => m.to === '南京东路')!
  const scanned = probe(s, order)
  assert.equal(scanned.turn, s.turn)
  assert.equal(scanned.phase, 'move')
  assert.equal(scanned.points, 2)
  assert.equal(probe(scanned, order), scanned)
  assert.equal(move(scanned, previous), scanned)
  const rerolled = useCard(scanned, 'reroll')
  assert.equal(rerolled.usedCard, 'reroll')
  assert.equal(rerolled.points, s.points + (rerolled.die - s.die) - 1)
  const boosted = useCard(scanned, 'boost')
  assert.equal(boosted.points, 4)
  assert.equal(useCard(probe({ ...s, points: 12 }, order), 'boost').points, 11)
  const end = move(boosted, previous)
  assert.ok(end.players[0].captured)
  const actor = end.players[s.turn]
  assert.equal(actor.station, '人民广场')
  assert.equal(actor.stats.probes, 1)
  assert.equal(actor.previous?.scanned, true)
  assert.equal(actor.previous?.locked, true)
  assert.equal(actor.previous?.stops, 2)
})
test('追方可直接移动，路径经过隐藏目标仍会抓获，假人不会被抓', () => {
  const s = scanStage()
  const hunter = s.players[3]
  hunter.station = '人民广场'
  hunter.line = '2'
  s.players[0].station = '静安寺'
  s.intel.echoes = [{ kind: 'decoy', station: '南京东路', path: [], through: 3 }]
  const t = move(
    s,
    legalMoves(s).find((m) => m.to === '南京东路')!,
  )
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

test('小图独立校准圈与监听半径，开局提示使用实际公共覆盖量', async () => {
  const { scanRadius, typicalScans } = await import('../src/game/intel')
  const { boards } = await import('../src/maps/catalog')
  assert.deepEqual(typicalScans(map), [19, 45, 89])
  assert.equal(scanRadius(map, 'line'), 3)
  for (const { board } of boards.filter((b) => b.board.compact)) {
    const [small, area, wide] = typicalScans(board)
    assert.ok(
      small >= 3 && small < area && area < wide && wide < Object.keys(board.stations).length * 0.26,
      board.name,
    )
    assert.ok([2, 3].includes(scanRadius(board, 'line')))
    for (const center of Object.keys(board.stations)) {
      const rings = (['focus', 'district', 'wide'] as const).map((kind) =>
        coverage(board, { kind, center, radius: scanRadius(board, kind), round: 2 }),
      )
      assert.ok(rings[0].includes(center))
      assert.ok(rings[0].every((n) => rings[1].includes(n)) && rings[1].every((n) => rings[2].includes(n)))
    }
  }
})

test('逐站检查每条交路的监听极限，任何中心或增幅都不能听完整条线路', async () => {
  const { listenLimit, maxListenRadius } = await import('../src/game/intel')
  const { boards } = await import('../src/maps/catalog')
  let total = 0,
    allowed = 0,
    centers = 0
  for (const { board: b } of boards)
    for (const line of b.lines) {
      total++
      const count = line.stops.length,
        cap = listenLimit(line)
      if (cap) allowed++
      assert.equal(cap > 0, count >= 6 && !['walk', 'shuttle'].includes(line.service ?? 'urban'))
      for (const [index, center] of line.stops.entries()) {
        centers++
        const zone = coverage(b, { center, round: 2, radius: 300, kind: 'line', line: line.id })
        const note = b.name + ' ' + line.id + ' ' + center
        if (!cap) {
          assert.deepEqual(zone, [], note)
          continue
        }
        assert.ok(zone.length * 2 <= count && zone.length <= 2 * maxListenRadius + 1, note)
        assert.equal(new Set(zone).size, zone.length, note)
        const backward = line.loop ? cap : Math.min(cap, index)
        const forward = line.loop ? cap : Math.min(cap, count - 1 - index)
        assert.equal(zone.length, backward + 1 + forward, note)
        assert.equal(zone[backward], center, note)
        zone.forEach((name, i) =>
          assert.equal(name, line.stops[(index - backward + i + count) % count], note),
        )
      }
    }
  assert.deepEqual({ total, allowed, centers }, { total: 326, allowed: 285, centers: 6639 })
})
test('短线禁止付费监听，线路区间按真实站序截断，换乘站不跨线', () => {
  const s = scanStage()
  const route = (line: string, center: string) => footprint(s, { kind: 'line', line, center })
  const invalid = { kind: 'line' as const, line: '磁浮', center: '龙阳路' }
  assert.equal(footprint(s, invalid), null)
  assert.equal(probe(s, invalid), s)
  assert.equal(route('2', '花桥'), null)
  assert.deepEqual(coverage(map, route('2', '人民广场')!), [
    '浦东南路',
    '陆家嘴',
    '南京东路',
    '人民广场',
    '南京西路',
    '静安寺',
    '江苏路',
  ])
  assert.deepEqual(coverage(map, route('2', '浦东1号2号航站楼')!), [
    '浦东1号2号航站楼',
    '海天三路',
    '远东大道',
    '凌空路',
  ])
  s.mods.radar = 5
  assert.equal(route('2', '人民广场')?.radius, 5)
  assert.deepEqual(coverage(map, route('机场', '三林南')!), ['景洪路', '三林南', '康桥东'])
  assert.deepEqual(coverage(map, route('机场', '虹桥2号航站楼')!), ['虹桥2号航站楼', '中春路'])
  assert.deepEqual(coverage(map, route('5A', '东川路')!), ['北桥', '剑川路', '东川路', '金平路', '华宁路'])
})
test('分席提问标明可监听站数，反向监听只交付截获的区间', () => {
  const s = scanStage()
  s.meetings = ['人民广场', '龙阳路', '三林南', '浦东1号2号航站楼']
  const { prompt } = tacticsQuestion(s)
  assert.match(prompt, /人民广场\([^ ]*2#7/)
  assert.doesNotMatch(prompt, /龙阳路\([^ ]*磁浮#0/)
  const local = (station: string) =>
    tacticsQuestion({ ...s, players: s.players.map((p, i) => (i === s.turn ? { ...p, station } : p)) }).prompt
  assert.match(local('龙阳路'), /龙阳路\([^ ]*磁浮#0/)
  assert.match(local('三林南'), /三林南\([^ ]*机场#3/)
  assert.match(local('浦东1号2号航站楼'), /浦东1号2号航站楼\([^ ]*2#4/)
  const after = probe(s, { kind: 'line', center: '人民广场', line: '2' })
  assert.match(tacticsQuestion(after).prompt, /人民广场 · 2 号线监听 · 1 个信号/)
  const runner = roll({ ...after, turn: 0 })
  runner.players[0].hand = ['listen']
  const intercepted = useCard(runner, 'listen')
  const tap = tacticsQuestion(intercepted).prompt
  assert.match(tap, /交路2 区间 浦东南路→陆家嘴→南京东路→人民广场→南京西路→静安寺→江苏路/)
  assert.doesNotMatch(tap, /个信号|#可监听站数|团队情报/)
  intercepted.intel.reports[0].count = 11
  assert.equal(tacticsQuestion(intercepted).prompt, tap)
})
test('监听只计选中区间内的可见信号与假人，区域外同线信号和换乘支路不计', () => {
  const s = scanStage()
  s.intel.echoes = [
    { station: '静安寺', kind: 'decoy', through: 3, path: [] },
    { station: '中山公园', kind: 'double', through: 2, path: [] },
    { station: '大世界', kind: 'handoff', through: 3, path: [] },
  ]
  s.players[0].station = '江苏路'
  s.players[1].station = '中山公园'
  const before = s.players[s.turn].station
  const r = probe(s, { center: '人民广场', kind: 'line', line: '2' })
  assert.equal(r.intel.reports[0].count, 2)
  assert.equal(r.intel.reports[0].radius, 3)
  assert.equal(r.intel.energy, 0)
  assert.equal(r.players[s.turn].station, before)
  assert.equal(r.intel.next, 4)
  assert.equal(r.intel.ready.hunter1, 5)
})
