import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canUseCard,
  discardCard,
  createGame,
  legalMoves,
  move,
  probe,
  roll,
  transferCost,
  useCard,
  visibleChances,
  visibleLogs,
  visiblePlayers,
} from '../src/game/engine'
import { events } from '../src/game/cards'
import { roleIds } from '../src/game/roles'
import type { BoardMap, GameState, Settings } from '../src/game/types'

const map: BoardMap = {
  id: 'test',
  name: '试验场',
  title: '双线交会',
  description: '',
  stations: {
    A: [0, 0],
    B: [1, 0],
    C: [2, 0, 'n', 2],
    D: [3, 0],
    E: [4, 0],
    F: [5, 0],
    G: [6, 0],
    X: [2, 1],
    Y: [2, 2],
    Z: [1, 1],
  },
  lines: [
    { id: '1', color: '#fff', stops: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] },
    { id: '2', color: '#ddd', stops: ['C', 'X', 'Y', 'Z'], loop: true },
  ],
  runnerStarts: ['C', 'B'],
  hunterStarts: ['F', 'X'],
  chanceStarts: ['B', 'E'],
  exits: ['A', 'G'],
  settings: {
    runners: 1,
    hunters: 1,
    runnerDie: 4,
    hunterDie: 6,
    rounds: 5,
    gates: 2,
    radius: 1,
    chances: 0,
    refresh: 2,
    transfer: 0,
  },
}

function start(options: Partial<Settings> = {}, seed = 73) {
  return createGame(map, { ...map.settings, ...options }, seed)
}

function play(s: GameState, station?: string) {
  const rolled = roll(s)
  const choice = legalMoves(rolled).find((m) => m.to === (station ?? rolled.players[rolled.turn].station))
  assert.ok(choice, 'Destination must have a legal path')
  return move(rolled, choice)
}

test('掷骰前后可以丢牌，不触发效果、扣点或记为使用', () => {
  const s = start()
  s.players[0].hand = ['boost', 'cloak']
  const first = discardCard(s, 'boost')
  assert.deepEqual(s.players[0].hand, ['boost', 'cloak'])
  assert.deepEqual(first.players[0].hand, ['cloak'])
  assert.equal(discardCard(first, 'boost'), first)
  const rolled = roll(first)
  const last = discardCard(rolled, 'cloak')
  assert.deepEqual(last.players[0].hand, [])
  assert.equal(last.points, rolled.points)
  assert.equal(last.players[0].stats.cards, 0)
  assert.equal(last.mods.cloak, undefined)
  assert.equal(last.usedCard, null)
  assert.equal(last.turn, s.turn)
})

test('同种子可复现，JSON 存档可继续，旧状态和非法操作均无副作用', () => {
  const s = start({ chances: 3 })
  const before = JSON.stringify(s)
  assert.equal(useCard(s, 'boost'), s)
  assert.deepEqual(legalMoves(s), [])
  const rolled = roll(s)
  assert.equal(roll(rolled), rolled)
  assert.deepEqual(rolled.players[0].hand, [])
  rolled.players[0].hand = ['boost', 'cloak']
  const boosted = useCard(rolled, 'boost')
  assert.equal(boosted.points, rolled.points + 2)
  assert.deepEqual(rolled.players[0].hand, ['boost', 'cloak'])
  const cloaked = useCard(boosted, 'cloak')
  assert.ok(cloaked.mods.cloak)
  assert.deepEqual(cloaked.playedCards, ['boost', 'cloak'])
  assert.equal(cloaked.players[0].stats.cards, 2)
  assert.equal(useCard(cloaked, 'cloak'), cloaked)
  assert.equal(play(cloaked).playedCards, undefined)
  const fake = { legs: [], to: 'G', path: ['G'], line: '2', cost: 1, transfer: 0 }
  assert.equal(move(boosted, fake), boosted)
  const result = roll(play(boosted, 'B'))
  const reloaded = roll(play(JSON.parse(JSON.stringify(boosted)), 'B'))
  assert.deepEqual(JSON.stringify(result), JSON.stringify(reloaded))
  assert.equal(before, JSON.stringify(start({ chances: 3 })))
  assert.equal(before, JSON.stringify(s))
  assert.throws(() => start({ runners: 3 }), RangeError)
  assert.throws(() => start({ runnerDie: 0 }), RangeError)
})

