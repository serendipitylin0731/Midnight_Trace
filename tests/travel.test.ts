import { pursuit } from '../src/game/threat'
import { suggestions } from '../src/ui/advice'
import { tripForView, fractions, pointAt, timeAt } from '../src/ui/motion'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, roll, useCard, move, legalMoves } from '../src/game/engine'
import { plan } from '../src/game/planner'
import { rideFare, changeFare } from '../src/game/rail'
import { score } from '../src/game/score'
import type { BoardMap, GameState } from '../src/game/types'

const map: BoardMap = {
  id: 'interchanges',
  name: '测试城',
  title: '',
  description: '',
  stations: {
    A: [0, 0],
    B: [1, 0, 'n', 2],
    C: [1, 1],
    D: [1, 2, 'e', 3],
    E: [2, 2],
    F: [3, 2],
    G: [4, 2],
    H: [5, 2],
    I: [6, 2],
    J: [7, 2],
  },
  lines: [
    { id: '1', stops: ['A', 'B'], color: 'red' },
    { id: '2', stops: ['B', 'C', 'D'], color: 'blue' },
    { id: '快', stops: ['D', 'E', 'F', 'G', 'H'], service: 'airport', color: 'yellow' },
    { id: '街', stops: ['H', 'I'], service: 'walk', color: 'green' },
    { id: '车', stops: ['I', 'J'], service: 'shuttle', color: 'gray' },
  ],
  chanceStarts: [],
  runnerStarts: ['A', 'E', 'I', 'H'],
  hunterStarts: ['J'],
  exits: ['G', 'H'],
  settings: {
    runners: 1,
    hunters: 1,
    runnerDie: 6,
    hunterDie: 6,
    rounds: 3,
    gates: 2,
    radius: 1,
    refresh: 2,
    chances: 0,
    transfer: 0,
  },
}

