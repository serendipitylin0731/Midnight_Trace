import test from 'node:test'
import assert from 'node:assert/strict'
import { createAgents, observe } from '../src/game/ai'
import { canUseCard, castSkill, createGame, legalMoves, useCard } from '../src/game/engine'
import { footprint, scanBlock, coverage } from '../src/game/intel'
import { inferSignals } from '../src/game/strategy/signals'
import { routeField, targets } from '../src/game/strategy/railCost'
import { nearStations } from '../src/game/sight'
import { network } from '../src/game/rail'
import { stages } from '../src/ui/hub/campaign'
import { baseUnit } from '../src/ui/hub/heroes'
import { startStage } from '../src/ui/hub/endgame'
import { boards, cityBoard } from '../src/maps/catalog'
import type { BoardMap, GameState, Move } from '../src/game/types'

// Decision fixtures only. No game loops, random decisions or sampled win rates.
function station(lines: string[], origin: string, exit: string, hunters = ['Z'], points = 2) {
  const places = Array.from(new Set(lines.join('')))
  const m: BoardMap = {
    id: 'test',
    name: '岔路',
    title: '交叉',
    description: '',
    mode: 'full',
    stations: Object.fromEntries(places.map((at, i) => [at, [i * 30, 0]])),
    lines: lines.map((v, i) => ({ id: String(1 + i), color: '#ffffff', stops: [...v] })),
    exits: [...exit],
    runnerStarts: [origin],
    hunterStarts: hunters,
    chanceStarts: [],
    settings: {
      runners: 1,
      hunters: hunters.length,
      runnerDie: 4,
      hunterDie: 3,
      rounds: 12,
      radius: 1,
      chances: 0,
      gates: exit.length,
      transfer: 0,
      contacts: 1,
      refresh: 3,
      interval: 0,
    },
  }
  const s = createGame(m, m.settings, 5)
  s.phase = 'move'
  s.points = s.die = points
  s.round = 6
  for (const p of s.players) {
    p.ready = 12
    p.hand = []
    p.line = null
  }
  return s
}
const agent = (s: GameState) => createAgents(s)[s.players[s.turn].id]
const choose = (s: GameState) => agent(s).chooseMove(s)
const inList = (s: GameState, m: Move) =>
  assert.ok(
    legalMoves(s).some((x) => x.to === m.to && x.line === m.line && x.path.join('/') === m.path.join('/')),
  )
