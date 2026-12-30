import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard, boards } from '../src/maps/catalog'
import { observe } from '../src/game/ai'
import { deepSeekTurn } from '../src/game/deepseek'
import { createGame, legalMoves, move, probe, roll } from '../src/game/engine'
import { coverage, intelView, scanBlock, tickIntel, type PatrolFrame } from '../src/game/intel'
import { currentPatrol, openPatrol, patrolAreas, patrolRate } from '../src/game/patrol'
import { inferSignals } from '../src/game/strategy/signals'
import { situation } from '../src/game/seatContext'
import { previousTurn, type SeatMemory } from '../src/game/strategy/memory'
import { junction } from '../scripts/tacticalCases'
import { stages } from '../src/ui/hub/campaign'
import { startStage } from '../src/ui/hub/endgame'
import { baseUnit } from '../src/ui/hub/heroes'
import { recordTrip, usableFootage } from '../src/ui/review'

const map = cityBoard('shanghai')
const make = () => createGame(map, map.settings, 4932)

test('全网巡检 · 逐图分散覆盖，同轮无重叠，无单站定位，刷新不读取上轮命中数', () => {
  for (const { board } of boards) {
    const first = patrolAreas(board, 44023, 1)
    assert.ok(first.length >= 5, board.title)
    const stations = first.flatMap((c) => {
      const area = coverage(board, c)
      assert.ok(area.length >= 4 && area.length <= 12, board.title)
      return area
    })
    const ratio = stations.length / Object.keys(board.stations).length
    assert.ok(ratio >= patrolRate(board) - 0.03 && ratio < patrolRate(board) + 0.12, board.title)
    assert.equal(new Set(stations).size, stations.length)
    const frame = (count: number): PatrolFrame => ({
      round: 1,
      circles: first.map((c) => ({ ...c, kind: 'focus', count })),
    })
    const second = patrolAreas(board, 44023, 2, frame(0))
    assert.deepEqual(second, patrolAreas(board, 44023, 2, frame(7)))
    assert.notDeepEqual(
      second.map((c) => c.center),
      first.map((c) => c.center),
    )
    assert.notDeepEqual(first, patrolAreas(board, 222222, 1))
  }
})

test('全网巡检 · 最后一名夜渡盟行动结束才结算，不占手动扫描额度、行动点、鉴别器或随机序列', () => {
  const s = make()
  s.round = 3
  s.turn = s.settings.runners - 1
  s.die = s.points = 2
  s.phase = 'move'
  const h = s.players[s.settings.runners]
  h.filter = 'heat'
  s.intel.noise = 2
  openPatrol(s)
  assert.equal(currentPatrol(s), undefined)
  const t = move(
    s,
    legalMoves(s).find((m) => !m.path.length)!,
  )
  assert.equal(t.turn, t.settings.runners)
  const snapshot = currentPatrol(t)
  assert.ok(snapshot?.circles.length)
  assert.equal(s.intel.patrols, undefined)
  assert.deepEqual({ ...t.intel, patrols: undefined }, { ...s.intel, patrols: undefined })
  assert.equal(t.seed, s.seed)
  assert.equal(t.players[t.turn].filter, 'heat')
  assert.deepEqual(t.players[t.turn].stats, h.stats)
  openPatrol(t)
  assert.equal(currentPatrol(t), snapshot)
  const a = roll(t)
  a.points = 4
  assert.equal(scanBlock(a, 'focus', h.station), '')
  const b = probe(a, { kind: 'focus', center: h.station })
  assert.equal(b.points, 3)
  assert.equal(b.intel.energy, a.intel.energy - 5)
  assert.equal(b.intel.reports.length, 1)
  assert.equal(typeof b.intel.reports[0].heat, 'boolean')
  assert.equal(currentPatrol(b), snapshot)
  assert.equal(b.players[b.turn].stats.probes, 1)
  const c = move(
    b,
    legalMoves(b).find((m) => !m.path.length)!,
  )
  assert.equal(currentPatrol(c), snapshot)
  assert.equal(observe(c, c.players[c.turn].id).intel.patrols?.at(-1), snapshot)
  c.round++
  assert.equal(currentPatrol(c), undefined)
})

