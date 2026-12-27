import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boards, cityBoard, modeIds } from '../src/maps/catalog'
import { fullMaps } from '../src/maps/full'
import {
  changeRound,
  incidents,
  needsStamp,
  retireGate,
  willEscape,
  type IncidentId,
} from '../src/game/operations'
import {
  createGame,
  roll,
  legalMoves,
  move,
  visibleLogs,
  visiblePlayers,
  probeRadius,
} from '../src/game/engine'
import { travelRules, segmentFare } from '../src/game/planner'
import { createAgents, takeTurn, clearRouteCache } from '../src/game/ai'
import { draftLineup } from '../src/game/lineup'
import { rideFare, changeFare } from '../src/game/rail'
import type { BoardMap, GameState } from '../src/game/types'

test('五种赛制独立保存设置，真实线路不因星环改变，所有推荐和人数上限的部署都合法', () => {
  assert.equal(boards.length, 80)
  assert.equal(new Set(boards.map((e) => e.id)).size, 80)
  for (const m of fullMaps) {
    const group = modeIds.map((id) => cityBoard(m.name, id))
    assert.equal(new Set(group.map((n) => n.settings)).size, 5)
    for (const b of group) {
      assert.deepEqual(b.lines.slice(0, m.lines.length), m.lines)
      const ring = b.lines.filter((l) => l.service === 'orbit')
      assert.equal(ring.length, b.mode === 'orbit' ? 1 : 0)
      if (ring.length) {
        assert.equal(ring[0].stops.length, 8)
        assert.ok(ring[0].loop)
      }
      for (const cfg of [b.settings, { ...b.settings, runners: 4, hunters: 7, gates: 12 }]) {
        const s = createGame(b, cfg, 9172)
        assert.ok(s.exits.length > s.players.length)
        assert.equal(
          new Set([...s.exits, ...s.players.map((p) => p.station)]).size,
          s.players.length + s.exits.length,
        )
        assert.equal(!!s.ops.checkpoints.length, b.mode === 'relay')
        if (b.mode === 'relay') {
          assert.ok(s.ops.checkpoints.length >= 8)
          assert.ok(
            s.ops.checkpoints.every(
              (n) => !b.exits.includes(n) && !s.chances.includes(n) && !b.runnerStarts.includes(n),
            ),
          )
        }
        assert.equal(!!s.ops.shift, b.mode === 'night')
      }
    }
  }
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((i) => rideFare('orbit', i)),
    [1, 1, 1, 2, 2, 2, 3],
  )
})
test('全城通告按轮预告，关闭或调整间隔，不改变之前的状态', () => {
  const m = fullMaps[0]
  const first = createGame(m, { ...m.settings, interval: 3 }, 1233)
  const forecast = first.ops.next
  assert.equal(forecast?.round, 2)
  assert.deepEqual(forecast, createGame(m, first.settings, 1233).ops.next)
  assert.equal(createGame(m, { ...m.settings, interval: 0 }, 1233).ops.next, null)
  assert.throws(() => createGame(m, { ...m.settings, interval: -1 }), RangeError)
  const before = JSON.stringify(first)
  let s = first
  while (s.round === 1) {
    const r = roll(s)
    s = move(r, legalMoves(r)[0])
  }
  assert.equal(JSON.stringify(first), before)
  assert.deepEqual(s.ops.now, forecast)
  assert.equal(s.ops.next?.round, 5)
  assert.notEqual(s.ops.next?.id, forecast?.id)
  assert.ok(visibleLogs(s, 'hunter').some((l) => l.type === 'incident'))
  s.round = 3
  changeRound(s)
  assert.equal(s.ops.now, null)
  assert.equal(s.ops.next?.round, 5)
  const ids = new Set()
  for (let i = 0; i < 400; i++) ids.add(createGame(m, m.settings, i).ops.next?.id)
  assert.equal(ids.size, 20)
})
test('全城事件的费用、雷达、护盾、刷新及到站奖励都进实际结算', () => {
  const base = fullMaps[0]
  const make = (id: IncidentId, hunter = false) => {
    const s = createGame(base, base.settings, 31)
    s.round = 2
    s.ops.next = { id, round: 2, line: '1' }
    const actor = s.players[(s.turn = hunter ? s.settings.runners : 0)]
    actor.station = '人民广场'
    actor.line = '2'
    actor.ready = 5
    actor.bonus = -1
    s.devices = [{ station: '上海南站', kind: 'mist', side: 'runner', through: 3 }]
    changeRound(s)
    return roll(s)
  }
  for (const id of Object.keys(incidents) as IncidentId[]) {
    const s = make(id)
    assert.ok(s.points > 0)
    assert.ok(legalMoves(s).length)
  }
  const line = base.lines.find((l) => l.id === '1')!
  function fare(id: IncidentId) {
    const s = make(id)
    return segmentFare(line, 3, travelRules(s, s.players[0]))
  }
  assert.equal(fare('work'), 4)
  assert.equal(fare('bypass'), 2)
  assert.equal(fare('rhythm'), 2)
  assert.equal(make('wash').devices.length, 0)
  assert.equal(make('wash').lost, 0)
  assert.equal(make('power').players[0].ready, 4)
  assert.equal(make('gift').players[0].hand.length, 3)
  assert.equal(make('banner').players[0].shield, true)
  assert.ok(make('festival').afters.includes('loot'))
  assert.ok(make('snack').afters.includes('junction'))
  assert.ok(make('nonstop').afters.includes('straight'))
  assert.equal(make('net').mods.discount, 1)
  assert.equal(probeRadius(make('net', true)), base.settings.radius + 1)
  assert.equal(probeRadius(make('fog', true)), Math.max(1, base.settings.radius - 1))
})
test('末班改道先预告，使用排定关闭的出口取消对应新口，不重开，不重叠机会站', () => {
  const m = cityBoard('上海', 'night')
  const s = createGame(m, { ...m.settings, interval: 0 }, 8942)
  const first = s.ops.shift!
  assert.equal(first.round, 4)
  const used = first.closing[0]
  s.players[0].station = used
  s.players[0].escaped = true
  retireGate(s, used)
  assert.equal(s.ops.shift?.closing.length, 1)
  assert.equal(first.closing.length, 2)
  for (let i = 2; i <= s.settings.rounds; i++) {
    const shift = s.ops.shift
    s.round = i
    changeRound(s)
    assert.equal(s.exits.length, s.settings.gates - 1)
    assert.ok(!s.exits.includes(used))
    if (shift?.round === i) {
      assert.ok(shift.opening.every((n) => s.exits.includes(n)))
      assert.ok(shift.closing.every((n) => !s.exits.includes(n)))
      assert.ok(s.exits.every((n) => !s.chances.includes(n) && !s.sites[n]))
    }
  }
  assert.equal(s.ops.shift, null)
})
function toy(mode: BoardMap['mode']): GameState {
  const m: BoardMap = {
    id: 'sample',
    name: '岔路城',
    title: '',
    description: '',
    mode,
    stations: Object.fromEntries('ABCDEFPGZYX'.split('').map((n, i) => [n, [i, 0]])),
    lines: [
      ['A', 'B'],
      ['B', 'C', 'D'],
      ['D', 'E', 'F'],
      ['B', 'P', 'G', 'D'],
      ['F', 'Z', 'Y', 'X'],
    ].map((stops, i) => ({ id: String(i + 1), color: 'blue', stops })),
    runnerStarts: ['A', 'X'],
    hunterStarts: ['Y'],
    exits: ['F', 'Z'],
    chanceStarts: [],
    settings: { ...fullMaps[0].settings, runners: 2, hunters: 1, gates: 2, chances: 0, interval: 0 },
  }
  const s = createGame(m, m.settings, 21)
  s.ops.checkpoints = ['G']
  const r = roll(s)
  r.points = 10
  return r
}
test('接力允许同起终线保留一条稍贵的验票路线，途经即可本次撤离并支援下家', () => {
  const s = toy('relay')
  const p = s.players[0]
  assert.ok(needsStamp(s, p))
  const paths = legalMoves(s).filter((m) => m.to === 'F')
  assert.equal(paths.length, 2)
  const [direct, withTicket] = paths
  assert.ok(!willEscape(s, p, direct))
  assert.ok(!move(s, direct).players[0].escaped)
  assert.ok(withTicket.path.includes('G') && willEscape(s, p, withTicket))
  const next = move(s, withTicket)
  assert.ok(next.players[0].ticket && next.players[0].escaped)
  assert.equal(next.players[1].savedPass, 1)
  assert.ok(!next.exits.includes('F'))
  assert.ok(!visibleLogs(next, 'hunter').some((l) => l.text.includes('验票')))
  assert.ok(!p.ticket)
  const seen = move(s, legalMoves(s).find((m) => m.to === 'G')!)
  seen.players[0].revealed = true
  assert.ok(seen.players[0].ticket && !visiblePlayers(seen, 'hunter').find((p) => p.id === 'runner1')!.ticket)
})
test('换乘狂潮的零费换线仍计换乘次数并缩短冷却', () => {
  const s = toy('express')
  s.players[0].ready = 6
  const path = legalMoves(s).find((m) => m.to === 'F')!
  assert.equal(changeFare(s.map, 'B', '1', '2'), 0)
  assert.equal(path.transfer, 0)
  assert.equal(path.cost, path.path.length)
  const r = move(s, path)
  assert.equal(r.players[0].ready, 5)
  assert.equal(r.players[0].stats.changes, 2)
})
test('全部城市赛制可独立完成，轮流探测，游戏不出现超界、死循环或重复撤离', () => {
  for (const { board: m } of boards) {
    const seed = 12349
    let s = createGame(m, draftLineup(m.settings, seed), seed)
    const agents = createAgents(s)
    let turns = 0
    while (!s.winner) {
      const p = s.players[s.turn]
      s = takeTurn(s, agents[p.id]).next
      if (p.side === 'hunter')
        assert.equal(s.players.find((q) => q.id === p.id)!.stats.probes, p.stats.probes + 1)
      assert.ok(++turns <= s.settings.rounds * s.players.length)
      assert.ok(s.exits.length > 0)
    }
    const out = s.players.filter((p) => p.escaped)
    assert.equal(new Set(out.map((p) => p.station)).size, out.length)
    if (m.mode === 'relay') assert.ok(out.every((p) => p.ticket))
    clearRouteCache(m)
  }
})