test('市域、市内城际、磁浮、接驳与站外换乘按连续乘车段独立计费', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => rideFare('regional', n)),
    [1, 2, 2, 3, 4, 4],
  )
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => rideFare('intercity', n)),
    [1, 1, 2, 2, 3, 3],
  )
  assert.equal(rideFare('maglev', 2), 1)
  assert.equal(changeFare(map, 'D', '2', '快'), 4)
  assert.equal(changeFare(map, 'D', '快', '2'), 3)
  assert.equal(changeFare(map, 'H', '快', '街', 1), 0)
  const trip = plan(map, 'A', null, 'J', 0)!
  assert.equal(trip.cost, 16)
  assert.deepEqual(
    trip.legs.map((l) => [l.line, l.ride, l.transfer]),
    [
      ['1', 1, 0],
      ['2', 2, 2],
      ['快', 2, 4],
      ['街', 2, 0],
      ['车', 3, 0],
    ],
  )
  assert.equal(plan(map, 'D', '快', 'F', 0)?.cost, 1)
})
test('单次行动可以换两次线，换乘卡只免第一段非零换乘费', () => {
  const s = { ...roll(createGame(map, map.settings, 12)), points: 9 }
  s.players[0].hand = ['transfer']
  assert.ok(!legalMoves(s).some((m) => m.to === 'G'))
  const cheaper = useCard(s, 'transfer')
  const end = legalMoves(cheaper).find((m) => m.to === 'G')!
  assert.deepEqual(end.path, ['B', 'C', 'D', 'E', 'F', 'G'])
  assert.deepEqual(
    end.legs.map((l) => l.transfer),
    [0, 0, 4],
  )
  assert.equal(end.cost, 9)
  assert.equal(move(cheaper, { ...end, path: ['G'] }), cheaper)
  const after = move(cheaper, end)
  const clip = tripForView(cheaper, after, end, 'runner')!
  assert.deepEqual(clip.stops, ['A', 'B', 'C', 'D', 'E', 'F', 'G'])
  assert.deepEqual(clip.via, ['B', 'D'])
  assert.equal(clip.escaped, true)
  assert.equal(clip.signal, 'escape')
  assert.equal(tripForView(cheaper, after, end, 'hunter'), null)
  assert.equal(after.players[0].stats.changes, 2)
  assert.equal(after.players[0].stats.stops, 6)
  assert.equal(after.winner, 'runner')
})
test('追方第二段碰到隐匿的逃跑者会在相遇站下车，未走完的行程不结算', () => {
  const s: GameState = { ...roll(createGame(map, map.settings, 90)), turn: 1, points: 12 }
  s.players[0].station = 'C'
  s.players[1].station = 'A'
  s.chances = ['D']
  s.afters = ['reserve']
  const path = legalMoves(s).find((m) => m.to === 'G')!
  assert.ok(path)
  const after = move(s, path)
  const clip = tripForView(s, after, path, 'runner')!
  assert.deepEqual(clip.stops, ['A', 'B', 'C'])
  assert.deepEqual(clip.via, ['B'])
  assert.equal(clip.signal, 'capture')
  assert.equal(clip.caught, s.players[0].id)
  assert.equal(tripForView(s, after, path, 'hunter', 2)!.duration, clip.duration / 2)
  const hunter = after.players[1]
  assert.equal(hunter.station, 'C')
  assert.equal(hunter.line, '2')
  assert.equal(hunter.stats.changes, 1)
  assert.equal(hunter.stats.stops, 2)
  assert.equal(hunter.stats.finds, 0)
  assert.equal(hunter.stats.catches, 1)
  assert.equal(hunter.bonus, 2, '中途抓人后，时间储罐只扣除实际走过的路段和换乘费')
  assert.equal(after.winner, 'hunter')
})
test('移动按画面长度分配耗时，到站和换乘的动画在同一时间轴上', () => {
  const xy = { A: { x: 1, y: 2 }, B: { x: 4, y: 2 }, C: { x: 4, y: 11 } }
  const stops = fractions(['A', 'B', 'C'], xy)
  assert.deepEqual(stops, [0, 0.25, 1])
  assert.deepEqual(pointAt(stops, 0), { leg: 0, t: 0 })
  assert.deepEqual(pointAt(stops, 0.25), { leg: 1, t: 0 })
  assert.deepEqual(pointAt(stops, 0.625), { leg: 1, t: 0.5 })
  assert.deepEqual(pointAt(stops, 1), { leg: 1, t: 1 })
  for (let i = 0; i <= 100; i++) {
    const d = i / 100,
      t = timeAt(d)
    assert.ok(Math.abs(t * t * (3 - 2 * t) - d) < 1e-10)
  }
  assert.deepEqual(fractions(['A', 'A'], xy), [0, 1])
})
test('私人机会的到站动画只在本人视角播放', () => {
  const s = { ...roll(createGame(map, map.settings, 893)), points: 4 }
  s.players[0].station = 'A'
  s.chances = ['B']
  const path = legalMoves(s).find((m) => m.to === 'B')!
  const after = move(s, path)
  assert.ok(after.players[0].previous?.found)
  assert.equal(tripForView(s, after, path, 'runner', 1, s.players[0].id)?.signal, 'chance')
  assert.equal(tripForView(s, after, path, 'runner', 1, 'runner2')?.signal, undefined)
  assert.equal(tripForView(s, after, path, 'hunter', 1, 'hunter1'), null)
})
test('三人、四人分别按全部完成度定胜负，单一玩家撤离不算胜', () => {
  for (const runners of [3, 4]) {
    const s = createGame(map, { ...map.settings, runners }, 91)
    for (let i = 0; i <= runners; i++) {
      for (const [j, p] of s.players.slice(0, runners).entries()) {
        p.escaped = j < i
        p.captured = j >= i
      }
      const result = score(s)
      assert.equal(result.escaped, i)
      assert.equal(result.caught, runners - i)
      assert.equal(result.winner, 2 * i > runners ? 'runner' : 2 * i === runners ? 'draw' : 'hunter')
      assert.equal(result.percent, Math.round((100 * i) / runners))
    }
  }
})