test('全网巡检 · 远郊边界站有机会纳入巡检，不形成单站回报', () => {
  for (const name of ['迎龙站', '城际左岭', '户县', '长沙西']) {
    const map = boards.find((e) => Object.hasOwn(e.board.stations, name))!.board
    const possible = Array.from({ length: 12 }, (_, i) => patrolAreas(map, 44023, i + 1)).flat()
    const area = possible.map((c) => coverage(map, c)).find((stops) => stops.includes(name))
    assert.ok(area && area.length >= 4, name)
  }
})

test('全网巡检 · 隐身免检、同站信号累加，假人计入，坐标及明细不会被交给对方', () => {
  const s = make()
  s.turn = s.settings.runners
  const circle = patrolAreas(s.map, s.patrolSeed!, 1)[0]
  const area = coverage(s.map, circle)
  for (const [i, r] of s.players.slice(0, s.settings.runners).entries()) {
    r.station = area[i + 1]
    r.hidden = i !== 0
  }
  s.intel.echoes = [{ kind: 'decoy', station: area[1], path: [], through: 1 }]
  openPatrol(s)
  const c = currentPatrol(s)!.circles[0]
  assert.deepEqual(c, { ...circle, count: 2 })
  const t = observe(s, s.players[s.turn].id)
  assert.equal(t.patrolSeed, undefined)
  assert.equal(t.players[0].station, '')
  assert.deepEqual(t.intel.echoes, [])
  assert.equal(t.intel.patrols?.at(-1)?.circles[0].count, 2)
  assert.equal(intelView(s, 'runner').patrols, undefined)
  const v = observe({ ...s, turn: 0 }, s.players[0].id)
  assert.equal(v.intel.patrols, undefined)
  assert.equal(v.intel.intercepted, undefined)
  const blank = observe(
    { ...s, turn: 0, patrolSeed: 222, intel: { ...s.intel, patrols: undefined } },
    s.players[0].id,
  )
  assert.deepEqual(situation(v), situation(blank))
  assert.match(situation(v).context.join(' '), /随机巡检/)
  const other = make()
  other.turn = other.settings.runners
  other.players[0].station = area[0]
  other.seed = 193
  openPatrol(other)
  const geometry = (g: typeof s) => currentPatrol(g)!.circles.map(({ count, ...c }) => c)
  assert.deepEqual(geometry(s), geometry(other))
  for (const round of [2, 3]) {
    s.round = round
    openPatrol(s)
  }
  assert.deepEqual(
    s.intel.patrols?.map((f) => f.round),
    [2, 3],
  )
})

test('全网巡检 · 巡轨署先手的主线残局也有本轮回报', () => {
  const stage = stages.find((t) => t.side === 'hunter')!
  const id = stage.options[0]
  const { s } = startStage(stage, id, { [id]: baseUnit(id) }, 52723)
  assert.ok(currentPatrol(s)?.circles.length)
})

