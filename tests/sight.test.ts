import test from 'node:test'
import assert from 'node:assert/strict'
import { boards, cityBoard, scaleOf } from '../src/maps/catalog'
import { roles } from '../src/game/roles'
import { opening } from '../src/game/setup'
import { observe } from '../src/game/ai'
import { createGame, probe, roll, remember, visiblePlayers } from '../src/game/engine'
import { visibleDevices } from '../src/game/devices'
import { footprint, scanBlock, coverage } from '../src/game/intel'
import { distance } from '../src/game/rail'
import {
  centerBlock,
  localSignals,
  nearStations,
  projection,
  reachFor,
  watchedBy,
  withinStops,
} from '../src/game/sight'
import { decisionQuestion, tacticsQuestion } from '../scripts/seat'
import { fresh, resumeSession, packSession } from '../src/ui/session'
const map = cityBoard('浦江纵横')
test('巡轨署每席都获得全员出发站，真实坐标移动不会更新记录', () => {
  for (const runners of [2, 3, 4]) {
    const s = createGame(map, { ...map.settings, runners }, 381)
    const team = s.players.filter((p) => p.side === 'runner')
    const starts = Object.fromEntries(
      team.map((p) => [p.id, { round: 1, station: p.station, origin: true, line: null }]),
    )
    for (const [i, p] of team.entries()) p.station = starts[team[(i + 1) % runners].id].station
    remember(s)
    assert.ok(visiblePlayers(s, 'hunter').every((p) => p.side === 'hunter'))
    for (const [turn, p] of s.players.entries()) {
      if (p.side !== 'hunter') continue
      const view = observe({ ...s, turn }, p.id)
      assert.deepEqual(view.sightings, starts)
      assert.ok(view.players.every((q) => q.side === 'hunter' || (!q.station && !q.line)))
    }
  }
})
function frame() {
  const s = createGame(map, map.settings, 381)
  s.round = 3
  s.turn = s.settings.runners
  const list = ['南京东路', '豫园', '花桥', '人民广场', '嘉定新城', '上海南站', '世纪大道', '五角场']
  s.players.forEach((p, i) => Object.assign(p, { station: list[i], line: null }))
  s.intel.energy = 10
  return roll(s)
}
test('每名特员有视野值，三个规模的地图分别调整投放距离和近距上限', () => {
  const ids = Object.keys(roles)
  assert.equal(ids.length, 50)
  for (const id of ids) {
    const base = reachFor(id)
    assert.ok(base.sight >= 1 && base.sight <= 3)
    if (roles[id].side === 'runner') assert.equal(base.cast, 0)
    else assert.ok(base.cast >= 3 && base.cast <= 8, id)
    for (const { board } of boards) {
      const size = scaleOf(board)
      const actual = reachFor(id, board)
      const bonus =
        roles[id].side === 'hunter' ? (board.mode === 'orbit' && board.settings.contacts === 2 ? 1 : 2) : 0
      assert.equal(actual.sight, (size === '小型' ? Math.min(2, base.sight) : base.sight) + bonus)
      assert.equal(actual.cast, Math.round(base.cast * (size === '大型' ? 1 : size === '中型' ? 0.85 : 0.65)))
    }
  }
  assert.deepEqual(reachFor('radar', map), { sight: 3, cast: 8 })
  assert.deepEqual(reachFor('guard', map), { sight: 5, cast: 3 })
  assert.deepEqual(reachFor('scout'), { sight: 3, cast: 0 })
})
test('视野只走轨道最少站数，支持中途换线、支线与跨越环线始末站', () => {
  const s = frame(),
    hunter = s.players[s.turn]
  const near = nearStations(map, hunter)
  assert.equal(near.get('人民广场'), 0)
  assert.equal(near.get('南京东路'), 1)
  assert.equal(near.get('豫园'), 2)
  assert.equal(near.get('中山公园'), 4)
  assert.ok(!near.has('娄山关路'))
  const ring = map.lines.find((l) => l.loop)!
  assert.equal(withinStops(map, ring.stops[0], 1).get(ring.stops.at(-1)!), 1)
  assert.deepEqual(
    [...withinStops(map, '嘉定新城', 1).keys()].sort(),
    ['上海赛车场', '嘉定新城', '白银路', '马陆'].sort(),
  )
  assert.deepEqual([...withinStops(map, '_unknown_', 9)], [])
  hunter.prepaid = 4
  s.points = 0
  s.mods.radar = 5
  assert.deepEqual(nearStations(map, hunter), near)
  assert.deepEqual(nearStations(map, { ...hunter, escaped: true }), new Map())
})
test('近距有无信号只按站去重，隐藏、同站多人、过期假人和退场角色不泄漏额外信息', () => {
  const s = frame(),
    p = s.players[s.turn]
  const [a, b, c] = s.players
  const before = JSON.stringify(s.sightings)
  assert.deepEqual(localSignals(s, p).sort(), ['南京东路', '豫园'].sort())
  b.station = a.station
  c.station = '静安寺'
  c.captured = true
  s.intel.echoes = [
    { kind: 'ghost', station: '南京东路', through: 3, path: ['豫园'] },
    { kind: 'double', station: '豫园', through: 2, path: [] },
  ]
  assert.deepEqual(localSignals(s, p), ['南京东路'])
  a.hidden = b.hidden = true
  assert.deepEqual(localSignals(s, p), ['南京东路'])
  s.intel.echoes = []
  assert.deepEqual(localSignals(s, p), [])
  assert.equal(JSON.stringify(s.sightings), before)
  assert.ok(!visiblePlayers(s, 'hunter').some((q) => q.side === 'runner'))
  a.hidden = false
  a.revealed = true
  assert.deepEqual(localSignals(s, p), ['南京东路'])
  assert.deepEqual(
    visiblePlayers(s, 'hunter')
      .filter((q) => q.side === 'runner')
      .map((q) => q.id),
    [a.id],
  )
  assert.deepEqual(localSignals(s, s.players[s.turn + 1]), [])
})
test('同一盏信号由不同真人或假人触发，分席视野、战术提示和移动提示均无法分辨', () => {
  const s = frame(),
    p = s.players[s.turn]
  s.players[1].hidden = true
  const t = structuredClone(s)
  t.players[0].station = '娄山关路'
  t.players[0].hand = ['decoy']
  t.intel.echoes = [{ kind: 'decoy', station: '南京东路', through: 4, path: [] }]
  const view = observe(s, p.id)
  assert.deepEqual(view.intel.local, ['南京东路'])
  assert.ok(view.players.slice(0, 3).every((q) => !q.station))
  assert.deepEqual(view.intel.echoes, [])
  assert.deepEqual(observe(t, p.id), view)
  assert.deepEqual(tacticsQuestion(s), tacticsQuestion(t))
  assert.deepEqual(decisionQuestion(s), decisionQuestion(t))
  assert.match(tacticsQuestion(t).prompt, /附近有敌方信号 南京东路/)
  t.intel.echoes = []
  assert.deepEqual(observe(t, p.id).intel.local, [])
  assert.doesNotMatch(tacticsQuestion(t).prompt, /附近有敌方信号 南京东路/)
})
test('双方只识别近处的敌方陷阱，侦察不改变追方全图可见的规则', () => {
  const s = frame(),
    runner = s.players[0],
    hunter = s.players[s.turn]
  s.devices = [
    { station: '人民广场', side: 'hunter', kind: 'snare', through: 4 },
    { station: '人民广场', side: 'hunter', kind: 'store', through: 4 },
    { station: '花桥', side: 'hunter', kind: 'tape', through: 4 },
    { station: '豫园', side: 'runner', kind: 'tape', through: 4 },
  ]
  assert.deepEqual(
    visibleDevices(s, 'runner', runner).map((d) => d.kind),
    ['snare', 'tape'],
  )
  assert.equal(visibleDevices(s, 'hunter', hunter).length, 4)
  assert.equal(visibleDevices(s, 'runner').length, 1)
  assert.ok(watchedBy(s, '南京东路').some((p) => p.id === hunter.id))
  assert.ok(!watchedBy(s, '花桥').some((p) => p.id === hunter.id))
  assert.ok(localSignals(s, runner).includes('人民广场'))
  assert.equal(visiblePlayers(s, 'runner').filter((q) => q.side === 'hunter').length, s.settings.hunters)
  runner.station = '江苏路'
  assert.equal(visibleDevices(s, 'runner', runner).length, 1)
  assert.equal(observe({ ...s, turn: 0 }, runner.id).devices.length, 1)
})
test('四种主动探测均限制中心，范围增幅不延长投放，越界不花情报、不结束行动', () => {
  const s = frame(),
    p = s.players[s.turn]
  s.points = 4
  s.mods.radar = 5
  const cast = projection(map, p)
  const line = map.lines.find((l) => l.id === '2')!
  const limit = reachFor(p.role, map).cast
  const at = (d: number) => line.stops.find((n) => distance(map, p.station, n) === d)!
  const edge = at(limit),
    far = at(limit + 1)
  assert.ok(edge && far)
  assert.equal(cast.get(edge), limit)
  assert.equal(cast.has(far), false)
  assert.equal(projection(map, s.players[0]).size, 0)
  assert.match(centerBlock(map, s.players[0], edge), /不可探测/)
  for (const kind of ['focus', 'district', 'wide', 'line'] as const) {
    const options = kind === 'line' ? { kind, line: '2' } : { kind }
    const before = JSON.stringify(s)
    assert.ok(footprint(s, { ...options, center: far }))
    assert.match(scanBlock(s, kind, far), /超出投放范围/)
    assert.equal(probe(s, { ...options, center: far }), s)
    assert.equal(JSON.stringify(s), before)
    assert.equal(scanBlock(s, kind, edge), '')
    const t = probe(s, { ...options, center: edge })
    assert.equal(t.intel.reports[0]?.center, edge)
    assert.equal(t.turn, s.turn)
    assert.equal(t.points, 3)
    assert.equal(t.mods.radar, undefined)
    assert.equal(t.intel.next, s.round + 2)
    if (kind === 'line') assert.ok(coverage(map, t.intel.reports[0]).includes(far))
  }
  assert.ok(projection(map, { ...p, role: 'radar' }).has(far))
  assert.ok(!projection(map, { ...p, role: 'guard' }).has(edge))
})
test('存档不保存或接受由坐标派生的个人视野，读档按当前位置重新判断', () => {
  const match = fresh(map, map.settings, ['hunter1'], 83)
  const packed = packSession(match)
  assert.ok(!('local' in packed.s.intel))
  assert.ok(resumeSession(packed))
  packed.s.intel.local = ['花桥']
  assert.equal(resumeSession(packed), null)
})

test('21 张棋盘的双方出生候选区互在最远个人视野之外，最远投放仍需要移动布防', () => {
  const ids = Object.keys(roles).filter((id) => roles[id].side === 'hunter')
  for (const { board } of boards) {
    const sight = Math.max(...ids.map((id) => reachFor(id, board).sight))
    const cast = Math.max(...ids.map((id) => reachFor(id, board).cast))
    for (const seed of [0, 42, 33800277, 4294967295]) {
      const o = opening(board, board.settings, seed)
      for (const h of o.hunters) {
        const near = withinStops(board, h, sight)
        assert.ok(
          o.runners.every((r) => !near.has(r)),
          board.title + ' · ' + h,
        )
      }
    }
    const nodes = Object.keys(board.stations)
    for (const stop of nodes) {
      assert.ok(withinStops(board, stop, cast).size < nodes.length, board.title + ' · ' + stop)
    }
  }
})