test('策略 · 不能让可立即撤离的席位多用道具、追机会或浪费一次技能', () => {
  const s = station(['ABCDEFXYZ'], 'A', 'C')
  const p = s.players[0]
  p.ready = 1
  p.hand = ['boost', 'jam']
  s.chances = ['B']
  const a = agent(s)
  assert.equal(a.chooseSkill(s), false)
  assert.equal(a.chooseCard(s), null)
  assert.equal(a.chooseMove(s).to, 'C')
})
test('策略 · 同回合评估技能叠加道具，确定性通关优先于赌重掷，且不读取随机种子', () => {
  const s = station(['ABCDEFXYZ'], 'A', 'F')
  s.players[0].hand = ['reroll', 'boost']
  s.players[0].ready = 1
  const snapshot = JSON.stringify(s)
  const a = agent(s)
  assert.ok(a.chooseSkill(s))
  const t = castSkill(s)
  assert.equal(a.chooseCard(t), 'boost')
  assert.equal(a.chooseMove(useCard(t, 'boost')).to, 'F')
  assert.equal(JSON.stringify(s), snapshot)
  const other = { ...s, seed: 987654321 }
  assert.equal(agent(other).chooseSkill(other), true)
  assert.equal(agent(other).chooseCard(castSkill(other)), 'boost')
})
test('策略 · 两次联络及间距、验票和末端出口贯通计算，走远一站能省下后续折返', () => {
  const s = station(['QABCDEFHIJKLMNOPZ'], 'A', 'I')
  s.settings.contacts = 2
  s.meetings = ['Q', 'C', 'H']
  s.gap = 4
  assert.equal(choose(s).to, 'C')
  const a = station(['AB', 'BCD', 'BPGD', 'DEFXYZ'], 'A', 'F', ['Z'], 10)
  a.map.mode = 'relay'
  a.ops.checkpoints = ['G']
  const step = choose(a)
  assert.ok(step.path.includes('G'))
  assert.equal(step.to, 'F')
})
test('策略 · 已公告改口时选择下轮仍开放的方向，绕过追方必抓范围', () => {
  const s = station(['ABCDEFGHJKLMNOPQRSTZ'], 'E', 'A')
  s.ops.shift = { round: 7, closing: ['A'], opening: ['J'] }
  assert.equal(choose(s).to, 'G')
  const t = station(['ABCDEFGHJKLMN'], 'F', 'AM', ['C'])
  assert.equal(choose(t).to, 'H')
})
test('策略 · 长换乘保留到达线，低骰先预付，不原地反复放弃换线', () => {
  const s = station(['ABCDE', 'CFGHJKLMNPZ'], 'C', 'G', ['Z'], 1)
  s.map.stations.C[3] = 4
  s.players[0].line = '1'
  const field = routeField(s, 'runner')(targets(['G']))
  assert.ok(field.cost('C', '1') > field.cost('C', '2'))
  assert.deepEqual(field.trail('C', '1'), ['F', 'G'])
  assert.equal(choose(s).deposit, 1)
  s.players[0].prepaid = 3
  assert.equal(choose(s).line, '2')
})
test('策略 · 追方按已知起点和已走轮数布防，仅缺少记录时考虑其他候选站', () => {
  const s = station(['ABCDEFGHIJKLMNOPQRSTUVWXYZ'], 'A', 'T')
  s.turn = 1
  s.round = 2
  s.meetings = ['L']
  s.map.runnerStarts.push('V')
  const signals = () => inferSignals(observe(s, 'hunter1')).current
  const known = signals()
  assert.ok(known.get('G')! > known.get('D')!)
  assert.equal(known.get('V') ?? 0, 0)
  delete s.sightings.runner1
  assert.ok((signals().get('V') ?? 0) > 0)
})
test('策略 · 优先覆盖近距信号并经过抓捕，确定暴露时不被假人诱离', () => {
  const s = station(['ABCDEFGHIJKLMN'], 'C', 'N', ['E', 'M'], 2)
  s.turn = 1
  assert.ok(nearStations(s.map, s.players[1]).has('C'))
  assert.ok(choose(s).path.includes('C'))
  s.players[0].revealed = true
  s.intel.echoes = [{ kind: 'decoy', station: 'F', through: 7, path: [] }]
  const a = agent(s)
  assert.ok(a.chooseMove(s).path.includes('C'))
  assert.equal(a.chooseScan(s), null)
})
test('策略 · 并行线路的监听仅影响覆盖区间，负报告降低热度，热成像排除伪信号', () => {
  const s = station(['ABCDEFGHIJKLMNOPQRSTUVWX', 'CHYZ'], 'S', 'X', ['F', 'V'])
  s.turn = 1
  const baseline = inferSignals(observe(s, 'hunter1'))
  const area = footprint(s, { center: 'K', kind: 'line', line: '1' })!
  const zone = coverage(s.map, area)
  assert.ok(zone.includes('K') && !zone.includes('A') && !zone.includes('Z'))
  s.intel.reports = [{ ...area, count: 2, cost: 6, hunterId: 'hunter2' }]
  const positive = inferSignals(observe(s, 'hunter1'))
  for (const at of zone)
    if (!['V', 'F'].includes(at)) assert.ok((positive.current.get(at) ?? 0) > (baseline.current.get(at) ?? 0))
  assert.equal(positive.current.get('A'), baseline.current.get('A'))
  s.intel.reports[0].count = 0
  const empty = inferSignals(observe(s, 'hunter1'))
  assert.ok((empty.current.get('K') ?? 0) <= (baseline.current.get('K') ?? 0))
  s.players[1].station = 'H'
  s.intel.echoes = [{ kind: 'decoy', station: 'I', through: 7, path: [] }]
  assert.ok(inferSignals(observe(s, 'hunter1')).local.has('I'))
  Object.assign(s.intel.reports[0], { count: 1, heat: false })
  assert.ok(!inferSignals(observe(s, 'hunter1')).local.has('I'))
})
test('策略 · 未公开的位置、手牌、冷却和站外假人变化不改变追方决策，末席不空耗团队探测', () => {
  const m = cityBoard('shanghai')
  const s = createGame(m, m.settings, 84)
  s.turn = s.settings.runners
  s.phase = 'move'
  s.round = 4
  s.points = s.die = 1
  const x = s.players[0]
  x.hidden = true
  function decision() {
    const a = agent(s)
    const sweep = a.chooseScan(s)
    if (sweep) assert.equal(scanBlock(s, sweep.kind, sweep.center), '')
    const step = a.chooseMove(s)
    inList(s, step)
    return [a.chooseSkill(s), a.chooseCard(s), sweep, step]
  }
  const before = decision()
  x.station = '人民广场'
  x.line = network(m).lines.get(x.station)![0].id
  x.visits = s.meetings.slice(0, 1)
  x.ready = 18
  x.hand = ['jam']
  s.seed = 200
  const far = Object.keys(m.stations).find((at) => !nearStations(m, s.players[s.turn]).has(at))!
  s.intel.echoes = [{ kind: 'ghost', station: far, through: 6, path: [] }]
  assert.deepEqual(decision(), before)
  s.turn = s.players.length - 1
  assert.equal(agent(s).chooseScan(s), null)
})

test('策略 · 所有地图双阵营和全部主线可选特员分别检查一次固定手牌的决策合法性', () => {
  function check(g: GameState, turn: number, points: number) {
    const s = { ...g, turn, points, die: points, phase: 'move' as const }
    const snapshot = JSON.stringify(s)
    const a = agent(s)
    inList(s, a.chooseMove(s))
    const sweep = a.chooseScan(s)
    if (sweep) {
      assert.ok(footprint(s, sweep))
      assert.equal(scanBlock(s, sweep.kind, sweep.center), '')
    }
    const card = a.chooseCard(s)
    if (card) assert.ok(canUseCard(s, card))
    assert.equal(JSON.stringify(s), snapshot)
  }
  for (const { board } of boards) {
    const position = createGame(board, board.settings, 88)
    position.round = 4
    check(position, 0, 3)
    check(position, position.settings.runners, 1)
  }
  for (const t of stages)
    for (const id of t.options) {
      const { s } = startStage(t, id, { [id]: baseUnit(id) }, 189)
      check(s, s.turn, 2)
    }
})