test('可在途中换乘，停留保留原线路，可选择环线方向且不绕完整一圈', () => {
  const s = { ...roll(start()), points: 3 }
  const y = legalMoves(s).filter((m) => m.to === 'Y')
  assert.deepEqual(
    y.map((m) => m.path),
    [
      ['Z', 'Y'],
      ['X', 'Y'],
    ],
  )
  assert.ok(y.every((m) => m.transfer === 0 && m.cost === 2))
  assert.equal(legalMoves({ ...s, points: 10 }).filter((m) => m.to === 'C').length, 1)
  s.players[0].line = '1'
  assert.equal(transferCost(s, s.players[0], '2'), 2)
  assert.equal(
    legalMoves(s).some((m) => m.to === 'Y'),
    false,
  )
  assert.equal(legalMoves(s).find((m) => m.to === 'X')?.cost, 3)
  assert.equal(play(s).players[0].line, '1')
  s.players[0].hand = ['transfer']
  const free = useCard(s, 'transfer')
  assert.equal(legalMoves(free).find((m) => m.to === 'Y')?.cost, 2)
  const arrived = play(free, 'X')
  assert.equal(arrived.players[0].line, '2')
  const next = { ...roll(play(arrived)), points: 8 }
  const multi = legalMoves(next).find((m) => m.to === 'B')!
  assert.equal(multi.transfer, 2)
  assert.deepEqual(multi.path, ['C', 'B'])
  assert.deepEqual(
    multi.legs.map((l) => l.line),
    ['2', '1'],
  )
  assert.equal(multi.cost, 4)
  assert.equal(play(next, 'B').players[0].line, '1')
})

test('可只换线不移动，换线费刚好时仍能执行，不会重复领取机会站奖励', () => {
  const s = { ...roll(start()), points: 2 }
  s.chances = ['C']
  s.players[0].line = '1'
  const choices = legalMoves(s).filter((m) => m.to === 'C')
  assert.equal(choices.length, 2)
  assert.equal(choices[0].line, '1')
  assert.deepEqual(choices[1], {
    legs: [{ from: 'C', to: 'C', steps: 0, ride: 0, line: '2', transfer: 2 }],
    to: 'C',
    line: '2',
    transfer: 2,
    cost: 2,
    path: [],
  })
  assert.equal(
    legalMoves({ ...s, points: 1 }).some((m) => m.line === '2'),
    false,
  )
  s.players[0].hand = ['transfer']
  const free = useCard({ ...s, points: 1 }, 'transfer')
  assert.equal(legalMoves(free).find((m) => m.line === '2' && !m.path.length)?.cost, 0)
  const switched = move(s, choices[1])
  assert.equal(switched.players[0].line, '2')
  assert.equal(switched.players[0].station, 'C')
  assert.deepEqual(visibleChances(switched, 'runner'), ['C'])
  assert.ok(visibleLogs(switched, 'runner').some((entry) => entry.text.includes('换乘2 号线')))
  const next = { ...roll(play(switched)), points: 1 }
  assert.equal(legalMoves(next).find((m) => m.to === 'X')?.transfer, 0)
  assert.equal(
    legalMoves(next).some((m) => m.to === 'D'),
    false,
  )
})

test('可穿过队友，不能穿过追方。部分撤离后继续结算并关闭出口', () => {
  const s = { ...roll(start({ runners: 2 })), points: 4 }
  assert.ok(legalMoves(s).every((m) => !['B', 'F', 'G'].includes(m.to)))
  const first = play(s, 'A')
  assert.equal(first.winner, null)
  assert.equal(first.turn, 1)
  assert.equal(first.players[0].escaped, true)
  assert.deepEqual(first.exits, ['G'])
  assert.ok(!visiblePlayers(first, 'runner').some((p) => p.id === 'runner1'))
  const next = play({ ...roll(first), points: 1 }, 'A')
  assert.equal(next.players[1].escaped, false)
  assert.equal(next.players[1].station, 'A')
  const done = play({ ...roll(next), points: 5 }, 'A')
  assert.equal(done.winner, 'draw')
  assert.match(done.reason, /1\/2/)
  assert.equal(done.players[2].stats.catches, 1)
  assert.equal(done.phase, 'end')
  assert.equal(roll(done), done)
})