test('即使逃方行动前后都暴露，追方看不到中间路线', () => {
  const s = { ...roll(createGame(map, map.settings, 82)), points: 10 }
  s.players[0].revealed = true
  s.mods.expose = true
  const step = legalMoves(s).find((m) => m.to === 'C')!
  const after = move(s, step)
  assert.ok(after.players[0].revealed)
  assert.equal(tripForView(s, after, step, 'hunter'), null)
  assert.deepEqual(tripForView(s, after, step, 'runner')!.stops, ['A', 'B', 'C'])
})

test('追击预警按公开的抵达线路与实际票价计算，不读手牌或私有增益', () => {
  const m = createGame(map, { ...map.settings, hunterDie: 3 }, 443)
  const h = m.players[1]
  h.station = 'B'
  h.line = '1'
  const a = pursuit(m)
  assert.equal(a.get('C')?.cost, 3)
  assert.equal(a.get('C')?.close, true)
  assert.equal(a.get('D')?.cost, 4)
  assert.equal(a.get('D')?.close, false)
  assert.deepEqual(
    pursuit({ ...m, players: [m.players[0], { ...h, bonus: 5, savedPass: 2, hand: ['boost'] }] }),
    a,
  )
  const aboard = pursuit({ ...m, players: [m.players[0], { ...h, station: 'D', line: '快' }] })
  assert.equal(aboard.get('G')?.cost, 2)
  assert.equal(aboard.get('H')?.cost, 2)
})

test('指定途经站可以在相同首末线路间绕行，续乘和换乘按整段结算', () => {
  const branch = {
    ...map,
    lines: [
      { id: '1', stops: ['A', 'B', 'C', 'D', 'E'], color: 'red' },
      { id: '2', stops: ['B', 'F', 'D'], color: 'blue' },
      { id: '3', stops: ['E', 'G', 'H', 'I', 'J'], color: 'gray' },
    ],
  }
  const s = createGame(branch, branch.settings, 22)
  s.phase = 'move'
  s.points = s.die = 9
  assert.equal(legalMoves(s).find((m) => m.to === 'E')!.cost, 4)
  const steps = legalMoves(s, 'F')
  assert.ok(steps.every((m) => m.via === 'F' && m.to !== 'F' && m.path.includes('F')))
  const trip = steps.find((m) => m.to === 'E')!
  assert.deepEqual(trip.path, ['B', 'F', 'D', 'E'])
  assert.deepEqual(
    trip.legs.map((l) => l.transfer),
    [0, 2, 3],
  )
  assert.equal(trip.cost, 9)
  assert.equal(move(s, trip).players[0].station, 'E')
  assert.equal(move(s, { ...trip, via: 'X' }), s)
  s.points = 7
  assert.equal(move(s, trip), s)
  s.players[0].hand = ['transfer']
  assert.equal(legalMoves(useCard(s, 'transfer'), 'F').find((m) => m.to === 'E')?.cost, 7)
  s.players[1].station = 'F'
  assert.deepEqual(legalMoves(s, 'F'), [])
})