const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
test('队友共享已查车站 · 抓人即停车，未走完的路仍可追查，原始读数不变', () => {
  const s = junction([abc], 'E', 'Z', ['B', 'T'], 6)
  s.players.splice(1, 0, { ...s.players[0], id: 'runner2', station: 'G' })
  s.turn = s.settings.runners = 2
  s.players[2].station = 'B'
  s.players[3].station = 'T'
  s.intel.patrols = [{ round: 5, circles: [{ kind: 'focus', radius: 60, round: 5, center: 'F', count: 2 }] }]
  const before = currentPatrol(s)
  const route = legalMoves(s).find((m) => m.to === 'H')!
  assert.ok(route)
  const t = move(s, route)
  const log = recordTrip({ origins: s.players.map((p) => p.station), steps: [] }, s, t, route, {
    action: '沿线排查信号圈',
    target: 'H',
  })!
  assert.deepEqual(log.patrols, [{ round: 5, total: 1, hot: [{ center: 'F', radius: 60, count: 2 }] }])
  assert.equal(log.steps[0].tactic?.target, 'H')
  assert.equal(log.steps[0].stops.at(-1), 'E')
  assert.ok(usableFootage(log, t))
  assert.equal(
    usableFootage({ ...log, steps: [{ ...log.steps[0], tactic: { action: '拦截', target: '未知站' } }] }, t),
    false,
  )
  assert.equal(t.players[2].station, 'E')
  assert.deepEqual(t.intel.checked, { stops: ['B', 'C', 'D', 'E'], arrests: ['E'] })
  assert.equal(s.intel.checked, undefined)
  assert.equal(currentPatrol(t), before)
  assert.equal(intelView(t, 'runner').checked, undefined)
  const signals = inferSignals(observe(t, 'hunter2'))
  assert.ok(!signals.current.has('D') && signals.fresh.has('G'))
  t.round++
  tickIntel(t)
  assert.equal(t.intel.checked, undefined)
})

test('断线重搜 · 只在完成行动后记住未核查区域，空报告压低旧线索，新信号使搜索转向', async () => {
  const s = junction([abc], 'L', 'Z', ['D'], 2)
  s.turn = 1
  s.intel.energy = 0
  s.intel.patrols = [{ round: 5, circles: [{ kind: 'focus', radius: 60, round: 5, center: 'L', count: 1 }] }]
  const memory: SeatMemory = {}
  let active = true,
    calls = 0
  const run = deepSeekTurn(
    s,
    async () => {
      calls++
      active = false
      return { move: 0 }
    },
    undefined,
    memory,
  )
  assert.equal(await run(() => active), undefined)
  assert.deepEqual(memory, {})
  const result = await run(() => true)
  assert.ok(result?.step)
  assert.equal(calls, 1)
  const next = { ...result.next, turn: 1, phase: 'move' as const, points: 3, die: 3 }
  assert.equal(previousTurn(next, memory), memory)
  assert.ok(memory.lead?.stations.includes('L'))
  assert.equal(previousTurn({ ...next, turn: 0 }, memory), undefined)
  const read = () => inferSignals(observe(next, 'hunter1'), memory)
  const cold = read()
  assert.equal(cold.lost?.round, 5)
  next.intel.patrols = [
    {
      round: 6,
      circles: [
        { kind: 'focus', radius: 60, round: 6, center: 'L', count: 0 },
        { kind: 'focus', radius: 60, round: 6, center: 'Q', count: 1 },
      ],
    },
  ]
  const warm = read()
  assert.equal(warm.lost, undefined)
  assert.ok(warm.fresh.has('Q'))
  assert.ok((warm.current.get('L') ?? 0) < (cold.current.get('L') ?? 0))
  assert.ok((warm.current.get('Q') ?? 0) > (cold.current.get('Q') ?? 0))
  next.players[0].station = 'R'
  next.players[0].hidden = true
  next.players[0].hand = ['boost']
  assert.deepEqual(read().tracks, warm.tracks)
})

test('跨席情报 · 接收本席行动之后的扫描，不重复计算已经看过的回执', () => {
  const s = junction([abc], 'N', 'Z', ['A', 'U'], 2)
  s.turn = 1
  const memory: SeatMemory = {
    id: 'hunter1',
    round: s.round - 1,
    at: s.players[1].station,
    tracks: {},
    reports: 0,
  }
  s.intel.reports = [
    { kind: 'focus', round: s.round - 1, center: 'M', radius: 60, hunterId: 'hunter2', cost: 3, count: 1 },
  ]
  const read = () => inferSignals(observe(s, 'hunter1'), memory).current.get('M') ?? 0
  const newLead = read()
  memory.reports = 1
  const processed = read()
  assert.ok(newLead > processed)
  s.intel.reports = []
  assert.equal(read(), processed)
})