test('等到所有人离场才结算，超时不撤离的人计为滞留', () => {
  const s = { ...roll(start({ runners: 2, rounds: 1 })), points: 2 }
  s.players[2].station = 'Y'
  const first = play(s, 'A')
  const win = play({ ...roll(first), points: 5 }, 'G')
  assert.equal(win.winner, 'runner')
  assert.equal(win.reason.includes('全员撤离'), true)
  const tied = play(play(first))
  assert.equal(tied.winner, 'draw')
  assert.match(tied.reason, /1 人滞留/)
})
test('途经隐匿逃跑者也会在相遇站抓获。多人时跳过已出局者，末轮最后一人行动后超时', () => {
  const solo = { ...roll(play(start({}))), points: 5 }
  assert.equal(visiblePlayers(solo, 'hunter').length, 1)
  const caught = play(solo, 'A')
  assert.equal(caught.winner, 'hunter')
  assert.equal(caught.players[1].station, 'C')
  assert.equal(caught.players[0].captured, true)
  const team = { ...roll(play(play(start({ runners: 2, rounds: 2 })))), points: 4 }
  const rest = play(team, 'C')
  assert.equal(rest.winner, null)
  assert.equal(rest.turn, 1)
  assert.equal(rest.round, 2)
  assert.equal(rest.sightings[rest.players[0].id], undefined)
  const last = play(rest)
  assert.equal(last.winner, null)
  const sealed = play(last)
  assert.equal(sealed.winner, 'hunter')
  assert.match(sealed.reason, /滞留/)
})

test('未探测时即便相邻也不会看见目标，机会和手牌保密', () => {
  const s = start()
  const next = play({ ...roll(s), points: 2 }, 'E')
  assert.equal(visiblePlayers(next, 'hunter').length, 1)
  const after = probe({ ...roll({ ...next, round: 2 }), points: 2 }, { center: 'E', kind: 'focus' })
  assert.equal(after.intel.reports[0].count, 1)
  assert.ok(!visiblePlayers(after, 'hunter').some((p) => p.side === 'runner'))
  assert.ok(!visibleLogs(after, 'hunter').some((l) => l.type === 'roll' && l.side === 'runner'))
})

test('护盾抵消一次干扰，重掷取高并重新计算行动点，冲刺公开坐标', () => {
  const s = start({ hunters: 2, hunterRoles: ['guard', 'hound'] })
  s.players[0].hand = ['jam']
  const jammed = useCard(roll(s), 'jam')
  assert.equal(jammed.players[1].shield, false)
  assert.equal(jammed.players[1].bonus, 0)
  assert.equal(jammed.players[2].bonus, -1)
  const next = roll(play(play(jammed)))
  assert.equal(next.points, Math.max(1, next.die - 1))
  const p = start({ runnerRoles: ['lucky'] })
  p.players[0].hand = ['reroll', 'sprint', 'shield']
  const one = { ...roll({ ...p, round: 2 }), die: 1, points: 2 }
  const rerolled = useCard(one, 'reroll')
  assert.equal(rerolled.points, Math.max(2, rerolled.die))
  assert.equal(canUseCard({ ...one, die: 4 }, 'reroll'), false)
  const fast = useCard(one, 'sprint')
  assert.equal(fast.points, 5)
  assert.equal(play(fast, 'B').players[0].revealed, true)
  assert.equal(play(useCard(one, 'shield')).players[0].shield, true)
})

test('不同阵营独立领取，固定周期重置机会站，满手牌必抽事件，不挤掉手牌', () => {
  const game = start({ chances: 1 })
  const s = play(game, 'B')
  assert.deepEqual(visibleChances(s, 'runner'), [])
  assert.deepEqual(visibleChances(s, 'hunter'), ['B'])
  assert.equal(
    visibleLogs(s, 'hunter').some((entry) => entry.type === 'chance'),
    false,
  )
  const refreshed = play(play(play(s)))
  assert.equal(refreshed.round, 3)
  assert.equal(visibleChances(refreshed, 'runner').length, 1)
  assert.ok(refreshed.chances.every((station) => !map.exits.includes(station)))
  const turn = start({ chances: 1 })
  turn.players[0].hand = ['shield', 'jam', 'boost']
  const result = play(turn, 'B')
  assert.ok(events.some((e) => result.logs.some((l) => l.type === 'chance' && l.text.includes(e.name))))
  assert.equal(result.players[0].hand.length, 3)
})