test('手动设途经站不会提前泄露隐藏角色，途中遇敌就停止', () => {
  const s = createGame(map, map.settings, 71)
  s.turn = 1
  s.phase = 'move'
  s.points = 6
  const options = legalMoves(s, 'G')
  s.players[0].station = 'H'
  s.players[0].hidden = true
  assert.deepEqual(legalMoves(s, 'G'), options)
  const trip = options.find((m) => m.to === 'F')!
  const t = move(s, trip)
  assert.ok(t.players[0].captured)
  assert.equal(t.players[1].station, 'H')
})
function slowConnection(points: number) {
  const s = { ...roll(createGame(map, { ...map.settings, rounds: 12 }, 177)), points }
  Object.assign(s.players[0], { station: 'D', line: '2', role: 'swift' })
  s.mods = {}
  s.ops.now = null
  s.afters = []
  return s
}
function again(state: GameState, points: number) {
  const next = move(state, legalMoves(state)[0])
  const hunter = roll(next)
  const s = roll(move(hunter, legalMoves(hunter)[0]))
  s.points = points
  s.mods = {}
  s.ops.now = null
  s.afters = []
  return s
}
test('长通道可以分轮预付，换入机场线累计仍付全款，不会增加可用车费', () => {
  const start = slowConnection(1)
  const wait = legalMoves(start)[0]
  assert.equal(wait.deposit, 1)
  assert.equal(wait.cost, 1)
  const b = again(start, 2)
  assert.equal(start.players[0].prepaid, undefined)
  assert.equal(b.players[0].prepaid, 1)
  assert.ok(!legalMoves(b).find((m) => m.line === '快'))
  const c = again(b, 2)
  assert.equal(c.players[0].prepaid, 3)
  assert.equal(legalMoves(c)[0].deposit, undefined)
  const ride = legalMoves(c).find((m) => m.to === 'F')!
  assert.equal(suggestions(c, c.players[0], ['F'])[0].trip?.cost, 2)
  assert.equal(suggestions(c, c.players[0], ['F', 'A']).find((t) => t.to === 'F')?.trip?.cost, 2)
  assert.equal(ride.transfer, 1)
  assert.equal(ride.cost, 2)
  assert.ok(!legalMoves(c).some((m) => m.to === 'G'))
  const next = move(c, ride)
  assert.equal(next.players[0].prepaid, undefined)
  assert.equal(next.players[0].stats.changes, 1)
  assert.equal(next.players[0].station, 'F')
})
test('预付只抵本站起步换乘，沿原线离站或只换线都会清空', () => {
  const s = slowConnection(5)
  s.players[0].prepaid = 3
  const farther = legalMoves(s).find((m) => m.to === 'A')!
  assert.equal(farther.transfer, 2)
  assert.equal(farther.cost, 5)
  assert.equal(move(s, farther).players[0].prepaid, undefined)
  const change = legalMoves(s).find((m) => m.line === '快' && !m.path.length)!
  assert.equal(change.transfer, 1)
  assert.equal(move(s, change).players[0].prepaid, undefined)
  const same = legalMoves(s).find((m) => m.to === 'C')!
  assert.equal(same.cost, 1)
  assert.equal(move(s, same).players[0].prepaid, undefined)
  assert.equal(move(s, legalMoves(s)[0]).players[0].prepaid, 3)
})
test('已有免费换线、只能直行、储备余点或付得起通道费时不会重复预付', () => {
  const s = slowConnection(4)
  assert.equal(legalMoves(s)[0].deposit, undefined)
  s.points = 1
  for (const mods of [{ pass: 1 }, { discount: 3 }, { direct: true }]) {
    assert.equal(legalMoves({ ...s, mods })[0].deposit, undefined)
  }
  s.afters = ['reserve']
  assert.equal(legalMoves(s)[0].cost, 0)
  assert.equal(move(s, legalMoves(s)[0]).players[0].prepaid, undefined)
  s.afters = []
  const altered = { ...legalMoves(s)[0], deposit: 10, cost: 10 }
  assert.equal(move(s, altered).players[0].prepaid, 1)
  s.players[0].line = null
  assert.equal(legalMoves(s)[0].deposit, undefined)
})
test('预付足额后保留免费换乘次数，抵扣下一条非零费用的通道', () => {
  const s = slowConnection(4)
  Object.assign(s.players[0], { station: 'B', line: '1', prepaid: 2 })
  s.mods = { pass: 1 }
  const next = legalMoves(s).find((m) => m.to === 'F')!
  assert.equal(next.cost, 3)
  assert.deepEqual(
    next.legs.map((l) => l.transfer),
    [0, 0],
  )
})
