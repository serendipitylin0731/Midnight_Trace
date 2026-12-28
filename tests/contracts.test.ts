import test from 'node:test'
import assert from 'node:assert/strict'
import { baseLine } from '../src/game/rail'
import { cityBoard } from '../src/maps/catalog'
import { fullMaps } from '../src/maps/full'
import { fresh } from '../src/ui/session'
import { contracts, directions, localContract, progress } from '../src/ui/contracts'
import { emptyPassport, stamp, checkedPassport, type Passport } from '../src/ui/passport'

test('每城两份唯一委托，所有线路提示都能匹配真实可达的沿线站', () => {
  assert.equal(contracts.length, 42)
  assert.equal(new Set(contracts.map((c) => c.id)).size, 42)
  assert.equal(new Set(contracts.map((c) => c.name)).size, 42)
  for (const m of fullMaps) {
    for (const side of ['runner', 'hunter'] as const) {
      const c = localContract(m, side)!
      const map = cityBoard(c.city)
      const { s, history } = fresh(map, map.settings, [side + '1'], 6831)
      const p = s.players.find((p) => p.side === side)!
      const initial = progress(c, s, p, history)
      assert.ok(initial.active && !initial.completed)
      for (const g of c.goals)
        if (g.services) {
          const hint = directions(map, p, s.settings.transfer, g)
          const lines = map.lines.filter((l) => g.services!.includes(baseLine(l.id)))
          assert.ok(
            g.services.every((id) => lines.some((l) => baseLine(l.id) === id)),
            c.name,
          )
          if (hint.here) {
            assert.ok(lines.some((l) => l.stops.includes(p.station)))
          } else {
            assert.equal(hint.options.length, 2)
            for (const r of hint.options) {
              assert.ok(r.trip && r.trip.cost > 0)
              assert.ok(lines.some((l) => l.stops.includes(r.to)))
            }
          }
        }
    }
  }
})

test('同一席位完成两项才盖章，末程计入，多人完成只发一张，全 AI 不发', () => {
  const map = cityBoard('shanghai')
  const g = fresh(map, map.settings, ['runner1', 'runner2'], 13)
  const book = emptyPassport()
  g.s.winner = 'runner'
  g.s.players[1].escaped = true
  const first = { turn: 0, round: 1, stops: ['南京东路', '人民广场', '新闸路'], lines: ['2', '1'] }
  g.history!.steps.push(first)
  assert.deepEqual(stamp(book, g).tickets, [])
  g.history!.steps.push({ ...first, turn: 1 })
  assert.deepEqual(stamp(book, { ...g, humans: ['runner1'] }).tickets, [])
  assert.deepEqual(stamp(book, { ...g, humans: [] }), book)
  const one = stamp(book, g)
  assert.deepEqual(one.newTickets, ['shanghai-runner'])
  g.s.players[0].escaped = true
  assert.deepEqual(stamp(book, g).newTickets, one.tickets)
  assert.deepEqual(stamp(one, g).newTickets, [])
  assert.deepEqual(stamp(one, g).tickets, one.tickets)
  assert.deepEqual(stamp(book, { ...g, history: undefined }).tickets, [])
})

test('成都环线委托接受沿途经过，换乘委托不接受只换站台或同一线路换支线', () => {
  const m = cityBoard('chengdu')
  const g = fresh(m, m.settings, ['runner1'], 15)
  g.s.winner = 'hunter'
  g.s.players[0].escaped = true
  const star = m.lines
    .find((l) => l.id === '7')!
    .stops.find((n) => m.lines.some((l) => l.id !== '7' && l.stops.includes(n)))!
  const l = m.lines.find((l) => l.id !== '7' && l.stops.includes(star))!
  const from = l.stops[l.stops.indexOf(star) - 1] ?? l.stops[1]
  g.history!.steps.push({ turn: 0, round: 2, stops: [from, star], lines: [l.id] })
  assert.deepEqual(stamp(emptyPassport(), g).tickets, ['chengdu-runner'])
  const b = cityBoard('shanghai')
  const h = fresh(b, b.settings, ['runner1', 'hunter1'], 33)
  h.s.winner = 'runner'
  h.s.players[0].escaped = true
  h.s.players[b.settings.runners].stats.catches = 1
  h.history!.steps.push(
    { turn: 0, round: 3, stops: ['同济大学', '四平路', '邮电新村'], lines: ['10A', '10B'] },
    { turn: b.settings.runners, round: 2, stops: ['世纪大道'], lines: ['4'] },
  )
  assert.deepEqual(stamp(emptyPassport(), h).tickets, [])
})

test('城市委托只在对应棋盘领取，旧版护照升级保留里程并过滤无效收藏', () => {
  const m = cityBoard('beijing')
  const g = fresh(m, m.settings, ['hunter1'], 8)
  g.s.winner = 'hunter'
  const p = g.s.players[m.settings.runners]
  p.stats.locks = 2
  p.stats.changes = 4
  assert.deepEqual(stamp(emptyPassport(), g).tickets, ['beijing-hunter'])
  assert.ok(!progress(localContract(cityBoard('南京'), 'hunter')!, g.s, p, g.history).active)
  const { tickets, newTickets, ...old } = emptyPassport()
  assert.deepEqual(checkedPassport({ ...old, miles: 50 } as Passport), { ...emptyPassport(), miles: 50 })
  const restored = checkedPassport({
    ...emptyPassport(),
    tickets: ['x', 'ningbo-runner', 'ningbo-runner'],
    newTickets: ['shanghai-hunter'],
  })
  assert.deepEqual(restored.tickets, ['ningbo-runner'])
  assert.deepEqual(restored.newTickets, [])
})