test('双阵营有多种角色，首发及指定角色的行动、换乘和视野被动生效', () => {
  assert.ok(roleIds('runner').length >= 5)
  assert.ok(roleIds('hunter').length >= 5)
  const swift = roll({ ...start(), round: 3 })
  assert.equal(swift.points, swift.die + 1)
  const guide = roll({ ...start({ runnerRoles: ['guide'] }), round: 2 })
  guide.players[0].line = '1'
  assert.equal(transferCost(guide, guide.players[0], '2'), 1)
  const lucky = start({ runnerRoles: ['lucky'], runnerDie: 1 })
  assert.equal(roll(lucky).points, 1)
  assert.equal(roll({ ...lucky, round: 2 }).points, 2)
  const ace = start({ hunterRoles: ['ace'], hunterDie: 1 })
  assert.equal(roll({ ...ace, turn: 1 }).points, 2)
  const scout = play(start({ runnerRoles: ['scout'] }))
  assert.equal(scout.players[0].revealed, false)
  const radar = start({ radius: 2, hunterRoles: ['radar'] })
  assert.equal(visiblePlayers(radar, 'hunter').length, 1)
  assert.equal(visiblePlayers({ ...radar, round: 2 }, 'hunter').length, 1)
})

test('飞影区分换乘站、普通站，夜猫第二轮不用道具可自动隐身', () => {
  const swift = start({ runnerDie: 1 })
  swift.round = 3
  assert.equal(roll(swift).points, 2)
  swift.players[0].station = 'D'
  assert.equal(roll(swift).points, 1)
  const scout = start({ runnerRoles: ['scout'] })
  scout.round = 2
  scout.players[0].hand = ['shield']
  assert.equal(play(useCard(roll(scout), 'shield')).players[0].hidden, false)
  assert.equal(play(scout).players[0].hidden, true)
})

test('起手牌只由天赋发放，飞影、猎犬和夜猫默认空手', () => {
  assert.deepEqual(
    start().players.map((p) => p.hand),
    [[], []],
  )
  assert.deepEqual(start({ runnerRoles: ['scout'] }).players[0].hand, [])
  for (const [runner, hunter, first, second] of [
    ['guide', 'vanguard', 'transfer', 'escalator'],
    ['mint', 'heart', 'reroll', 'mirror'],
    ['tide', 'lens', 'decoy', 'audit'],
  ]) {
    const s = start({ runnerRoles: [runner], hunterRoles: [hunter] })
    assert.deepEqual(
      s.players.map((p) => p.hand),
      [[first], [second]],
    )
  }
})

test('白鸽的第四轮护盾被动', () => {
  const medic = start({ runnerRoles: ['medic'] })
  assert.equal(medic.players[0].shield, true)
  for (const round of [1, 3, 4, 5, 8]) {
    const turn = roll({ ...medic, round })
    assert.equal(turn.points, turn.die + Number(round % 4 === 0))
  }
  medic.players[0].shield = false
  const unshielded = roll({ ...medic, round: 4 })
  assert.equal(unshielded.points, unshielded.die)
})

test('A/B 交路可免费换向，公共段只列一次，独有路段保留，真正换线仍收费', () => {
  const branches: BoardMap = {
    ...map,
    lines: [
      { id: '11A', color: '#aaa', stops: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] },
      { id: '11B', color: '#aaa', stops: ['Y', 'X', 'C', 'B', 'A'] },
      { id: '10A', color: '#bbb', stops: ['D', 'Z', 'X'] },
    ],
  }
  const s = { ...roll(createGame(branches, branches.settings, 78)), points: 3 }
  const p = s.players[0]
  p.line = '11B'
  p.hand = ['transfer']
  assert.equal(transferCost(s, p, '11A'), 0)
  assert.equal(canUseCard(s, 'transfer'), true) // 经过 D 可换乘 10A
  const moves = legalMoves(s)
  assert.deepEqual(
    moves.filter((m) => m.to === 'B').map((m) => m.line),
    ['11B'],
  )
  assert.equal(moves.filter((m) => !m.path.length).length, 1)
  assert.equal(moves.find((m) => m.to === 'D')?.cost, 1)
  assert.equal(moves.find((m) => m.to === 'X')?.cost, 1)
  const next = play(s, 'D')
  assert.equal(next.players[0].line, '11A')
  assert.equal(transferCost(next, next.players[0], '10A'), 1)

  p.line = '10A'
  p.station = 'D'
  assert.equal(legalMoves(s).find((m) => m.line === '11A' && m.to === 'D')?.cost, 1)
  p.line = null
  p.station = 'A'
  assert.equal(legalMoves(s).filter((m) => m.to === 'C').length, 1)
})
